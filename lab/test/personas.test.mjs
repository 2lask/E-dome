import "./no-network.mjs";
import { test } from "node:test";
import assert from "node:assert/strict";
import { createRng, hashJson } from "../core/rng.mjs";
import { generatePopulation, quotas } from "../personas/generate.mjs";
import { ROLES } from "../personas/dimensions.mjs";
import { NOMS } from "../personas/data-ch.mjs";

test("PRNG reproductible et borné", () => {
  const a = createRng(42), b = createRng(42), c = createRng(43);
  const sa = Array.from({ length: 50 }, () => a.next());
  assert.deepEqual(sa, Array.from({ length: 50 }, () => b.next()));
  assert.notDeepEqual(sa, Array.from({ length: 50 }, () => c.next()));
  assert.ok(sa.every((x) => x >= 0 && x < 1));
  const r = createRng(7);
  const betas = Array.from({ length: 4000 }, () => r.betaMean(0.3, 8));
  const m = betas.reduce((s, x) => s + x, 0) / betas.length;
  assert.ok(Math.abs(m - 0.3) < 0.02, `moyenne bêta ${m}`);
  assert.equal(createRng(1).fork("x").next(), createRng(1).fork("x").next());
});

test("même graine → même population (empreinte identique)", () => {
  const p1 = generatePopulation({ seed: 42, count: 50, campaign: "a" });
  const p2 = generatePopulation({ seed: 42, count: 50, campaign: "b" });
  assert.equal(p1.fingerprint, p2.fingerprint);
  assert.deepEqual(p1.personas.map(({ email, ...x }) => x), p2.personas.map(({ email, ...x }) => x));
  const p3 = generatePopulation({ seed: 43, count: 50, campaign: "a" });
  assert.notEqual(p1.fingerprint, p3.fingerprint);
  assert.equal(hashJson({ a: 1 }), hashJson({ a: 1 }));
});

test("quotas de rôles exacts", () => {
  const q = quotas(12, ROLES);
  assert.equal(q.reduce((s, [, n]) => s + n, 0), 12);
  const pop = generatePopulation({ seed: 1, count: 1000 });
  const counts = Object.fromEntries(ROLES.map(([r]) => [r, 0]));
  for (const p of pop.personas) counts[p.role]++;
  for (const [r, w] of ROLES) assert.ok(Math.abs(counts[r] - w * 1000) <= 1, `${r}: ${counts[r]}`);
});

test("dimensions bornées, corrélations et archétypes extrêmes", () => {
  const { personas } = generatePopulation({ seed: 9, count: 1000 });
  for (const p of personas) {
    for (const k of ["aisance", "patience", "tolerance", "mefiance", "curiosite", "litteratie"]) assert.ok(p[k] >= 0 && p[k] <= 1, `${k}=${p[k]}`);
    assert.ok(p.age >= 18 && p.age <= 84);
    assert.ok(["mobile", "bureau", "tablette"].includes(p.device));
    assert.ok(p.goals.length >= 1);
  }
  const young = personas.filter((p) => p.age < 35 && !p.extreme);
  const old = personas.filter((p) => p.age >= 60 && !p.extreme);
  const avg = (a, k) => a.reduce((s, p) => s + p[k], 0) / a.length;
  assert.ok(avg(young, "aisance") > avg(old, "aisance") + 0.15, "l'aisance baisse avec l'âge");
  const mob = (a) => a.filter((p) => p.device === "mobile").length / a.length;
  assert.ok(mob(young) > 0.6 && mob(old) < 0.4, "le mobile domine sous 35 ans");
  const ext = personas.filter((p) => p.extreme).length / personas.length;
  assert.ok(ext >= 0.05 && ext <= 0.1, `part d'extrêmes ${ext}`);
});

test("personas fictifs : example.com, téléphone fictif, fr-CH, Suisse romande", () => {
  const { personas } = generatePopulation({ seed: 5, count: 200, campaign: "20261202-120000" });
  for (const p of personas) {
    assert.match(p.email, /^lab-20261202-120000-\d+@example\.com$/);
    assert.match(p.telephone, /^\+41 00 000 \d\d \d\d$/);
    assert.equal(p.langue, "fr-CH");
    assert.ok(["VD", "GE", "FR", "VS", "NE", "JU", "BE"].includes(p.canton));
    assert.ok(NOMS.includes(p.nom));
  }
});
