import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowRight, Truck } from "lucide-react";
import { getCurrentUser } from "@/lib/supabase/current-user";
import { getMyDossier } from "@/lib/supabase/dossier-actions";
import { DossierEditor } from "@/components/dossier/dossier-editor";

export const metadata: Metadata = { title: "Mon dossier de location" };

export default async function DossierPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/auth/connexion?redirect=%2Fdossier");
  const { dossier, docs, ready } = await getMyDossier();
  return (
    <>
      <DossierEditor initial={dossier} docs={docs} ready={ready} />
      <div className="mx-auto mt-6 w-full max-w-6xl">
        <Link href="/demenagement" className="flex items-center gap-3 rounded-xl border bg-card p-4 transition-colors hover:border-border-strong">
          <Truck className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />
          <span className="flex-1 text-sm">
            <span className="font-medium">Le logement trouvé, reste à déménager.</span>{" "}
            <span className="text-muted-foreground">Nettoyage de fin de bail, déménageurs : devis gratuits.</span>
          </span>
          <span className="inline-flex shrink-0 items-center gap-1 text-[13px] font-medium text-leman">
            Demander <ArrowRight className="h-3.5 w-3.5" aria-hidden />
          </span>
        </Link>
      </div>
    </>
  );
}
