import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { fetchAll } from "@/lib/supabase/fetch-all";

/* ── /api/mes-donnees — copie de mes données (droit d'accès, portabilité) ────
   Un fichier JSON, lu avec MA session : la RLS garantit que je n'exporte que
   ce que j'ai le droit de lire. On ajoute un filtre explicite sur mon
   identifiant, et on n'inclut pas les coordonnées d'autres personnes (les
   demandes reçues sont listées sans nom, e-mail ni téléphone). */

export const dynamic = "force-dynamic";

const MISSING = ["42P01", "PGRST205", "42703", "PGRST200", "PGRST204"];

export async function GET(req: Request) {
  const supabase = await createClient();
  const user = supabase ? (await supabase.auth.getUser()).data.user : null;
  if (!supabase || !user) return NextResponse.redirect(new URL("/auth/connexion?redirect=%2Fparametres%3Fsection%3Dcompte", req.url));
  const id = user.id;

  const read = async (table: string, column: string, cols = "*", order = "created_at") => {
    const { data, error } = await fetchAll((from, to) => supabase.from(table).select(cols).eq(column, id).order(order).range(from, to), 20000);
    if (error && !MISSING.includes(error.code ?? "")) throw new Error(table);
    return error ? [] : data;
  };
  try {
    const { data: profil, error } = await supabase.from("profiles").select("*").eq("id", id).maybeSingle();
    if (error) throw new Error("profiles");
    const body = {
      exporte_le: new Date().toISOString(),
      compte: { id, email: user.email, cree_le: user.created_at, emails_de_notification: user.user_metadata?.email_notifications !== false },
      profil,
      biens: await read("properties", "host_id"),
      demandes_envoyees: await read("inquiries", "sender_id"),
      demandes_recues: await read("inquiries", "seller_id", "id, property_id, kind, status, created_at, updated_at"),
      messages_envoyes_demandes: await read("inquiry_messages", "sender_id"),
      messages_envoyes_apport: await read("link_messages", "sender_id"),
      liens_apporteur: await read("apport_links", "apporteur_id"),
      reglements_a_payer: await read("settlements", "payer_id"),
      reglements_a_recevoir: await read("settlements", "payee_id"),
      factures: await read("edome_invoices", "payer_id", "*", "issued_at"),
      part_du_reseau: await read("pool_payouts", "user_id"),
      coordonnees_de_versement: await read("payout_profiles", "user_id", "*", "user_id"),
      dossier_de_location: await read("rental_dossiers", "user_id", "*", "user_id"),
      documents_du_dossier: await read("dossier_documents", "user_id", "id, kind, name, created_at"),
      favoris: await read("favorites", "user_id"),
      alertes: await read("saved_searches", "user_id"),
      recherches: await read("searches", "author_id"),
    };
    return new NextResponse(JSON.stringify(body, null, 2), {
      headers: {
        "content-type": "application/json; charset=utf-8",
        "content-disposition": 'attachment; filename="mes-donnees-e-dome.json"',
        "cache-control": "no-store",
      },
    });
  } catch {
    return NextResponse.json({ erreur: "L'export a échoué. Réessayez dans un instant." }, { status: 503 });
  }
}
