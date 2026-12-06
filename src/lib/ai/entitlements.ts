/* ─── Formules et quotas de l'assistant ────────────────────────────────────
   Source unique des limites. Le compteur durable est en base (migration 022,
   `quota-server.ts`) ; celui de ce fichier, en mémoire, ne sert que de repli.
   Au lancement, tout le monde a la formule gratuite. */

export type PlanId = "free" | "pro" | "business" | "enterprise";

export interface Plan {
  id: PlanId;
  name: string;
  monthlyQuota: number; // requêtes IA / mois (Infinity = illimité)
  maxToolCalls: number; // profondeur d'orchestration par requête
  features: string[];
}

export const PLANS: Record<PlanId, Plan> = {
  free: { id: "free", name: "Gratuit", monthlyQuota: 20, maxToolCalls: 4, features: ["chat", "estimation", "rendement"] },
  pro: { id: "pro", name: "Pro", monthlyQuota: 500, maxToolCalls: 8, features: ["chat", "estimation", "rendement", "cashflow", "analyse", "rapports"] },
  business: { id: "business", name: "Business", monthlyQuota: 5000, maxToolCalls: 12, features: ["chat", "estimation", "rendement", "cashflow", "analyse", "rapports", "collaboratif"] },
  enterprise: { id: "enterprise", name: "Enterprise", monthlyQuota: Infinity, maxToolCalls: 16, features: ["*"] },
};

export function getPlan(id: string | undefined | null): Plan {
  return PLANS[(id as PlanId) ?? "free"] ?? PLANS.free;
}

// ─── Compteur de repli, en mémoire de l'instance ──────────────────────────

const usageStore = new Map<string, { period: string; count: number }>();

export function currentPeriod(d: Date = new Date()): string {
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
}

const usedBy = (key: string) => {
  const rec = usageStore.get(key);
  return rec && rec.period === currentPeriod() ? rec.count : 0;
};

export function checkAndConsume(key: string, limit: number): { allowed: boolean; used: number; remaining: number } {
  const used = usedBy(key);
  if (used >= limit) return { allowed: false, used, remaining: 0 };
  usageStore.set(key, { period: currentPeriod(), count: used + 1 });
  return { allowed: true, used: used + 1, remaining: Math.max(0, limit - used - 1) };
}

export function refundUsage(key: string): void {
  usageStore.set(key, { period: currentPeriod(), count: Math.max(0, usedBy(key) - 1) });
}
