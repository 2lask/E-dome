/* Contrôle d'accessibilité et de poids, sur l'application lancée (npm start).
   Pages publiques, puis pages d'un membre temporaire e2e-*, effacé à la fin.
   axe-core (règles WCAG 2.2 A/AA) en bureau et mobile, plus des contrôles qu'axe ne
   fait pas : focus clavier visible, débordement horizontal.
   Usage : node scripts/test-acces.mjs [--public]. N'affiche jamais de clé. */
import { chromium } from "@playwright/test";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";

const axePath = createRequire(import.meta.url).resolve("axe-core/axe.min.js");
const APP = "http://localhost:3002";
const PUBLIC = ["/", "/explorer", "/apporteurs", "/classement", "/vendre", "/tarifs", "/aide", "/a-propos", "/contact", "/conditions", "/confidentialite", "/recherches", "/agences", "/ville/neuchatel", "/auth/connexion", "/auth/inscription", "/auth/mot-de-passe-oublie"];
const MEMBER = ["/", "/tableau-de-bord", "/publier", "/mes-biens", "/mes-demandes", "/demandes", "/messages", "/favoris", "/alertes", "/reglements", "/factures", "/classement", "/dossier", "/notifications", "/parametres", "/parametres?section=compte", "/parametres?section=donnees", "/recherches/nouvelle", "/apporteurs", "/bienvenue"];
const SIZES = [{ n: "bureau", width: 1280, height: 800 }, { n: "mobile", width: 390, height: 844 }];
const browser = await chromium.launch();
const found = new Map();
const add = (key, where, detail) => { const f = found.get(key) ?? { where: new Set(), detail: new Set() }; f.where.add(where); if (detail) f.detail.add(detail); found.set(key, f); };

async function visit(ctx, path, label) {
  const p = await ctx.newPage();
  const res = await p.goto(APP + path, { waitUntil: "networkidle" }).catch(() => null);
  if (!res || res.status() >= 400) add(`page en erreur ${res?.status() ?? "?"}`, `${label} ${path}`);
  /* Fait défiler pour déclencher les apparitions, puis remonte. */
  await p.evaluate(async () => { for (let y = 0; y < document.body.scrollHeight; y += 500) { scrollTo(0, y); await new Promise((r) => setTimeout(r, 40)); } scrollTo(0, 0); });
  await p.waitForTimeout(900);
  await p.addScriptTag({ path: axePath });
  const v = await p.evaluate(async () => (await window.axe.run(document, { runOnly: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa", "best-practice"] })).violations.map((x) => ({ id: x.id, impact: x.impact, nodes: x.nodes.map((n) => `${n.html.slice(0, 170)} ${x.id === "color-contrast" ? (n.any[0]?.message ?? "") : ""}`) })));
  for (const x of v) for (const n of x.nodes) add(`${x.impact} · ${x.id}`, `${label} ${path}`, n);
  if (await p.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1)) add("débordement horizontal", `${label} ${path}`);
  /* Focus : les 40 premiers arrêts doivent être visibles et marqués. */
  for (let i = 0; i < 40; i++) {
    await p.keyboard.press("Tab");
    const bad = await p.evaluate(async () => {
      const e = document.activeElement; if (!e || e === document.body) return null;
      await new Promise((r) => setTimeout(r, 230));
      const marked = (n) => { const s = getComputedStyle(n); return (s.outlineStyle !== "none" && parseFloat(s.outlineWidth) > 0) || /0px 0px 0px [2-9]/.test(s.boxShadow); };
      const r = e.getBoundingClientRect();
      if (r.width < 1 || r.height < 1) return `invisible: ${e.outerHTML.slice(0, 150)}`;
      let n = e; for (let k = 0; n && k < 3; k++, n = n.parentElement) if (marked(n)) return null;
      return `sans marque: ${e.outerHTML.slice(0, 150)}`;
    });
    if (bad) add("focus clavier", `${label} ${path}`, bad);
  }
  await p.close();
}
const run = async (paths, who, storageState) => {
  for (const s of SIZES) {
    const ctx = await browser.newContext({ viewport: s, storageState, reducedMotion: "reduce" });
    for (let i = 0; i < paths.length; i += 4) await Promise.all(paths.slice(i, i + 4).map((x) => visit(ctx, x, `${who}/${s.n}`)));
    await ctx.close();
  }
};
let U, H, id;
try {
  await run(PUBLIC, "visiteur");
  if (!process.argv.includes("--public")) {
    const env = {};
    for (const l of readFileSync(".env.local", "utf8").split(/\r?\n/)) { const m = l.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/); if (m) env[m[1]] = m[2].replace(/^"|"$/g, ""); }
    U = env.NEXT_PUBLIC_SUPABASE_URL; const K = env.SUPABASE_SERVICE_ROLE_KEY;
    H = { apikey: K, Authorization: `Bearer ${K}`, "Content-Type": "application/json" };
    const email = `e2e-acces-${Date.now()}@example.com`, password = `Essai-${Date.now()}!`;
    id = (await (await fetch(`${U}/auth/v1/admin/users`, { method: "POST", headers: H, body: JSON.stringify({ email, password, email_confirm: true, user_metadata: { firstName: "Claire", lastName: "Essai", email_notifications: false } }) })).json()).id;
    if (!id) throw new Error("création du compte");
    const ctx = await browser.newContext(); const p = await ctx.newPage();
    await p.goto(`${APP}/auth/connexion`);
    await p.getByLabel("E-mail").fill(email); await p.locator("#password").fill(password);
    await p.getByRole("button", { name: "Se connecter" }).click();
    await p.waitForURL((u) => !u.pathname.startsWith("/auth"), { timeout: 20000 });
    const state = await ctx.storageState(); await ctx.close();
    await run(MEMBER, "membre", state);
  }
} finally {
  if (id) { const r = await fetch(`${U}/auth/v1/admin/users/${id}`, { method: "DELETE", headers: H }); console.log(`compte temporaire effacé : ${r.ok}`); }
  await browser.close();
}
for (const [k, f] of [...found].sort()) {
  console.log(`\n■ ${k} — ${f.where.size} page(s) : ${[...f.where].slice(0, 6).join(", ")}${f.where.size > 6 ? "…" : ""}`);
  for (const d of [...f.detail].slice(0, 14)) console.log(`   ${d.replace(/\s+/g, " ")}`);
}
console.log(found.size ? `\n${found.size} type(s) de défaut` : "\nAucun défaut");
process.exit(found.size ? 1 : 0);
