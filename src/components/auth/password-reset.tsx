"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AlertCircle, Loader2, Lock, Mail, MailCheck } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { translateAuthError } from "@/lib/auth-errors";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

/* ── Mot de passe oublié ──────────────────────────────────────────────────────
   « request » : on envoie le lien de réinitialisation (Supabase). Le message
   de confirmation est le même que l'adresse existe ou non : on ne révèle
   jamais si un compte existe.
   « update » : arrivée depuis le lien (session de récupération ouverte par
   /auth/callback) : nouveau mot de passe, puis accueil. */

function Title({ children, sub }: { children: React.ReactNode; sub: string }) {
  return (
    <>
      <h1 className="text-[28px] font-semibold leading-[1.1] tracking-[-0.032em] text-foreground md:text-[32px]">{children}</h1>
      <p className="mt-3 text-[15px] leading-relaxed text-muted-foreground">{sub}</p>
    </>
  );
}

function ErrorLine({ text }: { text: string }) {
  return (
    <p role="alert" className="flex items-start gap-2 rounded-lg border border-[color-mix(in_srgb,var(--danger)_20%,transparent)] chip-danger-soft px-3 py-2.5 text-[13px] leading-relaxed">
      <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
      {text}
    </p>
  );
}

export function PasswordResetRequest() {
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const configured = isSupabaseConfigured();

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const supabase = createClient();
    if (!supabase) return;
    setLoading(true);
    const { error: err } = await supabase.auth.resetPasswordForEmail(email.trim(), {
      redirectTo: `${window.location.origin}/auth/callback?next=${encodeURIComponent("/auth/nouveau-mot-de-passe")}`,
    });
    setLoading(false);
    // Limite de fréquence : on le dit. Toute autre erreur reste muette (pas de fuite).
    if (err && /rate|too many|security purposes/i.test(err.message)) {
      setError(translateAuthError(err.message));
      return;
    }
    setSent(true);
  }

  if (sent) {
    return (
      <div>
        <MailCheck className="h-8 w-8 text-leman" aria-hidden />
        <Title sub={`Si un compte existe pour ${email.trim()}, un lien pour choisir un nouveau mot de passe vient d'y être envoyé. Pensez à regarder les indésirables.`}>
          Vérifiez votre boîte e-mail
        </Title>
        <Link href="/auth/connexion" className="mt-6 inline-flex min-h-11 items-center text-[14px] font-medium text-leman hover:underline">
          Retour à la connexion
        </Link>
      </div>
    );
  }

  return (
    <div>
      <Title sub="Indiquez l'e-mail de votre compte : vous recevrez un lien pour choisir un nouveau mot de passe.">Mot de passe oublié</Title>
      <form onSubmit={submit} className="mt-8 space-y-5">
        <div>
          <label htmlFor="reset-email" className="mb-1.5 block text-[14px] font-medium">E-mail</label>
          <Input id="reset-email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="vous@exemple.ch" autoComplete="email" required leadingIcon={Mail} />
        </div>
        {error && <ErrorLine text={error} />}
        <Button type="submit" size="lg" className="w-full" disabled={loading || !configured}>
          {loading && <Loader2 className="h-4 w-4 animate-spin" aria-hidden />}
          Envoyer le lien
        </Button>
      </form>
      <Link href="/auth/connexion" className="mt-6 inline-flex min-h-11 items-center text-[14px] font-medium text-leman hover:underline">
        Retour à la connexion
      </Link>
    </div>
  );
}

export function PasswordUpdate() {
  const router = useRouter();
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [hasSession, setHasSession] = useState<boolean | null>(null);

  useEffect(() => {
    const supabase = createClient();
    if (!supabase) { setHasSession(false); return; }
    void supabase.auth.getUser().then(({ data }) => setHasSession(!!data.user));
  }, []);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (password.length < 8) { setError("8 caractères minimum."); return; }
    if (password !== confirm) { setError("Les deux mots de passe ne correspondent pas."); return; }
    const supabase = createClient();
    if (!supabase) return;
    setLoading(true);
    const { error: err } = await supabase.auth.updateUser({ password });
    if (err) { setLoading(false); setError(translateAuthError(err.message)); return; }
    /* Mot de passe oublié, ou volé : les autres appareils sont déconnectés. */
    await supabase.auth.signOut({ scope: "others" });
    router.push("/");
    router.refresh();
  }

  if (hasSession === false) {
    return (
      <div>
        <Title sub="Ce lien a expiré ou a déjà servi. Demandez-en un nouveau : il est valable une heure.">Lien expiré</Title>
        <Link href="/auth/mot-de-passe-oublie" className="mt-6 inline-flex min-h-11 items-center text-[14px] font-medium text-leman hover:underline">
          Recevoir un nouveau lien
        </Link>
      </div>
    );
  }

  return (
    <div>
      <Title sub="Choisissez un nouveau mot de passe pour votre compte.">Nouveau mot de passe</Title>
      <form onSubmit={submit} className="mt-8 space-y-5">
        <div>
          <label htmlFor="new-password" className="mb-1.5 block text-[14px] font-medium">Nouveau mot de passe</label>
          <Input id="new-password" type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="new-password" minLength={8} required leadingIcon={Lock} />
          <p className="mt-1.5 text-[12px] text-muted-foreground">8 caractères minimum</p>
        </div>
        <div>
          <label htmlFor="confirm-password" className="mb-1.5 block text-[14px] font-medium">Confirmer</label>
          <Input id="confirm-password" type="password" value={confirm} onChange={(e) => setConfirm(e.target.value)} autoComplete="new-password" minLength={8} required leadingIcon={Lock} />
        </div>
        {error && <ErrorLine text={error} />}
        <Button type="submit" size="lg" className="w-full" disabled={loading || hasSession === null}>
          {loading && <Loader2 className="h-4 w-4 animate-spin" aria-hidden />}
          Enregistrer le mot de passe
        </Button>
      </form>
    </div>
  );
}
