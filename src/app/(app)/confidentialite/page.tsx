import type { Metadata } from "next";
import { pageMetadata } from "@/lib/seo";
import React from "react";
import { LegalDocument, LegalSection } from "@/components/legal/legal-document";

export const metadata: Metadata = pageMetadata({
  title: "Politique de confidentialité",
  description: "Quelles données E-Dome traite, pourquoi, avec qui elles sont partagées et comment exercer vos droits (nLPD).",
  path: "/confidentialite",
});

/* ─── Rendu du gras ──────────────────────────────────────────────────────────

   Les textes ci-dessous portent des `**intitulés**`. Ils étaient rendus tels
   quels, astérisques comprises, parce que le conteneur affiche du texte brut
   (`whitespace-pre-line`). Cinq passages étaient touchés — les catégories de
   données, les bases légales, les destinataires, les droits, les cookies.

   Plutôt que de retirer la mise en forme de la source, ce qui rendrait ces
   listes illisibles à l'édition, on la rend. Le découpage sur une paire
   d'astérisques suffit : il n'y a pas d'autre balisage dans ce document, et
   une astérisque isolée reste affichée telle quelle. */

function RichText({ text }: { text: string }) {
  return (
    <>
      {text.split(/\*\*(.+?)\*\*/g).map((part, i) =>
        /* Les indices impairs sont les captures, donc le contenu à mettre en
           gras ; les pairs sont le texte qui les entoure. */
        i % 2 === 1 ? (
          <strong key={i} className="font-semibold text-foreground">
            {part}
          </strong>
        ) : (
          <React.Fragment key={i}>{part}</React.Fragment>
        ),
      )}
    </>
  );
}

/* ─── Sections ───────────────────────────────────────────────────────────── */

const SECTIONS = [
  {
    id: "introduction",
    title: "1. Introduction",
    content: `La présente Politique de Confidentialité décrit comment E-Dome (ci-après « E-Dome », « nous ») collecte, utilise, stocke et protège les données personnelles des utilisateurs de la plateforme E-Dome. Cette politique est conforme à la Loi fédérale suisse sur la protection des données (LPD, entrée en vigueur le 1er septembre 2023) ainsi qu'au Règlement général sur la protection des données (RGPD) de l'Union européenne, applicable aux utilisateurs situés dans l'UE/EEE.`,
  },
  {
    id: "responsable",
    title: "2. Responsable du traitement",
    /* La société n'est pas encore constituée : le responsable du traitement
       est donc une personne physique, pas une Sàrl avec une adresse et un
       DPO. Remplacez les deux mentions entre crochets, ici et à la dernière
       section, par votre nom et votre adresse e-mail. */
    content: `Le responsable du traitement des données est :\n\n[MON NOM]\n[MON E-MAIL]\nSuisse\n\nE-Dome n'est pas encore constituée en société. En attendant, le responsable du traitement est la personne physique à l'origine du projet, joignable à l'adresse ci-dessus pour toute question relative au traitement de vos données personnelles. Ces mentions seront mises à jour dès la constitution de la société.`,
  },
  {
    id: "collecte",
    title: "3. Données collectées",
    content: `Nous collectons uniquement ce qui sert au service :

**Compte :** prénom, nom, adresse e-mail, mot de passe (jamais stocké en clair : il est géré par notre prestataire d'authentification), ville et pays si vous les indiquez, photo de profil facultative.

**Annonces :** les informations que vous publiez (description, prix, photos, vidéos, localité). L'adresse exacte n'est jamais affichée publiquement : seule la rue, sans numéro, et la localité.

**Demandes et messages :** le message envoyé à un propriétaire, avec le nom, l'e-mail et/ou le téléphone que vous laissez ; les messages échangés sur E-Dome ; les créneaux de visite.

**Commissions et règlements :** montants, statuts (dû, payé, confirmé), moyen de versement que vous choisissez (IBAN ou numéro TWINT, visibles seulement par le payeur d'un règlement en cours) ; factures de la part d'E-Dome.

**Classement (La Part du réseau) :** points calculés à partir de vos règlements confirmés ; votre rang et un nom court (« Léa M. ») sont visibles par les membres connectés.

**Mesure d'audience interne :** vues, partages et contacts sur une annonce, rattachés à un identifiant aléatoire stocké dans un cookie, jamais à votre adresse IP. Pour limiter les abus des formulaires, nous conservons au plus 48 heures une empreinte chiffrée et salée de l'adresse IP, qui ne permet pas de la retrouver.`,
  },
  {
    id: "manifestations-interet",
    title: "4. Manifestations d'intérêt (liste d'attente)",
    content: `Le formulaire de la page d'accueil, avant l'ouverture de la plateforme, constitue un traitement distinct de ceux décrits ci-dessus.

Données collectées : prénom, adresse e-mail, profil déclaré (agence, créateur, prestataire, investisseur, propriétaire, candidature à l'équipe), canton ou pays de résidence, réponses aux questions relatives à votre activité, engagements que vous avez cochés, et horodatage de votre consentement.

Ce que nous ne collectons pas : votre adresse IP n'est jamais enregistrée. Pour limiter le nombre d'envois répétés depuis une même connexion, nous conservons pendant 24 heures une empreinte cryptographique de cette adresse, calculée avec un secret que nous sommes seuls à détenir. Cette empreinte ne permet ni de retrouver l'adresse, ni de vous identifier, et n'est rattachée à aucune inscription.

Finalité : vous recontacter au sujet du projet, comprendre les besoins des premiers utilisateurs et établir l'ordre de priorité des fonctionnalités. Vos réponses ne servent à aucune prospection pour le compte de tiers et ne sont ni vendues ni cédées.

Base légale : votre consentement, recueilli par une case à cocher non pré-remplie et horodaté lors de l'enregistrement. L'inscription à la lettre d'information fait l'objet d'un consentement séparé, également facultatif.

Parrainage : si vous arrivez par un lien de parrainage, un cookie conservant le code du parrain est déposé pour une durée de 30 jours. Il nous permet d'attribuer votre inscription à la personne qui vous a orienté vers nous. Vous pouvez le supprimer à tout moment depuis les réglages de votre navigateur.

Mesure d'audience : aucun outil de mesure tiers n'est chargé et aucun cookie publicitaire n'est déposé.

Statistiques des annonces et apport d'affaires : quand vous consultez une annonce, nous enregistrons l'événement (vue, partage, lecture de la vidéo) avec un identifiant aléatoire conservé dans un cookie « ed_vid » (12 mois). Il sert uniquement à compter des visiteurs uniques pour le tableau de bord du propriétaire ; votre adresse IP n'est pas enregistrée. Si vous arrivez par le lien personnel d'un apporteur, un cookie « ed_ref » conserve son code pendant 60 jours, pour lui attribuer le contact que vous prendriez avec le propriétaire (preuve de l'indication, art. 413 CO). Vous pouvez supprimer ces cookies à tout moment depuis les réglages de votre navigateur.

Hébergement des données : l'application est hébergée par Vercel et les données du formulaire sont enregistrées chez Supabase, dans une région située en Europe. Seul le serveur accède à ces données ; la table est protégée par une sécurité au niveau des lignes qui n'autorise aucune lecture publique.

Durée de conservation : 24 mois à compter de notre dernier contact. Vous pouvez demander la suppression de vos données à tout moment, sans motif ; elle est alors effectuée sans attendre ce délai.

Vos droits : vous pouvez demander à consulter, corriger, exporter ou supprimer l'ensemble de ces données en écrivant à l'adresse indiquée à la section « Responsable du traitement ». Nous y répondons dans un délai de 30 jours. La suppression est définitive et entraîne votre retrait de la liste d'attente.`,
  },
  {
    id: "finalites",
    title: "5. Finalités du traitement",
    content: `Vos données sont traitées pour les finalités suivantes :\n- Fourniture et amélioration des services de la Plateforme.\n- Gestion de votre compte et de vos préférences.\n- Traitement des transactions et versements de commissions.\n- Communication relative à votre compte (notifications, alertes).\n- Analyse statistique et amélioration de l'expérience utilisateur.\n- Prévention de la fraude et sécurité de la Plateforme.\n- Respect de nos obligations légales et réglementaires.\n- Marketing direct (uniquement avec votre consentement préalable).`,
  },
  {
    id: "base-legale",
    title: "6. Base légale du traitement",
    content: `Le traitement de vos données repose sur les bases légales suivantes :\n- **Exécution contractuelle :** traitement nécessaire à la fourniture des services.\n- **Consentement :** pour le marketing direct et les cookies non essentiels.\n- **Intérêt légitime :** pour l'amélioration des services et la prévention de la fraude.\n- **Obligation légale :** pour les obligations fiscales et de conformité.`,
  },
  {
    id: "partage",
    title: "7. Partage des données",
    content: `Vos données peuvent être partagées avec :
- **Les autres membres, dans la mesure nécessaire :** le propriétaire reçoit votre demande et vos coordonnées ; l'apporteur ne reçoit jamais les coordonnées de l'acheteur ; le payeur d'un règlement voit les coordonnées de versement de l'apporteur.
- **Nos sous-traitants :** hébergement de l'application (Vercel), base de données et authentification (Supabase, région Europe), envoi des e-mails (Resend), géocodage des localités (geo.admin.ch, service de la Confédération, sans donnée personnelle).
- **Les autorités compétentes :** sur requête légale ou judiciaire.

Nous ne vendons jamais vos données. Tout transfert hors de Suisse ou de l'UE/EEE est encadré par des garanties appropriées (clauses contractuelles types, décisions d'adéquation).`,
  },
  {
    id: "conservation",
    title: "8. Durée de conservation",
    content: `Vos données sont conservées le temps nécessaire :
- **Compte et annonces :** tant que le compte existe ; supprimés à la suppression du compte, sauf ce que la loi impose de garder.
- **Factures et pièces comptables :** 10 ans (art. 958f CO), même après la suppression du compte.
- **Empreintes anti-abus :** 48 heures au plus.
- **Mesure d'audience interne :** 26 mois au plus.
- **Messages et demandes :** tant que l'une des parties garde son compte.`,
  },
  {
    id: "droits",
    title: "9. Vos droits",
    content: `Conformément à la LPD et au RGPD, vous disposez des droits suivants :\n- **Droit d'accès :** obtenir une copie de vos données personnelles.\n- **Droit de rectification :** corriger des données inexactes ou incomplètes.\n- **Droit à l'effacement :** demander la suppression de vos données (sous réserve des obligations légales).\n- **Droit à la portabilité :** recevoir vos données dans un format structuré et lisible.\n- **Droit d'opposition :** vous opposer au traitement de vos données pour des motifs légitimes.\n- **Droit de retrait du consentement :** retirer votre consentement à tout moment sans affecter la légalité du traitement antérieur.\n- **Droit de réclamation :** introduire une réclamation auprès du Préposé fédéral à la protection des données (PFPDT) ou de l'autorité de contrôle compétente.\n\nPour exercer vos droits, écrivez à l’adresse indiquée à la section « Responsable du traitement ». Nous répondons dans un délai de 30 jours.`,
  },
  {
    id: "securite",
    title: "10. Sécurité des données",
    content: `Nous appliquons des mesures techniques et organisationnelles appropriées :
- Chiffrement des échanges (HTTPS).
- Contrôle d'accès en base, ligne par ligne : chaque membre ne lit que ce qui le concerne.
- Clés d'administration conservées côté serveur uniquement ; accès de l'équipe limité et nominatif.
- Limites de fréquence sur les formulaires publics.
- Hébergement chez des prestataires établis, dans une région européenne.
- Procédure de réponse en cas d'incident, avec information des personnes concernées et du PFPDT lorsque la loi l'exige.`,
  },
  {
    id: "cookies",
    title: "11. Cookies",
    content: `La Plateforme n'utilise que des cookies nécessaires :
- **Session :** pour rester connecté (prestataire d'authentification).
- **Mesure interne :** un identifiant aléatoire qui attribue une visite au lien d'un apporteur et compte les vues d'une annonce. Il ne contient aucune donnée personnelle et n'est partagé avec personne.

Aucun cookie publicitaire, aucun traceur tiers. Si une mesure d'audience externe est ajoutée un jour, elle ne sera activée qu'avec votre accord.`,
  },
  {
    id: "mineurs",
    title: "12. Données des mineurs",
    content: `La Plateforme n'est pas destinée aux personnes de moins de 18 ans. Nous ne collectons pas sciemment de données personnelles de mineurs. Si nous apprenons que des données d'un mineur ont été collectées, nous les supprimerons dans les plus brefs délais.`,
  },
  {
    id: "modifications",
    title: "13. Modifications de la politique",
    content: `E-Dome se réserve le droit de modifier la présente Politique de Confidentialité à tout moment. Les modifications significatives seront communiquées par notification sur la Plateforme ou par email. La date de dernière mise à jour est indiquée en haut de cette page. En continuant à utiliser la Plateforme après modification, l'Utilisateur accepte la version mise à jour.\n\nPour toute question concernant la protection de vos données, écrivez à [MON E-MAIL].`,
  },
];

/* ─── Page ───────────────────────────────────────────────────────────────── */

export default function ConfidentialitePage() {
  return (
    <LegalDocument
      title="Politique de confidentialité"
      updated="Dernière mise à jour : 5 décembre 2026"
      disclaimer="Ce document est fourni à titre indicatif dans le cadre de la maquette de démonstration E-Dome. Il ne constitue pas un document légal contraignant."
      tocTitle="Table des matières"
      toc={SECTIONS.map((s) => ({ id: s.id, label: s.title }))}
    >
      {SECTIONS.map((s) => (
        <LegalSection key={s.id} id={s.id} title={s.title}>
          <div className="whitespace-pre-line">
            <RichText text={s.content} />
          </div>
        </LegalSection>
      ))}
    </LegalDocument>
  );
}
