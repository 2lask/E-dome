import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/supabase/current-user";
import { getPublicProperty } from "@/lib/supabase/property-actions";
import { listMyPrimes } from "@/lib/supabase/prime-actions";
import { isDbPropertyId } from "@/lib/my-property";
import { PublishForm } from "@/components/publish/publish-form";

export const metadata: Metadata = { title: "Publier un bien" };

/* ── /publier — créer ou modifier une annonce (REBUILD.md §6) ────────────────
   Composant serveur. `?edit=<id>` : on charge le bien et on vérifie qu'il
   appartient bien à la personne connectée avant d'ouvrir le formulaire.
   Visiteur (la route n'est plus fermée par le proxy) : la création est
   ouverte, en brouillon local ; le compte est demandé au clic sur
   « Publier le bien » (inscription intégrée), et rien n'est écrit en base
   sans session (createMyProperty le vérifie côté serveur). La modification
   reste réservée au propriétaire connecté. `?reprendre=1` : retour du lien
   de confirmation d'e-mail, brouillon conservé. */
export default async function PublierPage({
  searchParams,
}: {
  searchParams: Promise<{ edit?: string; mode?: string; reprendre?: string }>;
}) {
  const [{ edit, mode, reprendre }, user] = await Promise.all([searchParams, getCurrentUser()]);
  if (!user && edit) redirect(`/auth/connexion?redirect=${encodeURIComponent(`/publier?edit=${edit}`)}`);

  if (!edit || !user) {
    return (
      <PublishForm
        signedIn={!!user}
        resumed={!!user && reprendre === "1"}
        initialMode={mode === "reprise" ? "reprise" : mode === "location" ? "location" : undefined}
      />
    );
  }

  if (!isDbPropertyId(edit)) notFound();
  const [p, primes] = await Promise.all([getPublicProperty(edit), listMyPrimes()]);
  if (!p || p.hostId !== user.id) notFound();
  const commission = primes.find((x) => x.propertyId === p.id && x.active)?.terms ?? null;
  return <PublishForm initial={p} initialCommission={commission} />;
}
