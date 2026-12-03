"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "./server";
import { searchPublicProperties } from "./property-actions";
import {
  ALERT_FREQUENCIES, ALERT_MAX, alertFilters, alertHref, alertInputSchema, alertSignature, normalizeAlertParams, seenBaseline,
  type AlertFrequency,
} from "../alerts";

/* ── Actions serveur : ALERTES DE RECHERCHE (migration 015) ──────────────────
   Une alerte = des filtres de l'Explorer normalisés (src/lib/alerts.ts).
   Écriture sous la session du membre (RLS « chacun les siennes ») ; au plus
   10 par compte, contrôlé ici ET par un déclencheur en base. Le nombre de
   nouveaux biens est calculé côté serveur : la même recherche que
   l'Explorer (searchPublicProperties), limitée aux biens publiés après la
   dernière visite. Sans la migration 015 : `ready: false`, sans plantage. */

type Ok<T = object> = ({ ok: true } & T) | { ok: false; error: string; needLogin?: true; unavailable?: true };

const MISSING = ["42P01", "PGRST205", "42703", "PGRST200", "PGRST204"];
const missing = (e: { code?: string } | null) => !!e && MISSING.includes(e.code ?? "");
const isUuid = (s: unknown): s is string =>
  typeof s === "string" && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(s);

const UNAVAILABLE = "Les alertes arrivent bientôt.";
const COLS = "id, label, params, frequency, active, created_at, last_seen_at, last_notified_at";

let readyCache: { value: boolean; until: number } | null = null;
const markMissing = () => { readyCache = { value: false, until: Date.now() + 60_000 }; };

/** La table des alertes existe-t-elle ? (gardé une minute) */
export async function alertsReady(): Promise<boolean> {
  if (readyCache && Date.now() < readyCache.until) return readyCache.value;
  const supabase = await createClient();
  if (!supabase) return false;
  const { error } = await supabase.from("saved_searches").select("id").limit(1);
  readyCache = { value: !error, until: Date.now() + 60_000 };
  return !error;
}

/* Compteur de la navigation, gardé une minute par personne : la coquille le
   lit à chaque page, on ne relance pas dix recherches à chaque clic. */
const countCache = new Map<string, { n: number; until: number }>();
const forgetCount = (userId: string) => countCache.delete(userId);

type Row = {
  id: string;
  label: string;
  params: unknown;
  frequency: string;
  active: boolean;
  created_at: string;
  last_seen_at: string | null;
  last_notified_at: string | null;
};

export type MyAlert = {
  id: string;
  label: string;
  href: string;
  frequency: AlertFrequency;
  active: boolean;
  createdAt: string;
  lastSeenAt: string | null;
  /** Biens publiés depuis la dernière visite ; null si le calcul a échoué. */
  newCount: number | null;
};

async function newCountOf(r: Row): Promise<number | null> {
  const res = await searchPublicProperties(alertFilters(r.params), { createdAfter: seenBaseline(r), countOnly: true });
  return res.failed ? null : res.total;
}

export type AlertList = { ready: boolean; signedIn: boolean; failed: boolean; alerts: MyAlert[] };

export async function listMyAlerts(): Promise<AlertList> {
  const supabase = await createClient();
  if (!supabase) return { ready: false, signedIn: false, failed: false, alerts: [] };
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { ready: await alertsReady(), signedIn: false, failed: false, alerts: [] };
  const { data, error } = await supabase.from("saved_searches").select(COLS).eq("user_id", user.id).order("created_at", { ascending: false }).limit(ALERT_MAX * 2);
  if (error) {
    if (missing(error)) markMissing();
    return { ready: !missing(error), signedIn: true, failed: !missing(error), alerts: [] };
  }
  const rows = (data ?? []) as Row[];
  const counts = await Promise.all(rows.map((r) => (r.active ? newCountOf(r) : Promise.resolve(0))));
  const alerts = rows.map((r, i): MyAlert => ({
    id: r.id,
    label: r.label,
    href: alertHref(r.params),
    frequency: (ALERT_FREQUENCIES as readonly string[]).includes(r.frequency) ? (r.frequency as AlertFrequency) : "quotidienne",
    active: r.active,
    createdAt: r.created_at,
    lastSeenAt: r.last_seen_at,
    newCount: counts[i],
  }));
  countCache.set(user.id, { n: alerts.reduce((s, a) => s + (a.active ? a.newCount ?? 0 : 0), 0), until: Date.now() + 60_000 });
  return { ready: true, signedIn: true, failed: false, alerts };
}

/** Nouveaux biens, toutes alertes actives confondues (pastille de la navigation). */
export async function countNewForMyAlerts(): Promise<number> {
  const supabase = await createClient();
  if (!supabase) return 0;
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return 0;
  const cached = countCache.get(user.id);
  if (cached && Date.now() < cached.until) return cached.n;
  if (!(await alertsReady())) return 0;
  const { data, error } = await supabase.from("saved_searches").select(COLS).eq("user_id", user.id).eq("active", true).limit(ALERT_MAX * 2);
  if (error) {
    if (missing(error)) markMissing();
    return 0;
  }
  const counts = await Promise.all(((data ?? []) as Row[]).map(newCountOf));
  const n = counts.reduce<number>((s, c) => s + (c ?? 0), 0);
  countCache.set(user.id, { n, until: Date.now() + 60_000 });
  return n;
}

/** Crée une alerte pour une recherche de l'Explorer. */
export async function createAlert(input: { params: Record<string, string>; label: string; frequency: string }): Promise<Ok<{ id: string }>> {
  const v = alertInputSchema.safeParse({ label: input.label, frequency: input.frequency });
  if (!v.success) return { ok: false, error: v.error.issues[0]?.message ?? "Vérifiez le formulaire." };
  const raw = input.params && typeof input.params === "object" && !Array.isArray(input.params) ? input.params : {};
  const params = normalizeAlertParams(Object.fromEntries(Object.entries(raw).filter(([, x]) => typeof x === "string")) as Record<string, string>);

  const supabase = await createClient();
  if (!supabase) return { ok: false, error: UNAVAILABLE, unavailable: true };
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "Connectez-vous pour créer une alerte.", needLogin: true };

  const { data: mine, error: readErr } = await supabase.from("saved_searches").select("id, params").eq("user_id", user.id).limit(ALERT_MAX * 2);
  if (readErr) {
    if (missing(readErr)) { markMissing(); return { ok: false, error: UNAVAILABLE, unavailable: true }; }
    return { ok: false, error: "La création n'a pas abouti. Réessayez." };
  }
  const sig = alertSignature(params);
  if ((mine ?? []).some((r) => alertSignature(r.params) === sig)) {
    return { ok: false, error: "Vous avez déjà une alerte pour cette recherche." };
  }
  if ((mine ?? []).length >= ALERT_MAX) {
    return { ok: false, error: `Vous avez déjà ${ALERT_MAX} alertes : supprimez-en une pour en créer une autre.` };
  }

  const { data, error } = await supabase
    .from("saved_searches")
    .insert({ user_id: user.id, label: v.data.label, params, frequency: v.data.frequency })
    .select("id")
    .single();
  if (error || !data) {
    if (missing(error)) { markMissing(); return { ok: false, error: UNAVAILABLE, unavailable: true }; }
    if (error?.code === "23505") return { ok: false, error: "Vous avez déjà une alerte pour cette recherche." };
    if (/limite/.test(error?.message ?? "")) return { ok: false, error: `Vous avez déjà ${ALERT_MAX} alertes : supprimez-en une pour en créer une autre.` };
    return { ok: false, error: "La création n'a pas abouti. Réessayez." };
  }
  forgetCount(user.id);
  revalidatePath("/alertes");
  return { ok: true, id: data.id as string };
}

async function updateMine(id: string, patch: Record<string, unknown>): Promise<Ok> {
  if (!isUuid(id)) return { ok: false, error: "Alerte introuvable." };
  const supabase = await createClient();
  if (!supabase) return { ok: false, error: UNAVAILABLE, unavailable: true };
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "Connectez-vous.", needLogin: true };
  const { data, error } = await supabase.from("saved_searches").update(patch).eq("id", id).eq("user_id", user.id).select("id");
  if (error) {
    if (missing(error)) { markMissing(); return { ok: false, error: UNAVAILABLE, unavailable: true }; }
    return { ok: false, error: "La modification n'a pas abouti. Réessayez." };
  }
  if (!data?.length) return { ok: false, error: "Alerte introuvable." };
  forgetCount(user.id);
  revalidatePath("/alertes");
  return { ok: true };
}

/** Pause (false) ou reprise (true) d'une alerte. */
export async function setAlertActive(id: string, active: boolean): Promise<Ok> {
  return updateMine(id, { active: !!active });
}

export async function setAlertFrequency(id: string, frequency: string): Promise<Ok> {
  if (!(ALERT_FREQUENCIES as readonly string[]).includes(frequency)) return { ok: false, error: "Choisissez une fréquence." };
  return updateMine(id, { frequency });
}

/** « Voir les résultats » : la visite remet le compteur de nouveaux biens à zéro. */
export async function markAlertSeen(id: string): Promise<Ok> {
  const r = await updateMine(id, { last_seen_at: new Date().toISOString() });
  /* La pastille de la navigation vit dans la coquille (layout). */
  if (r.ok) revalidatePath("/", "layout");
  return r;
}

export async function deleteAlert(id: string): Promise<Ok> {
  if (!isUuid(id)) return { ok: false, error: "Alerte introuvable." };
  const supabase = await createClient();
  if (!supabase) return { ok: false, error: UNAVAILABLE, unavailable: true };
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "Connectez-vous.", needLogin: true };
  const { error } = await supabase.from("saved_searches").delete().eq("id", id).eq("user_id", user.id);
  if (error) {
    if (missing(error)) { markMissing(); return { ok: false, error: UNAVAILABLE, unavailable: true }; }
    return { ok: false, error: "La suppression n'a pas abouti. Réessayez." };
  }
  forgetCount(user.id);
  revalidatePath("/alertes");
  revalidatePath("/", "layout");
  return { ok: true };
}
