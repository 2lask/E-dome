import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/supabase/current-user";
import { getInvoice } from "@/lib/supabase/invoice-actions";
import { InvoiceDocument } from "@/components/factures/invoice-document";

export const metadata: Metadata = { title: "Facture", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

/* ── /factures/[id] — la facture E-Dome, document A4 imprimable ──────────────
   Hors de la coquille de l'application (pas de barre latérale) : c'est un
   document. En haut, l'en-tête et la ligne facturée ; en bas, la section
   paiement de la QR-facture (105 mm), à détacher ou à scanner. Accès : le
   vendeur concerné, ou l'équipe (EDOME_ADMIN_EMAILS). */

export default async function InvoicePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await getCurrentUser();
  if (!user) redirect(`/auth/connexion?redirect=${encodeURIComponent(`/factures/${id}`)}`);
  const res = await getInvoice(id);
  if (!res.ok) notFound();
  return <InvoiceDocument invoice={res.invoice} billing={res.billing} svg={res.svg} />;
}
