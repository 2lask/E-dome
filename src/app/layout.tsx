import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono, Newsreader } from "next/font/google";
import "./globals.css";
import { PWARegister } from "@/components/pwa-register";
import { AnalyticsScripts } from "@/components/analytics/analytics-scripts";
import { SITE_NAME, SITE_URL, isIndexableEnv } from "@/lib/seo";

/* Une seule famille (REBUILD.md §4) : Geist pour l'interface, Geist Mono pour
   les montants et références. Auto-hébergées par next/font : aucune requête
   bloquante vers un service tiers, pas de texte invisible au chargement. */
const geistSans = Geist({
  subsets: ["latin"],
  variable: "--font-geist-sans",
  display: "swap",
});
/* Pas de préchargement : la chasse fixe ne sert qu'aux références et aux
   blocs de code, jamais au premier affichage. Préchargée, elle disputait la
   bande passante à l'image principale (LCP) sur chaque page ; elle reste
   téléchargée, en `swap`, là où elle est utilisée. */
const geistMono = Geist_Mono({
  subsets: ["latin"],
  variable: "--font-geist-mono",
  display: "swap",
  preload: false,
});
/* Voix de titrage éditoriale (DESIGN.md v2 §2) : Newsreader, à taille
   optique (axe `opsz`) — fine et serrée en grand, sans maniérisme. Réservée
   aux titres de marque (accueil, pages publiques, fiche d'un bien) via les
   classes `.display-*` ; l'interface reste en Geist. Un seul fichier
   variable, auto-hébergé, en `swap`. */
const newsreader = Newsreader({
  subsets: ["latin"],
  variable: "--font-newsreader",
  display: "swap",
  axes: ["opsz"],
  style: ["normal"],
});

/* Adresse absolue des canoniques et aperçus partagés (og:image) : le domaine
   public en production, l'URL du déploiement sur un aperçu Vercel, localhost
   sinon. Même source que le plan du site et robots.txt (src/lib/seo.ts). */
const INDEXABLE = isIndexableEnv(process.env);

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: "E-Dome — le réseau immobilier où ton réseau te rapporte",
    template: "%s · E-Dome",
  },
  description:
    "Vendez ou louez sans agence, recommandé par tout un réseau. Liens d'apporteurs tracés, suivi en temps réel, commission calculée à la vente. Le réseau immobilier suisse, transparent.",
  keywords: ["immobilier", "apport d'affaires", "vendre sans agence", "prime", "Suisse romande", "E-Dome"],
  applicationName: SITE_NAME,
  /* Valeurs par défaut des aperçus partagés ; chaque page publique les
     remplace par les siennes (`pageMetadata`, src/lib/seo.ts). L'image vient
     de src/app/opengraph-image.tsx (ou de celle du segment). */
  openGraph: { siteName: SITE_NAME, locale: "fr_CH", type: "website" },
  twitter: { card: "summary_large_image" },
  /* Préversion Vercel : jamais indexée (voir aussi robots.ts et l'en-tête
     X-Robots-Tag de next.config.ts). Une page qui déclare son propre
     `robots` (espaces membres) reste en noindex. */
  ...(INDEXABLE ? {} : { robots: { index: false, follow: false } }),
  manifest: "/manifest.json",
  /* Aucune clé `icons` ici, et aucune balise écrite à la main dans un `<head>` :
     c'est volontaire. Next 16 émet lui-même `<link rel="icon">` et
     `<link rel="apple-touch-icon">`, avec les bons `type` et `sizes`, à partir
     des fichiers `src/app/icon.svg` et `src/app/apple-icon.png`
     (`node_modules/next/dist/docs/.../01-metadata/app-icons.md`).

     C'est la leçon d'`appleWebApp`, appliquée : déclarer à la main ce que Next
     produit déjà donne des doublons dans le HTML. Les icônes du manifeste,
     elles, restent listées dans `public/manifest.json` — ce fichier est servi
     tel quel et Next n'y touche pas. Toutes sont produites par
     `npm run icons` depuis `public/icons/icon.svg`. */
  /* `appleWebApp` est l'API courante de Next 16, pas une dépréciation —
     l'audit s'était trompé sur ce point. L'avertissement « Use appleWebApp
     instead » du build venait d'une TRIPLE déclaration : cet objet, le bloc
     `other` ci-dessous, et quatre balises écrites à la main dans le `<head>`.
     Next émet lui-même `apple-mobile-web-app-capable`, `-status-bar-style` et
     `-title` à partir d'ici ; les balises manuelles faisaient doublon. */
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "E-Dome",
  },
  /* Le bloc `other` a disparu entièrement, et ses deux clés pour des raisons
     différentes — vérifiées dans les sources de Next plutôt que supposées.

     `apple-touch-fullscreen` déclenchait l'avertissement « Use appleWebApp
     instead » à chaque build : `resolve-metadata.js` teste nommément cette clé
     dans `metadata.other`. Elle est obsolète.

     `mobile-web-app-capable` était un doublon exact. `metadata.js` ligne 561
     montre que c'est précisément cette balise — sans préfixe `apple-` — que
     Next émet à partir de `appleWebApp.capable`. La déclarer aussi dans
     `other` la produisait deux fois dans le HTML. */
  formatDetection: { telephone: false },
};

/* Viewport (recommandé Next.js 16) :
   - viewportFit: "cover" : safe-area-inset (notch/home indicator)
   - maximumScale=5 + userScalable=true : zoom mobile autorise (WCAG)
   - themeColor : barre Chrome + chip PWA, assortie au thème clair unique
     (fond --paper, cf. DESIGN.md). */
export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 5,
  userScalable: true,
  viewportFit: "cover",
  /* Thème clair unique : la barre du navigateur prend la couleur du fond. */
  themeColor: "#f7f6f3",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    /* Les variables de police vont sur <html> : `:root` les référence
       (--font-sans, --font-display). Posées sur <body>, elles n'existaient
       pas à la racine et la pile retombait sur la police système. */
    <html lang="fr" suppressHydrationWarning className={`${geistSans.variable} ${geistMono.variable} ${newsreader.variable}`}>
      <body className="bg-[var(--background)] antialiased">
        {children}
        <PWARegister />
        {/* Ne rend rien tant qu'aucune variable de mesure n'est definie. */}
        <AnalyticsScripts />
      </body>
    </html>
  );
}
