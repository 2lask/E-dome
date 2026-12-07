"use client";

import { useState } from "react";
import { useAction } from "@/lib/use-action";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, Pause, Play, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { NativeSelect } from "@/components/ui/native-select";
import { StatusBadge } from "@/components/ui/status-badge";
import { useToast } from "@/components/ui/toast";
import { FREQUENCY_LABEL, type AlertFrequency } from "@/lib/alerts";
import { frDay } from "@/lib/my-property";
import { formatNumber } from "@/lib/format";
import { deleteAlert, markAlertSeen, setAlertActive, setAlertFrequency, type MyAlert } from "@/lib/supabase/alert-actions";

/* ── La liste des alertes (/alertes) ─────────────────────────────────────────
   Une ligne par alerte : nom, nouveaux biens depuis la dernière visite,
   fréquence, et trois actions (voir, pause, supprimer). La suppression se
   confirme sur place. Après chaque action, la page se recharge depuis le
   serveur (compteurs et pastilles à jour). */

export function AlertsList({ alerts }: { alerts: MyAlert[] }) {
  return (
    <ul className="mt-8 divide-y overflow-hidden rounded-xl border bg-card">
      {alerts.map((a) => (
        <AlertRow key={a.id} alert={a} />
      ))}
    </ul>
  );
}

function AlertRow({ alert: a }: { alert: MyAlert }) {
  const router = useRouter();
  const { addToast } = useToast();
  const [pending, startTransition] = useAction();
  const [confirming, setConfirming] = useState(false);

  const run = (action: () => Promise<{ ok: boolean; error?: string }>, done?: string) =>
    startTransition(async () => {
      const r = await action();
      if (!r.ok) {
        addToast(r.error ?? "L'action n'a pas abouti.", "error");
        return;
      }
      if (done) addToast(done, "success");
      router.refresh();
    });

  const fresh = a.active && (a.newCount ?? 0) > 0;

  return (
    <li className="flex flex-col gap-4 p-4 sm:p-5 lg:flex-row lg:items-center" aria-busy={pending}>
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="truncate text-[15px] font-semibold leading-snug tracking-[-0.01em]">{a.label}</h2>
          {!a.active ? (
            <StatusBadge tone="neutral">En pause</StatusBadge>
          ) : fresh ? (
            <span className="inline-flex min-h-[22px] items-center rounded-md bg-leman-soft px-2 py-0.5 text-[12px] font-medium tabular-nums text-leman-text">
              {formatNumber(a.newCount!)} nouveau{a.newCount! > 1 ? "x" : ""} bien{a.newCount! > 1 ? "s" : ""}
            </span>
          ) : a.newCount === null ? (
            <span className="text-[12px] text-muted-foreground">Nouveaux biens indisponibles</span>
          ) : (
            <span className="text-[12px] text-muted-foreground">Aucun nouveau bien</span>
          )}
        </div>
        <p className="mt-1 text-[13px] text-muted-foreground">
          Créée le {frDay(a.createdAt)}
          {a.lastSeenAt ? ` · dernière visite le ${frDay(a.lastSeenAt)}` : ""}
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <NativeSelect
          aria-label={`Fréquence des e-mails pour « ${a.label} »`}
          value={a.frequency}
          disabled={pending || !a.active}
          onChange={(e) => run(() => setAlertFrequency(a.id, e.target.value as AlertFrequency), "Fréquence enregistrée.")}
          className="w-full sm:w-56"
        >
          {(Object.keys(FREQUENCY_LABEL) as AlertFrequency[]).map((f) => (
            <option key={f} value={f}>{FREQUENCY_LABEL[f]}</option>
          ))}
        </NativeSelect>

        <Button asChild size="sm" variant={fresh ? "default" : "outline"} className="max-md:h-11">
          <Link href={a.href} onClick={() => void markAlertSeen(a.id)}>
            Voir les résultats <ArrowRight className="h-4 w-4" aria-hidden />
          </Link>
        </Button>

        <Button
          type="button"
          size="sm"
          variant="ghost"
          disabled={pending}
          onClick={() => run(() => setAlertActive(a.id, !a.active), a.active ? "Alerte en pause." : "Alerte reprise.")}
          className="max-md:h-11"
          aria-label={a.active ? `Mettre en pause « ${a.label} »` : `Reprendre « ${a.label} »`}
        >
          {a.active ? <Pause className="h-4 w-4" aria-hidden /> : <Play className="h-4 w-4" aria-hidden />}
          {a.active ? "Pause" : "Reprendre"}
        </Button>

        {confirming ? (
          <span className="inline-flex items-center gap-1">
            <Button type="button" size="sm" variant="destructive" disabled={pending} onClick={() => run(() => deleteAlert(a.id), "Alerte supprimée.")} className="max-md:h-11">
              Confirmer la suppression
            </Button>
            <Button type="button" size="sm" variant="ghost" disabled={pending} onClick={() => setConfirming(false)} className="max-md:h-11">
              Annuler
            </Button>
          </span>
        ) : (
          <Button
            type="button"
            size="sm"
            variant="ghost"
            disabled={pending}
            onClick={() => setConfirming(true)}
            className="text-muted-foreground max-md:h-11"
            aria-label={`Supprimer « ${a.label} »`}
          >
            <Trash2 className="h-4 w-4" aria-hidden /> Supprimer
          </Button>
        )}
      </div>
    </li>
  );
}
