import { formatNumber } from "./format";

/* ── L'annonce au format suisse (migration 013) ──────────────────────────────

   Ce que lit un chercheur suisse en premier : le nombre de PIÈCES au demi près
   (« 3,5 pièces »), le NPA devant la localité (« 2000 Neuchâtel »), l'étage,
   la date de disponibilité et, pour une location, le loyer net ET les
   charges. Fonctions pures, identiques côté serveur et navigateur.
   Testé : tests/data/swiss-listing.test.ts. */

/** Le statut d'une annonce (colonne `listing_status`). */
export type ListingStatus = "disponible" | "reserve" | "vendu" | "loue";
export const LISTING_STATUSES: readonly ListingStatus[] = ["disponible", "reserve", "vendu", "loue"];
export const STATUS_LABEL: Record<ListingStatus, string> = {
  disponible: "Disponible",
  reserve: "Réservé",
  vendu: "Vendu",
  loue: "Loué",
};

export function isListingStatus(v: unknown): v is ListingStatus {
  return typeof v === "string" && (LISTING_STATUSES as readonly string[]).includes(v);
}

/** Bornes des pièces : de 1 à 10, par pas de 0,5 (même contrainte qu'en SQL). */
export const ROOMS_MIN = 1;
export const ROOMS_MAX = 10;
/** 1, 1,5, 2… 10 : les choix proposés dans le formulaire et l'Explorer. */
export const ROOM_OPTIONS: readonly number[] = Array.from({ length: (ROOMS_MAX - ROOMS_MIN) * 2 + 1 }, (_, i) => ROOMS_MIN + i / 2);

/** Un nombre de pièces valable : 1 à 10, au demi près. */
export function isValidRooms(n: unknown): n is number {
  return typeof n === "number" && Number.isFinite(n) && n >= ROOMS_MIN && n <= ROOMS_MAX && Number.isInteger(n * 2);
}

/** « 3,5 » ou « 3.5 » → 3.5 ; toute autre saisie → null. */
export function parseRooms(raw: unknown): number | null {
  if (typeof raw === "number") return isValidRooms(raw) ? raw : null;
  if (typeof raw !== "string") return null;
  const s = raw.trim().replace(",", ".");
  if (!/^\d{1,2}(\.\d)?$/.test(s)) return null;
  const n = Number(s);
  return isValidRooms(n) ? n : null;
}

/** 3.5 → « 3,5 » (virgule décimale suisse romande). */
export function roomsNumber(n: number): string {
  return Number.isInteger(n) ? String(n) : String(n).replace(".", ",");
}

/** 3.5 → « 3,5 pièces » ; 1 et 1,5 → « pièce » (singulier sous 2). */
export function formatRooms(n: number): string {
  return `${roomsNumber(n)} ${n < 2 ? "pièce" : "pièces"}`;
}

/** Un NPA suisse : 4 chiffres, de 1000 à 9999. */
export function isValidNpa(v: unknown): v is string {
  return typeof v === "string" && /^[1-9]\d{3}$/.test(v);
}

/** « 2000 Neuchâtel » ; sans NPA, la localité seule. */
export function formatLocality(postalCode: string | null | undefined, city: string): string {
  return [postalCode && isValidNpa(postalCode) ? postalCode : null, city.trim()].filter(Boolean).join(" ");
}

/** Bornes de l'étage : 3 sous-sols au plus, 0 = rez-de-chaussée. */
export const FLOOR_MIN = -3;
export const FLOOR_MAX = 99;

export function isValidFloor(n: unknown): n is number {
  return typeof n === "number" && Number.isInteger(n) && n >= FLOOR_MIN && n <= FLOOR_MAX;
}

/** 0 → « Rez-de-chaussée », 1 → « 1er étage », 3 → « 3e étage », -1 → « Sous-sol ». */
export function formatFloor(n: number): string {
  if (n === 0) return "Rez-de-chaussée";
  if (n === -1) return "Sous-sol";
  if (n < 0) return `${-n}e sous-sol`;
  return `${n}${n === 1 ? "er" : "e"} étage`;
}

/** « 1'850 CHF + 220 CHF de charges » ; sans charges connues, le loyer seul. */
export function formatRent(price: number, monthlyCharges: number | null | undefined): string {
  const rent = `${formatNumber(price)} CHF`;
  return monthlyCharges != null && monthlyCharges > 0 ? `${rent} + ${formatNumber(monthlyCharges)} CHF de charges` : rent;
}

/** « + 220 CHF de charges », ou null si les charges ne sont pas renseignées. */
export function chargesLabel(monthlyCharges: number | null | undefined): string | null {
  return monthlyCharges != null && monthlyCharges > 0 ? `+ ${formatNumber(monthlyCharges)} CHF de charges` : null;
}

/** Une date ISO (AAAA-MM-JJ) plausible. */
export function isIsoDate(v: unknown): v is string {
  if (typeof v !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(v)) return false;
  const d = new Date(`${v}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === v;
}
