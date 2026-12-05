/* ── QR-FACTURE SUISSE — sans dépendance (client-safe, testé) ────────────────

   La part d'E-Dome (12 % d'une commission due) est facturée au vendeur avec
   une QR-facture suisse, payable depuis n'importe quelle application
   bancaire (scan). Ce module produit :
   - la référence de créancier ISO 11649 (« RF… »), utilisable avec un IBAN
     ordinaire (référence SCOR) — pas besoin de QR-IBAN ;
   - le contenu du code (« Swiss Payments Code », version 0200, adresses de
     type S structurées) ;
   - le dessin du code avec la croix suisse au centre (SVG), via l'encodeur
     QR maison `src/lib/qr.ts` (niveau de correction M, exigé par la norme).

   Référence : Swiss Implementation Guidelines QR-bill (SIX), version 2.3.
   Vérifié par `tests/data/qr-bill.test.ts` (références RF de la norme ISO,
   structure ligne par ligne, refus d'un QR-IBAN avec une référence SCOR). */

import { encodeQr, qrPath } from "./qr";
import { isValidIban } from "./reglements";

export interface QrBillAddress {
  name: string;
  street?: string;
  buildingNumber?: string;
  postalCode: string;
  town: string;
  country: string; // code ISO à deux lettres
}

export interface QrBillInput {
  iban: string;
  creditor: QrBillAddress;
  amount: number | null; // null = montant libre
  currency: "CHF" | "EUR";
  debtor?: QrBillAddress | null;
  reference: string; // RF… (SCOR)
  message?: string;
}

/* ── Référence de créancier ISO 11649 ───────────────────────────────────── */

function mod97(numeric: string): number {
  let rest = 0;
  for (const d of numeric) rest = (rest * 10 + Number(d)) % 97;
  return rest;
}
const toDigits = (s: string) => [...s].map((c) => (c >= "A" && c <= "Z" ? String(c.charCodeAt(0) - 55) : c)).join("");

/** « RF » + clé + corps (1 à 21 caractères alphanumériques). */
export function creditorReference(body: string): string {
  const b = body.toUpperCase().replace(/[^A-Z0-9]/g, "");
  if (b.length < 1 || b.length > 21) throw new Error("Référence : 1 à 21 caractères alphanumériques.");
  const check = 98 - mod97(toDigits(`${b}RF00`));
  return `RF${String(check).padStart(2, "0")}${b}`;
}

export function isValidCreditorReference(ref: string): boolean {
  const r = ref.replace(/\s+/g, "").toUpperCase();
  if (!/^RF\d{2}[A-Z0-9]{1,21}$/.test(r)) return false;
  return mod97(toDigits(r.slice(4) + r.slice(0, 4))) === 1;
}

/** « RF18 5390 0754 7034 » : groupes de quatre, pour l'affichage. */
export function formatReference(ref: string): string {
  return ref.replace(/\s+/g, "").replace(/(.{4})(?=.)/g, "$1 ");
}

/** Un QR-IBAN (IID 30000–31999) exige une référence QRR, jamais SCOR. */
export function isQrIban(iban: string): boolean {
  const s = iban.replace(/\s+/g, "").toUpperCase();
  const iid = Number(s.slice(4, 9));
  return (s.startsWith("CH") || s.startsWith("LI")) && iid >= 30000 && iid <= 31999;
}

/* ── Contenu du code ────────────────────────────────────────────────────── */

/** Jeu de caractères de la norme (latin étendu) : le reste est remplacé. */
function clean(s: string | undefined, max: number): string {
  return (s ?? "")
    .normalize("NFC")
    .replace(/[\r\n\t]+/g, " ")
    .replace(/[^\x20-\x7E -ſȘ-ț€]/g, "")
    .trim()
    .slice(0, max);
}

function address(a: QrBillAddress | null | undefined): string[] {
  if (!a) return ["", "", "", "", "", "", ""];
  return ["S", clean(a.name, 70), clean(a.street, 70), clean(a.buildingNumber, 16), clean(a.postalCode, 16), clean(a.town, 35), clean(a.country, 2).toUpperCase()];
}

export class QrBillError extends Error {}

/** Le texte encodé dans le QR code (lignes séparées par LF). */
export function qrBillPayload(input: QrBillInput): string {
  const iban = input.iban.replace(/\s+/g, "").toUpperCase();
  if (!isValidIban(iban) || !(iban.startsWith("CH") || iban.startsWith("LI"))) throw new QrBillError("IBAN suisse ou liechtensteinois invalide.");
  if (isQrIban(iban)) throw new QrBillError("Un QR-IBAN exige une référence QR : utiliser l'IBAN ordinaire du compte.");
  if (!isValidCreditorReference(input.reference)) throw new QrBillError("Référence de créancier invalide.");
  if (!input.creditor.name || !input.creditor.postalCode || !input.creditor.town) throw new QrBillError("Adresse du créancier incomplète.");
  if (input.amount !== null && !(input.amount >= 0.01 && input.amount <= 999999999.99)) throw new QrBillError("Montant hors limites.");
  const lines = [
    "SPC",
    "0200",
    "1",
    iban,
    ...address(input.creditor),
    "", "", "", "", "", "", "", // créancier final : réservé, vide
    input.amount === null ? "" : input.amount.toFixed(2),
    input.currency,
    ...address(input.debtor ?? null),
    "SCOR",
    input.reference.replace(/\s+/g, "").toUpperCase(),
    clean(input.message, 140),
    "EPD",
  ];
  return lines.join("\n");
}

/* ── Le dessin ──────────────────────────────────────────────────────────── */

/**
 * SVG du code (46 × 46 mm à l'impression) avec la croix suisse au centre
 * (7 × 7 mm : carré noir, liseré blanc, croix blanche). Pas de zone de
 * silence intégrée : la norme prévoit 5 mm de marge autour, laissée à la page.
 */
export function qrBillSvg(payload: string): string {
  const m = encodeQr(payload);
  const n = m.length;
  const path = qrPath(m, 0);
  // Croix : 7/46 de la largeur du code, centrée.
  const c = (n * 7) / 46;
  const x = (n - c) / 2;
  const u = c / 32; // grille de la croix suisse
  const border = c * (1 / 14);
  const cross = [
    `<rect x="${x - border}" y="${x - border}" width="${c + 2 * border}" height="${c + 2 * border}" fill="#fff"/>`,
    `<rect x="${x}" y="${x}" width="${c}" height="${c}" fill="#000"/>`,
    `<rect x="${x + 13 * u}" y="${x + 6 * u}" width="${6 * u}" height="${20 * u}" fill="#fff"/>`,
    `<rect x="${x + 6 * u}" y="${x + 13 * u}" width="${20 * u}" height="${6 * u}" fill="#fff"/>`,
  ].join("");
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${n} ${n}" shape-rendering="crispEdges" role="img" aria-label="QR-facture suisse"><rect width="${n}" height="${n}" fill="#fff"/><path d="${path}" fill="#000"/>${cross}</svg>`;
}
