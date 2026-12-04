# Laboratoire d'utilisateurs IA — étude et architecture

> Statut : **étapes 1 à 5 implémentées** (2026-12-02) et **étape 9 (niveau 0) implémentée** (2026-12-04), voir « État d'avancement » en fin de document. Étapes 6 à 8, 10 et suivantes en attente des décisions du §9.
> Périmètre : une population d'utilisateurs artificiels (personas) qui découvrent et utilisent
> E-Dome pour révéler bugs, problèmes d'ergonomie et obstacles, **sans jamais toucher la
> production**.

---

## 0. Ce que le code actuel impose (constats vérifiés dans le dépôt)

| Constat | Fichier | Conséquence pour le labo |
|---|---|---|
| `scripts/test-real.mjs` crée des comptes `e2e-<rôle>-<horodatage>@example.com` via `POST /auth/v1/admin/users` (clé de service, `email_confirm: true`), joue un parcours complet (publier → lien d'apporteur → lead → vente → règlement TWINT déclaré → confirmation), vérifie la RLS, puis supprime biens, règlements, `payout_profiles` et comptes dans un `finally`. | `scripts/test-real.mjs` | Base directe du « bac à comptes » et du nettoyage du labo. Ses fonctions `mkUser`, `login`, `jwtOf`, `rest` sont à extraire dans un module partagé. |
| Les appels à la clé de service portent le User-Agent `edome-e2e-tests` : Supabase refuse une clé secrète accompagnée d'un User-Agent de navigateur. | `test-real.mjs`, `tests/e2e/publish-flow.spec.ts` | Le labo garde deux canaux séparés : HTTP « admin » (UA neutre) et navigateur Playwright. |
| `publish-flow.spec.ts` est désactivé tant que `E2E_SUPABASE=1` n'est pas posé, précisément parce qu'il écrit dans la base configurée. | `tests/e2e/publish-flow.spec.ts` | Même principe : le labo **refuse** d'écrire sans drapeau explicite **et** sans cible de test reconnue. |
| Politique RLS `properties_read_all … using (true)` ; aucune colonne de marquage (pas de `is_test`). | `supabase/schema.sql` l.129-130 | Toute annonce créée par un agent dans le projet actuel est **publique** (Explorer, sitemap `src/app/sitemap.ts`, copilote). Le marquage seul ne suffit pas sans modifier les requêtes. |
| E-mails via Resend après la réponse (`notifyUser`) : demande, message, proposition, paiement déclaré… Inactif si `RESEND_API_KEY` / `EDOME_EMAIL_FROM` / `NEXT_PUBLIC_SITE_URL` manquent. | `src/lib/email/notify.ts` | Le serveur du labo doit tourner **sans** `RESEND_API_KEY` (vérifié au démarrage). |
| L'inscription par l'écran `/auth/inscription` passe par Supabase Auth, qui envoie lui-même un e-mail de confirmation. | `src/app/auth/inscription` | Les agents ne s'inscrivent **jamais** par l'interface sur un projet qui a un SMTP actif ; comptes créés par l'API admin, ou projet de test avec confirmation désactivée. |
| `/api/track` écrit des événements (`property_events`) avec la clé de service ; `/api/ai/chat` consomme la clé Anthropic (quota en mémoire, `src/lib/ai/entitlements.ts`). | `src/app/api/track/route.ts`, `src/app/api/ai/chat/route.ts` | Les visites d'agents faussent les statistiques réelles si elles visent le projet actuel ; le Copilote doit être neutralisé ou budgété dans le labo. |
| Navigation : 7 entrées dans `NAV` (Accueil, Explorer, Tableau de bord, Demandes, Messages, Mes biens, Gagner), dont 4 `memberOnly`. Environ 80 pages sous `src/app/(app)/`, plusieurs « parquées » (redirigées, cf. `smoke.spec.ts`). | `src/lib/nav.ts` | Source de vérité pour la carte des parcours ; les pages parquées servent d'oracle (une redirection attendue n'est pas un bug). |
| Playwright 1.63 installé ; l'API expose `locator.ariaSnapshot()`, les événements `pageerror`, `console`, `requestfailed`, `response`, et `page.route()`. | `node_modules/playwright-core` | Tout ce qu'il faut pour les niveaux 1 et 2, sans nouvelle dépendance. |
| Copilote : `@anthropic-ai/sdk`, modèle `AI_MODEL` (défaut `claude-opus-5-5`), boucle d'outils, repli serveur. La clé n'existe qu'en production (Vercel). | `src/lib/ai/provider.ts` | Le niveau 2 réutilise le même SDK, avec sa propre clé et son propre budget ; un mode sans LLM est obligatoire. |

---

## 1. Comparaison des projets étudiés

Les informations ci-dessous viennent des pages GitHub ou de la documentation officielle consultées le 2026-12-02. Ce qui n'a pas pu être vérifié est signalé.

| Projet | Ce qu'il fait réellement | Licence | Langage / dépendances | Utilité pour E-Dome | Limites | Verdict |
|---|---|---|---|---|---|---|
| **MiroFish** (666ghj/MiroFish) | « Moteur de prédiction par essaim » : à partir d'un matériau de départ (actualités, projet de loi…), construit un graphe (GraphRAG), génère des personas, lance une simulation sociale **sur OASIS** (deux plateformes en parallèle), puis un « ReportAgent » rédige une prédiction ; on peut discuter avec les agents. | **AGPL-3.0** | Backend Python 3.11–3.12 (uv), frontend Node 18+ (framework non vérifié) ; **Zep Cloud** pour la mémoire (`ZEP_API_KEY`) ; LLM au format SDK OpenAI (recommandé : qwen-plus). | Idées : génération de personas depuis un corpus, rapport de synthèse rédigé par un agent, interview des agents après la simulation. | Ne touche aucune interface web réelle ; tout est simulé. Coûteux (le README conseille moins de 40 tours). Aucune preuve d'exactitude publiée. Zep externe = données envoyées à un tiers. AGPL contaminante si on l'embarque dans un service. | **S'inspirer** (rapport de campagne, interview post-session). **Ne pas intégrer.** |
| **OASIS** (camel-ai/oasis) | Simulateur de réseau social (type Twitter/Reddit) peuplé d'agents LLM ; état dans une base SQLite locale ; ~23 actions (publier, commenter, aimer, suivre, chercher, ne rien faire…). Annonce jusqu'à un million d'agents. | Apache-2.0 | Python, paquet `camel-oasis`, bibliothèque `camel-ai` ; exemples avec OpenAI (GPT-4o-mini) et tableaux de coûts Qwen. | Modèle de **niveau 0** : un environnement simulé, des agents activés avec une probabilité par pas de temps, un journal d'actions. Utile pour simuler la **diffusion des liens d'apporteur** (qui partage à qui, combien de leads). | Simule *une plateforme fictive*, pas E-Dome : aucune interaction avec notre interface. Coût en jetons proportionnel à agents × probabilité d'activation × pas de temps. Écosystème OpenAI/Qwen, pas Claude par défaut. | **S'inspirer** (boucle pas-de-temps, activation probabiliste, journal). Écarter l'intégration : on réécrit un petit moteur en Node, sans LLM par défaut. |
| **Playwright** (microsoft/playwright) | Automatisation de Chromium, Firefox, WebKit ; traces, captures, vidéos, interception (`page.route`), instantanés d'accessibilité ; serveur MCP `@playwright/mcp` qui pilote le navigateur par instantanés d'accessibilité plutôt que par captures. | Apache-2.0 | Node/TS (aussi Python, .NET, Java). **Déjà installé (1.63).** | Socle des niveaux 1 et 2 : contextes isolés par agent, écoute des erreurs console/réseau, blocage des requêtes interdites, trace par session. | Pas d'« intelligence » : il exécute ce qu'on lui dit. Un navigateur coûte ~100–300 Mo de RAM ; quelques dizaines en parallèle sur un poste Windows. | **Intégrer** (socle). |
| **browser-use** (browser-use/browser-use) | Agent navigateur : le modèle écrit du Python dans un REPL qui pilote Chrome par **CDP** ; navigateur cloud par défaut, ou Chromium local ; « juge » optionnel qui note chaque exécution ; coût renvoyé dans `result.cost_usd`. | MIT | Python ≥ 3.11, Pydantic AI ; `ChatAnthropic` intégré. | Référence pour le niveau 2 : boucle observer-agir, juge de fin de session, comptabilité du coût. | Écosystème Python (notre labo est Node). Le README précise que les restrictions de domaine sont des garde-fous pour un modèle coopératif, **pas un bac à sable**, et que le navigateur local ouvre un port de débogage non authentifié sur 127.0.0.1. Évolue vite (version à épingler). | **S'inspirer** (juge, coût par session). Option d'intégration ultérieure seulement si le niveau 2 maison est insuffisant. |
| **Stagehand** (browserbase/stagehand) | SDK d'automatisation avec primitives `act`, `observe`, `extract` en langage naturel, API de style Playwright ; peut lancer un Chrome local ; cache des actions côté Browserbase. | MIT | TypeScript (aussi Python, Go). Claude utilisable via `ANTHROPIC_API_KEY` et une chaîne `anthropic/<modèle>` (doc v3). | Idée clé : **mettre en cache une action résolue par le LLM** pour la rejouer ensuite sans LLM — c'est exactement le pont entre niveau 2 et niveau 1. | Le cache documenté est **côté serveur Browserbase** (tiers) ; la configuration locale exacte n'est pas documentée clairement pour v3/v4 (à vérifier contre la version installée). Ajoute une dépendance lourde. | **S'inspirer** (cache d'actions local). Ne pas intégrer pour l'instant. |
| **WebArena / VisualWebArena** (web-arena-x/webarena) | Banc d'évaluation : sites auto-hébergés en Docker (boutique, forum, GitLab, carte, wiki), 812 tâches avec configuration JSON et évaluation automatique ; recommande désormais AgentLab/BrowserGym. | Apache-2.0 | Python 3.10+, Docker. | Méthode : **une tâche = un objectif + un oracle vérifiable dans l'état** (la base), réinitialisation entre deux essais. | Conçu pour mesurer des agents sur *leurs* sites, pas pour tester *notre* site ; aucune procédure documentée pour ajouter un site maison. | **S'inspirer** (format de tâche + oracle). Écarter. |
| **BrowserGym + AgentLab** (ServiceNow) | Environnement de type Gym (`reset`/`step`) pour agents web, au-dessus de Playwright ; regroupe MiniWoB, WebArena, VisualWebArena, WorkArena… ; AgentLab lance des campagnes et analyse les traces. | Apache-2.0 (fichier LICENSE vérifié) | Python, `playwright install chromium`. | Modèle d'interface agent ↔ navigateur (observation structurée, espace d'actions borné) et d'analyse de traces. | Se décrit comme « pas un produit grand public » ; chaque banc a sa propre installation ; exemple d'agent sur OpenAI. Python. | **S'inspirer** (boucle `observe → step`, espace d'actions fermé). Écarter l'intégration. |
| **Generative Agents** (Stanford, joonspk-research) | Code de l'article « Interactive Simulacra of Human Behavior » : 25 agents dans « Smallville », flux de mémoire, serveur Django pour visualiser. | Apache-2.0 | Python 3.9, OpenAI uniquement. | Concepts : flux de mémoire, réflexion, planification — utiles pour donner une **continuité** à un persona LLM sur plusieurs sessions. | Code de recherche de 2023, coûteux, 25 agents, OpenAI seulement ; maintenance non confirmée. | **S'inspirer** (mémoire courte résumée entre sessions). Écarter. |
| **TinyTroupe** (Microsoft) | Bibliothèque **expérimentale** de simulation de personnes (`TinyPerson`, `TinyWorld`, `TinyPersonFactory` qui échantillonne des personas depuis des spécifications démographiques, `ResultsExtractor`). Ne pilote pas de navigateur. | MIT | Python 3.10+, OpenAI / Azure OpenAI (Ollama expérimental). | Le **générateur de personas** par plan d'échantillonnage démographique ; l'extraction structurée des réactions ; groupes de discussion simulés sur une maquette ou un texte. | Les auteurs le disent : projet de recherche, API instable, « les personnes simulées font beaucoup d'erreurs », sorties à utiliser pour des idées, pas pour décider. | **S'inspirer** (fabrique de personas, extraction). Écarter. |
| **k6** (grafana/k6) | Outil de charge en Go, scripts JavaScript, scénarios (modèles ouverts/fermés, débit constant…), seuils (ex. `p(99) < 3000`), module navigateur. | **AGPL-3.0** (usage comme outil externe non contaminant pour nos sources) | Binaire Go, scripts JS. | **Niveau 3** : charge HTTP sur les routes clés (pages publiques, `/api/track`, connexion) avec montée progressive et seuils. | Binaire à installer (non présent) ; ne reproduit pas le rendu côté client. | **Intégrer au niveau 3** (recommandé). |
| **Artillery** (artilleryio/artillery) | Charge en Node, avec moteur **Playwright** pour la charge « navigateur réel » ; exécution distribuée (AWS Lambda/Fargate). | MPL-2.0 (certains modules Azure sous BSL) | Node.js, `npm`. | Alternative au niveau 3, réutilisable avec nos scripts Playwright. | Charge navigateur très coûteuse en ressources ; distribution liée à AWS. | **Alternative** au niveau 3 si l'on veut rester 100 % Node. |

**Jugement d'ensemble.** Aucun projet ne fait ce que demande le client : OASIS, MiroFish et TinyTroupe simulent des personnes *sans* toucher l'interface ; browser-use, Stagehand et BrowserGym pilotent un navigateur *sans* modèle de population ni observatoire de campagne. Le bon choix est un **labo maison léger en Node/TypeScript sur Playwright** (déjà là, même langage que l'application, réutilise `test-real.mjs`), qui emprunte :
- à OASIS : la boucle par pas de temps avec activation probabiliste (niveau 0) ;
- à TinyTroupe : la fabrique de personas par plan d'échantillonnage ;
- à BrowserGym et WebArena : l'espace d'actions fermé et les tâches avec oracle dans la base ;
- à Stagehand : le cache d'actions (LLM une fois, rejeu sans LLM) ;
- à browser-use : le juge de fin de session et le coût par session ;
- à MiroFish : le rapport de campagne rédigé et l'interview des agents ;
- et prend **k6** pour la charge.

Pas de Python dans la chaîne principale : une seule pile, un seul `npm`, pas de clé OpenAI, pas de service tiers de mémoire.

---

## 2. Architecture retenue : quatre niveaux

```
            ┌───────────────── lab/config (cible, plafonds, budget, graine) ─────────────────┐
            │                                                                                │
 personas ──┤  N0 simulation      N1 navigateur scripté     N2 navigateur + Claude    N3 charge│
 (graine)   │  Node pur, 10³–10⁵  Playwright, 5–40 //       Playwright + SDK, 1–5 // k6, HTTP│
            │        │                    │                          │                  │    │
            └────────┴──────── journal JSONL commun (lab/runs/<campagne>/events.jsonl) ───┴────┘
                                            │
                                 analyse → rapport HTML statique (+ /admin/labo plus tard)
```

Un **même modèle de persona** et un **même format d'événements** traversent les quatre niveaux. On monte de niveau quand le précédent a trouvé quelque chose à creuser.

### Niveau 0 — simulation statistique et sociale, sans navigateur

- **Ce que c'est** : un moteur Node à pas de temps (1 pas = 1 heure simulée). Il fait tourner des milliers de personas sur un **graphe d'états** dérivé de l'application : pages, transitions possibles, coût en friction de chaque transition, probabilités issues des politiques du §4. Aucun HTTP, aucun LLM.
- **Ce qu'il mesure** : l'entonnoir théorique (visite → compte → publication → lien d'apporteur → lead → vente), la sensibilité aux frictions (« si la publication demande 2 champs de moins, combien de vendeurs en plus ? »), la dynamique sociale de l'apport (nombre de partages et de leads par lien, saturation, effets de réseau) et les **segments à risque** : quels profils abandonnent où. Il sert aussi à choisir quels personas envoyer aux niveaux 1 et 2.
- **Coût** : quasi nul. 10 000 agents × 720 pas tiennent en quelques secondes ou minutes de CPU.
- **Limite** : il ne voit pas l'interface réelle ; ses résultats dépendent des frictions qu'on lui donne. Il est **calibré** par les niveaux 1 et 2 : taux d'échec réels par étape, durées mesurées. C'est un modèle, pas une preuve.

### Niveau 1 — agents navigateur scriptés et stochastiques (Playwright, sans LLM)

- **Ce que c'est** : chaque agent = un `BrowserContext` isolé (cookies propres, viewport et locale tirés du persona) qui suit un **objectif** (§4). À chaque page, la politique choisit une action parmi celles réellement disponibles : liens et boutons visibles, lus par rôles ARIA (`getByRole`) ou par l'instantané `ariaSnapshot()`. Le choix tient compte du persona (exploration ou exploitation, patience, aisance). Les formulaires sont remplis par des **générateurs de données suisses** (localités, prix plausibles par type et canton, numéros fictifs), avec des erreurs volontaires selon l'aisance (prix « 1.5M », champ oublié, double clic).
- **Ce qu'il mesure** : erreurs console et exceptions (`pageerror`), réponses 4xx/5xx, requêtes échouées, éléments attendus introuvables, boucles de navigation, temps morts, temps par étape, taux de réussite par objectif et par profil, captures et traces Playwright à chaque incident. Il rejoue aussi les **oracles** de `test-real.mjs` : commission figée, attribution du lead, RLS.
- **Coût** : CPU et RAM seulement. Environ 150–300 Mo par contexte ; **5 à 10** agents en parallèle sur un portable, **20 à 40** sur une machine dédiée. Aucune dépense de jetons.
- **Limite** : il ne « comprend » pas. Il détecte qu'un bouton manque ou qu'une page plante, pas qu'un libellé est ambigu. Son comportement reste borné par les politiques écrites.

### Niveau 2 — agents navigateur pilotés par Claude (exploration libre, retours qualitatifs)

- **Ce que c'est** : même harnais Playwright, mais la décision est prise par Claude via le SDK `@anthropic-ai/sdk` (déjà une dépendance), en **boucle d'outils maison** :
  - *Observation* : instantané ARIA texte de la page (pas de capture d'écran par défaut), URL, dernières erreurs détectées, objectif, persona.
  - *Outils fermés* : `cliquer(ref)`, `saisir(ref, texte)`, `choisir(ref, option)`, `aller(chemin_relatif)`, `revenir()`, `faire_défiler()`, `noter_ressenti(niveau, raison)`, `signaler_problème(gravité, description)`, `abandonner(raison)`, `terminer(résumé)`.
  - Chaque appel d'outil est **validé par le harnais** (hôte autorisé, action non interdite) avant exécution. Le LLM ne touche jamais le navigateur directement.
  - En fin de session : **interview** du persona (« qu'avez-vous compris de la commission ? qu'est-ce qui vous a fait douter ? ») et **juge** qui classe les problèmes.
- **Ce qu'il mesure** : compréhension (le persona a-t-il compris ce qu'est un apporteur, ce qu'il paiera ?), confiance, vocabulaire mal compris, chemins inattendus, verbatims de frustration. C'est le seul niveau qui produit du **qualitatif**.
- **Coût** : de l'ordre de 2 000 à 6 000 jetons d'entrée par pas (instantané ARIA + persona + historique résumé), avec mise en cache du préfixe stable (consignes, outils, persona). Prix publics Anthropic au 2026-11 (par million de jetons, entrée/sortie) : Claude Opus 5.5 4 $/20 $, Claude Sonnet 5.5 2 $/10 $, Claude Haiku 5.5 0,10 $/0,50 $. Ordre de grandeur pour une session de 40 pas : quelques centimes en Haiku 5.5, de l'ordre de 0,5 à 1 $ en Opus 5.5. À **mesurer** à l'étape 6 avec `usage` renvoyé par l'API avant toute campagne. Budget plafonné par campagne et par session (§7).
- **Limite** : lent (plusieurs secondes par pas), non déterministe, peut « halluciner » un problème. Chaque problème signalé au niveau 2 doit être **reproduit au niveau 1** avant d'entrer dans le rapport comme bug confirmé. Quelques agents en parallèle seulement (1 à 5).
- **Pont vers le niveau 1** (idée Stagehand) : chaque chemin réussi au niveau 2 est enregistré comme **script rejouable** (suite d'actions par rôle et nom accessibles) et entre dans la bibliothèque du niveau 1. Le LLM explore une fois, le rejeu coûte zéro jeton.

### Niveau 3 — charge technique (k6), séparée, jamais sur la production

- **Ce que c'est** : des scripts k6 sur les routes publiques (`/`, `/explorer`, `/explorer/[id]`, `/ville/*`), `POST /api/track`, la connexion, et quelques lectures Supabase en clé anonyme. Exécuteurs à montée progressive : paliers 1 → 5 → 20 → 50 utilisateurs virtuels, arrêt automatique sur seuil (taux d'erreur > 2 % ou p95 > 2 s).
- **Ce qu'il mesure** : latences (p50/p95/p99), taux d'erreurs, seuil de rupture, comportement des quotas Supabase et de la fonction Vercel.
- **Coût** : un binaire local, aucun jeton. Le vrai coût est **chez l'hébergeur** : invocations Vercel, requêtes Supabase. D'où l'exigence d'un environnement de test (§7).
- **Limite** : ne dit rien de l'ergonomie. Ne doit **jamais** cibler le domaine de production ni le projet Supabase partagé. Les simulations sociales à « des milliers d'agents » relèvent du niveau 0, pas du niveau 3.

### Ce qui distingue les cinq notions demandées par le client

| Notion | Où elle vit | Question à laquelle elle répond |
|---|---|---|
| Simulation sociale d'agents | Niveau 0 | « Comment une population se comporterait-elle face à ces mécanismes ? » |
| Interaction réelle avec l'interface | Niveaux 1 et 2 | « Que se passe-t-il vraiment quand quelqu'un clique ? » |
| Tests fonctionnels | Niveau 1 (oracles) + `test:real` existant | « Le résultat attendu est-il dans la base ? » |
| Tests d'expérience utilisateur | Niveau 2 (+ métriques de friction du niveau 1) | « Est-ce compris, rassurant, fluide ? » |
| Tests de charge | Niveau 3 | « Combien d'utilisateurs avant dégradation ? » |

---

## 3. Modèle des personas

### 3.1 Dimensions

| Groupe | Dimension | Valeurs / plage | Effet dans les politiques |
|---|---|---|---|
| Identité (fictive) | prénom, nom, âge, canton, localité, langue | listes suisses ; langue `fr-CH` (+ `de-CH`, `it-CH` plus tard) | données de formulaire, `locale`, fuseau |
| Rôle | `vendeur`, `acheteur`, `locataire`, `apporteur`, `agence`, `curieux` | un principal et un secondaire facultatif | objectifs tirés (§4) |
| Objectif | voir §4 | 1 à 3 par session | condition de réussite |
| Aisance numérique | 0–1 | — | vitesse de lecture, erreurs de saisie, usage de la recherche, recours à l'aide |
| Appareil | `mobile` / `bureau` / `tablette` | pondéré par l'âge | viewport, `hasTouch`, barre mobile |
| Patience | 0–1 | — | budget d'actions et de temps avant abandon |
| Tolérance aux erreurs | 0–1 | — | nombre d'erreurs supportées avant abandon |
| Méfiance (confiance) | 0–1 | — | lit conditions, tarifs et « à propos » avant d'agir ; quitte devant une demande jugée intrusive (TWINT, téléphone) |
| Curiosité (exploration) | 0–1 | — | ε de la politique ε-gloutonne |
| Littératie immobilière | 0–1 | — | comprend « commission », « apporteur », « rendement » sans aide |
| Habitudes | `lit_tout`, `survole`, `cherche_direct`, `clique_au_hasard`, `revient_souvent` | 1 à 2 | ordre de priorité des actions |
| Frustrations déclencheuses | liste : `chargement_lent`, `formulaire_long`, `jargon`, `inscription_forcée`, `erreur_sans_explication`, `prix_flou` | 1 à 3 | multiplicateur de frustration |
| Accessibilité | `aucune`, `basse_vision` (zoom 200 %), `clavier_seul`, `daltonisme` | rare | tests d'accessibilité réels au niveau 1 |
| Rythme | sessions par semaine, heures d'activité | — | niveau 0 (activation par pas de temps) |

### 3.2 Générateur reproductible

- PRNG à graine (`mulberry32` ou `sfc32`, quelques lignes, aucune dépendance). `persona(i) = f(graineCampagne, i)` : la même graine redonne exactement la même population, et chaque persona a sa propre sous-graine, ce qui rend chaque session rejouable.
- **Plan d'échantillonnage** (idée TinyTroupe, sans LLM) : quotas par rôle × âge × aisance × appareil, avec dimensions **corrélées** et non indépendantes. Par exemple, l'aisance baisse en moyenne avec l'âge, avec une forte variance ; le mobile domine sous 35 ans. Tirages par lois Bêta bornées.
- Des **archétypes extrêmes** sont injectés volontairement (5 à 10 %) : patience minimale, aisance minimale, clavier seul. Ce sont eux qui trouvent les bugs.
- En mode LLM seulement, Claude peut **enrichir** un persona tiré (biographie de deux phrases, ton) ; les dimensions numériques restent celles du générateur.
- Tous les noms sont fictifs. Les e-mails sont toujours `lab-<campagne>-<i>@example.com`, domaine réservé par la RFC 2606 qui ne reçoit jamais de courrier. Les téléphones sont dans une plage fictive documentée par le labo.

### 3.3 Exemples (fictifs)

| # | Persona | Rôle / objectif | Traits saillants | Ce qu'il doit révéler |
|---|---|---|---|---|
| 1 | **Monique Perrenoud**, 68 ans, La Chaux-de-Fonds (NE), retraitée, veuve | vendeuse : publier sa maison familiale | aisance 0,2 · tablette · patience 0,7 · méfiance 0,8 · lit tout | jargon (« commission promise », « attester »), formulaire de publication, peur de s'engager |
| 2 | **Luca Bernasconi**, 34 ans, Lugano (TI), ingénieur | acheteur : trouver un 4,5 pièces < 1,2 M | aisance 0,9 · bureau · curiosité 0,3 · cherche directement | filtres d'Explorer, recherche enregistrée, performances |
| 3 | **Aïcha Diallo**, 27 ans, Lausanne (VD), assistante en soins | locataire : un studio près du CHUV | aisance 0,7 · mobile · patience 0,25 | barre mobile, temps de chargement, inscription forcée |
| 4 | **Reto Zimmermann**, 52 ans, Bienne (BE), agent d'assurance bilingue | apporteur : gagner des commissions | aisance 0,6 · bureau · littératie immobilière 0,8 · méfiance 0,6 | lien d'apporteur, kit de partage, compréhension du net après frais, TWINT |
| 5 | **Chloé Favre**, 41 ans, Genève (GE), courtière indépendante | agence : gérer des mandats | aisance 0,85 · bureau · tolérance aux erreurs 0,3 | `/agence`, équipe, statistiques, cohérence des tableaux de bord |
| 6 | **Sami Krasniqi**, 19 ans, Fribourg (FR), apprenti | curieux : comprendre « comment on gagne de l'argent » | aisance 0,95 · mobile · clique au hasard · curiosité 0,8 | pages orphelines, redirections parquées, états vides |
| 7 | **Hans-Peter Gerber**, 74 ans, Thoune (BE), francophone hésitant | vendeur : estimer son chalet | aisance 0,1 · bureau zoom 200 % · clavier seul | accessibilité clavier, contraste, tailles de cible |
| 8 | **Nadia et Marc Rochat**, 38 et 40 ans, Sion (VS) | acheteurs + vendeurs (déménagement) | aisance 0,6 · revient souvent | parcours `/demenagement`, `/dossier`, partage de dossier |

---

## 4. Parcours, objectifs et politiques de décision

### 4.1 Objectifs (tâches avec oracle)

Chaque objectif a une **condition de réussite vérifiable**, dans l'URL, le DOM ou la base de test (idée WebArena), et un **budget** issu du persona.

| Objectif | Rôles | Réussite (oracle) |
|---|---|---|
| `decouvrir` | tous | ≥ 4 pages distinctes + compréhension déclarée (niveau 2) ou visite de `/apporteurs` + `/vendre` (niveau 1) |
| `trouver_bien(critères)` | acheteur, locataire | une fiche `/explorer/<id>` conforme aux critères est ouverte |
| `contacter_vendeur` | acheteur, locataire | message « Demande envoyée » + ligne `inquiries` dans la base de test |
| `creer_compte` | tous | session active (compte créé par l'API admin, connexion par l'écran) |
| `publier_bien` | vendeur | redirection `/explorer/<uuid>` + `primes` cohérente (oracle de `test-real.mjs`) |
| `obtenir_lien_apporteur` | apporteur | `apport_links` créé, `ref=` affiché |
| `partager_lien` | apporteur | kit de partage ouvert, message contenant `ref=` |
| `conclure_vente` | vendeur (avec acteurs complices) | `settlements` aux montants attendus |
| `regler_commission` | vendeur + apporteur | statut `confirmed` (paiement **déclaré**, jamais réel) |
| `parametrer` | tous | préférence enregistrée |

Les objectifs à plusieurs acteurs (vente) reprennent l'**orchestration** de `test-real.mjs` : un « metteur en scène » crée les comptes complices et synchronise les étapes.

### 4.2 Politique de décision (niveau 1, et règles imposées au niveau 2)

À chaque pas :
1. **Lire** les actions possibles (liens, boutons, champs) avec leur nom accessible.
2. **Noter** chaque action : `score = pertinence(action, objectif) × poids_habitude + bonus_nouveauté × curiosité − coût_estimé`. La pertinence vient d'un petit lexique par objectif (« Publier », « Vendre », « Mes biens » pour `publier_bien`…) et de la carte `NAV`.
3. **Choisir** en ε-glouton : avec la probabilité ε = curiosité × (1 − progression), action aléatoire parmi les non visitées ; sinon la meilleure. Variante douce : softmax avec une température liée à l'aisance.
4. **Agir** avec un délai humain : temps de lecture ∝ longueur du texte / vitesse(aisance), plus une frappe au clavier simulée (`pressSequentially` avec délai) pour les faibles aisances.
5. **Mettre à jour l'état interne** :
   - `patience_restante -= coût(action)` ; une page lente (> 3 s) coûte double si `chargement_lent` fait partie des frustrations.
   - `frustration += gravité(événement) × multiplicateur(persona)` pour une erreur, un élément introuvable, un retour arrière forcé ou un formulaire refusé.
   - `progression` = étapes de l'objectif atteintes / total.
6. **Abandonner** si `frustration > seuil(tolérance)` ou `patience_restante ≤ 0`, ou si le **même état** revient 3 fois (boucle), ou s'il n'y a aucune progression pendant N pas (N = 5 à 15 selon la patience). L'abandon est journalisé avec sa **raison**, sa page et les 5 derniers événements.
7. **Récupération** (aisance élevée) avant l'abandon : chercher dans le menu de commande, ouvrir `/aide`, revenir à l'accueil. Une aisance faible abandonne plus tôt.

Au niveau 2, Claude choisit l'action. Le harnais garde la main sur le budget de pas, la détection de boucle, les frustrations techniques mesurées (erreurs, lenteurs) et l'abandon forcé à budget épuisé.

### 4.3 Graphe d'états du niveau 0

Les nœuds sont les écrans clés : `accueil`, `explorer`, `fiche`, `inscription`, `connexion`, `bienvenue`, `publier`, `mes-biens`, `apporteurs`, `demandes`, `messages`, `reglements`, `tableau-de-bord`, `sortie`. Les arêtes portent `p_base`, un coût de friction et un taux d'échec. Les taux d'échec et durées sont **importés des campagnes de niveau 1** (`lab/model/calibration.json`), ce qui ferme la boucle.

---

## 5. Modèle des données d'observation

### 5.1 Journal JSONL (un événement par ligne)

Fichier : `lab/runs/<campagne>/events.jsonl` (+ `traces/`, `shots/`). Champs communs :

```json
{"v":1,"ts":"2026-12-02T10:14:03.512Z","campaign":"c-20261202-a","level":1,
 "agent":"p-0042","session":"s-0042-1","seq":17,"type":"action",
 "page":"/publier","data":{"kind":"click","role":"button","name":"Publier le bien","ms":412}}
```

| `type` | `data` principal |
|---|---|
| `campaign_start` / `campaign_end` | config (cible, niveau, graine, plafonds), version git, totaux |
| `agent_spawn` | persona complet (dimensions, sans biographie LLM si absente) |
| `session_start` / `session_end` | objectifs, résultat (`success` / `abandon` / `timeout` / `killed`), durée, pas, coût en jetons |
| `navigate` | `from`, `to`, statut HTTP, `loadMs`, `redirected` |
| `observe` | nombre d'actions disponibles, taille de l'instantané (jamais le texte complet au niveau 1) |
| `decision` | candidates (top 3 + scores), choix, ε, ou pour le niveau 2 : raison courte donnée par le modèle |
| `action` | `kind` (`click`, `fill`, `select`, `back`, `scroll`, `goto`), cible (rôle + nom accessible), durée |
| `form_submit` | formulaire, champs remplis (noms, **jamais** de valeurs sensibles), erreurs de validation affichées |
| `console_error` | message (tronqué), source |
| `page_error` | exception non interceptée (`pageerror`) |
| `http_error` | méthode, URL (chemin seulement), statut 4xx/5xx, durée |
| `request_failed` | URL, raison |
| `blocked_request` | URL, règle de sécurité qui a bloqué (§7) |
| `element_missing` | ce qui était attendu (rôle/nom), page |
| `loop_detected` | état répété, nombre de répétitions |
| `stall` | temps sans changement d'état (DOM/URL) > seuil |
| `slow_page` | `loadMs` > seuil, ressource la plus lente |
| `frustration` | delta, cumul, cause |
| `goal_progress` | étape atteinte |
| `oracle` | nom du contrôle, OK/ÉCHEC, détail (format de `check()` de `test-real.mjs`) |
| `feedback` (niveau 2) | verbatim, gravité, catégorie (`comprehension`, `confiance`, `bug`, `visuel`, `lenteur`) |
| `llm_usage` (niveau 2) | jetons entrée / cache / sortie, modèle, coût estimé |
| `cleanup` | ressource, identifiant, statut HTTP de suppression |
| `safety_stop` | raison (budget, arrêt d'urgence, hôte interdit, seuil d'erreurs) |

Règles : écriture en ajout seul, horodatage ISO, `seq` croissant par session ; pas de jeton, de mot de passe ou de clé dans le journal. Les mots de passe des comptes de test restent en mémoire.

### 5.2 Détection des problèmes

| Signal | Règle de détection |
|---|---|
| Erreur console | `page.on("console")` niveau `error`, en filtrant le bruit connu (liste `lab/config/noise.json`) |
| Exception JS | `page.on("pageerror")` : toujours un problème |
| 4xx / 5xx | `page.on("response")` ; 401/403/307 **attendus** pour un visiteur sur une route membre (oracle tiré de `smoke.spec.ts`) exclus |
| Élément introuvable | une action prévue par le script ou l'objectif ne trouve pas sa cible avant le délai |
| Boucle | même empreinte d'état (URL normalisée + hachage de la liste des actions) ≥ 3 fois dans la session |
| Temps mort | aucune modification d'URL ou de DOM pendant > 8 s alors qu'une action a été faite (bouton sans effet) |
| Lenteur | `loadMs` > 3 s (bureau) ou > 5 s (mobile) |
| Formulaire refusé | message de validation affiché après soumission ; compté par champ |
| Abandon | `session_end.result = abandon` avec raison et page |
| Écart d'oracle | contrôle de base de données en échec |

**Regroupement** : signature = `type + page normalisée (/explorer/[id]) + cible ou message normalisé` (chiffres et UUID remplacés). Chaque signature devient un **problème** avec sa fréquence, le nombre d'agents touchés, les profils touchés, une première et une dernière occurrence, et une session exemplaire avec trace et capture.

**Gravité** : `bloquant` (empêche l'objectif ; exception, 5xx sur une action, oracle en échec), `majeur` (abandon fréquent, boucle), `mineur` (lenteur, console non bloquante), `cosmétique` (signalé au niveau 2 seulement, non reproduit).

### 5.3 Métriques de campagne

- Taux de réussite par objectif, par rôle, par tranche d'aisance, par appareil.
- Entonnoir par étape avec taux d'abandon et **raison dominante**.
- Temps médian et p90 par objectif ; nombre de pas par objectif comparé au chemin optimal (rapport de détour).
- Couverture : pages découvertes / pages connues (routes de `src/app/(app)` moins les parquées) ; pages jamais atteintes.
- Problèmes uniques, nouveaux par rapport à la campagne précédente, et résolus.
- Frustration moyenne par page (carte de chaleur).
- Niveau 2 : jetons et coût par session et par problème trouvé ; part des problèmes reproduits au niveau 1.

### 5.4 Synthèse de campagne

Fichier `summary.json` (machine) et section « Synthèse » du rapport :
1. Verdict en 5 lignes (réussite globale, 3 problèmes bloquants, profil le plus en difficulté).
2. Top 10 des problèmes, par gravité × agents touchés, chacun avec une session à rejouer : `npx playwright show-trace lab/runs/<c>/traces/<s>.zip`.
3. Entonnoir et abandons.
4. Comparaison avec la campagne précédente (régressions).
5. Niveau 2 : verbatims regroupés par thème. Le résumé rédigé par Claude est facultatif, budgété, et **toujours accompagné des chiffres bruts**.

---

## 6. Tableau de bord d'observation

**Recommandation : un rapport HTML statique généré** (`lab/report/` → `lab/runs/<campagne>/report.html`), avec un mode « en direct » optionnel. La page `/admin/labo` vient plus tard.

Pourquoi d'abord le statique :
- aucun code ajouté à l'application de production, aucune surface d'attaque, aucune donnée de test servie par Vercel ;
- fonctionne sans Supabase et hors ligne, archivable par campagne, comparable ;
- le mode direct se fait avec un petit serveur local (`node lab/report/serve.mjs`, `127.0.0.1` uniquement) qui suit `events.jsonl` (server-sent events).

`/admin/labo` ne vaut la peine que si plusieurs personnes doivent suivre des campagnes. Elle lirait alors les résumés depuis le stockage du **projet de test** et resterait derrière la garde admin existante (`src/lib/supabase/admin-guard.ts`).

Vues du rapport :
1. **Vue d'ensemble** : agents actifs, terminés, abandonnés ; réussite ; coût ; problèmes par gravité ; bouton (en direct) « Arrêt d'urgence » qui crée le fichier `STOP`.
2. **Agents** : tableau filtrable (rôle, aisance, appareil, résultat) → fiche persona + frise de sa session.
3. **Parcours** : diagramme de flux (Sankey) des transitions entre pages, épaisseur = nombre d'agents, rouge = abandons.
4. **Pages** : couverture (découvertes / jamais vues), carte de chaleur de frustration, lenteurs.
5. **Problèmes** : liste dédoublonnée (signature, gravité, fréquence, profils), lien vers la trace et la capture, statut « reproduit au N1 ».
6. **Entonnoirs** par objectif et par segment.
7. **Retours qualitatifs** (niveau 2) : verbatims par thème, réponses d'interview.
8. **Coûts** : jetons et dollars par session, par problème, cumul contre budget.
9. **Comparaison** de deux campagnes (régressions, problèmes résolus).

Les graphiques sont en SVG inline générés côté Node, pour ne dépendre d'aucune bibliothèque réseau, dans la palette sobre du projet.

---

## 7. Sécurité et isolation

### 7.1 Face au projet Supabase unique : options évaluées

| Option | Isolation | Coût / effort | Ce qu'elle permet | Verdict |
|---|---|---|---|---|
| **A. Projet Supabase de test séparé** (gratuit ou payant selon l'usage), schéma appliqué avec `supabase/APPLIQUER-TOUT.sql`, confirmation e-mail désactivée, aucun SMTP, données de démonstration générées par le labo | Totale : autres clés, autre URL, autre base | Créé par le client (≈ 15 min) ; quotas du plan à vérifier pour la charge | Niveaux 1, 2 et 3 complets, y compris écritures, inscriptions et charge modérée | **Recommandé, et indispensable** pour toute écriture à l'échelle et pour le niveau 3 |
| **B. Supabase local** (CLI `supabase start`, Docker) | Totale, hors ligne | Nécessite Docker Desktop sous Windows (non vérifié sur ce poste) ; RAM | Idem A, sans quota ; idéal pour le développement du labo | Bonne alternative ou complément à A si Docker est accepté |
| **C. Données marquées et masquées** dans le projet actuel (colonne `is_test` ou domaine `@example.com`, filtrage dans Explorer, sitemap, copilote, statistiques) | Partielle : une requête oubliée affiche une annonce de test en public ; la RLS `using (true)` reste ouverte ; statistiques et quotas partagés | Migration + modification de toutes les lectures publiques ; risque permanent | Petits tests ponctuels | **Écartée** comme stratégie principale ; le marquage est gardé en **défense en profondeur** |
| **D. Lecture seule et simulation** contre le projet actuel : agents anonymes, aucune création de compte, toutes les écritures **bloquées dans le navigateur** | Bonne pour les écritures, à condition que le blocage soit exhaustif | Faible, possible tout de suite | Exploration des pages publiques, ergonomie visiteur, erreurs console et réseau, accessibilité ; **pas** de publication, d'apport ni de vente | **Recommandée en attendant A**, pour le niveau 1 visiteur et un petit niveau 2 visiteur |

**Stratégie recommandée : D tout de suite, puis A (ou B) dès que le client a créé le projet de test, avec C en défense en profondeur.** Le `test:real` actuel reste tel quel : séquentiel, 2 comptes, nettoyage garanti. Aucun parcours d'écriture du labo ne vise le projet partagé.

Mise en œuvre de D, sur un serveur local `next dev` ou `next start` (jamais le domaine de production) :
- `context.route("**/*", …)` refuse toute requête dont la méthode n'est pas `GET`, `HEAD` ou `OPTIONS`, sauf une liste blanche vide par défaut. Cela couvre les **server actions** Next (POST avec en-tête `next-action`), `POST /rest/v1/*`, `/auth/v1/*` (inscription, connexion), `/storage/v1/*`, `/api/track` et `/api/ai/chat`.
- Chaque refus est journalisé `blocked_request`. Le persona voit une erreur réseau, ce qui est en soi un test de robustesse de l'interface, et cette erreur est **exclue** des problèmes.
- Effet de bord à connaître : les vues bloquées ne sont pas comptées, ce qui est souhaité (pas de pollution de `property_events`).

### 7.2 Garde-fous (tous obligatoires, vérifiés au démarrage et pendant l'exécution)

1. **Liste blanche d'hôtes** (`lab/config/targets.json`). L'application doit être `localhost` / `127.0.0.1` ou un aperçu explicitement listé ; Supabase doit être l'URL du projet de test. Toute navigation ou requête vers un autre hôte est **interrompue** (`route.abort`), sauf les ressources statiques indispensables listées (polices, tuiles de carte, si nécessaire).
2. **Refus de la production.**
   - Le labo connaît l'empreinte (référence de projet) du Supabase de production et le domaine public (`NEXT_PUBLIC_SITE_URL` de prod).
   - En mode écriture, si l'URL Supabase vue par le serveur cible est celle de production, le labo **refuse de démarrer**. La vérification se fait par la variable lue dans le fichier d'environnement du labo, **et** au premier rendu par la présence de cette URL dans les requêtes du navigateur.
   - Si l'URL de l'application n'est pas locale ou listée : refus, quel que soit le mode.
3. **Modes explicites** : `--mode=lecture` (défaut, D) ou `--mode=ecriture`. Le second exige `LAB_ALLOW_WRITES=1` **et** une cible de test reconnue. Il n'existe pas de mode « écriture sur la production ».
4. **Aucun envoi réel.**
   - Démarrage refusé si l'environnement du serveur testé contient `RESEND_API_KEY` (contrôle sur le fichier d'environnement du labo et via un point de contrôle de santé à ajouter côté labo).
   - Comptes créés uniquement par l'API admin (`email_confirm: true`, sans e-mail) et adresses `@example.com`.
   - Aucun paiement : le produit ne fait que *déclarer* des paiements (TWINT saisi, « J'ai payé ») ; les numéros sont fictifs.
   - Aucun SMS : pas d'intégration présente ; le labo bloquerait tout hôte de fournisseur par la liste blanche.
5. **Aucune publication publique** : en mode écriture, seulement sur le projet de test, dont l'application de test n'est pas indexée (pas de déploiement public, ou en-tête `noindex`). Aucun partage réel : le kit de partage est lu, jamais envoyé ; liens `mailto:`, `wa.me`, `sms:` et réseaux sociaux bloqués.
6. **Aucune action irréversible côté tiers** : liste noire d'actions par nom accessible (« Supprimer mon compte » sur un compte qui n'est pas de test, « Signaler »…) et, de toute façon, comptes et données jetables.
7. **Plafonds de concurrence** : `maxBrowsers` (défaut 5, plafond dur 40), `maxLlmAgents` (défaut 1, plafond dur 5), `maxRps` vers l'application (limiteur à jetons, défaut 5 req/s) ; niveau 3 interdit hors cible de test, paliers obligatoires.
8. **Budget** :
   - `LAB_LLM_BUDGET_USD` par campagne et `LAB_LLM_SESSION_TOKENS` par session. Le coût est calculé après chaque réponse à partir de `usage` (entrée, cache, sortie) et d'une table de prix versionnée.
   - Arrêt propre des agents LLM à 100 % du budget ; alerte dans le journal à 80 %.
   - `max_tokens` borné par appel ; boucle d'outils bornée en nombre de pas.
9. **Arrêt d'urgence** :
   - fichier `lab/STOP` (sondé chaque seconde) ou `Ctrl+C` ;
   - arrêt automatique si le taux de 5xx dépasse 20 % sur une minute (on n'insiste pas sur un serveur qui souffre) ;
   - dans tous les cas, fermeture des navigateurs puis **nettoyage**.
10. **Nettoyage garanti** :
    - Chaque ressource créée (compte, bien, lien, règlement, profil de paiement, fichier de stockage) est inscrite **avant** sa création dans `lab/runs/<c>/ledger.jsonl`.
    - Le `finally` (repris de `test-real.mjs`) supprime dans l'ordre des dépendances.
    - `node lab/cleanup.mjs --campaign <c>` rejoue un registre après un crash.
    - `--sweep` supprime tout compte `lab-*@example.com` plus vieux que 24 h, et seulement sur la cible de test.
11. **Marquage** : comptes `lab-<campagne>-<i>@example.com`, `user_metadata.lab = "<campagne>"`, titres d'annonces préfixés `[LABO]`, en-tête `X-Edome-Lab: <campagne>` sur les requêtes du labo pour filtrer les journaux serveur.
12. **Montée en charge progressive** : toute campagne commence par un essai de 1 agent ; elle double ensuite (1 → 2 → 5 → 10 → 20…) seulement si le palier précédent a moins de 2 % d'erreurs d'infrastructure.
13. **Secrets** : la clé de service et la clé Anthropic ne sont jamais écrites dans le journal ni dans le rapport (même règle que `test-real.mjs`). Le labo lit un fichier `lab/.env.lab`, ignoré par git, distinct de `.env.local`.

---

## 8. Plan d'implémentation (étapes vérifiables)

### Structure de fichiers proposée

```
lab/
  README.md                  # mode d'emploi court (à écrire à l'étape 1)
  .env.lab.example           # cible, URL Supabase de test, budget (jamais de valeur réelle)
  config/
    targets.json             # liste blanche d'hôtes, empreintes de production interdites
    limits.json              # plafonds de concurrence, débit, budgets par défaut
    noise.json               # erreurs console connues et tolérées
    prices.json              # prix par modèle (versionné, daté)
  core/
    env.mjs                  # lecture .env.lab (repris de test-real.mjs)
    safety.mjs               # garde-fous : hôtes, modes, STOP, budget, seuils d'erreurs
    supabase-admin.mjs       # mkUser, jwtOf, rest, suppression (extraits de test-real.mjs)
    ledger.mjs               # registre des ressources créées + nettoyage
    rng.mjs                  # PRNG à graine
    journal.mjs              # écriture JSONL
  personas/
    dimensions.mjs           # dimensions, lois, corrélations
    generate.mjs             # générateur reproductible (graine → population)
    data-ch.mjs              # cantons, localités, prénoms/noms fictifs, prix plausibles
  policies/
    goals.mjs                # objectifs + oracles
    decide.mjs               # ε-glouton / softmax, patience, frustration, abandon
    forms.mjs                # remplissage de formulaires selon l'aisance
  runner/
    browser-agent.mjs        # niveau 1 : un agent = un contexte Playwright
    llm-agent.mjs            # niveau 2 : boucle d'outils Claude bornée
    scripts/                 # chemins rejouables (enregistrés depuis le niveau 2)
    campaign.mjs             # CLI : --level --mode --agents --seed --budget
    sim.mjs                  # niveau 0 : moteur à pas de temps
  observers/
    page-observer.mjs        # console, pageerror, response, requestfailed, stall, loop
    oracles.mjs              # contrôles en base (repris de test-real.mjs)
  analysis/
    aggregate.mjs            # signatures, problèmes, métriques, summary.json
  report/
    build.mjs                # rapport HTML statique
    serve.mjs                # suivi en direct local (127.0.0.1)
  load/
    k6/*.js                  # niveau 3
  cleanup.mjs                # rejeu de registre, balayage
  runs/                      # sorties (ignoré par git)
```

Les scripts `package.json` à ajouter le moment venu : `lab:sim`, `lab:run`, `lab:report`, `lab:cleanup`. `scripts/test-real.mjs` est **refactoré sans changer son comportement** pour importer `lab/core/supabase-admin.mjs`, puis vérifié par `npm run test:real` (mêmes contrôles, même nettoyage).

### Étapes

| # | Étape | Livrable | Vérification |
|---|---|---|---|
| 1 | **Socle et garde-fous** | `core/` (env, safety, journal, rng, ledger), `config/`, `.gitignore` de `lab/runs` et `.env.lab` | Tests `node --test` : refus d'une URL de production, d'un hôte hors liste, d'une écriture sans `LAB_ALLOW_WRITES`, de `RESEND_API_KEY` présente ; `STOP` arrête une boucle factice. Aucune requête réseau. |
| 2 | **Extraction de test-real** | `core/supabase-admin.mjs` ; `test-real.mjs` l'importe | `npm run test:real` donne le même nombre de contrôles réussis qu'avant ; aucun compte `e2e-*` restant. |
| 3 | **Personas** | `personas/*` | Même graine → population identique (hachage) ; distributions conformes aux quotas (test statistique simple) ; 8 exemples du §3.3 reproductibles par graine fixée. |
| 4 | **Niveau 1, mode lecture (D)** | `runner/browser-agent.mjs`, `observers/page-observer.mjs`, `policies/decide.mjs`, objectifs visiteur (`decouvrir`, `trouver_bien`) | Campagne de 5 agents contre `localhost` : `events.jsonl` valide (schéma), 0 requête non-GET sortie (toutes en `blocked_request`), aucune ligne nouvelle dans `property_events` (contrôle avant/après), problème artificiel injecté (bouton cassé sur une branche locale) détecté et regroupé. |
| 5 | **Analyse et rapport** | `analysis/aggregate.mjs`, `report/build.mjs`, `serve.mjs` | Rapport HTML ouvert hors ligne ; vues 1 à 6 remplies ; deux campagnes comparées. |
| 6 | **Projet de test (A ou B), mode écriture** | `targets.json` mis à jour, objectifs `creer_compte`, `publier_bien`, `obtenir_lien_apporteur`, `conclure_vente` avec oracles de `test-real.mjs` | 10 agents vendeurs et apporteurs sur le projet de test ; oracles OK ; `cleanup.mjs --campaign` laisse 0 ressource ; un crash provoqué (`kill`) puis rejeu du registre laisse 0 ressource. |
| 7 | **Niveau 2 (Claude)** | `runner/llm-agent.mjs`, outils fermés, interview, juge, comptabilité `llm_usage` | Sans clé : le mode est refusé proprement. Avec clé et budget de 1 $ : 1 session de 20 pas, coût mesuré ≤ budget, arrêt à 100 % vérifié avec un budget volontairement minuscule ; chaque problème signalé est rejoué au niveau 1. |
| 8 | **Pont N2 → N1** | enregistrement de chemins dans `runner/scripts/` | Un chemin découvert au niveau 2 rejoue au niveau 1 sans jeton. |
| 9 | **Niveau 0** | `runner/sim.mjs`, `calibration.json` importé du niveau 1 | 10 000 agents en < 1 min ; entonnoir simulé cohérent (± 10 %) avec l'entonnoir mesuré au niveau 1 sur les étapes communes. |
| 10 | **Niveau 3 (k6)** | `load/k6/*.js`, paliers, seuils | Uniquement sur cible de test (le script vérifie l'hôte) ; palier 1 → 5 → 20 ; rapport p95 et erreurs ; arrêt sur seuil vérifié. |
| 11 | **Montée en charge** | campagnes de 50, puis 200 agents N1 (machine dédiée), milliers en N0 | Plafonds respectés (journal), pas d'erreurs d'infrastructure > 2 %, nettoyage complet. |
| 12 | *(facultatif)* `/admin/labo` | page derrière la garde admin, lecture des résumés du projet de test | Inaccessible sans compte admin (test `smoke`) ; aucune donnée de test servie par le déploiement de production. |

Les étapes 1 à 5 se font **sans aucune décision du client** et sans écriture dans Supabase. Les étapes 6, 7 et 10 sont bloquées par les décisions du §9.

---

## 9. Décisions qui reviennent au client

1. **Environnement de test Supabase** : créer un projet séparé (option A, recommandée) **ou** autoriser Docker Desktop pour un Supabase local (option B). Sans l'un des deux, le labo reste en lecture seule (visiteurs uniquement) et le niveau 3 est interdit.
2. **Application de test** : lancer le serveur localement (suffisant au début) ou créer un déploiement Vercel d'aperçu **branché sur le projet de test**, non indexé et protégé. Jamais l'URL de production.
3. **Clé Anthropic pour le labo** : une clé **distincte** de la production (pour isoler coûts et quotas), avec une limite de dépense fixée dans la console Anthropic.
4. **Modèle pour le niveau 2** : Claude Opus 5.5 (défaut du projet, meilleure qualité de jugement), Sonnet 5.5 (compromis) ou Haiku 5.5 (beaucoup moins cher, à valider sur la qualité des retours).
5. **Budget** : plafond mensuel en dollars pour le niveau 2 (proposition de départ : 20 $ par campagne, 1 $ par session) ; à réviser après la mesure de l'étape 7.
6. **Ressources machine** : le poste actuel suffit pour 5 à 10 agents du niveau 1 ; au-delà, une machine dédiée ou un runner CI.
7. **Marquage dans le projet de production** : accepter ou non une migration `is_test` / filtrage, en défense en profondeur (non nécessaire si A ou B est adopté et respecté).
8. **Copilote dans le labo** : le désactiver (défaut) ou l'inclure dans les tests, ce qui consomme la clé du labo et entre dans le budget.
9. **Langues** : français seulement au départ, ou ajouter tout de suite des personas germanophones et italophones (l'interface est-elle prévue pour ?).

---

### Sources consultées (2026-12-02)

- MiroFish — https://github.com/666ghj/MiroFish
- OASIS (CAMEL-AI) — https://github.com/camel-ai/oasis
- Playwright — https://github.com/microsoft/playwright
- browser-use — https://github.com/browser-use/browser-use
- Stagehand — https://github.com/browserbase/stagehand ; modèles : https://docs.stagehand.dev/v3/configuration/models
- WebArena — https://github.com/web-arena-x/webarena
- BrowserGym / AgentLab — https://github.com/ServiceNow/BrowserGym (licence : fichier LICENSE, Apache 2.0)
- Generative Agents — https://github.com/joonspk-research/generative_agents
- TinyTroupe — https://github.com/microsoft/TinyTroupe
- k6 — https://github.com/grafana/k6
- Artillery — https://github.com/artilleryio/artillery
- Prix et modèles Claude : référence API Anthropic (table du 2026-11-03)

---

## État d'avancement (2026-12-02)

Étapes 1 à 5 du §8 livrées dans `lab/` (mode d'emploi : `lab/README.md`). Aucune modification dans `src/`, `supabase/`, `tests/e2e/`. `scripts/test-real.mjs` n'est **pas** modifié.

| # | Étape | État | Écarts par rapport au plan |
|---|---|---|---|
| 1 | Socle et garde-fous | fait | `core/` (env, safety, rng, journal, ledger, paths, cli), `config/` (targets, limits, noise, routes). Pas de `prices.json` (niveau 2). Le refus de la production lit aussi l'hôte de `NEXT_PUBLIC_SITE_URL`. |
| 2 | Module partagé | fait, par copie | `lab/shared/supabase-admin.mjs` copie `rest`, `mkUser`, `jwtOf`, `login` et le nettoyage, plus `countRows`. Le refactor de `test-real.mjs` pour l'importer reste à faire, avec revérification par `npm run test:real`. |
| 3 | Personas | fait | 6 rôles (acheteur, locataire, propriétaire vendeur, bailleur, apporteur, curieux) ; `agence` à ajouter avec le mode écriture. Les 8 exemples du §3.3 ne sont pas figés en données. |
| 4 | Niveau 1 lecture seule | fait | Objectifs visiteur : `decouvrir`, `trouver_bien`, `comprendre_vente`, `comprendre_publication`, `comprendre_apport`. Pas de trace Playwright (.zip) par session : captures JPEG seulement. Le « bug injecté » se fait par `--inject-bug` (script d'initialisation), sans branche locale. |
| 5 | Analyse et rapport | fait | `rapport.html` autonome (et non `report.html`), vues 1 à 6 et 9 ; vues 7-8 (qualitatif, coûts) sans objet au niveau 1. Pas de `serve.mjs` (suivi en direct) ni de diagramme de Sankey : table des transitions. |

Vérification (poste local, `npm start` sur le port 3002) :
- `npm run lab:test` : 26 tests, tous réussis, sans requête réseau (`fetch` neutralisé).
- Campagne `--agents 12 --seed 42 --concurrency 5 --minutes 3 --verify-events` : 12 sessions, 8 réussites, 4 abandons, 13 pages distinctes, 9 requêtes `POST /api/track` bloquées et aucune autre écriture sortie ; `property_events` : 46 avant, 46 après, 0 créé.
- Relance avec la même graine : même empreinte de population, 12 premières décisions sur 12 identiques.
- `--inject-bug` : exceptions (bloquant), 404 sur l'URL inexistante, lien mort et erreurs console détectés, regroupés et capturés.
- Observation sur l'application : `src/components/listing/track.tsx` appelle `void fetch("/api/track")` dans un `try` qui n'intercepte pas le rejet ; quand l'appel échoue (bloqueur de publicité, réseau), la page lève une exception non interceptée « Failed to fetch ». Exclue des problèmes du labo, car provoquée par son blocage, mais réelle pour les visiteurs.

### Étape 9 — niveau 0, simulation de population (2026-12-04)

Livrée dans `lab/sim/` (mode d'emploi : `lab/README.md`, section « Niveau 0 »). Node seul, aucune dépendance ajoutée, aucune requête réseau, ni Supabase ni navigateur. Rien n'est modifié dans `src/`, `supabase/`, `tests/e2e/` ni `scripts/test-real.mjs`.

| Élément | État | Écarts par rapport au plan |
|---|---|---|
| Graphe d'états | fait | `lab/sim/model/site.mjs` : 18 pages publiques et d'authentification, 11 pages membres, 21 fonctions avec leur besoin de compte et de migration (014 à 017). Le plan prévoyait `runner/sim.mjs` et `lab/model/calibration.json` : tout le niveau 0 vit dans `lab/sim/`. |
| Moteur à pas de temps | fait | 1 pas = 1 heure, horizon de 14 jours dans les scénarios. Les règles d'abandon sont celles du niveau 1 (`policies/decide.mjs`, `policies/goals.mjs`), pas une réécriture. |
| Étalonnage sur le niveau 1 | fait | Transitions par rôle, temps et actions par page, incidents, taux de contact, frustration au mur, depuis `lab/runs/*/events.jsonl`. Un seul paramètre ajusté : κ, l'intensité de l'orientation vers l'objectif. |
| Scénarios et leviers | fait | 5 scénarios comparés + 1 d'étalonnage, en JSON avec héritage ; 5 leviers à un facteur. |
| Rapport | fait | `rapport.html` autonome, même feuille de style que le niveau 1 (`REPORT_CSS` exportée par `report/build.mjs`), encadré « simulation, pas une prédiction », hypothèses listées avec leur source. |
| Registre des hypothèses | fait | `lab/sim/model/assumptions.mjs` : chaque paramètre est marqué « mesuré au niveau 1 », « hypothèse » ou « paramètre du scénario ». 31 hypothèses non mesurées. |

Modifications d'appui dans `lab/` : `core/journal.mjs` accepte une horloge simulée et une écriture groupée (`clock`, `buffered`, `flush`) ; `personas/generate.mjs` exporte `makePersona` ; `report/build.mjs` exporte sa feuille de style et ignore les dossiers `sim-*` ; `config/limits.json` gagne une section `sim` (100 000 agents, 30 jours, 6 sessions par agent, 3 visiteurs recommandés par agent au plus).

Vérification (poste local, Windows, Node 24) :
- `npm run lab:test` : 36 tests, tous réussis (26 anciens, 10 nouveaux : déterminisme, conservation, plafonds, lecture des scénarios, frictions, transitions, étalonnage, journal, rapport).
- `npm run lab:sim:compare -- --agents 10000 --seed 42` : 5 scénarios, 5 leviers et l'étalonnage en **8,4 s** de temps réel (moins de 1 s par scénario).
- Deux exécutions de suite avec la même graine : empreintes identiques pour les 5 scénarios et les 5 leviers ; le journal du niveau 0 est identique octet pour octet (test).
- `npm run lab:sim:calibrate` : sur les 5 grandes étapes (découverte, intention, mur d'inscription, objectifs du niveau 1 atteints, abandon), écarts de −4,3 à +5,4 points dans l'échantillon et de −6,8 à +3,4 points hors échantillon (étalonné sur les journées du 2 décembre, comparé à celle du 3) : 5/5 dans ±10 points. Pages par session : +11 % (+8,8 % hors échantillon) ; pas par session : +11 % (+13 %), hors tolérance.
- `npx tsc --noEmit -p .` sans erreur ; `npm run test:data` : 208 tests réussis.

Limites, à garder en tête avant de citer un chiffre :
- **Étalonné sur des robots, pas sur des humains** : 91 sessions de 19 personas seulement (la population de graine 42 rejouée), en lecture seule. Rien n'est mesuré après un mur d'inscription : s'inscrire, confirmer, publier, partager, contacter et répondre sont des hypothèses.
- **Accord par rôle mauvais** malgré l'accord global : réussite simulée des bailleurs 54 % contre 0 % mesuré, curieux 30 % contre 0 %, apporteurs 60 % contre 100 %. Ces cibles reposent sur 1 à 3 personas chacune.
- **Intention probablement surestimée** : elle hérite de la fréquence à laquelle les agents scriptés cliquent vers un espace membre (mur atteint dans 67 % des sessions du niveau 1). Le premier frein simulé, « refuse l'inscription obligatoire », l'est donc aussi.
- **La population suit les quotas du générateur** (24 % de propriétaires, 18 % d'apporteurs), pas une étude de marché : les propriétaires simulés publient eux-mêmes des centaines d'annonces, ce qui remplit aussi les « marchés vides ».
- Pages et fonctions jamais atteintes au niveau 1 (`/agences`, `/demenagement`, `/recherches`, `/dossier`, `/reglements`) n'ont que des liens déclarés : leur absence dans la simulation reflète ce manque de données autant que le site.

### Audit design et accessibilité du niveau 1 (2026-12-04)

Livré dans `lab/` (mode d'emploi : `lab/README.md`, section « Audit design »). Playwright et Node seuls, aucune dépendance ajoutée ; rien n'est modifié dans `src/`.

| Élément | État |
|---|---|
| Audit dans la page | `observers/design-audit.mjs` : un `page.evaluate` par page distincte et par largeur (cache par URL normalisée). Contraste AA avec fonds composés et cas indéterminables, cibles de 44 px à 390 px, texte < 12 px, débordements, images (alt, cassées, déformées), CLS, titres, champs sans libellé ; cohérence (couleurs, rayons, police) avec les tokens de `src/app/globals.css`. |
| Analyse | événements `design_issue` et `design_audit`, signature `design_<règle>|page|élément`, gravités bloquant, majeur, mineur, **cohérence** ; regroupement entre pages, score par page et par largeur. Exclus des problèmes fonctionnels, de la frustration et de l'étalonnage du niveau 0. |
| Intégration | `--design-audit`, `--design-sweep`, `--widths` ; `npm run lab:design` (4 agents, concurrence 2, 3 min, puis balayage des 17 pages publiques et d'une fiche à 1440 et 390 px). Captures ciblées : 30 par campagne. |
| Rapport | vue « Design et accessibilité » : à corriger en premier, scores par page, règles, contrastes indéterminables, problèmes les plus fréquents, captures, listes complètes. |

Vérification (poste local, `next dev` sur le port 3002) :
- `npm run lab:test` : 46 tests, tous réussis (10 nouveaux : contraste, seuils AA, couleurs CSS, composition alpha, palette, rayons, CLS, tokens de `globals.css`, script injecté, gravités et score, signatures, agrégat et rapport).
- Page synthétique piégée (gris #999, encre à 30 %, blanc sur léman à 50 %, texte sur image et sur dégradé, image cassée, étirée, sans alt, champ sans libellé, saut de titre, débordement, rayon 7 px, couleur hors palette) : chaque défaut est relevé, les éléments conformes ne le sont pas, les deux textes sur image et dégradé sont classés indéterminables.
- `npm run lab:design` : 37 audits (17/17 pages publiques connues à chaque largeur, plus une fiche), 2 186 textes mesurés, 32 contrastes indéterminables (textes sur photo), 0 bloquant, 0 majeur, 64 mineurs, 1 cohérence ; environ 2 min 30.
- Faux positifs corrigés pendant la mise au point : photos Unsplash coupées par le labo comptées comme cassées (hôte tiers désormais exclu), pots de miel anti-robot comptés comme champs sans libellé, cibles différentes fusionnées entre pages (texte ajouté à la clé des cibles tactiles), règle de police qui acceptait les polices de secours.
