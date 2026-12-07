"use client";

import { useState } from "react";
import { useAction } from "@/lib/use-action";
import { useRouter } from "next/navigation";
import { ArrowLeft, Loader2, AlertCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardDescription, CardHeader } from "@/components/ui/card";
import { FilterChip } from "@/components/ui/filter-chip";
import { PageHeader } from "@/components/ui/page-header";
import { createMySearch } from "@/lib/supabase/search-actions";
import { apporteurNetChf } from "@/lib/my-property";
import { REWARD_MAX_CHF, REWARD_MIN_CHF, type SearchKind, type SearchTransaction } from "@/lib/recherches";
import { formatNumber } from "@/lib/format";
import { cn } from "@/lib/utils";

/* ── Publier une recherche à récompense ──────────────────────────────────────
   Deux publics : la personne qui cherche un logement (location ou achat), et
   l'agence qui cherche des propriétaires vendeurs. Une récompense fixe,
   obligatoire — c'est elle qui met le réseau en mouvement. */

const PRESETS = [200, 500, 1000, 1500];
const digits = (s: string) => Number(s.replace(/[^\d]/g, "")) || 0;

export function SearchForm({ isAgency }: { isAgency: boolean }) {
  const router = useRouter();
  const [isPending, startTransition] = useAction();
  const [kind, setKind] = useState<SearchKind>(isAgency ? "vendeurs" : "logement");
  const [tx, setTx] = useState<SearchTransaction>("location");
  const [city, setCity] = useState("");
  const [area, setArea] = useState("");
  const [rooms, setRooms] = useState("");
  const [budget, setBudget] = useState("");
  const [neededBy, setNeededBy] = useState("");
  const [description, setDescription] = useState("");
  const [reward, setReward] = useState(isAgency ? "1000" : "500");
  const [error, setError] = useState("");
  const rewardN = digits(reward);
  const rewardOk = rewardN >= REWARD_MIN_CHF && rewardN <= REWARD_MAX_CHF;

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    startTransition(async () => {
      const res = await createMySearch({
        kind,
        transaction: tx,
        city,
        area,
        roomsMin: rooms ? Number(rooms.replace(",", ".")) : null,
        budgetMax: digits(budget) || null,
        neededBy: neededBy || null,
        description,
        rewardChf: rewardN,
      });
      if (!res.ok) { setError(res.error); return; }
      router.push(`/recherches/${res.id}?publie=1`);
      router.refresh();
    });
  };

  const LABEL = "mb-1.5 block text-[13px] font-medium";

  return (
    <form onSubmit={submit} className="mx-auto w-full max-w-3xl">
      <PageHeader
        className="mb-8"
        back={
          <button type="button" onClick={() => router.back()} className="-ml-2 inline-flex min-h-11 items-center gap-1.5 rounded-lg px-2 text-[13px] text-muted-foreground transition-colors hover:text-foreground md:min-h-9">
            <ArrowLeft className="h-4 w-4" aria-hidden /> Retour
          </button>
        }
        title="Publier ma recherche"
        description="Dites ce que vous cherchez et ce que vous offrez à qui vous le trouve. Vous ne payez que si vous acceptez une proposition."
      />

      <div className="space-y-6">
        <Card>
          <CardHeader className="border-b">
            <h2 className="text-[16px] font-semibold leading-snug tracking-[-0.012em] text-foreground">Ce que vous cherchez</h2>
          </CardHeader>
          <CardContent className="space-y-5 pt-5 sm:pt-6">
            <div role="radiogroup" aria-label="Ce que vous cherchez" className="grid grid-cols-2 gap-0.5 rounded-lg bg-subtle p-1">
              {([["logement", "Je cherche un logement"], ["vendeurs", "Je cherche des vendeurs"]] as const).map(([k, l]) => (
                <button key={k} type="button" role="radio" aria-checked={kind === k} onClick={() => setKind(k)}
                  className={cn("min-h-10 rounded-md px-2 text-[13px] font-medium leading-tight transition-colors duration-150 max-md:min-h-11 sm:text-sm", kind === k ? "bg-card text-foreground shadow-xs" : "text-muted-foreground hover:text-foreground")}>
                  {l}
                </button>
              ))}
            </div>
            {kind === "vendeurs" && (
              <p className="text-[13px] leading-relaxed text-muted-foreground">
                Pour les agences et les acheteurs : vous récompensez qui vous présente un propriétaire qui souhaite vendre, avec son accord.
              </p>
            )}

            {kind === "logement" && (
              <div role="radiogroup" aria-label="Location ou achat" className="flex gap-2">
                {([["location", "À louer"], ["achat", "À acheter"]] as const).map(([k, l]) => (
                  <button key={k} type="button" role="radio" aria-checked={tx === k} onClick={() => setTx(k)}
                    className={cn(
                      "inline-flex h-9 items-center rounded-md border px-3.5 text-[13px] font-medium transition-colors duration-150 max-md:h-11",
                      tx === k ? "border-leman-border bg-leman-soft text-leman-text" : "border-border bg-card text-secondary-text hover:border-border-strong hover:text-foreground",
                    )}>
                    {l}
                  </button>
                ))}
              </div>
            )}

            <div className="grid gap-5 sm:grid-cols-2 sm:gap-4">
              <label className="block"><span className={LABEL}>Localité</span>
                <Input value={city} onChange={(e) => setCity(e.target.value)} placeholder="Ex. Lausanne" required /></label>
              <label className="block"><span className={LABEL}>Quartier ou rayon</span>
                <Input value={area} onChange={(e) => setArea(e.target.value)} placeholder="Ex. Sous-Gare, Ouchy, 10 min du centre" /></label>
            </div>
            {kind === "logement" && (
              <div className="grid gap-5 sm:grid-cols-3 sm:gap-4">
                <label className="block"><span className={LABEL}>Pièces (min.)</span>
                  <Input value={rooms} onChange={(e) => setRooms(e.target.value.replace(/[^\d.,]/g, "").slice(0, 4))} inputMode="decimal" placeholder="3,5" /></label>
                <label className="block"><span className={LABEL}>{tx === "location" ? "Loyer max" : "Budget max"}</span>
                  <Input value={budget ? formatNumber(digits(budget)) : ""} onChange={(e) => setBudget(e.target.value)} inputMode="numeric" placeholder="0"
                    trailing={<span className="pr-2 text-[13px] text-muted-foreground">CHF</span>} /></label>
                <label className="block"><span className={LABEL}>Avant le</span>
                  <Input type="date" value={neededBy} onChange={(e) => setNeededBy(e.target.value)} /></label>
              </div>
            )}
            <label className="block"><span className={LABEL}>Votre recherche, en quelques lignes</span>
              <Textarea value={description} onChange={(e) => setDescription(e.target.value)} rows={5} maxLength={2000} required
                placeholder={kind === "logement"
                  ? "Ex. Couple, deux salaires, non-fumeurs, sans animaux. Cherchons un 3,5 pièces lumineux proche des transports, idéalement avec balcon."
                  : "Ex. Agence active à Neuchâtel depuis 15 ans. Nous cherchons des appartements et maisons à vendre dans le canton."} />
            </label>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="border-b">
            <h2 className="text-[16px] font-semibold leading-snug tracking-[-0.012em] text-foreground">Votre récompense</h2>
            <CardDescription>
              Due quand vous acceptez une proposition qui vous convient, pas avant, et rien si vous refusez.
              Un montant fixe, jamais un pourcentage.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-5 pt-5 sm:pt-6">
            <div className="flex flex-wrap gap-2" role="group" aria-label="Montants suggérés">
              {PRESETS.map((v) => (
                <FilterChip key={v} active={rewardN === v} onClick={() => setReward(String(v))} className="tabular-nums max-md:h-11">
                  {formatNumber(v)} CHF
                </FilterChip>
              ))}
            </div>
            <label className="block max-w-[220px]"><span className={LABEL}>Montant</span>
              <Input value={reward} onChange={(e) => setReward(e.target.value.replace(/[^\d]/g, "").slice(0, 4))} inputMode="numeric"
                trailing={<span className="pr-2 text-[13px] text-muted-foreground">CHF</span>} /></label>
            {rewardOk && (
              <p className="rounded-lg bg-subtle px-3.5 py-3 text-[13px] text-secondary-text">
                Qui vous aide touche <span className="font-semibold tabular-nums text-laiton">{formatNumber(apporteurNetChf(rewardN))} CHF</span> net.
              </p>
            )}
          </CardContent>
        </Card>

        {error && (
          <p role="alert" className="flex items-start gap-2 rounded-lg chip-danger-soft px-4 py-3 text-[13px]">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden /> {error}
          </p>
        )}
        <div className="flex justify-end">
          <Button type="submit" className="w-full sm:w-auto" disabled={isPending || !rewardOk}>
            {isPending && <Loader2 className="h-4 w-4 animate-spin" aria-hidden />} Publier ma recherche
          </Button>
        </div>
      </div>
    </form>
  );
}
