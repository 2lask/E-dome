import { cn } from "@/lib/utils";

/* ── Colonne de tarif (DESIGN.md v2 §3.5, critique « Tarifs ») ───────────────
   Plus de carte « mise en avant » cerclée de léman : les trois rôles ont le
   même poids et se lisent côte à côte dans UN seul cadre (`PriceTable`),
   colonnes séparées par un filet. Rôle · montant (Geist, chiffres
   tabulaires) · précision · ce qui est compris, en liste à filets fins.
   `featured` et `tag` sont acceptés pour compatibilité et ignorés. */

export function PriceTable({ children, label }: { children: React.ReactNode; label?: string }) {
  return (
    <ul aria-label={label} className="grid divide-y overflow-hidden rounded-[20px] border bg-card shadow-xs md:grid-cols-3 md:divide-x md:divide-y-0">
      {children}
    </ul>
  );
}

export function PriceCard({
  icon,
  title,
  price,
  sub,
  items,
  className,
}: {
  icon?: React.ReactNode;
  title: string;
  price: string;
  sub?: string;
  items: string[];
  featured?: boolean;
  tag?: string;
  className?: string;
}) {
  return (
    <li className={cn("flex min-w-0 flex-col p-6 sm:p-8", className)}>
      <h3 className="flex items-center gap-2 text-[14px] font-medium text-secondary-text">
        {icon && <span aria-hidden className="text-muted-foreground [&_svg]:h-4 [&_svg]:w-4">{icon}</span>}
        {title}
      </h3>
      <p className="num mt-6 whitespace-nowrap text-[40px] font-semibold leading-none tracking-[-0.04em] text-foreground md:text-[48px]">
        {price}
      </p>
      <p className="mt-3 min-h-[1.4em] text-[13.5px] leading-snug text-muted-foreground">{sub ?? ""}</p>
      <ul className="mt-6 divide-y border-t text-[14.5px] leading-snug text-secondary-text">
        {items.map((t) => (
          <li key={t} className="py-3">{t}</li>
        ))}
      </ul>
    </li>
  );
}
