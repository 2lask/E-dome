import Link from "next/link";
import { AlertCircle } from "lucide-react";
import { Button } from "@/components/ui/button";

/* Échec d'un lien de connexion ou d'un service externe. Sobre : icône grise
   sans pastille, titre de page, une phrase, une action (DESIGN.md §5.9). */
export default function AuthErrorPage() {
  return (
    <div>
      <AlertCircle className="h-6 w-6 text-danger" aria-hidden />
      <h1 className="mt-5 text-[24px] font-semibold leading-[1.2] tracking-[-0.02em] text-foreground md:text-[28px]">
        Connexion impossible
      </h1>
      <p className="mt-2 text-[15px] leading-relaxed text-muted-foreground">
        Le lien a expiré ou la connexion par un service externe a échoué. Réessayez depuis la page de connexion.
      </p>
      <Button asChild size="lg" className="mt-8 w-full">
        <Link href="/auth/connexion">Retour à la connexion</Link>
      </Button>
    </div>
  );
}
