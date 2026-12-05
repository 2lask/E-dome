import { ChevronDown, TriangleAlert } from "lucide-react";
import { TocNav } from "@/components/marketing/toc-nav";
import { BrandPage, Container } from "@/components/marketing/blocks";

/* ── Mise en page d'un document juridique ───────────────────────────────────
   Présentation seulement : le titre, la date, l'avertissement et les sections
   arrivent tels quels de l'appelant. Lu comme un document : en-tête de marque
   clair pleine largeur, colonne de lecture d'environ 70 caractères, sommaire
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
    <BrandPage>
      <header className="surface-atmosphere border-b">
        <Container className="pb-12 pt-12 md:pb-16 md:pt-20">
          <p className="text-[13px] font-medium tracking-[-0.005em] text-leman">Document</p>
          <h1 className="display-l mt-5 max-w-3xl">{title}</h1>
          <p className="num mt-4 text-[13px] text-muted-foreground">{updated}</p>
        </Container>
      </header>

      <Container className="pb-20 pt-10 md:pb-28 md:pt-14">
        <div className="grid gap-10 lg:grid-cols-[220px_minmax(0,1fr)] lg:gap-16">
          <aside className="hidden lg:block">
            <div className="sticky top-8 max-h-[calc(100vh-4rem)] overflow-y-auto pb-6">
              <TocNav items={toc} label={tocTitle} title={tocTitle} />
            </div>
          </aside>

          <article className="min-w-0 max-w-[720px]">
            <div role="note" className="flex gap-3 rounded-lg border border-warning/30 bg-warning-soft px-4 py-3 text-[13.5px] leading-relaxed text-warning-text">
              <TriangleAlert className="mt-0.5 h-4 w-4 shrink-0 text-warning" aria-hidden />
              <p>{disclaimer}</p>
            </div>

            <details className="group mt-6 rounded-lg border bg-card lg:hidden">
              <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-3 rounded-lg px-4 text-[14px] font-medium focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring [&::-webkit-details-marker]:hidden">
                {tocTitle}
                <ChevronDown aria-hidden className="h-4 w-4 text-muted-foreground transition-transform duration-150 group-open:rotate-180 motion-reduce:transition-none" />
              </summary>
              <ol className="border-t p-1.5">
                {toc.map((t) => (
                  <li key={t.id}>
                    <a href={`#${t.id}`} className="flex min-h-11 items-center rounded-md px-3 text-[14px] text-secondary-text hover:bg-subtle hover:text-foreground focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring">{t.label}</a>
                  </li>
                ))}
              </ol>
            </details>

            <div className="mt-12">{children}</div>
          </article>
        </div>
      </Container>
    </BrandPage>
  );
}

/* Une section : titre, puis le contenu tel quel. */
export function LegalSection({ id, title, children }: { id: string; title: string; children: React.ReactNode }) {
  return (
    <section id={id} aria-labelledby={`${id}-t`} className="scroll-mt-20 border-t py-10 first:border-t-0 first:pt-0">
      <h2 id={`${id}-t`} className="text-[22px] font-semibold leading-tight tracking-[-0.025em] text-foreground md:text-[24px]">{title}</h2>
      <div className="mt-5 space-y-4 text-[15px] leading-[1.75] text-secondary-text md:text-base">{children}</div>
    </section>
  );
}
