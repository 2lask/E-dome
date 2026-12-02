// Module partagé : connexion, helpers REST admin, nettoyage.
// COPIE des fonctions `rest`, `mkUser`, `login`, `jwtOf` et du nettoyage de
// scripts/test-real.mjs, sans modifier ce script (son comportement reste
// strictement identique ; il pourra importer ce module plus tard, une fois
// `npm run test:real` revérifié).
//
// Règles reprises de test-real.mjs :
//  · la clé de service ne voyage qu'avec le User-Agent neutre `edome-e2e-tests`
//    (Supabase refuse une clé secrète accompagnée d'un User-Agent de navigateur) ;
//  · aucune clé n'est jamais affichée ni journalisée.
//
// Au niveau 1 en lecture seule, le labo n'utilise QUE `countRows` (comptage de
// property_events avant/après une campagne). Les fonctions d'écriture
// (mkUser, deleteUser, cleanup) attendent l'étape 6 et un projet de test.

export const ADMIN_UA = "edome-e2e-tests";

export function createAdmin({ url, serviceKey, anonKey, fetchImpl = globalThis.fetch } = {}) {
  if (!url || !serviceKey) throw new Error("createAdmin : URL Supabase et clé de service requises (lues depuis .env.local, jamais affichées).");
  const SB = url.replace(/\/+$/, "");
  const H = { apikey: serviceKey, Authorization: `Bearer ${serviceKey}`, "Content-Type": "application/json", "User-Agent": ADMIN_UA };

  /** Requête REST avec la clé de service (comme `rest` de test-real.mjs). */
  async function rest(path, init = {}) {
    const r = await fetchImpl(`${SB}/rest/v1/${path}`, { ...init, headers: { ...H, ...(init.headers ?? {}) } });
    const t = await r.text();
    return { status: r.status, data: t ? JSON.parse(t) : null };
  }

  /** Comptage exact sans rapatrier les lignes (HEAD + Prefer: count=exact). */
  async function countRows(table, filter = "") {
    const q = `${table}?select=id${filter ? `&${filter}` : ""}`;
    const r = await fetchImpl(`${SB}/rest/v1/${q}`, { method: "HEAD", headers: { ...H, Prefer: "count=exact", Range: "0-0" } });
    const range = r.headers.get("content-range") ?? "";
    const m = range.match(/\/(\d+)$/);
    if (!m) throw new Error(`Comptage impossible sur ${table} (HTTP ${r.status}).`);
    return Number(m[1]);
  }

  /** Crée un compte confirmé, sans e-mail (étape 6 seulement). */
  async function mkUser(tag, first, { emailPrefix = "e2e", metadata = {} } = {}) {
    const email = `${emailPrefix}-${tag}-${Date.now()}@example.com`;
    if (!email.endsWith("@example.com")) throw new Error("Adresse de test hors example.com refusée.");
    const password = `T${crypto.randomUUID()}!`;
    const r = await fetchImpl(`${SB}/auth/v1/admin/users`, { method: "POST", headers: H, body: JSON.stringify({ email, password, email_confirm: true, user_metadata: { firstName: first, lastName: "Test", ...metadata } }) });
    const u = await r.json();
    return { id: u.id, email, password };
  }

  /** Jeton d'accès d'un compte de test (clé anonyme). */
  async function jwtOf(u) {
    const r = await fetchImpl(`${SB}/auth/v1/token?grant_type=password`, { method: "POST", headers: { apikey: anonKey, "Content-Type": "application/json", "User-Agent": ADMIN_UA }, body: JSON.stringify({ email: u.email, password: u.password }) });
    return (await r.json()).access_token;
  }

  async function deleteUser(id) {
    return (await fetchImpl(`${SB}/auth/v1/admin/users/${id}`, { method: "DELETE", headers: H })).status;
  }

  /** Nettoyage dans l'ordre des dépendances (repris du `finally` de test-real.mjs). */
  async function cleanup({ propId = null, users = [] } = {}, log = () => {}) {
    if (propId) {
      if (users[0]?.id) await rest(`settlements?source_kind=eq.vente&payer_id=eq.${users[0].id}`, { method: "DELETE" });
      log({ resource: "property", id: propId, status: (await rest(`properties?id=eq.${propId}`, { method: "DELETE" })).status });
    }
    for (const u of users) {
      await rest(`payout_profiles?user_id=eq.${u.id}`, { method: "DELETE" });
      log({ resource: "user", id: u.id, status: await deleteUser(u.id) });
    }
  }

  return { rest, countRows, mkUser, jwtOf, deleteUser, cleanup, headers: () => ({ "User-Agent": ADMIN_UA }) };
}

/** Connexion par l'écran (repris de test-real.mjs) — étape 6 seulement. */
export async function login(page, app, u) {
  await page.goto(`${app}/auth/connexion`);
  await page.fill('input[type="email"]', u.email);
  await page.fill('input[type="password"]', u.password);
  await page.click('button[type="submit"]');
  await page.waitForURL((url) => !url.pathname.startsWith("/auth"), { timeout: 20000 });
}
