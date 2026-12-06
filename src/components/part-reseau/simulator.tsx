"use client";

import { useId, useState } from "react";
import { POOL_RATE, amountForRank, openPlaces } from "@/lib/part-reseau";
import { formatNumber } from "@/lib/format";
import { useEarlyInput } from "@/lib/use-early-input";

/* ── Simulateur « Et si… » ───────────────────────────────────────────────────
   Deux curseurs : le revenu mensuel d'E-Dome (hypothèse) et un rang. Montre
   ce que touche ce rang, et le podium, avec la vraie formule (places pleines).
   Libellé « simulation » partout : aucun de ces montants n'est une promesse. */

const REVENUES = [5_000, 10_000, 25_000, 50_000, 100_000, 250_000, 500_000, 1_000_000];

export function PoolSimulator() {
  const id = useId();
  const [rIdx, setRIdx] = useState(3);
  const [rank, setRank] = useState(12);
  const revRef = useEarlyInput(rIdx, setRIdx);
  const rankRef = useEarlyInput(rank, setRank);
  const revenue = REVENUES[rIdx];
  const pool = revenue * POOL_RATE;
  const places = openPlaces(pool);
  const r = Math.min(rank, 1000);
  const mine = amountForRank(pool, r);

  return (
    <div className="rounded-xl border bg-card p-5 sm:p-6">
      <div className="flex items-center justify-between gap-3">
        <h3 className="text-[15px] font-semibold tracking-[-0.01em]">Et si E-Dome encaissait…</h3>
        <span className="rounded-md bg-subtle px-2 py-0.5 text-[11px] font-semibold uppercase tracking-[0.08em] text-muted-foreground">Simulation</span>
      </div>

      <div className="mt-5 space-y-6">
        <div>
          <label htmlFor={`${id}-rev`} className="flex items-baseline justify-between text-[13px] text-muted-foreground">
            <span>Revenu d&apos;E-Dome sur le mois</span>
            <span className="num text-[15px] font-semibold text-foreground">{formatNumber(revenue)} CHF</span>
          </label>
          <input
            ref={revRef}
            id={`${id}-rev`}
            type="range"
            min={0}
            max={REVENUES.length - 1}
            step={1}
            value={rIdx}
            onChange={(e) => setRIdx(Number(e.target.value))}
            className="mt-3 h-6 w-full cursor-pointer accent-[var(--leman)] max-md:h-11"
            aria-valuetext={`${formatNumber(revenue)} CHF`}
          />
          <p className="mt-1 text-[12px] text-muted-foreground">
            Cagnotte : <span className="num font-medium text-foreground">{formatNumber(pool)} CHF</span> (20 %) · {places} places payées
          </p>
        </div>

        <div>
          <label htmlFor={`${id}-rank`} className="flex items-baseline justify-between text-[13px] text-muted-foreground">
            <span>Votre rang</span>
            <span className="num text-[15px] font-semibold text-foreground">{r === 1 ? "1er" : `${r}e`}</span>
          </label>
          <input
            ref={rankRef}
            id={`${id}-rank`}
            type="range"
            min={1}
            max={1000}
            step={1}
            value={rank}
            onChange={(e) => setRank(Number(e.target.value))}
            className="mt-3 h-6 w-full cursor-pointer accent-[var(--leman)] max-md:h-11"
          />
        </div>

        <div className="rounded-lg border bg-paper px-4 py-4">
          <p className="text-[13px] text-muted-foreground">Ce mois-là, le {r === 1 ? "1er" : `${r}e`} toucherait</p>
          <p className="num mt-1 text-[36px] font-semibold leading-none tracking-[-0.03em] text-laiton">
            {mine > 0 ? `${formatNumber(mine, mine < 100 ? 2 : 0)} CHF` : "—"}
          </p>
          {mine === 0 && (
            <p className="mt-2 text-[12px] text-muted-foreground">
              Place pas encore ouverte : {places} places sont payées avec cette cagnotte.
            </p>
          )}
          <p className="mt-3 border-t pt-3 text-[12px] text-muted-foreground">
            Podium : 1er {formatNumber(amountForRank(pool, 1))} CHF · 2e {formatNumber(amountForRank(pool, 2))} CHF · 3e{" "}
            {formatNumber(amountForRank(pool, 3))} CHF
          </p>
        </div>
      </div>
      <p className="mt-4 text-[12px] text-muted-foreground">
        Simulation avec toutes les places occupées, avant plafond. Aucun montant n&apos;est garanti.
      </p>
    </div>
  );
}
