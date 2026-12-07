"use client";

import { useState } from "react";
import { useAction } from "@/lib/use-action";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, ArrowRight, CalendarCheck, CalendarDays, FileCheck, Send } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/empty-state";
import { StatusBadge, type StatusTone } from "@/components/ui/status-badge";
import { InquiryThread } from "@/components/demandes/inquiry-thread";
import { PropertyThumb } from "@/components/publish/property-thumb";
import { KIND_LABEL, STATUS_LABEL, isOpen, relativeFr, type DemandeStatus } from "@/lib/demandes";
import type { SentDemande } from "@/lib/supabase/inquiry-thread-actions";
import { attachDossierToMyInquiry } from "@/lib/supabase/demande-actions";
import { formatSlotZurich } from "@/lib/visites";
import { cn } from "@/lib/utils";

/* ── Mes demandes (acheteur connecté) ────────────────────────────────────────
   Même lecture que la boîte du vendeur : la liste à gauche, la demande à
   droite (mon message, puis l'échange et les créneaux). Sur téléphone, l'une
   après l'autre. Aucun chiffre inventé : tout vient de la base.

   Suite utile, au bon moment (docs/DECOUVERTE-FONCTIONS.md) : joindre le
   dossier de location tant qu'une location est en discussion ; une fois la
   demande conclue, proposer le déménagement. */

/* L'acheteur voit une étape lisible de son point de vue. */
const BUYER_STATUS: Record<DemandeStatus, string> = {
  nouvelle: "Envoyée",
  "en-cours": "En discussion",
  visite: "Visite prévue",
  offre: "Offre en cours",
  conclue: "Conclue",
  fermee: "Close",
};
const TONE: Record<DemandeStatus, StatusTone> = {
  nouvelle: "neutral", "en-cours": "neutral", visite: "success", offre: "warning", conclue: "success", fermee: "neutral",
};

export function SentDemandes({ demandes, initial }: { demandes: SentDemande[]; initial: string | null }) {
  const router = useRouter();
  const [selectedId, setSelectedId] = useState<string | null>(initial && demandes.some((d) => d.id === initial) ? initial : null);
  const selected = demandes.find((d) => d.id === selectedId) ?? null;
  const desktopSelected = selected ?? demandes[0] ?? null;

  if (demandes.length === 0) {
    return (
      <EmptyState
        icon={Send}
        title="Aucune demande envoyée"
        description="Quand vous écrivez au propriétaire d'un bien en étant connecté, la demande et ses réponses arrivent ici."
        action={{ label: "Explorer les biens", href: "/explorer" }}
        className="items-start rounded-none border-x-0 border-b-0 bg-transparent px-0 py-8 text-left"
      />
    );
  }

  return (
    <>
      {/* Base sans 016 : l'avis est dans le détail de chaque demande (InquiryThread). */}
      <Card className="overflow-hidden">
        <div className="md:grid md:min-h-[560px] md:grid-cols-[320px_minmax(0,1fr)] lg:grid-cols-[340px_minmax(0,1fr)]">
          <ul className={cn("divide-y md:border-r", selected && "hidden md:block")} aria-label="Demandes envoyées">
            {demandes.map((d) => {
              const active = desktopSelected?.id === d.id;
              return (
                <li key={d.id}>
                  <button
                    type="button"
                    onClick={() => setSelectedId(d.id)}
                    aria-current={active ? "true" : undefined}
                    className={cn("relative flex w-full gap-3 px-4 py-3.5 text-left transition-colors duration-150", active ? "bg-subtle" : "hover:bg-subtle/50")}
                  >
                    {active && <span aria-hidden className="absolute inset-y-0 left-0 w-0.5 bg-leman" />}
                    <PropertyThumb src={d.property.cover || null} className="mt-0.5 h-10 w-14" />
                    <span className="min-w-0 flex-1">
                      <span className="flex items-center gap-2">
                        <span className={cn("truncate text-sm", d.unread ? "font-semibold" : "font-medium")}>{d.property.title}</span>
                        {d.unread > 0 && (
                          <span className="flex h-5 min-w-5 shrink-0 items-center justify-center rounded-full bg-leman px-1.5 text-[12px] font-medium tabular-nums text-primary-foreground">
                            {d.unread}<span className="sr-only"> message{d.unread > 1 ? "s" : ""} non lu{d.unread > 1 ? "s" : ""}</span>
                          </span>
                        )}
                        <span className="ml-auto shrink-0 text-[12px] text-muted-foreground">{relativeFr(d.createdAt)}</span>
                      </span>
                      <span className="mt-0.5 block truncate text-[13px] text-muted-foreground">
                        {d.property.city ? `${d.property.city} · ` : ""}{d.sellerName}
                      </span>
                      <span className="mt-2 flex flex-wrap items-center gap-1.5">
                        <StatusBadge tone={TONE[d.status]}>{BUYER_STATUS[d.status]}</StatusBadge>
                        {d.openSlots > 0 && <Badge variant="leman">{d.openSlots > 1 ? `${d.openSlots} créneaux à choisir` : "1 créneau à choisir"}</Badge>}
                      </span>
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>

          <div className={cn("min-w-0", !selected && "hidden md:block")}>
            {desktopSelected && (
              <div key={desktopSelected.id}>
                <div className="border-b px-2 py-1.5 md:hidden">
                  <Button type="button" variant="ghost" size="sm" onClick={() => setSelectedId(null)} className="h-11 text-muted-foreground">
                    <ArrowLeft className="h-4 w-4" aria-hidden /> Toutes mes demandes
                  </Button>
                </div>
                <div className="border-b p-5 sm:p-6">
                  <Link href={`/explorer/${desktopSelected.property.id}`} className="flex max-w-full items-center gap-3 rounded-lg transition-colors hover:text-leman">
                    <PropertyThumb src={desktopSelected.property.cover || null} className="h-12 w-16" />
                    <span className="min-w-0">
                      <span className="block truncate text-[18px] font-semibold leading-[1.3] tracking-[-0.01em] md:text-[20px]">{desktopSelected.property.title}</span>
                      <span className="block text-[13px] text-muted-foreground">
                        {desktopSelected.property.city ? `${desktopSelected.property.city} · ` : ""}Propriétaire : {desktopSelected.sellerName}
                      </span>
                    </span>
                  </Link>
                  <div className="mt-3 flex flex-wrap items-center gap-1.5">
                    <Badge variant="outline">{KIND_LABEL[desktopSelected.kind]}</Badge>
                    <StatusBadge tone={TONE[desktopSelected.status]}>{BUYER_STATUS[desktopSelected.status]}</StatusBadge>
                    <span className="sr-only">Étape côté propriétaire : {STATUS_LABEL[desktopSelected.status]}</span>
                  </div>
                  {desktopSelected.nextVisit && (
                    <p className="mt-3 flex items-center gap-1.5 text-[13px]">
                      <CalendarCheck className="h-4 w-4 text-muted-foreground" aria-hidden />
                      Visite confirmée : <span className="font-medium first-letter:uppercase">{formatSlotZurich(desktopSelected.nextVisit.startsAt)}</span>
                    </p>
                  )}
                </div>

                <div className="divide-y">
                  <NextStep d={desktopSelected} onChanged={() => router.refresh()} />
                  <div className="space-y-3 p-5 sm:p-6">
                    <h3 className="text-[13px] font-semibold">Votre message <span className="font-normal text-muted-foreground">· {relativeFr(desktopSelected.createdAt)}</span></h3>
                    {desktopSelected.preferredDate && (
                      <p className="flex items-center gap-1.5 text-[13px] text-secondary-text">
                        <CalendarDays className="h-4 w-4 text-muted-foreground" aria-hidden />
                        Visite souhaitée le{" "}
                        <span className="font-medium text-foreground">
                          {new Date(desktopSelected.preferredDate).toLocaleDateString("fr-CH", { weekday: "long", day: "numeric", month: "long" })}
                        </span>
                      </p>
                    )}
                    <blockquote className="max-w-[65ch] whitespace-pre-line border-l-2 border-border-strong pl-4 text-[15px] leading-relaxed">
                      {desktopSelected.message || <span className="text-muted-foreground">Pas de message.</span>}
                    </blockquote>
                  </div>
                  <div className="p-5 sm:p-6">
                    <InquiryThread
                      inquiryId={desktopSelected.id}
                      otherName={desktopSelected.sellerName}
                      closed={!isOpen(desktopSelected.status)}
                      onChanged={() => router.refresh()}
                    />
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </Card>
    </>
  );
}

const LINK =
  "inline-flex min-h-11 items-center gap-1 rounded-md text-[13px] font-medium text-leman hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring md:min-h-9";

/** Location en discussion : joindre le dossier. Demande conclue : le déménagement. */
function NextStep({ d, onChanged }: { d: SentDemande; onChanged: () => void }) {
  const [error, setError] = useState("");
  const [isPending, startTransition] = useAction();
  const rentalOpen = d.property.transactionType === "location-lt" && isOpen(d.status);

  if (d.status === "conclue") {
    return (
      <div className="flex flex-col gap-1 p-5 sm:flex-row sm:items-center sm:justify-between sm:gap-4 sm:p-6">
        <p className="text-[13px] text-secondary-text">
          Prochaine étape, le déménagement : nettoyage de fin de bail, déménageurs, débarras, en une seule demande de devis.
        </p>
        <Link href="/demenagement?service=nettoyage,demenagement" className={cn(LINK, "shrink-0")}>
          Demander des devis <ArrowRight className="h-3.5 w-3.5" aria-hidden />
        </Link>
      </div>
    );
  }
  if (!rentalOpen) return null;
  if (d.dossierAttached) {
    return (
      <p className="flex items-center gap-1.5 p-5 text-[13px] text-secondary-text sm:p-6">
        <FileCheck className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden /> Votre dossier de location est joint (lien personnel de 30 jours).
      </p>
    );
  }
  const attach = () => {
    setError("");
    startTransition(async () => {
      const res = await attachDossierToMyInquiry(d.id);
      if (!res.ok) { setError(res.error); return; }
      onChanged();
    });
  };
  return (
    <div className="space-y-2 p-5 sm:p-6">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
        <p className="text-[13px] text-secondary-text">
          Joignez votre dossier de location : le propriétaire reçoit un lien personnel de 30 jours, révocable à tout moment.
        </p>
        <Button type="button" variant="outline" size="sm" className="shrink-0 max-md:h-11" onClick={attach} disabled={isPending}>
          {isPending ? "Ajout…" : "Joindre mon dossier"}
        </Button>
      </div>
      {error && (
        <p role="alert" className="text-[13px] text-[var(--danger-text)]">
          {error}{" "}
          <Link href="/dossier" className="inline-flex min-h-11 items-center font-medium text-leman underline underline-offset-2 md:min-h-0">Préparer mon dossier</Link>
        </p>
      )}
    </div>
  );
}
