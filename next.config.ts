import type { NextConfig } from "next";

/* ── Pôles parqués (REBUILD.md §3.2) ─────────────────────────────────────────
   Ce qui n'alimente pas la boucle Bien → Demande → Prime sort de la navigation
   ET de l'accès direct : chacun serait vide au lancement (démarrage à froid)
   et diluerait la promesse. Le code est CONSERVÉ ; pour réactiver un pôle,
   retirer sa ligne ici et l'ajouter à `src/lib/nav.ts`.

   Redirections TEMPORAIRES (307) : un navigateur ne les mémorise pas, le
   retour d'un pôle est donc immédiat. */
const PARKED_TO_HOME = [
  "/feed",
  "/creer-post",
  "/creer-reel",
  "/live/:path*",
  "/boutique/:path*",
  "/evenements/:path*",
  "/formations/:path*",
  "/reunion/:path*",
  "/investisseurs",
  "/services/:path*",
  "/reseau",
  "/reservations",
  "/onboarding",
  "/demo",
  "/statistiques",
  /* Simulation de paiement de l'ancienne fiche fictive : sans point d'entrée. */
  "/paiement",
];

/* Déploiement Vercel autre que la production (préversion, branche). */
const PREVIEW = !!process.env.VERCEL_ENV && process.env.VERCEL_ENV !== "production";

const nextConfig: NextConfig = {
  images: {
    /* Photos des annonces : le stockage public Supabase (seul le dossier
       public `object/public/` est accepté). Servies à la taille affichée, en
       WebP (format par défaut, docs/SEO-PERF.md). */
    remotePatterns: [
      { protocol: "https", hostname: "images.unsplash.com" },
      { protocol: "https", hostname: "*.supabase.co", pathname: "/storage/v1/object/public/**" },
    ],
    /* Les photos d'annonce changent rarement à adresse égale (un nouveau
       fichier = une nouvelle adresse) : un mois en cache. */
    minimumCacheTTL: 2_678_400,
  },
  /* Service worker : revérifié à chaque chargement (jamais servi depuis un
     cache HTTP), pour qu'une nouvelle version soit vue tout de suite. */
  async headers() {
    return [
      /* Préversion Vercel : aucune page indexable (voir robots.ts). */
      ...(PREVIEW ? [{ source: "/:path*", headers: [{ key: "X-Robots-Tag", value: "noindex, nofollow" }] }] : []),
      {
        source: "/sw.js",
        headers: [
          { key: "Cache-Control", value: "no-cache, no-store, must-revalidate" },
          { key: "Content-Type", value: "application/javascript; charset=utf-8" },
          { key: "Service-Worker-Allowed", value: "/" },
        ],
      },
      { source: "/manifest.json", headers: [{ key: "Cache-Control", value: "public, max-age=0, must-revalidate" }] },
    ];
  },
  async redirects() {
    return [
      /* L'ancien tableau de bord : ses deux pages utiles ont une vraie adresse. */
      { source: "/dashboard/annonces", destination: "/mes-biens", permanent: false },
      { source: "/dashboard/apporteurs", destination: "/apporteurs", permanent: false },
      { source: "/dashboard/:path*", destination: "/", permanent: false },
      /* Les notifications vivent dans les Demandes ; /messages est la
         messagerie vendeur ↔ apporteur. */
      { source: "/notifications", destination: "/demandes", permanent: false },
      /* La recherche reposait sur le catalogue fictif : elle passe à
         l'Explorer réel (la requête `?q=` est conservée). Les favoris ont
         désormais leur vraie table (migration 015) et leur page /favoris. */
      { source: "/recherche", destination: "/explorer", permanent: false },
      /* Propositions d'agences fictives : aucune agence n'est encore inscrite. */
      /* Espace agence réel (/agence) ; les sous-pages de l'ancienne maquette y renvoient. */
      { source: "/agence/:path+", destination: "/agence", permanent: false },
      { source: "/vendre/accompagnement", destination: "/vendre", permanent: false },
      /* Programme retiré le 2026-12-07 (ancienne cagnotte mensuelle). */
      { source: "/classement", destination: "/apporteurs", permanent: false },
      ...PARKED_TO_HOME.map((source) => ({ source, destination: "/", permanent: false })),
    ];
  },
};

export default nextConfig;
