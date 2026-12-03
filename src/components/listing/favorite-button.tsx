"use client";

import { createContext, useCallback, useContext, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Heart } from "lucide-react";
import { useToast } from "@/components/ui/toast";
import { setFavorite, type FavoriteState } from "@/lib/supabase/favorite-actions";
import { cn } from "@/lib/utils";

/* ── Le cœur : ajouter un bien aux favoris (migration 015) ───────────────────

   Mise à jour OPTIMISTE : le cœur change tout de suite, puis revient en
   arrière (avec un message) si le serveur refuse. Les cœurs d'une même page
   partagent un état (FavoritesProvider) : la carte et la fiche restent
   d'accord.
   · Visiteur : invitation à se connecter, avec retour sur la page.
   · Sans la migration 015 : « Favoris bientôt disponibles », sans erreur. */

type Ctx = {
  ready: boolean;
  signedIn: boolean;
  has: (id: string) => boolean;
  toggle: (id: string) => void;
};

const FavoritesContext = createContext<Ctx | null>(null);

/** La connexion, avec retour sur la page actuelle (chemin et filtres). */
function loginHref(): string {
  const back = `${window.location.pathname}${window.location.search}`;
  return `/auth/connexion?redirect=${encodeURIComponent(back)}`;
}

export function FavoritesProvider({ state, children }: { state: FavoriteState; children: React.ReactNode }) {
  const [ids, setIds] = useState<Set<string>>(() => new Set(state.ids));
  const [pending, setPending] = useState<Set<string>>(() => new Set());
  const { addToast } = useToast();
  const router = useRouter();

  const toggle = useCallback(
    (id: string) => {
      if (!state.signedIn) {
        router.push(loginHref());
        return;
      }
      if (!state.ready) {
        addToast("Les favoris arrivent bientôt.", "info");
        return;
      }
      if (pending.has(id)) return;
      const on = !ids.has(id);
      const flip = (value: boolean) =>
        setIds((prev) => {
          const next = new Set(prev);
          if (value) next.add(id);
          else next.delete(id);
          return next;
        });
      flip(on);
      setPending((p) => new Set(p).add(id));
      setFavorite(id, on)
        .then((r) => {
          if (!r.ok) {
            flip(!on);
            addToast(r.error, r.unavailable ? "info" : "error");
            if (r.needLogin) router.push(loginHref());
          }
        })
        .catch(() => {
          flip(!on);
          addToast("L'enregistrement n'a pas abouti. Réessayez.", "error");
        })
        .finally(() =>
          setPending((p) => {
            const next = new Set(p);
            next.delete(id);
            return next;
          }),
        );
    },
    [state.signedIn, state.ready, ids, pending, router, addToast],
  );

  const value = useMemo<Ctx>(() => ({ ready: state.ready, signedIn: state.signedIn, has: (id) => ids.has(id), toggle }), [state.ready, state.signedIn, ids, toggle]);
  return <FavoritesContext.Provider value={value}>{children}</FavoritesContext.Provider>;
}

/** `overlay` : rond blanc posé sur la photo d'une carte · `button` : bouton
    à libellé (fiche du bien). Sans FavoritesProvider : rien. */
export function FavoriteButton({ propertyId, variant = "overlay", className }: { propertyId: string; variant?: "overlay" | "button"; className?: string }) {
  const ctx = useContext(FavoritesContext);
  if (!ctx) return null;
  const on = ctx.ready && ctx.has(propertyId);
  const label = !ctx.signedIn
    ? "Ajouter aux favoris"
    : !ctx.ready
      ? "Favoris bientôt disponibles"
      : on
        ? "Retirer des favoris"
        : "Ajouter aux favoris";

  if (variant === "button") {
    return (
      <button
        type="button"
        onClick={() => ctx.toggle(propertyId)}
        aria-label={label}
        title={label}
        className={cn(
          "inline-flex h-9 items-center gap-1.5 rounded-md border border-border-strong bg-card px-3 text-[13px] font-medium text-foreground transition-colors duration-150 hover:bg-subtle focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring max-md:h-11",
          className,
        )}
      >
        <Heart className={cn("h-4 w-4", on ? "fill-leman text-leman" : "text-muted-foreground")} aria-hidden />
        <span className="hidden sm:inline">{on ? "Enregistré" : "Enregistrer"}</span>
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={(e) => {
        e.preventDefault();
        e.stopPropagation();
        ctx.toggle(propertyId);
      }}
      aria-label={label}
      title={label}
      className={cn(
        "flex h-10 w-10 items-center justify-center rounded-full border border-border bg-card/95 text-foreground shadow-xs transition-colors duration-150 hover:bg-card focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring max-md:h-11 max-md:w-11",
        className,
      )}
    >
      <Heart className={cn("h-[18px] w-[18px]", on ? "fill-leman text-leman" : "text-secondary-text")} aria-hidden />
    </button>
  );
}
