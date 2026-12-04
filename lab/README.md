# Laboratoire d'utilisateurs IA d'E-Dome

Une population d'utilisateurs **fictifs** (personas suisses romands) parcourt E-Dome
pour révéler bugs, obstacles et abandons, **sans jamais toucher la production**.
Conception complète : [`docs/LABO-IA.md`](../docs/LABO-IA.md). Ce dossier contient les
étapes 1 à 5 du plan (§8) : socle et garde-fous, module partagé, personas, niveau 1 en
lecture seule, analyse et rapport ; et l'étape 9 : le **niveau 0**, une simulation de
population sans navigateur (voir plus bas).

## Lancer

Prérequis : le serveur local tourne sur `http://localhost:3002` (`npm run build` puis `npm start`).

```bash
npm run lab:test                         # tests unitaires (node --test, aucune requête réseau)
npm run lab:run -- --agents 12 --seed 42 --concurrency 5 --minutes 3
npm run lab:design                       # audit design et accessibilité (4 agents + balayage, 1440 et 390 px)
npm run lab:report                       # régénère le rapport de la dernière campagne
npm run lab:report -- lab/runs/<horodatage> --compare lab/runs/<autre>
npm run lab:sim:compare -- --agents 10000 --seed 42   # niveau 0 : sans serveur (voir plus bas)
```

Options de `lab:run` :

| Option | Défaut | Rôle |
|---|---|---|
| `--agents` | 12 (max 200) | taille de la population |
| `--seed` | 42 | graine : même graine = même population, mêmes décisions |
| `--concurrency` | 5 (max 10 sur ce poste) | navigateurs en parallèle |
| `--minutes` | 5 (max 30) | durée maximale de la campagne |
| `--target` | `http://localhost:3002` | uniquement `localhost` ou `127.0.0.1` |
| `--verify-events` | non | compte `property_events` avant et après (lecture REST, clé de service lue dans `.env.local`, jamais affichée) |
| `--inject-bug` | non | mode de test : erreurs console et exceptions injectées sur `/tarifs` et `/aide`, lien mort ajouté sur `/aide`, un agent sur quatre commence par une URL inexistante. Rien n'est modifié dans `src/`. |
| `--no-report` | non | n'écrit pas le rapport à la fin |
| `--design-audit` | non | audit design des pages visitées (voir « Audit design ») |
| `--design-sweep` | non | après les agents, balaie les pages publiques connues à chaque largeur auditée (implique `--design-audit`) |
| `--widths` | `1440,390` | largeurs auditées (`config/limits.json`, section `design`) |

Sorties, dans `lab/runs/<horodatage>/` (ignoré par git) :
- `events.jsonl` : journal au schéma du §5.1, un événement par ligne ;
- `summary.json` : agrégats (problèmes, entonnoirs, pages, abandons, comparaison) ;
- `rapport.html` : rapport autonome, à ouvrir hors ligne ;
- `shots/` : captures des pages problématiques (20 au plus par campagne).

## Garde-fous

Vérifiés au démarrage (refus avec le code de sortie 2) :
- **Liste blanche** (`config/targets.json`) : la cible doit être `localhost` ou `127.0.0.1`.
- **Refus de la production** : `*.vercel.app`, `*.vercel.com`, `*.netlify.app`, `*.pages.dev` et l'hôte de `NEXT_PUBLIC_SITE_URL` sont interdits, quel que soit le mode.
- **Aucun e-mail réel** : refus si `RESEND_API_KEY` est définie dans l'environnement, dans `.env.local` ou dans `lab/.env.lab` (la valeur n'est jamais affichée).
- **Mode lecture seul** : `--mode ecriture` exige `LAB_ALLOW_WRITES=1` **et** une cible de test reconnue ; il n'existe pas encore (étape 6).
- **Plafonds** (`config/limits.json`) : concurrence 10 au plus, 30 minutes au plus, 40 pas par session, 5 actions par seconde au total.
- **Arrêt d'urgence** : créer le fichier `lab/STOP` (sondé chaque seconde) ou `Ctrl+C`. Le labo refuse de démarrer tant que `lab/STOP` existe : supprimez-le pour relancer.

Pendant l'exécution, dans chaque navigateur (`page.route` au niveau du contexte) :
- toute requête autre que `GET`/`HEAD` est coupée ;
- les server actions (en-tête `Next-Action`), `/api/*` (dont `/api/track` et `/api/ai/*`), `/admin`, `/auth/callback` sont coupés, même en GET ;
- vers Supabase, seules les lectures publiques (`/storage/v1/object/public/`, `GET /rest/v1/`) passent ; toute écriture est coupée ;
- tout autre hôte est coupé (seul `cdnjs.cloudflare.com` est autorisé en lecture, pour la bibliothèque d'animation) ; les WebSocket sont coupés ;
- chaque requête coupée est journalisée `blocked_request` (« bloquée par le labo ») et **jamais** comptée comme problème ; les erreurs qu'elle provoque dans la page (« Failed to fetch ») sont marquées `labInduced` et exclues ;
- disjoncteur : arrêt automatique si plus de 20 % de réponses 5xx sur une minute.

Les agents ne créent aucun compte, ne se connectent pas, ne soumettent aucun formulaire :
les boutons d'envoi (`type=submit`, « Envoyer », « Créer mon compte », « Publier le bien »…)
sont exclus des actions possibles, et les champs de mot de passe ne sont jamais remplis.

**Inscription intégrée** (décembre 2026). `/publier` est ouvert aux visiteurs : on remplit
l'annonce, le compte est demandé dans une boîte de dialogue au clic sur « Publier le bien ».
Favoris, alertes et « Recommander » ouvrent la même boîte sur place, au lieu d'envoyer vers
`/auth`. Au niveau 1, « Publier le bien » (sur `/publier`) et « Créer mon compte gratuit »
(module « Recommander ») restent interdits de clic, mais l'agent peut les **choisir** comme
action virtuelle `intent` : l'événement `signup_dialog` (`opened: false`) marque le mur, sans
rien presser. Une boîte réellement ouverte (cœur, alerte) est détectée (`opened: true`).
Un vendeur ou un bailleur qui atteint la boîte au clic sur « Publier le bien » a **atteint son
intention, bloquée par la lecture seule** : drapeau `publishBlocked`, étape « inscription » de
son objectif, et la session se termine en `blocked` (raison `inscription_au_publier`), jamais
en abandon. L'étalonnage relit de la même façon les journaux antérieurs (vendeur arrêté au mur
de publication `/auth?redirect=/publier`).

## Ce que fait chaque partie

| Dossier | Contenu |
|---|---|
| `config/` | liste blanche, plafonds, bruit toléré, routes connues (publiques, membres, parquées) |
| `core/` | environnement, garde-fous, PRNG à graine, journal JSONL, registre, chemins |
| `shared/supabase-admin.mjs` | **copie** des helpers de `scripts/test-real.mjs` (`rest`, `mkUser`, `jwtOf`, `login`, nettoyage) et `countRows`. `test-real.mjs` n'est pas modifié ; il pourra importer ce module une fois `npm run test:real` revérifié. |
| `personas/` | générateur reproductible : rôle (acheteur, locataire, propriétaire vendeur, bailleur, apporteur, curieux) par quotas exacts, âge, canton et localité romands, aisance numérique corrélée à l'âge, appareil (mobile dominant sous 35 ans), patience, tolérance, méfiance, curiosité, littératie immobilière, habitudes, frustrations, accessibilité, 8 % d'archétypes extrêmes. E-mails `lab-<campagne>-<i>@example.com`, téléphones fictifs `+41 00 000 xx xx`, langue `fr-CH`. |
| `policies/` | objectifs avec oracle (découvrir, trouver un bien, comprendre la vente, la mise en location, l'apport), décision ε-gloutonne + softmax, patience, frustration, abandon, remplissage de champs sans soumission |
| `observers/` | console, `pageerror`, réponses 4xx/5xx du même hôte, requêtes échouées |
| `runner/` | `browser-agent.mjs` (un agent = un contexte Playwright), `campaign.mjs` (CLI) |
| `analysis/` | signatures, gravité, entonnoirs, couverture, abandons, comparaison |
| `report/` | rapport HTML statique (feuille de style `REPORT_CSS` partagée avec le niveau 0), vue design |
| `sim/` | niveau 0 : graphe du site, moteur à pas de temps, scénarios, étalonnage, rapport de simulation |

### Niveau 1 en lecture seule (implémenté)

Chaque agent ouvre un contexte isolé (taille d'écran, tactile, langue et fuseau tirés du
persona ; la basse vision simule un zoom de 200 %). Il entre par l'accueil ou par un lien
direct, lit les actions visibles (liens, boutons, champs, listes ; limitées à la fenêtre
modale si une est ouverte), choisit selon ses objectifs et son caractère, lit la page avec
un délai « humain », cherche et filtre dans l'Explorer, ouvre des fiches, remplit le
formulaire de contact sans l'envoyer.

Problèmes détectés : erreurs console et exceptions, réponses 4xx/5xx, éléments introuvables,
actions sans effet (8 s), boucles (même état 3 fois sur les 6 dernières arrivées), pages
lentes (> 3 s bureau, > 4 s tablette, > 5 s mobile), pages sans `h1`, liens morts (chaque
lien interne découvert est vérifié en GET local à la fin), abandons (frustration, patience,
boucle, absence de progrès) avec leur page et leurs derniers événements.

### Rapport

Vue d'ensemble et synthèse en 5 lignes, problèmes regroupés et classés (bloquant, majeur,
mineur) avec captures, entonnoirs par rôle et objectif, couverture des pages et lenteurs,
transitions entre pages, tableau filtrable des agents avec leur frise, abandons, requêtes
bloquées, comparaison avec la campagne précédente de même population.

## Audit design et accessibilité (`--design-audit`, `npm run lab:design`)

Désactivé par défaut. Activé, chaque page distincte (URL normalisée, `/explorer/[id]` compte
une fois) est auditée **une fois par largeur** (1440 et 390 px), par le premier agent qui
l'atteint ; `--design-sweep` complète ensuite les pages publiques de `config/routes.json` et
une fiche d'annonce. En mode audit, les écrans bureau et tablette des agents passent à 1440 px ;
les largeurs non auditées (basse vision, 195 ou 720 px) ne le sont pas. Un seul `page.evaluate`
par page (quelques dizaines de ms), après le chargement, les polices et 700 ms de stabilisation.

| Règle | Mesure | Gravité |
|---|---|---|
| Contraste | WCAG AA 4,5:1 (3:1 grand texte), couleurs effectives : fonds remontés et composés (alpha, opacité), textes invisibles, coupés, désactivés ou `aria-hidden` ignorés. Texte sur image, dégradé, calque superposé, filtre : **indéterminable**, compté à part | < 1,5 bloquant ; écart ≥ 1 majeur ; sinon mineur |
| Cible tactile (390 px seulement) | 44 × 44 px ; zone d'un champ = champ + libellé ; liens dans une phrase et zones agrandies par pseudo-élément exclus | < 24 px sans espacement (WCAG 2.5.8) majeur ; sinon mineur |
| Texte trop petit | < 12 px, au moins 3 lettres, hors exposants | < 10 px majeur ; sinon mineur |
| Débordement | défilement horizontal de la page (élément fautif le plus externe) ; texte qui sort de sa boîte ; élément en flux plus large que son parent | page majeur ; élément mineur |
| Images | `alt` absent (sauf `role=presentation`, `aria-hidden`) ; cassée (`naturalWidth` 0, hors hôte tiers coupé par le labo) ; déformée (ratio ± 5 %, `object-fit: fill`) | majeur ; déformation ≤ 15 % mineur |
| CLS | `PerformanceObserver` `layout-shift` posé avant le chargement, fenêtres de session, page courante | > 0,25 majeur ; > 0,1 mineur |
| Titres | aucun h1, plusieurs h1, saut de niveau | mineur |
| Champs | aucun nom accessible (aria-labelledby, aria-label, label, title) ; pots de miel exclus | majeur ; indication de saisie seule mineur |
| Cohérence | couleurs de texte et de fond, rayons, police en tête de `font-family`, comparés aux tokens de `src/app/globals.css` lus au démarrage | **cohérence** (avertissement) |

Chaque constat (`design_issue` dans le journal) porte la page, la largeur, un sélecteur CSS
court, l'extrait de texte, la valeur mesurée et la règle attendue ; il est regroupé par
signature `design_<règle>|page|élément` (les deux largeurs fusionnent). Captures ciblées de
l'élément encadré en rouge : 30 par campagne, 4 par page, les plus graves d'abord
(`shots/design-NN.jpg`). Le rapport gagne la vue **Design et accessibilité** : « à corriger
en premier » (regroupé entre pages : une correction de la barre de navigation règle 16 pages),
scores par page et largeur, règles, contrastes indéterminables, problèmes les plus fréquents,
captures, listes complètes. Les constats design ne comptent ni dans les problèmes
fonctionnels, ni dans la frustration des agents, ni dans l'étalonnage du niveau 0.

Fichiers : `observers/design-audit.mjs` (script de page, cache, captures),
`observers/design-math.mjs` (couleurs, contraste, tokens, CLS — fonctions injectées telles
quelles dans la page), `analysis/design-rules.mjs` (libellés, gravités, score),
`runner/design-sweep.mjs` (balayage, même barrière réseau que les agents).

Limites : états au repos seulement (pas de survol, de focus ni de menu ouvert, sauf si un
agent l'a ouvert) ; contraste des champs de saisie et des icônes non mesuré ; zone de clic
réelle inconnue si elle est agrandie autrement que par la boîte ; CLS mesuré jusqu'à l'audit,
pas pendant toute la lecture ; serveur de développement (`next dev`) : quelques styles
peuvent changer pendant une campagne si des fichiers sont modifiés.

## Niveau 0 : simulation de population (`lab/sim/`)

« Si 10 000 utilisateurs différents découvraient E-Dome demain, que se passerait-il ? »
Le niveau 0 fait « découvrir » E-Dome à des milliers de personas, **sans navigateur, sans
réseau, sans LLM et sans Supabase** : un moteur Node à pas de temps (1 pas = 1 heure
simulée), étalonné sur les journaux réels du niveau 1. C'est une **simulation**, pas une
prédiction : le rapport le dit en tête et liste chaque hypothèse.

```bash
npm run lab:sim -- --scenario lancement-pret --agents 10000 --seed 42   # un scénario (+ events.jsonl)
npm run lab:sim:compare -- --agents 10000 --seed 42                     # 5 scénarios + leviers + étalonnage + rapport
npm run lab:sim:calibrate                                               # réétalonne sur lab/runs et compare au niveau 1
npm run lab:sim -- --list                                               # scénarios disponibles
```

Options : `--agents` (défaut 10 000, plafond 100 000), `--seed` (défaut 42), `--scenario`
(run), `--no-journal` (run), `--journal` (compare : écrit aussi le journal). Sorties dans
`lab/runs/sim-<horodatage>/` : `summary.json`, `rapport.html`, `events.jsonl` (niveau 0,
même schéma que le niveau 1, horodatage simulé), `calibration-comparaison.json` (calibrate).
Sur ce poste, `lab:sim:compare` à 10 000 agents prend environ 8 s (5 scénarios, 5 leviers,
étalonnage compris).

| Fichier | Rôle |
|---|---|
| `sim/model/site.mjs` | graphe d'états : pages publiques (dont `/publier`), auth et membres (`src/lib/nav.ts`, `config/routes.json`), liens déclarés, fonctions et migrations requises (014 à 017), sens d'un mur d'inscription selon la page et le rôle, forme du mur (`wallKind` : page `/auth`, boîte sur place, ou formulaire `/publier` d'abord), points d'entrée, étape « découverte » par rôle |
| `sim/model/assumptions.mjs` | **registre des paramètres** : chaque valeur porte sa source (« mesuré au niveau 1 », « hypothèse », « paramètre du scénario ») et une note |
| `sim/calibration.mjs` | lit `runs/*/events.jsonl` (campagnes complètes, sans bug injecté), en tire transitions par rôle, temps par page, actions par page, incidents, taux de contact, entonnoir mesuré ; comparaison N1/N0 |
| `sim/calibration.json` | étalonnage versionné (régénéré par `lab:sim:calibrate`) ; contient κ et la grille qui l'a choisi |
| `sim/engine.mjs` | moteur : agents = personas du générateur commun (même graine), patience, frustration, boucle, absence de progrès et récupération repris de `policies/decide.mjs` et `policies/goals.mjs` ; murs d'inscription, confirmation d'e-mail, marché, alertes, réseau d'apporteurs |
| `sim/scenarios/*.json` | scénarios (héritage `extends`, leviers à un facteur) |
| `sim/scenarios.mjs` | lecture, fusion, validation stricte (clé inconnue = erreur) |
| `sim/report.mjs` | rapport HTML comparatif |
| `sim/cli.mjs` | commandes `run`, `compare`, `calibrate` |

**Scénarios** : `aujourdhui` (1 annonce, confirmation bloquante, migrations absentes),
`lancement-pret` (confirmation non bloquante, migrations appliquées, 30 annonces à
Neuchâtel et 30 à Lausanne), `lancement-ambassadeurs` (+ 25 apporteurs actifs),
`marche-vide-sans-alertes` / `marche-vide-avec-alertes` (1 annonce puis 2 par jour,
sans ou avec la migration 015). `aujourdhui-lecture-seule` sert à l'étalonnage.

**Comment marche un agent.** Il arrive le premier jour à une heure tirée, entre par
l'accueil, l'Explorer, une page ville, `/apporteurs` ou `/vendre` (poids du niveau 1), ou
directement sur une fiche (attraction des annonces). À chaque page, il choisit la suivante
selon les transitions mesurées au niveau 1 pour son rôle, lissées (α vers la moyenne, β vers
les liens déclarés) et orientées vers ses objectifs par un facteur exp(κ·bonus) qui reprend
la pertinence du niveau 1 (+2 vers une cible, −0,8 vers une page vue). κ est **le seul
paramètre ajusté** (grille, moindres carrés sur les grandes étapes globales). Un clic vers
`/auth/*` est un mur d'inscription ; son sens dépend de la page et du rôle (publier,
recommander, alerte, espace membre). Publier mène d'abord au formulaire `/publier` (ouvert),
puis à la boîte d'inscription au clic sur « Publier le bien » ; recommander depuis une fiche,
créer une alerte ou un favori ouvrent la boîte sur place (pas de visite de `/auth/*`).
Contacter un propriétaire ne demande pas de compte.

**Étalonnage** (`lab:sim:calibrate`) : le scénario `aujourdhui-lecture-seule` (visiteurs
anonymes, inscription impossible, agents qui imitent le niveau 1) est comparé aux sessions
réelles du niveau 1, dans l'échantillon et hors échantillon (étalonné sur les journées
précédentes, comparé à la dernière). Tolérance : ±10 points pour un taux, ±10 % pour une
moyenne. Limites, dites aussi dans le rapport : 91 sessions de **19 personas seulement**
(la population de graine 42 rejouée), agents scriptés et non humains, accord par rôle
mauvais (erreurs qui se compensent), rien de mesuré après un mur d'inscription.

**Déterminisme** : aucune horloge réelle ni `Math.random` ; un agent garde le même flux
aléatoire d'un scénario à l'autre (nombres aléatoires communs), d'où des leviers comparables.
Chaque résultat porte une empreinte (`fingerprint`).

## Ce qui attend les décisions du client (étapes 6 et suivantes)

Voir `docs/LABO-IA.md` §9. Sans ces décisions, le labo reste en lecture seule, en visiteur anonyme.

1. **Projet Supabase de test** (ou Supabase local avec Docker) : condition du mode écriture
   (étape 6 : comptes par l'API admin, publication, lien d'apporteur, vente, oracles de
   `test-real.mjs`, registre et `cleanup.mjs`) et du niveau 3.
2. **Clé Anthropic distincte, modèle et budget** : niveau 2 (agents pilotés par Claude,
   interview, juge), étape 7, puis pont N2 → N1 (étape 8).
3. **Niveau 3** (charge k6, étape 10, uniquement sur une cible de test). Le niveau 0
   (étape 9) est livré ; il gagnera en crédibilité avec les mesures du mode écriture
   (inscription, publication, partage réels) qui remplaceront ses hypothèses.
4. Copilote dans le labo, langues allemande et italienne, machine dédiée au-delà de 10 agents.
