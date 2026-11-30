import { Check } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

/* ── Carte de tarif ──────────────────────────────────────────────────────────
   Carte blanche, bordure fine, sans ombre. `featured` : bordure léman et
   étiquette d'accent — rien d'autre (DESIGN.md §1.2, §7 : pas de bordure
   tournante ni de halo, pas d'or). L'icône est un repère gris de 16 px. */

export function PriceCard({
  icon,
  title,
  price,
  sub,
  items,
  featured = false,
  tag,
}: {
  icon?: React.ReactNode;
  title: string;
  price: string;
  sub?: string;
  items: string[];
  featured?: boolean;
  tag?: string;
}) {
  return (
    <div
      className={cn(
        "flex h-full flex-col rounded-xl border bg-card p-6 sm:p-7",
        featured && "border-leman ring-1 ring-leman",
      )}
    >
      <div className="flex min-h-[22px] items-center justify-between gap-3">
        <p className="flex items-center gap-2 text-[15px] font-semibold text-foreground">
          {icon && <span aria-hidden className="text-muted-foreground [&_svg]:h-4 [&_svg]:w-4">{icon}</span>}
          {title}
        </p>
        {tag && <Badge variant="leman">{tag}</Badge>}
      </div>
      <p className="mt-6 text-[40px] font-semibold leading-none tracking-[-0.03em] tabular-nums text-foreground">{price}</p>
      <p className={cn("mt-2 text-[13px] leading-snug text-muted-foreground md:block md:min-h-[2.8em]", !sub && "hidden")}>{sub ?? " "}</p>
      <ul className="mt-5 space-y-3 border-t pt-5 text-[14px] leading-snug text-secondary-text">
        {items.map((t) => (
          <li key={t} className="flex items-start gap-2.5">
            <Check className="mt-0.5 h-4 w-4 shrink-0 text-leman" aria-hidden />
            {t}
          </li>
        ))}
      </ul>
    </div>
  );
}
