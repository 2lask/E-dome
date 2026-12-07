"use client";

import { useId, useState } from "react";
import { useAction } from "@/lib/use-action";
import { useRouter } from "next/navigation";
import { EyeOff, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { StatusBadge } from "@/components/ui/status-badge";
import { reinstateListing, withdrawListing, type Withdrawal } from "@/lib/supabase/trust-actions";
import { REPORT_REASONS, REPORT_REASON_SHORT, WITHDRAW_NOTE_MAX, zurichDay, type ReportReason } from "@/lib/trust";
import { frDay } from "@/lib/my-property";

/* ── Retirer une annonce du site (équipe) ────────────────────────────────────
   Un motif, un message facultatif au propriétaire, et, pour les cas graves,
   la suspension du compte. Tout est réversible par « Remettre en ligne ». */

export function WithdrawControl({ propertyId, withdrawal, initialReason = "", className }: {
  propertyId: string; withdrawal: Withdrawal | null; initialReason?: ReportReason | ""; className?: string;
}) {
  const router = useRouter();
  const uid = useId();
  const [pending, start] = useAction();
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState<string>(initialReason);
  const [note, setNote] = useState("");
  const [suspend, setSuspend] = useState(false);
  const [error, setError] = useState("");
  const run = (fn: () => Promise<{ ok: true } | { ok: false; error: string }>) => start(async () => {
    setError("");
    const res = await fn();
    if (res.ok) { setOpen(false); router.refresh(); } else setError(res.error);
  });
  const alert = error && <p role="alert" className="mt-2 text-[12px] text-danger">{error}</p>;

  if (withdrawal) {
    return (
      <div className={className}>
        <div className="flex flex-wrap items-center gap-2">
          <StatusBadge tone="danger" dot>
            Retirée le {frDay(zurichDay(withdrawal.at))} · {REPORT_REASON_SHORT[withdrawal.reason]}{withdrawal.suspended ? " · compte suspendu" : ""}
          </StatusBadge>
          <Button size="sm" variant="ghost" className="max-md:min-h-11" disabled={pending} onClick={() => run(() => reinstateListing(propertyId))}>
            {pending && <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden />}
            {withdrawal.suspended ? "Réactiver le compte et ses annonces" : "Remettre en ligne"}
          </Button>
        </div>
        {alert}
      </div>
    );
  }

  return (
    <div className={className}>
      <Button size="sm" variant="ghost" className="-ml-2 text-danger max-md:min-h-11" aria-expanded={open} aria-controls={`${uid}-p`} onClick={() => setOpen((o) => !o)}>
        <EyeOff className="h-3.5 w-3.5" aria-hidden />Retirer du site
      </Button>
      {open && (
        <div id={`${uid}-p`} className="mt-2 max-w-xl space-y-3 rounded-lg border bg-subtle p-4 text-[13px]">
          <div>
            <label htmlFor={`${uid}-r`} className="mb-1.5 block font-medium">Motif</label>
            <select id={`${uid}-r`} value={reason} onChange={(e) => setReason(e.target.value)}
              className="h-10 w-full rounded-lg border border-input bg-card px-3 text-[14px] max-md:min-h-11">
              <option value="">Choisir…</option>
              {REPORT_REASONS.map((r) => <option key={r} value={r}>{REPORT_REASON_SHORT[r]}</option>)}
            </select>
          </div>
          <div>
            <label htmlFor={`${uid}-n`} className="mb-1.5 block font-medium">Message au propriétaire (facultatif)</label>
            <Textarea id={`${uid}-n`} rows={2} maxLength={WITHDRAW_NOTE_MAX} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Ce qu'il doit corriger" />
          </div>
          <label className="flex items-start gap-2.5 leading-relaxed">
            <input type="checkbox" checked={suspend} onChange={(e) => setSuspend(e.target.checked)} className="mt-0.5 h-4 w-4 shrink-0 accent-leman" />
            <span><span className="font-medium">Suspendre aussi son compte.</span> Il ne pourra plus se connecter et toutes ses annonces seront retirées.</span>
          </label>
          {(reason === "arnaque" || reason === "fausse-annonce") && (
            <p className="text-muted-foreground">Les personnes qui ont écrit au sujet de ce bien recevront une mise en garde par e-mail.</p>
          )}
          <div className="flex gap-2">
            <Button size="sm" variant="destructive" className="max-md:min-h-11" disabled={!reason || pending} onClick={() => run(() => withdrawListing({ id: propertyId, reason, note, suspend }))}>
              {pending && <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden />}{suspend ? "Retirer et suspendre" : "Retirer l'annonce"}
            </Button>
            <Button size="sm" variant="ghost" className="max-md:min-h-11" onClick={() => setOpen(false)}>Annuler</Button>
          </div>
        </div>
      )}
      {alert}
    </div>
  );
}
