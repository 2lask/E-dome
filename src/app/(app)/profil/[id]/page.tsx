import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Building2, MapPin, Pencil } from "lucide-react";
import { getCurrentUser } from "@/lib/supabase/current-user";
import { getPublicMember } from "@/lib/supabase/member-server";
import { listPublicPropertiesByHost } from "@/lib/supabase/property-actions";
import { isDbPropertyId } from "@/lib/my-property";
import { initialsAvatar } from "@/lib/current-user-profile";
import { DemoProvider } from "@/components/demo-provider";
import { DemoProfile } from "@/components/profile/demo-profile";
import { ListingCard } from "@/components/listing/listing-card";
import { EmptyState } from "@/components/ui/empty-state";
import { Button } from "@/components/ui/button";

/* ── /profil/[id] — la page publique d'un membre ─────────────────────────────
   Un compte réel (identifiant UUID) : ce que la base sait et que la personne a
   choisi d'écrire, plus ses biens en ligne. Ni note, ni avis, ni statistique
   inventés. Les personnes fictives de la visite guidée gardent leur fiche
   (`DemoProfile`). Non indexé : une fiche de personne n'a pas à sortir dans
   un moteur de recherche. */

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params;
  const m = isDbPropertyId(id) ? await getPublicMember(id) : null;
  return { title: m ? m.name : "Profil", robots: { index: false, follow: false } };
}

const sinceFr = (iso: string) => new Intl.DateTimeFormat("fr-CH", { month: "long", year: "numeric", timeZone: "Europe/Zurich" }).format(new Date(iso));

export default async function ProfilPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!isDbPropertyId(id)) return <DemoProvider><DemoProfile id={id} /></DemoProvider>;
  const [m, user] = await Promise.all([getPublicMember(id), getCurrentUser()]);
  if (!m) notFound();
  const biens = await listPublicPropertiesByHost(id);
  const mine = user?.id === id;

  return (
    <div className="mx-auto w-full max-w-6xl">
      <header className="flex flex-col gap-6 border-b pb-8 sm:flex-row sm:items-start sm:gap-8 sm:pb-10">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={m.avatar || initialsAvatar(m.firstName, m.lastName)} alt="" className="h-20 w-20 shrink-0 rounded-full border object-cover sm:h-28 sm:w-28" />
        <div className="min-w-0 flex-1">
          <h1 className="display-m break-words">{m.name}</h1>
          <p className="meta-row mt-2 text-[14px] text-muted-foreground">
            {m.city && <span className="inline-flex items-center gap-1"><MapPin className="h-3.5 w-3.5" aria-hidden />{m.city}</span>}
            <span>Membre depuis {sinceFr(m.createdAt)}</span>
            {biens.length > 0 && <span>{biens.length} bien{biens.length > 1 ? "s" : ""} en ligne</span>}
          </p>
          {m.bio ? (
            <p className="mt-5 max-w-[68ch] whitespace-pre-line text-[15px] leading-relaxed text-secondary-text">{m.bio}</p>
          ) : mine ? (
            <p className="mt-5 max-w-[68ch] text-[15px] leading-relaxed text-muted-foreground">Ajoutez une photo et deux phrases de présentation : les acheteurs écrivent plus volontiers à quelqu&apos;un qu&apos;ils situent.</p>
          ) : null}
        </div>
        {mine && <Button asChild variant="outline" className="shrink-0"><Link href="/parametres"><Pencil className="h-4 w-4" aria-hidden /> Modifier</Link></Button>}
      </header>

      <section aria-labelledby="biens-t" className="pt-8 sm:pt-10">
        <h2 id="biens-t" className="mb-5 text-[20px] font-semibold tracking-[-0.02em]">{mine ? "Mes biens en ligne" : "Biens en ligne"}</h2>
        {biens.length === 0 ? (
          <EmptyState
            icon={Building2}
            title="Aucun bien en ligne"
            description={mine ? "Publier est gratuit. Votre bien apparaîtra ici et dans l'Explorer." : "Cette personne n'a pas de bien en ligne en ce moment."}
            action={mine ? { label: "Publier un bien", href: "/publier" } : { label: "Explorer les biens", href: "/explorer" }}
          />
        ) : (
          <ul className="grid gap-x-6 gap-y-10 sm:grid-cols-2 lg:grid-cols-3">
            {biens.map((p) => <li key={p.id} className="min-w-0"><ListingCard p={p} /></li>)}
          </ul>
        )}
      </section>
    </div>
  );
}
