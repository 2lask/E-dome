import { z } from "zod";
import { DEFAULT_FILTERS, parseExplorerParams, serializeExplorerParams, type ExplorerFilters } from "./explorer-params";
import { formatNumber } from "./format";
import { roomsNumber } from "./swiss-listing";
import type { PropertyType } from "./types";

/* ── Favoris et alertes de recherche — fonctions pures (migration 015) ──────
   Testées : tests/data/alerts.test.ts. Aucun accès réseau ici.

   Une alerte = un jeu de filtres de l'Explorer (src/lib/explorer-params.ts),
   NORMALISÉ : on garde ce qui restreint la recherche (texte, transaction,
   type, budget, chambres, pièces, commission, ville, zone) ; le tri, la page et
   « inclure les vendus » n'ont pas de sens pour être prévenu d'un NOUVEAU
   bien disponible. Les paramètres passent par le même parseur que l'URL :
   une valeur inconnue est ignorée, jamais stockée. */

export const ALERT_MAX = 10;
export const ALERT_LABEL_MAX = 80;

export const ALERT_FREQUENCIES = ["instantanee", "quotidienne"] as const;
export type AlertFrequency = (typeof ALERT_FREQUENCIES)[number];
export const FREQUENCY_LABEL: Record<AlertFrequency, string> = {
  instantanee: "Dès que possible",
  quotidienne: "Un e-mail par jour au plus",
};

/** Paramètres stockés (`saved_searches.params`) : chaînes canoniques. */
export type AlertParams = Record<string, string>;

type RawParams = URLSearchParams | Record<string, string | string[] | undefined>;

/** Filtres de l'Explorer (ou paramètres d'URL) → paramètres d'alerte canoniques. */
export function normalizeAlertParams(input: Partial<ExplorerFilters> | RawParams): AlertParams {
  const f: ExplorerFilters =
    input instanceof URLSearchParams || !isFilters(input)
      ? parseExplorerParams(input as RawParams)
      : parseExplorerParams(new URLSearchParams(serializeExplorerParams({ ...DEFAULT_FILTERS, ...input })));
  const qs = serializeExplorerParams({ ...f, tri: "recents", page: 1, tous: false });
  return Object.fromEntries(new URLSearchParams(qs));
}

function isFilters(v: unknown): v is Partial<ExplorerFilters> {
  if (!v || typeof v !== "object") return false;
  /* Un objet de filtres a des nombres ou des booléens ; des paramètres
     d'URL n'ont que des chaînes. */
  return Object.values(v as Record<string, unknown>).some((x) => typeof x === "number" || typeof x === "boolean");
}

/** Paramètres stockés (jsonb, donc non fiables) → filtres de recherche. */
export function alertFilters(params: unknown): ExplorerFilters {
  const raw: Record<string, string> = {};
  if (params && typeof params === "object" && !Array.isArray(params)) {
    for (const [k, v] of Object.entries(params as Record<string, unknown>)) {
      if (typeof v === "string" || typeof v === "number") raw[k] = String(v);
    }
  }
  return { ...parseExplorerParams(raw), tri: "recents", page: 1, tous: false };
}

/** Clé de comparaison : deux alertes identiques ont la même signature. */
export function alertSignature(params: unknown): string {
  return serializeExplorerParams(alertFilters(params));
}

/** La recherche d'une alerte, dans l'Explorer. */
export function alertHref(params: unknown): string {
  const qs = serializeExplorerParams(alertFilters(params));
  return qs ? `/explorer?${qs}` : "/explorer";
}

const TX_PART: Record<Exclude<ExplorerFilters["tx"], "">, string> = {
  vente: "Vente", location: "Location", reprise: "Reprise de bail", courte: "Courte durée",
};
const TYPE_PART: Record<PropertyType, string> = {
  appartement: "Appartement", villa: "Villa", maison: "Maison", chalet: "Chalet", studio: "Studio",
  penthouse: "Attique", terrain: "Terrain", commercial: "Commercial", bureau: "Bureau", riad: "Riad",
};

/** Nom proposé : « Vente · Neuchâtel · ≤ 1'000'000 CHF ». */
export function alertLabel(input: Partial<ExplorerFilters> | AlertParams): string {
  const f = isFilters(input) ? { ...DEFAULT_FILTERS, ...input } : alertFilters(input);
  const parts = [
    f.tx ? TX_PART[f.tx] : "",
    f.type ? TYPE_PART[f.type] : "",
    f.ville,
    f.autour ? `${f.rayon} km autour de ${f.autour}` : "",
    f.q && f.q.toLocaleLowerCase("fr") !== f.ville.toLocaleLowerCase("fr") ? `« ${f.q} »` : "",
    f.pieces ? `${roomsNumber(f.pieces)}+ pièces` : "",
    f.ch ? `${f.ch}+ chambre${f.ch > 1 ? "s" : ""}` : "",
    f.max ? `≤ ${formatNumber(f.max)} CHF` : "",
    f.commission ? "Avec commission" : "",
  ].filter(Boolean);
  const label = parts.length ? parts.join(" · ") : "Tous les biens";
  return label.length > ALERT_LABEL_MAX ? `${label.slice(0, ALERT_LABEL_MAX - 1).trimEnd()}…` : label;
}

/* ── Création d'une alerte : validation du formulaire ─────────────────────── */

export const alertInputSchema = z.object({
  label: z
    .string()
    .transform((s) => s.replace(/[\u0000-\u001f\u007f]/g, " ").replace(/\s+/g, " ").trim())
    .pipe(z.string().min(1, "Donnez un nom à l'alerte.").max(ALERT_LABEL_MAX, `${ALERT_LABEL_MAX} caractères au plus.`)),
  frequency: z.enum(ALERT_FREQUENCIES, { message: "Choisissez une fréquence." }),
});
export type AlertInput = z.infer<typeof alertInputSchema>;

/* ── « Nouveaux biens depuis » ────────────────────────────────────────────── */

export interface AlertMarks {
  created_at: string;
  last_seen_at?: string | null;
  last_notified_at?: string | null;
}

/** Repère du compteur dans l'application : dernière visite, sinon création. */
export function seenBaseline(a: AlertMarks): string {
  return a.last_seen_at || a.created_at;
}

/** Repère de l'e-mail : dernier envoi, sinon création de l'alerte. */
export function notifyBaseline(a: AlertMarks): string {
  return a.last_notified_at || a.created_at;
}

const time = (s: string | null | undefined) => {
  const t = s ? Date.parse(s) : NaN;
  return Number.isFinite(t) ? t : NaN;
};

/** Les biens publiés STRICTEMENT après le repère (date invalide : aucun). */
export function newSince<T extends { createdAt: string }>(items: readonly T[], since: string | null | undefined): T[] {
  const s = time(since);
  if (!Number.isFinite(s)) return [];
  return items.filter((i) => time(i.createdAt) > s);
}

/** Une alerte est-elle à traiter par ce passage du cron ?
    · instantanée : à chaque passage ;
    · quotidienne : pas plus d'un e-mail toutes les 20 heures (le cron
      quotidien peut glisser de quelques minutes d'un jour à l'autre). */
export function isAlertDue(a: AlertMarks & { frequency: string; active: boolean }, now: number): boolean {
  if (!a.active) return false;
  if (a.frequency === "instantanee") return true;
  const last = time(a.last_notified_at);
  return !Number.isFinite(last) || now - last >= 20 * 60 * 60 * 1000;
}
