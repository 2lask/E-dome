/* ── E-mails de notification — modèles (fonctions pures) ─────────────────────
   Le but : faire REVENIR la personne au bon endroit (Demandes, Règlements…),
   pas lui raconter l'histoire. Donc : un objet qui dit l'essentiel, deux
   lignes, un bouton. Mise en page commune : ./layout.ts.

   Règles tenues ici (et vérifiées par tests/data/email-templates.test.ts) :
   - aucune coordonnée d'un tiers dans un e-mail : elles restent derrière la
     connexion (RLS). L'apporteur ne reçoit jamais rien sur l'acheteur ; le
     contenu d'un message n'est jamais recopié ;
   - tout texte fourni par un membre est échappé (par le gabarit) ;
   - tous les liens sont absolus, construits sur NEXT_PUBLIC_SITE_URL ;
   - montants au format suisse (« 12'320 CHF ») ;
   - rien d'affirmé que l'application ne fasse réellement. */

import { REPORT_REASON_SHORT, type ReportReason } from "../trust";
import { escapeHtml, renderEmail, type EmailFact, type EmailLink } from "./layout";

export { escapeHtml };

export type Notice =
  | { kind: "demande"; propertyTitle: string; senderName: string; visit: boolean }
  | { kind: "mise-en-relation"; propertyTitle: string; amountChf: number }
  | { kind: "proposition"; searchTitle: string; rewardChf: number }
  | { kind: "decision-relation"; propertyTitle: string; accepted: boolean; netChf: number }
  | { kind: "decision-proposition"; searchTitle: string; accepted: boolean; netChf: number }
  /* Équipe E-Dome : une demande de déménagement à transmettre (conciergerie). */
  | { kind: "demenagement"; services: string[]; fromCity: string; moveDate: string | null }
  | { kind: "paiement-declare"; netChf: number }
  /* Facture E-Dome (migration 019) : la part de 12 % d'une commission
     confirmée, au vendeur. Le lien mène à la facture avec sa QR-facture. */
  | { kind: "facture"; number: string; amountChf: number; dueLabel: string; invoiceId: string; reminder?: boolean }
  /* Message entre vendeur et apporteur, sur un lien : le contenu n'est PAS
     recopié dans l'e-mail (il reste sur E-Dome). */
  | { kind: "message"; propertyTitle: string }
  /* Annonce retirée par l'équipe : à son propriétaire, et, si elle présente un
     risque, aux personnes qui lui ont écrit. */
  | { kind: "annonce-retiree"; propertyTitle: string; reason: ReportReason; toBuyer: boolean }
  /* Accusé de réception à la personne qui a écrit SANS compte : son message
     est transmis ; le lien (jeton signé, preuve qu'elle reçoit cet e-mail)
     rattache la demande à son compte, à créer ou existant. */
  | { kind: "demande-envoyee"; propertyTitle: string; inquiryId: string; claimToken: string }
  /* Message dans une demande, entre l'acheteur connecté et le vendeur
     (migration 016) : contenu NON recopié ; le lien mène à la page de la
     personne (« Demandes » pour le vendeur, « Mes demandes » pour l'acheteur). */
  | { kind: "message-demande"; propertyTitle: string; toBuyer: boolean }
  /* Créneaux de visite (016) : proposés par le vendeur, accepté ou annulé. */
  | { kind: "creneaux-visite"; propertyTitle: string; event: "propose" | "accepte" | "annule"; toBuyer: boolean }
  /* Apporteur : le bien de son lead ouvert est retiré, ou indiqué vendu ou
     loué. Rien sur l'acheteur ; le lien mène au récapitulatif de l'accord
     (ou au tableau de bord si le bien a été supprimé). */
  | { kind: "bien-indisponible"; propertyTitle: string; reason: "retire" | "vendu" | "loue"; linkId: string | null }
  /* Alerte de recherche (migration 015) : les titres des nouveaux biens (5
     au plus dans l'e-mail), leur nombre total, et la recherche à ouvrir
     (chaîne de requête canonique de l'Explorer, contrôlée ici). */
  | { kind: "alerte-recherche"; alertLabel: string; titles: string[]; total: number; query: string;
      /** Désabonnement en un clic (RFC 8058) : l'alerte et son jeton signé. */
      alertId?: string; unsubToken?: string };

export type NoticeKind = Notice["kind"];

export interface Email {
  subject: string;
  text: string;
  html: string;
  /** En-têtes supplémentaires pour le fournisseur (champ `headers` de
      Resend). Seulement pour les e-mails non transactionnels : les alertes
      de recherche portent `List-Unsubscribe`. */
  headers?: Record<string, string>;
}

/** « 1'500 » — même convention que l'application, sans dépendance. */
export function chf(n: number): string {
  const v = Number.isFinite(n) ? Math.round(n) : 0;
  const s = Math.abs(v).toString().replace(/\B(?=(\d{3})+(?!\d))/g, "'");
  return v < 0 ? `-${s}` : s;
}

/** Coupe un titre trop long (objet, liste). */
function short(s: string, max = 60): string {
  const t = s.trim().replace(/\s+/g, " ");
  return t.length > max ? `${t.slice(0, max - 1)}…` : t;
}

/** Ce que chaque modèle décrit ; le gabarit fait le reste. */
interface Draft {
  subject: string;
  preheader: string;
  heading: string;
  paragraphs: string[];
  list?: string[];
  listMore?: string;
  facts?: EmailFact[];
  cta: { label: string; path: string };
  reason: string;
  extraLink?: { label: string; path: string };
  fundsNotice?: boolean;
  /** Non transactionnel : un en-tête List-Unsubscribe vers ce chemin. */
  unsubscribePath?: string;
  /** Le chemin accepte un POST sans connexion (RFC 8058, « One-Click »). */
  oneClick?: boolean;
}

function draft(n: Notice): Draft {
  switch (n.kind) {
    case "demande": {
      const t = short(n.propertyTitle);
      const name = short(n.senderName, 40);
      return {
        subject: `${n.visit ? "Demande de visite" : "Nouvelle demande"} · ${t}`,
        preheader: n.visit ? `${name} souhaite visiter votre bien.` : `${name} s'intéresse à votre bien.`,
        heading: n.visit ? "Une demande de visite" : "Une nouvelle demande",
        paragraphs: [
          `${name} ${n.visit ? "souhaite visiter" : "s'intéresse à"} « ${n.propertyTitle} ».`,
          "Son message et ses coordonnées vous attendent dans vos demandes, sur E-Dome. Vous pouvez y répondre directement.",
        ],
        cta: { label: "Voir la demande", path: "/demandes" },
        reason: "une demande a été envoyée pour un bien que vous avez publié sur E-Dome.",
      };
    }
    case "mise-en-relation":
      return {
        subject: `Un contact vous est présenté · ${short(n.propertyTitle)}`,
        preheader: "Un apporteur vous présente une personne intéressée. Acceptez ou refusez.",
        heading: "Un apporteur vous présente un contact",
        paragraphs: [
          `Un apporteur vous présente une personne intéressée par « ${n.propertyTitle} ».`,
          "Si vous acceptez, ses coordonnées s'ouvrent dans vos demandes et la commission fixée sur votre annonce s'applique à ce contact. Si vous refusez, rien n'est dû.",
        ],
        facts: [
          { label: "Commission prévue", value: `${chf(n.amountChf)} CHF`, tone: "commission" },
        ],
        cta: { label: "Accepter ou refuser", path: "/demandes" },
        reason: "un apporteur a présenté un contact pour un bien que vous avez publié sur E-Dome.",
        fundsNotice: true,
      };
    case "proposition":
      return {
        subject: `Nouvelle proposition · ${short(n.searchTitle)}`,
        preheader: "Quelqu'un répond à votre recherche. Acceptez ou refusez.",
        heading: "Une proposition pour votre recherche",
        paragraphs: [
          `Quelqu'un répond à votre recherche « ${n.searchTitle} ».`,
          "Si vous acceptez, ses coordonnées s'ouvrent et la récompense annoncée s'applique à cette proposition. Si vous refusez, rien n'est dû.",
        ],
        facts: [{ label: "Récompense annoncée", value: `${chf(n.rewardChf)} CHF`, tone: "commission" }],
        cta: { label: "Voir la proposition", path: "/demandes" },
        reason: "vous avez publié une recherche sur E-Dome.",
        fundsNotice: true,
      };
    case "decision-relation":
      return n.accepted
        ? {
            subject: `Contact accepté · ${short(n.propertyTitle)}`,
            preheader: `Votre part nette prévue : ${chf(n.netChf)} CHF.`,
            heading: "Votre contact a été accepté",
            paragraphs: [
              `Le propriétaire de « ${n.propertyTitle} » a accepté le contact que vous avez présenté.`,
              "Le propriétaire vous verse votre part directement, et le règlement se suit dans « Règlements ». Indiquez votre TWINT ou votre IBAN pour le recevoir.",
            ],
            facts: [{ label: "Votre part nette prévue", value: `${chf(n.netChf)} CHF`, tone: "commission" }],
            cta: { label: "Ouvrir mes règlements", path: "/reglements" },
            reason: "vous avez présenté un contact pour ce bien sur E-Dome.",
            fundsNotice: true,
          }
        : {
            subject: `Contact non retenu · ${short(n.propertyTitle)}`,
            preheader: "Le propriétaire n'a pas retenu ce contact. Rien n'est dû.",
            heading: "Contact non retenu",
            paragraphs: [
              `Le propriétaire de « ${n.propertyTitle} » n'a pas retenu le contact que vous avez présenté. Rien n'est dû.`,
              "D'autres biens proposent une commission d'apport.",
            ],
            cta: { label: "Voir les biens à commission", path: "/apporteurs" },
            reason: "vous avez présenté un contact pour ce bien sur E-Dome.",
          };
    case "decision-proposition":
      return n.accepted
        ? {
            subject: `Proposition acceptée · ${short(n.searchTitle)}`,
            preheader: `Votre part nette prévue : ${chf(n.netChf)} CHF.`,
            heading: "Votre proposition a été acceptée",
            paragraphs: [
              `Votre proposition pour la recherche « ${n.searchTitle} » a été acceptée.`,
              "La récompense vous est versée directement, et le règlement se suit dans « Règlements ». Indiquez votre TWINT ou votre IBAN pour la recevoir.",
            ],
            facts: [{ label: "Votre part nette prévue", value: `${chf(n.netChf)} CHF`, tone: "commission" }],
            cta: { label: "Ouvrir mes règlements", path: "/reglements" },
            reason: "vous avez répondu à cette recherche sur E-Dome.",
            fundsNotice: true,
          }
        : {
            subject: `Proposition non retenue · ${short(n.searchTitle)}`,
            preheader: "Votre proposition n'a pas été retenue. Rien n'est dû.",
            heading: "Proposition non retenue",
            paragraphs: [
              `Votre proposition pour la recherche « ${n.searchTitle} » n'a pas été retenue. Rien n'est dû.`,
              "D'autres recherches attendent une proposition.",
            ],
            cta: { label: "Voir les recherches", path: "/recherches" },
            reason: "vous avez répondu à cette recherche sur E-Dome.",
          };
    case "paiement-declare":
      return {
        subject: `Versement de ${chf(n.netChf)} CHF à confirmer`,
        preheader: "Confirmez la réception quand l'argent est arrivé, ou signalez un problème.",
        heading: "Un versement vous a été déclaré",
        paragraphs: [
          `Un versement de ${chf(n.netChf)} CHF vous a été déclaré sur E-Dome.`,
          "Vérifiez votre compte, puis confirmez la réception. Si rien n'est arrivé ou si le montant ne correspond pas, signalez-le depuis la même page.",
        ],
        facts: [{ label: "Montant déclaré", value: `${chf(n.netChf)} CHF`, tone: "commission" }],
        cta: { label: "Confirmer la réception", path: "/reglements" },
        reason: "un règlement vous concerne sur E-Dome.",
        fundsNotice: true,
      };
    case "facture":
      if (n.reminder)
        return {
          subject: `Rappel · Facture ${n.number} · ${chf(n.amountChf)} CHF`,
          preheader: "Cette facture est arrivée à échéance.",
          heading: "Petit rappel pour votre facture",
          paragraphs: [
            `La facture ${n.number} (${chf(n.amountChf)} CHF, la part d'E-Dome sur une commission réglée) était payable le ${n.dueLabel}.`,
            "Si vous l'avez déjà payée, merci, et ne tenez pas compte de ce message. Sinon, la QR-facture est disponible sur E-Dome.",
          ],
          facts: [
            { label: "Facture", value: n.number },
            { label: "Montant", value: `${chf(n.amountChf)} CHF` },
          ],
          cta: { label: "Voir la facture", path: `/factures/${encodeURIComponent(n.invoiceId)}` },
          reason: "une facture E-Dome à votre nom est arrivée à échéance.",
        };
      return {
        subject: `Facture ${n.number} · ${chf(n.amountChf)} CHF`,
        preheader: "La part d'E-Dome sur une commission réglée, payable par QR-facture.",
        heading: "Votre facture E-Dome",
        paragraphs: [
          `La commission d'apport a été réglée et confirmée. La part d'E-Dome (12 %, comprise dans la commission convenue) est de ${chf(n.amountChf)} CHF.`,
          `Payez-la avant le ${n.dueLabel} en scannant la QR-facture avec votre application bancaire. La facture est disponible en tout temps sur E-Dome.`,
        ],
        facts: [
          { label: "Facture", value: n.number },
          { label: "Montant", value: `${chf(n.amountChf)} CHF` },
          { label: "Échéance", value: n.dueLabel },
        ],
        cta: { label: "Voir la facture", path: `/factures/${encodeURIComponent(n.invoiceId)}` },
        reason: "une commission d'apport que vous avez réglée a été confirmée sur E-Dome.",
      };
    case "demande-envoyee": {
      const okLink = /^[0-9a-f-]{36}$/i.test(n.inquiryId) && /^[A-Za-z0-9_-]{8,64}$/.test(n.claimToken);
      return {
        subject: `Demande transmise · ${short(n.propertyTitle)}`,
        preheader: "Le propriétaire a reçu votre message. Suivez sa réponse sur E-Dome.",
        heading: "Votre demande est transmise",
        paragraphs: [
          `Le propriétaire de « ${short(n.propertyTitle, 80)} » a reçu votre message. Il vous répondra par les coordonnées que vous avez laissées.`,
          "Pour suivre sa réponse, échanger des messages et choisir un créneau de visite, retrouvez cette demande dans votre espace : créez votre compte gratuit (ou connectez-vous) avec ce lien.",
        ],
        cta: okLink
          ? { label: "Suivre ma demande", path: `/api/demandes/rattacher?i=${n.inquiryId}&t=${n.claimToken}` }
          : { label: "Créer mon compte", path: "/auth/inscription" },
        reason: "vous venez d'envoyer une demande à un propriétaire sur E-Dome.",
      };
    }
    case "annonce-retiree":
      return n.toBuyer
        ? {
            subject: `Annonce retirée, soyez prudent · ${short(n.propertyTitle)}`,
            preheader: "Ne versez pas d'argent pour ce bien.",
            heading: "Nous avons retiré une annonce que vous avez contactée",
            paragraphs: [
              `L'annonce « ${short(n.propertyTitle, 80)} » ne respecte pas nos règles et n'est plus en ligne.`,
              "Par prudence, ne versez aucun argent et n'envoyez pas de copie de vos papiers pour ce bien. Si vous avez déjà payé, contactez votre banque et la police sans attendre.",
            ],
            cta: { label: "Voir d'autres biens", path: "/explorer" },
            reason: "vous avez écrit au sujet de cette annonce sur E-Dome.",
          }
        : {
            subject: `Votre annonce a été retirée · ${short(n.propertyTitle)}`,
            preheader: "Le motif, et comment la remettre en ligne.",
            heading: "Votre annonce n'est plus en ligne",
            paragraphs: [
              `Notre équipe a retiré « ${short(n.propertyTitle, 80)} ».`,
              "Vous pensez que c'est une erreur, ou vous avez corrigé l'annonce ? Écrivez-nous : une personne relit chaque demande.",
            ],
            facts: [{ label: "Motif", value: REPORT_REASON_SHORT[n.reason] }],
            cta: { label: "Nous écrire", path: "/contact" },
            reason: "vous avez publié cette annonce sur E-Dome.",
          };
    case "message":
      return {
        subject: `Nouveau message · ${short(n.propertyTitle)}`,
        preheader: "Lisez-le et répondez depuis E-Dome.",
        heading: "Vous avez un nouveau message",
        paragraphs: [
          `Vous avez reçu un message à propos de « ${n.propertyTitle} ».`,
          "Pour votre confidentialité, son contenu n'est pas recopié ici. Lisez-le et répondez depuis E-Dome.",
        ],
        cta: { label: "Lire le message", path: "/messages" },
        reason: "vous échangez avec un membre au sujet de ce bien sur E-Dome.",
      };
    case "message-demande":
      return {
        subject: `Nouveau message · ${short(n.propertyTitle)}`,
        preheader: n.toBuyer ? "Le propriétaire vous a répondu." : "Une personne intéressée vous a écrit.",
        heading: n.toBuyer ? "Le propriétaire vous a répondu" : "Une personne intéressée vous a écrit",
        paragraphs: [
          n.toBuyer
            ? `Le propriétaire de « ${n.propertyTitle} » vous a répondu.`
            : `La personne intéressée par « ${n.propertyTitle} » vous a écrit.`,
          "Pour votre confidentialité, le message n'est pas recopié ici. Lisez-le et répondez depuis E-Dome.",
        ],
        cta: { label: "Lire le message", path: n.toBuyer ? "/mes-demandes" : "/demandes" },
        reason: n.toBuyer
          ? "vous avez envoyé une demande pour ce bien sur E-Dome."
          : "une demande a été envoyée pour un bien que vous avez publié sur E-Dome.",
      };
    case "creneaux-visite": {
      const t = short(n.propertyTitle);
      const base = {
        cta: { label: n.event === "propose" ? "Choisir un créneau" : "Voir la demande", path: n.toBuyer ? "/mes-demandes" : "/demandes" },
        reason: n.toBuyer
          ? "vous avez envoyé une demande pour ce bien sur E-Dome."
          : "une demande a été envoyée pour un bien que vous avez publié sur E-Dome.",
      };
      if (n.event === "propose") {
        return {
          ...base,
          subject: `Créneaux de visite proposés · ${t}`,
          preheader: "Choisissez le créneau qui vous convient.",
          heading: "Des créneaux de visite vous sont proposés",
          paragraphs: [`Le propriétaire de « ${n.propertyTitle} » vous propose des créneaux de visite.`, "Choisissez celui qui vous convient depuis E-Dome."],
        };
      }
      if (n.event === "accepte") {
        return {
          ...base,
          subject: `Visite confirmée · ${t}`,
          preheader: "La date et l'heure sont sur E-Dome.",
          heading: "Visite confirmée",
          paragraphs: [
            `Un créneau de visite pour « ${n.propertyTitle} » a été confirmé.`,
            "La date et l'heure sont sur E-Dome, avec un fichier à ajouter à votre agenda.",
          ],
        };
      }
      return {
        ...base,
        subject: `Visite annulée · ${t}`,
        preheader: "Convenez d'un autre créneau depuis E-Dome.",
        heading: "Visite annulée",
        paragraphs: [`Un créneau de visite pour « ${n.propertyTitle} » a été annulé.`, "Écrivez-vous depuis E-Dome pour convenir d'un autre moment."],
      };
    }
    case "bien-indisponible": {
      const what = n.reason === "retire" ? "retiré" : n.reason === "vendu" ? "indiqué vendu" : "indiqué loué";
      /* Identifiant de lien contrôlé (uuid) : rien d'autre n'entre dans l'URL. */
      const linkOk = !!n.linkId && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(n.linkId);
      return {
        subject: `Bien ${what} · ${short(n.propertyTitle)}`,
        preheader: "Un contact venu par votre lien était encore en cours.",
        heading: n.reason === "retire" ? "Une annonce a été retirée" : `Un bien a été ${what}`,
        paragraphs:
          n.reason === "retire"
            ? [
                `Le propriétaire de « ${n.propertyTitle} » a retiré l'annonce alors qu'un contact venu par votre lien était encore en cours.`,
                "Les conditions de votre commission avaient été figées à l'arrivée de ce contact. Si une vente ou un bail se conclut malgré tout avec cette personne, parlez-en au propriétaire.",
              ]
            : [
                `Le propriétaire a ${what} « ${n.propertyTitle} » alors que le contact venu par votre lien n'est pas marqué conclu.`,
                "Si l'affaire s'est faite avec cette personne, les conditions figées à son arrivée s'appliquent. Votre récapitulatif d'accord les rappelle ; vous pouvez écrire au propriétaire depuis E-Dome.",
              ],
        cta: linkOk
          ? { label: "Voir mon récapitulatif", path: `/apporteurs/accord/${n.linkId}` }
          : { label: "Voir mon tableau de bord", path: "/tableau-de-bord?vue=apports" },
        reason: "un contact venu par votre lien d'apporteur était en cours pour ce bien.",
        fundsNotice: true,
      };
    }
    case "alerte-recherche": {
      const shown = n.titles.slice(0, 5).map((t) => short(t, 90));
      const total = Math.max(n.total, shown.length);
      const more = Math.max(0, total - shown.length);
      /* Seulement une chaîne de requête canonique : rien d'autre n'entre dans l'URL. */
      const query = /^[A-Za-z0-9=&%._~+-]*$/.test(n.query) ? n.query : "";
      return {
        subject: `${total > 1 ? `${chf(total)} nouveaux biens` : "Nouveau bien"} · ${short(n.alertLabel)}`,
        preheader: total > 1 ? `${chf(total)} nouveaux biens correspondent à votre alerte.` : "Un nouveau bien correspond à votre alerte.",
        heading: total > 1 ? `${chf(total)} nouveaux biens pour votre alerte` : "Un nouveau bien pour votre alerte",
        paragraphs: [
          `${total > 1 ? `${chf(total)} nouveaux biens correspondent` : "Un nouveau bien correspond"} à votre alerte « ${n.alertLabel} » :`,
        ],
        list: shown,
        listMore: more > 0 ? `et ${chf(more)} autre${more > 1 ? "s" : ""}.` : undefined,
        cta: { label: "Voir les résultats", path: query ? `/explorer?${query}` : "/explorer" },
        reason: `vous avez créé l'alerte de recherche « ${short(n.alertLabel)} » sur E-Dome.`,
        extraLink: { label: "Gérer ou suspendre mes alertes", path: "/alertes" },
        unsubscribePath:
          n.alertId && n.unsubToken && /^[0-9a-f-]{36}$/i.test(n.alertId) && /^[A-Za-z0-9_-]{8,64}$/.test(n.unsubToken)
            ? `/api/desabonnement?a=${n.alertId}&t=${n.unsubToken}`
            : "/alertes",
        oneClick: Boolean(n.alertId && n.unsubToken),
      };
    }
    case "demenagement": {
      const services = n.services.length ? n.services.join(", ") : "service non précisé";
      return {
        subject: `Déménagement à transmettre · ${short(n.fromCity, 40)}`,
        preheader: `${services} · ${short(n.fromCity, 40)}`,
        heading: "Une demande de déménagement à transmettre",
        paragraphs: [
          "Une nouvelle demande est arrivée à la conciergerie. Les coordonnées sont dans la console, pas dans cet e-mail.",
          "À transmettre à trois artisans au plus, avec l'accord déjà donné.",
        ],
        facts: [
          { label: "Services", value: short(services, 60) },
          { label: "Départ", value: short(n.fromCity, 40) },
          ...(n.moveDate ? [{ label: "Date souhaitée", value: n.moveDate }] : []),
        ],
        cta: { label: "Ouvrir la conciergerie", path: "/admin/demenagement" },
        reason: "votre adresse figure dans la liste de l'équipe E-Dome (EDOME_ADMIN_EMAILS).",
      };
    }
  }
}

export function buildEmail(n: Notice, siteUrl: string): Email {
  const base = siteUrl.trim().replace(/\/+$/, "");
  const abs = (path: string) => `${base}${path}`;
  const d = draft(n);
  const cta: EmailLink = { label: d.cta.label, url: abs(d.cta.path) };
  const { html, text } = renderEmail({
    subject: d.subject,
    preheader: d.preheader,
    heading: d.heading,
    paragraphs: d.paragraphs,
    list: d.list,
    listMore: d.listMore,
    facts: d.facts,
    cta,
    reason: d.reason,
    settingsUrl: abs("/parametres/notifications"),
    extraLink: d.extraLink ? { label: d.extraLink.label, url: abs(d.extraLink.path) } : undefined,
    fundsNotice: d.fundsNotice,
    siteUrl: abs("/"),
  });
  const email: Email = { subject: d.subject, text, html };
  if (d.unsubscribePath) {
    email.headers = { "List-Unsubscribe": `<${abs(d.unsubscribePath)}>` };
    if (d.oneClick) email.headers["List-Unsubscribe-Post"] = "List-Unsubscribe=One-Click";
  }
  return email;
}
