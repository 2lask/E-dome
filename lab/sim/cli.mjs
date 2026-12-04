#!/usr/bin/env node
// Niveau 0 — ligne de commande de la simulation (aucun réseau, aucun navigateur).
//   npm run lab:sim -- --scenario lancement-pret --agents 10000 --seed 42
//   npm run lab:sim:compare -- --agents 10000 --seed 42      (tous les scénarios + leviers + rapport)
//   npm run lab:sim:calibrate -- --agents 10000 --seed 42    (étalonnage contre le niveau 1)
// Options : --journal (compare : écrit aussi events.jsonl), --no-journal (run), --list
// Sorties : lab/runs/sim-<horodatage>/ (ignoré par git) : summary.json, rapport.html, events.jsonl
import { mkdirSync, writeFileSync, existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { LAB_DIR, loadConfig } from "../core/env.mjs";
import { parseArgs, campaignId } from "../core/cli.mjs";
import { createJournal } from "../core/journal.mjs";
import { simulate } from "./engine.mjs";
import { loadScenarios } from "./scenarios.mjs";
import { loadLevel1Sessions, buildCalibration, writeCalibration, compareFunnels, simulatedFunnel, measureFunnel } from "./calibration.mjs";
import { renderSimReport } from "./report.mjs";

const SIM_DIR = join(LAB_DIR, "sim");
const CALIBRATION_FILE = join(SIM_DIR, "calibration.json");
const RUNS_DIR = join(LAB_DIR, "runs");
const CALIBRATION_SCENARIO = "aujourdhui-lecture-seule";

/** Étalonnage : fichier versionné, sinon extrait à la volée des journaux du niveau 1. */
export function loadCalibration() {
  if (existsSync(CALIBRATION_FILE)) return JSON.parse(readFileSync(CALIBRATION_FILE, "utf8"));
  const loaded = loadLevel1Sessions(RUNS_DIR);
  if (!loaded.sessions.length) return null;
  return buildCalibration(loaded);
}

function options(args, cfg) {
  const lim = cfg.limits.sim;
  const agents = args.agents !== undefined ? Number(args.agents) : lim.agents.default;
  const seed = args.seed !== undefined ? Number(args.seed) : 42;
  if (!Number.isInteger(agents) || agents < 1) throw new Error("--agents doit être un entier ≥ 1");
  if (agents > lim.agents.max) throw new Error(`--agents ${agents} dépasse le plafond ${lim.agents.max} (lab/config/limits.json)`);
  if (!Number.isInteger(seed)) throw new Error("--seed doit être un entier");
  return { agents, seed };
}

const pctS = (x) => `${(x * 100).toFixed(1).replace(".", ",")} %`;

/**
 * Ajuste κ (intensité de l'orientation vers l'objectif) : grille 0 → 3, pas 0,25,
 * en minimisant la somme des carrés des écarts sur les grandes étapes GLOBALES
 * (les effectifs par rôle du niveau 1 sont trop petits pour servir de cible).
 */
export function fitKappa(calib, sc, cfg, { agents = 4000, seed = 42 } = {}) {
  const grid = [];
  for (let k = 0; k <= 3.0001; k += 0.25) {
    const kappa = Math.round(k * 100) / 100;
    const r = simulate(sc, { agents, seed, calibration: { ...calib, kappa }, limits: cfg.limits, records: true });
    const c = compareFunnels(calib.funnel, simulatedFunnel(r.records));
    const err = c.global.filter((x) => x.major).reduce((s, x) => s + x.diff * x.diff, 0);
    grid.push([kappa, Math.round(err * 10000) / 10000]);
  }
  const best = [...grid].sort((a, b) => a[1] - b[1] || a[0] - b[0])[0];
  return { kappa: best[0], grid, agents, seed, method: "grille 0 → 3 (pas 0,25), moindres carrés sur les grandes étapes globales" };
}

/** Mode calibrate : simulé « aujourd'hui en lecture seule » contre le niveau 1. */
export function runCalibration({ agents, seed, cfg, scenarios, write = false, existing = null }) {
  const loaded = loadLevel1Sessions(RUNS_DIR);
  if (!loaded.sessions.length) return null;
  const sc = scenarios.find((s) => s.id === CALIBRATION_SCENARIO);
  const calib = buildCalibration(loaded);
  // κ est réajusté dès que les sessions ou le modèle (sim/model/site.mjs : MODEL_VERSION) changent.
  const fit = existing?.kappaFit && existing.sessions === calib.sessions && existing.modelVersion === calib.modelVersion ? existing.kappaFit : fitKappa(calib, sc, cfg, { seed });
  calib.kappa = fit.kappa;
  calib.kappaFit = fit;
  if (write) writeCalibration(CALIBRATION_FILE, calib);
  const sim = simulate(sc, { agents, seed, calibration: calib, limits: cfg.limits, records: true });
  const inSample = compareFunnels(calib.funnel, simulatedFunnel(sim.records));
  // Validation croisée : étalonner sur les journées précédentes, comparer avec la dernière.
  const dates = [...new Set(loaded.runs.map((r) => r.run.slice(0, 8)))].sort();
  let holdout = null;
  if (dates.length >= 2) {
    const last = dates[dates.length - 1];
    const fitSet = loadLevel1Sessions(RUNS_DIR, { filter: (r) => r.slice(0, 8) < last });
    const test = loadLevel1Sessions(RUNS_DIR, { filter: (r) => r.slice(0, 8) === last });
    if (fitSet.sessions.length && test.sessions.length) {
      const fitCal = buildCalibration(fitSet);
      fitCal.kappa = fitKappa(fitCal, sc, cfg, { seed, agents: 3000 }).kappa;
      const simH = simulate(sc, { agents, seed, calibration: fitCal, limits: cfg.limits, records: true });
      holdout = { kappa: fitCal.kappa, fitRuns: fitSet.runs.map((r) => r.run), testRuns: test.runs.map((r) => r.run), fitSessions: fitSet.sessions.length, testSessions: test.sessions.length, comparison: compareFunnels(measureFunnel(test.sessions), simulatedFunnel(simH.records)) };
    }
  }
  return {
    kappa: calib.kappa,
    kappaFit: calib.kappaFit,
    level1: { runs: calib.runs, sessions: calib.sessions, distinctPersonas: calib.distinctPersonas, populations: [...new Set(loaded.runs.map((r) => r.populationFingerprint))].length },
    agents,
    seed,
    inSample,
    holdout,
  };
}

function printCalibration(cal) {
  if (!cal) {
    console.log("Étalonnage impossible : aucune campagne de niveau 1 exploitable dans lab/runs/.");
    return;
  }
  console.log(`\nÉtalonnage — niveau 1 : ${cal.level1.sessions} sessions, ${cal.level1.runs.length} campagnes, ${cal.level1.distinctPersonas} personas distincts`);
  const show = (title, c) => {
    console.log(`\n${title}  (tolérance ±${c.tolerance * 100} points / ±${c.tolerance * 100} %)`);
    for (const r of c.global) {
      const m = r.kind === "rate" ? pctS(r.measured) : r.measured.toFixed(2);
      const s = r.kind === "rate" ? pctS(r.simulated) : r.simulated.toFixed(2);
      const d = r.kind === "rate" ? `${r.diff >= 0 ? "+" : ""}${(r.diff * 100).toFixed(1)} pts` : `${r.rel >= 0 ? "+" : ""}${(r.rel * 100).toFixed(1)} %`;
      console.log(`  ${r.ok ? "OK " : "HORS"}  ${r.label.padEnd(62)} N1 ${m.padStart(8)}   N0 ${s.padStart(8)}   écart ${d}`);
    }
    console.log(`  Grandes étapes dans la tolérance : ${c.majorOk}/${c.majorTotal}`);
  };
  show("Dans l'échantillon (étalonné et comparé sur les mêmes sessions)", cal.inSample);
  if (cal.holdout) show(`Hors échantillon (étalonné sur ${cal.holdout.fitSessions} sessions, comparé à ${cal.holdout.testSessions} autres)`, cal.holdout.comparison);
}

function outDir() {
  const dir = join(RUNS_DIR, `sim-${campaignId()}`);
  mkdirSync(dir, { recursive: true });
  return dir;
}

function strip(r) {
  const { records, ...rest } = r;
  return rest;
}

async function main() {
  const [cmd = "run", ...rest] = process.argv.slice(2);
  const args = parseArgs(rest);
  const cfg = loadConfig();
  const scenarios = loadScenarios();
  if (args.flags.has("list")) {
    for (const s of scenarios) console.log(`${s.id.padEnd(28)} ${s.comparer ? "[comparé]" : "         "} ${s.label}`);
    return;
  }
  const { agents, seed } = options(args, cfg);
  const t0 = process.hrtime.bigint();
  const elapsed = () => Number(process.hrtime.bigint() - t0) / 1e9;

  if (cmd === "calibrate") {
    const cal = runCalibration({ agents, seed, cfg, scenarios, write: true });
    printCalibration(cal);
    const dir = outDir();
    writeFileSync(join(dir, "calibration-comparaison.json"), JSON.stringify(cal, null, 2));
    const calibration = loadCalibration();
    writeFileSync(join(dir, "rapport.html"), renderSimReport({ results: [], levers: [], calibration: cal, calibrationData: calibration, agents, seed, seconds: elapsed(), scenarios }));
    console.log(`\nÉtalonnage écrit : lab/sim/calibration.json · rapport : ${join(dir, "rapport.html")} · ${elapsed().toFixed(1)} s`);
    return;
  }

  const calibration = loadCalibration();
  if (!calibration) console.log("avertissement : aucun étalonnage (lab/sim/calibration.json ni campagne de niveau 1) ; transitions issues du seul graphe déclaré.");

  if (cmd === "run") {
    const id = args.scenario ?? "aujourdhui";
    const sc = scenarios.find((s) => s.id === id);
    if (!sc) throw new Error(`scénario inconnu « ${id} » (npm run lab:sim -- --list)`);
    const dir = outDir();
    const campaign = `sim-${id}`;
    const clock = { now: new Date("2026-12-05T00:00:00Z") };
    const journal = args.flags.has("no-journal") ? null : createJournal(join(dir, "events.jsonl"), { campaign, level: 0, buffered: true, clock: () => clock.now });
    journal?.campaignEvent("campaign_start", { level: 0, scenario: id, seed, agents, params: sc.params });
    const r = simulate(sc, { agents, seed, calibration, limits: cfg.limits, journal, journalClock: clock });
    journal?.campaignEvent("campaign_end", { fingerprint: r.fingerprint, totals: r.totals });
    journal?.flush();
    const seconds = elapsed();
    writeFileSync(join(dir, "summary.json"), JSON.stringify({ level: 0, seconds, results: [r] }, null, 2));
    writeFileSync(join(dir, "rapport.html"), renderSimReport({ results: [r], levers: [], calibration: null, calibrationData: calibration, agents, seed, seconds, scenarios }));
    const st = r.funnel.stages;
    console.log(`${sc.label} · ${agents} agents · graine ${seed} · ${r.days} jours · empreinte ${r.fingerprint}`);
    console.log(`Entonnoir : ${st.join(" → ")}`);
    console.log(`Leads ${r.kpis.leads} (dont ${r.kpis.leadsViaApporteur} via un lien d'apporteur) · liens ${r.kpis.links} · alertes ${r.kpis.alerts} · publications ${r.kpis.publications} · inscriptions ${r.kpis.signupsFormOk}`);
    console.log(`${journal ? `${journal.count} événements · ` : ""}${seconds.toFixed(2)} s · ${dir}`);
    return;
  }

  if (cmd === "compare") {
    const dir = outDir();
    const clock = { now: new Date("2026-12-05T00:00:00Z") };
    const journal = args.flags.has("journal") ? createJournal(join(dir, "events.jsonl"), { campaign: `sim-compare`, level: 0, buffered: true, clock: () => clock.now }) : null;
    const results = [];
    const levers = [];
    for (const sc of scenarios.filter((s) => s.comparer)) {
      const t = process.hrtime.bigint();
      journal?.campaignEvent("campaign_start", { level: 0, scenario: sc.id, seed, agents });
      const r = simulate(sc, { agents, seed, calibration, limits: cfg.limits, journal, journalClock: clock });
      r.seconds = Number(process.hrtime.bigint() - t) / 1e9;
      results.push(r);
      console.log(`${sc.label.padEnd(36)} ${r.seconds.toFixed(2)} s · entonnoir ${r.funnel.stages.join(" → ")} · leads ${r.kpis.leads} (apporteurs ${r.kpis.leadsViaApporteur}) · alertes ${r.kpis.alerts}`);
      for (const lv of sc.leviers) {
        const v = simulate({ ...sc, id: `${sc.id}+${lv.id}`, label: lv.label, params: lv.params }, { agents, seed, calibration, limits: cfg.limits });
        levers.push({ base: sc.id, baseLabel: sc.label, id: lv.id, label: lv.label, change: lv.change, result: v });
        console.log(`   levier « ${lv.label} » : leads ${r.kpis.leads} → ${v.kpis.leads}, inscriptions ${r.kpis.signupsFormOk} → ${v.kpis.signupsFormOk}`);
      }
    }
    journal?.flush();
    const cal = runCalibration({ agents, seed, cfg, scenarios, write: false, existing: calibration });
    const seconds = elapsed();
    writeFileSync(join(dir, "summary.json"), JSON.stringify({ level: 0, agents, seed, seconds, results, levers: levers.map((l) => ({ ...l, result: strip(l.result) })), calibration: cal }, null, 2));
    const file = join(dir, "rapport.html");
    writeFileSync(file, renderSimReport({ results, levers, calibration: cal, calibrationData: calibration, agents, seed, seconds, scenarios }));
    printCalibration(cal);
    console.log(`\n${results.length} scénarios + ${levers.length} leviers + étalonnage · ${agents} agents · graine ${seed} · ${seconds.toFixed(2)} s`);
    console.log(`Rapport : ${file}`);
    return;
  }
  throw new Error(`commande inconnue « ${cmd} » (run, compare, calibrate)`);
}

main().catch((e) => {
  console.error(`Erreur : ${e.message}`);
  process.exit(1);
});
