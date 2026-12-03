import type { Metadata } from "next";
import { formatNumber } from "@/lib/format";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  ArrowLeft, MapPin, Maximize, BedDouble, Bath, Home, ShieldCheck, Settings2, Eye, LayoutDashboard, Check, DoorOpen, Layers, CalendarDays,
} from "lucide-react";
import { createAdminClient } from "@/lib/supabase/admin";
import { Gallery } from "@/components/listing/gallery";
import { ApporteurCard } from "@/components/listing/apporteur-card";
import { TrackedVideo } from "@/components/listing/tracked-video";
import { TrackView } from "@/components/listing/track";
import { commissionLabel } from "@/lib/commission";
import { getCurrentUser } from "@/lib/supabase/current-user";
import { getPublicGeoPrecision, getPublicProperty } from "@/lib/supabase/property-actions";
import { LocationMap } from "@/components/listing/location-map";
import { stripHouseNumber } from "@/lib/geo";
import { getMyDossier } from "@/lib/supabase/dossier-actions";
import { dossierScore } from "@/lib/dossier";
import { coverOf, frDay, isDbPropertyId, repriseOf, type MyProperty } from "@/lib/my-property";
import { initialsAvatar } from "@/lib/current-user-profile";
import { InquiryForm } from "@/components/listing/inquiry-form";
import { CopilotButton } from "@/components/home/copilot-button";
import { AffordabilityCard } from "@/components/listing/affordability-card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ListingStatusBadge, PRICE_UNIT, TX_LABEL, chfPrice } from "@/components/listing/listing-card";
import { STATUS_LABEL, chargesLabel, formatFloor, formatLocality, formatRooms, roomsNumber } from "@/lib/swiss-listing";
import { ShareButton } from "@/components/listing/share-button";
import { ReportListing } from "@/components/listing/report-listing";
import { SafetyTips, VerifiedBadge, VerifiedNote } from "@/components/listing/trust-blocks";
import { trustReady } from "@/lib/supabase/trust-actions";
import { myFavoriteState } from "@/lib/supabase/favorite-actions";
import { FavoriteButton, FavoritesProvider } from "@/components/listing/favorite-button";

/* ── /explorer/[id] — la fiche d'un bien (REBUILD.md §3) ─────────────────────

   Une page de CONVERSION (Zillow, Idealista) : la galerie en tête, le titre,
   le prix une fois, les faits clés, la description — et trois actions :
   contacter, visiter, recommander. Le module « Recommander » est la
   signature d'E-Dome : sur chaque bien à commission, n'importe qui voit ce
   qu'il toucherait en présentant le bon acheteur (le montant en laiton, le
   reste neutre : DESIGN.md §1.3). Composant serveur ; seuls la
   galerie et les formulaires sont clients. */

const TYPE_LABEL: Record<string, string> = {
  appartement: "Appartement", villa: "Villa", maison: "Maison", chalet: "Chalet", studio: "Studio",
  penthouse: "Penthouse", terrain: "Terrain", commercial: "Commercial", bureau: "Bureau", riad: "Riad",
};

/* Colonnes de la bande des chiffres clés selon leur nombre : jamais de case orpheline. */
const FACT_COLS: Record<number, string> = {
  1: "grid-cols-1", 2: "grid-cols-2", 3: "grid-cols-1 sm:grid-cols-3", 4: "grid-cols-2 sm:grid-cols-4",
  5: "grid-cols-2 sm:grid-cols-5", 6: "grid-cols-2 sm:grid-cols-3",
};

/** Accord singulier / pluriel : « 1 chambre », « 2 chambres ». */
const plural = (n: number, one: string, many: string) => (n > 1 ? many : one);

/* Données déclarées : seules les valeurs numériques renseignées (> 0) sont
   montrées — les valeurs par défaut du formulaire ne sont pas des faits. */
const DECLARED: { key: string; label: string; fmt: (v: number) => string }[] = [
  { key: "rendementBrut", label: "Rendement brut", fmt: (v) => `${formatNumber(v, v % 1 ? 1 : 0)} %` },
  { key: "chargesAnnuelles", label: "Charges annuelles", fmt: (v) => chfPrice(v) },
  { key: "tauxOccupation", label: "Taux d'occupation", fmt: (v) => `${formatNumber(v, v % 1 ? 1 : 0)} %` },
  { key: "potentielPlusValue", label: "Potentiel de plus-value", fmt: (v) => `${formatNumber(v, v % 1 ? 1 : 0)} %` },
  { key: "roi5ans", label: "Rendement à 5 ans", fmt: (v) => `${formatNumber(v, v % 1 ? 1 : 0)} %` },
  { key: "roi10ans", label: "Rendement à 10 ans", fmt: (v) => `${formatNumber(v, v % 1 ? 1 : 0)} %` },
];

async function load(id: string): Promise<MyProperty | null> {
  return isDbPropertyId(id) ? getPublicProperty(id) : null;
}

/* Compteur de vues public (à la manière d'un profil gun.lol), lu par le serveur. */
async function viewCount(id: string): Promise<number> {
  const admin = createAdminClient();
  if (!admin) return 0;
  const { count, error } = await admin.from("property_events").select("id", { count: "exact", head: true }).eq("property_id", id).eq("kind", "vue");
  return error ? 0 : count ?? 0;
}

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const p = await load((await params).id);
  if (!p) return { title: "Bien introuvable" };
  return {
    title: `${p.title} — ${p.city}`,
    description: `${TX_LABEL[p.transactionType]} · ${chfPrice(p.price)}${PRICE_UNIT[p.transactionType]} · ${p.city}. ${p.description.slice(0, 140)}`,
    /* L'aperçu partagé est produit par opengraph-image.tsx (photo, prix, prime). */
  };
}

export default async function BienPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ publie?: string; modifie?: string; lien?: string }>;
}) {
  const [{ id }, sp] = await Promise.all([params, searchParams]);
  const [p, user, views, reportable, favorites] = await Promise.all([
    load(id), getCurrentUser(), isDbPropertyId(id) ? viewCount(id) : Promise.resolve(0), trustReady(), myFavoriteState(),
  ]);
  if (!p) notFound();
  /* Situation : seulement si le bien a des coordonnées (déjà arrondies). */
  const hasPoint = typeof p.lat === "number" && typeof p.lng === "number";
  const geoPrecision = hasPoint ? await getPublicGeoPrecision(p.id) : null;
  const video = p.videos[0] ?? null;
  const pricePerM2 = p.transactionType === "vente" && p.area > 0 ? Math.round(p.price / p.area) : null;
  const justSaved = sp.publie ? "publie" : sp.modifie ? "modifie" : null;

  const isOwner = !!user && user.id === p.hostId;
  const reprise = repriseOf(p);
  /* Location + membre (pas le propriétaire) : complétude de son dossier. */
  let dossierPct: number | null = null;
  if (user && !isOwner && p.transactionType !== "vente") {
    const { dossier, docs, ready } = await getMyDossier();
    if (ready) dossierPct = dossier.updatedAt ? dossierScore(dossier, docs).pct : 0;
  }
  const images = p.images.length > 0 ? p.images : [coverOf(p)];
  const cover = images[0];
  const sellerName = p.host ? `${p.host.firstName} ${p.host.lastName}`.trim() || "Propriétaire" : "Propriétaire";
  const sellerAvatar = p.host?.avatar || initialsAvatar(p.host?.firstName ?? "", p.host?.lastName ?? "");
  const declared = DECLARED
    .map((d) => ({ ...d, v: Number((p.analytics ?? {})[d.key] ?? 0) }))
    .filter((d) => Number.isFinite(d.v) && d.v > 0);
  const kindLabel = reprise ? "Reprise de bail" : TX_LABEL[p.transactionType];
  const hasCommission = !!(p.commission && p.activePrimeChf);
  /* L'adresse exacte n'est jamais affichée : la rue, sans numéro. */
  const location = [p.address ? stripHouseNumber(p.address) : "", formatLocality(p.postalCode, p.city)].filter(Boolean).join(", ");
  /* Location : avec des charges renseignées, le prix est le loyer NET
     (migration 013). Sans elles (annonces antérieures), on ne qualifie pas. */
  const rentCharges = p.transactionType === "location-lt" ? chargesLabel(p.monthlyCharges) : null;
  const rentTotal = rentCharges && p.monthlyCharges ? p.price + p.monthlyCharges : null;
  const status = p.listingStatus ?? "disponible";
  const available = reprise?.availableFrom ?? p.availableFrom ?? null;
  /* Recommander n'a de sens que sur un bien encore disponible (ou réservé). */
  const showApporteur = hasCommission && !isOwner && (status === "disponible" || status === "reserve");
  /* Confiance : conseils de sécurité et signalement, pour les visiteurs. En
     location, juste sous le prix (c'est là que se jouent les arnaques) ; en
     vente, avant le copilote. Sans migration 014 : « indisponible ». */
  const trustBlock = isOwner ? null : (
    <div className="mt-10">
      <SafetyTips transactionType={p.transactionType} />
      <div className="mt-1.5">
        <ReportListing propertyId={p.id} available={reportable} />
      </div>
    </div>
  );

  /* Chiffres clés : la valeur en grand, le libellé accordé dessous. */
  const keyFacts = [
    { icon: Home, value: TYPE_LABEL[p.type] ?? p.type, label: "Type de bien" },
    p.rooms ? { icon: DoorOpen, value: roomsNumber(p.rooms), label: p.rooms < 2 ? "pièce" : "pièces" } : null,
    p.area > 0 ? { icon: Maximize, value: `${formatNumber(p.area)} m²`, label: "Surface" } : null,
    p.bedrooms > 0 ? { icon: BedDouble, value: formatNumber(p.bedrooms), label: plural(p.bedrooms, "chambre", "chambres") } : null,
    p.bathrooms > 0 ? { icon: Bath, value: formatNumber(p.bathrooms), label: plural(p.bathrooms, "salle d'eau", "salles d'eau") } : null,
    p.floor != null ? { icon: Layers, value: p.floor === 0 ? "Rez" : p.floor < 0 ? formatFloor(p.floor) : `${p.floor}${p.floor === 1 ? "er" : "e"}`, label: p.floor > 0 ? "étage" : "Niveau" } : null,
  ].filter(Boolean) as { icon: typeof Home; value: string; label: string }[];

  return (
    <div className="mx-auto w-full max-w-6xl">
      {/* ── Barre de tête : retour, vues, partage ─────────────────────────── */}
      <div className="flex items-center justify-between gap-3">
        <Link
          href="/explorer"
          className="-ml-2 inline-flex h-10 items-center gap-1.5 rounded-lg px-2.5 text-[14px] font-medium text-secondary-text transition-colors duration-150 hover:bg-subtle hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring max-md:min-h-11"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden /> Explorer
        </Link>
        <div className="flex items-center gap-3">
          {views > 0 && (
            <span className="inline-flex items-center gap-1.5 text-[13px] tabular-nums text-muted-foreground" title="Vues de l'annonce">
              <Eye className="h-4 w-4" aria-hidden /> {formatNumber(views)} {plural(views, "vue", "vues")}
            </span>
          )}
          {!isOwner && (
            <FavoritesProvider state={favorites}>
              <FavoriteButton propertyId={p.id} variant="button" />
            </FavoritesProvider>
          )}
          <ShareButton
            path={`/explorer/${p.id}`}
            title={p.title}
            propertyId={p.id}
            className="max-md:h-11"
            text={`${kindLabel} à ${p.city} : ${p.title}`}
          />
        </div>
      </div>

      {isOwner && (
        <div role={justSaved ? "status" : undefined} className="mt-4 flex flex-col gap-3 rounded-xl border border-leman-border bg-leman-soft px-4 py-3.5 text-[14px] sm:flex-row sm:items-center">
          <div className="flex min-w-0 flex-1 items-start gap-2.5">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-leman" aria-hidden />
            <p className="text-leman-text">
              {justSaved === "publie" ? (
                <span className="font-semibold">Votre annonce est en ligne. </span>
              ) : justSaved === "modifie" ? (
                <span className="font-semibold">Modifications enregistrées. </span>
              ) : (
                <span className="font-semibold">C&apos;est votre annonce. </span>
              )}
              Elle est visible de tous ; les demandes arrivent dans vos Demandes.
              {p.commission ? ` Commission : ${commissionLabel(p.commission)}.` : " Aucune commission : les apporteurs ne la recommandent pas encore."}
              {views > 0 ? ` ${formatNumber(views)} ${plural(views, "vue", "vues")}.` : ""}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button asChild size="sm" variant="outline" className="max-md:h-11">
              <Link href={`/publier?edit=${p.id}`}>Modifier</Link>
            </Button>
            <Button asChild size="sm" variant="outline" className="max-md:h-11">
              <Link href="/tableau-de-bord"><LayoutDashboard className="h-4 w-4" aria-hidden /> Statistiques</Link>
            </Button>
            <Button asChild size="sm" variant="outline" className="max-md:h-11">
              <Link href="/mes-biens"><Settings2 className="h-4 w-4" aria-hidden /> Mes biens</Link>
            </Button>
          </div>
        </div>
      )}

      <TrackView propertyId={p.id} />

      {/* ── Titre ─────────────────────────────────────────────────────────── */}
      <header className="mt-5 md:mt-6">
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant="outline">{kindLabel}</Badge>
          <Badge variant="outline">{TYPE_LABEL[p.type] ?? p.type}</Badge>
          <ListingStatusBadge status={status} />
          {p.verifiedAt ? <VerifiedBadge /> : null}
          {hasCommission && p.commission ? (
            <a href="#recommander" className="rounded-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring">
              <Badge variant="prime">Commission {commissionLabel(p.commission)}</Badge>
            </a>
          ) : null}
        </div>
        <h1 className="mt-3 max-w-4xl text-balance text-[24px] font-semibold leading-[1.2] tracking-[-0.02em] text-foreground md:text-[28px]">
          {p.title}
        </h1>
        {location && (
          <p className="mt-1.5 flex items-center gap-1.5 text-[15px] text-muted-foreground">
            <MapPin className="h-4 w-4 shrink-0" aria-hidden />{location}
          </p>
        )}
        {p.verifiedAt ? <VerifiedNote verifiedAt={p.verifiedAt} /> : null}
      </header>

      {/* ── Galerie ───────────────────────────────────────────────────────── */}
      <section aria-label="Photos" className="mt-5 md:mt-6">
        <Gallery images={images} title={p.title} hasVideo={!!video} />
      </section>

      <div className="mt-8 grid gap-10 lg:grid-cols-[minmax(0,1fr)_360px] lg:gap-12">
        {/* ── Contenu ──────────────────────────────────────────────────── */}
        <div className="min-w-0">
          {/* Prix et chiffres clés */}
          <section aria-label="Prix et chiffres clés">
            <p className="text-[13px] font-medium text-muted-foreground">
              {p.transactionType === "vente" ? "Prix de vente" : p.transactionType === "location-ct" ? "Prix par nuit" : rentCharges ? "Loyer mensuel net" : "Loyer mensuel"}
            </p>
            <p className="mt-1.5 text-[28px] font-semibold leading-none tracking-[-0.02em] tabular-nums text-foreground md:text-[32px]">
              {chfPrice(p.price)}
              <span className="ml-1 text-[16px] font-normal tracking-normal text-muted-foreground">{PRICE_UNIT[p.transactionType]}</span>
            </p>
            {rentCharges && (
              <p className="mt-2 text-[15px] tabular-nums text-secondary-text">
                {rentCharges}
                {rentTotal ? <span className="text-muted-foreground"> · soit {formatNumber(rentTotal)} CHF charges comprises</span> : null}
              </p>
            )}
            <p className="mt-2 text-[13px] leading-relaxed text-muted-foreground">
              {pricePerM2 ? <span className="tabular-nums">{chfPrice(pricePerM2)} / m² · </span> : null}
              Proposé par son propriétaire, sans commission d&apos;agence
            </p>
            {status !== "disponible" && (
              <p role="status" className="mt-3 rounded-lg border bg-subtle px-3 py-2 text-[13px] text-secondary-text">
                {status === "reserve"
                  ? "Ce bien est réservé : le propriétaire peut encore recevoir des demandes, si la réservation n'aboutit pas."
                  : `Ce bien est ${STATUS_LABEL[status].toLowerCase()}. L'annonce reste visible pour mémoire.`}
              </p>
            )}

            <dl className={`mt-6 grid gap-px overflow-hidden rounded-xl border bg-border ${FACT_COLS[keyFacts.length] ?? FACT_COLS[4]}`}>
              {keyFacts.map((f, i) => (
                <div key={f.label} className={`flex min-w-0 flex-col-reverse gap-1 bg-card p-4 sm:p-5 ${keyFacts.length === 5 && i === 0 ? "max-sm:col-span-2" : ""}`}>
                  <dt className="flex items-center gap-1.5 text-[13px] text-muted-foreground">
                    <f.icon className="h-3.5 w-3.5 shrink-0" aria-hidden />{f.label}
                  </dt>
                  <dd className="hyphens-auto break-words text-[18px] font-semibold leading-tight tracking-[-0.01em] tabular-nums text-foreground">{f.value}</dd>
                </div>
              ))}
            </dl>
            {available && !reprise && (
              <p className="mt-3 flex items-center gap-2 text-[14px] text-secondary-text">
                <CalendarDays className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />
                Disponible dès le <span className="font-semibold text-foreground">{frDay(available)}</span>
              </p>
            )}
          </section>

          {p.transactionType !== "vente" && trustBlock}

          {reprise && (
            <Section title="Reprise de bail">
              <div className="rounded-xl border bg-card p-5">
                <dl className="flex flex-wrap gap-x-10 gap-y-3">
                  {reprise.availableFrom && (
                    <div><dt className="text-[13px] text-muted-foreground">Libre dès le</dt><dd className="mt-0.5 text-[15px] font-semibold">{frDay(reprise.availableFrom)}</dd></div>
                  )}
                  {reprise.regie && (
                    <div><dt className="text-[13px] text-muted-foreground">Régie</dt><dd className="mt-0.5 text-[15px] font-semibold">{reprise.regie}</dd></div>
                  )}
                </dl>
                <p className="mt-3 max-w-2xl text-[14px] leading-relaxed text-secondary-text">
                  Le locataire actuel part et cherche un remplaçant. Si votre dossier convient, le bail se conclut ensuite
                  directement avec la régie, aux mêmes conditions. Écrivez-lui pour visiter.
                </p>
              </div>
            </Section>
          )}

          {p.description && (
            <Section title="À propos de ce bien">
              <p className="max-w-2xl whitespace-pre-line text-[15px] leading-[1.7] text-secondary-text">{p.description}</p>
            </Section>
          )}

          {p.amenities.length > 0 && (
            <Section title="Équipements" aside={`${p.amenities.length} ${plural(p.amenities.length, "équipement", "équipements")}`}>
              <ul className="grid gap-x-8 sm:grid-cols-2">
                {p.amenities.map((a) => (
                  <li key={a} className="flex items-center gap-3 border-b py-3 text-[15px] text-foreground md:text-sm">
                    <Check className="h-4 w-4 shrink-0 text-leman" aria-hidden />
                    {a}
                  </li>
                ))}
              </ul>
            </Section>
          )}

          {hasPoint && (
            <Section id="situation" title="Situation">
              <LocationMap lat={p.lat!} lng={p.lng!} precision={geoPrecision} locality={formatLocality(p.postalCode, p.city)} />
            </Section>
          )}

          {video && (
            <Section id="video" title="Visite en vidéo">
              <div className="overflow-hidden rounded-xl border bg-ink">
                <TrackedVideo src={video} poster={cover} propertyId={p.id} />
              </div>
            </Section>
          )}

          {declared.length > 0 && (
            <Section title="Chiffres déclarés">
              <dl className="grid gap-3 sm:grid-cols-3">
                {declared.map((d) => (
                  <div key={d.key} className="rounded-xl border bg-card p-4">
                    <dt className="text-[13px] text-muted-foreground">{d.label}</dt>
                    <dd className="mt-1 text-[18px] font-semibold tracking-[-0.01em] tabular-nums">{d.fmt(d.v)}</dd>
                  </div>
                ))}
              </dl>
              <p className="mt-3 text-[12px] text-muted-foreground">Chiffres déclarés par le propriétaire, non vérifiés par E-Dome.</p>
            </Section>
          )}

          {p.transactionType === "vente" && p.price > 0 && !isOwner && (
            <Section title="Puis-je me l'offrir ?" aside="Calcul indicatif">
              <AffordabilityCard price={p.price} />
            </Section>
          )}

          {p.transactionType === "vente" && trustBlock}

          <section className="mt-10 flex flex-col gap-4 rounded-xl border bg-card p-5 sm:flex-row sm:items-center sm:p-6">
            <div className="min-w-0 flex-1">
              <h2 className="text-[15px] font-semibold leading-snug tracking-[-0.01em]">Une question sur ce bien ?</h2>
              <p className="mt-1 text-[13px] leading-relaxed text-muted-foreground">Prix, quartier, financement : le copilote analyse ce bien avec vous.</p>
            </div>
            <CopilotButton
              label="Analyser avec le copilote"
              prompt={`Analyse ce bien : « ${p.title} », ${TX_LABEL[p.transactionType].toLowerCase()} à ${formatLocality(p.postalCode, p.city)}, ${chfPrice(p.price)}${PRICE_UNIT[p.transactionType]}${rentCharges ? ` ${rentCharges}` : ""}${p.rooms ? `, ${formatRooms(p.rooms)}` : ""}${p.area ? `, ${p.area} m²` : ""}${p.bedrooms ? `, ${p.bedrooms} ${plural(p.bedrooms, "chambre", "chambres")}` : ""}. Le prix est-il cohérent pour la région, et quelles questions poser au propriétaire ?`}
            />
          </section>

          <p className="mt-6 max-w-2xl text-[12px] leading-relaxed text-muted-foreground">
            Annonce publiée par son propriétaire. E-Dome ne négocie aucun prix, ne signe aucun mandat et ne représente
            aucune partie.
          </p>
        </div>

        {/* ── Colonne d'action ─────────────────────────────────────────── */}
        <aside className="space-y-4 lg:sticky lg:top-6 lg:self-start">
          <div id="contact" className="scroll-mt-6 rounded-xl border bg-card">
            <div className="border-b p-5">
              <h2 className="text-[15px] font-semibold leading-snug tracking-[-0.01em]">Contacter le propriétaire</h2>
              <p className="mt-2 text-[24px] font-semibold leading-none tracking-[-0.02em] tabular-nums">
                {chfPrice(p.price)}
                <span className="text-[14px] font-normal tracking-normal text-muted-foreground">{PRICE_UNIT[p.transactionType]}</span>
              </p>
              {rentCharges && <p className="mt-1.5 text-[13px] tabular-nums text-secondary-text">{rentCharges}</p>}
              <p className="mt-1.5 text-[13px] text-muted-foreground">{pricePerM2 ? `${chfPrice(pricePerM2)} / m² · ` : ""}Sans commission d&apos;agence</p>
            </div>
            <div className="p-5">
              {isOwner ? (
                <p className="text-[14px] text-muted-foreground">
                  Les visiteurs vous écrivent d&apos;ici. Retrouvez leurs messages dans{" "}
                  <Link href="/demandes" className="font-medium text-leman hover:underline">Demandes</Link>.
                </p>
              ) : (
                <InquiryForm
                  propertyId={p.id}
                  propertyTitle={p.title}
                  defaults={user ? { name: `${user.firstName} ${user.lastName}`.trim(), email: user.email ?? "" } : null}
                  dossierPct={dossierPct}
                />
              )}
            </div>
            <div className="flex items-center gap-3 border-t px-5 py-4">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={sellerAvatar} alt="" className="h-10 w-10 shrink-0 rounded-full border object-cover" />
              <div className="min-w-0 flex-1">
                <p className="truncate text-[14px] font-medium">{sellerName}</p>
                <p className="text-[12px] text-muted-foreground">Propriétaire · vend sans agence</p>
              </div>
            </div>
          </div>

          {showApporteur && p.commission && p.activePrimeChf ? (
            <div id="recommander" className="scroll-mt-6">
              <ApporteurCard propertyId={p.id} title={p.title} city={p.city} terms={p.commission} estimateChf={p.activePrimeChf} member={!!user} transactionType={p.transactionType} autoLink={sp.lien === "1"} />
            </div>
          ) : null}
        </aside>
      </div>

      {/* ── Mobile : l'action toujours à portée de pouce ───────────────────
          Un lien reçu par WhatsApp s'ouvre sur téléphone : le formulaire est
          en bas de page, la barre y mène en un geste. Posée au-dessus de la
          barre de navigation mobile. */}
      {!isOwner && (
        <>
          <div aria-hidden className="h-24 md:hidden" />
          <div
            className="fixed inset-x-0 z-30 border-t bg-card px-4 py-2.5 md:hidden"
            style={{ bottom: "calc(62px + env(safe-area-inset-bottom))" }}
          >
            <div className="flex items-center gap-2">
              <div className="min-w-0 flex-1">
                <p className="truncate text-[16px] font-semibold leading-tight tracking-[-0.01em] tabular-nums">
                  {chfPrice(p.price)}<span className="text-[13px] font-normal text-muted-foreground">{PRICE_UNIT[p.transactionType]}</span>
                </p>
                <p className="truncate text-[12px] text-muted-foreground">{rentCharges ?? `${p.city} · sans frais d'agence`}</p>
              </div>
              {showApporteur ? (
                <Button asChild variant="outline" className="h-11 shrink-0 px-3">
                  <a href="#recommander">Recommander</a>
                </Button>
              ) : null}
              <Button asChild className="h-11 shrink-0 px-4">
                <a href="#contact">Contacter</a>
              </Button>
            </div>
          </div>
        </>
      )}
    </div>
  );
}

const slug = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

/* Une section de la fiche : séparateur, titre (h2), contenu. */
function Section({
  title, aside, id, children,
}: {
  title: string;
  aside?: string;
  id?: string;
  children: React.ReactNode;
}) {
  const headingId = `${id ?? slug(title)}-titre`;
  return (
    <section id={id} aria-labelledby={headingId} className="mt-10 scroll-mt-6 border-t pt-8">
      <div className="mb-4 flex items-baseline justify-between gap-3">
        <h2 id={headingId} className="text-[18px] font-semibold leading-[1.3] tracking-[-0.01em] text-foreground md:text-[20px]">
          {title}
        </h2>
        {aside && <span className="text-[13px] text-muted-foreground">{aside}</span>}
      </div>
      {children}
    </section>
  );
}
