import { roomsNumber } from "@/lib/swiss-listing";
import type { Metadata } from "next";
import { clipText, pageMetadata } from "@/lib/seo";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, MapPin, ShieldCheck } from "lucide-react";
import { getCurrentUser } from "@/lib/supabase/current-user";
import { getSearch, listMySearches } from "@/lib/supabase/search-actions";
import { AnswerForm } from "@/components/recherches/answer-form";
import { CloseSearchButton } from "@/components/recherches/close-search-button";
import { ShareButton } from "@/components/listing/share-button";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { apporteurNetChf, frDay } from "@/lib/my-property";
import { initialsAvatar } from "@/lib/current-user-profile";
import { formatNumber } from "@/lib/format";
import { KIND_LABEL, searchTitle } from "@/lib/recherches";

/* ── /recherches/[id] — une recherche à récompense ───────────────────────────
   La récompense, ce qui est cherché, qui cherche — et le formulaire pour
   proposer. Partageable : l'aperçu (opengraph-image) affiche la récompense. */

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const s = await getSearch((await params).id);
  if (!s) return { title: "Recherche introuvable", robots: { index: false, follow: true } };
  const meta = pageMetadata({
    title: `${searchTitle(s)} — récompense ${formatNumber(s.rewardChf)} CHF`,
    description: clipText(s.description, 160),
    path: `/recherches/${s.id}`,
    ownImage: true,
  });
  /* Une recherche close reste lisible par son auteur, mais sort de l'index. */
  return s.active ? meta : { ...meta, robots: { index: false, follow: true } };
}

export default async function RecherchePage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ publie?: string }>;
}) {
  const [{ id }, sp] = await Promise.all([params, searchParams]);
  const [s, user] = await Promise.all([getSearch(id), getCurrentUser()]);
  if (!s) notFound();
  const isAuthor = !!user && user.id === s.author.id;
  const answers = isAuthor ? (await listMySearches()).find((m) => m.id === s.id)?.answersCount ?? 0 : 0;
  const [first, ...rest] = s.author.name.split(" ");
  const avatar = s.author.avatar || initialsAvatar(first ?? "", rest.join(" "));
  const title = searchTitle(s);

  return (
    <div className="mx-auto w-full max-w-6xl">
      <Link href="/recherches" className="-ml-2 inline-flex min-h-11 items-center gap-1.5 rounded-lg px-2 text-[13px] text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring md:min-h-9">
        <ArrowLeft className="h-4 w-4" aria-hidden /> Recherches
      </Link>

      {isAuthor && (
        <div role={sp.publie ? "status" : undefined} className="mt-4 flex flex-col gap-3 rounded-xl border border-leman-border bg-leman-soft px-4 py-3 text-[13px] text-leman-text sm:flex-row sm:items-center">
          <div className="flex flex-1 items-start gap-3">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
            <p>
              <span className="font-semibold">{sp.publie ? "Votre recherche est en ligne. " : "C'est votre recherche. "}</span>
              <span className="tabular-nums">{answers}</span> proposition{answers > 1 ? "s" : ""} reçue{answers > 1 ? "s" : ""}, à décider dans vos Demandes. Partagez-la : plus elle circule, plus vite vous trouvez.
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-2 pl-7 sm:pl-0">
            <Button asChild size="sm" variant="outline"><Link href="/demandes">Demandes</Link></Button>
            {s.active && <CloseSearchButton id={s.id} />}
          </div>
        </div>
      )}

      <div className="mt-6 grid gap-12 md:mt-10 lg:grid-cols-[minmax(0,1fr)_360px] lg:gap-16">
        <div className="min-w-0">
          <header>
            <div className="flex items-center justify-between gap-3">
              <p className="eyebrow">{KIND_LABEL[s.kind]}{s.active ? "" : " · close"}</p>
              <ShareButton
                path={`/recherches/${s.id}`}
                title={title}
                text={`${s.kind === "vendeurs" ? "Recherche de vendeurs" : "Je cherche un logement"} à ${s.city} — récompense de ${formatNumber(s.rewardChf)} CHF à qui m'aide`}
                className="max-md:h-11 max-md:px-4"
              />
            </div>
            <h1 className="display-l mt-4">{title}</h1>
            <p className="meta-row num mt-5 text-[14px] text-secondary-text">
              <span className="inline-flex items-center gap-1.5"><MapPin className="h-3.5 w-3.5 text-muted-foreground" aria-hidden />{[s.area, s.city].filter(Boolean).join(", ")}</span>
              {s.budgetMax ? <span>max CHF&nbsp;{formatNumber(s.budgetMax)}{s.kind === "logement" && s.transaction === "location" ? " / mois" : ""}</span> : null}
              {s.roomsMin ? <span>{roomsNumber(s.roomsMin)} pièces et +</span> : null}
              {s.neededBy ? <span>avant le {frDay(s.neededBy)}</span> : null}
            </p>
          </header>
          <p className="mt-8 max-w-[65ch] whitespace-pre-line border-t pt-8 text-[16px] leading-[1.7] text-secondary-text">{s.description}</p>
          <div className="mt-8 flex items-center gap-3 border-t pt-6">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={avatar} alt="" className="h-11 w-11 rounded-full object-cover" />
            <div><p className="text-[15px] font-medium text-foreground">{s.author.name}</p><p className="text-[13px] text-muted-foreground">Membre E-Dome</p></div>
          </div>
          <p className="mt-8 max-w-2xl text-[12.5px] leading-relaxed text-muted-foreground">
            La récompense est fixée par l&apos;auteur et due quand il accepte une proposition — jamais un pourcentage, jamais
            avant. E-Dome ne négocie rien et ne représente personne.
          </p>
        </div>

        <aside className="space-y-4 lg:sticky lg:top-8 lg:self-start">
          <Card className="p-5 sm:p-6">
            <p className="text-[13px] font-medium text-muted-foreground">Récompense</p>
            <p className="num mt-3 text-[32px] font-semibold leading-none tracking-[-0.025em] text-laiton">{formatNumber(s.rewardChf)}&nbsp;CHF</p>
            <p className="mt-3 text-[13px] leading-relaxed text-muted-foreground">
              Vous touchez <span className="num font-semibold text-foreground">{formatNumber(apporteurNetChf(s.rewardChf))}&nbsp;CHF</span> net si votre proposition est acceptée.
            </p>
          </Card>
          {!isAuthor && s.active && (
            <Card className="p-5 sm:p-6">
              <h2 className="mb-4 text-[15px] font-semibold leading-snug tracking-[-0.01em]">{s.kind === "vendeurs" ? "Vous connaissez un vendeur ?" : "Vous connaissez un logement ?"}</h2>
              {user ? (
                <AnswerForm searchId={s.id} kind={s.kind} />
              ) : (
                <>
                  <p className="text-[13px] leading-relaxed text-muted-foreground">Créez un compte gratuit pour proposer et toucher la récompense.</p>
                  <Button asChild className="mt-4 w-full"><Link href={`/auth/inscription?redirect=${encodeURIComponent(`/recherches/${s.id}`)}`}>Proposer</Link></Button>
                </>
              )}
            </Card>
          )}
        </aside>
      </div>
    </div>
  );
}
