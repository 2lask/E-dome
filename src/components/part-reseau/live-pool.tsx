"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { formatNumber } from "@/lib/format";
import { cn } from "@/lib/utils";

/* ── La cagnotte en direct ───────────────────────────────────────────────────
   Le montant vient du serveur (vraies données). Ce composant :
   - relance le rendu serveur toutes les 30 s quand l'onglet est visible, et au
     retour sur l'onglet → la cagnotte et le classement suivent en direct ;
   - affiche le compte à rebours jusqu'à la clôture du mois ;
   - signale discrètement quand le montant vient de changer (pas de compteur
     qui défile, pas de halo — DESIGN.md v3 §7).

   Rendu v3 : posé sur le panneau OBSIDIENNE de /classement. Le montant est
   en laiton éclairci (le laiton reste la couleur de l'argent gagné, mais
   #86590b n'est pas lisible sur fond sombre : on le mélange au blanc). */

const REFRESH_MS = 30_000;

function split(ms: number) {
  const s = Math.max(0, Math.floor(ms / 1000));
  return { d: Math.floor(s / 86400), h: Math.floor((s % 86400) / 3600), m: Math.floor((s % 3600) / 60), s: s % 60 };
}

const UNITS = { d: "jours", h: "heures", m: "min", s: "s" } as const;

export function LivePool({ poolChf, closesAt, computedAt }: { poolChf: number; closesAt: string; computedAt: string }) {
  const router = useRouter();
  const [now, setNow] = useState<number | null>(null);
  const [prev, setPrev] = useState(poolChf);
  const [bumped, setBumped] = useState(false);

  // Le montant a changé depuis le dernier rendu : on le signale 4 s.
  if (prev !== poolChf) {
    setPrev(poolChf);
    setBumped(poolChf > prev);
  }
  useEffect(() => {
    if (!bumped) return;
    const t = setTimeout(() => setBumped(false), 4000);
    return () => clearTimeout(t);
  }, [bumped]);

  useEffect(() => {
    const tick = () => setNow(Date.now());
    tick();
    const clock = setInterval(tick, 1000);
    const refresh = setInterval(() => {
      if (document.visibilityState === "visible") router.refresh();
    }, REFRESH_MS);
    const onVisible = () => document.visibilityState === "visible" && router.refresh();
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      clearInterval(clock);
      clearInterval(refresh);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [router]);

  const left = now === null ? null : split(new Date(closesAt).getTime() - now);
  const updated = new Date(computedAt).toLocaleTimeString("fr-CH", { hour: "2-digit", minute: "2-digit", second: "2-digit" });

  return (
    <div>
      <p
        className={cn(
          "num whitespace-nowrap text-[56px] font-semibold leading-[0.95] tracking-[-0.045em] sm:text-[80px]",
          "text-[color-mix(in_srgb,var(--laiton)_38%,white)] transition-colors duration-300",
          bumped && "text-white",
        )}
        aria-live="polite"
        aria-atomic="true"
      >
        {formatNumber(poolChf, poolChf % 1 === 0 ? 0 : 2)}
        <span className="ml-2 text-[0.36em] font-medium tracking-[-0.01em] text-[var(--silver)]">CHF</span>
      </p>
      <p className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-1 text-[13px] text-[var(--silver)]">
        <span className="inline-flex items-center gap-2">
          <span className="inline-flex h-1.5 w-1.5 rounded-full bg-[var(--leman-bright)]" aria-hidden />
          En direct · mis à jour à <span className="num">{updated}</span>
        </span>
        {bumped && <span className="font-medium text-[var(--leman-bright)]">La cagnotte vient d&apos;augmenter</span>}
      </p>
      <div className="mt-8" aria-label="Temps restant avant la clôture du mois">
        <p className="mb-2.5 text-[12px] font-medium uppercase tracking-[0.08em] text-[var(--mist)]">Clôture du mois dans</p>
        <div className="flex gap-1.5 sm:gap-2">
          {(["d", "h", "m", "s"] as const).map((k, i) => (
            <div key={k} className="flex items-center gap-1.5 sm:gap-2">
              <div className="min-w-[58px] rounded-lg border border-white/10 bg-white/[0.04] px-2.5 py-2.5 text-center sm:min-w-[66px]">
                <p className="num text-[22px] font-semibold leading-none tracking-[-0.02em] text-white sm:text-[24px]">
                  {left ? String(left[k]).padStart(2, "0") : "--"}
                </p>
                <p className="mt-1.5 text-[11px] text-[var(--mist)]">{UNITS[k]}</p>
              </div>
              {i < 3 && <span className="hidden text-[18px] font-medium text-white/20 sm:inline" aria-hidden>:</span>}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
