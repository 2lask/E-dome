"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Plus, Search, UserRound } from "lucide-react";
import { navFor, isNavActive, COMMAND_OPEN_EVENT, type NavEntry } from "@/lib/nav";
import type { SessionUser } from "@/lib/session-user";
import { Brand } from "@/components/layout/brand";
import { AccountMenu } from "@/components/layout/account-menu";
import { cn } from "@/lib/utils";

/* ── Mobile : barre du haut + barre d'onglets (REBUILD.md §3.2) ──────────────

   Haut : la marque, la recherche (menu de commande), le compte — ou
   « Connexion » pour un visiteur.
   Bas : cinq onglets, « Publier » au centre. Membre : Accueil · Explorer ·
   Publier · Demandes · Gagner. Visiteur : Accueil · Explorer · Publier ·
   Gagner · Compte. « Mes biens » est sur l'accueil et dans le menu ⌘K.

   v3 : les deux barres FLOTTENT au-dessus du contenu — verre `.glass-bar`
   (papier à 78 % + flou), filet fin plutôt qu'une bordure dure. Le contenu
   reste lisible même sans flou (repli presque opaque, globals.css). */

export function MobileTopBar({ user, alertCount = 0 }: { user: SessionUser | null; alertCount?: number }) {
  return (
    <header
      className="glass-bar hairline-b sticky top-0 z-30 flex h-14 items-center gap-2 px-4 md:hidden"
      style={{ paddingTop: "env(safe-area-inset-top)" }}
    >
      <Brand />
      <div className="ml-auto flex items-center gap-1.5">
        <button
          type="button"
          aria-label="Rechercher"
          onClick={() => window.dispatchEvent(new CustomEvent(COMMAND_OPEN_EVENT))}
          className="flex h-11 w-11 items-center justify-center rounded-lg text-secondary-text hover:bg-ink/[0.05] active:bg-ink/[0.08]"
        >
          <Search className="h-[18px] w-[18px]" aria-hidden />
        </button>
        {user ? (
          <AccountMenu user={user} variant="compact" alertCount={alertCount} />
        ) : (
          <Link
            href="/auth/connexion"
            className="flex h-11 items-center rounded-lg px-3 text-[14px] font-medium text-leman active:bg-ink/[0.05]"
          >
            Connexion
          </Link>
        )}
      </div>
    </header>
  );
}

export function MobileTabBar({
  user,
  counts = {},
}: {
  user: SessionUser | null;
  counts?: Partial<Record<NavEntry["key"], number>>;
}) {
  const pathname = usePathname();
  /* Cinq onglets au plus : « Mes biens » et « Recherches » passent par l'accueil,
     l'Explorer et le menu de recherche ; « Classement » par la page Gagner et
     l'accueil du membre. */
  const nav = navFor(!!user).filter((e) => e.key !== "mes-biens" && e.key !== "tableau" && e.key !== "messages" && e.key !== "favoris" && e.key !== "classement");
  /* Les deux premiers onglets, Publier au centre, puis le reste. */
  const left = nav.slice(0, 2);
  const right = nav.slice(2);

  return (
    <nav
      aria-label="Navigation mobile"
      className="glass-bar hairline-t fixed inset-x-0 bottom-0 z-40 flex items-stretch md:hidden"
      style={{ height: "calc(62px + env(safe-area-inset-bottom))", paddingBottom: "env(safe-area-inset-bottom)" }}
    >
      {left.map((e) => (
        <Tab key={e.key} entry={e} active={isNavActive(e, pathname)} count={counts[e.key]} />
      ))}

      <Link
        href="/publier"
        aria-label="Publier un bien"
        aria-current={pathname.startsWith("/publier") ? "page" : undefined}
        className="flex flex-1 flex-col items-center justify-center gap-1"
      >
        <span className="btn-depth flex h-8 w-11 items-center justify-center rounded-[10px] bg-primary text-primary-foreground">
          <Plus className="h-5 w-5" aria-hidden />
        </span>
        <span className="text-[12px] font-medium text-muted-foreground">Publier</span>
      </Link>

      {right.map((e) => (
        <Tab key={e.key} entry={e} active={isNavActive(e, pathname)} count={counts[e.key]} />
      ))}

      {!user && (
        <Link
          href="/auth/connexion"
          aria-current={pathname.startsWith("/auth") ? "page" : undefined}
          className={cn(
            "flex flex-1 flex-col items-center justify-center gap-1",
            pathname.startsWith("/auth") ? "text-foreground" : "text-muted-foreground",
          )}
        >
          <UserRound className="h-5 w-5" aria-hidden />
          <span className="text-[12px] font-medium">Compte</span>
        </Link>
      )}
    </nav>
  );
}

function Tab({ entry, active, count }: { entry: NavEntry; active: boolean; count?: number }) {
  const Icon = entry.icon;
  return (
    <Link
      href={entry.href}
      aria-current={active ? "page" : undefined}
      aria-label={count ? `${entry.label}, ${count} en attente` : entry.label}
      className={cn(
        "relative flex flex-1 flex-col items-center justify-center gap-1 transition-colors active:opacity-70",
        active ? "text-foreground" : "text-muted-foreground",
      )}
    >
      <Icon className={cn("h-5 w-5", active && "text-leman")} aria-hidden />
      <span className={cn("text-[12px] leading-none", active ? "font-semibold" : "font-medium")}>{entry.label}</span>
      {count ? (
        <span
          aria-hidden
          className="absolute right-[calc(50%-18px)] top-1 inline-flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-leman px-1 text-[11px] font-semibold text-white"
        >
          {count > 9 ? "9+" : count}
        </span>
      ) : null}
    </Link>
  );
}
