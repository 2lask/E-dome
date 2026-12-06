/* Épreuve réelle du COMPTE, sur l'application lancée (npm start) et la vraie
   base : profil et photo, mot de passe, export, suppression bloquée,
   anonymisation, suppression complète. Comptes temporaires e2e-*, effacés à
   la fin quoi qu'il arrive. Usage : node scripts/test-compte.mjs <dossier>.
   N'affiche jamais de clé. */
import { chromium } from "@playwright/test";
import { readFileSync, mkdirSync } from "node:fs";

const out = process.argv[2] ?? "test-results/compte";
mkdirSync(out, { recursive: true });
const APP = "http://localhost:3002";
const env = {};
for (const l of readFileSync(".env.local", "utf8").split(/\r?\n/)) { const m = l.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/); if (m) env[m[1]] = m[2].replace(/^"|"$/g, ""); }
if (env.RESEND_API_KEY) { console.log("Refus : RESEND_API_KEY est configurée, l'épreuve enverrait de vrais e-mails."); process.exit(1); }
const U = env.NEXT_PUBLIC_SUPABASE_URL, K = env.SUPABASE_SERVICE_ROLE_KEY;
const H = { apikey: K, Authorization: `Bearer ${K}`, "Content-Type": "application/json", Prefer: "return=representation" };
const rest = async (p, o = {}) => { const r = await fetch(`${U}/rest/v1/${p}`, { headers: H, ...o }); const t = await r.text(); return { status: r.status, data: t ? JSON.parse(t) : null }; };
const auth = async (p, o = {}) => { const r = await fetch(`${U}/auth/v1/admin/${p}`, { headers: H, ...o }); return { status: r.status, data: await r.json().catch(() => null) }; };
let bad = 0;
const check = (n, ok, d = "") => { if (!ok) bad++; console.log(`${ok ? "OK   " : "ÉCHEC"}  ${n}${d ? ` — ${d}` : ""}`); };
const stamp = Date.now(), PW = `Essai-${stamp}!`, ids = [];
const mk = async (role, first) => {
  const email = `e2e-compte-${role}-${stamp}@example.com`;
  const r = await auth("users", { method: "POST", body: JSON.stringify({ email, password: PW, email_confirm: true, user_metadata: { firstName: first, lastName: "Essai", email_notifications: false } }) });
  if (!r.data?.id) throw new Error("création du compte");
  ids.push(r.data.id);
  return { id: r.data.id, email };
};
const browser = await chromium.launch();
const login = async (email, pw = PW) => {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, acceptDownloads: true });
  const p = await ctx.newPage();
  await p.goto(`${APP}/auth/connexion`);
  await p.getByLabel("E-mail").fill(email);
  await p.locator("#password").fill(pw);
  await p.getByRole("button", { name: "Se connecter" }).click();
  await p.waitForURL((u) => !u.pathname.startsWith("/auth"), { timeout: 20000 }).catch(() => {});
  return p;
};
const remove = async (p, pw) => {
  await p.goto(`${APP}/parametres?section=donnees`);
  await p.getByRole("button", { name: "Supprimer mon compte" }).click();
  const d = p.getByRole("dialog");
  await d.getByText(/Écrivez SUPPRIMER|pourra être supprimé/).waitFor({ timeout: 15000 });
  if (!(await d.getByLabel("Votre mot de passe").count())) return (await d.innerText());
  await d.getByLabel("Écrivez SUPPRIMER").fill("supprimer");
  await d.getByLabel("Votre mot de passe").fill(pw);
  await d.getByRole("button", { name: "Supprimer définitivement" }).click();
  await p.waitForFunction(() => location.pathname === "/" || document.querySelector('[role="dialog"] [role="alert"]'), null, { timeout: 30000 });
  return p.url().endsWith("/") ? "" : d.getByRole("alert").innerText();
};
try {
  const a = await mk("vendeur", "Sophie"), b = await mk("apporteur", "Marc");
  /* Profil et photo. */
  const p = await login(a.email);
  await p.goto(`${APP}/parametres`);
  await p.locator('input[type="file"]').setInputFiles({ name: "moi.png", mimeType: "image/png", buffer: Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==", "base64") });
  await p.getByRole("button", { name: "Retirer" }).waitFor({ timeout: 20000 });
  await p.getByLabel("Ville").fill("Neuchâtel");
  await p.getByLabel("Présentation").fill("Je vends mon appartement.");
  await p.screenshot({ path: `${out}/reglages.png`, fullPage: true });
  await p.getByRole("button", { name: "Enregistrer" }).click();
  await p.getByText("Profil enregistré.").waitFor({ timeout: 15000 });
  const row = (await rest(`profiles?id=eq.${a.id}&select=city,bio,avatar`)).data[0];
  check("profil enregistré en base, photo comprise", row.city === "Neuchâtel" && row.bio.startsWith("Je vends") && row.avatar?.includes(`/property-images/${a.id}/`));
  await p.goto(`${APP}/profil`);
  check("page publique du membre", (await p.locator("h1").innerText()) === "Sophie Essai" && (await p.locator("main").innerText()).includes("Je vends mon appartement."));
  await p.screenshot({ path: `${out}/profil.png`, fullPage: true });
  /* Mot de passe. */
  const PW2 = `${PW}bis`;
  await p.goto(`${APP}/parametres?section=compte`);
  await p.getByLabel("Mot de passe actuel").fill("pas-le-bon");
  await p.getByLabel("Nouveau mot de passe").fill(PW2);
  await p.getByRole("button", { name: "Changer le mot de passe" }).click();
  await p.getByText("Le mot de passe actuel n'est pas le bon.").waitFor({ timeout: 15000 });
  await p.getByLabel("Mot de passe actuel").fill(PW);
  await p.getByRole("button", { name: "Changer le mot de passe" }).click();
  await p.getByText("Mot de passe changé.").waitFor({ timeout: 15000 });
  const p2 = await login(a.email, PW2);
  check("mot de passe : l'ancien est exigé, le nouveau ouvre le compte", !p2.url().includes("/auth/"));
  /* Export. */
  const dl = await p2.request.get(`${APP}/api/mes-donnees`);
  const j = await dl.json();
  check("export : mes données, dans un fichier", dl.status() === 200 && j.compte?.email === a.email && j.profil?.city === "Neuchâtel" && Array.isArray(j.biens));
  check("export fermé à un visiteur", !(await (await fetch(`${APP}/api/mes-donnees`)).text()).includes("exporte_le"));
  /* Un règlement ouvert bloque ; réglé, il anonymise. Le bien est créé VENDU :
     il n'apparaît jamais en public. */
  const prop = (await rest("properties", { method: "POST", body: JSON.stringify({ host_id: a.id, title: "Essai compte", type: "appartement", transaction_type: "vente", price: 500000, city: "Neuchâtel", address: "Rue du Seyon", sold_to: b.id }) })).data?.[0];
  const st = (await rest("settlements", { method: "POST", body: JSON.stringify({ source_kind: "vente", source_id: crypto.randomUUID(), payer_id: a.id, payee_id: b.id, label: "Essai compte", gross_chf: 1000, fee_chf: 120, net_chf: 880 }) })).data?.[0];
  check("données d'essai prêtes", !!prop?.id && !!st?.id);
  const blocked = await remove(p2, PW2);
  check("suppression bloquée : règlement en cours", /règlement n'est pas terminé/.test(blocked));
  await p2.screenshot({ path: `${out}/bloque.png` });
  await rest(`settlements?id=eq.${st.id}`, { method: "PATCH", body: JSON.stringify({ status: "confirmed", confirmed_at: new Date().toISOString() }) });
  await rest(`edome_invoices?payer_id=eq.${a.id}`, { method: "PATCH", body: JSON.stringify({ status: "payee", paid_at: new Date().toISOString() }) });
  const wrong = await remove(p2, "faux");
  check("suppression refusée sans le bon mot de passe", /pas le bon/.test(wrong), wrong);
  const err = await remove(p2, PW2);
  const anon = (await rest(`profiles?id=eq.${a.id}&select=first_name,last_name,avatar,bio,city`)).data?.[0];
  const ua = (await auth(`users/${a.id}`)).data;
  check("anonymisé : nom, photo, présentation effacés", !err && anon?.first_name === "Ancien" && !anon.avatar && !anon.bio && !anon.city, err);
  check("anonymisé : adresse remplacée, compte fermé", ua?.email === `supprime-${a.id}@exemple.invalid` && !!ua.banned_until && !JSON.stringify(ua.user_metadata).includes("Sophie"), JSON.stringify(ua?.user_metadata));
  check("le règlement de l'apporteur est intact", (await rest(`settlements?id=eq.${st.id}&select=status`)).data?.[0]?.status === "confirmed");
  check("le bien sans preuve est supprimé", (await rest(`properties?id=eq.${prop.id}&select=id`)).data?.length === 0);
  const files = await (await fetch(`${U}/storage/v1/object/list/property-images`, { method: "POST", headers: H, body: JSON.stringify({ prefix: a.id, limit: 10 }) })).json();
  check("photos retirées du stockage", Array.isArray(files) && files.length === 0);
  check("l'ancien mot de passe n'ouvre plus rien", (await login(a.email, PW2)).url().includes("/auth/"));
  /* Sans engagement : suppression complète. */
  const c = await mk("simple", "Léa");
  const e3 = await remove(await login(c.email), PW);
  check("compte simple : supprimé entièrement", !e3 && (await auth(`users/${c.id}`)).status === 404 && (await rest(`profiles?id=eq.${c.id}&select=id`)).data.length === 0, e3);
} catch (e) {
  check("déroulé sans erreur", false, String(e?.message ?? e).split("\n")[0]);
} finally {
  await browser.close();
  for (const id of ids) {
    await rest(`edome_invoices?payer_id=eq.${id}`, { method: "DELETE" });
    await rest(`settlements?or=(payer_id.eq.${id},payee_id.eq.${id})`, { method: "DELETE" });
    await auth(`users/${id}`, { method: "DELETE" });
  }
  let left = 0;
  for (const id of ids) left += (await auth(`users/${id}`)).status === 404 ? 0 : 1;
  check("nettoyage : aucun compte d'essai ne reste", left === 0, `${left}`);
  console.log(bad ? `\n${bad} échec(s)` : "\nTout est vérifié");
  process.exitCode = bad ? 1 : 0;
}
