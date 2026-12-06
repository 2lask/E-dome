import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { planDeletion, type AccountFacts } from "@/lib/account-deletion";
import { stripHouseNumber } from "@/lib/geo";

const F: AccountFacts = { isAdmin: false, openSettlements: 0, openInvoices: 0, openApportLeads: 0, settledDeals: 0, payouts: 0 };

test("CP1 · compte sans engagement : supprimé entièrement", () => assert.deepEqual(planDeletion(F), { mode: "supprimer" }));

test("CP2 · une commission réglée concerne aussi l'autre partie : anonymisé", () => {
  assert.equal(planDeletion({ ...F, settledDeals: 1 }).mode, "anonymiser");
  assert.equal(planDeletion({ ...F, payouts: 2 }).mode, "anonymiser");
});

test("CP3 · bloqué tant qu'une somme ou un contact apporté est en cours, avec le lien pour agir", () => {
  for (const [k, href] of [["openSettlements", "/reglements"], ["openInvoices", "/factures"], ["openApportLeads", "/demandes"]] as const) {
    const p = planDeletion({ ...F, settledDeals: 3, [k]: 2 });
    assert.equal(p.mode, "bloque");
    assert.equal(p.mode === "bloque" && p.reasons[0].href, href);
  }
  assert.equal(planDeletion({ ...F, isAdmin: true }).mode, "bloque");
});

test("CP4 · le numéro de rue n'est jamais enregistré", () => {
  assert.equal(stripHouseNumber("Rue du Seyon 10b, 2000 Neuchâtel"), "Rue du Seyon");
  const src = readFileSync("src/lib/supabase/property-actions.ts", "utf8");
  assert.equal((src.match(/address: stripHouseNumber\(/g) ?? []).length, 2);
  assert.ok(!/address: input\.address/.test(src));
});

test("CP5 · la fonction qui crée une facture n'est pas appelable par l'API", () => {
  const sql = readFileSync("supabase/migrations/019_factures.sql", "utf8");
  assert.match(sql, /revoke all on function public\.edome_invoice_for\(public\.settlements\) from public, anon, authenticated/);
});
