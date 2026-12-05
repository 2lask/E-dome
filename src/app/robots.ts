import type { MetadataRoute } from "next";
import { SITE_URL, isIndexableEnv } from "@/lib/seo";

/* robots.txt
   · PRODUCTION : tout le public est explorable ; les espaces membres,
     l'administration, l'authentification, l'API et les liens privés ne le
     sont pas, ni les adresses à paramètre de recherche vide (`?q=`, `&ville=`),
     qui dupliquent la page sans filtre.
   · PRÉVERSION Vercel (VERCEL_ENV ≠ production) : rien n'est explorable. Le
     layout racine et l'en-tête X-Robots-Tag (next.config.ts) ajoutent
     `noindex` : une préversion ne doit jamais être indexée à la place du site. */

export default function robots(): MetadataRoute.Robots {
  if (!isIndexableEnv(process.env)) {
    return { rules: [{ userAgent: "*", disallow: "/" }] };
  }
  return {
    rules: [
      {
        userAgent: "*",
        allow: "/",
        disallow: [
          "/admin", "/api/", "/auth/", "/merci", "/bienvenue",
          "/demandes", "/mes-biens", "/mes-demandes", "/publier", "/parametres", "/reglements",
          "/dossier", "/favoris", "/alertes", "/messages", "/tableau-de-bord",
          "/agence$", "/agence/", "/profil$", "/recherches/nouvelle", "/apporteurs/accord/",
          /* Paramètre sans valeur : « ?q= » en fin d'adresse ou « ?q=&… ». */
          "/*=$", "/*=&",
        ],
      },
    ],
    sitemap: `${SITE_URL}/sitemap.xml`,
  };
}
