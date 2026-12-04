import { PLATFORM_RULES } from "@/lib/model/rules";

/* ── Les quatre règles, ensemble ────────────────────────────────────────────

   Ce composant affiche `PLATFORM_RULES` en entier, toujours. Il n'a PAS de
   prop pour choisir une règle ou un sous-ensemble : c'est volontaire, et c'est
   la traduction en code de la réserve du fondateur sur D1.

   La règle 3 seule — « aucune rémunération conditionnée à une vente » — couvre
   la conditionnalité (art. 413 CO), pas l'activité (art. 412). Un forfait non
   conditionné versé à un intermédiaire reste du courtage. Les règles 1 (aucun
   mandat) et 2 (aucune négociation) portent le critère d'activité ; sans
   elles, la 3 ne protège de rien. Elles doivent donc apparaître au même rang,
   et la seule façon d'en être sûr est qu'aucun appelant ne puisse en retirer.

   Deux densités, `full` et `compact` — mais les quatre règles dans les deux. */

export function PlatformRules({
  variant = "full",
  className = "",
}: {
  variant?: "full" | "compact";
  className?: string;
}) {
  if (variant === "compact") {
    return (
      <ul className={`space-y-1 ${className}`}>
        {PLATFORM_RULES.map((rule) => (
          <li key={rule.id} className="flex gap-2 text-[12.5px] leading-snug text-muted-foreground">
            <span className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-muted-foreground" aria-hidden />
            <span>{rule.short}</span>
          </li>
        ))}
      </ul>
    );
  }

  /* `full` (DESIGN.md v2 §3.5) : deux colonnes ouvertes par un filet, sans
     cadre ; le numéro en chiffres de titrage, la base légale en pied. */
  return (
    <ol className={`grid gap-x-14 gap-y-12 sm:grid-cols-2 ${className}`}>
      {PLATFORM_RULES.map((rule, i) => (
        <li key={rule.id} className="flex min-w-0 flex-col border-t pt-5">
          <span aria-hidden className="num font-[family-name:var(--font-display)] text-[30px] font-medium leading-none tracking-[-0.02em] text-border-strong">
            {i + 1}
          </span>
          <h3 className="mt-5 text-[16px] font-semibold leading-snug tracking-[-0.012em] text-foreground">
            <span className="sr-only">Règle {i + 1} : </span>
            {rule.short}
          </h3>
          <p className="mt-2 max-w-[34rem] flex-1 text-[15px] leading-relaxed text-secondary-text">{rule.full}</p>
          <p className="mt-5 text-[12.5px] leading-snug text-muted-foreground">{rule.basis}</p>
        </li>
      ))}
    </ol>
  );
}
