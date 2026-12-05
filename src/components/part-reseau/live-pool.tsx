"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { formatNumber } from "@/lib/format";

/* ── La cagnotte en direct ───────────────────────────────────────────────────
   Le montant vient du serveur (vraies données). Ce composant :
   - relance le rendu serveur toutes les 30 s quand l'onglet est visible, et au
     retour sur l'onglet → la cagnotte et le classement suivent en direct ;
   - affiche le compte à rebours jusqu'à la clôture du mois ;
   - signale discrètement quand le montant vient de changer (sobre : pas de
     compteur qui défile, pas de halo — DESIGN.md). */

const REFRESH_MS = 30_000;

function split(ms: number) {
  const s = Math.max(0, Math.floor(ms / 1000));
  return { d: Math.floor(s / 86400), h: Math.floor((s % 86400) / 3600), m: Math.floor((s % 3600) / 60), s: s % 60 };
}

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
        className="num text-[44px] font-semibold leading-none tracking-[-0.03em] text-laiton sm:text-[60px]"
        aria-live="polite"
        aria-atomic="true"
      >
        {formatNumber(poolChf, poolChf % 1 === 0 ? 0 : 2)} <span className="text-[0.45em] font-medium tracking-normal">CHF</span>
      </p>
      <p className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-[13px] text-muted-foreground">
        <span className="inline-flex items-center gap-1.5">
          <span className="inline-flex h-2 w-2 rounded-full bg-leman" aria-hidden />
          En direct · mis à jour à {updated}
        </span>
        {bumped && <span className="font-medium text-leman">La cagnotte vient d&apos;augmenter</span>}
      </p>
      <div className="mt-6" aria-label="Temps restant avant la clôture du mois">
        <p className="eyebrow mb-2">Clôture du mois dans</p>
        <div className="flex gap-2">
          {(["d", "h", "m", "s"] as const).map((k) => (
            <div key={k} className="min-w-[60px] rounded-lg border bg-card px-3 py-2 text-center">
              <p className="num text-[22px] font-semibold leading-none">{left ? String(left[k]).padStart(2, "0") : "--"}</p>
              <p className="mt-1 text-[11px] text-muted-foreground">{{ d: "jours", h: "heures", m: "min", s: "s" }[k]}</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
