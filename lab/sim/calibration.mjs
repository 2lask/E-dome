// Niveau 0 — étalonnage sur les campagnes réelles du niveau 1.
// Lit lab/runs/*/events.jsonl (journal commun, §5.1), garde les campagnes complètes
// sans bug injecté et les sessions jouées jusqu'au bout, puis en tire :
//   - les comptes de transitions entre pages (par rôle et tous rôles) ;
//   - par page : arrivées, temps passé, actions sans navigation, incidents ;
//   - la part des murs d'inscription (arrivées sur /auth/* et boîtes d'inscription
//     intégrées) qui déclenchent la frustration « inscription forcée » ;
//   - le taux de remplissage du contact par visite de fiche ;
//   - l'entonnoir mesuré (pour la comparaison du mode « calibrate »).
import { readdirSync, existsSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { readEvents } from "../analysis/aggregate.mjs";
import { discoveryReached, isAuthPage, MODEL_VERSION, PUBLISHERS } from "./model/site.mjs";

/* « blocked » : intention atteinte puis arrêtée par la lecture seule (boîte
   d'inscription au clic sur « Publier le bien », lab/policies/decide.mjs). */
const PLAYED = new Set(["success", "abandon", "timeout", "blocked"]);

/** Sessions jouées des campagnes de niveau 1 valides. filter(runId) permet un découpage (validation croisée). */
export function loadLevel1Sessions(runsDir, { filter = () => true } = {}) {
  if (!existsSync(runsDir)) return { runs: [], sessions: [] };
  const runs = [];
  const sessions = [];
  for (const run of readdirSync(runsDir).sort()) {
    if (run.startsWith("sim-") || !filter(run)) continue;
    const file = join(runsDir, run, "events.jsonl");
    if (!existsSync(file)) continue;
    const events = readEvents(file);
    const start = events.find((e) => e.type === "campaign_start");
    if (!start || start.level !== 1 || start.data.injectBug || start.data.designAudit || !events.some((e) => e.type === "campaign_end")) continue;
    const personas = {};
    for (const e of events) if (e.type === "agent_spawn") personas[e.agent] = e.data.persona;
    const bySession = new Map();
    for (const e of events) {
      if (!e.session) continue;
      if (!bySession.has(e.session)) bySession.set(e.session, []);
      bySession.get(e.session).push(e);
    }
    let kept = 0;
    for (const list of bySession.values()) {
      const end = list.find((e) => e.type === "session_end");
      if (!end || !PLAYED.has(end.data.result)) continue;
      const persona = personas[list[0].agent];
      if (!persona) continue;
      kept++;
      sessions.push({
        run,
        agent: persona.id,
        populationFingerprint: start.data.populationFingerprint,
        role: persona.role,
        result: end.data.result,
        reason: end.data.reason,
        steps: end.data.steps,
        pages: new Set(end.data.pages),
        endPage: end.page,
        flags: end.data.flags ?? {},
        navs: list.filter((e) => e.type === "navigate").map((e) => ({ from: e.data.from, to: e.data.to, ts: Date.parse(e.ts), via: e.data.via })),
        endTs: Date.parse(end.ts),
        decisions: list.filter((e) => e.type === "decision").map((e) => e.page),
        frustrations: list.filter((e) => e.type === "frustration").map((e) => ({ page: e.page, cause: e.data.cause })),
        consoleErrors: list.filter((e) => e.type === "console_error" && !e.data.labInduced && !e.data.ignored).map((e) => e.page),
        missing: list.filter((e) => e.type === "element_missing").map((e) => e.page),
        contactFills: list.filter((e) => e.type === "form_fill" && e.page === "/explorer/[id]").length,
        dialogs: list.filter((e) => e.type === "signup_dialog").length,
      });
    }
    runs.push({ run, sessions: kept, seed: start.data.seed, agents: start.data.agents, populationFingerprint: start.data.populationFingerprint });
  }
  return { runs, sessions };
}

const inc = (o, k, n = 1) => {
  o[k] = (o[k] ?? 0) + n;
};

/** Construit l'objet d'étalonnage à partir des sessions. */
export function buildCalibration(loaded) {
  const { runs, sessions } = loaded;
  const global = {};
  const byRole = {};
  const pages = {};
  const entry = {};
  const page = (p) => (pages[p] ??= { arrivals: 0, dwellMs: 0, dwellN: 0, decisions: 0, navOut: 0, consoleErrors: 0, missing: 0, authFrustrations: 0 });
  const fiche = {};
  let authArrivals = 0;
  let authFrustrations = 0;
  for (const s of sessions) {
    if (s.navs[0]) inc(entry, s.navs[0].to);
    for (let i = 0; i < s.navs.length; i++) {
      const n = s.navs[i];
      const pg = page(n.to);
      pg.arrivals++;
      const nextTs = i + 1 < s.navs.length ? s.navs[i + 1].ts : s.endTs;
      pg.dwellMs += Math.max(0, nextTs - n.ts);
      pg.dwellN++;
      if (isAuthPage(n.to)) authArrivals++;
      if (n.to === "/explorer/[id]") inc((fiche[s.role] ??= { visits: 0, fills: 0 }), "visits");
      if (i === 0) continue;
      const from = n.from;
      if (!from || from === n.to) continue; // rechargement / même page : pas une transition
      page(from).navOut++;
      ((global[from] ??= {})[n.to] ??= 0);
      global[from][n.to]++;
      (((byRole[s.role] ??= {})[from] ??= {})[n.to] ??= 0);
      byRole[s.role][from][n.to]++;
    }
    for (const d of s.decisions) if (d) page(d).decisions++;
    for (const p of s.consoleErrors) if (p) page(p).consoleErrors++;
    for (const p of s.missing) if (p) page(p).missing++;
    for (const f of s.frustrations) {
      if (f.cause === "inscription_forcee") {
        authFrustrations++;
        if (f.page) page(f.page).authFrustrations++;
      }
    }
    if (s.contactFills > 0) inc((fiche[s.role] ??= { visits: 0, fills: 0 }), "fills");
    authArrivals += s.dialogs ?? 0; // une boîte d'inscription intégrée est un mur, sans changement de page
  }
  const pageStats = {};
  for (const [p, v] of Object.entries(pages)) {
    if (!v.arrivals) continue;
    pageStats[p] = {
      arrivals: v.arrivals,
      dwellMs: Math.round(v.dwellMs / Math.max(1, v.dwellN)),
      extraActions: Math.round((Math.max(0, v.decisions - v.navOut) / v.arrivals) * 1000) / 1000,
      consoleErrorRate: Math.round((v.consoleErrors / v.arrivals) * 1000) / 1000,
      missingRate: Math.round((v.missing / v.arrivals) * 1000) / 1000,
    };
  }
  /* Part des vendeurs et bailleurs arrivés sur /publier qui atteignent la boîte
     d'inscription au clic sur « Publier le bien ». Seules les sessions jouées avec
     la politique qui le permet (drapeau publishBlocked présent) comptent : avant,
     le bouton était hors de portée de l'agent. */
  const pw = {};
  for (const s of sessions) {
    if (!PUBLISHERS.has(s.role) || !("publishBlocked" in s.flags) || !s.pages.has("/publier")) continue;
    const r = (pw[s.role] ??= { n: 0, k: 0 });
    r.n++;
    if (s.flags.publishBlocked) r.k++;
  }
  const publishWallRate = {};
  let pwN = 0;
  let pwK = 0;
  for (const [role, v] of Object.entries(pw)) {
    publishWallRate[role] = Math.round((v.k / v.n) * 1000) / 1000;
    pwN += v.n;
    pwK += v.k;
  }
  if (pwN) publishWallRate._all = Math.round((pwK / pwN) * 1000) / 1000;
  const contactFillRate = {};
  for (const [r, v] of Object.entries(fiche)) contactFillRate[r] = v.visits ? Math.round((v.fills / v.visits) * 1000) / 1000 : 0;
  const personas = new Set(sessions.map((s) => `${s.populationFingerprint}:${s.agent}`));
  return {
    v: 1,
    modelVersion: MODEL_VERSION,
    source: "lab/runs/*/events.jsonl (niveau 1, lecture seule, visiteurs anonymes)",
    runs: runs.map((r) => r.run),
    sessions: sessions.length,
    distinctPersonas: personas.size,
    transitions: { global, byRole },
    entry,
    pages: pageStats,
    authFrustrationRate: authArrivals ? Math.round((authFrustrations / authArrivals) * 1000) / 1000 : 0.9,
    contactFillRate,
    publishWallRate,
    publishWallSessions: pwN,
    funnel: measureFunnel(sessions),
  };
}

/** Entonnoir comparable entre niveau 1 et niveau 0 (mêmes définitions). */
export function funnelOf(records) {
  const n = records.length;
  const by = (f) => records.filter(f).length;
  const reasons = {};
  const abandonPages = {};
  for (const r of records) {
    if (r.result !== "abandon") continue;
    inc(reasons, r.reason ?? "inconnue");
    inc(abandonPages, r.endPage ?? "?");
  }
  const rate = (k) => (n ? k / n : 0);
  return {
    n,
    decouverte: rate(by((r) => r.discovered)),
    intention: rate(by((r) => r.intention)),
    mur: rate(by((r) => r.wall)),
    succes: rate(by((r) => r.result === "success")),
    abandon: rate(by((r) => r.result === "abandon")),
    bloque: rate(by((r) => r.result === "blocked")),
    pagesMoyennes: n ? records.reduce((s, r) => s + r.pagesCount, 0) / n : 0,
    pasMoyens: n ? records.reduce((s, r) => s + r.steps, 0) / n : 0,
    raisons: reasons,
    pagesAbandon: abandonPages,
  };
}

/**
 * Journaux antérieurs à la boîte d'inscription intégrée : un vendeur ou un
 * bailleur arrêté AU MUR DE PUBLICATION (publication tentée, mur atteint,
 * session finie sur /publier ou /auth/*) était compté « abandon ». C'est la
 * même situation que `publishBlocked` aujourd'hui : intention atteinte, bloquée
 * par la lecture seule (lab/policies/decide.mjs : readOnlyOutcome).
 */
export function legacyBlocked(s) {
  if (s.result !== "abandon" || !PUBLISHERS.has(s.role) || !s.flags?.publishAttempt || !s.flags?.loginWall) return false;
  return s.endPage === "/publier" || isAuthPage(s.endPage);
}

/** Normalise une session du niveau 1 vers le format commun de funnelOf. */
export function level1Record(s) {
  const blocked = s.result === "blocked" || legacyBlocked(s);
  return {
    role: s.role,
    result: blocked ? "blocked" : s.result,
    reason: blocked ? "inscription_au_publier" : s.reason,
    endPage: s.endPage,
    steps: s.steps,
    pagesCount: s.pages.size,
    discovered: discoveryReached(s.role, s.pages),
    intention: !!(s.flags.contactFilled || s.flags.publishAttempt || s.flags.loginWall),
    wall: !!s.flags.loginWall,
  };
}

export function measureFunnel(sessions) {
  const recs = sessions.map(level1Record);
  const byRole = {};
  for (const r of recs) (byRole[r.role] ??= []).push(r);
  return { global: funnelOf(recs), byRole: Object.fromEntries(Object.entries(byRole).map(([k, v]) => [k, funnelOf(v)])) };
}

export function writeCalibration(file, calib) {
  writeFileSync(file, `${JSON.stringify(calib, null, 2)}\n`);
}

/** Étapes comparées : taux (écart absolu en points) et moyennes (écart relatif). */
export const CALIBRATION_STEPS = [
  { key: "decouverte", label: "Découverte (page clé du rôle atteinte)", kind: "rate", major: true },
  { key: "intention", label: "Intention (contact rempli, publication tentée ou mur atteint)", kind: "rate", major: true },
  { key: "mur", label: "Mur d'inscription atteint", kind: "rate", major: true },
  { key: "succes", label: "Objectifs du niveau 1 atteints", kind: "rate", major: true },
  { key: "abandon", label: "Abandon", kind: "rate", major: true },
  { key: "bloque", label: "Intention bloquée par la lecture seule (inscription au clic sur « Publier le bien »)", kind: "rate", major: false },
  { key: "pagesMoyennes", label: "Pages distinctes par session", kind: "mean", major: false },
  { key: "pasMoyens", label: "Pas par session", kind: "mean", major: false },
];

/**
 * Compare un entonnoir mesuré (niveau 1) et un entonnoir simulé. Le global simulé est
 * repondéré sur le mélange de rôles du niveau 1 (le niveau 1 a ses propres quotas).
 * Tolérance : ±10 points pour un taux, ±10 % pour une moyenne.
 */
export function compareFunnels(measured, simulated, { tolerance = 0.1 } = {}) {
  const roles = Object.keys(measured.byRole).filter((r) => simulated.byRole[r]);
  const nL1 = roles.reduce((s, r) => s + measured.byRole[r].n, 0);
  const weighted = (key) => roles.reduce((s, r) => s + (measured.byRole[r].n / nL1) * simulated.byRole[r][key], 0);
  const row = (step, m, s) => {
    const diff = s - m;
    const rel = m ? diff / m : 0;
    const ok = step.kind === "rate" ? Math.abs(diff) <= tolerance + 1e-9 : Math.abs(rel) <= tolerance + 1e-9;
    return { key: step.key, label: step.label, kind: step.kind, major: step.major, measured: m, simulated: s, diff, rel, ok };
  };
  const global = CALIBRATION_STEPS.map((st) => row(st, measured.global[st.key], weighted(st.key)));
  const byRole = Object.fromEntries(roles.map((r) => [r, { n: measured.byRole[r].n, rows: CALIBRATION_STEPS.map((st) => row(st, measured.byRole[r][st.key], simulated.byRole[r][st.key])) }]));
  const share = (o) => {
    const t = Object.values(o).reduce((a, b) => a + b, 0) || 1;
    return Object.fromEntries(Object.entries(o).map(([k, v]) => [k, v / t]));
  };
  const reasons = { measured: share(measured.global.raisons), simulated: share(simulated.global.raisons) };
  const pages = { measured: share(measured.global.pagesAbandon), simulated: share(simulated.global.pagesAbandon) };
  const majors = global.filter((r) => r.major);
  return { roles, nL1, global, byRole, reasons, pages, majorOk: majors.filter((r) => r.ok).length, majorTotal: majors.length, tolerance };
}

/** Entonnoir simulé, au même format que measureFunnel, depuis les sessions du moteur. */
export function simulatedFunnel(records) {
  const byRole = {};
  for (const r of records) (byRole[r.role] ??= []).push(r);
  return { global: funnelOf(records), byRole: Object.fromEntries(Object.entries(byRole).map(([k, v]) => [k, funnelOf(v)])) };
}
