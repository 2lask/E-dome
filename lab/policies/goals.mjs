// Objectifs du niveau 1 en lecture seule, avec leurs étapes (entonnoir) et leur
// oracle dans l'URL et le DOM (docs/LABO-IA.md §4.1). Les objectifs d'écriture
// (creer_compte, publier_bien, obtenir_lien_apporteur, conclure_vente…) attendent
// l'étape 6.
//
// Inscription intégrée (décembre 2026) : /publier est ouvert aux visiteurs, le
// compte n'est demandé qu'au clic sur « Publier le bien », dans une boîte de
// dialogue ; favoris, alertes et « Recommander » ouvrent la même boîte sur place.
// En lecture seule, un agent ne peut pas aller plus loin que cette boîte : un
// vendeur qui l'atteint au moment de publier a ATTEINT son intention, bloquée
// par la lecture seule (drapeau `publishBlocked`, étape « inscription »). Ce
// n'est pas un abandon sans progrès (voir `readOnlyOutcome`, decide.mjs).

const visited = (s, p) => s.visited.has(p);
const visitedPrefix = (s, p) => [...s.visited].some((v) => v === p || v.startsWith(`${p}/`));

export const GOALS = {
  decouvrir: {
    label: "Découvrir E-Dome",
    lexicon: ["gagner", "apporteur", "vendre", "tarifs", "aide", "propos", "comment", "explorer", "recommander"],
    targets: ["/apporteurs", "/vendre", "/tarifs", "/aide"],
    steps: [
      { id: "entree", label: "Arrivée", test: (s) => s.visited.size >= 1 },
      { id: "pages4", label: "4 pages distinctes", test: (s) => s.visited.size >= 4 },
      { id: "apporteurs", label: "Lit « Gagner »", test: (s) => visited(s, "/apporteurs") },
      { id: "vendre", label: "Lit « Vendre »", test: (s) => visited(s, "/vendre") },
    ],
  },
  trouver_bien: {
    label: "Trouver un bien",
    lexicon: ["explorer", "rechercher", "budget", "chambres", "trier", "à vendre", "à louer", "chf", "m²", "pièces", "biens", "commission"],
    targets: ["/explorer", "/explorer/[id]"],
    steps: [
      { id: "explorer", label: "Ouvre l'Explorer", test: (s) => visited(s, "/explorer") },
      { id: "recherche", label: "Cherche ou filtre", test: (s) => s.flags.searched || s.flags.filtered, optional: true },
      { id: "fiche", label: "Ouvre une fiche", test: (s) => visited(s, "/explorer/[id]") },
      { id: "contact", label: "Remplit le contact (sans envoyer)", test: (s) => s.flags.contactFilled, optional: true },
    ],
  },
  comprendre_vente: {
    label: "Comprendre comment vendre",
    lexicon: ["vendre", "publier", "tarifs", "prix", "commission", "gratuit", "estimer"],
    targets: ["/vendre", "/tarifs", "/publier"],
    steps: [
      { id: "vendre", label: "Lit « Vendre »", test: (s) => visited(s, "/vendre") },
      { id: "tarifs", label: "Lit « Tarifs »", test: (s) => visited(s, "/tarifs") },
      { id: "publier", label: "Essaie de publier", test: (s) => s.flags.publishAttempt, optional: true },
      { id: "inscription", label: "Atteint l'inscription au clic sur « Publier le bien » (bloqué : lecture seule)", test: (s) => s.flags.publishBlocked, optional: true, readOnlyWall: true },
    ],
  },
  comprendre_publication: {
    label: "Comprendre comment mettre en location",
    lexicon: ["tarifs", "aide", "publier", "louer", "conditions", "question"],
    targets: ["/tarifs", "/aide", "/publier"],
    steps: [
      { id: "tarifs", label: "Lit « Tarifs »", test: (s) => visited(s, "/tarifs") },
      { id: "aide", label: "Lit « Aide »", test: (s) => visited(s, "/aide") },
      { id: "publier", label: "Essaie de publier", test: (s) => s.flags.publishAttempt },
      { id: "inscription", label: "Atteint l'inscription au clic sur « Publier le bien » (bloqué : lecture seule)", test: (s) => s.flags.publishBlocked, optional: true, readOnlyWall: true },
    ],
  },
  comprendre_apport: {
    label: "Comprendre l'apport d'affaires",
    lexicon: ["gagner", "apporteur", "recommander", "commission", "tarifs", "lien", "prime"],
    targets: ["/apporteurs", "/explorer/[id]", "/tarifs"],
    steps: [
      { id: "apporteurs", label: "Lit « Gagner »", test: (s) => visited(s, "/apporteurs") },
      { id: "fiche", label: "Ouvre une fiche avec commission", test: (s) => visited(s, "/explorer/[id]") },
      { id: "tarifs", label: "Lit « Tarifs »", test: (s) => visited(s, "/tarifs"), optional: true },
    ],
  },
};

/** Étapes atteintes d'un objectif. */
export function reachedSteps(goalId, state) {
  return GOALS[goalId].steps.filter((st) => st.test(state)).map((st) => st.id);
}

/** Réussite = toutes les étapes non facultatives atteintes. */
export function goalSuccess(goalId, state) {
  return GOALS[goalId].steps.filter((st) => !st.optional).every((st) => st.test(state));
}

/** Objectifs dont la publication fait partie : un vendeur ou un bailleur. */
export const PUBLISH_GOALS = ["comprendre_vente", "comprendre_publication"];

/** L'objectif est-il arrêté par la lecture seule (boîte d'inscription atteinte) ? */
export function goalBlocked(goalId, state) {
  return GOALS[goalId].steps.some((st) => st.readOnlyWall && st.test(state));
}

/** Progression globale 0..1 sur les objectifs du persona. */
export function progression(goals, state) {
  let total = 0;
  let done = 0;
  for (const g of goals) {
    for (const st of GOALS[g].steps) {
      if (st.optional) continue;
      total++;
      if (st.test(state)) done++;
    }
  }
  return total ? done / total : 1;
}

/** Cibles encore non atteintes (pour la pertinence des liens). */
export function pendingTargets(goals, state) {
  const out = new Set();
  for (const g of goals) for (const t of GOALS[g].targets) if (!visitedPrefix(state, t) && !state.visited.has(t)) out.add(t);
  return out;
}

export { visitedPrefix };
