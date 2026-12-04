#!/usr/bin/env node
// CLI de campagne du niveau 1 (lecture seule).
//   npm run lab:run -- --agents 12 --seed 42 --concurrency 5 --minutes 3
// Options : --target <url locale> --mode lecture --inject-bug --verify-events --no-report
//           --design-audit [--design-sweep] [--widths 1440,390]   (audit design, voir README)
import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { chromium } from "playwright";
import { LAB_DIR, loadConfig, loadEnvSources, mergeEnv } from "../core/env.mjs";
import { SafetyError, assertAllowedTarget, assertNoResend, assertMode, clampOptions, buildRequestContext, createStopWatcher, assertNoStopFile, createErrorBreaker, createRateLimiter, isAllowedNavigation } from "../core/safety.mjs";
import { createJournal } from "../core/journal.mjs";
import { pathOf } from "../core/paths.mjs";
import { parseArgs, campaignId } from "../core/cli.mjs";
import { generatePopulation, describe } from "../personas/generate.mjs";
import { runAgent } from "./browser-agent.mjs";
import { createAdmin } from "../shared/supabase-admin.mjs";
import { buildReport } from "../report/build.mjs";
import { createDesignAuditor, loadDesignTokens } from "../observers/design-audit.mjs";
import { runDesignSweep } from "./design-sweep.mjs";

function createShots(max) {
  const seen = new Set();
  let taken = 0;
  let idx = 0;
  return {
    claim(sig) {
      if (seen.has(sig) || taken >= max) return null;
      seen.add(sig);
      taken++;
      idx++;
      return `shots/${String(idx).padStart(2, "0")}.jpg`;
    },
    release(sig) {
      if (seen.delete(sig)) taken--;
    },
    get count() {
      return taken;
    },
  };
}

async function countEvents(env, sinceIso) {
  const admin = createAdmin({ url: env.NEXT_PUBLIC_SUPABASE_URL, serviceKey: env.SUPABASE_SERVICE_ROLE_KEY });
  const total = await admin.countRows("property_events");
  const since = sinceIso ? await admin.countRows("property_events", `created_at=gte.${encodeURIComponent(sinceIso)}`) : null;
  return { total, since };
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const cfg = loadConfig();
  const sources = loadEnvSources();
  const env = mergeEnv(sources);

  /* ── Garde-fous au démarrage ─────────────────────────────────────────── */
  assertNoResend(sources);
  const target = (args.target ?? env.LAB_TARGET ?? cfg.targets.defaultTarget).replace(/\/+$/, "");
  assertAllowedTarget(target, cfg.targets, env);
  const mode = assertMode(args.mode ?? "lecture", env, cfg.targets, target);
  const stopFile = join(LAB_DIR, "STOP");
  assertNoStopFile(stopFile);
  const { agents, concurrency, minutes, warnings } = clampOptions({ agents: args.agents, concurrency: args.concurrency, minutes: args.minutes }, cfg.limits);
  const seed = args.seed !== undefined ? Number(args.seed) : 42;
  if (!Number.isInteger(seed)) throw new SafetyError("seed_invalid", "--seed doit être un entier.");
  warnings.forEach((w) => console.log(`avertissement : ${w}`));

  // Le serveur local répond-il ?
  try {
    const r = await fetch(`${target}/`, { method: "HEAD", redirect: "manual", headers: { "user-agent": "edome-lab" } });
    if (r.status >= 500) throw new Error(`HTTP ${r.status}`);
  } catch (e) {
    throw new SafetyError("target_down", `Le serveur ${target} ne répond pas (${e.message}). Lancez-le (npm start) avant le labo.`);
  }

  const verifyEvents = args.flags.has("verify-events");
  if (verifyEvents && (!env.NEXT_PUBLIC_SUPABASE_URL || !env.SUPABASE_SERVICE_ROLE_KEY)) {
    throw new SafetyError("verify_unavailable", "--verify-events demande NEXT_PUBLIC_SUPABASE_URL et SUPABASE_SERVICE_ROLE_KEY dans .env.local.");
  }

  /* ── Audit design (désactivé par défaut) ─────────────────────────────── */
  const designOn = args.flags.has("design-audit") || args.flags.has("design-sweep");
  const dcfg = cfg.limits.design ?? {};
  let designWidths = dcfg.widths ?? [1440, 390];
  if (args.widths) {
    designWidths = String(args.widths).split(",").map((w) => Number(w.trim())).filter((w) => Number.isInteger(w) && w >= 200 && w <= 3000);
    if (!designWidths.length) throw new SafetyError("widths_invalid", "--widths attend des largeurs en px séparées par des virgules (ex. 1440,390).");
  }
  const tokens = designOn ? loadDesignTokens() : null;

  const id = campaignId();
  const campaign = `c-${id}`;
  const runDir = join(LAB_DIR, "runs", id);
  mkdirSync(join(runDir, "shots"), { recursive: true });
  const journal = createJournal(join(runDir, "events.jsonl"), { campaign, level: 1 });
  const startIso = new Date().toISOString();
  const eventsBefore = verifyEvents ? await countEvents(env, null) : null;

  const pop = generatePopulation({ seed, count: agents, campaign: id });
  const safetyCtx = buildRequestContext(cfg.targets, env);
  const sessionCapMs = Math.max(cfg.limits.minSessionMs, Math.min(cfg.limits.maxSessionMs, (minutes * 60000 * concurrency) / agents));
  const deadline = Date.now() + minutes * 60000;

  journal.campaignEvent("campaign_start", {
    target,
    level: 1,
    mode,
    seed,
    agents,
    concurrency,
    minutes,
    sessionCapMs: Math.round(sessionCapMs),
    injectBug: args.flags.has("inject-bug"),
    designAudit: designOn ? { widths: designWidths, sweep: args.flags.has("design-sweep"), reference: { source: tokens.source, colors: tokens.colors.length, radii: tokens.radii, fonts: tokens.fonts, fontVars: tokens.fontVars }, maxShots: dcfg.maxShots ?? 30 } : null,
    populationFingerprint: pop.fingerprint,
    limits: { maxStepsPerSession: cfg.limits.maxStepsPerSession, maxRps: cfg.limits.maxRps, slowPageMs: cfg.limits.slowPageMs, maxScreenshots: cfg.limits.maxScreenshots },
    propertyEventsBefore: eventsBefore?.total ?? null,
    node: process.version,
  });
  console.log(`Campagne ${campaign} · ${agents} agents · graine ${seed} · concurrence ${concurrency} · ${minutes} min · cible ${target} · mode ${mode}`);
  console.log(`Population ${pop.fingerprint}`);
  for (const p of pop.personas) journal.write(p.id, null, "agent_spawn", null, { persona: p, summary: describe(p) });

  const stats = { blocked: 0, allowed: 0, ignored: 0, blockedByRule: {} };
  const stop = createStopWatcher(stopFile, {
    pollMs: cfg.limits.stopPollMs,
    onStop: (why) => {
      console.log(`ARRÊT D'URGENCE : ${why}`);
      journal.campaignEvent("safety_stop", { reason: why });
    },
  });
  const onSigint = () => stop.trigger("Ctrl+C");
  process.on("SIGINT", onSigint);
  const breaker = createErrorBreaker(cfg.limits.errorBreaker);
  const breakerWatch = setInterval(() => {
    if (breaker.tripped()) stop.trigger(`taux de 5xx > ${cfg.limits.errorBreaker.rate * 100} % (${JSON.stringify(breaker.stats())})`);
  }, 1000);
  breakerWatch.unref();

  const runtime = {
    campaign,
    target,
    cfg,
    journal,
    safetyCtx,
    stats,
    stop,
    deadline,
    sessionCapMs,
    limiter: createRateLimiter(cfg.limits.maxRps),
    shots: createShots(cfg.limits.maxScreenshots),
    links: new Map(),
    breaker,
    injectBug: args.flags.has("inject-bug"),
    runDir,
    design: designOn
      ? createDesignAuditor({ tokens, widths: designWidths, maxShots: dcfg.maxShots ?? 30, maxShotsPerPage: dcfg.maxShotsPerPage ?? 4, settleMs: dcfg.settleMs ?? 700, clsThreshold: dcfg.clsThreshold ?? 0.1, runDir })
      : null,
  };
  if (designOn) console.log(`Audit design · largeurs ${designWidths.join(", ")} px · tokens ${tokens.source ?? "absents"} (${tokens.colors.length} couleurs, rayons ${tokens.radii.join("/")} px)`);

  const browser = await chromium.launch();
  const results = {};
  let started = 0;
  let next = 0;
  const worker = async () => {
    while (next < pop.personas.length) {
      const p = pop.personas[next++];
      if (stop.stopped || Date.now() > deadline - 5000) {
        journal.write(p.id, null, "session_end", null, { result: "not_started", reason: stop.stopped ? stop.reason : "duree_campagne", steps: 0, durationMs: 0, pages: [] });
        results.not_started = (results.not_started ?? 0) + 1;
        continue;
      }
      started++;
      const r = await runAgent(browser, p, runtime);
      results[r.result] = (results[r.result] ?? 0) + 1;
      console.log(`  ${p.id} ${p.role.padEnd(9)} ${String(r.result).padEnd(8)} ${r.reason ?? ""}`);
    }
  };
  try {
    await Promise.all(Array.from({ length: concurrency }, worker));
    if (runtime.design && args.flags.has("design-sweep") && !stop.stopped) {
      const routes = cfg.routes.public ?? [];
      const sw = await runDesignSweep(browser, runtime, { paths: routes, maxMs: dcfg.sweepMaxMs ?? 300000 });
      console.log(`  balayage design : ${sw.audited} page(s) auditée(s), ${sw.skipped} déjà vue(s), ${sw.failed} échec(s)`);
    }
  } finally {
    await browser.close().catch(() => {});
  }

  /* ── Liens morts : chaque lien interne découvert, une requête GET locale ── */
  let checked = 0;
  let dead = 0;
  for (const [url, foundOn] of [...runtime.links].slice(0, cfg.limits.deadLinkCheckMax)) {
    if (stop.stopped) break;
    if (!isAllowedNavigation(url, target, safetyCtx)) continue;
    await runtime.limiter();
    try {
      const r = await fetch(url, { method: "GET", redirect: "manual", headers: { "user-agent": "edome-lab", "x-edome-lab": campaign } });
      await r.body?.cancel();
      checked++;
      if (r.status === 404 || r.status === 410 || r.status >= 500) {
        dead++;
        journal.write("labo", null, "dead_link", foundOn, { href: pathOf(url), status: r.status, foundOn });
      }
    } catch (e) {
      journal.write("labo", null, "dead_link", foundOn, { href: pathOf(url), status: 0, foundOn, error: String(e.message).slice(0, 120) });
    }
  }

  /* ── Contrôle : aucune écriture dans property_events ─────────────────── */
  let eventsAfter = null;
  if (verifyEvents) {
    await new Promise((r) => setTimeout(r, 3000));
    eventsAfter = await countEvents(env, startIso);
    const ok = eventsAfter.total === eventsBefore.total && eventsAfter.since === 0;
    journal.campaignEvent("oracle", { name: "property_events inchangé pendant la campagne", ok, before: eventsBefore.total, after: eventsAfter.total, createdSinceStart: eventsAfter.since });
    console.log(`${ok ? "OK   " : "ÉCHEC"}  property_events : avant ${eventsBefore.total}, après ${eventsAfter.total}, créés depuis le début ${eventsAfter.since}`);
  }

  clearInterval(breakerWatch);
  stop.dispose();
  process.off("SIGINT", onSigint);
  journal.campaignEvent("campaign_end", {
    results,
    started,
    blockedRequests: stats.blocked,
    blockedByRule: stats.blockedByRule,
    allowedRequests: stats.allowed,
    ignoredAbortedRequests: stats.ignored,
    linksDiscovered: runtime.links.size,
    linksChecked: checked,
    deadLinks: dead,
    screenshots: runtime.shots.count,
    designAudits: runtime.design?.audits ?? null,
    designShots: runtime.design?.shots ?? null,
    stopped: stop.stopped ? stop.reason : null,
    propertyEventsBefore: eventsBefore?.total ?? null,
    propertyEventsAfter: eventsAfter?.total ?? null,
    propertyEventsCreatedSinceStart: eventsAfter?.since ?? null,
  });
  console.log(`Résultats ${JSON.stringify(results)} · requêtes bloquées par le labo : ${stats.blocked} ${JSON.stringify(stats.blockedByRule)} · liens vérifiés ${checked}, morts ${dead}`);

  if (!args.flags.has("no-report")) {
    const { file, summary } = buildReport(runDir);
    console.log(`Problèmes uniques : ${summary.problems.length} · rapport : ${file}`);
  }
  console.log(`Journal : ${join(runDir, "events.jsonl")}`);
}

main().catch((e) => {
  if (e instanceof SafetyError) {
    console.error(`REFUS DU LABO [${e.code}] ${e.message}`);
    process.exit(2);
  }
  console.error(e);
  process.exit(1);
});

