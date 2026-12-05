import { existsSync } from "node:fs";
import { test, expect } from "@playwright/test";

/* ── Fumée : la carte des routes de la nouvelle génération (REBUILD.md) ──────
   Les redirections sont vérifiées sans les suivre (`maxRedirects: 0`). Les
   routes de membre supposent Supabase configuré (.env.local) : sans lui, le
   proxy laisse tout passer (mode sans backend) et ces cas sont ignorés. */

const PUBLIC = ["/", "/explorer", "/recherches", "/apporteurs", "/vendre", "/a-propos", "/aide", "/tarifs", "/agences", "/demenagement", "/ville/neuchatel", "/ville/lausanne", "/auth/connexion", "/auth/inscription", "/classement", "/auth/mot-de-passe-oublie"];
const MEMBER = ["/demandes", "/mes-demandes", "/mes-biens", "/parametres", "/profil", "/recherches/nouvelle", "/agence", "/dossier", "/parametres/notifications", "/reglements", "/tableau-de-bord", "/messages", "/bienvenue", "/favoris", "/alertes"];
const PARKED: [string, string][] = [
  ["/feed", "/"],
  ["/formations", "/"],
  ["/boutique/x", "/"],
  ["/dashboard", "/"],
  ["/dashboard/annonces", "/mes-biens"],
  ["/recherche?q=lausanne", "/explorer?q=lausanne"],
  ["/vendre/accompagnement", "/vendre"],
  ["/agence/abonnement", "/agence"],
];

const backend = !!process.env.NEXT_PUBLIC_SUPABASE_URL || existsSync(".env.local");

for (const path of PUBLIC) {
  test(`public · ${path} répond 200`, async ({ request }) => {
    const res = await request.get(path, { maxRedirects: 0 });
    expect(res.status()).toBe(200);
  });
}

for (const path of MEMBER) {
  test(`membre · ${path} renvoie un visiteur vers la connexion`, async ({ request }) => {
    test.skip(!backend, "Supabase non configuré : pas de zone fermée");
    const res = await request.get(path, { maxRedirects: 0 });
    expect(res.status()).toBe(307);
    expect(res.headers().location).toContain(`/auth/connexion?redirect=${encodeURIComponent(path)}`);
  });
}

/* /publier n'est plus une zone fermée : un visiteur remplit le formulaire
   (brouillon local) et le compte n'est demandé qu'au clic sur « Publier le
   bien », dans l'inscription intégrée. Rien n'est envoyé ici. */
test("visiteur · /publier répond 200 et la publication demande l'inscription", async ({ page, request }) => {
  test.skip(!backend, "Supabase non configuré : pas de compte à demander");
  const res = await request.get("/publier", { maxRedirects: 0 });
  expect(res.status()).toBe(200);

  await page.goto("/publier");
  await page.getByRole("button", { name: "Appartement", exact: true }).click();
  await page.getByLabel("Localité", { exact: true }).fill("Lausanne");
  await page.getByLabel("Prix de vente").fill("950000");
  await page.getByLabel("Titre").fill("3,5 pièces lumineux proche de la gare");
  await page.locator("label", { hasText: "Proposer une commission sur ce bien" }).locator('input[type="checkbox"]').uncheck();
  await page.locator("label", { hasText: "J'atteste" }).locator('input[type="checkbox"]').check();
  await page.getByRole("button", { name: "Publier le bien" }).click();

  const dialog = page.getByRole("dialog");
  await expect(dialog.getByRole("heading", { name: "Votre annonce est prête" })).toBeVisible();
  await expect(dialog.getByRole("button", { name: "Créer mon compte" })).toBeVisible();
  await expect(dialog.getByRole("tab", { name: "J'ai déjà un compte" })).toBeVisible();
  /* Contrôle local, avant tout appel réseau. */
  await dialog.getByLabel("Prénom").fill("Marc");
  await dialog.locator('input[type="email"]').fill("pas-une-adresse");
  await dialog.locator('input[type="password"]').fill("motdepasse-long");
  await dialog.getByRole("button", { name: "Créer mon compte" }).click();
  await expect(dialog.getByRole("alert")).toHaveText(/adresse e-mail valide/);
  await expect(page).toHaveURL(/\/publier$/);
});

/* La page redirige elle-même (redirection diffusée par le rendu en flux,
   à cause du loading.tsx du groupe) : on suit la navigation. */
test("visiteur · /publier?edit= reste réservé au propriétaire connecté", async ({ page }) => {
  test.skip(!backend, "Supabase non configuré : pas de zone fermée");
  await page.goto("/publier?edit=00000000-0000-0000-0000-000000000000");
  await expect(page).toHaveURL(/\/auth\/connexion\?redirect=%2Fpublier%3Fedit%3D/);
});

for (const [from, to] of PARKED) {
  test(`parqué · ${from} → ${to}`, async ({ request }) => {
    const res = await request.get(from, { maxRedirects: 0 });
    expect(res.status()).toBe(307);
    expect(new URL(res.headers().location, "http://x").pathname + new URL(res.headers().location, "http://x").search).toBe(to);
  });
}

test("un visiteur ne voit jamais de compte fictif", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("link", { name: "Créer un compte" }).first()).toBeVisible();
  await expect(page.getByText(/Bonjour Léo|Léo Martin/)).toHaveCount(0);
});

test("le menu de commande s'ouvre au clavier et cherche dans l'Explorer", async ({ page }) => {
  await page.goto("/");
  await page.keyboard.press("Control+k");
  const input = page.getByRole("combobox", { name: "Commande ou recherche" });
  await expect(input).toBeVisible();
  await input.fill("Neuchâtel");
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/\/explorer\?q=Neuch%C3%A2tel/);
});

test("l'IA refuse un visiteur anonyme (crédits protégés)", async ({ request }) => {
  test.skip(!backend, "sans Supabase, la démo locale reste ouverte");
  for (const sessionId of ["a", "b"]) {
    const res = await request.post("/api/ai/chat", { data: { messages: [{ role: "user", content: "Bonjour" }], sessionId } });
    expect(res.status()).toBe(401);
    expect((await res.json()).error).toBe("auth_required");
  }
});

test("classement · la Part du réseau s'affiche, avec le simulateur et sans nom pour un visiteur", async ({ page, request }) => {
  await page.goto("/classement");
  await expect(page.getByRole("heading", { level: 1 })).toContainText("20 %");
  await expect(page.getByText("Programme en préparation.")).toBeVisible();
  const rank = page.getByLabel("Votre rang");
  await rank.fill("1");
  await expect(page.getByText(/le 1er toucherait/)).toBeVisible();
  // La clôture mensuelle est fermée sans le secret.
  const res = await request.get("/api/cron/part-reseau");
  expect(res.status()).toBe(401);
});
