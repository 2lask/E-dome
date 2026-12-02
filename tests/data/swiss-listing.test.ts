import assert from "node:assert/strict";
import { test } from "node:test";

import { npaError, propertySanity, roomsError } from "@/lib/property-sanity";
import {
  ROOM_OPTIONS, chargesLabel, formatFloor, formatLocality, formatRent, formatRooms, isIsoDate, isValidNpa, isValidRooms, parseRooms,
} from "@/lib/swiss-listing";
import {
  DEFAULT_FILTERS, explorerHref, hasActiveFilter, parseExplorerParams, serializeExplorerParams, textPattern,
} from "@/lib/explorer-params";

/* ── Annonces au format suisse (migration 013) et filtres de l'Explorer ────── */

test("CH1 · NPA : 4 chiffres, de 1000 à 9999 ; vide accepté (facultatif)", () => {
  for (const ok of ["1000", "2000", "1003", "9999", "8001"]) assert.equal(isValidNpa(ok), true, ok);
  for (const ko of ["0999", "999", "10000", "20a0", " 2000", "", "2000.0"]) assert.equal(isValidNpa(ko), false, JSON.stringify(ko));
  assert.equal(npaError(""), null);
  assert.equal(npaError("  "), null);
  assert.equal(npaError("2000"), null);
  assert.match(npaError("0999") ?? "", /4 chiffres, de 1000 à 9999/);
  assert.match(npaError("123") ?? "", /4 chiffres/);
  assert.equal(propertySanity({ tx: "vente", price: 900_000, area: 100, bedrooms: 2, bathrooms: 1, postalCode: "123" })?.field, "npa");
  assert.equal(propertySanity({ tx: "vente", price: 900_000, area: 100, bedrooms: 2, bathrooms: 1, postalCode: "2000" }), null);
});

test("CH2 · pièces : 1 à 10, au demi près", () => {
  assert.equal(ROOM_OPTIONS.length, 19);
  assert.deepEqual([ROOM_OPTIONS[0], ROOM_OPTIONS[1], ROOM_OPTIONS.at(-1)], [1, 1.5, 10]);
  for (const ok of [1, 1.5, 3.5, 10]) assert.equal(isValidRooms(ok), true, String(ok));
  for (const ko of [0, 0.5, 3.25, 10.5, 11, Number.NaN]) assert.equal(isValidRooms(ko), false, String(ko));
  assert.equal(parseRooms("3,5"), 3.5);
  assert.equal(parseRooms("3.5"), 3.5);
  assert.equal(parseRooms("4"), 4);
  assert.equal(parseRooms("3,25"), null);
  assert.equal(parseRooms("12"), null);
  assert.equal(parseRooms("abc"), null);
  assert.equal(roomsError(null), null);
  assert.match(roomsError(10.5) ?? "", /de 1 à 10/);
  assert.equal(propertySanity({ tx: "location-lt", price: 1_850, area: 80, bedrooms: 2, bathrooms: 1, rooms: 3.25 })?.field, "rooms");
  assert.equal(propertySanity({ tx: "location-lt", price: 1_850, area: 80, bedrooms: 2, bathrooms: 1, rooms: 3.5, floor: 0, monthlyCharges: 220 }), null);
  assert.equal(propertySanity({ tx: "location-lt", price: 1_850, area: 80, bedrooms: 2, bathrooms: 1, floor: 140 })?.field, "floor");
  assert.equal(propertySanity({ tx: "location-lt", price: 1_850, area: 80, bedrooms: 2, bathrooms: 1, monthlyCharges: 25_000 })?.field, "charges");
  /* Les refus commencent par « Vérifiez » : le formulaire les montre tels quels. */
  for (const msg of [
    propertySanity({ tx: "vente", price: 900_000, area: 100, bedrooms: 2, bathrooms: 1, rooms: 0.5 })?.message,
    propertySanity({ tx: "vente", price: 900_000, area: 100, bedrooms: 2, bathrooms: 1, postalCode: "12" })?.message,
  ]) assert.match(msg ?? "", /^Vérifiez/);
});

test("CH3 · formatage : pièces, localité, étage, loyer et charges", () => {
  assert.equal(formatRooms(3.5), "3,5 pièces");
  assert.equal(formatRooms(4), "4 pièces");
  assert.equal(formatRooms(1), "1 pièce");
  assert.equal(formatRooms(1.5), "1,5 pièce");
  assert.equal(formatLocality("2000", "Neuchâtel"), "2000 Neuchâtel");
  assert.equal(formatLocality(null, "Neuchâtel"), "Neuchâtel");
  assert.equal(formatLocality("abcd", " Lausanne "), "Lausanne");
  assert.equal(formatFloor(0), "Rez-de-chaussée");
  assert.equal(formatFloor(1), "1er étage");
  assert.equal(formatFloor(3), "3e étage");
  assert.equal(formatFloor(-1), "Sous-sol");
  assert.equal(formatRent(1_850, 220), "1'850 CHF + 220 CHF de charges");
  assert.equal(formatRent(1_850, null), "1'850 CHF");
  assert.equal(formatRent(1_850, 0), "1'850 CHF", "charges nulles : rien à ajouter");
  assert.equal(chargesLabel(220), "+ 220 CHF de charges");
  assert.equal(chargesLabel(undefined), null);
  assert.equal(isIsoDate("2027-01-01"), true);
  assert.equal(isIsoDate("2027-02-31"), false);
  assert.equal(isIsoDate("01.01.2027"), false);
});

test("CH4 · filtres d'URL : lecture tolérante, valeurs absurdes ignorées", () => {
  assert.deepEqual(parseExplorerParams({}), DEFAULT_FILTERS);
  const f = parseExplorerParams({ tx: "vente", max: "1000000", tri: "prix-asc" });
  assert.equal(f.tx, "vente");
  assert.equal(f.max, 1_000_000);
  assert.equal(f.tri, "prix-asc");
  assert.equal(f.page, 1);
  assert.equal(parseExplorerParams({ max: "1'250'000" }).max, 1_250_000, "apostrophes suisses tolérées");
  assert.equal(parseExplorerParams({ q: "  Neuchâtel   centre " }).q, "Neuchâtel centre");
  assert.equal(parseExplorerParams({ q: "x".repeat(300) }).q.length, 120);
  assert.equal(parseExplorerParams({ q: ["Lausanne", "Genève"] }).q, "Lausanne", "paramètre répété : le premier");
  assert.equal(parseExplorerParams({ pieces: "3.5" }).pieces, 3.5);
  assert.equal(parseExplorerParams({ pieces: "3,5" }).pieces, 3.5);
  assert.equal(parseExplorerParams({ pieces: "2.25" }).pieces, 0);
  assert.equal(parseExplorerParams({ ch: "3" }).ch, 3);
  assert.equal(parseExplorerParams({ ch: "-2" }).ch, 0);
  assert.equal(parseExplorerParams({ tx: "achat" }).tx, "", "valeur inconnue ignorée");
  assert.equal(parseExplorerParams({ type: "chateau" }).type, "");
  assert.equal(parseExplorerParams({ type: "appartement" }).type, "appartement");
  assert.equal(parseExplorerParams({ tri: "prime" }).tri, "recents");
  assert.equal(parseExplorerParams({ page: "0" }).page, 1);
  assert.equal(parseExplorerParams({ page: "abc" }).page, 1);
  assert.equal(parseExplorerParams({ page: "3" }).page, 3);
  assert.equal(parseExplorerParams({ page: "99999" }).page, 1, "au-delà du plafond : première page");
  assert.equal(parseExplorerParams({ max: "-5" }).max, 0);
  assert.equal(parseExplorerParams({ commission: "1" }).commission, true);
  assert.equal(parseExplorerParams({ prime: "1" }).commission, true, "ancien lien ?prime=1 conservé");
  assert.equal(parseExplorerParams({ statut: "tous" }).tous, true);
  assert.equal(parseExplorerParams(new URLSearchParams("q=Neuch%C3%A2tel&tx=location")).q, "Neuchâtel");
});

test("CH5 · filtres d'URL : écriture canonique et aller-retour", () => {
  assert.equal(serializeExplorerParams(DEFAULT_FILTERS), "");
  assert.equal(explorerHref(DEFAULT_FILTERS), "/explorer");
  assert.equal(explorerHref({ ...DEFAULT_FILTERS, tx: "vente", max: 1_000_000, tri: "prix-asc" }), "/explorer?tx=vente&max=1000000&tri=prix-asc");
  assert.equal(explorerHref({ q: "Neuchâtel" }), "/explorer?q=Neuch%C3%A2tel", "même forme que le menu ⌘K");
  const full = { ...DEFAULT_FILTERS, q: "lac", tx: "location" as const, type: "appartement" as const, max: 2500, ch: 2, pieces: 3.5, commission: true, ville: "Lausanne", tri: "prix-desc" as const, tous: true, page: 2 };
  assert.deepEqual(parseExplorerParams(new URLSearchParams(serializeExplorerParams(full))), full);
  assert.equal(hasActiveFilter(DEFAULT_FILTERS), false);
  assert.equal(hasActiveFilter({ ...DEFAULT_FILTERS, tri: "prix-asc", page: 3 }), false, "le tri et la page ne filtrent pas");
  assert.equal(hasActiveFilter({ ...DEFAULT_FILTERS, pieces: 2 }), true);
});

test("CH6 · texte libre → motif ilike sûr et insensible aux accents", () => {
  assert.equal(textPattern(""), null);
  assert.equal(textPattern("  ,()* "), null, "rien d'utile : aucun filtre");
  assert.equal(textPattern("neuchatel"), "*n___h_t_l*");
  assert.equal(textPattern("Neuchâtel"), "*n___h_t_l*", "avec ou sans accent, même motif");
  assert.equal(textPattern("ge"), "*ge*", "moins de 3 caractères : motif littéral");
  const p = textPattern("a,b)(c*d%e\"f") ?? "";
  assert.doesNotMatch(p.slice(1, -1), /[,()*%"]/, "aucun caractère spécial PostgREST");
  assert.equal(textPattern("L'Abbaye"), "*l__bb___*");
});
