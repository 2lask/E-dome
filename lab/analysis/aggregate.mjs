// Agrégation d'une campagne : problèmes regroupés par signature et classés par
// gravité, entonnoirs par rôle, couverture des pages, abandons, temps.
import { readFileSync, existsSync } from "node:fs";
import { normalizePath } from "../core/paths.mjs";
import { GOALS } from "../policies/goals.mjs";
import { ROLE_LABELS } from "../personas/dimensions.mjs";
import { isProblem, signatureOf, severityOf, problemType, isDesignType, SEVERITIES, TYPE_LABELS } from "./signature.mjs";
import { DESIGN_RULES, COHERENCE_RULES, LOWER_IS_WORSE, pageScore } from "./design-rules.mjs";

const isDesignEvt = (e) => e.type === "design_issue";
/** Problème fonctionnel (hors audit design) : c'est lui que comptent agents, pages et totaux. */
const isFunctional = (e) => isProblem(e) && !isDesignEvt(e);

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
    g.count += isDesignEvt(e) ? e.data.occurrences ?? 1 : 1;
    g.last = e.ts;
    if (isDesignEvt(e)) {
      (g.widths ??= new Set()).add(e.data.width);
      const v = e.data.value;
      const w = g.example.data.value;
      if (SEVERITIES.indexOf(severityOf(e)) < SEVERITIES.indexOf(g.severity) || (LOWER_IS_WORSE.has(e.data.rule) ? v < w : v > w)) g.example = { agent: e.agent, session: e.session, data: e.data };
    }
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
  const allProblems = [...groups.values()].map((g) => {
    let severity = g.severity;
    if (g.type === "abandon" && g.agents.size < 2) severity = "mineur"; // « majeur » réservé aux abandons fréquents
    return { ...g, severity, agents: g.agents.size, agentIds: [...g.agents], roles: [...g.roles], devices: [...g.devices], ...(g.widths ? { widths: [...g.widths].sort((a, b) => b - a) } : {}), shot: shots.get(g.signature) ?? null };
  });
  // Les constats design sont regroupés comme les autres, puis présentés dans leur propre vue.
  const designProblems = allProblems.filter((p) => isDesignType(p.type));
  const problems = allProblems.filter((p) => !isDesignType(p.type));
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
      problems: sess.filter(isFunctional).length,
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
      const f = (funnels[role].goals[g] ??= { label: GOALS[g].label, agents: 0, success: 0, blocked: 0, steps: GOALS[g].steps.map((s) => ({ id: s.id, label: s.label, optional: !!s.optional, reached: 0 })) });
      f.agents++;
      const got = a.goals[g];
      if (got?.success) f.success++;
      else if (got?.blocked) f.blocked++; // intention atteinte, arrêtée par la lecture seule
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
    else if (isFunctional(e) && e.page && e.type !== "session_end") page(normalizePath(e.page)).problems++;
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
    design: aggregateDesign(events, designProblems, { start, routes }),
  };
}

/* ── Audit design : scores par page, problèmes fréquents, à corriger en premier ── */
const SEV_I = (s) => (SEVERITIES.indexOf(s) < 0 ? 9 : SEVERITIES.indexOf(s));

export function aggregateDesign(events, findings, { start = {}, routes = { public: [] } } = {}) {
  const audits = events.filter((e) => e.type === "design_audit" && e.data?.width);
  if (!start.designAudit && !audits.length) return null;
  const widths = start.designAudit?.widths ?? [...new Set(audits.map((a) => a.data.width))].sort((a, b) => b - a);

  // Score par (page, largeur) : gravités des signatures uniques relevées à cette largeur.
  const perPage = new Map();
  for (const a of audits) {
    const k = `${a.page}|${a.data.width}`;
    if (!perPage.has(k)) perPage.set(k, { page: a.page, width: a.data.width, sigs: new Map(), cls: a.data.cls, indeterminate: a.data.indeterminate ?? {}, texts: a.data.texts ?? 0, targets: a.data.targets ?? 0, elements: a.data.elements ?? 0, durationMs: a.data.durationMs ?? 0, by: a.agent === "labo" ? "balayage" : a.agent });
  }
  for (const e of events) {
    if (!isDesignEvt(e)) continue;
    const pg = perPage.get(`${e.page}|${e.data.width}`);
    if (pg) pg.sigs.set(signatureOf(e), severityOf(e));
  }
  const pages = [...perPage.values()]
    .map((p) => {
      const sev = [...p.sigs.values()];
      const counts = Object.fromEntries(["bloquant", "majeur", "mineur", "coherence"].map((s) => [s, sev.filter((x) => x === s).length]));
      const indet = Object.values(p.indeterminate).reduce((s, x) => s + (x || 0), 0);
      return { page: p.page, width: p.width, score: pageScore(sev), counts, cls: p.cls, indeterminate: indet, indeterminateByReason: p.indeterminate, texts: p.texts, targets: p.targets, elements: p.elements, durationMs: p.durationMs, by: p.by };
    })
    .sort((a, b) => a.score - b.score || a.page.localeCompare(b.page) || b.width - a.width);

  // Regroupement entre pages : même règle, même élément (ex. barre de navigation sur toutes les pages).
  const cross = new Map();
  for (const f of findings) {
    const k = `${f.type}|${f.target}`;
    let c = cross.get(k);
    if (!c) {
      const rule = f.type.replace(/^design_/, "");
      c = { rule, label: DESIGN_RULES[rule]?.label ?? f.typeLabel, coherence: COHERENCE_RULES.has(rule), target: f.target, severity: f.severity, pages: [], widths: new Set(), occurrences: 0, example: f.example, shot: null, signatures: [] };
      cross.set(k, c);
    }
    c.pages.push(f.page);
    c.signatures.push(f.signature);
    (f.widths ?? []).forEach((w) => c.widths.add(w));
    c.occurrences += f.count;
    if (SEV_I(f.severity) < SEV_I(c.severity)) {
      c.severity = f.severity;
      c.example = f.example;
    }
    if (!c.shot && f.shot) c.shot = f.shot;
  }
  const crossList = [...cross.values()].map((c) => ({ ...c, widths: [...c.widths].sort((a, b) => b - a), pages: [...new Set(c.pages)].sort() }));
  const fixFirst = crossList
    .filter((c) => !c.coherence)
    .sort((a, b) => SEV_I(a.severity) - SEV_I(b.severity) || b.pages.length - a.pages.length || b.occurrences - a.occurrences)
    .slice(0, 10);
  const frequent = [...crossList].sort((a, b) => b.pages.length - a.pages.length || b.occurrences - a.occurrences).slice(0, 15);

  const byRule = {};
  for (const f of findings) {
    const rule = f.type.replace(/^design_/, "");
    const r = (byRule[rule] ??= { rule, label: DESIGN_RULES[rule]?.label ?? rule, coherence: COHERENCE_RULES.has(rule), unique: 0, occurrences: 0, pages: new Set(), severity: f.severity });
    r.unique++;
    r.occurrences += f.count;
    r.pages.add(f.page);
    if (SEV_I(f.severity) < SEV_I(r.severity)) r.severity = f.severity;
  }
  const rules = Object.values(byRule).map((r) => ({ ...r, pages: r.pages.size })).sort((a, b) => SEV_I(a.severity) - SEV_I(b.severity) || b.unique - a.unique);

  const known = routes.public ?? [];
  const audited = Object.fromEntries(widths.map((w) => [w, [...new Set(pages.filter((p) => p.width === w).map((p) => p.page))].sort()]));
  const indeterminate = {};
  for (const a of audits) for (const [k, v] of Object.entries(a.data.indeterminate ?? {})) indeterminate[k] = (indeterminate[k] ?? 0) + v;
  const bySeverity = Object.fromEntries(["bloquant", "majeur", "mineur", "coherence"].map((s) => [s, findings.filter((f) => f.severity === s).length]));
  return {
    widths,
    tokens: start.designAudit?.reference ?? null,
    pages,
    findings: [...findings].sort((a, b) => SEV_I(a.severity) - SEV_I(b.severity) || b.count - a.count),
    rules,
    fixFirst,
    frequent,
    coverage: { known, audited, knownAudited: Object.fromEntries(widths.map((w) => [w, known.filter((k) => audited[w]?.includes(k)).length])) },
    totals: {
      audits: audits.length,
      unique: findings.length,
      crossUnique: crossList.length,
      bySeverity,
      textsChecked: audits.reduce((s, a) => s + (a.data.texts ?? 0), 0),
      indeterminate,
      indeterminateTotal: Object.values(indeterminate).reduce((s, x) => s + x, 0),
      shots: findings.filter((f) => f.shot).length,
      avgScore: pages.length ? Math.round(pages.reduce((s, p) => s + p.score, 0) / pages.length) : null,
    },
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
