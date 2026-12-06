"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";

const LINKS = [
  ["/admin", "Vue d'ensemble"],
  ["/admin/confiance", "Annonces"],
  ["/admin/factures", "Factures"],
  ["/admin/part-du-reseau", "Part du réseau"],
  ["/admin/demenagement", "Déménagement"],
  ["/admin/traction", "Chiffres"],
  ["/admin/emails", "E-mails"],
] as const;

export function AdminNav() {
  const path = usePathname();
  return (
    <nav aria-label="Équipe E-Dome" className="mx-auto mb-8 w-full max-w-6xl border-b">
      {/* Sur téléphone, les onglets passent à la ligne : rien n'est caché. */}
      <ul className="-mb-px flex flex-wrap gap-x-5">
        {LINKS.map(([href, label]) => (
          <li key={href}>
            <Link
              href={href}
              aria-current={path === href ? "page" : undefined}
              className={cn(
                "inline-flex min-h-11 items-center border-b-2 text-[14px] transition-colors duration-150",
                path === href ? "border-foreground font-medium text-foreground" : "border-transparent text-muted-foreground hover:text-foreground",
              )}
            >
              {label}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
