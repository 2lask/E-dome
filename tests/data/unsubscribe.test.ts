import assert from "node:assert/strict";
import { test } from "node:test";
import { alertToken, verifyAlertToken } from "@/lib/unsubscribe";
import { buildEmail } from "@/lib/email/templates";

const ID = "11111111-2222-4333-8444-555555555555";
const ENV = { SUPABASE_SERVICE_ROLE_KEY: "cle-de-service-de-test" };

test("U1 · jeton signé : propre à une alerte, refusé ailleurs, absent sans clé", () => {
  const t = alertToken(ID, ENV)!;
  assert.ok(t && t.length === 32);
  assert.equal(verifyAlertToken(ID, t, ENV), true);
  assert.equal(verifyAlertToken("11111111-2222-4333-8444-555555555556", t, ENV), false);
  assert.equal(verifyAlertToken(ID, t.slice(0, -1) + (t.endsWith("A") ? "B" : "A"), ENV), false);
  assert.equal(alertToken(ID, {}), null);
  assert.notEqual(alertToken(ID, { EDOME_UNSUBSCRIBE_SECRET: "un-secret-tres-long-xyz" }), t);
});

test("U2 · e-mail d'alerte : List-Unsubscribe en un clic (RFC 8058)", () => {
  const t = alertToken(ID, ENV)!;
  const e = buildEmail({ kind: "alerte-recherche", alertLabel: "Vente · Neuchâtel", titles: ["Villa"], total: 1, query: "tx=vente", alertId: ID, unsubToken: t }, "https://e-dome.example");
  assert.equal(e.headers?.["List-Unsubscribe"], `<https://e-dome.example/api/desabonnement?a=${ID}&t=${t}>`);
  assert.equal(e.headers?.["List-Unsubscribe-Post"], "List-Unsubscribe=One-Click");
  const plain = buildEmail({ kind: "alerte-recherche", alertLabel: "x", titles: [], total: 1, query: "" }, "https://e-dome.example");
  assert.equal(plain.headers?.["List-Unsubscribe-Post"], undefined);
});
