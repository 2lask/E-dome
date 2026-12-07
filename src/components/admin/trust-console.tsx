"use client";

import { useState } from "react";
import { useAction } from "@/lib/use-action";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ExternalLink, Flag, Loader2, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { StatusBadge, type StatusTone } from "@/components/ui/status-badge";
import { WithdrawControl } from "@/components/admin/withdraw-control";
import { setPropertyVerified, setReportStatus, type AdminReport, type ReviewProperty } from "@/lib/supabase/trust-actions";
import { REPORT_REASON_SHORT, REPORT_STATUS_LABEL, zurichDay, type ReportStatus } from "@/lib/trust";
import { frDay } from "@/lib/my-property";
import { formatNumber } from "@/lib/format";
import { cn } from "@/lib/utils";

/* ── Console de confiance (vue) ──────────────────────────────────────────────
   Deux sections : les signalements (ouvrir le bien, « Traité », « Rejeté »),
   puis les biens récents avec « Vérifier l'annonce ». Poser le badge demande
   de cocher ce qui a été contrôlé : le badge ne dit rien de plus. */

const STATUS_TONE: Record<ReportStatus, StatusTone> = { ouvert: "warning", traite: "success", rejete: "neutral" };
const PX = "px-5 sm:px-6";

export function TrustConsoleView({ ready, canWithdraw, reports, properties }: { ready: boolean; canWithdraw: boolean; reports: AdminReport[]; properties: ReviewProperty[] }) {
  const [filter, setFilter] = useState<"ouvert" | "tous">("ouvert");
  const shown = filter === "ouvert" ? reports.filter((r) => r.status === "ouvert") : reports;
  const openCount = reports.filter((r) => r.status === "ouvert").length;

  return (
    <div className="mt-8 space-y-10">
      <Card className="overflow-hidden">
        <section aria-labelledby="signalements-titre">
          <CardHeader className="border-b">
            <CardTitle id="signalements-titre">Signalements</CardTitle>
            <CardDescription>
              {ready ? `${openCount} ouvert${openCount > 1 ? "s" : ""} · ${reports.length} au total (200 derniers)` : "Disponible après la migration 014."}
            </CardDescription>
          </CardHeader>
          {ready && (
            <div className={cn(PX, "flex gap-1 border-b py-2")} role="radiogroup" aria-label="Filtre">
              {(["ouvert", "tous"] as const).map((f) => (
                <button key={f} type="button" role="radio" aria-checked={filter === f} onClick={() => setFilter(f)}
                  className={cn("min-h-9 rounded-md px-3 text-[13px] max-md:min-h-11 font-medium transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-ring",
                    filter === f ? "bg-leman-soft text-leman-text" : "text-muted-foreground hover:bg-subtle hover:text-foreground")}>
                  {f === "ouvert" ? "Ouverts" : "Tous"}
                </button>
              ))}
            </div>
          )}
          {!ready ? null : shown.length === 0 ? (
            <p className={cn(PX, "flex items-center gap-2 py-8 text-[14px] text-muted-foreground")}>
              <Flag className="h-4 w-4" aria-hidden /> {filter === "ouvert" ? "Aucun signalement ouvert." : "Aucun signalement reçu."}
            </p>
          ) : (
            <ul className="divide-y">
              {shown.map((r) => <ReportRow key={r.id} r={r} canWithdraw={canWithdraw} />)}
            </ul>
          )}
        </section>
      </Card>

      <Card className="overflow-hidden">
        <section aria-labelledby="verification-titre">
          <CardHeader className="border-b">
            <CardTitle id="verification-titre">Contrôler les annonces</CardTitle>
            <CardDescription>Les 60 biens les plus récents. Le badge tombe si le propriétaire modifie ce qui a été contrôlé.</CardDescription>
          </CardHeader>
          {properties.length === 0 ? (
            <p className={cn(PX, "py-8 text-[14px] text-muted-foreground")}>Aucun bien publié.</p>
          ) : (
            <ul className="divide-y">
              {properties.map((p) => <PropertyRow key={p.id} p={p} ready={ready} canWithdraw={canWithdraw} />)}
            </ul>
          )}
        </section>
      </Card>
    </div>
  );
}

function ReportRow({ r, canWithdraw }: { r: AdminReport; canWithdraw: boolean }) {
  const router = useRouter();
  const [pending, start] = useAction();
  const [error, setError] = useState("");
  const act = (status: ReportStatus) => start(async () => {
    setError("");
    const res = await setReportStatus(r.id, status);
    if (res.ok) router.refresh(); else setError(res.error);
  });

  return (
    <li className={cn(PX, "flex flex-col gap-3 py-4 lg:flex-row lg:items-start lg:gap-6")}>
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <p className="text-[14px] font-semibold">{REPORT_REASON_SHORT[r.reason] ?? r.reason}</p>
          <StatusBadge tone={STATUS_TONE[r.status]} dot>{REPORT_STATUS_LABEL[r.status]}</StatusBadge>
          <span className="text-[12px] text-muted-foreground">
            reçu le {frDay(zurichDay(r.createdAt))} · {r.fromMember ? "par un membre" : "par un visiteur"}
            {r.handledAt ? ` · traité le ${frDay(zurichDay(r.handledAt))}` : ""}
          </span>
        </div>
        <Link href={`/explorer/${r.propertyId}`} target="_blank" className="mt-1 inline-flex max-w-full items-center gap-1.5 text-[14px] font-medium text-leman hover:underline">
          <span className="truncate">{r.propertyTitle ?? "Annonce"}{r.propertyCity ? ` · ${r.propertyCity}` : ""}</span>
          <ExternalLink className="h-3.5 w-3.5 shrink-0" aria-hidden />
          <span className="sr-only">(ouvre un nouvel onglet)</span>
        </Link>
        {r.details && <p className="mt-2 max-w-2xl whitespace-pre-line text-[13px] leading-relaxed text-secondary-text">{r.details}</p>}
        {r.contactEmail && (
          <p className="mt-1.5 text-[13px] text-muted-foreground">
            Répondre : <a className="font-medium text-leman hover:underline" href={`mailto:${r.contactEmail}`}>{r.contactEmail}</a>
          </p>
        )}
        {error && <p role="alert" className="mt-2 text-[12px] text-danger">{error}</p>}
        {canWithdraw && <WithdrawControl className="mt-3" propertyId={r.propertyId} withdrawal={r.withdrawal} initialReason={r.reason} />}
      </div>
      <div className="flex shrink-0 gap-2">
        {r.status === "ouvert" ? (
          <>
            <Button size="sm" className="max-md:min-h-11" variant="outline" disabled={pending} onClick={() => act("traite")}>
              {pending && <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden />}Traité
            </Button>
            <Button size="sm" className="max-md:min-h-11" variant="outline" disabled={pending} onClick={() => act("rejete")}>Rejeté</Button>
          </>
        ) : (
          <Button size="sm" className="max-md:min-h-11" variant="ghost" disabled={pending} onClick={() => act("ouvert")}>Rouvrir</Button>
        )}
      </div>
    </li>
  );
}

function PropertyRow({ p, ready, canWithdraw }: { p: ReviewProperty; ready: boolean; canWithdraw: boolean }) {
  const router = useRouter();
  const [pending, start] = useAction();
  const [confirming, setConfirming] = useState(false);
  const [checked, setChecked] = useState(false);
  const [error, setError] = useState("");
  const act = (verified: boolean) => start(async () => {
    setError("");
    const res = await setPropertyVerified(p.id, verified);
    if (res.ok) { setConfirming(false); setChecked(false); router.refresh(); } else setError(res.error);
  });
  const unit = p.transactionType === "vente" ? "" : p.transactionType === "location-ct" ? " / nuit" : " / mois";

  return (
    <li className={cn(PX, "py-4")}>
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:gap-6">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <Link href={`/explorer/${p.id}`} target="_blank" className="truncate text-[14px] font-medium hover:underline">{p.title}</Link>
            {p.verifiedAt && (
              <StatusBadge tone="success" icon={<ShieldCheck className="h-3.5 w-3.5" aria-hidden />}>Vérifiée le {frDay(zurichDay(p.verifiedAt))}</StatusBadge>
            )}
            {p.openReports > 0 && <StatusBadge tone="warning" dot>{p.openReports} signalement{p.openReports > 1 ? "s" : ""}</StatusBadge>}
          </div>
          <p className="mt-0.5 text-[13px] text-muted-foreground">
            {p.city} · <span className="num whitespace-nowrap">CHF&nbsp;{formatNumber(p.price)}{unit}</span> · {p.hostName} · publiée le {frDay(zurichDay(p.createdAt))}
          </p>
        </div>
        <div className="flex shrink-0 gap-2">
          {!ready ? (
            <span className="text-[12px] text-muted-foreground">Migration 014</span>
          ) : p.verifiedAt ? (
            <Button size="sm" className="max-md:min-h-11" variant="ghost" disabled={pending} onClick={() => act(false)}>Retirer le badge</Button>
          ) : (
            <Button size="sm" className="max-md:min-h-11" variant="outline" disabled={pending} onClick={() => setConfirming((c) => !c)} aria-expanded={confirming}>
              <ShieldCheck className="h-3.5 w-3.5" aria-hidden />Vérifier l&apos;annonce
            </Button>
          )}
        </div>
      </div>
      {confirming && ready && !p.verifiedAt && (
        <div className="mt-3 rounded-lg border bg-subtle p-4">
          <label className="flex items-start gap-2.5 text-[13px] leading-relaxed text-secondary-text">
            <input type="checkbox" checked={checked} onChange={(e) => setChecked(e.target.checked)} className="mt-0.5 h-4 w-4 shrink-0 accent-leman" />
            <span>
              J&apos;ai contrôlé à la main les informations de cette annonce (adresse, photos, prix, description) et
              l&apos;identité de son propriétaire. Le badge « Vérifiée par E-Dome » sera visible de tous.
            </span>
          </label>
          <div className="mt-3 flex gap-2">
            <Button size="sm" className="max-md:min-h-11" disabled={!checked || pending} onClick={() => act(true)}>
              {pending && <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden />}Poser le badge
            </Button>
            <Button size="sm" className="max-md:min-h-11" variant="ghost" onClick={() => { setConfirming(false); setChecked(false); }}>Annuler</Button>
          </div>
        </div>
      )}
      {error && <p role="alert" className="mt-2 text-[12px] text-danger">{error}</p>}
      {canWithdraw && <WithdrawControl className="mt-3" propertyId={p.id} withdrawal={p.withdrawal} />}
    </li>
  );
}
