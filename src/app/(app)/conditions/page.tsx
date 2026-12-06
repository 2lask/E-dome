import type { Metadata } from "next";
import { pageMetadata } from "@/lib/seo";
import { SECTIONS, conditionsMeta } from "@/content/conditions";
import { LegalDocument, LegalSection } from "@/components/legal/legal-document";

export const metadata: Metadata = pageMetadata({
  title: conditionsMeta.title,
  description: "Les conditions d'utilisation d'E-Dome : publication des biens, commission d'apport, rôle de la plateforme, barème et responsabilités.",
  path: "/conditions",
});

/* ── /conditions ────────────────────────────────────────────────────────────

   Le contenu — treize sections, les quatre règles en §2, le barème généré —
   vit dans `src/content/conditions.ts`. Cette page ne fait que le disposer
   (Server Component ; le sommaire actif est le seul îlot client). */

export default function ConditionsPage() {
  return (
    <LegalDocument
      title={conditionsMeta.title}
      updated={conditionsMeta.updated}
      disclaimer={conditionsMeta.disclaimer}
      tocTitle={conditionsMeta.tocTitle}
      toc={SECTIONS.map((s) => ({ id: s.id, label: s.title }))}
    >
      {SECTIONS.map((s) => (
        <LegalSection key={s.id} id={s.id} title={s.title}>
          <div className="whitespace-pre-line">{s.content}</div>
          {s.table && (
            <div role="region" aria-label={`Tableau : ${s.title}`} tabIndex={0} className="my-2 overflow-x-auto rounded-xl border bg-card">
              <table className="w-full min-w-[520px] text-[13.5px]">
                <thead>
                  <tr className="bg-subtle/60">
                    {s.table[0].map((h, i) => (
                      <th key={i} scope="col" className="border-b p-3 text-left text-[12px] font-medium text-muted-foreground">{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {s.table.slice(1).map((row, ri) => (
                    <tr key={ri} className="border-b last:border-0">
                      {row.map((cell, ci) => (
                        <td key={ci} className="p-3 align-top text-secondary-text">{cell}</td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          {s.contentAfter && <div className="whitespace-pre-line">{s.contentAfter}</div>}
        </LegalSection>
      ))}
    </LegalDocument>
  );
}
