"use client";

import { useState } from "react";
import { useAction } from "@/lib/use-action";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Check, X, Mail, Phone, ExternalLink } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { StatusBadge } from "@/components/ui/status-badge";
import { useToast } from "@/components/ui/toast";
import { decideAnswer } from "@/lib/supabase/search-actions";
import { relativeFr } from "@/lib/demandes";
import { formatNumber } from "@/lib/format";
import type { SearchAnswer } from "@/lib/recherches";

/* ── Propositions reçues sur MES recherches à récompense ─────────────────────
   Même règle que les mises en relation : accepter rend la récompense due (montant
   figé) et révèle les coordonnées d'un tiers éventuel ; refuser ne coûte rien. */

export function AnswersInbox({ answers }: { answers: SearchAnswer[] }) {
  if (answers.length === 0) return null;
  const pending = answers.filter((a) => a.status === "proposee");
  const accepted = answers.filter((a) => a.status === "acceptee");
  return (
    <section aria-labelledby="propositions-t" className="mb-10">
      <div className="mb-4 flex items-center gap-2">
        <h2 id="propositions-t" className="text-[18px] font-semibold leading-[1.3] tracking-[-0.01em] md:text-[20px]">Propositions sur vos recherches</h2>
        {pending.length > 0 && <StatusBadge tone="warning">{pending.length}</StatusBadge>}
      </div>
      <ul className="grid gap-3 sm:gap-4 lg:grid-cols-2">
        {[...pending, ...accepted].map((a) => <li key={a.id}><AnswerCard a={a} /></li>)}
      </ul>
    </section>
  );
}

function AnswerCard({ a }: { a: SearchAnswer }) {
  const router = useRouter();
  const { addToast } = useToast();
  const [confirming, setConfirming] = useState(false);
  const [isPending, startTransition] = useAction();
  const decide = (d: "acceptee" | "refusee") =>
    startTransition(async () => {
      const res = await decideAnswer(a.id, d);
      if (!res.ok) { addToast(res.error, "error"); return; }
      addToast(d === "acceptee" ? `Acceptée. La récompense de ${formatNumber(a.rewardChf)} CHF est due.` : "Refusée. Rien n'est dû.", d === "acceptee" ? "success" : "info");
      router.refresh();
    });

  return (
    <article className="flex h-full flex-col rounded-xl border bg-card p-5">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[13px] text-muted-foreground"><span className="font-medium text-foreground">{a.authorName}</span> vous propose</p>
          <Link href={`/recherches/${a.searchId}`} className="block truncate text-sm font-medium hover:underline">{a.searchTitle}</Link>
        </div>
        <Badge variant="prime" className="shrink-0">{formatNumber(a.rewardChf)} CHF</Badge>
      </div>
      <p className="mt-4 whitespace-pre-line border-l-2 border-border-strong pl-3.5 text-[14px] leading-relaxed">{a.pitch}</p>
      {a.propertyId && (
        <Link href={`/explorer/${a.propertyId}`} className="mt-2 inline-flex min-h-11 items-center gap-1 text-[13px] font-medium text-leman hover:underline md:min-h-0">
          Voir l&apos;annonce proposée <ExternalLink className="h-3.5 w-3.5" aria-hidden />
        </Link>
      )}
      {a.status === "acceptee" ? (
        <div className="mt-3 rounded-lg bg-subtle/70 p-3.5 text-[13px]">
          <StatusBadge tone="success" dot>Acceptée · récompense due</StatusBadge>
          {a.contact ? (
            <div className="mt-1.5 flex flex-wrap gap-x-4 gap-y-1">
              <span>{a.contact.name}</span>
              {a.contact.email && <a href={`mailto:${a.contact.email}`} className="inline-flex min-h-11 items-center gap-1 text-leman hover:underline md:min-h-6"><Mail className="h-3.5 w-3.5" aria-hidden />{a.contact.email}</a>}
              {a.contact.phone && <a href={`tel:${a.contact.phone.replace(/\s/g, "")}`} className="inline-flex min-h-11 items-center gap-1 text-leman hover:underline md:min-h-6"><Phone className="h-3.5 w-3.5" aria-hidden />{a.contact.phone}</a>}
            </div>
          ) : (
            <p className="mt-1 text-muted-foreground">Contactez {a.authorName} pour la suite.</p>
          )}
          <Link href="/reglements" className="mt-2 inline-flex min-h-11 items-center font-medium text-leman underline underline-offset-2 md:min-h-6">Régler la récompense</Link>
        </div>
      ) : (
        <>
          <p className="mt-2 text-[12px] text-muted-foreground">
            Récompense fixe, due seulement si vous acceptez. Les coordonnées éventuelles apparaissent après acceptation. {relativeFr(a.createdAt)}.
          </p>
          <div className="mt-auto flex flex-wrap gap-2 pt-4 max-md:[&_button]:h-11">
            {confirming ? (
              <>
                <Button size="sm" disabled={isPending} onClick={() => decide("acceptee")}><Check className="h-4 w-4" aria-hidden /> Confirmer · je dois {formatNumber(a.rewardChf)} CHF</Button>
                <Button variant="ghost" size="sm" onClick={() => setConfirming(false)}>Annuler</Button>
              </>
            ) : (
              <>
                <Button size="sm" disabled={isPending} onClick={() => setConfirming(true)}>Accepter</Button>
                <Button variant="outline" size="sm" disabled={isPending} onClick={() => decide("refusee")}><X className="h-4 w-4" aria-hidden /> Refuser · rien dû</Button>
              </>
            )}
          </div>
        </>
      )}
    </article>
  );
}
