import type { Metadata } from "next";
import Link from "next/link";
import { ArrowUpRight, Info, Lock, Trophy } from "lucide-react";
import { getCurrentUser } from "@/lib/supabase/current-user";
import { loadLiveBoard, type BoardEntry } from "@/lib/supabase/part-reseau-server";
import { MIN_PAYOUT_CHF, POINTS, TIERS, nextStep, openPlaces, pointsToEnter, tierOf } from "@/lib/part-reseau";
import { LivePool } from "@/components/part-reseau/live-pool";
import { PoolSimulator } from "@/components/part-reseau/simulator";
import { PageHeader } from "@/components/ui/page-header";
import { StatCard } from "@/components/ui/stat-card";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { buttonVariants } from "@/components/ui/button";
import { formatNumber } from "@/lib/format";
import { cn } from "@/lib/utils";

export const metadata: Metadata = {
  title: "Classement · La Part du réseau",
  description: "Chaque mois, 20 % du revenu d'E-Dome sont versés aux membres du classement. Le premier touche le plus.",
  robots: { index: false, follow: false },
};
export const dynamic = "force-dynamic";

/* ── /classement — LA PART DU RÉSEAU ─────────────────────────────────────────
   20 % du revenu d'E-Dome, chaque mois, au classement (docs/PROPRIETE-
   COMMUNAUTAIRE.md, V3). Tout est calculé en direct sur les vraies données
   (règlements confirmés) par src/lib/part-reseau.ts. Les noms courts ne sont
   montrés qu'aux membres connectés ; un visiteur voit la cagnotte, les rangs
   et les montants. Programme en préparation : aucun versement tant que le
   règlement n'est pas validé — le bandeau le dit. Non indexé. */

const chf = (n: number) => `${formatNumber(n, n > 0 && n < 100 && n % 1 !== 0 ? 2 : 0)} CHF`;
const rankLabel = (r: number) => (r === 1 ? "1er" : `${r}e`);

export default async function ClassementPage() {
  const user = await getCurrentUser();
  const board = await loadLiveBoard({ viewerId: user?.id ?? null, showNames: !!user });
  const me = user ? board.dist.allocations.find((a) => a.userId === user.id) ?? null : null;
  const step = user && me ? nextStep(board.dist, user.id) : null;
  const toEnter = pointsToEnter(board.dist);
  const places = openPlaces(board.poolChf);
  const nextOpening = board.poolChf < 5000 ? 5000 : board.poolChf < 20000 ? 20000 : null;
  const podium = board.entries.slice(0, 3);

  return (
    <div className="mx-auto w-full max-w-6xl">
      <PageHeader
        variant="display"
        className="mb-6"
        eyebrow="La Part du réseau"
        title="20 % d'E-Dome, versés chaque mois au classement"
        description="Chaque franc que vous faites gagner à E-Dome vous fait monter. Chaque mois, 20 % de ce qu'encaisse E-Dome sont partagés entre les membres du classement : le premier touche le plus."
      />

      <p role="status" className="mb-8 flex items-start gap-3 rounded-lg border bg-card px-4 py-3 text-[13px] text-secondary-text">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-leman" aria-hidden />
        <span>
          <strong className="font-semibold text-foreground">Programme en préparation.</strong> La cagnotte et le classement sont
          calculés en direct sur les vraies données. Les premiers versements démarreront dès que le règlement du programme sera validé.
          Aucune action d&apos;E-Dome n&apos;est attribuée : vous touchez une part du revenu, selon votre rang.
        </span>
      </p>

      {/* La cagnotte */}
      <section aria-labelledby="cagnotte-t" className="mb-10 grid gap-6 rounded-xl border bg-card p-5 sm:p-8 lg:grid-cols-[1.3fr_1fr]">
        <div>
          <h2 id="cagnotte-t" className="eyebrow mb-3">Cagnotte de {board.monthLabel}</h2>
          {board.ready ? (
            <LivePool poolChf={board.poolChf} closesAt={board.closesAt} computedAt={board.computedAt} />
          ) : (
            <p className="text-[15px] text-muted-foreground">
              La cagnotte s&apos;affichera ici en direct dès que les règlements seront actifs.
            </p>
          )}
        </div>
        <div className="grid content-start gap-4 border-t pt-6 lg:border-l lg:border-t-0 lg:pl-8 lg:pt-0">
          <StatCard bare label="Revenu E-Dome ce mois" value={chf(board.revenueChf)} hint="part d'E-Dome sur les commissions réglées" />
          <StatCard
            bare
            label="Reporté du mois dernier"
            value={chf(board.carryInChf)}
            hint={board.historyReady ? "plafonds et arrondis du mois précédent" : "à partir de la première clôture"}
          />
          <div>
            <StatCard bare label="Places payées" value={`${board.places} / ${places}`} hint={`${board.ranked} membre${board.ranked > 1 ? "s" : ""} classé${board.ranked > 1 ? "s" : ""}`} />
            {nextOpening && (
              <div className="mt-3">
                <Progress value={(board.poolChf / nextOpening) * 100} aria-label="Progression vers l'ouverture de nouvelles places" />
                <p className="mt-1.5 text-[12px] text-muted-foreground">
                  {nextOpening === 5000 ? "250" : "1000"} places s&apos;ouvrent dès {formatNumber(nextOpening)} CHF de cagnotte
                </p>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Ma place */}
      <section aria-labelledby="moi-t" className="mb-10">
        <h2 id="moi-t" className="mb-3 text-[17px] font-semibold tracking-[-0.01em]">Ma place</h2>
        {!user ? (
          <div className="flex flex-col items-start gap-4 rounded-xl border bg-card p-5 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-[15px] text-secondary-text">Créez un compte gratuit, recommandez un bien ou publiez le vôtre : votre premier règlement vous fait entrer au classement.</p>
            <Link href="/auth/inscription?redirect=%2Fclassement" className={cn(buttonVariants(), "shrink-0")}>Rejoindre le classement</Link>
          </div>
        ) : me ? (
          <div className="rounded-xl border bg-card p-5 sm:p-6">
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
              <StatCard bare label="Mon rang" value={rankLabel(me.rank)} tone="accent" hint={tierOf(me.rank)?.label} />
              <StatCard bare label="Mes points" value={formatNumber(me.points)} hint="3 derniers mois, pondérés" />
              <StatCard bare label="Ma part ce mois (estimée)" value={chf(me.amountChf)} tone="commission" hint={me.capped ? "limitée par le plafond" : `${(me.share * 100).toFixed(2).replace(".", ",")} % de la cagnotte`} />
              <StatCard bare label="Clôture" value={new Date(board.closesAt).toLocaleDateString("fr-CH", { day: "numeric", month: "long" })} hint="le classement est alors figé" />
            </div>
            {step && (
              <div className="mt-5 rounded-lg bg-leman-soft px-4 py-3 text-[14px] text-leman-text">
                <strong className="font-semibold">Encore {formatNumber(step.pointsNeeded)} points</strong> pour passer {rankLabel(step.targetRank)} :
                {" "}votre part passerait à <span className="num font-semibold">{chf(step.amountAtTarget)}</span> ce mois-ci.
                <span className="block text-[12px] opacity-90">1 point = 1 CHF que vous faites gagner à E-Dome.</span>
              </div>
            )}
            {me.rank === 1 && <p className="mt-5 rounded-lg bg-leman-soft px-4 py-3 text-[14px] font-medium text-leman-text">Vous êtes en tête du classement. Restez-y jusqu&apos;à la clôture.</p>}
          </div>
        ) : (
          <div className="flex flex-col items-start gap-4 rounded-xl border bg-card p-5 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-[15px] text-secondary-text">
              Vous n&apos;êtes pas encore classé. {toEnter > 1 ? `Il faut ${formatNumber(toEnter)} points pour entrer dans les places payées.` : "Un premier règlement confirmé suffit pour entrer."}
            </p>
            <Link href="/apporteurs" className={cn(buttonVariants(), "shrink-0")}>Gagner mes premiers points</Link>
          </div>
        )}
      </section>

      {/* Podium */}
      {podium.length > 0 && (
        <section aria-labelledby="podium-t" className="mb-10">
          <h2 id="podium-t" className="mb-3 text-[17px] font-semibold tracking-[-0.01em]">Podium du mois</h2>
          <ol className="grid gap-3 sm:grid-cols-3">
            {podium.map((e) => (
              <li key={e.userId} className={cn("rounded-xl border bg-card p-5", e.rank === 1 && "border-leman-border")}>
                <p className="flex items-center gap-2 text-[13px] text-muted-foreground">
                  <Trophy className={cn("h-4 w-4", e.rank === 1 ? "text-leman" : "text-muted-foreground")} aria-hidden />
                  {rankLabel(e.rank)}
                </p>
                <p className="mt-2 truncate text-[17px] font-semibold">{e.name}{user && e.userId === user.id ? " (vous)" : ""}</p>
                <p className="num mt-3 text-[26px] font-semibold leading-none text-laiton">{chf(e.amountChf)}</p>
                <p className="mt-1 text-[12px] text-muted-foreground">{formatNumber(e.points)} points</p>
              </li>
            ))}
          </ol>
        </section>
      )}

      <div className="grid gap-10 lg:grid-cols-[1.4fr_1fr]">
        {/* Classement */}
        <section aria-labelledby="classement-t">
          <div className="mb-3 flex items-baseline justify-between">
            <h2 id="classement-t" className="text-[17px] font-semibold tracking-[-0.01em]">Classement en direct</h2>
            {!user && (
              <span className="inline-flex items-center gap-1 text-[12px] text-muted-foreground"><Lock className="h-3 w-3" aria-hidden />noms visibles par les membres</span>
            )}
          </div>
          {board.entries.length === 0 ? (
            <div className="rounded-xl border bg-card px-5 py-10 text-center">
              <Trophy className="mx-auto h-6 w-6 text-muted-foreground" aria-hidden />
              <p className="mt-3 text-[15px] font-medium">Personne n&apos;est encore classé ce mois-ci</p>
              <p className="mt-1 text-[13px] text-muted-foreground">Le premier règlement confirmé prend la 1re place, et 25 % de la cagnotte.</p>
            </div>
          ) : (
            <Ranking entries={board.entries} viewerId={user?.id ?? null} />
          )}
        </section>

        {/* Règles et simulateur */}
        <aside className="space-y-6">
          <PoolSimulator />
          <div className="rounded-xl border bg-card p-5 sm:p-6">
            <h3 className="text-[15px] font-semibold">Comment gagner des points</h3>
            <ul className="mt-3 space-y-2 text-[14px] text-secondary-text">
              <li><span className="font-medium text-foreground">Apporteur :</span> {POINTS.apporteurPerChf} point par franc gagné par E-Dome sur vos commissions réglées.</li>
              <li><span className="font-medium text-foreground">Vendeur :</span> {POINTS.vendeurPerChf.toString().replace(".", ",")} point par franc, quand vous réglez une commission.</li>
              <li><span className="font-medium text-foreground">Vente conclue :</span> +{POINTS.venteBonusApporteur} points pour l&apos;apporteur, +{POINTS.venteBonusVendeur} pour le vendeur.</li>
              <li>Le mois en cours compte pour 50 %, le précédent 30 %, celui d&apos;avant 20 %.</li>
            </ul>
            <Link href="/apporteurs" className={cn(buttonVariants({ variant: "link" }), "mt-3 h-auto gap-1 px-0 text-[14px]")}>
              Recommander un bien <ArrowUpRight className="h-3.5 w-3.5" aria-hidden />
            </Link>
          </div>
          <div className="rounded-xl border bg-card p-5 sm:p-6">
            <h3 className="text-[15px] font-semibold">La répartition</h3>
            <table className="mt-3 w-full text-[14px]">
              <tbody className="divide-y">
                {TIERS.map((t) => (
                  <tr key={t.label}>
                    <td className="py-2 text-secondary-text">{t.from === t.to ? rankLabel(t.from) : `${t.from}e – ${t.to}e`}</td>
                    <td className="num py-2 text-right font-medium">{Math.round(t.share * 100)} % de la cagnotte</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <ul className="mt-4 space-y-1.5 text-[12px] text-muted-foreground">
              <li>Dans chaque groupe, chaque place gagnée rapporte un peu plus.</li>
              <li>Les places s&apos;ouvrent avec la cagnotte : 100, puis 250 dès 5&apos;000 CHF, puis 1&apos;000 dès 20&apos;000 CHF.</li>
              <li>Plafond : on ne touche jamais plus que ce que son activité a rapporté à E-Dome sur 12 mois. Le surplus va aux suivants.</li>
              <li>Versement à partir de {MIN_PAYOUT_CHF} CHF ; en dessous, le montant s&apos;ajoute à votre solde.</li>
            </ul>
          </div>
        </aside>
      </div>

      {board.history.length > 0 && (
        <section aria-labelledby="historique-t" className="mt-10">
          <h2 id="historique-t" className="mb-3 text-[17px] font-semibold tracking-[-0.01em]">Mois clôturés</h2>
          <div className="overflow-hidden rounded-xl border bg-card">
            <table className="w-full text-[14px]">
              <thead className="bg-paper text-left text-[12px] text-muted-foreground">
                <tr><th className="px-4 py-2 font-medium">Mois</th><th className="px-4 py-2 text-right font-medium">Cagnotte</th><th className="px-4 py-2 text-right font-medium">Classés</th>{user && <th className="px-4 py-2 text-right font-medium">Ma part</th>}</tr>
              </thead>
              <tbody className="divide-y">
                {board.history.map((h) => (
                  <tr key={h.month}>
                    <td className="px-4 py-2.5 capitalize">{h.label}</td>
                    <td className="num px-4 py-2.5 text-right">{chf(h.poolChf)}</td>
                    <td className="num px-4 py-2.5 text-right">{h.ranked}</td>
                    {user && <td className="num px-4 py-2.5 text-right text-laiton">{h.myAmountChf === null ? "—" : chf(h.myAmountChf)}</td>}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
}

function Ranking({ entries, viewerId }: { entries: BoardEntry[]; viewerId: string | null }) {
  return (
    <ol className="overflow-hidden rounded-xl border bg-card">
      {entries.map((e) => {
        const mine = viewerId === e.userId;
        const tier = tierOf(e.rank);
        return (
          <li key={e.userId} className={cn("flex items-center gap-3 border-b px-4 py-3 last:border-b-0", mine && "bg-leman-soft")}>
            <span className="num w-10 shrink-0 text-[15px] font-semibold text-muted-foreground">{e.rank}</span>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-[15px] font-medium">{e.name}{mine ? " (vous)" : ""}</span>
              <span className="text-[12px] text-muted-foreground">{formatNumber(e.points)} points</span>
            </span>
            {tier && e.rank > 3 && <Badge variant="outline" className="hidden sm:inline-flex">{tier.label}</Badge>}
            <span className="num shrink-0 text-right text-[15px] font-semibold text-laiton">{chf(e.amountChf)}</span>
          </li>
        );
      })}
    </ol>
  );
}
