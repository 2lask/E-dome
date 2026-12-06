"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AlertCircle, BadgeCheck, Eye, EyeOff, Loader2, Lock, Mail, MailCheck, ShieldCheck } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { translateAuthError } from "@/lib/auth-errors";
import { safeReturnPath } from "@/lib/auth-intent";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

/* ── Connexion / inscription ─────────────────────────────────────────────────

   · Le chemin de retour (`?redirect=`) est conservé partout — y compris en
     passant de « connexion » à « inscription » et à travers l'e-mail de
     confirmation — pour que « Publier mon bien » mène bien à la publication.
   · Si Supabase exige la confirmation de l'e-mail, l'inscription ne crée pas
     de session : on l'annonce clairement au lieu de renvoyer vers un écran
     protégé qui ramènerait ici sans explication.
   · Les erreurs de Supabase (en anglais) sont traduites. */

interface AuthFormProps {
  mode: "login" | "signup";
  /** `?redirect=` brut, lu par la page serveur : le formulaire est ainsi dans
      le HTML dès la première image (avant, il surgissait après le script et
      faisait sauter tout l'écran sur mobile). */
  returnTo?: string | string[];
}

const translate = translateAuthError;


/* Le bouton Google n'apparaît que si le fournisseur est activé dans Supabase
   (Authentication → Providers → Google) ET signalé ici : sinon le clic
   finirait sur une erreur. Activer : NEXT_PUBLIC_AUTH_GOOGLE=1 dans Vercel. */
const GOOGLE_ENABLED = process.env.NEXT_PUBLIC_AUTH_GOOGLE === "1";

export function AuthForm({ mode, returnTo }: AuthFormProps) {
  const router = useRouter();
  /* Chemin relatif uniquement : sans ce garde, « ?redirect=https://evil.com »
     éjecterait l'utilisateur vers un site tiers après connexion. */
  const redirect = safeReturnPath(typeof returnTo === "string" ? returnTo : null);
  const keep = redirect !== "/" ? `?redirect=${encodeURIComponent(redirect)}` : "";
  /* Un nouveau membre sans destination précise passe par l'accueil. */
  const afterSignup = redirect === "/" ? "/bienvenue" : redirect;
  /* Un retour vers une route d'API (ex. rattacher une demande envoyée sans
     compte) se fait en navigation complète : le routeur client ne sait
     suivre que des pages. */
  const go = (path: string) => (path.startsWith("/api/") ? window.location.assign(path) : router.push(path));
  const supabase = createClient();
  const configured = isSupabaseConfigured();

  /* Champs lus à l'envoi, pas à chaque frappe : ce qui est saisi (ou rempli
     par le gestionnaire de mots de passe) avant la fin du chargement n'est
     jamais perdu. `last` les rend après « corrigez l'adresse ». */
  const [last, setLast] = useState({ email: "", firstName: "", lastName: "" });
  const [showPwd, setShowPwd] = useState(false);
  const [loading, setLoading] = useState<null | "email" | "google">(null);
  const [error, setError] = useState<string | null>(null);
  const [sentTo, setSentTo] = useState<string | null>(null);

  const context =
    redirect.startsWith("/publier")
      ? "Pour publier votre bien, gratuitement."
      : redirect.startsWith("/apporteurs")
        ? "Pour recommander des biens avec votre lien et toucher des commissions."
        : null;

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const text = (name: string) => String(form.get(name) ?? "");
    const email = text("email").trim(), password = text("password");
    const firstName = text("firstName").trim(), lastName = text("lastName").trim();
    setLast({ email, firstName, lastName });
    setError(null);
    if (!supabase) {
      setError("L'authentification n'est pas configurée sur cet environnement.");
      return;
    }
    setLoading("email");
    try {
      if (mode === "login") {
        const { error: err } = await supabase.auth.signInWithPassword({ email, password });
        if (err) throw err;
        go(redirect);
        router.refresh();
        return;
      }
      const { data, error: err } = await supabase.auth.signUp({
        email,
        password,
        options: {
          data: { firstName, lastName },
          emailRedirectTo: `${window.location.origin}/auth/callback?next=${encodeURIComponent(afterSignup)}`,
        },
      });
      if (err) throw err;
      if (data.session) {
        go(afterSignup);
        router.refresh();
      } else {
        setSentTo(email);
      }
    } catch (e) {
      setError(translate(e instanceof Error ? e.message : ""));
    } finally {
      setLoading(null);
    }
  };

  const handleGoogle = async () => {
    setError(null);
    if (!supabase) return;
    setLoading("google");
    const { error: err } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo: `${window.location.origin}/auth/callback?next=${encodeURIComponent(redirect)}` },
    });
    if (err) {
      setError(translate(err.message));
      setLoading(null);
    }
  };

  /* Inscription envoyée, confirmation requise. */
  if (sentTo) {
    return (
      <div>
        <span className="flex h-11 w-11 items-center justify-center rounded-xl border bg-card shadow-xs" aria-hidden><MailCheck className="h-5 w-5 text-leman" /></span>
        <h1 className="mt-6 text-[28px] font-semibold leading-[1.1] tracking-[-0.032em] text-foreground md:text-[32px]">Vérifiez votre e-mail</h1>
        <p className="mt-2 text-[15px] leading-relaxed text-muted-foreground">
          Un lien de confirmation a été envoyé à <strong className="break-all font-medium text-foreground">{sentTo}</strong>. Ouvrez-le pour
          activer votre compte{redirect.startsWith("/publier") ? " — vous arriverez directement sur la publication" : ""}.
        </p>
        <p className="mt-6 border-t pt-5 text-[13px] text-muted-foreground">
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
      </div>
    );
  }

  return (
    <div>
      <h1 className="text-[28px] font-semibold leading-[1.1] tracking-[-0.032em] text-foreground md:text-[32px]">
        {mode === "login" ? "Se connecter" : "Créer un compte"}
      </h1>
      <p className="mt-3 text-[15px] leading-relaxed text-muted-foreground">
        {context ?? (mode === "login" ? "Retrouvez vos biens, vos demandes et vos commissions." : "Gratuit, sans carte bancaire.")}
      </p>

      <div className="mt-8">
        {!configured && (
          <div className="mb-5 rounded-lg border border-[color-mix(in_srgb,var(--warning)_22%,transparent)] chip-warning-soft p-3 text-[13px] leading-relaxed">
            L&apos;authentification n&apos;est pas activée sur cet environnement (Supabase non configuré).
          </div>
        )}

        {GOOGLE_ENABLED && (<>
        <Button
          type="button"
          variant="outline"
          size="lg"
          onClick={handleGoogle}
          disabled={loading !== null || !configured}
          className="w-full"
        >
          {loading === "google" ? (
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
          ) : (
            <svg className="h-4 w-4" viewBox="0 0 48 48" aria-hidden>
              <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3c-1.6 4.7-6.1 8-11.3 8-6.6 0-12-5.4-12-12s5.4-12 12-12c3 0 5.8 1.1 8 3l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z" />
              <path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 16 19 13 24 13c3 0 5.8 1.1 8 3l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.4 6.3 14.7z" />
              <path fill="#4CAF50" d="M24 44c5.2 0 10-2 13.6-5.2l-6.3-5.2c-2 1.4-4.5 2.4-7.3 2.4-5.2 0-9.6-3.3-11.2-8L6.3 33C9.7 39.6 16.3 44 24 44z" />
              <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.3-2.3 4.2-4.3 5.6l6.3 5.2C40 35.5 44 30.2 44 24c0-1.3-.1-2.4-.4-3.5z" />
            </svg>
          )}
          Continuer avec Google
        </Button>

        <div className="my-6 flex items-center gap-3 text-[12px] text-muted-foreground">
          <span className="h-px flex-1 bg-border" /> ou par e-mail <span className="h-px flex-1 bg-border" />
        </div>
        </>)}

        {/* method="post" : envoyé avant que le script soit prêt, le mot de passe
            ne doit jamais se retrouver dans l'adresse. */}
        <form method="post" onSubmit={handleSubmit} className="space-y-5">
          {mode === "signup" && (
            <div className="grid grid-cols-2 gap-3">
              <Field id="firstName" label="Prénom">
                <Input id="firstName" name="firstName" defaultValue={last.firstName} autoComplete="given-name" required />
              </Field>
              <Field id="lastName" label="Nom">
                <Input id="lastName" name="lastName" defaultValue={last.lastName} autoComplete="family-name" required />
              </Field>
            </div>
          )}

          <Field id="email" label="E-mail">
            <Input
              id="email"
              type="email"
              name="email"
              defaultValue={last.email}
              placeholder="vous@exemple.ch"
              autoComplete="email"
              required
              leadingIcon={Mail}
            />
          </Field>

          <Field id="password" label="Mot de passe" hint={mode === "signup" ? "8 caractères minimum" : undefined}>
            <Input
              id="password"
              type={showPwd ? "text" : "password"}
              name="password"
              aria-describedby={mode === "signup" ? "password-hint" : undefined}
              autoComplete={mode === "login" ? "current-password" : "new-password"}
              minLength={mode === "signup" ? 8 : undefined}
              required
              leadingIcon={Lock}
              className="pr-11"
              trailing={
                <button
                  type="button"
                  onClick={() => setShowPwd((v) => !v)}
                  className="flex h-9 w-9 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-subtle hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring max-md:h-11 max-md:w-11"
                  aria-label={showPwd ? "Masquer le mot de passe" : "Afficher le mot de passe"}
                >
                  {showPwd ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              }
            />
          </Field>

          {mode === "login" && (
            <p className="-mt-2 text-right">
              <Link href="/auth/mot-de-passe-oublie" className="inline-flex min-h-11 items-center text-[13px] font-medium text-leman hover:underline md:min-h-0">
                Mot de passe oublié ?
              </Link>
            </p>
          )}

          {error && (
            <p role="alert" className="animate-fade-in flex items-start gap-2 rounded-lg border border-[color-mix(in_srgb,var(--danger)_20%,transparent)] chip-danger-soft px-3 py-2.5 text-[13px] leading-relaxed">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
              {error}
            </p>
          )}

          <Button type="submit" size="lg" disabled={loading !== null || !configured} className="w-full">
            {loading === "email" && <Loader2 className="h-4 w-4 animate-spin" aria-hidden />}
            {mode === "login" ? "Se connecter" : "Créer mon compte"}
          </Button>
        </form>
      </div>

      <p className="mt-6 text-[14px] text-muted-foreground">
        {mode === "login" ? (
          <>
            Pas encore de compte ?{" "}
            <Link href={`/auth/inscription${keep}`} className="inline-flex min-h-11 items-center rounded-md font-medium text-leman hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring md:min-h-0">
              Créer un compte
            </Link>
          </>
        ) : (
          <>
            Déjà un compte ?{" "}
            <Link href={`/auth/connexion${keep}`} className="inline-flex min-h-11 items-center rounded-md font-medium text-leman hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring md:min-h-0">
              Se connecter
            </Link>
          </>
        )}
      </p>

      <ul className="mt-8 flex flex-wrap gap-x-5 gap-y-2 border-t pt-6 text-[13px] text-muted-foreground">
        <li className="flex items-center gap-2"><BadgeCheck className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden /> Publication gratuite</li>
        <li className="flex items-center gap-2"><ShieldCheck className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden /> E-Dome ne détient jamais votre argent</li>
      </ul>

      {mode === "signup" && (
        <p className="mt-5 text-[12px] leading-relaxed text-muted-foreground">
          En créant un compte, vous acceptez les{" "}
          <Link href="/conditions" className="underline underline-offset-2 hover:text-foreground">conditions</Link> et la{" "}
          <Link href="/confidentialite" className="underline underline-offset-2 hover:text-foreground">politique de confidentialité</Link>.
        </p>
      )}
    </div>
  );
}

function Field({ id, label, hint, children }: { id: string; label: string; hint?: string; children: React.ReactNode }) {
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block text-[13px] font-medium text-foreground">
        {label}
      </label>
      {children}
      {hint && <p id={`${id}-hint`} className="mt-1.5 text-[12px] text-muted-foreground">{hint}</p>}
    </div>
  );
}
