import { Check, Link2, MapPin } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { cn } from "@/lib/utils";

/* ── Aperçu du produit (panneau de l'authentification) ───────────────────────
   Une ILLUSTRATION, annoncée comme telle : un bien d'exemple, son lien tracé
   et le parcours jusqu'à la vente. Aucun montant ni compteur inventé — seule
   la répartition 88 % / 12 % est réelle (règle de la plateforme). Statique :
   aucune animation, aucune carte flottante (DESIGN.md §6, §7). */

const STEPS = ["Lien partagé", "Visite", "Demande", "Vente"];
const DONE = 3;

export function AuthShowcase() {
  return (
    <figure aria-label="Illustration du parcours d'un apporteur" className="w-full">
      <Card className="overflow-hidden">
        <div className="flex items-center justify-between gap-3 border-b px-5 py-3.5">
          <p className="text-[13px] font-medium text-foreground">Parcours d&apos;une recommandation</p>
          <Badge variant="outline">Illustration</Badge>
        </div>

        <div className="space-y-4 p-5">
          <div className="flex items-start gap-3">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-md bg-subtle" aria-hidden>
              <MapPin className="h-4 w-4 text-muted-foreground" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="truncate text-[14px] font-medium text-foreground">Attique avec terrasse</p>
              <p className="text-[13px] text-muted-foreground">Neuchâtel · bien d&apos;exemple</p>
            </div>
            <Badge>Commission proposée</Badge>
          </div>

          <div className="flex min-w-0 items-center gap-2 rounded-lg border bg-subtle/60 px-3 py-2.5">
            <Link2 className="h-3.5 w-3.5 shrink-0 text-leman" aria-hidden />
            <span className="min-w-0 truncate font-mono text-[12px] text-foreground">…/explorer/attique?ref=votre-code</span>
            <span className="ml-auto shrink-0 text-[12px] text-muted-foreground">Votre lien</span>
          </div>

          <ol className="grid grid-cols-4 gap-2">
            {STEPS.map((s, i) => {
              const done = i < DONE;
              return (
                <li key={s} className="min-w-0">
                  <span className={cn("block h-1 rounded-full", done ? "bg-leman" : "bg-border")} aria-hidden />
                  <span
                    className={cn(
                      "mt-2 flex items-center gap-1 truncate text-[12px]",
                      done ? "text-foreground" : "text-muted-foreground",
                    )}
                  >
                    {done && <Check className="h-3 w-3 shrink-0 text-leman" aria-hidden />}
                    {s}
                  </span>
                </li>
              );
            })}
          </ol>
        </div>

        <div className="border-t bg-subtle/50 px-5 py-4">
          <p className="text-[13px] font-medium text-foreground">À la vente, la commission se partage</p>
          <div className="mt-2.5 flex h-2 overflow-hidden rounded-full bg-border" aria-hidden>
            <span className="h-full w-[88%] bg-leman" />
            <span className="h-full w-[12%] bg-chart-4" />
          </div>
          <div className="mt-2 flex justify-between text-[12px] text-muted-foreground">
            <span>
              <strong className="font-semibold text-foreground">88 %</strong> pour l&apos;apporteur
            </span>
            <span>
              <strong className="font-semibold text-foreground">12 %</strong> E-Dome
            </span>
          </div>
        </div>
      </Card>
    </figure>
  );
}
