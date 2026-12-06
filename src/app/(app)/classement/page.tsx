import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, ArrowUpRight, Info, Lock, Trophy } from "lucide-react";
import { getCurrentUser } from "@/lib/supabase/current-user";
import { loadLiveBoard, type BoardEntry } from "@/lib/supabase/part-reseau-server";
import { MIN_PAYOUT_CHF, POINTS, TIERS, nextStep, openPlaces, pointsToEnter, tierOf } from "@/lib/part-reseau";
import { LivePool } from "@/components/part-reseau/live-pool";
import { PoolSimulator } from "@/components/part-reseau/simulator";
import { PageHeader } from "@/components/ui/page-header";
import { StatCard } from "@/components/ui/stat-card";
import { Badge } from "@/components/ui/badge";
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
   règlement n'est pas validé — le bandeau le dit. Non indexé.

   Présentation (DESIGN.md v3) : la cagnotte est la pièce maîtresse, sur un
   panneau obsidienne (section de marque) ; le reste est de l'interface
   d'outil : podium en gradins, classement en liste dense façon Linear,
   répartition lisible d'un coup d'œil. Aucun compteur qui défile. */

const chf = (n: number) => `${formatNumber(n, n > 0 && n < 100 && n % 1 !== 0 ? 2 : 0)} CHF`;
const rankLabel = (r: number) => (r === 1 ? "1er" : `${r}e`);
const tierRange = (t: (typeof TIERS)[number]) => (t.from === t.to ? rankLabel(t.from) : `${t.from}e – ${t.to}e`);
const MAX_SHARE = Math.max(...TIERS.map((t) => t.share));

export default async function ClassementPage() {
  const user = await getCurrentUser();
  const board = await loadLiveBoard({ viewerId: user?.id ?? null, showNames: !!user });
  const me = user ? board.dist.allocations.find((a) => a.userId === user.id) ?? null : null;
  const step = user && me ? nextStep(board.dist, user.id) : null;
  const toEnter = pointsToEnter(board.dist);
  const places = openPlaces(board.poolChf);
  const nextOpening = board.poolChf < 5000 ? 5000 : board.poolChf < 20000 ? 20000 : null;
  const podium = board.entries.slice(0, 3);
  const openingPct = nextOpening ? Math.min(100, Math.max(0, (board.poolChf / nextOpening) * 100)) : 0;

  return (
    <div className="mx-auto w-full max-w-6xl">
      <PageHeader
        variant="display"
        className="mb-6"
        eyebrow="La Part du réseau"
        title="20 % d'E-Dome, versés chaque mois au classement"
        description="Chaque franc que vous faites gagner à E-Dome vous fait monter. Chaque mois, 20 % de ce qu'encaisse E-Dome sont partagés entre les membres du classement : le premier touche le plus."
      />

      <p role="status" className="mb-6 flex items-start gap-3 rounded-lg border bg-card px-4 py-3 text-[13px] leading-relaxed text-secondary-text">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />
        <span>
          <strong className="font-semibold text-foreground">Programme en préparation.</strong> La cagnotte et le classement sont
          calculés en direct sur les vraies données. Les premiers versements démarreront dès que le règlement du programme sera validé.
          Aucune action d&apos;E-Dome n&apos;est attribuée : vous touchez une part du revenu, selon votre rang.
        </span>
      </p>

      {/* ── La cagnotte : panneau obsidienne ─────────────────────────────── */}
      <section
        aria-labelledby="cagnotte-t"
        className="surface-obsidian mb-12 overflow-hidden rounded-[20px] shadow-[var(--shadow-raised)]"
      >
        <div className="grid gap-8 p-6 sm:p-10 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)] lg:gap-12">
          <div className="min-w-0">
            <h2 id="cagnotte-t" className="mb-5 flex items-center gap-2 text-[12px] font-medium uppercase tracking-[0.08em] text-[var(--mist)]">
              <Trophy className="h-3.5 w-3.5" aria-hidden />
              Cagnotte de {board.monthLabel}
            </h2>
            {board.ready ? (
              <LivePool poolChf={board.poolChf} closesAt={board.closesAt} computedAt={board.computedAt} />
            ) : (
              <p className="max-w-sm text-[15px] leading-relaxed text-[var(--silver)]">
                La cagnotte s&apos;affichera ici en direct dès que les règlements seront actifs.
              </p>
            )}
          </div>

          <dl className="grid content-start divide-y divide-white/10 border-t border-white/10 lg:border-t-0">
            <DarkStat label="Revenu E-Dome ce mois" value={chf(board.revenueChf)} hint={board.collected ? "encaissé (factures payées)" : "estimation : part E-Dome des commissions réglées"} />
            <DarkStat
              label="Reporté du mois dernier"
              value={chf(board.carryInChf)}
              hint={board.historyReady ? "plafonds et arrondis du mois précédent" : "à partir de la première clôture"}
            />
            <div className="py-4 first:pt-0 lg:first:pt-0">
              <DarkStat
                bare
                label="Places payées"
                value={`${board.places} / ${places}`}
                hint={`${board.ranked} membre${board.ranked > 1 ? "s" : ""} classé${board.ranked > 1 ? "s" : ""}`}
              />
              {nextOpening && (
                <dd className="mt-4">
                  <div
                    role="progressbar"
                    aria-label="Progression vers l'ouverture de nouvelles places"
                    aria-valuemin={0}
                    aria-valuemax={100}
                    aria-valuenow={Math.round(openingPct)}
                    className="h-1 overflow-hidden rounded-full bg-white/10"
                  >
                    <div className="h-full rounded-full bg-[var(--leman-bright)]" style={{ width: `${Math.max(openingPct, 1.5)}%` }} />
                  </div>
                  <p className="mt-2 text-[12px] text-[var(--mist)]">
                    {nextOpening === 5000 ? "250" : "1000"} places s&apos;ouvrent dès {formatNumber(nextOpening)} CHF de cagnotte
                  </p>
                </dd>
              )}
            </div>
          </dl>
        </div>

        {/* Où va la cagnotte : la répartition en une barre */}
        <div className="border-t border-white/10 px-6 py-5 sm:px-10">
          <p className="mb-3 text-[12px] font-medium uppercase tracking-[0.08em] text-[var(--mist)]">Où va la cagnotte</p>
          <div className="flex h-2 gap-0.5 overflow-hidden rounded-full" aria-hidden>
            {TIERS.map((t, i) => (
              <span
                key={t.label}
                className="h-full bg-[var(--leman-bright)]"
                style={{ width: `${t.share * 100}%`, opacity: 1 - i * 0.14 }}
              />
            ))}
          </div>
          <ul className="mt-3 grid grid-cols-3 gap-x-4 gap-y-2 text-[12px] sm:grid-cols-6">
            {TIERS.map((t) => (
              <li key={t.label} className="min-w-0">
                <span className="block text-[var(--mist)]">{tierRange(t)}</span>
                <span className="num font-medium text-white">{Math.round(t.share * 100)} %</span>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* ── Ma place ─────────────────────────────────────────────────────── */}
      <section aria-labelledby="moi-t" className="mb-12">
        <h2 id="moi-t" className="mb-4 text-[18px] font-semibold tracking-[-0.01em] md:text-[20px]">Ma place</h2>
        {!user ? (
          <JoinCard
            text="Créez un compte gratuit, recommandez un bien ou publiez le vôtre : votre premier règlement vous fait entrer au classement."
            href="/auth/inscription?redirect=%2Fclassement"
            cta="Rejoindre le classement"
          />
        ) : me ? (
          <div className="overflow-hidden rounded-xl border bg-card">
            <div className="grid grid-cols-2 divide-border sm:grid-cols-4 sm:divide-x">
              <StatCard bare className="p-5 sm:p-6" label="Mon rang" value={rankLabel(me.rank)} tone="accent" hint={tierOf(me.rank)?.label} />
              <StatCard bare className="p-5 sm:p-6" label="Mes points" value={formatNumber(me.points)} hint="3 derniers mois, pondérés" />
              <StatCard
                bare
                className="border-t p-5 sm:border-t-0 sm:p-6"
                label="Ma part ce mois (estimée)"
                value={chf(me.amountChf)}
                tone="commission"
                hint={me.capped ? "limitée par le plafond" : `${(me.share * 100).toFixed(2).replace(".", ",")} % de la cagnotte`}
              />
              <StatCard
                bare
                className="border-t p-5 sm:border-t-0 sm:p-6"
                label="Clôture"
                value={new Date(board.closesAt).toLocaleDateString("fr-CH", { day: "numeric", month: "long" })}
                hint="le classement est alors figé"
              />
            </div>
            {step && (
              <div className="flex items-start gap-3 border-t bg-leman-soft/60 px-5 py-4 text-[14px] text-leman-text sm:px-6">
                <ArrowUpRight className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
                <p>
                  <strong className="font-semibold">Encore {formatNumber(step.pointsNeeded)} points</strong> pour passer {rankLabel(step.targetRank)} :
                  {" "}votre part passerait à <span className="num font-semibold">{chf(step.amountAtTarget)}</span> ce mois-ci.
                  <span className="block text-[12px] opacity-90">1 point = 1 CHF que vous faites gagner à E-Dome.</span>
                </p>
              </div>
            )}
            {me.rank === 1 && (
              <p className="flex items-center gap-3 border-t bg-leman-soft/60 px-5 py-4 text-[14px] font-medium text-leman-text sm:px-6">
                <Trophy className="h-4 w-4 shrink-0" aria-hidden />
                Vous êtes en tête du classement. Restez-y jusqu&apos;à la clôture.
              </p>
            )}
          </div>
        ) : (
          <JoinCard
            text={`Vous n'êtes pas encore classé. ${toEnter > 1 ? `Il faut ${formatNumber(toEnter)} points pour entrer dans les places payées.` : "Un premier règlement confirmé suffit pour entrer."}`}
            href="/apporteurs"
            cta="Gagner mes premiers points"
          />
        )}
      </section>

      {/* ── Podium en gradins ────────────────────────────────────────────── */}
      <section aria-labelledby="podium-t" className="mb-12">
        <div className="mb-4 flex items-baseline justify-between gap-4">
          <h2 id="podium-t" className="text-[18px] font-semibold tracking-[-0.01em] md:text-[20px]">Podium du mois</h2>
          <p className="text-[13px] text-muted-foreground">40 % de la cagnotte</p>
        </div>
        <Podium podium={podium} viewerId={user?.id ?? null} />
      </section>

      <div className="grid items-start gap-10 lg:grid-cols-[minmax(0,1.45fr)_minmax(0,1fr)]">
        {/* ── Classement ─────────────────────────────────────────────────── */}
        <section aria-labelledby="classement-t" className="min-w-0">
          <div className="mb-4 flex items-baseline justify-between gap-4">
            <h2 id="classement-t" className="text-[18px] font-semibold tracking-[-0.01em] md:text-[20px]">Classement en direct</h2>
            {!user && (
              <span className="inline-flex items-center gap-1 text-[12px] text-muted-foreground"><Lock className="h-3 w-3" aria-hidden />noms visibles par les membres</span>
            )}
          </div>
          {board.entries.length === 0 ? (
            <div className="rounded-xl border bg-card px-6 py-12 text-center">
              <Trophy className="mx-auto h-5 w-5 text-muted-foreground" aria-hidden />
              <p className="mt-3 text-[15px] font-semibold">Personne n&apos;est encore classé ce mois-ci</p>
              <p className="mx-auto mt-1.5 max-w-sm text-[13px] leading-relaxed text-muted-foreground">
                Le premier règlement confirmé prend la 1re place, et 25 % de la cagnotte.
              </p>
            </div>
          ) : (
            <Ranking entries={board.entries} viewerId={user?.id ?? null} />
          )}
          <div className="mt-4">
            <div className="rounded-xl border bg-card">
              <div className="flex items-baseline justify-between gap-4 p-5 pb-3 sm:p-6 sm:pb-3">
                <h3 className="text-[15px] font-semibold">Comment gagner des points</h3>
                <span className="text-[12px] text-muted-foreground">1 point ≈ 1 CHF</span>
              </div>
              <dl className="divide-y border-y text-[14px]">
                <PointRow label="Apporteur" value={`${POINTS.apporteurPerChf} pt / CHF`} hint="gagné par E-Dome sur vos commissions réglées" />
                <PointRow label="Vendeur" value={`${POINTS.vendeurPerChf.toString().replace(".", ",")} pt / CHF`} hint="quand vous réglez une commission" />
                <PointRow label="Vente conclue" value={`+${POINTS.venteBonusApporteur} / +${POINTS.venteBonusVendeur}`} hint="bonus apporteur / vendeur, dans la limite des points gagnés sur l'affaire" />
              </dl>
              <div className="p-5 pt-3 sm:p-6 sm:pt-3">
                <p className="text-[12px] leading-relaxed text-muted-foreground">
                  Le mois en cours compte pour 50 %, le précédent 30 %, celui d&apos;avant 20 %.
                </p>
                <Link
                  href="/apporteurs"
                  className="group mt-3 inline-flex min-h-11 items-center gap-1.5 text-[14px] font-medium text-leman hover:text-leman-hover md:min-h-0"
                >
                  Recommander un bien
                  <ArrowRight className="h-3.5 w-3.5 transition-transform duration-150 group-hover:translate-x-0.5" aria-hidden />
                </Link>
              </div>
            </div>
          </div>
        </section>

        {/* ── Règles et simulateur ───────────────────────────────────────── */}
        <aside className="space-y-4">
          <PoolSimulator />

          <div className="rounded-xl border bg-card p-5 sm:p-6">
            <h3 className="text-[15px] font-semibold">La répartition</h3>
            <table className="mt-3 w-full text-[14px]">
              <caption className="sr-only">Part de la cagnotte par rang</caption>
              <tbody className="divide-y">
                {TIERS.map((t) => (
                  <tr key={t.label}>
                    <th scope="row" className="w-[34%] py-2.5 text-left font-normal text-secondary-text">{tierRange(t)}</th>
                    <td className="py-2.5 pr-3" aria-hidden>
                      <span className="block h-1.5 overflow-hidden rounded-full bg-subtle">
                        <span className="block h-full rounded-full bg-leman" style={{ width: `${(t.share / MAX_SHARE) * 100}%` }} />
                      </span>
                    </td>
                    <td className="num whitespace-nowrap py-2.5 text-right font-medium">
                      {Math.round(t.share * 100)}&nbsp;%<span className="sr-only"> de la cagnotte</span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            <ul className="mt-4 space-y-1.5 border-t pt-4 text-[12px] leading-relaxed text-muted-foreground">
              <li>Dans chaque groupe, chaque place gagnée rapporte un peu plus.</li>
              <li>La part des places encore libres est répartie entre les membres classés : moins il y a de monde, plus chacun touche.</li>
              <li>Les places s&apos;ouvrent avec la cagnotte : 100, puis 250 dès 5&apos;000 CHF, puis 1&apos;000 dès 20&apos;000 CHF.</li>
              <li>Plafond : sur 12 mois, une affaire ne rend jamais plus à ses deux parties que ce qu&apos;elle a rapporté à E-Dome, soit deux tiers au plus pour l&apos;apporteur et un tiers pour le vendeur. Le surplus va aux suivants.</li>
              <li>Versement à partir de {MIN_PAYOUT_CHF} CHF ; en dessous, le montant s&apos;ajoute à votre solde.</li>
            </ul>
          </div>
        </aside>
      </div>

      {board.history.length > 0 && (
        <section aria-labelledby="historique-t" className="mt-12">
          <h2 id="historique-t" className="mb-4 text-[18px] font-semibold tracking-[-0.01em] md:text-[20px]">Mois clôturés</h2>
          <div className="overflow-hidden rounded-xl border bg-card">
            <table className="w-full text-[14px]">
              <thead className="border-b bg-subtle/60 text-left text-[12px] text-muted-foreground">
                <tr><th className="px-4 py-2.5 font-medium">Mois</th><th className="px-4 py-2.5 text-right font-medium">Cagnotte</th><th className="px-4 py-2.5 text-right font-medium">Classés</th>{user && <th className="px-4 py-2.5 text-right font-medium">Ma part</th>}</tr>
              </thead>
              <tbody className="divide-y">
                {board.history.map((h) => (
                  <tr key={h.month} className="transition-colors duration-150 hover:bg-subtle/50">
                    <td className="px-4 py-3 capitalize">{h.label}</td>
                    <td className="num px-4 py-3 text-right">{chf(h.poolChf)}</td>
                    <td className="num px-4 py-3 text-right">{h.ranked}</td>
                    {user && <td className="num px-4 py-3 text-right text-laiton">{h.myAmountChf === null ? "—" : chf(h.myAmountChf)}</td>}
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

function DarkStat({ label, value, hint, bare = false }: { label: string; value: string; hint?: string; bare?: boolean }) {
  const body = (
    <>
      <dt className="text-[13px] text-[var(--mist)]">{label}</dt>
      <dd className="num mt-1.5 text-[26px] font-semibold leading-none tracking-[-0.02em] text-white">{value}</dd>
      {hint && <dd className="mt-1.5 text-[12px] text-[var(--mist)]">{hint}</dd>}
    </>
  );
  return bare ? body : <div className="py-4 first:pt-4 lg:first:pt-0">{body}</div>;
}

function JoinCard({ text, href, cta }: { text: string; href: string; cta: string }) {
  return (
    <div className="flex flex-col items-start gap-4 rounded-xl border bg-card p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6">
      <div className="flex items-start gap-3">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border bg-paper" aria-hidden>
          <Trophy className="h-4 w-4 text-muted-foreground" />
        </span>
        <p className="pt-1.5 text-[15px] leading-relaxed text-secondary-text">{text}</p>
      </div>
      <Link href={href} className={cn(buttonVariants(), "group shrink-0 max-sm:w-full")}>
        {cta}
        <ArrowRight className="h-4 w-4 transition-transform duration-150 group-hover:translate-x-0.5" aria-hidden />
      </Link>
    </div>
  );
}

function PointRow({ label, value, hint }: { label: string; value: string; hint: string }) {
  return (
    <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 px-5 py-3 sm:px-6">
      <dt className="font-medium text-foreground">{label}</dt>
      <dd className="col-start-1 text-[12px] text-muted-foreground">{hint}</dd>
      <dd className="num col-start-2 row-span-2 row-start-1 whitespace-nowrap text-[14px] font-semibold">{value}</dd>
    </div>
  );
}

/* Podium : 2e · 1er · 3e en gradins sur bureau, 1er · 2e · 3e en liste sur
   mobile. Une place encore libre est montrée comme telle, avec sa part :
   jamais de faux nom. */
const PODIUM_SHARE: Record<number, number> = { 1: 25, 2: 10, 3: 5 };
const STEP_H: Record<number, string> = { 1: "sm:h-28", 2: "sm:h-20", 3: "sm:h-14" };

function Podium({ podium, viewerId }: { podium: BoardEntry[]; viewerId: string | null }) {
  const slots = [1, 2, 3].map((r) => ({ rank: r, entry: podium.find((e) => e.rank === r) ?? null }));
  const order = [slots[1], slots[0], slots[2]];
  return (
    <ol className="grid gap-3 sm:grid-cols-3 sm:items-end sm:gap-4">
      {order.map(({ rank, entry }) => {
        const mine = !!entry && viewerId === entry.userId;
        return (
          <li
            key={rank}
            className={cn("flex flex-col", rank === 1 ? "order-first sm:order-none" : rank === 2 ? "order-2 sm:order-none" : "order-3")}
          >
            <div
              className={cn(
                "rounded-t-xl border border-b-0 bg-card p-5",
                rank === 1 && entry && "border-leman-border",
                !entry && "border-dashed",
                mine && "bg-leman-soft/50",
              )}
            >
              <p className="flex items-center justify-between text-[13px] text-muted-foreground">
                <span className="inline-flex items-center gap-1.5">
                  <Trophy className={cn("h-4 w-4", rank === 1 && entry ? "text-leman" : "text-muted-foreground")} aria-hidden />
                  {rankLabel(rank)}
                </span>
                <span className="num">{PODIUM_SHARE[rank]}&nbsp;%</span>
              </p>
              {entry ? (
                <>
                  <p className="mt-3 truncate text-[17px] font-semibold tracking-[-0.01em]">
                    {entry.name}{mine ? " (vous)" : ""}
                  </p>
                  <p className="num mt-3 text-[28px] font-semibold leading-none tracking-[-0.02em] text-laiton">{chf(entry.amountChf)}</p>
                  <p className="num mt-1.5 text-[12px] text-muted-foreground">{formatNumber(entry.points)} points</p>
                </>
              ) : (
                <>
                  <p className="mt-3 text-[17px] font-semibold tracking-[-0.01em] text-muted-foreground">Place libre</p>
                  <p className="mt-3 text-[13px] leading-snug text-muted-foreground">
                    Le prochain règlement confirmé peut la prendre.
                  </p>
                </>
              )}
            </div>
            <div
              aria-hidden
              className={cn(
                "flex h-2 items-start justify-center rounded-b-xl border bg-subtle sm:pt-3",
                STEP_H[rank],
                !entry && "border-dashed",
                rank === 1 && entry && "border-leman-border bg-leman-soft",
              )}
            >
              <span className="num hidden text-[28px] font-semibold leading-none tracking-[-0.03em] text-border-strong sm:block">{rank}</span>
            </div>
          </li>
        );
      })}
    </ol>
  );
}

function Ranking({ entries, viewerId }: { entries: BoardEntry[]; viewerId: string | null }) {
  return (
    <div className="overflow-hidden rounded-xl border bg-card">
      <div className="grid grid-cols-[2.75rem_minmax(0,1fr)_auto] gap-3 border-b bg-subtle/60 px-4 py-2 text-[12px] font-medium text-muted-foreground sm:grid-cols-[2.75rem_minmax(0,1fr)_auto_auto]" aria-hidden>
        <span>Rang</span>
        <span>Membre</span>
        <span className="hidden sm:block">Palier</span>
        <span className="text-right">Part estimée</span>
      </div>
      <ol>
        {entries.map((e) => {
          const mine = viewerId === e.userId;
          const tier = tierOf(e.rank);
          return (
            <li
              key={e.userId}
              aria-current={mine ? "true" : undefined}
              className={cn(
                "relative grid grid-cols-[2.75rem_minmax(0,1fr)_auto] items-center gap-3 border-b px-4 py-3 transition-colors duration-150 last:border-b-0 hover:bg-subtle/50 sm:grid-cols-[2.75rem_minmax(0,1fr)_auto_auto]",
                mine && "bg-leman-soft/60 hover:bg-leman-soft",
              )}
            >
              {mine && <span className="absolute inset-y-0 left-0 w-0.5 bg-leman" aria-hidden />}
              <span className={cn("num text-[15px] font-semibold", e.rank <= 3 ? "text-foreground" : "text-muted-foreground")}>{e.rank}</span>
              <span className="min-w-0">
                <span className="block truncate text-[14px] font-medium">{e.name}{mine ? " (vous)" : ""}</span>
                <span className="num text-[12px] text-muted-foreground">{formatNumber(e.points)} points</span>
              </span>
              <span className="hidden sm:block">{tier && <Badge variant="outline">{tier.label}</Badge>}</span>
              <span className="num shrink-0 text-right text-[15px] font-semibold text-laiton">{chf(e.amountChf)}</span>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
