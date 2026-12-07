"use client";

import { useAction } from "@/lib/use-action";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AlertTriangle, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardAction, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { StatusBadge } from "@/components/ui/status-badge";
import { markMyApporteurAlertsRead, type ApporteurAlert } from "@/lib/supabase/trust-actions";
import { commissionLabel } from "@/lib/commission";
import { ALERT_KIND_LABEL, zurichDay, type AlertLeadSnapshot } from "@/lib/trust";
import { frDay } from "@/lib/my-property";
import { cn } from "@/lib/utils";

/* ── Alertes de l'apporteur : bien retiré, vendu ou loué ─────────────────────
   Le propriétaire a retiré l'annonce, ou l'a indiquée vendue ou louée, alors
   qu'un lead venu par le lien de l'apporteur était encore ouvert. L'alerte
   garde la date et les conditions figées de ces leads (rien sur l'acheteur),
   même si le bien a été supprimé. Migration 014 ; sans elle, liste vide. */

const PX = "px-5 sm:px-6";

function termsOf(l: AlertLeadSnapshot): string {
  if (!l.commission_kind) return "conditions non renseignées";
  return commissionLabel({ kind: l.commission_kind, amountChf: l.commission_amount_chf, ratePct: l.commission_rate_pct, dueOn: "conclusion" });
}

function AlertItem({ a }: { a: ApporteurAlert }) {
  const n = a.leads.length;
  return (
    <li className={cn(PX, "py-4")}>
      <div className="flex flex-wrap items-center gap-2">
        <StatusBadge tone={a.read ? "neutral" : "warning"} dot>{ALERT_KIND_LABEL[a.kind]}</StatusBadge>
        <p className="min-w-0 text-[14px] font-medium">{a.propertyTitle}</p>
        <span className="text-[12px] text-muted-foreground">le {frDay(zurichDay(a.createdAt))}</span>
      </div>
      <p className="mt-1.5 max-w-2xl text-[13px] leading-relaxed text-secondary-text">
        {a.kind === "retire"
          ? "Le propriétaire a retiré l'annonce"
          : `Le propriétaire a indiqué le bien ${a.kind === "vendu" ? "vendu" : "loué"}`}
        {` alors que ${n > 1 ? `${n} contacts venus` : "un contact venu"} par votre lien ${n > 1 ? "n'étaient" : "n'était"} pas conclu${n > 1 ? "s" : ""}.`}
        {a.kind === "retire" ? " Si une affaire se conclut malgré tout avec cette personne, parlez-en au propriétaire." : " Si l'affaire s'est faite avec cette personne, les conditions figées s'appliquent."}
      </p>
      {n > 0 && (
        <ul className="mt-2 space-y-0.5 text-[12px] text-muted-foreground">
          {a.leads.map((l, i) => (
            <li key={`${l.created_at}-${i}`}>
              Lead du {frDay(zurichDay(l.created_at))} · conditions figées : <span className="font-medium text-laiton">{termsOf(l)}</span>
            </li>
          ))}
        </ul>
      )}
    </li>
  );
}

export function ApporteurAlertsCard({ alerts, accordHref }: { alerts: ApporteurAlert[]; accordHref?: (propertyId: string) => string | null }) {
  const router = useRouter();
  const [pending, start] = useAction();
  const unread = alerts.filter((a) => !a.read);
  const past = alerts.filter((a) => a.read);
  if (alerts.length === 0) return null;

  return (
    <Card className={cn("mb-6 overflow-hidden", unread.length > 0 && "border-warning/40")}>
      <section aria-labelledby="alertes-apport-titre">
        <CardHeader className="border-b">
          <CardTitle id="alertes-apport-titre" className="flex items-center gap-2">
            <AlertTriangle className="h-4 w-4 text-warning" aria-hidden />
            Biens retirés ou vendus
          </CardTitle>
          <CardDescription>
            {unread.length > 0
              ? `${unread.length} nouvelle${unread.length > 1 ? "s" : ""} alerte${unread.length > 1 ? "s" : ""} sur des biens où un de vos leads était ouvert`
              : "Aucune nouvelle alerte"}
          </CardDescription>
          {unread.length > 0 && (
            <CardAction>
              <Button variant="ghost" size="sm" disabled={pending} className="-mr-2 max-md:min-h-11"
                onClick={() => start(async () => { const r = await markMyApporteurAlertsRead(); if (r.ok) router.refresh(); })}>
                {pending && <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden />}Marquer comme lu
              </Button>
            </CardAction>
          )}
        </CardHeader>
        {unread.length > 0 && <ul className="divide-y">{unread.map((a) => <AlertItem key={a.id} a={a} />)}</ul>}
        {past.length > 0 && (
          <details className={cn(unread.length > 0 && "border-t")}>
            <summary className={cn(PX, "flex min-h-11 cursor-pointer items-center py-2 text-[13px] font-medium text-muted-foreground hover:text-foreground")}>
              Alertes passées ({past.length})
            </summary>
            <ul className="divide-y border-t">{past.map((a) => <AlertItem key={a.id} a={a} />)}</ul>
          </details>
        )}
        {accordHref && unread.some((a) => a.propertyId && accordHref(a.propertyId)) && (
          <p className={cn(PX, "border-t py-3 text-[13px]")}>
            {unread.filter((a) => a.propertyId && accordHref(a.propertyId)).slice(0, 3).map((a) => (
              <Link key={a.id} href={accordHref(a.propertyId!)!} className="mr-4 font-medium text-leman hover:underline">
                Récapitulatif · {a.propertyTitle}
              </Link>
            ))}
          </p>
        )}
      </section>
    </Card>
  );
}
