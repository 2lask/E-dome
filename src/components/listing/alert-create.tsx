"use client";

import { useEffect, useId, useState } from "react";
import { useAction } from "@/lib/use-action";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { BellPlus, BellRing, Check, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useToast } from "@/components/ui/toast";
import { ALERT_LABEL_MAX, FREQUENCY_LABEL, alertLabel, normalizeAlertParams, type AlertFrequency } from "@/lib/alerts";
import { explorerHref, type ExplorerFilters } from "@/lib/explorer-params";
import { createAlert } from "@/lib/supabase/alert-actions";
import { cn } from "@/lib/utils";
import { InlineAuth } from "@/components/auth/inline-auth";
import { browserSession, forgetIntent, readIntent } from "@/lib/auth-intent";

/* ── Créer une alerte pour une recherche de l'Explorer (migration 015) ───────

   Deux formes, le même formulaire :
   · `button` : « Créer une alerte pour cette recherche », au-dessus des
     résultats ;
   · `notify` : l'encart « Aucun bien pour l'instant. Prévenez-moi… » d'une
     recherche VIDE. C'est la mesure de la demande au lancement : chaque
     alerte créée ici est une personne qui attend ce bien.
   Le nom est proposé à partir des filtres (« Vente · Neuchâtel ·
   ≤ 1'000'000 CHF »), modifiable. Visiteur : l'inscription intégrée s'ouvre
   sur place (inline-auth), puis l'alerte est créée avec ce nom et la
   fréquence par défaut, sans autre clic (modifiable dans « Mes alertes »).
   Si l'e-mail doit d'abord être confirmé, le lien ramène sur la même
   recherche (`?alerte=1`) : l'alerte est créée si l'intention a été gardée
   dans cet onglet, sinon le formulaire s'ouvre, prérempli. */

/* L'Explorer peut monter plusieurs formulaires d'alerte : un seul rejoue. */
let replayedAt = 0;

export type AlertAvailability = { ready: boolean; signedIn: boolean };

export function CreateAlert({
  filters,
  availability,
  variant,
  autoOpen = false,
}: {
  filters: ExplorerFilters;
  availability: AlertAvailability;
  variant: "button" | "notify";
  autoOpen?: boolean;
}) {
  const router = useRouter();
  const { addToast } = useToast();
  const [open, setOpen] = useState(false);
  const [label, setLabel] = useState(() => alertLabel(filters));
  const [frequency, setFrequency] = useState<AlertFrequency>(variant === "notify" ? "instantanee" : "quotidienne");
  const [error, setError] = useState<string | null>(null);
  const [created, setCreated] = useState(false);
  const [pending, startTransition] = useAction();
  const nameId = useId();
  /* Session ouverte dans la boîte d'inscription (le serveur le saura au
     prochain rafraîchissement) ; `asking` : la boîte est ouverte. */
  const [authed, setAuthed] = useState(false);
  const [asking, setAsking] = useState(false);
  const signedIn = availability.signedIn || authed;
  const defaultFrequency: AlertFrequency = variant === "notify" ? "instantanee" : "quotidienne";

  /* Le nom proposé suit les filtres tant que le formulaire est fermé. */
  const proposed = alertLabel(filters);
  const [seenProposed, setSeenProposed] = useState(proposed);
  if (proposed !== seenProposed) {
    setSeenProposed(proposed);
    setCreated(false);
    if (!open) setLabel(proposed);
  }

  /* L'action rejouée après l'inscription : créer l'alerte proposée. */
  const quickCreate = () =>
    startTransition(async () => {
      const r = await createAlert({ params: normalizeAlertParams(filters), label: proposed, frequency: defaultFrequency });
      if (!r.ok) {
        addToast(r.error, r.unavailable ? "info" : "error");
        return;
      }
      setLabel(proposed);
      setCreated(true);
      addToast("Alerte créée.", "success");
      router.refresh();
    });

  const start = () => {
    if (!signedIn) {
      setAsking(true);
      return;
    }
    if (!availability.ready) {
      addToast("Les alertes arrivent bientôt.", "info");
      return;
    }
    setError(null);
    setLabel(proposed);
    setOpen(true);
  };

  /* Retour de connexion : le formulaire s'ouvre, et `alerte=1` quitte l'URL. */
  useEffect(() => {
    if (!autoOpen) return;
    window.history.replaceState(window.history.state, "", explorerHref(filters));
    if (availability.signedIn && availability.ready) {
      /* Intention gardée dans cet onglet : on crée directement ; sinon le
         formulaire s'ouvre, prérempli (une seule instance la consomme). */
      const stored = readIntent(browserSession(), Date.now());
      if (stored?.kind === "alerte") {
        forgetIntent(browserSession());
        replayedAt = Date.now();
        quickCreate();
        return;
      }
      if (Date.now() - replayedAt < 5000) return;
      const t = setTimeout(() => setOpen(true), 0);
      return () => clearTimeout(t);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoOpen]);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    startTransition(async () => {
      const r = await createAlert({ params: normalizeAlertParams(filters), label, frequency });
      if (!r.ok) {
        setError(r.error);
        return;
      }
      setOpen(false);
      setCreated(true);
      addToast("Alerte créée.", "success");
      router.refresh();
    });
  };

  const dialog = (
    <Dialog open={open} onOpenChange={(o) => !pending && setOpen(o)}>
      <DialogContent className="sm:max-w-md">
        <form onSubmit={submit}>
          <DialogHeader>
            <DialogTitle>Créer une alerte</DialogTitle>
            <DialogDescription>
              Vous serez prévenu quand un nouveau bien correspond à cette recherche : par e-mail et dans vos alertes.
            </DialogDescription>
          </DialogHeader>

          <div className="mt-5 space-y-5">
            <div>
              <label htmlFor={nameId} className="text-[13px] font-medium">Nom de l&apos;alerte</label>
              <Input
                id={nameId}
                className="mt-1.5"
                value={label}
                maxLength={ALERT_LABEL_MAX}
                onChange={(e) => setLabel(e.target.value)}
                required
              />
            </div>
            <fieldset>
              <legend className="text-[13px] font-medium">Fréquence des e-mails</legend>
              <div className="mt-2 grid gap-2">
                {(Object.keys(FREQUENCY_LABEL) as AlertFrequency[]).map((f) => (
                  <label
                    key={f}
                    className={cn(
                      "flex cursor-pointer items-center gap-3 rounded-lg border bg-card px-3 py-2.5 text-[14px] transition-colors duration-150 max-md:min-h-11",
                      frequency === f ? "border-leman-border bg-leman-soft text-leman-text" : "hover:border-border-strong",
                    )}
                  >
                    <input
                      type="radio"
                      name="frequency"
                      value={f}
                      checked={frequency === f}
                      onChange={() => setFrequency(f)}
                      className="h-4 w-4 accent-[var(--leman)]"
                    />
                    {FREQUENCY_LABEL[f]}
                  </label>
                ))}
              </div>
            </fieldset>
            {error && (
              <p role="alert" className="chip-danger-soft rounded-lg px-3 py-2 text-[13px]">
                {error}
              </p>
            )}
          </div>

          <DialogFooter className="mt-6">
            <Button type="button" variant="outline" onClick={() => setOpen(false)} disabled={pending}>Annuler</Button>
            <Button type="submit" disabled={pending}>
              {pending ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : <BellPlus className="h-4 w-4" aria-hidden />}
              Créer l&apos;alerte
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );

  const auth = asking && (
    <InlineAuth
      open
      onOpenChange={(o) => { if (!o) setAsking(false); }}
      intent={{ kind: "alerte", returnTo: explorerHref(filters) }}
      title="Soyez prévenu en premier"
      description="Créez votre compte gratuit : l'alerte est enregistrée aussitôt, et vous recevez un e-mail dès qu'un bien correspond à cette recherche."
      onAuthenticated={() => {
        setAsking(false);
        setAuthed(true);
        if (!availability.ready) {
          addToast("Les alertes arrivent bientôt.", "info");
          router.refresh();
          return;
        }
        quickCreate();
      }}
    />
  );

  if (variant === "notify") {
    return (
      <section aria-label="Être prévenu" className="mt-4 flex flex-col gap-4 rounded-xl border bg-card p-5 sm:flex-row sm:items-center">
        <BellRing className="h-5 w-5 shrink-0 text-leman" aria-hidden />
        <div className="min-w-0 flex-1">
          {created ? (
            <>
              <p className="text-[15px] font-semibold leading-snug">C&apos;est noté.</p>
              <p className="mt-1 text-[13px] leading-relaxed text-muted-foreground">
                Vous serez prévenu dès qu&apos;un bien correspond à « {label} ».
              </p>
            </>
          ) : (
            <>
              <p className="text-[15px] font-semibold leading-snug">Aucun bien pour l&apos;instant.</p>
              <p className="mt-1 text-[13px] leading-relaxed text-muted-foreground">Prévenez-moi dès qu&apos;un bien correspond.</p>
            </>
          )}
        </div>
        {created ? (
          <Button asChild variant="outline" className="shrink-0">
            <Link href="/alertes"><Check className="h-4 w-4" aria-hidden /> Voir mes alertes</Link>
          </Button>
        ) : (
          <Button type="button" className="shrink-0" onClick={start}>
            <BellPlus className="h-4 w-4" aria-hidden /> Prévenez-moi
          </Button>
        )}
        {dialog}
        {auth}
      </section>
    );
  }

  return (
    <>
      {created ? (
        <Button asChild variant="ghost" size="sm" className="max-md:h-11">
          <Link href="/alertes"><Check className="h-4 w-4 text-leman" aria-hidden /> Alerte créée</Link>
        </Button>
      ) : (
        <Button type="button" variant="outline" size="sm" onClick={start} className="max-md:h-11">
          <BellPlus className="h-4 w-4" aria-hidden /> Créer une alerte pour cette recherche
        </Button>
      )}
      {dialog}
      {auth}
    </>
  );
}
