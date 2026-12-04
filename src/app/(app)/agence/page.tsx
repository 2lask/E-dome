import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { BadgeCheck, ChevronDown, Clock3, Coins, Inbox, Building2, Radar, Plus, ArrowRight, Megaphone, Handshake, Users } from "lucide-react";
import { getCurrentUser } from "@/lib/supabase/current-user";
import { getMyAgency, getMyAgencyStats } from "@/lib/supabase/agency-actions";
import { listMySearches } from "@/lib/supabase/search-actions";
import { AgencyForm } from "@/components/agence/agency-form";
import { ShareButton } from "@/components/listing/share-button";
import { SearchCard } from "@/components/recherches/search-card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { StatCard, StatGrid } from "@/components/ui/stat-card";
import { formatNumber } from "@/lib/format";

export const metadata: Metadata = { title: "Espace agence", robots: { index: false, follow: false } };

/* ── /agence — le programme d'apporteurs clé en main ─────────────────────────
   Les agences paient déjà des apporteurs (souvent plusieurs milliers de francs
   par mandat de vente), chacune avec un programme maison : bouche-à-oreille,
   pas de suivi, pas de lien à partager. Ici : une page publique à leur nom,
   des récompenses fixes pour chaque vendeur présenté, des primes sur leurs
   biens, et le suivi de chaque recommandation. Formule pilote gratuite. */

export default async function AgencePage() {
  const user = await getCurrentUser();
  if (!user) redirect("/auth/connexion?redirect=%2Fagence");
  const { agency, ready } = await getMyAgency();

  if (!agency) {
    return (
      <div className="mx-auto w-full max-w-3xl">
        <PageHeader
          className="mb-8"
          eyebrow="Espace agence"
          title="Votre programme d'apporteurs, prêt en deux minutes"
          description="Vous récompensez déjà ceux qui vous amènent un vendeur. Donnez-leur une page à votre nom, un montant clair et un suivi : chaque client, voisin ou artisan de votre région devient un apporteur."
        />

        <ul className="mb-8 grid divide-y rounded-xl border bg-card sm:grid-cols-3 sm:divide-x sm:divide-y-0">
          {[
            { icon: Megaphone, t: "Une page à votre nom", d: "Vos récompenses, vos biens, votre zone — un lien à partager partout." },
            { icon: Coins, t: "Des montants fixes", d: "Vous fixez la récompense (50 à 3'000 CHF), due seulement si vous acceptez le contact." },
            { icon: Inbox, t: "Chaque recommandation suivie", d: "Horodatée, avec l'accord du vendeur ; ses coordonnées s'ouvrent quand vous acceptez." },
          ].map(({ icon: Icon, t, d }) => (
            <li key={t} className="p-5">
              <Icon className="h-4 w-4 text-muted-foreground" aria-hidden />
              <p className="mt-3 text-sm font-medium">{t}</p>
              <p className="mt-1 text-[13px] leading-relaxed text-muted-foreground">{d}</p>
            </li>
          ))}
        </ul>

        <Card>
          <CardHeader className="border-b">
            <h2 className="text-[16px] font-semibold leading-snug tracking-[-0.012em] text-foreground">Créer la fiche de votre agence</h2>
            <CardDescription>Formule pilote : gratuite pour les premières agences. Aucun tarif ne sera facturé sans votre accord préalable.</CardDescription>
          </CardHeader>
          <CardContent className="pt-5 sm:pt-6">
            {ready ? (
              <AgencyForm />
            ) : (
              <p role="status" className="rounded-lg chip-warning-soft px-3 py-2.5 text-[13px]">La base doit être mise à jour (migration 006) avant de créer une agence.</p>
            )}
          </CardContent>
        </Card>
      </div>
    );
  }

  const [stats, mine] = await Promise.all([getMyAgencyStats(), listMySearches()]);
  const sellerSearches = mine.filter((s) => s.kind === "vendeurs" && s.active);
  const topReward = sellerSearches.reduce((m, s) => Math.max(m, s.rewardChf), 0);

  return (
    <div className="mx-auto w-full max-w-6xl">
      <PageHeader
        className="mb-8"
        eyebrow="Espace agence"
        title={agency.name}
        description={
          <span className="flex flex-wrap items-center gap-2 text-[13px]">
            {agency.verified ? (
              <Badge variant="leman"><BadgeCheck className="h-3.5 w-3.5" aria-hidden />Agence vérifiée</Badge>
            ) : (
              <Badge variant="secondary"><Clock3 className="h-3.5 w-3.5" aria-hidden />{agency.uidNumber ? "Vérification en cours" : "Ajoutez votre numéro IDE pour être vérifiée"}</Badge>
            )}
            <span>{agency.city}</span>
            <span aria-hidden>·</span>
            <span>Formule {agency.plan === "pro" ? "Pro" : "pilote (gratuite)"}</span>
          </span>
        }
        actions={
          <>
            <ShareButton
              path={`/agences/${agency.slug}`}
              title={`Programme d'apporteurs — ${agency.name}`}
              text={topReward
                ? `Vous connaissez quelqu'un qui vend son bien dans la région de ${agency.city} ? ${agency.name} vous offre jusqu'à ${formatNumber(topReward)} CHF.`
                : `Le programme d'apporteurs de ${agency.name} sur E-Dome`}
            />
            <Button asChild variant="outline"><Link href={`/agences/${agency.slug}`}>Voir ma page publique</Link></Button>
          </>
        }
      />

      <StatGrid className="mb-4">
        <StatCard icon={Radar} label="Recherches de vendeurs" value={formatNumber(stats.sellerSearches)} />
        <StatCard icon={Users} label="Vendeurs présentés" value={formatNumber(stats.proposals)} hint={`${formatNumber(stats.pending)} à décider`} />
        <StatCard
          icon={Handshake}
          label="Acceptés"
          value={formatNumber(stats.accepted)}
          hint={<><span className="font-semibold tabular-nums text-laiton">{formatNumber(stats.dueChf)} CHF</span> de récompenses</>}
        />
        <StatCard icon={Building2} label="Biens en ligne" value={formatNumber(stats.listings)} hint={`${formatNumber(stats.primedListings)} avec prime`} />
      </StatGrid>

      {stats.pending > 0 && (
        <Link href="/demandes" className="flex min-h-11 items-center gap-3 rounded-xl border border-warning/30 chip-warning-soft px-4 py-3 text-[13px] transition-colors hover:border-warning/60 md:text-sm">
          <Inbox className="h-4 w-4 shrink-0" aria-hidden />
          <span className="flex-1"><span className="font-semibold">{stats.pending} vendeur{stats.pending > 1 ? "s" : ""} présenté{stats.pending > 1 ? "s" : ""}</span> attend{stats.pending > 1 ? "ent" : ""} votre décision.</span>
          <ArrowRight className="h-4 w-4 shrink-0" aria-hidden />
        </Link>
      )}

      <section className="mt-10" aria-labelledby="agence-recompenses">
        <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div className="max-w-2xl">
            <h2 id="agence-recompenses" className="text-[18px] font-semibold leading-[1.3] tracking-[-0.01em] md:text-[20px]">Vos récompenses pour un vendeur présenté</h2>
            <p className="mt-1 text-[13px] text-muted-foreground">Une recherche par zone ou par type de bien. Elles s&apos;affichent sur votre page et dans les Recherches.</p>
          </div>
          <Button asChild className="w-fit shrink-0"><Link href="/recherches/nouvelle?type=vendeurs"><Plus className="h-4 w-4" aria-hidden />Nouvelle récompense</Link></Button>
        </div>
        {sellerSearches.length === 0 ? (
          <EmptyState
            icon={Radar}
            title="Aucune récompense en ligne"
            description={`Commencez par une : « 1'500 CHF pour tout propriétaire vendeur présenté à ${agency.city} ».`}
          />
        ) : (
          <div className="grid gap-3 sm:grid-cols-2 sm:gap-4 lg:grid-cols-3">
            {sellerSearches.map((s) => <SearchCard key={s.id} s={s} />)}
          </div>
        )}
      </section>

      <section className="mt-10 grid gap-3 sm:gap-4 md:grid-cols-2">
        <Link href="/mes-biens" className="group flex items-start gap-3 rounded-xl border bg-card p-5 transition-colors hover:border-border-strong">
          <Building2 className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />
          <span className="min-w-0 flex-1">
            <span className="block text-[15px] font-semibold leading-snug group-hover:underline">Vos biens et leurs primes</span>
            <span className="mt-1 block text-[13px] leading-relaxed text-muted-foreground">Posez une prime sur un bien difficile : tout le réseau cherche l&apos;acheteur ou le locataire.</span>
          </span>
          <ArrowRight className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />
        </Link>
        <Link href="/publier" className="group flex items-start gap-3 rounded-xl border bg-card p-5 transition-colors hover:border-border-strong">
          <Plus className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />
          <span className="min-w-0 flex-1">
            <span className="block text-[15px] font-semibold leading-snug group-hover:underline">Publier un bien</span>
            <span className="mt-1 block text-[13px] leading-relaxed text-muted-foreground">Il apparaît dans l&apos;Explorer et sur votre page d&apos;agence.</span>
          </span>
          <ArrowRight className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />
        </Link>
      </section>

      <details className="group mt-10 rounded-xl border bg-card">
        <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-3 rounded-xl px-5 py-4 text-[15px] font-semibold [&::-webkit-details-marker]:hidden">
          Modifier la fiche de l&apos;agence
          <ChevronDown className="h-4 w-4 text-muted-foreground transition-transform duration-150 group-open:rotate-180" aria-hidden />
        </summary>
        <div className="border-t px-5 py-5 sm:px-6 sm:py-6"><AgencyForm initial={agency} /></div>
      </details>

      <p className="mt-6 max-w-2xl text-[12px] leading-relaxed text-muted-foreground">
        Formule pilote gratuite. La formule à frais fixes (sans commission sur vos ventes) sera annoncée avant toute
        facturation, et seulement avec votre accord. E-Dome prélève 12 % (3 CHF minimum) sur chaque récompense acceptée,
        à la charge de l&apos;apporteur.
      </p>
    </div>
  );
}
