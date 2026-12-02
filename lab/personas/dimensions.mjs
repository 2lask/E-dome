// Dimensions des personas (docs/LABO-IA.md §3.1), lois et corrélations.

/** Rôles et quotas (proportions exactes par la méthode du plus fort reste). */
export const ROLES = [
  ["acheteur", 0.24],
  ["locataire", 0.2],
  ["vendeur", 0.14], // propriétaire vendeur
  ["bailleur", 0.1],
  ["apporteur", 0.18],
  ["curieux", 0.14],
];

export const ROLE_LABELS = {
  acheteur: "Acheteur",
  locataire: "Locataire",
  vendeur: "Propriétaire vendeur",
  bailleur: "Bailleur",
  apporteur: "Apporteur",
  curieux: "Curieux",
};

/** Objectifs par rôle (niveau 1, lecture seule). Voir policies/goals.mjs. */
export const ROLE_GOALS = {
  acheteur: ["trouver_bien", "decouvrir"],
  locataire: ["trouver_bien"],
  vendeur: ["comprendre_vente", "decouvrir"],
  bailleur: ["comprendre_publication"],
  apporteur: ["comprendre_apport", "decouvrir"],
  curieux: ["decouvrir"],
};

/** Âge moyen et écart par rôle. */
export const AGE = {
  acheteur: [40, 10],
  locataire: [31, 9],
  vendeur: [57, 12],
  bailleur: [55, 11],
  apporteur: [42, 12],
  curieux: [33, 14],
};

export const HABITUDES = ["lit_tout", "survole", "cherche_direct", "clique_au_hasard", "revient_souvent"];
export const FRUSTRATIONS = ["chargement_lent", "formulaire_long", "jargon", "inscription_forcee", "erreur_sans_explication", "prix_flou"];
export const ACCESSIBILITE = [["aucune", 0.9], ["basse_vision", 0.04], ["clavier_seul", 0.04], ["daltonisme", 0.02]];

/** Langue : français d'abord (de-CH et it-CH prévus plus tard, poids nul). */
export const LANGUES = [["fr-CH", 1], ["de-CH", 0], ["it-CH", 0]];

/** Part des archétypes extrêmes injectés volontairement (§3.2 : 5 à 10 %). */
export const EXTREME_SHARE = 0.08;
export const EXTREMES = ["patience_minimale", "aisance_minimale", "clavier_seul"];

/** Moyenne d'aisance numérique selon l'âge (baisse avec l'âge, forte variance). */
export const aisanceMean = (age) => Math.min(0.92, Math.max(0.12, 1.05 - age * 0.011));

/** Probabilité de mobile selon l'âge (domine sous 35 ans). */
export const mobileShare = (age) => (age < 35 ? 0.72 : age < 55 ? 0.5 : 0.3);
