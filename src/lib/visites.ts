/* ── CRÉNEAUX DE VISITE — le modèle partagé (fonctions pures, client-safe) ────

   Le vendeur propose jusqu'à 3 créneaux futurs ; l'acheteur connecté en
   accepte un, les autres sont déclinés ; chacun peut annuler. Accepter fait
   passer la demande à « visite » si elle était avant (jamais de retour en
   arrière). Les règles de la base (migration 016) sont reprises ici pour
   l'écran et les tests ; la base reste la seule à faire foi.

   Tout s'affiche en heure de Zurich, au format suisse :
   « mardi 9 décembre, 14 h 30 ». */

import type { DemandeStatus } from "./demandes";

export type SlotStatus = "propose" | "accepte" | "decline" | "annule";

export interface VisitSlot {
  id: string;
  startsAt: string;
  durationMin: number;
  status: SlotStatus;
  createdAt: string;
}

export const SLOT_DURATIONS = [30, 45, 60] as const;
export type SlotDuration = (typeof SLOT_DURATIONS)[number];

/** Créneaux proposés et futurs autorisés en même temps, par demande. */
export const MAX_OPEN_SLOTS = 3;

export const SLOT_STATUS_LABEL: Record<SlotStatus, string> = {
  propose: "Proposé",
  accepte: "Confirmé",
  decline: "Non retenu",
  annule: "Annulé",
};

const TZ = "Europe/Zurich";

function zurichParts(d: Date) {
  const parts = new Intl.DateTimeFormat("fr-CH", {
    timeZone: TZ, weekday: "long", day: "numeric", month: "long", year: "numeric",
    hour: "2-digit", minute: "2-digit", hourCycle: "h23",
  }).formatToParts(d);
  const get = (t: Intl.DateTimeFormatPartTypes) => parts.find((p) => p.type === t)?.value ?? "";
  return { weekday: get("weekday"), day: get("day"), month: get("month"), year: get("year"), hour: get("hour"), minute: get("minute") };
}

/** « 14 h 30 » en heure de Zurich. */
export function formatTimeZurich(iso: string | Date): string {
  const p = zurichParts(new Date(iso));
  return `${Number(p.hour)} h ${p.minute}`;
}

/** « mardi 9 décembre, 14 h 30 » en heure de Zurich. L'année n'est ajoutée
    que si elle diffère de celle de `now` (« … 2027, 9 h 00 »). */
export function formatSlotZurich(iso: string | Date, now: Date = new Date()): string {
  const p = zurichParts(new Date(iso));
  const sameYear = p.year === zurichParts(now).year;
  return `${p.weekday} ${p.day} ${p.month}${sameYear ? "" : ` ${p.year}`}, ${Number(p.hour)} h ${p.minute}`;
}

/** « mardi 9 décembre, 14 h 30 – 15 h 15 » (début et fin, heure de Zurich). */
export function formatSlotRangeZurich(iso: string, durationMin: number, now: Date = new Date()): string {
  const end = new Date(new Date(iso).getTime() + durationMin * 60000);
  return `${formatSlotZurich(iso, now)} – ${formatTimeZurich(end)}`;
}

/** Décalage de Zurich par rapport à UTC à un instant donné, en minutes. */
function zurichOffsetMin(utcMs: number): number {
  const p = new Intl.DateTimeFormat("en-US", {
    timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23",
  }).formatToParts(new Date(utcMs));
  const g = (t: string) => Number(p.find((x) => x.type === t)?.value ?? 0);
  const asUtc = Date.UTC(g("year"), g("month") - 1, g("day"), g("hour"), g("minute"), g("second"));
  return Math.round((asUtc - utcMs) / 60000);
}

/** Date (« 2026-12-09 ») et heure (« 14:30 ») saisies en heure de Zurich →
    instant ISO (UTC). Indépendant du fuseau du serveur. Null si invalide. */
export function zurichLocalToIso(date: string, time: string): string | null {
  const dm = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date);
  const tm = /^(\d{2}):(\d{2})$/.exec(time);
  if (!dm || !tm) return null;
  const [y, mo, d, h, mi] = [Number(dm[1]), Number(dm[2]), Number(dm[3]), Number(tm[1]), Number(tm[2])];
  if (mo < 1 || mo > 12 || d < 1 || d > 31 || h > 23 || mi > 59) return null;
  const wall = Date.UTC(y, mo - 1, d, h, mi);
  /* Deux passes : le décalage dépend de l'instant (heure d'été). */
  let utc = wall - zurichOffsetMin(wall) * 60000;
  utc = wall - zurichOffsetMin(utc) * 60000;
  const check = new Date(wall);
  if (check.getUTCDate() !== d || check.getUTCMonth() !== mo - 1) return null; // 31 février…
  return new Date(utc).toISOString();
}

/** Créneaux encore ouverts : proposés ET futurs. */
export function openSlots<T extends { status: SlotStatus; startsAt: string }>(slots: T[], now: Date = new Date()): T[] {
  return slots.filter((s) => s.status === "propose" && new Date(s.startsAt).getTime() > now.getTime());
}

/** Règle « 3 créneaux futurs au plus » : peut-on ajouter ces créneaux ? */
export function checkNewSlots(
  existing: { status: SlotStatus; startsAt: string }[],
  proposed: { startsAt: string; durationMin: number }[],
  now: Date = new Date(),
): { ok: true } | { ok: false; error: string } {
  if (proposed.length === 0) return { ok: false, error: "Ajoutez au moins un créneau." };
  for (const p of proposed) {
    const t = new Date(p.startsAt).getTime();
    if (!Number.isFinite(t)) return { ok: false, error: "Date ou heure invalide." };
    if (t <= now.getTime()) return { ok: false, error: "Un créneau doit être dans le futur." };
    if (!(SLOT_DURATIONS as readonly number[]).includes(p.durationMin)) return { ok: false, error: "Durée : 30, 45 ou 60 minutes." };
  }
  if (new Set(proposed.map((p) => new Date(p.startsAt).getTime())).size !== proposed.length) {
    return { ok: false, error: "Deux créneaux identiques." };
  }
  const open = openSlots(existing, now).length;
  if (open + proposed.length > MAX_OPEN_SLOTS) {
    const left = Math.max(0, MAX_OPEN_SLOTS - open);
    return {
      ok: false,
      error: left === 0
        ? `Déjà ${MAX_OPEN_SLOTS} créneaux en attente : annulez-en un d'abord.`
        : `${MAX_OPEN_SLOTS} créneaux en attente au plus : vous pouvez encore en proposer ${left}.`,
    };
  }
  return { ok: true };
}

const ORDER: DemandeStatus[] = ["nouvelle", "en-cours", "visite", "offre", "conclue"];

/** Étape de la demande après l'acceptation d'un créneau : « visite » si
    elle était avant, sinon inchangée (une étape plus avancée, ou « perdu »,
    n'est jamais écrasée). Même règle que `accept_visit_slot` (016). */
export function statusAfterVisitAccepted(status: DemandeStatus): DemandeStatus {
  const i = ORDER.indexOf(status);
  return i >= 0 && i < ORDER.indexOf("visite") ? "visite" : status;
}

/* ── iCalendar (RFC 5545) ─────────────────────────────────────────────────── */

const icsDate = (d: Date) => d.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");

/** Échappe un texte iCalendar (antislash, point-virgule, virgule, retours). */
export function icsEscape(s: string): string {
  return s.replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\r?\n/g, "\\n");
}

/** Plie une ligne à 75 octets (UTF-8), suites précédées d'une espace. */
function fold(line: string): string {
  const enc = new TextEncoder();
  if (enc.encode(line).length <= 75) return line;
  const out: string[] = [];
  let cur = "";
  let max = 75;
  for (const ch of line) {
    if (enc.encode(cur + ch).length > max) {
      out.push(cur);
      cur = ch;
      max = 74; // l'espace de continuation compte
    } else cur += ch;
  }
  out.push(cur);
  return out.join("\r\n ");
}

export interface IcsInput {
  uid: string;
  startsAt: string;
  durationMin: number;
  summary: string;
  location?: string;
  description?: string;
  url?: string;
  /** Horodatage du fichier (DTSTAMP). */
  now?: Date;
}

/** Texte iCalendar d'une visite confirmée (heures en UTC, lues par tous les
    agendas dans le fuseau de la personne). Fonction pure. */
export function buildIcs(e: IcsInput): string {
  const start = new Date(e.startsAt);
  const end = new Date(start.getTime() + e.durationMin * 60000);
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//E-Dome//Visites//FR",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    "BEGIN:VEVENT",
    `UID:${e.uid}@e-dome`,
    `DTSTAMP:${icsDate(e.now ?? new Date())}`,
    `DTSTART:${icsDate(start)}`,
    `DTEND:${icsDate(end)}`,
    `SUMMARY:${icsEscape(e.summary)}`,
    ...(e.location ? [`LOCATION:${icsEscape(e.location)}`] : []),
    ...(e.description ? [`DESCRIPTION:${icsEscape(e.description)}`] : []),
    ...(e.url ? [`URL:${e.url}`] : []),
    "STATUS:CONFIRMED",
    "END:VEVENT",
    "END:VCALENDAR",
  ];
  return lines.map(fold).join("\r\n") + "\r\n";
}
