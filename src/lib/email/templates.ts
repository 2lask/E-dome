/* ── E-mails de notification — modèles (fonctions pures) ─────────────────────
   Le but : faire REVENIR la personne au bon endroit (Demandes, Gagner), pas
   lui raconter l'histoire. Donc : un sujet qui dit l'essentiel, deux lignes,
   un bouton. Aucune coordonnée d'un tiers dans un e-mail : elles restent
   derrière la connexion (RLS). Tout texte fourni par un membre est échappé. */

export type Notice =
  | { kind: "demande"; propertyTitle: string; senderName: string; visit: boolean }
  | { kind: "mise-en-relation"; propertyTitle: string; amountChf: number }
  | { kind: "proposition"; searchTitle: string; rewardChf: number }
  | { kind: "decision-relation"; propertyTitle: string; accepted: boolean; netChf: number }
  | { kind: "decision-proposition"; searchTitle: string; accepted: boolean; netChf: number }
  /* Équipe E-Dome : une demande de déménagement à transmettre (conciergerie). */
  | { kind: "demenagement"; services: string[]; fromCity: string; moveDate: string | null }
  | { kind: "paiement-declare"; netChf: number }
  /* Message entre vendeur et apporteur, sur un lien : le contenu n'est PAS
     recopié dans l'e-mail (il reste sur E-Dome). */
  | { kind: "message"; propertyTitle: string }
  /* Message dans une demande, entre l'acheteur connecté et le vendeur
     (migration 016) : contenu NON recopié ; le lien mène à la page de la
     personne (« Demandes » pour le vendeur, « Mes demandes » pour l'acheteur). */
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
  | { kind: "alerte-recherche"; alertLabel: string; titles: string[]; total: number; query: string };

export interface Email {
  subject: string;
  text: string;
  html: string;
}

export function escapeHtml(s: string): string {
  return s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
}

/** « 1'500 » — même convention que l'application, sans dépendance. */
function chf(n: number): string {
  return Math.round(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, "'");
}

/** Coupe un titre trop long pour un sujet d'e-mail. */
function short(s: string, max = 60): string {
  const t = s.trim().replace(/\s+/g, " ");
  return t.length > max ? `${t.slice(0, max - 1)}…` : t;
}

export function buildEmail(n: Notice, siteUrl: string): Email {
  const base = siteUrl.replace(/\/+$/, "");
  let subject: string, lines: string[], cta: string, path: string;

  switch (n.kind) {
    case "demande":
      subject = `${n.visit ? "Demande de visite" : "Nouvelle demande"} · ${short(n.propertyTitle)}`;
      lines = [`${n.senderName} ${n.visit ? "souhaite visiter" : "s'intéresse à"} « ${n.propertyTitle} ».`, "Répondez vite : les premiers contacts sont les plus chauds."];
      cta = "Voir la demande"; path = "/demandes";
      break;
    case "mise-en-relation":
      subject = `Un contact vous est présenté · ${short(n.propertyTitle)}`;
      lines = [`Un apporteur vous présente une personne intéressée par « ${n.propertyTitle} ».`, `Si vous acceptez, ses coordonnées s'ouvrent et la prime de ${chf(n.amountChf)} CHF est due. Sinon, rien n'est dû.`];
      cta = "Décider"; path = "/demandes";
      break;
    case "proposition":
      subject = `Nouvelle proposition · ${short(n.searchTitle)}`;
      lines = [`Quelqu'un répond à votre recherche « ${n.searchTitle} ».`, `Si vous acceptez, la récompense de ${chf(n.rewardChf)} CHF est due. Sinon, rien n'est dû.`];
      cta = "Voir la proposition"; path = "/demandes";
      break;
    case "decision-relation":
      subject = n.accepted ? `Accepté : ${chf(n.netChf)} CHF pour vous` : `Mise en relation refusée · ${short(n.propertyTitle)}`;
      lines = n.accepted
        ? [`Le vendeur de « ${n.propertyTitle} » a accepté votre contact.`, `Votre prime nette : ${chf(n.netChf)} CHF. Indiquez votre IBAN ou TWINT pour être payé.`]
        : [`Le vendeur de « ${n.propertyTitle} » n'a pas retenu ce contact. Rien n'est dû.`, "D'autres biens ont une prime : votre réseau peut encore rapporter."];
      cta = n.accepted ? "Être payé" : "Voir les biens à prime"; path = n.accepted ? "/reglements" : "/apporteurs";
      break;
    case "decision-proposition":
      subject = n.accepted ? `Accepté : ${chf(n.netChf)} CHF pour vous` : `Proposition non retenue · ${short(n.searchTitle)}`;
      lines = n.accepted
        ? [`Votre proposition pour « ${n.searchTitle} » a été acceptée.`, `Votre récompense nette : ${chf(n.netChf)} CHF. Indiquez votre IBAN ou TWINT pour être payé.`]
        : [`Votre proposition pour « ${n.searchTitle} » n'a pas été retenue. Rien n'est dû.`, "D'autres recherches attendent une proposition."];
      cta = n.accepted ? "Être payé" : "Voir les recherches"; path = n.accepted ? "/reglements" : "/recherches";
      break;
    case "paiement-declare":
      subject = `Paiement de ${chf(n.netChf)} CHF à confirmer`;
      lines = [`On vous annonce un versement de ${chf(n.netChf)} CHF.`, "Confirmez quand vous l'avez reçu, ou signalez un problème."];
      cta = "Confirmer la réception"; path = "/reglements";
      break;
    case "message":
      subject = `Nouveau message · ${short(n.propertyTitle)}`;
      lines = [`Vous avez reçu un message à propos de « ${n.propertyTitle} ».`, "Répondez depuis E-Dome : la conversation reste entre vous deux."];
      cta = "Lire le message"; path = "/messages";
      break;
    case "message-demande":
      subject = `Nouveau message · ${short(n.propertyTitle)}`;
      lines = [
        n.toBuyer
          ? `Le propriétaire de « ${n.propertyTitle} » vous a répondu.`
          : `L'acheteur intéressé par « ${n.propertyTitle} » vous a écrit.`,
        "Lisez et répondez depuis E-Dome : l'échange reste entre vous deux.",
      ];
      cta = "Lire le message"; path = n.toBuyer ? "/mes-demandes" : "/demandes";
      break;
    case "creneaux-visite":
      subject = n.event === "propose"
        ? `Créneaux de visite proposés · ${short(n.propertyTitle)}`
        : n.event === "accepte"
          ? `Visite confirmée · ${short(n.propertyTitle)}`
          : `Visite annulée · ${short(n.propertyTitle)}`;
      lines = n.event === "propose"
        ? [`Le propriétaire de « ${n.propertyTitle} » vous propose des créneaux de visite.`, "Choisissez celui qui vous convient depuis E-Dome."]
        : n.event === "accepte"
          ? [`Un créneau de visite pour « ${n.propertyTitle} » a été confirmé.`, "La date et l'heure sont sur E-Dome, avec un fichier à ajouter à votre agenda."]
          : [`Un créneau de visite pour « ${n.propertyTitle} » a été annulé.`, "Écrivez-vous depuis E-Dome pour en convenir d'un autre."];
      cta = n.event === "propose" ? "Choisir un créneau" : "Voir la demande";
      path = n.toBuyer ? "/mes-demandes" : "/demandes";
      break;
    case "bien-indisponible": {
      const what = n.reason === "retire" ? "retiré" : n.reason === "vendu" ? "indiqué vendu" : "indiqué loué";
      subject = `Bien ${what} · ${short(n.propertyTitle)}`;
      lines = n.reason === "retire"
        ? [`Le propriétaire de « ${n.propertyTitle} » a retiré l'annonce alors qu'un contact venu par votre lien était encore en cours.`,
           "Les conditions de votre commission avaient été figées à l'arrivée de ce contact. Si une vente ou un bail se conclut malgré tout avec cette personne, parlez-en au propriétaire."]
        : [`Le propriétaire a ${what} « ${n.propertyTitle} » alors que le contact venu par votre lien n'est pas marqué conclu.`,
           "Si l'affaire s'est faite avec cette personne, les conditions figées à son arrivée s'appliquent. Votre récapitulatif d'accord les rappelle ; vous pouvez écrire au propriétaire depuis E-Dome."];
      /* Identifiant de lien contrôlé (uuid) : rien d'autre n'entre dans l'URL. */
      const linkOk = !!n.linkId && /^[0-9a-f-]{36}$/i.test(n.linkId);
      cta = linkOk ? "Voir mon récapitulatif" : "Voir mon tableau de bord";
      path = linkOk ? `/apporteurs/accord/${n.linkId}` : "/tableau-de-bord?vue=apports";
      break;
    }
    case "alerte-recherche": {
      const shown = n.titles.slice(0, 5).map((t) => short(t, 90));
      const more = Math.max(0, n.total - shown.length);
      subject = `${n.total > 1 ? `${chf(n.total)} nouveaux biens` : "Nouveau bien"} · ${short(n.alertLabel)}`;
      lines = [
        `${n.total > 1 ? `${chf(n.total)} nouveaux biens correspondent` : "Un nouveau bien correspond"} à votre alerte « ${n.alertLabel} » :`,
        ...shown.map((t) => `· ${t}`),
        ...(more > 0 ? [`et ${chf(more)} autre${more > 1 ? "s" : ""}.`] : []),
      ];
      /* Seulement une chaîne de requête canonique : rien d'autre n'entre dans l'URL. */
      const query = /^[A-Za-z0-9=&%._~+-]*$/.test(n.query) ? n.query : "";
      cta = "Voir les résultats"; path = query ? `/explorer?${query}` : "/explorer";
      break;
    }
    case "demenagement":
      subject = `Déménagement à transmettre · ${short(n.fromCity, 40)}`;
      lines = [`Nouvelle demande : ${n.services.join(", ")} — ${n.fromCity}${n.moveDate ? `, le ${n.moveDate}` : ""}.`, "À transmettre à trois artisans au plus, avec l'accord déjà donné."];
      cta = "Ouvrir la conciergerie"; path = "/admin/demenagement";
      break;
  }

  const url = `${base}${path}`;
  const settings = `${base}/parametres/notifications`;
  const text = `${lines.join("\n\n")}\n\n${cta} : ${url}\n\n—\nE-Dome · Ne plus recevoir ces e-mails : ${settings}`;
  const html = `<!doctype html><html lang="fr"><body style="margin:0;background:#faf9f6;font-family:-apple-system,Segoe UI,Helvetica,Arial,sans-serif;color:#15130f">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:32px 16px">
<table role="presentation" width="100%" style="max-width:520px;background:#ffffff;border:1px solid #e7e4dc;border-radius:16px" cellpadding="0" cellspacing="0"><tr><td style="padding:28px">
<p style="margin:0 0 18px;font-size:13px;font-weight:600;letter-spacing:.04em;text-transform:uppercase;color:#0b5d57">E-Dome</p>
${lines.map((l) => `<p style="margin:0 0 12px;font-size:15px;line-height:1.55">${escapeHtml(l)}</p>`).join("\n")}
<p style="margin:22px 0 0"><a href="${escapeHtml(url)}" style="display:inline-block;background:#0b5d57;color:#ffffff;text-decoration:none;font-weight:600;font-size:14px;padding:11px 18px;border-radius:10px">${escapeHtml(cta)}</a></p>
</td></tr></table>
<p style="margin:16px 0 0;font-size:12px;color:#6b665c">Vous recevez cet e-mail car vous avez un compte E-Dome. <a href="${escapeHtml(settings)}" style="color:#6b665c">Ne plus recevoir ces e-mails</a></p>
</td></tr></table></body></html>`;
  return { subject, text, html };
}
