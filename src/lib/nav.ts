import { Home, Compass, Inbox, Building2, Coins, Heart, LayoutDashboard, MessageSquare, Trophy, type LucideIcon } from "lucide-react";

/* ── La navigation d'E-Dome — source unique (REBUILD.md §3.2) ────────────────

   Six entrées. Chacune correspond à un moment du moteur de récompenses :
   l'offre (Explorer, Mes biens), la demande (Recherches), la décision
   (Demandes), le gain (Gagner). La barre latérale, la barre mobile et le menu de
   commande lisent TOUS cette liste : une entrée ajoutée ici apparaît partout,
   une entrée retirée disparaît partout.

   `memberOnly` : réservé à un compte connecté (un visiteur n'a ni demandes ni
   biens). Les routes correspondantes sont aussi fermées par le proxy.

   « Favoris » (favoris et alertes de recherche, migration 015) : barre
   latérale et menu ⌘K seulement ; sur mobile, il passe par le menu du compte
   pour ne pas surcharger la barre d'onglets. Sa pastille compte les nouveaux
   biens des alertes. */

export interface NavEntry {
  key: "accueil" | "explorer" | "tableau" | "demandes" | "messages" | "mes-biens" | "favoris" | "gagner" | "classement";
  label: string;
  href: string;
  icon: LucideIcon;
  /** Préfixes de chemin qui allument l'entrée. */
  match: string[];
  memberOnly?: boolean;
  /** Une ligne, affichée dans le menu de commande. */
  description: string;
}

export const NAV: NavEntry[] = [
  {
    key: "accueil",
    label: "Accueil",
    href: "/",
    icon: Home,
    match: ["/"],
    description: "Ce qui demande votre attention",
  },
  {
    key: "explorer",
    label: "Explorer",
    href: "/explorer",
    icon: Compass,
    match: ["/explorer", "/recherche"],
    description: "Les biens à vendre et à louer",
  },
  {
    key: "tableau",
    label: "Tableau de bord",
    href: "/tableau-de-bord",
    icon: LayoutDashboard,
    match: ["/tableau-de-bord"],
    memberOnly: true,
    description: "Vues, leads, ventes et commissions, en direct",
  },
  {
    key: "demandes",
    label: "Demandes",
    href: "/demandes",
    icon: Inbox,
    match: ["/demandes"],
    memberOnly: true,
    description: "Contacts, visites et mises en relation",
  },
  {
    key: "messages",
    label: "Messages",
    href: "/messages",
    icon: MessageSquare,
    match: ["/messages"],
    memberOnly: true,
    description: "Vos échanges entre vendeurs et apporteurs",
  },
  {
    key: "mes-biens",
    label: "Mes biens",
    href: "/mes-biens",
    icon: Building2,
    match: ["/mes-biens", "/publier"],
    memberOnly: true,
    description: "Vos annonces, leur qualité, leurs primes",
  },
  {
    key: "favoris",
    label: "Favoris",
    href: "/favoris",
    icon: Heart,
    match: ["/favoris", "/alertes"],
    memberOnly: true,
    description: "Biens enregistrés et alertes de recherche",
  },
  {
    key: "gagner",
    label: "Gagner",
    href: "/apporteurs",
    icon: Coins,
    match: ["/apporteurs"],
    description: "Recommandez le bon contact, touchez une prime",
  },
  {
    key: "classement",
    label: "Classement",
    href: "/classement",
    icon: Trophy,
    match: ["/classement"],
    description: "La Part du réseau : 20 % d'E-Dome versés chaque mois au classement",
  },
];

/** Les entrées visibles pour un membre ou un visiteur. */
export function navFor(member: boolean): NavEntry[] {
  return NAV.filter((e) => member || !e.memberOnly);
}

/** L'entrée est-elle active pour ce chemin ? (`/` ne s'allume que sur `/`.) */
export function isNavActive(entry: NavEntry, pathname: string): boolean {
  if (entry.href === "/") return pathname === "/";
  return entry.match.some((p) => pathname === p || pathname.startsWith(`${p}/`));
}

/** Ouvre le menu de commande depuis n'importe où. */
export const COMMAND_OPEN_EVENT = "edome:command-open";
/** Ouvre le copilote IA (écouté par `AiAssistant`). */
export const AI_OPEN_EVENT = "edome:ai-open";
