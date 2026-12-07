import Link from "next/link";
import { AlertCircle } from "lucide-react";
import { Button } from "@/components/ui/button";

/* Échec d'un lien de connexion ou d'un service externe. Icône dans une tuile
   neutre (v3), titre de page, une phrase, une action (DESIGN.md §5.9). */
export default function AuthErrorPage() {
  return (
    <div>
      <span className="flex h-11 w-11 items-center justify-center rounded-xl border bg-card shadow-xs" aria-hidden>
        <AlertCircle className="h-5 w-5 text-danger" />
      </span>
      <h1 className="mt-6 text-[28px] font-semibold leading-[1.1] tracking-[-0.032em] text-foreground md:text-[32px]">
        Connexion impossible
      </h1>
      <p className="mt-3 text-[15px] leading-relaxed text-muted-foreground">
        Le lien a expiré, a déjà servi, ou a été ouvert sur un autre appareil. Si vous venez de confirmer votre adresse, connectez-vous simplement.
      </p>
      <Button asChild size="lg" className="mt-8 w-full">
        <Link href="/auth/connexion">Retour à la connexion</Link>
      </Button>
    </div>
  );
}
