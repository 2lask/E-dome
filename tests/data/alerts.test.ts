import assert from "node:assert/strict";
import { test } from "node:test";

import {
  ALERT_LABEL_MAX, alertFilters, alertHref, alertInputSchema, alertLabel, alertSignature, isAlertDue, newSince,
  normalizeAlertParams, notifyBaseline, seenBaseline,
} from "@/lib/alerts";
import { isCronAuthorized } from "@/lib/cron-auth";
import { DEFAULT_FILTERS, parseExplorerParams } from "@/lib/explorer-params";
import { buildEmail } from "@/lib/email/templates";

/* ── Libellé automatique ─────────────────────────────────────────────────── */

test("A1 · libellé proposé : « Vente · Neuchâtel · ≤ 1'000'000 CHF »", () => {
  assert.equal(alertLabel({ ...DEFAULT_FILTERS, tx: "vente", ville: "Neuchâtel", max: 1_000_000 }), "Vente · Neuchâtel · ≤ 1'000'000 CHF");
});

test("A2 · libellé : pièces au demi, chambres accordées, type, texte libre, commission", () => {
  const l = alertLabel(parseExplorerParams({ tx: "location", type: "studio", q: "Bulle", pieces: "3.5", ch: "2", commission: "1" }));
  assert.equal(l, "Location · Studio · « Bulle » · 3,5+ pièces · 2+ chambres · Avec commission");
  assert.equal(alertLabel({ ...DEFAULT_FILTERS, ch: 1 }), "1+ chambre");
});

test("A3 · libellé : sans filtre → « Tous les biens » ; texte égal à la ville → pas de doublon", () => {
  assert.equal(alertLabel(DEFAULT_FILTERS), "Tous les biens");
  assert.equal(alertLabel({ ...DEFAULT_FILTERS, q: "neuchâtel", ville: "Neuchâtel" }), "Neuchâtel");
});

test("A4 · libellé : jamais plus de 80 caractères, accepte aussi des paramètres stockés", () => {
  const long = alertLabel({ ...DEFAULT_FILTERS, tx: "reprise", type: "appartement", ville: "La Chaux-de-Fonds", q: "x".repeat(60), pieces: 4.5, ch: 3, max: 2500, commission: true });
  assert.ok(long.length <= ALERT_LABEL_MAX);
  assert.ok(long.endsWith("…"));
  assert.equal(alertLabel({ tx: "vente", ville: "Lausanne" }), "Vente · Lausanne");
});

/* ── Normalisation des paramètres ─────────────────────────────────────────── */

test("A5 · normalisation : tri, page et « inclure les vendus » sont retirés ; valeurs invalides ignorées", () => {
  const p = normalizeAlertParams(new URLSearchParams("q=  Neuchâtel  &tx=vente&max=1'000'000&tri=prix-asc&page=4&statut=tous&type=chateau&ch=99&prime=1&zzz=1"));
  assert.deepEqual(p, { q: "Neuchâtel", tx: "vente", max: "1000000", commission: "1" });
});

test("A6 · normalisation : filtres typés et paramètres d'URL donnent le même résultat", () => {
  const fromFilters = normalizeAlertParams({ ...DEFAULT_FILTERS, tx: "location", ville: "Lausanne", pieces: 3.5, tri: "prix-desc", page: 3 });
  const fromUrl = normalizeAlertParams({ tx: "location", ville: "Lausanne", pieces: "3,5" });
  assert.deepEqual(fromFilters, { tx: "location", pieces: "3.5", ville: "Lausanne" });
  assert.deepEqual(fromUrl, fromFilters);
  assert.equal(alertSignature(fromFilters), alertSignature(fromUrl));
});

test("A7 · relecture d'un jsonb non fiable : objets étrangers ignorés, jamais d'exception", () => {
  for (const bad of [null, undefined, 42, "texte", ["tx", "vente"], { tx: { $ne: 1 } }, { max: -5, ch: "abc" }]) {
    const f = alertFilters(bad);
    assert.equal(f.tx, "");
    assert.equal(f.max, 0);
    assert.equal(f.tous, false);
    assert.equal(f.page, 1);
  }
  assert.equal(alertFilters({ tx: "vente", max: 900000 }).max, 900000);
  assert.equal(alertHref({ tx: "vente", ville: "Neuchâtel" }), "/explorer?tx=vente&ville=Neuch%C3%A2tel");
  assert.equal(alertHref({}), "/explorer");
});

test("A8 · formulaire : nom nettoyé et borné, fréquence dans la liste", () => {
  const ok = alertInputSchema.safeParse({ label: "  Vente   ·  Neuchâtel ", frequency: "quotidienne" });
  assert.ok(ok.success && ok.data.label === "Vente · Neuchâtel");
  assert.equal(alertInputSchema.safeParse({ label: "   ", frequency: "quotidienne" }).success, false);
  assert.equal(alertInputSchema.safeParse({ label: "x".repeat(81), frequency: "quotidienne" }).success, false);
  assert.equal(alertInputSchema.safeParse({ label: "Ok", frequency: "hebdomadaire" }).success, false);
});

/* ── « Nouveaux biens depuis » ───────────────────────────────────────────── */

const ITEMS = [
  { id: "a", createdAt: "2026-12-01T08:00:00.000Z" },
  { id: "b", createdAt: "2026-12-02T08:00:00.000Z" },
  { id: "c", createdAt: "2026-12-03T08:00:00.000Z" },
];

test("A9 · nouveaux biens : strictement après le repère ; repère invalide → aucun", () => {
  assert.deepEqual(newSince(ITEMS, "2026-12-02T08:00:00.000Z").map((i) => i.id), ["c"]);
  assert.deepEqual(newSince(ITEMS, "2026-11-30T00:00:00Z").map((i) => i.id), ["a", "b", "c"]);
  assert.deepEqual(newSince(ITEMS, "2026-12-04T00:00:00Z"), []);
  assert.deepEqual(newSince(ITEMS, null), []);
  assert.deepEqual(newSince(ITEMS, "pas une date"), []);
});

test("A10 · repères : dernière visite ou dernier e-mail, sinon la création de l'alerte", () => {
  const created = "2026-12-01T00:00:00Z";
  assert.equal(seenBaseline({ created_at: created, last_seen_at: null }), created);
  assert.equal(seenBaseline({ created_at: created, last_seen_at: "2026-12-02T00:00:00Z" }), "2026-12-02T00:00:00Z");
  assert.equal(notifyBaseline({ created_at: created }), created);
  assert.equal(notifyBaseline({ created_at: created, last_notified_at: "2026-12-03T00:00:00Z" }), "2026-12-03T00:00:00Z");
  /* Un bien publié avant la création de l'alerte n'est jamais « nouveau ». */
  assert.deepEqual(newSince(ITEMS, seenBaseline({ created_at: "2026-12-01T12:00:00Z" })).map((i) => i.id), ["b", "c"]);
});

test("A11 · échéance : instantanée à chaque passage ; quotidienne au plus toutes les 20 h ; pause → jamais", () => {
  const now = Date.parse("2026-12-03T06:00:00Z");
  const base = { created_at: "2026-11-01T00:00:00Z", active: true };
  assert.equal(isAlertDue({ ...base, frequency: "instantanee", last_notified_at: "2026-12-03T05:59:00Z" }, now), true);
  assert.equal(isAlertDue({ ...base, frequency: "quotidienne", last_notified_at: null }, now), true);
  assert.equal(isAlertDue({ ...base, frequency: "quotidienne", last_notified_at: "2026-12-02T06:05:00Z" }, now), true);
  assert.equal(isAlertDue({ ...base, frequency: "quotidienne", last_notified_at: "2026-12-02T12:00:00Z" }, now), false);
  assert.equal(isAlertDue({ ...base, active: false, frequency: "instantanee" }, now), false);
});

/* ── Point d'entrée du cron ───────────────────────────────────────────────── */

const SECRET = "s3cret-de-test-assez-long";

test("A12 · cron : refus sans secret, avec un mauvais secret, ou si CRON_SECRET manque ou est trop court", () => {
  assert.equal(isCronAuthorized({}, SECRET), false);
  assert.equal(isCronAuthorized({ authorization: null, cronSecret: null }, SECRET), false);
  assert.equal(isCronAuthorized({ authorization: "Bearer mauvais" }, SECRET), false);
  assert.equal(isCronAuthorized({ authorization: `Bearer ${SECRET}x` }, SECRET), false);
  assert.equal(isCronAuthorized({ authorization: SECRET }, SECRET), false); // sans « Bearer »
  assert.equal(isCronAuthorized({ authorization: "Bearer " }, undefined), false);
  assert.equal(isCronAuthorized({ authorization: "Bearer court" }, "court"), false);
  assert.equal(isCronAuthorized({ authorization: "Bearer " }, ""), false);
});

test("A13 · cron : accepté avec le bon secret (en-tête Vercel ou x-cron-secret)", () => {
  assert.equal(isCronAuthorized({ authorization: `Bearer ${SECRET}` }, SECRET), true);
  assert.equal(isCronAuthorized({ cronSecret: SECRET }, SECRET), true);
});

/* ── E-mail d'alerte ──────────────────────────────────────────────────────── */

test("A14 · e-mail d'alerte : titres échappés, 5 au plus, lien vers la recherche", () => {
  const e = buildEmail(
    { kind: "alerte-recherche", alertLabel: "Vente · Neuchâtel", titles: ["<b>Villa</b>", "B", "C", "D", "E", "F"], total: 7, query: "tx=vente&ville=Neuch%C3%A2tel" },
    "https://e-dome.example/",
  );
  assert.match(e.subject, /^7 nouveaux biens · Vente · Neuchâtel$/);
  assert.ok(e.html.includes("&lt;b&gt;Villa&lt;/b&gt;") && !e.html.includes("<b>Villa</b>"));
  assert.ok(!e.text.includes("· F"));
  assert.ok(e.text.includes("et 2 autres."));
  assert.ok(e.text.includes("https://e-dome.example/explorer?tx=vente&ville=Neuch%C3%A2tel"));
});

test("A15 · e-mail d'alerte : une requête suspecte ne passe pas dans le lien", () => {
  const e = buildEmail({ kind: "alerte-recherche", alertLabel: "X", titles: ["Studio"], total: 1, query: "\"><script>alert(1)</script>" }, "https://e-dome.example");
  assert.equal(e.subject, "Nouveau bien · X");
  assert.ok(e.text.includes("https://e-dome.example/explorer\n") || e.text.includes("https://e-dome.example/explorer\r\n"));
  assert.ok(!e.html.includes("<script>"));
});
