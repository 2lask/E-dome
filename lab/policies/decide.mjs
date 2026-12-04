// Politique de décision du niveau 1 (docs/LABO-IA.md §4.2) : ε-glouton + softmax,
// patience, frustration, détection de boucle, abandon. Fonctions pures, testées.
import { hash32 } from "../core/rng.mjs";
import { normalizePath } from "../core/paths.mjs";
import { GOALS, PUBLISH_GOALS, progression, pendingTargets } from "./goals.mjs";

const FRUSTRATION_CAUSES = {
  page_error: { gravity: 1.0, trigger: "erreur_sans_explication" },
  http_error: { gravity: 0.8, trigger: "erreur_sans_explication" },
  element_missing: { gravity: 0.5, trigger: "erreur_sans_explication" },
  stall: { gravity: 0.6, trigger: "erreur_sans_explication" },
  login_wall: { gravity: 0.7, trigger: "inscription_forcee" },
  slow_page: { gravity: 0.3, trigger: "chargement_lent" },
  console_error: { gravity: 0.1, trigger: null },
  missing_h1: { gravity: 0.1, trigger: "jargon" },
  form_long: { gravity: 0.2, trigger: "formulaire_long" },
};

export function initState(persona) {
  return {
    steps: 0,
    patienceLeft: 8 + Math.round(persona.patience * 32),
    frustration: 0,
    frustrationThreshold: 1.5 + persona.tolerance * 4,
    noProgressLimit: 5 + Math.round(persona.patience * 10),
    sinceProgress: 0,
    lastProgress: 0,
    visited: new Set(),
    tried: new Set(),
    fingerprints: new Map(),
    /* publishForm : un champ de /publier rempli ; signupDialog : boîte
       d'inscription intégrée atteinte (ouverte, ou au clic d'un bouton que la
       lecture seule interdit) ; publishBlocked : atteinte au clic sur
       « Publier le bien » (intention atteinte, bloquée par la lecture seule). */
    flags: { searched: false, filtered: false, contactFilled: false, publishAttempt: false, loginWall: false, publishForm: false, signupDialog: false, publishBlocked: false },
    /** Intentions déjà arrêtées par la boîte d'inscription (une fois chacune). */
    walls: new Set(),
    recovered: false,
  };
}

/** Multiplicateur de frustration propre au persona. */
export function frustrationMultiplier(persona, cause) {
  const c = FRUSTRATION_CAUSES[cause];
  let m = 1;
  if (c?.trigger && persona.frustrations.includes(c.trigger)) m += 0.5;
  if (persona.aisance < 0.3) m *= 1.3;
  return m;
}

/** Ajoute de la frustration ; renvoie le delta. */
export function addFrustration(state, persona, cause) {
  const c = FRUSTRATION_CAUSES[cause] ?? { gravity: 0.3 };
  const delta = Math.round(c.gravity * frustrationMultiplier(persona, cause) * 100) / 100;
  state.frustration = Math.round((state.frustration + delta) * 100) / 100;
  return delta;
}

/** Coût d'une action sur la patience (une page lente coûte double si le persona y est sensible). */
export function spendPatience(state, persona, { slow = false } = {}) {
  let cost = 1;
  if (slow) cost += persona.frustrations.includes("chargement_lent") ? 1 : 0.5;
  state.patienceLeft = Math.round((state.patienceLeft - cost) * 100) / 100;
  state.steps++;
  return cost;
}

/** Met à jour la progression ; renvoie la nouvelle valeur. */
export function updateProgress(state, goals) {
  const p = progression(goals, state);
  if (p > state.lastProgress + 1e-9) {
    state.lastProgress = p;
    state.sinceProgress = 0;
  } else state.sinceProgress++;
  return p;
}

/** Empreinte d'état : URL normalisée + liste des actions disponibles. */
export function stateFingerprint(url, names) {
  return hash32(`${normalizePath(url)}|${[...names].sort().slice(0, 60).join("|")}`).toString(16);
}

export function recordFingerprint(state, fp) {
  const n = (state.fingerprints.get(fp) ?? 0) + 1;
  state.fingerprints.set(fp, n);
  return n;
}

/** Raison d'abandon, ou null. */
export function shouldAbandon(state, { loopCount = 0 } = {}) {
  if (state.frustration > state.frustrationThreshold) return "frustration";
  if (state.patienceLeft <= 0) return "patience";
  if (loopCount >= 3) return "boucle";
  if (state.sinceProgress >= state.noProgressLimit) return "sans_progres";
  return null;
}

/**
 * Issue d'une session arrêtée par la lecture seule. Un vendeur qui a atteint la
 * boîte d'inscription au clic sur « Publier le bien » a atteint son intention ;
 * la suite réelle serait l'inscription, que la lecture seule interdit. Tout ce
 * que l'agent fait ensuite (tourner en rond, se lasser, s'agacer) est un effet
 * du labo, pas un abandon : résultat « blocked », raison « inscription_au_publier ».
 */
export function readOnlyOutcome(state, why) {
  if (state.flags.publishBlocked && why) return { result: "blocked", reason: "inscription_au_publier" };
  return null;
}

export const candidateKey = (c) => `${c.kind}|${c.name}|${c.href ?? ""}`;

/** Pertinence d'une action pour les objectifs (0..~4). */
export function relevance(c, goals, state, persona) {
  const name = `${c.name} ${c.href ?? ""}`.toLowerCase();
  let r = 0;
  for (const g of goals) for (const w of GOALS[g].lexicon) if (name.includes(w)) r += 0.6;
  r = Math.min(r, 1.8);
  const pending = pendingTargets(goals, state);
  if (c.kind === "link" && c.href && !c.href.startsWith("#")) {
    const target = normalizePath(c.href);
    if (pending.has(target)) r += 2;
    if (state.visited.has(target)) r -= 0.8;
  }
  const onExplorer = state.current === "/explorer";
  if (onExplorer && goals.includes("trouver_bien")) {
    if ((c.kind === "field" && /recherch|budget/i.test(c.name)) || c.role === "searchbox") r += state.flags.searched ? 0 : 1.5 + (persona.habitudes.includes("cherche_direct") ? 1 : 0);
    if (c.kind === "select" || /commission/i.test(c.name)) r += state.flags.filtered ? 0 : 1;
  }
  if (state.current === "/explorer/[id]" && goals.includes("trouver_bien") && c.kind === "field" && /nom|e-mail|message|téléphone/i.test(c.name)) r += 1.2;
  /* /publier, ouvert aux visiteurs : un vendeur remplit l'annonce, puis clique
     « Publier le bien » (action « intent » : la boîte d'inscription, que la
     lecture seule n'ouvre pas). Mêmes poids que le contact d'une fiche. */
  const publishes = goals.some((g) => PUBLISH_GOALS.includes(g));
  if (state.current === "/publier" && publishes && !state.flags.publishBlocked) {
    if (c.kind === "field" || c.kind === "select") r += state.flags.publishForm ? 0.3 : 1.2;
    if (c.kind === "intent" && c.intent === "publier") r += state.flags.publishForm ? 1.5 : 0.3;
  }
  if (c.kind === "intent" && state.walls.has(c.intent)) r -= 2;
  if (c.kind === "back") r += persona.habitudes.includes("revient_souvent") ? 0.6 : -0.3;
  if (c.region === "footer") r -= 0.3;
  return r;
}

/** Coût estimé d'une action (champ, liste, retour). */
export function actionCost(c, persona) {
  if (c.kind === "intent") return 0;
  if (c.kind === "field") return persona.aisance < 0.3 ? 0.6 : 0.3;
  if (c.kind === "select" || c.kind === "toggle") return 0.3;
  if (c.kind === "back") return 0.4;
  return 0;
}

export function scoreCandidates(cands, goals, state, persona) {
  const habitWeight = persona.habitudes.includes("lit_tout") ? 1.2 : persona.habitudes.includes("survole") ? 0.8 : 1;
  return cands.map((c) => {
    const novelty = state.tried.has(candidateKey(c)) ? 0 : 1;
    const score = relevance(c, goals, state, persona) * habitWeight + novelty * persona.curiosite - actionCost(c, persona);
    return { c, score: Math.round(score * 1000) / 1000 };
  });
}

/** Choix ε-glouton (exploration) ou softmax (exploitation), reproductible par le PRNG. */
export function chooseAction(cands, state, persona, goals, rng) {
  if (!cands.length) return null;
  const prog = progression(goals, state);
  let epsilon = Math.min(0.85, Math.max(0.05, persona.curiosite * (1 - prog)));
  if (persona.habitudes.includes("clique_au_hasard")) epsilon = Math.max(epsilon, 0.5);
  epsilon = Math.round(epsilon * 1000) / 1000;
  const scored = scoreCandidates(cands, goals, state, persona);
  const top3 = [...scored].sort((a, b) => b.score - a.score).slice(0, 3).map(({ c, score }) => ({ kind: c.kind, name: c.name, href: c.href, score }));
  const explore = rng.next() < epsilon;
  let choice;
  if (explore) {
    const novel = cands.filter((c) => !state.tried.has(candidateKey(c)));
    choice = rng.pick(novel.length ? novel : cands);
  } else {
    const temp = 0.15 + (1 - persona.aisance) * 0.5;
    const max = Math.max(...scored.map((s) => s.score));
    const weights = scored.map((s) => [s.c, Math.exp((s.score - max) / temp)]);
    choice = rng.weighted(weights);
  }
  return { choice, epsilon, explored: explore, top3, progression: Math.round(prog * 1000) / 1000 };
}

/** Délai de lecture « humain », borné et mis à l'échelle (lab/config/limits.json : humanDelayScale). */
export function readingDelay(textLen, persona, scale = 1) {
  let cps = 15 + persona.aisance * 35;
  if (persona.habitudes.includes("lit_tout")) cps *= 0.5;
  if (persona.habitudes.includes("survole")) cps *= 2;
  const ms = 400 + Math.min(12000, ((textLen * 0.12) / cps) * 1000);
  return Math.round(ms * scale);
}
