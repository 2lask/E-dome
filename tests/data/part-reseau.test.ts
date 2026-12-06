import assert from "node:assert/strict";
import { test } from "node:test";

import {
  RANK_SHARES, TIERS, POOL_RATE, openPlaces, computeScores, revenueOfMonth, distribute, nextStep,
  amountForRank, monthKey, shiftMonth, monthStart, publicName, type MemberScore, type ScoreSettlement,
} from "@/lib/part-reseau";

const near = (a: number, b: number, eps = 1e-9) => assert.ok(Math.abs(a - b) < eps, `${a} ≉ ${b}`);
const sum = (xs: readonly number[], from = 0, to = xs.length) => xs.slice(from, to).reduce((t, x) => t + x, 0);

test("PR1 · la table respecte EXACTEMENT les paliers du fondateur", () => {
  assert.equal(RANK_SHARES.length, 1000);
  near(sum(RANK_SHARES), 1, 1e-9);
  for (const t of TIERS) near(sum(RANK_SHARES, t.from - 1, t.to), t.share, 1e-9);
  assert.equal(POOL_RATE, 0.2);
});

test("PR2 · chaque place gagnée rapporte : strictement décroissante, sans saut brutal", () => {
  for (let i = 1; i < RANK_SHARES.length; i++) assert.ok(RANK_SHARES[i] < RANK_SHARES[i - 1], `rang ${i + 1}`);
  // Aux frontières de paliers, au plus ×1,2 (la table d'origine sautait ×9,6 et ×8).
  for (const r of [10, 100]) assert.ok(RANK_SHARES[r - 1] / RANK_SHARES[r] < 1.2, `frontière ${r}`);
  // Passer de 54e à 12e rapporte nettement plus (ex aequo dans la table d'origine).
  assert.ok(RANK_SHARES[11] / RANK_SHARES[53] > 5);
});

test("PR3 · places ouvertes selon la cagnotte", () => {
  assert.equal(openPlaces(0), 100);
  assert.equal(openPlaces(4999), 100);
  assert.equal(openPlaces(5000), 250);
  assert.equal(openPlaces(20000), 1000);
});

const S = (payer: string, payee: string, fee: number, at: string, kind = "introduction"): ScoreSettlement =>
  ({ payerId: payer, payeeId: payee, feeChf: fee, sourceKind: kind, confirmedAt: at });

test("PR4 · score : apporteur 100 %, vendeur 50 %, bonus de vente, mois pondérés 50/30/20", () => {
  const list = [
    S("v1", "a1", 1000, "2026-12-10T10:00:00Z"), // mois en cours, poids 0,5
    S("v1", "a1", 1000, "2026-11-10T10:00:00Z"), // mois -1, poids 0,3
    S("v2", "a2", 100, "2026-10-10T10:00:00Z", "vente"), // mois -2, poids 0,2, bonus
    S("v3", "a3", 500, "2026-09-10T10:00:00Z"), // hors fenêtre de points, dans le plafond
    S("x", "x", 9999, "2026-12-01T10:00:00Z"), // auto-apport : ignoré
  ];
  const by = Object.fromEntries(computeScores(list, "2026-12").map((m) => [m.userId, m]));
  near(by.a1.points, 0.5 * 1000 + 0.3 * 1000);
  near(by.v1.points, 0.5 * 500 + 0.3 * 500);
  // Bonus limité aux points de l'affaire (100 et 50), puis entier sur une grosse vente.
  near(by.a2.points, 0.2 * (100 + 100));
  near(by.v2.points, 0.2 * (50 + 50));
  const big = computeScores([S("v", "a", 1680, "2026-12-10T10:00:00Z", "vente")], "2026-12");
  near(big.find((m) => m.userId === "a")!.points, 0.5 * (1680 + 200));
  near(big.find((m) => m.userId === "v")!.points, 0.5 * (840 + 100));
  assert.equal(by.a3.points, 0);
  near(by.a3.ownFees12m + by.v3.ownFees12m, 500, 0.011); // le plafond se partage
  near(by.a1.ownFees12m, (2000 * 2) / 3, 0.011);
  assert.equal(by.x, undefined);
  assert.equal(revenueOfMonth(list, "2026-12"), 1000 + 9999);
});

const M = (id: string, points: number, fees = 1e9): MemberScore => ({ userId: id, points, ownFees12m: fees, feesThisMonth: 0 });

test("PR5 · répartition : 1er reçoit le plus, total ≤ cagnotte, reste reporté", () => {
  const d = distribute(1000, [M("a", 900), M("b", 500), M("c", 100), M("d", 50)]);
  assert.equal(d.places, 4);
  const [a, b, c, dd] = d.allocations;
  assert.ok(a.amountChf > b.amountChf && b.amountChf > c.amountChf && c.amountChf > dd.amountChf);
  const paid = d.allocations.reduce((t, x) => t + x.amountChf, 0);
  near(paid + d.carryOverChf, 1000, 1e-6);
  for (const x of d.allocations) near(Math.round(x.amountChf * 20), x.amountChf * 20, 1e-6); // 5 centimes
});

test("PR6 · ex aequo : même rang, même montant", () => {
  const d = distribute(1000, [M("a", 100), M("b", 100), M("c", 10)]);
  assert.equal(d.allocations[0].rank, 1);
  assert.equal(d.allocations[1].rank, 1);
  assert.equal(d.allocations[0].amountChf, d.allocations[1].amountChf);
  assert.equal(d.allocations[2].rank, 3);
});

test("PR7 · plafond anti-triche : jamais plus que son propre apport, surplus aux suivants", () => {
  // « a » est 1er mais n'a rapporté que 50 CHF : il touche 50, le reste descend.
  const d = distribute(1000, [M("a", 900, 50), M("b", 500), M("c", 100)]);
  const by = Object.fromEntries(d.allocations.map((x) => [x.userId, x]));
  assert.equal(by.a.amountChf, 50);
  assert.equal(by.a.capped, true);
  near(by.b.amountChf + by.c.amountChf + 50 + d.carryOverChf, 1000, 1e-6);
  // Tout le monde plafonné : le surplus est reporté, jamais inventé.
  const all = distribute(1000, [M("a", 9, 10), M("b", 5, 10)]);
  near(all.allocations.reduce((t, x) => t + x.amountChf, 0), 20, 1e-6);
  near(all.carryOverChf, 980, 1e-6);
  // Le déjà-touché sur 11 mois réduit le plafond.
  const again = distribute(1000, [M("a", 9, 100), M("b", 5)], { a: 80 });
  assert.equal(again.allocations[0].amountChf, 20);
});

test("PR8 · le jeu : ce qu'il faut pour monter", () => {
  const d = distribute(1000, [M("a", 900), M("b", 500), M("c", 100)]);
  assert.equal(nextStep(d, "a"), null);
  const n = nextStep(d, "c")!;
  assert.equal(n.targetRank, 2);
  assert.equal(n.pointsNeeded, 401);
  assert.ok(n.amountAtTarget > d.allocations[2].amountChf);
  assert.equal(amountForRank(10000, 1) > amountForRank(10000, 2), true);
  assert.equal(amountForRank(1000, 101), 0); // place pas encore ouverte
});

test("PR9 · mois civils à Zurich", () => {
  assert.equal(monthKey(new Date("2026-12-31T23:30:00Z")), "2027-01"); // 00:30 à Zurich
  assert.equal(monthKey(new Date("2026-12-31T22:30:00Z")), "2026-12");
  assert.equal(shiftMonth("2026-01", -1), "2025-12");
  assert.equal(shiftMonth("2026-12", 1), "2027-01");
  assert.equal(monthStart("2027-01").toISOString(), "2026-12-31T23:00:00.000Z");
  assert.equal(monthStart("2026-07").toISOString(), "2026-06-30T22:00:00.000Z");
});

test("PR10 · nom public : jamais le nom complet", () => {
  assert.equal(publicName("Léa", "Martin"), "Léa M.");
  assert.equal(publicName("", ""), "Membre");
  assert.equal(publicName("Léa", null), "Léa");
});
