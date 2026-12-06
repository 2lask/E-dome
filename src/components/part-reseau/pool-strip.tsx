import Link from "next/link";
import { ArrowRight, Trophy } from "lucide-react";
import { formatNumber } from "@/lib/format";
import { cn } from "@/lib/utils";

/* ── Bandeau « La Part du réseau » ───────────────────────────────────────────
   Accueil du membre et page Gagner : la cagnotte du mois et la place de la
   personne, en une ligne, vers /classement. Rien si les règlements ne sont
   pas actifs (pas de chiffre inventé). */

export function PoolStrip({
  summary,
  className,
}: {
  summary: { ready: boolean; monthLabel: string; poolChf: number; rank: number | null; amountChf: number | null; ranked: number };
  className?: string;
}) {
  if (!summary.ready) return null;
  const pool = `${formatNumber(summary.poolChf, summary.poolChf % 1 === 0 ? 0 : 2)} CHF`;
  return (
    <Link
      href="/classement"
      className={cn(
        "card-lift group flex flex-col gap-3 rounded-xl border bg-card px-5 py-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring sm:flex-row sm:items-center sm:justify-between sm:gap-6",
        className,
      )}
    >
      <span className="flex min-w-0 items-center gap-4">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border bg-paper" aria-hidden>
          <Trophy className="h-[18px] w-[18px] text-leman" />
        </span>
        <span className="min-w-0">
          <span className="block text-[13px] leading-snug text-muted-foreground">La Part du réseau · cagnotte de {summary.monthLabel}</span>
          <span className="num block text-[22px] font-semibold leading-tight tracking-[-0.02em] text-laiton">{pool}</span>
        </span>
      </span>
      <span className="flex flex-wrap items-center justify-between gap-x-5 gap-y-2 text-[14px] sm:justify-end">
        {summary.rank ? (
          <span className="text-secondary-text">
            Vous êtes <strong className="font-semibold text-foreground">{summary.rank === 1 ? "1er" : `${summary.rank}e`}</strong>
            {summary.amountChf !== null && (
              <> · part estimée <strong className="num font-semibold text-laiton">{formatNumber(summary.amountChf, summary.amountChf % 1 === 0 ? 0 : 2)} CHF</strong></>
            )}
          </span>
        ) : (
          <span className="text-[13px] text-muted-foreground">Pas encore classé : votre premier règlement vous y fait entrer</span>
        )}
        <span className="inline-flex shrink-0 items-center gap-1 font-medium text-leman">
          Classement <ArrowRight className="h-4 w-4 transition-transform duration-150 group-hover:translate-x-0.5" aria-hidden />
        </span>
      </span>
    </Link>
  );
}
