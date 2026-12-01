"use client";

import { ChevronRight, CheckCircle2 } from "lucide-react";
import type { Profile } from "@/lib/profile-types";
import { computeProfileCompletion } from "@/lib/profile-schema";
import { editorForAction, type OpenEditor } from "./editor-types";

/* Carte « Profil complété à X % » (owner uniquement). Barre de progression +
   liste des éléments manquants ; chaque item route vers la bonne modale via
   editorForAction(). Une fois à 100 %, affiche un état terminé. */
export function ProfileCompletion({
  profile,
  open,
}: {
  profile: Profile;
  open: OpenEditor;
}) {
  const { percent, missing } = computeProfileCompletion(profile);
  const complete = percent >= 100;

  return (
    <section className="rounded-xl border bg-card p-5 sm:p-6" aria-labelledby="profil-completion-t">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between sm:gap-6">
        <div className="min-w-0">
          <h2 id="profil-completion-t" className="inline-flex items-center gap-1.5 text-[15px] font-semibold leading-snug tracking-[-0.01em]">
            {complete && <CheckCircle2 className="h-4 w-4 text-success" aria-hidden />}
            {complete ? "Profil complet" : "Complétez votre profil"}
          </h2>
          <p className="mt-1 text-[13px] leading-relaxed text-muted-foreground">
            {complete
              ? "Toutes les rubriques essentielles sont renseignées."
              : "Un profil renseigné rassure les membres qui vous contactent."}
          </p>
        </div>
        <div className="w-full shrink-0 sm:w-48">
          <p className="text-right text-[13px] font-medium tabular-nums text-foreground max-sm:text-left">{percent} %</p>
          <div
            className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-subtle"
            role="progressbar"
            aria-valuenow={percent}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label="Complétude du profil"
          >
            <div className="h-full rounded-full bg-leman transition-[width] duration-200" style={{ width: `${percent}%` }} />
          </div>
        </div>
      </div>

      {!complete && missing.length > 0 && (
        <ul className="mt-5 grid divide-y rounded-lg border sm:grid-cols-2 sm:divide-y-0">
          {missing.slice(0, 4).map((item, i) => (
            <li key={item.key} className={i > 0 ? "sm:border-t-0 [&:nth-child(n+3)]:sm:border-t [&:nth-child(even)]:sm:border-l" : undefined}>
              <button
                type="button"
                onClick={() => open(editorForAction(item.action))}
                className="flex min-h-14 w-full items-center gap-3 px-4 py-3 text-left transition-colors duration-150 hover:bg-subtle/60"
              >
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium">{item.label}</p>
                  <p className="truncate text-[12px] text-muted-foreground">{item.hint}</p>
                </div>
                <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
