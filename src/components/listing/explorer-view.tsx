"use client";

import { useCallback, useEffect, useRef, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AlertCircle, ArrowRight, Compass, Loader2, MapPin, Plus, Search, SearchX, SlidersHorizontal, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { FilterChip } from "@/components/ui/filter-chip";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import { PageHeader } from "@/components/ui/page-header";
import { Pagination } from "@/components/ui/pagination";
import { ListingCard } from "@/components/listing/listing-card";
import { FavoriteButton, FavoritesProvider } from "@/components/listing/favorite-button";
import { CreateAlert, type AlertAvailability } from "@/components/listing/alert-create";
import type { FavoriteState } from "@/lib/supabase/favorite-actions";
import { LAUNCH_CITIES } from "@/lib/my-property";
import {
  EXPLORER_PAGE_SIZE, countSecondaryFilters, explorerHref, hasActiveFilter,
  type ExplorerFilters, type ExplorerSort, type ExplorerTx,
} from "@/lib/explorer-params";
import { ROOM_OPTIONS, roomsNumber } from "@/lib/swiss-listing";
import { RADIUS_OPTIONS, type RadiusKm } from "@/lib/geo";
import { formatNumber } from "@/lib/format";
import type { ExplorerFacets, ExplorerSearch } from "@/lib/supabase/property-actions";
import type { PropertyType } from "@/lib/types";
import { cn } from "@/lib/utils";

/* ── L'Explorer (REBUILD.md §3, PLAN-PRODUIT.md action 4, DESIGN.md) ─────────

   Les biens RÉELS, rien d'autre. Recherche (localité, titre, NPA), type de
   transaction, type de bien, budget, chambres, pièces — et le filtre propre à
   E-Dome : « Avec commission », pour qui veut recommander.

   L'adresse est la source de vérité : chaque réglage réécrit l'URL
   (`router.replace`, après un court délai pour la saisie), le serveur filtre
   dans Postgres et renvoie la page de 24 biens. Pendant la mise à jour, la
   grille actuelle reste affichée, atténuée. Recherche par zone (action 10) :
   « dans un rayon de 5, 10 ou 20 km autour de [localité ou NPA] », géocodée
   côté serveur (geo.admin.ch) ; seuls les biens géocodés y répondent. */

const TYPE_LABEL: Record<PropertyType, string> = {
  appartement: "Appartement", villa: "Villa", maison: "Maison", chalet: "Chalet", studio: "Studio",
  penthouse: "Attique", terrain: "Terrain", commercial: "Commercial", bureau: "Bureau", riad: "Riad",
};

type Kind = Exclude<ExplorerTx, "">;
const SEG_LABEL: Record<Kind, string> = { vente: "Acheter", location: "Louer", reprise: "Reprises de bail", courte: "Courte durée" };
const KIND_LABEL: Record<Kind, string> = { vente: "À vendre", location: "À louer", reprise: "Reprise de bail", courte: "Courte durée" };
const SORT_LABEL: Record<ExplorerSort, string> = { recents: "Plus récents", "prix-asc": "Prix croissant", "prix-desc": "Prix décroissant" };

const DEBOUNCE_MS = 350;

/* Un champ saisi au clavier (recherche, budget) : brouillon local, envoyé à
   l'URL après un court délai. Si l'URL change d'ailleurs (Effacer, retour
   arrière), le brouillon suit — sauf si c'est l'écho de notre propre envoi,
   pour ne pas effacer ce que la personne est encore en train de taper. */
function useUrlDraft(urlValue: string, commit: (v: string) => void) {
  const [draft, setDraft] = useState(urlValue);
  const [seen, setSeen] = useState(urlValue);
  const [sent, setSent] = useState(urlValue);
  if (urlValue !== seen) {
    setSeen(urlValue);
    if (urlValue !== sent) { setDraft(urlValue); setSent(urlValue); }
  }
  useEffect(() => {
    if (draft === sent) return;
    const t = setTimeout(() => { setSent(draft); commit(draft); }, DEBOUNCE_MS);
    return () => clearTimeout(t);
  }, [draft, sent, commit]);
  const now = (v: string) => { setDraft(v); setSent(v); commit(v); };
  return [draft, setDraft, now] as const;
}

export function ExplorerView({
  filters,
  result,
  facets,
  favorites,
  alerts,
  autoAlert = false,
}: {
  filters: ExplorerFilters;
  result: ExplorerSearch;
  facets: ExplorerFacets;
  favorites: FavoriteState;
  alerts: AlertAvailability;
  autoAlert?: boolean;
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [filtersOpen, setFiltersOpen] = useState(false);

  /* Les derniers filtres VOULUS : deux réglages rapprochés ne s'écrasent pas
     en attendant la réponse du serveur. */
  const latest = useRef(filters);
  useEffect(() => { latest.current = filters; }, [filters]);

  const go = useCallback((patch: Partial<ExplorerFilters>, mode: "replace" | "push" = "replace") => {
    const next: ExplorerFilters = { ...latest.current, page: 1, ...patch };
    latest.current = next;
    const href = explorerHref(next);
    startTransition(() => {
      if (mode === "push") router.push(href);
      else router.replace(href, { scroll: false });
    });
  }, [router]);

  const commitQ = useCallback((v: string) => go({ q: v.trim() }), [go]);
  const commitMax = useCallback((v: string) => go({ max: Number(v.replace(/[^\d]/g, "")) || 0 }), [go]);
  const [q, setQ, setQNow] = useUrlDraft(filters.q, commitQ);
  const [maxDraft, setMaxDraft] = useUrlDraft(filters.max ? String(filters.max) : "", commitMax);
  const commitAutour = useCallback((v: string) => go({ autour: v.trim() }), [go]);
  const [autour, setAutour] = useUrlDraft(filters.autour, commitAutour);

  const reset = () => {
    latest.current = { ...latest.current, q: "", tx: "", type: "", max: 0, ch: 0, pieces: 0, commission: false, ville: "", tous: false, autour: "", rayon: 10 };
    setQNow("");
  };

  const { items, total, page, pageCount, swiss, failed, zone } = result;
  const activeFilters = countSecondaryFilters(filters);
  const anyFilter = hasActiveFilter(filters);

  /* Villes au catalogue, les villes de lancement d'abord. */
  const cities = [
    ...LAUNCH_CITIES.filter((c) => facets.cities.includes(c)),
    ...facets.cities.filter((c) => !LAUNCH_CITIES.includes(c)).sort((a, b) => a.localeCompare(b, "fr")),
  ];
  const kinds = facets.kinds.length > 1 || filters.tx ? (["vente", "location", "reprise", "courte"] as const).filter((k) => facets.kinds.includes(k) || filters.tx === k) : [];
  const types = [...new Set([...facets.types, ...(filters.type ? [filters.type] : [])])];

  const description =
    facets.total === 0
      ? "Des biens proposés directement par leurs propriétaires, sans frais d'agence. Les premiers arrivent."
      : `${formatNumber(facets.total)} bien${facets.total > 1 ? "s" : ""} en ligne, proposé${facets.total > 1 ? "s" : ""} directement par leur propriétaire, sans frais d'agence${facets.primed > 0 ? ` · ${formatNumber(facets.primed)} avec commission pour les apporteurs` : ""}.`;

  /* Ce qui restreint la recherche, en clair, pour l'état vide. */
  const removable: { label: string; patch: Partial<ExplorerFilters> }[] = [
    filters.q ? { label: `« ${filters.q} »`, patch: { q: "" } } : null,
    filters.tx ? { label: KIND_LABEL[filters.tx], patch: { tx: "" as const } } : null,
    filters.ville ? { label: filters.ville, patch: { ville: "" } } : null,
    filters.autour ? { label: `${filters.rayon} km autour de ${filters.autour}`, patch: { autour: "" } } : null,
    filters.type ? { label: TYPE_LABEL[filters.type], patch: { type: "" as const } } : null,
    filters.max ? { label: `Max. ${formatNumber(filters.max)} CHF`, patch: { max: 0 } } : null,
    filters.ch ? { label: `${filters.ch}+ chambre${filters.ch > 1 ? "s" : ""}`, patch: { ch: 0 } } : null,
    filters.pieces ? { label: `${roomsNumber(filters.pieces)}+ pièces`, patch: { pieces: 0 } } : null,
    filters.commission ? { label: "Avec commission", patch: { commission: false } } : null,
  ].filter(Boolean) as { label: string; patch: Partial<ExplorerFilters> }[];

  const from = (page - 1) * EXPLORER_PAGE_SIZE + 1;
  const to = Math.min(page * EXPLORER_PAGE_SIZE, total);

  return (
    <div className="mx-auto w-full max-w-6xl">
      <PageHeader
        className="mb-6"
        title="Explorer les biens"
        description={description}
        actions={
          <Button asChild variant="outline">
            <Link href="/apporteurs">Recommander un bien <ArrowRight className="h-4 w-4" aria-hidden /></Link>
          </Button>
        }
      />

      {facets.total === 0 && !failed && !anyFilter ? (
        <>
          <EmptyCatalogue />
          {/* Catalogue vide : on capte la demande avant l'offre. */}
          <CreateAlert filters={filters} availability={alerts} variant="notify" autoOpen={autoAlert} />
        </>
      ) : (
        <FavoritesProvider state={favorites}>
          {/* ── Recherche ──────────────────────────────────────────────── */}
          <form role="search" className="flex items-center gap-2" onSubmit={(e) => { e.preventDefault(); setQNow(q); }}>
            <div className="relative min-w-0 flex-1">
              <Input
                type="search"
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="Localité, NPA, mot du titre…"
                aria-label="Rechercher un bien"
                leadingIcon={Search}
                maxLength={120}
                className="h-11 pr-11 text-[15px] md:text-[15px] [&::-webkit-search-cancel-button]:hidden"
              />
              {q && (
                <button
                  type="button"
                  onClick={() => setQNow("")}
                  aria-label="Effacer la recherche"
                  className="absolute right-0.5 top-1/2 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-subtle hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring"
                >
                  <X className="h-4 w-4" aria-hidden />
                </button>
              )}
            </div>
            <Button
              type="button"
              variant="outline"
              className="h-11 shrink-0 md:hidden"
              onClick={() => setFiltersOpen((o) => !o)}
              aria-expanded={filtersOpen}
              aria-controls="explorer-filtres"
            >
              <SlidersHorizontal className="h-4 w-4" aria-hidden />
              Filtres
              {activeFilters > 0 && (
                <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-leman px-1 text-[11px] font-semibold tabular-nums text-white">{activeFilters}</span>
              )}
            </Button>
          </form>

          {/* ── Filtres ────────────────────────────────────────────────── */}
          <div
            id="explorer-filtres"
            className={cn("mt-3 flex-col gap-2 md:flex-row md:flex-wrap md:items-center", filtersOpen ? "flex" : "hidden md:flex")}
          >
            {kinds.length > 0 && (
              <div role="radiogroup" aria-label="Type de transaction" className="no-scrollbar inline-flex max-w-full overflow-x-auto rounded-lg bg-subtle p-1">
                {(["", ...kinds] as const).map((t) => (
                  <button
                    key={t || "tout"}
                    type="button"
                    role="radio"
                    aria-checked={filters.tx === t}
                    onClick={() => go({ tx: t })}
                    className={cn(
                      "h-8 shrink-0 rounded-md px-3 text-[13px] font-medium transition-colors duration-150 max-md:h-11 focus-visible:outline-2 focus-visible:outline-ring",
                      filters.tx === t ? "bg-card text-foreground shadow-xs" : "text-muted-foreground hover:text-foreground",
                    )}
                  >
                    {t === "" ? "Tout" : SEG_LABEL[t]}
                  </button>
                ))}
              </div>
            )}

            <div className="grid grid-cols-2 gap-2 md:flex md:flex-wrap md:items-center">
              {/* Zone : « dans un rayon de … autour de … » */}
              <div role="group" aria-label="Recherche par zone" className="col-span-2 flex gap-2">
                <Input
                  value={autour}
                  onChange={(e) => setAutour(e.target.value.slice(0, 80))}
                  placeholder="Autour de (lieu ou NPA)"
                  aria-label="Autour de (lieu ou NPA)"
                  leadingIcon={MapPin}
                  maxLength={80}
                  containerClassName="min-w-0 flex-1 md:w-56 md:flex-none"
                />
                <NativeSelect
                  aria-label="Rayon de recherche"
                  value={String(filters.rayon)}
                  onChange={(e) => go({ rayon: Number(e.target.value) as RadiusKm })}
                  className="w-28 shrink-0"
                >
                  {RADIUS_OPTIONS.map((r) => <option key={r} value={String(r)}>{r} km</option>)}
                </NativeSelect>
              </div>
              {types.length > 1 && (
                <NativeSelect aria-label="Type de bien" value={filters.type} onChange={(e) => go({ type: e.target.value as PropertyType | "" })} className="col-span-2 md:w-44">
                  <option value="">Tous les types</option>
                  {types.map((t) => <option key={t} value={t}>{TYPE_LABEL[t] ?? t}</option>)}
                </NativeSelect>
              )}

              <div className="relative md:w-40">
                <Input
                  inputMode="numeric"
                  aria-label="Budget maximum en francs"
                  value={maxDraft ? formatNumber(Number(maxDraft.replace(/[^\d]/g, "")) || 0) : ""}
                  onChange={(e) => setMaxDraft(e.target.value.replace(/[^\d]/g, "").slice(0, 10))}
                  placeholder="Budget max"
                  className="pr-12 tabular-nums"
                />
                <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-[13px] text-muted-foreground">CHF</span>
              </div>

              {swiss ? (
                <NativeSelect aria-label="Pièces minimum" value={filters.pieces ? String(filters.pieces) : ""} onChange={(e) => go({ pieces: Number(e.target.value) || 0 })} className="md:w-36">
                  <option value="">Pièces</option>
                  {ROOM_OPTIONS.filter((n) => n <= 6).map((n) => <option key={n} value={String(n)}>{roomsNumber(n)}+ pièces</option>)}
                </NativeSelect>
              ) : null}

              <NativeSelect aria-label="Chambres minimum" value={filters.ch ? String(filters.ch) : ""} onChange={(e) => go({ ch: Number(e.target.value) || 0 })} className={cn("md:w-40", !swiss && "col-span-1")}>
                <option value="">Chambres</option>
                {[1, 2, 3, 4].map((n) => <option key={n} value={String(n)}>{n}+ chambre{n > 1 ? "s" : ""}</option>)}
              </NativeSelect>
            </div>

            <div className="flex flex-wrap gap-2">
              {(facets.primed > 0 || filters.commission) && (
                <FilterChip
                  active={filters.commission}
                  onClick={() => go({ commission: !filters.commission })}
                  count={facets.primed > 0 ? facets.primed : undefined}
                  className="h-10 rounded-lg px-3.5 max-md:h-11"
                >
                  Avec commission
                </FilterChip>
              )}
              <FilterChip active={filters.tous} onClick={() => go({ tous: !filters.tous })} className="h-10 rounded-lg px-3.5 max-md:h-11">
                Inclure réservés et vendus
              </FilterChip>
            </div>

            <div className="flex items-center justify-between gap-2 md:ml-auto md:justify-end">
              {anyFilter ? (
                <Button type="button" variant="ghost" onClick={reset} className="px-3 text-muted-foreground">
                  <X className="h-4 w-4" aria-hidden /> Effacer
                </Button>
              ) : <span className="md:hidden" />}
              <NativeSelect aria-label="Trier" value={filters.tri} onChange={(e) => go({ tri: e.target.value as ExplorerSort })} className="w-48">
                {(Object.keys(SORT_LABEL) as ExplorerSort[]).map((s) => <option key={s} value={s}>{SORT_LABEL[s]}</option>)}
              </NativeSelect>
            </div>
          </div>

          {/* ── Villes ─────────────────────────────────────────────────── */}
          {cities.length > 1 && (
            <div className="no-scrollbar -mx-4 mt-3 flex gap-2 overflow-x-auto px-4 md:mx-0 md:flex-wrap md:px-0" role="group" aria-label="Villes">
              {["", ...cities].map((c) => (
                <FilterChip key={c || "toutes"} active={filters.ville.toLocaleLowerCase("fr") === c.toLocaleLowerCase("fr")} onClick={() => go({ ville: c })} className="shrink-0 max-md:h-11">
                  {c || "Toutes les villes"}
                </FilterChip>
              ))}
            </div>
          )}

          {/* ── Résultats ──────────────────────────────────────────────── */}
          <div className="mt-6 border-t pt-5">
            <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
            <p className="flex items-center gap-2 text-[13px] text-muted-foreground" aria-live="polite">
              {isPending ? (
                <><Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden /> Mise à jour des résultats…</>
              ) : failed ? (
                <>Résultats indisponibles</>
              ) : (
                <span>
                  <span className="font-semibold tabular-nums text-foreground">{formatNumber(total)}</span> résultat{total > 1 ? "s" : ""}
                  {filters.tx ? ` · ${KIND_LABEL[filters.tx]}` : ""}
                  {filters.ville ? ` · ${filters.ville}` : ""}
                  {zone?.found ? ` · ${filters.rayon} km autour de ${zone.query}` : ""}
                  {pageCount > 1 ? <span className="tabular-nums"> · {from}–{to}</span> : null}
                </span>
              )}
            </p>
            {zone && !zone.found && !isPending && (
              <p role="status" className="w-full text-[13px] text-[var(--warning-text)]">
                Lieu « {zone.query} » introuvable : le rayon n&apos;est pas appliqué. Essayez un NPA (ex. 2000) ou le nom officiel de la commune.
              </p>
            )}
            {/* L'alerte d'une recherche qui a des résultats ; vide, c'est l'encart « Prévenez-moi ». */}
            {!failed && items.length > 0 && (
              <CreateAlert filters={filters} availability={alerts} variant="button" autoOpen={autoAlert} />
            )}
            </div>

            <div aria-busy={isPending} className={cn("transition-opacity duration-150", isPending && "pointer-events-none opacity-60")}>
              {failed ? (
                <div role="alert" className="mt-4 flex items-start gap-3 rounded-xl border bg-card p-5">
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-danger" aria-hidden />
                  <div className="min-w-0">
                    <p className="text-[15px] font-semibold leading-snug">La recherche n&apos;a pas abouti</p>
                    <p className="mt-1 text-[13px] text-muted-foreground">Le catalogue n&apos;a pas répondu. Réessayez dans un instant.</p>
                    <Button type="button" variant="outline" size="sm" className="mt-3 max-md:h-11" onClick={() => startTransition(() => router.refresh())}>Réessayer</Button>
                  </div>
                </div>
              ) : items.length > 0 ? (
                <>
                  <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                    {items.map((p, i) => (
                      <ListingCard key={p.id} p={p} priority={i < 3} action={<FavoriteButton propertyId={p.id} />} />
                    ))}
                    {/* Catalogue encore court : une invitation à publier, jamais de fausse annonce. */}
                    {total < 3 && !anyFilter && <PublishTile />}
                  </div>
                  <Pagination
                    className="mt-8"
                    label="Pages de résultats"
                    page={page}
                    pageCount={pageCount}
                    hrefFor={(n) => explorerHref({ ...filters, page: n })}
                    onNavigate={(n, e) => { e.preventDefault(); go({ page: n }, "push"); window.scrollTo({ top: 0 }); }}
                  />
                </>
              ) : (
                <>
                <CreateAlert filters={filters} availability={alerts} variant="notify" autoOpen={autoAlert} />
                <EmptyState
                  className="mt-4 py-14"
                  icon={SearchX}
                  title="Ou élargissez la recherche"
                  description={`${filters.q ? `Rien pour « ${filters.q} ». ` : ""}Augmentez le budget, changez de ville ou retirez un filtre.`}
                  action={{ label: "Effacer les filtres", onClick: reset }}
                >
                  {removable.length > 1 && (
                    <div className="mt-4 flex flex-wrap justify-center gap-2" role="group" aria-label="Retirer un filtre">
                      {removable.map((r) => (
                        <button
                          key={r.label}
                          type="button"
                          onClick={() => (r.patch.q === "" ? setQNow("") : go(r.patch))}
                          className="inline-flex h-9 items-center gap-1.5 rounded-md border bg-card px-3 text-[13px] text-secondary-text transition-colors duration-150 hover:border-border-strong hover:text-foreground max-md:h-11 focus-visible:outline-2 focus-visible:outline-ring"
                        >
                          {r.label} <X className="h-3.5 w-3.5" aria-hidden /><span className="sr-only"> (retirer)</span>
                        </button>
                      ))}
                    </div>
                  )}
                </EmptyState>
                </>
              )}
            </div>
          </div>
        </FavoritesProvider>
      )}
    </div>
  );
}

/* Invitation à publier : une carte neutre, discrète, à la hauteur des autres. */
function PublishTile() {
  return (
    <Link
      href="/publier"
      className="group/pub flex min-h-[280px] flex-col items-start justify-center rounded-xl border border-dashed border-border-strong bg-card p-5 transition-colors duration-150 hover:border-foreground/40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring sm:p-6"
    >
      <Plus className="h-5 w-5 text-muted-foreground" aria-hidden />
      <p className="mt-4 text-[15px] font-semibold leading-snug tracking-[-0.01em] text-foreground">Votre bien ici</p>
      <p className="mt-1 max-w-[280px] text-[13px] leading-relaxed text-muted-foreground">
        Publiez gratuitement, sans agence, et proposez une commission aux apporteurs si vous le souhaitez.
      </p>
      <span className="mt-4 inline-flex items-center gap-1 text-[14px] font-medium text-leman">
        Publier un bien <ArrowRight className="h-4 w-4" aria-hidden />
      </span>
    </Link>
  );
}

function EmptyCatalogue() {
  return (
    <section className="flex flex-col items-center rounded-xl border border-dashed border-border-strong bg-card px-6 py-14 text-center">
      <Compass className="h-6 w-6 text-muted-foreground" aria-hidden />
      <h2 className="mt-4 text-[18px] font-semibold leading-[1.3] tracking-[-0.01em] md:text-[20px]">Les premiers biens arrivent</h2>
      <p className="mt-2 max-w-md text-[15px] leading-relaxed text-muted-foreground md:text-sm">
        E-Dome vient d&apos;ouvrir. Les biens publiés par leurs propriétaires apparaissent ici dès leur mise en ligne,
        sans annonces factices pour faire nombre.
      </p>
      <div className="mt-6 flex flex-wrap justify-center gap-2">
        <Button asChild>
          <Link href="/publier">Publier le premier bien</Link>
        </Button>
        <Button asChild variant="outline">
          <Link href="/apporteurs">Comment gagner une commission</Link>
        </Button>
      </div>
    </section>
  );
}
