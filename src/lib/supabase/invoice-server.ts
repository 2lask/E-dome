import "server-only";
import { createAdminClient } from "./admin";
import { deliverNow, notifyUser } from "../email/notify";

/* ── Factures E-Dome : envois d'e-mails (serveur uniquement) ─────────────────
   Hors du module « use server » : ces fonctions envoient des e-mails et ne
   doivent JAMAIS être appelables depuis le navigateur. Utilisées par
   l'action de confirmation d'un règlement et par la tâche planifiée. */

const MISSING = ["42P01", "PGRST205", "42703", "PGRST200", "PGRST204"];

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

/**
 * Tâche planifiée : un rappel, une seule fois, pour chaque facture échue
 * depuis au moins un jour (`reminded_at` marque l'envoi). Compteurs seulement.
 */
export async function remindOverdueInvoices(): Promise<{ verifiees: number; rappels: number; raison?: string }> {
  const admin = createAdminClient();
  if (!admin) return { verifiees: 0, rappels: 0, raison: "Clé de service absente." };
  const limit = new Date(Date.now() - 86400000).toISOString();
  const { data, error } = await admin
    .from("edome_invoices")
    .select("id, number, amount_chf, due_at, payer_id")
    .eq("status", "emise")
    .is("reminded_at", null)
    .lt("due_at", limit)
    .limit(500);
  if (error) return { verifiees: 0, rappels: 0, raison: MISSING.includes(error.code ?? "") ? "Migration 019 non appliquée." : "Lecture impossible." };
  let rappels = 0;
  for (const r of data ?? []) {
    if (!r.payer_id) continue;
    const dueLabel = new Intl.DateTimeFormat("fr-CH", { day: "numeric", month: "long", year: "numeric", timeZone: "Europe/Zurich" }).format(new Date(r.due_at as string));
    const sent = await deliverNow(r.payer_id as string, {
      kind: "facture", number: r.number as string, amountChf: Number(r.amount_chf) || 0, dueLabel, invoiceId: r.id as string, reminder: true,
    });
    if (!sent) continue;
    rappels++;
    await admin.from("edome_invoices").update({ reminded_at: new Date().toISOString() }).eq("id", r.id);
  }
  return { verifiees: (data ?? []).length, rappels };
}
