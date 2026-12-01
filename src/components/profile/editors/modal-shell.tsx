"use client";

import React, { useEffect } from "react";
import { X, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";

/* Coquille de modale d'édition réutilisée par toutes les sections du profil
   (À propos, Expériences, Formation, Compétences, Liens…). Overlay + panneau
   scrollable, header titre + fermeture, footer Annuler/Enregistrer (+ option
   Supprimer). Ferme sur Échap et clic hors panneau. */

export interface ModalShellProps {
  title: string;
  subtitle?: string;
  onClose: () => void;
  onSubmit: () => void;
  submitLabel?: string;
  submitDisabled?: boolean;
  /** Affiche un bouton Supprimer à gauche du footer (édition d'un élément). */
  onDelete?: () => void;
  children: React.ReactNode;
}

export function ModalShell({
  title,
  subtitle,
  onClose,
  onSubmit,
  submitLabel = "Enregistrer",
  submitDisabled = false,
  onDelete,
  children,
}: ModalShellProps) {
  // Échap pour fermer + verrouille le scroll de l'arrière-plan.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [onClose]);

  return (
    <div
      className="fixed inset-0 z-[90] flex items-end justify-center p-0 sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      <div className="absolute inset-0 bg-ink/40 animate-fade-in" onClick={onClose} />
      <div className="relative flex max-h-[92vh] w-full flex-col overflow-hidden rounded-t-xl border bg-card shadow-overlay animate-scale-in sm:max-h-[88vh] sm:max-w-lg sm:rounded-xl">
        {/* Header */}
        <div className="flex shrink-0 items-start justify-between gap-3 border-b px-5 py-4">
          <div className="min-w-0">
            <h2 className="truncate text-[15px] font-semibold leading-snug tracking-[-0.01em]">{title}</h2>
            {subtitle && <p className="mt-0.5 text-[13px] text-muted-foreground">{subtitle}</p>}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fermer"
            className="-mr-2 -mt-1 inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-subtle hover:text-foreground md:h-9 md:w-9"
          >
            <X className="h-4 w-4" aria-hidden />
          </button>
        </div>

        {/* Body */}
        <div className="space-y-5 overflow-y-auto px-5 py-5">{children}</div>

        {/* Footer */}
        <div className="flex shrink-0 items-center gap-2 border-t px-5 py-4">
          {onDelete && (
            <Button type="button" variant="ghost" onClick={onDelete} className="mr-auto text-danger hover:bg-danger-soft hover:text-danger">
              <Trash2 className="h-4 w-4" aria-hidden /> Supprimer
            </Button>
          )}
          <Button type="button" variant="outline" onClick={onClose} className={onDelete ? undefined : "ml-auto"}>
            Annuler
          </Button>
          <Button type="button" onClick={onSubmit} disabled={submitDisabled}>
            {submitLabel}
          </Button>
        </div>
      </div>
    </div>
  );
}
