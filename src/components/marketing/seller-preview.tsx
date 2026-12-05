import { Eye, Inbox, Link2, Share2 } from "lucide-react";
import { formatNumber } from "@/lib/format";
import { cn } from "@/lib/utils";

/* ── Aperçu du tableau de bord d'un bien, en verre sombre (/vendre) ──────────

   Posé sur l'en-tête obsidienne de /vendre. ILLUSTRATION : chiffres
   d'exemple, marqués dans la figure ET dans sa légende. Statique. */

const SERIES = [8, 11, 9, 14, 13, 18, 16, 22, 20, 27, 25, 31];
const ACTIVITY = [
  { icon: Inbox, text: "Nouvelle demande", who: "apportée par Marc", when: "4 min" },
  { icon: Eye, text: "Visite de l'annonce", who: "via le lien de Sarah", when: "18 min" },
  { icon: Share2, text: "Annonce partagée", who: "par message", when: "1 h" },
  { icon: Link2, text: "Lien d'apporteur créé", who: "par Julie", when: "3 h" },
];

export function SellerPreview() {
  const max = Math.max(...SERIES);
  return (
    <figure aria-label="Illustration : tableau de bord d'un bien, chiffres d'exemple" className="mx-auto w-full max-w-[520px]">
      <div className="glass-dark overflow-hidden rounded-[20px]">
        <div className="flex items-center justify-between gap-3 border-b border-white/[0.08] px-5 py-3.5">
          <p className="flex min-w-0 items-center gap-2.5 text-[13px] font-medium text-white">
            <span aria-hidden className="h-2 w-2 shrink-0 rounded-full bg-[var(--leman-bright)]" />
            <span className="truncate">Attique à Neuchâtel · tableau de bord</span>
          </p>
          <span className="shrink-0 text-[10.5px] font-semibold uppercase tracking-[0.08em] text-[var(--mist)]">Exemple</span>
        </div>
        <dl className="grid grid-cols-3 divide-x divide-white/[0.08] border-b border-white/[0.08]">
          {[
            { l: "Vues, 30 j", v: formatNumber(1_284) },
            { l: "Demandes", v: "23" },
            { l: "Via apporteurs", v: "61 %" },
          ].map((k) => (
            <div key={k.l} className="min-w-0 px-4 py-4 sm:px-5">
              <dt className="truncate text-[12px] text-[var(--mist)]">{k.l}</dt>
              <dd className="num mt-2 text-[22px] font-semibold leading-none tracking-[-0.03em] text-white sm:text-[24px]">{k.v}</dd>
            </div>
          ))}
        </dl>
        <div className="border-b border-white/[0.08] px-5 py-4">
          <p className="flex items-baseline justify-between text-[12px] text-[var(--mist)]">
            <span>Demandes par semaine</span>
            <span className="num">12 sem.</span>
          </p>
          <div className="mt-3 flex h-16 items-end gap-1.5" aria-hidden>
            {SERIES.map((v, i) => (
              <span
                key={i}
                className={cn("flex-1 rounded-sm", i === SERIES.length - 1 ? "bg-[var(--leman-bright)]" : "bg-white/[0.14]")}
                style={{ height: `${Math.round((v / max) * 100)}%` }}
              />
            ))}
          </div>
        </div>
        <ul className="divide-y divide-white/[0.06]" aria-label="Activité (exemple)">
          {ACTIVITY.map((a, i) => (
            <li key={a.text} className={cn("flex items-center gap-3 px-5 py-2.5", i > 2 && "hidden sm:flex")}>
              <a.icon className="h-4 w-4 shrink-0 text-[var(--mist)]" aria-hidden />
              <span className="min-w-0 flex-1 truncate text-[13px] text-white">
                {a.text} <span className="text-[var(--mist)]">{a.who}</span>
              </span>
              <span className="num shrink-0 text-[12px] text-[var(--mist)]">{a.when}</span>
            </li>
          ))}
        </ul>
      </div>
      <figcaption className="mt-3 text-[12.5px] text-[var(--mist)]">Illustration · chiffres d&apos;exemple, pas des données réelles.</figcaption>
    </figure>
  );
}
