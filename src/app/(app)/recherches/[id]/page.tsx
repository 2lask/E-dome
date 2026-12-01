import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, CalendarDays, Wallet, BedDouble, MapPin, ShieldCheck } from "lucide-react";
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
  if (!s) return { title: "Recherche introuvable" };
  return {
    title: `${searchTitle(s)} — récompense ${formatNumber(s.rewardChf)} CHF`,
    description: s.description.slice(0, 160),
  };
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
      <Link href="/recherches" className="-ml-2 inline-flex min-h-11 items-center gap-1.5 rounded-lg px-2 text-[13px] text-muted-foreground transition-colors hover:text-foreground md:min-h-9">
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

      <div className="mt-6 grid gap-8 lg:grid-cols-[minmax(0,1fr)_360px]">
        <div className="min-w-0">
          <header className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="eyebrow">{KIND_LABEL[s.kind]}{s.active ? "" : " · close"}</p>
              <h1 className="mt-2 text-[24px] font-semibold leading-[1.2] tracking-[-0.02em] md:text-[28px]">{title}</h1>
            </div>
            <ShareButton
              path={`/recherches/${s.id}`}
              title={title}
              text={`${s.kind === "vendeurs" ? "Recherche de vendeurs" : "Je cherche un logement"} à ${s.city} — récompense de ${formatNumber(s.rewardChf)} CHF à qui m'aide`}
            />
          </header>
          <ul className="mt-4 flex flex-wrap gap-2 text-[13px] text-secondary-text tabular-nums">
            <li className="inline-flex items-center gap-1.5 rounded-md border bg-card px-2.5 py-1"><MapPin className="h-3.5 w-3.5 text-muted-foreground" aria-hidden />{[s.area, s.city].filter(Boolean).join(", ")}</li>
            {s.budgetMax ? <li className="inline-flex items-center gap-1.5 rounded-md border bg-card px-2.5 py-1"><Wallet className="h-3.5 w-3.5 text-muted-foreground" aria-hidden />max CHF {formatNumber(s.budgetMax)}{s.kind === "logement" && s.transaction === "location" ? " / mois" : ""}</li> : null}
            {s.roomsMin ? <li className="inline-flex items-center gap-1.5 rounded-md border bg-card px-2.5 py-1"><BedDouble className="h-3.5 w-3.5 text-muted-foreground" aria-hidden />{s.roomsMin} pièces et +</li> : null}
            {s.neededBy ? <li className="inline-flex items-center gap-1.5 rounded-md border bg-card px-2.5 py-1"><CalendarDays className="h-3.5 w-3.5 text-muted-foreground" aria-hidden />avant le {frDay(s.neededBy)}</li> : null}
          </ul>
          <p className="mt-6 max-w-2xl whitespace-pre-line text-[15px] leading-relaxed text-secondary-text md:text-sm">{s.description}</p>
          <div className="mt-6 flex items-center gap-3 rounded-xl border bg-card p-4">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={avatar} alt="" className="h-10 w-10 rounded-full object-cover" />
            <div><p className="text-sm font-medium">{s.author.name}</p><p className="text-[13px] text-muted-foreground">Membre E-Dome</p></div>
          </div>
          <p className="mt-6 max-w-2xl text-[12px] leading-relaxed text-muted-foreground">
            La récompense est fixée par l&apos;auteur et due quand il accepte une proposition — jamais un pourcentage, jamais
            avant. E-Dome ne négocie rien et ne représente personne.
          </p>
        </div>

        <aside className="space-y-4 lg:sticky lg:top-6 lg:self-start">
          <Card className="p-5 sm:p-6">
            <p className="text-[13px] font-medium text-muted-foreground">Récompense</p>
            <p className="mt-2 text-[28px] font-semibold leading-none tracking-[-0.02em] tabular-nums text-laiton">{formatNumber(s.rewardChf)} CHF</p>
            <p className="mt-3 text-[13px] leading-relaxed text-muted-foreground">
              Vous touchez <span className="font-semibold tabular-nums text-foreground">{formatNumber(apporteurNetChf(s.rewardChf))} CHF</span> net si votre proposition est acceptée.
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
