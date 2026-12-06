import test from "node:test";
import assert from "node:assert/strict";
import { POOL_RATE, computeScores, distribute, fraudSignals, monthStart, revenueOfMonth, shiftMonth, type ScoreSettlement } from "@/lib/part-reseau";

/* ── La Part du réseau face à des tricheurs ──────────────────────────────────
   Le vrai moteur, mois après mois, avec une foule honnête et une équipe de
   complices qui se règlent de fausses commissions. Les complices paient
   vraiment la part d'E-Dome (seules les factures payées comptent) : la
   question est de savoir si la cagnotte leur rend davantage.
   Promesse des CGU et de docs/PROPRIETE-COMMUNAUTAIRE.md : jamais. */

const FIRST = "2026-01";
function rng(seed: number) {
  let s = seed >>> 0;
  return () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 2 ** 32);
}

/** Une fausse affaire : qui paie, qui reçoit, quelle part E-Dome, quel mois. */
type Fake = { payer: string; payee: string; fee: number; month: number; kind?: string };

function play(fakes: Fake[], { months = 16, honest = 40, seed = 7 } = {}) {
  const rand = rng(seed);
  const all: ScoreSettlement[] = [];
  const add = (payerId: string, payeeId: string, feeChf: number, m: number, sourceKind = "vente") =>
    all.push({ payerId, payeeId, feeChf, sourceKind, confirmedAt: new Date(monthStart(shiftMonth(FIRST, m)).getTime() + 10 * 86_400_000).toISOString() });
  for (let m = 0; m < months; m++) {
    for (let i = 0; i < honest; i++) if (rand() < 0.35) add(`v${m}-${i}`, `h${i}`, 60 + Math.floor(rand() * 2400), m);
    for (const f of fakes) if (f.month === m) add(f.payer, f.payee, f.fee, m, f.kind);
  }
  const paid: Array<Record<string, number>> = [];
  let carry = 0, poured = 0;
  for (let m = 0; m < months; m++) {
    const key = shiftMonth(FIRST, m);
    const past: Record<string, number> = {};
    for (const p of paid.slice(-11)) for (const [id, a] of Object.entries(p)) past[id] = (past[id] ?? 0) + a;
    const pool = revenueOfMonth(all, key) * POOL_RATE + carry;
    const d = distribute(pool, computeScores(all, key), past);
    paid.push(Object.fromEntries(d.allocations.map((a) => [a.userId, a.amountChf])));
    carry = d.carryOverChf;
    poured += d.allocations.reduce((t, a) => t + a.amountChf, 0);
  }
  const of = (test: (id: string) => boolean) => paid.reduce((t, p) => t + Object.entries(p).reduce((u, [id, a]) => u + (test(id) ? a : 0), 0), 0);
  const revenue = all.reduce((t, s) => t + s.feeChf, 0);
  return { got: of((id) => id.startsWith("x")), cost: fakes.reduce((t, f) => t + f.fee, 0), poured, revenue };
}
const pays = (r: { got: number; cost: number }) => `reçu ${r.got.toFixed(2)} pour ${r.cost.toFixed(2)} payés`;

test("FR1 · deux complices : une fausse vente ne rapporte jamais plus qu'elle ne coûte", () => {
  for (const fee of [6, 60, 300, 1000, 3000, 6000]) {
    const r = play([{ payer: "x1", payee: "x2", fee, month: 3 }]);
    assert.ok(r.got <= r.cost + 0.01, `part de ${fee} CHF : ${pays(r)}`);
  }
});

test("FR2 · fausses ventes chaque mois, à sens unique ou croisées", () => {
  for (const cross of [false, true]) {
    for (const fee of [6, 100, 800, 2500]) {
      const fakes = Array.from({ length: 12 }, (_, m) => (cross && m % 2 ? { payer: "x2", payee: "x1", fee, month: m } : { payer: "x1", payee: "x2", fee, month: m }));
      const r = play(fakes);
      assert.ok(r.got <= r.cost + 0.01, `${cross ? "croisées" : "sens unique"}, ${fee} CHF : ${pays(r)}`);
    }
  }
});

test("FR3 · dix faux comptes en cercle", () => {
  for (const fee of [10, 200, 1500]) {
    const fakes = Array.from({ length: 10 }, (_, i) => ({ payer: `x${i}`, payee: `x${(i + 1) % 10}`, fee, month: 2 + (i % 3) }));
    const r = play(fakes);
    assert.ok(r.got <= r.cost + 0.01, `${fee} CHF : ${pays(r)}`);
  }
});

test("FR4 · 400 stratégies tirées au hasard, aucune n'est rentable", () => {
  const rand = rng(2026);
  let worst = 0;
  for (let n = 0; n < 400; n++) {
    const size = 2 + Math.floor(rand() * 8);
    const fakes: Fake[] = Array.from({ length: 1 + Math.floor(rand() * 25) }, () => {
      const a = Math.floor(rand() * size), b = (a + 1 + Math.floor(rand() * (size - 1))) % size;
      return { payer: `x${a}`, payee: `x${b}`, fee: Math.round(3 * 1000 ** rand()), month: Math.floor(rand() * 14), kind: rand() < 0.7 ? "vente" : "introduction" };
    });
    const r = play(fakes, { seed: n + 1, honest: 3 + Math.floor(rand() * 60) });
    worst = Math.max(worst, r.got / r.cost);
    assert.ok(r.got <= r.cost + 0.01, `stratégie ${n} : ${pays(r)}`);
    assert.ok(r.poured <= r.revenue * POOL_RATE + 0.01, `stratégie ${n} : plus versé que 20 % du revenu`);
  }
  assert.ok(worst <= 1.0001);
});

test("FR5 · une mini-vente fictive n'achète pas la tête du classement", () => {
  const at = new Date(monthStart("2026-05").getTime() + 86_400_000).toISOString();
  const s = computeScores([
    { payerId: "x1", payeeId: "x2", feeChf: 6, sourceKind: "vente", confirmedAt: at }, // commission de 50 CHF
    { payerId: "v", payeeId: "h", feeChf: 120, sourceKind: "introduction", confirmedAt: at }, // 1'000 CHF, contact présenté
  ], "2026-05");
  const pts = (id: string) => s.find((x) => x.userId === id)!.points;
  assert.ok(pts("x2") < pts("h"), `mini-vente ${pts("x2")} points, vrai apport ${pts("h")} points`);
});

test("FR6 · les signaux : mêmes coordonnées, commissions croisées, payeur unique ; rien pour un membre ordinaire", () => {
  const at = (m: string) => new Date(monthStart(m).getTime() + 86_400_000).toISOString();
  const S = (payerId: string, payeeId: string, m = "2026-05"): ScoreSettlement => ({ payerId, payeeId, feeChf: 100, sourceKind: "vente", confirmedAt: at(m) });
  const honest = [S("v1", "h"), S("v2", "h"), S("v3", "h"), S("v1", "h2")];
  assert.deepEqual(fraudSignals(honest, "2026-05", { h: ["CH1"], v1: ["CH2"] }), []);
  const kinds = fraudSignals([...honest, S("a", "b"), S("b", "a"), S("c", "d"), S("c", "d", "2026-04"), S("c", "d", "2026-03")], "2026-05", { a: ["CH9"], b: ["CH9"], d: [""], h: [""] });
  assert.deepEqual(kinds.map((k) => [k.kind, k.members]), [["coordonnees", ["a", "b"]], ["croisees", ["a", "b"]], ["partenaire-unique", ["d", "c"]]]);
});
