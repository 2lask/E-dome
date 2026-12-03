import { RADIUS_OPTIONS, type RadiusKm } from "./geo";
import { parseRooms } from "./swiss-listing";
import type { PropertyType } from "./types";

/* ── Les filtres de l'Explorer, dans l'adresse ───────────────────────────────

   L'URL est la source de vérité : une recherche se partage, se recharge et
   revient avec le bouton « Précédent ». Ce module, pur, traduit les
   `searchParams` de /explorer en filtres typés (et l'inverse). Toute valeur
   inconnue ou absurde est ignorée plutôt que de casser la page.
   Testé : tests/data/swiss-listing.test.ts.

   Schéma (tout est facultatif ; la valeur par défaut est omise de l'URL) :
     q          texte libre : localité, titre (ou NPA), 120 caractères max
     tx         vente | location | reprise | courte
     type       appartement | maison | villa | … (PropertyType)
     max        budget maximal en CHF (prix de vente ou loyer net)
     ch         chambres minimum (1 à 10)
     pieces     pièces minimum (1 à 10, au demi près : 3.5) — migration 013
     commission 1 : seulement les biens avec une commission d'apport
                (l'ancien `prime=1` est accepté)
     ville      une localité exacte (puces de villes)
     tri        recents (défaut) | prix-asc | prix-desc
     statut     tous : inclure les biens réservés, vendus ou loués
     autour     une localité ou un NPA (« 2000 », « Lausanne »), 80 max :
                géocodé côté serveur (geo.admin.ch) — migration 017
     rayon      5 | 10 | 20 km autour de `autour` (défaut 10, omis) ;
                ignoré sans `autour`
     page       numéro de page (24 biens par page) */

export const EXPLORER_PAGE_SIZE = 24;
export const EXPLORER_MAX_PAGE = 500;

export type ExplorerTx = "" | "vente" | "location" | "reprise" | "courte";
export type ExplorerSort = "recents" | "prix-asc" | "prix-desc";

export interface ExplorerFilters {
  q: string;
  tx: ExplorerTx;
  type: PropertyType | "";
  /** Budget maximal en CHF ; 0 = sans limite. */
  max: number;
  /** Chambres minimum ; 0 = indifférent. */
  ch: number;
  /** Pièces minimum ; 0 = indifférent. */
  pieces: number;
  commission: boolean;
  ville: string;
  tri: ExplorerSort;
  /** true : inclure les biens réservés, vendus ou loués. */
  tous: boolean;
  /** Recherche par zone : localité ou NPA ; "" = pas de zone. */
  autour: string;
  /** Rayon autour de `autour`, en km. */
  rayon: RadiusKm;
  page: number;
}

export const DEFAULT_FILTERS: ExplorerFilters = {
  q: "", tx: "", type: "", max: 0, ch: 0, pieces: 0, commission: false, ville: "", tri: "recents", tous: false, autour: "", rayon: 10, page: 1,
};

/** Rayon par défaut de la recherche par zone, en km. */
export const DEFAULT_RADIUS: RadiusKm = 10;

const TX_VALUES: readonly ExplorerTx[] = ["vente", "location", "reprise", "courte"];
const SORTS: readonly ExplorerSort[] = ["recents", "prix-asc", "prix-desc"];
const TYPES: readonly PropertyType[] = [
  "appartement", "villa", "maison", "chalet", "studio", "penthouse", "terrain", "commercial", "bureau", "riad",
];

type RawParams = URLSearchParams | Record<string, string | string[] | undefined>;

function read(raw: RawParams, key: string): string {
  const v = raw instanceof URLSearchParams ? raw.get(key) : raw[key];
  const s = Array.isArray(v) ? v[0] : v;
  return typeof s === "string" ? s : "";
}

/** Texte nettoyé : espaces resserrés, caractères de contrôle retirés, 120 max. */
function cleanText(s: string): string {
  return s.replace(/[\u0000-\u001f\u007f]/g, " ").replace(/\s+/g, " ").trim().slice(0, 120);
}

function intIn(s: string, min: number, max: number): number {
  if (!/^\d{1,12}$/.test(s.trim())) return 0;
  const n = Number(s.trim());
  return n >= min && n <= max ? n : 0;
}

/** « 5 », « 10 », « 20 » → rayon ; toute autre valeur → 10 km. */
export function parseRadius(s: string): RadiusKm {
  const n = Number(s.trim());
  return (RADIUS_OPTIONS as readonly number[]).includes(n) ? (n as RadiusKm) : DEFAULT_RADIUS;
}

/** Les `searchParams` de /explorer → des filtres valides. */
export function parseExplorerParams(raw: RawParams): ExplorerFilters {
  const tx = read(raw, "tx") as ExplorerTx;
  const type = read(raw, "type") as PropertyType;
  const tri = read(raw, "tri") as ExplorerSort;
  const commission = read(raw, "commission") === "1" || read(raw, "prime") === "1";
  /* Budget : « 1'000'000 », « 1 000 000 » ou « 1000000 ». */
  const max = intIn(read(raw, "max").replace(/['’\s]/g, ""), 1, 1_000_000_000);
  return {
    q: cleanText(read(raw, "q")),
    tx: TX_VALUES.includes(tx) ? tx : "",
    type: TYPES.includes(type) ? type : "",
    max,
    ch: intIn(read(raw, "ch"), 1, 10),
    pieces: parseRooms(read(raw, "pieces")) ?? 0,
    commission,
    ville: cleanText(read(raw, "ville")).slice(0, 80),
    tri: SORTS.includes(tri) ? tri : "recents",
    tous: read(raw, "statut") === "tous",
    autour: cleanText(read(raw, "autour")).slice(0, 80),
    rayon: parseRadius(read(raw, "rayon")),
    page: Math.max(1, intIn(read(raw, "page"), 1, EXPLORER_MAX_PAGE)),
  };
}

/** Filtres → chaîne de requête canonique (ordre fixe, défauts omis, sans « ? »). */
export function serializeExplorerParams(f: Partial<ExplorerFilters>): string {
  const p = new URLSearchParams();
  const q = cleanText(f.q ?? "");
  if (q) p.set("q", q);
  if (f.tx) p.set("tx", f.tx);
  if (f.type) p.set("type", f.type);
  if (f.max && f.max > 0) p.set("max", String(Math.round(f.max)));
  if (f.ch && f.ch > 0) p.set("ch", String(f.ch));
  if (f.pieces && f.pieces > 0) p.set("pieces", String(f.pieces));
  if (f.commission) p.set("commission", "1");
  if (f.ville) p.set("ville", f.ville);
  if (f.tri && f.tri !== "recents") p.set("tri", f.tri);
  if (f.tous) p.set("statut", "tous");
  const autour = cleanText(f.autour ?? "").slice(0, 80);
  if (autour) {
    p.set("autour", autour);
    if (f.rayon && f.rayon !== DEFAULT_RADIUS && (RADIUS_OPTIONS as readonly number[]).includes(f.rayon)) p.set("rayon", String(f.rayon));
  }
  if (f.page && f.page > 1) p.set("page", String(f.page));
  return p.toString();
}

/** Le chemin complet d'une recherche. */
export function explorerHref(f: Partial<ExplorerFilters>): string {
  const qs = serializeExplorerParams(f);
  return qs ? `/explorer?${qs}` : "/explorer";
}

/** Nombre de filtres secondaires actifs (pastille du bouton « Filtres » sur mobile). */
export function countSecondaryFilters(f: ExplorerFilters): number {
  return (f.type ? 1 : 0) + (f.max ? 1 : 0) + (f.ch ? 1 : 0) + (f.pieces ? 1 : 0) + (f.commission ? 1 : 0) + (f.tous ? 1 : 0);
}

/** Vrai si au moins un filtre restreint la recherche (le tri et la page n'en sont pas). */
export function hasActiveFilter(f: ExplorerFilters): boolean {
  return !!(f.q || f.tx || f.ville || f.autour || countSecondaryFilters(f));
}

/** Le texte libre en motif `ilike` insensible aux accents, sans caractère
    spécial PostgREST. Les voyelles et le « c » deviennent `_` (un caractère
    quelconque) : « neuchatel » trouve « Neuchâtel ». En dessous de 3
    caractères, le motif reste littéral, pour ne pas tout faire correspondre.
    Renvoie null si rien d'utile ne reste. */
export function textPattern(q: string): string | null {
  /* L'apostrophe (« L'Abbaye ») devient elle aussi un joker. */
  const safe = q.replace(/[,()*%_\\:".;]/g, " ").replace(/\s+/g, " ").trim().toLowerCase().replace(/['’]/g, "_");
  if (!safe.replace(/[_ ]/g, "")) return null;
  if (safe.length < 3) return `*${safe}*`;
  const folded = [...safe]
    .map((ch) => {
      const base = ch.normalize("NFD").replace(/[̀-ͯ]/g, "");
      return /^[aeiouyc]$/.test(base) ? "_" : ch;
    })
    .join("");
  return `*${folded}*`;
}
