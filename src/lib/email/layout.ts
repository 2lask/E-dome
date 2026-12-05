/* ── Gabarit commun des e-mails E-Dome (fonctions pures, sans dépendance) ────
   HTML en tableaux, styles en ligne, 600 px au plus, éprouvé sur Gmail
   (web et applications), Outlook (bureau Windows compris, via les
   commentaires conditionnels « mso ») et Apple Mail.

   Principes :
   - TOUT texte reçu est échappé ici : les modèles passent du texte brut,
     jamais du HTML. Une seule porte, donc une seule chose à tester.
   - Une version texte brut est produite à partir des mêmes blocs.
   - Mode sombre : on déclare `color-scheme: light dark` ; Apple Mail et
     Outlook.com reçoivent une palette sombre explicite (classes « ed-* ») ;
     Gmail inverse lui-même, ce que supportent nos couleurs (fond de bouton
     plein, aucun texte blanc sur fond transparent, aucune image).
   - Contrastes (DESIGN.md §1.5) : encre #1c1b18 sur blanc 17:1, gris
     légende #6b665e 5,7:1, blanc sur Léman #0d5f58 7,5:1, laiton #86590b
     6,1:1 — tous AA au moins. Le laiton ne sert qu'aux montants de
     commission. */

export const EMAIL_COLORS = {
  paper: "#f7f6f3",
  surface: "#ffffff",
  subtle: "#f0eee9",
  line: "#e4e1da",
  ink: "#1c1b18",
  secondary: "#4a4640",
  muted: "#6b665e",
  leman: "#0d5f58",
  laiton: "#86590b",
} as const;

const C = EMAIL_COLORS;
const FONT = "-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif";
const SERIF = "Georgia,'Times New Roman',Times,serif";

export function escapeHtml(s: string): string {
  return s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
}

/** Une ligne du bloc d'information : « Commission · 12'320 CHF ». */
export interface EmailFact {
  label: string;
  value: string;
  /** « commission » : le montant s'écrit en laiton (DESIGN.md §1.3). */
  tone?: "commission";
}

export interface EmailLink {
  label: string;
  url: string;
}

export interface EmailLayout {
  /** Objet : repris dans <title>. */
  subject: string;
  /** Pré-entête caché : la ligne lue après l'objet dans la boîte de réception. */
  preheader: string;
  heading: string;
  paragraphs: string[];
  /** Liste courte (titres de biens d'une alerte, par exemple). */
  list?: string[];
  /** Phrase après la liste (« et 2 autres. »). */
  listMore?: string;
  facts?: EmailFact[];
  cta: EmailLink;
  /** Fin de « Vous recevez cet e-mail parce que… ». */
  reason: string;
  /** Lien des réglages de notification (absolu). */
  settingsUrl: string;
  /** Lien de pied supplémentaire (ex. « Gérer mes alertes »). */
  extraLink?: EmailLink;
  /** Mention « E-Dome ne détient jamais les fonds ». */
  fundsNotice?: boolean;
  /** Adresse du site (absolue), pour le logo. */
  siteUrl: string;
}

export const FUNDS_NOTICE =
  "E-Dome ne détient jamais les fonds : les paiements se font directement entre les parties.";

/* Caractères invisibles qui empêchent le client d'aller chercher du texte du
   corps pour compléter le pré-entête. */
const PREHEADER_FILL = "&#8199;&#65279;&#847; ".repeat(40);

/** Texte échappé, où « E-Dome » ne se coupe jamais au trait d'union. */
function prose(text: string): string {
  return escapeHtml(text).replace(/E-Dome/g, '<span style="white-space:nowrap">E-Dome</span>');
}

/** « parce que » ou « parce qu' » devant une voyelle (« parce qu'un règlement »). */
function because(reason: string): string {
  return /^[aeiouyàâéèêîôû]/i.test(reason) ? "parce qu'" : "parce que ";
}

function p(text: string, extra = ""): string {
  return `<p class="ed-ink" style="margin:0 0 16px;font-family:${FONT};font-size:16px;line-height:24px;color:${C.ink};${extra}">${prose(text)}</p>`;
}

function listHtml(items: string[], more?: string): string {
  const rows = items
    .map(
      (t) => `<tr><td class="ed-line" style="padding:10px 0;border-top:1px solid ${C.line};font-family:${FONT};font-size:15px;line-height:22px;color:${C.ink}"><span class="ed-ink" style="color:${C.ink}">${escapeHtml(t)}</span></td></tr>`,
    )
    .join("");
  const tail = more
    ? `<tr><td class="ed-line ed-muted" style="padding:10px 0 0;border-top:1px solid ${C.line};font-family:${FONT};font-size:14px;line-height:20px;color:${C.muted}">${escapeHtml(more)}</td></tr>`
    : "";
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:0 0 20px">${rows}${tail}</table>`;
}

function factsHtml(facts: EmailFact[]): string {
  const rows = facts
    .map((f, i) => {
      const border = i === 0 ? "" : `border-top:1px solid ${C.line};`;
      const color = f.tone === "commission" ? C.laiton : C.ink;
      const cls = f.tone === "commission" ? "ed-laiton" : "ed-ink";
      return `<tr>
<td class="ed-muted ed-line" style="${border}padding:12px 16px;font-family:${FONT};font-size:14px;line-height:20px;color:${C.muted}">${escapeHtml(f.label)}</td>
<td class="${cls} ed-line" align="right" style="${border}padding:12px 16px;font-family:${FONT};font-size:15px;line-height:20px;font-weight:600;color:${color};${f.tone === "commission" ? "white-space:nowrap;" : ""}word-break:break-word">${escapeHtml(f.value)}</td>
</tr>`;
    })
    .join("");
  return `<table role="presentation" class="ed-facts" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="${C.paper}" style="margin:4px 0 24px;background:${C.paper};border:1px solid ${C.line};border-radius:8px;border-collapse:separate">${rows}</table>`;
}

/* Bouton « bulletproof » : cellule colorée (Outlook) + lien rembourré, avec
   le contournement des espaces fins pour le rembourrage sous Outlook. */
function buttonHtml(cta: EmailLink): string {
  const href = escapeHtml(cta.url);
  const label = escapeHtml(cta.label);
  return `<table role="presentation" class="ed-btn" cellpadding="0" cellspacing="0" border="0" style="margin:8px 0 20px"><tr>
<td align="center" bgcolor="${C.leman}" style="border-radius:8px;background:${C.leman}">
<a href="${href}" target="_blank" style="display:inline-block;padding:13px 24px;font-family:${FONT};font-size:16px;line-height:22px;font-weight:600;color:#ffffff;text-decoration:none;border-radius:8px;background:${C.leman};mso-padding-alt:0;text-underline-color:${C.leman}"><!--[if mso]><i style="mso-font-width:150%;mso-text-raise:24pt" hidden>&#8202;&#8202;&#8202;</i><span style="mso-text-raise:12pt"><![endif]--><span style="color:#ffffff">${label}</span><!--[if mso]></span><i style="mso-font-width:150%" hidden>&#8202;&#8202;&#8202;&#8203;</i><![endif]--></a>
</td></tr></table>`;
}

const STYLE = `
:root{color-scheme:light dark;supported-color-schemes:light dark}
body{margin:0!important;padding:0!important;width:100%!important;-webkit-text-size-adjust:100%;-ms-text-size-adjust:100%}
table,td{mso-table-lspace:0pt;mso-table-rspace:0pt}
a[x-apple-data-detectors]{color:inherit!important;text-decoration:none!important}
@media screen and (max-width:599px){
.ed-outer{padding:12px 0 24px!important}
.ed-pad{padding-left:20px!important;padding-right:20px!important}
.ed-card{border-radius:0!important;border-left:0!important;border-right:0!important}
.ed-h1{font-size:22px!important;line-height:28px!important}
.ed-btn{width:100%!important}
.ed-btn a{display:block!important;text-align:center!important}
}
@media (prefers-color-scheme:dark){
body,.ed-bg{background:#151412!important}
.ed-card{background:#1f1e1b!important;border-color:#3a3833!important}
.ed-facts{background:#262420!important;border-color:#3a3833!important}
.ed-line{border-color:#3a3833!important}
.ed-ink{color:#f2f0eb!important}
.ed-muted{color:#b8b2a8!important}
.ed-laiton{color:#e3b85c!important}
.ed-link{color:#86cfc5!important}
}
[data-ogsc] .ed-ink{color:#f2f0eb!important}
[data-ogsc] .ed-muted{color:#b8b2a8!important}
[data-ogsc] .ed-laiton{color:#e3b85c!important}
[data-ogsc] .ed-link{color:#86cfc5!important}
[data-ogsb] .ed-bg{background:#151412!important}
[data-ogsb] .ed-card{background:#1f1e1b!important}
[data-ogsb] .ed-facts{background:#262420!important}
`;

export function renderEmail(l: EmailLayout): { html: string; text: string } {
  const subject = escapeHtml(l.subject);
  const site = escapeHtml(l.siteUrl);
  const link = (url: string, label: string) =>
    `<a class="ed-link" href="${escapeHtml(url)}" target="_blank" style="color:${C.leman};text-decoration:underline">${escapeHtml(label)}</a>`;

  const body = [
    `<h1 class="ed-ink ed-h1" style="margin:0 0 16px;font-family:${FONT};font-size:24px;line-height:30px;font-weight:600;letter-spacing:-0.01em;color:${C.ink}">${escapeHtml(l.heading)}</h1>`,
    ...l.paragraphs.map((t) => p(t)),
    l.list && l.list.length ? listHtml(l.list, l.listMore) : "",
    l.facts && l.facts.length ? factsHtml(l.facts) : "",
    buttonHtml(l.cta),
    `<p class="ed-muted" style="margin:0;font-family:${FONT};font-size:13px;line-height:20px;color:${C.muted}">Si le bouton ne fonctionne pas, copiez ce lien dans votre navigateur&nbsp;:<br><a class="ed-link" href="${escapeHtml(l.cta.url)}" target="_blank" style="color:${C.leman};text-decoration:underline;word-break:break-all">${escapeHtml(l.cta.url)}</a></p>`,
  ].join("\n");

  const footer = [
    `<p class="ed-muted" style="margin:0 0 8px;font-family:${FONT};font-size:13px;line-height:20px;color:${C.muted}">Vous recevez cet e-mail ${because(l.reason)}${prose(l.reason)}</p>`,
    l.fundsNotice
      ? `<p class="ed-muted" style="margin:0 0 8px;font-family:${FONT};font-size:13px;line-height:20px;color:${C.muted}">${prose(FUNDS_NOTICE)}</p>`
      : "",
    `<p class="ed-muted" style="margin:0;font-family:${FONT};font-size:13px;line-height:20px;color:${C.muted}">${link(l.settingsUrl, "Réglages des notifications")}${
      l.extraLink ? ` &nbsp;·&nbsp; ${link(l.extraLink.url, l.extraLink.label)}` : ""
    } &nbsp;·&nbsp; E-Dome, Suisse</p>`,
  ].join("\n");

  const html = `<!DOCTYPE html>
<html lang="fr" dir="ltr" xmlns="http://www.w3.org/1999/xhtml" xmlns:v="urn:schemas-microsoft-com:vml" xmlns:o="urn:schemas-microsoft-com:office:office">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta http-equiv="X-UA-Compatible" content="IE=edge">
<meta name="x-apple-disable-message-reformatting">
<meta name="format-detection" content="telephone=no,date=no,address=no,email=no,url=no">
<meta name="color-scheme" content="light dark">
<meta name="supported-color-schemes" content="light dark">
<title>${subject}</title>
<!--[if mso]><noscript><xml><o:OfficeDocumentSettings><o:PixelsPerInch>96</o:PixelsPerInch></o:OfficeDocumentSettings></xml></noscript><![endif]-->
<style>${STYLE}</style>
</head>
<body class="ed-bg" style="margin:0;padding:0;background:${C.paper}">
<div role="article" aria-roledescription="email" aria-label="${subject}" lang="fr" dir="ltr" style="font-family:${FONT}">
<div style="display:none;max-height:0;max-width:0;overflow:hidden;opacity:0;mso-hide:all;font-size:1px;line-height:1px;color:${C.paper}">${escapeHtml(l.preheader)}${PREHEADER_FILL}</div>
<table role="presentation" class="ed-bg" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="${C.paper}" style="background:${C.paper}"><tr><td align="center" class="ed-outer" style="padding:32px 16px">
<!--[if mso]><table role="presentation" width="600" align="center" cellpadding="0" cellspacing="0" border="0"><tr><td><![endif]-->
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:600px;margin:0 auto">
<tr><td class="ed-pad" style="padding:0 32px 16px">
<a href="${site}" target="_blank" class="ed-ink" style="font-family:${SERIF};font-size:22px;line-height:28px;font-weight:600;letter-spacing:-0.01em;color:${C.ink};text-decoration:none">E-Dome</a>
</td></tr>
<tr><td>
<table role="presentation" class="ed-card" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="${C.surface}" style="background:${C.surface};border:1px solid ${C.line};border-radius:12px;border-collapse:separate">
<tr><td class="ed-pad" style="padding:32px">
${body}
</td></tr>
</table>
</td></tr>
<tr><td class="ed-pad" style="padding:20px 32px 0">
${footer}
</td></tr>
</table>
<!--[if mso]></td></tr></table><![endif]-->
</td></tr></table>
</div>
</body>
</html>`;

  const text = [
    "E-Dome",
    "",
    l.heading,
    "",
    ...l.paragraphs.flatMap((t) => [t, ""]),
    ...(l.list && l.list.length ? [...l.list.map((t) => `- ${t}`), ...(l.listMore ? [l.listMore] : []), ""] : []),
    ...(l.facts && l.facts.length ? [...l.facts.map((f) => `${f.label} : ${f.value}`), ""] : []),
    `${l.cta.label} : ${l.cta.url}`,
    "",
    "--",
    `Vous recevez cet e-mail ${because(l.reason)}${l.reason}`,
    ...(l.fundsNotice ? [FUNDS_NOTICE] : []),
    `Réglages des notifications : ${l.settingsUrl}`,
    ...(l.extraLink ? [`${l.extraLink.label} : ${l.extraLink.url}`] : []),
    "",
  ].join("\n");

  return { html, text };
}
