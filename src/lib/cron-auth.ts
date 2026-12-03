import { timingSafeEqual } from "node:crypto";

/* ── Le point d'entrée des tâches planifiées (/api/cron/…) — fonction pure ──
   Testée : tests/data/alerts.test.ts. Module serveur (node:crypto) : ne pas
   l'importer depuis un composant client. */

/** Le secret reçu (en-tête `Authorization: Bearer …`, celui qu'envoie Vercel
    Cron, ou `x-cron-secret`) correspond-il à CRON_SECRET ? Refus si le
    secret n'est pas configuré ou trop court (moins de 16 caractères).
    Comparaison à temps constant. */
export function isCronAuthorized(
  headers: { authorization?: string | null; cronSecret?: string | null },
  secret: string | undefined | null,
): boolean {
  if (!secret || secret.length < 16) return false;
  const bearer = headers.authorization?.match(/^Bearer\s+(.+)$/i)?.[1]?.trim();
  const given = bearer || headers.cronSecret?.trim() || "";
  if (!given) return false;
  const a = Buffer.from(given);
  const b = Buffer.from(secret);
  return a.length === b.length && timingSafeEqual(a, b);
}
