"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Plus, Search } from "lucide-react";
import { navFor, isNavActive, COMMAND_OPEN_EVENT, type NavEntry } from "@/lib/nav";
import type { SessionUser } from "@/lib/session-user";
import { Brand } from "@/components/layout/brand";
import { AccountMenu } from "@/components/layout/account-menu";
import { cn } from "@/lib/utils";

/* ── Barre latérale (REBUILD.md §3.2–3.3) ────────────────────────────────────

   Membre  : marque · recherche ⌘K · « Publier un bien » · 5 entrées · compte.
   Visiteur : marque · recherche · 3 entrées · invitation à créer un compte.
   Jamais de compte fictif : un visiteur voit qu'il est visiteur.

   Les compteurs (`counts`) sont RÉELS ou absents — jamais inventés.

   v3 (Linear) : la barre est un ton sous le papier (`.sidebar-surface`),
   l'entrée active se détache en surface blanche (`.nav-active`), la
   recherche ressemble à un champ posé, ⌘K en touche clavier. */

export const SIDEBAR_WIDTH = 240;

export function AppSidebar({
  user,
  counts = {},
}: {
  user: SessionUser | null;
  counts?: Partial<Record<NavEntry["key"], number>>;
}) {
  const pathname = usePathname();
  const entries = navFor(!!user);

  return (
    <aside
      className="sidebar-surface fixed inset-y-0 left-0 z-30 hidden flex-col border-r md:flex"
      style={{ width: SIDEBAR_WIDTH }}
      aria-label="Navigation principale"
    >
      <div className="flex h-16 shrink-0 items-center px-4 pt-1">
        <Brand />
      </div>

      <div className="px-3">
        <button
          type="button"
          onClick={() => window.dispatchEvent(new CustomEvent(COMMAND_OPEN_EVENT))}
          className="flex h-9 w-full items-center gap-2 rounded-lg border bg-card px-2.5 text-[13px] text-muted-foreground shadow-xs hover:border-border-strong hover:text-foreground"
        >
          <Search className="h-4 w-4" aria-hidden />
          <span className="flex-1 text-left">Rechercher…</span>
          <kbd className="kbd">⌘K</kbd>
        </button>
      </div>

      <nav className="mt-5 flex-1 overflow-y-auto px-3" aria-label="Sections">
        <ul className="space-y-0.5">
          {entries.map((e) => (
            <li key={e.key}>
              <SidebarLink entry={e} active={isNavActive(e, pathname)} count={counts[e.key]} />
            </li>
          ))}
        </ul>

        <Link
          href="/publier"
          className="btn-press btn-depth mt-5 flex h-9 w-full items-center justify-center gap-2 rounded-lg bg-primary text-[13px] font-medium text-primary-foreground hover:bg-leman-hover"
        >
          <Plus className="h-4 w-4" aria-hidden />
          Publier un bien
        </Link>
        <p className="mt-2 px-1 text-center text-[12px] text-muted-foreground">Gratuit · sans commission d&apos;agence</p>
      </nav>

      <div className="shrink-0 border-t border-ink/[0.07] p-3">
        {user ? (
          <AccountMenu user={user} alertCount={counts.favoris ?? 0} />
        ) : (
          <div className="rounded-xl border bg-card p-3.5 shadow-xs">
            <p className="text-[13.5px] font-semibold leading-snug tracking-[-0.01em] text-foreground">
              Votre réseau vaut de l&apos;argent.
            </p>
            <p className="mt-1 text-[12.5px] leading-snug text-muted-foreground">
              Créez un compte pour publier gratuitement et toucher des commissions.
            </p>
            <div className="mt-3 grid gap-1.5">
              <Link
                href="/auth/inscription"
                className="btn-press btn-depth flex h-9 items-center justify-center rounded-lg bg-primary text-[13px] font-medium text-primary-foreground hover:bg-leman-hover"
              >
                Créer un compte
              </Link>
              <Link
                href="/auth/connexion"
                className="btn-press flex h-9 items-center justify-center rounded-lg border border-border-strong bg-card text-[13px] font-medium text-foreground hover:bg-paper"
              >
                Se connecter
              </Link>
            </div>
          </div>
        )}
      </div>
    </aside>
  );
}

function SidebarLink({ entry, active, count }: { entry: NavEntry; active: boolean; count?: number }) {
  const Icon = entry.icon;
  return (
    <Link
      href={entry.href}
      aria-current={active ? "page" : undefined}
      className={cn(
        "group flex h-9 items-center gap-2.5 rounded-lg px-2.5 text-[13.5px] tracking-[-0.006em]",
        active
          ? "nav-active font-medium text-foreground"
          : "text-secondary-text hover:bg-ink/[0.045] hover:text-foreground",
      )}
    >
      <Icon
        className={cn("h-[17px] w-[17px] shrink-0", active ? "text-leman" : "text-muted-foreground group-hover:text-foreground")}
        aria-hidden
      />
      <span className="flex-1 truncate">{entry.label}</span>
      {count ? (
        <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-leman px-1.5 text-[11.5px] font-semibold tabular-nums text-white">
          {count > 99 ? "99+" : count}
        </span>
      ) : null}
    </Link>
  );
}
