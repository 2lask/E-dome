"use client";

import { useId, useState } from "react";
import { useAction } from "@/lib/use-action";
import { ArrowRight, CheckCircle2, CalendarDays, FileCheck, MessageSquareText } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { createInquiry } from "@/lib/supabase/demande-actions";
import { cn } from "@/lib/utils";

/* ── Demande sur un bien (REBUILD.md §3.4) ───────────────────────────────────

   Contacter ou demander une visite — visiteurs compris, sans compte. La
   demande arrive dans la boîte « Demandes » du vendeur ; le vendeur est déduit
   du bien côté serveur. Un champ caché (pot de miel) écarte les robots.

   Location à l'année (docs/DECOUVERTE-FONCTIONS.md) : le dossier de location
   est proposé ici, au moment où il sert — à joindre (membre qui en a un), à
   préparer (membre sans dossier, visiteur). Après l'envoi, deux suites au
   plus : suivre l'échange (membre) et joindre le dossier (location). */

/* Un visiteur prépare son dossier avec un compte, puis revient sur /dossier. */
const DOSSIER_SIGNUP = "/auth/inscription?redirect=%2Fdossier";
const DOSSIER_PROMPT =
  "flex min-h-11 items-center justify-between gap-2 rounded-lg border border-dashed border-border-strong px-3 py-2.5 text-[13px] text-secondary-text transition-colors hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring";
const NEXT_LINK =
  "inline-flex min-h-11 items-center gap-1 rounded-md text-[13px] font-medium text-leman hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring md:min-h-9";

export function InquiryForm({
  propertyId,
  propertyTitle,
  defaults,
  dossierPct = null,
  rental = false,
}: {
  propertyId: string;
  propertyTitle: string;
  defaults?: { name: string; email: string } | null;
  /** Location + membre : complétude de son dossier (null = rien à joindre). */
  dossierPct?: number | null;
  /** Location à l'année : le dossier de location sert à cette demande. */
  rental?: boolean;
}) {
  const [kind, setKind] = useState<"contact" | "visite">("contact");
  const [name, setName] = useState(defaults?.name ?? "");
  const [email, setEmail] = useState(defaults?.email ?? "");
  const [phone, setPhone] = useState("");
  const [date, setDate] = useState("");
  const [message, setMessage] = useState("");
  const [website, setWebsite] = useState("");
  const [attach, setAttach] = useState(dossierPct !== null && dossierPct > 0);
  const [error, setError] = useState("");
  const [sent, setSent] = useState(false);
  const [attached, setAttached] = useState(false);
  const [isPending, startTransition] = useAction();
  const uid = useId();

  /* Date minimale : demain (une visite ne se planifie pas dans le passé). */
  const [tomorrow] = useState(() => new Date(Date.now() + 86400000).toISOString().slice(0, 10));

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    startTransition(async () => {
      const res = await createInquiry({
        propertyId,
        kind,
        name,
        email,
        phone,
        message: message.trim() || (kind === "visite" ? "Je souhaite visiter ce bien." : `Ce bien m'intéresse : « ${propertyTitle} ».`),
        preferredDate: kind === "visite" ? date : "",
        website,
        attachDossier: attach && dossierPct !== null && dossierPct > 0,
      });
      if (!res.ok) { setError(res.error); return; }
      setAttached(attach && dossierPct !== null && dossierPct > 0);
      setSent(true);
    });
  };

  if (sent) {
    return (
      <div role="status" className="py-2 text-center">
        <CheckCircle2 className="mx-auto h-6 w-6 text-success" aria-hidden />
        <p className="mt-3 text-[15px] font-semibold">Demande envoyée</p>
        <p className="mt-1 text-[13px] leading-relaxed text-muted-foreground">
          Le propriétaire la reçoit directement et vous répondra
          {defaults ? " dans votre compte ou" : ""}
          {email && phone ? " par e-mail ou par téléphone" : email ? " par e-mail" : " par téléphone"}.
        </p>
        {(defaults || rental) && (
          <ul className="mt-3 space-y-1">
            {defaults && (
              <li>
                <a href="/mes-demandes" className={NEXT_LINK}>
                  Suivre l&apos;échange dans Mes demandes <ArrowRight className="h-3.5 w-3.5" aria-hidden />
                </a>
              </li>
            )}
            {rental && (attached ? (
              <li className="flex min-h-11 items-center justify-center gap-1.5 text-[13px] text-secondary-text md:min-h-9">
                <FileCheck className="h-3.5 w-3.5 text-muted-foreground" aria-hidden /> Votre dossier de location est joint
              </li>
            ) : (
              <li>
                <a href={!defaults ? DOSSIER_SIGNUP : dossierPct ? "/mes-demandes" : "/dossier"} className={NEXT_LINK}>
                  Joindre votre dossier de location <ArrowRight className="h-3.5 w-3.5" aria-hidden />
                </a>
                <span className="mx-auto block max-w-[30ch] text-[12px] leading-snug text-muted-foreground">
                  {!defaults
                    ? "Avec un compte gratuit, il se joint en un clic à vos prochaines demandes."
                    : dossierPct
                      ? "En un clic depuis Mes demandes : le propriétaire reçoit un lien personnel de 30 jours."
                      : "Préparez-le une fois, puis joignez-le depuis Mes demandes."}
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      <div role="radiogroup" aria-label="Type de demande" className="grid grid-cols-2 rounded-lg bg-subtle p-1">
        {([
          { v: "contact", label: "Contacter", icon: MessageSquareText },
          { v: "visite", label: "Visiter", icon: CalendarDays },
        ] as const).map(({ v, label, icon: Icon }) => (
          <button
            key={v}
            type="button"
            role="radio"
            aria-checked={kind === v}
            onClick={() => setKind(v)}
            className={cn(
              "inline-flex h-9 items-center justify-center gap-1.5 rounded-md text-[13px] font-medium transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring max-md:h-11",
              kind === v ? "bg-card text-foreground shadow-xs" : "text-muted-foreground hover:text-foreground",
            )}
          >
            <Icon className="h-3.5 w-3.5" aria-hidden />
            {label}
          </button>
        ))}
      </div>

      <div className="space-y-1.5">
        <Label htmlFor={`${uid}-nom`} className="text-[13px]">Votre nom</Label>
        <Input id={`${uid}-nom`} value={name} onChange={(e) => setName(e.target.value)} aria-label="Votre nom" autoComplete="name" required />
      </div>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor={`${uid}-email`} className="text-[13px]">Votre e-mail</Label>
          <Input id={`${uid}-email`} value={email} onChange={(e) => setEmail(e.target.value)} type="email" aria-label="Votre e-mail" autoComplete="email" />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor={`${uid}-tel`} className="text-[13px]">Votre téléphone</Label>
          <Input id={`${uid}-tel`} value={phone} onChange={(e) => setPhone(e.target.value)} type="tel" aria-label="Votre téléphone" autoComplete="tel" />
        </div>
      </div>

      {kind === "visite" && (
        <div className="space-y-1.5">
          <Label htmlFor={`${uid}-date`} className="text-[13px]">Date souhaitée</Label>
          <Input id={`${uid}-date`} type="date" min={tomorrow} value={date} onChange={(e) => setDate(e.target.value)} aria-label="Date de visite souhaitée" />
        </div>
      )}

      <div className="space-y-1.5">
        <Label htmlFor={`${uid}-msg`} className="text-[13px]">Votre message</Label>
        <Textarea
          id={`${uid}-msg`}
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          rows={3}
          maxLength={2000}
          aria-label="Votre message"
          placeholder={kind === "visite" ? "Vos disponibilités, vos questions…" : "Votre projet, vos questions…"}
          className="min-h-[88px] resize-none"
        />
      </div>

      {/* Pot de miel : invisible pour un humain, rempli par les robots. */}
      <input
        tabIndex={-1}
        autoComplete="off"
        aria-hidden
        value={website}
        onChange={(e) => setWebsite(e.target.value)}
        name="website"
        className="absolute left-[-9999px] h-0 w-0 opacity-0"
      />

      {rental && dossierPct === null && !defaults && (
        <a href={DOSSIER_SIGNUP} className={DOSSIER_PROMPT}>
          Locataire ? Préparez votre dossier de location une fois, joignez-le en un clic <ArrowRight className="h-3.5 w-3.5 shrink-0" aria-hidden />
        </a>
      )}
      {dossierPct !== null && (
        dossierPct > 0 ? (
          <label className="flex items-start gap-2.5 rounded-lg bg-subtle px-3 py-2.5 text-[13px]">
            <input type="checkbox" checked={attach} onChange={(e) => setAttach(e.target.checked)} className="mt-0.5 h-4 w-4 shrink-0 accent-[var(--leman)]" />
            <span>Joindre mon dossier de location <span className="text-muted-foreground">({dossierPct} % complet · lien personnel 30 jours)</span></span>
          </label>
        ) : (
          <a href="/dossier" className={DOSSIER_PROMPT}>
            Préparez votre dossier de location une fois, joignez-le en un clic <ArrowRight className="h-3.5 w-3.5 shrink-0" aria-hidden />
          </a>
        )
      )}

      {error && <p role="alert" className="rounded-lg bg-danger-soft px-3 py-2 text-[13px] text-[var(--danger-text)]">{error}</p>}

      <div className="space-y-2">
        <Button type="submit" className="h-11 w-full" disabled={isPending}>
          {isPending ? "Envoi…" : kind === "visite" ? "Demander une visite" : "Envoyer au propriétaire"}
        </Button>
        <p className="text-center text-[12px] leading-snug text-muted-foreground">
          Laissez un e-mail ou un téléphone. Vos coordonnées ne sont transmises qu&apos;au propriétaire de ce bien.
        </p>
      </div>
    </form>
  );
}
