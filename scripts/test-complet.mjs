/* Les parcours qui dépendent des migrations 010 à 023, joués en entier sur la
   base locale jetable (docs/BASE-LOCALE.md) : favori, message d'un acheteur
   inscrit, créneaux de visite, temps réel, offre, facture payée, signalement,
   retrait d'annonce, suspension de compte. Refuse toute autre base.
   Usage : node scripts/test-complet.mjs <dossier des captures> */
import { chromium } from "@playwright/test";
import { mkdirSync } from "node:fs";
import { loadTestEnv } from "./test-env.mjs";

if (process.env.TEST_LOCAL !== "1") { console.log("Cette épreuve ne tourne que sur la base locale (TEST_LOCAL=1)."); process.exit(1); }
const env = loadTestEnv(), out = process.argv[2] ?? "test-results/complet";
mkdirSync(out, { recursive: true });
const APP = "http://localhost:3002", U = env.NEXT_PUBLIC_SUPABASE_URL, K = env.SUPABASE_SERVICE_ROLE_KEY, PW = "Essai-local-2026!";
const H = { apikey: K, Authorization: `Bearer ${K}`, "Content-Type": "application/json", Prefer: "return=representation" };
const api = async (path, o = {}) => { const r = await fetch(`${U}/${path}`, { headers: H, ...o }); const t = await r.text(); return { status: r.status, data: t ? JSON.parse(t) : null }; };
let bad = 0;
const check = (n, ok, d = "") => { if (!ok) bad++; console.log(`${ok ? "OK   " : "ÉCHEC"}  ${n}${d ? ` — ${d}` : ""}`); };
/* Chaque étape est isolée : un échec n'empêche pas de voir les suivantes. */
const step = async (name, fn) => { try { const r = await fn(); check(name, r !== false, typeof r === "string" ? r : ""); } catch (e) { check(name, false, String(e?.message ?? e).split("\n").slice(0, 2).join(" ")); } };
const seen = (p, text) => p.getByText(text).first().waitFor({ timeout: 12000 }).then(() => true);

const mk = async (email, first, admin = false) => {
  const r = await api("auth/v1/admin/users", { method: "POST", body: JSON.stringify({ email, password: PW, email_confirm: true, user_metadata: { firstName: first, lastName: "Essai" }, app_metadata: admin ? { edome_admin: true } : {} }) });
  if (!r.data?.id) throw new Error(`compte ${email} : ${JSON.stringify(r.data)}`);
  return { id: r.data.id, email };
};
const t = Date.now();
const seller = await mk(`e2e-vendeur-${t}@example.com`, "Sophie"), buyer = await mk(`e2e-acheteur-${t}@example.com`, "Karim"), app = await mk(`e2e-apporteur-${t}@example.com`, "Marc");
const team = await mk("e2e-equipe@example.com", "Équipe", true).catch(async () => (await api("auth/v1/admin/users?per_page=200")).data.users.find((u) => u.email === "e2e-equipe@example.com"));
const TITLE = "Maison de village avec jardin";
const prop = (await api("rest/v1/properties", { method: "POST", body: JSON.stringify({ host_id: seller.id, title: TITLE, type: "maison", transaction_type: "vente", price: 980000, city: "Neuchâtel", description: "Épreuve locale. ".repeat(12) }) })).data?.[0];
check("annonce de départ créée", !!prop?.id);

const browser = await chromium.launch();
const errors = [];
const open = async (email, size = { width: 1360, height: 950 }) => {
  const ctx = await browser.newContext({ viewport: size, acceptDownloads: true }), p = await ctx.newPage();
  p.on("pageerror", (e) => errors.push(e.message));
  if (email) {
    await p.goto(`${APP}/auth/connexion`);
    await p.locator("#email").fill(email);
    await p.locator("#password").fill(PW);
    await p.getByRole("button", { name: "Se connecter" }).click();
    await p.waitForURL((u) => !u.pathname.startsWith("/auth"), { timeout: 20000 });
  }
  return p;
};
const shot = (p, n) => p.screenshot({ path: `${out}/${n}.png`, fullPage: true });

const S = await open(seller.email), B = await open(buyer.email);
let inq;

await step("acheteur : l'annonce entre dans ses favoris", async () => {
  await B.goto(`${APP}/explorer/${prop.id}`);
  await B.getByRole("button", { name: /Enregistrer|favoris/i }).first().click();
  await B.waitForTimeout(1500);
  await B.goto(`${APP}/favoris`);
  return seen(B, TITLE);
});
await step("acheteur : message envoyé depuis la fiche", async () => {
  await B.goto(`${APP}/explorer/${prop.id}`);
  await B.getByLabel("Votre message").fill("Bonjour, votre maison m'intéresse. Est-elle encore disponible ?");
  await B.getByRole("button", { name: "Envoyer au propriétaire" }).click();
  await seen(B, "Demande envoyée");
  inq = (await api(`rest/v1/inquiries?property_id=eq.${prop.id}&select=*`)).data[0];
  return inq?.sender_id === buyer.id;
});
await step("vendeur : reçoit la demande et propose deux créneaux", async () => {
  await S.goto(`${APP}/demandes`);
  await S.getByText("Karim").first().click();
  await S.getByRole("button", { name: "Proposer des créneaux" }).first().click();
  const day = new Date(Date.now() + 5 * 86_400_000).toISOString().slice(0, 10);
  await S.getByLabel("Date").first().fill(day);
  await S.getByLabel("Heure").first().fill("10:30");
  await S.getByRole("button", { name: "Un autre créneau" }).click();
  await S.getByLabel("Heure").nth(1).fill("17:00");
  await S.getByRole("button", { name: /Envoyer les 2 créneaux/ }).click();
  await seen(S, /Créneaux envoyés/);
  return (await api(`rest/v1/visit_slots?inquiry_id=eq.${inq.id}&select=id`)).data.length === 2;
});
await step("acheteur : choisit un créneau, l'autre est libéré", async () => {
  await B.goto(`${APP}/mes-demandes`);
  await B.getByText(TITLE).first().click();
  await B.getByRole("button", { name: "Choisir ce créneau" }).first().click();
  await seen(B, /Visite confirmée/);
  const st = (await api(`rest/v1/visit_slots?inquiry_id=eq.${inq.id}&select=status`)).data.map((x) => x.status).sort();
  if (!(st.filter((x) => x === "accepte").length === 1 && !st.includes("propose"))) throw new Error(st.join());
});
await step("acheteur : fichier d'agenda de la visite", async () => {
  const href = await B.getByRole("link", { name: "Ajouter à mon agenda" }).first().getAttribute("href");
  const r = await B.request.get(APP + href);
  return r.status() === 200 && (await r.text()).startsWith("BEGIN:VCALENDAR");
});
await step("échange en direct : le message du vendeur arrive sans recharger", async () => {
  await S.waitForTimeout(1500);
  await S.getByPlaceholder(/^Écrire à/).first().fill("Bonjour Karim, oui, elle est disponible. À bientôt !");
  await S.getByRole("button", { name: "Envoyer le message" }).first().click();
  await seen(B, "Bonjour Karim, oui, elle est disponible.");
  await shot(B, "acheteur-echange");
  await shot(S, "vendeur-echange");
});
await step("mobile : l'échange tient dans l'écran", async () => {
  const m = await open(buyer.email, { width: 390, height: 844 });
  await m.goto(`${APP}/mes-demandes`);
  await m.getByText(TITLE).first().click();
  await seen(m, "Bonjour Karim, oui, elle est disponible.");
  await shot(m, "acheteur-echange-mobile");
  const over = await m.evaluate(() => document.documentElement.scrollWidth - innerWidth);
  await m.context().close();
  return over <= 1;
});

/* Une commission réglée et confirmée crée la facture E-Dome. */
let inv;
await step("commission confirmée : facture de 12 % créée", async () => {
  const s = (await api("rest/v1/settlements", { method: "POST", body: JSON.stringify({ source_kind: "vente", source_id: crypto.randomUUID(), payer_id: seller.id, payee_id: app.id, label: TITLE, gross_chf: 9800, fee_chf: 1176, net_chf: 8624, status: "due" }) })).data[0];
  for (const status of ["declared", "confirmed"]) await api(`rest/v1/settlements?id=eq.${s.id}`, { method: "PATCH", body: JSON.stringify({ status, ...(status === "declared" ? { method: "twint" } : {}) }) });
  inv = (await api(`rest/v1/edome_invoices?settlement_id=eq.${s.id}&select=*`)).data[0];
  return Number(inv?.amount_chf) === 1176;
});
await step("vendeur : voit et ouvre sa QR-facture", async () => {
  await S.goto(`${APP}/factures`);
  await S.getByText(inv.number).first().click();
  await S.waitForURL(/\/factures\/[0-9a-f-]{36}/);
  await seen(S, "Section paiement");
  await shot(S, "facture");
});
await step("un autre membre ne peut pas ouvrir cette facture", async () => {
  await B.goto(`${APP}/factures/${inv.id}`);
  await B.waitForTimeout(1500);
  return !(await B.locator("body").innerText()).includes(inv.number);
});

const T = await open(team.email);
await step("équipe : la page d'administration compte la facture ouverte", async () => {
  await T.goto(`${APP}/admin`);
  await seen(T, /facture à encaisser/);
  await shot(T, "equipe");
});
await step("équipe : facture pointée « payée », le vendeur le voit", async () => {
  await T.goto(`${APP}/admin/factures`);
  await T.locator("tr", { hasText: inv.number }).getByRole("button", { name: "Payée" }).click();
  await T.waitForTimeout(2000);
  if ((await api(`rest/v1/edome_invoices?id=eq.${inv.id}&select=status,paid_at`)).data[0].status !== "payee") return false;
  await S.goto(`${APP}/factures`);
  return S.locator("li", { hasText: inv.number }).getByText("Payée").waitFor({ timeout: 8000 }).then(() => true);
});
await step("un membre ordinaire n'entre pas dans l'administration", async () => {
  await B.goto(`${APP}/admin/factures`);
  return seen(B, "Accès réservé");
});

const V = await open(null);
await step("visiteur : signale l'annonce", async () => {
  await V.goto(`${APP}/explorer/${prop.id}`);
  await V.getByRole("button", { name: "Signaler cette annonce" }).click();
  await V.getByLabel("Raison").selectOption("arnaque");
  await V.getByLabel(/Précisions/).fill("On me demande un acompte avant la visite.");
  await V.getByRole("button", { name: "Envoyer le signalement" }).click();
  return seen(V, "Merci, signalement reçu");
});
/* Le jeton d'une session ouverte AVANT la suspension, comme l'aurait un fraudeur. */
const jwt = (await (await fetch(`${U}/auth/v1/token?grant_type=password`, { method: "POST", headers: { apikey: env.NEXT_PUBLIC_SUPABASE_ANON_KEY, "Content-Type": "application/json" }, body: JSON.stringify({ email: seller.email, password: PW }) })).json()).access_token;
const direct = (body) => fetch(`${U}/rest/v1/inquiry_messages`, { method: "POST", headers: { apikey: env.NEXT_PUBLIC_SUPABASE_ANON_KEY, Authorization: `Bearer ${jwt}`, "Content-Type": "application/json" }, body: JSON.stringify({ inquiry_id: inq.id, sender_id: seller.id, body }) }).then((r) => r.status);
await step("session ouverte : écrit par l'API avant la suspension", async () => `HTTP ${await direct("Avant la suspension.")}`);
await step("équipe : retire l'annonce et suspend le compte", async () => {
  await T.goto(`${APP}/admin/confiance`);
  await seen(T, "On me demande un acompte avant la visite.");
  await T.getByRole("button", { name: "Retirer du site" }).first().click();
  await T.getByLabel(/Suspendre aussi son compte/).first().check();
  await shot(T, "equipe-retrait");
  await T.getByRole("button", { name: "Retirer et suspendre" }).click();
  return seen(T, /compte suspendu/);
});
await step("l'annonce retirée n'est plus visible", async () => {
  await V.goto(`${APP}/explorer/${prop.id}`);
  await V.waitForTimeout(1200);
  const fiche = (await V.locator("body").innerText()).includes(TITLE);
  await V.goto(`${APP}/explorer`);
  await V.waitForTimeout(1200);
  await shot(V, "annonce-retiree");
  return !fiche && !(await V.locator("body").innerText()).includes(TITLE);
});
await step("le compte suspendu ne peut plus rien écrire", async () => {
  await S.goto(`${APP}/demandes`);
  await S.waitForTimeout(1500);
  const before = (await api(`rest/v1/inquiry_messages?inquiry_id=eq.${inq.id}&select=id`)).data.length;
  const box = S.getByPlaceholder(/^Écrire à/).first();
  if (await S.getByText("Karim").first().isVisible().catch(() => false)) await S.getByText("Karim").first().click();
  if (await box.isVisible().catch(() => false)) { await box.fill("Versez l'acompte ici."); await S.getByRole("button", { name: "Envoyer le message" }).first().click(); await S.waitForTimeout(1500); }
  await shot(S, "compte-suspendu");
  return (await api(`rest/v1/inquiry_messages?inquiry_id=eq.${inq.id}&select=id`)).data.length === before;
});
await step("session ouverte : l'API refuse après la suspension", async () => { const c = await direct("Versez l'acompte ici."); if (c < 400) throw new Error(`HTTP ${c}`); return `HTTP ${c}`; });
await step("session ouverte : le site redemande la connexion", async () => { await S.goto(`${APP}/mes-biens`); return new URL(S.url()).pathname === "/auth/connexion"; });
await step("le compte suspendu ne peut plus se connecter", async () => {
  const p = await (await browser.newContext()).newPage();
  await p.goto(`${APP}/auth/connexion`);
  await p.locator("#email").fill(seller.email);
  await p.locator("#password").fill(PW);
  await p.getByRole("button", { name: "Se connecter" }).click();
  await p.getByRole("alert").first().waitFor({ timeout: 10000 });
  await shot(p, "connexion-suspendue");
  return (await p.locator('[role="alert"]').allInnerTexts()).filter(Boolean).join(" ");
});
await step("équipe : réactive le compte, l'annonce revient", async () => {
  await T.goto(`${APP}/admin/confiance`);
  await T.getByRole("button", { name: "Réactiver le compte et ses annonces" }).first().click();
  await T.waitForTimeout(2500);
  await V.goto(`${APP}/explorer/${prop.id}`);
  return seen(V, TITLE);
});
await step("tâche quotidienne : fermée sans secret, répond avec", async () => {
  const no = await fetch(`${APP}/api/cron/entretien`), yes = await fetch(`${APP}/api/cron/entretien`, { headers: { authorization: `Bearer ${env.CRON_SECRET}` } });
  if (no.status !== 401 || yes.status !== 200) throw new Error(`${no.status} / ${yes.status}`);
  return JSON.stringify(await yes.json());
});
await step("export de mes données", async () => {
  const r = await B.request.get(`${APP}/api/mes-donnees`);
  return r.status() === 200 && (await r.text()).includes("votre maison m'intéresse");
});
check("aucune erreur JavaScript", errors.length === 0, [...new Set(errors)].slice(0, 3).join(" | "));
await browser.close();
console.log(bad ? `\n${bad} échec(s)` : "\nTout est vérifié");
process.exitCode = bad ? 1 : 0;
