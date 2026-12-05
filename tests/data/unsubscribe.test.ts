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

test("U3 · rattacher une demande : jeton propre à la demande et à l'usage", async () => {
  const { claimToken, verifyClaimToken, verifyAlertToken } = await import("@/lib/unsubscribe");
  const t = claimToken(ID, ENV)!;
  assert.equal(verifyClaimToken(ID, t, ENV), true);
  assert.equal(verifyAlertToken(ID, t, ENV), false); // un jeton d'alerte ne rattache rien, et inversement
  const e = buildEmail({ kind: "demande-envoyee", propertyTitle: "Villa", inquiryId: ID, claimToken: t }, "https://e-dome.example");
  assert.ok(e.text.includes(`https://e-dome.example/api/demandes/rattacher?i=${ID}&t=${t}`));
  const bad = buildEmail({ kind: "demande-envoyee", propertyTitle: "Villa", inquiryId: "x", claimToken: "<script>" }, "https://e-dome.example");
  assert.ok(bad.text.includes("/auth/inscription") && !bad.text.includes("<script>"));
});
