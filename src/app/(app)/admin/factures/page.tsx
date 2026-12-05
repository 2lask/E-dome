import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/supabase/current-user";
import { adminListInvoices, getBillingIdentity } from "@/lib/supabase/invoice-actions";
import { InvoiceAdminActions } from "@/components/factures/invoice-admin-actions";
import { formatNumber } from "@/lib/format";

export const metadata: Metadata = { title: "Factures (équipe)", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

/* ── /admin/factures — encaissement de la part E-Dome ────────────────────────
   Toutes les factures (migration 019), à pointer « Payée » quand le
   virement arrive sur le compte d'E-Dome (référence RF… sur le relevé).
   Le revenu « encaissé » de la Part du réseau en dépend. Accès :
   EDOME_ADMIN_EMAILS. */

const dateFr = (iso: string) =>
  new Intl.DateTimeFormat("fr-CH", { day: "numeric", month: "short", year: "numeric", timeZone: "Europe/Zurich" }).format(new Date(iso));

export default async function AdminFacturesPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/auth/connexion?redirect=%2Fadmin%2Ffactures");
  const [{ invoices, ready, allowed }, billing] = await Promise.all([adminListInvoices(), getBillingIdentity()]);
  if (!allowed) {
    return (
      <div className="mx-auto max-w-md py-20 text-center">
        <h1 className="text-[20px] font-semibold">Accès réservé</h1>
        <p className="mt-2 text-[14px] text-muted-foreground">Adresse à ajouter dans EDOME_ADMIN_EMAILS.</p>
      </div>
    );
  }
  const open = invoices.filter((i) => i.status === "emise");
  const sum = (xs: typeof invoices) => xs.reduce((t, i) => t + i.amountChf, 0);

  return (
    <div className="mx-auto w-full max-w-5xl">
      <h1 className="text-[24px] font-semibold tracking-[-0.02em]">Factures E-Dome</h1>
      <p className="mt-1 text-[14px] text-muted-foreground">
        {ready ? `${open.length} ouverte(s) · ${formatNumber(sum(open), 2)} CHF à encaisser · ${formatNumber(sum(invoices.filter((i) => i.status === "payee")), 2)} CHF encaissés.` : "Migration 019 non appliquée."}
        {!billing && " Coordonnées de facturation absentes (EDOME_PAYOUT_HOLDER, EDOME_PAYOUT_IBAN, EDOME_BILLING_POSTCODE, EDOME_BILLING_TOWN) : les factures s'affichent sans QR code."}
      </p>
      <div className="mt-6 overflow-x-auto rounded-xl border bg-card">
        <table className="w-full text-[13px]">
          <thead className="bg-paper text-left text-[12px] text-muted-foreground">
            <tr>
              <th className="px-3 py-2 font-medium">Facture</th>
              <th className="px-3 py-2 font-medium">Payeur</th>
              <th className="px-3 py-2 font-medium">Émise</th>
              <th className="px-3 py-2 font-medium">Échéance</th>
              <th className="px-3 py-2 text-right font-medium">Montant</th>
              <th className="px-3 py-2 font-medium">Statut</th>
              <th className="px-3 py-2" />
            </tr>
          </thead>
          <tbody className="divide-y">
            {invoices.length === 0 && (
              <tr><td colSpan={7} className="px-3 py-8 text-center text-muted-foreground">Aucune facture.</td></tr>
            )}
            {invoices.map((i) => (
              <tr key={i.id}>
                <td className="px-3 py-2.5"><Link href={`/factures/${i.id}`} className="font-mono text-leman hover:underline">{i.number}</Link></td>
                <td className="px-3 py-2.5">{i.payerName || "—"}</td>
                <td className="px-3 py-2.5">{dateFr(i.issuedAt)}</td>
                <td className="px-3 py-2.5">{dateFr(i.dueAt)}</td>
                <td className="num px-3 py-2.5 text-right font-medium">{formatNumber(i.amountChf, 2)}</td>
                <td className="px-3 py-2.5">{i.status === "payee" ? `payée ${i.paidAt ? dateFr(i.paidAt) : ""}` : i.status === "annulee" ? "annulée" : i.overdue ? "échue" : "ouverte"}</td>
                <td className="px-3 py-2.5">{i.status === "emise" && <InvoiceAdminActions id={i.id} />}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
