import "./no-network.mjs";
import { test } from "node:test";
import assert from "node:assert/strict";
import { createRng } from "../core/rng.mjs";
import { normalizePath, normalizeMessage } from "../core/paths.mjs";
import { generatePopulation } from "../personas/generate.mjs";
import { initState, chooseAction, shouldAbandon, addFrustration, spendPatience, stateFingerprint, recordFingerprint, updateProgress, readingDelay } from "../policies/decide.mjs";
import { goalSuccess, progression } from "../policies/goals.mjs";
import { isForbiddenButton, isSkippedField, valueFor } from "../policies/forms.mjs";

const persona = generatePopulation({ seed: 3, count: 20 }).personas.find((p) => p.role === "acheteur");
const cands = [
  { idx: 0, kind: "link", name: "Explorer", href: "/explorer", region: "nav" },
  { idx: 1, kind: "link", name: "Gagner", href: "/apporteurs", region: "nav" },
  { idx: 2, kind: "link", name: "Tarifs", href: "/tarifs", region: "footer" },
  { idx: 3, kind: "button", name: "Rechercher… ⌘K", region: "nav" },
];

test("décision reproductible avec la même graine", () => {
  const run = (seed) => {
    const rng = createRng(seed);
    const s = initState(persona);
    s.visited.add("/");
    return Array.from({ length: 10 }, () => chooseAction(cands, s, persona, persona.goals, rng).choice.idx);
  };
  assert.deepEqual(run(11), run(11));
});

test("la pertinence oriente l'exploitation vers l'objectif", () => {
  const p = { ...persona, curiosite: 0, aisance: 1, habitudes: [] };
  const s = initState(p);
  s.visited.add("/");
  const rng = createRng(1);
  const picks = Array.from({ length: 200 }, () => chooseAction(cands, s, p, ["trouver_bien"], rng).choice.name);
  assert.ok(picks.filter((n) => n === "Explorer").length > 150);
  const d = chooseAction(cands, s, p, ["trouver_bien"], rng);
  assert.equal(d.top3[0].name, "Explorer");
  assert.equal(d.epsilon, 0.05);
});

test("abandon : frustration, patience, boucle, absence de progrès", () => {
  const s = initState(persona);
  assert.equal(shouldAbandon(s), null);
  while (s.frustration <= s.frustrationThreshold) addFrustration(s, persona, "page_error");
  assert.equal(shouldAbandon(s), "frustration");
  const s2 = initState(persona);
  while (s2.patienceLeft > 0) spendPatience(s2, persona, { slow: true });
  assert.equal(shouldAbandon(s2), "patience");
  const s3 = initState(persona);
  const fp = stateFingerprint("http://localhost:3002/explorer/3770d811-33ca-4abe-967c-87aecd4b78c1?x=1", ["b", "a"]);
  assert.equal(fp, stateFingerprint("http://localhost:3002/explorer/00000000-0000-0000-0000-000000000000", ["a", "b"]));
  recordFingerprint(s3, fp); recordFingerprint(s3, fp);
  assert.equal(shouldAbandon(s3, { loopCount: recordFingerprint(s3, fp) }), "boucle");
  const s4 = initState(persona);
  for (let i = 0; i < 40; i++) updateProgress(s4, ["decouvrir"]);
  assert.equal(shouldAbandon(s4), "sans_progres");
});

test("objectifs : oracle dans l'état visité", () => {
  const s = initState(persona);
  ["/", "/explorer"].forEach((p) => s.visited.add(p));
  assert.equal(goalSuccess("trouver_bien", s), false);
  s.flags.searched = true;
  s.visited.add("/explorer/[id]");
  assert.equal(goalSuccess("trouver_bien", s), true);
  assert.ok(progression(["trouver_bien", "decouvrir"], s) < 1);
});

test("formulaires : jamais de soumission ni de mot de passe", () => {
  assert.equal(isForbiddenButton({ name: "Envoyer au propriétaire" }), true);
  assert.equal(isForbiddenButton({ name: "Créer mon compte" }), true);
  assert.equal(isForbiddenButton({ name: "Filtrer", submit: true }), true);
  assert.equal(isForbiddenButton({ name: "Avec commission" }), false);
  assert.equal(isSkippedField({ name: "Mot de passe", type: "password" }), true);
  const rng = createRng(2);
  assert.match(valueFor({ name: "Votre e-mail", type: "email" }, { ...persona, aisance: 0.9 }, rng), /@example\.com$/);
  assert.ok(readingDelay(5000, persona, 0.3) > 0);
});

test("normalisation des chemins et messages", () => {
  assert.equal(normalizePath("http://localhost:3002/explorer/3770d811-33ca-4abe-967c-87aecd4b78c1?ref=x#y"), "/explorer/[id]");
  assert.equal(normalizePath("/formations/12/lecon/3"), "/formations/[n]/lecon/[n]");
  assert.equal(normalizePath("/tarifs/"), "/tarifs");
  assert.equal(normalizeMessage("Erreur 500 à http://localhost:3002/explorer/3770d811-33ca-4abe-967c-87aecd4b78c1"), "Erreur [n] à <localhost:[n]/explorer/[id]>");
});
