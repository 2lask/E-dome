"use server";

import { createClient } from "./server";
import { createAdminClient } from "./admin";
import { getCurrentUser } from "./current-user";
import { isAdminEmail } from "./admin-guard";
import { notifyUser } from "../email/notify";
import { creditorReference, qrBillPayload, qrBillSvg, QrBillError, type QrBillAddress } from "../qr-bill";
import { formatIban } from "../reglements";

/* ── FACTURES E-DOME (migration 019) ─────────────────────────────────────────

   La part de 12 % d'une commission confirmée est facturée au vendeur avec
   une QR-facture suisse. La facture naît dans la base (déclencheur sur
   `settlements`) ; ce module la lit, la présente et permet à l'équipe de
   pointer le paiement.

   Coordonnées d'E-Dome (créancier) — variables serveur, publiques par nature
   puisqu'elles figurent sur chaque facture :
     EDOME_PAYOUT_HOLDER   raison sociale (ex. « E-Dome Sàrl »)
     EDOME_PAYOUT_IBAN     IBAN ORDINAIRE suisse (pas un QR-IBAN)
     EDOME_BILLING_STREET  rue          EDOME_BILLING_BUILDING  numéro
     EDOME_BILLING_POSTCODE NPA         EDOME_BILLING_TOWN      localité
     EDOME_BILLING_UID     IDE (CHE-…), facultatif
   Tant qu'elles manquent, la facture s'affiche sans QR code, avec la mention
   « coordonnées de paiement bientôt disponibles ». */

type Ok<T = object> = ({ ok: true } & T) | { ok: false; error: string };
const MISSING = ["42P01", "PGRST205", "42703", "PGRST200", "PGRST204"];

export interface InvoiceStatusInfo {
  status: "emise" | "payee" | "annulee";
  overdue: boolean;
}

export interface Invoice extends InvoiceStatusInfo {
  id: string;
  number: string;
  reference: string;
  label: string;
  amountChf: number;
  payerName: string;
  issuedAt: string;
  dueAt: string;
  paidAt: string | null;
}

export interface BillingIdentity {
  creditor: QrBillAddress;
  iban: string;
  ibanDisplay: string;
  uid: string | null;
}

/** Les coordonnées de facturation d'E-Dome, ou `null` si incomplètes. */
export async function getBillingIdentity(): Promise<BillingIdentity | null> {
  const e = process.env;
  const name = (e.EDOME_PAYOUT_HOLDER ?? "").trim();
  const iban = (e.EDOME_PAYOUT_IBAN ?? "").replace(/\s+/g, "").toUpperCase();
  const postalCode = (e.EDOME_BILLING_POSTCODE ?? "").trim();
  const town = (e.EDOME_BILLING_TOWN ?? "").trim();
  if (!name || !iban || !postalCode || !town) return null;
  return {
    creditor: {
      name,
      street: (e.EDOME_BILLING_STREET ?? "").trim() || undefined,
      buildingNumber: (e.EDOME_BILLING_BUILDING ?? "").trim() || undefined,
      postalCode,
      town,
      country: "CH",
    },
    iban,
    ibanDisplay: formatIban(iban),
    uid: (e.EDOME_BILLING_UID ?? "").trim() || null,
  };
}

type Row = {
  id: string; number: string; ref_body: string; label: string; amount_chf: number; payer_name: string;
  status: Invoice["status"]; issued_at: string; due_at: string; paid_at: string | null;
};
const COLS = "id, number, ref_body, label, amount_chf, payer_name, status, issued_at, due_at, paid_at";

function toInvoice(r: Row, now: number): Invoice {
  return {
    id: r.id,
    number: r.number,
    reference: creditorReference(r.ref_body),
    label: r.label,
    amountChf: Number(r.amount_chf) || 0,
    payerName: r.payer_name,
    status: r.status,
    overdue: r.status === "emise" && new Date(r.due_at).getTime() < now,
    issuedAt: r.issued_at,
    dueAt: r.due_at,
    paidAt: r.paid_at,
  };
}

/** Mes factures (vendeur). `ready: false` tant que la migration 019 manque. */
export async function listMyInvoices(): Promise<{ invoices: Invoice[]; ready: boolean }> {
  const supabase = await createClient();
  if (!supabase) return { invoices: [], ready: false };
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { invoices: [], ready: false };
  const { data, error } = await supabase.from("edome_invoices").select(COLS).eq("payer_id", user.id).order("issued_at", { ascending: false }).limit(200);
  if (error) return { invoices: [], ready: !MISSING.includes(error.code ?? "") };
  const now = Date.now();
  return { invoices: (data as Row[]).map((r) => toInvoice(r, now)), ready: true };
}

/** Nombre de factures à payer (pastille, rappels). */
export async function countMyOpenInvoices(): Promise<number> {
  const { invoices } = await listMyInvoices();
  return invoices.filter((i) => i.status === "emise").length;
}

/**
 * Une facture avec son QR code : pour son payeur, ou pour l'équipe.
 * `svg` est null si les coordonnées d'E-Dome ne sont pas configurées.
 */
export async function getInvoice(id: string): Promise<
  Ok<{ invoice: Invoice; billing: BillingIdentity | null; svg: string | null; payload: string | null }>
> {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return { ok: false, error: "Facture introuvable." };
  const user = await getCurrentUser();
  if (!user) return { ok: false, error: "Reconnectez-vous." };
  const admin = isAdminEmail(user.email);
  const client = admin ? createAdminClient() : await createClient();
  if (!client) return { ok: false, error: "Service indisponible." };
  let q = client.from("edome_invoices").select(`${COLS}, payer_id`).eq("id", id);
  if (!admin) q = q.eq("payer_id", user.id);
  const { data, error } = await q.maybeSingle();
  if (error || !data) return { ok: false, error: "Facture introuvable." };
  const invoice = toInvoice(data as Row, Date.now());
  const billing = await getBillingIdentity();
  let svg: string | null = null;
  let payload: string | null = null;
  if (billing && invoice.status !== "annulee") {
    try {
      payload = qrBillPayload({
        iban: billing.iban,
        creditor: billing.creditor,
        amount: invoice.amountChf,
        currency: "CHF",
        reference: invoice.reference,
        message: `Facture ${invoice.number}`,
      });
      svg = qrBillSvg(payload);
    } catch (e) {
      if (!(e instanceof QrBillError)) throw e;
    }
  }
  return { ok: true, invoice, billing, svg, payload };
}

/* ── Équipe : liste, pointage, annulation ───────────────────────────────── */

async function requireAdmin() {
  const user = await getCurrentUser();
  if (!user || !isAdminEmail(user.email)) return null;
  return createAdminClient();
}

export async function adminListInvoices(): Promise<{ invoices: Invoice[]; ready: boolean; allowed: boolean }> {
  const admin = await requireAdmin();
  if (!admin) return { invoices: [], ready: false, allowed: false };
  const { data, error } = await admin.from("edome_invoices").select(COLS).order("issued_at", { ascending: false }).limit(500);
  if (error) return { invoices: [], ready: !MISSING.includes(error.code ?? ""), allowed: true };
  const now = Date.now();
  return { invoices: (data as Row[]).map((r) => toInvoice(r, now)), ready: true, allowed: true };
}

export async function markInvoicePaid(id: string): Promise<Ok> {
  const admin = await requireAdmin();
  if (!admin) return { ok: false, error: "Accès réservé." };
  const { data, error } = await admin
    .from("edome_invoices")
    .update({ status: "payee", paid_at: new Date().toISOString() })
    .eq("id", id)
    .eq("status", "emise")
    .select("id")
    .maybeSingle();
  if (error || !data) return { ok: false, error: "Cette facture n'est plus ouverte." };
  return { ok: true };
}

export async function cancelInvoice(id: string, note: string): Promise<Ok> {
  const admin = await requireAdmin();
  if (!admin) return { ok: false, error: "Accès réservé." };
  const reason = note.trim().slice(0, 300);
  if (reason.length < 3) return { ok: false, error: "Indiquez le motif de l'annulation." };
  const { data, error } = await admin
    .from("edome_invoices")
    .update({ status: "annulee", note: reason })
    .eq("id", id)
    .eq("status", "emise")
    .select("id")
    .maybeSingle();
  if (error || !data) return { ok: false, error: "Cette facture n'est plus ouverte." };
  return { ok: true };
}

/**
 * Après la confirmation d'un règlement : prévient le vendeur de sa facture
 * (créée par la base). Silencieux si la migration 019 manque.
 */
export async function notifyInvoiceForSettlement(settlementId: string): Promise<void> {
  const admin = createAdminClient();
  if (!admin) return;
  const { data } = await admin
    .from("edome_invoices")
    .select("id, number, amount_chf, due_at, payer_id")
    .eq("settlement_id", settlementId)
    .maybeSingle();
  if (!data?.payer_id) return;
  const dueLabel = new Intl.DateTimeFormat("fr-CH", { day: "numeric", month: "long", year: "numeric", timeZone: "Europe/Zurich" }).format(new Date(data.due_at as string));
  notifyUser(data.payer_id as string, {
    kind: "facture",
    number: data.number as string,
    amountChf: Number(data.amount_chf) || 0,
    dueLabel,
    invoiceId: data.id as string,
  });
}
