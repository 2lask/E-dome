import "./no-network.mjs";
import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, rmSync, mkdirSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { parseCssColor, compositeOver, contrastRatio, relativeLuminance, toHex, requiredRatio, isLargeText, nearestPaletteColor, isAllowedRadius, clsFromEntries, parseDesignTokens } from "../observers/design-math.mjs";
import { auditScript, loadDesignTokens, createDesignAuditor } from "../observers/design-audit.mjs";
import { designSeverity, pageScore } from "../analysis/design-rules.mjs";
import { signatureOf, severityOf, isProblem, problemType, TYPE_LABELS } from "../analysis/signature.mjs";
import { createJournal } from "../core/journal.mjs";
import { readEvents, aggregate } from "../analysis/aggregate.mjs";
import { generatePopulation } from "../personas/generate.mjs";
import { buildReport } from "../report/build.mjs";

const near = (a, b, eps = 0.01) => assert.ok(Math.abs(a - b) <= eps, `${a} ≉ ${b}`);

test("contraste : valeurs WCAG de référence et paires de DESIGN.md", () => {
  const white = parseCssColor("#fff");
  const black = parseCssColor("#000000");
  near(contrastRatio(white, black), 21);
  near(contrastRatio(black, white), 21);
  near(contrastRatio(white, white), 1);
  near(relativeLuminance(white), 1);
  // DESIGN.md §1.5 : encre sur blanc 17,2 ; léman sur blanc 7,5 ; gris légende sur blanc 5,7 ; #8a857c 3,4
  near(contrastRatio(parseCssColor("#1c1b18"), white), 17.2, 0.1);
  near(contrastRatio(parseCssColor("#0d5f58"), white), 7.5, 0.1);
  near(contrastRatio(parseCssColor("#6b665e"), white), 5.7, 0.1);
  near(contrastRatio(parseCssColor("#8a857c"), white), 3.6, 0.2);
  near(contrastRatio(parseCssColor("#767676"), white), 4.54, 0.02); // gris AA limite classique
});

test("contraste : seuils AA selon la taille et la graisse", () => {
  assert.equal(requiredRatio(16, 400), 4.5);
  assert.equal(requiredRatio(24, 400), 3);
  assert.equal(requiredRatio(19, 700), 3);
  assert.equal(requiredRatio(19, 600), 4.5);
  assert.equal(isLargeText(18.66, 700), true);
  assert.equal(isLargeText(18, 700), false);
});

test("analyse des couleurs CSS (hex, rgb, rgba, syntaxe moderne, transparent)", () => {
  assert.deepEqual(parseCssColor("#0d5f58"), { r: 13, g: 95, b: 88, a: 1 });
  assert.deepEqual(parseCssColor("#fff8"), { r: 255, g: 255, b: 255, a: 0x88 / 255 });
  assert.deepEqual(parseCssColor("rgb(28, 27, 24)"), { r: 28, g: 27, b: 24, a: 1 });
  assert.deepEqual(parseCssColor("rgba(28, 27, 24, 0.04)"), { r: 28, g: 27, b: 24, a: 0.04 });
  assert.deepEqual(parseCssColor("rgb(28 27 24 / 40%)"), { r: 28, g: 27, b: 24, a: 0.4 });
  assert.deepEqual(parseCssColor("transparent"), { r: 0, g: 0, b: 0, a: 0 });
  assert.equal(parseCssColor("oklch(0.6 0.1 180)"), null); // converti dans la page par le canevas
  assert.equal(parseCssColor("#ggg"), null);
  assert.equal(toHex({ r: 13.4, g: 95, b: 87.6 }), "#0d5f58");
});

test("composition alpha : calques transparents posés sur un fond", () => {
  const white = { r: 255, g: 255, b: 255, a: 1 };
  // noir à 50 % sur blanc = gris moyen
  const mid = compositeOver({ r: 0, g: 0, b: 0, a: 0.5 }, white);
  near(mid.r, 127.5);
  near(mid.a, 1);
  // opaque masque le fond
  assert.deepEqual(compositeOver({ r: 10, g: 20, b: 30, a: 1 }, white), { r: 10, g: 20, b: 30, a: 1 });
  // transparent laisse le fond
  assert.deepEqual(compositeOver({ r: 0, g: 0, b: 0, a: 0 }, white), white);
  // deux calques semi-transparents sur un fond transparent : alpha cumulé
  const two = compositeOver({ r: 255, g: 0, b: 0, a: 0.5 }, { r: 0, g: 0, b: 255, a: 0.5 });
  near(two.a, 0.75);
  near(two.r, 170);
  near(two.b, 85);
  // texte encre à 60 % d'opacité sur blanc : contraste nettement plus bas
  const ink = parseCssColor("#1c1b18");
  const faded = compositeOver({ ...ink, a: 0.6 }, white);
  assert.ok(contrastRatio(faded, white) < 6 && contrastRatio(faded, white) > 4);
});

test("palette, rayons et CLS", () => {
  const pal = [{ hex: "#0d5f58", r: 13, g: 95, b: 88, names: ["--leman"] }, { hex: "#ffffff", r: 255, g: 255, b: 255, names: ["--surface"] }];
  assert.equal(nearestPaletteColor({ r: 14, g: 96, b: 88 }, pal).dist, 1);
  assert.equal(nearestPaletteColor({ r: 14, g: 96, b: 88 }, pal).color.hex, "#0d5f58");
  assert.ok(nearestPaletteColor({ r: 200, g: 0, b: 0 }, pal).dist > 3);
  const allowed = [6, 10, 14];
  assert.equal(isAllowedRadius(0, allowed, 100, 40), true);
  assert.equal(isAllowedRadius(10, allowed, 100, 40), true);
  assert.equal(isAllowedRadius(10.4, allowed, 100, 40), true);
  assert.equal(isAllowedRadius(20, allowed, 100, 40), true); // pilule : rayon = moitié de la hauteur
  assert.equal(isAllowedRadius(9999, allowed, 300, 300), true);
  assert.equal(isAllowedRadius(16, allowed, 300, 200), false);
  assert.equal(isAllowedRadius(3, allowed, 100, 100), false);
  // CLS : fenêtres de session, saisies récentes ignorées
  assert.equal(clsFromEntries([]), 0);
  assert.equal(clsFromEntries([{ t: 0, value: 0.05 }, { t: 500, value: 0.05 }, { t: 900, value: 0.02 }]), 0.12);
  assert.equal(clsFromEntries([{ t: 0, value: 0.05 }, { t: 3000, value: 0.06 }]), 0.06); // deux fenêtres, on garde la pire
  assert.equal(clsFromEntries([{ t: 0, value: 0.3, input: true }, { t: 100, value: 0.01 }]), 0.01);
});

test("tokens : analyse d'un extrait et de src/app/globals.css", () => {
  const css = `@import "tailwindcss";
  :root { --ink: #1c1b18; --paper: #f7f6f3; --primary: var(--leman); --leman: #0d5f58; --hover: rgba(28, 27, 24, 0.04);
    --radius: 0.625rem; --font-sans: var(--font-geist-sans), ui-sans-serif, "Segoe UI", sans-serif; /* --faux: #123456; */ }
  @theme inline { --color-primary: var(--primary); --radius-sm: 6px; --radius-xl: 14px; --font-sans: var(--font-sans); }
  .dark { --ink: #ffffff; }`;
  const t = parseDesignTokens(css);
  const hexes = t.colors.map((c) => c.hex).sort();
  assert.deepEqual(hexes, ["#0d5f58", "#1c1b18", "#f7f6f3"]); // rgba(…) = encre : même hex ; le commentaire et .dark sont ignorés
  assert.ok(t.colors.find((c) => c.hex === "#0d5f58").names.includes("--primary"));
  assert.deepEqual(t.radii, [6, 10, 14]);
  assert.ok(t.fonts.includes("segoe ui") && t.fonts.includes("ui-sans-serif"));
  assert.deepEqual(t.fontVars, ["--font-geist-sans"]);
  assert.equal(t.fontTokens.find((f) => f.name === "--font-sans").first, null); // police définie à l'exécution

  const real = loadDesignTokens();
  assert.equal(real.source, "src/app/globals.css");
  const realHex = real.colors.map((c) => c.hex);
  // Palette v3 « Graphite & verre » (DESIGN.md v3).
  for (const h of ["#15171b", "#f5f6f8", "#ffffff", "#0d5f58", "#86590b", "#5d646e"]) assert.ok(realHex.includes(h), `token ${h} absent`);
  for (const r of [6, 10, 14]) assert.ok(real.radii.includes(r), `rayon ${r} absent`);
  assert.ok(real.fontVars.includes("--font-geist-sans"));
});

test("script injecté : source autonome et syntaxiquement valide", () => {
  const src = auditScript({ palette: [], radii: [6], fonts: [], fontVars: [], fontTokens: [], mobile: true, maxElements: 10, maxTexts: 10, maxGroups: 10, clsThreshold: 0.1 });
  assert.doesNotThrow(() => new Function(src)); // compile (non exécuté : pas de DOM)
  for (const fn of ["parseCssColor", "compositeOver", "contrastRatio", "clsFromEntries", "auditInPage"]) assert.ok(src.includes(`function ${fn}`), fn);
  const aud = createDesignAuditor({ tokens: { colors: [], radii: [], fonts: [], fontVars: [] }, widths: [1440, 390] });
  assert.equal(aud.shouldAudit("http://localhost:3002/explorer/3770d811-33ca-4abe-967c-87aecd4b78c1?x=1", 390), true);
  assert.equal(aud.shouldAudit("http://localhost:3002/", 820), false); // largeur non auditée
  assert.equal(aud.keyOf("http://localhost:3002/explorer/3770d811-33ca-4abe-967c-87aecd4b78c1?x=1", 390), "/explorer/[id]|390");
});

test("gravités et score de page", () => {
  assert.equal(designSeverity("contrast", { value: 1.3, required: 4.5 }), "bloquant");
  assert.equal(designSeverity("contrast", { value: 3.2, required: 4.5 }), "majeur");
  assert.equal(designSeverity("contrast", { value: 4.1, required: 4.5 }), "mineur");
  assert.equal(designSeverity("contrast", { value: 2.5, required: 3 }), "mineur");
  assert.equal(designSeverity("touch_target", { value: 20, spaced: false }), "majeur");
  assert.equal(designSeverity("touch_target", { value: 20, spaced: true }), "mineur");
  assert.equal(designSeverity("touch_target", { value: 36 }), "mineur");
  assert.equal(designSeverity("small_text", { value: 9 }), "majeur");
  assert.equal(designSeverity("small_text", { value: 11 }), "mineur");
  assert.equal(designSeverity("page_overflow", { scrollable: true }), "majeur");
  assert.equal(designSeverity("page_overflow", { scrollable: false }), "mineur");
  assert.equal(designSeverity("field_label", { placeholderOnly: true }), "mineur");
  assert.equal(designSeverity("field_label", {}), "majeur");
  assert.equal(designSeverity("layout_shift", { value: 0.3 }), "majeur");
  assert.equal(designSeverity("img_stretched", { value: 0.08 }), "mineur");
  for (const r of ["palette", "radius", "font"]) assert.equal(designSeverity(r, {}), "coherence");
  assert.equal(pageScore([]), 100);
  assert.equal(pageScore(["bloquant", "majeur", "mineur"]), 69);
  assert.equal(pageScore(Array(50).fill("coherence")), 90); // la cohérence pèse 10 points au plus
  assert.equal(pageScore(Array(10).fill("bloquant")), 0);
});

test("signatures : constats design regroupés par règle, page et élément, toutes largeurs confondues", () => {
  const e = (width, extra = {}) => ({ type: "design_issue", page: "/tarifs", data: { rule: "contrast", width, key: "main > p.lead #8a857c/#ffffff", value: 3.4, required: 4.5, severity: "majeur", ...extra } });
  assert.equal(isProblem(e(1440)), true);
  assert.equal(problemType(e(1440)), "design_contrast");
  assert.equal(signatureOf(e(1440)), "design_contrast|/tarifs|main > p.lead #8a857c/#ffffff");
  assert.equal(signatureOf(e(1440)), signatureOf(e(390)));
  assert.notEqual(signatureOf(e(390)), signatureOf({ ...e(390), page: "/aide" }));
  assert.equal(severityOf(e(1440)), "majeur");
  assert.equal(severityOf({ type: "design_issue", page: "/", data: { rule: "palette", key: "text #123456" } }), "coherence");
  assert.equal(TYPE_LABELS.design_touch_target, "Cible tactile trop petite");
});

test("agrégat et rapport : vue Design et accessibilité, problèmes fonctionnels inchangés", () => {
  const dir = mkdtempSync(join(tmpdir(), "lab-design-"));
  try {
    mkdirSync(join(dir, "shots"));
    const j = createJournal(join(dir, "events.jsonl"), { campaign: "c-design", level: 1 });
    const pop = generatePopulation({ seed: 42, count: 1, campaign: "design" });
    j.campaignEvent("campaign_start", { target: "http://localhost:3002", seed: 42, agents: 1, concurrency: 1, minutes: 1, mode: "lecture", populationFingerprint: pop.fingerprint, designAudit: { widths: [1440, 390], sweep: true, reference: { source: "src/app/globals.css", colors: 30, radii: [6, 10, 14] } } });
    j.write(pop.personas[0].id, null, "agent_spawn", null, { persona: pop.personas[0] });
    const a = j.session(pop.personas[0].id, "s-1");
    a("session_start", null, {});
    a("navigate", "/", { from: "/", to: "/", loadMs: 900 });
    a("slow_page", "/", { loadMs: 5000, thresholdMs: 3000 });
    const sw = j.session("labo", "sweep-390");
    for (const [page, width, who] of [["/", 1440, a], ["/", 390, sw], ["/aide", 390, sw]]) {
      who("design_audit", page, { width, texts: 40, indeterminate: { image: 2 }, cls: 0 });
      who("design_issue", page, { rule: "small_text", width, key: "nav > a > span 11px", selector: "nav > a > span", measured: "11 px", expected: "≥ 12 px", value: 11, occurrences: 5, severity: "mineur" });
    }
    sw("design_issue", "/aide", { rule: "contrast", width: 390, key: "main > p #8a857c/#ffffff", selector: "main > p", measured: "3,4:1", value: 3.4, required: 4.5, occurrences: 2, severity: "majeur" });
    sw("design_issue", "/aide", { rule: "palette", width: 390, key: "text #123456", selector: "main > p", measured: "#123456 (texte)", value: 1, occurrences: 7, severity: "coherence" });
    a("session_end", "/", { result: "success", steps: 1, durationMs: 1000, pages: ["/"], goals: {} });
    j.campaignEvent("campaign_end", {});

    const sum = aggregate(readEvents(join(dir, "events.jsonl")), { routes: { public: ["/", "/aide", "/tarifs"] } });
    assert.equal(sum.problems.length, 1, "seule la page lente reste un problème fonctionnel");
    assert.equal(sum.agents[0].problems, 1);
    const d = sum.design;
    assert.ok(d);
    assert.equal(d.totals.audits, 3);
    assert.equal(d.totals.unique, 4); // texte petit sur / et /aide, contraste, palette
    assert.equal(d.totals.bySeverity.coherence, 1);
    const home = d.findings.find((f) => f.page === "/" && f.type === "design_small_text");
    assert.deepEqual(home.widths, [1440, 390]); // fusion des deux largeurs
    assert.equal(home.count, 10);
    assert.equal(d.fixFirst[0].rule, "contrast"); // majeur avant mineur
    assert.equal(d.fixFirst[1].pages.length, 2); // même élément sur deux pages = un seul correctif
    assert.ok(!d.fixFirst.some((c) => c.coherence));
    const aide = d.pages.find((p) => p.page === "/aide" && p.width === 390);
    assert.equal(aide.score, 89); // 100 − 8 (majeur) − 3 (mineur) − 0,5 (cohérence), arrondi
    assert.equal(d.coverage.knownAudited[390], 2);
    assert.equal(d.coverage.knownAudited[1440], 1);

    const { file } = buildReport(dir);
    const html = readFileSync(file, "utf8");
    assert.ok(html.includes('id="design"'));
    assert.ok(html.includes("À corriger en premier"));
    assert.ok(html.includes("Scores par page"));
    assert.ok(html.includes("Avertissements de cohérence"));
    assert.ok(!/https?:\/\/(?!localhost)[^"'\s<]+\.(css|js)/.test(html), "rapport autonome");
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
