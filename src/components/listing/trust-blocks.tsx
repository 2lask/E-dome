import { ChevronDown, ShieldAlert, ShieldCheck } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { frDay } from "@/lib/my-property";
import { safetyTips, zurichDay } from "@/lib/trust";
import { cn } from "@/lib/utils";

/* ── Confiance visible (migration 014) ───────────────────────────────────────
   · `VerifiedBadge` : « Vérifiée par E-Dome », sobre, en léman. N'apparaît que
     si l'équipe a posé `verified_at` — jamais par défaut.
   · `VerifiedNote` : sur la fiche, ce que le badge signifie, sans promettre
     plus que le contrôle réellement fait.
   · `SafetyTips` : trois ou quatre conseils vrais et généraux, repliables sur
     mobile (<details>), ouverts sur bureau. Composants sans état. */

export function VerifiedBadge({ className, short = false }: { className?: string; short?: boolean }) {
  return (
    <Badge variant="leman" className={className}>
      <ShieldCheck className="h-3.5 w-3.5" aria-hidden />
      {short ? (
        <>Vérifiée<span className="sr-only"> par E-Dome</span></>
      ) : (
        "Vérifiée par E-Dome"
      )}
    </Badge>
  );
}

export function VerifiedNote({ verifiedAt }: { verifiedAt: string }) {
  return (
    <p className="mt-3 flex max-w-2xl items-start gap-2 text-[13px] leading-relaxed text-secondary-text">
      <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-leman" aria-hidden />
      <span>
        <span className="font-medium text-foreground">Vérifiée par E-Dome le {frDay(zurichDay(verifiedAt))}.</span>{" "}
        Un membre de l&apos;équipe a contrôlé à la main les informations de l&apos;annonce et le propriétaire. Ce contrôle ne
        remplace pas une visite ; toute modification importante de l&apos;annonce retire le badge.
      </span>
    </p>
  );
}

export function SafetyTips({ transactionType, className }: { transactionType: string; className?: string }) {
  const tips = safetyTips(transactionType);
  const list = (
    <ul className="mt-3 space-y-3">
      {tips.map((t) => (
        <li key={t.title} className="text-[14px] leading-relaxed">
          <span className="font-medium text-foreground">{t.title}.</span>{" "}
          <span className="text-secondary-text">{t.text}</span>
        </li>
      ))}
    </ul>
  );
  const heading = (
    <span className="flex items-center gap-2 text-[15px] font-semibold leading-snug tracking-[-0.01em] text-foreground">
      <ShieldAlert className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />
      Conseils de sécurité
    </span>
  );
  return (
    <section aria-label="Conseils de sécurité" className={cn("rounded-xl border bg-card", className)}>
      {/* Mobile : replié, un geste pour ouvrir. */}
      <details className="group p-4 md:hidden">
        <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-3 rounded-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring [&::-webkit-details-marker]:hidden">
          {heading}
          <ChevronDown className="h-4 w-4 shrink-0 text-muted-foreground transition-transform duration-150 group-open:rotate-180" aria-hidden />
        </summary>
        {list}
      </details>
      {/* Bureau : ouvert. */}
      <div className="hidden p-5 md:block">
        {heading}
        {list}
      </div>
    </section>
  );
}
