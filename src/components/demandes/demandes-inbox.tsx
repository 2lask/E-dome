"use client";

import { useEffect, useMemo, useState } from "react";
import { useAction } from "@/lib/use-action";
import { formatNumber } from "@/lib/format";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft, Mail, Phone, CalendarDays, Coins, Check, X, Plus, MessageCircle,
  MessageSquareText, StickyNote, Building2, UserCheck, Database, FileCheck, Info,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { StatusBadge, type StatusTone } from "@/components/ui/status-badge";
import { PageHeader } from "@/components/ui/page-header";
import { StatCard } from "@/components/ui/stat-card";
import { PropertyThumb } from "@/components/publish/property-thumb";
import { useToast } from "@/components/ui/toast";
import {
  KIND_LABEL, STATUS_FLOW, STATUS_LABEL, isOpen, relativeFr, swissToIntl,
  type Demande, type DemandeEvent, type DemandeStatus, type PendingIntroduction,
} from "@/lib/demandes";
import {
  addDemandeNote, decideIntroduction, listDemandeEvents, setDemandeStatus,
} from "@/lib/supabase/demande-actions";
import { apporteurNetChf } from "@/lib/my-property";
import { Input } from "@/components/ui/input";
import { commissionChf, commissionLabel, dueLabel, netForApporteur } from "@/lib/commission";
import { AnswersInbox } from "@/components/demandes/answers-inbox";
import { DealPanel } from "@/components/demandes/deal-panel";
import { getDeal } from "@/lib/supabase/deal-actions";
import { suggestedSalePrice } from "@/lib/deal";
import { InquiryThread } from "@/components/demandes/inquiry-thread";
import { BrowserAlertsButton } from "@/components/layout/lead-alerts";
import type { SearchAnswer } from "@/lib/recherches";
import { cn } from "@/lib/utils";

/* ── La boîte des demandes (REBUILD.md §3.4) ─────────────────────────────────

   Deux temps, dans l'ordre de l'urgence :
     1. « À décider » — les mises en relation proposées par des apporteurs.
        Accepter = la prime (fixe, figée) est due et les coordonnées
        apparaissent ; refuser = rien n'est dû.
     2. La boîte — liste + détail (Front, Linear Inbox) : le message, les
        coordonnées, le pipeline, les notes, l'historique horodaté.
   Aucun chiffre inventé : tout vient de la base. */

const chf = (n: number) => `${formatNumber(n)} CHF`;
const initialsOf = (name: string) =>
  name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]?.toUpperCase() ?? "").join("") || "?";

type Filter = "ouvertes" | "toutes" | "closes";

export function DemandesInbox({
  demandes,
  pending,
  ready,
  answers = [],
  unread = {},
}: {
  demandes: Demande[];
  pending: PendingIntroduction[];
  ready: boolean;
  /** Propositions reçues sur mes recherches à récompense. */
  answers?: SearchAnswer[];
  /** Messages reçus non lus, par demande (migration 016 ; vide sinon). */
  unread?: Record<string, number>;
}) {
  const [filter, setFilter] = useState<Filter>("ouvertes");
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const visible = useMemo(
    () =>
      demandes.filter((d) =>
        filter === "toutes" ? true : filter === "ouvertes" ? isOpen(d.status) : !isOpen(d.status),
      ),
    [demandes, filter],
  );
  const counts = useMemo(
    () => ({
      ouvertes: demandes.filter((d) => isOpen(d.status)).length,
      closes: demandes.filter((d) => !isOpen(d.status)).length,
      toutes: demandes.length,
    }),
    [demandes],
  );
  const fresh = demandes.filter((d) => d.status === "nouvelle").length;
  /* Sélection : celle choisie si elle est visible, sinon la première (bureau). */
  const selected = visible.find((d) => d.id === selectedId) ?? null;
  const desktopSelected = selected ?? visible[0] ?? null;

  return (
    <div className="mx-auto w-full max-w-6xl">
      <PageHeader
        className={cn("mb-8", selected && "max-md:hidden")} // téléphone : la demande ouverte occupe l'écran
        title="Demandes"
        description="Tout ce qui arrive sur vos biens : contacts, demandes de visite, mises en relation."
        actions={<BrowserAlertsButton />}
      />

      {demandes.length + pending.length > 0 && (
        <div className={cn("mb-8 grid grid-cols-3 divide-x border-y py-4 sm:py-5", selected && "max-md:hidden")}>
          <StatCard bare className="pr-3 sm:pr-6" label="Ouvertes" value={String(counts.ouvertes)} hint={fresh > 0 ? `dont ${fresh} nouvelle${fresh > 1 ? "s" : ""}` : "en cours"} />
          <StatCard bare className="px-3 sm:px-6" label="À décider" value={String(pending.length)} hint={pending.length > 0 ? "mises en relation" : "rien en attente"} />
          <StatCard bare className="pl-3 sm:pl-6" label="Closes" value={String(counts.closes)} hint="vendues ou sans suite" />
        </div>
      )}

      {!ready && <MigrationNotice />}

      {pending.length > 0 && <PendingSection pending={pending} />}

      <AnswersInbox answers={answers} />

      {demandes.length === 0 && ready ? (
        <EmptyInbox hasPending={pending.length > 0 || answers.length > 0} />
      ) : demandes.length > 0 ? (
        <section aria-labelledby="boite-t">
          <h2 id="boite-t" className="sr-only">Boîte des demandes</h2>
          <Card className="overflow-hidden">
            <div className="flex items-center justify-between gap-3 border-b px-3 py-2.5 sm:px-4">
              <div className="flex items-center gap-1 rounded-lg bg-subtle p-1" role="group" aria-label="Filtrer les demandes">
                {(["ouvertes", "toutes", "closes"] as const).map((f) => (
                  <button
                    key={f}
                    type="button"
                    onClick={() => { setFilter(f); setSelectedId(null); }}
                    aria-pressed={filter === f}
                    className={cn(
                      "inline-flex h-11 items-center gap-1.5 rounded-md px-3 text-[13px] transition-colors duration-150 md:h-8",
                      filter === f ? "bg-card font-medium text-foreground shadow-xs" : "text-muted-foreground hover:text-foreground",
                    )}
                  >
                    {f === "ouvertes" ? "Ouvertes" : f === "toutes" ? "Toutes" : "Closes"}
                    <span className="tabular-nums text-[12px] text-muted-foreground">{counts[f]}</span>
                  </button>
                ))}
              </div>
            </div>

            <div className="md:grid md:min-h-[600px] md:grid-cols-[320px_minmax(0,1fr)] lg:grid-cols-[340px_minmax(0,1fr)]">
              {/* Liste — sur mobile, masquée quand une demande est ouverte. */}
              <ul className={cn("divide-y md:border-r", selected && "hidden md:block")}>
                {visible.length === 0 ? (
                  <li className="px-4 py-10 text-center text-[13px] text-muted-foreground">Aucune demande dans ce filtre.</li>
                ) : (
                  visible.map((d) => (
                    <li key={d.id}>
                      <DemandeRow
                        d={d}
                        active={desktopSelected?.id === d.id}
                        unread={unread[d.id] ?? 0}
                        onClick={() => { setSelectedId(d.id); if (window.matchMedia("(max-width: 767px)").matches) window.scrollTo({ top: 0 }); }}
                      />
                    </li>
                  ))
                )}
              </ul>

              {/* Détail */}
              <div className={cn("min-w-0", !selected && "hidden md:block")}>
                {desktopSelected ? (
                  <DemandeDetail
                    key={desktopSelected.id}
                    d={desktopSelected}
                    onBack={() => setSelectedId(null)}
                  />
                ) : (
                  <div className="hidden h-full items-center justify-center p-10 text-[13px] text-muted-foreground md:flex">
                    Sélectionnez une demande.
                  </div>
                )}
              </div>
            </div>
          </Card>
        </section>
      ) : null}
    </div>
  );
}

/* ── À décider ──────────────────────────────────────────────────────────── */

function PendingSection({ pending }: { pending: PendingIntroduction[] }) {
  return (
    <section aria-labelledby="a-decider-t" className="mb-10">
      <div className="mb-4 flex items-center gap-2">
        <h2 id="a-decider-t" className="text-[18px] font-semibold leading-[1.3] tracking-[-0.01em] md:text-[20px]">À décider</h2>
        <StatusBadge tone="warning">{pending.length}</StatusBadge>
      </div>
      <ul className="grid gap-3 sm:gap-4 lg:grid-cols-2">
        {pending.map((p) => (
          <li key={p.id}>
            <PendingCard p={p} />
          </li>
        ))}
      </ul>
    </section>
  );
}

function PendingCard({ p }: { p: PendingIntroduction }) {
  const router = useRouter();
  const { addToast } = useToast();
  const [confirming, setConfirming] = useState(false);
  const [isPending, startTransition] = useAction();

  const decide = (decision: "acceptee" | "refusee") =>
    startTransition(async () => {
      const res = await decideIntroduction(p.id, decision);
      if (!res.ok) { addToast(res.error, "error"); return; }
      addToast(
        decision === "acceptee"
          ? `Accepté. La prime de ${chf(p.amountChf)} est due ; le contact est dans votre boîte.`
          : "Refusé. Rien n'est dû.",
        decision === "acceptee" ? "success" : "info",
      );
      router.refresh();
    });

  return (
    <Card className="flex h-full flex-col p-5">
      <div className="flex items-start gap-3">
        <PropertyThumb src={p.property.cover || null} className="h-12 w-16" />
        <div className="min-w-0 flex-1">
          <p className="text-[13px] text-muted-foreground">
            <span className="font-medium text-foreground">{p.apporteurName}</span> vous propose un contact
          </p>
          <Link href={`/explorer/${p.property.id}`} className="block truncate text-sm font-medium hover:underline">
            {p.property.title}
          </Link>
        </div>
        <Badge variant="prime" className="shrink-0">{chf(p.amountChf)}</Badge>
      </div>

      <p className="mt-4 border-l-2 border-border-strong pl-3.5 text-[14px] leading-relaxed">{p.contactLabel}</p>
      <p className="mt-2 text-[12px] leading-snug text-muted-foreground">
        Coordonnées révélées si vous acceptez. La commission suit les conditions affichées sur votre annonce
        (figées à la présentation du contact). {relativeFr(p.createdAt)}.
      </p>

      <div className="mt-auto flex flex-wrap items-center gap-2 pt-4">
        {confirming ? (
          <>
            <Button size="sm" className="max-md:h-11" disabled={isPending} onClick={() => decide("acceptee")}>
              <Check className="h-4 w-4" aria-hidden />
              Confirmer · je dois {chf(p.amountChf)}
            </Button>
            <Button variant="ghost" size="sm" className="max-md:h-11" disabled={isPending} onClick={() => setConfirming(false)}>
              Annuler
            </Button>
          </>
        ) : (
          <>
            <Button size="sm" className="max-md:h-11" disabled={isPending} onClick={() => setConfirming(true)}>
              <UserCheck className="h-4 w-4" aria-hidden />
              Accepter le contact
            </Button>
            <Button variant="outline" size="sm" className="max-md:h-11" disabled={isPending} onClick={() => decide("refusee")}>
              <X className="h-4 w-4" aria-hidden />
              Refuser · rien dû
            </Button>
          </>
        )}
      </div>
    </Card>
  );
}

/* ── Liste ──────────────────────────────────────────────────────────────── */

function KindIcon({ kind, className }: { kind: Demande["kind"]; className?: string }) {
  const Icon = kind === "visite" ? CalendarDays : kind === "apport" ? Coins : MessageSquareText;
  return <Icon className={className} aria-hidden />;
}

const STATUS_TONE: Record<DemandeStatus, StatusTone> = {
  nouvelle: "success",
  "en-cours": "neutral",
  visite: "neutral",
  offre: "warning",
  conclue: "success",
  fermee: "neutral",
};

function DemandeRow({ d, active, unread = 0, onClick }: { d: Demande; active: boolean; unread?: number; onClick: () => void }) {
  const fresh = d.status === "nouvelle";
  return (
    <button
      type="button"
      onClick={onClick}
      aria-current={active ? "true" : undefined}
      className={cn(
        "relative flex w-full gap-3 px-4 py-3.5 text-left transition-colors duration-150",
        active ? "bg-subtle" : "hover:bg-subtle/50",
      )}
    >
      {active && <span aria-hidden className="absolute inset-y-0 left-0 w-0.5 bg-leman" />}
      <span aria-hidden className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full border bg-card text-[12px] font-semibold text-secondary-text">
        {initialsOf(d.sender.name)}
      </span>
      <span className="min-w-0 flex-1">
        <span className="flex items-center gap-2">
          <span className={cn("truncate text-sm", fresh ? "font-semibold" : "font-medium")}>{d.sender.name}</span>
          {fresh && <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-leman" aria-label="Nouvelle" />}
          {unread > 0 && (
            <span className="flex h-5 min-w-5 shrink-0 items-center justify-center rounded-full bg-leman px-1.5 text-[12px] font-medium tabular-nums text-primary-foreground">
              {unread}<span className="sr-only"> message{unread > 1 ? "s" : ""} non lu{unread > 1 ? "s" : ""}</span>
            </span>
          )}
          <span className="ml-auto shrink-0 text-[12px] text-muted-foreground">{relativeFr(d.createdAt)}</span>
        </span>
        <span className="mt-0.5 flex min-w-0 items-center gap-1.5 text-[12.5px] text-muted-foreground">
          <KindIcon kind={d.kind} className="h-3.5 w-3.5 shrink-0" />
          <span className="truncate">{KIND_LABEL[d.kind]} · {d.property.title}</span>
        </span>
        {d.message && <span className="mt-1 line-clamp-2 text-[13px] leading-snug text-secondary-text">{d.message}</span>}
        <span className="mt-2 flex flex-wrap items-center gap-1.5">
          <StatusBadge tone={STATUS_TONE[d.status]} className={active && STATUS_TONE[d.status] === "neutral" ? "bg-card" : undefined}>{STATUS_LABEL[d.status]}</StatusBadge>
          {d.attribution && (
            <Badge variant="prime" className="max-w-full">
              <span className="truncate">Apporté par {d.attribution.apporteurName} · {commissionLabel(d.attribution.terms)}</span>
            </Badge>
          )}
        </span>
      </span>
    </button>
  );
}

/* ── Détail ─────────────────────────────────────────────────────────────── */

function DemandeDetail({ d, onBack }: { d: Demande; onBack: () => void }) {
  const router = useRouter();
  const { addToast } = useToast();
  const [events, setEvents] = useState<DemandeEvent[] | null>(null);
  const [note, setNote] = useState("");
  const [closing, setClosing] = useState(false);
  const [salePrice, setSalePrice] = useState("");
  const [isPending, startTransition] = useAction();
  const priceNum = Number(salePrice.replace(/[^\d]/g, "")) || 0;
  const terms = d.attribution?.terms ?? null;
  const due = terms ? commissionChf(terms, priceNum || null) : null;

  useEffect(() => {
    let alive = true;
    listDemandeEvents(d.id).then((e) => { if (alive) setEvents(e); });
    return () => { alive = false; };
  }, [d.id, d.status]);

  /* Conclure reprend le prix de l'offre acceptée, sans écraser une saisie. */
  const openClosing = () => {
    setClosing(true);
    if (d.property.transactionType !== "vente") return;
    void getDeal(d.id).then((deal) => {
      const price = suggestedSalePrice(deal.offers);
      if (price) setSalePrice((cur) => cur || String(price));
    });
  };

  const move = (status: DemandeStatus, price?: number) =>
    startTransition(async () => {
      const res = await setDemandeStatus(d.id, status, price ?? null);
      if (!res.ok) { addToast(res.error, "error"); return; }
      if (status === "conclue") {
        setClosing(false);
        addToast(d.attribution ? "Vente conclue. La commission de l'apporteur est créée dans vos Règlements." : "Vente conclue. Félicitations !", "success");
      }
      router.refresh();
    });

  /* Contacter fait avancer le parcours : « Nouvelle » → « En cours ». */
  const contacted = () => { if (d.status === "nouvelle") move("en-cours"); };
  const firstName = d.sender.name.split(" ")[0] || d.sender.name;
  const hello = `Bonjour ${firstName}, merci pour votre message au sujet de « ${d.property.title} ». `;
  const waNumber = d.sender.phone ? swissToIntl(d.sender.phone) : null;

  const saveNote = () =>
    startTransition(async () => {
      const res = await addDemandeNote(d.id, note);
      if (!res.ok) { addToast(res.error, "error"); return; }
      setNote("");
      setEvents(await listDemandeEvents(d.id));
    });

  return (
    <div className="flex h-full flex-col">
      <div className="border-b px-2 py-1.5 md:hidden">
        <Button type="button" variant="ghost" size="sm" onClick={onBack} className="h-11 text-muted-foreground">
          <ArrowLeft className="h-4 w-4" aria-hidden /> Toutes les demandes
        </Button>
      </div>

      {/* Qui, et sur quel bien */}
      <div className="border-b p-5 sm:p-6">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
          <div className="flex min-w-0 items-start gap-3">
            <span aria-hidden className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-subtle text-[14px] font-semibold text-secondary-text">
              {initialsOf(d.sender.name)}
            </span>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="truncate text-[18px] font-semibold leading-[1.3] tracking-[-0.01em] md:text-[20px]">{d.sender.name}</h2>
                <Badge variant="outline">{KIND_LABEL[d.kind]}</Badge>
              </div>
              <p className="mt-0.5 text-[12.5px] text-muted-foreground">Reçue {relativeFr(d.createdAt)}</p>
              <div className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-[13px]">
                {d.sender.email && (
                  <a href={`mailto:${d.sender.email}?subject=${encodeURIComponent(d.property.title)}`} className="inline-flex min-h-11 max-w-full items-center break-all md:min-h-6 gap-1.5 text-secondary-text hover:text-leman hover:underline">
                    <Mail className="h-3.5 w-3.5 text-muted-foreground" aria-hidden /> {d.sender.email}
                  </a>
                )}
                {d.sender.phone && (
                  <a href={`tel:${d.sender.phone.replace(/\s/g, "")}`} className="inline-flex min-h-11 items-center md:min-h-6 gap-1.5 tabular-nums text-secondary-text hover:text-leman hover:underline">
                    <Phone className="h-3.5 w-3.5 text-muted-foreground" aria-hidden /> {d.sender.phone}
                  </a>
                )}
              </div>
            </div>
          </div>
          <Link
            href={`/explorer/${d.property.id}`}
            className="flex max-w-full shrink-0 items-center gap-2.5 rounded-lg border p-1.5 pr-3 transition-colors hover:border-border-strong lg:max-w-[260px]"
          >
            <PropertyThumb src={d.property.cover || null} className="h-10 w-14" />
            <span className="min-w-0">
              <span className="block truncate text-[13px] font-medium">{d.property.title}</span>
              <span className="block text-[12px] text-muted-foreground">{d.property.city}</span>
            </span>
          </Link>
        </div>
        <div className="mt-4 flex flex-wrap gap-2">
          {d.sender.email && (
            /* Acheteur inscrit : l'échange se fait plus bas, dans le fil. */
            <Button asChild size="sm" variant={d.sender.hasAccount ? "outline" : "default"} className="max-md:h-11">
              <a href={`mailto:${d.sender.email}?subject=${encodeURIComponent(d.property.title)}&body=${encodeURIComponent(hello)}`} onClick={contacted}>
                <Mail className="h-4 w-4" aria-hidden /> Répondre par e-mail
              </a>
            </Button>
          )}
          {d.sender.phone && (
            <Button asChild size="sm" variant="outline" className="max-md:h-11">
              <a href={`tel:${d.sender.phone.replace(/\s/g, "")}`} onClick={contacted}><Phone className="h-4 w-4" aria-hidden /> Appeler</a>
            </Button>
          )}
          {waNumber && (
            <Button asChild size="sm" variant="outline" className="max-md:h-11">
              <a href={`https://wa.me/${waNumber}?text=${encodeURIComponent(hello)}`} target="_blank" rel="noopener noreferrer" onClick={contacted}>
                <MessageCircle className="h-4 w-4" aria-hidden /> WhatsApp
              </a>
            </Button>
          )}
        </div>
        {!d.sender.hasAccount && (
          <p className="mt-3 flex items-start gap-2 text-[13px] text-secondary-text">
            <Info className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />
            Cet acheteur n&apos;a pas de compte : répondez-lui par e-mail ou téléphone.
          </p>
        )}
      </div>

      <div className="divide-y">
        {/* Origine, message, pièces jointes */}
        <div className="space-y-3 p-5 sm:p-6">
          {/* Lead attribué à un apporteur (lien tracé ou mise en relation) */}
          {d.attribution && terms && (
            <div className="flex items-start gap-3 rounded-lg bg-subtle/70 px-4 py-3 text-[13px] leading-relaxed">
              <Coins className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />
              <p>
                Lead apporté par <strong className="font-semibold">{d.attribution.apporteurName}</strong>. Commission promise :{" "}
                <strong className="font-semibold tabular-nums text-laiton">{commissionLabel(terms)}</strong>, {dueLabel(terms)}.
                {d.status === "conclue" && d.salePrice ? <> Vendu {chf(d.salePrice)} — commission <span className="font-semibold tabular-nums text-laiton">{chf(commissionChf(terms, d.salePrice) ?? 0)}</span>.</> : null}
                {d.status === "conclue" && <>{" "}<SettlementLink /></>}
              </p>
            </div>
          )}

          {/* Apport */}
          {d.introduction && !d.attribution && (
            <div className="flex items-start gap-3 rounded-lg bg-subtle/70 px-4 py-3 text-[13px] leading-relaxed">
              <Coins className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />
              <p>
                Apporté par <strong className="font-semibold">{d.introduction.apporteurName}</strong>. Prime de{" "}
                <strong className="font-semibold tabular-nums text-laiton">{chf(d.introduction.amountChf)}</strong> due (acceptée) —
                l&apos;apporteur en touche {chf(apporteurNetChf(d.introduction.amountChf))} net.{" "}
                <SettlementLink />
              </p>
            </div>
          )}

          {d.dossierToken && (
            <a href={`/dossier/partage/${d.dossierToken}`} target="_blank" rel="noopener noreferrer"
              className="flex min-h-11 items-center gap-2 rounded-lg border px-4 py-2.5 text-[13px] font-medium text-leman transition-colors hover:border-border-strong">
              <FileCheck className="h-4 w-4" aria-hidden /> Dossier de location joint — ouvrir
            </a>
          )}

          {d.preferredDate && (
            <p className="flex items-center gap-1.5 text-[13px] text-secondary-text">
              <CalendarDays className="h-4 w-4 text-muted-foreground" aria-hidden />
              Visite souhaitée le <span className="font-medium text-foreground">{new Date(d.preferredDate).toLocaleDateString("fr-CH", { weekday: "long", day: "numeric", month: "long" })}</span>
            </p>
          )}
          <figure>
            <figcaption className="mb-1.5 text-[12.5px] text-muted-foreground">Message de {firstName}</figcaption>
            <blockquote className="max-w-[65ch] whitespace-pre-line border-l-2 border-border-strong pl-4 text-[15px] leading-relaxed">
              {d.message || <span className="text-muted-foreground">Pas de message.</span>}
            </blockquote>
          </figure>
        </div>

        {/* Échange avec l'acheteur connecté : créneaux de visite et fil (migration 016) */}
        {d.sender.hasAccount && (
          <div className="p-5 sm:p-6">
            <InquiryThread inquiryId={d.id} otherName={firstName} closed={!isOpen(d.status)} onChanged={() => router.refresh()} />
          </div>
        )}

        {/* Avancement */}
        <div className="space-y-4 p-5 sm:p-6">
          <div>
            <h3 className="mb-2.5 text-[13px] font-semibold">Avancement</h3>
            <div className="grid grid-cols-3 gap-1 rounded-lg bg-subtle p-1 sm:grid-cols-6" role="radiogroup" aria-label="Statut de la demande">
              {STATUS_FLOW.map((s) => (
                <button
                  key={s.value}
                  type="button"
                  role="radio"
                  aria-checked={d.status === s.value}
                  disabled={isPending}
                  onClick={() => {
                    if (d.status === s.value || d.status === "conclue") return;
                    if (s.value === "conclue") openClosing();
                    else move(s.value);
                  }}
                  className={cn(
                    "inline-flex h-11 items-center justify-center gap-1.5 rounded-md px-2 text-[13px] transition-colors duration-150 md:h-8",
                    d.status === s.value
                      ? "bg-card font-medium text-foreground shadow-xs"
                      : "text-muted-foreground hover:text-foreground",
                  )}
                >
                  {d.status === s.value && <Check className="h-3.5 w-3.5 text-leman" aria-hidden />}
                  {s.short}
                </button>
              ))}
            </div>
          </div>

          {closing && d.status !== "conclue" && (
            <div className="space-y-3 rounded-lg border p-4 sm:p-5">
              <p className="text-[15px] font-semibold tracking-[-0.01em]">Conclure : {d.attribution ? "la commission est calculée sur le prix final" : "bravo !"}</p>
              <label className="block">
                <span className="mb-1.5 block text-[13px] font-medium">Prix final (vente ou loyer signé)</span>
                <Input value={salePrice ? formatNumber(priceNum) : ""} onChange={(e) => setSalePrice(e.target.value)} inputMode="numeric"
                  placeholder="0" className="tabular-nums" containerClassName="sm:max-w-[240px]" trailing={<span className="pr-2 text-[13px] text-muted-foreground">CHF</span>} />
              </label>
              {terms && (
                <p className="text-[13px]">
                  Commission due à <strong className="font-semibold">{d.attribution?.apporteurName}</strong> :{" "}
                  <strong className="font-semibold tabular-nums text-laiton">{due !== null ? chf(due) : "indiquez le prix"}</strong>
                  {due !== null ? <span className="text-muted-foreground"> (dont 12 % E-Dome ; l&apos;apporteur touche {chf(netForApporteur(due))})</span> : null}
                </p>
              )}
              <p className="text-[12px] text-muted-foreground">Définitif : une vente conclue ne peut plus être modifiée (correction sur demande).</p>
              <div className="flex flex-wrap gap-2">
                <Button size="sm" className="max-md:h-11" disabled={isPending || (terms?.kind === "pourcentage" && !priceNum)} onClick={() => move("conclue", priceNum || undefined)}>
                  Confirmer la vente
                </Button>
                <Button size="sm" variant="ghost" className="max-md:h-11" onClick={() => { setClosing(false); setSalePrice(""); }}>Annuler</Button>
              </div>
            </div>
          )}

          {/* Offres et étapes jusqu'à l'acte (vente) */}
          {d.property.transactionType === "vente" && ["en-cours", "visite", "offre", "conclue"].includes(d.status) && (
            <DealPanel
              inquiryId={d.id}
              title={d.property.title}
              status={d.status}
              askingPrice={d.property.price ?? 0}
              onConclude={(price) => { if (price) setSalePrice(String(price)); setClosing(true); }}
              onChanged={() => { router.refresh(); void listDemandeEvents(d.id).then(setEvents); }}
            />
          )}
        </div>

        {/* Note */}
        <div className="p-5 sm:p-6">
          <label htmlFor={`note-${d.id}`} className="mb-2.5 block text-[13px] font-semibold">Note privée <span className="font-normal text-muted-foreground">· visible par vous seul</span></label>
          <div className="flex gap-2">
            <Input
              id={`note-${d.id}`}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              onKeyDown={(e) => { if (e.key === "Enter" && note.trim()) saveNote(); }}
              placeholder="Rappeler jeudi, budget confirmé…"
              className="min-w-0"
            />
            <Button variant="outline" className="shrink-0" disabled={!note.trim() || isPending} onClick={saveNote}>
              <Plus className="h-4 w-4" aria-hidden /> Ajouter
            </Button>
          </div>
        </div>

        {/* Historique */}
        <div className="p-5 sm:p-6">
          <h3 className="mb-3 text-[13px] font-semibold">Historique</h3>
          {events === null ? (
            <div className="space-y-2" role="status" aria-label="Chargement…">
              <div className="skeleton h-4 w-2/3 rounded" />
              <div className="skeleton h-4 w-1/2 rounded" />
            </div>
          ) : events.length === 0 ? (
            <p className="text-[13px] text-muted-foreground">Aucun événement enregistré.</p>
          ) : (
            <ol className="space-y-3">
              {events.map((e, i) => (
                <li key={e.id} className="relative flex gap-3 text-[13px]">
                  <span className="relative flex w-2 shrink-0 justify-center" aria-hidden>
                    <span className="mt-1.5 h-2 w-2 rounded-full bg-border-strong" />
                    {i < events.length - 1 && <span className="absolute top-4 -bottom-3 w-px bg-border" />}
                  </span>
                  <span className="min-w-0">
                    <EventLine e={e} />
                    <span className="block text-[12px] text-muted-foreground">
                      {new Date(e.createdAt).toLocaleString("fr-CH", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}
                    </span>
                  </span>
                </li>
              ))}
            </ol>
          )}
          <p className="mt-4 text-[12px] text-muted-foreground">
            Horodaté et conservé : la trace de qui a amené qui, et quand.
          </p>
        </div>
      </div>
    </div>
  );
}

function EventLine({ e }: { e: DemandeEvent }) {
  if (e.kind === "creee") {
    const kind = String(e.data.kind ?? "contact");
    return (
      <span>
        {kind === "apport" ? "Mise en relation acceptée — demande créée" : kind === "visite" ? "Demande de visite reçue" : "Message reçu"}
      </span>
    );
  }
  if (e.kind === "statut") {
    const to = String(e.data.to ?? "") as DemandeStatus;
    return <span>Statut : <strong className="font-medium">{STATUS_LABEL[to] ?? to}</strong>{e.actorName ? <span className="text-muted-foreground"> · {e.actorName}</span> : ""}</span>;
  }
  return (
    <span className="inline-flex items-start gap-1.5">
      <StickyNote className="mt-0.5 h-3.5 w-3.5 shrink-0 text-muted-foreground" aria-hidden />
      <span className="whitespace-pre-line">{String(e.data.text ?? "")}</span>
    </span>
  );
}

/* ── États ──────────────────────────────────────────────────────────────── */

function EmptyInbox({ hasPending }: { hasPending: boolean }) {
  if (hasPending) return null;
  /* Sans cadre (DESIGN.md v2 §5.9) : une phrase, deux actions, puis le
     parcours réel d'une demande, posé sur la grille. */
  return (
    <section aria-labelledby="vide-t" className="border-t pt-8">
      <div className="max-w-xl">
        <h2 id="vide-t" className="text-[18px] font-semibold leading-[1.3] tracking-[-0.01em] md:text-[20px]">Aucune demande pour l&apos;instant</h2>
        <p className="mt-2 text-[15px] leading-relaxed text-muted-foreground">
          Les demandes arrivent ici quand quelqu&apos;un écrit ou demande une visite sur l&apos;un de vos biens. Proposez
          une commission d&apos;apport : les apporteurs vous amèneront des contacts.
        </p>
        <div className="mt-6 flex flex-wrap gap-2">
          <Button asChild>
            <Link href="/publier"><Plus className="h-4 w-4" aria-hidden /> Publier un bien</Link>
          </Button>
          <Button asChild variant="outline">
            <Link href="/mes-biens"><Building2 className="h-4 w-4" aria-hidden /> Mes biens et commissions</Link>
          </Button>
        </div>
      </div>

      <h3 className="mt-12 text-[13px] font-semibold">Le parcours d&apos;une demande</h3>
      <ol className="mt-3 grid grid-cols-2 gap-x-6 gap-y-5 sm:grid-cols-5">
        {STATUS_FLOW.filter((s) => s.value !== "fermee").map((s, i) => (
          <li key={s.value} className="border-t pt-3">
            <span className="num text-[13px] font-medium text-muted-foreground">{String(i + 1).padStart(2, "0")}</span>
            <p className="mt-1 text-[14px] font-medium">{s.label}</p>
            {s.value === "conclue" && <p className="mt-0.5 text-[12.5px] text-muted-foreground">Commission calculée</p>}
          </li>
        ))}
      </ol>
    </section>
  );
}

function MigrationNotice() {
  return (
    <div role="status" className="mb-6 flex items-start gap-3 rounded-lg border bg-card p-4 text-[13px]">
      <Database className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />
      <p>
        <strong className="font-semibold">Base à mettre à jour.</strong> La boîte des demandes attend la migration{" "}
        <code className="rounded bg-subtle px-1 font-mono">supabase/migrations/002_demandes.sql</code> (Supabase → SQL Editor → Run).
      </p>
    </div>
  );
}

/** Le règlement créé à la conclusion (ou à l'acceptation) : où le traiter. */
function SettlementLink() {
  return (
    <Link href="/reglements" className="inline-flex items-center font-medium text-leman underline underline-offset-2 max-md:min-h-11">
      Voir le règlement
    </Link>
  );
}
