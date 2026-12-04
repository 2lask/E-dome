"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Heart } from "lucide-react";
import { useToast } from "@/components/ui/toast";
import { setFavorite, type FavoriteState } from "@/lib/supabase/favorite-actions";
import { cn } from "@/lib/utils";
import { InlineAuth } from "@/components/auth/inline-auth";
import { browserSession, forgetIntent, readIntent, resolveReplay, stripReplayMarker } from "@/lib/auth-intent";

/* ── Le cœur : ajouter un bien aux favoris (migration 015) ───────────────────

   Mise à jour OPTIMISTE : le cœur change tout de suite, puis revient en
   arrière (avec un message) si le serveur refuse. Les cœurs d'une même page
   partagent un état (FavoritesProvider) : la carte et la fiche restent
   d'accord.
   · Visiteur : l'inscription intégrée s'ouvre sur place (inline-auth) ;
     une fois la session ouverte, le bien est ajouté sans autre clic. Si
     l'e-mail doit d'abord être confirmé, le lien ramène sur la page avec
     `?favori=<id>` et l'ajout se fait à l'arrivée.
   · Sans la migration 015 : « Favoris bientôt disponibles », sans erreur. */

type Ctx = {
  ready: boolean;
  signedIn: boolean;
  has: (id: string) => boolean;
  toggle: (id: string) => void;
};

const FavoritesContext = createContext<Ctx | null>(null);

/** La page actuelle (chemin et filtres) : on y revient après l'inscription. */
const here = () => `${window.location.pathname}${window.location.search}`;

export function FavoritesProvider({ state, children }: { state: FavoriteState; children: React.ReactNode }) {
  const [ids, setIds] = useState<Set<string>>(() => new Set(state.ids));
  const [pending, setPending] = useState<Set<string>>(() => new Set());
  const { addToast } = useToast();
  const router = useRouter();
  /* Session ouverte dans la boîte d'inscription : `state` (serveur) le
     saura au prochain rafraîchissement, on n'attend pas. */
  const [authed, setAuthed] = useState(false);
  const signedIn = state.signedIn || authed;
  /* Le bien qu'un visiteur voulait enregistrer, et la page où il était. */
  const [asking, setAsking] = useState<{ id: string; returnTo: string } | null>(null);

  /* Ajout rejoué après l'inscription (sur place ou au retour de l'e-mail). */
  const replayAdd = useCallback(
    async (id: string) => {
      if (!state.ready) {
        addToast("Les favoris arrivent bientôt.", "info");
        return;
      }
      setIds((prev) => new Set(prev).add(id));
      const r = await setFavorite(id, true).catch(() => ({ ok: false as const, error: "L'enregistrement n'a pas abouti. Réessayez.", unavailable: undefined }));
      if (r.ok) {
        addToast("Bien enregistré dans vos favoris.", "success");
      } else {
        setIds((prev) => {
          const next = new Set(prev);
          next.delete(id);
          return next;
        });
        addToast(r.error, r.unavailable ? "info" : "error");
      }
    },
    [state.ready, addToast],
  );

  /* Retour du lien de confirmation : `?favori=<id>` dans l'URL. */
  useEffect(() => {
    if (!state.signedIn) return;
    const loc = { pathname: window.location.pathname, search: window.location.search };
    const todo = resolveReplay(loc, readIntent(browserSession(), Date.now()));
    if (todo?.kind !== "favori") return;
    forgetIntent(browserSession());
    window.history.replaceState(window.history.state, "", `${loc.pathname}${stripReplayMarker(loc.search, "favori")}${window.location.hash}`);
    const t = setTimeout(() => void replayAdd(todo.propertyId), 0);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.signedIn]);

  const toggle = useCallback(
    (id: string) => {
      if (!signedIn) {
        setAsking({ id, returnTo: here() });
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
            if (r.needLogin) {
              setAuthed(false);
              setAsking({ id, returnTo: here() });
            }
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
    [signedIn, state.ready, ids, pending, addToast],
  );

  const value = useMemo<Ctx>(() => ({ ready: state.ready, signedIn, has: (id) => ids.has(id), toggle }), [state.ready, signedIn, ids, toggle]);
  return (
    <FavoritesContext.Provider value={value}>
      {children}
      {asking && (
        <InlineAuth
          open
          onOpenChange={(o) => { if (!o) setAsking(null); }}
          intent={{ kind: "favori", propertyId: asking.id, returnTo: asking.returnTo }}
          title="Enregistrez ce bien"
          description="Un compte gratuit garde vos favoris : vous les retrouvez sur tous vos appareils, avec leur statut à jour."
          onAuthenticated={async () => {
            const id = asking.id;
            setAsking(null);
            setAuthed(true);
            await replayAdd(id);
            router.refresh();
          }}
        />
      )}
    </FavoritesContext.Provider>
  );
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
          "inline-flex h-9 items-center gap-1.5 rounded-md border border-border-strong bg-card px-3 text-[13px] font-medium text-foreground transition-colors duration-150 hover:bg-subtle focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring max-md:h-11 max-md:min-w-11 max-md:justify-center",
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
