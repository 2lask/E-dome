/* Deux contrôles sur la base locale jetable :
   1. les liens reçus par e-mail (confirmation, mot de passe), ouverts sur un
      AUTRE appareil que celui qui les a demandés ;
   2. toutes les pages atteignables en suivant les liens du site, comme
      visiteur, comme membre et comme équipe : code HTTP, erreur, débordement mobile.
   Usage : node scripts/test-pages.mjs <dossier des captures> */
import { APP, MOBILE, PW, check, finish, insert, mails, member, open, overflow, seen, shot, step, teamMember } from "./test-kit.mjs";

const href = (m) => m.html.match(/href="([^"]+)"/)[1].replaceAll("&amp;", "&");
const signIn = async (p, email, pw) => {
  await p.goto(`${APP}/auth/connexion`, { waitUntil: "networkidle" });
  await p.locator("#email").fill(email);
  await p.locator("#password").fill(pw);
  await p.getByRole("button", { name: "Se connecter" }).click();
};

/* ── Liens d'e-mail ── */
const fresh = `e2e-confirme-${Date.now()}@example.com`;
let used;
await step("inscription : confirmée sur un autre appareil", async () => {
  const pc = await open(null), phone = await open(null, MOBILE);
  await pc.goto(`${APP}/auth/inscription?redirect=/publier`, { waitUntil: "networkidle" });
  await pc.locator("#firstName").fill("Zoé");
  await pc.locator("#lastName").fill("Essai");
  await pc.locator("#email").fill(fresh);
  await pc.locator("#password").fill(PW);
  await pc.getByRole("button", { name: /Créer/ }).click();
  await seen(pc, "Vérifiez votre e-mail");
  used = href((await mails(fresh))[0]);
  await phone.request.get(used); // l'antivirus de messagerie ouvre le lien avant la personne
  await phone.goto(used, { waitUntil: "networkidle" });
  await shot(phone, "lien-confirmation");
  await phone.getByRole("button", { name: "Confirmer mon adresse" }).click();
  await phone.waitForURL((u) => !u.pathname.startsWith("/auth"), { timeout: 15000 });
  return `arrivée sur ${new URL(phone.url()).pathname}`;
});
await step("lien déjà utilisé : expliqué, sans erreur technique", async () => {
  const p = await open(null);
  await p.goto(used, { waitUntil: "networkidle" });
  await p.getByRole("button", { name: "Confirmer mon adresse" }).click();
  await seen(p, "Lien expiré");
  await shot(p, "lien-expire");
});
await step("mot de passe oublié : changé depuis un autre appareil", async () => {
  const NEW = `${PW}neuf`, pc = await open(null), phone = await open(null, MOBILE);
  await pc.goto(`${APP}/auth/mot-de-passe-oublie`, { waitUntil: "networkidle" });
  await pc.locator("#reset-email").fill(fresh);
  await pc.getByRole("button", { name: "Envoyer le lien" }).click();
  await seen(pc, "Vérifiez votre boîte e-mail");
  await phone.goto(href((await mails(fresh)).at(-1)), { waitUntil: "networkidle" });
  await phone.getByRole("button", { name: "Continuer" }).click();
  await phone.waitForURL(/nouveau-mot-de-passe/);
  await phone.locator("#new-password").fill(NEW);
  await phone.locator("#confirm-password").fill(NEW);
  await phone.getByRole("button", { name: "Enregistrer le mot de passe" }).click();
  await phone.waitForURL((u) => u.pathname === "/", { timeout: 15000 });
  await signIn(pc, fresh, PW);
  await pc.getByRole("alert").first().waitFor({ timeout: 10000 });
  await signIn(pc, fresh, NEW);
  await pc.waitForURL((u) => !u.pathname.startsWith("/auth"), { timeout: 15000 });
});
await step("lien trafiqué : jamais de sortie vers un autre site", async () => {
  const p = await open(null);
  for (const next of ["https://exemple.invalid/x", "//exemple.invalid", "https://exemple.invalid/?next=//exemple.invalid"]) {
    await p.goto(`${APP}/auth/lien?token_hash=${"a".repeat(40)}&type=email&next=${encodeURIComponent(next)}`);
    const v = await p.locator('input[name="next"]').inputValue();
    if (v !== "/") throw new Error(`${next} → ${v}`);
  }
});

/* ── Toutes les pages, en suivant les liens ── */
const owner = await member("pages", "Lina"), team = await teamMember();
for (const [title, type, tx, price] of [["Maison mitoyenne avec atelier", "maison", "vente", 890000], ["Studio meublé au centre", "studio", "location-lt", 1100]])
  await insert("properties", { host_id: owner.id, title, type, transaction_type: tx, price, city: "Neuchâtel", description: "Épreuve locale. ".repeat(12) });

const crawl = async (who, email) => {
  const p = await open(email, MOBILE), bad = [], done = new Set(), from = new Map();
  const shape = (u) => u.pathname.replace(/[0-9a-f]{8}-[0-9a-f-]{27}/g, ":id");
  const todo = ["/", "/vendre", "/explorer", "/apporteurs", "/tarifs", "/parametres", "/admin"];
  let hydra = "";
  p.on("console", (m) => { if (m.type() === "error" && !/Failed to load resource|WebSocket/.test(m.text())) hydra = m.text().slice(0, 120); });
  while (todo.length) {
    const path = todo.shift(), u = new URL(path, APP), key = shape(u) + [...u.searchParams.keys()].sort().join();
    if (done.has(key)) continue;
    done.add(key);
    hydra = "";
    const r = await p.goto(u.href, { waitUntil: "load" }).catch((e) => ({ status: () => e.message.split("\n")[0] }));
    if (!r) continue;
    await p.waitForTimeout(250);
    const text = await p.locator("body").innerText(), over = await overflow(p);
    const why = r.status() !== 200 ? `HTTP ${r.status()}` : /Page introuvable|Une erreur est survenue|Application error|undefined|\bNaN\b|\[object /.test(text) ? `texte suspect : ${text.match(/.{0,30}(Page introuvable|Une erreur est survenue|Application error|undefined|\bNaN\b|\[object ).{0,30}/)[0]}` : over > 1 ? `déborde de ${over} px` : hydra;
    if (why) { bad.push(`${path} (${why}) depuis ${from.get(path) ?? "départ"}`); await shot(p, `defaut-${who}-${bad.length}`); }
    for (const h of await p.locator("a[href]").evaluateAll((as) => as.filter((a) => !a.closest("[inert]")).map((a) => a.href))) {
      const l = new URL(h);
      if (l.origin !== APP || /^\/(api|_next)\/|deconnexion/.test(l.pathname)) continue;
      const next = l.pathname + l.search;
      if (!from.has(next)) { from.set(next, path); todo.push(next); }
    }
  }
  check(`${who} : ${done.size} pages suivies`, bad.length === 0, bad.join("\n         "));
};
await crawl("visiteur", null);
await crawl("membre", owner.email);
await crawl("équipe", team.email);
await finish();
