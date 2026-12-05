import Link from "next/link";
import { ArrowRight, Search } from "lucide-react";
import { Brand } from "@/components/layout/brand";
import { Button } from "@/components/ui/button";

/* Page introuvable (DESIGN.md v3) : surface claire « atmosphère », un grand
   chiffre en titrage de marque, une phrase, deux actions. Aucune animation. */
export default function NotFound() {
  return (
    <div className="surface-atmosphere flex min-h-screen flex-col bg-background text-foreground">
      <header className="px-4 py-3 sm:px-6 lg:px-10 lg:py-6">
        <Brand />
      </header>
      <main className="flex flex-1 items-center justify-center px-5 pb-24">
        <div className="w-full max-w-lg text-center">
          <p className="eyebrow">Erreur 404</p>
          <h1 className="display-l mt-4">Page introuvable</h1>
          <p className="mx-auto mt-4 max-w-[46ch] text-[15px] leading-relaxed text-muted-foreground md:text-[17px]">
            La page que vous recherchez n&apos;existe pas ou a été déplacée.
          </p>
          <div className="mt-8 flex flex-col justify-center gap-2.5 sm:flex-row">
            <Button asChild size="lg">
              <Link href="/explorer">
                <Search className="h-4 w-4" aria-hidden />
                Explorer
              </Link>
            </Button>
            <Button asChild size="lg" variant="outline">
              <Link href="/" className="group">
                Retour à l&apos;accueil
                <ArrowRight className="h-4 w-4 transition-transform duration-150 group-hover:translate-x-0.5" aria-hidden />
              </Link>
            </Button>
          </div>
        </div>
      </main>
    </div>
  );
}
