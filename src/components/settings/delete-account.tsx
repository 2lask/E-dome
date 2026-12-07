"use client";

import { useState } from "react";
import { useAction } from "@/lib/use-action";
import Link from "next/link";
import { ArrowRight, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { deleteMyAccount, myDeletionPlan } from "@/lib/supabase/account-actions";
import { DELETION_WORD, type DeletionPlan } from "@/lib/account-deletion";

/* Suppression du compte. On dit d'abord ce qui va se passer (bloqué, effacé,
   ou anonymisé parce qu'une commission réglée concerne aussi quelqu'un
   d'autre), puis on demande le mot et le mot de passe. */
export function DeleteAccount() {
  const [open, setOpen] = useState(false);
  const [plan, setPlan] = useState<DeletionPlan | null>(null);
  const [word, setWord] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [pending, start] = useAction();

  const show = () => {
    setOpen(true); setPlan(null); setError(""); setWord(""); setPassword("");
    start(async () => {
      const r = await myDeletionPlan();
      if (r.ok) setPlan(r.plan); else setError(r.error);
    });
  };
  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    start(async () => {
      const r = await deleteMyAccount({ password, word });
      if (!r.ok) { setError(r.error); return; }
      window.location.assign("/"); // navigation complète : plus aucune session en mémoire
    });
  };

  return (
    <>
      <Button type="button" variant="outline" className="shrink-0 text-danger" onClick={show}>Supprimer mon compte</Button>
      <Dialog open={open} onOpenChange={(v) => !pending && setOpen(v)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{plan?.mode === "bloque" ? "Il reste quelque chose à régler" : "Supprimer mon compte"}</DialogTitle>
            <DialogDescription>
              {!plan ? (error || "Vérification de votre compte…")
                : plan.mode === "bloque" ? "Votre compte pourra être supprimé quand ceci sera terminé :"
                : plan.mode === "anonymiser" ? "Votre nom, vos photos, vos messages, vos annonces et vos coordonnées sont effacés. Vos commissions réglées restent, sans vos données : elles concernent aussi l'autre partie et la comptabilité."
                : "Votre profil, vos annonces, vos photos, vos messages et vos alertes sont effacés. C'est définitif."}
            </DialogDescription>
          </DialogHeader>
          {plan?.mode === "bloque" && (
            <ul className="space-y-2">
              {plan.reasons.map((r) => (
                <li key={r.text}>
                  <Link href={r.href} className="flex min-h-11 items-center justify-between gap-3 rounded-lg border bg-card px-3.5 py-2.5 text-[14px] hover:border-border-strong">
                    {r.text}<ArrowRight className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />
                  </Link>
                </li>
              ))}
            </ul>
          )}
          {plan && plan.mode !== "bloque" && (
            <form onSubmit={submit} className="space-y-4">
              <label className="block">
                <span className="mb-1.5 block text-[13px] font-medium">Écrivez {DELETION_WORD}</span>
                <Input value={word} onChange={(e) => setWord(e.target.value)} autoComplete="off" required />
              </label>
              <label className="block">
                <span className="mb-1.5 block text-[13px] font-medium">Votre mot de passe</span>
                <Input type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" required />
              </label>
              {error && <p role="alert" className="text-[13px] text-danger">{error}</p>}
              <Button type="submit" variant="destructive" className="w-full" disabled={pending || word.trim().toUpperCase() !== DELETION_WORD || !password}>
                {pending && <Loader2 className="h-4 w-4 animate-spin" aria-hidden />} Supprimer définitivement
              </Button>
            </form>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}
