"use server";

import { propertySanity } from "../property-sanity";
import { createClient } from "./server";
import { createAdminClient } from "./admin";
import type { MyProperty, NewPropertyInput } from "../my-property";
import { estimateChf, type CommissionTerms } from "../commission";
import type { PropertyType, TransactionType, Currency } from "../types";
import { isIsoDate, isListingStatus, isValidFloor, isValidNpa, parseRooms, type ListingStatus } from "../swiss-listing";
import { EXPLORER_PAGE_SIZE, parseExplorerParams, serializeExplorerParams, textPattern, type ExplorerFilters } from "../explorer-params";
import { alertKindForStatus } from "../trust";
import { openApportLeads, sendApporteurAlerts } from "./apporteur-alerts";
import { boundingBox, geocodeListing, geocodePlace, stripHouseNumber, type GeoPoint, type GeoPrecision } from "../geo";

/* ── Actions serveur : les biens EN BASE (chantier C4) ───────────────────────

   Publier un bien l'écrit dans `properties` au nom de la personne connectée
   (RLS : `auth.uid() = host_id`). On relit SES biens pour « Mes annonces » et
   sa vitrine, et UN bien public (avec son hôte) pour la fiche de l'Explorer.

   Sans Supabase (mode démo) ou sans session : échec explicite / liste vide —
   l'appelant retombe sur la mémoire de session (aucune régression). */

/* Les colonnes lues, partagées par toutes les lectures. */
const COLS =
  "id, host_id, title, description, type, transaction_type, price, currency, city, country, address, lat, lng, images, videos, bedrooms, bathrooms, area, amenities, featured, sold_to, analytics, created_at";

/* Format suisse (migration 013). La base de production peut ne pas l'avoir
   encore : chaque lecture essaie d'abord AVEC ces colonnes, puis SANS
   (erreurs PostgREST 42703 / PGRST204). Sans elles, les valeurs saisies sont
   rangées dans `analytics.suisse` (relues ici, recopiées par la migration). */
const SWISS_COLS = "rooms, postal_code, floor, available_from, monthly_charges, listing_status";

/* L'hôte joint (fiche publique). Deux FK vers profiles (host_id, sold_to) →
   on désambiguïse par la colonne. Commission v2 (migration 009), sinon v1.
   `inner` : seulement les biens qui ont une commission ACTIVE (filtre
   « avec commission » de l'Explorer, jointure faite par Postgres). */
const HOST = "host:profiles!host_id (id, first_name, last_name, avatar, city, country, roles, active_role)";
const primesEmbed = (v2: boolean, inner: boolean) =>
  `primes${inner ? "!inner" : ""} ( amount_chf, active${v2 ? ", commission_kind, rate_pct, due_on" : ""} )`;

type DbError = { code?: string; message?: string } | null;
type Res<T> = { data: T | null; error: DbError; count?: number | null };

const MISSING_CODES = ["42703", "PGRST200", "PGRST204"];
const isMissing = (e: DbError) => !!e && MISSING_CODES.includes(e.code ?? "");
const SWISS_RE = /\b(rooms|postal_code|floor|available_from|monthly_charges|listing_status)\b/;

/* Colonnes suisses absentes : on s'en souvient une minute, pour ne pas payer
   une requête en échec à chaque lecture. Après la migration, tout revient
   au plus tard 60 s plus tard (ou au redémarrage). */
let swissMissingUntil = 0;
const swissKnownMissing = () => Date.now() < swissMissingUntil;
function noteSwiss(error: DbError) {
  if (error && isMissing(error) && SWISS_RE.test(error.message ?? "")) swissMissingUntil = Date.now() + 60_000;
}

/* Badge « Vérifiée par E-Dome » (migration 014) : même principe. Colonne
   absente → on relit sans elle, et on s'en souvient une minute. */
const TRUST_COLS = "verified_at";
let trustMissingUntil = 0;
const trustKnownMissing = () => Date.now() < trustMissingUntil;
const isTrustMissing = (e: DbError) => !!e && isMissing(e) && /\bverified_at\b/.test(e.message ?? "");

/** Lit en essayant, dans l'ordre : colonnes suisses + commission v2, suisses +
    v1, sans suisses + v2, sans suisses + v1. `swiss` dit ce qui a servi.
    Chaque variante essaie d'abord avec `verified_at` (014), puis sans. */
async function readProps<T>(
  opts: { host: boolean; inner?: boolean },
  run: (cols: string, swiss: boolean) => PromiseLike<Res<T>>,
): Promise<Res<T> & { swiss: boolean }> {
  const variants: [boolean, boolean][] = [];
  for (const swiss of [true, false]) for (const v2 of opts.host ? [true, false] : [true]) variants.push([swiss, v2]);
  let last: Res<T> & { swiss: boolean } = { data: null, error: { message: "aucune lecture" }, swiss: false };
  for (const [swiss, v2] of variants) {
    if (swiss && swissKnownMissing()) continue;
    const colsOf = (trust: boolean) =>
      [COLS, swiss ? SWISS_COLS : "", trust ? TRUST_COLS : "", opts.host ? `${HOST}, ${primesEmbed(v2, !!opts.inner)}` : ""].filter(Boolean).join(", ");
    let r = await run(colsOf(!trustKnownMissing()), swiss);
    if (r.error && isTrustMissing(r.error)) {
      trustMissingUntil = Date.now() + 60_000;
      r = await run(colsOf(false), swiss);
    }
    last = { ...r, swiss };
    if (!r.error) return last;
    if (!isMissing(r.error)) return last;
    if (swiss) noteSwiss(r.error);
  }
  return last;
}

/* Compatibilité : lecture d'un ou plusieurs biens avec hôte. */
function withHost<T>(run: (cols: string) => PromiseLike<Res<T>>) {
  return readProps<T>({ host: true }, (cols) => run(cols));
}

type Row = {
  id: string;
  host_id: string;
  title: string;
  description: string | null;
  type: string;
  transaction_type: string;
  price: number;
  currency: string | null;
  city: string;
  country: string | null;
  address: string | null;
  lat: number | null;
  lng: number | null;
  images: string[] | null;
  videos: string[] | null;
  bedrooms: number | null;
  bathrooms: number | null;
  area: number | null;
  amenities: string[] | null;
  featured: boolean | null;
  sold_to: string | null;
  analytics: Record<string, unknown> | null;
  created_at: string;
  rooms?: number | string | null;
  postal_code?: string | null;
  floor?: number | null;
  available_from?: string | null;
  monthly_charges?: number | string | null;
  listing_status?: string | null;
  verified_at?: string | null;
  host?: {
    id: string;
    first_name: string;
    last_name: string;
    avatar: string | null;
    city: string | null;
    country: string | null;
    roles: string[] | null;
    active_role: string | null;
  } | null;
  primes?: { amount_chf: number | null; active: boolean; commission_kind?: string | null; rate_pct?: number | null; due_on?: string | null }[] | null;
};

/* Les champs suisses d'une ligne : la colonne si elle existe, sinon la valeur
   rangée dans `analytics.suisse` avant la migration. */
function swissOf(r: Row) {
  const raw = (r.analytics ?? {}) as Record<string, unknown>;
  const sw = (raw.suisse && typeof raw.suisse === "object" ? raw.suisse : {}) as Record<string, unknown>;
  const num = (v: unknown) => (v === null || v === undefined || v === "" ? null : Number.isFinite(Number(v)) ? Number(v) : null);
  const charges = r.monthly_charges != null ? num(r.monthly_charges) : num(sw.monthlyCharges);
  const rest: Record<string, unknown> = { ...raw };
  delete rest.suisse;
  return {
    rooms: parseRooms(r.rooms != null ? Number(r.rooms) : sw.rooms),
    postalCode: isValidNpa(r.postal_code) ? r.postal_code : isValidNpa(sw.postalCode) ? sw.postalCode : null,
    floor: isValidFloor(r.floor) ? r.floor : isValidFloor(sw.floor) ? sw.floor : null,
    availableFrom: isIsoDate(r.available_from?.slice(0, 10)) ? r.available_from!.slice(0, 10) : isIsoDate(sw.availableFrom) ? sw.availableFrom : null,
    monthlyCharges: charges != null && charges >= 0 ? charges : null,
    listingStatus: (isListingStatus(r.listing_status) ? r.listing_status : isListingStatus(sw.listingStatus) ? sw.listingStatus : "disponible") as ListingStatus,
    analytics: r.analytics ? (Object.keys(rest).length ? rest : null) : null,
  };
}

/* Lecture publique : la rue sans numéro. Le numéro n'est plus enregistré
   (021) ; ce filtre couvre les annonces antérieures à la migration. */
function mapPublicRow(r: Row): MyProperty {
  const p = mapRow(r);
  return { ...p, address: r.address ? stripHouseNumber(r.address) || undefined : undefined };
}

function mapRow(r: Row): MyProperty {
  const sw = swissOf(r);
  return {
    id: r.id,
    title: r.title,
    description: r.description ?? "",
    type: r.type as PropertyType,
    transactionType: r.transaction_type as TransactionType,
    price: Number(r.price),
    currency: (r.currency ?? "CHF") as Currency,
    city: r.city,
    country: r.country ?? "Suisse",
    address: r.address ?? undefined,
    lat: r.lat ?? undefined,
    lng: r.lng ?? undefined,
    images: r.images ?? [],
    videos: r.videos ?? [],
    bedrooms: r.bedrooms ?? 0,
    bathrooms: r.bathrooms ?? 0,
    area: Number(r.area ?? 0),
    amenities: r.amenities ?? [],
    featured: r.featured ?? false,
    soldTo: r.sold_to,
    createdAt: r.created_at,
    analytics: sw.analytics,
    rooms: sw.rooms,
    postalCode: sw.postalCode,
    floor: sw.floor,
    availableFrom: sw.availableFrom,
    monthlyCharges: sw.monthlyCharges,
    listingStatus: sw.listingStatus,
    verifiedAt: r.verified_at ?? null,
    hostId: r.host_id,
    ...(() => {
      const active = (r.primes ?? []).filter((p) => p.active);
      if (!active.length) return { activePrimeChf: null, commission: null };
      const terms = active.map((p): CommissionTerms => ({
        kind: p.commission_kind === "pourcentage" ? "pourcentage" : "fixe",
        amountChf: p.amount_chf === null ? null : Number(p.amount_chf),
        ratePct: p.rate_pct === null || p.rate_pct === undefined ? null : Number(p.rate_pct),
        dueOn: p.due_on === "conclusion" ? "conclusion" : "acceptation",
      }));
      const withEst = terms.map((t) => ({ t, est: estimateChf(t, Number(r.price)) ?? 0 })).sort((a, b) => b.est - a.est);
      return { activePrimeChf: withEst[0].est || null, commission: withEst[0].t };
    })(),
    host: r.host
      ? {
          id: r.host.id,
          firstName: r.host.first_name,
          lastName: r.host.last_name,
          avatar: r.host.avatar,
          city: r.host.city,
          country: r.host.country ?? "Suisse",
          roles: r.host.roles ?? ["particulier"],
          activeRole: r.host.active_role ?? "particulier",
        }
      : undefined,
  };
}

/* ── Écriture des champs suisses ─────────────────────────────────────────────
   Valeurs normalisées une seule fois ; puis deux formes : les colonnes (après
   la migration 013) ou `analytics.suisse` (avant). */
type SwissValues = {
  rooms: number | null;
  postalCode: string | null;
  floor: number | null;
  availableFrom: string | null;
  monthlyCharges: number | null;
  listingStatus?: ListingStatus;
};

function swissValues(input: NewPropertyInput): SwissValues {
  const npa = (input.postalCode ?? "").trim();
  return {
    rooms: input.rooms ?? null,
    postalCode: npa || null,
    floor: input.floor ?? null,
    availableFrom: input.availableFrom || null,
    /* Les charges mensuelles n'ont de sens que pour une location. */
    monthlyCharges: input.transactionType === "location-lt" && input.monthlyCharges != null ? Math.max(0, Math.round(input.monthlyCharges)) : null,
    ...(input.listingStatus ? { listingStatus: input.listingStatus } : {}),
  };
}

/** Refus rédigé pour l'utilisateur (commence par « Vérifiez »), ou null. */
function checkInput(input: NewPropertyInput): string | null {
  const sw = swissValues(input);
  const insane = propertySanity({
    tx: input.transactionType, price: input.price, area: input.area, bedrooms: input.bedrooms, bathrooms: input.bathrooms,
    rooms: sw.rooms, postalCode: sw.postalCode, floor: sw.floor, monthlyCharges: sw.monthlyCharges,
  });
  if (insane) return insane.message;
  /* Longueurs et médias bornés (audit de sécurité) : le titre est repris dans
     des e-mails ; les images et vidéos ne viennent que de notre stockage,
     jamais d'un domaine tiers (pixel de pistage). */
  if ((input.title ?? "").trim().length > 160) return "Vérifiez le titre : 160 caractères au plus.";
  if ((input.description ?? "").length > 8000) return "Vérifiez la description : 8'000 caractères au plus.";
  const media = [...(input.images ?? []), ...(input.videos ?? [])];
  if (media.length > 40) return "Vérifiez les médias : 40 au plus.";
  const storage = (process.env.NEXT_PUBLIC_SUPABASE_URL ?? "").replace(/\/+$/, "");
  if (storage && media.some((u) => typeof u !== "string" || !u.startsWith(`${storage}/storage/v1/object/public/`)))
    return "Vérifiez les médias : ils doivent être envoyés depuis E-Dome.";
  if (sw.availableFrom && !isIsoDate(sw.availableFrom)) return "Vérifiez la date de disponibilité.";
  if (input.listingStatus && !isListingStatus(input.listingStatus)) return "Vérifiez le statut de l'annonce.";
  return null;
}

const swissColumns = (sw: SwissValues) => ({
  rooms: sw.rooms,
  postal_code: sw.postalCode,
  floor: sw.floor,
  available_from: sw.availableFrom,
  monthly_charges: sw.monthlyCharges,
  ...(sw.listingStatus ? { listing_status: sw.listingStatus } : {}),
});

/** Avant la migration : les valeurs renseignées vont dans `analytics.suisse`. */
function analyticsWithSwiss(analytics: Record<string, unknown> | null | undefined, sw: SwissValues): Record<string, unknown> | null {
  const base: Record<string, unknown> = { ...(analytics ?? {}) };
  delete base.suisse;
  const suisse = Object.fromEntries(Object.entries(sw).filter(([, v]) => v !== null && v !== undefined && !(v === "disponible")));
  if (Object.keys(suisse).length) base.suisse = suisse;
  return Object.keys(base).length ? base : null;
}

/** Après la migration : `analytics` sans `suisse` (les colonnes font foi). */
function analyticsWithoutSwiss(analytics: Record<string, unknown> | null | undefined): Record<string, unknown> | null {
  if (!analytics) return null;
  const base: Record<string, unknown> = { ...analytics };
  delete base.suisse;
  return Object.keys(base).length ? base : null;
}

/** Clé de comparaison d'une localisation (rue, NPA, localité). */
const locationKey = (street?: string | null, npa?: string | null, city?: string | null) =>
  [street, npa, city].map((v) => (v ?? "").trim().toLowerCase()).join("|");

/** Publie un bien : insère une ligne `properties` pour la personne connectée. */
export async function createMyProperty(
  input: NewPropertyInput,
): Promise<{ ok: boolean; id?: string; error?: string }> {
  const supabase = await createClient();
  if (!supabase) return { ok: false, error: "supabase-non-configure" };

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "non-connecte" };

  const refusal = checkInput(input);
  if (refusal) return { ok: false, error: refusal };
  const sw = swissValues(input);
  /* Géocodage lancé en parallèle de l'insertion (3 s au plus, jamais bloquant). */
  const geo = geocodeListing({ street: input.address, npa: sw.postalCode, city: input.city }).catch(() => null);

  const row = {
    host_id: user.id,
    title: input.title,
    description: input.description ?? "",
    type: input.type,
    transaction_type: input.transactionType,
    price: Math.max(0, Math.round(input.price)),
    currency: input.currency ?? "CHF",
    city: input.city,
    country: input.country ?? "Suisse",
    address: stripHouseNumber(input.address ?? "") || null, // jamais le numéro (021)
    images: input.images ?? [],
    videos: input.videos ?? [],
    bedrooms: Math.max(0, Math.round(input.bedrooms)),
    bathrooms: Math.max(0, Math.round(input.bathrooms)),
    area: Math.max(0, Math.round(input.area)),
    amenities: input.amenities ?? [],
  };

  /* Avec les colonnes suisses ; sans elles (base antérieure à 013), on
     réessaie avec ces valeurs rangées dans `analytics.suisse`. */
  const insert = (withSwiss: boolean) =>
    supabase
      .from("properties")
      .insert(withSwiss
        ? { ...row, ...swissColumns(sw), analytics: analyticsWithoutSwiss(input.analytics) }
        : { ...row, analytics: analyticsWithSwiss(input.analytics, sw) })
      .select("id")
      .single();
  let res = swissKnownMissing() ? await insert(false) : await insert(true);
  if (res.error && isMissing(res.error)) {
    noteSwiss(res.error);
    res = await insert(false);
  }
  if (res.error || !res.data) return { ok: false, error: res.error?.message ?? "echec" };
  const newId = res.data.id as string;
  const point = await geo;
  if (point) await writeGeo(supabase, newId, user.id, point);
  return { ok: true, id: newId };
}

/* ── Coordonnées (src/lib/geo.ts, migration 017) ─────────────────────────────
   Écrites APRÈS l'enregistrement du bien, par une mise à jour séparée : un
   échec ici ne fait jamais échouer la publication. Les valeurs sont déjà
   arrondies (aucune coordonnée exacte n'existe). Sans 017, seules lat et lng
   (schema.sql) sont écrites. `point = null` efface les coordonnées. */
type Sb = NonNullable<Awaited<ReturnType<typeof createClient>>>;
async function writeGeo(supabase: Sb, id: string, hostId: string, point: GeoPoint | null): Promise<void> {
  const base = point ? { lat: point.lat, lng: point.lng } : { lat: null, lng: null };
  const full = { ...base, geo_precision: point?.precision ?? null, geocoded_at: point ? new Date().toISOString() : null };
  try {
    const { error } = await supabase.from("properties").update(full).eq("id", id).eq("host_id", hostId);
    if (error && isMissing(error)) await supabase.from("properties").update(base).eq("id", id).eq("host_id", hostId);
  } catch {
    /* Le bien est enregistré ; les coordonnées attendront le rattrapage. */
  }
}

/** Modifie un de MES biens (RLS : `host_id = auth.uid()`). */
export async function updateMyProperty(
  id: string,
  input: NewPropertyInput,
): Promise<{ ok: boolean; error?: string }> {
  const supabase = await createClient();
  if (!supabase) return { ok: false, error: "supabase-non-configure" };
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "non-connecte" };

  const refusal = checkInput(input);
  if (refusal) return { ok: false, error: refusal };
  const sw = swissValues(input);
  const geo = geocodeListing({ street: input.address, npa: sw.postalCode, city: input.city }).catch(() => null);

  /* Alerte apporteur : passage à « vendu » ou « loué » (migration 013). On lit
     le statut AVANT, sous la session du propriétaire (RLS : sa ligne). */
  let previousStatus: string | null = null;
  if (alertKindForStatus(null, sw.listingStatus) && !swissKnownMissing()) {
    const { data: before } = await supabase.from("properties").select("listing_status").eq("id", id).eq("host_id", user.id).maybeSingle();
    previousStatus = (before as { listing_status?: string | null } | null)?.listing_status ?? null;
  }

  /* La localisation avant modification (« * » : robuste à une colonne absente). */
  const { data: beforeRow } = await supabase.from("properties").select("*").eq("id", id).eq("host_id", user.id).maybeSingle();
  const b = beforeRow as { address?: string | null; postal_code?: string | null; city?: string | null; lat?: number | null } | null;
  const locationBefore = b ? { key: locationKey(b.address, b.postal_code, b.city), hadCoords: b.lat != null } : null;

  const patch = {
    title: input.title,
    description: input.description ?? "",
    type: input.type,
    transaction_type: input.transactionType,
    price: Math.max(0, Math.round(input.price)),
    city: input.city,
    address: stripHouseNumber(input.address ?? "") || null, // jamais le numéro (021)
    images: input.images ?? [],
    ...(input.videos ? { videos: input.videos.slice(0, 3) } : {}),
    bedrooms: Math.max(0, Math.round(input.bedrooms)),
    bathrooms: Math.max(0, Math.round(input.bathrooms)),
    area: Math.max(0, Math.round(input.area)),
    amenities: input.amenities ?? [],
  };

  const update = (withSwiss: boolean) =>
    supabase
      .from("properties")
      .update(withSwiss
        ? { ...patch, ...swissColumns(sw), analytics: analyticsWithoutSwiss(input.analytics) }
        : { ...patch, analytics: analyticsWithSwiss(input.analytics, sw) })
      .eq("id", id)
      .eq("host_id", user.id)
      .select("id")
      .maybeSingle();
  let withSwiss = !swissKnownMissing();
  let res = await update(withSwiss);
  if (res.error && isMissing(res.error) && withSwiss) {
    noteSwiss(res.error);
    withSwiss = false;
    res = await update(false);
  }
  if (res.error) return { ok: false, error: res.error.message };
  if (!res.data) return { ok: false, error: "introuvable" };

  /* Coordonnées : nouvelles si le géocodage a réussi. En cas d'échec, on
     garde les anciennes, sauf si la localisation a changé (elles seraient
     fausses) : on les efface alors. */
  const point = await geo;
  if (point) await writeGeo(supabase, id, user.id, point);
  else if (locationBefore && locationBefore.key !== locationKey(input.address, sw.postalCode, input.city) && locationBefore.hadCoords) {
    await writeGeo(supabase, id, user.id, null);
  }

  /* La ligne modifiée est la sienne (filtre host_id + RLS) : contrôle de
     propriété fait. Sans la colonne listing_status (013), pas d'alerte. */
  const kind = withSwiss && previousStatus !== null ? alertKindForStatus(previousStatus, sw.listingStatus) : null;
  if (kind) {
    try {
      await sendApporteurAlerts(await openApportLeads(id, user.id), { id, title: input.title }, kind);
    } catch {
      /* L'enregistrement a réussi : une alerte manquée ne le fait pas échouer. */
    }
  }
  return { ok: true };
}

/** Les biens de la personne connectée (« Mes annonces », vitrine), récents d'abord. */
export async function listMyProperties(): Promise<MyProperty[]> {
  const supabase = await createClient();
  if (!supabase) return [];

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return [];

  const { data, error } = await readProps<unknown[]>({ host: false }, (cols) =>
    supabase.from("properties").select(cols).eq("host_id", user.id).order("created_at", { ascending: false }),
  );
  if (error || !data) return [];
  return (data as unknown as Row[]).map(mapRow);
}

/* Les biens « en ligne » : sans acheteur enregistré (`sold_to`) et, par
   défaut, au statut « disponible ». Avant la migration 013, le statut vit
   dans `analytics.suisse.listingStatus` (absent = disponible). */
const AVAILABLE_LEGACY_OR = "analytics->suisse->>listingStatus.is.null,analytics->suisse->>listingStatus.eq.disponible";

/** Les biens publics RÉELS (tous vendeurs, disponibles), récents d'abord, hôte
    joint. Lecture publique (RLS `properties_read_all`) : visiteurs compris. */
export async function listPublicProperties(limit = 60): Promise<MyProperty[]> {
  const supabase = await createClient();
  if (!supabase) return [];
  const { data, error } = await readProps<unknown[]>({ host: true }, (cols, swiss) => {
    const q = supabase.from("properties").select(cols).is("sold_to", null);
    return (swiss ? q.eq("listing_status", "disponible") : q.or(AVAILABLE_LEGACY_OR))
      .order("created_at", { ascending: false })
      .limit(Math.min(Math.max(limit, 1), 200));
  });
  if (error || !data) return [];
  return (data as unknown as Row[]).map(mapPublicRow);
}

/** Les biens publics d'UN hôte (page publique d'une agence). Les biens
    réservés restent visibles, avec leur badge. */
export async function listPublicPropertiesByHost(hostId: string): Promise<MyProperty[]> {
  if (!/^[0-9a-f-]{36}$/i.test(hostId)) return [];
  const supabase = await createClient();
  if (!supabase) return [];
  const { data, error } = await withHost((cols) =>
    supabase.from("properties").select(cols).eq("host_id", hostId).is("sold_to", null).order("created_at", { ascending: false }).limit(60),
  );
  if (error || !data) return [];
  return (data as unknown as Row[]).map(mapPublicRow);
}

/** Un bien public par son id, hôte joint (fiche de l'Explorer). `null` si
    absent ou base indisponible. */
export async function getPublicProperty(id: string): Promise<MyProperty | null> {
  const supabase = await createClient();
  if (!supabase) return null;

  const { data, error } = await withHost((cols) => supabase.from("properties").select(cols).eq("id", id).maybeSingle());
  if (error || !data) return null;
  /* PostgREST infère l'hôte joint comme un tableau ; à l'exécution, une
     relation « plusieurs-à-un » renvoie bien un objet unique. */
  return mapPublicRow(data as unknown as Row);
}

/** D'où vient le point d'un bien (rue, NPA, commune), pour le zoom de la
    carte. `null` sans migration 017 ou sans géocodage : la carte prend alors
    le zoom de quartier. */
export async function getPublicGeoPrecision(id: string): Promise<GeoPrecision | null> {
  if (!isDbUuid(id)) return null;
  const supabase = await createClient();
  if (!supabase) return null;
  const { data, error } = await supabase.from("properties").select("geo_precision").eq("id", id).maybeSingle();
  if (error || !data) return null;
  const v = (data as { geo_precision?: string | null }).geo_precision;
  return v === "rue" || v === "npa" || v === "localite" ? v : null;
}

/* Centres des zones saisies dans l'Explorer : une saisie déjà géocodée ne
   l'est pas de nouveau pendant 24 h (500 zones au plus en mémoire). */
const placeCache = new Map<string, { at: number; value: { lat: number; lng: number; label: string } | null }>();
async function zoneCenter(text: string) {
  const key = text.trim().toLowerCase();
  const hit = placeCache.get(key);
  if (hit && Date.now() - hit.at < 86_400_000) return hit.value;
  const value = await geocodePlace(text).catch(() => null);
  /* Un échec réseau n'est retenu qu'une minute : on réessaiera vite. */
  if (placeCache.size >= 500) placeCache.delete(placeCache.keys().next().value as string);
  placeCache.set(key, { at: value ? Date.now() : Date.now() - 86_400_000 + 60_000, value });
  return value;
}

/** Des biens par leurs id, QUEL QUE SOIT leur statut (vendus et loués
    compris) : la page /favoris dit ce qu'il est advenu de chaque bien. Un id
    absent du résultat = bien supprimé. 200 au plus. `null` si la lecture a
    échoué (on ne conclut alors pas que les biens ont disparu). */
export async function getPublicPropertiesByIds(ids: string[]): Promise<MyProperty[] | null> {
  const valid = [...new Set(ids.filter((id) => isDbUuid(id)))].slice(0, 200);
  if (!valid.length) return [];
  const supabase = await createClient();
  if (!supabase) return null;
  const { data, error } = await withHost((cols) => supabase.from("properties").select(cols).in("id", valid));
  if (error || !data) return null;
  return (data as unknown as Row[]).map(mapPublicRow);
}

const isDbUuid = (s: string) => /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(s);

/* ── Recherche côté serveur (Explorer) ───────────────────────────────────────
   Filtres, tri et pagination faits par Postgres : plus de plafond à 200
   biens, et un compte total exact. Les filtres viennent de l'URL
   (`parseExplorerParams`), déjà validés ; on les retraduit ici en filtres
   PostgREST. Les groupes « ou » (texte, location hors reprise, statut avant
   la migration) sont combinés par un `and(...)` explicite. */

export type ExplorerSearch = {
  items: MyProperty[];
  total: number;
  page: number;
  pageCount: number;
  /** Les colonnes suisses existent (filtre « pièces min. » disponible). */
  swiss: boolean;
  /** La base a refusé la lecture : on ne dit pas « aucun bien ». */
  failed: boolean;
  /** Recherche par zone : la saisie a-t-elle été trouvée ? (null sans zone) */
  zone: { query: string; found: boolean } | null;
};

/* `opts` (alertes de recherche, migration 015) :
   · createdAfter : seulement les biens publiés APRÈS cette date (ISO) ;
   · countOnly    : le nombre seul, sans lignes (compteur « nouveaux biens »). */
export async function searchPublicProperties(
  input: ExplorerFilters,
  opts: { createdAfter?: string; countOnly?: boolean } = {},
): Promise<ExplorerSearch> {
  /* Appelable depuis le navigateur : les filtres repassent par le même
     contrôle que l'adresse (listes fermées, longueurs, nombres bornés). */
  const filters = parseExplorerParams(new URLSearchParams(serializeExplorerParams(input)));
  const supabase = await createClient();
  /* Zone : centre géocodé (geo.admin.ch), puis boîte englobante sur lat/lng.
     Lieu introuvable : le rayon n'est pas appliqué, et l'interface le dit. */
  const center = filters.autour ? await zoneCenter(filters.autour) : null;
  const box = center ? boundingBox(center.lat, center.lng, filters.rayon) : null;
  const zone = filters.autour ? { query: filters.autour, found: !!center } : null;
  const empty: ExplorerSearch = { items: [], total: 0, page: 1, pageCount: 0, swiss: false, failed: false, zone };
  if (!supabase) return empty;
  const after = opts.createdAfter && Number.isFinite(Date.parse(opts.createdAfter)) ? new Date(opts.createdAfter).toISOString() : null;

  const run = (page: number) =>
    readProps<unknown[]>({ host: true, inner: filters.commission }, (cols, swiss) => {
      const groups: string[] = [];
      let q = supabase.from("properties").select(cols, { count: "exact", head: !!opts.countOnly }).is("sold_to", null);
      if (after) q = q.gt("created_at", after);

      /* Statut : réservés, vendus et loués exclus, sauf `statut=tous`. */
      if (!filters.tous) {
        if (swiss) q = q.eq("listing_status", "disponible");
        else groups.push(AVAILABLE_LEGACY_OR);
      }
      /* Texte : localité ou titre (et NPA quand la colonne existe). */
      const pattern = textPattern(filters.q);
      if (pattern) {
        const npa = swiss && /^\d{2,4}$/.test(filters.q.trim()) ? `,postal_code.like.${filters.q.trim()}*` : "";
        /* Valeurs entre guillemets : les espaces restent du texte. */
        groups.push(`city.ilike."${pattern}",title.ilike."${pattern}"${npa}`);
      }
      /* Type de transaction ; la reprise de bail est une location marquée. */
      if (filters.tx === "vente") q = q.eq("transaction_type", "vente");
      else if (filters.tx === "courte") q = q.eq("transaction_type", "location-ct");
      else if (filters.tx === "reprise") q = q.eq("transaction_type", "location-lt").eq("analytics->>reprise", "true");
      else if (filters.tx === "location") {
        q = q.eq("transaction_type", "location-lt");
        groups.push("analytics->>reprise.is.null,analytics->>reprise.neq.true");
      }
      /* Ville exacte, sans tenir compte de la casse (jokers retirés). */
      if (filters.ville) q = q.ilike("city", filters.ville.replace(/[*%_\\]/g, ""));
      if (filters.type) q = q.eq("type", filters.type);
      if (filters.max > 0) q = q.lte("price", filters.max);
      if (filters.ch > 0) q = q.gte("bedrooms", filters.ch);
      if (filters.pieces > 0 && swiss) q = q.gte("rooms", filters.pieces);
      /* Biens sans coordonnées : exclus d'une recherche par zone. */
      if (box) q = q.gte("lat", box.minLat).lte("lat", box.maxLat).gte("lng", box.minLng).lte("lng", box.maxLng);
      /* « Avec commission » : jointure interne sur les commissions actives. */
      if (filters.commission) q = q.eq("primes.active", true);

      if (groups.length === 1) q = q.or(groups[0]);
      else if (groups.length > 1) q = q.or(`and(${groups.map((g) => `or(${g})`).join(",")})`);

      if (filters.tri === "prix-asc") q = q.order("price", { ascending: true }).order("created_at", { ascending: false });
      else if (filters.tri === "prix-desc") q = q.order("price", { ascending: false }).order("created_at", { ascending: false });
      else q = q.order("created_at", { ascending: false });

      const from = (page - 1) * EXPLORER_PAGE_SIZE;
      return q.range(from, from + EXPLORER_PAGE_SIZE - 1);
    });

  let page = filters.page;
  let res = await run(page);
  /* Page au-delà de la dernière (lien ancien) : PostgREST répond 416
     (PGRST103). On revient à la première page plutôt que d'afficher une erreur. */
  if (res.error?.code === "PGRST103" && page > 1) {
    page = 1;
    res = await run(page);
  }
  if (opts.countOnly) {
    if (res.error) return { ...empty, swiss: res.swiss, failed: true };
    return { ...empty, total: res.count ?? 0, swiss: res.swiss };
  }
  if (res.error || !res.data) return { ...empty, swiss: res.swiss, failed: true };
  const total = res.count ?? res.data.length;
  return {
    items: (res.data as unknown as Row[]).map(mapPublicRow),
    total,
    page,
    pageCount: Math.ceil(total / EXPLORER_PAGE_SIZE),
    swiss: res.swiss,
    failed: false,
    zone,
  };
}

/* Les « facettes » de l'Explorer : ce qui existe réellement au catalogue, pour
   ne proposer que des filtres utiles (villes, types, genres) et le nombre de
   biens en ligne. Colonnes légères, plafond de 2'000 lignes. */
export type ExplorerFacets = {
  total: number;
  primed: number;
  cities: string[];
  types: PropertyType[];
  kinds: ("vente" | "location" | "reprise" | "courte")[];
  swiss: boolean;
};

export async function explorerFacets(): Promise<ExplorerFacets> {
  const none: ExplorerFacets = { total: 0, primed: 0, cities: [], types: [], kinds: [], swiss: false };
  const supabase = await createClient();
  if (!supabase) return none;

  const light = async (swiss: boolean) => {
    const q = supabase.from("properties").select("city, type, transaction_type, reprise:analytics->reprise", { count: "exact" }).is("sold_to", null);
    return (swiss ? q.eq("listing_status", "disponible") : q.or(AVAILABLE_LEGACY_OR)).limit(2000);
  };
  const primedCount = async (swiss: boolean) => {
    const q = supabase.from("properties").select("id, primes!inner(active)", { count: "exact", head: true }).is("sold_to", null).eq("primes.active", true);
    return swiss ? q.eq("listing_status", "disponible") : q.or(AVAILABLE_LEGACY_OR);
  };

  let swiss = !swissKnownMissing();
  let [rows, primed] = await Promise.all([light(swiss), primedCount(swiss)]);
  if (swiss && (isMissing(rows.error) || isMissing(primed.error))) {
    noteSwiss(rows.error ?? primed.error);
    swiss = false;
    [rows, primed] = await Promise.all([light(false), primedCount(false)]);
  }
  if (rows.error || !rows.data) return none;

  const list = rows.data as unknown as { city: string; type: string; transaction_type: string; reprise: unknown }[];
  /* Villes dédoublonnées sans tenir compte de la casse ; la première graphie
     rencontrée l'emporte. */
  const seen = new Map<string, string>();
  for (const r of list) {
    const c = (r.city ?? "").trim();
    if (c && !seen.has(c.toLocaleLowerCase("fr"))) seen.set(c.toLocaleLowerCase("fr"), c);
  }
  const kindOf = (r: (typeof list)[number]) =>
    r.transaction_type === "vente" ? "vente" : r.transaction_type === "location-ct" ? "courte" : r.reprise === true ? "reprise" : "location";
  const kinds = (["vente", "location", "reprise", "courte"] as const).filter((k) => list.some((r) => kindOf(r) === k));
  return {
    total: rows.count ?? list.length,
    primed: primed.error ? 0 : primed.count ?? 0,
    cities: [...seen.values()],
    types: [...new Set(list.map((r) => r.type as PropertyType))],
    kinds,
    swiss,
  };
}

/** Supprime un de MES biens (RLS : seulement le mien). */
export async function deleteMyProperty(id: string): Promise<{ ok: boolean; error?: string }> {
  const supabase = await createClient();
  if (!supabase) return { ok: false, error: "supabase-non-configure" };

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "non-connecte" };

  /* Une mise en relation ACCEPTÉE est la preuve d'une prime due : la
     suppression (en cascade) l'effacerait. On refuse dans ce cas. */
  const { count: accepted } = await supabase
    .from("introductions")
    .select("id", { count: "exact", head: true })
    .eq("property_id", id)
    .eq("status", "acceptee");
  if (accepted && accepted > 0) {
    return { ok: false, error: "verrouille" };
  }

  /* Garantie de l'apporteur : la suppression effacerait en cascade ses leads,
     son lien et la page d'accord qui prouve sa commission. On la refuse donc
     tant qu'un lead apporté est ouvert (le propriétaire peut marquer le bien
     vendu, loué ou réservé à la place), et après une vente apportée conclue
     (preuve de la commission due). Base sans 009 : colonne absente, pas de
     blocage. */
  const { data: mine } = await supabase.from("properties").select("id, title").eq("id", id).eq("host_id", user.id).maybeSingle();
  if (mine) {
    const { data: apportLeads, error: leadsErr } = await supabase
      .from("inquiries")
      .select("status")
      .eq("property_id", id)
      .not("apporteur_id", "is", null)
      .limit(1000);
    if (!leadsErr && apportLeads?.length) {
      const statuses = (apportLeads as { status: string }[]).map((l) => l.status);
      if (statuses.includes("conclue")) return { ok: false, error: "verrouille" };
      if (statuses.some((s) => s !== "fermee")) return { ok: false, error: "lead-apporte" };
    }
  }
  /* Leads apportés tous clos : on relève quand même qui prévenir, par prudence. */
  const toAlert = mine ? await openApportLeads(id, user.id).catch(() => []) : [];

  const { data: gone, error } = await supabase
    .from("properties")
    .delete()
    .eq("id", id)
    .eq("host_id", user.id)
    .select("images")
    .maybeSingle();
  if (error) return { ok: false, error: error.message };
  if (!gone) return { ok: false, error: "introuvable" };

  if (mine && toAlert.length) {
    try {
      await sendApporteurAlerts(toAlert, { id, title: String((mine as { title?: string }).title ?? "") }, "retire");
    } catch {
      /* Suppression faite : l'alerte ne la remet pas en cause. */
    }
  }

  /* Les photos d'un logement sont des données personnelles : on retire aussi
     les fichiers envoyés sur E-Dome (les liens externes ne sont pas à nous). */
  const marker = "/storage/v1/object/public/property-images/";
  const paths = ((gone.images as string[] | null) ?? [])
    .filter((u) => u.includes(marker))
    .map((u) => decodeURIComponent(u.slice(u.indexOf(marker) + marker.length)))
    .filter((p) => p.startsWith(`${user.id}/`));
  if (paths.length) {
    const admin = createAdminClient();
    await admin?.storage.from("property-images").remove(paths);
  }
  return { ok: true };
}
