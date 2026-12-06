import "server-only";
import { createAdminClient } from "./admin";
import { getSupabaseAnonKey, getSupabaseUrl } from "./config";
import { isEmailConfigured } from "../email/notify";

/* ── Vue d'ensemble de l'équipe (/admin) ─────────────────────────────────────
   Ce qui attend une décision, et l'état de la mise en service. Que des
   booléens et des comptes : aucune clé, aucune donnée de membre. À n'appeler
   qu'après le contrôle `isAdmin` de la page. */

export interface TodoCount { key: "signalements" | "factures" | "demenagements" | "versements"; count: number | null }
export interface SetupCheck { label: string; ok: boolean | null; help: string; optional?: boolean }

/* Une table (ou colonne) témoin par migration ajoutée depuis la mise en ligne. */
const MIGRATIONS: [string, string, string][] = [
  ["010", "deal_offers", "*"], ["011", "property_events", "source"], ["012", "link_messages", "*"], ["013", "properties", "rooms"],
  ["014", "listing_reports", "*"], ["015", "favorites", "*"], ["016", "inquiry_messages", "*"], ["017", "properties", "geo_precision"],
  ["018", "pool_periods", "*"], ["019", "edome_invoices", "payer_name"], ["022", "ai_usage", "*"], ["023", "listing_withdrawals", "*"],
];

/** Réglages publics de l'authentification : l'inscription ouvre-t-elle le compte sans e-mail de confirmation ? */
async function autoConfirm(): Promise<boolean | null> {
  const url = getSupabaseUrl(), key = getSupabaseAnonKey();
  if (!url || !key) return null;
  try {
    const r = await fetch(`${url}/auth/v1/settings`, { headers: { apikey: key }, cache: "no-store", signal: AbortSignal.timeout(4000) });
    const s = r.ok ? ((await r.json()) as { mailer_autoconfirm?: boolean }) : null;
    return typeof s?.mailer_autoconfirm === "boolean" ? s.mailer_autoconfirm : null;
  } catch {
    return null;
  }
}

export async function loadAdminOverview(): Promise<{ todos: TodoCount[]; checks: SetupCheck[] }> {
  const admin = createAdminClient();
  const e = process.env;
  const count = async (table: string, column: string, value: string): Promise<number | null> => {
    if (!admin) return null;
    /* Lecture normale, pas HEAD : une table absente renvoie bien une erreur. */
    const { count: c, error } = await admin.from(table).select(column, { count: "exact" }).eq(column, value).limit(1);
    return error ? null : c ?? 0;
  };
  const [reports, invoices, moves, payouts, confirm, ...migs] = await Promise.all([
    count("listing_reports", "status", "ouvert"),
    count("edome_invoices", "status", "emise"),
    count("move_requests", "status", "nouvelle"),
    count("pool_payouts", "status", "a-verser"),
    autoConfirm(),
    ...MIGRATIONS.map(async ([, table, column]) => !!admin && !(await admin.from(table).select(column).limit(1)).error),
  ]);
  const missing = MIGRATIONS.filter((_, i) => !migs[i]).map(([n]) => n);

  return {
    todos: [
      { key: "signalements", count: reports },
      { key: "factures", count: invoices },
      { key: "versements", count: payouts },
      { key: "demenagements", count: moves },
    ],
    checks: [
      { label: "Base de données à jour", ok: missing.length === 0, help: missing.length ? `Coller supabase/APPLIQUER-TOUT.sql dans Supabase (manque : ${missing.join(", ")}).` : "Toutes les migrations sont appliquées." },
      { label: "Inscription sans e-mail de confirmation", ok: confirm, help: confirm ? "Un nouveau membre entre tout de suite." : "Supabase → Authentication → Providers → Email : désactiver « Confirm email »." },
      { label: "Adresse publique du site", ok: !!e.NEXT_PUBLIC_SITE_URL, help: "Variable NEXT_PUBLIC_SITE_URL, avec le domaine définitif." },
      { label: "Envoi des e-mails", ok: isEmailConfigured(), help: "Resend : RESEND_API_KEY et EDOME_EMAIL_FROM, domaine vérifié." },
      { label: "Tâches quotidiennes", ok: !!e.CRON_SECRET, help: "Variable CRON_SECRET : alertes, clôture de la cagnotte, rappels de factures." },
      { label: "Limites anti-abus partagées", ok: (e.LEAD_IP_SALT ?? "").length >= 16, help: "Variable LEAD_IP_SALT, 32 caractères aléatoires." },
      { label: "Coordonnées de facturation", ok: !!(e.EDOME_PAYOUT_IBAN && e.EDOME_PAYOUT_HOLDER && e.EDOME_BILLING_POSTCODE && e.EDOME_BILLING_TOWN), help: "Variables EDOME_PAYOUT_* et EDOME_BILLING_*, une fois la société créée." },
      { label: "Assistant IA", ok: !!e.ANTHROPIC_API_KEY, help: "Variable ANTHROPIC_API_KEY. Sans elle, l'assistant se dit indisponible.", optional: true },
    ],
  };
}
