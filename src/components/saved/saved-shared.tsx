import Link from "next/link";
import { AlertCircle, Clock } from "lucide-react";
import { cn } from "@/lib/utils";

/* ── Favoris et alertes : ce que les deux pages partagent ────────────────────
   Onglets soulignés (DESIGN.md §5.5, forme `line`) en liens réels : chaque
   section a son adresse (/favoris, /alertes). La pastille d'Alertes compte
   les nouveaux biens, RÉELS (0 → pas de pastille). */

export function SavedTabs({ active, alertCount = 0 }: { active: "favoris" | "alertes"; alertCount?: number }) {
  const tabs = [
    { key: "favoris" as const, href: "/favoris", label: "Favoris" },
    { key: "alertes" as const, href: "/alertes", label: "Alertes" },
  ];
  return (
    <nav aria-label="Favoris et alertes" className="mt-6 flex gap-6 border-b">
      {tabs.map((t) => (
        <Link
          key={t.key}
          href={t.href}
          aria-current={active === t.key ? "page" : undefined}
          className={cn(
            "-mb-px inline-flex h-11 items-center gap-2 border-b-2 text-[14px] font-medium transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
            active === t.key ? "border-leman text-foreground" : "border-transparent text-muted-foreground hover:text-foreground",
          )}
        >
          {t.label}
          {t.key === "alertes" && alertCount > 0 && (
            <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-leman px-1.5 text-[12px] font-semibold tabular-nums text-white">
              {alertCount > 99 ? "99+" : alertCount}
              <span className="sr-only"> nouveau{alertCount > 1 ? "x" : ""} bien{alertCount > 1 ? "s" : ""}</span>
            </span>
          )}
        </Link>
      ))}
    </nav>
  );
}

/** Fonction pas encore active côté base : annoncée, jamais présentée comme
    cassée, et sans jargon technique (docs/CRITIQUE-DESIGN.md, n° 9). */
export function MigrationNotice({ what }: { what: string }) {
  return (
    <div role="status" className="mt-8 flex items-start gap-4 rounded-xl border bg-card p-5 sm:p-6">
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border bg-paper" aria-hidden>
        <Clock className="h-4 w-4 text-muted-foreground" />
      </span>
      <div className="min-w-0 pt-0.5">
        <p className="text-[15px] font-semibold leading-snug">{what} arrivent très bientôt</p>
        <p className="mt-1 max-w-[60ch] text-[14px] leading-relaxed text-muted-foreground">
          Cette fonction arrive très bientôt. Vous n&apos;avez rien à faire : elle s&apos;activera d&apos;elle-même, et
          tout ce que vous enregistrerez ensuite sera conservé.
        </p>
      </div>
    </div>
  );
}

export function LoadError({ title }: { title: string }) {
  return (
    <div role="alert" className="mt-8 flex items-start gap-3 rounded-xl border bg-card p-5 sm:p-6">
      <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-danger" aria-hidden />
      <div className="min-w-0">
        <p className="text-[15px] font-semibold leading-snug">{title}</p>
        <p className="mt-1 text-[13px] text-muted-foreground">La base n&apos;a pas répondu. Rechargez la page dans un instant.</p>
      </div>
    </div>
  );
}
