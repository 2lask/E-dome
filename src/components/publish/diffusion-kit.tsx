"use client";

import { useState } from "react";
import { Check, ChevronDown, Copy, ExternalLink } from "lucide-react";
import { Button } from "@/components/ui/button";
import { track } from "@/components/listing/track";
import type { MyProperty } from "@/lib/my-property";
import { listingText } from "@/lib/diffusion";

/* ── Kit de diffusion (en attendant les accords de diffusion avec les portails)
   Un texte d'annonce prêt à coller, et les endroits où le publier soi-même.
   Le lien E-Dome garde visites et contacts dans le suivi, là où le portail
   autorise un lien. Aucun tarif de portail n'est affirmé ici. Se déplie dans
   la colonne « Diffusion » d'une ligne de Mes biens : sans cadre propre. */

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
    <details className="group mt-3">
      <summary className="-mx-2 flex min-h-11 cursor-pointer list-none items-center gap-1.5 rounded-md px-2 text-[13px] font-medium text-secondary-text transition-colors hover:text-foreground lg:min-h-9 [&::-webkit-details-marker]:hidden">
        Diffuser ailleurs
        <span className="font-normal text-muted-foreground">· texte et portails</span>
        <ChevronDown className="h-3.5 w-3.5 text-muted-foreground transition-transform duration-150 group-open:rotate-180" aria-hidden />
      </summary>
      <div className="mt-2 space-y-3">
        <Button size="sm" variant="outline" className="max-lg:h-11" onClick={() => void copy()}>
          {copied ? <Check className="h-4 w-4 text-leman" aria-hidden /> : <Copy className="h-4 w-4" aria-hidden />}
          {copied ? "Texte copié" : "Copier le texte de l'annonce"}
        </Button>
        <ul className="divide-y border-y">
          {PLACES.map((pl) => (
            <li key={pl.name} className="py-2 text-[13px]">
              {pl.href ? (
                <a href={pl.href} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center gap-1 font-medium text-leman hover:underline lg:min-h-6">
                  {pl.name} <ExternalLink className="h-3 w-3" aria-hidden />
                  <span className="sr-only"> (nouvel onglet)</span>
                </a>
              ) : <span className="inline-flex min-h-6 items-center font-medium">{pl.name}</span>}
              <span className="block text-[12px] text-muted-foreground">{pl.note}</span>
            </li>
          ))}
        </ul>
        <p className="text-[12px] leading-relaxed text-muted-foreground">
          Mettez votre lien E-Dome partout où c&apos;est autorisé : les visites et les demandes restent dans votre tableau de bord. Respectez les règles de chaque portail.
        </p>
      </div>
    </details>
  );
}
