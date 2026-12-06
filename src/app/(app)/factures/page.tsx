import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { FileText, AlertTriangle, ArrowUpRight } from "lucide-react";
import { getCurrentUser } from "@/lib/supabase/current-user";
import { listMyInvoices } from "@/lib/supabase/invoice-actions";
import { PageHeader } from "@/components/ui/page-header";
import { StatCard } from "@/components/ui/stat-card";
import { EmptyState } from "@/components/ui/empty-state";
import { StatusBadge, type StatusTone } from "@/components/ui/status-badge";
import { formatNumber } from "@/lib/format";

export const metadata: Metadata = { title: "Factures", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

/* ── /factures — les factures E-Dome du vendeur ──────────────────────────────
   Une facture par commission confirmée : la part d'E-Dome (12 %), payable
   par QR-facture. Rien d'autre n'est jamais facturé. */

const dateFr = (iso: string) =>
  new Intl.DateTimeFormat("fr-CH", { day: "numeric", month: "short", year: "numeric", timeZone: "Europe/Zurich" }).format(new Date(iso));

export default async function FacturesPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/auth/connexion?redirect=%2Ffactures");
  const { invoices, ready } = await listMyInvoices();
  const open = invoices.filter((i) => i.status === "emise");
  const openTotal = open.reduce((t, i) => t + i.amountChf, 0);
  const paidTotal = invoices.filter((i) => i.status === "payee").reduce((t, i) => t + i.amountChf, 0);

  return (
    <div className="mx-auto w-full max-w-5xl">
      <PageHeader
        className="mb-8"
        title="Factures"
        description="Quand une commission d'apport est réglée et confirmée, E-Dome vous facture sa part (12 %, 3 CHF au minimum, comprise dans la commission convenue). Paiement par QR-facture, depuis votre application bancaire."
      />
      {invoices.length > 0 && (
      <div className="mb-10 grid grid-cols-1 divide-y border-y sm:grid-cols-3 sm:divide-x sm:divide-y-0">
        <StatCard bare className="py-4 sm:py-5 sm:pr-6" label="À payer" value={`${formatNumber(openTotal, 2)} CHF`} hint={`${open.length} facture${open.length > 1 ? "s" : ""} ouverte${open.length > 1 ? "s" : ""}`} />
        <StatCard bare className="py-4 sm:px-6 sm:py-5" label="Déjà payé" value={`${formatNumber(paidTotal, 2)} CHF`} hint="depuis l'ouverture du compte" />
        <StatCard bare className="py-4 sm:py-5 sm:pl-6" label="Factures" value={String(invoices.length)} hint="au total" />
      </div>
      )}

      {!ready && (
        <p role="status" className="mb-6 flex items-start gap-3 rounded-lg border bg-card px-4 py-3 text-[13px]">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-warning" aria-hidden />
          La facturation arrive très bientôt.
        </p>
      )}

      {invoices.length === 0 ? (
        <EmptyState icon={FileText} title="Aucune facture" description="Vous n'avez rien à payer à E-Dome. Une facture n'apparaît qu'après une commission réglée et confirmée." />
      ) : (
        <ul className="overflow-hidden rounded-xl border bg-card">
          {invoices.map((i) => {
            const tone: StatusTone = i.status === "payee" ? "success" : i.status === "annulee" ? "neutral" : i.overdue ? "danger" : "warning";
            const label = i.status === "payee" ? "Payée" : i.status === "annulee" ? "Annulée" : i.overdue ? "Échue" : "À payer";
            return (
              <li key={i.id} className="border-b last:border-b-0">
                <Link href={`/factures/${i.id}`} className="flex items-center gap-4 px-5 py-4 transition-colors hover:bg-subtle">
                  <span className="min-w-0 flex-1">
                    <span className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-[13px]">{i.number}</span>
                      <StatusBadge tone={tone}>{label}</StatusBadge>
                    </span>
                    <span className="mt-1 block truncate text-[13px] text-muted-foreground">
                      {i.label || "Part E-Dome sur une commission"} · émise le {dateFr(i.issuedAt)} · échéance {dateFr(i.dueAt)}
                    </span>
                  </span>
                  <span className="num shrink-0 text-[15px] font-semibold">{formatNumber(i.amountChf, 2)} CHF</span>
                  <ArrowUpRight className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
