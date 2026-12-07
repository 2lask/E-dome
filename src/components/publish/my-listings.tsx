"use client";

import { useState } from "react";
import { useAction } from "@/lib/use-action";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ShareButton } from "@/components/listing/share-button";
import { DiffusionKit } from "@/components/publish/diffusion-kit";
import { PropertyThumb } from "@/components/publish/property-thumb";
import { ShareKit } from "@/components/share/share-kit";
import { Plus, Pencil, Trash2, Check, Circle, Truck, QrCode, ArrowRight, ChevronDown, ExternalLink } from "lucide-react";
import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/ui/page-header";
import { StatCard } from "@/components/ui/stat-card";
import { useToast } from "@/components/ui/toast";
import type { Withdrawal } from "@/lib/supabase/trust-actions";
import { REPORT_REASON_SHORT } from "@/lib/trust";
import { deleteMyProperty } from "@/lib/supabase/property-actions";
import { setMyPrime, liftMyPrime } from "@/lib/supabase/prime-actions";
import { coverOf, primeEligible, type MyProperty } from "@/lib/my-property";
import { CommissionEditor } from "@/components/commission/commission-editor";
import { commissionLabel, defaultTerms, dueLabel, estimateChf, netForApporteur, validateTerms, type CommissionTerms } from "@/lib/commission";
import { PRICE_UNIT, TX_LABEL, chfPrice } from "@/components/listing/listing-card";
import { formatLocality, formatRooms } from "@/lib/swiss-listing";
import { formatNumber } from "@/lib/format";
import { cn } from "@/lib/utils";

/* ── Mes biens (DESIGN.md v2, référence : Linear) ────────────────────────────

   Une liste dense, une ligne par annonce : vignette, titre et méta, prix,
   demandes en cours, qualité, commission, actions. Le reste (commission
   modifiable, ce qui manque, diffusion) se déplie sous la ligne. Les chiffres
   clés tiennent dans une rangée sans cadre. Tout est réel ; un compte neuf
   voit un chemin, posé sur la grille, sans cadre. */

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

/* Colonnes de la liste sur grand écran (en-tête et lignes partagent la grille). */
const COLS = "lg:grid lg:grid-cols-[minmax(0,1fr)_112px_96px_92px_150px_auto] lg:items-center lg:gap-5";

export function MyListings({
  biens,
  primes,
  stats,
  withdrawn = {},
}: {
  biens: MyProperty[];
  primes: Record<string, CommissionTerms>;
  stats: Record<string, ListingStats>;
  /** Annonces retirées par l'équipe : invisibles des autres. */
  withdrawn?: Record<string, Withdrawal>;
}) {
  const offline = biens.filter((b) => withdrawn[b.id]);
  const online = biens.length - offline.length;
  const activePrimes = Object.keys(primes).length;
  const eligible = biens.filter((b) => primeEligible(b.transactionType)).length;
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
            : "Vos annonces en ligne, ce qui leur manque pour recevoir des demandes, et la commission proposée aux apporteurs."
        }
        actions={
          biens.length > 0 ? (
            <Button asChild>
              <Link href="/publier"><Plus className="h-4 w-4" aria-hidden /> Publier un bien</Link>
            </Button>
          ) : undefined
        }
      />

      {biens.length === 0 ? (
        <EmptyListings />
      ) : (
        <>
          {offline.length > 0 && (
            <section aria-label="Annonces retirées par l'équipe" className="mb-8 space-y-3">
              {offline.map((b) => (
                <div key={b.id} className="rounded-xl border border-[color-mix(in_srgb,var(--danger)_20%,transparent)] chip-danger-soft p-4 text-[14px] leading-relaxed">
                  <p className="font-semibold">« {b.title} » a été retirée du site</p>
                  <p className="mt-1">
                    Motif : {REPORT_REASON_SHORT[withdrawn[b.id].reason].toLowerCase()}. Vous seul la voyez encore.
                    {" "}Corrigez l&apos;annonce, puis <Link href="/contact" className="font-medium underline underline-offset-2">écrivez-nous</Link> pour la remettre en ligne.
                  </p>
                  {withdrawn[b.id].note && <p className="mt-2 whitespace-pre-line border-t border-current/15 pt-2">{withdrawn[b.id].note}</p>}
                </div>
              ))}
            </section>
          )}

          {/* Chiffres clés : une rangée sans cadre (Stripe Home). */}
          <div className="mb-8 grid grid-cols-3 divide-x border-y py-4 sm:py-5">
            <StatCard bare className="pr-3 sm:pr-6" label={online > 1 ? "Annonces" : "Annonce"} value={formatNumber(online)} hint="en ligne" />
            <StatCard
              bare
              className="px-3 sm:px-6"
              label={activePrimes > 1 ? "Commissions" : "Commission"}
              value={formatNumber(activePrimes)}
              hint={`sur ${formatNumber(eligible)} bien${eligible > 1 ? "s" : ""} éligible${eligible > 1 ? "s" : ""}`}
            />
            <StatCard
              bare
              className="pl-3 sm:pl-6"
              label={openDemandes > 1 ? "Demandes" : "Demande"}
              value={formatNumber(openDemandes)}
              hint={toDecide > 0 ? `dont ${formatNumber(toDecide)} à décider` : "en cours"}
            />
          </div>

          <section aria-labelledby="mes-annonces-t">
            <div className="mb-3 flex items-baseline justify-between gap-3">
              <h2 id="mes-annonces-t" className="text-[18px] font-semibold leading-[1.3] tracking-[-0.01em] md:text-[20px]">Annonces</h2>
              <span className="num text-[13px] text-muted-foreground">{formatNumber(online)} en ligne</span>
            </div>
            <div className="overflow-hidden rounded-xl border bg-card">
              <div aria-hidden className={cn("hidden border-b bg-subtle/60 px-5 py-2.5 text-[12px] font-medium text-muted-foreground", COLS)}>
                <span>Annonce</span>
                <span className="text-right">Prix</span>
                <span>Demandes</span>
                <span>Qualité</span>
                <span>Commission</span>
                <span className="w-[176px]" />
              </div>
              <ul className="divide-y">
                {biens.map((p) => (
                  <li key={p.id}>
                    <ListingRow p={p} prime={primes[p.id] ?? null} stats={stats[p.id] ?? { demandes: 0, pending: 0 }} />
                  </li>
                ))}
              </ul>
            </div>
          </section>
        </>
      )}

      {/* Celui qui remet son bail déménage : le bon moment pour le nettoyage de fin de bail. */}
      {leaving && (
        <Link
          href={`/demenagement?depuis=${encodeURIComponent(leaving.city)}&service=nettoyage,demenagement&bien=${leaving.id}`}
          className="group mt-6 flex min-h-11 items-center gap-3 rounded-xl border bg-card px-4 py-3 transition-colors hover:border-border-strong sm:px-5"
        >
          <Truck className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />
          <span className="flex-1 text-[14px]">
            <span className="font-medium">Vous déménagez ?</span>{" "}
            <span className="text-muted-foreground">Nettoyage de fin de bail, déménageurs : jusqu&apos;à trois devis gratuits.</span>
          </span>
          <span className="inline-flex shrink-0 items-center gap-1 text-[13px] font-medium text-leman">
            Demander <ArrowRight className="h-3.5 w-3.5 transition-transform duration-150 group-hover:translate-x-0.5" aria-hidden />
          </span>
        </Link>
      )}
    </div>
  );
}

/* Compte neuf : une phrase, une action, puis le parcours en trois temps posé
   sur la grille, chaque colonne ouverte par un filet (aucun cadre). */
const EMPTY_STEPS = [
  { title: "Publiez votre bien", body: "Photos, prix et description : l'annonce est en ligne dès l'envoi, gratuitement." },
  { title: "Proposez une commission", body: "Les apporteurs recommandent votre bien avec un lien tracé. Rien n'est dû sans vente." },
  { title: "Recevez les demandes", body: "Contacts, visites et leads apportés arrivent dans vos Demandes, avec leur origine." },
];

function EmptyListings() {
  return (
    <section aria-labelledby="vide-t" className="border-t pt-8">
      <div className="max-w-xl">
        <h2 id="vide-t" className="text-[18px] font-semibold leading-[1.3] tracking-[-0.01em] md:text-[20px]">Aucune annonce pour l&apos;instant</h2>
        <p className="mt-2 text-[15px] leading-relaxed text-muted-foreground">
          Publiez votre bien gratuitement. Proposez une commission d&apos;apport : les apporteurs le recommandent avec
          leur lien, et rien n&apos;est dû sans vente.
        </p>
        <Button asChild className="mt-6">
          <Link href="/publier">Publier mon premier bien <ArrowRight className="h-4 w-4" aria-hidden /></Link>
        </Button>
      </div>
      <ol className="mt-12 grid gap-8 sm:grid-cols-3 sm:gap-6">
        {EMPTY_STEPS.map((s, i) => (
          <li key={s.title} className="border-t pt-4">
            <span className="num text-[13px] font-medium text-muted-foreground">{String(i + 1).padStart(2, "0")}</span>
            <p className="mt-2 text-[15px] font-semibold tracking-[-0.01em]">{s.title}</p>
            <p className="mt-1 max-w-[34ch] text-[13.5px] leading-relaxed text-muted-foreground">{s.body}</p>
          </li>
        ))}
      </ol>
    </section>
  );
}

function ListingRow({ p, prime, stats }: { p: MyProperty; prime: CommissionTerms | null; stats: ListingStats }) {
  const router = useRouter();
  const { addToast } = useToast();
  const [isPending, startTransition] = useAction();
  const [open, setOpen] = useState(false);
  const [editingPrime, setEditingPrime] = useState(false);
  const [terms, setTerms] = useState<CommissionTerms>(prime ?? defaultTerms(p.transactionType, p.price));
  const [accepted, setAccepted] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [kitOpen, setKitOpen] = useState(false);
  const quality = qualityOf(p, prime);
  const score = quality.filter((q) => q.ok).length;
  const missing = quality.filter((q) => !q.ok);
  const eligible = primeEligible(p.transactionType);
  const estimate = prime ? estimateChf(prime, p.price) : null;
  const reprise = p.analytics?.reprise === true;
  const cover = coverOf(p) || null;
  const panelId = `bien-${p.id}-details`;
  const facts = [
    reprise ? "Reprise de bail" : TX_LABEL[p.transactionType],
    formatLocality(p.postalCode, p.city),
    p.rooms ? formatRooms(p.rooms) : null,
    p.area > 0 ? `${formatNumber(p.area)} m²` : null,
  ].filter(Boolean) as string[];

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

  /* Cibles de 44 px sur mobile, 36 px dans la ligne dense du bureau. */
  const tool = "max-lg:h-11";
  const iconTool = "max-lg:h-11 max-lg:w-11 text-muted-foreground hover:text-foreground";

  return (
    <div className={cn(open && "bg-paper/40")}>
      <div className={cn("px-4 py-4 sm:px-5 lg:py-3", COLS)}>
        {/* Annonce */}
        <div className="flex min-w-0 items-center gap-3.5">
          <Link href={`/explorer/${p.id}`} tabIndex={-1} aria-hidden className="shrink-0">
            <PropertyThumb src={cover} className="h-[54px] w-[72px] lg:h-12 lg:w-16" />
          </Link>
          <div className="min-w-0 flex-1">
            <Link
              href={`/explorer/${p.id}`}
              className="block truncate text-[14.5px] font-medium leading-snug text-foreground max-lg:-my-3 max-lg:py-3 underline-offset-[3px] hover:underline hover:decoration-border-strong"
            >
              {p.title}
            </Link>
            <p className="num mt-0.5 truncate text-[13px] text-muted-foreground">{facts.join(" · ")}</p>
            <p className="num mt-1 whitespace-nowrap text-[14px] font-semibold tracking-[-0.01em] lg:hidden">
              {chfPrice(p.price)}
              <span className="font-normal text-muted-foreground">{PRICE_UNIT[p.transactionType]}</span>
            </p>
          </div>
        </div>

        {/* Prix (bureau) */}
        <p className="num hidden whitespace-nowrap text-right text-[14px] font-semibold tracking-[-0.01em] lg:block">
          {chfPrice(p.price)}
          {PRICE_UNIT[p.transactionType] && <span className="block text-[12px] font-normal tracking-normal text-muted-foreground">{PRICE_UNIT[p.transactionType].replace(" / ", "par ")}</span>}
        </p>

        {/* Indicateurs : en rangée de trois sous le titre sur mobile, en colonnes sur bureau. */}
        <dl className="mt-3.5 grid grid-cols-3 gap-3 text-[13px] lg:contents">
          <div className="min-w-0">
            <dt className="text-[12px] text-muted-foreground lg:sr-only">Demandes<span className="sr-only"> en cours</span></dt>
            <dd className="mt-0.5 lg:mt-0">
              <Link href="/demandes" className="num inline-flex min-h-11 min-w-11 items-center max-lg:-my-3 lg:min-h-6 lg:min-w-0 gap-1.5 rounded-sm font-medium hover:underline hover:decoration-border-strong hover:underline-offset-[3px]">
                <span className={cn(stats.demandes + stats.pending === 0 && "text-muted-foreground")}>{formatNumber(stats.demandes)}</span>
                {stats.pending > 0 && <span className="text-[12px] font-medium text-[var(--warning-text)]">· {stats.pending} à décider</span>}
              </Link>
            </dd>
          </div>
          <div className="min-w-0">
            <dt className="text-[12px] text-muted-foreground lg:sr-only">Qualité</dt>
            <dd className="mt-1 flex items-center gap-2 lg:mt-0" title={missing.map((q) => q.label).join(", ") || "Annonce complète"}>
              <span className="flex w-12 gap-0.5" aria-hidden>
                {quality.map((q) => (
                  <span key={q.label} className={cn("h-1 flex-1 rounded-full", q.ok ? "bg-leman" : "bg-border")} />
                ))}
              </span>
              <span className="num text-[13px] font-medium">{score}/{quality.length}</span>
            </dd>
          </div>
          <div className="min-w-0">
            <dt className="text-[12px] text-muted-foreground lg:sr-only">Commission</dt>
            <dd className="mt-0.5 lg:mt-0 lg:truncate">
              {!eligible ? (
                <span className="text-muted-foreground">—</span>
              ) : prime ? (
                <span className="num">
                  <span className="font-medium text-laiton">{prime.kind === "pourcentage" ? `${String(prime.ratePct ?? 0).replace(".", ",")} %` : `${formatNumber(prime.amountChf ?? 0)} CHF`}</span>
                  {prime.kind === "pourcentage" && estimate ? <span className="block text-[12px] text-laiton lg:inline lg:text-[13px]"> ≈&nbsp;{formatNumber(Math.round(estimate))}&nbsp;CHF</span> : null}
                </span>
              ) : (
                <span className="text-muted-foreground">Aucune</span>
              )}
            </dd>
          </div>
        </dl>

        {/* Actions de ligne */}
        <div className="mt-3 flex items-center gap-1.5 lg:mt-0 lg:w-[176px] lg:justify-end lg:gap-0.5">
          <Button asChild size="sm" variant="outline" className={cn(tool, "lg:border-transparent lg:bg-transparent lg:hover:bg-subtle")}>
            <Link href={`/publier?edit=${p.id}`}><Pencil className="h-3.5 w-3.5" aria-hidden /> Modifier</Link>
          </Button>
          <Button size="icon-sm" variant="ghost" className={iconTool} aria-label="QR et messages" title="QR et messages" onClick={() => setKitOpen(true)}>
            <QrCode className="h-4 w-4" aria-hidden />
          </Button>
          <Button size="icon-sm" variant="ghost" className={cn(iconTool, "hover:text-[var(--danger-text)]")} aria-label="Retirer" title="Retirer l'annonce" onClick={() => setConfirmDelete(true)}>
            <Trash2 className="h-4 w-4" aria-hidden />
          </Button>
          <Button
            size="sm"
            variant="ghost"
            className={cn(tool, "ml-auto text-muted-foreground hover:text-foreground lg:ml-1 lg:w-9 lg:px-0")}
            aria-expanded={open}
            aria-controls={panelId}
            onClick={() => setOpen((o) => !o)}
          >
            <span className="lg:sr-only">{open ? "Masquer" : "Détails"}</span>
            <ChevronDown className={cn("h-4 w-4 transition-transform duration-150", open && "rotate-180")} aria-hidden />
          </Button>
        </div>
        {kitOpen && (
          <ShareKit open={kitOpen} onOpenChange={setKitOpen} propertyId={p.id} url={`${window.location.origin}/explorer/${p.id}`}
            title={p.title} city={formatLocality(p.postalCode, p.city)} cover={cover ?? undefined}
            priceLabel={`${chfPrice(p.price)}${PRICE_UNIT[p.transactionType]}`}
            facts={[p.rooms ? formatRooms(p.rooms) : p.bedrooms > 0 ? `${p.bedrooms} chambre${p.bedrooms > 1 ? "s" : ""}` : "", p.area > 0 ? `${formatNumber(p.area)} m²` : ""].filter(Boolean).join(" · ") || undefined} />
        )}
      </div>

      {confirmDelete && (
        <div role="alert" className="flex flex-col gap-3 border-t bg-danger-soft/50 px-4 py-3 sm:flex-row sm:items-center sm:justify-between sm:px-5">
          <p className="text-[13px] text-[var(--danger-text)]">
            <span className="font-semibold">Retirer cette annonce ?</span> Elle disparaît de l&apos;Explorer et ses photos sont effacées.
          </p>
          <span className="flex shrink-0 gap-2">
            <Button size="sm" variant="ghost" className={tool} onClick={() => setConfirmDelete(false)}>Annuler</Button>
            <Button size="sm" variant="destructive" className={tool} disabled={isPending} onClick={remove}>Confirmer le retrait</Button>
          </span>
        </div>
      )}

      {/* Détails dépliés : commission, qualité, diffusion. */}
      <div id={panelId} hidden={!open} className="border-t px-4 py-5 sm:px-5 sm:py-6">
        <div className="grid gap-8 lg:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)_minmax(0,1fr)] lg:gap-10">
          {/* Commission */}
          <div className={cn("min-w-0", editingPrime && "lg:col-span-3")}>
            <h3 className="text-[13px] font-semibold">Commission d&apos;apport</h3>
            {!eligible ? (
              <p className="mt-1.5 text-[13px] leading-relaxed text-muted-foreground">Pas de commission sur ce type d&apos;annonce.</p>
            ) : editingPrime ? (
              <div className="mt-3 max-w-2xl space-y-3">
                <CommissionEditor tx={p.transactionType} price={p.price} value={terms} onChange={setTerms} accepted={accepted} onAccept={setAccepted} />
                <div className="flex flex-wrap gap-2">
                  <Button size="sm" className={tool} disabled={!!validateTerms(terms, p.transactionType, p.price) || !accepted || isPending} onClick={savePrime}>
                    <Check className="h-4 w-4" aria-hidden /> {prime ? "Mettre à jour" : "Activer la commission"}
                  </Button>
                  <Button size="sm" variant="ghost" className={tool} onClick={() => { setEditingPrime(false); setTerms(prime ?? defaultTerms(p.transactionType, p.price)); }}>Annuler</Button>
                </div>
              </div>
            ) : prime ? (
              <>
                <p className="mt-1.5 text-[13px] leading-relaxed">
                  <strong className="num font-semibold text-laiton">{commissionLabel(prime)}</strong>
                  {prime.kind === "pourcentage" && estimate ? <span className="num text-laiton"> (≈&nbsp;{formatNumber(Math.round(estimate))}&nbsp;CHF)</span> : null}
                  <span className="text-muted-foreground">, {dueLabel(prime, p.transactionType)}. L&apos;apporteur touche {estimate ? <span className="num">{formatNumber(Math.round(netForApporteur(estimate)))}&nbsp;CHF net</span> : "88 %"}.</span>
                </p>
                <span className="mt-2 flex gap-1">
                  <Button size="sm" variant="outline" className={tool} aria-label="Modifier la commission" onClick={() => setEditingPrime(true)}>Modifier</Button>
                  <Button size="sm" variant="ghost" className={cn(tool, "text-muted-foreground")} aria-label="Retirer la commission" disabled={isPending} onClick={removePrime}>Retirer</Button>
                </span>
              </>
            ) : (
              <>
                <p className="mt-1.5 text-[13px] leading-relaxed text-muted-foreground">
                  Sans commission, les apporteurs ne recommandent pas ce bien. Rien n&apos;est dû sans vente.
                </p>
                <Button size="sm" className={cn(tool, "mt-3")} onClick={() => setEditingPrime(true)}>Proposer une commission</Button>
              </>
            )}
          </div>

          {/* Qualité */}
          {!editingPrime && (
            <div className="min-w-0">
              <h3 className="flex items-baseline justify-between text-[13px] font-semibold">
                Qualité de l&apos;annonce <span className="num font-medium text-muted-foreground">{score}/{quality.length}</span>
              </h3>
              <ul className="mt-2 space-y-1.5">
                {quality.map((q) => (
                  <li key={q.label} className={cn("flex items-center gap-2 text-[13px]", q.ok ? "text-muted-foreground" : "text-foreground")}>
                    {q.ok ? <Check className="h-3.5 w-3.5 shrink-0 text-leman" aria-hidden /> : <Circle className="h-3.5 w-3.5 shrink-0 text-border-strong" aria-hidden />}
                    {q.label}<span className="sr-only">{q.ok ? " : fait" : " : à compléter"}</span>
                  </li>
                ))}
              </ul>
              {missing.length > 0 && (
                <Link href={`/publier?edit=${p.id}`} className="group mt-3 inline-flex min-h-11 items-center gap-1 text-[13px] font-medium text-leman hover:underline lg:min-h-0">
                  Compléter l&apos;annonce <ArrowRight className="h-3.5 w-3.5 transition-transform duration-150 group-hover:translate-x-0.5" aria-hidden />
                </Link>
              )}
            </div>
          )}

          {/* Diffusion */}
          {!editingPrime && (
            <div className="min-w-0">
              <h3 className="text-[13px] font-semibold">Diffusion</h3>
              <div className="mt-2.5 flex flex-wrap gap-2">
                <ShareButton path={`/explorer/${p.id}`} title={p.title} text={`${p.title} à ${p.city}`} propertyId={p.id} className={tool} />
                <Button asChild size="sm" variant="outline" className={tool}>
                  <Link href={`/explorer/${p.id}`}><ExternalLink className="h-3.5 w-3.5" aria-hidden /> Voir l&apos;annonce</Link>
                </Button>
              </div>
              <DiffusionKit p={p} />
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
