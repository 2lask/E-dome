import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, Check } from "lucide-react";
import { Brand, BrandMark } from "@/components/layout/brand";
import { AuthShowcase } from "@/components/auth/auth-showcase";

/* ── Authentification : écran partagé (DESIGN.md v3, « Composants v3 ») ──────
   Gauche : le formulaire, net, sur surface blanche, colonne de 400 px.
   Droite (grand écran) : un panneau OBSIDIENNE — la composition de marque :
   promesse en titre argent, les règles, un aperçu du produit en verre sombre
   explicitement marqué « Illustration ». Sur mobile, le formulaire vient
   d'abord ; le panneau de marque le suit, plus court.
   Aucun halo animé, aucune lévitation, aucun chiffre inventé (l'ancienne note
   « 4.14 · 487 avis » a disparu). */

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
      <div className="grid min-h-screen lg:grid-cols-[minmax(0,1fr)_minmax(0,1.08fr)]">
        {/* ── Formulaire ─────────────────────────────────────────────────── */}
        <div className="surface-atmosphere flex flex-col lg:min-h-screen">
          <header className="flex items-center justify-between gap-3 px-4 py-3 sm:px-6 lg:px-10 lg:py-6">
            <Brand />
            <Link
              href="/"
              className="inline-flex min-h-11 items-center gap-1.5 rounded-lg px-2 text-[13px] text-muted-foreground transition-colors hover:text-foreground"
            >
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden /> Retour au site
            </Link>
          </header>

          <main className="flex flex-1 items-start justify-center px-5 pb-14 pt-6 sm:px-6 sm:pt-10 lg:items-center lg:pb-20 lg:pt-0">
            <div className="w-full max-w-[400px]">{children}</div>
          </main>
        </div>

        {/* ── Panneau de marque : obsidienne ─────────────────────────────── */}
        <aside className="surface-obsidian flex flex-col overflow-hidden lg:sticky lg:top-0 lg:h-screen lg:justify-center">
          <div className="mx-auto w-full max-w-[540px] px-5 py-14 sm:px-8 lg:px-12 lg:py-16">
            <div className="flex items-center gap-2.5">
              <BrandMark size={22} className="[&_rect]:fill-white [&_path]:stroke-ink [&_circle]:fill-ink" />
              <p className="text-[12px] font-medium uppercase tracking-[0.08em] text-silver">Le réseau immobilier suisse</p>
            </div>
            <p className="display-l mt-6 text-silver-gradient lg:text-[52px] lg:leading-[1.02] lg:tracking-[-0.04em]">
              Votre réseau vaut de l&apos;argent.
            </p>
            <ul className="mt-8 space-y-3.5">
              {RULES.map((r) => (
                <li key={r} className="flex items-start gap-3 text-[14.5px] leading-relaxed text-silver">
                  <span className="mt-[3px] flex h-[18px] w-[18px] shrink-0 items-center justify-center rounded-full border border-white/15 bg-white/[0.06]" aria-hidden>
                    <Check className="h-3 w-3 text-leman-bright" />
                  </span>
                  {r}
                </li>
              ))}
            </ul>
            <div className="mt-12 hidden sm:block">
              <AuthShowcase />
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
