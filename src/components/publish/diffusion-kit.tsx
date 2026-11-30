"use client";

import { useState } from "react";
import { Check, ChevronDown, Copy, ExternalLink, Megaphone } from "lucide-react";
import { Button } from "@/components/ui/button";
import { track } from "@/components/listing/track";
import type { MyProperty } from "@/lib/my-property";
import { listingText } from "@/lib/diffusion";

/* ── Kit de diffusion (en attendant les accords de diffusion avec les portails)
   Un texte d'annonce prêt à coller, et les endroits où le publier soi-même.
   Le lien E-Dome garde visites et contacts dans le suivi, là où le portail
   autorise un lien. Aucun tarif de portail n'est affirmé ici. */

const PLACES = [
  { name: "newhome.ch", href: "https://www.newhome.ch", note: "portail des banques cantonales, publication gratuite" },
  { name: "Homegate", href: "https://www.homegate.ch", note: "portail principal, selon ses tarifs" },
  { name: "ImmoScout24", href: "https://www.immoscout24.ch", note: "portail principal, selon ses tarifs" },
  { name: "Groupes locaux", href: null, note: "Facebook, WhatsApp de quartier, employeur, association" },
];

export function DiffusionKit({ p }: { p: MyProperty }) {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    const url = `${window.location.origin}/explorer/${p.id}`;
    try {
      await navigator.clipboard.writeText(listingText(p, url));
      setCopied(true);
      track(p.id, "partage");
      setTimeout(() => setCopied(false), 2000);
    } catch { /* presse-papiers refusé : rien à faire */ }
  };

  return (
    <details className="group border-t">
      <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2 px-4 py-2.5 text-[13px] font-medium transition-colors hover:bg-subtle/50 sm:px-5 [&::-webkit-details-marker]:hidden">
        <Megaphone className="h-4 w-4 text-muted-foreground" aria-hidden /> Diffuser ailleurs
        <span className="hidden font-normal text-muted-foreground sm:inline">· texte prêt à coller et portails</span>
        <ChevronDown className="ml-auto h-4 w-4 text-muted-foreground transition-transform duration-150 group-open:rotate-180" aria-hidden />
      </summary>
      <div className="space-y-4 border-t bg-subtle/30 px-4 py-4 sm:px-5">
        <Button size="sm" variant="outline" className="max-md:h-11" onClick={() => void copy()}>
          {copied ? <Check className="h-4 w-4 text-leman" aria-hidden /> : <Copy className="h-4 w-4" aria-hidden />}
          {copied ? "Texte copié" : "Copier le texte de l'annonce"}
        </Button>
        <ul className="divide-y overflow-hidden rounded-lg border bg-card sm:grid sm:grid-cols-2 sm:divide-y-0 sm:gap-px sm:bg-border">
          {PLACES.map((pl) => (
            <li key={pl.name} className="bg-card px-3.5 py-2.5 text-[13px]">
              {pl.href ? (
                <a href={pl.href} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-6 items-center gap-1 font-medium text-leman hover:underline">
                  {pl.name} <ExternalLink className="h-3 w-3" aria-hidden />
                </a>
              ) : <span className="inline-flex min-h-6 items-center font-medium">{pl.name}</span>}
              <span className="block text-[12px] text-muted-foreground">{pl.note}</span>
            </li>
          ))}
        </ul>
        <p className="max-w-2xl text-[12px] leading-relaxed text-muted-foreground">
          Mettez votre lien E-Dome partout où c&apos;est autorisé : les visites et les demandes restent dans votre tableau de bord. Respectez les règles de chaque portail.
        </p>
      </div>
    </details>
  );
}
