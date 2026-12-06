"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { ChevronsUpDown, User, Building2, Settings, ShieldCheck, HelpCircle, Sparkles, LogOut, FileText, Wallet, LayoutDashboard, Heart, Download, Send, MessageSquare, Receipt, Trophy } from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { initialsAvatar } from "@/lib/current-user-profile";
import { AI_OPEN_EVENT } from "@/lib/nav";
import { IosInstallHelp, useInstallPrompt } from "@/components/pwa-install";
import type { SessionUser } from "@/lib/session-user";
import { cn } from "@/lib/utils";

/* ── Le menu du compte (REBUILD.md §3.2) ─────────────────────────────────────

   Tout ce qui concerne SOI vit ici, pas dans la navigation : profil, favoris,
   réglages, aide, copilote, déconnexion. Le déclencheur montre l'identité
   réelle (nom + e-mail), comme dans Linear, Vercel ou Notion.
   `alertCount` : nouveaux biens des alertes (migration 015), RÉEL ou 0 ;
   sur mobile, un point sur l'avatar le signale. « Installer l'application »
   n'apparaît que si le navigateur le permet (ou sur iPhone, avec l'aide). */

export function avatarOf(u: SessionUser): string {
  return u.avatar || initialsAvatar(u.firstName, u.lastName);
}

export function displayName(u: SessionUser): string {
  return `${u.firstName} ${u.lastName}`.trim() || u.email || "Mon compte";
}

export function AccountMenu({
  user,
  variant = "sidebar",
  alertCount = 0,
}: {
  user: SessionUser;
  /** `sidebar` : bloc complet (nom + e-mail) · `compact` : avatar seul (mobile). */
  variant?: "sidebar" | "compact";
  alertCount?: number;
}) {
  const router = useRouter();
  const { mode: installMode, install } = useInstallPrompt();
  const [iosHelp, setIosHelp] = useState(false);

  const signOut = async () => {
    /* Chargé au moment de sortir : 55 Ko inutiles sur toutes les pages. */
    const supabase = isSupabaseConfigured() ? (await import("@/lib/supabase/client")).createClient() : null;
    await supabase?.auth.signOut();
    router.push("/");
    router.refresh();
  };

  return (
    <>
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        {variant === "sidebar" ? (
          <button
            type="button"
            className="flex w-full items-center gap-2.5 rounded-lg p-2 text-left hover:bg-ink/[0.045] data-[state=open]:bg-card data-[state=open]:shadow-xs"
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={avatarOf(user)} alt="" className="h-8 w-8 shrink-0 rounded-full object-cover ring-1 ring-ink/[0.08]" />
            <span className="min-w-0 flex-1">
              <span className="block truncate text-[13px] font-medium leading-tight">{displayName(user)}</span>
              <span className="block truncate text-[12px] text-muted-foreground">{user.email}</span>
            </span>
            <ChevronsUpDown className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />
          </button>
        ) : (
          <button
            type="button"
            aria-label={`Compte de ${displayName(user)}${alertCount > 0 ? `, ${alertCount} nouveau${alertCount > 1 ? "x" : ""} bien${alertCount > 1 ? "s" : ""} dans vos alertes` : ""}`}
            className="relative flex h-11 w-11 items-center justify-center rounded-full outline-offset-2"
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={avatarOf(user)} alt="" className="h-8 w-8 rounded-full object-cover ring-1 ring-ink/[0.08]" />
            {alertCount > 0 && <span aria-hidden className="absolute right-1.5 top-1.5 h-2.5 w-2.5 rounded-full border-2 border-card bg-leman" />}
          </button>
        )}
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align={variant === "sidebar" ? "start" : "end"}
        side={variant === "sidebar" ? "top" : "bottom"}
        className="w-60"
      >
        <DropdownMenuLabel className="font-normal">
          <span className="block truncate text-[13px] font-medium">{displayName(user)}</span>
          <span className="block truncate text-[12px] text-muted-foreground">{user.email}</span>
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        <MenuLink href="/tableau-de-bord" icon={LayoutDashboard}>Tableau de bord</MenuLink>
        <MenuLink href="/favoris" icon={Heart}>
          <span className="flex-1">Favoris et alertes</span>
          {alertCount > 0 && (
            <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-leman px-1.5 text-[12px] font-semibold tabular-nums text-white">
              {alertCount > 99 ? "99+" : alertCount}
              <span className="sr-only"> nouveaux biens</span>
            </span>
          )}
        </MenuLink>
        <MenuLink href="/mes-demandes" icon={Send}>Mes demandes envoyées</MenuLink>
        <MenuLink href="/dossier" icon={FileText}>Dossier de location</MenuLink>
        <MenuLink href="/profil" icon={User}>Mon profil public</MenuLink>
        <MenuLink href="/mes-biens" icon={Building2}>Mes biens et commissions</MenuLink>
        <MenuLink href="/messages" icon={MessageSquare}>Messages</MenuLink>
        <MenuLink href="/reglements" icon={Wallet}>Règlements</MenuLink>
        <MenuLink href="/factures" icon={Receipt}>Factures</MenuLink>
        <MenuLink href="/classement" icon={Trophy}>Classement</MenuLink>
        {/* Espace agence : hors du menu au lancement (docs/DECOUVERTE-FONCTIONS.md) ; /agence reste ouvert. */}
        <MenuLink href="/parametres" icon={Settings}>Réglages du compte</MenuLink>
        {user.isAdmin && <MenuLink href="/admin" icon={ShieldCheck}>Équipe E-Dome</MenuLink>}
        <DropdownMenuSeparator />
        <DropdownMenuItem onSelect={() => window.dispatchEvent(new CustomEvent(AI_OPEN_EVENT))}>
          <Sparkles className="h-4 w-4" aria-hidden /> Copilote IA
        </DropdownMenuItem>
        <MenuLink href="/aide" icon={HelpCircle}>Aide</MenuLink>
        {installMode && (
          <DropdownMenuItem onSelect={() => (installMode === "prompt" ? void install() : setIosHelp(true))}>
            <Download className="h-4 w-4" aria-hidden /> Installer l&apos;application
          </DropdownMenuItem>
        )}
        <DropdownMenuSeparator />
        <DropdownMenuItem onSelect={() => void signOut()} className="text-muted-foreground">
          <LogOut className="h-4 w-4" aria-hidden /> Se déconnecter
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
    <IosInstallHelp open={iosHelp} onOpenChange={setIosHelp} />
    </>
  );
}

function MenuLink({
  href,
  icon: Icon,
  children,
  className,
}: {
  href: string;
  icon: React.ComponentType<{ className?: string }>;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <DropdownMenuItem asChild>
      <Link href={href} className={cn("cursor-pointer", className)}>
        <Icon className="h-4 w-4" aria-hidden />
        {children}
      </Link>
    </DropdownMenuItem>
  );
}
