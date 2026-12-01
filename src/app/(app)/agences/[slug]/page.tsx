import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, BadgeCheck, Globe, Phone, Mail, MapPin, UserPlus } from "lucide-react";
import { getCurrentUser } from "@/lib/supabase/current-user";
import { getAgencyBySlug } from "@/lib/supabase/agency-actions";
import { listActiveSearchesByAuthor } from "@/lib/supabase/search-actions";
import { listPublicPropertiesByHost } from "@/lib/supabase/property-actions";
import { SearchCard } from "@/components/recherches/search-card";
import { ListingCard } from "@/components/listing/listing-card";
import { ShareButton } from "@/components/listing/share-button";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { apporteurNetChf } from "@/lib/my-property";
import { formatNumber } from "@/lib/format";

/* ── /agences/[slug] — la page publique du programme d'une agence ────────────
   Ce que l'agence partage partout (site, signature e-mail, vitrine, WhatsApp) :
   « vous connaissez un vendeur ? voici ce qu'on vous offre ». Les récompenses
   d'abord, puis les biens avec prime, puis l'agence elle-même. */

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const a = await getAgencyBySlug((await params).slug);
  if (!a) return { title: "Agence introuvable" };
  return {
    title: `${a.name} — programme d'apporteurs`,
    description: `Présentez un vendeur ou un acheteur à ${a.name} (${a.city}) et touchez une récompense fixe.`,
  };
}

export default async function AgencyPublicPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const agency = await getAgencyBySlug(slug);
  if (!agency) notFound();
  const [user, searches, listings] = await Promise.all([
    getCurrentUser(),
    listActiveSearchesByAuthor(agency.ownerId),
    listPublicPropertiesByHost(agency.ownerId),
  ]);
  const sellerSearches = searches.filter((s) => s.kind === "vendeurs");
  const primed = listings.filter((p) => p.activePrimeChf);
  const others = listings.filter((p) => !p.activePrimeChf);
  const topReward = Math.max(0, ...sellerSearches.map((s) => s.rewardChf), ...primed.map((p) => p.activePrimeChf ?? 0));
  const isOwner = user?.id === agency.ownerId;

  const chip = "inline-flex min-h-9 items-center gap-1.5 rounded-lg border bg-card px-3 transition-colors hover:border-border-strong max-md:min-h-11";
  const h2 = "mb-4 text-[18px] font-semibold leading-[1.3] tracking-[-0.01em] md:text-[20px]";

  return (
    <div className="mx-auto w-full max-w-6xl">
      <Link href="/agences" className="-ml-2 inline-flex min-h-11 items-center gap-1.5 rounded-lg px-2 text-[13px] text-muted-foreground transition-colors hover:text-foreground md:min-h-9">
        <ArrowLeft className="h-4 w-4" aria-hidden /> Agences
      </Link>

      {isOwner && (
        <div className="mt-4 flex flex-col gap-3 rounded-xl border border-leman-border bg-leman-soft px-4 py-3 text-[13px] text-leman-text sm:flex-row sm:items-center">
          <p className="flex-1"><span className="font-semibold">C&apos;est votre page publique.</span> Partagez-la : chaque partage recrute des apporteurs.</p>
          <Button asChild size="sm" variant="outline" className="w-fit"><Link href="/agence">Espace agence</Link></Button>
        </div>
      )}

      <header className="mt-6 grid gap-6 lg:grid-cols-[minmax(0,1fr)_360px]">
        <div className="min-w-0">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="eyebrow">Programme d&apos;apporteurs</p>
              <h1 className="mt-2 text-[24px] font-semibold leading-[1.2] tracking-[-0.02em] md:text-[28px]">{agency.name}</h1>
            </div>
            <ShareButton
              path={`/agences/${agency.slug}`}
              title={`${agency.name} — programme d'apporteurs`}
              text={topReward
                ? `Vous connaissez quelqu'un qui vend ou cherche un bien vers ${agency.city} ? ${agency.name} offre jusqu'à ${formatNumber(topReward)} CHF.`
                : `Le programme d'apporteurs de ${agency.name}`}
            />
          </div>
          <p className="mt-3 flex flex-wrap items-center gap-2 text-[13px] text-muted-foreground">
            {agency.verified && (
              <Badge variant="leman"><BadgeCheck className="h-3.5 w-3.5" aria-hidden />Agence vérifiée</Badge>
            )}
            <span className="inline-flex items-center gap-1"><MapPin className="h-3.5 w-3.5" aria-hidden />{agency.zone || agency.city}</span>
          </p>
          {agency.description && <p className="mt-4 max-w-2xl whitespace-pre-line text-[15px] leading-relaxed text-secondary-text md:text-sm">{agency.description}</p>}
          <ul className="mt-4 flex flex-wrap gap-2 text-[13px] text-secondary-text">
            {agency.website && <li><a href={agency.website} rel="noopener nofollow" target="_blank" className={chip}><Globe className="h-4 w-4 text-muted-foreground" aria-hidden />Site web</a></li>}
            {agency.phone && <li><a href={`tel:${agency.phone.replace(/\s/g, "")}`} className={chip}><Phone className="h-4 w-4 text-muted-foreground" aria-hidden />{agency.phone}</a></li>}
            {agency.publicEmail && <li><a href={`mailto:${agency.publicEmail}`} className={`${chip} max-w-full`}><Mail className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden /><span className="truncate">{agency.publicEmail}</span></a></li>}
          </ul>
        </div>

        <Card className="p-5 sm:p-6 lg:self-start">
          <p className="text-[13px] font-medium text-muted-foreground">Récompense, jusqu&apos;à</p>
          <p className={`mt-2 text-[28px] font-semibold leading-none tracking-[-0.02em] tabular-nums ${topReward ? "text-laiton" : "text-foreground"}`}>{topReward ? `${formatNumber(topReward)} CHF` : "—"}</p>
          <p className="mt-3 text-[13px] leading-relaxed text-muted-foreground">
            {topReward
              ? <>pour une personne présentée et acceptée. Vous touchez <span className="font-semibold tabular-nums text-foreground">{formatNumber(apporteurNetChf(topReward))} CHF</span> net.</>
              : "L'agence n'a pas encore publié de récompense."}
          </p>
          {sellerSearches[0] && (
            <Button asChild className="mt-5 w-full">
              <Link href={user ? `/recherches/${sellerSearches[0].id}` : `/auth/inscription?redirect=${encodeURIComponent(`/recherches/${sellerSearches[0].id}`)}`}>
                <UserPlus className="h-4 w-4" aria-hidden />Présenter un vendeur
              </Link>
            </Button>
          )}
        </Card>
      </header>

      <section className="mt-10">
        <h2 className={h2}>Comment ça marche</h2>
        <ol className="grid divide-y rounded-xl border bg-card sm:grid-cols-3 sm:divide-x sm:divide-y-0">
          {[
            { t: "Vous présentez", d: "Un voisin, un client, un proche qui vend — avec son accord." },
            { t: "L'agence décide", d: "Elle accepte le contact (ses coordonnées s'ouvrent alors) ou le refuse." },
            { t: "La récompense est due", d: "Montant fixe annoncé ici, dû à l'acceptation — pas à la vente." },
          ].map(({ t, d }, i) => (
            <li key={t} className="flex gap-4 p-5">
              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full border text-[12px] font-medium tabular-nums text-muted-foreground">{i + 1}</span>
              <span className="min-w-0">
                <span className="block text-sm font-medium">{t}</span>
                <span className="mt-1 block text-[13px] leading-relaxed text-muted-foreground">{d}</span>
              </span>
            </li>
          ))}
        </ol>
      </section>

      {sellerSearches.length > 0 && (
        <section className="mt-10">
          <h2 className={h2}>Récompenses pour un vendeur présenté</h2>
          <div className="grid gap-3 sm:grid-cols-2 sm:gap-4 lg:grid-cols-3">
            {sellerSearches.map((s) => <SearchCard key={s.id} s={s} />)}
          </div>
        </section>
      )}

      {primed.length > 0 && (
        <section className="mt-10">
          <h2 className={h2}>Biens avec prime — trouvez l&apos;acheteur ou le locataire</h2>
          <div className="grid gap-3 sm:grid-cols-2 sm:gap-4 lg:grid-cols-3">
            {primed.map((p) => <ListingCard key={p.id} p={p} />)}
          </div>
        </section>
      )}

      {others.length > 0 && (
        <section className="mt-10">
          <h2 className={h2}>Les autres biens de l&apos;agence</h2>
          <div className="grid gap-3 sm:grid-cols-2 sm:gap-4 lg:grid-cols-3">
            {others.map((p) => <ListingCard key={p.id} p={p} />)}
          </div>
        </section>
      )}

      <p className="mt-10 max-w-2xl text-[12px] leading-relaxed text-muted-foreground">
        Les montants sont fixés par l&apos;agence et dus à l&apos;acceptation du contact — jamais un pourcentage. E-Dome
        met en relation, ne négocie rien et ne représente personne.
        {!agency.verified && " Cette agence n'a pas encore été vérifiée par E-Dome."}
      </p>
    </div>
  );
}
