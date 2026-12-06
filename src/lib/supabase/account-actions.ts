"use server";

import { createClient as createPlainClient, type SupabaseClient, type User } from "@supabase/supabase-js";
import { createClient } from "./server";
import { createAdminClient } from "./admin";
import { isAdminUser } from "./admin-guard";
import { getSupabaseAnonKey, getSupabaseUrl } from "./config";
import { allowAction } from "../action-rate-limit";
import { DELETION_WORD, planDeletion, type DeletionPlan } from "../account-deletion";

/* ── MON COMPTE : mot de passe, suppression ──────────────────────────────────
   Les deux redemandent le mot de passe actuel : une session laissée ouverte
   ne suffit pas pour prendre ou détruire un compte. La règle de suppression
   est dans `lib/account-deletion.ts`. */

type Ok = { ok: true } | { ok: false; error: string };
const MISSING = ["42P01", "PGRST205", "42703", "PGRST200", "PGRST204"];

async function me(): Promise<User | null> {
  const supabase = await createClient();
  if (!supabase) return null;
  return (await supabase.auth.getUser()).data.user;
}

/** Vérifie le mot de passe sans toucher à la session en cours. */
async function passwordOk(email: string, password: string): Promise<boolean> {
  const url = getSupabaseUrl();
  const key = getSupabaseAnonKey();
  if (!url || !key || !password) return false;
  const probe = createPlainClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
  const { error } = await probe.auth.signInWithPassword({ email, password });
  if (!error) await probe.auth.signOut({ scope: "local" });
  return !error;
}

export async function changeMyPassword(current: string, next: string): Promise<Ok> {
  const user = await me();
  if (!user?.email) return { ok: false, error: "Reconnectez-vous." };
  if (typeof next !== "string" || next.length < 8 || next.length > 72) return { ok: false, error: "Le nouveau mot de passe doit avoir entre 8 et 72 caractères." };
  if (!(await allowAction("mot-de-passe", 10, 3600000))) return { ok: false, error: "Trop d'essais. Réessayez dans une heure." };
  if (!(await passwordOk(user.email, current))) return { ok: false, error: "Le mot de passe actuel n'est pas le bon." };
  const supabase = await createClient();
  const { error } = await supabase!.auth.updateUser({ password: next });
  if (error) return { ok: false, error: /different/i.test(error.message) ? "Choisissez un mot de passe différent de l'actuel." : "Le changement a échoué. Réessayez." };
  return { ok: true };
}

/** Un compte de lignes ; table absente (migration non appliquée) = 0. Toute
    autre erreur est levée : on ne supprime jamais dans le doute. */
async function count(q: PromiseLike<{ count: number | null; error: { code?: string; message: string } | null }>): Promise<number> {
  const { count: c, error } = await q;
  if (error) {
    if (MISSING.includes(error.code ?? "")) return 0;
    throw new Error(error.message || "lecture impossible");
  }
  return c ?? 0;
}

async function factsFor(admin: SupabaseClient, user: User) {
  const id = user.id;
  const head = { count: "exact" as const, head: true };
  const [openSettlements, settledDeals, openInvoices, openApportLeads, payouts] = await Promise.all([
    count(admin.from("settlements").select("id", head).or(`payer_id.eq.${id},payee_id.eq.${id}`).neq("status", "confirmed")),
    count(admin.from("settlements").select("id", head).or(`payer_id.eq.${id},payee_id.eq.${id}`).eq("status", "confirmed")),
    count(admin.from("edome_invoices").select("id", head).eq("payer_id", id).eq("status", "emise")),
    count(admin.from("inquiries").select("id", head).eq("seller_id", id).not("apporteur_id", "is", null).not("status", "in", "(fermee,conclue)")),
    count(admin.from("pool_payouts").select("id", head).eq("user_id", id)),
  ]);
  return { isAdmin: isAdminUser(user), openSettlements, settledDeals, openInvoices, openApportLeads, payouts };
}

/** Ce qui se passera si je supprime mon compte (affiché avant de confirmer). */
export async function myDeletionPlan(): Promise<{ ok: true; plan: DeletionPlan } | { ok: false; error: string }> {
  const user = await me();
  const admin = createAdminClient();
  if (!user || !admin) return { ok: false, error: "Reconnectez-vous." };
  try {
    return { ok: true, plan: planDeletion(await factsFor(admin, user)) };
  } catch {
    return { ok: false, error: "Vérification impossible. Réessayez dans un instant." };
  }
}

/** Tous les fichiers du dossier `<id>/` d'un bucket. */
async function emptyFolder(admin: SupabaseClient, bucket: string, id: string): Promise<void> {
  for (let i = 0; i < 50; i++) {
    const { data, error } = await admin.storage.from(bucket).list(id, { limit: 100 });
    if (error || !data || data.length === 0) return;
    const { error: rmErr } = await admin.storage.from(bucket).remove(data.map((f) => `${id}/${f.name}`));
    if (rmErr) throw new Error("fichiers");
  }
}

export async function deleteMyAccount(input: { password: string; word: string }): Promise<Ok> {
  const user = await me();
  const admin = createAdminClient();
  if (!user?.email || !admin) return { ok: false, error: "Reconnectez-vous." };
  if (String(input?.word ?? "").trim().toUpperCase() !== DELETION_WORD) return { ok: false, error: `Écrivez ${DELETION_WORD} pour confirmer.` };
  if (!(await allowAction("supprimer-compte", 10, 3600000))) return { ok: false, error: "Trop d'essais. Réessayez dans une heure." };
  if (!(await passwordOk(user.email, String(input?.password ?? "")))) return { ok: false, error: "Le mot de passe n'est pas le bon." };

  const id = user.id;
  const must = async (q: PromiseLike<{ error: { code?: string; message: string } | null }>) => {
    const { error } = await q;
    if (error && !MISSING.includes(error.code ?? "")) throw new Error(error.message);
  };
  try {
    const plan = planDeletion(await factsFor(admin, user));
    if (plan.mode === "bloque") return { ok: false, error: plan.reasons.map((r) => r.text).join(" ") };

    /* Les demandes que J'AI envoyées restent au propriétaire, sans mes
       coordonnées ni mon message. Les demandes de déménagement partent. */
    await must(admin.from("inquiries").update({ sender_name: "Ancien membre", sender_email: "supprime@exemple.invalid", sender_phone: null, message: "" }).eq("sender_id", id));
    await must(admin.from("move_requests").delete().eq("requester_id", id));
    await must(admin.from("ai_usage").delete().eq("key", `user:${id}`));

    if (plan.mode === "anonymiser") {
      /* Les biens liés à une vente par apporteur prouvent la commission réglée :
         on les vide de leur contenu au lieu de les supprimer. Les autres partent. */
      const { data: proofs, error: proofErr } = await admin.from("inquiries").select("property_id").eq("seller_id", id).eq("status", "conclue").limit(1000);
      if (proofErr) throw new Error(proofErr.message);
      const { data: mine, error: mineErr } = await admin.from("properties").select("id").eq("host_id", id).limit(1000);
      if (mineErr) throw new Error(mineErr.message);
      const keep = new Set((proofs ?? []).map((p) => p.property_id as string));
      const { data: intros, error: introErr } = await admin.from("introductions").select("property_id").eq("seller_id", id).eq("status", "acceptee").limit(1000);
      if (introErr && !MISSING.includes(introErr.code ?? "")) throw new Error(introErr.message);
      for (const i of intros ?? []) if (i.property_id) keep.add(i.property_id as string);
      for (const { id: pid } of mine ?? []) {
        if (keep.has(pid as string)) {
          await must(admin.from("properties").update({ title: "Bien d'un ancien membre", description: "", address: null, lat: null, lng: null, images: [], videos: [], sold_to: id }).eq("id", pid));
          await must(admin.from("properties").update({ listing_status: "vendu" }).eq("id", pid));
        } else await must(admin.from("properties").delete().eq("id", pid));
      }
      for (const t of ["payout_profiles", "dossier_shares", "dossier_documents", "rental_dossiers", "favorites", "saved_searches"]) {
        await must(admin.from(t).delete().eq("user_id", id));
      }
      await must(admin.from("searches").delete().eq("author_id", id));
      await must(admin.from("agencies").delete().eq("owner_id", id));
      for (const t of ["inquiry_messages", "link_messages"]) await must(admin.from(t).delete().eq("sender_id", id));
      await must(admin.from("profiles").update({ first_name: "Ancien", last_name: "membre", avatar: null, city: null, bio: null, trades: [], interests: [], languages: [], roles: ["particulier"], active_role: "particulier" }).eq("id", id));
    }
    for (const b of ["property-images", "property-videos", "dossiers"]) await emptyFolder(admin, b, id);

    if (plan.mode === "supprimer") {
      const { error } = await admin.auth.admin.deleteUser(id);
      if (error) throw new Error(error.message);
    } else {
      const blank = Object.fromEntries(Object.keys(user.user_metadata ?? {}).map((k) => [k, null]));
      const { error } = await admin.auth.admin.updateUserById(id, {
        email: `supprime-${id}@exemple.invalid`,
        email_confirm: true,
        password: `${crypto.randomUUID()}${crypto.randomUUID()}`.slice(0, 72),
        user_metadata: { ...blank, email_notifications: false },
        ban_duration: "876000h",
      });
      if (error) throw new Error(error.message);
    }
  } catch (e) {
    console.error("[compte] suppression interrompue", e instanceof Error ? e.message : "");
    return { ok: false, error: "La suppression n'est pas terminée. Réessayez, ou écrivez-nous depuis la page Contact." };
  }
  const supabase = await createClient();
  await supabase?.auth.signOut({ scope: "local" });
  return { ok: true };
}
