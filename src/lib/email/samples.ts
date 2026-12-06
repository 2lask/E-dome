/* ── Jeux de données d'EXEMPLE pour l'aperçu /admin/emails et les tests ──────
   Un exemple par variante de chaque type de Notice. Données fictives, à
   afficher comme telles : rien ici ne provient de la base. */

import type { Notice, NoticeKind } from "./templates";

export interface EmailSample {
  /** Identifiant d'URL (?type=…). */
  id: string;
  kind: NoticeKind;
  label: string;
  /** Qui reçoit cet e-mail. */
  recipient: string;
  /** Destinataire apporteur : ne doit rien recevoir sur l'acheteur. */
  toApporteur?: boolean;
  notice: Notice;
}

const BIEN = "Appartement 4,5 pièces avec vue sur le lac (exemple)";
const RECHERCHE = "Logement à louer · Lausanne · 3 pièces (exemple)";
const LINK = "11111111-2222-4333-8444-555555555555";

export const EMAIL_SAMPLES: EmailSample[] = [
  { id: "demande", kind: "demande", label: "Nouvelle demande", recipient: "Propriétaire", notice: { kind: "demande", propertyTitle: BIEN, senderName: "Léa (exemple)", visit: false } },
  { id: "demande-visite", kind: "demande", label: "Demande de visite", recipient: "Propriétaire", notice: { kind: "demande", propertyTitle: BIEN, senderName: "Léa (exemple)", visit: true } },
  { id: "mise-en-relation", kind: "mise-en-relation", label: "Contact présenté par un apporteur", recipient: "Propriétaire", notice: { kind: "mise-en-relation", propertyTitle: BIEN, amountChf: 14000 } },
  { id: "proposition", kind: "proposition", label: "Proposition sur une recherche", recipient: "Auteur de la recherche", notice: { kind: "proposition", searchTitle: RECHERCHE, rewardChf: 500 } },
  { id: "decision-relation-ok", kind: "decision-relation", label: "Contact accepté", recipient: "Apporteur", toApporteur: true, notice: { kind: "decision-relation", propertyTitle: BIEN, accepted: true, netChf: 12320 } },
  { id: "decision-relation-non", kind: "decision-relation", label: "Contact non retenu", recipient: "Apporteur", toApporteur: true, notice: { kind: "decision-relation", propertyTitle: BIEN, accepted: false, netChf: 12320 } },
  { id: "decision-proposition-ok", kind: "decision-proposition", label: "Proposition acceptée", recipient: "Apporteur", toApporteur: true, notice: { kind: "decision-proposition", searchTitle: RECHERCHE, accepted: true, netChf: 440 } },
  { id: "decision-proposition-non", kind: "decision-proposition", label: "Proposition non retenue", recipient: "Apporteur", toApporteur: true, notice: { kind: "decision-proposition", searchTitle: RECHERCHE, accepted: false, netChf: 440 } },
  { id: "paiement-declare", kind: "paiement-declare", label: "Versement à confirmer", recipient: "Apporteur (bénéficiaire)", toApporteur: true, notice: { kind: "paiement-declare", netChf: 12320 } },
  { id: "facture", kind: "facture", label: "Facture E-Dome (part de 12 %)", recipient: "Vendeur (payeur)", notice: { kind: "facture", number: "ED-2026-000001", amountChf: 1680, dueLabel: "4 janvier 2027 (exemple)", invoiceId: LINK } },
  { id: "facture-rappel", kind: "facture", label: "Rappel de facture échue", recipient: "Vendeur (payeur)", notice: { kind: "facture", number: "ED-2026-000001", amountChf: 1680, dueLabel: "4 janvier 2027 (exemple)", invoiceId: LINK, reminder: true } },
  { id: "demande-envoyee", kind: "demande-envoyee", label: "Accusé de réception d'une demande (sans compte)", recipient: "Acheteur ou locataire", notice: { kind: "demande-envoyee", propertyTitle: BIEN, inquiryId: LINK, claimToken: "exemple-de-jeton-signe-0123456" } },
  { id: "message", kind: "message", label: "Message sur un lien d'apport", recipient: "Propriétaire ou apporteur", toApporteur: true, notice: { kind: "message", propertyTitle: BIEN } },
  { id: "message-demande-vendeur", kind: "message-demande", label: "Message dans une demande (au propriétaire)", recipient: "Propriétaire", notice: { kind: "message-demande", propertyTitle: BIEN, toBuyer: false } },
  { id: "message-demande-acheteur", kind: "message-demande", label: "Message dans une demande (à l'acheteur)", recipient: "Acheteur ou locataire", notice: { kind: "message-demande", propertyTitle: BIEN, toBuyer: true } },
  { id: "creneaux-propose", kind: "creneaux-visite", label: "Créneaux de visite proposés", recipient: "Acheteur ou locataire", notice: { kind: "creneaux-visite", propertyTitle: BIEN, event: "propose", toBuyer: true } },
  { id: "creneaux-accepte", kind: "creneaux-visite", label: "Visite confirmée", recipient: "Propriétaire", notice: { kind: "creneaux-visite", propertyTitle: BIEN, event: "accepte", toBuyer: false } },
  { id: "creneaux-annule", kind: "creneaux-visite", label: "Visite annulée", recipient: "Acheteur ou propriétaire", notice: { kind: "creneaux-visite", propertyTitle: BIEN, event: "annule", toBuyer: true } },
  { id: "bien-vendu", kind: "bien-indisponible", label: "Bien indiqué vendu", recipient: "Apporteur", toApporteur: true, notice: { kind: "bien-indisponible", propertyTitle: BIEN, reason: "vendu", linkId: LINK } },
  { id: "bien-retire", kind: "bien-indisponible", label: "Annonce retirée", recipient: "Apporteur", toApporteur: true, notice: { kind: "bien-indisponible", propertyTitle: BIEN, reason: "retire", linkId: null } },
  {
    id: "alerte-recherche", kind: "alerte-recherche", label: "Alerte de recherche", recipient: "Membre ayant créé l'alerte",
    notice: {
      kind: "alerte-recherche", alertLabel: "Vente · Neuchâtel (exemple)", total: 7, query: "tx=vente&ville=Neuch%C3%A2tel",
      titles: ["Villa familiale de 6 pièces (exemple)", "Attique 3,5 pièces avec terrasse (exemple)", "Appartement 4,5 pièces (exemple)", "Maison mitoyenne (exemple)", "Studio meublé (exemple)", "Loft (exemple)"],
    },
  },
  { id: "annonce-retiree", kind: "annonce-retiree", label: "Annonce retirée par l'équipe", recipient: "Propriétaire", notice: { kind: "annonce-retiree", propertyTitle: BIEN, reason: "prix-trompeur", toBuyer: false } },
  { id: "annonce-retiree-prudence", kind: "annonce-retiree", label: "Annonce retirée : mise en garde", recipient: "Personne qui a écrit au sujet du bien", notice: { kind: "annonce-retiree", propertyTitle: BIEN, reason: "arnaque", toBuyer: true } },
  { id: "demenagement", kind: "demenagement", label: "Déménagement à transmettre", recipient: "Équipe E-Dome", notice: { kind: "demenagement", services: ["Déménagement", "Nettoyage de fin de bail"], fromCity: "Neuchâtel", moveDate: "2027-03-31" } },
];
