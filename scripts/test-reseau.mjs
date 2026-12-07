/* Les mauvaises conditions, sur la base locale jetable : réseau coupé pendant
   un envoi (le texte saisi doit rester), double clic, deux onglets, mot de
   passe changé alors qu'un autre appareil est connecté.
   Usage : node scripts/test-reseau.mjs <dossier des captures> */
import { APP, PW, finish, insert, member, open, rows, seen, shot, step } from "./test-kit.mjs";

const seller = await member("reseau-v", "Olga"), buyer = await member("reseau-a", "Tim");
const prop = await insert("properties", { host_id: seller.id, title: "Ferme rénovée", type: "maison", transaction_type: "vente", price: 1000000, city: "Neuchâtel", description: "Épreuve locale. ".repeat(12) });
const S = await open(seller.email), B = await open(buyer.email);
const TEXT = "Bonjour, votre ferme m'intéresse. Peut-on la visiter samedi ?";
const twice = (l) => l.evaluate((el) => { el.click(); el.click(); });
const alive = async (p) => { if (await p.getByText("Une erreur est survenue").count()) throw new Error("la page entière a été remplacée par une erreur"); };
const offline = async (p, act, name) => {
  await p.context().setOffline(true);
  await act();
  await p.waitForTimeout(2500);
  await shot(p, `coupure-${name}`);
  await p.context().setOffline(false);
  await alive(p);
  if (!(await p.getByText(/Connexion interrompue/).count())) throw new Error("aucun message n'explique la coupure");
};
let q;

await step("coupure pendant une demande : rien n'est perdu", async () => {
  await B.goto(`${APP}/explorer/${prop.id}`, { waitUntil: "networkidle" });
  await B.getByLabel("Votre message").fill(TEXT);
  await offline(B, () => B.getByRole("button", { name: "Envoyer au propriétaire" }).click(), "demande");
  return (await B.getByLabel("Votre message").inputValue()) === TEXT;
});
await step("double clic sur « Envoyer » : une seule demande", async () => {
  if (!(await B.getByLabel("Votre message").count())) await B.goto(`${APP}/explorer/${prop.id}`, { waitUntil: "networkidle" });
  await B.getByLabel("Votre message").fill(TEXT);
  await twice(B.getByRole("button", { name: "Envoyer au propriétaire" }));
  await seen(B, "Demande envoyée");
  await B.waitForTimeout(1500);
  const r = await rows(`inquiries?property_id=eq.${prop.id}&select=id`);
  q = r[0];
  if (r.length !== 1) throw new Error(`${r.length} demandes`);
});
await step("coupure pendant une réponse : le message reste écrit", async () => {
  await S.goto(`${APP}/demandes`, { waitUntil: "networkidle" });
  await S.getByText("Tim").first().click();
  const box = S.getByPlaceholder(/^Écrire à/).first();
  await box.fill("Samedi à 10 h vous convient-il ?");
  await offline(S, () => S.getByRole("button", { name: "Envoyer le message" }).first().click(), "reponse");
  return (await box.inputValue()) === "Samedi à 10 h vous convient-il ?";
});
await step("double clic sur « Envoyer le message » : un seul message", async () => {
  if (!(await S.getByPlaceholder(/^Écrire à/).count())) { await S.goto(`${APP}/demandes`, { waitUntil: "networkidle" }); await S.getByText("Tim").first().click(); }
  await S.getByPlaceholder(/^Écrire à/).first().fill("Samedi à 10 h vous convient-il ?");
  await twice(S.getByRole("button", { name: "Envoyer le message" }).first());
  await S.waitForTimeout(2500);
  const n = (await rows(`inquiry_messages?inquiry_id=eq.${q.id}&select=id`)).length;
  if (n !== 1) throw new Error(`${n} messages`);
});
await step("publication : coupure puis double clic, une seule annonce", async () => {
  await S.goto(`${APP}/publier`, { waitUntil: "networkidle" });
  await S.getByRole("button", { name: "Appartement", exact: true }).click();
  await S.getByLabel("Localité").fill("Neuchâtel");
  await S.getByLabel("Prix de vente").fill("750000");
  await S.getByLabel("Surface habitable").fill("92");
  await S.getByLabel("Titre").fill("Appartement traversant au calme");
  await S.getByRole("textbox", { name: /Description/ }).fill("Épreuve locale de publication. ".repeat(10));
  for (const t of ["Je promets cette commission", "J'atteste"]) {
    const c = S.locator("label", { hasText: t }).locator('input[type="checkbox"]');
    if (await c.count()) await c.check();
  }
  const go = S.getByRole("button", { name: "Publier le bien" });
  await offline(S, () => go.click(), "publication");
  if ((await S.getByLabel("Titre").inputValue()) !== "Appartement traversant au calme") return false;
  await twice(go);
  await S.waitForURL(/\/explorer\/[0-9a-f-]{36}/, { timeout: 20000 });
  const n = (await rows(`properties?host_id=eq.${seller.id}&title=eq.Appartement%20traversant%20au%20calme&select=id`)).length;
  if (n !== 1) throw new Error(`${n} annonces`);
});
await step("deux onglets : la vente ne se conclut qu'une fois, au premier prix", async () => {
  const tabs = [await S.context().newPage(), await S.context().newPage()];
  for (const [i, p] of tabs.entries()) {
    await p.goto(`${APP}/demandes`, { waitUntil: "networkidle" });
    await p.getByText("Tim").first().click();
    await p.getByRole("radio", { name: "Vendu" }).click();
    await p.waitForTimeout(800);
    await p.getByLabel("Prix final (vente ou loyer signé)").fill(i ? "500000" : "980000");
  }
  for (const p of tabs) { await p.getByRole("button", { name: "Confirmer la vente" }).click(); await p.waitForTimeout(2000); await alive(p); }
  await shot(tabs[1], "deux-onglets");
  const r = (await rows(`inquiries?id=eq.${q.id}&select=status,sale_price`))[0];
  if (r.status !== "conclue" || Number(r.sale_price) !== 980000) throw new Error(JSON.stringify(r));
});
await step("mot de passe changé : l'autre appareil est déconnecté, pas celui-ci", async () => {
  const other = await open(buyer.email);
  await B.goto(`${APP}/parametres?section=compte`, { waitUntil: "networkidle" });
  await B.getByLabel("Mot de passe actuel").fill(PW);
  await B.getByLabel("Nouveau mot de passe").fill(`${PW}x`);
  await B.getByRole("button", { name: "Changer le mot de passe" }).click();
  await seen(B, "Mot de passe changé.");
  await other.goto(`${APP}/mes-biens`);
  if (!new URL(other.url()).pathname.startsWith("/auth")) throw new Error("l'autre appareil est resté connecté");
  await B.goto(`${APP}/mes-biens`);
  return new URL(B.url()).pathname === "/mes-biens";
});
await finish();
