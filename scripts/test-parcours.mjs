/* Les autres parcours, sur la base locale jetable : dossier de location,
   recherche à récompense, alerte, offre d'achat, agence, déménagement, mise
   en relation, et les e-mails que chacun doit recevoir.
   Usage : node scripts/test-parcours.mjs <dossier des captures> */
import { APP, MOBILE, api, env, finish, insert, mails, member, open, overflow, rows, seen, shot, step, teamMember } from "./test-kit.mjs";

const owner = await member("bailleur", "Nadia"), tenant = await member("locataire", "Luca"), helper = await member("voisin", "Ines");
const team = await teamMember();
const FLAT = "Appartement lumineux proche de la gare", HOUSE = "Villa familiale avec verger";
const flat = await insert("properties", { host_id: owner.id, title: FLAT, type: "appartement", transaction_type: "location-lt", price: 1850, city: "Neuchâtel", description: "Épreuve locale. ".repeat(12) });
const house = await insert("properties", { host_id: owner.id, title: HOUSE, type: "maison", transaction_type: "vente", price: 1200000, city: "Neuchâtel", description: "Épreuve locale. ".repeat(12) });
const O = await open(owner.email), T = await open(tenant.email), I = await open(helper.email), V = await open(null);
const PDF = { name: "poursuites.pdf", mimeType: "application/pdf", buffer: Buffer.from("%PDF-1.4\n%%EOF\n") };
const AGENCY = `Immobilière des Essais ${Date.now() % 100000}`;
let link = "";

/* ── Dossier de location ── */
await step("locataire : remplit son dossier", async () => {
  await T.goto(`${APP}/dossier`);
  await T.getByLabel("Situation").selectOption("salarie");
  await T.getByLabel("Employeur ou école").fill("HE-Arc");
  await T.getByLabel("Revenu mensuel net (ménage)").fill("6800");
  await T.getByLabel("Nationalité ou permis").selectOption("suisse");
  await T.getByLabel("Présentation").fill("Couple calme, non-fumeurs.");
  await T.getByRole("button", { name: "Enregistrer" }).click();
  await seen(T, "Dossier enregistré.");
  return (await rows(`rental_dossiers?user_id=eq.${tenant.id}&select=monthly_income`))[0]?.monthly_income == 6800;
});
await step("locataire : ajoute une pièce privée", async () => {
  const pick = T.waitForEvent("filechooser");
  await T.getByRole("button", { name: "Ajouter" }).first().click();
  await (await pick).setFiles(PDF);
  await seen(T, "Pièce ajoutée.");
  await seen(T, "poursuites.pdf");
  await shot(T, "dossier");
});
await step("locataire : écrit au bailleur et joint son dossier", async () => {
  await T.goto(`${APP}/explorer/${flat.id}`);
  await T.getByLabel("Votre message").fill("Bonjour, nous cherchons un logement pour février.");
  const box = T.getByLabel(/Joindre mon dossier/);
  if (await box.count()) await box.first().check();
  await T.getByRole("button", { name: "Envoyer au propriétaire" }).click();
  await seen(T, "Demande envoyée");
  const q = (await rows(`inquiries?property_id=eq.${flat.id}&select=id,dossier_token`))[0];
  if (!q?.dossier_token) throw new Error("dossier non joint");
});
await step("bailleur : ouvre le dossier et la pièce", async () => {
  await O.goto(`${APP}/demandes`);
  await O.getByText("Luca").first().click();
  const a = O.getByRole("link", { name: /dossier/i }).first();
  await a.waitFor({ timeout: 10000 });
  link = await a.getAttribute("href");
  await O.goto(new URL(link, APP).href);
  await seen(O, "HE-Arc");
  await shot(O, "dossier-partage");
  const doc = await O.locator('a[href*="/storage/v1/object/sign/"]').first().getAttribute("href");
  const r = await O.request.get(doc);
  return r.status() === 200 && (await r.text()).startsWith("%PDF");
});
await step("locataire : révoque, le lien ne montre plus rien", async () => {
  await T.goto(`${APP}/dossier`);
  await T.getByRole("button", { name: "Révoquer tous mes liens" }).click();
  await seen(T, /révoqué/);
  await V.goto(new URL(link, APP).href);
  await V.waitForTimeout(1500);
  return !(await V.locator("body").innerText()).includes("HE-Arc");
});

/* ── Recherche à récompense ── */
let search;
await step("locataire : publie une recherche à 300 CHF", async () => {
  await T.goto(`${APP}/recherches/nouvelle`);
  await T.getByLabel("Localité").fill("Neuchâtel");
  await T.getByLabel("Pièces (min.)").fill("3,5");
  await T.getByLabel("Loyer max").fill("2000");
  await T.getByLabel("Votre recherche, en quelques lignes").fill("Couple avec deux salaires, cherche un 3,5 pièces proche des transports, avec balcon si possible.");
  await T.getByLabel(/^Montant(?!s)/).fill("300");
  await T.getByRole("button", { name: "Publier ma recherche" }).click();
  await T.waitForURL((u) => !u.pathname.endsWith("/nouvelle"), { timeout: 12000 });
  search = (await rows(`searches?author_id=eq.${tenant.id}&select=*`))[0];
  return Number(search?.reward_chf) === 300;
});
await step("voisine : propose un contact, coordonnées cachées", async () => {
  await I.goto(`${APP}/recherches/${search.id}`);
  await I.getByLabel("Votre proposition").fill("Ma collègue quitte son 3,5 pièces fin janvier, loyer 1'900 CHF, avec balcon.");
  await I.getByLabel(/Je présente une personne/).check();
  await I.getByLabel("Nom de la personne").fill("Claire Dupont");
  await I.getByLabel("E-mail de la personne").fill("claire@example.com");
  await I.getByLabel(/m'a autorisé/).check();
  await I.getByRole("button", { name: "Envoyer ma proposition" }).click();
  await seen(I, "Proposition envoyée");
  await T.goto(`${APP}/demandes`);
  await seen(T, "Ma collègue quitte son 3,5 pièces");
  return !(await T.locator("body").innerText()).includes("claire@example.com");
});
await step("locataire : accepte, voit le contact, la récompense est due", async () => {
  await T.getByRole("button", { name: "Accepter", exact: true }).click();
  await T.getByRole("button", { name: /Confirmer · je dois/ }).click();
  await seen(T, "claire@example.com");
  await shot(T, "proposition-acceptee");
  const s = (await rows(`settlements?payer_id=eq.${tenant.id}&select=gross_chf,fee_chf,net_chf,payee_id`))[0];
  if (!(Number(s?.gross_chf) === 300 && Number(s.fee_chf) === 36 && s.payee_id === helper.id)) throw new Error(JSON.stringify(s));
});
await step("voisine : voit sa récompense à recevoir", async () => {
  await I.goto(`${APP}/reglements`);
  return seen(I, /264/);
});

/* ── Alerte ── */
await step("locataire : crée une alerte", async () => {
  await T.goto(`${APP}/explorer?tx=location&q=Neuch%C3%A2tel`);
  await T.getByRole("button", { name: /Créer une alerte|Prévenez-moi/ }).first().click();
  const d = T.getByRole("dialog");
  await d.waitFor();
  await d.getByRole("button", { name: /^Créer/ }).click();
  await T.waitForTimeout(2000);
  return (await rows(`saved_searches?user_id=eq.${tenant.id}&select=id`)).length === 1;
});
await step("alerte : le nouveau bien part par e-mail, une seule fois", async () => {
  await api(`rest/v1/saved_searches?user_id=eq.${tenant.id}`, { method: "PATCH", body: JSON.stringify({ created_at: new Date(Date.now() - 3 * 86_400_000).toISOString(), last_notified_at: null }) });
  await insert("properties", { host_id: owner.id, title: "Trois pièces et demie avec balcon", type: "appartement", transaction_type: "location-lt", price: 1780, city: "Neuchâtel", description: "Épreuve locale. ".repeat(12) });
  const run = async () => (await fetch(`${APP}/api/cron/alertes`, { headers: { authorization: `Bearer ${env.CRON_SECRET}` } })).json();
  const a = await run(), b = await run();
  const got = (await mails(tenant.email)).filter((m) => m.html.includes("Trois pièces et demie avec balcon"));
  if (got.length !== 1) throw new Error(`${got.length} e-mail(s) ; ${JSON.stringify(a)} puis ${JSON.stringify(b)}`);
  if (got[0].html.includes(HOUSE)) throw new Error("la villa à vendre est dans une alerte de location");
  return got[0].subject;
});

/* ── Offre d'achat jusqu'à l'acte ── */
await step("vendeuse : note une offre, l'accepte, le prix final est prérempli", async () => {
  await T.goto(`${APP}/explorer/${house.id}`);
  await T.getByLabel("Votre message").fill("Bonjour, la villa nous plaît beaucoup, pouvons-nous faire une offre ?");
  await T.getByRole("button", { name: "Envoyer au propriétaire" }).click();
  await seen(T, "Demande envoyée");
  await O.goto(`${APP}/demandes`);
  await O.getByText(HOUSE).first().click();
  /* Répondre dans l'échange fait passer la demande à « En cours », ce qui ouvre le suivi de l'offre. */
  await O.getByPlaceholder(/^Écrire à/).first().fill("Bonjour Luca, oui, dites-moi votre prix.");
  await O.getByRole("button", { name: "Envoyer le message" }).first().click();
  await O.getByRole("button", { name: "Noter une offre" }).click();
  await O.getByLabel("Montant proposé").fill("1150000");
  await O.getByRole("button", { name: "Enregistrer l'offre" }).click();
  await O.getByRole("button", { name: /Accepter/ }).first().click();
  await O.waitForTimeout(1500);
  await shot(O, "offre");
  if ((await rows("deal_offers?select=status,amount_chf")).at(-1)?.status !== "acceptee") return false;
  await O.getByRole("radio", { name: "Vendu" }).click();
  await O.waitForTimeout(1500);
  const v = await O.getByLabel("Prix final (vente ou loyer signé)").inputValue();
  if (v.replace(/\D/g, "") !== "1150000") throw new Error(`prix final : ${v}`);
});

/* ── Agence, déménagement ── */
await step("agence : crée sa page publique", async () => {
  await I.goto(`${APP}/agence`);
  await I.getByLabel("Nom de l'agence").fill(AGENCY);
  await I.getByLabel("Localité principale").fill("Neuchâtel");
  await I.getByRole("button", { name: "Créer le programme de mon agence" }).click();
  await seen(I, "Fiche enregistrée.");
  await shot(I, "agence");
  const slug = (await rows(`agencies?owner_id=eq.${helper.id}&select=slug`))[0].slug;
  await V.goto(`${APP}/agences/${slug}`);
  await seen(V, AGENCY);
  await shot(V, "agence-publique");
});
await step("visiteur : demande des devis ; l'équipe la reçoit", async () => {
  await V.goto(`${APP}/demenagement`);
  await V.locator('form fieldset input[type="checkbox"]').first().check();
  await V.getByLabel("Logement quitté (localité)").fill("Neuchâtel");
  await V.getByLabel("Votre nom").fill("Paul Visiteur");
  await V.getByLabel("Votre e-mail").fill("paul@example.com");
  await V.getByLabel(/J'accepte qu'E-Dome transmette/).check();
  await V.getByRole("button", { name: "Recevoir mes devis gratuits" }).click();
  await seen(V, "Demande envoyée");
  const E = await open(team.email);
  await E.goto(`${APP}/admin/demenagement`);
  await seen(E, "Paul Visiteur");
});

/* ── Les e-mails ── */
await step("e-mails : chacun reçoit les siens", async () => {
  const want = { [owner.email]: 2, [tenant.email]: 2, [helper.email]: 1, [team.email]: 1 };
  const lines = [];
  for (const [to, n] of Object.entries(want)) {
    const m = await mails(to);
    lines.push(`${to.split("-")[1]} : ${m.map((x) => x.subject).join(" / ") || "aucun"}`);
    if (m.length < n) throw new Error(lines.join(" ; "));
  }
  return lines.join(" ; ");
});
await step("e-mails : liens vers le site, aucune valeur vide", async () => {
  const all = (await api("courrier")).data, ko = all.filter((m) => /undefined|null|NaN|\[object/.test(m.subject + m.text) || !m.html.includes(env.NEXT_PUBLIC_SITE_URL));
  if (ko.length) throw new Error(ko.map((m) => m.subject).join(" / "));
  return `${all.length} e-mails contrôlés`;
});

/* ── Les écrans avec de vraies données, sur mobile ── */
await step("mobile : aucun écran ne déborde", async () => {
  const m = await open(owner.email, MOBILE), wide = [];
  for (const p of ["/", "/mes-biens", "/demandes", "/tableau-de-bord", "/reglements", "/explorer", "/recherches", "/agences"]) {
    await m.goto(APP + p, { waitUntil: "networkidle" });
    await shot(m, `m${p.replaceAll("/", "-")}`);
    if ((await overflow(m)) > 1) wide.push(p);
  }
  if (wide.length) throw new Error(wide.join());
});
for (const p of ["/", "/mes-biens", "/tableau-de-bord", "/explorer", "/recherches"]) { await O.goto(APP + p, { waitUntil: "networkidle" }); await shot(O, `d${p.replaceAll("/", "-")}`); }
await finish();
