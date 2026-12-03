/* ── Géolocalisation des annonces (PLAN-PRODUIT.md, action 10) ───────────────

   Services officiels de la Confédération, sans dépendance :
   · géocodage : SearchServer de geo.admin.ch (type=locations, sr=4326) ;
   · carte     : map.geo.admin.ch intégrée en iframe (route `#/embed`).

   Ce module n'importe RIEN : il est chargé tel quel par l'application, par
   les épreuves (tests/data/geo.test.ts) et par le script de rattrapage
   (scripts/geocode-backfill.mjs, via le retrait des types de Node 24).

   ── CONFIDENTIALITÉ : le choix retenu ─────────────────────────────────────
   1. On ne géocode JAMAIS le numéro de la maison : la rue est cherchée sans
      son numéro (`stripHouseNumber`). Le point obtenu est une adresse
      quelconque de la rue (souvent le no 1), pas le logement.
   2. Les coordonnées sont ARRONDIES à 3 décimales AVANT d'être enregistrées
      (`roundCoord`) : une maille d'environ 110 m (nord-sud) sur 75 m
      (est-ouest) en Suisse romande.
   3. Aucune coordonnée exacte n'est conservée nulle part. C'est voulu : la
      table `properties` est lisible par tous (RLS `properties_read_all`), et
      toutes les colonnes lues partent au navigateur. Ce qui est en base est
      donc, par construction, publiable.
   4. Sans rue (ou rue introuvable), on retombe sur le centre du NPA, puis sur
      celui de la commune : `geo_precision` le dit (migration 017), et la
      carte zoome moins.
   Le public lit « Position approximative » sous la carte, jamais l'adresse
   exacte : la fiche n'affiche que le nom de la rue, sans numéro. */

export const GEOADMIN_SEARCH_URL = "https://api3.geo.admin.ch/rest/services/api/SearchServer";
export const GEOADMIN_MAP_ORIGIN = "https://map.geo.admin.ch";

/** Décimales gardées : 3 ≈ 110 m en latitude, ≈ 75 m en longitude à 46° N. */
export const COORD_DECIMALS = 3;
/** Délai maximal du géocodage d'un bien : il n'est jamais bloquant. */
export const GEOCODE_TIMEOUT_MS = 3000;

export type GeoPrecision = "rue" | "npa" | "localite";
export type GeoPoint = { lat: number; lng: number; precision: GeoPrecision };

/** Un résultat du SearchServer, réduit à ce qui sert. */
export type GeoHit = {
  lat: number;
  lng: number;
  /** Libellé sans balises : « Rue du Seyon 1 2000 Neuchâtel », « 2000 - Neuchâtel ». */
  label: string;
  /** address | zipcode | gg25 (commune) | gazetteer | district… */
  origin: string;
  /** Texte de recherche normalisé (minuscules, sans accents). */
  detail: string;
};

/* ── Petits outils ────────────────────────────────────────────────────────── */

/** Minuscules, sans accents ni espaces superflus : « Neuchâtel » → « neuchatel ». */
export function foldText(s: string): string {
  return s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/\s+/g, " ").trim();
}

/** La Suisse, large (Liechtenstein compris) : garde-fou contre un résultat absurde. */
export function isInSwitzerland(lat: number, lng: number): boolean {
  return Number.isFinite(lat) && Number.isFinite(lng) && lat >= 45.75 && lat <= 47.9 && lng >= 5.9 && lng <= 10.55;
}

/** Arrondi d'une coordonnée (3 décimales par défaut). */
export function roundCoord(x: number, decimals = COORD_DECIMALS): number {
  const f = 10 ** decimals;
  return Math.round(x * f) / f;
}

/** Le point publiable : coordonnées arrondies, précision conservée. */
export function publicPoint(p: GeoPoint): GeoPoint {
  return { lat: roundCoord(p.lat), lng: roundCoord(p.lng), precision: p.precision };
}

/** La rue sans numéro : « Rue du Seyon 10b » → « Rue du Seyon ». Le texte
    après une virgule (NPA, localité) est retiré ; « Avenue du 1er-Mars »
    reste intacte. */
export function stripHouseNumber(street: string): string {
  let s = (street.split(",")[0] ?? "").replace(/\s+/g, " ").trim();
  /* Numéro en tête (« 12 rue… », « 12, rue… ») ou en fin (« … 12 », « … 12a », « … 12-14 »). */
  s = s.replace(/^\d+\s?[a-z]?\s+/i, "");
  s = s.replace(/\s+\d+\s?[a-z]?(\s?[-/]\s?\d+\s?[a-z]?)?$/i, "");
  return s.trim();
}

/** URL d'une recherche SearchServer (WGS84). */
export function searchUrl(text: string, origins: string, limit = 5): string {
  const p = new URLSearchParams({ type: "locations", sr: "4326", origins, limit: String(limit), searchText: text });
  return `${GEOADMIN_SEARCH_URL}?${p.toString()}`;
}

/** Réponse JSON du SearchServer → résultats valides (points en Suisse). */
export function parseSearchResponse(json: unknown): GeoHit[] {
  const results = (json as { results?: unknown } | null)?.results;
  if (!Array.isArray(results)) return [];
  const hits: GeoHit[] = [];
  for (const r of results) {
    const a = (r as { attrs?: Record<string, unknown> } | null)?.attrs;
    if (!a) continue;
    const lat = Number(a.lat);
    const lng = Number(a.lon);
    if (!isInSwitzerland(lat, lng)) continue;
    hits.push({
      lat,
      lng,
      label: String(a.label ?? "").replace(/<[^>]*>/g, "").replace(/\s+/g, " ").trim(),
      origin: String(a.origin ?? ""),
      detail: foldText(String(a.detail ?? "")),
    });
  }
  return hits;
}

/** La localité d'un libellé de NPA (« 2000 - Neuchâtel ») ou de commune (« Neuchâtel (NE) »). */
function placeName(h: GeoHit): string {
  const s = h.origin === "zipcode" ? h.label.replace(/^\d{4}\s*-\s*/, "") : h.label.replace(/\s*\([A-Z]{2}\)\s*$/, "");
  return foldText(s);
}

/** Choisit le bon résultat pour un bien : même NPA (ou même localité), du
    type attendu. `null` si rien n'est sûr : mieux vaut pas de point qu'un faux. */
export function pickHit(hits: GeoHit[], kind: "address" | "zipcode" | "gg25", ctx: { npa?: string | null; city?: string | null }): GeoHit | null {
  const npa = ctx.npa && /^[1-9]\d{3}$/.test(ctx.npa) ? ctx.npa : null;
  const city = ctx.city ? foldText(ctx.city) : "";
  const ofKind = hits.filter((h) => h.origin === kind);
  if (kind === "address") {
    const words = (d: string) => d.split(" ");
    return ofKind.find((h) => (npa ? words(h.detail).includes(npa) : !!city && h.detail.includes(city))) ?? null;
  }
  if (kind === "zipcode") {
    const same = ofKind.filter((h) => !npa || h.detail === npa);
    return (city && same.find((h) => placeName(h) === city)) || (city && same.find((h) => placeName(h).includes(city) || city.includes(placeName(h)))) || same[0] || null;
  }
  if (!city) return null;
  return ofKind.find((h) => placeName(h) === city) ?? ofKind.find((h) => placeName(h).startsWith(city)) ?? null;
}

/* ── Appels réseau (côté serveur) ─────────────────────────────────────────── */

type FetchLike = (url: string, init?: { signal?: AbortSignal; headers?: Record<string, string> }) => Promise<{ ok: boolean; json(): Promise<unknown> }>;

async function search(text: string, origins: string, signal: AbortSignal, fetchImpl: FetchLike): Promise<GeoHit[]> {
  const res = await fetchImpl(searchUrl(text, origins), { signal, headers: { Accept: "application/json" } });
  if (!res.ok) return [];
  return parseSearchResponse(await res.json());
}

/** Géocode un bien : rue (sans numéro) + NPA + localité, sinon centre du
    NPA, sinon centre de la commune. Coordonnées ARRONDIES. `null` en cas
    d'échec, de délai dépassé ou de doute : jamais d'exception. */
export async function geocodeListing(
  input: { street?: string | null; npa?: string | null; city?: string | null },
  opts: { timeoutMs?: number; fetchImpl?: FetchLike } = {},
): Promise<GeoPoint | null> {
  const fetchImpl = opts.fetchImpl ?? (fetch as unknown as FetchLike);
  const signal = AbortSignal.timeout(opts.timeoutMs ?? GEOCODE_TIMEOUT_MS);
  const npa = input.npa && /^[1-9]\d{3}$/.test(input.npa.trim()) ? input.npa.trim() : null;
  const city = (input.city ?? "").trim();
  const street = stripHouseNumber(input.street ?? "");
  try {
    if (street.length >= 3 && (npa || city)) {
      const hit = pickHit(await search([street, npa, city].filter(Boolean).join(" "), "address", signal, fetchImpl), "address", { npa, city });
      if (hit) return publicPoint({ lat: hit.lat, lng: hit.lng, precision: "rue" });
    }
    if (npa) {
      const hit = pickHit(await search(npa, "zipcode", signal, fetchImpl), "zipcode", { npa, city });
      if (hit) return publicPoint({ lat: hit.lat, lng: hit.lng, precision: "npa" });
    }
    if (city.length >= 2) {
      const hit = pickHit(await search(city, "gg25", signal, fetchImpl), "gg25", { city });
      if (hit) return publicPoint({ lat: hit.lat, lng: hit.lng, precision: "localite" });
    }
  } catch {
    /* Délai dépassé, réseau, JSON invalide : pas de coordonnées. */
  }
  return null;
}

/** Saisie de l'Explorer (« 2000 », « 2068 Hauterive », « Lausanne ») →
    centre de la zone (NPA ou commune), avec son libellé officiel. */
export async function geocodePlace(
  text: string,
  opts: { timeoutMs?: number; fetchImpl?: FetchLike } = {},
): Promise<{ lat: number; lng: number; label: string } | null> {
  const t = text.replace(/\s+/g, " ").trim();
  if (t.length < 2) return null;
  const m = t.match(/^([1-9]\d{3})\b\s*(.*)$/);
  const point = await geocodeListing(m ? { npa: m[1], city: m[2] } : { city: t }, opts);
  if (!point) return null;
  return { lat: point.lat, lng: point.lng, label: m ? `${m[1]}${m[2] ? ` ${m[2]}` : ""}` : t };
}

/* ── Recherche par zone ───────────────────────────────────────────────────── */

export const RADIUS_OPTIONS = [5, 10, 20] as const;
export type RadiusKm = (typeof RADIUS_OPTIONS)[number];

/** Boîte englobante d'un cercle de `km` autour d'un point (sans PostGIS).
    Un carré : ses coins sont à km × √2 du centre, ce qui est assumé. */
export function boundingBox(lat: number, lng: number, km: number) {
  const dLat = km / 111.32;
  const dLng = km / (111.32 * Math.cos((lat * Math.PI) / 180));
  return { minLat: lat - dLat, maxLat: lat + dLat, minLng: lng - dLng, maxLng: lng + dLng };
}

/** Distance à vol d'oiseau, en km (haversine). */
export function distanceKm(a: { lat: number; lng: number }, b: { lat: number; lng: number }): number {
  const rad = (d: number) => (d * Math.PI) / 180;
  const h = Math.sin(rad(b.lat - a.lat) / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(rad(b.lng - a.lng) / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.sqrt(h));
}

/* ── Carte officielle (map.geo.admin.ch) ──────────────────────────────────── */

/** WGS84 → MN95 / LV95 (formules approchées officielles de swisstopo,
    précision de l'ordre du mètre : largement assez pour un point arrondi). */
export function wgs84ToLv95(lat: number, lng: number): { e: number; n: number } {
  const p = (lat * 3600 - 169028.66) / 10000;
  const l = (lng * 3600 - 26782.5) / 10000;
  const e = 2600072.37 + 211455.93 * l - 10938.51 * l * p - 0.36 * l * p * p - 44.54 * l ** 3;
  const n = 1200147.07 + 308807.95 * p + 3745.25 * l * l + 76.63 * p * p - 194.56 * l * l * p + 119.79 * p ** 3;
  return { e: Math.round(e), n: Math.round(n) };
}

/** Zoom de la carte selon la précision (échelle 0 à 13 de map.geo.admin.ch) :
    le quartier pour une rue (au-delà, le petit cercle passerait pour une
    adresse précise), plus large pour un NPA ou une commune. */
export const MAP_ZOOM: Record<GeoPrecision, number> = { rue: 8, npa: 7, localite: 6 };

/** URL d'intégration documentée par swisstopo (docs.geo.admin.ch, « embed in
    an iframe ») : route `#/embed`, centre et réticule en LV95, carte
    nationale en couleur, en français. Un cercle plutôt qu'une épingle : la
    position est approximative. */
export function mapEmbedUrl(point: { lat: number; lng: number; precision?: GeoPrecision | null }): string {
  const { e, n } = wgs84ToLv95(point.lat, point.lng);
  const z = MAP_ZOOM[point.precision ?? "rue"] ?? MAP_ZOOM.rue;
  return `${GEOADMIN_MAP_ORIGIN}/#/embed?lang=fr&center=${e},${n}&z=${z}&topic=ech&layers=&bgLayer=ch.swisstopo.pixelkarte-farbe&crosshair=circle,${e},${n}`;
}

/** Lien vers la carte complète (nouvel onglet). */
export function mapViewUrl(point: { lat: number; lng: number; precision?: GeoPrecision | null }): string {
  return mapEmbedUrl(point).replace("/#/embed?", "/#/map?");
}
