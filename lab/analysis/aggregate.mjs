// Agrégation d'une campagne : problèmes regroupés par signature et classés par
// gravité, entonnoirs par rôle, couverture des pages, abandons, temps.
import { readFileSync, existsSync } from "node:fs";
import { normalizePath } from "../core/paths.mjs";
import { GOALS } from "../policies/goals.mjs";
import { ROLE_LABELS } from "../personas/dimensions.mjs";
import { isProblem, signatureOf, severityOf, problemType, SEVERITIES, TYPE_LABELS } from "./signature.mjs";

export function readEvents(file) {
  if (!existsSync(file)) return [];
  return readFileSync(file, "utf8").split(/\r?\n/).filter(Boolean).map((l) => JSON.parse(l));
}

const mean = (a) => (a.length ? a.reduce((s, x) => s + x, 0) / a.length : 0);
export function quantile(a, q) {
  if (!a.length) return 0;
  const s = [...a].sort((x, y) => x - y);
  return s[Math.min(s.length - 1, Math.floor(q * s.length))];
}

export function aggregate(events, { routes = { public: [] } } = {}) {
  const start = events.find((e) => e.type === "campaign_start")?.data ?? {};
  const end = events.find((e) => e.type === "campaign_end")?.data ?? {};
  const campaign = events[0]?.campaign ?? "?";
  const personas = new Map();
  for (const e of events) if (e.type === "agent_spawn") personas.set(e.agent, e.data.persona);

  /* ── Sessions ─────────────────────────────────────────────────────────── */
  const bySession = new Map();
  for (const e of events) {
    if (!e.session) continue;
    if (!bySession.has(e.session)) bySession.set(e.session, []);
    bySession.get(e.session).push(e);
  }
  const ends = events.filter((e) => e.type === "session_end");
  const results = {};
  for (const e of ends) results[e.data.result] = (results[e.data.result] ?? 0) + 1;
  const played = ends.filter((e) => e.data.result !== "not_started");
  const durations = played.map((e) => e.data.durationMs ?? 0);

  /* ── Problèmes ────────────────────────────────────────────────────────── */
  const shots = new Map();
  for (const e of events) if (e.type === "screenshot") shots.set(e.data.signature, e.data.file);
  const groups = new Map();
  for (const e of events) {
    if (!isProblem(e)) continue;
    const sig = signatureOf(e);
    let g = groups.get(sig);
    if (!g) {
      g = { signature: sig, type: problemType(e), typeLabel: TYPE_LABELS[problemType(e)], page: sig.split("|")[1], target: sig.split("|").slice(2).join("|"), severity: severityOf(e), count: 0, agents: new Set(), roles: new Set(), devices: new Set(), first: e.ts, last: e.ts, example: { agent: e.agent, session: e.session, data: e.data } };
      groups.set(sig, g);
    }
    g.count++;
    g.last = e.ts;
    if (SEVERITIES.indexOf(severityOf(e)) < SEVERITIES.indexOf(g.severity)) g.severity = severityOf(e);
    if (e.agent && e.agent !== "labo") {
      g.agents.add(e.agent);
      const p = personas.get(e.agent);
      if (p) {
        g.roles.add(p.role);
        g.devices.add(p.device);
      }
    }
  }
  const problems = [...groups.values()].map((g) => {
    let severity = g.severity;
    if (g.type === "abandon" && g.agents.size < 2) severity = "mineur"; // « majeur » réservé aux abandons fréquents
    return { ...g, severity, agents: g.agents.size, agentIds: [...g.agents], roles: [...g.roles], devices: [...g.devices], shot: shots.get(g.signature) ?? null };
  });
  problems.sort((a, b) => SEVERITIES.indexOf(a.severity) - SEVERITIES.indexOf(b.severity) || b.agents - a.agents || b.count - a.count);
  const problemsBySeverity = Object.fromEntries(SEVERITIES.map((s) => [s, problems.filter((p) => p.severity === s).length]));

  /* ── Agents ───────────────────────────────────────────────────────────── */
  const agents = [];
  const firstDecisions = {};
  for (const [id, p] of personas) {
    const endEvt = ends.find((e) => e.agent === id);
    const sess = endEvt?.session ? bySession.get(endEvt.session) ?? [] : [];
    const timeline = sess.filter((e) => e.type === "navigate").map((e) => ({ to: e.data.to, loadMs: e.data.loadMs, via: e.data.via }));
    const decisions = sess.filter((e) => e.type === "decision" && !e.data.recovery);
    firstDecisions[id] = decisions.slice(0, 3).map((d) => `${d.data.choice.kind}:${d.data.choice.name}`);
    agents.push({
      id,
      persona: p,
      result: endEvt?.data.result ?? "inconnu",
      reason: endEvt?.data.reason ?? null,
      steps: endEvt?.data.steps ?? 0,
      durationMs: endEvt?.data.durationMs ?? 0,
      pages: endEvt?.data.pages ?? [],
      goals: endEvt?.data.goals ?? {},
      frustration: endEvt?.data.frustration ?? 0,
      lastEvents: endEvt?.data.lastEvents ?? [],
      endPage: endEvt?.page ?? null,
      timeline,
      problems: sess.filter(isProblem).length,
      blocked: sess.filter((e) => e.type === "blocked_request").length,
    });
  }

  /* ── Entonnoirs par rôle et objectif ─────────────────────────────────── */
  const funnels = {};
  for (const a of agents) {
    if (a.result === "not_started") continue;
    const role = a.persona.role;
    funnels[role] ??= { label: ROLE_LABELS[role] ?? role, goals: {} };
    for (const g of a.persona.goals) {
      const f = (funnels[role].goals[g] ??= { label: GOALS[g].label, agents: 0, success: 0, steps: GOALS[g].steps.map((s) => ({ id: s.id, label: s.label, optional: !!s.optional, reached: 0 })) });
      f.agents++;
      const got = a.goals[g];
      if (got?.success) f.success++;
      for (const st of f.steps) if (got?.steps?.includes(st.id)) st.reached++;
    }
  }

  /* ── Pages : visites, temps, frustration, couverture ─────────────────── */
  const pages = new Map();
  const page = (p) => {
    if (!pages.has(p)) pages.set(p, { path: p, visits: 0, agents: new Set(), loads: [], frustration: 0, problems: 0 });
    return pages.get(p);
  };
  const transitions = new Map();
  for (const e of events) {
    if (e.type === "navigate") {
      const pg = page(e.data.to);
      pg.visits++;
      pg.agents.add(e.agent);
      if (typeof e.data.loadMs === "number") pg.loads.push(e.data.loadMs);
      if (e.data.from && e.data.from !== e.data.to) {
        const k = `${e.data.from} → ${e.data.to}`;
        transitions.set(k, { from: e.data.from, to: e.data.to, count: (transitions.get(k)?.count ?? 0) + 1 });
      }
    } else if (e.type === "frustration" && e.page) page(e.page).frustration += e.data.delta ?? 0;
    else if (isProblem(e) && e.page && e.type !== "session_end") page(normalizePath(e.page)).problems++;
  }
  const pageList = [...pages.values()]
    .map((p) => ({ path: p.path, visits: p.visits, agents: p.agents.size, avgLoadMs: Math.round(mean(p.loads)), maxLoadMs: p.loads.length ? Math.max(...p.loads) : 0, frustration: Math.round(p.frustration * 100) / 100, problems: p.problems }))
    .sort((a, b) => b.visits - a.visits);
  const discovered = new Set(pageList.filter((p) => p.visits > 0).map((p) => p.path));
  const known = routes.public ?? [];
  const coverage = {
    known,
    discovered: [...discovered].sort(),
    undiscovered: known.filter((k) => !discovered.has(k)),
    knownDiscovered: known.filter((k) => discovered.has(k)).length,
  };

  /* ── Abandons ────────────────────────────────────────────────────────── */
  const abandons = agents.filter((a) => a.result === "abandon");
  const byReason = {};
  const byPage = {};
  for (const a of abandons) {
    byReason[a.reason] = (byReason[a.reason] ?? 0) + 1;
    byPage[a.endPage] = (byPage[a.endPage] ?? 0) + 1;
  }

  /* ── Requêtes bloquées ───────────────────────────────────────────────── */
  const blockedEvts = events.filter((e) => e.type === "blocked_request");
  const blockedByRule = {};
  const blockedByTarget = {};
  for (const e of blockedEvts) {
    blockedByRule[e.data.rule] = (blockedByRule[e.data.rule] ?? 0) + 1;
    const k = `${e.data.method} ${e.data.host}${normalizePath(e.data.path)}`;
    blockedByTarget[k] = (blockedByTarget[k] ?? 0) + 1;
  }

  const oracles = events.filter((e) => e.type === "oracle").map((e) => e.data);
  const ignored = events.filter((e) => (e.type === "console_error" || e.type === "page_error" || e.type === "request_failed") && (e.data.labInduced || e.data.ignored)).length;

  return {
    campaign,
    config: start,
    end,
    totals: {
      agents: personas.size,
      sessions: played.length,
      results,
      successRate: played.length ? (results.success ?? 0) / played.length : 0,
      avgDurationMs: Math.round(mean(durations)),
      medianDurationMs: quantile(durations, 0.5),
      p90DurationMs: quantile(durations, 0.9),
      avgSteps: Math.round(mean(played.map((e) => e.data.steps ?? 0)) * 10) / 10,
      pagesDiscovered: discovered.size,
      navigations: events.filter((e) => e.type === "navigate").length,
      decisions: events.filter((e) => e.type === "decision").length,
      blocked: blockedEvts.length,
      problemsUnique: problems.length,
      problemOccurrences: problems.reduce((s, p) => s + p.count, 0),
      problemsBySeverity,
      ignoredLabInduced: ignored,
      events: events.length,
    },
    problems,
    agents,
    firstDecisions,
    funnels,
    pages: pageList,
    coverage,
    transitions: [...transitions.values()].sort((a, b) => b.count - a.count),
    abandons: { total: abandons.length, byReason, byPage, list: abandons.map((a) => ({ agent: a.id, role: a.persona.role, reason: a.reason, page: a.endPage, lastEvents: a.lastEvents })) },
    blocked: { total: blockedEvts.length, byRule: blockedByRule, byTarget: Object.entries(blockedByTarget).sort((a, b) => b[1] - a[1]).slice(0, 15) },
    oracles,
  };
}

/** Comparaison avec une campagne précédente : problèmes nouveaux / résolus, même population ? */
export function compare(current, previous) {
  if (!previous) return null;
  const cur = new Set(current.problems.map((p) => p.signature));
  const prev = new Set(previous.problems.map((p) => p.signature));
  const samePopulation = !!current.config.populationFingerprint && current.config.populationFingerprint === previous.config.populationFingerprint;
  let compared = 0;
  let same = 0;
  for (const [id, ds] of Object.entries(current.firstDecisions ?? {})) {
    const pd = previous.firstDecisions?.[id];
    if (!pd || !ds.length || !pd.length) continue;
    compared++;
    if (ds[0] === pd[0]) same++;
  }
  return {
    previous: previous.campaign,
    samePopulation,
    firstDecisionMatch: { compared, same },
    added: current.problems.filter((p) => !prev.has(p.signature)).map((p) => ({ signature: p.signature, severity: p.severity, typeLabel: p.typeLabel, page: p.page })),
    resolved: previous.problems.filter((p) => !cur.has(p.signature)).map((p) => ({ signature: p.signature, severity: p.severity, typeLabel: p.typeLabel, page: p.page })),
    common: [...cur].filter((s) => prev.has(s)).length,
  };
}
