"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "./server";
import { getPublicPropertiesByIds } from "./property-actions";
import type { MyProperty } from "../my-property";

/* ── Actions serveur : FAVORIS (migration 015) ───────────────────────────────
   Écriture sous la session du membre (RLS « chacun les siens ») ; le
   déclencheur `guard_favorite` vérifie que le bien existe et recopie son
   titre. Sans la migration 015 : `ready: false`, le cœur dit « bientôt
   disponible » et la page /favoris l'explique, sans plantage. */

type Ok = { ok: true } | { ok: false; error: string; needLogin?: true; unavailable?: true };

const MISSING = ["42P01", "PGRST205", "42703", "PGRST200", "PGRST204"];
const missing = (e: { code?: string } | null) => !!e && MISSING.includes(e.code ?? "");
const isUuid = (s: unknown): s is string =>
  typeof s === "string" && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(s);

/* La table existe-t-elle ? Réponse gardée une minute (une requête légère par
   minute, pas une par page). Lecture normale : une table absente renvoie
   une erreur, une table présente renvoie au pire une liste vide (RLS). */
let readyCache: { value: boolean; until: number } | null = null;

export async function favoritesReady(): Promise<boolean> {
  if (readyCache && Date.now() < readyCache.until) return readyCache.value;
  const supabase = await createClient();
  if (!supabase) return false;
  const { error } = await supabase.from("favorites").select("property_id").limit(1);
  const value = !error;
  readyCache = { value, until: Date.now() + 60_000 };
  return value;
}

export type FavoriteState = { ready: boolean; signedIn: boolean; ids: string[] };

/** Ce qu'il faut aux cœurs d'une page : la table existe-t-elle, la personne
    est-elle connectée, et quels biens a-t-elle déjà enregistrés. */
export async function myFavoriteState(): Promise<FavoriteState> {
  const supabase = await createClient();
  if (!supabase) return { ready: false, signedIn: false, ids: [] };
  const [{ data: { user } }, ready] = await Promise.all([supabase.auth.getUser(), favoritesReady()]);
  if (!user || !ready) return { ready, signedIn: !!user, ids: [] };
  const { data, error } = await supabase.from("favorites").select("property_id").eq("user_id", user.id).limit(500);
  if (error) {
    if (missing(error)) readyCache = { value: false, until: Date.now() + 60_000 };
    return { ready: !missing(error), signedIn: true, ids: [] };
  }
  return { ready: true, signedIn: true, ids: (data ?? []).map((r) => r.property_id as string) };
}

/** Ajoute (`on`) ou retire un favori. Idempotent. */
export async function setFavorite(propertyId: string, on: boolean): Promise<Ok> {
  if (!isUuid(propertyId)) return { ok: false, error: "Bien introuvable." };
  const supabase = await createClient();
  if (!supabase) return { ok: false, error: "Les favoris sont indisponibles pour le moment.", unavailable: true };
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "Connectez-vous pour enregistrer ce bien.", needLogin: true };

  const id = propertyId.toLowerCase();
  const { error } = on
    ? await supabase.from("favorites").upsert({ user_id: user.id, property_id: id }, { onConflict: "user_id,property_id", ignoreDuplicates: true })
    : await supabase.from("favorites").delete().eq("user_id", user.id).eq("property_id", id);
  if (error) {
    if (missing(error)) {
      readyCache = { value: false, until: Date.now() + 60_000 };
      return { ok: false, error: "Les favoris arrivent bientôt.", unavailable: true };
    }
    if (/introuvable/.test(error.message ?? "")) return { ok: false, error: "Ce bien n'existe plus." };
    if (/limite/.test(error.message ?? "")) return { ok: false, error: "Vous avez atteint 500 favoris : retirez-en quelques-uns." };
    return { ok: false, error: "L'enregistrement n'a pas abouti. Réessayez." };
  }
  revalidatePath("/favoris");
  return { ok: true };
}

export type FavoriteStatus = "disponible" | "reserve" | "vendu" | "loue" | "retire";

export type FavoriteItem = {
  propertyId: string;
  savedAt: string;
  /** Titre actuel du bien, ou dernier titre connu s'il a été supprimé. */
  title: string;
  property: MyProperty | null;
  status: FavoriteStatus;
};

/** Statut affiché d'un favori : supprimé → retiré ; acheteur enregistré →
    vendu (vente) ou loué ; sinon le statut de l'annonce. */
function statusOf(p: MyProperty | null): FavoriteStatus {
  if (!p) return "retire";
  if (p.soldTo) return p.transactionType === "vente" ? "vendu" : "loue";
  return p.listingStatus ?? "disponible";
}

export type FavoriteList = { ready: boolean; signedIn: boolean; failed: boolean; items: FavoriteItem[] };

export async function listMyFavorites(): Promise<FavoriteList> {
  const supabase = await createClient();
  if (!supabase) return { ready: false, signedIn: false, failed: false, items: [] };
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { ready: await favoritesReady(), signedIn: false, failed: false, items: [] };

  const { data, error } = await supabase
    .from("favorites")
    .select("property_id, property_title, created_at")
    .eq("user_id", user.id)
    .order("created_at", { ascending: false })
    .limit(200);
  if (error) {
    if (missing(error)) readyCache = { value: false, until: Date.now() + 60_000 };
    return { ready: !missing(error), signedIn: true, failed: !missing(error), items: [] };
  }
  const rows = (data ?? []) as { property_id: string; property_title: string | null; created_at: string }[];
  const props = await getPublicPropertiesByIds(rows.map((r) => r.property_id));
  if (props === null && rows.length) return { ready: true, signedIn: true, failed: true, items: [] };
  const byId = new Map((props ?? []).map((p) => [p.id, p]));
  return {
    ready: true,
    signedIn: true,
    failed: false,
    items: rows.map((r) => {
      const p = byId.get(r.property_id) ?? null;
      return { propertyId: r.property_id, savedAt: r.created_at, title: p?.title ?? r.property_title ?? "Bien retiré", property: p, status: statusOf(p) };
    }),
  };
}
