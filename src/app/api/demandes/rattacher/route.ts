import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { verifyClaimToken } from "@/lib/unsubscribe";

/* ── /api/demandes/rattacher — retrouver une demande envoyée sans compte ─────
   Le lien vient de l'accusé de réception (« Suivre ma demande ») : il porte
   l'identifiant de la demande et un jeton signé (src/lib/unsubscribe.ts).
   Recevoir l'e-mail est la preuve : on ne se fie JAMAIS à la seule égalité
   des adresses (sans confirmation d'e-mail, n'importe qui pourrait créer un
   compte au nom d'un autre et lire ses échanges).
   - Pas connecté : inscription (ou connexion), puis retour ici.
   - Connecté : la demande est rattachée si elle n'a pas encore de compte et
     n'est pas une demande à soi-même, puis on ouvre « Mes demandes ». */

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const i = req.nextUrl.searchParams.get("i") ?? "";
  const t = req.nextUrl.searchParams.get("t") ?? "";
  const home = new URL("/mes-demandes", req.nextUrl.origin);
  if (!/^[0-9a-f-]{36}$/i.test(i) || !verifyClaimToken(i, t)) {
    home.searchParams.set("rattachement", "invalide");
    return NextResponse.redirect(home);
  }
  const supabase = await createClient();
  const { data } = supabase ? await supabase.auth.getUser() : { data: { user: null } };
  const user = data.user;
  if (!user) {
    const back = `/api/demandes/rattacher?i=${i}&t=${encodeURIComponent(t)}`;
    const signup = new URL("/auth/inscription", req.nextUrl.origin);
    signup.searchParams.set("redirect", back);
    return NextResponse.redirect(signup);
  }
  const admin = createAdminClient();
  if (admin) {
    await admin
      .from("inquiries")
      .update({ sender_id: user.id })
      .eq("id", i)
      .is("sender_id", null)
      .neq("seller_id", user.id);
  }
  home.searchParams.set("d", i);
  return NextResponse.redirect(home);
}
