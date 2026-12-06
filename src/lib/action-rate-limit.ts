import "server-only";
import { headers } from "next/headers";
import { createAdminClient } from "./supabase/admin";
import { ipFingerprint, isFingerprintStorable } from "./leads/rate-limit";

/* ── Limite de débit des actions publiques (anonymes ou coûteuses) ───────────
   Même principe que la liste d'attente (`lib/leads/rate-limit.ts`) : une
   empreinte HMAC salée de l'adresse IP (jamais l'adresse), comptée en base
   dans `lead_submissions`, préfixée par le nom de l'action pour que chaque
   limite soit indépendante. Sans sel (LEAD_IP_SALT) : compteur en mémoire de
   l'instance, moins fiable mais jamais bloquant.
   Une panne du stockage laisse passer (journalisée) : on préfère une demande
   de trop à un acheteur bloqué. */

const memory = new Map<string, number[]>();

function inMemory(key: string, max: number, windowMs: number): boolean {
  const now = Date.now();
  if (memory.size > 5000) memory.clear();
  const times = (memory.get(key) ?? []).filter((t) => now - t < windowMs);
  if (times.length >= max) { memory.set(key, times); return false; }
  times.push(now);
  memory.set(key, times);
  return true;
}

/** Limite légère, en mémoire seulement : pour les appels très fréquents (suivi
    des vues), où une écriture en base par appel coûterait plus que l'abus. */
export function allowBurst(scope: string, h: Headers, max: number, windowMs: number): boolean {
  return inMemory(`${scope}:${ipFingerprint(h)}`, max, windowMs);
}

/** `false` si l'appelant a dépassé `max` actions `scope` sur la fenêtre. */
export async function allowAction(scope: string, max: number, windowMs: number): Promise<boolean> {
  const h = await headers();
  const key = `${scope}:${ipFingerprint(h)}`;
  if (!isFingerprintStorable()) return inMemory(key, max, windowMs);
  const admin = createAdminClient();
  if (!admin) return inMemory(key, max, windowMs);
  try {
    const since = new Date(Date.now() - windowMs).toISOString();
    const { count, error } = await admin
      .from("lead_submissions")
      .select("id", { count: "exact", head: true })
      .eq("ip_hash", key)
      .gte("created_at", since);
    if (error) return inMemory(key, max, windowMs);
    if ((count ?? 0) >= max) return false;
    await admin.from("lead_submissions").insert({ ip_hash: key });
    return true;
  } catch (e) {
    console.error(`[limite] ${scope} indisponible, action acceptée`, e);
    return true;
  }
}

/** Adresse e-mail normalisée pour un quota : minuscules, sans « +étiquette ». */
export function quotaEmail(email: string): string {
  const [local, domain] = email.trim().toLowerCase().split("@");
  return domain ? `${local.split("+")[0]}@${domain}` : email.trim().toLowerCase();
}
