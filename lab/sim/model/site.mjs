// Niveau 0 — modèle du site sous forme de graphe d'états (docs/LABO-IA.md §4.3).
//
// Sources :
//  - pages et accès : src/lib/nav.ts (entrées memberOnly), lab/config/routes.json
//    (publiques, membres, parquées), routes de src/app/(app)/ ;
//  - liens déclarés (`links`) : a priori de navigation, utilisé seulement là où le
//    niveau 1 n'a rien mesuré (lissage, voir sim/engine.mjs). Ce sont des HYPOTHÈSES
//    tirées de la structure des pages, pas des mesures ;
//  - fonctions (`FEATURES`) : composants réellement présents dans src/ (cités), avec
//    leur besoin d'un compte et de migrations (supabase/migrations/014 à 017) ;
//  - visibilité d'une fonction : HYPOTHÈSE (probabilité qu'un visiteur la remarque).
//
// Inscription intégrée (décembre 2026, src/components/auth/inline-auth.tsx) :
//  - /publier est PUBLIC : un visiteur remplit l'annonce ; le compte est demandé
//    dans une boîte de dialogue au clic sur « Publier le bien » (publish-form.tsx) ;
//  - favoris, alertes et « Recommander » ouvrent la même boîte sur place, au lieu
//    d'envoyer vers /auth/* ;
//  - les pages /auth/* restent atteignables par la navigation (« Créer un compte »,
//    « Se connecter ») : un clic vers elles reste un mur « page ».
//
// Découverte contextuelle (décembre 2026, docs/DECOUVERTE-FONCTIONS.md) : une fonction
// peut aussi se montrer HORS de sa page, au moment du parcours où elle sert (CONTEXTS) :
//  - fiche d'une location : « Préparez votre dossier de location » près du formulaire ;
//  - après l'envoi d'une demande : « Suivre l'échange dans Mes demandes » (membre),
//    « Joindre votre dossier de location » (location) ;
//  - accueil d'un membre à qui un propriétaire a répondu : lignes « À faire » (messages
//    non lus, créneaux à choisir) vers Mes demandes ;
//  - demande conclue : Déménagement (Mes demandes) et Règlements (Demandes, accueil).
//    Le modèle ne simule pas la conclusion d'une vente ou d'un bail : ces deux chemins
//    sont déclarés mais jamais déclenchés (événement « conclusion »).
// Agences et Recherches sortent des points d'entrée au lancement : aucun lien n'y mène.

/** Version du modèle : un changement de modèle impose de réajuster κ. */
export const MODEL_VERSION = "2026-12-decouverte-contextuelle";

/** Pages du graphe. access : public | auth | member. */
export const PAGES = {
  "/": { access: "public", label: "Accueil", links: ["/explorer", "/apporteurs", "/vendre", "/tarifs", "/aide", "/a-propos", "/contact", "/auth/connexion", "/auth/inscription", "/explorer/[id]", "/ville/neuchatel", "/ville/lausanne"] },
  "/explorer": { access: "public", label: "Explorer", links: ["/explorer/[id]", "/", "/apporteurs", "/auth/connexion"] },
  "/explorer/[id]": { access: "public", label: "Fiche d'un bien", links: ["/explorer", "/explorer/[id]", "/", "/apporteurs", "/auth/inscription", "/auth/connexion"] },
  "/ville/neuchatel": { access: "public", label: "Ville : Neuchâtel", links: ["/explorer", "/explorer/[id]", "/", "/vendre"] },
  "/ville/lausanne": { access: "public", label: "Ville : Lausanne", links: ["/explorer", "/explorer/[id]", "/", "/vendre"] },
  "/apporteurs": { access: "public", label: "Gagner (apporteurs)", links: ["/explorer/[id]", "/explorer", "/aide", "/tarifs", "/auth/inscription", "/auth/connexion", "/"] },
  "/vendre": { access: "public", label: "Vendre", links: ["/tarifs", "/auth/connexion", "/apporteurs", "/aide", "/"] },
  "/tarifs": { access: "public", label: "Tarifs", links: ["/auth/connexion", "/auth/inscription", "/vendre", "/aide", "/"] },
  "/aide": { access: "public", label: "Aide", links: ["/contact", "/apporteurs", "/explorer", "/auth/connexion", "/"] },
  "/a-propos": { access: "public", label: "À propos", links: ["/aide", "/", "/explorer"] },
  "/contact": { access: "public", label: "Contact", links: ["/aide", "/explorer", "/"] },
  "/conditions": { access: "public", label: "Conditions", links: ["/apporteurs", "/", "/auth/connexion"] },
  "/confidentialite": { access: "public", label: "Confidentialité", links: ["/", "/auth/connexion", "/apporteurs"] },
  "/agences": { access: "public", label: "Agences", links: ["/", "/tarifs", "/contact"] },
  "/demenagement": { access: "public", label: "Déménagement", links: ["/", "/explorer"] },
  "/recherches": { access: "public", label: "Recherches", links: ["/explorer", "/"] },
  "/auth/connexion": { access: "auth", label: "Connexion", links: ["/auth/inscription", "/", "/apporteurs", "/tarifs", "/conditions"] },
  "/auth/inscription": { access: "auth", label: "Inscription", links: ["/auth/connexion", "/conditions", "/confidentialite", "/"] },
  // Pages membres (src/lib/nav.ts : memberOnly ; fermées par le proxy pour un visiteur).
  "/bienvenue": { access: "member", label: "Bienvenue", links: ["/publier", "/explorer", "/apporteurs", "/tableau-de-bord"] },
  // Ouvert aux visiteurs (src/lib/supabase/proxy.ts) : la boîte d'inscription s'ouvre au clic sur « Publier le bien ».
  "/publier": { access: "public", label: "Publier un bien", links: ["/vendre", "/tarifs", "/aide", "/explorer", "/"] },
  "/mes-biens": { access: "member", label: "Mes biens", links: ["/tableau-de-bord", "/demandes"] },
  "/tableau-de-bord": { access: "member", label: "Tableau de bord", links: ["/demandes", "/messages", "/reglements"] },
  "/demandes": { access: "member", label: "Demandes", links: ["/messages", "/tableau-de-bord"] },
  "/messages": { access: "member", label: "Messages", links: ["/demandes"] },
  "/mes-demandes": { access: "member", label: "Mes demandes (acheteur)", links: ["/explorer", "/explorer/[id]", "/dossier", "/demenagement"] },
  "/favoris": { access: "member", label: "Favoris", links: ["/explorer/[id]", "/alertes"] },
  "/alertes": { access: "member", label: "Alertes", links: ["/explorer"] },
  "/reglements": { access: "member", label: "Règlements", links: ["/tableau-de-bord"] },
  "/dossier": { access: "member", label: "Dossier locataire", links: ["/explorer", "/demenagement"] },
};

/** Pages du graphe dont l'accès est réservé aux membres (src/lib/nav.ts). */
export const MEMBER_PAGES = Object.keys(PAGES).filter((p) => PAGES[p].access === "member");
export const AUTH_PAGES = ["/auth/connexion", "/auth/inscription"];
export const isAuthPage = (p) => p === "/auth/connexion" || p === "/auth/inscription";

/**
 * Fonctions découvrables. requires : migrations nécessaires ; account : compte
 * obligatoire pour l'UTILISER (la voir reste possible) ; visibility : probabilité
 * qu'un visiteur présent sur la page la remarque (HYPOTHÈSE, modulée par la curiosité).
 */
export const FEATURES = {
  contact: { label: "Contacter le propriétaire", page: "/explorer/[id]", requires: [], account: false, visibility: 0.9, src: "src/components/listing/inquiry-form.tsx (visiteurs compris, sans compte)" },
  demande_visite: { label: "Demander une visite", page: "/explorer/[id]", requires: [], account: false, visibility: 0.45, src: "inquiry-form.tsx (type « visite »)" },
  recommander: { label: "Recommander (lien d'apporteur)", page: "/explorer/[id]", requires: [], account: true, visibility: 0.6, src: "src/components/listing/apporteur-card.tsx (« Créer mon compte gratuit » : boîte d'inscription intégrée)" },
  partager: { label: "Partager l'annonce", page: "/explorer/[id]", requires: [], account: false, visibility: 0.3, src: "src/components/listing/share-button.tsx" },
  favori: { label: "Ajouter aux favoris", page: "/explorer/[id]", requires: ["015"], account: true, visibility: 0.55, src: "src/components/listing/favorite-button.tsx (migration 015)" },
  alerte: { label: "Créer une alerte de recherche", page: "/explorer", requires: ["015"], account: true, visibility: 0.3, src: "src/components/listing/alert-create.tsx (variante bouton)" },
  prevenez_moi: { label: "« Prévenez-moi » (recherche vide)", page: "/explorer", requires: ["015"], account: true, visibility: 0.8, onlyEmpty: true, src: "alert-create.tsx (variante notify, recherche vide)" },
  signaler: { label: "Signaler une annonce", page: "/explorer/[id]", requires: ["014"], account: false, visibility: 0.08, src: "src/components/listing/report-listing.tsx (migration 014)" },
  annonce_verifiee: { label: "Badge « annonce vérifiée »", page: "/explorer/[id]", requires: ["014"], account: false, visibility: 0.35, src: "src/components/listing/trust-blocks.tsx (migration 014)" },
  carte: { label: "Carte de localisation", page: "/explorer/[id]", requires: ["017"], account: false, visibility: 0.5, src: "src/components/listing/location-map.tsx (migration 017)" },
  capacite: { label: "Capacité financière", page: "/explorer/[id]", requires: [], account: false, visibility: 0.3, src: "src/components/listing/affordability-card.tsx" },
  copilote: { label: "Copilote IA", page: "/explorer/[id]", requires: [], account: false, visibility: 0.15, src: "src/components/home/copilot-button.tsx" },
  messagerie: { label: "Messagerie acheteur-propriétaire", page: "/mes-demandes", requires: ["016"], account: true, visibility: 0.7, src: "src/components/demandes/inquiry-thread.tsx (migration 016)" },
  creneaux_visite: { label: "Créneaux de visite", page: "/mes-demandes", requires: ["016"], account: true, visibility: 0.5, src: "inquiry-thread.tsx (migration 016)" },
  publier: { label: "Publier un bien", page: "/publier", requires: [], account: true, visibility: 1, src: "src/app/(app)/publier (formulaire ouvert, compte au clic sur « Publier le bien »)" },
  tableau_de_bord: { label: "Tableau de bord", page: "/tableau-de-bord", requires: [], account: true, visibility: 1, src: "src/lib/nav.ts (memberOnly)" },
  dossier: { label: "Dossier locataire", page: "/dossier", requires: [], account: true, visibility: 1, src: "src/app/(app)/dossier" },
  demenagement: { label: "Déménagement", page: "/demenagement", requires: [], account: false, visibility: 1, src: "src/app/(app)/demenagement" },
  agences: { label: "Espace agences", page: "/agences", requires: [], account: false, visibility: 1, src: "src/app/(app)/agences (hors des points d'entrée au lancement)" },
  recherches: { label: "Recherches (demande publique)", page: "/recherches", requires: [], account: false, visibility: 1, src: "src/app/(app)/recherches (hors des points d'entrée au lancement)" },
  mes_demandes: { label: "Mes demandes envoyées", page: "/mes-demandes", requires: [], account: true, visibility: 1, src: "src/app/(app)/mes-demandes" },
  reglements: { label: "Règlements des commissions", page: "/reglements", requires: [], account: true, visibility: 1, src: "src/app/(app)/reglements" },
};

/**
 * Découverte contextuelle : une fonction montrée hors de sa page, à un moment du
 * parcours (événement). when : conditions (member : compte connecté ; tx : type du bien
 * de la demande ; reponse : un propriétaire a répondu). visibility : probabilité de
 * remarquer l'élément (HYPOTHÈSE, modulée par la curiosité, comme FEATURES).
 * Événements émis par sim/engine.mjs : fiche, demande_envoyee, accueil_membre.
 * « conclusion » n'est pas émis (vente ou bail conclus non simulés).
 */
export const CONTEXTS = [
  { feature: "dossier", event: "fiche", when: { tx: "location" }, visibility: 0.3, src: "inquiry-form.tsx : « Préparez votre dossier de location » près du formulaire (location à l'année)" },
  { feature: "dossier", event: "demande_envoyee", when: { tx: "location" }, visibility: 0.6, src: "inquiry-form.tsx : « Joindre votre dossier de location » après « Demande envoyée »" },
  { feature: "mes_demandes", event: "demande_envoyee", when: { member: true }, visibility: 0.6, src: "inquiry-form.tsx : « Suivre l'échange dans Mes demandes »" },
  { feature: "mes_demandes", event: "accueil_membre", when: { member: true, reponse: true }, visibility: 0.8, src: "member-home.tsx : « À faire » (messages non lus, créneaux à choisir)" },
  { feature: "messagerie", event: "accueil_membre", when: { member: true, reponse: true }, visibility: 0.8, src: "member-home.tsx : « N messages non lus sur vos demandes »" },
  { feature: "creneaux_visite", event: "accueil_membre", when: { member: true, reponse: true }, visibility: 0.4, src: "member-home.tsx : « N créneaux de visite à choisir » (si le propriétaire en propose)" },
  { feature: "demenagement", event: "conclusion", when: { member: true }, visibility: 0.5, src: "sent-demandes.tsx : « Demander des devis » sur une demande conclue" },
  { feature: "reglements", event: "conclusion", when: { member: true }, visibility: 0.8, src: "demandes-inbox.tsx : « Voir le règlement » ; member-home.tsx : « règlements à traiter »" },
];

/** Contextes par événement (index inverse). */
export const CONTEXTS_BY_EVENT = CONTEXTS.reduce((acc, c) => {
  (acc[c.event] ??= []).push(c);
  return acc;
}, {});

/** Le contexte s'applique-t-il ? s = { member, tx, replied }. */
export function contextApplies(c, s) {
  const w = c.when ?? {};
  if (w.member && !s.member) return false;
  if (w.tx && w.tx !== s.tx) return false;
  if (w.reponse && !s.replied) return false;
  return true;
}

/** Fonctions présentes sur chaque page (index inverse). */
export const FEATURES_BY_PAGE = Object.entries(FEATURES).reduce((acc, [id, f]) => {
  (acc[f.page] ??= []).push(id);
  return acc;
}, {});

/** Une fonction est-elle disponible (migrations appliquées) ? */
export const featureAvailable = (id, migrations) => FEATURES[id].requires.every((m) => migrations[m]);

/**
 * Intention portée par un « mur d'inscription » selon la page d'où vient le clic et
 * le rôle. Dans les journaux du niveau 1 antérieurs à l'inscription intégrée, un clic
 * vers /auth/* est un lien membre (Publier, Recommander, Tableau de bord…) ; on lui
 * donne ici un SENS selon la page (HYPOTHÈSE documentée) :
 *  - vendeur, bailleur : publier (le CTA « Publier » est partout sur les pages vendeurs ;
 *    il mène désormais à /publier, ouvert : voir `wallKind`) ;
 *  - apporteur : recommander ;
 *  - depuis une fiche : recommander (module « Recommander », apporteur-card.tsx) ;
 *  - depuis l'Explorer : alerte (si la migration 015 est là), sinon navigation membre ;
 *  - curieux depuis /apporteurs : recommander ; sinon : navigation vers un espace membre.
 */
export function wallIntent(fromPage, role, migrations) {
  if (role === "vendeur" || role === "bailleur") return fromPage === "/explorer/[id]" ? "recommander" : "publier";
  if (role === "apporteur") return "recommander";
  if (fromPage === "/explorer/[id]") return "recommander";
  if (fromPage === "/apporteurs") return "recommander";
  if (fromPage === "/explorer") return migrations["015"] ? "alerte" : "membre";
  return "membre";
}

/**
 * Forme du mur pour une intention :
 *  - « publier » hors de /publier : le CTA mène au formulaire /publier (public), pas
 *    à /auth ; le mur viendra au clic sur « Publier le bien » → « formulaire » ;
 *  - « publier » sur /publier, « recommander » depuis une fiche, « alerte »,
 *    « favori » : boîte d'inscription intégrée, sans changement de page → « dialogue » ;
 *  - sinon (« membre », recommander depuis /apporteurs…) : la page /auth/* → « page ».
 */
export function wallKind(fromPage, intent) {
  if (intent === "publier") return fromPage === "/publier" ? "dialogue" : "formulaire";
  if (intent === "alerte" || intent === "favori") return "dialogue";
  if (intent === "recommander" && fromPage === "/explorer/[id]") return "dialogue";
  return "page";
}

/** Rôles qui publient (objectifs comprendre_vente et comprendre_publication du niveau 1). */
export const PUBLISHERS = new Set(["vendeur", "bailleur"]);

/** Libellés des intentions. */
export const INTENT_LABELS = {
  contact: "Contacter un propriétaire",
  publier: "Publier un bien",
  recommander: "Prendre un lien d'apporteur",
  alerte: "Créer une alerte",
  favori: "Ajouter un favori",
  membre: "Ouvrir un espace membre",
};

/**
 * Points d'entrée. Au niveau 1, ces poids sont un PARAMÈTRE du labo
 * (lab/runner/browser-agent.mjs : entryPath), pas une mesure de vrais visiteurs ;
 * le niveau 0 les reprend tels quels (hypothèse), plus les arrivées directes sur une
 * fiche que crée la présence d'annonces (paramètre attractionAnnonce).
 */
export function entryWeights(persona) {
  return [
    ["/", 0.6],
    ["/explorer", 0.18],
    ["/ville/neuchatel", 0.06],
    ["/ville/lausanne", 0.06],
    ["/apporteurs", persona.role === "apporteur" ? 0.2 : 0.05],
    ["/vendre", ["vendeur", "bailleur"].includes(persona.role) ? 0.15 : 0.03],
  ];
}

/** Page « clé » de découverte par rôle (étape « découverte » de l'entonnoir). */
export function discoveryReached(role, visited) {
  if (role === "acheteur" || role === "locataire") return visited.has("/explorer/[id]") || visited.has("/explorer");
  if (role === "vendeur" || role === "bailleur") return visited.has("/vendre") || visited.has("/tarifs") || visited.has("/publier");
  if (role === "apporteur") return visited.has("/apporteurs") || visited.has("/explorer/[id]");
  return visited.size >= 4;
}

/** Ville d'une page /ville/* → canton (pour les annonces vues). */
export const CITY_CANTON = { neuchatel: "NE", lausanne: "VD", geneve: "GE", fribourg: "FR", sion: "VS" };
