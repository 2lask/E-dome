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
        "group flex flex-col gap-3 rounded-xl border bg-card px-5 py-4 transition-colors hover:border-leman-border sm:flex-row sm:items-center sm:justify-between",
        className,
      )}
    >
      <span className="flex items-start gap-3">
        <Trophy className="mt-0.5 h-5 w-5 shrink-0 text-leman" aria-hidden />
        <span>
          <span className="block text-[13px] text-muted-foreground">La Part du réseau · cagnotte de {summary.monthLabel}</span>
          <span className="num block text-[22px] font-semibold leading-tight text-laiton">{pool}</span>
        </span>
      </span>
      <span className="flex items-center gap-4 text-[14px]">
        {summary.rank ? (
          <span>
            Vous êtes <strong className="font-semibold">{summary.rank === 1 ? "1er" : `${summary.rank}e`}</strong>
            {summary.amountChf !== null && (
              <> · part estimée <strong className="num font-semibold text-laiton">{formatNumber(summary.amountChf, summary.amountChf % 1 === 0 ? 0 : 2)} CHF</strong></>
            )}
          </span>
        ) : (
          <span className="text-secondary-text">Pas encore classé : votre premier règlement vous y fait entrer</span>
        )}
        <span className="inline-flex items-center gap-1 font-medium text-leman">
          Classement <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" aria-hidden />
        </span>
      </span>
    </Link>
  );
}
