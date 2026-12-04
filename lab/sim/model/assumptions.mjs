// Niveau 0 — registre des paramètres et de leur SOURCE.
//
// Chaque paramètre porte :
//   source : "mesure"    → mesuré au niveau 1 (lab/sim/calibration.json, tiré de lab/runs/*/events.jsonl)
//            "hypothese" → valeur par défaut choisie et documentée, NON mesurée
//            "scenario"  → fixé par le scénario (lab/sim/scenarios/*.json)
//   note   : d'où vient la valeur, ou pourquoi elle a été choisie.
//
// Règle : aucune valeur « hypothese » n'est présentée comme un fait dans le rapport ;
// elles sont toutes listées dans la section « Paramètres non mesurés ».

export const PARAMS = {
  /* ── Scénario ─────────────────────────────────────────────────────────── */
  jours: { value: 7, source: "scenario", label: "Horizon simulé (jours)", note: "1 pas = 1 heure simulée ; les 10 000 découvertes ont lieu le premier jour, les retours ensuite." },
  annonces: { value: { NE: { vente: 1, location: 0 } }, source: "scenario", label: "Annonces en ligne au départ, par canton et type", note: "Aujourd'hui : 1 annonce publique (vente, Neuchâtel)." },
  nouvellesAnnoncesParJour: { value: 0, source: "scenario", label: "Nouvelles annonces exogènes par jour", note: "Annonces publiées hors population simulée (propriétaires démarchés, etc.)." },
  regionsNouvellesAnnonces: { value: "toutes", source: "scenario", label: "Cantons des nouvelles annonces exogènes", note: "« toutes » : réparties selon le poids des cantons romands ; sinon liste de cantons." },
  confirmationEmail: { value: "bloquante", source: "scenario", label: "Confirmation d'e-mail", note: "« bloquante » : pas de session avant le clic dans l'e-mail (src/components/auth/auth-form.tsx) ; « non_bloquante » : session immédiate." },
  migrations: { value: { "014": false, "015": false, "016": false, "017": false }, source: "scenario", label: "Migrations appliquées", note: "014 confiance (signalement, badge vérifié), 015 favoris et alertes, 016 messagerie et créneaux, 017 géolocalisation et carte." },
  ambassadeurs: { value: 0, source: "scenario", label: "Apporteurs actifs dès le départ (ambassadeurs)", note: "Comptes déjà créés, lien pris le premier jour." },
  inscriptionPossible: { value: true, source: "scenario", label: "Inscription possible", note: "false = conditions du niveau 1 (visiteurs anonymes, toute écriture bloquée)." },
  mimiqueNiveau1: { value: false, source: "scenario", label: "Imiter les agents du niveau 1", note: "Étalonnage : succès = objectifs du niveau 1, contact « rempli » au taux mesuré, ni retours ni réseau." },
  retours: { value: true, source: "scenario", label: "Retours sur le site (habitudes, confirmations, alertes)", note: "" },
  reseau: { value: true, source: "scenario", label: "Effets de réseau (partages des apporteurs, attraction des annonces)", note: "" },
  plafondEmailsParHeure: { value: null, source: "scenario", label: "Plafond d'e-mails de confirmation par heure", note: "null = pas de plafond. Le SMTP intégré de Supabase limite le débit ; la valeur réelle du projet n'est PAS connue du labo : à vérifier avant de s'en servir." },

  /* ── Hypothèses : réseau ──────────────────────────────────────────────── */
  probaPartage: { value: 0.6, source: "hypothese", label: "Part des apporteurs avec lien qui le partagent", note: "Non mesuré : aucun apporteur réel suivi." },
  partagesParApporteur: { value: 3, source: "hypothese", label: "Partages moyens par apporteur qui partage", note: "Loi de Poisson ; étalés sur 72 h." },
  partagesParAmbassadeur: { value: 12, source: "hypothese", label: "Partages moyens par ambassadeur", note: "Ambassadeurs recrutés et motivés." },
  porteeParPartage: { value: 8, source: "hypothese", label: "Personnes atteintes par un partage", note: "Message WhatsApp, groupe, publication." },
  tauxClic: { value: 0.08, source: "hypothese", label: "Taux de clic sur un lien partagé", note: "" },
  pertinenceRecommandation: { value: 0.25, source: "hypothese", label: "Part des visiteurs recommandés réellement intéressés par ce bien", note: "L'apporteur cible des proches qui cherchent." },
  attractionAnnonce: { value: 0.25, source: "hypothese", label: "Part maximale des arrivées directement sur une fiche", note: "Moteurs de recherche et portails ; part effective = valeur × (1 − e^(−annonces/20))." },

  /* ── Hypothèses : marché ──────────────────────────────────────────────── */
  tauxAdequation: { value: 0.15, source: "hypothese", label: "Probabilité qu'une annonce du bon canton et du bon type corresponde aux critères", note: "Budget, pièces, quartier." },
  rechercheHorsCanton: { value: 0.2, source: "hypothese", label: "Part des personas qui cherchent hors de leur canton", note: "" },
  probaContactAdequat: { value: { acheteur: 0.4, locataire: 0.5, autres: 0.08 }, source: "hypothese", label: "Probabilité de contacter devant un bien adéquat", note: "" },
  probaContactInadequat: { value: 0.005, source: "hypothese", label: "Probabilité qu'un acheteur ou locataire contacte un bien hors de ses critères", note: "Par visite de fiche. Les autres rôles ne contactent que devant un bien adéquat." },
  ouvertureFicheInadequate: { value: 0.4, source: "hypothese", label: "Facteur d'ouverture d'une fiche quand rien ne correspond", note: "Un humain ouvre moins une fiche hors critères qu'un agent du niveau 1." },
  probaPrevenezMoi: { value: 0.25, source: "hypothese", label: "Probabilité de vouloir « Prévenez-moi » devant une recherche vide", note: "" },
  probaAlerteAvecResultats: { value: 0.05, source: "hypothese", label: "Probabilité de créer une alerte quand il y a des résultats", note: "" },
  probaFavori: { value: 0.15, source: "hypothese", label: "Probabilité de vouloir un favori devant un bien adéquat", note: "" },
  frustrationRechercheVide: { value: 0.4, source: "hypothese", label: "Frustration d'une recherche vide sans « Prévenez-moi »", note: "Même échelle que lab/policies/decide.mjs (mur d'inscription = 0,7)." },
  reponseProprietaire: { value: { avecMessagerie: 0.7, sansMessagerie: 0.55 }, source: "hypothese", label: "Probabilité que le propriétaire réponde à une demande", note: "La messagerie (migration 016) garde l'échange sur E-Dome." },

  /* ── Hypothèses : inscription ─────────────────────────────────────────── */
  forceIntention: { value: { publier: { vendeur: 0.3, bailleur: 0.3, autres: 0.03 }, recommander: { apporteur: 0.35, curieux: 0.12, autres: 0.04 }, alerte: 0.6, favori: 0.3, membre: 0.05 }, source: "hypothese", label: "Force de l'intention devant le mur d'inscription", note: "Valeurs prudentes (plateforme inconnue, premier contact). P(s'inscrire) = force × (1 − 0,5 × méfiance) × 0,7 si « inscription forcée » est une frustration du persona ; recommander × (0,6 + 0,6 × littératie)." },
  reussiteFormulaireInscription: { value: 0.85, source: "hypothese", label: "Réussite du formulaire d'inscription (base)", note: "+ 0,1 × aisance, − 0,05 sur mobile." },
  probaConfirmation: { value: 0.6, source: "hypothese", label: "Part des inscrits qui cliquent le lien de confirmation", note: "Courrier indésirable, oubli, autre appareil." },
  delaiConfirmationHeures: { value: 2, source: "hypothese", label: "Délai moyen avant le clic de confirmation (heures)", note: "Loi géométrique." },
  repriseApresConfirmation: { value: 0.75, source: "hypothese", label: "Reprise de l'intention après confirmation", note: "Le chemin de retour est conservé à travers l'e-mail (auth-form.tsx), mais l'élan retombe." },
  repriseSansConfirmation: { value: 0.95, source: "hypothese", label: "Reprise de l'intention sans confirmation bloquante", note: "" },
  reussitePublication: { value: 0.55, source: "hypothese", label: "Réussite du formulaire de publication (base)", note: "+ 0,3 × aisance ; × 0,85 si « formulaire long » est une frustration. Visiteur : le formulaire de /publier (ouvert) est rempli AVANT la boîte d'inscription ; un échec arrête là, sans compte." },

  /* ── Hypothèses : retours et sorties ──────────────────────────────────── */
  probaOuvertureAlerte: { value: 0.45, source: "hypothese", label: "Ouverture d'un e-mail d'alerte (nouveau bien adéquat)", note: "Le courriel d'alerte est envoyé par /api/cron/alertes (migration 015)." },
  sortieApresDecouverte: { value: 0.3, source: "hypothese", label: "Sortie par pas une fois l'information trouvée", note: "Hors étalonnage : un humain repart quand il a compris, sans intention." },
  retourHabitude: { value: { revient_souvent: 0.35, autres: 0.08 }, source: "hypothese", label: "Probabilité de revenir plus tard (sans alerte)", note: "Habitude « revient_souvent » des personas." },
  retourApresFrustration: { value: 0.02, source: "hypothese", label: "Probabilité de revenir après un abandon par frustration", note: "" },
  explorationLibre: { value: 0.1, source: "hypothese", label: "Saut libre vers un lien déclaré (× curiosité)", note: "Hors étalonnage seulement." },

  /* ── Méthode ──────────────────────────────────────────────────────────── */
  lissageRole: { value: 3, source: "hypothese", label: "Lissage des transitions par rôle vers la moyenne (α)", note: "P(rôle) ∝ comptes du rôle + α × P(tous rôles)." },
  lissageGraphe: { value: 1, source: "hypothese", label: "Poids de l'a priori du graphe déclaré (β)", note: "P(tous rôles) ∝ comptes + β × uniforme sur les liens déclarés." },
};

/** Valeurs par défaut (copie profonde). */
export function defaultParams() {
  return JSON.parse(JSON.stringify(Object.fromEntries(Object.entries(PARAMS).map(([k, v]) => [k, v.value]))));
}

/** Hypothèses héritées du générateur de personas (lab/personas/dimensions.mjs), pas d'une étude de marché. */
export const INHERITED = [
  ["Répartition des rôles", "acheteur 24 %, locataire 20 %, vendeur 14 %, bailleur 10 %, apporteur 18 %, curieux 14 %", "Quotas du labo (§3.2). Ils décident combien de propriétaires publient et combien d'apporteurs recommandent : avec 24 % de propriétaires, la population remplit elle-même le marché."],
  ["Cantons", "VD 32, GE 20, FR 11, VS 11, NE 10, JU 4, BE 4 (poids)", "lab/personas/data-ch.mjs"],
  ["Caractères", "aisance (liée à l'âge), patience, tolérance, méfiance, curiosité, littératie, habitudes, frustrations", "Lois bêta du générateur, 8 % d'archétypes extrêmes"],
];

/** Paramètres mesurés au niveau 1 (contenu de calibration.json), pour le rapport. */
export const MEASURED = [
  ["transitions", "Probabilités de transition entre pages, par rôle", "comptes de navigate du niveau 1, lissés (α, β)"],
  ["murs", "Fréquence des clics vers un mur d'inscription, par page et par rôle", "transitions vers /auth/* du niveau 1"],
  ["frustrationMur", "Part des murs d'inscription (arrivées sur /auth/*, boîtes d'inscription intégrées) qui déclenchent la frustration « inscription forcée »", "événements frustration / murs"],
  ["actionsParPage", "Actions sans navigation par visite de page (saisie, filtre, retour)", "pas des sessions − navigations"],
  ["incidents", "Erreurs console et éléments introuvables par visite de page", "console_error, element_missing"],
  ["contactRempli", "Taux de remplissage du formulaire de contact par visite de fiche (agents du niveau 1)", "drapeau contactFilled"],
  ["murPublication", "Part des vendeurs et bailleurs arrivés sur /publier qui atteignent la boîte d'inscription au clic sur « Publier le bien »", "drapeau publishBlocked (sessions jouées avec la boîte d'inscription intégrée) ; 1 sans mesure"],
  ["dureePage", "Temps passé par page (délais de lecture du niveau 1, échelle 0,3)", "écart entre deux navigate"],
];
