"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { AtSign, Compass, Globe, Link2, Mail, MessageCircle, MessageSquare, QrCode, Search, Send, Share2, Sparkles } from "lucide-react";
import type { SourceStat } from "@/lib/dashboard-stats";
import { cn } from "@/lib/utils";

/* ── D'où viennent les visiteurs ─────────────────────────────────────────────
   Liste à barres, une ligne par source (WhatsApp, QR code, e-mail…). C'est la
   réponse à « où dois-je partager ? » : le vendeur voit quel canal amène des
   gens, l'apporteur où son lien fonctionne.
   Présentation (DESIGN.md §5.11) : icône grise de 16 px, libellé, valeur et
   part à droite, barre fine léman sur un rail --subtle. Rendu dans une carte
   fournie par le parent : en-tête bordé, puis le contenu. */

const ICON: Record<string, React.ComponentType<{ className?: string }>> = {
  whatsapp: MessageCircle,
  qr: QrCode,
  email: Mail,
  sms: MessageSquare,
  facebook: Share2,
  instagram: AtSign,
  linkedin: Share2,
  x: AtSign,
  telegram: Send,
  recherche: Search,
  "e-dome": Sparkles,
  direct: Link2,
  autre: Globe,
};

export function SourcesCard({ sources, title, empty }: { sources: SourceStat[] | null; title: string; empty: string }) {
  const max = Math.max(1, ...(sources ?? []).map((s) => s.value));
  const total = (sources ?? []).reduce((n, s) => n + s.value, 0);
  return (
    <div className="flex h-full flex-col">
      <div className="border-b px-5 py-4 sm:px-6">
        <h2 className="text-[15px] font-semibold leading-snug tracking-[-0.01em]">{title}</h2>
        <p className="mt-0.5 text-[13px] text-muted-foreground">
          {sources ? `${total} visite${total > 1 ? "s" : ""} dont la provenance est connue` : "Provenance des visites, par canal"}
        </p>
      </div>
      {!sources ? (
        <div className="flex flex-1 items-start gap-3 px-5 py-5 sm:px-6">
          <Compass className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />
          <p className="text-[13px] leading-relaxed text-muted-foreground">{empty}</p>
        </div>
      ) : (
        <ul className="space-y-4 px-5 py-5 sm:px-6">
          {sources.slice(0, 7).map((s, i) => {
            const Icon = ICON[s.key] ?? Globe;
            return (
              <li key={s.key} className="text-[13px]">
                <div className="flex items-center gap-2.5">
                  <Icon className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />
                  <span className={cn("min-w-0 flex-1 truncate", i === 0 ? "font-medium text-foreground" : "text-secondary-text")}>{s.label}</span>
                  <span className="shrink-0 font-semibold tabular-nums">{s.value}</span>
                  <span className="w-11 shrink-0 text-right text-[12px] tabular-nums text-muted-foreground">{s.pct} %</span>
                </div>
                <div className="ml-[26px] mt-2 h-1.5 overflow-hidden rounded-full bg-subtle" aria-hidden>
                  <div className={cn("h-full rounded-full", i === 0 ? "bg-chart-1" : "bg-chart-2")}
                    style={{ width: `${Math.max(3, (s.value / max) * 100)}%` }} />
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

/* Visiteurs actifs des 5 dernières minutes (« en ce moment »). La page se
   recharge chaque minute (onglet visible) pour que le chiffre décroisse aussi
   quand plus personne ne regarde. Point plein et statique : aucune pulsation. */
export function LiveNow({ count, what }: { count: number; what: string }) {
  const router = useRouter();
  useEffect(() => {
    const t = setInterval(() => { if (!document.hidden) router.refresh(); }, 60_000);
    return () => clearInterval(t);
  }, [router]);
  return (
    <p className="inline-flex items-center gap-2 text-[13px] text-muted-foreground" aria-live="polite">
      <span aria-hidden className={cn("h-1.5 w-1.5 shrink-0 rounded-full", count > 0 ? "bg-success" : "bg-border-strong")} />
      <span>
        {count > 0
          ? <><span className="font-semibold tabular-nums text-foreground">{count}</span> personne{count > 1 ? "s" : ""} {what} en ce moment</>
          : `Personne ${what} en ce moment`}
      </span>
    </p>
  );
}
