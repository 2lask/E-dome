// Niveau 0 — rapport HTML de simulation (autonome, hors ligne, style commun du labo).
import { REPORT_CSS, esc, num, bar } from "../report/build.mjs";
import { ROLE_LABELS } from "../personas/dimensions.mjs";
import { PARAMS, MEASURED, INHERITED } from "./model/assumptions.mjs";
import { STAGES, STAGE_LABELS } from "./engine.mjs";
import { FEATURES } from "./model/site.mjs";

export const REASON_LABELS = {
  "abandon:frustration": "Abandon : frustration au-delà du seuil",
  "abandon:patience": "Abandon : patience épuisée",
  "abandon:boucle": "Abandon : tourne en rond",
  "abandon:sans_progres": "Abandon : aucun progrès",
  pas_max: "Nombre de pas maximal",
  sortie_informee: "Repart informé, sans intention",
  attente_confirmation: "En attente de confirmation d'e-mail",
  succes: "Succès de session",
  echec_action: "Action commencée, non aboutie",
  sortie: "Sortie",
  refus_inscription: "Refuse l'inscription obligatoire",
  echec_formulaire_inscription: "Échoue au formulaire d'inscription",
  confirmation_jamais_faite: "Ne confirme jamais son e-mail",
  email_confirmation_non_envoye: "E-mail de confirmation non envoyé (plafond)",
  intention_perdue: "Intention perdue après l'inscription",
  intention_perdue_apres_confirmation: "Intention perdue après la confirmation",
  echec_publication: "Abandonne le formulaire de publication",
  echec_formulaire_publication: "Abandonne le formulaire de publication avant la boîte d'inscription",
  bloque: "Lecture seule : inscription atteinte au clic sur « Publier le bien » (intention atteinte)",
  aucune_annonce_a_recommander: "Aucune annonce à recommander",
  recherche_vide: "Recherche vide (aucune annonce dans son canton et son type)",
  aucun_bien_adequat: "Des annonces, aucune adéquate",
  bien_vu_sans_contact: "Bien adéquat vu, sans contact",
  pas_de_reponse: "Lead envoyé, pas de réponse du propriétaire",
  alerte_sans_suite: "Alerte créée, aucun lead ensuite",
  favori_sans_contact: "Favori sans contact",
  annonce_sans_lead: "Annonce publiée, aucun lead reçu",
  partages_sans_lead: "Lien partagé, aucun lead",
  lien_non_partage: "Lien pris, jamais partagé",
  action_sans_suite: "Action sans suite",
  jamais_arrive: "N'est jamais arrivé",
};
const reasonLabel = (r) => REASON_LABELS[r] ?? r;
const P1 = (x) => `${(x * 100).toFixed(1).replace(".", ",")} %`;
const rate = (a, b) => (b ? a / b : 0);
const SOURCE_LABELS = { mesure: "mesuré au niveau 1", hypothese: "hypothèse", scenario: "paramètre du scénario" };
const srcBadge = (s) => `<span class="src src-${s}">${esc(SOURCE_LABELS[s] ?? s)}</span>`;
const fmtVal = (v) => (v === null ? "—" : typeof v === "object" ? `<span class="mono small">${esc(JSON.stringify(v))}</span>` : esc(String(v)));
const delta = (a, b) => {
  const d = b - a;
  const r = a ? ` (${d >= 0 ? "+" : ""}${Math.round((d / a) * 100)} %)` : "";
  return `${num(a)} → <strong>${num(b)}</strong><span class="muted small">${r}</span>`;
};

function kpiRows(results) {
  const rows = [
    ["Découvertes (agents organiques)", (r) => num(r.funnel.stages[0])],
    ["Arrivent à une intention", (r) => `${num(r.funnel.stages[2])} <span class="muted small">${P1(rate(r.funnel.stages[2], r.funnel.stages[0]))}</span>`],
    ["Action clé (lead, publication, lien, alerte, favori)", (r) => `${num(r.funnel.stages[4])} <span class="muted small">${P1(rate(r.funnel.stages[4], r.funnel.stages[0]))}</span>`],
    ["Succès (objectif du rôle atteint)", (r) => `${num(r.funnel.stages[5])} <span class="muted small">${P1(rate(r.funnel.stages[5], r.funnel.stages[0]))}</span>`],
    ["Inscriptions remplies", (r) => num(r.kpis.signupsFormOk)],
    ["Comptes actifs", (r) => num(r.kpis.members)],
    ["Inscrits qui ne confirment jamais", (r) => num(r.kpis.confirmationsNeverDone)],
    ["<strong>Leads (demandes envoyées)</strong>", (r) => `<strong>${num(r.kpis.leads)}</strong>`],
    ["<strong>Leads arrivés par un lien d'apporteur</strong>", (r) => `<strong class="accent">${num(r.kpis.leadsViaApporteur)}</strong>`],
    ["Leads après une alerte", (r) => num(r.kpis.leadsBy.alerte)],
    ["Leads d'une arrivée directe sur une fiche", (r) => num(r.kpis.leadsBy.annonce)],
    ["Liens d'apporteur pris", (r) => num(r.kpis.links)],
    ["Partages (messages envoyés)", (r) => num(r.kpis.shares)],
    ["Visiteurs recommandés", (r) => num(r.kpis.referredVisitors)],
    ["Apporteurs (organiques) avec ≥ 1 lead", (r) => `${num(r.kpis.apporteursWithLead)} / ${num(r.funnel.byRole.apporteur?.agents ?? 0)}`],
    ["Alertes créées (demande mesurée)", (r) => num(r.kpis.alerts)],
    ["dont sur une recherche vide", (r) => num(r.kpis.alertsOnEmpty)],
    ["Favoris", (r) => num(r.kpis.favorites)],
    ["Annonces publiées par la population", (r) => num(r.kpis.publications)],
    ["Annonces en ligne : départ → fin", (r) => `${num(r.kpis.listingsStart)} → ${num(r.kpis.listingsEnd)}`],
    ["Recherches vides", (r) => `${num(r.kpis.emptySearches)} / ${num(r.kpis.searches)} <span class="muted small">${P1(rate(r.kpis.emptySearches, r.kpis.searches))}</span>`],
    ["Sessions simulées", (r) => num(r.totals.sessions)],
    ["Temps de calcul", (r) => (r.seconds ? `${r.seconds.toFixed(2).replace(".", ",")} s` : "—")],
  ];
  return rows.map(([label, f]) => `<tr><td>${label}</td>${results.map((r) => `<td class="num">${f(r)}</td>`).join("")}</tr>`).join("");
}

function funnelCard(r) {
  const st = r.funnel.stages;
  const rows = STAGES.map((s, i) => `<div class="frow"><span class="flabel">${esc(STAGE_LABELS[s])}</span>${bar(st[i], st[0], s, `${STAGE_LABELS[s]} : ${st[i]} / ${st[0]}`)}<span class="num">${P1(rate(st[i], st[0]))}</span></div>`).join("");
  const roles = Object.entries(r.funnel.byRole).sort((a, b) => b[1].agents - a[1].agents);
  const table = `<table class="compact"><thead><tr><th>Rôle</th>${STAGES.slice(1).map((s) => `<th class="num">${esc(STAGE_LABELS[s].split(" ")[0])}</th>`).join("")}</tr></thead><tbody>${roles
    .map(([role, f]) => `<tr><td>${esc(ROLE_LABELS[role] ?? role)} <span class="muted small">${num(f.agents)}</span></td>${f.stages.slice(1).map((n) => `<td class="num" title="${n} agents">${P1(rate(n, f.agents))}</td>`).join("")}</tr>`)
    .join("")}${r.funnel.referred[0] ? `<tr><td>Visiteurs recommandés <span class="muted small">${num(r.funnel.referred[0])}</span></td>${r.funnel.referred.slice(1).map((n) => `<td class="num">${P1(rate(n, r.funnel.referred[0]))}</td>`).join("")}</tr>` : ""}</tbody></table>`;
  return `<div class="card"><h3>${esc(r.label)}</h3>${rows}<details><summary>Par rôle</summary>${table}<p class="muted small">Inscription : un contact se fait sans compte (étape franchie d'office) ; publier, recommander, créer une alerte ou un favori exigent un compte. Succès : acheteur et locataire = le propriétaire répond ; vendeur et bailleur = l'annonce reçoit au moins un lead ; apporteur = au moins un lead par son lien ; curieux = une action clé.</p></details></div>`;
}

function dropsCard(r) {
  const top = r.dropsByReason.filter((d) => d.reason !== "succes").slice(0, 3);
  const items = top
    .map((d) => {
      const page = Object.entries(d.pages).sort((a, b) => b[1] - a[1])[0];
      const roles = Object.entries(d.roles).sort((a, b) => b[1] - a[1]).slice(0, 2).map(([k, n]) => `${ROLE_LABELS[k] ?? k} ${num(n)}`).join(", ");
      return `<li><strong>${esc(reasonLabel(d.reason))}</strong> — ${num(d.count)} agents, bloqués à l'étape « ${esc(STAGE_LABELS[d.stage])} »<div class="muted small">page principale <span class="mono">${esc(page?.[0] ?? "?")}</span> · ${esc(roles)}</div></li>`;
    })
    .join("");
  const more = r.drops
    .slice(0, 12)
    .map((d) => `<tr><td>${esc(ROLE_LABELS[d.role] ?? d.role)}</td><td>${esc(STAGE_LABELS[d.stage])}</td><td>${esc(reasonLabel(d.reason))}</td><td class="mono">${esc(d.page)}</td><td class="num">${num(d.count)}</td></tr>`)
    .join("");
  return `<div class="card"><h3>${esc(r.label)}</h3><ol class="drops">${items}</ol><details><summary>Détail (rôle × étape × raison × page)</summary><table class="compact"><thead><tr><th>Rôle</th><th>Bloqué à</th><th>Raison</th><th>Page</th><th class="num">n</th></tr></thead><tbody>${more}</tbody></table></details></div>`;
}

function leverRows(levers, results) {
  const base = Object.fromEntries(results.map((r) => [r.scenario, r]));
  return levers
    .map((l) => {
      const a = base[l.base];
      const b = l.result;
      return `<tr><td><strong>${esc(l.label)}</strong><div class="muted small">depuis « ${esc(l.baseLabel)} » · ${esc(JSON.stringify(l.change))}</div></td><td class="num">${delta(a.kpis.members, b.kpis.members)}</td><td class="num">${delta(a.kpis.leads, b.kpis.leads)}</td><td class="num">${delta(a.kpis.leadsViaApporteur, b.kpis.leadsViaApporteur)}</td><td class="num">${delta(a.kpis.publications, b.kpis.publications)}</td><td class="num">${delta(a.kpis.alerts, b.kpis.alerts)}</td><td class="num">${delta(a.funnel.stages[5], b.funnel.stages[5])}</td></tr>`;
    })
    .join("");
}

function scenarioPairs(results) {
  const by = Object.fromEntries(results.map((r) => [r.scenario, r]));
  const pairs = [
    ["aujourdhui", "lancement-pret", "Passer d'aujourd'hui au lancement prêt (confirmation non bloquante + migrations + 60 annonces)"],
    ["lancement-pret", "lancement-ambassadeurs", "Ajouter 25 ambassadeurs au lancement prêt"],
    ["marche-vide-sans-alertes", "marche-vide-avec-alertes", "Marché vide : ajouter « Prévenez-moi » (migration 015)"],
  ];
  return pairs
    .filter(([a, b]) => by[a] && by[b])
    .map(([a, b, label]) => `<li>${esc(label)} : leads ${delta(by[a].kpis.leads, by[b].kpis.leads)} · via apporteurs ${delta(by[a].kpis.leadsViaApporteur, by[b].kpis.leadsViaApporteur)} · comptes actifs ${delta(by[a].kpis.members, by[b].kpis.members)} · alertes ${delta(by[a].kpis.alerts, by[b].kpis.alerts)}</li>`)
    .join("");
}

function featureTable(results) {
  const ids = Object.keys(FEATURES);
  const rows = ids
    .map((id) => {
      const cells = results
        .map((r) => {
          const f = r.features[id];
          if (!f.available) return `<td class="num"><span class="tag tag-off">indisponible</span></td>`;
          const share = rate(f.seen, r.totals.agents);
          const cls = f.seen === 0 ? "tag tag-never" : share < 0.01 ? "tag tag-rare" : "";
          return `<td class="num"><span class="${cls}" title="${f.seen} agents l'ont vue, ${f.used} utilisations">${f.seen === 0 ? "jamais" : P1(share)}</span>${f.used ? `<div class="muted small">${num(f.used)} util.</div>` : ""}</td>`;
        })
        .join("");
      return `<tr><td>${esc(FEATURES[id].label)}<div class="muted small mono">${esc(FEATURES[id].page)}</div></td>${cells}</tr>`;
    })
    .join("");
  return rows;
}

function roleVerdict(cal) {
  const bad = Object.entries(cal.inSample.byRole)
    .map(([role, v]) => [role, v.rows.find((r) => r.key === "succes")])
    .filter(([, r]) => Math.abs(r.diff) > 0.2);
  const head = bad.length
    ? `<strong>Par rôle, l'accord est mauvais</strong> pour : ${bad.map(([role, r]) => `${esc(ROLE_LABELS[role] ?? role)} (réussite ${P1(r.measured)} mesurée contre ${P1(r.simulated)} simulée)`).join(" ; ")}. L'accord global vient en partie d'erreurs qui se compensent. Ces rôles reposent sur 1 à 3 personas du niveau 1 rejoués plusieurs fois : la cible par rôle est elle-même très bruitée.`
    : "Par rôle, les écarts de réussite restent sous 20 points.";
  return `${head} κ (orientation vers l'objectif) = ${cal.kappa}${cal.holdout ? ` (${cal.holdout.kappa} quand il est ajusté sur la seule partie d'étalonnage)` : ""} : c'est le seul paramètre ajusté.`;
}

function calibrationSection(cal, calibrationData) {
  if (!cal) return `<section id="etalonnage"><h2>Étalonnage</h2><p class="muted">Aucune campagne du niveau 1 exploitable : étalonnage impossible.</p></section>`;
  const fmt = (r, v) => (r.kind === "rate" ? P1(v) : v.toFixed(2).replace(".", ","));
  const gap = (r) => (r.kind === "rate" ? `${r.diff >= 0 ? "+" : ""}${(r.diff * 100).toFixed(1).replace(".", ",")} pts` : `${r.rel >= 0 ? "+" : ""}${(r.rel * 100).toFixed(1).replace(".", ",")} %`);
  const table = (c) =>
    `<div class="tablewrap"><table><thead><tr><th>Étape</th><th class="num">Niveau 1 (mesuré)</th><th class="num">Niveau 0 (simulé)</th><th class="num">Écart</th><th>Tolérance</th></tr></thead><tbody>${c.global
      .map((r) => `<tr><td>${esc(r.label)}${r.major ? "" : ' <span class="muted small">(secondaire)</span>'}</td><td class="num">${fmt(r, r.measured)}</td><td class="num">${fmt(r, r.simulated)}</td><td class="num">${gap(r)}</td><td>${r.ok ? '<span class="res res-success">dans ±10</span>' : '<span class="res res-abandon">hors tolérance</span>'}</td></tr>`)
      .join("")}</tbody></table></div><p class="muted small">Grandes étapes dans la tolérance : <strong>${c.majorOk}/${c.majorTotal}</strong>. Global simulé repondéré sur le mélange de rôles du niveau 1 (${c.nL1} sessions).</p>`;
  const roleRows = Object.entries(cal.inSample.byRole)
    .map(([role, v]) => `<tr><td>${esc(ROLE_LABELS[role] ?? role)} <span class="muted small">n = ${v.n}</span></td>${v.rows.filter((r) => r.major).map((r) => `<td class="num ${r.ok ? "" : "warn"}" title="N1 ${fmt(r, r.measured)} · N0 ${fmt(r, r.simulated)}">${fmt(r, r.measured)} / ${fmt(r, r.simulated)}</td>`).join("")}</tr>`)
    .join("");
  const share = (o) => Object.entries(o).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${esc(reasonLabel(`abandon:${k}`).replace("Abandon : ", ""))} ${P1(v)}`).join(" · ");
  const pageShare = (o) => Object.entries(o).sort((a, b) => b[1] - a[1]).slice(0, 4).map(([k, v]) => `<span class="mono">${esc(k)}</span> ${P1(v)}`).join(" · ");
  const failing = cal.inSample.global.filter((r) => r.major && !r.ok);
  const hFailing = cal.holdout ? cal.holdout.comparison.global.filter((r) => r.major && !r.ok) : [];
  return `<section id="etalonnage"><h2>Étalonnage contre le niveau 1</h2>
<p>Le scénario « Aujourd'hui » est rejoué <strong>dans les conditions des campagnes du niveau 1</strong> : visiteurs anonymes, inscription impossible, agents qui suivent les politiques du niveau 1 (scénario <span class="mono">aujourdhui-lecture-seule</span>). Source : ${cal.level1.sessions} sessions de ${cal.level1.runs.length} campagnes (${cal.level1.distinctPersonas} personas distincts, ${cal.level1.populations} populations).</p>
<h3>Dans l'échantillon</h3>${table(cal.inSample)}
${cal.holdout ? `<h3>Hors échantillon</h3><p class="muted small">Étalonné sur ${cal.holdout.fitSessions} sessions (${esc(cal.holdout.fitRuns.join(", "))}), comparé à ${cal.holdout.testSessions} sessions d'une autre journée (${esc(cal.holdout.testRuns.join(", "))}).</p>${table(cal.holdout.comparison)}` : ""}
<div class="card"><h3>Verdict honnête</h3><ul>
<li>${failing.length ? `Hors tolérance dans l'échantillon : ${failing.map((r) => esc(r.label)).join(" ; ")}.` : "Toutes les grandes étapes sont dans ±10 points dans l'échantillon."} ${cal.holdout ? (hFailing.length ? `Hors échantillon : ${hFailing.map((r) => esc(r.label)).join(" ; ")}.` : "Hors échantillon aussi.") : ""}</li>
<li>${roleVerdict(cal)}</li>
<li>Ce que l'étalonnage <strong>prouve</strong> : le moteur reproduit les agents scriptés du niveau 1 (mêmes politiques d'abandon, transitions mesurées). Ce qu'il <strong>ne prouve pas</strong> : que de vrais visiteurs se comportent ainsi. Les agents du niveau 1 sont des robots, sur une population de ${cal.level1.distinctPersonas} personas rejouée plusieurs fois ; aucune inscription, publication ou recommandation réelle n'a pu être mesurée (lecture seule).</li>
<li>Les transitions sont étalonnées <em>et</em> comparées sur les mêmes sessions dans l'échantillon ; la validation hors échantillon est plus parlante, mais la journée de test rejoue la même population (graine 42).</li>
</ul></div>
<details><summary>Par rôle (grandes étapes, mesuré / simulé)</summary><div class="tablewrap"><table class="compact"><thead><tr><th>Rôle</th>${cal.inSample.global.filter((r) => r.major).map((r) => `<th class="num">${esc(r.label.split(" (")[0])}</th>`).join("")}</tr></thead><tbody>${roleRows}</tbody></table></div><p class="muted small">Les effectifs par rôle du niveau 1 sont petits (7 à 24 sessions) : un écart par rôle de 10 à 20 points est dans le bruit d'échantillonnage.</p></details>
<details><summary>Raisons et pages d'abandon</summary><p><strong>Raisons</strong> — N1 : ${share(cal.inSample.reasons.measured)}<br>N0 : ${share(cal.inSample.reasons.simulated)}</p><p><strong>Pages</strong> — N1 : ${pageShare(cal.inSample.pages.measured)}<br>N0 : ${pageShare(cal.inSample.pages.simulated)}</p></details>
${calibrationData ? `<p class="muted small">Fichier d'étalonnage : <span class="mono">lab/sim/calibration.json</span> (${calibrationData.sessions} sessions, campagnes ${esc(calibrationData.runs.join(", "))}).</p>` : ""}
</section>`;
}

function paramsSection(results, scenarios) {
  const hyp = Object.entries(PARAMS).filter(([, v]) => v.source === "hypothese");
  const scen = Object.entries(PARAMS).filter(([, v]) => v.source === "scenario");
  const byId = Object.fromEntries(scenarios.map((s) => [s.id, s]));
  const hypRows = hyp.map(([k, v]) => `<tr><td><strong>${esc(v.label)}</strong><div class="muted small mono">${esc(k)}</div></td><td>${fmtVal(v.value)}</td><td>${srcBadge("hypothese")}</td><td class="small">${esc(v.note)}</td></tr>`).join("");
  const scenRows = scen.map(([k, v]) => `<tr><td><strong>${esc(v.label)}</strong><div class="muted small mono">${esc(k)}</div></td>${results.map((r) => `<td>${fmtVal(byId[r.scenario]?.params[k])}</td>`).join("")}</tr>`).join("");
  const measRows = MEASURED.map(([k, label, how]) => `<tr><td><strong>${esc(label)}</strong><div class="muted small mono">${esc(k)}</div></td><td>${srcBadge("mesure")}</td><td class="small">${esc(how)}</td></tr>`).join("");
  return `<section id="parametres"><h2>Paramètres et hypothèses</h2>
<div class="card warnbox-soft"><h3>Paramètres NON mesurés (${hyp.length})</h3><p class="small">Chaque valeur ci-dessous est un choix documenté, pas une mesure. Les résultats en dépendent directement : changer une hypothèse peut changer un chiffre du rapport du simple au double. Ils sont modifiables dans <span class="mono">lab/sim/model/assumptions.mjs</span> ou, par scénario, dans <span class="mono">params</span>.</p></div>
<div class="tablewrap"><table><thead><tr><th>Hypothèse</th><th>Valeur</th><th>Source</th><th>Note</th></tr></thead><tbody>${hypRows}</tbody></table></div>
<h3 style="margin-top:18px">Hérités du générateur de personas (non mesurés)</h3>
<div class="tablewrap"><table><thead><tr><th>Dimension</th><th>Valeur</th><th>Source</th><th>Effet</th></tr></thead><tbody>${INHERITED.map(([k, v, n]) => `<tr><td><strong>${esc(k)}</strong></td><td class="small">${esc(v)}</td><td>${srcBadge("hypothese")}</td><td class="small">${esc(n)}</td></tr>`).join("")}</tbody></table></div>
<h3 style="margin-top:18px">Mesurés au niveau 1</h3>
<div class="tablewrap"><table><thead><tr><th>Grandeur</th><th>Source</th><th>Comment</th></tr></thead><tbody>${measRows}</tbody></table></div>
<p class="muted small">Mesurés sur des agents scriptés (niveau 1), pas sur de vrais visiteurs. Les poids des points d'entrée du niveau 1 sont un paramètre de ce niveau (browser-agent.mjs), repris ici comme hypothèse.</p>
${results.length ? `<h3 style="margin-top:18px">Paramètres des scénarios</h3><div class="tablewrap"><table><thead><tr><th>Paramètre</th>${results.map((r) => `<th>${esc(r.label)}</th>`).join("")}</tr></thead><tbody>${scenRows}</tbody></table></div>` : ""}
</section>`;
}

/** Rapport complet. results : résultats des scénarios ; levers : variantes à un facteur. */
export function renderSimReport({ results, levers = [], calibration, calibrationData, agents, seed, seconds, scenarios }) {
  const has = results.length > 0;
  const cols = results.map((r) => `<th class="num">${esc(r.label)}</th>`).join("");
  const answers = results
    .map((r) => {
      const st = r.funnel.stages;
      const top = r.dropsByReason.find((d) => d.reason !== "succes");
      return `<li><strong>${esc(r.label)}</strong> : sur ${num(st[0])} découvertes, ${num(st[2])} (${P1(rate(st[2], st[0]))}) ont une intention, ${num(st[4])} (${P1(rate(st[4], st[0]))}) font une action clé, ${num(r.kpis.leads)} leads dont <strong>${num(r.kpis.leadsViaApporteur)} par un lien d'apporteur</strong>, ${num(r.kpis.alerts)} alertes. Premier frein : ${esc(reasonLabel(top?.reason ?? "—"))} (${num(top?.count ?? 0)} agents).</li>`;
    })
    .join("");
  const demandRows = results
    .filter((r) => r.demand.length)
    .map((r) => `<div class="card"><h3>${esc(r.label)}</h3><table class="compact"><thead><tr><th>Canton</th><th>Type</th><th class="num">Alertes</th><th class="num">sur marché vide</th></tr></thead><tbody>${r.demand.slice(0, 8).map((d) => `<tr><td>${esc(d.canton)}</td><td>${esc(d.tx)}</td><td class="num">${num(d.alertes)}</td><td class="num">${num(d.surMarcheVide)}</td></tr>`).join("")}</tbody></table></div>`)
    .join("");
  const networkRows = [
    ["Apporteurs organiques", (r) => num(r.funnel.byRole.apporteur?.agents ?? 0)],
    ["Liens pris (dont ambassadeurs)", (r) => `${num(r.kpis.links)}${r.ambassadors.count ? ` <span class="muted small">(${r.ambassadors.links})</span>` : ""}`],
    ["Apporteurs qui partagent", (r) => num(r.kpis.sharers)],
    ["Partages", (r) => num(r.kpis.shares)],
    ["Clics sur un lien partagé", (r) => num(r.kpis.referredClicks)],
    ["Visiteurs recommandés simulés", (r) => `${num(r.kpis.referredVisitors)}${r.caps.referredDropped ? ` <span class="warn">(+${r.caps.referredDropped} au-delà du plafond)</span>` : ""}`],
    ["Leads via apporteurs", (r) => `<strong>${num(r.kpis.leadsViaApporteur)}</strong>`],
    ["dont par les ambassadeurs", (r) => (r.ambassadors.count ? num(r.ambassadors.leads) : "—")],
    ["Leads par lien pris", (r) => (r.kpis.links ? (r.kpis.leadsViaApporteur / r.kpis.links).toFixed(2).replace(".", ",") : "—")],
  ]
    .map(([l, f]) => `<tr><td>${l}</td>${results.map((r) => `<td class="num">${f(r)}</td>`).join("")}</tr>`)
    .join("");
  const pagesNever = has ? results.map((r) => `<li><strong>${esc(r.label)}</strong> : ${Object.entries(r.pages).filter(([, v]) => v.visits === 0).map(([p]) => `<span class="mono">${esc(p)}</span>`).join(", ") || "aucune"}</li>`).join("") : "";

  return `<!doctype html>
<html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Simulation du labo E-Dome (niveau 0)</title>
<style>${REPORT_CSS}
.simwarn{border:2px solid var(--serious);background:var(--serious-bg);border-radius:12px;padding:16px 18px;margin-top:16px}
.simwarn h2{margin:0 0 6px;padding:0;font-size:19px;color:var(--serious)}
.simwarn ul{margin:6px 0 0;padding-left:20px}.simwarn li{margin:3px 0}
.warnbox-soft{border-color:var(--serious);background:#fffaf3}
.src{display:inline-block;font-size:11px;font-weight:600;padding:2px 8px;border-radius:999px;white-space:nowrap}
.src-mesure{background:var(--ok-bg);color:var(--ok)}.src-hypothese{background:var(--serious-bg);color:var(--serious)}.src-scenario{background:var(--accent-soft);color:var(--accent)}
.tag{display:inline-block;font-size:11px;font-weight:600;padding:1px 7px;border-radius:999px}
.tag-never{background:var(--crit-bg);color:var(--crit)}.tag-rare{background:var(--warn-bg);color:var(--warn)}.tag-off{background:var(--info-bg);color:var(--muted)}
.accent{color:var(--accent)}.warn{color:var(--serious)}
.scen{display:grid;grid-template-columns:repeat(auto-fit,minmax(300px,1fr));gap:10px}
table.compact{font-size:12px}table.compact td,table.compact th{padding:5px 7px}
ol.drops{margin:0;padding-left:20px}ol.drops li{margin:6px 0}
</style></head>
<body>
<header><div class="wrap">
<h1>Simulation : 10 000 découvertes d'E-Dome</h1>
<div class="muted">Niveau 0 du labo · ${num(agents)} agents organiques par scénario · graine ${esc(seed)} · ${has ? `${results[0].days} jours simulés · ` : ""}calcul ${seconds ? `${seconds.toFixed(1).replace(".", ",")} s` : "—"} · aucun navigateur, aucun réseau, aucun modèle de langage</div>
<nav class="tabs">${has ? '<a href="#reponse">Réponse</a><a href="#entonnoirs">Entonnoirs</a><a href="#abandons">Abandons</a><a href="#leviers">Leviers</a><a href="#fonctions">Fonctions</a><a href="#reseau">Réseau et demande</a>' : ""}<a href="#etalonnage">Étalonnage</a><a href="#parametres">Hypothèses</a></nav>
<div class="simwarn" role="note"><h2>Ceci est une SIMULATION, pas une prédiction</h2>
<ul>
<li>Les agents sont des personas <strong>fictifs</strong> qui suivent des règles. Les probabilités de navigation sont étalonnées sur des <strong>agents scriptés</strong> du niveau 1 (${calibrationData ? `${calibrationData.sessions} sessions, ${calibrationData.distinctPersonas} personas` : "aucune campagne"}), pas sur de vrais visiteurs.</li>
<li>Tout ce qui se passe après un mur d'inscription (s'inscrire, confirmer, publier, partager, contacter, répondre) repose sur des <strong>hypothèses non mesurées</strong> : ${Object.values(PARAMS).filter((p) => p.source === "hypothese").length} paramètres, listés en bas de page.</li>
<li>La population suit les <strong>quotas du générateur de personas</strong> (24 % de propriétaires, 18 % d'apporteurs…), pas une étude de marché : une part importante des annonces et des leads simulés vient de propriétaires simulés qui publient eux-mêmes.</li>
<li>L'étape « intention » et le frein « refuse l'inscription » héritent de la fréquence à laquelle les agents scriptés cliquent vers un espace membre (mur atteint dans 67 % des sessions du niveau 1) : pour de vrais visiteurs, ils sont <strong>probablement surestimés</strong>.</li>
<li>Lisez les chiffres comme des <strong>ordres de grandeur pour comparer les scénarios</strong> : les écarts entre scénarios (mêmes agents, mêmes tirages) sont plus fiables que les valeurs absolues. Aucun chiffre de ce rapport n'est une mesure de vrais utilisateurs.</li>
</ul></div>
</div></header>
<main class="wrap">
${
  has
    ? `<section id="reponse"><h2>« Si 10 000 personnes découvraient E-Dome demain… »</h2>
<div class="card"><ul>${answers}</ul></div>
${scenarioPairs(results) ? `<div class="card"><h3>Ce qui change d'un scénario à l'autre</h3><ul>${scenarioPairs(results)}</ul></div>` : ""}
<div class="tablewrap"><table><thead><tr><th>Indicateur</th>${cols}</tr></thead><tbody>${kpiRows(results)}</tbody></table></div>
</section>
<section id="entonnoirs"><h2>Entonnoirs</h2><p class="muted">Arrivée → découverte → intention → inscription (ou non requise) → action clé → succès, agents organiques seulement. Chaque agent compte une fois, à l'étape la plus avancée atteinte pendant l'horizon.</p><div class="scen">${results.map(funnelCard).join("")}</div></section>
<section id="abandons"><h2>Points d'abandon principaux</h2><p class="muted">Pour chaque agent qui n'atteint pas le succès : la friction qui l'a arrêté à son étape la plus avancée (ou, à défaut, la fin de sa dernière session).</p><div class="scen">${results.map(dropsCard).join("")}</div></section>
<section id="leviers"><h2>Leviers</h2><p class="muted">Variantes à <strong>un seul facteur</strong> : tout le reste du scénario de départ est identique (mêmes agents, même graine). Lecture : valeur du scénario → valeur avec le levier.</p>
<div class="tablewrap"><table><thead><tr><th>Levier</th><th class="num">Comptes actifs</th><th class="num">Leads</th><th class="num">Leads via apporteurs</th><th class="num">Publications</th><th class="num">Alertes</th><th class="num">Succès</th></tr></thead><tbody>${leverRows(levers, results) || '<tr><td colspan="7" class="muted">Aucun levier.</td></tr>'}</tbody></table></div></section>
<section id="fonctions"><h2>Fonctions découvertes</h2><p class="muted">Part des agents qui ont <em>vu</em> la fonction (tous agents : organiques, recommandés, ambassadeurs). « jamais » : aucun agent ; jaune : moins de 1 % ; « indisponible » : migration absente dans ce scénario. La visibilité de chaque fonction est une hypothèse (lab/sim/model/site.mjs).</p>
<div class="tablewrap"><table class="compact"><thead><tr><th>Fonction</th>${cols}</tr></thead><tbody>${featureTable(results)}</tbody></table></div>
<div class="card" style="margin-top:10px"><h3>Pages jamais atteintes</h3><ul>${pagesNever}</ul></div></section>
<section id="reseau"><h2>Réseau et demande</h2><p class="muted">Indicateur clé du business plan : <strong>leads arrivés par un lien d'apporteur</strong>. Partages, portée et taux de clic sont des hypothèses.</p>
<div class="tablewrap"><table><thead><tr><th>Réseau d'apporteurs</th>${cols}</tr></thead><tbody>${networkRows}</tbody></table></div>
<h3 style="margin-top:18px">Demande mesurée par les alertes (canton × type)</h3>${demandRows ? `<div class="scen">${demandRows}</div>` : '<p class="muted">Aucune alerte : la migration 015 est absente dans ces scénarios.</p>'}
</section>`
    : ""
}
${calibrationSection(calibration, calibrationData)}
${paramsSection(results, scenarios)}
<footer>Généré par lab/sim (niveau 0) · personas fictifs · simulation déterministe : même graine et mêmes paramètres, mêmes chiffres${has ? ` · empreintes ${results.map((r) => `${esc(r.scenario)} ${esc(r.fingerprint)}`).join(", ")}` : ""}.</footer>
</main></body></html>`;
}
