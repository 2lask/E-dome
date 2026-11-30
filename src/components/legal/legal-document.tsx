import { ChevronDown, TriangleAlert } from "lucide-react";
import { TocNav } from "@/components/marketing/toc-nav";

/* ── Mise en page d'un document juridique ───────────────────────────────────
   Présentation seulement : le titre, la date, l'avertissement et les sections
   arrivent tels quels de l'appelant. Lu comme un document : en-tête simple
   posé sur le fond, colonne de lecture d'environ 70 caractères, sommaire
   collant sur grand écran et replié sur téléphone. */

export function LegalDocument({
  title,
  updated,
  disclaimer,
  tocTitle,
  toc,
  children,
}: {
  title: string;
  updated: string;
  disclaimer: React.ReactNode;
  tocTitle: string;
  toc: { id: string; label: string }[];
  children: React.ReactNode;
}) {
  return (
    <div className="mx-auto w-full max-w-6xl">
      <div className="grid gap-10 lg:grid-cols-[240px_minmax(0,1fr)] lg:gap-16">
        <aside className="hidden lg:block">
          <div className="sticky top-8 max-h-[calc(100vh-4rem)] overflow-y-auto pb-6 pt-2">
            <TocNav items={toc} label={tocTitle} title={tocTitle} />
          </div>
        </aside>

        <article className="min-w-0 max-w-[720px]">
          <header className="border-b pb-8 pt-2">
            <p className="eyebrow">Document</p>
            <h1 className="mt-3 text-[28px] font-semibold leading-[1.15] tracking-[-0.02em] text-foreground md:text-[36px]">{title}</h1>
            <p className="mt-3 text-[13px] text-muted-foreground">{updated}</p>
          </header>

          <div role="note" className="mt-6 flex gap-3 rounded-lg border border-warning/30 bg-warning-soft px-4 py-3 text-[13px] leading-relaxed text-secondary-text">
            <TriangleAlert className="mt-0.5 h-4 w-4 shrink-0 text-warning" aria-hidden />
            <p>{disclaimer}</p>
          </div>

          <details className="group mt-6 rounded-lg border bg-card lg:hidden">
            <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-3 px-4 text-[14px] font-medium focus-visible:outline-2 focus-visible:outline-ring [&::-webkit-details-marker]:hidden">
              {tocTitle}
              <ChevronDown aria-hidden className="h-4 w-4 text-muted-foreground transition-transform duration-150 group-open:rotate-180 motion-reduce:transition-none" />
            </summary>
            <ol className="border-t p-1.5">
              {toc.map((t) => (
                <li key={t.id}>
                  <a href={`#${t.id}`} className="flex min-h-11 items-center rounded-md px-3 text-[14px] text-secondary-text hover:bg-subtle hover:text-foreground">{t.label}</a>
                </li>
              ))}
            </ol>
          </details>

          <div className="mt-10">{children}</div>
        </article>
      </div>
    </div>
  );
}

/* Une section : titre, puis le contenu tel quel. */
export function LegalSection({ id, title, children }: { id: string; title: string; children: React.ReactNode }) {
  return (
    <section id={id} aria-labelledby={`${id}-t`} className="scroll-mt-20 border-t py-8 first:border-t-0 first:pt-0">
      <h2 id={`${id}-t`} className="text-[18px] font-semibold leading-[1.3] tracking-[-0.01em] text-foreground md:text-[20px]">{title}</h2>
      <div className="mt-4 space-y-4 text-[15px] leading-[1.75] text-secondary-text md:text-base">{children}</div>
    </section>
  );
}
