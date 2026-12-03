import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/supabase/current-user";
import { isAdminEmail } from "@/lib/supabase/admin-guard";
import { loadTrustConsole } from "@/lib/supabase/trust-actions";
import { TrustConsoleView } from "@/components/admin/trust-console";

export const metadata: Metadata = { title: "Signalements et vérification", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

/* ── /admin/confiance — signalements et badge « Vérifiée par E-Dome » ────────
   La modération réelle (migration 014), en base, par la clé de service.
   Accès : le même contrôle que /admin/traction et /admin/demenagement — une
   personne connectée dont l'adresse figure dans EDOME_ADMIN_EMAILS. Chaque
   action serveur revérifie cette adresse à chaque appel. */

export default async function TrustAdminPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/auth/connexion?redirect=%2Fadmin%2Fconfiance");
  if (!isAdminEmail(user.email)) {
    return (
      <div className="mx-auto max-w-md py-20 text-center">
        <h1 className="text-[20px] font-semibold">Accès réservé</h1>
        <p className="mt-2 text-[14px] text-muted-foreground">
          Réservé à l&apos;équipe (variable <code className="rounded bg-subtle px-1">EDOME_ADMIN_EMAILS</code>).
        </p>
      </div>
    );
  }
  const data = await loadTrustConsole();

  return (
    <div className="mx-auto w-full max-w-6xl">
      <p className="eyebrow">Pilotage</p>
      <h1 className="mt-1.5 text-[24px] font-semibold leading-[1.2] tracking-[-0.02em] md:text-[28px]">Signalements et vérification</h1>
      <p className="mt-2 max-w-2xl text-[15px] leading-relaxed text-muted-foreground">
        Les annonces signalées par les visiteurs, et le badge « Vérifiée par E-Dome », à poser après un contrôle manuel
        des informations et du propriétaire.{" "}
        <Link href="/admin/traction" className="font-medium text-leman hover:underline">Traction</Link>
        {" · "}
        <Link href="/admin/demenagement" className="font-medium text-leman hover:underline">Déménagement</Link>
      </p>

      {!data.ready && (
        <p role="status" className="mt-6 rounded-lg border chip-warning-soft px-4 py-3 text-[14px] leading-relaxed">
          <span className="font-semibold">Migration 014 à appliquer.</span> Les signalements et le badge vérifié ont besoin des
          tables de <code className="font-mono">supabase/migrations/014_confiance.sql</code> (ou de{" "}
          <code className="font-mono">APPLIQUER-TOUT.sql</code>). En attendant, la fiche affiche « indisponible pour le
          moment » et aucun badge n&apos;est montré.
        </p>
      )}

      <TrustConsoleView ready={data.ready} reports={data.reports} properties={data.properties} />
    </div>
  );
}
