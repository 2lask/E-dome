import assert from "node:assert/strict";
import { test } from "node:test";

import {
  INTENT_STORAGE_KEY,
  INTENT_TTL_MS,
  forgetIntent,
  intentReturnPath,
  parseIntent,
  readIntent,
  rememberIntent,
  resolveReplay,
  safeReturnPath,
  serializeIntent,
  stripReplayMarker,
  type AuthIntent,
} from "@/lib/auth-intent";

/* ── Inscription intégrée : l'intention gardée et le chemin de retour ─────── */

const NOW = 1_800_000_000_000;
const ID = "3f6c1a2e-9b7d-4c1e-8a55-0d2b6e4f7a91";

test("chemin de retour : seuls les chemins relatifs du site passent", () => {
  assert.equal(safeReturnPath("/publier"), "/publier");
  assert.equal(safeReturnPath("/explorer?q=Neuch%C3%A2tel&alerte=1"), "/explorer?q=Neuch%C3%A2tel&alerte=1");
  assert.equal(safeReturnPath(`/explorer/${ID}?lien=1#recommander`), `/explorer/${ID}?lien=1#recommander`);
  for (const bad of [
    "https://evil.com",
    "//evil.com",
    "/\\evil.com",
    "\\\\evil.com",
    "@evil.com",
    "javascript:alert(1)",
    "evil.com/publier",
    "/ok\nLocation: https://evil.com",
    "/tab\there",
    "",
    "/" + "a".repeat(2100),
  ]) {
    assert.equal(safeReturnPath(bad), "/", JSON.stringify(bad));
  }
  assert.equal(safeReturnPath(null), "/");
  assert.equal(safeReturnPath(42), "/");
  assert.equal(safeReturnPath("//evil.com", "/explorer"), "/explorer");
});

test("chaque intention a un chemin de retour sûr qui porte son marqueur", () => {
  assert.equal(intentReturnPath({ kind: "lien", propertyId: ID }), `/explorer/${ID}?lien=1#recommander`);
  assert.equal(intentReturnPath({ kind: "publier" }), "/publier?reprendre=1");
  assert.equal(intentReturnPath({ kind: "favori", propertyId: ID, returnTo: "/explorer?q=Lausanne" }), `/explorer?q=Lausanne&favori=${ID}`);
  assert.equal(intentReturnPath({ kind: "alerte", returnTo: "/explorer?type=vente" }), "/explorer?type=vente&alerte=1");
  /* Un chemin de retour hostile retombe sur l'accueil, marqueur compris. */
  assert.equal(intentReturnPath({ kind: "favori", propertyId: ID, returnTo: "//evil.com" }), `/?favori=${ID}`);
  for (const i of [
    { kind: "lien", propertyId: ID },
    { kind: "publier" },
    { kind: "favori", propertyId: ID, returnTo: `/explorer/${ID}` },
    { kind: "alerte", returnTo: "/explorer" },
  ] as AuthIntent[]) {
    const p = intentReturnPath(i);
    assert.equal(safeReturnPath(p), p);
  }
});

test("sérialiser puis relire rend la même intention", () => {
  const all: AuthIntent[] = [
    { kind: "favori", propertyId: ID, returnTo: `/explorer/${ID}` },
    { kind: "alerte", returnTo: "/explorer?q=Sion" },
    { kind: "lien", propertyId: ID },
    { kind: "publier" },
  ];
  for (const i of all) assert.deepEqual(parseIntent(serializeIntent(i, NOW), NOW + 1000), i);
});

test("une intention périmée, illisible ou trafiquée ne se rejoue pas", () => {
  const raw = serializeIntent({ kind: "publier" }, NOW);
  assert.equal(parseIntent(raw, NOW + INTENT_TTL_MS + 1), null);
  assert.equal(parseIntent(raw, NOW - 120_000), null, "horodatage dans le futur");
  assert.equal(parseIntent("{pas du json", NOW), null);
  assert.equal(parseIntent(null, NOW), null);
  assert.equal(parseIntent(JSON.stringify({ v: 2, at: NOW, intent: { kind: "publier" } }), NOW), null);
  assert.equal(parseIntent(JSON.stringify({ v: 1, at: NOW, intent: { kind: "supprimer" } }), NOW), null);
  assert.equal(parseIntent(JSON.stringify({ v: 1, at: NOW, intent: { kind: "lien", propertyId: "../../x" } }), NOW), null);
  /* Un chemin de retour hostile dans le stockage est neutralisé. */
  const evil = JSON.stringify({ v: 1, at: NOW, intent: { kind: "favori", propertyId: ID, returnTo: "https://evil.com" } });
  assert.deepEqual(parseIntent(evil, NOW), { kind: "favori", propertyId: ID, returnTo: "/" });
});

test("rejeu : le marqueur de l'URL prime, sinon l'intention gardée de cette page", () => {
  assert.deepEqual(resolveReplay({ pathname: `/explorer/${ID}`, search: `?favori=${ID}` }, null), { kind: "favori", propertyId: ID, returnTo: `/explorer/${ID}` });
  assert.deepEqual(resolveReplay({ pathname: `/explorer/${ID}`, search: "?lien=1" }, null), { kind: "lien", propertyId: ID });
  assert.deepEqual(resolveReplay({ pathname: "/explorer", search: "?q=Sion&alerte=1" }, null), { kind: "alerte", returnTo: "/explorer?q=Sion&alerte=1" });
  assert.deepEqual(resolveReplay({ pathname: "/publier", search: "?reprendre=1" }, null), { kind: "publier" });
  /* Sans marqueur : l'intention gardée, seulement sur sa page. */
  assert.deepEqual(resolveReplay({ pathname: "/publier", search: "" }, { kind: "publier" }), { kind: "publier" });
  assert.equal(resolveReplay({ pathname: "/explorer", search: "" }, { kind: "publier" }), null);
  assert.equal(resolveReplay({ pathname: `/explorer/${ID}`, search: "" }, { kind: "lien", propertyId: "autre" }), null);
  assert.deepEqual(
    resolveReplay({ pathname: "/explorer", search: "?q=Sion" }, { kind: "alerte", returnTo: "/explorer?q=Sion" }),
    { kind: "alerte", returnTo: "/explorer?q=Sion" },
  );
  /* Rien à rejouer, ou un identifiant de bien invalide. */
  assert.equal(resolveReplay({ pathname: "/", search: "" }, null), null);
  assert.equal(resolveReplay({ pathname: "/explorer", search: "?favori=<script>" }, null), null);
});

test("le marqueur quitte l'URL après le rejeu, les filtres restent", () => {
  assert.equal(stripReplayMarker(`?q=Sion&favori=${ID}`, "favori"), "?q=Sion");
  assert.equal(stripReplayMarker("?alerte=1", "alerte"), "");
  assert.equal(stripReplayMarker("?reprendre=1&mode=location", "publier"), "?mode=location");
  assert.equal(stripReplayMarker("?lien=1", "lien"), "");
});

test("stockage : garder, relire, oublier ; un stockage en panne ne casse rien", () => {
  const mem = new Map<string, string>();
  const store = {
    getItem: (k: string) => mem.get(k) ?? null,
    setItem: (k: string, v: string) => void mem.set(k, v),
    removeItem: (k: string) => void mem.delete(k),
  };
  rememberIntent(store, { kind: "lien", propertyId: ID }, NOW);
  assert.ok(mem.has(INTENT_STORAGE_KEY));
  assert.deepEqual(readIntent(store, NOW + 5), { kind: "lien", propertyId: ID });
  forgetIntent(store);
  assert.equal(readIntent(store, NOW + 5), null);

  const broken = {
    getItem: () => { throw new Error("SecurityError"); },
    setItem: () => { throw new Error("QuotaExceededError"); },
    removeItem: () => { throw new Error("SecurityError"); },
  };
  assert.doesNotThrow(() => rememberIntent(broken, { kind: "publier" }, NOW));
  assert.equal(readIntent(broken, NOW), null);
  assert.doesNotThrow(() => forgetIntent(broken));
  assert.equal(readIntent(null, NOW), null);
});

test("lien d'e-mail : jeton et type contrôlés, retour toujours interne", async () => {
  const { parseEmailLink } = await import("../../src/lib/auth-intent");
  const t = `pkce_${"a1".repeat(20)}`;
  assert.equal(parseEmailLink({ token_hash: t, type: "email", next: "https://e.ch/auth/callback?next=%2Fpublier%3Freprendre%3D1" })?.next, "/publier?reprendre=1");
  assert.equal(parseEmailLink({ token_hash: t, type: "email", next: "/mes-biens" })?.next, "/mes-biens");
  assert.equal(parseEmailLink({ token_hash: t, type: "email", next: "https://pirate.ch/x?next=//pirate.ch" })?.next, "/");
  assert.equal(parseEmailLink({ token_hash: t, type: "recovery", next: "/ailleurs" })?.next, "/auth/nouveau-mot-de-passe");
  assert.equal(parseEmailLink({ token_hash: t, type: "sms" }), null);
  assert.equal(parseEmailLink({ token_hash: "<script>", type: "email" }), null);
  assert.equal(parseEmailLink({ token_hash: [t], type: "email" }), null);
});
