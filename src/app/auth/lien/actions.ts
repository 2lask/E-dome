"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { parseEmailLink } from "@/lib/auth-intent";

export type LinkState = "attente" | "expire" | "autre-adresse";

/** Échange le jeton de l'e-mail contre une session, sur l'appareil qui clique. */
export async function openEmailLink(_prev: LinkState, form: FormData): Promise<LinkState> {
  const link = parseEmailLink({ token_hash: form.get("token_hash"), type: form.get("type"), next: form.get("next") });
  const supabase = link ? await createClient() : null;
  if (!link || !supabase) return "expire";
  const { data, error } = await supabase.auth.verifyOtp({ token_hash: link.tokenHash, type: link.type });
  if (error) return "expire";
  /* Changement d'adresse : Supabase attend la confirmation des deux adresses. */
  if (!data.session) return "autre-adresse";
  redirect(link.next);
}
