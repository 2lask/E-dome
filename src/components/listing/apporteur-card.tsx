"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { Copy, Check, Loader2, Share2, MessageCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { getOrCreateMyLink } from "@/lib/supabase/apport-actions";
import { commissionLabel, dueLabel, netForApporteur, type CommissionTerms } from "@/lib/commission";
import { formatNumber } from "@/lib/format";
import type { TransactionType } from "@/lib/types";
import { track } from "./track";

/* ── « Recommandez ce bien, touchez la commission » ──────────────────────────
   Le cœur de l'apport d'affaires sur la fiche : combien on gagne, puis UN
   bouton qui donne un lien personnel tracé (et le partage WhatsApp). Tout
   lead arrivé par ce lien est attribué à l'apporteur pendant 60 jours.
   Carte neutre : seul le montant est en laiton (DESIGN.md §1.3). Le bouton
   est secondaire, l'action principale de la colonne restant le contact. */

export function ApporteurCard({
  propertyId, title, city, terms, estimateChf, member, transactionType,
}: {
  propertyId: string;
  title: string;
  city: string;
  terms: CommissionTerms;
  estimateChf: number;
  member: boolean;
  transactionType?: TransactionType;
}) {
  const [url, setUrl] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [copied, setCopied] = useState(false);
  const [isPending, startTransition] = useTransition();
  const net = Math.round(netForApporteur(estimateChf));
  const message = `${title} à ${city} — je pense que ça peut t'intéresser :`;

  const getLink = () =>
    startTransition(async () => {
      setError("");
      const res = await getOrCreateMyLink(propertyId);
      if (!res.ok) { setError(res.error); return; }
      setUrl(`${window.location.origin}/explorer/${propertyId}?ref=${res.code}`);
    });

  const copy = async () => {
    if (!url) return;
    await navigator.clipboard.writeText(url);
    setCopied(true);
    track(propertyId, "partage");
    setTimeout(() => setCopied(false), 1800);
  };
  const share = async () => {
    if (!url) return;
    track(propertyId, "partage");
    try { if (navigator.share) await navigator.share({ title, text: message, url }); else await copy(); } catch { /* annulé */ }
  };

  return (
    <div className="rounded-xl border bg-card p-5">
      <h2 className="text-[15px] font-semibold leading-snug tracking-[-0.01em] text-foreground">Recommandez ce bien</h2>
      <p className="mt-1 text-[13px] leading-relaxed text-muted-foreground">
        {terms.dueOn === "acceptation" ? "Vous touchez, dès que le vendeur accepte le contact que vous lui amenez :" : `Vous touchez, si la personne que vous amenez ${terms.kind === "pourcentage" ? "achète" : "signe"} :`}
      </p>
      <p className="mt-3 text-[28px] font-semibold leading-none tracking-[-0.02em] tabular-nums text-laiton">
        {terms.kind === "pourcentage" ? "≈ " : ""}{formatNumber(net)} CHF
      </p>
      <p className="mt-2 text-[12px] leading-relaxed text-muted-foreground">
        Commission {commissionLabel(terms)}, {dueLabel(terms, transactionType)} · net après la part E-Dome (12 %)
      </p>

      {!url && (
        <ol className="mt-4 space-y-2 border-t pt-4 text-[13px] text-secondary-text">
          {["Obtenez votre lien personnel", "Partagez-le à qui cherche", terms.dueOn === "acceptation" ? "Contact accepté : vous touchez la commission" : "Vente conclue : vous touchez la commission"].map((s, i) => (
            <li key={s} className="flex items-start gap-2.5">
              <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full border text-[11px] font-medium tabular-nums text-muted-foreground">{i + 1}</span>
              <span className="pt-px">{s}</span>
            </li>
          ))}
        </ol>
      )}

      {!member ? (
        <Button asChild variant="outline" className="mt-4 h-11 w-full">
          <Link href={`/auth/inscription?redirect=${encodeURIComponent(`/explorer/${propertyId}#recommander`)}`}>Obtenir mon lien d&apos;apporteur</Link>
        </Button>
      ) : !url ? (
        <Button variant="outline" className="mt-4 h-11 w-full" onClick={getLink} disabled={isPending}>
          {isPending && <Loader2 className="h-4 w-4 animate-spin" aria-hidden />} Obtenir mon lien d&apos;apporteur
        </Button>
      ) : (
        <div className="mt-4 space-y-2">
          <div className="flex items-center gap-2 rounded-lg border bg-subtle py-0.5 pl-3 pr-0.5">
            <span className="min-w-0 flex-1 truncate font-mono text-[12px] text-foreground">{url.replace(/^https?:\/\//, "")}</span>
            <button type="button" onClick={() => void copy()} aria-label="Copier mon lien" className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-card hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring max-md:h-11 max-md:w-11">
              {copied ? <Check className="h-4 w-4 text-leman" aria-hidden /> : <Copy className="h-4 w-4" aria-hidden />}
            </button>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <Button asChild variant="outline" className="h-11">
              <a href={`https://wa.me/?text=${encodeURIComponent(`${message} ${url}`)}`} target="_blank" rel="noopener noreferrer" onClick={() => track(propertyId, "partage")}>
                <MessageCircle className="h-4 w-4" aria-hidden /> WhatsApp
              </a>
            </Button>
            <Button variant="outline" className="h-11" onClick={() => void share()}><Share2 className="h-4 w-4" aria-hidden /> Partager</Button>
          </div>
          <p className="text-[12px] leading-relaxed text-muted-foreground">Chaque contact venu par ce lien vous est attribué 60 jours. Suivez tout dans votre <Link href="/tableau-de-bord" className="font-medium text-leman hover:underline">tableau de bord</Link>.</p>
        </div>
      )}
      {error && <p role="alert" className="mt-2 text-[12px] text-danger">{error}</p>}
    </div>
  );
}
