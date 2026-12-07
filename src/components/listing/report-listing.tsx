"use client";

import { useId, useState } from "react";
import { useAction } from "@/lib/use-action";
import Link from "next/link";
import { CheckCircle2, Flag, Loader2 } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeSelect } from "@/components/ui/native-select";
import { Textarea } from "@/components/ui/textarea";
import { REPORT_DETAILS_MAX, REPORT_REASONS, REPORT_REASON_LABEL, validateReport, type ReportReason } from "@/lib/trust";
import { reportListing } from "@/lib/supabase/trust-actions";

/* ── « Signaler cette annonce » (socle de confiance, migration 014) ──────────
   Un lien discret ouvre une petite boîte : la raison, des précisions, un
   e-mail facultatif pour qu'on puisse répondre. Visiteurs compris. Validation
   identique au serveur (`validateReport`). Sans la migration 014
   (`available` faux), la boîte dit simplement que le service est
   indisponible pour le moment : rien ne plante. */

export function ReportListing({ propertyId, available }: { propertyId: string; available: boolean }) {
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState<ReportReason | "">("");
  const [details, setDetails] = useState("");
  const [email, setEmail] = useState("");
  const [website, setWebsite] = useState("");
  const [error, setError] = useState("");
  const [sent, setSent] = useState(false);
  const [down, setDown] = useState(!available);
  const [pending, start] = useAction();
  const uid = useId();

  const onOpenChange = (o: boolean) => {
    setOpen(o);
    /* Rouvrir après un envoi repart d'un formulaire vide. */
    if (!o && sent) {
      setSent(false); setReason(""); setDetails(""); setEmail("");
    }
    if (!o) setError("");
  };

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    const input = { propertyId, reason, details, contactEmail: email, website };
    const check = validateReport(input);
    if (!check.ok && !check.bot) { setError(check.error); return; }
    start(async () => {
      const res = await reportListing(input);
      if (res.ok) { setSent(true); return; }
      if ("unavailable" in res) setDown(true);
      setError(res.error);
    });
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogTrigger asChild>
        <button
          type="button"
          className="inline-flex min-h-10 items-center gap-1.5 rounded-md text-[13px] text-muted-foreground underline-offset-4 transition-colors duration-150 hover:text-foreground hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring max-md:min-h-11"
        >
          <Flag className="h-3.5 w-3.5" aria-hidden />
          Signaler cette annonce
        </button>
      </DialogTrigger>
      <DialogContent className="max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-md overflow-y-auto">
        {down ? (
          <>
            <DialogHeader>
              <DialogTitle className="text-[18px] leading-snug">Signaler cette annonce</DialogTitle>
              <DialogDescription className="text-[14px] leading-relaxed">
                Le signalement est indisponible pour le moment. En cas de doute sérieux, ne versez aucun argent et écrivez-nous
                depuis la page <Link href="/contact" className="font-medium text-leman hover:underline">Contact</Link>.
              </DialogDescription>
            </DialogHeader>
            <DialogFooter>
              <Button variant="outline" onClick={() => onOpenChange(false)}>Fermer</Button>
            </DialogFooter>
          </>
        ) : sent ? (
          <div role="status" className="py-2 text-center">
            <CheckCircle2 className="mx-auto h-6 w-6 text-success" aria-hidden />
            <DialogTitle className="mt-3 text-[16px] leading-snug">Merci, signalement reçu</DialogTitle>
            <DialogDescription className="mt-1.5 text-[14px] leading-relaxed">
              Votre signalement est transmis à l&apos;équipe E-Dome.{email ? " Si des précisions sont nécessaires, nous vous écrirons à l'adresse indiquée." : ""}
            </DialogDescription>
            <Button variant="outline" className="mt-5" onClick={() => onOpenChange(false)}>Fermer</Button>
          </div>
        ) : (
          <form onSubmit={submit} noValidate className="space-y-5">
            <DialogHeader>
              <DialogTitle className="text-[18px] leading-snug">Signaler cette annonce</DialogTitle>
              <DialogDescription className="text-[14px] leading-relaxed">
                Dites-nous ce qui ne va pas. Votre signalement est transmis à l&apos;équipe E-Dome ; le propriétaire ne voit pas qui l&apos;a envoyé.
              </DialogDescription>
            </DialogHeader>

            <div>
              <Label htmlFor={`${uid}-raison`} className="mb-1.5 block text-[13px]">Raison</Label>
              <NativeSelect id={`${uid}-raison`} value={reason} onChange={(e) => setReason(e.target.value as ReportReason | "")} required>
                <option value="" disabled>Choisir une raison</option>
                {REPORT_REASONS.map((r) => <option key={r} value={r}>{REPORT_REASON_LABEL[r]}</option>)}
              </NativeSelect>
            </div>

            <div>
              <Label htmlFor={`${uid}-details`} className="mb-1.5 block text-[13px]">
                Précisions <span className="font-normal text-muted-foreground">{reason === "autre" ? "(requises)" : "(facultatif)"}</span>
              </Label>
              <Textarea
                id={`${uid}-details`}
                value={details}
                onChange={(e) => setDetails(e.target.value)}
                rows={3}
                maxLength={REPORT_DETAILS_MAX}
                placeholder="Ce que vous avez constaté : demande de paiement, photos reprises ailleurs…"
                className="min-h-[88px] resize-none"
              />
              <p className="mt-1 text-right text-[12px] tabular-nums text-muted-foreground">{details.length} / {REPORT_DETAILS_MAX}</p>
            </div>

            <div>
              <Label htmlFor={`${uid}-contact`} className="mb-1.5 block text-[13px]">
                E-mail pour vous répondre <span className="font-normal text-muted-foreground">(facultatif)</span>
              </Label>
              <Input id={`${uid}-contact`} type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" maxLength={254} />
            </div>

            {/* Pot de miel : invisible pour un humain, rempli par les robots. */}
            <input tabIndex={-1} autoComplete="off" aria-hidden value={website} onChange={(e) => setWebsite(e.target.value)} className="absolute -left-[9999px] h-0 w-0 opacity-0" name="website" />

            {error && <p role="alert" className="text-[13px] text-danger">{error}</p>}

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>Annuler</Button>
              <Button type="submit" disabled={pending}>
                {pending && <Loader2 className="h-4 w-4 animate-spin" aria-hidden />}
                Envoyer le signalement
              </Button>
            </DialogFooter>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
