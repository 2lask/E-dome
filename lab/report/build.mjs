#!/usr/bin/env node
// Rapport HTML statique et autonome d'une campagne (docs/LABO-IA.md §6).
//   npm run lab:report                 → dernière campagne
//   npm run lab:report -- <dossier>    → campagne donnée
//   npm run lab:report -- <dossier> --compare <autre dossier>
// Aucune ressource réseau : CSS inline, graphiques en barres HTML/SVG, captures en data URI.
import { readFileSync, writeFileSync, existsSync, readdirSync, statSync } from "node:fs";
import { join, resolve, basename } from "node:path";
import { pathToFileURL } from "node:url";
import { LAB_DIR, loadConfig } from "../core/env.mjs";
import { readEvents, aggregate, compare } from "../analysis/aggregate.mjs";
import { SEVERITY_LABELS } from "../analysis/signature.mjs";
import { ROLE_LABELS } from "../personas/dimensions.mjs";

/** Feuille de style commune aux rapports du labo (niveau 1 et simulation du niveau 0). */
export const REPORT_CSS = `:root{--bg:#f7f7f5;--surface:#fff;--ink:#1c1f1e;--muted:#5d6563;--line:#e3e5e2;--accent:#0d5f58;--accent-soft:#e3efed;
--crit:#a3261d;--crit-bg:#fbeae8;--serious:#9a4a00;--serious-bg:#fdf0e1;--warn:#6d5a00;--warn-bg:#fbf5d9;--info:#3f4a48;--info-bg:#eef0ef;--ok:#1f6b3a;--ok-bg:#e6f3ea}
*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--ink);font:15px/1.5 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif}
header{background:var(--surface);border-bottom:1px solid var(--line);padding:20px 16px}
.wrap{max-width:1180px;margin:0 auto;padding:0 16px}
h1{font-family:Georgia,"Times New Roman",serif;font-weight:600;font-size:26px;margin:0 0 4px}
h2{font-family:Georgia,"Times New Roman",serif;font-weight:600;font-size:20px;margin:36px 0 12px;padding-top:8px}
h3{font-size:15px;margin:0 0 6px}
nav.tabs{display:flex;flex-wrap:wrap;gap:6px;margin-top:14px}
nav.tabs a{color:var(--accent);text-decoration:none;border:1px solid var(--line);border-radius:999px;padding:4px 12px;font-size:13px;background:var(--surface)}
nav.tabs a:hover{background:var(--accent-soft)}
.muted{color:var(--muted)}.small{font-size:12px}.mono{font-family:ui-monospace,Consolas,monospace;font-size:13px}
.tiles{display:grid;grid-template-columns:repeat(auto-fill,minmax(170px,1fr));gap:10px;margin-top:16px}
.tile{background:var(--surface);border:1px solid var(--line);border-radius:10px;padding:12px 14px}
.tile .k{font-size:12px;color:var(--muted);text-transform:uppercase;letter-spacing:.04em}.tile .v{font-size:26px;font-weight:600;color:var(--ink)}.tile .s{font-size:12px;color:var(--muted)}
.card{background:var(--surface);border:1px solid var(--line);border-radius:10px;padding:14px 16px;margin-bottom:10px}
.verdict li{margin:4px 0}
.grid2{display:grid;grid-template-columns:repeat(auto-fit,minmax(320px,1fr));gap:10px}
.funnels{display:grid;grid-template-columns:repeat(auto-fit,minmax(340px,1fr));gap:10px}
.frow{display:grid;grid-template-columns:minmax(120px,1.4fr) 2fr 56px;gap:10px;align-items:center;margin:6px 0;font-size:13px}
.bar{height:10px;background:var(--accent-soft);border-radius:4px;overflow:hidden;min-width:60px}.bar-fill{display:block;height:100%;background:var(--accent);border-radius:0 4px 4px 0}
.tablewrap{overflow-x:auto;background:var(--surface);border:1px solid var(--line);border-radius:10px}
table{border-collapse:collapse;width:100%;font-size:13px}th,td{padding:8px 10px;border-bottom:1px solid var(--line);text-align:left;vertical-align:top}
th{font-size:12px;color:var(--muted);font-weight:600;background:#fafaf8;position:sticky;top:0}
td.num,th.num{text-align:right;white-space:nowrap}td.warn{color:var(--serious)}td.detail{max-width:360px;word-break:break-word}
.sev,.res{display:inline-block;font-size:11px;font-weight:600;padding:2px 8px;border-radius:999px;white-space:nowrap}
.sev-bloquant{background:var(--crit-bg);color:var(--crit)}.sev-majeur{background:var(--serious-bg);color:var(--serious)}.sev-mineur{background:var(--warn-bg);color:var(--warn)}.sev-cosmetique{background:var(--info-bg);color:var(--info)}.sev-coherence{background:var(--accent-soft);color:var(--accent)}
.res-success{background:var(--ok-bg);color:var(--ok)}.res-abandon{background:var(--serious-bg);color:var(--serious)}.res-timeout,.res-not_started,.res-killed,.res-blocked{background:var(--info-bg);color:var(--info)}.res-error{background:var(--crit-bg);color:var(--crit)}
.heat{display:inline-block;min-width:42px;text-align:center;border-radius:4px;padding:1px 6px;background:color-mix(in srgb,var(--serious) calc(var(--h)*55%),#fff);color:var(--ink)}
img.shot{display:block;max-width:520px;width:100%;border:1px solid var(--line);border-radius:6px;margin-top:6px}
details summary{cursor:pointer;color:var(--accent)}
.timeline{display:flex;flex-wrap:wrap;gap:4px;align-items:center;margin-top:6px}.chip{font-family:ui-monospace,Consolas,monospace;font-size:12px;background:var(--accent-soft);color:var(--accent);border-radius:4px;padding:1px 6px}.arrow{color:var(--muted);font-size:12px}
.filters{display:flex;flex-wrap:wrap;gap:8px;margin-bottom:8px}.filters select{font:inherit;font-size:13px;padding:4px 8px;border:1px solid var(--line);border-radius:6px;background:var(--surface)}
.cover{display:flex;flex-wrap:wrap;gap:6px}.cover span{font-family:ui-monospace,Consolas,monospace;font-size:12px;border-radius:4px;padding:2px 8px}
.cover .yes{background:var(--accent-soft);color:var(--accent)}.cover .no{background:var(--info-bg);color:var(--muted);text-decoration:line-through}
footer{margin:40px 0;color:var(--muted);font-size:12px}
.score{display:inline-block;min-width:44px;text-align:center;font-weight:600;border-radius:6px;padding:2px 6px}
.score-ok{background:var(--ok-bg);color:var(--ok)}.score-mid{background:var(--warn-bg);color:var(--warn)}.score-bad{background:var(--crit-bg);color:var(--crit)}
.fix{display:grid;grid-template-columns:28px 1fr 260px;gap:12px;align-items:start}.fix .rank{font-size:20px;font-weight:600;color:var(--muted)}
.fix img.shot{max-width:260px;margin-top:0}
.shots{display:grid;grid-template-columns:repeat(auto-fill,minmax(240px,1fr));gap:10px}.shots figure{margin:0}.shots img{width:100%;border:1px solid var(--line);border-radius:6px;display:block}.shots figcaption{font-size:12px;color:var(--muted);margin-top:4px}
@media (max-width:760px){.fix{grid-template-columns:24px 1fr}.fix .shotcol{grid-column:2}}
@media (max-width:640px){.frow{grid-template-columns:1fr 1fr 44px}h1{font-size:22px}}
`;

export const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
export const pct = (x) => `${Math.round(x * 100)} %`;
const sec = (ms) => `${(ms / 1000).toFixed(1).replace(".", ",")} s`;
export const num = (n) => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, "'");

const RESULT_LABELS = { success: "Réussite", abandon: "Abandon", blocked: "Bloqué par la lecture seule", timeout: "Temps écoulé", killed: "Arrêté", error: "Erreur", not_started: "Non lancé", inconnu: "Inconnu" };
const REASON_LABELS = { frustration: "Frustration au-delà du seuil", patience: "Patience épuisée", boucle: "Boucle de navigation", sans_progres: "Aucun progrès", inscription_au_publier: "Inscription atteinte au clic sur « Publier le bien » (intention atteinte)", duree: "Durée de session atteinte", pas_max: "Nombre de pas maximal", duree_campagne: "Fin de campagne" };
const RULE_LABELS = { "methode-ecriture": "Méthode d'écriture (POST, PUT…)", "server-action": "Server action Next (en-tête Next-Action)", "chemin-interdit": "Chemin interdit (/api, /admin…)", "supabase-ecriture": "Écriture Supabase", "supabase-hors-lecture": "Supabase hors lecture publique", "hote-hors-liste": "Hôte hors liste blanche", "hote-production": "Hôte de production", websocket: "WebSocket", "navigation-interdite": "Navigation interdite", "schema-interdit": "Schéma interdit" };

/** Barre horizontale (une seule série, accent) avec info-bulle native. */
export function bar(value, max, label, tip) {
  const w = max > 0 ? Math.max(value > 0 ? 2 : 0, Math.round((value / max) * 100)) : 0;
  return `<div class="bar" title="${esc(tip ?? `${label} : ${value}`)}"><span class="bar-fill" style="width:${w}%"></span></div>`;
}

function shotData(runDir, file) {
  if (!file) return null;
  const p = join(runDir, file);
  if (!existsSync(p)) return null;
  return `data:image/jpeg;base64,${readFileSync(p).toString("base64")}`;
}

function sevBadge(s) {
  return `<span class="sev sev-${s}">${esc(SEVERITY_LABELS[s] ?? s)}</span>`;
}

const scoreBadge = (n) => `<span class="score ${n >= 85 ? "score-ok" : n >= 60 ? "score-mid" : "score-bad"}">${n}</span>`;
const frNum = (v) => String(v).replace(".", ",");
const REASON_INDET = { image: "texte sur image", gradient: "fond en dégradé", superposition: "calque superposé", filtre: "filtre ou mélange", texte_degrade: "texte en dégradé" };

/** Vue « Design et accessibilité » (option --design-audit). */
export function renderDesign(d, runDir) {
  const t = d.totals;
  const sev = t.bySeverity;
  const tiles = [
    ["Pages auditées", t.audits, `largeurs ${d.widths.join(" et ")} px`],
    ["Score moyen", t.avgScore ?? "—", "sur 100, par page et largeur"],
    ["Constats", t.unique - sev.coherence, `${sev.bloquant} bloquant(s) · ${sev.majeur} majeur(s) · ${sev.mineur} mineur(s)`],
    ["Cohérence", sev.coherence, "écarts à DESIGN.md (avertissements)"],
    ["Textes mesurés", num(t.textsChecked), `${num(t.indeterminateTotal)} contraste(s) indéterminable(s)`],
    ["Captures", t.shots, "éléments encadrés en rouge"],
  ];
  const where = (c) => {
    const pages = c.pages.length > 4 ? `${c.pages.slice(0, 4).join(", ")} et ${c.pages.length - 4} autre(s)` : c.pages.join(", ");
    return `<span class="mono">${esc(pages)}</span> · ${esc(c.widths.map((w) => `${w} px`).join(", "))}`;
  };
  const fix = d.fixFirst
    .map((c, i) => {
      const ex = c.example?.data ?? {};
      const img = shotData(runDir, c.shot);
      return `<div class="card fix"><div class="rank">${i + 1}</div><div>${sevBadge(c.severity)} <strong>${esc(c.label)}</strong>
        <div class="small">${where(c)}</div>
        <div class="mono small" style="margin-top:4px">${esc(ex.selector ?? "—")}</div>
        ${ex.sample ? `<div class="muted small">« ${esc(ex.sample)} »</div>` : ""}
        <div style="margin-top:4px">Mesuré : <strong>${esc(ex.measured ?? "")}</strong></div>
        <div class="muted small">Attendu : ${esc(ex.expected ?? "")} · ${c.occurrences} occurrence(s) sur ${c.pages.length} page(s)</div></div>
        <div class="shotcol">${img ? `<img class="shot" alt="Capture : ${esc(c.label)}" src="${img}">` : '<span class="muted small">pas de capture</span>'}</div></div>`;
    })
    .join("");
  const pageRows = d.pages
    .map((p) => {
      const indet = Object.entries(p.indeterminateByReason ?? {}).filter(([, v]) => v).map(([k, v]) => `${REASON_INDET[k] ?? k} ${v}`).join(", ");
      return `<tr><td class="mono">${esc(p.page)}</td><td class="num">${p.width} px</td><td>${scoreBadge(p.score)}</td><td class="num">${p.counts.bloquant}</td><td class="num">${p.counts.majeur}</td><td class="num">${p.counts.mineur}</td><td class="num">${p.counts.coherence}</td><td class="num">${p.cls === null || p.cls === undefined ? "—" : frNum(p.cls)}</td><td class="num" title="${esc(indet)}">${p.indeterminate}</td><td class="num">${p.texts}</td><td class="muted small">${esc(p.by)}</td></tr>`;
    })
    .join("");
  const maxRule = Math.max(1, ...d.rules.map((r) => r.unique));
  const ruleRows = d.rules.map((r) => `<div class="frow"><span class="flabel">${sevBadge(r.severity)} ${esc(r.label)}</span>${bar(r.unique, maxRule, r.label, `${r.label} : ${r.unique} constat(s) unique(s) sur ${r.pages} page(s), ${r.occurrences} occurrence(s)`)}<span class="num">${r.unique}</span></div>`).join("");
  const freqRows = d.frequent
    .map((c) => `<tr><td>${sevBadge(c.severity)}</td><td><strong>${esc(c.label)}</strong><div class="mono small">${esc(c.example?.data?.selector ?? c.target)}</div><div class="muted small">${where(c)}</div></td><td class="detail">${esc(c.example?.data?.measured ?? "")}</td><td class="num">${c.pages.length}</td><td class="num">${c.occurrences}</td><td class="small">${esc(c.widths.join(", "))}</td></tr>`)
    .join("");
  const shots = d.findings
    .filter((f) => f.shot)
    .map((f) => {
      const img = shotData(runDir, f.shot);
      const ex = f.example?.data ?? {};
      return img ? `<figure><img alt="Capture : ${esc(f.typeLabel)} sur ${esc(f.page)}" src="${img}"><figcaption>${sevBadge(f.severity)} ${esc(f.typeLabel)} · <span class="mono">${esc(f.page)}</span> · ${esc(ex.width)} px<br>${esc(ex.measured ?? "")}</figcaption></figure>` : "";
    })
    .join("");
  const listRows = (rows) =>
    rows
      .map((f) => {
        const ex = f.example?.data ?? {};
        return `<tr><td>${sevBadge(f.severity)}</td><td><strong>${esc(f.typeLabel)}</strong><div class="mono muted">${esc(f.page)}</div></td><td class="small">${esc((f.widths ?? []).join(", "))}</td><td class="mono small detail">${esc(ex.selector ?? "")}${ex.sample ? `<div class="muted">« ${esc(ex.sample)} »</div>` : ""}</td><td class="detail">${esc(ex.measured ?? "")}${ex.nearest ? `<div class="muted small">token le plus proche : ${esc(ex.nearest)}</div>` : ""}</td><td class="detail muted small">${esc(ex.expected ?? "")}</td><td class="num">${f.count}</td></tr>`;
      })
      .join("");
  const head = '<thead><tr><th>Gravité</th><th>Règle et page</th><th>Largeur</th><th>Élément</th><th>Mesuré</th><th>Attendu</th><th class="num">Occur.</th></tr></thead>';
  const errors = d.findings.filter((f) => f.severity !== "coherence");
  const coh = d.findings.filter((f) => f.severity === "coherence");
  const cov = d.widths.map((w) => `${w} px : ${d.coverage.knownAudited[w] ?? 0}/${d.coverage.known.length}`).join(" · ");
  const missing = d.widths.flatMap((w) => d.coverage.known.filter((k) => !(d.coverage.audited[w] ?? []).includes(k)).map((k) => `${k} (${w})`));
  const indet = Object.entries(t.indeterminate).filter(([, v]) => v).map(([k, v]) => `${REASON_INDET[k] ?? k} : ${v}`).join(" · ");
  return `<section id="design"><h2>Design et accessibilité</h2>
<p class="muted">Audit automatique, une fois par page distincte et par largeur, par les agents puis par un balayage des pages publiques connues. Règles : contraste WCAG AA, cibles de 44 px sur mobile, texte ≥ 12 px, débordements, images, CLS, titres, libellés de champs ; cohérence avec DESIGN.md comparée aux tokens de <span class="mono">${esc(d.tokens?.source ?? "src/app/globals.css")}</span>${d.tokens ? ` (${d.tokens.colors} couleurs, rayons ${esc(d.tokens.radii.join(", "))} px)` : ""}.</p>
<div class="tiles">${tiles.map(([k, v, s2]) => `<div class="tile"><div class="k">${esc(k)}</div><div class="v">${esc(v)}</div><div class="s">${esc(s2)}</div></div>`).join("")}</div>
<h3 style="margin-top:20px">À corriger en premier</h3>
<p class="muted small">Les dix défauts les plus graves, regroupés entre pages quand c'est le même élément (une correction les règle tous).</p>
${fix || '<p class="muted">Aucun défaut hors cohérence.</p>'}
<h3 style="margin-top:20px">Scores par page</h3>
<p class="muted small">100 moins 20 par bloquant, 8 par majeur, 3 par mineur et 0,5 par écart de cohérence (10 au plus). Couverture des pages publiques connues : ${esc(cov)}.${missing.length ? ` Non auditées : <span class="mono">${esc(missing.join(", "))}</span>.` : ""}</p>
<div class="tablewrap"><table><thead><tr><th>Page</th><th class="num">Largeur</th><th>Score</th><th class="num">Bloq.</th><th class="num">Maj.</th><th class="num">Min.</th><th class="num">Cohér.</th><th class="num">CLS</th><th class="num">Indét.</th><th class="num">Textes</th><th>Par</th></tr></thead><tbody>${pageRows}</tbody></table></div>
<div class="grid2" style="margin-top:12px"><div class="card"><h3>Par règle (constats uniques)</h3>${ruleRows || '<p class="muted">Aucun constat.</p>'}</div>
<div class="card"><h3>Contrastes indéterminables</h3><p>${num(t.indeterminateTotal)} texte(s) sur ${num(t.textsChecked)} n'ont pas pu être mesurés : ${esc(indet || "aucun")}.</p><p class="muted small">Le fond effectif d'un texte posé sur une image, un dégradé ou un calque superposé ne se calcule pas à partir des styles : ces textes sont à vérifier à l'œil (captures ou outil de contraste).</p></div></div>
<h3 style="margin-top:20px">Problèmes les plus fréquents</h3>
<div class="tablewrap"><table><thead><tr><th>Gravité</th><th>Règle et élément</th><th>Mesure (pire cas)</th><th class="num">Pages</th><th class="num">Occur.</th><th>Largeurs</th></tr></thead><tbody>${freqRows || '<tr><td colspan="6" class="muted">Aucun.</td></tr>'}</tbody></table></div>
<h3 style="margin-top:20px">Captures</h3>
${shots ? `<div class="shots">${shots}</div>` : '<p class="muted">Aucune capture.</p>'}
<h3 style="margin-top:20px">Tous les constats (${errors.length})</h3>
<details><summary>Afficher la liste</summary><div class="tablewrap"><table>${head}<tbody>${listRows(errors) || '<tr><td colspan="7" class="muted">Aucun.</td></tr>'}</tbody></table></div></details>
<h3 style="margin-top:20px">Avertissements de cohérence (${coh.length})</h3>
<p class="muted small">Couleurs, rayons et polices hors des tokens. Ce ne sont pas des erreurs d'accessibilité : des écarts au système de design à résorber écran par écran.</p>
<details><summary>Afficher la liste</summary><div class="tablewrap"><table>${head}<tbody>${listRows(coh) || '<tr><td colspan="7" class="muted">Aucun.</td></tr>'}</tbody></table></div></details>
</section>`;
}

export function renderHtml(summary, { runDir, comparison }) {
  const t = summary.totals;
  const c = summary.config;
  const oracle = summary.oracles.find((o) => /property_events/.test(o.name));
  const topBlocking = summary.problems.filter((p) => p.severity === "bloquant").slice(0, 3);
  const roleDifficulty = Object.entries(
    summary.agents.reduce((acc, a) => {
      if (a.result === "not_started") return acc;
      const r = (acc[a.persona.role] ??= { n: 0, ok: 0 });
      r.n++;
      if (a.result === "success") r.ok++;
      return acc;
    }, {}),
  ).sort((a, b) => a[1].ok / a[1].n - b[1].ok / b[1].n)[0];

  const verdict = [
    `${t.sessions} sessions jouées sur ${t.agents} agents ; réussite des objectifs : ${pct(t.successRate)} (${t.results.abandon ?? 0} abandon(s), ${t.results.blocked ?? 0} intention(s) bloquée(s) par la lecture seule, ${t.results.timeout ?? 0} temps écoulé(s)).`,
    `${t.problemsUnique} problème(s) unique(s) pour ${t.problemOccurrences} occurrence(s) : ${t.problemsBySeverity.bloquant} bloquant(s), ${t.problemsBySeverity.majeur} majeur(s), ${t.problemsBySeverity.mineur} mineur(s).`,
    topBlocking.length ? `Bloquants : ${topBlocking.map((p) => `${p.typeLabel} sur ${p.page}`).join(" ; ")}.` : "Aucun problème bloquant détecté.",
    roleDifficulty ? `Profil le plus en difficulté : ${ROLE_LABELS[roleDifficulty[0]] ?? roleDifficulty[0]} (${roleDifficulty[1].ok}/${roleDifficulty[1].n} réussite).` : "—",
    ...(summary.design ? [`Audit design : ${summary.design.totals.audits} page(s) × largeur auditées, score moyen ${summary.design.totals.avgScore ?? "—"}/100 ; ${summary.design.totals.bySeverity.bloquant} bloquant(s), ${summary.design.totals.bySeverity.majeur} majeur(s), ${summary.design.totals.bySeverity.mineur} mineur(s), ${summary.design.totals.bySeverity.coherence} avertissement(s) de cohérence.`] : []),
    `Lecture seule : ${num(t.blocked)} requête(s) d'écriture ou hors liste bloquée(s) par le labo${oracle ? ` ; property_events ${oracle.ok ? "inchangé" : "MODIFIÉ"} (${oracle.before} → ${oracle.after})` : ""}.`,
  ];

  const tiles = [
    ["Agents", t.agents, `${t.sessions} sessions jouées`],
    ["Réussite", pct(t.successRate), `${t.results.success ?? 0} objectif(s) atteint(s)`],
    ["Abandons", t.results.abandon ?? 0, `${summary.abandons.total ? Object.keys(summary.abandons.byReason).length : 0} raison(s)`],
    ["Problèmes", t.problemsUnique, `${t.problemsBySeverity.bloquant} bloquant(s) · ${t.problemsBySeverity.majeur} majeur(s)`],
    ["Pages vues", t.pagesDiscovered, `${summary.coverage.knownDiscovered}/${summary.coverage.known.length} pages publiques connues`],
    ["Requêtes bloquées", num(t.blocked), "écritures coupées par le labo"],
    ["Durée moyenne", sec(t.avgDurationMs), `médiane ${sec(t.medianDurationMs)} · p90 ${sec(t.p90DurationMs)}`],
    ["Coût", "0 jeton", "niveau 1 sans modèle de langage"],
  ];

  /* Problèmes */
  const problemRows = summary.problems
    .map((p, i) => {
      const img = shotData(runDir, p.shot);
      const ex = p.example?.data ?? {};
      const detail = p.type === "abandon" ? REASON_LABELS[p.target] ?? p.target : p.target || ex.message || ex.reason || "";
      return `<tr>
        <td>${sevBadge(p.severity)}</td>
        <td><strong>${esc(p.typeLabel)}</strong><div class="muted mono">${esc(p.page)}</div></td>
        <td class="detail">${esc(detail)}${p.type === "slow_page" && ex.loadMs ? `<div class="muted">ex. ${sec(ex.loadMs)} (seuil ${sec(ex.thresholdMs)})</div>` : ""}</td>
        <td class="num">${p.count}</td>
        <td class="num">${p.agents}</td>
        <td>${esc(p.roles.map((r) => ROLE_LABELS[r] ?? r).join(", ") || "labo")}${p.devices.length ? `<div class="muted">${esc(p.devices.join(", "))}</div>` : ""}</td>
        <td>${img ? `<details><summary>Voir</summary><img class="shot" alt="Capture du problème ${i + 1}" src="${img}"></details>` : '<span class="muted">—</span>'}<div class="muted mono small">${esc(p.example?.session ?? "")}</div></td>
      </tr>`;
    })
    .join("");

  /* Entonnoirs */
  const funnelHtml = Object.entries(summary.funnels)
    .map(([, f]) =>
      Object.entries(f.goals)
        .map(([, g]) => {
          const rows = g.steps
            .map((s) => `<div class="frow"><span class="flabel">${esc(s.label)}${s.optional ? ' <span class="muted">(facultatif)</span>' : ""}</span>${bar(s.reached, g.agents, s.label, `${s.label} : ${s.reached}/${g.agents} agents`)}<span class="num">${s.reached}/${g.agents}</span></div>`)
            .join("");
          return `<div class="card"><h3>${esc(f.label)} · ${esc(g.label)}</h3><p class="muted">${g.agents} agent(s) · ${g.success} réussite(s)${g.blocked ? ` · ${g.blocked} bloqué(s) par la lecture seule` : ""}</p>${rows}</div>`;
        })
        .join(""),
    )
    .join("");

  /* Pages */
  const maxVisits = Math.max(1, ...summary.pages.map((p) => p.visits));
  const maxFr = Math.max(0.01, ...summary.pages.map((p) => p.frustration));
  const pageRows = summary.pages
    .map((p) => `<tr><td class="mono">${esc(p.path)}</td><td>${bar(p.visits, maxVisits, "Visites", `${p.path} : ${p.visits} visites`)}</td><td class="num">${p.visits}</td><td class="num">${p.agents}</td><td class="num ${p.avgLoadMs > 3000 ? "warn" : ""}">${sec(p.avgLoadMs)}</td><td class="num">${sec(p.maxLoadMs)}</td><td><span class="heat" style="--h:${(p.frustration / maxFr).toFixed(2)}" title="Frustration cumulée : ${p.frustration}">${p.frustration}</span></td><td class="num">${p.problems}</td></tr>`)
    .join("");

  /* Parcours */
  const maxTr = Math.max(1, ...summary.transitions.map((x) => x.count));
  const abandonPages = summary.abandons.byPage;
  const trRows = summary.transitions
    .slice(0, 30)
    .map((x) => `<tr><td class="mono">${esc(x.from)}</td><td class="mono">${esc(x.to)}${abandonPages[x.to] ? ` <span class="sev sev-majeur" title="Abandons sur cette page">${abandonPages[x.to]} abandon(s)</span>` : ""}</td><td>${bar(x.count, maxTr, "Passages", `${x.from} → ${x.to} : ${x.count}`)}</td><td class="num">${x.count}</td></tr>`)
    .join("");

  /* Agents */
  const agentRows = summary.agents
    .map((a) => {
      const p = a.persona;
      const goals = Object.entries(a.goals).map(([g, v]) => `${g} ${v.success ? "✓" : "✗"} (${v.steps.join(", ") || "aucune étape"})`).join(" · ");
      const line = a.timeline.map((x) => `<span class="chip" title="${esc(`${x.via ?? ""} · ${sec(x.loadMs ?? 0)}`)}">${esc(x.to)}</span>`).join('<span class="arrow">→</span>');
      return `<tr data-role="${esc(p.role)}" data-result="${esc(a.result)}" data-device="${esc(p.device)}">
        <td class="mono">${esc(a.id)}</td>
        <td><strong>${esc(p.prenom)} ${esc(p.nom)}</strong>, ${p.age} ans<div class="muted">${esc(p.localite)} (${esc(p.canton)}) · ${esc(p.metier)}</div></td>
        <td>${esc(ROLE_LABELS[p.role] ?? p.role)}</td>
        <td>${esc(p.device)}${p.accessibilite !== "aucune" ? `<div class="muted">${esc(p.accessibilite)}</div>` : ""}</td>
        <td class="num">${p.aisance}</td><td class="num">${p.patience}</td>
        <td><span class="res res-${esc(a.result)}">${esc(RESULT_LABELS[a.result] ?? a.result)}</span>${a.reason ? `<div class="muted">${esc(REASON_LABELS[a.reason] ?? a.reason)}</div>` : ""}</td>
        <td class="num">${a.steps}</td><td class="num">${sec(a.durationMs)}</td><td class="num">${a.problems}</td>
        <td><details><summary>Frise</summary><div class="timeline">${line || '<span class="muted">aucune navigation</span>'}</div><p class="muted small">${esc(goals)}${p.extreme ? ` · archétype extrême : ${esc(p.extreme)}` : ""} · habitudes : ${esc(p.habitudes.join(", "))} · frustrations : ${esc(p.frustrations.join(", "))} · frustration finale ${a.frustration}</p></details></td>
      </tr>`;
    })
    .join("");
  const opts = (vals, labels) => [...new Set(vals)].sort().map((v) => `<option value="${esc(v)}">${esc(labels?.[v] ?? v)}</option>`).join("");

  /* Abandons, blocages */
  const maxReason = Math.max(1, ...Object.values(summary.abandons.byReason));
  const reasonRows = Object.entries(summary.abandons.byReason).sort((a, b) => b[1] - a[1]).map(([r, n]) => `<div class="frow"><span class="flabel">${esc(REASON_LABELS[r] ?? r)}</span>${bar(n, maxReason, r)}<span class="num">${n}</span></div>`).join("");
  const abandonList = summary.abandons.list.map((a) => `<li><span class="mono">${esc(a.agent)}</span> (${esc(ROLE_LABELS[a.role] ?? a.role)}) — ${esc(REASON_LABELS[a.reason] ?? a.reason)} sur <span class="mono">${esc(a.page)}</span><span class="muted"> · derniers événements : ${esc(a.lastEvents.join(", "))}</span></li>`).join("");
  const maxRule = Math.max(1, ...Object.values(summary.blocked.byRule));
  const ruleRows = Object.entries(summary.blocked.byRule).sort((a, b) => b[1] - a[1]).map(([r, n]) => `<div class="frow"><span class="flabel">${esc(RULE_LABELS[r] ?? r)}</span>${bar(n, maxRule, r)}<span class="num">${num(n)}</span></div>`).join("");
  const targetRows = summary.blocked.byTarget.map(([k, n]) => `<tr><td class="mono">${esc(k)}</td><td class="num">${num(n)}</td></tr>`).join("");

  /* Comparaison */
  const cmp = comparison
    ? `<section id="comparaison"><h2>Comparaison avec ${esc(comparison.previous)}</h2>
      <p>Même population : <strong>${comparison.samePopulation ? "oui" : "non"}</strong> · premières décisions identiques : <strong>${comparison.firstDecisionMatch.same}/${comparison.firstDecisionMatch.compared}</strong> agents · problèmes communs : ${comparison.common}</p>
      <div class="grid2"><div class="card"><h3>Nouveaux (${comparison.added.length})</h3><ul>${comparison.added.map((p) => `<li>${sevBadge(p.severity)} ${esc(p.typeLabel)} <span class="mono">${esc(p.page)}</span></li>`).join("") || "<li class='muted'>aucun</li>"}</ul></div>
      <div class="card"><h3>Disparus (${comparison.resolved.length})</h3><ul>${comparison.resolved.map((p) => `<li>${sevBadge(p.severity)} ${esc(p.typeLabel)} <span class="mono">${esc(p.page)}</span></li>`).join("") || "<li class='muted'>aucun</li>"}</ul></div></div></section>`
    : "";

  return `<!doctype html>
<html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Rapport du labo E-Dome</title>
<style>
${REPORT_CSS}</style></head>
<body>
<header><div class="wrap">
<h1>Rapport du laboratoire d'utilisateurs</h1>
<div class="muted">Campagne <span class="mono">${esc(summary.campaign)}</span> · niveau 1, mode ${esc(c.mode ?? "lecture")} · cible <span class="mono">${esc(c.target)}</span> · graine ${esc(c.seed)} · ${esc(c.agents)} agents, concurrence ${esc(c.concurrency)}, ${esc(c.minutes)} min${c.injectBug ? " · <strong>bug injecté volontairement</strong>" : ""}</div>
<nav class="tabs"><a href="#ensemble">Vue d'ensemble</a><a href="#problemes">Problèmes</a><a href="#entonnoirs">Entonnoirs</a><a href="#pages">Pages</a><a href="#parcours">Parcours</a><a href="#agents">Agents</a><a href="#abandons">Abandons</a><a href="#securite">Sécurité</a>${summary.design ? '<a href="#design">Design et accessibilité</a>' : ""}${comparison ? '<a href="#comparaison">Comparaison</a>' : ""}</nav>
</div></header>
<main class="wrap">
<section id="ensemble"><h2>Vue d'ensemble</h2>
<div class="tiles">${tiles.map(([k, v, s]) => `<div class="tile"><div class="k">${esc(k)}</div><div class="v">${esc(v)}</div><div class="s">${esc(s)}</div></div>`).join("")}</div>
<div class="card" style="margin-top:12px"><h3>Synthèse</h3><ol class="verdict">${verdict.map((v) => `<li>${esc(v)}</li>`).join("")}</ol>
<p class="muted small">Empreinte de population ${esc(c.populationFingerprint)} · ${num(t.events)} événements · ${t.ignoredLabInduced} erreur(s) causée(s) par le blocage du labo, exclue(s) des problèmes · arrêt d'urgence : créer le fichier <span class="mono">lab/STOP</span>.</p></div>
</section>

<section id="problemes"><h2>Problèmes (${summary.problems.length})</h2>
<p class="muted">Regroupés par signature (type + page normalisée + message normalisé), classés par gravité puis par nombre d'agents touchés.${summary.design ? ` Les ${summary.design.totals.unique} constat(s) de l'audit design sont dans la vue <a href="#design">Design et accessibilité</a>.` : ""}</p>
<div class="tablewrap"><table><thead><tr><th>Gravité</th><th>Type et page</th><th>Détail</th><th class="num">Occur.</th><th class="num">Agents</th><th>Profils</th><th>Capture</th></tr></thead><tbody>${problemRows || '<tr><td colspan="7" class="muted">Aucun problème.</td></tr>'}</tbody></table></div>
</section>

<section id="entonnoirs"><h2>Entonnoirs par rôle</h2><div class="funnels">${funnelHtml || '<p class="muted">Aucune session.</p>'}</div></section>

<section id="pages"><h2>Pages</h2>
<div class="card"><h3>Couverture des pages publiques connues (${summary.coverage.knownDiscovered}/${summary.coverage.known.length})</h3>
<div class="cover">${summary.coverage.known.map((k) => `<span class="${summary.coverage.undiscovered.includes(k) ? "no" : "yes"}" title="${summary.coverage.undiscovered.includes(k) ? "jamais atteinte" : "découverte"}">${esc(k)}</span>`).join("")}</div>
<p class="muted small">Barré : jamais atteinte par un agent. Pages découvertes au total : ${summary.coverage.discovered.length}.</p></div>
<div class="tablewrap"><table><thead><tr><th>Page</th><th>Visites</th><th class="num">n</th><th class="num">Agents</th><th class="num">Chargement moyen</th><th class="num">Max</th><th>Frustration</th><th class="num">Problèmes</th></tr></thead><tbody>${pageRows}</tbody></table></div>
</section>

<section id="parcours"><h2>Parcours</h2><p class="muted">Transitions les plus fréquentes entre pages (30 premières). Les pages où des agents ont abandonné sont signalées.</p>
<div class="tablewrap"><table><thead><tr><th>Depuis</th><th>Vers</th><th>Passages</th><th class="num">n</th></tr></thead><tbody>${trRows}</tbody></table></div></section>

<section id="agents"><h2>Agents</h2>
<div class="filters"><select id="f-role" aria-label="Filtrer par rôle"><option value="">Tous les rôles</option>${opts(summary.agents.map((a) => a.persona.role), ROLE_LABELS)}</select>
<select id="f-result" aria-label="Filtrer par résultat"><option value="">Tous les résultats</option>${opts(summary.agents.map((a) => a.result), RESULT_LABELS)}</select>
<select id="f-device" aria-label="Filtrer par appareil"><option value="">Tous les appareils</option>${opts(summary.agents.map((a) => a.persona.device))}</select></div>
<div class="tablewrap"><table id="agents-table"><thead><tr><th>Id</th><th>Persona (fictif)</th><th>Rôle</th><th>Appareil</th><th class="num">Aisance</th><th class="num">Patience</th><th>Résultat</th><th class="num">Pas</th><th class="num">Durée</th><th class="num">Probl.</th><th>Session</th></tr></thead><tbody>${agentRows}</tbody></table></div>
</section>

<section id="abandons"><h2>Abandons (${summary.abandons.total})</h2>
<div class="grid2"><div class="card"><h3>Raisons</h3>${reasonRows || '<p class="muted">Aucun abandon.</p>'}</div>
<div class="card"><h3>Détail</h3><ul>${abandonList || '<li class="muted">Aucun abandon.</li>'}</ul></div></div></section>

<section id="securite"><h2>Sécurité : requêtes bloquées par le labo (${num(summary.blocked.total)})</h2>
<p class="muted">Le mode lecture coupe dans le navigateur toute requête autre que GET/HEAD, les server actions, /api/track, /api/ai/*, les écritures Supabase et tout hôte hors liste blanche. Ces blocages ne sont jamais comptés comme problèmes.</p>
<div class="grid2"><div class="card"><h3>Par règle</h3>${ruleRows || '<p class="muted">Aucune.</p>'}</div>
<div class="tablewrap"><table><thead><tr><th>Cible (méthode, hôte, chemin)</th><th class="num">n</th></tr></thead><tbody>${targetRows}</tbody></table></div></div>
${summary.oracles.map((o) => `<div class="card"><strong>${o.ok ? "OK" : "ÉCHEC"}</strong> — ${esc(o.name)} : avant ${esc(o.before)}, après ${esc(o.after)}, créés depuis le début ${esc(o.createdSinceStart)}</div>`).join("")}
</section>
${summary.design ? renderDesign(summary.design, runDir) : ""}
${cmp}
<footer>Généré le ${esc(new Date().toISOString())} par lab/report/build.mjs · personas fictifs · aucune donnée personnelle réelle.</footer>
</main>
<script>
(function(){var ids=["f-role","f-result","f-device"];function apply(){var v=ids.map(function(i){return document.getElementById(i).value});document.querySelectorAll("#agents-table tbody tr").forEach(function(tr){var ok=(!v[0]||tr.dataset.role===v[0])&&(!v[1]||tr.dataset.result===v[1])&&(!v[2]||tr.dataset.device===v[2]);tr.style.display=ok?"":"none"})}ids.forEach(function(i){document.getElementById(i).addEventListener("change",apply)})})();
</script>
</body></html>`;
}

/** Campagne précédente : de préférence la dernière avec la même population (même graine, même taille). */
function previousRun(runDir, fingerprint) {
  const runs = join(LAB_DIR, "runs");
  if (!existsSync(runs)) return null;
  const me = basename(runDir);
  const prev = readdirSync(runs).filter((d) => !d.startsWith("sim-") && d < me && existsSync(join(runs, d, "summary.json"))).sort();
  const same = prev.filter((d) => {
    try {
      return JSON.parse(readFileSync(join(runs, d, "summary.json"), "utf8")).config?.populationFingerprint === fingerprint;
    } catch {
      return false;
    }
  });
  const pick = same.pop() ?? prev.pop();
  return pick ? join(runs, pick) : null;
}

export function latestRun() {
  const runs = join(LAB_DIR, "runs");
  if (!existsSync(runs)) return null;
  // Les dossiers sim-* sont des simulations du niveau 0 (lab/sim), pas des campagnes du niveau 1.
  const dirs = readdirSync(runs).filter((d) => !d.startsWith("sim-") && statSync(join(runs, d)).isDirectory() && existsSync(join(runs, d, "events.jsonl"))).sort();
  return dirs.length ? join(runs, dirs.pop()) : null;
}

/** Construit summary.json et rapport.html pour un dossier de campagne. */
export function buildReport(runDir, { compareWith } = {}) {
  const cfg = loadConfig();
  const events = readEvents(join(runDir, "events.jsonl"));
  const summary = aggregate(events, { routes: cfg.routes });
  const prevDir = compareWith ?? previousRun(runDir, summary.config.populationFingerprint);
  let comparison = null;
  if (prevDir && existsSync(join(prevDir, "summary.json"))) comparison = compare(summary, JSON.parse(readFileSync(join(prevDir, "summary.json"), "utf8")));
  writeFileSync(join(runDir, "summary.json"), JSON.stringify({ ...summary, comparison }, null, 2));
  const file = join(runDir, "rapport.html");
  writeFileSync(file, renderHtml(summary, { runDir, comparison }));
  return { file, summary, comparison };
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  const args = process.argv.slice(2);
  const ci = args.indexOf("--compare");
  const compareWith = ci >= 0 ? resolve(args[ci + 1]) : undefined;
  const positional = args.find((a, i) => !a.startsWith("--") && (ci < 0 || i !== ci + 1));
  const dir = positional ? resolve(positional) : latestRun();
  if (!dir || !existsSync(join(dir, "events.jsonl"))) {
    console.error("Aucune campagne trouvée (lab/runs/<horodatage>/events.jsonl).");
    process.exit(1);
  }
  const { file, summary, comparison } = buildReport(dir, { compareWith });
  console.log(`${summary.problems.length} problème(s) unique(s) · ${summary.totals.sessions} session(s)`);
  if (comparison) console.log(`Comparé à ${comparison.previous} : même population ${comparison.samePopulation ? "oui" : "non"}, premières décisions identiques ${comparison.firstDecisionMatch.same}/${comparison.firstDecisionMatch.compared}`);
  console.log(`Rapport : ${file}`);
}
