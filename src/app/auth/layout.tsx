import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, Check } from "lucide-react";
import { Brand } from "@/components/layout/brand";
import { AuthShowcase } from "@/components/auth/auth-showcase";

/* ── Authentification : écran partagé (REBUILD.md §4, DESIGN.md §3.2) ────────
   Gauche : le formulaire sur fond blanc, colonne de 420 px. Droite (grand
   écran) : un panneau clair sur le fond de page — la promesse, les règles et
   un aperçu sobre explicitement marqué « Illustration ». Aucun halo, aucune
   aurore, aucune lévitation. L'ancienne note « 4.14 · 487 avis » était
   inventée : elle a disparu. */

/* Connexion, inscription, erreurs : jamais indexées (robots.txt les exclut
   aussi de l'exploration). */
export const metadata: Metadata = { robots: { index: false, follow: false } };

const RULES = [
  "Publier un bien est gratuit, sans commission d'agence.",
  "Recommandez un bien avec votre lien : la vente conclue, vous touchez la commission.",
  "Vues, demandes et ventes suivies en temps réel dans votre tableau de bord.",
  "E-Dome ne détient jamais l'argent de la transaction.",
];

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen overflow-x-hidden bg-card text-foreground">
      <div className="grid min-h-screen lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        {/* ── Formulaire ─────────────────────────────────────────────────── */}
        <div className="flex flex-col">
          <div className="flex items-center justify-between gap-3 px-4 py-3 sm:px-6 lg:px-10 lg:py-6">
            <Brand />
            <Link
              href="/"
              className="inline-flex min-h-11 items-center gap-1.5 rounded-lg px-2 text-[13px] text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
            >
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden /> Retour au site
            </Link>
          </div>

          <main className="flex flex-1 items-start justify-center px-4 pb-12 pt-8 sm:px-6 lg:items-center lg:pb-16 lg:pt-0">
            <div className="w-full max-w-[420px]">{children}</div>
          </main>
        </div>

        {/* ── Panneau clair : promesse, règles, aperçu ───────────────────── */}
        <aside className="hidden border-l bg-background lg:flex lg:flex-col lg:justify-center">
          <div className="mx-auto w-full max-w-[520px] px-10 py-16 xl:px-12">
            <p className="eyebrow">Le réseau immobilier suisse</p>
            <p className="mt-3 text-[28px] font-semibold leading-[1.2] tracking-[-0.02em] text-foreground">
              Votre réseau vaut de l&apos;argent.
            </p>
            <ul className="mt-6 space-y-3">
              {RULES.map((r) => (
                <li key={r} className="flex items-start gap-3 text-[14px] leading-relaxed text-secondary-text">
                  <Check className="mt-0.5 h-4 w-4 shrink-0 text-leman" aria-hidden />
                  {r}
                </li>
              ))}
            </ul>
            <div className="mt-10">
              <AuthShowcase />
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
