import "./no-network.mjs";
import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, rmSync, existsSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { createJournal, validateEvent, redact } from "../core/journal.mjs";
import { createLedger } from "../core/ledger.mjs";
import { readEvents, aggregate, compare } from "../analysis/aggregate.mjs";
import { signatureOf, isProblem } from "../analysis/signature.mjs";
import { generatePopulation } from "../personas/generate.mjs";
import { buildReport } from "../report/build.mjs";

function fakeRun(dir, { withBug = true } = {}) {
  const j = createJournal(join(dir, "events.jsonl"), { campaign: "c-test", level: 1 });
  const pop = generatePopulation({ seed: 42, count: 3, campaign: "test" });
  j.campaignEvent("campaign_start", { target: "http://localhost:3002", seed: 42, agents: 3, concurrency: 2, minutes: 1, mode: "lecture", populationFingerprint: pop.fingerprint });
  pop.personas.forEach((p) => j.write(p.id, null, "agent_spawn", null, { persona: p }));
  pop.personas.forEach((p, i) => {
    const e = j.session(p.id, `s-${i}`);
    e("session_start", null, { goals: p.goals });
    e("navigate", "/", { from: "/", to: "/", loadMs: 1200 });
    e("decision", "/", { choice: { kind: "link", name: "Tarifs", href: "/tarifs" } });
    e("navigate", "/tarifs", { from: "/", to: "/tarifs", loadMs: 4200 });
    e("slow_page", "/tarifs", { loadMs: 4200, thresholdMs: 3000 });
    e("blocked_request", "/tarifs", { method: "POST", host: "localhost:3002", path: "/api/track", rule: "methode-ecriture" });
    e("console_error", "/tarifs", { message: "Failed to load resource: net::ERR_BLOCKED_BY_CLIENT", labInduced: true });
    if (withBug) e("page_error", "/tarifs", { message: `Boom ${i} at http://localhost:3002/explorer/3770d811-33ca-4abe-967c-87aecd4b78c1` });
    e("http_error", "/explorer/[id]", { status: 404, path: `/explorer/${i}1111111-1111-1111-1111-111111111111`, method: "GET", resource: "document" });
    e("session_end", "/tarifs", { result: i === 0 ? "abandon" : "success", reason: i === 0 ? "frustration" : null, steps: 3, durationMs: 10000 + i, pages: ["/", "/tarifs"], goals: Object.fromEntries(p.goals.map((g) => [g, { success: i !== 0, steps: [] }])), lastEvents: ["navigate"] });
  });
  j.campaignEvent("oracle", { name: "property_events inchangé pendant la campagne", ok: true, before: 10, after: 10, createdSinceStart: 0 });
  j.campaignEvent("campaign_end", { results: {} });
  return j;
}

test("journal : schéma, seq croissant par session, secrets masqués", () => {
  const dir = mkdtempSync(join(tmpdir(), "lab-j-"));
  try {
    const j = createJournal(join(dir, "e.jsonl"), { campaign: "c-x" });
    const e = j.session("p-1", "s-1");
    e("navigate", "/", { to: "/" });
    e("action", "/", { kind: "fill", password: "secret", note: "jeton eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxMjM0NTY3ODkwIn0.abc" });
    assert.throws(() => e("type_inconnu", "/", {}));
    const lines = readFileSync(join(dir, "e.jsonl"), "utf8").trim().split("\n").map((l) => JSON.parse(l));
    assert.deepEqual(lines.map((l) => l.seq), [0, 1]);
    lines.forEach((l) => assert.deepEqual(validateEvent(l), []));
    assert.equal(lines[1].data.password, "[masqué]");
    assert.ok(!JSON.stringify(lines).includes("eyJhbGciOiJIUzI1NiJ9.eyJzdWIi"));
    assert.equal(redact({ apiKey: "x" }).apiKey, "[masqué]");
    const led = createLedger(join(dir, "ledger.jsonl"));
    led.record({ kind: "user", id: "u1", password: "pw" });
    assert.equal(led.entries()[0].password, undefined);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("agrégation : regroupement par signature, gravité, effets du labo exclus", () => {
  const dir = mkdtempSync(join(tmpdir(), "lab-a-"));
  try {
    fakeRun(dir);
    const events = readEvents(join(dir, "events.jsonl"));
    events.forEach((e) => assert.deepEqual(validateEvent(e), [], e.type));
    const s = aggregate(events, { routes: { public: ["/", "/tarifs", "/aide"] } });
    const pe = s.problems.find((p) => p.type === "page_error");
    assert.equal(pe.count, 3, "3 exceptions aux numéros différents → une seule signature");
    assert.equal(pe.agents, 3);
    assert.equal(pe.severity, "bloquant");
    assert.equal(s.problems[0].severity, "bloquant", "tri par gravité");
    assert.equal(s.problems.find((p) => p.type === "http_error").count, 3);
    assert.ok(!s.problems.some((p) => p.type === "console_error"), "erreur causée par le blocage exclue");
    assert.equal(s.blocked.total, 3);
    assert.equal(s.abandons.total, 1);
    assert.deepEqual(s.coverage.undiscovered, ["/aide"]);
    assert.ok(s.problems.some((p) => p.type === "slow_page"));
    assert.equal(signatureOf({ type: "http_error", page: "/x/12", data: { status: 404, path: "/x/12?a=1" } }), "http_error|/x/[n]|404 /x/[n]");
    assert.equal(isProblem({ type: "session_end", data: { result: "success" } }), false);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("rapport HTML autonome et comparaison de deux campagnes", () => {
  const a = mkdtempSync(join(tmpdir(), "lab-r1-"));
  const b = mkdtempSync(join(tmpdir(), "lab-r2-"));
  try {
    fakeRun(a, { withBug: true });
    buildReport(a);
    fakeRun(b, { withBug: false });
    const { file, comparison } = buildReport(b, { compareWith: a });
    assert.ok(existsSync(file) && existsSync(join(b, "summary.json")));
    const html = readFileSync(file, "utf8");
    assert.match(html, /<html lang="fr">/);
    for (const h of ["Vue d'ensemble", "Problèmes", "Entonnoirs par rôle", "Pages", "Parcours", "Agents", "Comparaison"]) assert.ok(html.includes(h), h);
    assert.ok(html.includes("#0d5f58"));
    assert.ok(!/<(script|link)[^>]+(src|href)="https?:/i.test(html), "aucune ressource réseau");
    assert.equal(comparison.samePopulation, true);
    assert.equal(comparison.resolved.length, 1);
    assert.equal(comparison.firstDecisionMatch.same, 3);
  } finally {
    rmSync(a, { recursive: true, force: true });
    rmSync(b, { recursive: true, force: true });
  }
});
