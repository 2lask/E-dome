"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ShareButton } from "@/components/listing/share-button";
import { DiffusionKit } from "@/components/publish/diffusion-kit";
import { ShareKit } from "@/components/share/share-kit";
import { Plus, Eye, Pencil, Trash2, Coins, Check, Circle, Building2, Truck, QrCode, ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { StatusBadge } from "@/components/ui/status-badge";
import { PageHeader } from "@/components/ui/page-header";
import { StatCard, StatGrid } from "@/components/ui/stat-card";
import { useToast } from "@/components/ui/toast";
import { deleteMyProperty } from "@/lib/supabase/property-actions";
import { setMyPrime, liftMyPrime } from "@/lib/supabase/prime-actions";
import { coverOf, primeEligible, type MyProperty } from "@/lib/my-property";
import { CommissionEditor } from "@/components/commission/commission-editor";
import { commissionLabel, defaultTerms, dueLabel, estimateChf, netForApporteur, validateTerms, type CommissionTerms } from "@/lib/commission";
import { PRICE_UNIT, TX_LABEL, chfPrice } from "@/components/listing/listing-card";
import { formatNumber } from "@/lib/format";
import { cn } from "@/lib/utils";

/* ── Mes biens (REBUILD.md §6) ───────────────────────────────────────────────

   Pour chaque annonce : sa qualité (ce qui manque pour recevoir des
   demandes), ses demandes, sa prime — modifiable sur place — et les actions
   Voir · Modifier · Retirer. Tout est réel ; un compte neuf voit un chemin. */

export interface ListingStats {
  demandes: number;
  pending: number;
}

function qualityOf(p: MyProperty, prime: CommissionTerms | null) {
  return [
    { ok: p.images.length >= 3, label: "3 photos" },
    { ok: p.title.trim().length >= 20, label: "Titre descriptif" },
    { ok: p.description.trim().length >= 250, label: "Description complète" },
    { ok: p.area > 0, label: "Surface" },
    { ok: !primeEligible(p.transactionType) || !!prime, label: "Commission" },
  ];
}

export function MyListings({
  biens,
  primes,
  stats,
}: {
  biens: MyProperty[];
  primes: Record<string, CommissionTerms>;
  stats: Record<string, ListingStats>;
}) {
  const activePrimes = Object.keys(primes).length;
  const openDemandes = Object.values(stats).reduce((s, x) => s + x.demandes + x.pending, 0);
  const toDecide = Object.values(stats).reduce((s, x) => s + x.pending, 0);
  const leaving = biens.find((p) => p.analytics?.reprise === true);

  return (
    <div className="mx-auto w-full max-w-6xl">
      <PageHeader
        className="mb-8"
        title="Mes biens"
        description={
          biens.length === 0
            ? "Vos annonces, leur qualité et leurs commissions d'apport, au même endroit."
            : "Chaque annonce, ce qui lui manque pour recevoir des demandes, et la commission proposée aux apporteurs."
        }
        actions={
          <Button asChild>
            <Link href="/publier"><Plus className="h-4 w-4" aria-hidden /> Publier un bien</Link>
          </Button>
        }
      />

      {biens.length > 0 && (
        <StatGrid cols={3} className="mb-10">
          <StatCard label={`Annonce${biens.length > 1 ? "s" : ""} en ligne`} value={formatNumber(biens.length)} />
          <StatCard
            label={`Commission${activePrimes > 1 ? "s" : ""} active${activePrimes > 1 ? "s" : ""}`}
            value={formatNumber(activePrimes)}
            hint={`sur ${formatNumber(biens.filter((b) => primeEligible(b.transactionType)).length)} bien${biens.length > 1 ? "s" : ""} éligible${biens.length > 1 ? "s" : ""}`}
          />
          <StatCard
            label={`Demande${openDemandes > 1 ? "s" : ""} en cours`}
            value={formatNumber(openDemandes)}
            hint={toDecide > 0 ? `dont ${formatNumber(toDecide)} à décider` : undefined}
            className="col-span-2 md:col-span-1"
          />
        </StatGrid>
      )}

      {biens.length === 0 ? (
        <Card className="grid gap-8 p-5 sm:p-8 lg:grid-cols-[1fr_1.1fr] lg:items-start">
          <div>
            <Building2 className="h-6 w-6 text-muted-foreground" aria-hidden />
            <h2 className="mt-4 text-[18px] font-semibold leading-[1.3] tracking-[-0.01em] md:text-[20px]">Aucune annonce pour l&apos;instant</h2>
            <p className="mt-2 max-w-md text-[15px] leading-relaxed text-muted-foreground md:text-sm">
              Publiez votre bien gratuitement. Proposez une commission d&apos;apport : les apporteurs le recommandent
              avec leur lien, et rien n&apos;est dû sans vente.
            </p>
            <Button asChild className="mt-6">
              <Link href="/publier">Publier mon premier bien <ArrowRight className="h-4 w-4" aria-hidden /></Link>
            </Button>
          </div>
          <ol className="divide-y rounded-lg border">
            {EMPTY_STEPS.map((s, i) => (
              <li key={s.title} className="flex gap-4 p-4">
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full border text-[12px] font-medium tabular-nums text-muted-foreground">{i + 1}</span>
                <span className="min-w-0">
                  <span className="block text-sm font-medium">{s.title}</span>
                  <span className="mt-0.5 block text-[13px] leading-snug text-muted-foreground">{s.body}</span>
                </span>
              </li>
            ))}
          </ol>
        </Card>
      ) : (
        <section aria-labelledby="mes-annonces-t">
          <div className="mb-4 flex items-baseline justify-between gap-3">
            <h2 id="mes-annonces-t" className="text-[18px] font-semibold leading-[1.3] tracking-[-0.01em] md:text-[20px]">Annonces</h2>
            <span className="text-[13px] tabular-nums text-muted-foreground">{formatNumber(biens.length)} en ligne</span>
          </div>
          <ul className="space-y-4">
            {biens.map((p) => (
              <li key={p.id}>
                <ListingRow p={p} prime={primes[p.id] ?? null} stats={stats[p.id] ?? { demandes: 0, pending: 0 }} />
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* Celui qui remet son bail déménage : le bon moment pour le nettoyage de fin de bail. */}
      {leaving && (
        <Link
          href={`/demenagement?depuis=${encodeURIComponent(leaving.city)}&service=nettoyage,demenagement&bien=${leaving.id}`}
          className="mt-6 flex items-center gap-3 rounded-xl border bg-card p-4 transition-colors hover:border-border-strong"
        >
          <Truck className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />
          <span className="flex-1 text-sm">
            <span className="font-medium">Vous déménagez ?</span>{" "}
            <span className="text-muted-foreground">Nettoyage de fin de bail, déménageurs : jusqu&apos;à trois devis gratuits.</span>
          </span>
          <span className="inline-flex shrink-0 items-center gap-1 text-[13px] font-medium text-leman">
            Demander <ArrowRight className="h-3.5 w-3.5" aria-hidden />
          </span>
        </Link>
      )}
    </div>
  );
}

/* Le parcours d'un vendeur, pour un compte neuf : des étapes, aucun chiffre. */
const EMPTY_STEPS = [
  { title: "Publiez votre bien", body: "Photos, prix et description : l'annonce est en ligne dès l'envoi, gratuitement." },
  { title: "Proposez une commission", body: "Les apporteurs recommandent votre bien avec un lien tracé. Rien n'est dû sans vente." },
  { title: "Recevez les demandes", body: "Contacts, visites et leads apportés arrivent dans vos Demandes, avec leur origine." },
];

function ListingRow({ p, prime, stats }: { p: MyProperty; prime: CommissionTerms | null; stats: ListingStats }) {
  const router = useRouter();
  const { addToast } = useToast();
  const [isPending, startTransition] = useTransition();
  const [editingPrime, setEditingPrime] = useState(false);
  const [terms, setTerms] = useState<CommissionTerms>(prime ?? defaultTerms(p.transactionType, p.price));
  const [accepted, setAccepted] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [kitOpen, setKitOpen] = useState(false);
  const quality = qualityOf(p, prime);
  const score = quality.filter((q) => q.ok).length;
  const eligible = primeEligible(p.transactionType);
  const estimate = prime ? estimateChf(prime, p.price) : null;

  const savePrime = () =>
    startTransition(async () => {
      const res = await setMyPrime(p.id, terms, accepted);
      if (!res.ok) { addToast(res.error ?? "La commission n'a pas pu être enregistrée.", "error"); return; }
      addToast(`Commission active : ${commissionLabel(terms)}.`, "success");
      setEditingPrime(false);
      setAccepted(false);
      router.refresh();
    });
  const removePrime = () =>
    startTransition(async () => {
      const res = await liftMyPrime(p.id);
      if (!res.ok) { addToast("La commission n'a pas pu être retirée.", "error"); return; }
      addToast("Commission retirée.", "info");
      router.refresh();
    });
  const remove = () =>
    startTransition(async () => {
      const res = await deleteMyProperty(p.id);
      if (!res.ok) {
        addToast(
          res.error === "verrouille"
            ? "Cette annonce est liée à une commission due : elle est conservée comme preuve. Contactez-nous pour la clore."
            : res.error === "lead-apporte"
              ? "Un apporteur suit un contact ouvert sur ce bien : l'annonce ne peut pas être supprimée. Clôturez ce contact dans Demandes, ou modifiez l'annonce pour la marquer vendue, louée ou réservée."
              : "L'annonce n'a pas pu être retirée.",
          "error",
        );
        setConfirmDelete(false);
        return;
      }
      addToast("Annonce retirée.", "info");
      router.refresh();
    });

  const tool = "max-md:h-11";
  const missing = quality.filter((q) => !q.ok);
  const open = stats.demandes + stats.pending;

  return (
    <Card className="overflow-hidden">
      <div className="grid gap-4 p-4 sm:grid-cols-[176px_minmax(0,1fr)] sm:gap-5 sm:p-5 lg:grid-cols-[176px_minmax(0,1fr)_260px]">
        <Link href={`/explorer/${p.id}`} className="block overflow-hidden rounded-lg border bg-subtle" tabIndex={-1} aria-hidden>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={coverOf(p)} alt="" className="aspect-[16/9] w-full object-cover sm:aspect-[4/3]" />
        </Link>

        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-1.5">
            <StatusBadge tone="success" dot>En ligne</StatusBadge>
            <Badge variant="outline">{TX_LABEL[p.transactionType]}</Badge>
            {p.analytics?.reprise === true && <Badge variant="outline">Reprise de bail</Badge>}
          </div>
          <Link href={`/explorer/${p.id}`} className="mt-2.5 block truncate text-[15px] font-semibold leading-snug tracking-[-0.01em] hover:underline">{p.title}</Link>
          <p className="mt-0.5 truncate text-[13px] text-muted-foreground">
            {p.city}
            {p.area > 0 && <> · <span className="tabular-nums">{p.area} m²</span></>}
            {p.bedrooms > 0 && <> · {p.bedrooms} chambre{p.bedrooms > 1 ? "s" : ""}</>}
          </p>
          <p className="mt-3 text-[15px] font-semibold tabular-nums">
            {chfPrice(p.price)}
            <span className="font-normal text-muted-foreground">{PRICE_UNIT[p.transactionType]}</span>
          </p>
        </div>

        {/* Indicateurs de la ligne : demandes et qualité. */}
        <div className="grid grid-cols-2 gap-3 sm:col-span-2 lg:col-span-1 lg:grid-cols-1 lg:content-start">
          <Link
            href="/demandes"
            className="flex min-h-11 items-center justify-between gap-2 rounded-lg border px-3 py-2.5 transition-colors hover:border-border-strong"
          >
            <span className="min-w-0">
              <span className="block text-[12px] text-muted-foreground">Demandes en cours</span>
              <span className="mt-0.5 block text-[15px] font-semibold tabular-nums">
                {formatNumber(stats.demandes)}
                {stats.pending > 0 && <span className="ml-1.5 text-[12px] font-medium text-[var(--warning-text)]">· {stats.pending} à décider</span>}
              </span>
            </span>
            <ArrowRight className={cn("h-4 w-4 shrink-0", open > 0 ? "text-leman" : "text-muted-foreground")} aria-hidden />
          </Link>
          <div className="rounded-lg border px-3 py-2.5" title={missing.map((q) => q.label).join(", ") || "Annonce complète"}>
            <span className="block text-[12px] text-muted-foreground">Qualité de l&apos;annonce</span>
            <span className="mt-0.5 flex items-center gap-3">
              <span className="text-[15px] font-semibold tabular-nums">{score}/{quality.length}</span>
              <span className="flex flex-1 gap-1" aria-hidden>
                {quality.map((q) => (
                  <span key={q.label} className={cn("h-1.5 flex-1 rounded-full", q.ok ? "bg-leman" : "bg-subtle")} />
                ))}
              </span>
            </span>
          </div>
        </div>
      </div>

      {/* Actions : une barre d'outils, comme dans un tableau de bord. */}
      <div className="grid grid-cols-2 gap-2 border-t px-4 py-3 sm:flex sm:flex-wrap sm:items-center sm:px-5">
        <Button asChild size="sm" variant="outline" className={tool}><Link href={`/explorer/${p.id}`}><Eye className="h-4 w-4" aria-hidden /> Voir</Link></Button>
        <ShareButton path={`/explorer/${p.id}`} title={p.title} text={`${p.title} à ${p.city}`} propertyId={p.id} className={tool} />
        <Button size="sm" variant="outline" className={tool} onClick={() => setKitOpen(true)}><QrCode className="h-4 w-4" aria-hidden /> QR et messages</Button>
        {kitOpen && (
          <ShareKit open={kitOpen} onOpenChange={setKitOpen} propertyId={p.id} url={`${window.location.origin}/explorer/${p.id}`}
            title={p.title} city={p.city} cover={coverOf(p)}
            priceLabel={`${chfPrice(p.price)}${PRICE_UNIT[p.transactionType]}`}
            facts={[p.bedrooms > 0 ? `${p.bedrooms} chambre${p.bedrooms > 1 ? "s" : ""}` : "", p.area > 0 ? `${p.area} m²` : ""].filter(Boolean).join(" · ") || undefined} />
        )}
        <Button asChild size="sm" variant="outline" className={tool}><Link href={`/publier?edit=${p.id}`}><Pencil className="h-4 w-4" aria-hidden /> Modifier</Link></Button>
        <span className="hidden flex-1 sm:block" aria-hidden />
        {confirmDelete ? (
          <span className="col-span-2 flex flex-wrap items-center justify-end gap-2">
            <Button size="sm" variant="ghost" className={tool} onClick={() => setConfirmDelete(false)}>Annuler</Button>
            <Button size="sm" variant="destructive" className={tool} disabled={isPending} onClick={remove}>Confirmer le retrait</Button>
          </span>
        ) : (
          <Button size="sm" variant="ghost" className={cn(tool, "col-span-2 text-muted-foreground hover:text-[var(--danger-text)]")} onClick={() => setConfirmDelete(true)}>
            <Trash2 className="h-4 w-4" aria-hidden /> Retirer
          </Button>
        )}
      </div>

      {/* Qualité : ce qui manque */}
      {missing.length > 0 && (
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 border-t px-4 py-3 text-[13px] sm:px-5">
          <span className="font-medium">Pour recevoir plus de demandes</span>
          {missing.map((q) => (
            <span key={q.label} className="inline-flex items-center gap-1.5 text-muted-foreground">
              <Circle className="h-3 w-3" aria-hidden /> {q.label}
            </span>
          ))}
          <Link href={`/publier?edit=${p.id}`} className="ml-auto inline-flex min-h-11 items-center gap-1 font-medium text-leman hover:underline sm:min-h-0">
            Compléter <ArrowRight className="h-3.5 w-3.5" aria-hidden />
          </Link>
        </div>
      )}

      {/* Commission */}
      {eligible && (
        <div className="border-t px-4 py-3.5 sm:px-5">
          {editingPrime ? (
            <div className="space-y-3 py-1">
              <CommissionEditor tx={p.transactionType} price={p.price} value={terms} onChange={setTerms} accepted={accepted} onAccept={setAccepted} />
              <div className="flex flex-wrap gap-2">
                <Button size="sm" className={tool} disabled={!!validateTerms(terms, p.transactionType, p.price) || !accepted || isPending} onClick={savePrime}>
                  <Check className="h-4 w-4" aria-hidden /> {prime ? "Mettre à jour" : "Activer la commission"}
                </Button>
                <Button size="sm" variant="ghost" className={tool} onClick={() => { setEditingPrime(false); setTerms(prime ?? defaultTerms(p.transactionType, p.price)); }}>Annuler</Button>
              </div>
            </div>
          ) : prime ? (
            <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
              <p className="min-w-[12rem] flex-1 text-[13px] leading-relaxed">
                <span className="text-muted-foreground">Commission d&apos;apport </span>
                <strong className="font-semibold tabular-nums text-laiton">{commissionLabel(prime)}</strong>
                {prime.kind === "pourcentage" && estimate ? <span className="tabular-nums text-laiton"> (≈ {formatNumber(Math.round(estimate))} CHF)</span> : null}
                <span className="text-muted-foreground"> · {dueLabel(prime, p.transactionType)} · l&apos;apporteur touche {estimate ? `${formatNumber(Math.round(netForApporteur(estimate)))} CHF net` : "88 %"}</span>
              </p>
              <span className="flex gap-1">
                <Button size="sm" variant="ghost" className={tool} aria-label="Modifier la commission" onClick={() => setEditingPrime(true)}>Modifier</Button>
                <Button size="sm" variant="ghost" className={cn(tool, "text-muted-foreground")} aria-label="Retirer la commission" disabled={isPending} onClick={removePrime}>Retirer</Button>
              </span>
            </div>
          ) : (
            <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
              <p className="min-w-[12rem] flex-1 text-[13px] text-muted-foreground">
                <span className="font-medium text-foreground">Aucune commission.</span> Sans commission, les apporteurs ne recommandent pas ce bien. Rien n&apos;est dû sans vente.
              </p>
              <Button size="sm" variant="outline" className={tool} onClick={() => setEditingPrime(true)}>
                <Coins className="h-4 w-4" aria-hidden /> Proposer une commission
              </Button>
            </div>
          )}
        </div>
      )}
      <DiffusionKit p={p} />
    </Card>
  );
}
