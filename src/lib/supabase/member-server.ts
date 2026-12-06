import "server-only";
import { cache } from "react";
import { createClient } from "./server";

/** La fiche publique d'un membre : uniquement les champs publics du profil. */
export interface PublicMember {
  id: string; firstName: string; lastName: string; name: string;
  avatar: string | null; city: string | null; bio: string | null; createdAt: string;
}

export const getPublicMember = cache(async (id: string): Promise<PublicMember | null> => {
  const supabase = await createClient();
  if (!supabase) return null;
  const { data } = await supabase.from("profiles").select("id, first_name, last_name, avatar, city, bio, created_at").eq("id", id).maybeSingle();
  if (!data) return null;
  return {
    id: data.id, firstName: data.first_name, lastName: data.last_name,
    name: `${data.first_name} ${data.last_name}`.trim() || "Membre",
    avatar: data.avatar, city: data.city, bio: data.bio, createdAt: data.created_at,
  };
});
