import "./no-network.mjs";
import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, writeFileSync, rmSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { loadConfig, parseEnv } from "../core/env.mjs";
import { assertAllowedTarget, assertNoResend, assertMode, clampOptions, classifyRequest, buildRequestContext, isAllowedNavigation, createStopWatcher, assertNoStopFile, createErrorBreaker, createRateLimiter, isProductionHost } from "../core/safety.mjs";

const cfg = loadConfig();
const env = { NEXT_PUBLIC_SITE_URL: "https://e-dome.ch", NEXT_PUBLIC_SUPABASE_URL: "https://abcdefgh.supabase.co" };
const ctx = buildRequestContext(cfg.targets, env);

test("cibles locales acceptées", () => {
  for (const t of ["http://localhost:3002", "http://127.0.0.1:3002", "https://localhost"]) assert.ok(assertAllowedTarget(t, cfg.targets, env));
});

test("domaines de production et *.vercel.app refusés", () => {
  for (const t of ["https://plateforme.vercel.app", "https://plateforme-git-feat.vercel.app", "https://e-dome.ch", "https://www.e-dome.ch"]) {
    assert.throws(() => assertAllowedTarget(t, cfg.targets, env), (e) => e.code === "target_production", t);
  }
});

test("hôte hors liste blanche refusé", () => {
  for (const t of ["https://example.com", "http://192.168.1.10:3002", "http://localhost.evil.com"]) {
    assert.throws(() => assertAllowedTarget(t, cfg.targets, env), (e) => e.code === "target_not_whitelisted", t);
  }
  assert.throws(() => assertAllowedTarget("ftp://localhost", cfg.targets, env), (e) => e.code === "target_protocol");
  assert.throws(() => assertAllowedTarget("pas une url", cfg.targets, env), (e) => e.code === "target_invalid");
});

test("isProductionHost : suffixes et hôte lu dans l'environnement", () => {
  assert.equal(isProductionHost("x.vercel.app", cfg.targets, env), true);
  assert.equal(isProductionHost("e-dome.ch", cfg.targets, env), true);
  assert.equal(isProductionHost("localhost", cfg.targets, env), false);
});

test("RESEND_API_KEY présente → refus, sans afficher la valeur", () => {
  const secret = "re_ABCDEFGHIJKLMNOPQRSTUV";
  assert.throws(() => assertNoResend({ process: { RESEND_API_KEY: secret }, ".env.local": {} }), (e) => e.code === "resend_present" && !e.message.includes(secret) && e.message.includes("process"));
  assert.throws(() => assertNoResend({ process: {}, ".env.local": parseEnv(`RESEND_API_KEY="${secret}"`) }), (e) => e.code === "resend_present" && e.message.includes(".env.local") && !e.message.includes(secret));
  assert.ok(assertNoResend({ process: { RESEND_API_KEY: "" }, ".env.local": {} }));
});

test("mode écriture refusé sans LAB_ALLOW_WRITES, et sans cible de test", () => {
  assert.equal(assertMode("lecture", {}, cfg.targets, "http://localhost:3002"), "lecture");
  assert.throws(() => assertMode("ecriture", {}, cfg.targets, "http://localhost:3002"), (e) => e.code === "writes_not_allowed");
  assert.throws(() => assertMode("ecriture", { LAB_ALLOW_WRITES: "1" }, cfg.targets, "http://localhost:3002"), (e) => e.code === "no_test_target");
  assert.throws(() => assertMode("n_importe", {}, cfg.targets, "x"), (e) => e.code === "mode_unknown");
});

test("plafonds de concurrence et de durée", () => {
  const r = clampOptions({ agents: 12, concurrency: 50, minutes: 999 }, cfg.limits);
  assert.equal(r.concurrency, cfg.limits.concurrency.max);
  assert.equal(r.minutes, cfg.limits.minutes.max);
  assert.equal(r.warnings.length, 2);
  const d = clampOptions({}, cfg.limits);
  assert.equal(d.concurrency, 5);
  assert.equal(clampOptions({ agents: 3, concurrency: 8 }, cfg.limits).concurrency, 3);
  assert.throws(() => clampOptions({ agents: -1 }, cfg.limits), (e) => e.code === "limit_invalid");
  assert.ok(cfg.limits.concurrency.max <= 10);
});

test("requêtes : écritures, server actions, /api/track, /api/ai, Supabase", () => {
  const C = (method, url, headers) => classifyRequest({ method, url, headers }, ctx);
  assert.deepEqual(C("GET", "http://localhost:3002/explorer"), { allow: true });
  assert.deepEqual(C("HEAD", "http://127.0.0.1:3002/"), { allow: true });
  assert.equal(C("POST", "http://localhost:3002/explorer").rule, "methode-ecriture");
  assert.equal(C("OPTIONS", "http://localhost:3002/").rule, "methode-ecriture");
  assert.equal(C("POST", "http://localhost:3002/publier", { "Next-Action": "abc" }).rule, "server-action");
  assert.equal(C("GET", "http://localhost:3002/x", { "next-action": "abc" }).rule, "server-action");
  assert.equal(C("GET", "http://localhost:3002/api/track").rule, "chemin-interdit");
  assert.equal(C("POST", "http://localhost:3002/api/track").rule, "methode-ecriture");
  assert.equal(C("GET", "http://localhost:3002/api/ai/chat").rule, "chemin-interdit");
  assert.equal(C("GET", "http://localhost:3002/admin").rule, "chemin-interdit");
  assert.equal(C("GET", "http://localhost:3002/auth/callback?code=1").rule, "chemin-interdit");
  assert.deepEqual(C("GET", "http://localhost:3002/apiculture"), { allow: true });
  assert.equal(C("POST", "https://abcdefgh.supabase.co/rest/v1/inquiries").rule, "supabase-ecriture");
  assert.equal(C("PATCH", "https://abcdefgh.supabase.co/rest/v1/inquiries").rule, "supabase-ecriture");
  assert.equal(C("GET", "https://abcdefgh.supabase.co/auth/v1/user").rule, "supabase-hors-lecture");
  assert.deepEqual(C("GET", "https://abcdefgh.supabase.co/storage/v1/object/public/property-images/a.jpg"), { allow: true });
  assert.equal(C("GET", "https://plateforme.vercel.app/").rule, "hote-production");
  assert.equal(C("GET", "https://e-dome.ch/").rule, "hote-production");
  assert.equal(C("GET", "https://tracker.example.net/p.gif").rule, "hote-hors-liste");
  assert.equal(C("GET", "https://autre.supabase.co/rest/v1/x").rule, "hote-hors-liste");
  assert.deepEqual(C("GET", "https://cdnjs.cloudflare.com/ajax/libs/x.js"), { allow: true });
});

test("navigation d'agent : même origine seulement", () => {
  const T = "http://localhost:3002";
  assert.equal(isAllowedNavigation("/tarifs", T, ctx), true);
  assert.equal(isAllowedNavigation("https://e-dome.ch/tarifs", T, ctx), false);
  assert.equal(isAllowedNavigation("http://localhost:4000/", T, ctx), false);
  assert.equal(isAllowedNavigation("/api/track", T, ctx), false);
  assert.equal(isAllowedNavigation("mailto:a@b.ch", T, ctx), false);
});

test("arrêt d'urgence : le fichier STOP arrête une boucle factice", async () => {
  const dir = mkdtempSync(join(tmpdir(), "lab-stop-"));
  const stopFile = join(dir, "STOP");
  try {
    assertNoStopFile(stopFile);
    let reason = null;
    const w = createStopWatcher(stopFile, { pollMs: 20, onStop: (r) => (reason = r) });
    let iterations = 0;
    setTimeout(() => writeFileSync(stopFile, ""), 120);
    const t0 = Date.now();
    while (!w.stopped && Date.now() - t0 < 3000) {
      iterations++;
      await new Promise((r) => setTimeout(r, 10));
    }
    assert.equal(w.stopped, true);
    assert.equal(reason, "fichier STOP");
    assert.ok(iterations > 0 && Date.now() - t0 < 2000);
    assert.throws(() => assertNoStopFile(stopFile), (e) => e.code === "stop_present");
    w.dispose();
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("disjoncteur 5xx et limiteur de débit", async () => {
  let t = 0;
  const b = createErrorBreaker({ windowMs: 60000, rate: 0.2, minSamples: 10 }, () => t);
  for (let i = 0; i < 10; i++) b.record(200);
  assert.equal(b.tripped(), false);
  for (let i = 0; i < 5; i++) b.record(503);
  assert.equal(b.tripped(), true);
  t = 120000;
  b.record(200);
  assert.equal(b.tripped(), false);
  let now = 0;
  const slept = [];
  const take = createRateLimiter(2, () => now, async (ms) => { slept.push(ms); now += ms; });
  for (let i = 0; i < 4; i++) await take();
  assert.ok(now >= 900, `4 jetons à 2/s doivent prendre ≈ 1 s (vu ${now} ms)`);
});
