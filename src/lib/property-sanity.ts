import { formatNumber } from "./format";
import { FLOOR_MAX, FLOOR_MIN, isValidFloor, isValidNpa, isValidRooms } from "./swiss-listing";
import type { TransactionType } from "./types";

/* ── Vraisemblance d'une annonce ─────────────────────────────────────────────
   Une annonce à 9'999 CHF avec 99 chambres nuit à la crédibilité de toute la
   plateforme. Bornes larges (elles n'arrêtent que l'absurde), appliquées dans
   le formulaire ET côté serveur. Testé : tests/data/property-sanity.test.ts
   et tests/data/swiss-listing.test.ts (NPA, pièces, étage, charges). */

const PRICE_BOUNDS: Record<TransactionType, [number, number, string]> = {
  vente: [20_000, 200_000_000, "prix de vente"],
  "location-lt": [100, 50_000, "loyer mensuel"],
  "location-ct": [20, 10_000, "prix par nuit"],
};

/** Plafond des charges mensuelles d'une location (CHF). */
export const MONTHLY_CHARGES_MAX = 10_000;

export interface SanityInput {
  tx: TransactionType;
  price: number;
  area: number;
  bedrooms: number;
  bathrooms: number;
  /* Champs suisses (migration 013), tous facultatifs. */
  rooms?: number | null;
  postalCode?: string | null;
  floor?: number | null;
  monthlyCharges?: number | null;
}

export type SanityField = "price" | "area" | "rooms" | "npa" | "floor" | "charges";

/** Le NPA saisi : vide (facultatif) ou 4 chiffres de 1000 à 9999. */
export function npaError(raw: string | null | undefined): string | null {
  const v = (raw ?? "").trim();
  if (!v) return null;
  return isValidNpa(v) ? null : "Le NPA compte 4 chiffres, de 1000 à 9999.";
}

/** Le nombre de pièces : vide (facultatif) ou de 1 à 10, au demi près. */
export function roomsError(n: number | null | undefined): string | null {
  if (n == null) return null;
  return isValidRooms(n) ? null : "Le nombre de pièces va de 1 à 10, au demi près.";
}

/** Première incohérence trouvée, ou null. */
export function propertySanity(p: SanityInput): { field: SanityField; message: string } | null {
  const [min, max, label] = PRICE_BOUNDS[p.tx] ?? PRICE_BOUNDS.vente;
  if (p.price > 0 && (p.price < min || p.price > max))
    return { field: "price", message: `Vérifiez le ${label} : entre ${formatNumber(min)} et ${formatNumber(max)} CHF.` };
  if (p.area > 0 && (p.area < 5 || p.area > 50_000))
    return { field: "area", message: "Vérifiez la surface : entre 5 et 50'000 m²." };
  if (p.bedrooms > 50 || p.bathrooms > 30)
    return { field: "rooms", message: "Vérifiez le nombre de chambres et de salles d'eau." };
  if (p.bedrooms > 0 && p.area > 0 && p.area / p.bedrooms < 4)
    return { field: "rooms", message: "La surface semble trop petite pour ce nombre de chambres." };
  const rooms = roomsError(p.rooms);
  if (rooms) return { field: "rooms", message: `Vérifiez les pièces : ${rooms.charAt(0).toLowerCase()}${rooms.slice(1)}` };
  const npa = npaError(p.postalCode);
  if (npa) return { field: "npa", message: `Vérifiez le NPA : ${npa.charAt(0).toLowerCase()}${npa.slice(1)}` };
  if (p.floor != null && !isValidFloor(p.floor))
    return { field: "floor", message: `Vérifiez l'étage : entre ${FLOOR_MIN} et ${FLOOR_MAX} (0 pour le rez-de-chaussée).` };
  if (p.monthlyCharges != null && (p.monthlyCharges < 0 || p.monthlyCharges > MONTHLY_CHARGES_MAX))
    return { field: "charges", message: `Vérifiez les charges : entre 0 et ${formatNumber(MONTHLY_CHARGES_MAX)} CHF par mois.` };
  return null;
}
