"use client";

import React, { useState, useEffect, useRef } from "react";
import Link from "next/link";
import {
  Award, BadgeCheck, MapPin, Camera, Mail, Share2, MoreHorizontal,
  Settings, HelpCircle, Flag, Copy as CopyIcon, Pencil,
} from "lucide-react";
import { roleLabel } from "@/lib/model/role-labels";
import { formatVolumeChf } from "@/lib/utils";
import { formatCount } from "@/lib/utils";
import { useToast } from "@/components/ui/toast";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import type { Profile } from "@/lib/profile-types";
import type { OpenEditor } from "./editor-types";

/* En-tête de profil (bannière + avatar + identité + actions).
   isOwn : bannière/avatar/intro éditables + menu Paramètres.
   Visiteur : Suivre / Message / Partager + menu Signaler/Bloquer. */
export function ProfileHeader({
  profile,
  isOwn,
  open,
  transactionVolume,
  isFollowing = false,
  onToggleFollow,
  onMessage,
  editable = true,
}: {
  profile: Profile;
  isOwn: boolean;
  open: OpenEditor;
  /** Faux pour la fiche d'une personne incarnée autre que Léo (chantier P3) :
      c'est la sienne, mais elle n'est pas modifiable ici. */
  editable?: boolean;
  /** Volume de transactions d'un agent / d'une agence (D16.1). */
  transactionVolume?: { year: number; amountChf: number };
  isFollowing?: boolean;
  onToggleFollow?: () => void;
  onMessage?: () => void;
}) {
  const { addToast } = useToast();
  const [moreOpen, setMoreOpen] = useState(false);
  const moreRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!moreOpen) return;
    const handler = (e: MouseEvent) => {
      if (moreRef.current && !moreRef.current.contains(e.target as Node)) setMoreOpen(false);
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, [moreOpen]);

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      addToast("Lien du profil copié", "success");
    } catch {
      addToast("Impossible de copier le lien", "error");
    }
  };

  const share = async () => {
    const url = typeof window !== "undefined" ? window.location.href : "";
    const title = `${profile.firstName} ${profile.lastName} — E-Dome`;
    try {
      if (typeof navigator !== "undefined" && "share" in navigator) {
        await navigator.share({ title, url });
        return;
      }
    } catch { /* annulé */ }
    copyLink();
  };

  const showStats = isOwn || profile.visibility.showStats;

  return (
    <div className="overflow-hidden rounded-xl border bg-card">
      {/* Bannière : la photo choisie, sinon un aplat neutre (aucun dégradé). */}
      <div className="relative h-32 bg-subtle md:h-44">
        {profile.banner && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={profile.banner} alt="" className="h-full w-full object-cover" />
        )}
        {isOwn && editable && (
          <button
            type="button"
            onClick={() => open({ type: "banner" })}
            aria-label="Modifier la couverture"
            className="glass-chip absolute right-3 top-3 inline-flex h-11 w-11 items-center justify-center rounded-lg text-white transition-opacity hover:opacity-90 md:h-9 md:w-9"
          >
            <Camera className="h-4 w-4" aria-hidden />
          </button>
        )}
      </div>

      {/* Corps */}
      <div className="px-5 pb-5 sm:px-6 sm:pb-6">
        <div className="-mt-10 flex flex-col gap-4 md:-mt-12 md:flex-row md:items-end">
          {/* Avatar */}
          <div className="relative w-fit shrink-0">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={profile.avatar}
              alt=""
              className="h-20 w-20 rounded-full border-4 border-card bg-card object-cover md:h-24 md:w-24"
            />
            {isOwn && editable && (
              <button
                type="button"
                onClick={() => open({ type: "avatar" })}
                aria-label="Modifier la photo"
                className="absolute -bottom-1 -right-1 inline-flex h-9 w-9 items-center justify-center rounded-full border bg-card text-foreground transition-colors hover:bg-subtle"
              >
                <Camera className="h-4 w-4" aria-hidden />
              </button>
            )}
          </div>

          {/* Actions */}
          <div ref={moreRef} className="relative flex w-full flex-wrap gap-2 md:ml-auto md:w-auto md:pb-1">
            {isOwn ? (
              editable && (
                <Button variant="outline" onClick={() => open({ type: "intro" })} className="flex-1 md:flex-none">
                  <Pencil className="h-4 w-4" aria-hidden /> Modifier
                </Button>
              )
            ) : (
              <>
                <Button variant={isFollowing ? "outline" : "default"} onClick={onToggleFollow} className="flex-1 md:flex-none">
                  {isFollowing ? "Suivi" : "Suivre"}
                </Button>
                <Button variant="outline" onClick={onMessage} className="flex-1 md:flex-none">
                  <Mail className="h-4 w-4" aria-hidden /> Message
                </Button>
                <Button variant="outline" size="icon" onClick={share} aria-label="Partager">
                  <Share2 className="h-4 w-4" aria-hidden />
                </Button>
              </>
            )}

            <Button
              variant="outline"
              size="icon"
              onClick={() => setMoreOpen((v) => !v)}
              aria-label="Plus d'options"
              aria-haspopup="menu"
              aria-expanded={moreOpen}
              className={moreOpen ? "bg-subtle" : undefined}
            >
              <MoreHorizontal className="h-4 w-4" aria-hidden />
            </Button>

            {moreOpen && (
              <div
                role="menu"
                className="absolute right-0 top-full z-30 mt-2 w-56 rounded-xl border bg-card py-1.5 shadow-overlay"
              >
                {isOwn ? (
                  <>
                    <MenuLink href="/parametres" icon={Settings} label="Réglages" onClick={() => setMoreOpen(false)} />
                    <MenuLink href="/aide" icon={HelpCircle} label="Aide" onClick={() => setMoreOpen(false)} />
                    <MenuButton icon={CopyIcon} label="Copier le lien" onClick={() => { copyLink(); setMoreOpen(false); }} />
                  </>
                ) : (
                  <>
                    <MenuButton icon={CopyIcon} label="Copier le lien" onClick={() => { copyLink(); setMoreOpen(false); }} />
                    <MenuLink href="/contact" icon={Flag} label="Signaler ce profil" onClick={() => setMoreOpen(false)} />
                  </>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Identité */}
        <div className="mt-4">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <h1 className="text-[24px] font-semibold leading-[1.2] tracking-[-0.02em] md:text-[28px]">
              {profile.firstName} {profile.lastName}
            </h1>
            {profile.meta.verified && (
              <BadgeCheck className="h-5 w-5 text-leman" aria-label="Identité vérifiée" />
            )}
            {profile.meta.membreFondateur && (
              <Badge variant="secondary"><Award className="h-3.5 w-3.5" aria-hidden /> Membre fondateur</Badge>
            )}
          </div>

          {profile.headline && (
            <p className="mt-1 text-[15px] text-secondary-text md:text-sm">{profile.headline}</p>
          )}

          {(profile.location.city || profile.location.country) && (
            <p className="mt-1 flex items-center gap-1.5 text-[13px] text-muted-foreground">
              <MapPin className="h-3.5 w-3.5" aria-hidden />
              {[profile.location.city, profile.location.country].filter(Boolean).join(", ")}
            </p>
          )}

          {/* Rôles */}
          {profile.roles.length > 0 && (
            <div className="mt-3 flex flex-wrap items-center gap-1.5">
              {profile.roles.map((r, i) => (
                <Badge key={r} variant={i === 0 ? "leman" : "default"}>
                  {roleLabel(r, profile.trades)}
                </Badge>
              ))}
            </div>
          )}

          {/* Stats */}
          {showStats && (
            <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2 border-t pt-4">
              <Stat value={formatCount(profile.stats.followers)} label="abonnés" />
              <Stat value={formatCount(profile.stats.following)} label="suivis" />
              {/* Une note ne s'affiche que si la personne a reçu des avis —
                  sinon « Nouveau », jamais « 0 (0 avis) ». */}
              <div className="flex items-center gap-1.5 text-[13px] text-secondary-text">
                {profile.stats.reviewsCount > 0 ? (
                  <>
                    <span className="font-semibold tabular-nums text-foreground">{profile.stats.rating}</span>
                    <span>({profile.stats.reviewsCount} avis)</span>
                  </>
                ) : (
                  <Badge variant="secondary">Nouveau membre</Badge>
                )}
              </div>
            </div>
          )}

          {/* Volume de transactions (D16.1) — un VOLUME, jamais un revenu. */}
          {showStats && transactionVolume && (
            <div
              className="mt-3 inline-flex flex-col rounded-lg bg-subtle px-3 py-2"
              title="Somme des biens vendus par son intermédiaire — pas un revenu."
            >
              <span className="text-[13px] text-secondary-text">
                <span className="font-semibold tabular-nums text-foreground">
                  {formatVolumeChf(transactionVolume.amountChf)}
                </span>{" "}
                · Volume de transactions {transactionVolume.year}
              </span>
              <span className="text-[12px] text-muted-foreground">
                Somme des biens vendus par son intermédiaire — pas un revenu.
              </span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function Stat({ value, label }: { value: string; label: string }) {
  return (
    <div className="text-[13px] text-secondary-text">
      <span className="font-semibold tabular-nums text-foreground">{value}</span> {label}
    </div>
  );
}

const MENU_ITEM = "flex min-h-11 w-full items-center gap-3 px-4 py-2 text-left text-sm text-foreground transition-colors hover:bg-subtle md:min-h-10";

function MenuLink({
  href, icon: Icon, label, onClick,
}: {
  href: string; icon: React.ComponentType<{ className?: string }>; label: string; onClick: () => void;
}) {
  return (
    <Link href={href} onClick={onClick} role="menuitem" className={MENU_ITEM}>
      <Icon className="h-4 w-4 text-muted-foreground" aria-hidden />
      {label}
    </Link>
  );
}

function MenuButton({
  icon: Icon, label, onClick,
}: {
  icon: React.ComponentType<{ className?: string }>; label: string; onClick: () => void;
}) {
  return (
    <button type="button" onClick={onClick} role="menuitem" className={MENU_ITEM}>
      <Icon className="h-4 w-4 text-muted-foreground" aria-hidden />
      {label}
    </button>
  );
}
