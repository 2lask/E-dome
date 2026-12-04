// Niveau 0 : déterminisme, conservation, plafonds, lecture des scénarios, journal.
import "./no-network.mjs";
import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, rmSync, writeFileSync, mkdirSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { loadConfig } from "../core/env.mjs";
import { createJournal, validateEvent } from "../core/journal.mjs";
import { simulate, buildTransitions, STAGES } from "../sim/engine.mjs";
import { loadScenarios, resolveScenario, readScenarioFiles, applyParams, ScenarioError } from "../sim/scenarios.mjs";
import { defaultParams, PARAMS } from "../sim/model/assumptions.mjs";
import { compareFunnels, funnelOf, level1Record, legacyBlocked } from "../sim/calibration.mjs";
import { PAGES, FEATURES, wallKind } from "../sim/model/site.mjs";
import { renderSimReport } from "../sim/report.mjs";

const cfg = loadConfig();
const scenarios = loadScenarios();
const byId = Object.fromEntries(scenarios.map((s) => [s.id, s]));
const calibration = JSON.parse(readFileSync(new URL("../sim/calibration.json", import.meta.url), "utf8"));
const run = (id, opts = {}) => simulate(opts.scenario ?? byId[id], { agents: 1500, seed: 42, calibration, limits: cfg.limits, ...opts });

test("scénarios : les 5 scénarios comparés et le scénario d'étalonnage sont lus et résolus", () => {
  const compared = scenarios.filter((s) => s.comparer).map((s) => s.id);
  assert.deepEqual(compared, ["aujourdhui", "lancement-pret", "lancement-ambassadeurs", "marche-vide-sans-alertes", "marche-vide-avec-alertes"]);
  const today = byId.aujourdhui.params;
  assert.equal(today.confirmationEmail, "bloquante");
  assert.deepEqual(today.annonces, { NE: { vente: 1 } });
  assert.ok(Object.values(today.migrations).every((v) => v === false));
  const amb = byId["lancement-ambassadeurs"].params;
  assert.equal(amb.ambassadeurs, 25);
  assert.equal(amb.confirmationEmail, "non_bloquante", "hérité de lancement-pret");
  assert.ok(Object.values(amb.migrations).every((v) => v === true));
  assert.deepEqual(amb.annonces, { NE: { vente: 15, location: 15 }, VD: { vente: 15, location: 15 } }, "30 annonces par ville sur 2 villes");
  const vide = byId["marche-vide-sans-alertes"].params;
  assert.deepEqual(vide.annonces, { NE: { vente: 1 } }, "annonces remplacées, pas additionnées");
  assert.equal(vide.migrations["015"], false);
  assert.equal(vide.migrations["016"], true, "les autres migrations restent héritées");
  assert.equal(byId["marche-vide-avec-alertes"].params.migrations["015"], true);
  const cal = byId["aujourdhui-lecture-seule"];
  assert.equal(cal.comparer, false);
  assert.equal(cal.params.inscriptionPossible, false);
  assert.ok(byId.aujourdhui.leviers.some((l) => l.id === "confirmation" && l.params.confirmationEmail === "non_bloquante"));
});

test("scénarios : clés inconnues, valeurs invalides et héritage circulaire refusés", () => {
  assert.throws(() => applyParams(defaultParams(), { inconnu: 1 }), ScenarioError);
  const raw = readScenarioFiles();
  assert.throws(() => resolveScenario("x", { ...raw, x: { id: "x", params: { tauxClic: 2 } } }), /probabilité/);
  assert.throws(() => resolveScenario("x", { ...raw, x: { id: "x", params: { annonces: { Neuchatel: { vente: 1 } } } } }), /canton invalide/);
  assert.throws(() => resolveScenario("a", { a: { id: "a", extends: "b" }, b: { id: "b", extends: "a" } }), /circulaire/);
  assert.throws(() => resolveScenario("absent", raw), /inconnu/);
  const dir = mkdtempSync(join(tmpdir(), "lab-sc-"));
  try {
    writeFileSync(join(dir, "z.json"), JSON.stringify({ id: "z", nimporte: 1 }));
    assert.throws(() => readScenarioFiles(dir), /clé inconnue/);
    writeFileSync(join(dir, "z.json"), "{ pas du json");
    assert.throws(() => readScenarioFiles(dir), /JSON invalide/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
  // Chaque paramètre déclare sa source.
  for (const [k, v] of Object.entries(PARAMS)) assert.ok(["mesure", "hypothese", "scenario"].includes(v.source), k);
});

test("déterminisme : même graine et mêmes paramètres → résultat identique ; autre graine → différent", () => {
  const a = run("lancement-ambassadeurs");
  const b = run("lancement-ambassadeurs");
  assert.equal(a.fingerprint, b.fingerprint);
  assert.deepEqual(a.funnel, b.funnel);
  assert.deepEqual(a.kpis, b.kpis);
  const c = run("lancement-ambassadeurs", { seed: 43 });
  assert.notEqual(a.fingerprint, c.fingerprint);
});

test("conservation : aucun agent perdu, chaque session terminée, entonnoirs monotones", () => {
  for (const id of ["aujourdhui", "lancement-ambassadeurs", "marche-vide-avec-alertes", "aujourdhui-lecture-seule"]) {
    const r = run(id);
    const c = r.conservation;
    assert.equal(c.spawned, c.accounted, `${id} : agents comptés`);
    assert.equal(c.spawned, r.totals.organic + r.totals.referred + r.totals.ambassadors);
    assert.equal(r.totals.organic, 1500);
    assert.equal(c.withoutSession, 0, `${id} : tout agent créé (hors ambassadeurs) a joué au moins une session`);
    assert.equal(c.sessionsStarted, c.sessionsEnded, `${id} : sessions ouvertes = fermées`);
    assert.equal(r.funnel.stages.length, STAGES.length);
    assert.equal(r.funnel.stages[0], 1500);
    for (let i = 1; i < STAGES.length; i++) assert.ok(r.funnel.stages[i] <= r.funnel.stages[i - 1], `${id} : entonnoir monotone`);
    assert.equal(Object.values(r.funnel.byRole).reduce((s, f) => s + f.agents, 0), 1500);
    assert.equal(r.kpis.leads, Object.values(r.kpis.leadsBy).reduce((s, x) => s + x, 0));
    assert.equal(r.ambassadors.count, byId[id].params.mimiqueNiveau1 ? 0 : byId[id].params.ambassadeurs);
  }
});

test("plafonds : pas par session, sessions par agent, visiteurs recommandés, agents et jours", () => {
  const r = run("lancement-ambassadeurs");
  assert.ok(r.totals.maxStepsSeen <= cfg.limits.maxStepsPerSession, `pas ${r.totals.maxStepsSeen}`);
  assert.ok(r.totals.maxSessionsSeen <= cfg.limits.sim.maxSessionsParAgent);
  assert.ok(r.caps.referredSpawned <= r.caps.maxReferred);
  // Plafond de visiteurs recommandés très bas : il est respecté et les excédents sont comptés.
  const tight = { ...cfg.limits, sim: { ...cfg.limits.sim, recommandesParAgentMax: 0.005 } };
  const t = simulate(byId["lancement-ambassadeurs"], { agents: 1500, seed: 42, calibration, limits: tight });
  assert.equal(t.caps.maxReferred, 7);
  assert.ok(t.kpis.referredVisitors <= 7);
  assert.ok(t.caps.referredDropped > 0);
  assert.equal(t.conservation.spawned, t.conservation.accounted);
  assert.throws(() => simulate(byId.aujourdhui, { agents: cfg.limits.sim.agents.max + 1, seed: 1, calibration, limits: cfg.limits }), /plafond/);
  const long = simulate({ ...byId.aujourdhui, params: { ...byId.aujourdhui.params, jours: 999 } }, { agents: 200, seed: 1, calibration, limits: cfg.limits });
  assert.equal(long.days, cfg.limits.sim.jours.max);
});

test("frictions : lecture seule sans inscription ; confirmation, migrations et alertes ont l'effet attendu", () => {
  const ro = run("aujourdhui-lecture-seule");
  assert.equal(ro.kpis.signupsFormOk, 0);
  assert.equal(ro.kpis.leads, 0);
  assert.equal(ro.kpis.referredVisitors, 0);
  assert.equal(ro.funnel.stages[3], 0, "personne ne passe l'inscription en lecture seule");
  const today = run("aujourdhui");
  assert.equal(today.kpis.alerts, 0, "migration 015 absente : aucune alerte");
  assert.equal(today.kpis.favorites, 0);
  assert.equal(today.features.prevenez_moi.available, false);
  assert.ok(today.kpis.confirmationsNeverDone > 0, "confirmation bloquante : des inscrits ne confirment jamais");
  const nb = run("aujourdhui", { scenario: { ...byId.aujourdhui, params: byId.aujourdhui.leviers.find((l) => l.id === "confirmation").params } });
  assert.equal(nb.kpis.confirmationsNeverDone, 0);
  assert.ok(nb.kpis.members > today.kpis.members, "non bloquante : plus de comptes actifs");
  const alerts = run("marche-vide-avec-alertes");
  assert.ok(alerts.kpis.alerts > 0 && alerts.kpis.alertsOnEmpty > 0);
  assert.equal(run("marche-vide-sans-alertes").kpis.alerts, 0);
  const amb = run("lancement-ambassadeurs");
  assert.ok(amb.ambassadors.links === 25);
  assert.ok(amb.kpis.leadsBy.apporteur >= 0 && amb.kpis.shares > run("lancement-pret").kpis.shares);
  // Capping d'e-mails : aucun e-mail au-delà du plafond.
  const capped = run("aujourdhui", { scenario: { ...byId.aujourdhui, params: { ...byId.aujourdhui.params, plafondEmailsParHeure: 0 } } });
  assert.ok(capped.kpis.emailsCapped > 0);
  assert.equal(capped.kpis.signupsConfirmed, 0);
});

test("graphe et transitions : probabilités normalisées, pas de page membre pour un visiteur", () => {
  const T = buildTransitions(calibration, defaultParams(), ["acheteur", "apporteur"]);
  for (const role of ["acheteur", "apporteur", "_global"]) {
    for (const [from, row] of Object.entries(T[role])) {
      const s = row.reduce((x, [, p]) => x + p, 0);
      assert.ok(Math.abs(s - 1) < 1e-9, `${role} ${from} somme ${s}`);
    }
  }
  for (const [p, def] of Object.entries(PAGES)) if (def.access !== "member") for (const l of def.links) assert.notEqual(PAGES[l]?.access, "member", `${p} → ${l}`);
  for (const f of Object.values(FEATURES)) assert.ok(PAGES[f.page], `page de fonction inconnue ${f.page}`);
});

test("étalonnage : comparaison d'entonnoirs et tolérance", () => {
  const rec = (role, result, extra = {}) => ({ role, result, reason: result === "abandon" ? "frustration" : null, endPage: "/", steps: 10, pagesCount: 5, discovered: true, intention: true, wall: false, ...extra });
  const m = { global: funnelOf([rec("acheteur", "success"), rec("acheteur", "abandon")]), byRole: { acheteur: funnelOf([rec("acheteur", "success"), rec("acheteur", "abandon")]) } };
  const simRecs = [rec("acheteur", "success"), rec("acheteur", "success"), rec("acheteur", "abandon")];
  const s = { global: funnelOf(simRecs), byRole: { acheteur: funnelOf(simRecs) } };
  const c = compareFunnels(m, s);
  const succ = c.global.find((r) => r.key === "succes");
  assert.ok(Math.abs(succ.diff - (2 / 3 - 0.5)) < 1e-9);
  assert.equal(succ.ok, false, "+16,7 points : hors tolérance");
  assert.equal(c.global.find((r) => r.key === "decouverte").ok, true);
  assert.ok(typeof calibration.kappa === "number" && calibration.sessions > 0, "calibration.json contient κ et ses sessions");
});

test("journal du niveau 0 : schéma commun, temps simulé, identique d'une exécution à l'autre", () => {
  const dir = mkdtempSync(join(tmpdir(), "lab-sim-"));
  try {
    const write = (name) => {
      const clock = { now: new Date("2026-12-05T00:00:00Z") };
      const j = createJournal(join(dir, name), { campaign: "sim-test", level: 0, buffered: true, clock: () => clock.now });
      simulate(byId["lancement-pret"], { agents: 300, seed: 7, calibration, limits: cfg.limits, journal: j, journalClock: clock });
      j.flush();
      return readFileSync(join(dir, name), "utf8");
    };
    const a = write("a.jsonl");
    const b = write("b.jsonl");
    assert.equal(a, b, "même graine : journal identique, octet pour octet");
    const events = a.trim().split("\n").map((l) => JSON.parse(l));
    assert.ok(events.length > 300);
    events.forEach((e) => assert.deepEqual(validateEvent(e), []));
    assert.ok(events.every((e) => e.level === 0 && e.ts.startsWith("2026-12-")));
    assert.equal(events.filter((e) => e.type === "session_start").length, events.filter((e) => e.type === "session_end").length);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("rapport : HTML autonome, encadré « simulation », hypothèses listées", () => {
  const r = run("aujourdhui");
  const html = renderSimReport({ results: [r], levers: [], calibration: null, calibrationData: calibration, agents: 1500, seed: 42, seconds: 1, scenarios });
  assert.match(html, /Ceci est une SIMULATION, pas une prédiction/);
  assert.match(html, /Paramètres NON mesurés/);
  assert.match(html, /#0d5f58/);
  assert.ok(!/https?:\/\/(?!www\.w3\.org)/.test(html), "aucune ressource réseau");
  mkdirSync(tmpdir(), { recursive: true });
});

test("inscription intégrée : /publier public, boîte sur place, vendeur bloqué (pas abandonné) en lecture seule", () => {
  assert.equal(PAGES["/publier"].access, "public");
  assert.equal(wallKind("/vendre", "publier"), "formulaire");
  assert.equal(wallKind("/publier", "publier"), "dialogue");
  assert.equal(wallKind("/explorer/[id]", "recommander"), "dialogue");
  assert.equal(wallKind("/explorer", "alerte"), "dialogue");
  assert.equal(wallKind("/", "membre"), "page");
  const ro = run("aujourdhui-lecture-seule", { records: true });
  const sellers = ro.records.filter((r) => r.role === "vendeur" || r.role === "bailleur");
  const blocked = sellers.filter((r) => r.result === "blocked");
  assert.ok(blocked.length > 0, "des vendeurs atteignent la boîte au clic sur Publier");
  assert.ok(blocked.every((r) => r.reason === "inscription_au_publier" && r.wall && r.intention));
  assert.ok(ro.records.filter((r) => r.result === "blocked").every((r) => r.role === "vendeur" || r.role === "bailleur"), "seuls les vendeurs et bailleurs publient");
  assert.ok(ro.kpis.signupDialogs > 0);
  assert.equal(ro.kpis.signupsFormOk, 0, "aucune inscription en lecture seule");
  // Avec inscription possible : on publie depuis la boîte, sans passer par /auth/inscription.
  const pret = run("lancement-pret");
  assert.ok(pret.kpis.publications > 0);
});

test("étalonnage : journaux antérieurs, un vendeur arrêté au mur de publication compte « bloqué »", () => {
  const base = { role: "vendeur", result: "abandon", reason: "sans_progres", endPage: "/auth/connexion", steps: 8, pages: new Set(["/", "/vendre", "/auth/connexion"]), flags: { publishAttempt: true, loginWall: true } };
  assert.equal(legacyBlocked(base), true);
  assert.equal(level1Record(base).result, "blocked");
  assert.equal(level1Record({ ...base, endPage: "/publier" }).result, "blocked");
  assert.equal(level1Record({ ...base, reason: "frustration" }).result, "blocked", "au mur de publication, la frustration aussi");
  assert.equal(level1Record({ ...base, flags: { publishAttempt: true, loginWall: false } }).result, "abandon", "mur jamais atteint");
  assert.equal(level1Record({ ...base, role: "curieux" }).result, "abandon", "seuls vendeurs et bailleurs publient");
  assert.equal(level1Record({ ...base, endPage: "/conditions" }).result, "abandon", "parti ailleurs : abandon");
  assert.equal(level1Record({ ...base, flags: { publishAttempt: false } }).result, "abandon");
  const f = funnelOf([level1Record(base), level1Record({ ...base, role: "curieux" })].map((r) => ({ ...r, pagesCount: 3, discovered: true })));
  assert.equal(f.bloque, 0.5);
  assert.equal(f.abandon, 0.5);
});
