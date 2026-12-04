"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { Plus, Radar, Database } from "lucide-react";
import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/ui/page-header";
import { EmptyState } from "@/components/ui/empty-state";
import { FilterChip } from "@/components/ui/filter-chip";
import { SearchCard } from "@/components/recherches/search-card";
import { LAUNCH_CITIES } from "@/lib/my-property";
import { formatNumber } from "@/lib/format";
import type { Search, SearchKind } from "@/lib/recherches";
import { cn } from "@/lib/utils";

/* ── Les recherches à récompense ─────────────────────────────────────────────
   Ce que les gens cherchent, et ce qu'ils offrent à qui le leur trouve. C'est
   aussi la réponse au démarrage à froid : une recherche est du contenu qui
   n'a pas besoin qu'un bien existe déjà sur E-Dome. */

const KINDS = [["all", "Tout"], ["logement", "Logements"], ["vendeurs", "Vendeurs"]] as const;

export function SearchesView({ searches, ready, member }: { searches: Search[]; ready: boolean; member: boolean }) {
  const [kind, setKind] = useState<SearchKind | "all">("all");
  const [city, setCity] = useState("");
  const newHref = member ? "/recherches/nouvelle" : "/auth/inscription?redirect=%2Frecherches%2Fnouvelle";

  const cities = useMemo(() => {
    const present = [...new Set(searches.map((s) => s.city.trim()))];
    return [...LAUNCH_CITIES.filter((c) => present.includes(c)), ...present.filter((c) => !LAUNCH_CITIES.includes(c)).sort((a, b) => a.localeCompare(b, "fr"))];
  }, [searches]);
  const visible = searches.filter((s) => (kind === "all" || s.kind === kind) && (!city || s.city.trim() === city));
  const total = searches.reduce((sum, s) => sum + s.rewardChf, 0);

  return (
    <div className="mx-auto w-full max-w-6xl">
      <PageHeader
        variant="display"
        className="mb-10 pt-2 md:mb-14 md:pt-10"
        title="Recherches à récompense"
        description="Des gens cherchent un logement, des agences cherchent des vendeurs, et récompensent qui les aide. Vous connaissez la bonne personne ou le bon bien ? Proposez-le."
        actions={
          <Button asChild>
            <Link href={newHref}><Plus className="h-4 w-4" aria-hidden /> Publier ma recherche</Link>
          </Button>
        }
      />

      {!ready && (
        <div role="status" className="mb-6 flex items-start gap-3 rounded-xl border bg-card p-4 text-[13px]">
          <Database className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />
          <p><span className="font-medium">Bientôt disponible.</span> Les recherches à récompense ne sont pas encore ouvertes.</p>
        </div>
      )}

      {searches.length > 0 && (
        <section aria-label="Recherches publiées">
          <div className="mb-5 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex min-w-0 flex-col gap-3 sm:flex-row sm:items-center">
              <div role="radiogroup" aria-label="Type de recherche" className="inline-flex w-fit rounded-lg bg-subtle p-1">
                {KINDS.map(([k, l]) => (
                  <button
                    key={k}
                    type="button"
                    role="radio"
                    aria-checked={kind === k}
                    onClick={() => setKind(k)}
                    className={cn(
                      "h-8 rounded-md px-3 text-[13px] font-medium transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring max-md:h-11 max-md:px-4",
                      kind === k ? "bg-card text-foreground shadow-xs" : "text-muted-foreground hover:text-foreground",
                    )}
                  >
                    {l}
                  </button>
                ))}
              </div>
              {cities.length > 1 && (
                <div className="no-scrollbar -mx-4 flex min-w-0 gap-1.5 overflow-x-auto px-4 sm:mx-0 sm:px-0" role="group" aria-label="Villes">
                  {["", ...cities].map((c) => (
                    <FilterChip key={c || "toutes"} variant="pill" active={city === c} onClick={() => setCity(c)} className="shrink-0 max-md:h-11">
                      {c || "Toutes les villes"}
                    </FilterChip>
                  ))}
                </div>
              )}
            </div>
            <p className="num shrink-0 text-[13px] text-muted-foreground">
              {formatNumber(searches.length)} recherche{searches.length > 1 ? "s" : ""} ·{" "}
              <span className="font-semibold text-laiton">{formatNumber(total)}&nbsp;CHF</span> de récompenses offertes
            </p>
          </div>
          {visible.length > 0 ? (
            <div className="grid gap-3 sm:grid-cols-2 sm:gap-4 lg:grid-cols-3">
              {visible.map((s) => <SearchCard key={s.id} s={s} />)}
            </div>
          ) : (
            <EmptyState
              icon={Radar}
              title="Aucune recherche pour ce filtre"
              description="Changez de type ou de ville pour voir les autres recherches."
            >
              <Button type="button" variant="outline" className="mt-1" onClick={() => { setKind("all"); setCity(""); }}>Tout afficher</Button>
            </EmptyState>
          )}
        </section>
      )}

      {ready && searches.length === 0 && (
        <EmptyState
          icon={Radar}
          title="Aucune recherche publiée pour l'instant"
          description="Vous cherchez un appartement ? Décrivez ce que vous voulez et offrez une récompense : quiconque vous apporte le bon bien est récompensé."
          className="py-16"
        />
      )}
    </div>
  );
}
