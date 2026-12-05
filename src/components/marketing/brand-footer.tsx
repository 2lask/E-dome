import Link from "next/link";
import { BrandMark } from "@/components/layout/brand";

/* ── Pied de page de marque (pages publiques) ────────────────────────────────

   Prolonge l'appel final obsidienne sans couture. Quatre colonnes de liens
   réels, la signature et le cadre (Neuchâtel d'abord, Suisse romande).
   Aucune affirmation non vérifiée (pas d'hébergement, pas de certification,
   pas de chiffre). Sur téléphone : deux colonnes, et l'espace de la barre
   d'onglets est rendu en bas. */

const COLUMNS: { title: string; links: [string, string][] }[] = [
  {
    title: "Produit",
    links: [
      ["/explorer", "Explorer les biens"],
      ["/vendre", "Vendre sans agence"],
      ["/apporteurs", "Recommander et gagner"],
      ["/classement", "La Part du réseau"],
      ["/tarifs", "Tarifs"],
    ],
  },
  {
    title: "Villes",
    links: [
      ["/ville/neuchatel", "Logement à Neuchâtel"],
      ["/ville/lausanne", "Logement à Lausanne"],
    ],
  },
  {
    title: "E-Dome",
    links: [
      ["/a-propos", "Comment ça marche"],
      ["/aide", "Aide"],
      ["/contact", "Contact"],
    ],
  },
  {
    title: "Cadre",
    links: [
      ["/conditions", "Conditions"],
      ["/confidentialite", "Confidentialité"],
    ],
  },
];

export function BrandFooter() {
  return (
    <footer className="bg-[var(--obsidian)] text-white">
      <div className="mx-auto w-full max-w-6xl px-5 pb-[calc(96px+env(safe-area-inset-bottom))] md:px-8 md:pb-12 lg:px-10">
        <div className="grid grid-cols-2 gap-x-8 gap-y-10 border-t border-white/[0.08] pt-12 md:pt-16 lg:grid-cols-[minmax(0,1.3fr)_repeat(4,minmax(0,1fr))]">
          <div className="col-span-2 max-w-xs lg:col-span-1">
            <Link
              href="/"
              aria-label="E-Dome, accueil"
              className="inline-flex min-h-11 items-center gap-2.5 rounded-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--leman-bright)]"
            >
              <span className="rounded-[7px] ring-1 ring-white/15">
                <BrandMark size={26} />
              </span>
              <span className="text-[16px] font-semibold tracking-[-0.02em]">E-Dome</span>
            </Link>
            <p className="mt-4 text-[14px] leading-relaxed text-[var(--mist)]">
              Le réseau immobilier de l&apos;apport d&apos;affaires. Neuchâtel d&apos;abord, puis toute la Suisse romande.
            </p>
          </div>
          <nav aria-label="Pied de page" className="contents">
            {COLUMNS.map((c) => (
              <div key={c.title} className="min-w-0">
                <h2 className="text-[13px] font-medium text-white">{c.title}</h2>
                <ul className="mt-3 space-y-0.5">
                  {c.links.map(([href, label]) => (
                    <li key={href}>
                      <Link
                        href={href}
                        className="inline-flex min-h-11 items-center rounded-md text-[14px] text-[var(--mist)] transition-colors duration-150 hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--leman-bright)] md:min-h-9"
                      >
                        {label}
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </nav>
        </div>
        <div className="mt-12 flex flex-col gap-2 border-t border-white/[0.08] pt-6 text-[13px] text-[var(--mist)] sm:flex-row sm:items-center sm:justify-between">
          <p>© E-Dome · Suisse romande</p>
          <p>Publication gratuite · 12&nbsp;% seulement si une commission est due</p>
        </div>
      </div>
    </footer>
  );
}
