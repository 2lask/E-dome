# E-Dome — Système de design (version 3, « Graphite & verre », décembre 2026)

> **Direction artistique v3 (5.12.2026), qui prime sur tout ce qui suit.**
> Apple (précision, blancs, hiérarchie) × Stripe (profondeur, compositions en
> couches) × Framer (récit visuel, mouvement) × Linear (interface d'outil
> dense et nette), avec un **verre maîtrisé**. Le résultat doit ressembler à
> un produit dirigé par un studio, jamais à un gabarit SaaS.
>
> **1. Palette.** Neutres froids « graphite » (`--ink #15171b`, `--paper
> #f5f6f8`, `--subtle`, `--line`), matières sombres pour les pages de marque
> (`--obsidian #0a0b0d`, `--anthracite`, `--silver`, `--mist`). **Un seul
> accent : Léman** (`--leman`, et `--leman-bright` sur fond sombre). **Laiton**
> uniquement pour un montant d'argent gagné (commission, cagnotte). Statuts :
> succès, avertissement, erreur. Rien d'autre.
>
> **2. Typographie.** Une famille : **Geist**. Titres de marque `.display-xl/
> -l/-m` en 600, approche très serrée (−0,045 em en 72 px). Interface :
> 13/14/15 px, titres de section 17–20 px 600. Chiffres `.num`. Texte courant
> 65–72 caractères au plus. `.text-silver-gradient` pour un titre sur
> obsidienne (argent, jamais coloré).
>
> **3. Verre.** Classes `.glass` (clair), `.glass-bar` (barres collantes),
> `.glass-dark` (sur obsidienne). **Seulement pour ce qui flotte** : en-têtes
> et barres collantes, barre mobile, menus, dialogues, menu ⌘K, toasts,
> aperçus produit des pages de marque. **Jamais** une carte de contenu, une
> ligne de tableau, un bouton. Contraste AA garanti même sans flou.
>
> **4. Surfaces.** Trois niveaux : papier (fond), surface blanche (carte,
> bordure `--line`, ombre `xs`), verre (flottant). Pages de marque : alterner
> sections claires (`.surface-atmosphere` : lumière très douce) et sections
> **obsidienne** (`.surface-obsidian` : halos froids diffus ≤ 0,18 d'opacité
> + trame fine masquée). Pas de néon, pas de bordure lumineuse, pas de
> dégradé arc-en-ciel, pas d'orbe animée.
>
> **5. Profondeur.** Ombres en couches neutres : `xs` (carte), `card-hover`
> (`.card-lift` au survol d'une carte cliquable : −1 px, bordure plus nette),
> `overlay` (menus, dialogues), `raised` (aperçu produit de marque).
>
> **6. Rayons.** 6 px (petits éléments) · 10 px (contrôles) · 14 px (cartes) ·
> grands aperçus produit de marque jusqu'à 20 px. Boutons d'appel des pages
> de marque : pilule autorisée (`rounded-full`) ; boutons d'outil : 10 px.
>
> **7. Mouvement.** `--ease-out: cubic-bezier(0.22,1,0.36,1)`, 150–300 ms.
> Apparition progressive au défilement (opacité + 8–12 px), une fois, sur les
> pages de marque ; survols nets ; menus et dialogues : fondu + 2 % d'échelle.
> framer-motion est disponible. `prefers-reduced-motion` : tout s'arrête. Pas
> de compteur qui défile, pas d'animation en boucle décorative.
>
> **8. Application (Linear).** Barre latérale nette, densité maîtrisée,
> tableaux lisibles, états vides/chargement/erreur soignés, ⌘K partout.
> L'utilisabilité prime toujours sur l'effet.
>
> **9. Interdits hérités (toujours valables).** Aucune photo inventée
> (`PhotoPlaceholder`/`<Cover>`), aucun chiffre non sourcé, aucun faux
> bouton, aucun « courtier » dans du nouveau code, montants au format suisse
> (« CHF 1'490'000 », « 12'500 CHF »).
>
> Les sections v2 ci-dessous restent valables pour tout ce que la v3 ne
> contredit pas (composants, états, accessibilité, détails suisses).
> **La voix Newsreader est retirée** : `.display-*` rend désormais Geist.

### Composants v3 (kit d'interface et coquille, 5.12.2026)

Tout ce qui suit existe dans le code (`src/app/globals.css`, section « KIT
D'INTERFACE v3 », et `src/components/ui/*`). Les API des composants sont
inchangées ; les ajouts sont signalés.

**Classes du kit** (couche `components`, un utilitaire l'emporte toujours) :

| Classe | Rôle |
|---|---|
| `.glass-menu` | Verre **dense** (blanc 86 %, flou 24 px, liseré encre 8 %) pour ce qui flotte ET porte du texte : menus, dialogues, ⌘K, toasts. Repli à 98 % sans `backdrop-filter`. |
| `.scrim` | Voile des dialogues : encre 32 % + flou de 3 px. |
| `.btn-press` | Enfoncement de 1,5 % à l'appui (jamais au survol) ; coupé par `prefers-reduced-motion`. |
| `.btn-depth` / `.btn-outline-depth` | Relief neutre du primaire (filet clair + ombre courte) ; ombre `xs` du secondaire. |
| `.kbd` / `.kbd-dark` | Touche clavier (⌘K, Échap, ↵, ↑↓). |
| `.sidebar-surface` | Fond de la barre latérale, un ton sous le papier (Linear). |
| `.nav-active` | Entrée de navigation active : surface blanche, liseré 6 %, ombre `xs`. |
| `.segmented-active` | Onglet actif d'un contrôle segmenté. |
| `.hairline-b` / `.hairline-t` | Filet de 1 px (encre 7 %) sous/sur une barre en verre. |
| `.animate-toast-in` | Arrivée d'un toast : 8 px + 2 % d'échelle, 240 ms. |

Couleurs sombres exposées à Tailwind : `text-silver`, `text-mist`,
`bg-obsidian`, `bg-anthracite`, `text-leman-bright`.

**Mouvement.** Les menus (`data-slot="menu-content"`), popovers
(`popover-content`) et dialogues (`dialog-content`) s'ouvrent en **fondu + 2 %
d'échelle** (200 ms, `--ease-out`) depuis leur déclencheur et se ferment en
130 ms ; le voile ne fait qu'un fondu. Tailwind v4 centre avec la propriété
`translate`, donc l'échelle ne casse plus le centrage. Tout composant maison
qui veut ce mouvement pose simplement le `data-slot` correspondant.

**Composants.**

- `Button` : relief du primaire et du danger, ombre `xs` du secondaire,
  enfoncement à l'appui. **Ajouts** : `variant="inverse"` (blanc plein sur
  obsidienne), `variant="outline-inverse"` (secondaire sur obsidienne),
  `size="xl"` (48 px, appel de page de marque ; `rounded-full` pour la pilule).
- `Card` : ombre `xs` par défaut (deuxième niveau de surface). **Ajout** :
  `interactive` → `.card-lift` (−1 px, ombre `card-hover` au survol).
- `Input`, `Textarea`, `NativeSelect`, `Select` : ombre `xs`, l'icône de tête
  passe au léman quand le champ a le focus ; erreur : halo rouge au focus ;
  la saisie automatique garde le fond blanc.
- `Dialog` : `.glass-menu` sur `.scrim`, hauteur bornée à l'écran (défilement
  interne), titre 17 px, bouton Fermer de 32 px (44 px sur mobile).
- `DropdownMenu` : `.glass-menu`, entrées de 32 px (40 px sur mobile)
  arrondies à 10 px, survol encre 6 %, séparateurs encre 7 %, raccourcis en
  `.kbd`, coche léman.
- `Tabs` : segmenté avec `.segmented-active` et rail liseré ; souligné avec
  survol `--line-strong` ; le panneau apparaît en fondu.
- Toasts : `.glass-menu`, `role="status"` poli, au-dessus de la barre
  d'onglets sur mobile, bouton « Fermer la notification ».
- `Table` : en-tête 36 px, lignes plus calmes, marges de bord 16 px.
- `EmptyState` : l'icône est posée dans une **tuile neutre** de 40 px
  (surface, liseré, ombre `xs`) — jamais une pastille colorée.
- `PageHeader` : titre 26/30 px, approche −0,028 em, chapeau ≤ 65 caractères.
- `StatCard` : ombre `xs`, valeur en `.num`, approche −0,03 em.
- `Switch`, `Progress` : courbes `--ease-out`, pouce à ombre douce.
- `Skeleton` : `rounded-md` par défaut, `aria-hidden`.

**Coquille.**

- Barre latérale : `.sidebar-surface`, recherche posée comme un champ blanc
  avec ⌘K en `.kbd`, entrée active `.nav-active` (icône léman), « Publier un
  bien » en primaire avec relief.
- Barres mobiles (haut et onglets) : **verre** `.glass-bar` + filet fin
  (remplace « blanches, opaques, sans flou » du §5.12 v2).
- Menu ⌘K : `.glass-menu` sur `.scrim`, entrées de 44 px, icône dans une
  tuile neutre qui passe au léman quand l'entrée est active, touches `.kbd`,
  pied de raccourcis masqué sur mobile.
- Chargement d'une page (`(app)/loading.tsx`) : silhouette d'une page type
  (en-tête, rangée de chiffres, cartes) au lieu d'une animation Lottie.
- Erreur (`(app)/error.tsx`) : carte `role="alert"`, tuile neutre, référence
  de l'erreur si elle existe, « Réessayer » en secondaire.
- 404 (`app/not-found.tsx`) : `.surface-atmosphere`, titre `.display-l`,
  « Explorer » (primaire) et « Retour à l'accueil ».

**Écran d'accès** (`app/auth/layout.tsx`) : à gauche le formulaire, net, sur
blanc à lumière `.surface-atmosphere`, titres 28/32 px ; à droite un panneau
**obsidienne** collant (titre argent `.text-silver-gradient`, règles cochées
en `--leman-bright`, aperçu produit en `.glass-dark` rayon 20 px marqué
« Illustration »). Sur mobile, le formulaire d'abord, le panneau ensuite
(sans l'aperçu sous 640 px).

**Reste à faire.** `(app)/onboarding/page.tsx` (ancien parcours modal) n'a
reçu que sa coquille (surface, marque, titres) : son contenu utilise encore
des `var(--…)` en classes arbitraires et des pastilles d'icône ; à refaire
avec `Card`, `Button` et `Progress`. Le §5.12 v2 (barres mobiles opaques,
voile sans flou) est remplacé par ce qui précède.

---

## Version 2 (historique, complétée par la v3 ci-dessus)

> **Ce qui change avec la v2** (critique complète : `docs/CRITIQUE-DESIGN.md`)
>
> 1. **Deux voix typographiques.** Geist pour l'interface ; **Newsreader**
>    (titrage éditorial) pour les titres de marque : accueil, pages publiques,
>    fiche d'un bien. Classes `.display-xl`, `.display-l`, `.display-m` (§2).
> 2. **Les polices sont enfin appliquées.** Les variables de next/font étaient
>    posées sur `<body>` alors que `:root` les référence : tout le site
>    s'affichait en police système. Elles sont désormais sur `<html>`.
> 3. **Moins de cadres.** Le cadre est réservé à ce qui se manipule
>    (formulaire, aperçu produit, annonce en liste dense). Les sections
>    d'une page de marque se posent sur la grille, ouvertes par un filet (§3.5).
> 4. **La photo est l'objet.** Carte d'annonce sans cadre, photo 4:3 à coins
>    de 14 px, texte posé dessous (§5.8). **Jamais d'image de remplacement** :
>    `PhotoPlaceholder` (§5.14).
> 5. **Détails suisses** : chiffres tabulaires `.num`, espaces insécables,
>    méta en ligne `.meta-row` (§2.4).
> 6. **Iconographie plus fine** : trait 1,75 par défaut (§7.1).
> 7. **États** : actif perceptible, focus, chargement, vide, erreur (§6.1).
> 8. **Classes maison en couche `components`** : un utilitaire (`md:hidden`)
>    l'emporte toujours (corrige le compteur « 1 / 6 » visible sur bureau).
>
> Écrans de référence, refaits selon la v2 : l'accueil visiteur
> (`components/home/*`), l'Explorer (`listing/explorer-view.tsx`,
> `listing-card.tsx`) et la fiche d'un bien (`app/(app)/explorer/[id]`).

Référence unique pour refaire les écrans un par un. Tout ce qui suit existe déjà
dans le code : tokens dans `src/app/globals.css`, composants dans
`src/components/ui/`. Si un besoin n'est pas couvert ici, on étend le système
(ici et dans le code) avant de l'inventer dans une page.

**L'intention.** Un outil financier et immobilier sérieux, dans la lignée de
Stripe, Mercury, Ramp ou Linear dans sa version sobre. Clair, calme, précis. La
hiérarchie vient de la typographie et de l'espace, pas de la lumière. Si un
élément attire l'œil, c'est parce qu'il est important, jamais parce qu'il brille.

---

## 0. Les trois règles qui priment sur tout

1. **Un seul thème, clair.** Fond blanc cassé chaud, surfaces blanches, texte
   encre. Aucune classe `dark` n'est posée sur `<html>`, et il ne faut pas en
   rajouter. Les variantes `dark:` encore présentes dans le code sont inertes :
   on les supprime quand on touche un fichier.
2. **Une seule couleur d'accent : le Léman.** Elle sert aux actions
   principales, aux liens, à la sélection, au focus et à la navigation active.
   Rien d'autre n'est coloré, sauf les statuts.
3. **Le laiton n'est pas une couleur de marque.** Il sert uniquement à écrire un
   **montant de commission**, en texte ou dans un petit badge. Jamais de bouton
   doré, de carte dorée, de dégradé doré ni de pastille dorée.

---

## 1. Couleurs

Toutes les valeurs sont des variables CSS sur `:root`, exposées en classes
Tailwind par `@theme inline`. **Dans le code, on n'écrit jamais de couleur en
hexadécimal** (`text-[#e3b85c]`, `bg-[#0b0a08]`…) : on utilise un token.

### 1.1 Neutres (légère teinte chaude)

| Token | Valeur | Classe Tailwind | Usage |
|---|---|---|---|
| `--paper` / `--background` | `#f7f6f3` | `bg-background`, `bg-paper` | Fond de page |
| `--surface` / `--card` | `#ffffff` | `bg-card`, `bg-surface` | Cartes, champs, barres, menus |
| `--subtle` / `--muted` | `#f0eee9` | `bg-subtle`, `bg-muted` | Survol, rail d'un segmenté, en-tête de tableau, badge neutre |
| `--line` / `--border` | `#e4e1da` | `border` (défaut), `border-border` | Bordures de carte, séparateurs |
| `--line-strong` | `#d3cfc6` | `border-border-strong` | Bordure au survol, bouton secondaire |
| `--input` | `#9a9489` | `border-input` | Bord des champs de saisie |
| `--ink` / `--foreground` | `#1c1b18` | `text-foreground`, `text-ink` | Texte principal, titres, chiffres |
| `--text-secondary` | `#4a4640` | `text-secondary-text` | Texte de corps secondaire, navigation inactive |
| `--muted-foreground` | `#6b665e` | `text-muted-foreground` | Légendes, libellés, métadonnées |

### 1.2 Accent : Léman

| Token | Valeur | Classe | Usage |
|---|---|---|---|
| `--leman` / `--primary` / `--ring` | `#0d5f58` | `bg-primary`, `bg-leman`, `text-leman` | Bouton primaire, lien, icône active, anneau de focus |
| `--leman-hover` | `#0a4b45` | `hover:bg-leman-hover` | Survol du primaire |
| `--leman-soft` | `#e7f1ef` | `bg-leman-soft` | Fond d'un élément sélectionné, badge d'accent |
| `--leman-border` | `#b7d3ce` | `border-leman-border` | Bordure d'un élément sélectionné |
| `--leman-text` | `#0b5049` | `text-leman-text` | Texte léman posé sur `--leman-soft` |

### 1.3 Montant de commission : laiton (usage restreint)

| Token | Valeur | Classe | Usage autorisé |
|---|---|---|---|
| `--laiton` | `#86590b` | `text-laiton` | Le chiffre d'une commission (« 12'500 CHF ») |
| `--laiton-soft` | `#f8f0dd` | via `Badge variant="prime"` | Fond du petit badge de commission |
| `--laiton-border` | `#e8d6ad` | via `Badge variant="prime"` | Bordure de ce badge |

Rien d'autre n'est doré : ni les titres, ni les sur-titres, ni les icônes, ni
les boutons, ni les cartes, ni les séries de graphiques.

### 1.4 Statuts

| Statut | Couleur pleine (point, icône) | Fond doux | Texte sur fond doux | Classes prêtes |
|---|---|---|---|---|
| Succès | `--success` `#177245` | `--success-soft` `#e6f4ea` | `--success-text` `#14532d` | `chip-success-soft`, `StatusBadge tone="success"` |
| Avertissement | `--warning` `#a14a06` | `--warning-soft` `#fcf0dc` | `--warning-text` `#7a3a08` | `chip-warning-soft`, `tone="warning"` |
| Erreur | `--danger` `#b42318` | `--danger-soft` `#fdeceb` | `--danger-text` `#8f1d12` | `chip-danger-soft`, `tone="danger"` |
| Info / neutre | `--muted-foreground` | `--subtle` | `--text-secondary` | `chip-info-soft`, `tone="neutral"` |

« Info » n'a pas de couleur propre : c'est le neutre. Pas de bleu, pas de
violet, pas de rose.

### 1.5 Contrastes vérifiés (WCAG 2.1)

Ratios calculés sur les valeurs ci-dessus.

| Paire | Ratio | Niveau |
|---|---|---|
| Encre sur blanc / sur fond | 17,2 / 15,9 | AAA |
| Texte secondaire sur blanc / sur fond | 9,4 / 8,7 | AAA |
| Gris légende sur blanc / sur fond / sur `--subtle` | 5,7 / 5,3 / 4,9 | AA |
| Léman sur blanc / sur fond | 7,5 / 7,0 | AAA |
| Blanc sur léman (bouton primaire) | 7,5 | AAA |
| Blanc sur léman survolé | 10,0 | AAA |
| `--leman-text` sur `--leman-soft` | 8,1 | AAA |
| Laiton sur blanc / sur `--laiton-soft` | 6,1 / 5,4 | AA |
| Succès, avertissement, erreur (texte) sur leur fond doux | 8,0 / 7,7 / 7,8 | AAA |
| Couleur pleine succès / avertissement / erreur sur blanc | 6,0 / 6,0 / 6,6 | AA |
| Blanc sur erreur (bouton danger) | 6,6 | AA |
| Bord de champ `--input` sur blanc | 3,0 | AA composant (1.4.11) |
| Anneau de focus léman sur blanc | 7,5 | AA composant |

**À ne pas faire :** du texte en `#8a857c` ou plus clair (3,4:1, réservé aux
éléments décoratifs ou désactivés) ; du `text-muted-foreground` sous 12 px ;
du texte léman sur un fond léman plus foncé que `--leman-soft`.

---

## 2. Typographie

**Deux voix, pas plus** (chargées par `next/font` dans `src/app/layout.tsx`,
variables posées sur `<html>`) :

- **Geist** (`font-sans`, défaut) : toute l'interface, tous les chiffres,
  tous les libellés, les titres des écrans d'outil (tableau de bord, listes,
  réglages).
- **Newsreader** (`--font-display`, classes `.display-*`) : la voix
  éditoriale. **Pourquoi elle :** un sérif de presse à taille optique (axe
  `opsz` 6–72) ; en grand, ses empattements s'affinent et l'approche se
  resserre, ce qui donne le registre « immobilier de qualité » (catalogue,
  revue) sans maniérisme ni effet de mode. Graisse 500 uniquement. Un seul
  fichier variable, auto-hébergé, `display: swap`. **Réservée** aux titres de
  marque : h1 de l'accueil et des pages publiques, titres de section de ces
  pages, titre et sections de la fiche d'un bien, grands chiffres de règle
  de l'accueil (« 0 CHF », « 60 jours »). **Jamais** pour un prix, un
  montant, un libellé, un bouton, un écran d'outil.
- **Geist Mono** (`font-mono`) : références, identifiants, codes de lien,
  raccourcis clavier. Pas pour les montants.
- `font-serif` est un alias historique qui rend Geist. Ne plus l'écrire.

### 2.1 Échelle

| Rôle | Mobile | Bureau (md+) | Famille · graisse | Interligne | Approche | Classe |
|---|---|---|---|---|---|---|
| Accroche (accueil, un par page) | 40 px | 60 px | Newsreader 500 | 1.04 / 1.02 | -0.022 / -0.026em | `display-xl` |
| Titre de marque (page publique, fiche d'un bien) | 30 px | 40 px | Newsreader 500 | 1.1 / 1.08 | -0.018 / -0.02em | `display-l` (ou `PageHeader variant="display"`) |
| Titre de section de marque | 26 px | 32 px | Newsreader 500 | 1.15 / 1.12 | -0.015em | `display-m` |
| Titre de section de la fiche | 24 px | 26 px | Newsreader 500 | 1.2 | -0.015em | voir `Section` de la fiche |
| Titre d'écran d'outil (h1) | 24 px | 28 px | Geist 600 | 1.2 | -0.022em | `PageHeader` |
| Titre de section d'outil (h2) | 18 px | 20 px | Geist 600 | 1.3 | -0.01em | `text-[18px] md:text-[20px] font-semibold` |
| Titre de carte (h3) | 15–17 px | 15–17 px | Geist 600 | 1.35 | -0.012em | `CardTitle` |
| Prix principal (fiche) | 32 px | 40 px | Geist 600 `.num` | 1 | -0.025em | |
| Prix de carte | 17 px | 17 px | Geist 600 `.num` | 1.2 | -0.015em | |
| Chiffre clé | 24 px | 28 px | Geist 600 `.num` | 1 | -0.02em | `StatCard` |
| Chapeau de marque | 17 px | 18 px | Geist 400 | 1.6 | 0 | `text-[17px] md:text-[18px] text-secondary-text` |
| Corps | 15 px | 14–15 px | Geist 400 | 1.55 | 0 | |
| Corps long (description d'un bien) | 16 px | 16 px | Geist 400 | 1.7 | 0 | `max-w-[65ch]` |
| Libellé | 13 px | 13 px | Geist 500 | 1.3 | 0 | |
| Légende, méta | 12.5–13.5 px | idem | Geist 400 | 1.4 | 0 | `text-muted-foreground` |
| Sur-titre | 12 px | 12 px | Geist 600, capitales | 1.3 | 0.06em | `eyebrow` |
| Étiquette de figure (« Illustration », « Exemple ») | 11 px | 11 px | Geist 600, capitales | 1 | 0.08em | |

### 2.2 Règles

- Contraste d'échelle : entre deux niveaux successifs, au moins 1,25 ×. Le
  h1 d'accroche (60 px) n'est pas un h1 d'outil (28 px) : c'est voulu.
- Graisses : 400, 500, 600. Newsreader toujours en 500. Pas de 700+.
- **Un sur-titre par page au maximum**, en tête de page. Les sections n'en
  ont pas : leur titre suffit.
- Largeur de lecture : `max-w-[65ch]` pour un texte long, `max-w-[34rem]`
  pour un chapeau.
- `text-wrap: balance` sur les titres et `pretty` sur les paragraphes sont
  posés globalement (couche base).
- Pas de texte en dégradé, d'ombre portée sur du texte, de mot coloré dans un
  titre.

### 2.3 Chiffres

- `.num` = chiffres tabulaires et alignés (`tnum` + `lnum`). Sur tout prix,
  montant, compteur, colonne. `tabular-nums` reste accepté.
- Les chiffres restent en **Geist**, même dans une page éditoriale.
  Exception unique : les trois règles du produit sous l'accroche de
  l'accueil, en Newsreader.

### 2.4 Typographie suisse et ponctuation

| Cas | Forme | Code |
|---|---|---|
| Milliers | apostrophe : `1'490'000` | `formatNumber()` (jamais `toLocaleString`) |
| Prix d'un bien | `CHF 1'490'000` (devise devant) | `chfPrice()` |
| Montant dans une phrase, commission | `12'500 CHF` (devise derrière) | `formatCHF()` |
| Unité | espace insécable : `168 m²`, `12 %`, `13'112 CHF` | `\u00a0` ou `&nbsp;` |
| Prix et loyer | jamais coupés | `whitespace-nowrap` sur le bloc du prix |
| Pièces | virgule : `5,5 pièces` | `formatRooms()` |
| Localité | NPA puis commune : `2000 Neuchâtel` | `formatLocality()` |
| Guillemets | « … » avec espaces | |
| Méta en ligne | `5,5 pièces · 168 m² · 4e étage` | `<p class="meta-row">` + un `<span>` par fait : le point médian est posé par CSS |
| Fourchette | tiret demi-cadratin : `1–24` | |
| Vocabulaire | « Attique » (pas « Penthouse »), « salle d'eau », « régie », « NPA » | |

---

## 3. Espacement et grille

Base 4 px. On n'utilise que l'échelle Tailwind : 1, 1.5, 2, 3, 4, 5, 6, 8, 10,
12, 16, 20, 24.

### 3.1 Coquille de l'application

- Barre latérale fixe de 240 px sur bureau (`md+`), blanche, bordure à droite.
- Sur mobile : barre du haut de 56 px, barre d'onglets en bas de 62 px (+ zone
  sûre).
- Zone de contenu : `px-4 py-6 md:px-8 md:py-8` (déjà posé par `AppShell`).

### 3.2 Largeur de contenu

| Type de page | Conteneur |
|---|---|
| Écrans de l'application (tableau de bord, listes, réglages) | `mx-auto w-full max-w-6xl` (1152 px) |
| Formulaires, lecture, publication | `mx-auto w-full max-w-3xl` (768 px) |
| Pages publiques (accueil, tarifs, vendre…) | `mx-auto w-full max-w-6xl`, texte en `max-w-2xl` |
| Connexion / inscription | colonne de 420 px (`max-w-[420px]`) |

### 3.3 Rythme vertical

| Entre… | Espace | Classe |
|---|---|---|
| En-tête de page et premier bloc | 32 px | `mb-8` sur `PageHeader` |
| Deux sections d'une page applicative | 40 px | `space-y-10` |
| Titre de section et son contenu | 16 px | `mb-4` |
| Cartes d'une grille | 16 px (12 px sur mobile) | `gap-3 sm:gap-4` |
| Sections d'une page publique | 64 px / 96 px | `py-16 md:py-24` |
| Éléments d'un formulaire | 20 px | `space-y-5` ; libellé → champ : `mb-1.5` |

### 3.4 Cartes

- Padding : `p-5 sm:p-6` (20/24 px). Carte dense (ligne, chiffre clé) :
  `p-4 sm:p-5`. Appel final d'une page de marque : `p-7 md:p-10`.
- Grille de cartes d'application : `grid gap-3 sm:gap-4 md:grid-cols-2 lg:grid-cols-3`.
- **Grille d'annonces** (sans cadre) : `grid gap-x-6 gap-y-9 sm:grid-cols-2
  lg:grid-cols-3 lg:gap-y-11`. L'espace vertical plus grand que l'horizontal
  sépare les annonces sans filet.

### 3.5 Composition des pages de marque (v2)

- **Le cadre se mérite.** Sur une page de marque, une section se pose sur la
  grille, ouverte par un filet (`border-t`) : titre `display-m`, chapeau,
  contenu. Un cadre (`Card`) seulement pour : un formulaire, un aperçu
  produit, un groupe d'étapes à comparer (un seul cadre, colonnes séparées
  par `divide-x`), l'appel final.
- **Colonnes éditoriales** : chaque colonne ouverte par un filet de 1 px
  (règles, engagements) ou de 2 px quand toute la colonne est un lien
  (portes d'entrée ; le filet passe à l'encre au survol).
- **Ordre type** : accroche + preuve produit → preuve réelle (les biens) →
  explication (un seul parcours) → orientation (portes) → engagements →
  appel final.
- **Alignement optique** : le haut de l'aperçu produit s'aligne sur le
  sur-titre ; l'action d'une section s'aligne sur la ligne de base du
  chapeau (`md:items-end`).
- **Héros** : colonnes `minmax(0,1.08fr) minmax(0,1fr)`, écart 64 px ; le
  texte n'excède pas 34rem.

---

## 4. Rayons, bordures, ombres

**Trois rayons, pas plus**

| Rayon | Valeur | Classe | Pour |
|---|---|---|---|
| Petit | 6 px | `rounded-md` | Badges, puces, petits boutons, cases |
| Contrôle | 10 px | `rounded-lg` | Boutons, champs, menus, segmentés |
| Carte | 14 px | `rounded-xl` | Cartes, panneaux, boîtes de dialogue, photos |

Plus `rounded-full` pour les avatars et les compteurs ronds. Les classes
historiques `rounded-2xl`, `rounded-3xl` et `rounded-4xl` sont ramenées à 14 px
dans le thème. Dans du code neuf, écrire `rounded-xl`. Pas de
`rounded-[1.25rem]`, de `rounded-[28px]` ni d'autres valeurs arbitraires.

**Bordures**

- 1 px, `border` (= `--line`) partout. Au survol d'un élément cliquable :
  `hover:border-border-strong`.
- Champs : `border-input`. Sélection : `border-leman-border`.
- Pas de bordure en pointillés, sauf pour un état vide ou une zone de dépôt.

**Ombres : deux, neutres, presque invisibles**

| Ombre | Valeur | Classe | Pour |
|---|---|---|---|
| `xs` | `0 1px 2px rgb(28 27 24 / .05)` | `shadow-xs` | Bouton actif d'un segmenté, pouce d'un interrupteur |
| `overlay` | `0 12px 32px -8px rgb(28 27 24 / .16), 0 2px 6px -2px rgb(28 27 24 / .06)` | `shadow-overlay` | Menus, popovers, boîtes de dialogue, toasts |

| `raised` | `0 1px 2px rgb(28 27 24 / .04), 0 16px 40px -20px rgb(28 27 24 / .18)` | `shadow-raised` | **Uniquement** l'aperçu produit d'une page de marque (accueil) |

Les cartes n'ont **pas** d'ombre : la bordure suffit. `shadow-sm` et `shadow`
valent `xs` ; `shadow-md`, `-lg`, `-xl` et `-2xl` valent `overlay`. Aucune
ombre colorée.

---

## 5. Composants

Importer depuis `@/components/ui/*`. Les exemples sont du code réel.

### 5.0 En-tête de page : `PageHeader`

```tsx
import { PageHeader } from "@/components/ui/page-header";

<PageHeader
  className="mb-8"
  eyebrow="Espace membre"          // facultatif
  title="Mes biens"
  description="Vos annonces, leurs vues et leurs demandes."
  actions={<Button asChild><Link href="/publier">Publier un bien</Link></Button>}
/>
```

- Posé directement sur le fond de page. **Pas de bandeau sombre, de carte
  autour du titre, d'aurore, de halo ni d'icône en pastille.**
- Une seule action primaire à droite, au plus une secondaire (`variant="outline"`).
- Les chiffres clés vont dessous, dans une `StatGrid` (§5.10).
- `variant="compact"` : sous-page ou panneau (20 px).
- `variant="display"` (v2) : titre Newsreader `display-l` et chapeau de
  marque, pour les pages publiques.
- Pages publiques : même structure. Le titre d'accroche (§2.1) est permis, avec
  le chapeau en `text-base md:text-[17px]` et deux boutons au maximum.

### 5.1 Carte : `Card`

```tsx
<Card>
  <CardHeader className="border-b">
    <CardTitle>Demandes récentes</CardTitle>
    <CardDescription>Les 30 derniers jours.</CardDescription>
    <CardAction><Button variant="ghost" size="sm">Tout voir</Button></CardAction>
  </CardHeader>
  <CardContent className="pt-5 sm:pt-6">…</CardContent>
</Card>
```

- `rounded-xl border bg-card`, sans ombre, padding 20/24 px.
- Carte cliquable : tout le bloc est un `<Link>` avec
  `transition-colors hover:border-border-strong`. Pas de translation, de
  remontée ni de halo au survol.
- Pas de carte dans une carte : à l'intérieur, on sépare par `divide-y` ou par
  un fond `bg-subtle` arrondi `rounded-lg`.

### 5.2 Boutons : `Button`

| Rôle | Code | Rendu |
|---|---|---|
| Primaire (une action principale par zone) | `<Button>` | Fond léman, texte blanc |
| Secondaire | `<Button variant="outline">` | Fond blanc, bordure `--line-strong` |
| Discret (barres d'outils, actions de ligne) | `<Button variant="ghost">` ou `variant="secondary"` | Sans fond ou fond `--subtle` |
| Danger (action irréversible) | `<Button variant="destructive">` | Fond erreur, texte blanc |
| Lien | `<Button variant="link">` | Texte léman, souligné au survol |

- Tailles : `default` 40 px (44 px minimum sur mobile), `sm` 36 px (bureau
  uniquement, barres denses), `lg` 44 px (pages publiques), `icon` 40 px
  (44 px sur mobile).
- Rayon 10 px, `font-medium` en 14 px. Icône de 16 px à gauche, ou une flèche à
  droite pour une action qui mène ailleurs.
- `accent` et `prime` existent encore mais sont des alias du primaire. Ne plus
  les écrire.
- **Interdit :** bouton doré, dégradé, reflet, ombre colorée,
  `hover:-translate-y-*`, `scale` au survol.

### 5.3 Champs : `Input`, `Textarea`, `Select`, `Label`

```tsx
<div className="space-y-1.5">
  <Label htmlFor="prix">Prix de vente</Label>
  <Input id="prix" inputMode="numeric" trailing={<span className="pr-2 text-[13px] text-muted-foreground">CHF</span>} />
  <p className="text-[12px] text-muted-foreground">Prix affiché sur l'annonce.</p>
</div>
```

- 40 px de haut (44 px sur mobile), `rounded-lg`, `border-input`, fond blanc,
  texte 15 px sur mobile (évite le zoom iOS), 14 px dès `md`.
- Focus : bordure léman et anneau `ring-[3px] ring-leman/15`. Erreur :
  `aria-invalid="true"` (bordure rouge) et message en `text-[12px] text-danger`.
- Libellé toujours visible au-dessus (pas de libellé flottant ni de libellé
  remplacé par l'indication de saisie).

### 5.4 Badges et statuts : `Badge`, `StatusBadge`

```tsx
<StatusBadge tone="success" dot>En ligne</StatusBadge>
<StatusBadge tone="warning">À compléter</StatusBadge>
<Badge variant="prime">Commission 12'500 CHF</Badge>
<Badge variant="leman">Sélectionné</Badge>
<Badge>Appartement</Badge>
```

- 22 px de haut, `rounded-md`, 12 px `font-medium`. Fond doux et texte foncé du
  même statut.
- Le point (`dot`) est un repère plein de 6 px, **statique** : pas de
  pulsation, d'onde (`animate-ping`) ni de halo.
- `Badge variant="prime"` est le seul composant doré autorisé.

### 5.5 Onglets, segmentés, filtres

```tsx
// Basculer une VUE : contrôle segmenté
<Tabs defaultValue="30">
  <TabsList><TabsTrigger value="7">7 j</TabsTrigger><TabsTrigger value="30">30 j</TabsTrigger></TabsList>
</Tabs>

// Naviguer entre SECTIONS : onglets soulignés
<TabsList variant="line">…</TabsList>

// Filtres à bascule
<FilterChip active={x} onClick={…} count={3}>Avec commission</FilterChip>
```

- Segmenté : rail `bg-subtle` `rounded-lg p-1`, onglet actif `bg-card shadow-xs`.
- Souligné : trait léman de 2 px sous l'actif, texte encre ; inactifs en gris.
- Filtre actif : `bg-leman-soft border-leman-border text-leman-text`. Un filtre
  « commission » n'est **pas** doré.

### 5.6 Tableaux : `Table`

- En-tête `bg-subtle/60`, libellés 12 px gris `font-medium`, sans majuscules.
- Lignes de 48 px environ (`py-3`), séparées par `border-b`, survol `bg-subtle/50`.
- Chiffres et montants alignés à droite (`text-right tabular-nums`).
- Sur mobile, un tableau de plus de trois colonnes devient une liste (§5.7).

### 5.7 Listes : `DataRow`

- Une ligne = élément visuel facultatif (avatar 32 px, miniature 48 px
  `rounded-md`) · titre 14 px `font-medium` · sous-titre 12–13 px gris ·
  à droite un montant, un statut ou une flèche.
- Liste dans une carte : `divide-y` sans bordure par ligne ; liste autonome :
  `DataRow` bordées avec `space-y-2`.

### 5.8 Photos d'annonce et carte d'un bien (v2)

**Ratios** : `aspect-[4/3]` pour une carte ; mosaïque de fiche à
`md:h-[min(58vh,520px)]` (une grande + quatre vignettes, gouttière 8 px),
`aspect-[4/3]` puis `sm:aspect-[16/9]` sur mobile ; vidéo `aspect-video`.
`object-cover`, coins `rounded-xl`.

**Carte d'un bien (`ListingCard`)** — référence Airbnb :

- Pas de cadre autour de la carte : la photo est l'objet, le texte se pose
  dessous (`pt-3.5`), sur le fond de la page. Un liseré intérieur
  `ring-1 ring-inset ring-ink/[0.06]` garde un bord net aux photos claires.
- Lecture : **prix** (17 px, 600, `.num`) avec le badge de commission à
  droite · **titre** (15 px, une ligne) · **localité** (13.5 px, gris) ·
  **faits** en `.meta-row` (13 px).
- Sur la photo : au plus deux puces **claires** `.photo-chip` (transaction
  ou statut, vidéo), en haut à gauche ; le cœur en haut à droite, rond blanc
  sans bordure. `.glass-chip` (sombre) reste pour les profils et la galerie.
- Survol : la photo grandit de 2 % (`scale-[1.02]`, 200 ms), le titre se
  souligne d'un trait `--line-strong`. Focus : anneau léman décalé de 4 px.
- Une légende sur une photo : voile `from-black/55` sur le tiers bas
  uniquement si un texte s'y pose ; sinon aucun voile.
- **Aucune image de remplacement inventée** : voir §5.14.
### 5.9 États vides : `EmptyState`

```tsx
<EmptyState icon={Building2} title="Aucune annonce pour l'instant"
  description="Publiez votre bien gratuitement ; il apparaîtra ici."
  action={{ label: "Publier un bien", href: "/publier" }} />
```

- Carte blanche à bordure **pleine** (v2 ; les pointillés sont réservés aux
  zones de dépôt et à la place libre « Votre bien ici »), icône grise de
  20 px **sans pastille**, titre 15 px, une phrase, une action secondaire.
- **Un seul bloc par état vide.** Recherche sans résultat : l'état vide
  (avec les filtres à retirer), puis l'alerte « Prévenez-moi » dessous.
- Pas d'illustration, d'emoji ni de faux exemple.

### 5.10 Chiffres clés : `StatCard`, `StatGrid`

```tsx
import { StatCard, StatGrid } from "@/components/ui/stat-card";

<StatGrid>
  <StatCard label="Vues (30 j)" value={formatNumber(views)} />
  <StatCard label="Demandes" value={String(leads)} hint="dont 2 via un apporteur" />
  <StatCard label="Commission proposée" value="12'500 CHF" tone="commission" />
</StatGrid>
```

- Libellé 13 px gris, valeur 24/28 px `font-semibold tabular-nums`, note 12 px.
- `tone="commission"` : valeur en laiton (texte). `tone="accent"` : valeur en
  léman, pour un seul chiffre par rangée au maximum.
- **Jamais de chiffre inventé.** Une donnée absente s'affiche « — ». Pas de
  compteur qui défile (`AnimatedNumber` affiche désormais la valeur directement).
- Pas d'icône en pastille colorée. Une icône de 14 px grise devant le libellé
  est tolérée (`icon={Eye}`).

### 5.11 Graphiques

- Série principale : `--chart-1` (léman). Séries secondaires : `--chart-2`
  `#7fa9a3` (léman clair), `--chart-3` `#57534c` (encre douce), `--chart-4`
  `#a8a29a`, `--chart-5` `#d3cfc6`.
- Une série = un aplat ou un trait de 2 px. Pas de dégradé sous la courbe au-delà
  d'un aplat léman à 8 % d'opacité. Pas de lueur (`drop-shadow`), pas de point
  qui pulse.
- Axes et grilles en `--line`, étiquettes 12 px grises, valeurs `tabular-nums`.
- Les commissions dans un graphique restent en léman ou en neutre : le laiton
  n'est pas une couleur de série.
- Pas d'animation d'entrée des barres ou du tracé.

### 5.12 Coquille

- Barre latérale (`app-sidebar.tsx`) : blanche, `border-r`. Entrée active :
  `bg-subtle` avec une icône léman. Inactives : `text-secondary-text`.
  « Publier un bien » est le primaire de la coquille. L'encart visiteur est un
  bloc `bg-paper` bordé avec deux boutons (primaire et secondaire).
- Barres mobiles (`mobile-bars.tsx`) : blanches, opaques, sans flou. Cibles de
  44 px. Pastille de compteur léman.
- Menus (`dropdown-menu.tsx`) et dialogues : `bg-card border rounded-xl
  shadow-overlay`, voile `bg-ink/40` sans flou.

### 5.13 Pagination et liste déroulante : `Pagination`, `NativeSelect`

```tsx
<Pagination page={2} pageCount={7} hrefFor={(n) => `/explorer?page=${n}`} label="Pages de résultats" />
<NativeSelect aria-label="Trier" value={tri} onChange={…}><option value="recents">Plus récents</option></NativeSelect>
```

- `Pagination` : de vrais liens (une page se partage), `aria-current="page"`
  sur la page courante (fond `--leman-soft`, texte `--leman-text`),
  « Précédent » et « Suivant » en secondaire, désactivés à 50 % d'opacité aux
  extrémités. Sur mobile, ces deux boutons et « Page 2 sur 7 » ; sur bureau,
  les numéros avec des points de suspension. Cibles de 44 px sur mobile.
- `NativeSelect` : un `<select>` natif au gabarit d'un champ (§5.3), chevron
  gris. À préférer au `Select` composé quand une liste simple suffit.

### 5.14 Sans photo : `PhotoPlaceholder`

```tsx
import { PhotoPlaceholder } from "@/components/ui/photo-placeholder";

<div className="relative aspect-[4/3] overflow-hidden rounded-xl">
  <PhotoPlaceholder decorative label="Pas encore de photo" />           {/* carte */}
</div>
<PhotoPlaceholder size="lg" label="Le propriétaire n'a pas encore ajouté de photos" caption="2013 Colombier" /> {/* fiche */}
```

- Fond `--subtle`, façade dessinée au trait `--line-strong`, légende grise.
  Remplit son parent (`absolute inset-0`) : le parent fixe le ratio.
- `decorative` dans une carte (la localité est déjà lue dessous) ; sinon
  `role="img"` et un libellé.
- `coverOf()` renvoie la 1re photo du bien, ou une **chaîne vide** : plus
  jamais d'image de banque d'images. Les champs `cover` des actions
  serveur (`dashboard-actions`, `demande-actions`, `inquiry-thread-actions`,
  `introduction-actions`, `link-message-actions`) suivent la même règle.
- Pour afficher une couverture qui peut être vide, `<Cover>` :

```tsx
import { Cover } from "@/components/ui/cover";

<Cover src={p.cover} className="aspect-[4/3] w-full rounded-xl" />        {/* carte */}
<Cover src={lead.cover} compact className="h-10 w-14 rounded-md" />       {/* vignette */}
```

  La photo si elle existe, sinon `PhotoPlaceholder` (ou, en `compact`, la
  façade seule). La `className` fixe taille, ratio et rayon. Un `<img>`
  resté avec un `src` vide s'affiche en aplat `--subtle` (filet de sécurité
  dans `globals.css`), mais c'est un état transitoire : passer à `<Cover>`.

---

## 6. Mouvement

- **Rare et fonctionnel.** Seuls changent la couleur, la bordure et l'opacité
  au survol (150 ms), l'ouverture d'un menu ou d'une boîte de dialogue
  (fondu et `scale(.98→1)`, 180 ms), l'arrivée d'un toast (8 px, 200 ms), et le
  changement de page (fondu de 150 ms, sans déplacement).
- Courbe : `--ease-out` (`cubic-bezier(.2,0,0,1)`), durées `--dur-fast`
  (150 ms) et `--dur` (200 ms). Jamais au-delà de 200 ms.
- **Une seule boucle autorisée :** l'indicateur de chargement (`.skeleton`).
- `.live-in` (bref fond léman sur une ligne qui vient d'arriver, une seule fois)
  est conservé.
- `prefers-reduced-motion` coupe tout (déjà géré globalement).
- Pas de révélation au défilement : le contenu est visible au repos. `Reveal`,
  `RevealGroup` et `RevealItem` rendent désormais l'élément tel quel.
- **Micro-interactions utiles (v2)** : la flèche d'un lien « qui mène
  ailleurs » avance de 2 px au survol (`group-hover:translate-x-0.5`, la
  flèche seulement, jamais le bouton) ; la photo d'une carte grandit de 2 % ;
  le filet d'une colonne-lien passe à l'encre.

### 6.1 États

| État | Rendu |
|---|---|
| Survol | Couleur, bordure ou fond un cran plus marqué (150 ms). Bouton secondaire : fond `--paper`, bordure plus sombre |
| Actif (appui) | Un cran plus sombre que le survol, sans déplacement (`active:` sur `Button`) |
| Focus clavier | Anneau léman 2 px, décalé de 2 px (4 px autour d'une photo) ; champ : bordure léman + halo `ring-leman/15` |
| Sélectionné | Segmenté : fond encre, texte papier (barre de recherche) ou fond blanc `shadow-xs` sur rail `--subtle` ; onglet souligné : trait encre de 2 px |
| Chargement | `.skeleton` à la silhouette exacte ; mise à jour en place : contenu à 60 % d'opacité + « Mise à jour… » avec `Loader2` |
| Vide | `EmptyState` (§5.9) |
| Erreur | Bloc `role="alert"` : icône erreur 16 px, titre 15 px, phrase, « Réessayer » secondaire |
| Désactivé | 50 % d'opacité, curseur interdit |

---

## 7. Iconographie

### 7.1 Règles

- lucide-react, **trait 1,75** par défaut (posé globalement sur
  `svg.lucide`). 16 px dans le texte et les boutons, 14 px devant un libellé
  de 13 px, 20 px pour un état vide ou une colonne d'engagements.
- Gris (`text-muted-foreground`) par défaut. Léman seulement pour une icône
  d'état actif ou de lien.
- **Parcimonie** : une icône doit aider à scanner. Pas d'icône devant chaque
  fait clé d'une fiche, pas d'icône dans une coche colorée par ligne.

## 8. Interdit

On ne l'écrit pas, et on le retire quand on touche un écran qui en contient :

- halos, aurores, faisceaux et taches de lumière (`radial-gradient` décoratif,
  `blur-2xl` sur un élément décoratif) ;
- glow et `box-shadow` colorées (`shadow-[0_0_…]`, `shadow-[…rgb(217_164_65…)]`),
  `drop-shadow` lumineux ;
- dégradés décoratifs (fonds `from-… via-… to-…`, filets lumineux
  `from-transparent via-… to-transparent`, fondus vers le noir) ;
- bordures animées ou tournantes (`v3-beam`, `glowRing`, `conic-gradient`) ;
- pastilles « LED », points qui pulsent, ondes (`animate-ping`, `live-dot`
  animé, `.ping`) ;
- texte en dégradé (`bg-clip-text text-transparent`, `.cine-gold`) ;
- grain, bruit, grille de points ou de lignes en fond ;
- verre dépoli (`backdrop-blur`) sur une surface de contenu ;
- icônes dans des pastilles colorées à répétition (une liste de fonctionnalités
  n'a pas besoin d'une pastille par ligne : une icône grise de 16 px, ou rien) ;
- emojis dans l'interface ;
- lévitation, rotation, bandeau défilant, parallaxe, compteurs qui défilent,
  reflet qui traverse un bouton ;
- couleurs en hexadécimal dans les classes, or ou turquoise ;
- variantes `dark:` dans du code neuf, et classe `dark` sur `<html>`.

---

## 9. Remplacer l'existant

| Ancien | Remplacer par |
|---|---|
| `MemberHero` (`components/demandes/member-hero.tsx`) | `PageHeader` + `StatGrid` / `StatCard`. Le composant est déjà ramené à ce rendu ; dans un écran refait, écrire directement les deux composants. |
| `heroBtnLight` / `heroBtnGlass` | `<Button>` / `<Button variant="outline">` |
| `CinematicHero`, `CineBento`, `CineCard` (`components/home/`) | Section d'accueil sobre : `PageHeader` en taille d'accroche, deux `Button`, puis une capture réelle du produit ou des `Card` d'explication. Pas d'aperçu animé. |
| `.cine` (section ou panneau sombre) | Rien (fond de page), ou `Card` si un cadre est nécessaire |
| `.cine-glass`, `.cine-card` | `Card` |
| `.cine-gold` (texte or) | Texte normal. Un montant de commission : `text-laiton` |
| `.cine-btn-gold` | `<Button>` |
| `.cine-btn-light` | `<Button variant="outline">` |
| `.cine-aurora`, `.cine-grid`, `.v3-orb`, `.v3-spot`, `.v3-dots`, `.v3-grain`, `.v3-trace`, `.v3-fade-to-page` | Supprimer l'élément |
| `.cine-marquee` (bandeau défilant) | Liste statique de 3 ou 4 faits (`ul` en grille), ou rien |
| `.v3-eyebrow` | `<p className="eyebrow">` |
| `.v3-heading` | Titre normal (§2.1) |
| `.v3-beam` + `.v3-beam__inner` | `Card` |
| `.v3-card`, `SpotlightCard`, `SpotlightLink` (`ui/motion/spotlight.tsx`) | `Card` ; carte cliquable : `<Link className="rounded-xl border bg-card p-5 transition-colors hover:border-border-strong">` |
| `SpotlightCard` (`components/marketing/spotlight-card.tsx`) | `Card` |
| `GlowCard` + `CardHead` (`components/dashboard/glow-card.tsx`) | `Card` + `CardHeader` / `CardTitle` / `CardDescription` / `CardAction` |
| `AnimatedNumber` | La valeur formatée, directement |
| `LiveBadge` | `<StatusBadge tone="success" dot>En direct</StatusBadge>` |
| `.v3-icon`, `.v3-icon--gold` (pastille d'icône) | Icône lucide de 16 px `text-muted-foreground`, sans cadre, ou pas d'icône |
| `.v3-sheen` | Rien |
| `Reveal`, `RevealGroup`, `RevealItem` | L'élément HTML directement |
| `.glow-card`, `.glass-chip--gold` | `Card` ; `.glass-chip` uniquement sur une photo |
| `.hero-rise`, `.hero-zoom`, `styles.breathe/ping/spin/float/beamX/beamY/glowRing` | Rien |
| Montants en `text-[#f7d488]`, `text-[#f0c977]` | `text-laiton` |
| Accents en `text-[#e3b85c]`, `text-[#f2c66b]`, `text-[#5fd3c4]`… | `text-leman`, ou `text-muted-foreground` pour un sur-titre |
| `bg-gradient-to-br from-laiton-soft … to-card` (carte « prime ») | `Card`, avec le montant en `text-laiton` ou un `Badge variant="prime"` |
| Barres `from-laiton/70 to-laiton` | `bg-leman` (ou `bg-chart-2` pour une seconde série) |
| `bg-laiton text-white` (bouton doré) | `<Button>` |
| Icônes dans `bg-laiton-soft` / `bg-leman-soft` en pastille ronde | Icône grise sans pastille |

---

## 10. Rustine provisoire (à supprimer écran par écran)

Pour que tout le site passe au clair **sans** réécrire chaque page tout de
suite, la fin de `globals.css` contient une couche de compatibilité, marquée
« RUSTINE PROVISOIRE ». Elle :

1. dans `.cine`, `.cine-glass` et `.cine-card`, rend `text-white` en encre,
   `text-white/…` en gris, `bg-white/…` en `--subtle`, `border-white/…` en
   `--line`, et les fonds sombres codés en dur (`bg-[#0…]`, `bg-[#1…]`) en
   blanc. Un élément posé sur une photo à l'intérieur d'un `.cine` peut s'en
   exclure avec la classe `on-photo` ;
2. partout, remplace les couleurs or et turquoise codées en dur par le léman
   (ou le laiton pour les montants), et neutralise les fonds dorés ;
3. supprime les surfaces et dégradés laiton, convertit les barres laiton en
   léman et les boutons `bg-laiton` en primaire ;
4. masque les halos radiaux et les filets lumineux, aplatit le texte en
   dégradé, retire les ombres colorées et les `drop-shadow` lumineux.

Ces règles s'appuient sur des sélecteurs d'attribut (`[class*="…"]`). Elles
sont volontairement larges et un peu brutales. **Un écran refait selon ce
document ne doit plus en dépendre** : quand plus aucun fichier n'utilise
`.cine*`, `.v3-*`, de couleur hexadécimale ni de dégradé laiton, on supprime la
section entière.

---

## 11. Contrôle avant de livrer un écran

- [ ] Fond `bg-background`, cartes `bg-card border rounded-xl`, aucune classe
      `.cine*` ni `.v3-*`.
- [ ] Un seul bouton primaire léman par zone ; aucun doré.
- [ ] Le laiton n'apparaît que sur un montant de commission.
- [ ] Titres selon l'échelle (§2.1), deux graisses, `tabular-nums` sur les
      chiffres.
- [ ] Aucun élément de la liste « Interdit » (§8).
- [ ] Animations ≤ 200 ms, aucune en boucle hors chargement.
- [ ] Contraste AA, focus visible (anneau léman), cibles de 44 px sur mobile,
      aucun défilement horizontal à 390 px.
- [ ] Aucun chiffre ni aucune affirmation inventés ; textes en français.
- [ ] Aucune image par défaut sur une annonce (`PhotoPlaceholder`).
- [ ] Voix juste : Newsreader seulement sur un titre de marque ; Geist ailleurs.
- [ ] Un sur-titre par page au plus ; le cadre seulement pour ce qui se manipule.
- [ ] Chiffres en `.num`, unités et devises avec espace insécable.
