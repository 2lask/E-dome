"use client";

import React from "react";
import { Plus, Pencil } from "lucide-react";

/* Carte de section réutilisable (À propos, Expériences, Formation…).
   Titre + actions (ajouter / éditer) visibles uniquement pour l'owner.
   Ajouter une nouvelle section = créer un composant qui rend <SectionShell>. */
const ICON_BTN =
  "inline-flex h-11 w-11 items-center justify-center rounded-lg text-muted-foreground transition-colors duration-150 hover:bg-subtle hover:text-foreground md:h-9 md:w-9";

export function SectionShell({
  title,
  isOwn,
  onAdd,
  onEdit,
  addLabel = "Ajouter",
  children,
}: {
  title: string;
  isOwn: boolean;
  onAdd?: () => void;
  onEdit?: () => void;
  addLabel?: string;
  children: React.ReactNode;
}) {
  return (
    <section className="rounded-xl border bg-card p-5 sm:p-6">
      <div className="mb-3 flex min-h-9 items-center justify-between gap-3">
        <h2 className="text-[15px] font-semibold leading-snug tracking-[-0.01em]">{title}</h2>
        {isOwn && (
          <div className="-mr-2 flex items-center gap-0.5">
            {onAdd && (
              <button type="button" onClick={onAdd} aria-label={addLabel} title={addLabel} className={ICON_BTN}>
                <Plus className="h-4 w-4" aria-hidden />
              </button>
            )}
            {onEdit && (
              <button type="button" onClick={onEdit} aria-label="Modifier" title="Modifier" className={ICON_BTN}>
                <Pencil className="h-4 w-4" aria-hidden />
              </button>
            )}
          </div>
        )}
      </div>
      {children}
    </section>
  );
}

/* État vide encourageant (owner) ou discret (visiteur). */
export function SectionEmpty({
  isOwn,
  ownText,
  publicText,
  onAction,
  actionLabel,
}: {
  isOwn: boolean;
  ownText: string;
  publicText: string;
  onAction?: () => void;
  actionLabel?: string;
}) {
  if (!isOwn) return <p className="text-[13px] text-muted-foreground">{publicText}</p>;
  return (
    <div className="text-[13px] leading-relaxed text-muted-foreground">
      <p>{ownText}</p>
      {onAction && actionLabel && (
        <button
          type="button"
          onClick={onAction}
          className="mt-1 inline-flex min-h-11 items-center gap-1.5 text-[13px] font-medium text-leman hover:underline md:min-h-8"
        >
          <span>{actionLabel}</span>
        </button>
      )}
    </div>
  );
}
