# Référencement et performance

État au 5 décembre 2026. Le business plan (§4.7) fait du référencement local un canal clé : pages de ville, fiches de biens trouvables, aucune donnée inventée.

## 1. Ce qui est en place

### Source unique : `src/lib/seo.ts`

Ce fichier contient des fonctions pures (sans réseau ni JSX), testées par `tests/data/seo.test.ts` :

| Fonction | Rôle |
|---|---|
| `SITE_URL`, `siteUrlFrom(env)` | L'adresse publique. Ordre de recherche : `NEXT_PUBLIC_SITE_URL`, puis le domaine de production Vercel, puis l'URL du déploiement, puis localhost. Le layout racine (`metadataBase`), le sitemap et robots.txt utilisent tous cette même adresse. |
| `isIndexableEnv(env)` | Sur Vercel, seule la production est indexable. Hors de Vercel (développement, hébergement propre), le site est indexable. |
| `pageMetadata({ title, description, path })` | Produit le title, la description, la canonique, Open Graph (fr_CH, nom du site, image) et Twitter (`summary_large_image`) d'une page. La clé `robots` n'est jamais posée ici, pour que le noindex de préversion du layout reste en vigueur. |
| `listingTitle`, `listingDescription` | « Appartement 3,5 pièces à vendre, 2000 Neuchâtel · CHF 890'000 », puis « · E-Dome » ajouté par le gabarit. La description reprend les faits déclarés et le début du texte de l'annonce, sur environ 160 caractères. |
| `listingJsonLd` | Données structurées d'une annonce (voir plus bas). |
| `breadcrumbJsonLd`, `organizationJsonLd`, `websiteJsonLd`, `faqJsonLd`, `itemListJsonLd` | Données structurées des autres pages. |
| `buildSitemap`, `isSitemapListing` | Le sitemap et ses exclusions. |

Le composant `src/components/seo/json-ld.tsx` rend une balise `<script type="application/ld+json">` native, avec `<` échappé, comme le recommande le guide JSON-LD de Next 16.

### Sitemap (`src/app/sitemap.ts`)

- **Pages fixes :** `/`, `/explorer`, `/ville/neuchatel`, `/ville/lausanne`, `/vendre`, `/apporteurs`, `/tarifs`, `/a-propos`, `/aide`, `/demenagement`, `/contact`, `/conditions`, `/confidentialite`.
- **`/recherches` et `/agences` :** elles n'y figurent que s'il existe au moins une recherche active ou une agence. Au lancement, elles sont vides, donc absentes, et ne reçoivent aucun JSON-LD.
- **Biens :** tous ceux qui sont encore proposés. Un bien est exclu s'il a un acheteur enregistré (`sold_to`) ou s'il a le statut `vendu` ou `loue`. Le statut est lu dans la colonne `listing_status` si la migration 013 est passée, sinon dans `analytics.suisse`. Un bien réservé reste dans le sitemap. Un bien retiré n'existe plus en base. `lastModified` vaut `updated_at`.
- **Dates :** l'accueil, l'Explorer et les villes portent la date du bien modifié le plus récemment. Les autres pages ne portent pas de date : une date « maintenant » à chaque génération ferait ignorer toutes les dates par Google.
- **Jamais dans le sitemap :** les espaces membres, l'administration, l'authentification, les pôles parqués et les URLs à paramètres. Le test SEO5 vérifie ces exclusions.
- **Repli :** si la base est indisponible, en erreur ou sans la colonne 013, le sitemap contient les pages fixes seules, sans échec.

### robots.txt (`src/app/robots.ts`)

- **En production :**
  - interdits : `/admin`, `/api/`, `/auth/`, `/merci`, `/bienvenue` ;
  - interdits (espaces membres) : `/demandes`, `/mes-biens`, `/mes-demandes`, `/publier`, `/parametres`, `/reglements`, `/dossier`, `/favoris`, `/alertes`, `/messages`, `/tableau-de-bord`, `/agence$`, `/agence/`, `/profil$`, `/recherches/nouvelle`, `/apporteurs/accord/` ;
  - interdits : les paramètres sans valeur (`/*=$` et `/*=&`) ;
  - le fichier se termine par la ligne `Sitemap:`.
- **En préversion (`VERCEL_ENV` différent de `production`) :** `Disallow: /`.

### Préversions jamais indexées

Avant ce travail, rien n'empêchait l'indexation d'une préversion. Trois verrous sont maintenant en place :

1. robots.txt contient `Disallow: /` ;
2. le layout racine émet `robots: noindex, nofollow` ;
3. `next.config.ts` ajoute l'en-tête `X-Robots-Tag: noindex, nofollow` sur toutes les réponses. Il couvre aussi les fichiers non HTML.

### Metadata par page

Toutes les pages publiques ont un title et une description uniques, une canonique, et des balises Open Graph et Twitter cohérentes :

- l'accueil, l'Explorer, la fiche d'un bien et les villes ;
- `/vendre`, `/apporteurs`, `/tarifs`, `/a-propos`, `/aide`, `/recherches`, `/recherches/[id]`, `/agences`, `/agences/[slug]`, `/demenagement`, `/contact`, `/conditions`, `/confidentialite`.

Règles particulières :

- **Explorer :** la canonique est `/explorer` sans paramètre, quels que soient les filtres. Les pages de ville ont leur propre canonique.
- **Fiche d'un bien :** la canonique est sans paramètre, si bien que les liens d'apporteurs (`?lien=`, `?ref=`) comptent pour la fiche. L'image de partage existante (`opengraph-image.tsx`) est conservée grâce à l'option `ownImage`. Un bien vendu ou loué reste consultable mais passe en `noindex, follow`. Un bien introuvable est aussi en noindex.
- **Recherche close :** `noindex, follow`.
- **Authentification :** `noindex` dans `src/app/auth/layout.tsx`, en plus de l'interdiction dans robots.txt.
- **Image de partage par défaut :** `src/app/opengraph-image.tsx` (fond clair, la marque, une phrase). Elle est déclarée par `pageMetadata` : un `openGraph` défini par une page remplace celui de ses parents (la fusion des metadata est superficielle), et l'image du segment racine serait sinon perdue.

### Données structurées (schema.org)

| Page | Types |
|---|---|
| Accueil (visiteur) | `Organization`, `WebSite` avec `SearchAction` vers `/explorer?q={search_term_string}` |
| Fiche d'un bien | `RealEstateListing` et `BreadcrumbList` (Accueil › Explorer › ville de lancement › bien) |
| Page de ville | `BreadcrumbList`, plus un `ItemList` des biens réellement affichés |
| `/aide` | `FAQPage`, construit à partir des mêmes questions et réponses que la page |

**Choix pour une annonce.** schema.org définit `RealEstateListing` comme un sous-type de `WebPage` qui décrit une ou plusieurs offres immobilières. Il appartient à la zone « new » de schema.org, et la page du type ne donne aucun exemple ; nous l'avons vérifié. La structure retenue est donc :

- **Bien (`mainEntity`) :** `Apartment`, `SingleFamilyResidence`, `House` ou `Place`. Les pièces et la surface ne figurent que pour un logement.
- **Offre (`offers`, propriété de `CreativeWork`) :** une `Offer` avec un prix en CHF, `businessFunction` Sell ou LeaseOut, et pour une location un `UnitPriceSpecification` en MON ou DAY.
- **Adresse :** localité, NPA, canton (seulement si la localité appartient à une ville de lancement) et pays. Jamais la rue, le numéro ou les coordonnées ; le test SEO3 le vérifie.

Aucune donnée inventée : pas de note, pas d'avis, pas de nombre d'utilisateurs. Un champ que le vendeur n'a pas renseigné est absent.

Google n'affiche pas de résultat enrichi « immobilier », et réserve depuis 2023 les FAQ enrichies aux sites d'autorité. Ces données restent valides et utiles pour la compréhension de la page, par Bing et par les moteurs IA.

### Pages de ville

- **Pages générées :** `/ville/neuchatel` et `/ville/lausanne`, les villes de `src/lib/villes.ts`. Une localité voisine (Boudry, Peseux, Renens…) est rattachée à sa ville par `inCity`. Un bien publié à Boudry apparaît donc sur la page de Neuchâtel.
- **Contenu :** il n'a pas été modifié (refonte récente). Seuls les metadata et le JSON-LD ont été ajoutés : fil d'Ariane, et `ItemList` des biens réels affichés. Aucun texte de remplissage, aucune statistique.
- **Génération statique :** elle n'est pas pertinente aujourd'hui. Le layout `(app)` lit la session (cookies), donc toutes les pages sont rendues à la demande.

## 2. Performance

### Méthode

- **Script :** Playwright (Chromium), avec l'API Performance (`largest-contentful-paint`, `layout-shift`, Resource Timing) et le poids réseau total mesuré par Playwright (`request.sizes()`).
- **Fenêtres :** 390 × 844 et 1440 × 900, ratio de pixels 1.
- **Valeurs retenues :** la médiane de 2 ou 3 passages. Le premier passage, qui compile la page, est écarté.

> **Attention : ces mesures sont faites sur le serveur de développement (`next dev`, Turbopack, port 3002).** Le JavaScript n'y est ni minifié ni découpé comme en production (environ 1,2 à 1,5 Mo ici, contre quelques centaines de Ko attendus après `next build`), le HMR est chargé, et le temps de réponse comprend la compilation. **Seuls les écarts relatifs sur les images et les polices sont significatifs.** Les valeurs absolues de LCP et de poids total ne valent pas la production : il faut les remesurer sur le déploiement Vercel (PageSpeed Insights, puis le rapport Core Web Vitals de la Search Console).

### Avant et après (développement, médianes)

| Page | Largeur | LCP avant | LCP après | CLS avant → après | Photos avant | Photos après | Polices préchargées |
|---|---|---|---|---|---|---|---|
| `/` | 390 | 740 ms | 732 ms | 0 → 0 | 257 Ko (JPEG d'origine) | 57 Ko (WebP 384w) | 3 → 2 |
| `/` | 1440 | 852 ms | 760 ms | 0 → 0 | 257 Ko | 57 Ko | 3 → 2 |
| `/explorer` | 390 | 1120 ms | 680 ms | 0 → 0 | 257 Ko | 57 Ko | 3 → 2 |
| `/explorer` | 1440 | 960 ms | 716 ms | 0 → 0 | 257 Ko | 57 Ko | 3 → 2 |
| Fiche d'un bien | 390 | 888 ms | 784 ms | 0 → 0 | 258 Ko | 151 Ko (photo 640w et affiche de la vidéo 828w) | 3 → 2 |
| Fiche d'un bien | 1440 | 1084 ms | 796 ms | 0 → 0 | 258 Ko | 265 Ko (photo 1200w et affiche 828w) | 3 → 2 |
| `/ville/neuchatel` | 390 | 696 ms | 624 ms | 0 → 0 | 257 Ko | 57 Ko | 3 → 2 |
| `/ville/neuchatel` | 1440 | 992 ms | 648 ms | 0 → 0 | 257 Ko | 57 Ko | 3 → 2 |

Notes sur ce tableau :

- **Mesure des photos « avant » :** elles étaient chargées depuis Supabase, sur une autre origine, et Resource Timing les comptait à 0. Le poids indiqué est celui du fichier d'origine, mesuré directement : JPEG de 1200 × 1200, 257 Ko.
- **Échelle des gains :** la base de test ne contient qu'un bien. Sur l'Explorer avec 24 cartes, le gain sur les photos est de l'ordre de 24 × 200 Ko, soit environ 4,8 Mo pour une page complète parcourue.
- **Fiche en 1440 :** le poids est stable. Avant, la photo et l'affiche de la vidéo partageaient le même fichier de 258 Ko. Après, la photo est servie en 1200w (environ 170 Ko) et l'affiche en 828w (environ 95 Ko). En 390, la fiche passe de 258 à 151 Ko.
- **CLS :** il était déjà nul. Les photos sont posées dans des cases à proportions fixes (4:3, mosaïque à hauteur fixe), et `next/font` ajuste la police de secours.
- **LCP :** l'élément LCP est le titre ou le chapô de l'accueil, puis la première photo de l'Explorer et de la fiche, qui sont chargées en `eager` avec `fetchPriority="high"` et préchargées avec leur `imageSrcSet`.

### Corrections apportées (sans changement visuel)

1. **Cartes de biens** (`src/components/listing/listing-card.tsx`) : `<img>` est remplacé par `next/image`, en `fill` avec `sizes` (100vw, 50vw, puis 400 px). Chaque carte reçoit une version WebP à sa taille au lieu du JPEG d'origine. Les trois premières cartes restent en `eager` avec `fetchPriority="high"`. Les sources non optimisables (`blob:` de l'aperçu de publication, hôte inconnu) restent en `unoptimized`, via `src/lib/image-src.ts`.
2. **Galerie de la fiche** (`src/components/listing/gallery.tsx`) : `src` reste l'URL d'origine, ce que vérifie `tests/e2e/publish-flow.spec.ts`. Chaque tuile reçoit en plus un `srcSet` et des `sizes` calculés par `getImageProps` selon sa place dans la mosaïque. Le navigateur charge la plus petite version suffisante, et React précharge la bonne.
3. **Affiche de la vidéo** (fiche) : une version 828w optimisée au lieu du fichier d'origine.
4. **`next.config.ts`** : `remotePatterns` accepte `*.supabase.co`, limité à `/storage/v1/object/public/**`. `minimumCacheTTL` est d'un mois, car chaque nouveau fichier a une nouvelle URL. Le format reste WebP seul, par défaut : AVIF doublerait les transformations et le cache.
5. **Polices** (`src/app/layout.tsx`) : Geist Mono n'est plus préchargée (`preload: false`). Elle ne sert qu'aux références et au code, jamais au premier affichage, et disputait la bande passante à l'image LCP. Geist et Newsreader restent préchargées, en `display: swap`, avec le sous-ensemble `latin`, qui couvre les accents français.

### Ce qui n'a pas été changé, et pourquoi

- **Newsreader (129 Ko, axe `opsz`) :** c'est le fichier de police le plus lourd. Retirer l'axe de taille optique changerait le dessin des titres, donc le design.
- **JavaScript commun à toutes les pages :** `src/lib/context.tsx` importe des modules de démonstration (`profile-data`, `demo/*`, environ 60 Ko de source) dans chaque page, via la coquille. Les en retirer est un chantier d'architecture qu'il faut mesurer après `next build` (avec `@next/bundle-analyzer`, à ajouter en dépendance de développement si cela est accepté). `AiAssistant` et `CommandMenu` sont petits (environ 12 Ko chacun) : un chargement différé y gagnerait peu.

## 3. À faire après la mise en production

1. **Domaine :** vérifier que `NEXT_PUBLIC_SITE_URL` pointe sur le domaine définitif (e-dome.ch ou edome.world : le dépôt utilise les deux), en HTTPS et sans barre finale. Tout en dépend : la canonique, `og:url`, le sitemap et robots.txt.
2. **Google Search Console :** créer une propriété de domaine (vérification DNS), soumettre `https://<domaine>/sitemap.xml`, puis inspecter l'accueil, une fiche et une page de ville (« Tester l'URL en direct »).
3. **Bing Webmaster Tools :** importer la propriété depuis la Search Console et soumettre le même sitemap.
4. **Validation des données structurées :** passer l'accueil, une fiche et `/aide` dans le [Rich Results Test](https://search.google.com/test/rich-results) et le [Schema Markup Validator](https://validator.schema.org/).
5. **Préversion :** ouvrir l'adresse d'une préversion Vercel et vérifier `robots.txt` (`Disallow: /`), la balise `<meta name="robots" content="noindex, nofollow">` et l'en-tête `X-Robots-Tag`.
6. **Performance en production :** lancer PageSpeed Insights sur `/`, `/explorer`, une fiche et une ville, en mobile et en bureau. Suivre ensuite le rapport Core Web Vitals de la Search Console, qui demande environ 28 jours de données réelles. Surveiller la consommation « Image Optimization » de Vercel : chaque largeur de photo demandée compte comme une transformation.
7. **Fiche Google Business Profile** et liens depuis les partenaires (business plan, §4.7).
8. **Pages de ville suivantes** (La Chaux-de-Fonds, Le Locle, Boudry, Val-de-Ruz, Ouest lausannois) : ajouter une ligne dans `src/lib/villes.ts` quand ces localités auront assez de biens réels pour une page utile. Elles entrent alors automatiquement dans le sitemap. Aujourd'hui, elles sont rattachées à Neuchâtel ou à Lausanne.
9. **Migration 013** (colonnes suisses) : elle n'est pas appliquée sur la base actuelle. Le NPA et le nombre de pièces manquent donc aux titres et au JSON-LD tant qu'elle n'est pas passée. Le code fonctionne déjà avec et sans elle.
