"use client";

import { useId, useState } from "react";
import { AlertCircle, ArrowRight, Check, Mail, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

/* ── Formulaire de contact ──────────────────────────────────────────────────
   Aucun envoi serveur n'existe encore : plutôt que de simuler un envoi (et
   d'affirmer qu'un e-mail de confirmation est parti), le formulaire prépare le
   message dans la messagerie de la personne, adressé au support. */

const SUBJECTS = [
  { v: "general", l: "Question générale" },
  { v: "technique", l: "Problème technique" },
  { v: "compte", l: "Mon compte" },
  { v: "paiement", l: "Paiement et facturation" },
  { v: "signalement", l: "Signaler un abus" },
  { v: "partenariat", l: "Proposition de partenariat" },
  { v: "presse", l: "Presse et média" },
  { v: "autre", l: "Autre" },
];

type Field = "sujet" | "nom" | "email" | "message";

export function ContactForm({ email: SUPPORT_EMAIL }: { email: string }) {
  const uid = useId();
  const [form, setForm] = useState<Record<Field, string>>({ sujet: "", nom: "", email: "", message: "" });
  const [errors, setErrors] = useState<Partial<Record<Field, string>>>({});
  const [done, setDone] = useState(false);

  const validate = () => {
    const e: Partial<Record<Field, string>> = {};
    if (!form.sujet) e.sujet = "Veuillez sélectionner un sujet.";
    if (!form.nom.trim()) e.nom = "Le nom est requis.";
    if (!form.email.trim()) e.email = "L'e-mail est requis.";
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email)) e.email = "L'e-mail n'est pas valide.";
    if (!form.message.trim()) e.message = "Le message est requis.";
    else if (form.message.trim().length < 10) e.message = "Le message doit contenir au moins 10 caractères.";
    return e;
  };

  const set = (f: Field, v: string) => {
    setForm((p) => ({ ...p, [f]: v }));
    if (errors[f]) setErrors((p) => ({ ...p, [f]: undefined }));
  };

  const submit = (ev: React.FormEvent) => {
    ev.preventDefault();
    const e = validate();
    setErrors(e);
    const first = (Object.keys(e) as Field[])[0];
    if (first) {
      document.getElementById(`${uid}-${first}`)?.focus();
      return;
    }
    const subject = `[${SUBJECTS.find((s) => s.v === form.sujet)?.l ?? "Contact"}] ${form.nom}`;
    const body = `${form.message}\n\n— ${form.nom} (${form.email})`;
    window.location.href = `mailto:${SUPPORT_EMAIL}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
    setDone(true);
  };

  if (done) {
    return (
      <div role="status" className="rounded-xl border bg-card p-6 sm:p-8">
        <p className="flex items-center gap-2 text-[13px] font-medium text-success">
          <Check className="h-4 w-4" aria-hidden /> Message préparé
        </p>
        <h2 className="mt-3 text-[20px] font-semibold tracking-[-0.01em]">Votre message est prêt</h2>
        <p className="mt-2 max-w-md text-[15px] leading-relaxed text-secondary-text md:text-sm">
          Il s&apos;est ouvert dans votre messagerie, adressé à {SUPPORT_EMAIL}. Envoyez-le depuis là : nous vous répondrons par e-mail.
        </p>
        <p className="mt-2 max-w-md text-[13px] text-muted-foreground">
          Rien ne s&apos;est ouvert ? Écrivez directement à{" "}
          <a href={`mailto:${SUPPORT_EMAIL}`} className="font-medium text-leman underline underline-offset-2">{SUPPORT_EMAIL}</a>.
        </p>
        <Button type="button" variant="outline" onClick={() => setDone(false)} className="mt-6">
          <RotateCcw className="h-4 w-4" aria-hidden /> Modifier le message
        </Button>
      </div>
    );
  }

  return (
    <form onSubmit={submit} noValidate className="rounded-xl border bg-card p-5 sm:p-8">
      <fieldset>
        <legend className="text-[13px] font-medium text-foreground">Sujet</legend>
        <div id={`${uid}-sujet`} tabIndex={-1} role="radiogroup" aria-invalid={!!errors.sujet} aria-describedby={errors.sujet ? `${uid}-sujet-err` : undefined}
          className="mt-2 grid grid-cols-2 gap-2 outline-none sm:grid-cols-4">
          {SUBJECTS.map((s) => {
            const on = form.sujet === s.v;
            return (
              <label key={s.v}
                className={`flex min-h-11 cursor-pointer items-center justify-center rounded-lg border px-3 py-2 text-center text-[13px] font-medium leading-tight transition-colors duration-150 has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-ring ${
                  on ? "border-leman-border bg-leman-soft text-leman-text" : errors.sujet ? "border-danger/60 bg-card text-secondary-text" : "border-border bg-card text-secondary-text hover:border-border-strong hover:text-foreground"
                }`}>
                <input type="radio" name="sujet" value={s.v} checked={on} onChange={() => set("sujet", s.v)} className="sr-only" />
                {s.l}
              </label>
            );
          })}
        </div>
        <Err id={`${uid}-sujet-err`} msg={errors.sujet} />
      </fieldset>

      <div className="mt-6 grid gap-5 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor={`${uid}-nom`} className="text-[13px]">Nom complet</Label>
          <Input id={`${uid}-nom`} type="text" autoComplete="name" value={form.nom} onChange={(e) => set("nom", e.target.value)}
            placeholder="Votre nom" aria-invalid={!!errors.nom} aria-describedby={errors.nom ? `${uid}-nom-err` : undefined} />
          <Err id={`${uid}-nom-err`} msg={errors.nom} />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor={`${uid}-email`} className="text-[13px]">Adresse e-mail</Label>
          <Input id={`${uid}-email`} type="email" autoComplete="email" value={form.email} onChange={(e) => set("email", e.target.value)}
            placeholder="vous@exemple.ch" aria-invalid={!!errors.email} aria-describedby={errors.email ? `${uid}-email-err` : undefined} />
          <Err id={`${uid}-email-err`} msg={errors.email} />
        </div>
      </div>

      <div className="mt-5 space-y-1.5">
        <div className="flex items-baseline justify-between gap-3">
          <Label htmlFor={`${uid}-message`} className="text-[13px]">Message</Label>
          <span className="text-[12px] tabular-nums text-muted-foreground" aria-hidden>{form.message.trim().length} car.</span>
        </div>
        <Textarea id={`${uid}-message`} rows={6} value={form.message} onChange={(e) => set("message", e.target.value)}
          placeholder="Décrivez votre demande (ce que vous faisiez, votre appareil, votre navigateur s'il s'agit d'un problème)."
          aria-invalid={!!errors.message} aria-describedby={errors.message ? `${uid}-message-err` : undefined}
          className="resize-y" />
        <Err id={`${uid}-message-err`} msg={errors.message} />
      </div>

      <div className="mt-6 flex flex-col gap-4 border-t pt-6 sm:flex-row sm:items-center sm:justify-between">
        <p className="flex items-start gap-2 text-[13px] leading-snug text-muted-foreground">
          <Mail className="mt-0.5 h-4 w-4 shrink-0" aria-hidden /> Le message s&apos;ouvre dans votre messagerie, prêt à partir.
        </p>
        <Button type="submit" size="lg" className="shrink-0">
          Envoyer le message <ArrowRight className="h-4 w-4" aria-hidden />
        </Button>
      </div>
    </form>
  );
}

function Err({ id, msg }: { id: string; msg?: string }) {
  if (!msg) return null;
  return (
    <p id={id} className="mt-1.5 flex items-center gap-1.5 text-[12px] text-danger">
      <AlertCircle className="h-3.5 w-3.5" aria-hidden />{msg}
    </p>
  );
}
