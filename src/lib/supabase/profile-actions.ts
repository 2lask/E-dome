"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "./server";

/* Action serveur : enregistre le profil PUBLIC de la personne connectée. La
   RLS garantit qu'on n'écrit que sa propre ligne (`auth.uid() = id`).
   Longueurs bornées ; la photo ne peut venir que de SON dossier de notre
   stockage (pas d'image d'un domaine tiers, qui pisterait les visiteurs). */

const ProfileInput = z.object({
  firstName: z.string().trim().min(1, "Indiquez votre prénom.").max(60, "Prénom : 60 caractères au plus."),
  lastName: z.string().trim().max(60, "Nom : 60 caractères au plus."),
  city: z.string().trim().max(80, "Ville : 80 caractères au plus."),
  bio: z.string().trim().max(1000, "Présentation : 1'000 caractères au plus."),
  /** `undefined` : inchangée · `null` : retirée · sinon l'URL envoyée. */
  avatar: z.string().max(500).nullable().optional(),
});

export async function saveMyProfile(raw: z.input<typeof ProfileInput>): Promise<{ ok: true } | { ok: false; error: string }> {
  const parsed = ProfileInput.safeParse(raw);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Formulaire invalide." };
  const v = parsed.data;
  const supabase = await createClient();
  if (!supabase) return { ok: false, error: "Service indisponible." };
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "Reconnectez-vous." };

  if (v.avatar) {
    const mine = `${(process.env.NEXT_PUBLIC_SUPABASE_URL ?? "").replace(/\/+$/, "")}/storage/v1/object/public/property-images/${user.id}/`;
    if (!v.avatar.startsWith(mine) || v.avatar.includes("..")) return { ok: false, error: "Envoyez votre photo depuis cette page." };
  }
  const { data, error } = await supabase
    .from("profiles")
    .update({
      first_name: v.firstName,
      last_name: v.lastName,
      city: v.city || null,
      bio: v.bio || null,
      ...(v.avatar !== undefined ? { avatar: v.avatar } : {}),
      updated_at: new Date().toISOString(),
    })
    .eq("id", user.id)
    .select("id")
    .maybeSingle();
  if (error || !data) return { ok: false, error: "L'enregistrement a échoué. Réessayez." };
  revalidatePath("/", "layout"); // nom et photo du menu du compte
  return { ok: true };
}
