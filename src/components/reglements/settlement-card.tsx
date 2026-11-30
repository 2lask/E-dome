"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Copy, Check, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { StatusBadge, type StatusTone } from "@/components/ui/status-badge";
import { answerPayment, declarePaid, getEdomePayment, getPayeeDetails } from "@/lib/supabase/settlement-actions";
import { METHOD_LABEL, STATUS_LABEL, type PayMethod, type PayoutProfile, type Settlement } from "@/lib/reglements";
import { formatNumber } from "@/lib/format";
import { frDay } from "@/lib/my-property";
import { cn } from "@/lib/utils";

/* ── Une ligne de règlement ──────────────────────────────────────────────────
   Payeur : voir où verser (IBAN / TWINT de l'apporteur), puis « J'ai payé ».
   Apporteur : « Reçu » ou « Problème ». Le montant en grand est le net dû à
   l'apporteur ; la part E-Dome (12 %, comprise dans la commission promise)
   est indiquée à part, avec les coordonnées d'E-Dome si elles sont
   configurées (EDOME_PAYOUT_IBAN, EDOME_PAYOUT_HOLDER). */

const SOURCE_LABEL: Record<string, string> = {
  vente: "vente conclue",
  introduction: "mise en relation acceptée",
  answer: "récompense acceptée",
};

function CopyLine({ label, value }: { label: string; value: string }) {
  const [done, setDone] = useState(false);
  return (
    <div className="flex items-center justify-between gap-2 rounded-lg border bg-card py-1 pl-3.5 pr-1 text-[13px]">
      <span className="min-w-0 break-all"><span className="text-muted-foreground">{label} </span><span className="font-mono">{value}</span></span>
      <button type="button" aria-label={`Copier ${label}`} className="flex h-11 w-11 shrink-0 items-center justify-center rounded-md text-muted-foreground transition-colors duration-150 hover:bg-subtle hover:text-foreground md:h-9 md:w-9"
        onClick={() => { void navigator.clipboard.writeText(value.replace(/\s/g, "")); setDone(true); setTimeout(() => setDone(false), 1500); }}>
        {done ? <Check className="h-4 w-4 text-leman" aria-hidden /> : <Copy className="h-4 w-4" aria-hidden />}
      </button>
    </div>
  );
}

const STEPS = ["Dû", "Payé", "Confirmé"];
const STEP_INDEX: Record<Settlement["status"], number> = { due: 0, declared: 1, confirmed: 2, disputed: 1 };

export function SettlementCard({ s }: { s: Settlement }) {
  const router = useRouter();
  const [details, setDetails] = useState<PayoutProfile | null | undefined>(undefined);
  const [edome, setEdome] = useState<{ iban: string; holder: string } | null>(null);
  const [method, setMethod] = useState<PayMethod>("twint");
  const [error, setError] = useState("");
  const [isPending, startTransition] = useTransition();
  const status = STATUS_LABEL[s.status][s.role];
  const todo = (s.role === "payer" && s.status === "due") || (s.role === "payee" && s.status === "declared");
  const tone: StatusTone = s.status === "disputed" ? "danger" : s.status === "confirmed" ? "success" : todo ? "warning" : "neutral";

  const run = (fn: () => Promise<{ ok: boolean; error?: string }>) =>
    startTransition(async () => {
      setError("");
      const res = await fn();
      if (!res.ok) { setError(res.error ?? "Erreur."); return; }
      router.refresh();
    });

  const showDetails = () =>
    startTransition(async () => {
      const [res, ed] = await Promise.all([getPayeeDetails(s.id), getEdomePayment()]);
      if (!res.ok) { setError(res.error); return; }
      setDetails(res.details);
      setEdome(ed);
      if (res.details && !res.details.twintPhone) setMethod("virement");
    });

  return (
    <li className="rounded-xl border bg-card">
      <div className="grid gap-4 p-5 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-start sm:p-6">
        <div className="flex min-w-0 items-start gap-3">
          <span aria-hidden className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-subtle text-[13px] font-semibold text-secondary-text">
            {s.counterpartName.trim().charAt(0).toUpperCase() || "?"}
          </span>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <p className="text-[15px] font-semibold tracking-[-0.01em]">
                {s.role === "payer" ? `À ${s.counterpartName}` : `De ${s.counterpartName}`}
              </p>
              <StatusBadge tone={tone} dot={s.status === "confirmed"}>{status}</StatusBadge>
            </div>
            <p className="mt-0.5 text-[13px] text-muted-foreground">
              {(SOURCE_LABEL[s.sourceKind] ?? "commission due").replace(/^./, (c) => c.toUpperCase())} le {frDay(s.createdAt)}
              {s.method && s.status !== "due" && <> · par {METHOD_LABEL[s.method]}{s.declaredAt ? ` le ${frDay(s.declaredAt)}` : ""}</>}
            </p>
            {s.label && <p className="mt-0.5 line-clamp-1 text-[13px] text-secondary-text">{s.label}</p>}
          </div>
        </div>
        <div className="sm:text-right">
          <p className="text-[20px] font-semibold leading-tight tracking-[-0.02em] tabular-nums text-laiton">{formatNumber(s.netChf)} CHF</p>
          <p className="mt-0.5 text-[12px] tabular-nums text-muted-foreground">net · sur {formatNumber(s.grossChf)} CHF · part E-Dome {formatNumber(s.feeChf)} CHF</p>
        </div>
      </div>

      {/* Où en est le règlement : dû → payé → confirmé (déduit du statut réel). */}
      {s.status !== "disputed" && (
        <ol className="grid grid-cols-3 gap-2 px-5 pb-5 sm:px-6" aria-label="Avancement du règlement">
          {STEPS.map((label, i) => {
            const reached = i <= STEP_INDEX[s.status];
            return (
              <li key={label} className="min-w-0">
                <span className={cn("block h-1 rounded-full", reached ? "bg-leman" : "bg-subtle")} />
                <span className={cn("mt-1.5 flex items-center gap-1 truncate text-[12px]", reached ? "font-medium text-foreground" : "text-muted-foreground")}>
                  {reached && <Check className="h-3 w-3 shrink-0 text-leman" aria-hidden />}
                  {label}<span className="sr-only">{reached ? " (fait)" : " (à venir)"}</span>
                </span>
              </li>
            );
          })}
        </ol>
      )}

      {s.role === "payer" && s.status === "due" && (
        <div className="space-y-3 border-t bg-subtle/30 p-5 sm:px-6">
          {details === undefined ? (
            <Button size="sm" variant="outline" className="max-md:h-11" onClick={showDetails} disabled={isPending}>Voir où verser</Button>
          ) : details === null ? (
            <p className="rounded-lg border bg-card px-3.5 py-2.5 text-[13px]">{s.counterpartName} n&apos;a pas encore indiqué ses coordonnées de versement. Demandez-les-lui, ou revenez plus tard.</p>
          ) : (
            <div className="space-y-2">
              {details.twintPhone && <CopyLine label="TWINT" value={details.twintPhone} />}
              {details.iban && <CopyLine label="IBAN" value={details.iban} />}
              {details.holderName && <p className="text-[12px] text-muted-foreground">Titulaire : {details.holderName} · Communication : « E-Dome {s.id.slice(0, 8)} »</p>}
            </div>
          )}
          {details !== undefined && s.feeChf > 0 && (
            <div className="space-y-2 rounded-lg border bg-card p-3.5">
              <p className="text-[13px]"><span className="font-semibold">Part E-Dome : <span className="tabular-nums">{formatNumber(s.feeChf)} CHF</span></span> <span className="text-muted-foreground">(12 % de la commission de {formatNumber(s.grossChf)} CHF, déjà comprise dans le montant promis)</span></p>
              {edome ? (
                <>
                  <CopyLine label="IBAN E-Dome" value={edome.iban} />
                  <p className="text-[12px] text-muted-foreground">Titulaire : {edome.holder} · Communication : « Part E-Dome {s.id.slice(0, 8)} »</p>
                </>
              ) : (
                <p className="text-[12px] text-muted-foreground">E-Dome vous envoie sa facture par e-mail avec ses coordonnées de paiement.</p>
              )}
            </div>
          )}
          <div className="flex flex-wrap items-center gap-2">
            <select value={method} onChange={(e) => setMethod(e.target.value as PayMethod)} aria-label="Moyen de paiement"
              className="h-11 rounded-lg border border-input bg-card px-3 text-[13px] focus-visible:border-leman focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-leman/15 md:h-9">
              {(Object.keys(METHOD_LABEL) as PayMethod[]).map((m) => <option key={m} value={m}>{METHOD_LABEL[m]}</option>)}
            </select>
            <Button size="sm" className="max-md:h-11" disabled={isPending} onClick={() => run(() => declarePaid(s.id, method))}>
              {isPending && <Loader2 className="h-4 w-4 animate-spin" aria-hidden />}J&apos;ai payé {formatNumber(s.netChf)} CHF
            </Button>
          </div>
        </div>
      )}

      {s.role === "payee" && s.status === "declared" && (
        <div className="flex flex-wrap gap-2 border-t bg-subtle/30 p-5 sm:px-6 max-md:[&_button]:h-11">
          <Button size="sm" disabled={isPending} onClick={() => run(() => answerPayment(s.id, "confirmed"))}>J&apos;ai bien reçu le paiement</Button>
          <Button size="sm" variant="outline" disabled={isPending} onClick={() => run(() => answerPayment(s.id, "disputed"))}>Je n&apos;ai rien reçu</Button>
        </div>
      )}

      {s.status === "disputed" && (
        <p className="border-t px-5 py-4 text-[13px] text-muted-foreground sm:px-6">Contesté : écrivez-nous via la page Contact avec la référence « <span className="font-mono">{s.id.slice(0, 8)}</span> », nous vous aidons à le régler.</p>
      )}
      {error && <p role="alert" className="border-t px-5 py-3 text-[13px] text-[var(--danger-text)] sm:px-6">{error}</p>}
    </li>
  );
}
