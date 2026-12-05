import type { Metadata } from "next";
import { pageMetadata } from "@/lib/seo";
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
  if (!a) return { title: "Agence introuvable", robots: { index: false, follow: true } };
  return pageMetadata({
    title: `${a.name} — programme d'apporteurs`,
    description: `Présentez un vendeur ou un acheteur à ${a.name} (${a.city}) et touchez une récompense fixe.`,
    path: `/agences/${a.slug}`,
  });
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

  const chip = "inline-flex min-h-10 items-center gap-1.5 rounded-lg border bg-card px-3.5 transition-colors hover:border-border-strong focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring max-md:min-h-11";
  const h2 = "display-m mb-8 md:mb-10";

  return (
    <div className="mx-auto w-full max-w-6xl">
      <Link href="/agences" className="-ml-2 inline-flex min-h-11 items-center gap-1.5 rounded-lg px-2 text-[13px] text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring md:min-h-9">
        <ArrowLeft className="h-4 w-4" aria-hidden /> Agences
      </Link>

      {isOwner && (
        <div className="mt-4 flex flex-col gap-3 rounded-xl border border-leman-border bg-leman-soft px-4 py-3 text-[13px] text-leman-text sm:flex-row sm:items-center">
          <p className="flex-1"><span className="font-semibold">C&apos;est votre page publique.</span> Partagez-la : chaque partage recrute des apporteurs.</p>
          <Button asChild size="sm" variant="outline" className="w-fit"><Link href="/agence">Espace agence</Link></Button>
        </div>
      )}

      <header className="mt-6 grid gap-10 pb-16 md:mt-10 md:pb-24 lg:grid-cols-[minmax(0,1fr)_360px] lg:gap-16">
        <div className="min-w-0">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="eyebrow">Programme d&apos;apporteurs</p>
              <h1 className="display-l mt-4">{agency.name}</h1>
            </div>
            <ShareButton
              path={`/agences/${agency.slug}`}
              title={`${agency.name} — programme d'apporteurs`}
              text={topReward
                ? `Vous connaissez quelqu'un qui vend ou cherche un bien vers ${agency.city} ? ${agency.name} offre jusqu'à ${formatNumber(topReward)} CHF.`
                : `Le programme d'apporteurs de ${agency.name}`}
              className="max-md:h-11 max-md:px-4"
            />
          </div>
          <p className="mt-5 flex flex-wrap items-center gap-3 text-[14px] text-muted-foreground">
            {agency.verified && (
              <Badge variant="leman"><BadgeCheck className="h-3.5 w-3.5" aria-hidden />Agence vérifiée</Badge>
            )}
            <span className="inline-flex items-center gap-1"><MapPin className="h-3.5 w-3.5" aria-hidden />{agency.zone || agency.city}</span>
          </p>
          {agency.description && <p className="mt-6 max-w-[36rem] whitespace-pre-line text-[17px] leading-[1.6] text-secondary-text">{agency.description}</p>}
          <ul className="mt-6 flex flex-wrap gap-2 text-[13.5px] text-secondary-text">
            {agency.website && <li><a href={agency.website} rel="noopener nofollow" target="_blank" className={chip}><Globe className="h-4 w-4 text-muted-foreground" aria-hidden />Site web</a></li>}
            {agency.phone && <li><a href={`tel:${agency.phone.replace(/\s/g, "")}`} className={chip}><Phone className="h-4 w-4 text-muted-foreground" aria-hidden />{agency.phone}</a></li>}
            {agency.publicEmail && <li><a href={`mailto:${agency.publicEmail}`} className={`${chip} max-w-full`}><Mail className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden /><span className="truncate">{agency.publicEmail}</span></a></li>}
          </ul>
        </div>

        <Card className="p-5 sm:p-6 lg:self-start">
          <p className="text-[13px] font-medium text-muted-foreground">Récompense, jusqu&apos;à</p>
          <p className={`num mt-3 text-[32px] font-semibold leading-none tracking-[-0.025em] ${topReward ? "text-laiton" : "text-foreground"}`}>{topReward ? `${formatNumber(topReward)} CHF` : "—"}</p>
          <p className="mt-3 text-[13px] leading-relaxed text-muted-foreground">
            {topReward
              ? <>pour une personne présentée et acceptée. Vous touchez <span className="num font-semibold text-foreground">{formatNumber(apporteurNetChf(topReward))}&nbsp;CHF</span> net.</>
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

      <section aria-labelledby="agence-comment" className="border-t py-16 md:py-24">
        <h2 id="agence-comment" className={h2}>Comment ça marche</h2>
        <ol className="grid divide-y overflow-hidden rounded-xl border bg-card md:grid-cols-3 md:divide-x md:divide-y-0">
          {[
            { t: "Vous présentez", d: "Un voisin, un client, un proche qui vend — avec son accord." },
            { t: "L'agence décide", d: "Elle accepte le contact (ses coordonnées s'ouvrent alors) ou le refuse." },
            { t: "La récompense est due", d: "Montant fixe annoncé ici, dû à l'acceptation — pas à la vente." },
          ].map(({ t, d }, i) => (
            <li key={t} className="min-w-0 p-6 sm:p-7">
              <span aria-hidden className="num block font-[family-name:var(--font-display)] text-[30px] font-medium leading-none tracking-[-0.02em] text-border-strong">{i + 1}</span>
              <h3 className="mt-5 text-[16px] font-semibold leading-snug tracking-[-0.012em] text-foreground"><span className="sr-only">Étape {i + 1} : </span>{t}</h3>
              <p className="mt-2 text-[14.5px] leading-relaxed text-muted-foreground">{d}</p>
            </li>
          ))}
        </ol>
      </section>

      {sellerSearches.length > 0 && (
        <section className="border-t py-16 md:py-24">
          <h2 className={h2}>Récompenses pour un vendeur présenté</h2>
          <div className="grid gap-3 sm:grid-cols-2 sm:gap-4 lg:grid-cols-3">
            {sellerSearches.map((s) => <SearchCard key={s.id} s={s} />)}
          </div>
        </section>
      )}

      {primed.length > 0 && (
        <section className="border-t py-16 md:py-24">
          <h2 className={h2}>Biens avec prime — trouvez l&apos;acheteur ou le locataire</h2>
          <div className="grid gap-x-6 gap-y-10 sm:grid-cols-2 lg:grid-cols-3">
            {primed.map((p) => <ListingCard key={p.id} p={p} />)}
          </div>
        </section>
      )}

      {others.length > 0 && (
        <section className="border-t py-16 md:py-24">
          <h2 className={h2}>Les autres biens de l&apos;agence</h2>
          <div className="grid gap-x-6 gap-y-10 sm:grid-cols-2 lg:grid-cols-3">
            {others.map((p) => <ListingCard key={p.id} p={p} />)}
          </div>
        </section>
      )}

      <p className="max-w-2xl border-t pb-4 pt-8 text-[12.5px] leading-relaxed text-muted-foreground">
        Les montants sont fixés par l&apos;agence et dus à l&apos;acceptation du contact — jamais un pourcentage. E-Dome
        met en relation, ne négocie rien et ne représente personne.
        {!agency.verified && " Cette agence n'a pas encore été vérifiée par E-Dome."}
      </p>
    </div>
  );
}
