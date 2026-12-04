"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  Building2, GraduationCap, Video, Briefcase, Star, Newspaper,
  Plus, ArrowRight, UserRound, Store,
} from "lucide-react";
import { useApp } from "@/lib/context";
import { PostsGrid } from "@/components/feed/posts-grid";
import type { SocialPost } from "@/lib/types";
import { cn } from "@/lib/utils";
import { Cover } from "@/components/ui/cover";

/* Vitrine du profil — 3 grands onglets (façon Instagram) :
   1. Parcours     : sections CV (fournies en prop).
   2. Publications : ce que la personne poste (feed + profil).
   3. Vitrine      : tout ce qui est proposé, regroupé sur UNE page avec un
                     sous-menu pour passer de biens → formations → services →
                     avis (les pôles parqués ne sont pas exposés au lancement).
   Chaque sous-section garde compteur, « Voir tout » et action de création. */

// ─── Types (données de vitrine) ───────────────────────────────────────────

export interface ProfileBien { id: string; title: string; cover: string; price: number; currency: string; unit: string; location: string }
export interface ProfileProduit { id: string; title: string; cover: string; price: number; currency: string; stock: number }
export interface ProfileFormation { id: string; title: string; cover: string; price: number; currency: string; students: number; rating: number }
export interface ProfileLive { id: string; title: string; cover: string; status: "scheduled" | "replay"; scheduledAt?: string; expectedViewers?: number; replayViews?: number }
export interface ProfileService { id: string; title: string; cover: string; price: number; currency: string; unit: string }
export interface ProfileAvis {
  id: string;
  author: string;
  /** Auteur à l'annuaire : son nom ouvre sa fiche, son visage vient de l'annuaire. */
  authorId?: string;
  authorAvatar?: string;
  /** Ce sur quoi porte l'avis (« Séjour · … », « Formation · … »). */
  about?: string;
  rating: number;
  text: string;
  date: string;
  /** Réponse publique de la personne évaluée. */
  reply?: { author: string; text: string; date: string };
}

export interface ProfileData {
  posts: SocialPost[];
  biens: ProfileBien[];
  produits: ProfileProduit[];
  formations: ProfileFormation[];
  lives: ProfileLive[];
  services: ProfileService[];
  avis: ProfileAvis[];
  ratingBreakdown: { stars: number; count: number }[];
}

type TopTab = "parcours" | "publications" | "vitrine";
type SubTab = "biens" | "formations" | "produits" | "services" | "lives" | "avis";
type LinkKey = "publications" | SubTab;

/* Sous-onglets de la Vitrine, dans l'ordre. V1 « E-Dome Pro » (STRATEGIE.md /
   PLAN-V1.md) : la vitrine n'expose plus les pôles parqués (Recommandés/boutique
   et Lives). Les données restent dans le type et les renderers vivent toujours ;
   ils ne sont simplement plus présentés sur la vitrine au lancement. */
const SUB_TABS: { key: SubTab; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { key: "biens", label: "Biens", icon: Building2 },
  { key: "formations", label: "Formations", icon: GraduationCap },
  { key: "services", label: "Services", icon: Briefcase },
  { key: "avis", label: "Avis", icon: Star },
];

// Liens « Voir tout » (page globale) + action de création (owner) + état vide.
/* Les pôles parqués (feed, formations, services, boutique, lives) n'ont plus
   de page : aucun lien n'y mène, l'onglet n'affiche que ce qui existe. */
const TAB_LINKS: Record<LinkKey, { seeAll?: string; add?: { href: string; label: string }; empty: string }> = {
  publications: { empty: "Aucune publication" },
  biens: { seeAll: "/explorer", add: { href: "/publier", label: "Publier un bien" }, empty: "Aucun bien publié" },
  produits: { empty: "Aucun produit recommandé" },
  formations: { empty: "Aucune formation" },
  lives: { empty: "Aucun live programmé" },
  services: { empty: "Aucun service" },
  avis: { empty: "Aucun avis" },
};

/* Image de carte : la vraie photo, ou le placeholder dessiné quand `src` est
   vide (un bien sans photo n'affiche jamais d'image de banque d'images). */
function CardImage({ src, alt = "", aspect = "4/3" }: { src: string; alt?: string; aspect?: string }) {
  return (
    <div style={{ aspectRatio: aspect }}>
      <Cover src={src} alt={alt} className="h-full w-full" />
    </div>
  );
}

function Card({ children, href }: { children: React.ReactNode; href?: string }) {
  const cls = "block overflow-hidden rounded-xl border bg-card transition-colors duration-150 hover:border-border-strong";
  if (href) return <Link href={href} className={cls}>{children}</Link>;
  return <div className={cls}>{children}</div>;
}

function EmptyState({ label, isOwn, add }: { label: string; isOwn: boolean; add?: { href: string; label: string } }) {
  return (
    <div className="flex flex-col items-center gap-3 rounded-xl border border-dashed border-border-strong bg-card px-6 py-12 text-center">
      <p className="text-[15px] font-semibold">{label}</p>
      {isOwn && add && (
        <Link
          href={add.href}
          className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-border-strong bg-card px-3 text-sm font-medium transition-colors hover:bg-subtle max-md:h-11"
        >
          <Plus className="h-4 w-4" aria-hidden /> {add.label}
        </Link>
      )}
    </div>
  );
}

function Toolbar({ linkKey, isOwn }: { linkKey: LinkKey; isOwn: boolean }) {
  const meta = TAB_LINKS[linkKey];
  if (!meta.seeAll && !(isOwn && meta.add)) return null;
  return (
    <div className="mb-3 flex items-center justify-end gap-2">
      {isOwn && meta.add && (
        <Link
          href={meta.add.href}
          className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-border-strong bg-card px-3 text-sm font-medium transition-colors hover:bg-subtle max-md:h-11"
        >
          <Plus className="h-4 w-4" aria-hidden /> {meta.add.label}
        </Link>
      )}
      {meta.seeAll && (
        <Link
          href={meta.seeAll}
          className="inline-flex min-h-11 items-center gap-1 px-1 text-[13px] font-medium text-muted-foreground transition-colors hover:text-foreground md:min-h-9"
        >
          Voir tout <ArrowRight className="h-3.5 w-3.5" aria-hidden />
        </Link>
      )}
    </div>
  );
}

export function ProfileShowcase({
  data,
  rating,
  isOwn,
  parcours,
}: {
  data: ProfileData;
  rating: number;
  isOwn: boolean;
  parcours?: React.ReactNode;
}) {
  const { formatPrice } = useApp();
  const [top, setTop] = useState<TopTab>(parcours ? "parcours" : data.posts.length > 0 ? "publications" : "vitrine");
  const [sub, setSub] = useState<SubTab>("biens");
  const totalAvis = data.ratingBreakdown.reduce((s, r) => s + r.count, 0);

  const subCounts: Record<SubTab, number> = {
    biens: data.biens.length,
    formations: data.formations.length,
    produits: data.produits.length,
    services: data.services.length,
    lives: data.lives.length,
    avis: data.avis.length,
  };
  const vitrineTotal = data.biens.length + data.formations.length + data.services.length;
  /* Biens et avis toujours ; formations et services seulement s'il y en a. */
  const subTabs = SUB_TABS.filter((s) => s.key === "biens" || s.key === "avis" || subCounts[s.key] > 0);

  const topTabs: { key: TopTab; label: string; icon: React.ComponentType<{ className?: string }>; count?: number }[] = [
    ...(parcours ? [{ key: "parcours" as const, label: "Parcours", icon: UserRound }] : []),
    ...(data.posts.length > 0 ? [{ key: "publications" as const, label: "Publications", icon: Newspaper, count: data.posts.length }] : []),
    { key: "vitrine", label: "Vitrine", icon: Store, count: vitrineTotal },
  ];

  // ── Rendus par sous-section ──────────────────────────────────────────────
  const renderBiens = () =>
    data.biens.length === 0 ? <EmptyState label={TAB_LINKS.biens.empty} isOwn={isOwn} add={TAB_LINKS.biens.add} /> : (
      <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-4 lg:grid-cols-3">
        {data.biens.map((b) => (
          <li key={b.id}>
            <Card href={`/explorer/${b.id}`}>
              <CardImage src={b.cover} aspect="4/3" />
              <div className="p-4">
                <h3 className="line-clamp-1 text-sm font-semibold leading-tight">{b.title}</h3>
                <p className="mt-1 text-[12px] text-muted-foreground">{b.location}</p>
                <p className="mt-2 text-sm font-semibold tabular-nums">{formatPrice(b.price, b.currency as "CHF")}{b.unit}</p>
              </div>
            </Card>
          </li>
        ))}
      </ul>
    );

  const renderFormations = () =>
    data.formations.length === 0 ? <EmptyState label={TAB_LINKS.formations.empty} isOwn={isOwn} add={TAB_LINKS.formations.add} /> : (
      <ul className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {data.formations.map((f) => (
          <li key={f.id}>
            <Card href={`/formations/${f.id}`}>
              <CardImage src={f.cover} aspect="16/9" />
              <div className="p-4">
                <h3 className="text-sm font-semibold leading-tight">{f.title}</h3>
                <div className="mt-2 flex items-center gap-3 text-[12px] text-muted-foreground">
                  <span className="tabular-nums">{f.students} étudiants</span>
                  <span className="inline-flex items-center gap-1">
                    <Star className="h-3 w-3 fill-current text-foreground" aria-hidden />
                    <span className="tabular-nums">{f.rating}</span>
                  </span>
                </div>
                <p className="mt-2 text-sm font-semibold tabular-nums">{formatPrice(f.price, f.currency as "CHF")}</p>
              </div>
            </Card>
          </li>
        ))}
      </ul>
    );

  const renderProduits = () =>
    data.produits.length === 0 ? <EmptyState label={TAB_LINKS.produits.empty} isOwn={isOwn} add={TAB_LINKS.produits.add} /> : (
      <ul className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
        {data.produits.map((p) => (
          <li key={p.id}>
            <Card href={`/boutique/${p.id}`}>
              <CardImage src={p.cover} aspect="1/1" />
              <div className="p-3">
                <h3 className="line-clamp-2 text-sm font-medium leading-tight">{p.title}</h3>
                <div className="mt-2 flex items-baseline justify-between">
                  <p className="text-sm font-semibold tabular-nums">{formatPrice(p.price, p.currency as "CHF")}</p>
                  <p className="text-[12px] text-muted-foreground">Chez le marchand</p>
                </div>
              </div>
            </Card>
          </li>
        ))}
      </ul>
    );

  const renderServices = () =>
    data.services.length === 0 ? <EmptyState label={TAB_LINKS.services.empty} isOwn={isOwn} add={TAB_LINKS.services.add} /> : (
      <ul className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {data.services.map((s) => (
          <li key={s.id}>
            <Card href={`/services/${s.id}`}>
              <CardImage src={s.cover} aspect="16/9" />
              <div className="p-4">
                <h3 className="text-sm font-semibold leading-tight">{s.title}</h3>
                <p className="mt-2 text-sm font-semibold tabular-nums">{formatPrice(s.price, s.currency as "CHF")}{s.unit}</p>
              </div>
            </Card>
          </li>
        ))}
      </ul>
    );

  const renderLives = () =>
    data.lives.length === 0 ? <EmptyState label={TAB_LINKS.lives.empty} isOwn={isOwn} add={TAB_LINKS.lives.add} /> : (
      <ul className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {data.lives.map((l) => (
          <li key={l.id}>
            <Card href="/live">
              <div className="relative">
                <CardImage src={l.cover} aspect="16/9" />
                <span className="glass-chip absolute left-2 top-2 inline-flex items-center gap-1.5 rounded-md px-2 py-0.5 text-[12px] font-medium text-white">
                  <Video className="h-3 w-3" aria-hidden />
                  {l.status === "scheduled" ? "Programmé" : "Replay"}
                </span>
              </div>
              <div className="p-4">
                <h3 className="text-sm font-semibold leading-tight">{l.title}</h3>
                <p className="mt-2 text-[12px] text-muted-foreground">
                  {l.status === "scheduled" ? `Le ${l.scheduledAt} · ${l.expectedViewers} viewers attendus` : `${l.replayViews} vues en replay`}
                </p>
              </div>
            </Card>
          </li>
        ))}
      </ul>
    );

  const renderAvis = () =>
    data.avis.length === 0 ? <EmptyState label={TAB_LINKS.avis.empty} isOwn={isOwn} /> : (
      <div className="space-y-4">
        <div className="rounded-xl border bg-card p-5">
          <div className="flex items-center gap-6">
            <div className="text-center">
              <div className="text-[28px] font-semibold leading-none tracking-[-0.02em] tabular-nums">{rating}</div>
              <div className="mt-1.5 text-[12px] text-muted-foreground">{totalAvis} avis</div>
            </div>
            <div className="flex-1 space-y-1.5">
              {data.ratingBreakdown.map((r) => (
                <div key={r.stars} className="flex items-center gap-2">
                  <span className="w-3 text-[12px] tabular-nums text-muted-foreground">{r.stars}</span>
                  <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-subtle">
                    <div className="h-full rounded-full bg-leman" style={{ width: `${totalAvis > 0 ? (r.count / totalAvis) * 100 : 0}%` }} />
                  </div>
                  <span className="w-6 text-right text-[12px] tabular-nums text-muted-foreground">{r.count}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
        <ul className="space-y-3">
          {data.avis.map((r) => (
            <li key={r.id} className="rounded-xl border bg-card p-5">
              <div className="mb-1 flex items-center justify-between gap-2">
                {r.authorId ? (
                  <Link href={`/profil/${r.authorId}`} className="flex min-w-0 items-center gap-2 hover:underline">
                    {r.authorAvatar && (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={r.authorAvatar} alt="" className="h-7 w-7 shrink-0 rounded-full object-cover" />
                    )}
                    <span className="truncate text-sm font-semibold">{r.author}</span>
                  </Link>
                ) : (
                  <span className="text-sm font-semibold">{r.author}</span>
                )}
                <div className="flex items-center gap-0.5" role="img" aria-label={`${r.rating} sur 5`}>
                  {Array.from({ length: 5 }).map((_, i) => (
                    <Star key={i} className={i < r.rating ? "h-3 w-3 fill-current text-foreground" : "h-3 w-3 text-border-strong"} aria-hidden />
                  ))}
                </div>
              </div>
              {r.about && <p className="mb-1 text-[12px] text-muted-foreground">{r.about}</p>}
              <p className="text-sm leading-relaxed text-secondary-text">{r.text}</p>
              <div className="mt-2 text-[12px] text-muted-foreground">{r.date}</div>
              {r.reply && (
                <div className="mt-3 rounded-lg bg-subtle px-3 py-2">
                  <p className="text-[12px] font-semibold">Réponse de {r.reply.author}</p>
                  <p className="mt-0.5 text-[13px] leading-relaxed text-secondary-text">{r.reply.text}</p>
                  <p className="mt-1 text-[12px] text-muted-foreground">{r.reply.date}</p>
                </div>
              )}
            </li>
          ))}
        </ul>
      </div>
    );

  const SUB_RENDERERS: Record<SubTab, () => React.ReactNode> = {
    biens: renderBiens,
    formations: renderFormations,
    produits: renderProduits,
    services: renderServices,
    lives: renderLives,
    avis: renderAvis,
  };

  return (
    <div>
      {/* Onglets principaux (soulignés, DESIGN.md §5.5) */}
      <nav className="mb-5 border-b" aria-label="Onglets profil">
        <div className="no-scrollbar overflow-x-auto">
          <ul className="flex min-w-max items-end gap-6">
            {topTabs.map((t) => {
              const Icon = t.icon;
              const active = top === t.key;
              return (
                <li key={t.key}>
                  <button
                    type="button"
                    onClick={() => setTop(t.key)}
                    aria-current={active ? "page" : undefined}
                    className={cn(
                      "relative inline-flex min-h-11 items-center gap-2 whitespace-nowrap pb-2.5 pt-2 text-sm font-medium transition-colors duration-150",
                      active ? "text-foreground" : "text-muted-foreground hover:text-foreground",
                    )}
                  >
                    <Icon className={cn("h-4 w-4", active ? "text-leman" : "")} aria-hidden />
                    <span>{t.label}</span>
                    {t.count != null && t.count > 0 && (
                      <span className="text-[12px] tabular-nums text-muted-foreground">{t.count}</span>
                    )}
                    {active && <span aria-hidden className="absolute inset-x-0 -bottom-px h-0.5 rounded-full bg-leman" />}
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
      </nav>

      {/* Parcours */}
      {top === "parcours" && <div>{parcours}</div>}

      {/* Publications — vrais posts du feed (vidéos, commentaires, affiliation) */}
      {top === "publications" && (
        <div key="publications">
          <Toolbar linkKey="publications" isOwn={isOwn} />
          {data.posts.length === 0 ? (
            <EmptyState label={TAB_LINKS.publications.empty} isOwn={isOwn} add={TAB_LINKS.publications.add} />
          ) : (
            <PostsGrid posts={data.posts} isOwn={isOwn} />
          )}
        </div>
      )}

      {/* Vitrine : sous-menu + contenu */}
      {top === "vitrine" && (
        <div>
          {/* Sous-onglets : filtres à bascule (DESIGN.md §5.5) */}
          <div className="no-scrollbar mb-4 overflow-x-auto">
            <div className="flex min-w-max items-center gap-2" role="group" aria-label="Contenu de la vitrine">
              {subTabs.map((s) => {
                const Icon = s.icon;
                const active = sub === s.key;
                return (
                  <button
                    key={s.key}
                    type="button"
                    onClick={() => setSub(s.key)}
                    aria-pressed={active}
                    className={cn(
                      "inline-flex h-9 items-center gap-1.5 whitespace-nowrap rounded-md border px-3 text-[13px] font-medium transition-colors duration-150 max-md:h-11",
                      active
                        ? "border-leman-border bg-leman-soft text-leman-text"
                        : "border-border bg-card text-secondary-text hover:border-border-strong hover:text-foreground",
                    )}
                  >
                    <Icon className="h-3.5 w-3.5" aria-hidden />
                    {s.label}
                    {subCounts[s.key] > 0 && (
                      <span className="tabular-nums opacity-70">{subCounts[s.key]}</span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          <div key={sub}>
            {sub !== "avis" && <Toolbar linkKey={sub} isOwn={isOwn} />}
            {SUB_RENDERERS[sub]()}
          </div>
        </div>
      )}
    </div>
  );
}
