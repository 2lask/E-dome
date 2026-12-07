"use client";

import { AlertCircle, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";

/* Erreur d'une page de l'application (DESIGN.md §6.1, v3) : bloc
   `role="alert"`, icône dans une tuile neutre, titre, une phrase, une action
   « Réessayer » (secondaire). Le contenu de la coquille reste en place. */
export default function ErrorPage({
  error,
  retry,
}: {
  error: Error & { digest?: string };
  retry: () => void;
}) {
  return (
    <div className="flex min-h-[60vh] items-center justify-center">
      <div role="alert" className="flex w-full max-w-md flex-col items-center rounded-xl border bg-card px-6 py-10 text-center shadow-xs">
        <span className="flex h-10 w-10 items-center justify-center rounded-lg border bg-paper shadow-xs" aria-hidden>
          <AlertCircle className="h-5 w-5 text-danger" />
        </span>
        <h2 className="mt-4 text-[17px] font-semibold tracking-[-0.015em] text-foreground">
          Une erreur est survenue
        </h2>
        <p className="mt-1.5 text-[14px] leading-relaxed text-muted-foreground">
          Cette page n&apos;a pas pu s&apos;afficher. Vérifiez votre connexion, puis réessayez.
        </p>
        {error.digest && (
          <p className="mt-3 font-mono text-[12px] text-muted-foreground">Référence : {error.digest}</p>
        )}
        <Button variant="outline" className="mt-6" onClick={() => retry()}>
          <RotateCcw className="h-4 w-4" aria-hidden />
          Réessayer
        </Button>
      </div>
    </div>
  );
}
