import { Check, Link2, MapPin } from "lucide-react";
import { cn } from "@/lib/utils";

/* ── Aperçu du produit (panneau obsidienne de l'authentification) ────────────
   Une ILLUSTRATION, annoncée comme telle : un bien d'exemple, son lien tracé
   et le parcours jusqu'à la vente. Aucun montant ni compteur inventé — seule
   la répartition 88 % / 12 % est réelle (règle de la plateforme).
   v3 : aperçu produit en verre sombre (`.glass-dark`, rayon 20 px) posé sur
   l'obsidienne — c'est l'un des rares usages autorisés du verre (DESIGN.md
   v3 §3). Statique : aucune animation, aucune carte flottante. */

const STEPS = ["Lien partagé", "Visite", "Demande", "Vente"];
const DONE = 3;

export function AuthShowcase() {
  return (
    <figure aria-label="Illustration du parcours d'un apporteur" className="w-full">
      <div className="glass-dark overflow-hidden rounded-[20px]">
        <div className="flex items-center justify-between gap-3 border-b border-white/[0.08] px-5 py-3.5">
          <p className="text-[13px] font-medium text-white">Parcours d&apos;une recommandation</p>
          <span className="inline-flex h-[22px] items-center rounded-md border border-white/15 px-2 text-[12px] font-medium text-silver">
            Illustration
          </span>
        </div>

        <div className="space-y-4 p-5">
          <div className="flex items-start gap-3">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-lg border border-white/10 bg-white/[0.05]" aria-hidden>
              <MapPin className="h-4 w-4 text-silver" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="truncate text-[14px] font-medium text-white">Attique avec terrasse</p>
              <p className="text-[13px] text-mist">Neuchâtel · bien d&apos;exemple</p>
            </div>
            <span className="inline-flex h-[22px] shrink-0 items-center rounded-md bg-white/[0.08] px-2 text-[12px] font-medium text-silver">
              Commission proposée
            </span>
          </div>

          <div className="flex min-w-0 items-center gap-2 rounded-lg border border-white/[0.08] bg-black/25 px-3 py-2.5">
            <Link2 className="h-3.5 w-3.5 shrink-0 text-leman-bright" aria-hidden />
            <span className="min-w-0 truncate font-mono text-[12px] text-white/90">…/explorer/attique?ref=votre-code</span>
            <span className="ml-auto shrink-0 text-[12px] text-mist">Votre lien</span>
          </div>

          <ol className="grid grid-cols-4 gap-2">
            {STEPS.map((s, i) => {
              const done = i < DONE;
              return (
                <li key={s} className="min-w-0">
                  <span className={cn("block h-1 rounded-full", done ? "bg-leman-bright" : "bg-white/12")} aria-hidden />
                  <span
                    className={cn(
                      "mt-2 flex items-center gap-1 truncate text-[12px]",
                      done ? "text-white" : "text-mist",
                    )}
                  >
                    {done && <Check className="h-3 w-3 shrink-0 text-leman-bright" aria-hidden />}
                    {s}
                  </span>
                </li>
              );
            })}
          </ol>
        </div>

        <div className="border-t border-white/[0.08] bg-black/20 px-5 py-4">
          <p className="text-[13px] font-medium text-white">À la vente, la commission se partage</p>
          <div className="mt-2.5 flex h-1.5 gap-0.5 overflow-hidden rounded-full" aria-hidden>
            <span className="h-full w-[88%] rounded-full bg-leman-bright" />
            <span className="h-full w-[12%] rounded-full bg-white/25" />
          </div>
          <div className="mt-2 flex justify-between text-[12px] text-mist">
            <span>
              <strong className="num font-semibold text-white">88 %</strong> pour l&apos;apporteur
            </span>
            <span>
              <strong className="num font-semibold text-white">12 %</strong> E-Dome
            </span>
          </div>
        </div>
      </div>
    </figure>
  );
}
