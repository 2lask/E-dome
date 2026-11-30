"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { ArrowRight, ChevronDown, Compass, Plus, Search, SearchX, SlidersHorizontal, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { FilterChip } from "@/components/ui/filter-chip";
import { Input } from "@/components/ui/input";
import { PageHeader } from "@/components/ui/page-header";
import { ListingCard, TX_LABEL } from "@/components/listing/listing-card";
import { LAUNCH_CITIES, repriseOf, type MyProperty } from "@/lib/my-property";
import type { PropertyType, TransactionType } from "@/lib/types";
import { cn } from "@/lib/utils";

/* ── L'Explorer (REBUILD.md §3, DESIGN.md) ───────────────────────────────────

   Les biens RÉELS, rien d'autre. Recherche plein texte (ville, titre,
   description), type de transaction, type de bien, budget, chambres — et le
   filtre propre à E-Dome : « Avec commission », pour qui veut recommander.
   En-tête standard posé sur le fond de page, une barre de recherche, une
   rangée de filtres, puis la grille. Pas de carte tant que les biens n'ont
   pas de coordonnées : une carte vide ne servirait à rien. */

const TYPE_LABEL: Record<PropertyType, string> = {
  appartement: "Appartement", villa: "Villa", maison: "Maison", chalet: "Chalet", studio: "Studio",
  penthouse: "Penthouse", terrain: "Terrain", commercial: "Commercial", bureau: "Bureau", riad: "Riad",
};

type Sort = "recent" | "price-asc" | "price-desc" | "prime";

type Kind = TransactionType | "reprise" | "all";

/** Le « genre » d'une annonce pour le filtre : la reprise de bail est à part. */
const kindOf = (b: MyProperty): Exclude<Kind, "all"> => (repriseOf(b) ? "reprise" : b.transactionType);

const SEG_LABEL: Record<Exclude<Kind, "all">, string> = {
  vente: "Acheter", "location-lt": "Louer", reprise: "Reprises de bail", "location-ct": "Courte durée",
};
const KIND_LABEL: Record<Exclude<Kind, "all">, string> = {
  vente: TX_LABEL.vente, "location-lt": TX_LABEL["location-lt"], reprise: "Reprise de bail", "location-ct": TX_LABEL["location-ct"],
};

const normalize = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

/* Contrôle de la rangée de filtres : même hauteur que les champs (40 px,
   44 px sur mobile), bord de champ, focus léman. */
const controlCls =
  "h-10 rounded-lg border border-input bg-card text-[15px] text-foreground outline-none transition-[border-color,box-shadow] duration-150 max-md:min-h-11 md:text-sm hover:border-foreground/45 focus-visible:border-leman focus-visible:ring-[3px] focus-visible:ring-leman/15";

function FilterSelect({ className, children, ...props }: React.SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <div className={cn("relative", className)}>
      <select {...props} className={cn(controlCls, "w-full appearance-none pl-3 pr-9")}>
        {children}
      </select>
      <ChevronDown className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
    </div>
  );
}

export function ExplorerView({ biens, initialQuery = "", initialPrimeOnly = false }: { biens: MyProperty[]; initialQuery?: string; initialPrimeOnly?: boolean }) {
  const [q, setQ] = useState(initialQuery);
  /* « reprise » : une location longue durée remise par son locataire. */
  const [tx, setTx] = useState<Kind>("all");
  const [city, setCity] = useState("");
  const [type, setType] = useState<PropertyType | "">("");
  const [maxPrice, setMaxPrice] = useState("");
  const [minRooms, setMinRooms] = useState(0);
  const [primeOnly, setPrimeOnly] = useState(initialPrimeOnly);
  const [sort, setSort] = useState<Sort>("recent");
  const [filtersOpen, setFiltersOpen] = useState(false);

  /* Ne proposer que ce qui existe réellement dans le catalogue. */
  const txAvailable = useMemo(() => (["vente", "location-lt", "reprise", "location-ct"] as const).filter((t) => biens.some((b) => kindOf(b) === t)), [biens]);
  /* Villes présentes, les villes de lancement d'abord. */
  const cities = useMemo(() => {
    const present = [...new Set(biens.map((b) => b.city.trim()).filter(Boolean))];
    return [...LAUNCH_CITIES.filter((c) => present.includes(c)), ...present.filter((c) => !LAUNCH_CITIES.includes(c)).sort((a, b) => a.localeCompare(b, "fr"))];
  }, [biens]);
  const typesAvailable = useMemo(() => [...new Set(biens.map((b) => b.type))], [biens]);
  const primedCount = biens.filter((b) => b.activePrimeChf).length;

  const results = useMemo(() => {
    const nq = normalize(q.trim());
    const max = Number(maxPrice.replace(/[^\d]/g, "")) || 0;
    const list = biens.filter((b) => {
      if (tx !== "all" && kindOf(b) !== tx) return false;
      if (city && b.city.trim() !== city) return false;
      if (type && b.type !== type) return false;
      if (max && b.price > max) return false;
      if (minRooms && b.bedrooms < minRooms) return false;
      if (primeOnly && !b.activePrimeChf) return false;
      if (nq && !normalize(`${b.city} ${b.title} ${b.description} ${b.address ?? ""}`).includes(nq)) return false;
      return true;
    });
    const sorted = [...list];
    if (sort === "price-asc") sorted.sort((a, b) => a.price - b.price);
    else if (sort === "price-desc") sorted.sort((a, b) => b.price - a.price);
    else if (sort === "prime") sorted.sort((a, b) => (b.activePrimeChf ?? 0) - (a.activePrimeChf ?? 0));
    else sorted.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    return sorted;
  }, [biens, q, tx, city, type, maxPrice, minRooms, primeOnly, sort]);

  const activeFilters = (type ? 1 : 0) + (maxPrice ? 1 : 0) + (minRooms ? 1 : 0) + (primeOnly ? 1 : 0);
  const hasAnyFilter = activeFilters > 0 || !!q || tx !== "all" || !!city;
  const reset = () => { setQ(""); setTx("all"); setCity(""); setType(""); setMaxPrice(""); setMinRooms(0); setPrimeOnly(false); };

  const description =
    biens.length === 0
      ? "Des biens proposés directement par leurs propriétaires, sans frais d'agence. Les premiers arrivent."
      : `${biens.length} bien${biens.length > 1 ? "s" : ""} en ligne, proposé${biens.length > 1 ? "s" : ""} directement par leur propriétaire, sans frais d'agence${primedCount > 0 ? ` · ${primedCount} avec commission pour les apporteurs` : ""}.`;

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

      {biens.length === 0 ? (
        <EmptyCatalogue />
      ) : (
        <>
          {/* ── Recherche ──────────────────────────────────────────────── */}
          <div className="flex items-center gap-2">
            <div className="relative min-w-0 flex-1">
              <Input
                type="search"
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="Ville, quartier, mot-clé…"
                aria-label="Rechercher un bien"
                leadingIcon={Search}
                className="h-11 pr-11 text-[15px] md:text-[15px] [&::-webkit-search-cancel-button]:hidden"
              />
              {q && (
                <button
                  type="button"
                  onClick={() => setQ("")}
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
          </div>

          {/* ── Filtres ────────────────────────────────────────────────── */}
          <div
            id="explorer-filtres"
            className={cn(
              "mt-3 flex-col gap-2 md:flex-row md:flex-wrap md:items-center",
              filtersOpen ? "flex" : "hidden md:flex",
            )}
          >
            {txAvailable.length > 1 && (
              <div role="radiogroup" aria-label="Type de transaction" className="no-scrollbar inline-flex max-w-full overflow-x-auto rounded-lg bg-subtle p-1">
                {(["all", ...txAvailable] as const).map((t) => (
                  <button
                    key={t}
                    type="button"
                    role="radio"
                    aria-checked={tx === t}
                    onClick={() => setTx(t)}
                    className={cn(
                      "h-8 shrink-0 rounded-md px-3 text-[13px] font-medium transition-colors duration-150 max-md:h-11 focus-visible:outline-2 focus-visible:outline-ring",
                      tx === t ? "bg-card text-foreground shadow-xs" : "text-muted-foreground hover:text-foreground",
                    )}
                  >
                    {t === "all" ? "Tout" : SEG_LABEL[t]}
                  </button>
                ))}
              </div>
            )}

            <div className="grid grid-cols-2 gap-2 md:flex md:flex-wrap md:items-center">
              {typesAvailable.length > 1 && (
                <FilterSelect aria-label="Type de bien" value={type} onChange={(e) => setType(e.target.value as PropertyType | "")} className="col-span-2 md:w-44">
                  <option value="">Tous les types</option>
                  {typesAvailable.map((t) => <option key={t} value={t}>{TYPE_LABEL[t]}</option>)}
                </FilterSelect>
              )}

              <div className="relative md:w-40">
                <input
                  inputMode="numeric"
                  aria-label="Budget maximum en francs"
                  value={maxPrice}
                  onChange={(e) => setMaxPrice(e.target.value)}
                  placeholder="Budget max"
                  className={cn(controlCls, "w-full pl-3 pr-12 placeholder:text-muted-foreground")}
                />
                <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-[13px] text-muted-foreground">CHF</span>
              </div>

              <FilterSelect aria-label="Chambres minimum" value={minRooms} onChange={(e) => setMinRooms(Number(e.target.value))} className="md:w-40">
                <option value={0}>Chambres</option>
                {[1, 2, 3, 4].map((n) => <option key={n} value={n}>{n}+ chambre{n > 1 ? "s" : ""}</option>)}
              </FilterSelect>
            </div>

            {primedCount > 0 && (
              <FilterChip
                active={primeOnly}
                onClick={() => setPrimeOnly((p) => !p)}
                count={primedCount}
                className="h-10 self-start rounded-lg px-3.5 max-md:h-11"
              >
                Avec commission
              </FilterChip>
            )}

            <div className="flex items-center justify-between gap-2 md:ml-auto md:justify-end">
              {hasAnyFilter ? (
                <Button type="button" variant="ghost" onClick={reset} className="px-3 text-muted-foreground">
                  <X className="h-4 w-4" aria-hidden /> Effacer
                </Button>
              ) : <span className="md:hidden" />}
              <FilterSelect aria-label="Trier" value={sort} onChange={(e) => setSort(e.target.value as Sort)} className="w-48">
                <option value="recent">Plus récents</option>
                <option value="price-asc">Prix croissant</option>
                <option value="price-desc">Prix décroissant</option>
                {primedCount > 0 && <option value="prime">Commission la plus élevée</option>}
              </FilterSelect>
            </div>
          </div>

          {/* ── Villes ─────────────────────────────────────────────────── */}
          {cities.length > 1 && (
            <div className="no-scrollbar -mx-4 mt-3 flex gap-2 overflow-x-auto px-4 md:mx-0 md:flex-wrap md:px-0" role="group" aria-label="Villes">
              {["", ...cities].map((c) => (
                <FilterChip key={c || "toutes"} active={city === c} onClick={() => setCity(c)} className="shrink-0 max-md:h-11">
                  {c || "Toutes les villes"}
                </FilterChip>
              ))}
            </div>
          )}

          {/* ── Résultats ──────────────────────────────────────────────── */}
          <div className="mt-6 border-t pt-5">
            <p className="text-[13px] text-muted-foreground" aria-live="polite">
              <span className="font-semibold tabular-nums text-foreground">{results.length}</span> résultat{results.length > 1 ? "s" : ""}
              {tx !== "all" ? ` · ${KIND_LABEL[tx]}` : ""}
              {city ? ` · ${city}` : ""}
            </p>
            {results.length > 0 ? (
              <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {results.map((p, i) => (
                  <ListingCard key={p.id} p={p} priority={i < 3} />
                ))}
                {/* Catalogue encore court : une invitation à publier, jamais de fausse annonce. */}
                {results.length < 3 && !hasAnyFilter && <PublishTile />}
              </div>
            ) : (
              <EmptyState
                className="mt-4 py-14"
                icon={SearchX}
                title="Aucun bien ne correspond"
                description={`${q ? `Rien pour « ${q} ». ` : ""}Élargissez votre budget, changez de ville ou retirez un filtre.`}
                action={{ label: "Effacer les filtres", onClick: reset }}
              />
            )}
          </div>
        </>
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
