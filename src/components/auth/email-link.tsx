"use client";

import { useActionState } from "react";
import Link from "next/link";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { openEmailLink } from "@/app/auth/lien/actions";
import type { EmailLink, EmailLinkType } from "@/lib/auth-intent";

/* Arrivée depuis un e-mail. Le jeton ne sert qu'au CLIC : les antivirus de
   messagerie ouvrent les liens tout seuls et l'useraient avant la personne. */

const COPY: Record<EmailLinkType, { title: string; text: string; button: string }> = {
  email: { title: "Activer votre compte", text: "Un clic confirme votre adresse et vous connecte.", button: "Confirmer mon adresse" },
  recovery: { title: "Nouveau mot de passe", text: "Continuez pour choisir votre nouveau mot de passe.", button: "Continuer" },
  email_change: { title: "Changer d'adresse e-mail", text: "Un clic confirme cette adresse pour votre compte.", button: "Confirmer cette adresse" },
  invite: { title: "Rejoindre E-Dome", text: "Un clic active votre compte et vous connecte.", button: "Activer mon compte" },
};

const H1 = "text-[28px] font-semibold leading-[1.1] tracking-[-0.032em] text-foreground md:text-[32px]";
const SUB = "mt-3 text-[15px] leading-relaxed text-muted-foreground";

export function EmailLinkForm({ link }: { link: EmailLink | null }) {
  const [state, action, pending] = useActionState(openEmailLink, link ? "attente" : "expire");

  if (state === "autre-adresse") {
    return (
      <div role="status">
        <h1 className={H1}>Adresse confirmée</h1>
        <p className={SUB}>Ouvrez aussi le lien envoyé à votre autre adresse : le changement sera alors effectif.</p>
      </div>
    );
  }
  if (!link || state === "expire") {
    const recovery = link?.type === "recovery";
    return (
      <div role="alert">
        <h1 className={H1}>Lien expiré</h1>
        <p className={SUB}>
          Ce lien a expiré ou a déjà servi. {recovery ? "Demandez-en un nouveau." : "Si vous avez déjà confirmé votre adresse, connectez-vous."}
        </p>
        <Button asChild size="lg" className="mt-8 w-full">
          <Link href={recovery ? "/auth/mot-de-passe-oublie" : "/auth/connexion"}>{recovery ? "Recevoir un nouveau lien" : "Se connecter"}</Link>
        </Button>
      </div>
    );
  }
  const c = COPY[link.type];
  return (
    <form action={action}>
      <h1 className={H1}>{c.title}</h1>
      <p className={SUB}>{c.text}</p>
      <input type="hidden" name="token_hash" value={link.tokenHash} />
      <input type="hidden" name="type" value={link.type} />
      <input type="hidden" name="next" value={link.next} />
      <Button type="submit" size="lg" className="mt-8 w-full" disabled={pending}>
        {pending && <Loader2 className="h-4 w-4 animate-spin" aria-hidden />}
        {c.button}
      </Button>
    </form>
  );
}
