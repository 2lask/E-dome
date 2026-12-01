import type { Metadata } from "next";
import { FileText, ShieldCheck, Clock } from "lucide-react";
import { getSharedDossier } from "@/lib/supabase/dossier-actions";
import { DOC_KINDS, PERMITS, SITUATIONS } from "@/lib/dossier";
import { frDay } from "@/lib/my-property";
import { formatNumber } from "@/lib/format";
import { PageHeader } from "@/components/ui/page-header";

/* ── Dossier de location partagé (lien personnel, 30 jours) ──────────────────
   Ouvert par le propriétaire qui a reçu la demande. Jamais indexé. Les pièces
   s'ouvrent par des liens signés valables 10 minutes. */

export const metadata: Metadata = { title: "Dossier de location", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

export default async function SharedDossierPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const s = await getSharedDossier(token);
  if (!s) {
    return (
      <div className="mx-auto w-full max-w-md py-16">
        <div className="flex flex-col items-center gap-3 rounded-xl border border-dashed border-border-strong bg-card px-6 py-10 text-center">
          <Clock className="h-6 w-6 text-muted-foreground" aria-hidden />
          <h1 className="text-[18px] font-semibold leading-[1.3] tracking-[-0.01em]">Lien expiré ou révoqué</h1>
          <p className="max-w-sm text-[13px] leading-relaxed text-muted-foreground">Ce dossier n&apos;est plus partagé. Demandez au candidat de vous le renvoyer.</p>
        </div>
      </div>
    );
  }
  const d = s.dossier;
  const label = (list: { value: string; label: string }[], v: string) => list.find((x) => x.value === v)?.label ?? "—";
  const rows: [string, string][] = [
    ["Situation", label(SITUATIONS, d.situation)],
    ["Employeur ou école", d.employer || "—"],
    ["Revenu mensuel net du ménage", d.monthlyIncome ? `CHF ${formatNumber(d.monthlyIncome)}` : "—"],
    ["Nationalité ou permis", label(PERMITS, d.permit)],
    ["Occupants", `${d.occupants} adulte${d.occupants > 1 ? "s" : ""}${d.children ? `, ${d.children} enfant${d.children > 1 ? "s" : ""}` : ""}`],
    ["Animaux", d.pets ? "Oui" : "Non"],
    ["Fumeur·se", d.smoker ? "Oui" : "Non"],
  ];
  return (
    <div className="mx-auto w-full max-w-3xl">
      <PageHeader
        className="mb-8"
        eyebrow="Dossier de location"
        title={s.ownerName}
        description={
          <span className="inline-flex items-center gap-1.5 text-[13px]">
            <ShieldCheck className="h-4 w-4 shrink-0" aria-hidden /> Partagé avec vous seul · valable jusqu&apos;au {frDay(s.expiresAt)}
          </span>
        }
      />
      {d.intro && <p className="mb-6 whitespace-pre-line rounded-xl bg-subtle px-5 py-4 text-[15px] leading-relaxed text-secondary-text md:text-sm">{d.intro}</p>}
      <dl className="divide-y rounded-xl border bg-card">
        {rows.map(([k, v]) => (
          <div key={k} className="grid gap-1 px-5 py-3 sm:grid-cols-[240px_1fr]"><dt className="text-[13px] text-muted-foreground">{k}</dt><dd className="text-sm font-medium tabular-nums">{v}</dd></div>
        ))}
      </dl>
      <h2 className="mb-4 mt-10 text-[18px] font-semibold leading-[1.3] tracking-[-0.01em] md:text-[20px]">Pièces</h2>
      {s.docs.length === 0 ? (
        <p className="rounded-xl border border-dashed border-border-strong bg-card px-5 py-6 text-center text-[13px] text-muted-foreground">Aucune pièce jointe pour l&apos;instant.</p>
      ) : (
        <ul className="divide-y rounded-xl border bg-card">
          {s.docs.map((doc) => (
            <li key={doc.id} className="flex items-center gap-3 px-5 py-3">
              <FileText className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />
              <div className="min-w-0 flex-1">
                <p className="text-sm font-medium">{DOC_KINDS.find((k) => k.kind === doc.kind)?.label ?? "Document"}</p>
                <p className="truncate text-[13px] text-muted-foreground">{doc.name}</p>
              </div>
              {doc.url && <a href={doc.url} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center px-1 text-[13px] font-medium text-leman hover:underline md:min-h-0">Ouvrir</a>}
            </li>
          ))}
        </ul>
      )}
      <p className="mt-6 text-[12px] leading-relaxed text-muted-foreground">
        Ces documents sont confiés pour l&apos;examen de cette candidature uniquement. Ne les conservez pas au-delà, ne les transmettez pas.
      </p>
    </div>
  );
}
