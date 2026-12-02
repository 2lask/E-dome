# Laboratoire d'utilisateurs IA d'E-Dome

Une population d'utilisateurs **fictifs** (personas suisses romands) parcourt E-Dome
pour révéler bugs, obstacles et abandons, **sans jamais toucher la production**.
Conception complète : [`docs/LABO-IA.md`](../docs/LABO-IA.md). Ce dossier contient les
étapes 1 à 5 du plan (§8) : socle et garde-fous, module partagé, personas, niveau 1 en
lecture seule, analyse et rapport.

## Lancer

Prérequis : le serveur local tourne sur `http://localhost:3002` (`npm run build` puis `npm start`).

```bash
npm run lab:test                         # tests unitaires (node --test, aucune requête réseau)
npm run lab:run -- --agents 12 --seed 42 --concurrency 5 --minutes 3
npm run lab:report                       # régénère le rapport de la dernière campagne
npm run lab:report -- lab/runs/<horodatage> --compare lab/runs/<autre>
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
| `report/` | rapport HTML statique |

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

## Ce qui attend les décisions du client (étapes 6 et suivantes)

Voir `docs/LABO-IA.md` §9. Sans ces décisions, le labo reste en lecture seule, en visiteur anonyme.

1. **Projet Supabase de test** (ou Supabase local avec Docker) : condition du mode écriture
   (étape 6 : comptes par l'API admin, publication, lien d'apporteur, vente, oracles de
   `test-real.mjs`, registre et `cleanup.mjs`) et du niveau 3.
2. **Clé Anthropic distincte, modèle et budget** : niveau 2 (agents pilotés par Claude,
   interview, juge), étape 7, puis pont N2 → N1 (étape 8).
3. **Niveau 0** (simulation sans navigateur, étape 9) et **niveau 3** (charge k6, étape 10,
   uniquement sur une cible de test).
4. Copilote dans le labo, langues allemande et italienne, machine dédiée au-delà de 10 agents.
