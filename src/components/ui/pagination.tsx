import * as React from "react";
import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";

/* Pagination (DESIGN.md §5.13) : de vrais liens (la page se partage et
   fonctionne sans JavaScript), la page courante marquée `aria-current`,
   « Précédent » et « Suivant » toujours au même endroit. Sur mobile, seuls
   ces deux boutons et « Page 2 sur 7 » ; sur bureau, les numéros avec des
   points de suspension. Cibles de 44 px sur mobile. */

/** Les numéros à afficher : 1 … 4 5 6 … 12 (null = points de suspension). */
export function pageWindow(page: number, count: number): (number | null)[] {
  if (count <= 7) return Array.from({ length: count }, (_, i) => i + 1);
  const set = new Set([1, count, page - 1, page, page + 1].filter((n) => n >= 1 && n <= count));
  const sorted = [...set].sort((a, b) => a - b);
  const out: (number | null)[] = [];
  sorted.forEach((n, i) => {
    if (i > 0 && n - sorted[i - 1] > 1) out.push(n - sorted[i - 1] === 2 ? n - 1 : null);
    out.push(n);
  });
  return out;
}

const itemCls =
  "inline-flex h-10 min-w-10 items-center justify-center gap-1 rounded-lg border px-3 text-[14px] font-medium tabular-nums transition-colors duration-150 max-md:h-11 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring";

export function Pagination({
  page,
  pageCount,
  hrefFor,
  onNavigate,
  className,
  label = "Pagination",
}: {
  page: number;
  pageCount: number;
  hrefFor: (page: number) => string;
  /** Interception facultative (transition, état de chargement). */
  onNavigate?: (page: number, e: React.MouseEvent<HTMLAnchorElement>) => void;
  className?: string;
  label?: string;
}) {
  if (pageCount <= 1) return null;
  const go = (n: number) => (e: React.MouseEvent<HTMLAnchorElement>) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
    onNavigate?.(n, e);
  };
  const edge = (n: number, dir: "prev" | "next") => {
    const Icon = dir === "prev" ? ChevronLeft : ChevronRight;
    const text = dir === "prev" ? "Précédent" : "Suivant";
    const disabled = dir === "prev" ? n < 1 : n > pageCount;
    if (disabled) {
      return (
        <span aria-disabled="true" className={cn(itemCls, "cursor-not-allowed border-border bg-card text-muted-foreground opacity-50")}>
          {dir === "prev" && <Icon className="h-4 w-4" aria-hidden />}{text}{dir === "next" && <Icon className="h-4 w-4" aria-hidden />}
        </span>
      );
    }
    return (
      <Link
        href={hrefFor(n)}
        rel={dir}
        onClick={go(n)}
        className={cn(itemCls, "border-border-strong bg-card text-foreground hover:bg-subtle")}
      >
        {dir === "prev" && <Icon className="h-4 w-4" aria-hidden />}{text}{dir === "next" && <Icon className="h-4 w-4" aria-hidden />}
      </Link>
    );
  };

  return (
    <nav aria-label={label} className={cn("flex items-center justify-between gap-2 sm:justify-center", className)}>
      {edge(page - 1, "prev")}
      <p className="text-[13px] tabular-nums text-muted-foreground sm:hidden">
        Page <span className="font-medium text-foreground">{page}</span> sur {pageCount}
      </p>
      <ul className="hidden items-center gap-1 sm:flex">
        {pageWindow(page, pageCount).map((n, i) =>
          n === null ? (
            <li key={`gap-${i}`} aria-hidden className="px-1 text-[14px] text-muted-foreground">…</li>
          ) : (
            <li key={n}>
              <Link
                href={hrefFor(n)}
                onClick={go(n)}
                aria-current={n === page ? "page" : undefined}
                aria-label={`Page ${n}`}
                className={cn(
                  itemCls,
                  n === page
                    ? "border-leman-border bg-leman-soft text-leman-text"
                    : "border-transparent text-secondary-text hover:border-border hover:bg-card hover:text-foreground",
                )}
              >
                {n}
              </Link>
            </li>
          ),
        )}
      </ul>
      {edge(page + 1, "next")}
    </nav>
  );
}
