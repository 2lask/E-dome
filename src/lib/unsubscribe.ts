import { createHmac, timingSafeEqual } from "node:crypto";

/* ── Désabonnement en un clic (RFC 8058) — jetons signés, serveur ───────────
   Un e-mail d'alerte de recherche porte un lien de désabonnement qui marche
   SANS connexion : il désigne l'alerte et porte une signature HMAC-SHA256.
   Clé : EDOME_UNSUBSCRIBE_SECRET si elle existe, sinon une clé dérivée de la
   clé de service Supabase (jamais exposée). Sans clé : pas de lien, l'e-mail
   garde le lien vers /alertes. Testé : tests/data/unsubscribe.test.ts. */

type Env = Record<string, string | undefined>;

function key(env: Env = process.env): Buffer | null {
  const own = env.EDOME_UNSUBSCRIBE_SECRET?.trim();
  if (own && own.length >= 16) return Buffer.from(own);
  const svc = env.SUPABASE_SERVICE_ROLE_KEY?.trim();
  if (svc) return createHmac("sha256", svc).update("edome:unsubscribe:v1").digest();
  return null;
}

/** Jeton d'une alerte (`null` sans clé). */
export function alertToken(alertId: string, env: Env = process.env): string | null {
  const k = key(env);
  if (!k) return null;
  return createHmac("sha256", k).update(`alerte:${alertId}`).digest("base64url").slice(0, 32);
}

export function verifyAlertToken(alertId: string, token: string, env: Env = process.env): boolean {
  const expected = alertToken(alertId, env);
  if (!expected || !token) return false;
  const a = Buffer.from(expected);
  const b = Buffer.from(token);
  return a.length === b.length && timingSafeEqual(a, b);
}
