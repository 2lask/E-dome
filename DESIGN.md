# E-Dome — Système de design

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

**Familles** (chargées par `next/font` dans `src/app/layout.tsx`) :

- **Geist** (`font-sans`, défaut) : toute l'interface.
- **Geist Mono** (`font-mono`) : références, identifiants, codes de lien,
  raccourcis clavier. Pas pour les montants : ceux-ci restent en Geist avec des
  chiffres tabulaires.
- `font-serif` est un alias historique qui rend aussi Geist. Ne plus l'utiliser.

**Chiffres tabulaires :** activés sur tout le `body` (`font-feature-settings:
"tnum"`). Ajouter `tabular-nums` explicitement sur les chiffres clés, les
colonnes de tableau et les montants qui changent.

### 2.1 Échelle

| Rôle | Mobile | Bureau (md+) | Graisse | Interligne | Interlettrage | Classes |
|---|---|---|---|---|---|---|
| Titre d'accroche (accueil et pages publiques uniquement, un par page) | 32 px | 48 px | 600 | 1.1 | -0.03em | `text-[32px] md:text-[48px] font-semibold leading-[1.1] tracking-[-0.03em]` |
| Titre de page (h1) | 24 px | 28 px | 600 | 1.2 | -0.02em | `text-[24px] md:text-[28px] font-semibold leading-[1.2] tracking-[-0.02em]` |
| Titre de section (h2) | 18 px | 20 px | 600 | 1.3 | -0.01em | `text-[18px] md:text-[20px] font-semibold leading-[1.3] tracking-[-0.01em]` |
| Titre de carte (h3) | 15 px | 15 px | 600 | 1.4 | -0.01em | `text-[15px] font-semibold leading-snug tracking-[-0.01em]` |
| Chapeau (sous un h1) | 15 px | 15 px | 400 | 1.6 | 0 | `text-[15px] leading-relaxed text-muted-foreground` |
| Corps | 15 px | 14 px | 400 | 1.55 | 0 | `text-[15px] md:text-sm leading-relaxed` |
| Corps des pages publiques | 16 px | 17 px | 400 | 1.6 | 0 | `text-base md:text-[17px] leading-relaxed text-secondary-text` |
| Libellé (champ, colonne, chiffre clé) | 13 px | 13 px | 500 | 1.3 | 0 | `text-[13px] font-medium` |
| Légende, métadonnée | 12–13 px | 12–13 px | 400 | 1.4 | 0 | `text-[13px] text-muted-foreground` / `text-[12px]` |
| Sur-titre | 12 px | 12 px | 600 | 1.3 | 0.06em, majuscules | `eyebrow` (classe globale) |
| Chiffre clé | 24 px | 28 px | 600 | 1 | -0.02em | `text-[24px] sm:text-[28px] font-semibold leading-none tracking-[-0.02em] tabular-nums` |
| Montant dans une ligne | 14–15 px | 14–15 px | 600 | — | 0 | `font-semibold tabular-nums` |

**Règles**

- Deux graisses dans l'interface : 400 et 600 (500 pour les libellés et les
  boutons). Pas de 700, de 800 ni de `font-black`.
- Pas de titre au-delà de 48 px, même sur l'accueil.
- Pas de texte en dégradé, pas d'ombre portée sur du texte, pas de mot coloré en
  or dans un titre. Pour souligner un mot, on n'en souligne aucun.
- Largeur de lecture : `max-w-2xl` (≈ 65 caractères) pour les paragraphes.
- Les sur-titres sont optionnels : un par en-tête au maximum, jamais en
  pastille ni précédés d'un point lumineux.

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
  `p-4 sm:p-5`.
- Grille de cartes : `grid gap-3 sm:gap-4 md:grid-cols-2 lg:grid-cols-3`.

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

### 5.8 Photos d'annonce

- Ratio `aspect-[4/3]` en carte, `aspect-[16/9]` pour l'image principale d'une
  fiche, `object-cover`, `rounded-xl` (ou rayon de la carte en haut seulement).
- Sur une photo, un seul voile pour la lisibilité :
  `bg-gradient-to-t from-black/55 to-transparent` sur le tiers bas, texte blanc.
  Les puces posées sur la photo utilisent `.glass-chip` (fond encre à 62 %,
  sans flou).
- Pas de zoom au chargement, de parallaxe ni de zoom au survol supérieur à
  `scale-[1.02]`.
- Aucune image de remplacement inventée. Sans photo, un fond `bg-subtle` et une
  icône grise.

### 5.9 États vides : `EmptyState`

```tsx
<EmptyState icon={Building2} title="Aucune annonce pour l'instant"
  description="Publiez votre bien gratuitement ; il apparaîtra ici."
  action={{ label: "Publier un bien", href: "/publier" }} />
```

- Carte blanche à bordure en pointillés, icône grise de 24 px **sans pastille**,
  titre 15 px, une phrase, une action secondaire.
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

---

## 7. Interdit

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

## 8. Remplacer l'existant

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

## 9. Rustine provisoire (à supprimer écran par écran)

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

## 10. Contrôle avant de livrer un écran

- [ ] Fond `bg-background`, cartes `bg-card border rounded-xl`, aucune classe
      `.cine*` ni `.v3-*`.
- [ ] Un seul bouton primaire léman par zone ; aucun doré.
- [ ] Le laiton n'apparaît que sur un montant de commission.
- [ ] Titres selon l'échelle (§2.1), deux graisses, `tabular-nums` sur les
      chiffres.
- [ ] Aucun élément de la liste « Interdit » (§7).
- [ ] Animations ≤ 200 ms, aucune en boucle hors chargement.
- [ ] Contraste AA, focus visible (anneau léman), cibles de 44 px sur mobile,
      aucun défilement horizontal à 390 px.
- [ ] Aucun chiffre ni aucune affirmation inventés ; textes en français.
