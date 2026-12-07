/* L'outillage commun des épreuves sur la base locale jetable. Refuse toute
   autre base (docs/BASE-LOCALE.md). */
import { chromium } from "@playwright/test";
import { mkdirSync } from "node:fs";
import { loadTestEnv } from "./test-env.mjs";

if (process.env.TEST_LOCAL !== "1") { console.log("Cette épreuve ne tourne que sur la base locale (TEST_LOCAL=1)."); process.exit(1); }
export const env = loadTestEnv();
export const APP = "http://localhost:3002", U = env.NEXT_PUBLIC_SUPABASE_URL, PW = "Essai-local-2026!";
const K = env.SUPABASE_SERVICE_ROLE_KEY, out = process.argv[2] ?? "test-results/local";
mkdirSync(out, { recursive: true });
const H = { apikey: K, Authorization: `Bearer ${K}`, "Content-Type": "application/json", Prefer: "return=representation" };

/** Appel direct à la base, clé de service. */
export const api = async (path, o = {}) => {
  const r = await fetch(`${U}/${path}`, { headers: H, ...o }), t = await r.text();
  return { status: r.status, data: t ? JSON.parse(t) : null };
};
export const rows = async (path) => (await api(`rest/v1/${path}`)).data;
export const insert = async (table, row) => {
  const r = await api(`rest/v1/${table}`, { method: "POST", body: JSON.stringify(row) });
  if (r.status >= 300) throw new Error(`${table} : ${JSON.stringify(r.data)}`);
  return r.data[0];
};
/** Les e-mails partis vers une adresse, du plus ancien au plus récent. */
export const mails = async (to) => (await api("courrier")).data.filter((m) => m.to.includes(to));

let bad = 0;
export const check = (n, ok, d = "") => { if (!ok) bad++; console.log(`${ok ? "OK   " : "ÉCHEC"}  ${n}${d ? ` — ${d}` : ""}`); };
/** Chaque étape est isolée : un échec n'empêche pas de voir les suivantes. */
export const step = async (name, fn) => {
  try { const r = await fn(); check(name, r !== false, typeof r === "string" ? r : ""); }
  catch (e) { check(name, false, String(e?.message ?? e).split("\n").slice(0, 3).join(" ")); }
};
export const seen = (p, text) => p.getByText(text).first().waitFor({ timeout: 12000 }).then(() => true);

const stamp = Date.now();
export const member = async (role, first) => {
  const email = `e2e-${role}-${stamp}@example.com`;
  const r = await api("auth/v1/admin/users", { method: "POST", body: JSON.stringify({ email, password: PW, email_confirm: true, user_metadata: { firstName: first, lastName: "Essai" } }) });
  if (!r.data?.id) throw new Error(`compte ${role} : ${JSON.stringify(r.data)}`);
  return { id: r.data.id, email };
};
/** Le compte de l'équipe, unique (son adresse est dans EDOME_ADMIN_EMAILS). */
export const teamMember = async () => {
  const email = env.EDOME_ADMIN_EMAILS;
  const old = (await api("auth/v1/admin/users?per_page=1000")).data.users.find((u) => u.email === email);
  if (!old) await api("auth/v1/admin/users", { method: "POST", body: JSON.stringify({ email, password: PW, email_confirm: true, user_metadata: { firstName: "Équipe", lastName: "Essai" }, app_metadata: { edome_admin: true } }) });
  return { email };
};

const browser = await chromium.launch(), errors = [];
export const MOBILE = { width: 390, height: 844 };
export const open = async (email, size = { width: 1360, height: 950 }) => {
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
export const shot = (p, n) => p.screenshot({ path: `${out}/${n}.png`, fullPage: true });
export const overflow = (p) => p.evaluate(() => document.documentElement.scrollWidth - innerWidth);
export const finish = async () => {
  check("aucune erreur JavaScript", errors.length === 0, [...new Set(errors)].slice(0, 3).join(" | "));
  await browser.close();
  console.log(bad ? `\n${bad} échec(s)` : "\nTout est vérifié");
  process.exitCode = bad ? 1 : 0;
};
