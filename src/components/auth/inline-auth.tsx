"use client";

import { useId, useState } from "react";
import Link from "next/link";
import { AlertCircle, Eye, EyeOff, Loader2, Lock, Mail, MailCheck } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { translateAuthError } from "@/lib/auth-errors";
import { browserSession, intentReturnPath, rememberIntent, safeReturnPath, type AuthIntent } from "@/lib/auth-intent";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { cn } from "@/lib/utils";

/* ── Inscription intégrée, au moment de l'action ─────────────────────────────

   Le laboratoire l'a montré : la page /auth/connexion, imposée AVANT l'action,
   est la première cause d'abandon. Cette boîte s'ouvre au clic (cœur,
   « Prévenez-moi », « Recommander », « Publier le bien ») sans quitter la
   page, avec le moins de champs possible : prénom, e-mail, mot de passe (le
   nom se complète plus tard dans le profil ; la base l'accepte vide).

   · Session obtenue (connexion, ou inscription sans confirmation exigée) :
     `onAuthenticated` rejoue l'action d'origine sur place.
   · Confirmation d'e-mail exigée (aucune session après signUp) : message
     clair, intention gardée (sessionStorage) et portée par le lien de
     l'e-mail (`/auth/callback?next=<chemin de retour>`) qui la rejoue.

   Même logique Supabase que auth-form.tsx (signUp, signInWithPassword,
   erreurs traduites) ; les pages /auth restent inchangées. */

type Mode = "signup" | "login";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function InlineAuth({
  open,
  onOpenChange,
  intent,
  title,
  description,
  initialMode = "signup",
  confirmNote,
  onAuthenticated,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** L'action à rejouer : sert au chemin de retour de l'e-mail de confirmation. */
  intent: AuthIntent;
  /** Ce que le compte permet ici, ex. « Enregistrez ce bien ». */
  title: string;
  description: string;
  initialMode?: Mode;
  /** Précision affichée quand l'e-mail de confirmation part (ex. photos à rajouter). */
  confirmNote?: string;
  /** Session ouverte : rejouer l'action. La boîte est déjà fermée. */
  onAuthenticated: () => void | Promise<void>;
}) {
  const [mode, setMode] = useState<Mode>(initialMode);
  const [firstName, setFirstName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPwd, setShowPwd] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sentTo, setSentTo] = useState<string | null>(null);
  const configured = isSupabaseConfigured();
  const uid = useId();

  /* Chaque ouverture repart du mode demandé, sans message périmé. */
  const [wasOpen, setWasOpen] = useState(open);
  if (open !== wasOpen) {
    setWasOpen(open);
    if (open) {
      setMode(initialMode);
      setError(null);
      setSentTo(null);
      setShowPwd(false);
    }
  }

  const validate = (): string | null => {
    if (mode === "signup" && firstName.trim().length < 1) return "Indiquez votre prénom.";
    if (!EMAIL_RE.test(email.trim())) return "Indiquez une adresse e-mail valide.";
    if (mode === "signup" && password.length < 8) return "Le mot de passe doit contenir au moins 8 caractères.";
    if (mode === "login" && password.length === 0) return "Indiquez votre mot de passe.";
    return null;
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    /* Contrôle local AVANT tout appel réseau. */
    const invalid = validate();
    if (invalid) {
      setError(invalid);
      return;
    }
    const supabase = createClient();
    if (!supabase) {
      setError("L'authentification n'est pas configurée sur cet environnement.");
      return;
    }
    setLoading(true);
    try {
      if (mode === "login") {
        const { error: err } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
        if (err) throw err;
        onOpenChange(false);
        await onAuthenticated();
        return;
      }
      const next = safeReturnPath(intentReturnPath(intent));
      const { data, error: err } = await supabase.auth.signUp({
        email: email.trim(),
        password,
        options: {
          data: { firstName: firstName.trim(), lastName: "" },
          emailRedirectTo: `${window.location.origin}/auth/callback?next=${encodeURIComponent(next)}`,
        },
      });
      if (err) throw err;
      if (data.session) {
        onOpenChange(false);
        await onAuthenticated();
      } else {
        /* Confirmation exigée : l'action sera rejouée au retour du lien. */
        rememberIntent(browserSession(), intent, Date.now());
        setSentTo(email.trim());
      }
    } catch (err) {
      setError(translateAuthError(err instanceof Error ? err.message : ""));
    } finally {
      setLoading(false);
    }
  };

  const ids = { first: `${uid}-prenom`, email: `${uid}-email`, pwd: `${uid}-pwd` };

  return (
    <Dialog open={open} onOpenChange={(o) => !loading && onOpenChange(o)}>
      <DialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto sm:max-w-md">
        {sentTo ? (
          <div>
            <MailCheck className="h-5 w-5 text-leman" aria-hidden />
            <DialogHeader className="mt-4">
              <DialogTitle className="text-[18px] leading-snug tracking-[-0.01em]">Vérifiez votre e-mail pour activer votre compte</DialogTitle>
              <DialogDescription className="text-[14px] leading-relaxed">
                Un lien a été envoyé à <strong className="break-all font-medium text-foreground">{sentTo}</strong>. En l&apos;ouvrant, vous
                revenez ici et l&apos;action reprend là où vous l&apos;avez laissée.
              </DialogDescription>
            </DialogHeader>
            {confirmNote && <p className="mt-3 text-[13px] leading-relaxed text-secondary-text">{confirmNote}</p>}
            <p className="mt-5 border-t pt-4 text-[13px] text-muted-foreground">
              Rien reçu ? Regardez dans les indésirables, ou{" "}
              <button
                type="button"
                onClick={() => setSentTo(null)}
                className="inline-flex min-h-11 items-center rounded-md font-medium text-leman hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring md:min-h-0"
              >
                corrigez l&apos;adresse
              </button>
              .
            </p>
            <Button type="button" variant="outline" className="mt-4 w-full max-md:h-11" onClick={() => onOpenChange(false)}>
              Fermer
            </Button>
          </div>
        ) : (
          <form onSubmit={submit} noValidate>
            <DialogHeader className="pr-6">
              <DialogTitle className="text-[18px] leading-snug tracking-[-0.01em]">{title}</DialogTitle>
              <DialogDescription className="text-[14px] leading-relaxed">{description}</DialogDescription>
            </DialogHeader>

            <div role="tablist" aria-label="Compte" className="mt-5 grid grid-cols-2 gap-1 rounded-lg bg-subtle p-1">
              {([["signup", "Nouveau compte"], ["login", "J'ai déjà un compte"]] as const).map(([m, label]) => (
                <button
                  key={m}
                  type="button"
                  role="tab"
                  aria-selected={mode === m}
                  onClick={() => { setMode(m); setError(null); }}
                  className={cn(
                    "min-h-11 rounded-md px-2 text-[13px] transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring md:min-h-9",
                    mode === m ? "bg-card font-medium text-foreground shadow-xs" : "text-muted-foreground hover:text-foreground",
                  )}
                >
                  {label}
                </button>
              ))}
            </div>

            {!configured && (
              <p className="mt-4 rounded-lg chip-warning-soft p-3 text-[13px]">
                L&apos;authentification n&apos;est pas activée sur cet environnement.
              </p>
            )}

            <div className="mt-5 space-y-4">
              {mode === "signup" && (
                <div className="space-y-1.5">
                  <Label htmlFor={ids.first}>Prénom</Label>
                  <Input id={ids.first} value={firstName} onChange={(e) => setFirstName(e.target.value)} autoComplete="given-name" />
                </div>
              )}
              <div className="space-y-1.5">
                <Label htmlFor={ids.email}>E-mail</Label>
                <Input
                  id={ids.email}
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="vous@exemple.ch"
                  autoComplete="email"
                  leadingIcon={Mail}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor={ids.pwd}>Mot de passe</Label>
                <Input
                  id={ids.pwd}
                  type={showPwd ? "text" : "password"}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  autoComplete={mode === "login" ? "current-password" : "new-password"}
                  leadingIcon={Lock}
                  className="pr-11"
                  trailing={
                    <button
                      type="button"
                      onClick={() => setShowPwd((v) => !v)}
                      className="flex h-9 w-9 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-subtle hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring max-md:h-10 max-md:w-10"
                      aria-label={showPwd ? "Masquer le mot de passe" : "Afficher le mot de passe"}
                    >
                      {showPwd ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  }
                />
                {mode === "signup" && <p className="text-[12px] text-muted-foreground">8 caractères minimum</p>}
              </div>

              {error && (
                <p role="alert" className="flex items-start gap-2 rounded-lg chip-danger-soft px-3 py-2.5 text-[13px]">
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
                  {error}
                </p>
              )}

              <Button type="submit" size="lg" disabled={loading || !configured} className="w-full">
                {loading && <Loader2 className="h-4 w-4 animate-spin" aria-hidden />}
                {mode === "login" ? "Se connecter" : "Créer mon compte"}
              </Button>
            </div>

            <p className="mt-4 text-[12px] leading-relaxed text-muted-foreground">
              {mode === "signup" ? (
                <>
                  Gratuit, sans carte bancaire. En créant un compte, vous acceptez les{" "}
                  <Link href="/conditions" target="_blank" className="underline underline-offset-2 hover:text-foreground">conditions</Link> et la{" "}
                  <Link href="/confidentialite" target="_blank" className="underline underline-offset-2 hover:text-foreground">politique de confidentialité</Link>.
                </>
              ) : (
                <>Rien n&apos;est perdu : l&apos;action reprend dès que vous êtes connecté.</>
              )}
            </p>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
