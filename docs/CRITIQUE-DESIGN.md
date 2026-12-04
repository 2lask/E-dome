# Critique de design — E-Dome (décembre 2026)

Captures : 1440 × 900 et 390 × 844, visiteur et membre (compte de test
`e2e-dir-*`, quatre biens de test avec photos, supprimés à la fin). Écrans :
`/`, `/explorer` (plein et vide), une fiche en vente, une fiche en location,
`/vendre`, `/tarifs`, `/apporteurs`, `/aide`, puis `/` membre,
`/tableau-de-bord`, `/mes-biens`, `/publier`, `/demandes`, `/messages`,
`/favoris`.

Gravité : **P0** casse la confiance ou ment, **P1** trahit le gabarit et
abaisse nettement la perception, **P2** finition.

---

## Le verdict en une phrase

Le site est propre, cohérent et honnête, mais il est **plat** : une seule
famille, une seule graisse de titre, une seule taille de carte, le même
rectangle blanc à bordure grise pour tout. Rien n'est faux, rien n'est
mémorable. Les références visées (Airbnb, Stripe, Mercury) ne se distinguent
pas par plus d'effets, mais par **plus de contraste typographique, moins de
cadres et des images traitées comme des objets précieux**. C'est exactement
ce qui manque.

## Les 10 critiques principales

1. **P0 — Des photos inventées.** `coverOf()` remplace l'absence de photo par
   une image Unsplash choisie selon le type de bien. La « Maison de village
   rénovée », publiée sans photo, s'affiche sur l'Explorer, sur l'accueil et
   dans Mes biens avec la photo d'un chalet de nuit qui n'est pas le bien.
   C'est une affirmation inventée, contraire à la règle n° 1 du produit.
   *Correction :* aucune image par défaut dans la carte et la fiche ; un
   placeholder éditorial (type de bien, localité, mention « Photos à venir »).
2. **P1 — Une typographie sans voix.** Geist partout, titres à 600, h1 de
   48 px qui ressemble à un h1 de tableau de bord. Aucune différence de
   registre entre une page de marque (accueil, fiche) et un écran outil
   (tableau de bord). Airbnb, Mercury et Stripe ont tous une voix de titre
   distincte. *Correction :* une famille de titrage éditoriale (Newsreader,
   §2 de DESIGN.md v2) réservée aux titres de marque et à la fiche ; Geist
   reste la voix de l'interface.
3. **P1 — Tout est une carte.** Accueil : 4 cartes de parcours + 3 cartes
   d'étapes + 3 cartes de portes + 4 cartes d'engagements + 1 carte d'appel :
   quinze rectangles identiques en une page. La hiérarchie disparaît dans
   l'uniformité. *Correction :* réserver le cadre à ce qui se manipule
   (annonce, formulaire, aperçu produit). Le reste se pose sur la grille,
   séparé par des filets et l'espace.
4. **P1 — L'accueil répète au lieu d'avancer.** « Comment ça marche » (3
   étapes), « Le parcours complet » (4 cartes) et la bande de 4 faits disent
   trois fois la même chose. Les vraies annonces, la seule preuve concrète,
   arrivent après 3 000 px. *Correction :* accroche → aperçu produit → vraies
   annonces → un seul parcours en trois temps → engagements → appel final.
5. **P1 — La carte d'annonce manque de finesse.** Image 4:3 bien cadrée, mais
   le bloc texte est bavard (prix + badge + titre + localité + filet + faits
   + date), le filet interne coupe la carte en deux, la puce « À vendre » est
   un pavé noir à 62 % qui alourdit chaque photo, et le cœur, blanc opaque
   avec bordure, ressemble à un bouton de formulaire. *Correction :* modèle
   Airbnb : image arrondie sans cadre autour, texte posé sous l'image sans
   carte, prix en premier, faits en une ligne à séparateurs fins, puce
   claire et petite, cœur en contour.
6. **P1 — L'Explorer empile les contrôles.** Trois rangées de filtres de
   hauteurs différentes (segmenté 40 px, champs 40 px, puces 36 px), une
   barre de recherche pleine largeur détachée des filtres, puis une rangée
   de villes, puis un filet, puis le compteur. Le premier bien apparaît à
   436 px sur bureau et à 480 px sur mobile. *Correction :* une barre unique
   (recherche + transaction), une rangée de filtres de même hauteur (36 px),
   compteur et tri sur la même ligne, grille qui commence au-dessus de la
   ligne de flottaison.
7. **P1 — La fiche n'a pas de rythme éditorial.** Titre 28 px trop petit pour
   la page la plus importante, badges avant le titre (« À vendre »,
   « Penthouse », « Commission ») qui le concurrencent, prix répété trois fois
   (corps, colonne, barre mobile), faits clés en tableau de six cases
   bordées avec l'icône *sous* la valeur, « Conseils de sécurité » en
   paragraphe dense, encart copilote en carte. *Correction :* titre éditorial
   36–44 px, une ligne de méta (type, pièces, surface, localité) au lieu des
   badges, prix une fois dans le corps et une fois dans la colonne d'action,
   faits en rangée sans cadre, sections numérotées par le seul filet.
8. **P1 — Bug : le compteur « 1 / 6 » apparaît sur bureau.** `.glass-chip`
   est une classe non stratifiée (`display: inline-flex`) qui l'emporte sur
   l'utilitaire `md:hidden`. Même risque partout où `.glass-chip` côtoie un
   `hidden`. *Correction :* déplacer les composants maison dans
   `@layer components`.
9. **P1 — Vocabulaire incohérent et technique.** Le même bien est « Attique »
   dans l'Explorer et le formulaire, « Penthouse » sur la fiche. Les Favoris
   affichent « migration 015 » à un utilisateur. *Correction :* « Attique »
   partout (usage romand) ; message d'indisponibilité sans jargon (écran
   Favoris, à reprendre par le designer suivant).
10. **P2 — Détails qui trahissent le gabarit.** Sur-titres en capitales
    grises sur chaque section (sept par page d'accueil), boutons « Commencer »
    identiques sur trois cartes, flèche → sur la moitié des boutons, cercles
    numérotés « 1 2 3 » de gabarit SaaS, puce « Illustration » en badge
    contour, `CHF 8'869 / m²` en 13 px gris collé à la mention « sans
    commission d'agence ». *Correction :* un sur-titre par page au maximum,
    libellés d'action spécifiques, numéros en chiffres de titrage, méta-
    informations séparées par des points médians et alignées.

---

## Écran par écran

### Accueil visiteur (`/`)
| Défaut | Gravité | Correction |
|---|---|---|
| h1 48 px Geist 600 : fonctionnel, sans caractère ; même registre que « Tableau de bord » | P1 | Titrage Newsreader 500, 64 px bureau / 40 px mobile, interlignage 1.02, approche -0.025em |
| Aperçu produit juste, mais flottant à côté du texte sans relation ; la légende « Illustration » est en badge contour qui ressemble à un statut | P1 | Aperçu cadré dans une « fenêtre » fine, légende en petite capitale dans la figure, alignement du haut de l'aperçu sur la ligne de base du sur-titre |
| La bande de quatre faits sous le héros répète les promesses à coches juste au-dessus | P1 | Une seule liste de preuves, sous les boutons |
| Quatre sections de cartes en série (parcours, étapes, portes, engagements) | P1 | Fusionner « parcours » et « étapes » en un seul parcours en trois temps ; portes en trois liens éditoriaux sans carte |
| Vraies annonces à 3 000 px du haut | P1 | Juste après le héros, en grille Airbnb |
| Sept sur-titres en capitales | P2 | Deux au plus |
| Mobile : le héros pousse l'aperçu sous le pli, ce qui est correct ; les deux boutons pleine largeur sont bons ; mais 16 px de titre de section sous 24 px de h1 écrasent la hiérarchie | P2 | Échelle mobile plus contrastée (40/24/17) |

Référence : Mercury (accroche courte, beaucoup d'air, preuve produit
immédiate), Airbnb (les biens sont la preuve).

### Explorer (`/explorer`)
| Défaut | Gravité | Correction |
|---|---|---|
| Trois hauteurs de contrôles sur trois rangées | P1 | Rangée unique de filtres à 36 px, transaction dans la barre de recherche |
| « Recommander un bien » en bouton secondaire dans l'en-tête : concurrence la recherche | P2 | Lien discret dans la ligne du compteur ou nulle part |
| Puce « Toutes les villes » active en léman doux : la seule couleur de l'écran est sur le filtre par défaut | P2 | État par défaut neutre ; léman seulement si une ville est choisie |
| Cartes encadrées, filet interne, puce noire, cœur blanc bordé | P1 | Voir critique n° 5 |
| Titre tronqué « Appartement 3,5 pièces lumineux, proche de la… » alors que 2 lignes tiennent | P2 | `line-clamp-2` avec hauteur réservée |
| État vide : un encart « Prévenez-moi » + un état vide en pointillés = deux blocs, deux icônes, deux titres | P1 | Un seul bloc : phrase, filtres à retirer, puis l'alerte en action secondaire |
| Mobile : la recherche et « Filtres » sont bien ; la rangée de villes déborde volontairement mais sans indice visuel | P2 | Fondu de bord retiré (interdit) → marge droite négative et dernière puce coupée, suffisant |

Référence : Airbnb (barre de recherche unique, grille d'images sans
cadre), Linear (filtres de même hauteur, compteur discret).

### Fiche d'un bien (`/explorer/[id]`)
| Défaut | Gravité | Correction |
|---|---|---|
| Titre 28 px, badges au-dessus | P1 | Titre éditorial, méta en une ligne sous le titre |
| Mosaïque à 8 px de gouttière et rayon global 14 px : bien, mais la vignette du milieu en bas et la puce « 1 / 6 » visible sur bureau (bug) | P1 | Gouttière 6 px, bouton « Afficher les N photos » en blanc net, bug corrigé |
| Faits clés : six cases bordées, icône sous la valeur, ordre type / pièces / surface | P1 | Rangée sans cadre, valeur 22 px au-dessus, libellé 13 px dessous, séparateurs verticaux fins |
| Prix affiché trois fois | P2 | Corps + colonne (la barre mobile reste, elle est utile) |
| Colonne de contact : bon contenu, mais l'en-tête répète le prix en 24 px et le vendeur est en bas | P2 | Vendeur en tête de colonne (qui je contacte), puis le formulaire |
| Équipements : coches léman sur chaque ligne et filets | P2 | Liste à deux colonnes sans coches colorées (icône grise 16 px) |
| Conseils de sécurité : pavé de texte dense | P2 | Liste numérotée aérée, titre de section normal |
| Copilote en carte avec titre et bouton | P2 | Ligne simple |
| Mobile : barre d'action fixe correcte ; galerie 4:3 ; faits clés passent sous le pli | P2 | Méta dans l'en-tête, faits en 2 colonnes |

Référence : Airbnb (fiche), Sotheby's Realty (titrage éditorial).

### Vendre, Tarifs, Apporteurs, Aide
| Défaut | Gravité | Correction |
|---|---|---|
| Même gabarit : sur-titre, h1 48 px, chapeau, deux boutons, filet, grille | P1 | Adopter le titrage éditorial et la grille de l'accueil v2 (designer suivant) |
| Tarifs : trois cartes de prix de même poids, celle du milieu cerclée de léman 2 px = réflexe de gabarit « plan recommandé » | P1 | Tableau comparatif sobre ; pas de carte « mise en avant » |
| Apporteurs : le simulateur est la meilleure pièce du site ; ses curseurs Léman et la barre bicolore sont justes | — | Garder, aligner la typographie des chiffres |
| Vendre : six étapes en grille 3×2 avec numéros « 01 » léman + icône + titre : trois marqueurs pour un seul item | P2 | Numéro seul, en chiffres de titrage |

### Écrans membres
| Écran | Défaut | Gravité | Correction |
|---|---|---|---|
| Tableau de bord | Quatre cartes de chiffres + graphique + flux : structure Stripe correcte ; mais toutes les cartes ont le même poids, et « 0 CHF » de commission en laiton 28 px crie | P1 | Chiffre principal plus grand, les autres en rangée sans cadre (Stripe Home) |
| Mes biens | Chaque bien est une carte de 400 px de haut avec 5 sous-bandes | P1 | Ligne dense type Linear, détails dépliables |
| Publier | Formulaire clair ; aperçu à droite montre une **photo de démonstration** quand il n'y a pas encore de photo | P0 | Le même placeholder que la carte |
| Demandes | État vide utile (parcours en 5 étapes) | P2 | Retirer le cadre autour de l'état vide |
| Messages | État vide en pointillés au milieu d'une page vide | P2 | Aligner à gauche, sans pointillés |
| Favoris | « migration 015 » affiché | P1 | Message sans jargon |

### Transversal
- **Iconographie :** lucide 16 px en trait 2 px partout, y compris à côté de
  textes de 13 px où le trait paraît gras. *Correction :* trait 1.75 par
  défaut, 1.5 au-dessus de 20 px.
- **Chiffres :** apostrophe suisse correcte partout (`formatNumber`), mais
  `CHF 1'490'000` et `1'490'000 CHF` coexistent (carte vs simulateur).
  *Règle :* « CHF 1'490'000 » pour un prix de bien, « 12'500 CHF » pour une
  commission ou un montant dans une phrase (DESIGN.md v2 §2.4).
- **Espaces insécables :** « 168 m² », « 13'112 CHF », « 1 % » se coupent en
  fin de ligne (vu dans la colonne apporteur). *Règle :* espace fine
  insécable avant %, ‹ CHF › et m².

---

## Après

Recaptures 1440 × 900 et 390 × 844 de tous les écrans listés en tête,
après trois itérations sur les écrans vitrines. Aucun défilement horizontal
à 390 px sur aucun écran ; `getByLabel("Localité")` ne trouve qu'un élément
sur `/publier`.

### Découverte en cours de route (P0 transversal, corrigé)
Les variables de police de next/font étaient posées sur `<body>`, alors que
`:root` les référence (`--font-sans: var(--font-geist-sans)…`). À la racine,
la variable n'existait pas : la déclaration devenait invalide et **tout le
site s'affichait en police système** (Segoe UI sous Windows), jamais en
Geist. Les variables sont désormais sur `<html>`. C'est, à lui seul, le plus
grand gain de finesse du lot : Geist et Newsreader s'affichent enfin.

### Système (DESIGN.md v2)
- Deux voix : Geist (interface, chiffres) et Newsreader 500 (titres de
  marque), classes `.display-xl / -l / -m`.
- Classes maison en `@layer components` : le compteur « 1 / 6 » ne
  s'affiche plus sur bureau (critique n° 8).
- `svg.lucide` à 1,75 de trait ; `.num`, `.meta-row`, `.photo-chip` ;
  ombre `raised` réservée à l'aperçu produit.
- `Button` : état actif, survol du secondaire plus net. `PageHeader` :
  `variant="display"`. `EmptyState` : bordure pleine. `PhotoPlaceholder` :
  nouveau.

### Accueil
- Accroche Newsreader 60 px sur deux lignes, chapeau 18 px, deux boutons
  de 48 px, puis trois **règles** du produit en chiffres de titrage
  (0 CHF, 60 jours, 88 %), vérifiables dans les Tarifs et le code.
- Aperçu produit refait en « fenêtre » : barre de titre, mention
  ILLUSTRATION dans la figure et dans la légende, histogramme sobre,
  activité horodatée (« 4 min »), décompte. Ombre `raised` unique.
- Les vraies annonces remontent juste après le héros (critique n° 4).
- « Parcours » et « Comment ça marche » fusionnés en un seul cadre à trois
  colonnes numérotées, chacune avec un fragment « Exemple ».
- Portes et engagements sans cartes : colonnes ouvertes par un filet,
  actions nommées (« Devenir apporteur », pas « Commencer »).
- Un seul sur-titre sur toute la page (au lieu de sept).
- Liens d'inscription remplacés par `/publier` (inscription intégrée).

### Explorer
- Barre de recherche unique : texte + type de transaction (segment encre)
  dans le même champ, anneau de focus sur l'ensemble.
- Une rangée de filtres à hauteur unique (36 px bureau, 44 px mobile).
- Villes en onglets soulignés au lieu de puces ; l'état par défaut n'est
  plus coloré.
- Compteur, « Tout effacer », alerte et tri sur une seule ligne ; sur mobile,
  compteur et tri côte à côte. Le premier bien remonte d'environ 50 px.
- Cartes sans cadre (photo 4:3 à coins de 14 px, liseré intérieur, puces
  claires, cœur blanc sans bordure), titre souligné au survol, faits en
  `.meta-row`. **Plus aucune photo inventée** : placeholder dessiné.
- État vide : un seul bloc, puis l'alerte en dessous.

### Fiche d'un bien
- Méta en ligne (« À vendre · Attique · 5,5 pièces · 168 m² ») au-dessus
  d'un titre Newsreader 40 px ; badges ramenés à la ligne de localisation.
- « Attique » partout (fin de « Penthouse »).
- Prix 40 px, prix au m² et « sans commission d'agence » alignés à droite.
- Faits clés : rangée sans cadre ni icônes, séparateurs verticaux, valeurs
  alignées en haut.
- Sections ouvertes par un filet, titres Newsreader ; description 16 px à
  65 caractères ; équipements sans coche colorée ; chiffres déclarés en
  liste.
- Colonne de contact : le propriétaire d'abord, puis le prix, puis le
  formulaire (inchangé).
- Sans photo : placeholder éditorial au lieu d'une image de banque
  d'images.

### Reste à élever (pour les designers suivants), par priorité
1. **P0 — `coverOf()` affiche encore des photos inventées** hors des écrans
   vitrines : `components/publish/my-listings.tsx` (Mes biens),
   `app/(app)/profil/page.tsx`, l'image de partage
   `explorer/[id]/opengraph-image.tsx`, et les vignettes servies par
   `dashboard-actions`, `demande-actions`, `inquiry-thread-actions`,
   `introduction-actions`. Remplacer par `PhotoPlaceholder` (ou `null`).
2. **Mes biens** : passer de cartes de 400 px à des lignes denses (Linear),
   détails dépliables.
3. **Tableau de bord** : hiérarchie Stripe (un chiffre principal, les
   autres en rangée sans cadre) ; « 0 CHF » en laiton 28 px est trop fort.
4. **Tarifs, Vendre, Apporteurs, Aide** : `PageHeader variant="display"`,
   sections `SectionHeading`, suppression de la carte « mise en avant » des
   Tarifs.
5. **Favoris** : retirer « migration 015 » du texte affiché.
6. **Publier** : aligner le formulaire sur la grille v2 (l'aperçu à droite
   utilise déjà la nouvelle carte).
7. **Demandes, Messages** : états vides sans cadre superflu, alignés à
   gauche.
8. `SafetyTips`, `AffordabilityCard`, `ApporteurCard`, `InquiryForm` :
   passe de finition typographique (non touchés ici : périmètre d'un autre
   chantier).
