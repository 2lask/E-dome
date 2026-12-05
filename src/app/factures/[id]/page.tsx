import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { getCurrentUser } from "@/lib/supabase/current-user";
import { getInvoice } from "@/lib/supabase/invoice-actions";
import { formatReference } from "@/lib/qr-bill";
import { formatNumber } from "@/lib/format";
import { PaymentPart } from "@/components/factures/payment-part";
import { PrintButton } from "@/components/factures/print-button";

export const metadata: Metadata = { title: "Facture", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

/* ── /factures/[id] — la facture E-Dome, document A4 imprimable ──────────────
   Hors de la coquille de l'application (pas de barre latérale) : c'est un
   document. En haut, l'en-tête et la ligne facturée ; en bas, la section
   paiement de la QR-facture (105 mm), à détacher ou à scanner. Accès : le
   vendeur concerné, ou l'équipe (EDOME_ADMIN_EMAILS). */

const dateFr = (iso: string) =>
  new Intl.DateTimeFormat("fr-CH", { day: "numeric", month: "long", year: "numeric", timeZone: "Europe/Zurich" }).format(new Date(iso));

export default async function InvoicePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await getCurrentUser();
  if (!user) redirect(`/auth/connexion?redirect=${encodeURIComponent(`/factures/${id}`)}`);
  const res = await getInvoice(id);
  if (!res.ok) notFound();
  const { invoice, billing, svg } = res;
  const statusLabel = invoice.status === "payee" ? `Payée le ${dateFr(invoice.paidAt ?? invoice.issuedAt)}` : invoice.status === "annulee" ? "Annulée" : invoice.overdue ? "Échue" : "À payer";

  return (
    <div className="min-h-screen bg-paper py-6 print:bg-white print:py-0">
      <style>{`@page { size: A4; margin: 0; } @media print { .no-print { display: none !important; } .a4 { box-shadow: none !important; border: 0 !important; margin: 0 !important; } }`}</style>
      <div className="no-print mx-auto mb-4 flex w-full max-w-[210mm] flex-wrap items-center justify-between gap-3 px-4 sm:px-0">
        <Link href="/factures" className="inline-flex items-center gap-1.5 text-[14px] font-medium text-secondary-text hover:text-foreground">
          <ArrowLeft className="h-4 w-4" aria-hidden /> Mes factures
        </Link>
        <PrintButton />
      </div>

      <div className="overflow-x-auto">
        <article
          className="a4 mx-auto flex flex-col border bg-white text-black shadow-[var(--shadow-raised)]"
          style={{ width: "210mm", minHeight: "297mm" }}
          aria-label={`Facture ${invoice.number}`}
        >
          <div style={{ padding: "18mm 18mm 0", flex: 1 }}>
            <header className="flex items-start justify-between gap-6">
              <div>
                <p className="text-[20px] font-semibold tracking-[-0.02em]">E-Dome</p>
                {billing ? (
                  <address className="mt-2 text-[12px] not-italic leading-relaxed text-neutral-600">
                    {billing.creditor.name}<br />
                    {[billing.creditor.street, billing.creditor.buildingNumber].filter(Boolean).join(" ")}
                    {(billing.creditor.street || billing.creditor.buildingNumber) && <br />}
                    {billing.creditor.postalCode} {billing.creditor.town}
                    {billing.uid && <><br />IDE {billing.uid}</>}
                  </address>
                ) : (
                  <p className="mt-2 text-[12px] text-neutral-600">Coordonnées de l&apos;entreprise bientôt disponibles.</p>
                )}
              </div>
              <div className="text-right">
                <p className="text-[26px] font-semibold tracking-[-0.03em]">Facture</p>
                <p className="mt-1 font-mono text-[13px]">{invoice.number}</p>
                <p className="mt-2 inline-block rounded-md border px-2 py-0.5 text-[12px] font-medium">{statusLabel}</p>
              </div>
            </header>

            <dl className="mt-12 grid grid-cols-3 gap-6 text-[12px]">
              <div><dt className="text-neutral-500">Adressée à</dt><dd className="mt-1 font-medium">{invoice.payerName || "Le vendeur"}</dd></div>
              <div><dt className="text-neutral-500">Date</dt><dd className="mt-1 font-medium">{dateFr(invoice.issuedAt)}</dd></div>
              <div><dt className="text-neutral-500">Échéance</dt><dd className="mt-1 font-medium">{dateFr(invoice.dueAt)}</dd></div>
            </dl>

            <table className="mt-12 w-full text-[13px]">
              <thead>
                <tr className="border-b border-black text-left text-[11px] uppercase tracking-[0.06em] text-neutral-500">
                  <th className="pb-2 font-medium">Désignation</th>
                  <th className="pb-2 text-right font-medium">Montant</th>
                </tr>
              </thead>
              <tbody>
                <tr className="border-b">
                  <td className="py-4 pr-6">
                    <p className="font-medium">Part E-Dome (12 %) sur une commission d&apos;apport réglée</p>
                    {invoice.label && <p className="mt-1 text-[12px] text-neutral-600">{invoice.label}</p>}
                    <p className="mt-1 text-[12px] text-neutral-600">Comprise dans la commission convenue avec l&apos;apporteur ; due seulement parce que la commission l&apos;était.</p>
                  </td>
                  <td className="num py-4 text-right font-medium">{formatNumber(invoice.amountChf, 2)} CHF</td>
                </tr>
              </tbody>
              <tfoot>
                <tr>
                  <td className="pt-4 text-right font-semibold">Total à payer</td>
                  <td className="num pt-4 text-right text-[16px] font-semibold">{formatNumber(invoice.amountChf, 2)} CHF</td>
                </tr>
              </tfoot>
            </table>

            <p className="mt-10 text-[12px] leading-relaxed text-neutral-600">
              Paiement : scannez la QR-facture ci-dessous avec votre application bancaire, ou saisissez la référence{" "}
              <span className="font-mono">{formatReference(invoice.reference)}</span>. E-Dome ne détient jamais l&apos;argent des
              commissions : cette facture ne porte que sur sa propre part.
            </p>
          </div>

          {billing && svg ? (
            <PaymentPart invoice={invoice} billing={billing} svg={svg} />
          ) : (
            <div className="m-[18mm] rounded-lg border border-dashed p-5 text-[13px] text-neutral-600">
              {invoice.status === "annulee"
                ? "Cette facture est annulée : rien n'est à payer."
                : "Les coordonnées de paiement d'E-Dome seront bientôt disponibles. Vous recevrez la QR-facture par e-mail ; rien n'est à faire pour l'instant."}
            </div>
          )}
        </article>
      </div>
    </div>
  );
}
