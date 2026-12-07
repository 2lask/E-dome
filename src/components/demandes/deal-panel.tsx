"use client";

import { useCallback, useEffect, useState } from "react";
import { useAction } from "@/lib/use-action";
import { Check, ChevronDown, Circle, FileSignature, Gavel, Plus, Undo2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { StatusBadge, type StatusTone } from "@/components/ui/status-badge";
import { useToast } from "@/components/ui/toast";
import { addOffer, getDeal, setDealStep, setOfferStatus } from "@/lib/supabase/deal-actions";
import {
  DEAL_STEPS, SELLER_DOCUMENTS, FINANCING_LABEL, OFFER_STATUS_LABEL, gapToAskingPct, isExpired, offersAnalysisPrompt, stepsDone, suggestedSalePrice,
  type Deal, type DealOffer, type Financing,
} from "@/lib/deal";
import { formatNumber } from "@/lib/format";
import { cn } from "@/lib/utils";
import { CopilotButton } from "@/components/home/copilot-button";

/* ── Parcours de vente : offres et étapes jusqu'à l'acte ─────────────────────
   Sous une demande (vente) : le vendeur note chaque offre reçue, l'accepte,
   la refuse ou contre-propose ; puis coche les étapes suisses jusqu'à l'acte
   authentique. L'offre acceptée pré-remplit le prix final de la conclusion,
   donc la commission de l'apporteur. */

const chf = (n: number) => `CHF ${formatNumber(Math.round(n))}`;
const today = () => new Date().toISOString().slice(0, 10);
const EMPTY = { amount: "", financing: "inconnu" as Financing, conditions: "", validUntil: "" };

export function DealPanel({
  inquiryId, title, status, askingPrice, onConclude, onChanged,
}: {
  inquiryId: string;
  title: string;
  status: string;
  askingPrice: number;
  onConclude: (price: number | null) => void;
  onChanged: () => void;
}) {
  const { addToast } = useToast();
  const [deal, setDeal] = useState<Deal | null>(null);
  const [adding, setAdding] = useState(false);
  const [form, setForm] = useState(EMPTY);
  const [counterFor, setCounterFor] = useState<string | null>(null);
  const [counter, setCounter] = useState("");
  const [isPending, startTransition] = useAction();
  const closed = status === "conclue" || status === "fermee";

  const reload = useCallback(async () => setDeal(await getDeal(inquiryId)), [inquiryId]);
  useEffect(() => {
    let alive = true;
    getDeal(inquiryId).then((d) => { if (alive) setDeal(d); });
    return () => { alive = false; };
  }, [inquiryId, status]);

  const run = (fn: () => Promise<{ ok: boolean; error?: string }>, done?: string) =>
    startTransition(async () => {
      const res = await fn();
      if (!res.ok) { addToast(res.error ?? "Erreur.", "error"); return; }
      if (done) addToast(done, "success");
      await reload();
      onChanged();
    });

  if (!deal) return null;
  if (!deal.ready) {
    return (
      <p className="rounded-lg border bg-subtle/50 px-4 py-3 text-[13px] text-muted-foreground">
        Offres et étapes jusqu&apos;à l&apos;acte : disponibles après la mise à jour de la base (migration 010).
      </p>
    );
  }

  const amountNum = Number(form.amount.replace(/[^\d]/g, "")) || 0;
  const counterNum = Number(counter.replace(/[^\d]/g, "")) || 0;
  const accepted = suggestedSalePrice(deal.offers);
  const done = stepsDone(deal.steps);
  const openOffers = deal.offers.filter((o) => o.status === "en-attente" || o.status === "contre-offre");

  const submitOffer = () =>
    run(async () => {
      const r = await addOffer(inquiryId, { amountChf: amountNum, financing: form.financing, conditions: form.conditions, validUntil: form.validUntil || null });
      if (r.ok) { setForm(EMPTY); setAdding(false); }
      return r;
    }, "Offre enregistrée.");

  return (
    <section aria-label="Offres et étapes jusqu'à l'acte" className="-mx-5 -mb-5 divide-y border-t sm:-mx-6 sm:-mb-6">
      {/* ── Offres ── */}
      <div className="px-5 py-5 sm:px-6">
        <div className="flex items-center justify-between gap-2">
          <h3 className="flex items-center gap-2 text-[15px] font-semibold tracking-[-0.01em]"><Gavel className="h-4 w-4 text-muted-foreground" aria-hidden /> Offres</h3>
          {!closed && !adding && (
            <Button size="sm" variant="outline" className="max-md:h-11" onClick={() => setAdding(true)}><Plus className="h-4 w-4" aria-hidden /> Noter une offre</Button>
          )}
        </div>

        {adding && (
          <div className="mt-3 space-y-4 rounded-lg border p-4">
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="block">
                <span className="mb-1.5 block text-[13px] font-medium">Montant proposé</span>
                <Input value={form.amount ? formatNumber(amountNum) : ""} onChange={(e) => setForm({ ...form, amount: e.target.value })} inputMode="numeric" placeholder="0"
                  trailing={<span className="pr-2 text-[12.5px] text-muted-foreground">CHF</span>} />
                {amountNum > 0 && askingPrice > 0 && (
                  <span className="mt-1.5 block text-[12px] text-muted-foreground">{gapLabel(amountNum, askingPrice)}</span>
                )}
              </label>
              <label className="block">
                <span className="mb-1.5 block text-[13px] font-medium">Valable jusqu&apos;au (facultatif)</span>
                <Input type="date" value={form.validUntil} min={today()} onChange={(e) => setForm({ ...form, validUntil: e.target.value })} />
              </label>
            </div>
            <div>
              <span className="mb-1.5 block text-[13px] font-medium">Financement</span>
              <div className="flex flex-wrap gap-1.5">
                {(Object.keys(FINANCING_LABEL) as Financing[]).map((f) => (
                  <button key={f} type="button" onClick={() => setForm({ ...form, financing: f })}
                    className={cn("h-11 rounded-md border px-3 text-[13px] transition-colors duration-150 md:h-8", form.financing === f ? "border-leman-border bg-leman-soft font-medium text-leman-text" : "bg-card text-secondary-text hover:border-border-strong")}>
                    {FINANCING_LABEL[f]}
                  </button>
                ))}
              </div>
            </div>
            <label className="block">
              <span className="mb-1.5 block text-[13px] font-medium">Conditions (facultatif)</span>
              <Textarea value={form.conditions} onChange={(e) => setForm({ ...form, conditions: e.target.value.slice(0, 1000) })} rows={2}
                placeholder="Sous réserve du financement, entrée en jouissance au 1er avril…" className="min-h-[72px]" />
            </label>
            <div className="flex flex-wrap gap-2 max-md:[&_button]:h-11">
              <Button size="sm" disabled={isPending || amountNum < 1000} onClick={submitOffer}>Enregistrer l&apos;offre</Button>
              <Button size="sm" variant="ghost" onClick={() => { setAdding(false); setForm(EMPTY); }}>Annuler</Button>
            </div>
          </div>
        )}

        {deal.offers.length === 0 && !adding ? (
          <p className="mt-2 max-w-2xl text-[13px] text-muted-foreground">Une offre reçue par écrit, au téléphone ou par e-mail ? Notez-la : vous gardez la trace, et l&apos;offre acceptée pré-remplit le prix final.</p>
        ) : (
          <ul className="mt-3 divide-y border-y">
            {deal.offers.map((o) => (
              <OfferRow key={o.id} o={o} askingPrice={askingPrice} closed={closed} pending={isPending}
                counterOpen={counterFor === o.id} counter={counter} counterNum={counterNum}
                onCounterOpen={() => { setCounterFor(o.id); setCounter(""); }}
                onCounterChange={setCounter}
                onCounterCancel={() => setCounterFor(null)}
                onStatus={(st) => run(async () => {
                  const r = await setOfferStatus(o.id, st, st === "contre-offre" ? counterNum : null);
                  if (r.ok) setCounterFor(null);
                  return r;
                }, st === "acceptee" ? "Offre acceptée. Passez aux étapes chez le notaire." : undefined)} />
            ))}
          </ul>
        )}
        {!closed && openOffers.length > 0 && (
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <CopilotButton label={openOffers.length > 1 ? "Comparer les offres avec le copilote" : "Analyser l'offre avec le copilote"} prompt={offersAnalysisPrompt(title, askingPrice, deal.offers)} />
            <span className="text-[12px] text-muted-foreground">Analyse neutre ; le nom de l&apos;acheteur n&apos;est pas transmis.</span>
          </div>
        )}
      </div>

      {/* ── Étapes jusqu'à l'acte ── */}
      <div className="px-5 py-5 sm:px-6">
        <div className="flex items-center justify-between gap-2">
          <h3 className="flex items-center gap-2 text-[15px] font-semibold tracking-[-0.01em]"><FileSignature className="h-4 w-4 text-muted-foreground" aria-hidden /> Jusqu&apos;à l&apos;acte</h3>
          <span className="text-[13px] font-medium tabular-nums text-muted-foreground">{done}/{DEAL_STEPS.length} étapes</span>
        </div>
        <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-subtle" aria-hidden>
          <div className="h-full rounded-full bg-leman transition-[width] duration-200" style={{ width: `${(done / DEAL_STEPS.length) * 100}%` }} />
        </div>
        <ol className="mt-3 space-y-1">
          {DEAL_STEPS.map((s) => {
            const at = deal.steps[s.key];
            return (
              <li key={s.key}>
                <button type="button" disabled={closed || isPending}
                  onClick={() => run(() => setDealStep(inquiryId, s.key, !at))}
                  className="flex min-h-11 w-full items-start gap-2.5 rounded-md px-2 py-2 text-left transition-colors duration-150 hover:bg-subtle/60 disabled:cursor-default disabled:hover:bg-transparent">
                  {at ? (
                    <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-leman text-primary-foreground"><Check className="h-3 w-3" aria-label="Fait" /></span>
                  ) : (
                    <Circle className="mt-0.5 h-5 w-5 shrink-0 text-border-strong" aria-hidden />
                  )}
                  <span className="min-w-0">
                    <span className={cn("block text-sm font-medium", at && "text-muted-foreground")}>{s.title}</span>
                    {!at && <span className="block text-[12px] leading-relaxed text-muted-foreground">{s.hint}</span>}
                    {at && <span className="block text-[12px] text-muted-foreground">le {new Date(at).toLocaleDateString("fr-CH")}</span>}
                  </span>
                </button>
              </li>
            );
          })}
        </ol>
        {!closed && deal.steps.acte && (
          <Button size="sm" className="mt-2 max-md:h-11" onClick={() => onConclude(accepted)}>
            Acte signé : confirmer la vente{accepted ? ` à ${chf(accepted)}` : ""}
          </Button>
        )}
        <details className="group/d mt-3 border-t">
          <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-3 text-[13px] font-medium [&::-webkit-details-marker]:hidden">Documents à réunir pour le notaire<ChevronDown className="h-4 w-4 text-muted-foreground transition-transform duration-150 group-open/d:rotate-180 motion-reduce:transition-none" aria-hidden /></summary>
          <ul className="space-y-1 pb-3 text-[13px] text-muted-foreground">
            {SELLER_DOCUMENTS.map((d) => <li key={d} className="flex gap-2"><span aria-hidden>–</span>{d}</li>)}
          </ul>
        </details>
        <p className="mt-3 text-[12px] leading-relaxed text-muted-foreground">
          En Suisse, la vente d&apos;un bien immobilier n&apos;est valable que par acte authentique chez le notaire (art. 216 CO). E-Dome suit le parcours ; il ne détient aucun fonds et ne rédige pas l&apos;acte.
        </p>
      </div>
    </section>
  );
}

function gapLabel(amount: number, asking: number) {
  const g = gapToAskingPct(amount, asking);
  if (g === null) return "";
  if (g === 0) return "Au prix demandé";
  return `${g > 0 ? "+" : ""}${String(g).replace(".", ",")} % par rapport au prix demandé (${chf(asking)})`;
}

function OfferRow({
  o, askingPrice, closed, pending, counterOpen, counter, counterNum, onCounterOpen, onCounterChange, onCounterCancel, onStatus,
}: {
  o: DealOffer; askingPrice: number; closed: boolean; pending: boolean;
  counterOpen: boolean; counter: string; counterNum: number;
  onCounterOpen: () => void; onCounterChange: (v: string) => void; onCounterCancel: () => void;
  onStatus: (s: "acceptee" | "refusee" | "contre-offre" | "retiree") => void;
}) {
  const expired = isExpired(o, today());
  const open = !closed && (o.status === "en-attente" || o.status === "contre-offre");
  const tone = o.status === "refusee" || o.status === "retiree" ? "opacity-70" : "";
  const badgeTone: StatusTone = o.status === "acceptee" ? "success" : expired || o.status === "contre-offre" ? "warning" : "neutral";
  return (
    <li className={cn("py-3.5", tone)}>
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <p className={cn("num text-[15px] font-semibold", (o.status === "refusee" || o.status === "retiree") && "text-muted-foreground")}>{chf(o.amountChf)}</p>
        <StatusBadge tone={badgeTone} dot={o.status === "acceptee"}>
          {expired ? "Expirée" : OFFER_STATUS_LABEL[o.status]}
          {o.status === "contre-offre" && o.counterAmountChf ? ` à ${chf(o.counterAmountChf)}` : ""}
        </StatusBadge>
      </div>
      <p className="mt-0.5 text-[13px] text-muted-foreground">
        {gapLabel(o.amountChf, askingPrice)}{askingPrice > 0 ? " · " : ""}{FINANCING_LABEL[o.financing]}
        {o.validUntil ? ` · valable jusqu'au ${new Date(o.validUntil).toLocaleDateString("fr-CH")}` : ""}
      </p>
      {o.conditions && <p className="mt-1.5 whitespace-pre-line text-[13px]">{o.conditions}</p>}

      {open && !counterOpen && (
        <div className="mt-3 flex flex-wrap gap-1.5 max-md:[&_button]:h-11">
          <Button size="sm" disabled={pending} onClick={() => onStatus("acceptee")}><Check className="h-4 w-4" aria-hidden /> Accepter</Button>
          <Button size="sm" variant="outline" disabled={pending} onClick={onCounterOpen}>Contre-offre</Button>
          <Button size="sm" variant="ghost" disabled={pending} onClick={() => onStatus("refusee")}>Refuser</Button>
          <Button size="sm" variant="ghost" className="text-muted-foreground" disabled={pending} onClick={() => onStatus("retiree")}><Undo2 className="h-4 w-4" aria-hidden /> Retirée</Button>
        </div>
      )}
      {open && counterOpen && (
        <div className="mt-3 flex flex-wrap items-end gap-2 max-md:[&_button]:h-11">
          <label className="block">
            <span className="mb-1.5 block text-[13px] font-medium">Votre contre-offre</span>
            <Input value={counter ? formatNumber(counterNum) : ""} onChange={(e) => onCounterChange(e.target.value)} inputMode="numeric" placeholder="0"
              containerClassName="w-full sm:w-[200px]" trailing={<span className="pr-2 text-[12px] text-muted-foreground">CHF</span>} />
          </label>
          <Button size="sm" disabled={pending || counterNum < 1000} onClick={() => onStatus("contre-offre")}>Noter la contre-offre</Button>
          <Button size="sm" variant="ghost" onClick={onCounterCancel}>Annuler</Button>
        </div>
      )}
    </li>
  );
}
