"use client";

import { useRef, useState } from "react";
import { useAction } from "@/lib/use-action";
import { useRouter } from "next/navigation";
import { Camera, Loader2 } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { translateAuthError } from "@/lib/auth-errors";
import { saveMyProfile } from "@/lib/supabase/profile-actions";
import { changeMyPassword } from "@/lib/supabase/account-actions";
import { uploadPropertyImage } from "@/lib/image-upload";
import { initialsAvatar } from "@/lib/current-user-profile";
import type { SessionUser } from "@/lib/session-user";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/components/ui/toast";

/* Les formulaires du compte. Chacun attend la réponse du serveur avant de dire
   « enregistré », et montre l'erreur à côté du bouton. */

export const LABEL = "mb-1.5 block text-[13px] font-medium";
const Err = ({ children }: { children: string }) => (children ? <p role="alert" className="text-[13px] text-danger">{children}</p> : null);

export function ProfileForm({ user }: { user: SessionUser }) {
  const router = useRouter();
  const { addToast } = useToast();
  const file = useRef<HTMLInputElement>(null);
  const [f, setF] = useState({ firstName: user.firstName, lastName: user.lastName, city: user.city ?? "", bio: user.bio ?? "" });
  const [avatar, setAvatar] = useState<string | null | undefined>(undefined); // undefined : inchangée
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");
  const [pending, start] = useAction();
  const shown = (avatar === undefined ? user.avatar : avatar) || null;

  const pick = async (x?: File) => {
    if (!x) return;
    setError(""); setUploading(true);
    const r = await uploadPropertyImage(x);
    setUploading(false);
    if (r.ok) setAvatar(r.url); else setError(r.error);
  };
  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    start(async () => {
      const r = await saveMyProfile({ ...f, avatar });
      if (!r.ok) { setError(r.error); return; }
      setAvatar(undefined);
      addToast("Profil enregistré.", "success");
      router.refresh();
    });
  };

  return (
    <form onSubmit={submit} className="space-y-5">
      <div className="flex flex-wrap items-center gap-4">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={shown ?? initialsAvatar(f.firstName, f.lastName)} alt="" className="h-16 w-16 rounded-full border object-cover" />
        <input ref={file} type="file" accept="image/jpeg,image/png,image/webp" className="hidden" onChange={(e) => { void pick(e.target.files?.[0]); e.target.value = ""; }} />
        <div className="flex flex-wrap gap-2">
          <Button type="button" variant="outline" size="sm" disabled={uploading} onClick={() => file.current?.click()}>
            {uploading ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : <Camera className="h-4 w-4" aria-hidden />} {shown ? "Changer la photo" : "Ajouter une photo"}
          </Button>
          {shown && <Button type="button" variant="ghost" size="sm" onClick={() => setAvatar(null)}>Retirer</Button>}
        </div>
      </div>
      <div className="grid gap-5 sm:grid-cols-2 sm:gap-4">
        <label className="block"><span className={LABEL}>Prénom</span><Input value={f.firstName} maxLength={60} required autoComplete="given-name" onChange={(e) => setF({ ...f, firstName: e.target.value })} /></label>
        <label className="block"><span className={LABEL}>Nom</span><Input value={f.lastName} maxLength={60} autoComplete="family-name" onChange={(e) => setF({ ...f, lastName: e.target.value })} /></label>
      </div>
      <label className="block"><span className={LABEL}>Ville</span><Input value={f.city} maxLength={80} autoComplete="address-level2" placeholder="Ex. Neuchâtel" onChange={(e) => setF({ ...f, city: e.target.value })} /></label>
      <label className="block">
        <span className={LABEL}>Présentation</span>
        <Textarea value={f.bio} maxLength={1000} rows={4} className="resize-y" placeholder="En deux phrases : qui vous êtes, ce que vous connaissez de la région." onChange={(e) => setF({ ...f, bio: e.target.value })} />
      </label>
      <Err>{error}</Err>
      <div className="flex justify-end border-t pt-5">
        <Button type="submit" className="w-full sm:w-auto" disabled={pending || uploading}>{pending && <Loader2 className="h-4 w-4 animate-spin" aria-hidden />} Enregistrer</Button>
      </div>
    </form>
  );
}

export function EmailForm({ email }: { email: string }) {
  const [next, setNext] = useState("");
  const [sent, setSent] = useState("");
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const supabase = createClient();
    if (!supabase) return;
    setError(""); setSent(""); setPending(true);
    const { data, error: err } = await supabase.auth.updateUser(
      { email: next.trim() },
      { emailRedirectTo: `${window.location.origin}/auth/callback?next=${encodeURIComponent("/parametres?section=compte")}` },
    );
    setPending(false);
    if (err) { setError(translateAuthError(err.message)); return; }
    setSent(data.user?.email?.toLowerCase() === next.trim().toLowerCase()
      ? "Votre adresse est changée."
      : `Un lien de confirmation part à ${next.trim()}. Votre adresse actuelle reste valable jusque-là.`);
    setNext("");
  };
  return (
    <form onSubmit={submit} className="space-y-4">
      <p className="text-[14px] text-secondary-text">Adresse actuelle : <strong className="font-medium text-foreground">{email}</strong></p>
      <label className="block"><span className={LABEL}>Nouvelle adresse e-mail</span><Input type="email" value={next} required maxLength={160} autoComplete="email" onChange={(e) => setNext(e.target.value)} /></label>
      <Err>{error}</Err>
      {sent && <p role="status" className="text-[13px] text-leman-text">{sent}</p>}
      <Button type="submit" variant="outline" disabled={pending || !next}>{pending && <Loader2 className="h-4 w-4 animate-spin" aria-hidden />} Changer d&apos;adresse</Button>
    </form>
  );
}

export function PasswordForm() {
  const { addToast } = useToast();
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [error, setError] = useState("");
  const [pending, start] = useAction();
  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    start(async () => {
      const r = await changeMyPassword(current, next);
      if (!r.ok) { setError(r.error); return; }
      setCurrent(""); setNext("");
      addToast("Mot de passe changé.", "success");
    });
  };
  return (
    <form onSubmit={submit} className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="block"><span className={LABEL}>Mot de passe actuel</span><Input type="password" value={current} required autoComplete="current-password" onChange={(e) => setCurrent(e.target.value)} /></label>
        <label className="block"><span className={LABEL}>Nouveau mot de passe</span><Input type="password" value={next} required minLength={8} maxLength={72} autoComplete="new-password" placeholder="8 caractères minimum" onChange={(e) => setNext(e.target.value)} /></label>
      </div>
      <Err>{error}</Err>
      <Button type="submit" variant="outline" disabled={pending || !current || !next}>{pending && <Loader2 className="h-4 w-4 animate-spin" aria-hidden />} Changer le mot de passe</Button>
    </form>
  );
}
