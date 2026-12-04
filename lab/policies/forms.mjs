// Remplissage de formulaires selon l'aisance — JAMAIS de soumission au niveau 1
// en lecture seule (les boutons d'envoi sont exclus des actions possibles, et le
// réseau bloque de toute façon toute écriture).

/** Boutons qu'un agent en lecture seule ne doit jamais presser. */
export const FORBIDDEN_BUTTON = /envoyer|publier le|publier mon|créer (mon|un|le) compte|s'inscrire|inscription|se connecter|connexion|valider|confirmer|supprimer|payer|j'ai payé|enregistrer|signaler|déconnexion|se déconnecter|obtenir mon lien|réserver|commander|acheter|souscrire|s'abonner|accepter|copilote|analyser avec/i;

export function isForbiddenButton(c) {
  if (c.submit) return true;
  return FORBIDDEN_BUTTON.test(c.name ?? "");
}

/**
 * Boutons interdits qui, pour un VISITEUR, n'écrivent rien : ils ouvrent la boîte
 * d'inscription intégrée (src/components/auth/inline-auth.tsx). L'agent ne les
 * presse jamais ; il peut les CHOISIR, comme action virtuelle « intent » : son
 * intention est atteinte et arrêtée là par la lecture seule.
 *  - « Publier le bien » sur /publier (publish-form.tsx) ;
 *  - « Créer mon compte gratuit » ou « J'ai déjà un compte » du module
 *    « Recommander » d'une fiche (apporteur-card.tsx).
 * Favoris et alertes ouvrent la boîte par un bouton autorisé : la boîte est
 * alors réellement ouverte, puis détectée (browser-agent.mjs).
 */
const READ_ONLY_INTENTS = [
  { intent: "publier", page: "/publier", name: /^publier le bien$/i },
  { intent: "recommander", page: "/explorer/[id]", name: /^(créer mon compte gratuit|j'ai déjà un compte)$/i },
];

/** Intention virtuelle portée par un bouton interdit sur cette page, ou null. */
export function readOnlyIntentOf(c, page) {
  const name = (c.name ?? "").trim();
  return READ_ONLY_INTENTS.find((x) => x.page === page && x.name.test(name))?.intent ?? null;
}

/** Intention d'une boîte d'inscription ouverte par un bouton autorisé. */
export function dialogIntentOf(buttonName) {
  const n = (buttonName ?? "").toLowerCase();
  if (/favori/.test(n)) return "favori";
  if (/alerte|prévenez/.test(n)) return "alerte";
  if (/recommand|lien/.test(n)) return "recommander";
  return "autre";
}

/** Champs jamais remplis (mot de passe, fichier). */
export function isSkippedField(c) {
  return ["password", "file", "hidden"].includes(c.type) || /mot de passe|password/i.test(c.name ?? "");
}

export function isSearchField(c) {
  return c.role === "searchbox" || c.type === "search" || c.role === "combobox" || /recherch|commande ou recherche/i.test(c.name ?? "");
}

const MESSAGES = [
  "Bonjour, ce bien m'intéresse. Est-il encore disponible ?",
  "Bonjour, serait-il possible de visiter samedi matin ?",
  "Bonjour, quelles sont les charges mensuelles ?",
];

/** Valeur plausible pour un champ, avec erreurs volontaires si l'aisance est faible. */
export function valueFor(c, persona, rng) {
  const n = (c.name ?? "").toLowerCase();
  const clumsy = persona.aisance < 0.35 && rng.chance(0.4);
  if (isSearchField(c)) return rng.chance(0.5) ? persona.recherche : persona.localite;
  if (/e-?mail|courriel/.test(n) || c.type === "email") return clumsy ? persona.email.replace("@", "") : persona.email;
  if (/téléphone|telephone|phone|natel/.test(n) || c.type === "tel") return clumsy ? persona.telephone.replace(/\s/g, "") : persona.telephone;
  if (/prénom/.test(n)) return persona.prenom;
  if (/nom/.test(n)) return `${persona.prenom} ${persona.nom}`;
  if (/message|description|question|projet/.test(n) || c.tag === "textarea") return rng.pick(MESSAGES);
  if (/budget|prix|montant|fonds propres|revenu|loyer/.test(n) || c.type === "number") {
    const v = persona.budget ?? rng.pick([450000, 900000, 120000, 2400]);
    if (clumsy) return rng.pick([`${(v / 1e6).toFixed(1)}M`, `${v.toLocaleString("fr-CH")}.-`, `${v} CHF`]);
    return String(v);
  }
  if (/localit|ville|lieu|npa/.test(n)) return persona.localite;
  return persona.localite;
}
