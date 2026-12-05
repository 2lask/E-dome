import assert from "node:assert/strict";
import { test } from "node:test";

import {
  creditorReference, isValidCreditorReference, formatReference, isQrIban, qrBillPayload, qrBillSvg, QrBillError,
} from "@/lib/qr-bill";
import { encodeQr } from "@/lib/qr";

const CREDITOR = { name: "E-Dome Sàrl", street: "Rue du Lac", buildingNumber: "1", postalCode: "2000", town: "Neuchâtel", country: "CH" };
const IBAN = "CH93 0076 2011 6238 5295 7"; // IBAN ordinaire (exemple de la norme IBAN)

test("QB1 · référence ISO 11649 : exemple officiel RF18 5390 0754 7034", () => {
  assert.equal(creditorReference("539007547034"), "RF18539007547034");
  assert.equal(isValidCreditorReference("RF18 5390 0754 7034"), true);
  assert.equal(isValidCreditorReference("RF19539007547034"), false);
  assert.equal(formatReference("RF18539007547034"), "RF18 5390 0754 7034");
  for (const body of ["ED2026000123", "A", "ZZZZ9999ZZZZ9999ZZZZ9"]) assert.equal(isValidCreditorReference(creditorReference(body)), true);
  assert.throws(() => creditorReference(""));
  assert.throws(() => creditorReference("X".repeat(22)));
});

test("QB2 · QR-IBAN détecté (IID 30000–31999)", () => {
  assert.equal(isQrIban("CH44 3199 9123 0008 8901 2"), true);
  assert.equal(isQrIban(IBAN), false);
});

test("QB3 · contenu du code : 31 lignes, ordre de la norme 0200", () => {
  const p = qrBillPayload({ iban: IBAN, creditor: CREDITOR, amount: 1680, currency: "CHF", reference: creditorReference("ED2026000001"), message: "Facture ED-2026-000001 · part E-Dome" });
  const l = p.split("\n");
  assert.equal(l.length, 31);
  assert.deepEqual(l.slice(0, 4), ["SPC", "0200", "1", "CH9300762011623852957"]);
  assert.deepEqual(l.slice(4, 11), ["S", "E-Dome Sàrl", "Rue du Lac", "1", "2000", "Neuchâtel", "CH"]);
  assert.deepEqual(l.slice(11, 18), ["", "", "", "", "", "", ""]); // créancier final
  assert.deepEqual(l.slice(18, 20), ["1680.00", "CHF"]);
  assert.deepEqual(l.slice(20, 27), ["", "", "", "", "", "", ""]); // débiteur inconnu
  assert.equal(l[27], "SCOR");
  assert.equal(isValidCreditorReference(l[28]), true);
  assert.equal(l[30], "EPD");
});

test("QB4 · refus : QR-IBAN avec SCOR, IBAN étranger, montant nul, adresse incomplète", () => {
  const ok = { iban: IBAN, creditor: CREDITOR, amount: 10, currency: "CHF" as const, reference: creditorReference("1") };
  assert.throws(() => qrBillPayload({ ...ok, iban: "CH44 3199 9123 0008 8901 2" }), QrBillError);
  assert.throws(() => qrBillPayload({ ...ok, iban: "DE89 3704 0044 0532 0130 00" }), QrBillError);
  assert.throws(() => qrBillPayload({ ...ok, amount: 0 }), QrBillError);
  assert.throws(() => qrBillPayload({ ...ok, creditor: { ...CREDITOR, town: "" } }), QrBillError);
  assert.throws(() => qrBillPayload({ ...ok, reference: "RF00123" }), QrBillError);
});

test("QB5 · le code tient dans l'encodeur (niveau M) avec débiteur complet, croix suisse dessinée", () => {
  const p = qrBillPayload({
    iban: IBAN, creditor: CREDITOR, amount: 999999.95, currency: "CHF",
    debtor: { name: "Jean-Philippe Würgler-Délèze", street: "Avenue de la Gare", buildingNumber: "12b", postalCode: "2300", town: "La Chaux-de-Fonds", country: "CH" },
    reference: creditorReference("ED2026999999"), message: "Facture ED-2026-999999 · part E-Dome sur une commission d'apport",
  });
  const m = encodeQr(p);
  assert.ok(m.length >= 21);
  const svg = qrBillSvg(p);
  assert.match(svg, /^<svg /);
  assert.ok((svg.match(/<rect /g) ?? []).length === 5); // fond + croix (4)
});
