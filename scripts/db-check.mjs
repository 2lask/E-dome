/* Vérifie quelles tables des migrations existent dans la base Supabase.
   Lit .env.local ; n'affiche JAMAIS de clé — seulement OK / MANQUE. */
import { readFileSync, existsSync } from "node:fs";

const env = { ...process.env };
if (existsSync(".env.local")) {
  for (const line of readFileSync(".env.local", "utf8").split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
    if (m && !(m[1] in env)) env[m[1]] = m[2].replace(/^["']|["']$/g, "");
  }
}
const url = env.NEXT_PUBLIC_SUPABASE_URL;
const key = env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !key) {
  console.log("NEXT_PUBLIC_SUPABASE_URL ou SUPABASE_SERVICE_ROLE_KEY absente de .env.local.");
  process.exit(1);
}

const CHECKS = [
  ["002", "Demandes", ["inquiries", "inquiry_events", "introduction_contacts"]],
  ["004", "Recherches à récompense", ["searches", "search_answers", "search_answer_contacts"]],
  ["005", "Dossier de location", ["rental_dossiers", "dossier_documents", "dossier_shares"]],
  ["006", "Espace agence", ["agencies"]],
  ["007", "Déménagement", ["move_requests"]],
  ["008", "Règlements", ["settlements", "payout_profiles"]],
  ["009", "Apport v2 (liens tracés, suivi temps réel)", ["apport_links", "property_events"]],
  ["010", "Parcours de vente (offres, étapes jusqu'à l'acte)", ["deal_offers", "deal_steps"]],
  ["011", "Sources du trafic (WhatsApp, QR code, e-mail…)", ["property_events:source"]],
  ["012", "Messages vendeur ↔ apporteur", ["link_messages"]],
  ["013", "Annonces au format suisse (pièces, NPA, charges, statut)", ["properties:rooms", "properties:postal_code", "properties:available_from", "properties:monthly_charges", "properties:listing_status"]],
  ["014", "Confiance (signalements, badge vérifié, alertes apporteur)", ["listing_reports", "apporteur_alerts", "properties:verified_at"]],
  ["015", "Favoris et alertes de recherche", ["favorites", "saved_searches"]],
  ["016", "Échanges acheteur ↔ propriétaire et créneaux de visite", ["inquiry_messages", "visit_slots"]],
  ["017", "Géolocalisation des annonces (précision, date du géocodage)", ["properties:geo_precision", "properties:geocoded_at"]],
  ["018", "La Part du réseau (cagnotte mensuelle du classement)", ["pool_periods", "pool_payouts"]],
  ["019", "Factures E-Dome (part de 12 %, QR-facture)", ["edome_invoices", "edome_invoices:payer_name"]],
  ["023", "Modération (retirer une annonce)", ["listing_withdrawals"]],
  ["022", "Quota de l'assistant IA (durable, plafond global)", ["ai_usage"]],
];

/* « table » ou « table:colonne » (colonne ajoutée par une migration). */
async function exists(target) {
  const [table, column = "*"] = target.split(":");
  const res = await fetch(`${url}/rest/v1/${table}?select=${column}&limit=0`, {
    headers: { apikey: key, Authorization: `Bearer ${key}`, "User-Agent": "edome-db-check" },
  });
  return res.ok;
}

let missing = 0;
for (const [num, label, tables] of CHECKS) {
  const results = await Promise.all(tables.map(exists));
  const ok = results.every(Boolean);
  if (!ok) missing++;
  const detail = ok ? "" : `  (manque : ${tables.filter((_, i) => !results[i]).join(", ")})`;
  console.log(`${ok ? "OK    " : "MANQUE"}  ${num}  ${label}${detail}`);
}
const admins = (env.EDOME_ADMIN_EMAILS ?? "").split(",").filter((e) => e.trim()).length;
const mail = ["RESEND_API_KEY", "EDOME_EMAIL_FROM", "NEXT_PUBLIC_SITE_URL"].filter((k) => !env[k]);
console.log(`${admins ? "OK    " : "MANQUE"}  EDOME_ADMIN_EMAILS${admins ? ` (${admins} adresse${admins > 1 ? "s" : ""})` : ""}`);
console.log(`${mail.length ? "MANQUE" : "OK    "}  E-mails (Resend)${mail.length ? `  (manque : ${mail.join(", ")})` : ""}`);
if (missing) console.log(`\n→ Coller supabase/APPLIQUER-TOUT.sql dans Supabase → SQL Editor, puis relancer : npm run db:check`);
