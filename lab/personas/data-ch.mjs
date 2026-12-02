// Données suisses romandes pour personas FICTIFS. Prénoms et noms courants,
// combinés au hasard : aucune personne réelle n'est visée.

/** Cantons (Suisse romande d'abord), poids ≈ population francophone. */
export const CANTONS = [
  { code: "VD", weight: 32, localites: ["Lausanne", "Yverdon-les-Bains", "Montreux", "Nyon", "Renens", "Vevey", "Morges", "Pully", "Gland", "Aigle"] },
  { code: "GE", weight: 20, localites: ["Genève", "Carouge", "Vernier", "Lancy", "Meyrin", "Onex", "Thônex", "Versoix"] },
  { code: "FR", weight: 11, localites: ["Fribourg", "Bulle", "Villars-sur-Glâne", "Marly", "Estavayer", "Romont"] },
  { code: "VS", weight: 11, localites: ["Sion", "Martigny", "Monthey", "Sierre", "Conthey", "Saint-Maurice"] },
  { code: "NE", weight: 10, localites: ["Neuchâtel", "La Chaux-de-Fonds", "Le Locle", "Boudry", "Peseux", "Corcelles", "Marin-Epagnier", "Val-de-Travers"] },
  { code: "JU", weight: 4, localites: ["Delémont", "Porrentruy", "Saignelégier", "Bassecourt"] },
  { code: "BE", weight: 4, localites: ["Bienne", "Moutier", "Saint-Imier", "Tramelan", "La Neuveville"] },
];

export const PRENOMS = {
  f: {
    jeune: ["Léa", "Emma", "Chloé", "Zoé", "Inès", "Jade", "Lina", "Manon", "Camille", "Aïcha", "Mia", "Elena"],
    adulte: ["Sophie", "Julie", "Céline", "Nathalie", "Sandra", "Valérie", "Laura", "Sarah", "Mélanie", "Nadia", "Stéphanie", "Ana"],
    senior: ["Monique", "Danielle", "Françoise", "Josiane", "Marianne", "Christiane", "Yvette", "Ginette", "Liliane", "Claudine"],
  },
  m: {
    jeune: ["Noah", "Liam", "Gabriel", "Luca", "Nathan", "Sami", "Arthur", "Matteo", "Louis", "Adam", "Théo", "Elias"],
    adulte: ["Marc", "Nicolas", "David", "Sébastien", "Olivier", "Julien", "Stéphane", "Reto", "Fabien", "Yves", "Cédric", "Patrick"],
    senior: ["Jean-Pierre", "Pierre-André", "Michel", "Bernard", "Claude", "Jacques", "Gérard", "Roland", "Hans-Peter", "René"],
  },
};

export const NOMS = [
  "Perrenoud", "Favre", "Rochat", "Jaquet", "Monnier", "Girard", "Bonvin", "Fournier", "Chappuis", "Sauthier",
  "Rey", "Clerc", "Python", "Burri", "Matthey", "Jeanneret", "Huguenin", "Ducommun", "Vuilleumier", "Pittet",
  "Mottier", "Rossier", "Bovet", "Gerber", "Zimmermann", "Bernasconi", "Krasniqi", "Diallo", "Da Silva", "Rossi",
  "Fragnière", "Cuche", "Schaller", "Berset", "Dubois", "Morel", "Tissot", "Aebischer", "Lambiel", "Moret",
];

export const METIERS = {
  jeune: ["apprenti", "étudiante", "assistante en soins", "employé de commerce", "développeuse", "serveur"],
  adulte: ["enseignante", "ingénieur", "infirmier", "agent d'assurance", "comptable", "architecte", "courtière indépendante", "artisan", "fonctionnaire"],
  senior: ["retraitée", "retraité", "ancien horloger", "médecin à la retraite", "agricultrice"],
};

/** Requêtes qu'un persona tape dans la recherche, selon son rôle. */
export const RECHERCHES = {
  acheteur: ["appartement", "maison", "attique", "villa", "4,5 pièces", "vue lac"],
  locataire: ["studio", "appartement", "3 pièces", "location", "colocation"],
  vendeur: ["maison", "estimation", "vendre"],
  bailleur: ["louer", "appartement", "rendement"],
  apporteur: ["commission", "appartement", "villa"],
  curieux: ["lac", "neuf", "chalet", "loft"],
};

/** Budgets plausibles (CHF) par rôle : achat ou loyer mensuel. */
export const BUDGETS = {
  acheteur: [650000, 850000, 1100000, 1400000, 1900000],
  locataire: [1200, 1600, 2100, 2800],
};

/** Plage de téléphone FICTIVE documentée par le labo : indicatif 00, jamais attribué. */
export function fictivePhone(rng) {
  const d = () => rng.int(0, 9);
  return `+41 00 000 ${d()}${d()} ${d()}${d()}`;
}

export function labEmail(campaign, i) {
  return `lab-${campaign}-${i}@example.com`;
}
