import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/supabase/current-user";

/* /profil — MA page publique : la même que voient les autres, avec un bouton
   « Modifier ». Sans compte (proxy) : connexion. */
export default async function MonProfilPage() {
  const user = await getCurrentUser();
  redirect(user ? `/profil/${user.id}` : "/auth/connexion?redirect=%2Fprofil");
}
