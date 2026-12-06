import "server-only";
import { createAdminClient } from "../supabase/admin";
import { checkAndConsume, currentPeriod, getPlan, refundUsage, type PlanId } from "./entitlements";

/* ── Quota de l'assistant, durable (migration 022) ───────────────────────────
   Compté en base : par membre, et pour toute la plateforme (plafond de
   dépense, EDOME_AI_MONTHLY_LIMIT, 2'000 requêtes par mois par défaut).
   Sans la migration : compteur en mémoire, moins fiable, par membre ET global
   à l'instance. Une panne de la base refuse (on ne dépense pas sans compter). */

const MISSING = ["42883", "42P01", "PGRST202", "PGRST205"];

export type Quota =
  | { allowed: true; used: number; remaining: number; refund: () => Promise<void> }
  | { allowed: false; reason: "membre" | "plateforme" | "indisponible"; limit: number };

export function platformLimit(raw: string | undefined = process.env.EDOME_AI_MONTHLY_LIMIT): number {
  const n = Number(raw);
  return raw !== undefined && raw.trim() !== "" && Number.isInteger(n) && n >= 0 ? n : 2000;
}

export async function consumeAiQuota(key: string, planId: PlanId): Promise<Quota> {
  const limit = getPlan(planId).monthlyQuota;
  const global = platformLimit();
  const period = currentPeriod();
  const admin = createAdminClient();
  if (admin) {
    const { data, error } = await admin.rpc("consume_ai_quota", { p_key: key, p_period: period, p_limit: limit, p_global: global });
    if (!error) {
      const n = Number(data);
      if (n === -1) return { allowed: false, reason: "membre", limit };
      if (n === -2) return { allowed: false, reason: "plateforme", limit };
      return {
        allowed: true, used: n, remaining: Math.max(0, limit - n),
        refund: async () => { await admin.rpc("refund_ai_quota", { p_key: key, p_period: period }); },
      };
    }
    if (!MISSING.includes(error.code ?? "")) return { allowed: false, reason: "indisponible", limit };
  }
  const all = checkAndConsume("plateforme", global);
  if (!all.allowed) return { allowed: false, reason: "plateforme", limit };
  const mine = checkAndConsume(key, limit);
  if (!mine.allowed) { refundUsage("plateforme"); return { allowed: false, reason: "membre", limit }; }
  return { allowed: true, used: mine.used, remaining: mine.remaining, refund: async () => { refundUsage(key); refundUsage("plateforme"); } };
}
