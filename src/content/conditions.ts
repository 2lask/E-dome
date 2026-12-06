import { PLATFORM_RULES } from "@/lib/model/rules";
import {
  AFFILIATION_RATES,
  APPORTEUR_SUBSCRIPTION_SHARES,
  APPORTEUR_WINDOW_MONTHS,
  FREE_LIMITS,
  RATES,
} from "@/lib/pricing/catalog";

/* ── Les conditions générales, réécrites ────────────────────────────────────

   Treize sections, et deux changements de fond par rapport aux dix
   précédentes (plan, étape 7) :

   1. LES QUATRE RÈGLES PASSENT EN §2, AVANT LES PRIX, EN TOUTES LETTRES. Elles
      ne sont pas paraphrasées : le §2 est composé depuis `PLATFORM_RULES`, la
      même source que l'interface, si bien que les conditions ne peuvent pas
      énoncer une règle différente de celle qu'affiche l'application.

   2. LE GLOSSAIRE EST CORRIGÉ AU MÊME TITRE QUE LE BARÈME. L'ancien §2
      définissait « Commission » comme « pourcentage prélevé par la Plateforme
      sur les transactions réalisées » — la règle 3 contredite dans les
      définitions mêmes — et confondait l'hôte de courte durée avec le vendeur,
      la distinction sur laquelle repose tout le modèle. Les deux sont refaits.

   Le barème du §6 est GÉNÉRÉ depuis `RATES` : il ne peut pas diverger du
   catalogue. Les frais fixes de 500 / 2 500 CHF ont disparu — publier le bien
   d'un particulier est gratuit.

   Ce document reste indicatif et attend la relecture de l'avocat ; ce qui doit
   être confirmé est tracé dans JURIDIQUE-A-VALIDER.md. */

export interface Section {
  id: string;
  title: string;
  content: string;
  table?: string[][];
  contentAfter?: string;
}

/* §2 composé depuis le modèle : « 1. <full> » pour chacune des quatre règles. */
const rulesText = PLATFORM_RULES.map((r, i) => `${i + 1}. ${r.full}`).join("\n\n");

/* §6 : barème généré depuis RATES, en toutes lettres. */
const pct = (r: number) => `${(r * 100).toLocaleString("fr-CH")} %`;
const rateRange = (min: number, max: number) => (min === max ? pct(max) : `${pct(min)} à ${pct(max)}`);
/* §7 : les trois mécaniques de l'apporteur, chiffres lus dans le catalogue. */
const affRange = (p: keyof typeof AFFILIATION_RATES) => {
  const r = AFFILIATION_RATES[p];
  return r ? rateRange(r.min, r.max) : "—";
};
const subShares = `${pct(APPORTEUR_SUBSCRIPTION_SHARES.patrimoine ?? 0)} Patrimoine, ${pct(APPORTEUR_SUBSCRIPTION_SHARES.vitrine ?? 0)} Vitrine et Mandats, ${pct(APPORTEUR_SUBSCRIPTION_SHARES.regie ?? 0)} Régie`;

const rateRows: string[][] = [
  ["Pôle", "Ce que prélève E-Dome", "Sur qui"],
  ["Vente d'un bien", "Rien — publication gratuite", "—"],
  ["Location longue durée", "Rien — publication gratuite", "—"],
  ["Location courte durée", `Commission ${rateRange(RATES["location-ct"].min, RATES["location-ct"].max)} de la réservation`, "L'hôte"],
  ["Services & prestataires", `Commission ${rateRange(RATES.service.min, RATES.service.max)}`, "Le prestataire"],
  ["Événements / billetterie", `Commission ${rateRange(RATES.evenement.min, RATES.evenement.max)} + part fixe par billet`, "L'organisateur"],
  ["Lives", `Commission ${rateRange(RATES.live.min, RATES.live.max)}`, "Le créateur"],
  ["Formations", `Commission ${rateRange(RATES.formation.min, RATES.formation.max)}`, "Le créateur"],
  ["Boutique", RATES.boutique.max === 0 ? "Rien — affiliation" : `Commission ${rateRange(RATES.boutique.min, RATES.boutique.max)}`, "—"],
];

export const conditionsMeta = {
  disclaimer:
    "Ce document est fourni à titre indicatif dans le cadre de la maquette de démonstration E-Dome. Il ne constitue pas un document légal contraignant et attend la relecture d'un juriste.",
  title: "Conditions Générales d'Utilisation",
  updated: "Dernière mise à jour : 5 décembre 2026",
  tocTitle: "Table des matières",
} as const;

export const SECTIONS: Section[] = [
  {
    id: "objet",
    title: "1. Objet",
    content:
      `Les présentes Conditions Générales d'Utilisation (« CGU ») régissent l'accès et l'utilisation de la plateforme E-Dome (« la Plateforme »), éditée par E-Dome Sàrl, dont le siège est en Suisse. En accédant à la Plateforme, l'Utilisateur accepte l'intégralité des présentes CGU. À défaut, il doit cesser toute utilisation.`,
  },
  {
    id: "regles",
    title: "2. Les quatre règles fondamentales",
    content:
      `E-Dome est un éditeur de logiciel et un espace de mise en relation. Elle n'est pas un courtier, un agent immobilier ni un intermédiaire financier. Quatre règles, énoncées avant toute clause tarifaire parce qu'elles priment sur elle, garantissent ce positionnement :\n\n${rulesText}\n\nCes quatre règles se tiennent ensemble. La troisième, seule, ne suffirait pas : un forfait non conditionné versé à quelqu'un qui agit comme intermédiaire resterait du courtage. Ce sont les règles 1 et 2 — aucun mandat, aucune négociation — qui écartent l'activité de courtage, indépendamment du prix pratiqué.`,
  },
  {
    id: "definitions",
    title: "3. Définitions",
    content:
      `- « Plateforme » : le site web et l'application E-Dome.\n` +
      `- « Utilisateur » : toute personne physique ou morale inscrite.\n` +
      `- « Vendeur » : Utilisateur qui met un bien en vente. E-Dome ne le représente pas et ne perçoit rien sur la vente.\n` +
      `- « Bailleur » : Utilisateur qui met un bien en location longue durée.\n` +
      `- « Hôte » : Utilisateur qui propose un bien en location de courte durée. À la différence du vendeur, l'hôte réalise ses réservations sur la Plateforme, et une commission est prélevée sur lui à ce titre — jamais ajoutée au prix payé par le voyageur.\n` +
      `- « Client », « Voyageur » : Utilisateur qui achète, loue ou réserve.\n` +
      `- « Prestataire », « Créateur » : Utilisateur qui vend un service, une formation, un événement ou un live.\n` +
      `- « Apporteur » : Utilisateur qui recommande un bien par un lien personnel traçable, ou présente un contact. Sur les biens, il reçoit la commission d'apport promise par le Vendeur ou le Bailleur ; sur les pôles de la marketplace, un pourcentage prélevé sur la marge du vendeur — jamais un supplément ajouté au prix payé par le client.\n` +
      `- « Commission d'apport » : somme que le Vendeur ou le Bailleur promet, sur la Plateforme, à l'Apporteur qui lui amène l'acquéreur ou le locataire (contrat de courtage d'indication, art. 412 ss CO). Elle est fixée librement par le Vendeur : un montant fixe (de 50 à 50'000 CHF) ou un pourcentage du prix de vente final (de 0,1 % à 3 %, vente uniquement). Elle est due lorsque le contrat est conclu grâce à l'indication de l'Apporteur (art. 413 CO) ou, pour un montant fixe et si le Vendeur l'a choisi, dès qu'il accepte le contact présenté. Les conditions en vigueur au moment où le contact arrive sont figées pour ce contact. Le lien traçable et l'historique horodaté de la Plateforme servent de preuve de l'indication. En location, seule une commission fixe à la charge du Bailleur est possible.\n` +
      `- « Part E-Dome » : E-Dome retient 12 % (3 CHF au minimum) de chaque commission d'apport due, à l'intérieur de celle-ci : le Vendeur ne paie jamais plus que la commission promise, et l'Apporteur reçoit le solde. Sur les pôles de la marketplace, le mot « commission » désigne une part de ce que perçoit le prestataire ou l'hôte au titre d'une prestation vendue via la Plateforme.`,
  },
  {
    id: "inscription",
    title: "4. Inscription, compte et vérification",
    content:
      `L'inscription est gratuite et ouverte à toute personne majeure ou entité valablement constituée. L'Utilisateur fournit des informations exactes et à jour. La vérification comporte trois niveaux, et chaque badge dit ce qu'il garantit :\n- Identité : l'Utilisateur est bien qui il déclare être.\n- Professionnel : un numéro d'identification (IDE) valide a été fourni.\n- Qualification : une qualification déclarée par l'Utilisateur, non vérifiée par E-Dome sauf mention expresse contraire vérifiée contre un registre officiel.\nUn badge ne garantit rien au-delà de ce qu'il énonce.`,
  },
  {
    id: "services",
    title: "5. Services proposés",
    content:
      `La Plateforme permet la publication et la consultation d'annonces (vente, location courte et longue durée), la mise en relation, la réservation de séjours courts, l'accès à des services, formations, événements et lives, le programme d'apporteurs, et des outils de gestion. E-Dome agit comme éditeur et intermédiaire technique ; elle n'est jamais partie aux contrats conclus entre Utilisateurs.`,
  },
  {
    id: "remuneration",
    title: "6. Rémunération d'E-Dome et prix",
    content:
      `Publier, chercher et vendre son propre bien est gratuit : il n'existe aucun frais de publication. Sur les biens, E-Dome se rémunère par sa part de la commission d'apport (12 %, 3 CHF minimum), retenue à l'intérieur de celle-ci et due seulement si une commission est due. Les professionnels s'abonnent aux outils ; les pôles de la marketplace appliquent une commission sur la prestation vendue. Le barème ci-dessous reflète le catalogue en vigueur :`,
    table: rateRows,
    contentAfter:
      `Freemium. Chacun peut utiliser la Plateforme gratuitement et y travailler : une agence ou un agent publie jusqu'à ${FREE_LIMITS.agence.activeListings} biens actifs avec ${FREE_LIMITS.agence.seats} utilisateur et ${FREE_LIMITS.agence.activeApplications} candidatures d'accompagnement actives à la fois ; un prestataire ${FREE_LIMITS.prestataire.activeServices} fiches de service, un créateur ${FREE_LIMITS.createur.activeFormations} formations, un hôte ${FREE_LIMITS.hote.activeShortStays} biens en courte durée ; un particulier ne paie jamais rien. Les fonctions liées à la croissance — volume illimité, équipe, mise en avant, statistiques complètes, automatisations — relèvent des formules payantes. Ces plafonds peuvent être ajustés ; tout changement est annoncé à l'avance.

Les abonnements des agences et des propriétaires sont facturés au mois ou à l'année, sans engagement. Il n'existe pas de « revenue share » négocié de gré à gré : tous les Utilisateurs d'une même formule paient le même prix (règle 3). Sur les biens, un Vendeur peut promettre à un Apporteur une commission d'apport (voir la section 7) ; E-Dome en retient sa part, jamais un supplément ajouté au prix.`,
  },
  {
    id: "apporteurs",
    title: "7. Programme d'apporteurs",
    content:
      `L'apporteur recommande par un lien traçable. Trois mécaniques distinctes, chacune avec son propre traitement, jamais confondues :

` +
      `a) BIENS (vente, location longue durée) — commission d'apport. Le Vendeur ou le Bailleur fixe librement la commission (définie à la section 3) et accepte ses conditions en ligne ; l'acceptation est horodatée. Chaque Apporteur obtient un lien personnel par bien : tout contact arrivé par ce lien dans les 60 jours lui est attribué, avec les conditions figées à son arrivée ; l'Apporteur peut aussi présenter un contact, avec son accord. Lorsque le Vendeur indique la vente (ou le bail) conclue et son prix final, la commission est calculée et un règlement dû est créé ; le Vendeur la verse directement à l'Apporteur (TWINT, virement), qui en confirme la réception. E-Dome ne détient jamais les fonds. Le Vendeur ne peut ni retirer l'Apporteur d'un contact attribué ni modifier la commission promise pour ce contact ; une vente indiquée conclue est définitive, sauf correction par E-Dome. Le juge peut réduire une commission excessive (art. 417 CO). En cas de désaccord, les parties peuvent saisir E-Dome, qui met l'historique à leur disposition, sans se prononcer sur le fond.

` +
      `b) MARKETPLACE (formations, lives, événements, services, location courte durée) — affiliation. Le vendeur ouvre son offre à l'affiliation et fixe un taux dans une fourchette par pôle (formations et lives ${affRange("formation")}, événements ${affRange("evenement")}, services ${affRange("service")}, courte durée ${affRange("location-ct")}), appliqué au prix et prélevé sur sa marge ; la commission d'E-Dome n'en est pas modifiée. L'Apporteur voit son gain net en francs avant de recommander.

` +
      `c) ABONNEMENTS — l'Apporteur qui amène un abonné reçoit une part de ce qu'E-Dome encaisse sur cet abonnement (${subShares}), pendant ${APPORTEUR_WINDOW_MONTHS} mois au plus.

` +
      `Aucune de ces sommes n'est ajoutée au prix payé par le client. L'Apporteur ne représente aucune partie, ne négocie aucun prix et ne signe aucun mandat ; il lui appartient de vérifier que son activité ne relève pas, à titre professionnel, du régime du courtage (art. 412 ss CO). Le volet biens est restreint par pays là où la réglementation locale l'exige : il est notamment fermé aux Apporteurs établis en France, en Allemagne et au Portugal, pour lesquels seule l'affiliation marketplace est ouverte.`,
  },
  {
    id: "part-reseau",
    title: "7 bis. La Part du réseau (programme en préparation)",
    content:
      `La Part du réseau redistribue chaque mois aux Utilisateurs les mieux classés une part du revenu d'E-Dome : 20 % de ce qu'E-Dome a encaissé au titre de ses parts de commissions durant le mois. Le classement repose sur des points (1 point par franc de revenu E-Dome généré par l'activité de l'Utilisateur, avec un bonus pour une vente conclue, qui ne dépasse jamais les points de l'affaire elle-même), calculés sur les trois derniers mois. La répartition suit une table publiée sur la Plateforme : 25 % de la cagnotte pour la 1re place, 10 % pour la 2e, 5 % pour la 3e, 15 % pour les places 4 à 10, 20 % pour les places 11 à 100 et 25 % pour les places 101 à 1000. Le nombre de places payées s'ouvre avec la taille de la cagnotte.

Sur douze mois, les deux parties d'une affaire ne peuvent pas recevoir ensemble plus que le revenu qu'elle a rapporté à E-Dome : le plafond de chacun compte deux tiers de ce revenu pour l'apporteur et un tiers pour le vendeur ; le surplus revient aux places suivantes ou au mois suivant. Les montants inférieurs à 20 CHF s'ajoutent au solde de l'Utilisateur. Le classement de chaque mois est figé à sa clôture, avec une empreinte publiée.

La Part du réseau n'attribue aucune action, aucun droit de vote ni aucune participation au capital d'E-Dome. C'est une rémunération variable de l'activité, imposable chez l'Utilisateur. Toute manipulation (comptes multiples, opération fictive, apport à soi-même) entraîne l'exclusion du classement et la restitution des montants concernés.

Le programme est en préparation : les montants affichés sont calculés en direct, mais aucun versement n'est effectué avant la publication de son règlement définitif, qui pourra exiger une vérification d'identité. Ses règles ne peuvent être modifiées que pour les mois à venir.`,
  },
  {
    id: "paiements",
    title: "8. Paiements et fonds",
    content:
      `Les paiements sont exécutés par un prestataire de paiement agréé. E-Dome n'est jamais dépositaire des fonds des Utilisateurs, ne verse aucun intérêt et ne conserve aucun solde : tout montant destiné à un tiers lui est reversé sans délai (règle 4). Les frais du prestataire de paiement sont indiqués à part sur chaque écran de transaction. Le dépôt de garantie d'une location ne peut excéder trois mois de loyer et est placé sur un compte au nom du locataire (art. 257e CO) ; E-Dome ne le détient jamais.

Facturation de la part d'E-Dome. Lorsque l'Apporteur confirme avoir reçu une commission d'apport, E-Dome adresse au Vendeur une facture pour sa part (12 %, 3 CHF minimum), comprise dans la commission convenue et jamais ajoutée au prix. La facture est payable à 30 jours par QR-facture, sur le compte d'E-Dome, et reste disponible sur la Plateforme. Elle est conservée dix ans, conformément aux obligations comptables, même après la suppression du compte.`,
  },
  {
    id: "avis",
    title: "9. Avis et évaluations",
    content:
      `Un avis ne peut être publié que par un Utilisateur ayant réalisé une transaction rattachée, et se rapporte à cette transaction. Tout avantage reçu en échange d'un avis doit être déclaré. E-Dome peut retirer un avis manifestement faux ou sans transaction rattachée.`,
  },
  {
    id: "obligations",
    title: "10. Obligations des Utilisateurs",
    content:
      `L'Utilisateur s'engage à :\n- Utiliser la Plateforme conformément à sa destination et aux lois en vigueur.\n- Ne publier aucun contenu illicite, trompeur ou portant atteinte aux droits de tiers, et à donner des informations exactes sur ses biens et prestations.\n- Respecter les droits de propriété intellectuelle.\n- Ne pas contourner les mécanismes de la Plateforme.\n- Maintenir la confidentialité de ses identifiants.\n- Respecter les obligations légales propres à son activité (formule officielle du loyer initial, autorisation de vendre ou de louer, numéro d'enregistrement de courte durée, information Lex Koller le cas échéant).`,
  },
  {
    id: "moderation",
    title: "10 bis. Retrait d'une annonce et suspension d'un compte",
    content:
      `Toute personne peut signaler une annonce. L'équipe d'E-Dome examine les signalements et peut retirer du site une annonce trompeuse, frauduleuse, illicite ou qui ne respecte pas les présentes conditions.

L'annonce retirée n'est plus visible des autres ; son auteur la retrouve dans « Mes biens », avec le motif du retrait. En cas de fraude ou de manquement grave, E-Dome peut aussi suspendre le compte.

Si le motif laisse craindre une fraude, E-Dome peut mettre en garde les personnes qui ont écrit au sujet de l'annonce.

La décision peut être contestée en tout temps par la page Contact ; elle est alors réexaminée par une personne. Le retrait ou la suspension n'efface pas une commission déjà due à un Apporteur.`,
  },
  {
    id: "propriete",
    title: "11. Propriété intellectuelle",
    content:
      `Les éléments composant la Plateforme (design, textes, code) sont la propriété d'E-Dome ou de ses partenaires. Les Utilisateurs conservent la propriété de leurs contenus et accordent à E-Dome une licence non exclusive, mondiale et gratuite pour leur affichage sur la Plateforme. Pour les agences, E-Dome est sous-traitant des données de leurs clients : ces données restent les leurs et sont exportables.`,
  },
  {
    id: "responsabilite",
    title: "12. Limitation de responsabilité",
    content:
      `E-Dome met tout en œuvre pour assurer la disponibilité et la sécurité de la Plateforme, sans être responsable des interruptions temporaires, des contenus publiés par les Utilisateurs, des litiges entre Utilisateurs, ni de l'exactitude des informations qu'ils fournissent. N'étant partie à aucun contrat conclu entre Utilisateurs, E-Dome ne répond pas de leur exécution.`,
  },
  {
    id: "donnees",
    title: "13. Données, droit applicable et juridiction",
    content:
      `Le traitement des données personnelles est régi par la Politique de Confidentialité. E-Dome respecte la Loi fédérale sur la protection des données (nLPD) et, pour les Utilisateurs de l'Union européenne, le RGPD. Les présentes CGU sont soumises au droit suisse ; à défaut de solution amiable, les tribunaux du canton de Neuchâtel sont compétents. Les CGU peuvent être modifiées ; les modifications prennent effet dès leur publication.`,
  },
];
