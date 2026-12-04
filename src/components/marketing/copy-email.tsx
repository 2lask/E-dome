"use client";

import { useState } from "react";
import { Check, Copy } from "lucide-react";

/* Adresse e-mail cliquable, avec un bouton pour la copier. */
export function CopyEmail({ email }: { email: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <div className="flex items-center gap-2 rounded-lg border bg-card p-1 pl-3.5">
      <a href={`mailto:${email}`} className="flex min-h-11 min-w-0 flex-1 items-center rounded-md font-mono text-[14px] text-foreground underline-offset-2 hover:text-leman hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring md:min-h-10"><span className="truncate">{email}</span></a>
      <button
        type="button"
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(email);
            setCopied(true);
            setTimeout(() => setCopied(false), 1600);
          } catch {
            /* presse-papiers indisponible : le lien mailto reste utilisable */
          }
        }}
        aria-label={copied ? "Adresse copiée" : "Copier l'adresse"}
        className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md text-muted-foreground transition-colors duration-150 hover:bg-subtle hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring max-md:h-11 max-md:w-11"
      >
        {copied ? <Check className="h-4 w-4 text-leman" aria-hidden /> : <Copy className="h-4 w-4" aria-hidden />}
      </button>
      <span className="sr-only" aria-live="polite">{copied ? "Adresse copiée" : ""}</span>
    </div>
  );
}
