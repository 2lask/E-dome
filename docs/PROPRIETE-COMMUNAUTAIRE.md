# E-Dome — Propriété communautaire : étude de faisabilité et proposition

> Statut : **étude, rien n'est codé ni promis**. Version du 5 décembre 2026.
> Ce document n'est pas un avis juridique ni fiscal. Chaque point marqué **[avocat]** ou **[fiscaliste]** doit être validé par un spécialiste avant toute communication publique. Les montants en CHF sont des **illustrations** : aucune valorisation d'E-Dome n'existe.

---

## ★★ Version 3 (choisie le 5.12.2026) — « La Part du réseau » : 20 % d'E-Dome versés chaque mois au classement

> Demande : « 20 % d'E-Dome dédiés au classement ; chaque mois, ce que représentent ces 20 % est versé au classement, le premier reçoit le plus ; personne n'a vraiment d'actions, mais en quelque sorte oui. »

### V3.1 Le principe en une phrase

**Chaque mois, 20 % de l'argent réellement encaissé par E-Dome forment une cagnotte, « la Part du réseau », qui est versée en francs aux membres du classement, du 1er au 1 000ᵉ, selon une table fixe.** Personne ne détient d'action. Chacun touche, en argent réel, ce qu'il toucherait s'il possédait une part d'E-Dome qui dépend de son rang : c'est le principe des **actions fantômes** (« phantom shares »).

### V3.2 Comment ça marche, étape par étape

1. **En continu** : chaque membre gagne des points (1 point = 1 CHF de revenu réel apporté à E-Dome, avec un bonus pour une vente prouvée ; voir §7). Il voit son rang et une estimation : « si le mois s'arrêtait aujourd'hui, tu toucherais environ X CHF ».
2. **Le 1er du mois** : le classement est figé. Le score retenu porte sur les **3 derniers mois**, pondérés 50 % / 30 % / 20 % : un bon mois compte, mais un coup isolé ne suffit pas. Le classement est haché et publié.
3. **Calcul de la cagnotte** : 20 % du **revenu effectivement encaissé** par E-Dome le mois précédent. Si rien n'est encaissé, rien n'est versé : E-Dome ne s'endette jamais.
4. **Répartition** selon la table (V3.3).
5. **Vérification pendant 10 jours** (fraude, erreurs, contestations), puis **versement** par virement ou TWINT sur le profil de versement du membre (table `payout_profiles`, existante). Un montant inférieur à 20 CHF s'ajoute au solde du membre et part avec un versement suivant.

**Pourquoi chaque mois et pas chaque semaine** : les revenus d'E-Dome viennent de ventes immobilières, qui sont rares et irrégulières. Une semaine sans vente donnerait une cagnotte vide. Le classement et l'estimation restent visibles chaque semaine, mais le versement est mensuel.

### V3.3 La table : tes paliers, exprimés en part de la cagnotte

Tes 20 % du capital deviennent 100 % de la cagnotte : 1er = 25 %, 2e = 10 %, 3e = 5 %, rangs 4 à 10 = 15 %, rangs 11 à 100 = 20 %, rangs 101 à 1 000 = 25 %. Les paliers sont lissés, sans saut (formule V2.2).

| Rang | Part de la cagnotte | Cagnotte 1'000 CHF/mois (revenu E-Dome 5'000) | Cagnotte 10'000 CHF (revenu 50'000) | Cagnotte 50'000 CHF (revenu 250'000) |
|---|---:|---:|---:|---:|
| 1 | 25 % | 250 | 2'500 | 12'500 |
| 2 | 10 % | 100 | 1'000 | 5'000 |
| 3 | 5 % | 50 | 500 | 2'500 |
| 4 | 3,6 % | 36 | 361 | 1'806 |
| 10 | 1,28 % | 13 | 128 | 641 |
| 12 | 1,01 % | 10 | 101 | 503 |
| 54 | 0,135 % | 1,35 | 14 | 68 |
| 100 | 0,059 % | 0,59 | 5,90 | 30 |
| 500 | 0,026 % | 0,26 | 2,60 | 13 |
| 1 000 | 0,018 % | 0,18 | 1,80 | 9 |

*Toutes les colonnes sont des illustrations : aucun revenu d'E-Dome n'est encore connu.*

**Ouverture progressive des places** : verser 0,18 CHF au 1 000ᵉ n'a pas de sens. Le nombre de places payées grandit donc avec la cagnotte : **100 places** tant qu'elle reste sous 5'000 CHF par mois, **250** jusqu'à 20'000 CHF, puis **1 000**. La part des places pas encore ouvertes est répartie entre les places ouvertes, proportionnellement à leur part.

### V3.4 Le côté « en quelque sorte des actions » : la Prime de vente (option)

Pour que les membres profitent aussi de la **valeur** d'E-Dome, et pas seulement de son revenu : **si E-Dome est vendue un jour, X % du prix de vente sont versés au classement**. La répartition suit la même table, avec 50 % selon le classement final et 50 % selon la moyenne des 36 derniers mois. Celui qui a été 1er pendant des années est ainsi protégé s'il chute juste avant la vente.

- C'est un **engagement des fondateurs** (ou une prime de changement de contrôle versée par la société), écrit dans le règlement et dans les statuts ou le pacte. Un acheteur en tiendra compte dans son prix **[avocat]**.
- Avec X = 20 %, la logique de ton idée est complète : **20 % du revenu chaque mois, et 20 % de la valeur à la sortie**.

### V3.5 Le point économique le plus important : le revenu, ce n'est pas le bénéfice

**20 % du revenu coûte beaucoup plus que 20 % des actions.** Un actionnaire à 20 % touche 20 % du **bénéfice**, c'est-à-dire ce qui reste après les salaires, les serveurs, la publicité, etc. Exemple, à titre d'illustration : revenu 1 M CHF et charges 700'000 CHF donnent un bénéfice de 300'000 CHF.

| Base de la cagnotte | Montant versé | Ce qu'il reste à E-Dome |
|---|---:|---:|
| 20 % du revenu | 200'000 | 100'000 de bénéfice (−67 %) |
| 20 % du bénéfice (= vraies actions) | 60'000 | 240'000 |

Au lancement, il n'y aura pas de bénéfice pendant des années : une cagnotte sur le bénéfice serait vide et ne motiverait personne. **Proposition :**
- **Phase de lancement** : **20 % du revenu encaissé**. C'est fidèle à ton idée et très attractif, et le montant est petit en valeur absolue.
- **Règle de passage écrite dès le départ** : quand le revenu annuel dépasse un seuil (par exemple 1 M CHF), la base devient **le plus élevé de 20 % du bénéfice ou de 8 % du revenu**. La cagnotte ne s'effondre jamais, et E-Dome reste finançable par des investisseurs. **À décider.**

Chiffres utiles pour comprendre le coût :
- E-Dome touche 12 % des commissions ; 20 % de cette part représentent **2,4 % du volume des commissions**.
- Sur une commission de 20'000 CHF : l'apporteur reçoit 17'600 CHF, E-Dome 2'400 CHF, dont **480 CHF vont dans la Part du réseau**.

### V3.6 Pourquoi c'est plus simple et plus solide que les versions 1 et 2

| | V1 (actions acquises) | V2 (Réserve à parts mobiles) | **V3 (Part du réseau)** |
|---|---|---|---|
| Société à créer en plus | Non | Une fondation ou un fiduciaire | **Non** |
| Actions à émettre | Oui | Oui (20 % à la Réserve) | **Non** (sauf si une Prime de vente est payée en actions) |
| Les membres touchent de l'argent | Seulement à la sortie ou en dividende | Seulement à la sortie ou en dividende | **Chaque mois, dès le premier franc encaissé** |
| Monter fait gagner, descendre fait perdre | En partie | Oui | **Oui, chaque mois** |
| Risque de « titres financiers » (LSFin) | Élevé | Moyen | **Faible** : un bonus en argent, personnel et non transférable **[avocat]** |
| Impôt du membre | Sur des actions invendables | À l'encaissement | **Sur l'argent reçu**, comme un revenu d'activité indépendante (AVS comprise) **[fiscaliste]** |
| Coût pour E-Dome | 20 % du capital | 20 % du capital | **20 % du revenu**, une charge déductible (et la Prime de vente si elle est choisie) |
| Délai avant de démarrer | Long (SA, statuts, pacte) | Long | **Court** : société constituée, CGU, règlement validé par l'avocat |

### V3.7 Garde-fous

- **Pas un jeu d'argent** : la loi sur les jeux d'argent vise une **mise**, du **hasard** et un **gain**. Ici, il n'y a ni mise ni hasard : c'est une rémunération de la performance **[avocat : à confirmer]**.
- **Anti-fraude** (§7) : KYC obligatoire pour être payé, vente prouvée par le registre foncier, contrôle des liens entre apporteur et vendeur, plafond de points par opération.
  - **Le danger** : le 1er touche 25 % de **toute** la cagnotte, y compris l'argent apporté par les autres. Dans un grand réseau, payer de faux frais à E-Dome pour devenir 1er pourrait rapporter plus que ces frais.
  - **La parade (plafond de contribution)** : sur 12 mois, les deux parties d'une affaire ne peuvent pas recevoir **ensemble** plus que **100 % des frais E-Dome de cette affaire** : deux tiers comptent dans le plafond de l'apporteur, un tiers dans celui du vendeur. Le surplus descend aux rangs suivants.
  - **Corrigé le 6.12.2026** : la première version comptait les frais en entier pour chacun des deux. Deux complices pouvaient récupérer le double de leur mise (72 CHF payés, 144 reçus). Aucun versement n'avait eu lieu. `tests/data/part-reseau-fraude.test.ts` rejoue ces attaques (paires, cercles de dix comptes, 400 stratégies au hasard) : aucune n'est plus rentable.
  - **Bonus de vente** (+200 / +100) limité aux points de l'affaire : une fausse vente à 50 CHF de commission ne passe plus devant un vrai apport.
  - **Signaux pour l'équipe** (`/admin/part-du-reseau`) : même IBAN ou TWINT, commissions croisées, payeur unique. Ils n'excluent personne automatiquement.
  - Exiger une vente prouvée par le registre foncier rend de toute façon une fausse vente très coûteuse : il faudrait un vrai transfert notarié, avec frais de notaire et droits de mutation.
- **Règlement modifiable seulement pour l'avenir**, avec préavis de 3 mois ; la table et la base de calcul sont publiées.
- **Transparence** : chaque mois, publication du revenu encaissé, du montant de la cagnotte et de l'empreinte du classement.
- **E-Dome ne détient toujours pas l'argent des clients** : la cagnotte vient du revenu propre d'E-Dome, déjà encaissé.

### V3.8 Ce qu'il faut construire (le code est prêt à l'accueillir)

| Élément | Contenu | Réutilise |
|---|---|---|
| `score_events` | Grand livre des points, alimenté par déclencheurs | `settlements` (confirmé), `deal_steps`, `referral_links`, `listing_reports` |
| `ranking_snapshots` | Classement mensuel figé et haché | — |
| `pool_periods` | Mois, revenu encaissé, cagnotte, nombre de places ouvertes, statut (`calculee → verifiee → versee`) | `fee_chf` des règlements |
| `pool_payouts` | Montant par membre, solde reporté, statut de versement | `payout_profiles` (IBAN, TWINT) |
| Cron mensuel | Gel du classement, calcul, e-mails | `api/cron` + `cron-auth.ts` + `vercel.json` |
| Pages | `/classement` (rang, estimation en direct, historique des versements), `/admin/part-du-reseau` (vérification, double validation, export comptable) | `StatCard`, `MetricStrip`, montants en laiton (DESIGN.md) |
| Simulation | Fraudeurs, cagnotte selon divers revenus, choix des seuils | `lab/sim` |

**Ordre recommandé** :
1. Construire le score et le classement **internes**, visibles seulement dans l'admin, dès maintenant et sans promesse.
2. Valider le règlement avec l'avocat et le fiduciaire (AVS, attestations).
3. Lancer un pilote avec de vrais versements, sur la base des premiers revenus.
4. Ouvrir le classement publiquement.

### V3.8 bis Ce qui est construit (5.12.2026, branche feat/plateforme-v2, pas en production)

| Fichier | Rôle |
|---|---|
| `src/lib/part-reseau.ts` | Moteur pur : table exacte (paliers 25/10/5/15/20/25 %), score, mois de Zurich, places ouvertes, plafond, arrondi à 5 centimes, report. Tests : `tests/data/part-reseau.test.ts` (10 épreuves) et `part-reseau-fraude.test.ts` (6 attaques) |
| `src/lib/supabase/part-reseau-server.ts` | Lecture des règlements confirmés (clé de service), calcul du mois, noms courts, clôture idempotente avec empreinte SHA-256 |
| `src/app/(app)/classement/page.tsx` | Page publique « Classement » : cagnotte en direct (rafraîchie toutes les 30 s), compte à rebours, ma place (« encore N points pour passer Xe »), podium, classement, simulateur, règles. Bandeau « Programme en préparation » |
| `src/app/(app)/admin/part-du-reseau/page.tsx` | Contrôle équipe : mois en cours et mois précédent, noms complets, plafonds, signaux de fraude, empreinte |
| `src/app/api/cron/part-reseau/route.ts` + `vercel.json` | Clôture quotidienne idempotente du mois précédent (CRON_SECRET) |
| `supabase/migrations/018_part_reseau.sql` | `pool_periods`, `pool_payouts` (historique, report). Sans elle, le direct fonctionne |
| Accueil membre, page Gagner | Bandeau « cagnotte du mois · vous êtes Xe » |

Vérifié de bout en bout (`scripts/test-real.mjs`) : une vente réelle de test (1'400'000 CHF, commission 14'000, part E-Dome 1'680) donne une cagnotte de 336 CHF, avec l'apporteur 1er à 940 points (240 CHF) et le vendeur 2e à 470 points (96 CHF).

**Ce qui manque avant de verser de l'argent** : l'encaissement réel des 12 % par E-Dome (aujourd'hui, le règlement va du vendeur à l'apporteur, et la part E-Dome n'est pas encore facturée) ; le règlement du programme validé par l'avocat et le fiduciaire (AVS, attestations) ; le KYC des membres payés.

### V3.9 Tes décisions

1. **Base** : 20 % du revenu encaissé au lancement, avec la règle de passage (plus élevé de 20 % du bénéfice ou de 8 % du revenu, au-delà de 1 M CHF de revenu annuel) ? Ou 20 % du revenu pour toujours ?
2. **Prime de vente** : oui ou non, et quel pourcentage du prix (20 % pour être complet, 10 %, ou rien) ?
3. **Table** : tes paliers tels quels (1er = 25 % de la cagnotte), ou un 1er encore plus haut ?
4. **Places** : ouverture progressive (100 → 250 → 1 000) ?
5. **Feu vert pour l'étape 1** : le classement interne, non public ?

---

## ★ Version 2 — Réserve commune à parts mobiles (alternative) — au plus près de l'idée d'origine : la Réserve commune à parts mobiles

La version 1 (§0 à §14 ci-dessous) transformait peu à peu les parts en jeu en actions fixes. Elle s'éloignait donc de l'idée : une fois acquise, une part ne bougeait plus. La version 2 garde l'idée entière : **de vraies actions d'E-Dome, dont la propriété économique monte et descend avec le classement, chaque mois, pour 1 000 personnes, dans les deux sens.**

### V2.1 L'idée clé : on ne déplace pas les actions, on déplace les droits sur un bloc qui ne bouge jamais

Ce qui bloquait la version 1, c'était le transfert d'actions possédées individuellement. La solution consiste à ne jamais transférer d'action entre utilisateurs :

1. **Un bloc fixe de 20 % de vraies actions d'E-Dome SA** est détenu par une seule entité, la **Réserve commune**. Ces actions sont inscrites au registre, avec dividendes, vote et part du prix de vente. Le bloc ne bouge jamais.
2. **Chaque membre détient une part de la Réserve**, recalculée en permanence selon son rang. Le 12ᵉ détient 0,20 % d'E-Dome à travers la Réserve, le 54ᵉ 0,027 %. Si le 54ᵉ monte à la 12ᵉ place, sa part est multipliée par 7,4, et celle de celui qui descend diminue d'autant.
3. Rien n'est transféré, rien n'est repris, il n'y a aucun procès possible : **la part de chacun est, dès le départ, définie comme variable** par le règlement que le membre accepte en entrant. Personne ne perd quelque chose qui lui appartenait de façon fixe.

C'est le fonctionnement d'un fonds de placement ou d'une banque dépositaire, où la plupart des actionnaires détiennent leurs actions indirectement. La différence est qu'ici, la clé de répartition est le classement et non l'argent investi.

| Ce que tu voulais | Version 1 | **Version 2** |
|---|---|---|
| De vraies actions d'E-Dome | Oui (directes) | **Oui** (20 % de vraies actions, détenues en commun) |
| Monter fait gagner des parts | Oui | **Oui, immédiatement** |
| Descendre fait perdre des parts | Seulement les parts en jeu | **Oui, réellement** |
| 1 000 participants | Difficile (1 000 actionnaires) | **Facile** (un seul actionnaire au registre : la Réserve) |
| Classement en temps réel | Oui | **Oui** |
| Vendre sa part avant de chuter | Bloqué par lock-up | **Impossible par construction** (part personnelle et incessible) |
| Impôt sur des actions sans liquidité | Oui, à chaque acquisition | **Probablement non** : impôt seulement sur l'argent réellement reçu **[fiscaliste]** |
| 1er = 5 %, 2e = 2 %, 3e = 1 % | Approximé | **Exactement** |

### V2.2 La répartition : tes paliers exacts, sans les sauts

Je garde **exactement** tes totaux : 5 % / 2 % / 1 % / 3 % pour les rangs 4 à 10 / 4 % pour les rangs 11 à 100 / 5 % pour les rangs 101 à 1 000. À l'intérieur de chaque palier, la part baisse en douceur, et chaque place gagnée rapporte quelque chose.

| Rang | Table d'origine | **Table V2 (mêmes totaux)** |
|---|---:|---:|
| 1 | 5 % | **5 %** |
| 2 | 2 % | **2 %** |
| 3 | 1 % | **1 %** |
| 4 | 0,429 % | 0,722 % |
| 5 | 0,429 % | 0,561 % |
| 10 | 0,429 % | 0,256 % |
| 11 | 0,044 % (saut × 9,6) | 0,226 % (× 1,14) |
| 12 | 0,044 % | 0,201 % |
| 20 | 0,044 % | 0,102 % |
| 54 | 0,044 % (= le 12ᵉ !) | 0,027 % |
| 100 | 0,044 % | 0,0119 % |
| 101 | 0,0056 % (saut × 8) | 0,0118 % |
| 200 | 0,0056 % | 0,0083 % |
| 500 | 0,0056 % | 0,0052 % |
| 1 000 | 0,0056 % | 0,0036 % |
| **Totaux par palier** | 5 / 2 / 1 / 3 / 4 / 5 | **5 / 2 / 1 / 3 / 4 / 5** |

Formule : à l'intérieur de chaque palier, `part(r) = part_fin_palier_précédent × (r / (r0 − 1))^(−a)`. L'exposant `a` est calculé pour que le total du palier soit exact. Les valeurs obtenues sont a = 1,13 pour les rangs 4 à 10, a = 1,33 pour les rangs 11 à 100 et a = 0,52 pour les rangs 101 à 1 000.

Une variante « encore plus pour le premier » est possible : le même calcul fonctionne avec 1er = 7 ou 8 %, en réduisant un autre palier.

### V2.3 Quand l'argent arrive vraiment

Une part de la Réserve vaut de l'argent à trois moments :

| Événement | Répartition |
|---|---|
| **Dividende versé par E-Dome** | La Réserve reçoit 20 % du dividende et le redistribue selon la **part moyenne de chacun sur l'année** |
| **Vente d'E-Dome** (ou introduction en bourse) | La Réserve vend son bloc au même prix que les fondateurs (tag-along). Le produit est réparti avec la formule **50 % selon le classement final + 50 % selon la part moyenne des 36 derniers mois**. Ainsi, celui qui a été 1er pendant cinq ans ne perd pas tout parce qu'il a chuté le mois précédant la vente, et celui qui arrive au dernier moment ne rafle pas tout |
| **Rachat annuel** (optionnel, si E-Dome a des réserves) | E-Dome rachète une partie du bloc ; le produit est distribué selon la même formule que pour une vente |

Exemple (illustration) : E-Dome est vendue 10 M CHF, donc la Réserve reçoit 2 M CHF. Marie est 12ᵉ au moment de la vente (0,201 %) et sa part moyenne sur 36 mois est de 0,10 %. Elle reçoit 10 M × (0,5 × 0,201 % + 0,5 × 0,10 %), soit environ **15'000 CHF**. Le 1er resté en tête pendant trois ans reçoit environ **500'000 CHF**.

### V2.4 Le vote

- La Réserve vote avec ses 20 % à l'assemblée générale d'E-Dome.
- Avant chaque assemblée, **les membres votent à l'intérieur de la Réserve, pondérés par leur part du moment**, et la Réserve vote selon le résultat.
- La communauté pèse donc vraiment dans les décisions d'E-Dome, et ce sont les plus performants qui pèsent le plus.

### V2.5 Quelle entité détient la Réserve

| Forme | Pour | Contre | Avis |
|---|---|---|---|
| **Fondation** (art. 80 ss CC) | **Irrévocable** : les fondateurs ne peuvent plus jamais reprendre les 20 %, ce qui est la meilleure garantie à donner aux membres. Surveillée par l'autorité. Conseil de fondation avec des membres élus par la communauté | Mise en place plus lourde ; imposée (bénéfice et capital), avec atténuation par la déduction pour participation sur les dividendes d'E-Dome **[fiscaliste]** ; la légalité d'un cercle de bénéficiaires défini par un classement est à confirmer **[avocat]** | **Recommandée** |
| Contrat fiduciaire (un fiduciaire ou un notaire détient le bloc pour le compte des membres) | Simple, peu coûteux | Le mandat est révocable (art. 404 CO), donc la garantie est plus faible pour les membres | Possible pour démarrer |
| Société coopérative | Entrées et sorties libres ; le droit des coopératives prévoit une répartition selon l'activité de chaque membre | Une personne = une voix, ce qui contredit le vote pondéré ; règles de distribution encadrées **[avocat]** | À étudier |
| Association | — | Le but économique (distribuer de l'argent aux membres) est en principe exclu | Non |

### V2.6 Option « ancrage » (recommandée, petite)

Le seul défaut de la version 2 pure : au moment d'une vente, ce que reçoit un membre via la Réserve sera probablement un **revenu imposable**. Un actionnaire direct, lui, encaisse en principe un **gain en capital privé exonéré** en Suisse **[fiscaliste]**. Il peut aussi être important pour certains de se dire « j'ai mes propres actions ».

Je propose donc de garder **16 % mobiles** (V2 pure) et de réserver **4 % à l'ancrage** : chaque année, une petite fraction est convertie en **actions directes, définitives**, attribuées aux membres restés le plus longtemps en haut du classement (part moyenne sur l'année). C'est le mécanisme de la version 1, mais limité à un cinquième du total. **À décider** : 0 % d'ancrage (fidélité maximale), 4 % ou plus.

### V2.7 Le reste ne change pas

- **Score** : 1 point = 1 CHF de revenu réel pour E-Dome, vente prouvée par le registre foncier, KYC, plafonds anti-fraude (§7).
- **Garde-fou du lancement** : comme l'argent n'arrive qu'à un dividende ou à une vente, et selon la moyenne sur 36 mois, **personne ne peut « verrouiller » 5 % avec une seule vente la première année**. Le facteur réseau de la version 1 n'est plus nécessaire pour la partie mobile.
- **Départ d'un membre** : sa part tombe à 0 au fil des mois, puisqu'il n'est plus classé ; elle compte encore dans la moyenne sur 36 mois. Fidèle à l'idée.
- **Transparence** : chaque instantané mensuel est haché et l'empreinte publiée. Elle peut être ancrée sur une blockchain publique (Solana : une transaction de quelques fractions de centime) pour prouver que personne n'a modifié le classement après coup. **Aucun portefeuille n'est nécessaire pour les membres.**
- **Jetons (optionnel, plus tard)** : la part de chacun peut être représentée par un jeton Solana Token-2022 **non transférable** (extension NonTransferable), que la Réserve rééquilibre chaque mois (Permanent Delegate). Ici, c'est juridiquement cohérent, parce que le jeton représente un droit contractuel défini comme variable et non une action au sens de l'art. 973d CO. C'est une vitrine, pas une nécessité.

### V2.8 Ce qui reste à faire valider (questions ajoutées pour l'avocat)

1. Une Réserve (fondation ou fiduciaire) peut-elle redistribuer selon un classement ? Les parts mobiles, non transférables et sans apport d'argent des membres, échappent-elles à la qualification de **valeurs mobilières** (LSFin) et de **placement collectif** (LPCC) ? Mon hypothèse, à faire confirmer : oui, parce que les parts ne sont ni négociables ni financées par les membres.
2. Le règlement peut-il prévoir la variation de la part de chacun sans que cela soit une « expropriation » contestable ?
3. Fiscalité : y a-t-il un impôt à la variation mensuelle, ou seulement à l'encaissement (hypothèse : seulement à l'encaissement) ? Les sommes encaissées sont-elles un revenu ou un gain en capital ? **[fiscaliste]**

### V2.9 Décisions pour toi (remplacent les questions 2 à 4 et 9 du §13)

1. Version 2 pure (0 % d'ancrage) ou 16 % mobiles + 4 % d'ancrage ?
2. Garder la table V2, qui respecte exactement tes paliers, ou un 1er encore plus haut (7 % ou 8 %) ?
3. Réserve en fondation (garantie maximale) ou en fiduciaire (plus simple pour démarrer) ?
4. Formule de vente : 50 % classement final + 50 % moyenne sur 36 mois, ou un autre dosage ?

---

## 0. Résumé en une page

**Le concept est réalisable dans son principe : des utilisateurs peuvent devenir de vrais actionnaires d'E-Dome en fonction de leurs performances.** Un point du concept, en revanche, ne tient pas tel quel : **reprendre automatiquement des actions déjà possédées** quand un utilisateur descend au classement.

- **Pourquoi c'est impossible tel quel.** En droit suisse, une action possédée est une propriété. Les statuts d'une SA ne peuvent pas imposer à un actionnaire de rendre ses actions. Une reprise forcée n'est possible que par contrat (pacte d'actionnaires avec option d'achat). Avec 1 000 personnes, chaque reprise contestée devient un litige. Une blockchain peut techniquement déplacer un jeton sans l'accord du détenteur, mais elle ne règle pas le problème juridique.
- **La solution qui garde l'esprit : deux couches.**
  1. **Les parts « en jeu »** : des droits conditionnels, recalculés chaque mois selon le classement. Ce sont elles qui montent, descendent et passent d'un utilisateur à l'autre, exactement comme dans ton exemple (54ᵉ → 12ᵉ).
  2. **Les parts « acquises »** : chaque trimestre, une fraction de tes parts en jeu se transforme en **vraies actions d'E-Dome SA**, inscrites à ton nom au registre des actions, avec dividendes, part du prix de vente et droit de vote. Une fois acquises, elles ne peuvent plus être reprises, sauf en cas de fraude.

  Plus tu restes haut longtemps, plus tu accumules de vraies actions. Celui qui descend perd ses parts en jeu au profit de ceux qui montent.
- **Architecture recommandée (« D hybride »)** :
  - E-Dome constituée en **SA**, pas en Sàrl : une Sàrl inscrit publiquement chaque associé au registre du commerce et fait approuver chaque cession par l'assemblée, ce qui est ingérable à 1 000 personnes ;
  - **capital conditionnel** réservé à la communauté (20 % du capital après dilution complète) ;
  - un **contrat de participation** signé par chaque membre ;
  - un **registre des actions tenu par E-Dome** au départ ;
  - **la blockchain n'est pas nécessaire au lancement**. Elle devient utile plus tard, pour un marché secondaire, via les droits-valeurs inscrits du droit suisse (art. 973d CO) et de préférence avec un prestataire suisse établi plutôt qu'avec un développement maison sur Solana.
- **Trois défauts de la table actuelle** :
  - **des sauts brutaux** : le 10ᵉ reçoit 9,6 fois plus que le 11ᵉ, et le 100ᵉ 8 fois plus que le 101ᵉ, ce qui pousse à tricher aux frontières ;
  - **une montée sans effet dans ton propre exemple** : dans la table actuelle, **le 12ᵉ et le 54ᵉ reçoivent exactement la même part** (0,044 %). Monter de la 54ᵉ à la 12ᵉ place ne rapporte donc rien ;
  - **des parts très petites en bas du classement** : le 500ᵉ reçoit 0,0056 % du capital. À 5 millions de valorisation (illustration), cela fait environ 280 CHF, soit moins que le coût administratif et fiscal de la détention.

  Je propose une **courbe continue** à deux réglages (part du 1er, part du 2e), et un seuil minimal avant de devenir actionnaire.
- **Avant tout**, il faut :
  - une SA constituée ;
  - un avocat en droit des sociétés et des marchés financiers, pour la LSFin et la publicité ;
  - un fiscaliste, pour l'imposition des actions reçues ;
  - **aucune annonce publique « gagnez des actions »** avant ces validations : cela pourrait être qualifié d'offre de valeurs mobilières.

  Le moteur de classement, lui, peut être construit et calibré dès maintenant, en interne.

---

## 1. Ce qu'est E-Dome aujourd'hui (ce qui compte pour ce projet)

| Élément | État réel | Conséquence pour la propriété communautaire |
|---|---|---|
| Modèle | Publication gratuite ; commission d'apport facultative (50–50'000 CHF fixe ou 0,1–3 %) payée directement par le vendeur à l'apporteur ; E-Dome prélève 12 % (min. 3 CHF) seulement si la commission est due ; E-Dome ne détient jamais les fonds | La meilleure mesure de contribution existe déjà : **le revenu réel généré pour E-Dome** |
| Société | **Pas encore constituée**. Les CGU désignent « E-Dome Sàrl », qui n'existe pas ([BUSINESS-PLAN.md](BUSINESS-PLAN.md) §5) | Il faut choisir la forme **avant** : ce projet impose une **SA** |
| Statut juridique de la part de 12 % | Avis d'avocat attendu (risque de qualification de courtier) | Même avocat, même rendez-vous : à regrouper |
| Données de contribution | `settlements` (montant brut, part E-Dome `fee_chf`, statut `due → declared → confirmed`), `apport_links` (qui a apporté quoi), `property_events` (vues, partages, contacts par lien), `deal_offers` / `deal_steps` (vente conclue, prix), `referral_links` + sources de trafic (011), `listing_reports` / `verified_at` (014) | Le score peut être **entièrement calculé sur des données déjà collectées** |
| Infrastructure | Supabase (RLS, déclencheurs, Realtime), Vercel avec cron quotidien (`/api/cron/alertes`, `src/lib/cron-auth.ts`), console admin, 19 e-mails transactionnels | Le moteur de classement s'ajoute sans nouvelle brique |
| Simulation | Labo IA niveau 0 (`lab/sim`) : 10 000 agents en ~8 s | Réutilisable pour **tester les attaques** (faux comptes, fausses ventes) avant le lancement |
| Promesses existantes | Le formulaire de pré-inscription demande déjà « Une association avec participation au capital vous intéresse-t-elle ? » (`src/content/landing.ts:715`) et un badge « Membre fondateur » existe | Aucune promesse d'actions n'est faite aujourd'hui : **il faut que cela reste ainsi** jusqu'à la validation juridique |

---

## 2. Faisabilité : ce qui est possible, ce qui ne l'est pas

| Élément du concept | Verdict | Explication |
|---|---|---|
| Réserver 20 % du capital à la communauté | **Possible** | Capital conditionnel (art. 653 ss CO) ou marge de fluctuation du capital (art. 653s ss CO, en vigueur depuis le 1.1.2023). Le capital conditionnel est plafonné à la moitié du capital existant : 25 % du capital des fondateurs donne 20 % après dilution complète **[avocat : confirmer que des « tiers » non salariés peuvent être bénéficiaires]** |
| Attribuer de vraies actions gratuitement | **Possible, avec des limites** | Une action doit être libérée au moins à sa valeur nominale. Il y a trois voies : (a) l'utilisateur paie la valeur nominale, symbolique (par ex. 100 actions à 0,01 CHF = 1 CHF) ; (b) une augmentation par conversion de fonds propres, possible seulement quand des réserves existent ; (c) une cession par un détenteur existant. **[avocat]** |
| Classement mis à jour en temps réel | **Possible** | Le classement est une donnée de la plateforme, pas un titre |
| Gagner des actions en montant | **Possible** | Par l'acquisition trimestrielle, à partir des parts en jeu |
| **Perdre des actions déjà possédées en descendant** | **Impossible tel quel** | La seule obligation statutaire d'un actionnaire est de libérer ses actions (art. 680 al. 1 CO) : les statuts ne peuvent pas l'obliger à les rendre. Seul un **contrat** (pacte d'actionnaires, option d'achat) le peut. S'il refuse, il faut un procès pour chaque cas. Une reprise forcée à grande échelle est donc juridiquement fragile et, pour la confiance, toxique. **[avocat]** |
| Perdre des **droits conditionnels** (parts en jeu) | **Possible** | C'est exactement le mécanisme du « vesting » des plans de participation : tant que le droit n'est pas acquis, il peut s'éteindre selon les règles du contrat |
| 1 000 actionnaires | **Possible, mais coûteux** | Pour une SA non cotée, cela implique : un registre des actions à tenir ; des convocations à l'assemblée générale ; le droit à l'information ; des attestations fiscales ; un impôt anticipé de 35 % sur les dividendes. C'est faisable avec un outil, mais il faut un **seuil minimal** pour ne pas créer 900 actionnaires à 50 CHF |
| Utilisateurs dans d'autres pays | **À limiter au départ** | Chaque pays a son droit des valeurs mobilières (UE : règlement Prospectus ; États-Unis : droit fédéral des titres). Il faut réserver le programme aux **résidents suisses** dans un premier temps **[avocat]** |
| Annoncer publiquement « gagnez des actions » | **À ne pas faire avant validation** | Selon la LSFin, une offre au public de valeurs mobilières requiert un prospectus, sauf exceptions (art. 36 LSFin : moins de 500 investisseurs par offre, ou moins de 8 millions de CHF sur 12 mois, notamment). La question de savoir si une **attribution gratuite liée à une performance** est une « offre » au sens de la LSFin est ouverte. La publicité est elle aussi réglementée. **[avocat]** |

---

## 3. Comparaison des solutions

### Solution A — Actions classiques directement dans E-Dome SA

- **Comment** : capital conditionnel de 25 % (20 % après dilution complète) ; les utilisateurs reçoivent des **droits d'option** qui s'acquièrent trimestriellement ; ils exercent leurs options à la valeur nominale et deviennent actionnaires inscrits. Les actions sont **nominatives liées** : leur transfert est soumis à l'approbation du conseil d'administration (art. 685a ss CO). Un **pacte communautaire** encadre le reste : lock-up, obligation de suivre une vente d'entreprise (drag-along), droit de suivre (tag-along), option d'achat en cas de fraude.
- **Avantages** :
  - de **vraies actions**, avec la sécurité juridique la plus forte ;
  - compris par les avocats, les fiduciaires, les banques et les investisseurs ;
  - aucun risque technique propre à une blockchain.
- **Inconvénients** :
  - le transfert de droits-valeurs simples exige une cession écrite (signature manuscrite ou signature électronique qualifiée), sauf si l'on passe aux droits-valeurs inscrits ;
  - 1 000 lignes au registre ;
  - les investisseurs n'aiment pas les tables de capitalisation éparpillées. La solution est un pacte avec **représentant commun** et drag-along.
- **Verdict** : c'est **la base juridique de la recommandation**.

### Solution B — Actions tokenisées sur Solana (Token-2022)

- **Base juridique** : depuis 2021, le droit suisse reconnaît les **droits-valeurs inscrits** (art. 973d CO). Une action peut exister uniquement dans un registre électronique distribué et se transférer uniquement par lui, si une **convention d'inscription** le prévoit et si le registre remplit les exigences légales : les détenteurs, et non l'émetteur, disposent de leurs droits ; intégrité ; fonctionnement conforme à la convention. **Un jeton peut donc légalement être l'action**, pas un simple reflet.
- **Les outils de Token-2022 qui correspondent au besoin** :

  | Extension | Usage pour E-Dome |
  |---|---|
  | Default Account State = gelé | Un compte ne peut ni recevoir ni envoyer tant que le KYC n'est pas validé (dégel par E-Dome) |
  | Transfer Hook (ou Token ACL) | Interdire les transferts hors liste blanche, imposer un lock-up |
  | Permanent Delegate | L'émetteur peut déplacer ou brûler des jetons sans l'accord du détenteur, donc techniquement « reprendre » des actions |
  | Metadata | Lier le jeton aux statuts et à la convention d'inscription |

- **Coûts** :
  - environ 0,0015 SOL de dépôt par compte de jeton (dépôt récupérable, en baisse avec SIMD-0437) ;
  - 5 000 lamports par signature.

  C'est **négligeable** : moins de quelques centaines de francs par an pour 1 000 détenteurs (estimation, à recalculer au moment voulu).
- **Problèmes réels** :
  1. **Le Permanent Delegate ne crée pas de droit.** Il exécute techniquement ce que le contrat doit autoriser juridiquement. Et l'art. 973d exige que ce soient les détenteurs, pas l'émetteur, qui disposent de leurs droits : une clé de reprise forcée entre en tension directe avec cette exigence. **[avocat : point bloquant]**
  2. **Concentration du risque** : une seule clé compromise (mint, gel, délégué permanent) expose toute la table de capitalisation.
  3. **Portefeuilles** : la plupart des utilisateurs n'en ont pas. Un portefeuille géré par E-Dome rapproche E-Dome de la garde d'actifs, ce qui pose une question réglementaire.
  4. **Marché secondaire** : permettre aux utilisateurs d'échanger entre eux de façon organisée relève du système de négociation DLT, qui demande une autorisation FINMA (art. 73a ss LIMF ; première autorisation délivrée en mars 2025 à BX Digital).
  5. **Les transferts sont rares** dans ce modèle (acquisitions trimestrielles, transferts restreints). La blockchain résout donc surtout un problème qui n'existe pas encore.
- **Verdict** : **pas au lancement**. C'est utile plus tard, si un marché secondaire devient souhaitable. Dans ce cas, il vaut mieux **passer par un prestataire suisse spécialisé** (par exemple Aktionariat, qui tokenise des actions de PME suisses avec des actions « draggables », sur Ethereum), plutôt que de construire et porter seul un registre au sens de l'art. 973d sur Solana. Solana reste techniquement adaptée. Le choix de la chaîne est secondaire par rapport à la conformité du registre.

### Solution C — Société communautaire dédiée

- **Comment** : « E-Dome Communauté SA » détient les 20 % d'E-Dome, et les utilisateurs détiennent des actions de cette société.
- **Avantages** :
  - une seule ligne sur la table de capitalisation d'E-Dome, ce qui plaît aux investisseurs ;
  - un seul vote groupé à l'assemblée générale d'E-Dome.
- **Inconvénients** :
  - **le problème descend d'un étage sans disparaître** : les 1 000 utilisateurs restent actionnaires (de la société communautaire), avec les mêmes questions de reprise et de transfert ;
  - deux sociétés, deux comptabilités, deux révisions, deux conseils ;
  - les dividendes passent deux fois par une société (la déduction pour participation atténue l'effet) **[fiscaliste]**.
- **Variante coopérative** : une société coopérative (art. 828 ss CO) gère nativement l'entrée et la sortie des membres. Mais la rémunération des parts sociales est limitée par la loi, et chaque membre a une voix, quelle que soit sa performance. Elle contredit donc l'idée d'une participation proportionnelle à la performance **[avocat : vérifier le plafond exact]**.
- **Verdict** : **à garder en réserve**, si un investisseur l'exige au moment d'une levée. Un **pacte avec représentant commun** obtient le même effet « une seule voix » sans seconde société.

### Solution D — Hybride (recommandée)

Combinaison de A pour le droit et de la mécanique en deux couches pour l'esprit du concept :

| Couche | Nature juridique | Mobilité | Où elle vit |
|---|---|---|---|
| **Classement** | Donnée de la plateforme | Temps réel | Supabase |
| **Parts en jeu** | Droit contractuel conditionnel, personnel, incessible (contrat de participation) | Recalculées chaque mois, elles **se gagnent et se perdent** | Supabase (instantanés signés) |
| **Parts acquises** | Droit d'option acquis, puis **action nominative liée d'E-Dome SA** | Définitives (sauf fraude) | Registre des actions (Supabase + documents signés) ; plus tard, droits-valeurs inscrits |

---

## 4. Recommandation d'architecture

1. **Forme** : E-Dome **SA**. Capital minimal de 100'000 CHF, dont 50'000 CHF libérés **[à confirmer avec le fiduciaire ; une Sàrl transformée en SA plus tard est possible]**. Valeur nominale basse (par ex. 0,01 CHF) pour une granularité fine.
2. **Réserve communautaire** : un capital conditionnel inscrit dans les statuts, égal à 25 % du capital des fondateurs (soit 20 % après dilution complète). Exemple : 800'000 actions aux fondateurs et 200'000 actions réservées.
3. **Actions** : nominatives **liées**. Le transfert est soumis à l'approbation du conseil, pour des motifs prévus par les statuts.
4. **Contrat de participation** (signé électroniquement à l'inscription au programme) :
   - règles du score, de la redistribution et de l'acquisition ;
   - **seules les périodes futures** peuvent être modifiées, jamais les droits acquis ;
   - KYC et résidence suisse ;
   - clause de fraude (option d'achat à la valeur nominale sur les actions obtenues frauduleusement) ;
   - adhésion au pacte communautaire dès la première action.
5. **Pacte communautaire** (actionnaires de la communauté) :
   - lock-up de 12 mois après chaque acquisition ;
   - **drag-along** (obligation de suivre si une majorité qualifiée vend l'entreprise) ;
   - **tag-along** (droit de vendre aux mêmes conditions) ;
   - représentant commun à l'assemblée générale (optionnel) ;
   - fenêtres de rachat annuelles organisées par E-Dome, dans la limite des 10 % d'actions propres (art. 659 CO).
6. **Registre** : le registre des actions légal est tenu par E-Dome, avec un journal append-only, un export signé chaque trimestre et une copie chez le fiduciaire. **Pas de blockchain en phase 1.**
7. **Plus tard (optionnel)** : conversion en **droits-valeurs inscrits** via un prestataire suisse, quand un marché secondaire devient pertinent. Les utilisateurs pourraient alors céder leurs actions à d'autres membres éligibles sans papier.

---

## 5. Répartition des 20 %

### 5.1 Les défauts de la table actuelle

| Rang | Part par personne (table actuelle) | Observation |
|---|---:|---|
| 1 | 5 % | |
| 2 | 2 % | |
| 3 | 1 % | |
| 4–10 | 0,4286 % chacun | |
| **10 → 11** | 0,4286 % → 0,0444 % | **saut × 9,6** : énorme incitation à tricher pour passer de 11ᵉ à 10ᵉ |
| 11–100 | 0,0444 % chacun | **le 12ᵉ et le 54ᵉ reçoivent la même chose** : ton exemple ne produit aucun effet |
| **100 → 101** | 0,0444 % → 0,0056 % | **saut × 8** |
| 101–1000 | 0,0056 % chacun | |

### 5.2 Proposition : une courbe continue à deux réglages

Formule : le 1er reçoit **T1**, et les rangs 2 à 1 000 suivent une loi de puissance `part(r) = c × r^(−α)`, calibrée pour que le 2e reçoive **T2** et que le total fasse 20 %. Chaque place gagnée rapporte quelque chose et aucune frontière n'est artificielle.

| Rang | Table actuelle | **Courbe A** (T1 = 5 %, T2 = 2 %, α ≈ 1,21) | **Courbe B** (T1 = 8 %, T2 = 2 %, α ≈ 1,32) | **Courbe C** (T1 = 10 %, T2 = 2,5 %, α ≈ 1,56) |
|---|---:|---:|---:|---:|
| 1 | 5 % | 5 % | 8 % | 10 % |
| 2 | 2 % | 2 % | 2 % | 2,5 % |
| 3 | 1 % | 1,22 % | 1,17 % | 1,33 % |
| 4 | 0,43 % | 0,86 % | 0,80 % | 0,85 % |
| 10 | 0,43 % | 0,29 % | 0,24 % | 0,20 % |
| 11 | 0,044 % | 0,25 % | 0,21 % | 0,17 % |
| 12 | 0,044 % | 0,23 % | 0,19 % | 0,15 % |
| 54 | 0,044 % | 0,037 % | 0,026 % | 0,014 % |
| 100 | 0,044 % | 0,018 % | 0,012 % | 0,006 % |
| 500 | 0,0056 % | 0,0025 % | 0,0014 % | 0,0004 % |
| 1 000 | 0,0056 % | 0,0011 % | 0,0006 % | 0,0001 % |
| **Total rangs 1–3** | 8 % | 8,2 % | 11,2 % | 13,8 % |
| **Total rangs 101–1000** | 5 % | 3,2 % | 1,9 % | 0,7 % |

Lecture : avec la courbe A, passer de la 54ᵉ à la 12ᵉ place multiplie la part en jeu par environ 6.

**Recommandation** :
- Choisir la **courbe A** (proche de ton intention, sans sauts) ou la **courbe B**, si tu veux un 1er nettement plus avantagé. La courbe C concentre presque tout sur les trois premiers et décourage le reste du classement.
- **Limiter le classement actif à 250 rangs au lancement**, puis l'étendre à 1 000 quand le réseau le justifie. Au-delà du 250ᵉ rang, les parts deviennent plus petites que leur coût de détention.

### 5.3 Valeur théorique pour l'utilisateur (illustration)

Avec la table actuelle, pour une part détenue **à vie** :

| Valorisation (hypothèse) | 1er | 10ᵉ | 50ᵉ | 500ᵉ |
|---|---:|---:|---:|---:|
| 1 M CHF | 50'000 | 4'286 | 444 | 56 |
| 5 M CHF | 250'000 | 21'429 | 2'222 | 278 |
| 20 M CHF | 1'000'000 | 85'714 | 8'889 | 1'111 |

**Valeur théorique ≠ argent disponible** (voir §9).

---

## 6. Mécanique précise de classement et de redistribution

### 6.1 Le cycle

| Fréquence | Ce qui se passe |
|---|---|
| **En continu** | Le score se met à jour quand un événement est **confirmé** (règlement confirmé par les deux parties, vente conclue vérifiée…). L'utilisateur voit son rang et sa « part en jeu » estimée. |
| **Chaque mois (le 1er)** | Instantané officiel du classement, horodaté et haché (empreinte publiée). Les **parts en jeu** sont recalculées : `en_jeu(i) = part_courbe(rang_i) × réserve_ouverte × facteur_réseau`. Celui qui monte gagne, celui qui descend perd. |
| **Chaque trimestre** | **Acquisition** : chaque membre acquiert `v` = 3 % de sa part en jeu moyenne du trimestre. Cette part devient un droit d'option acquis, puis une action réelle. |
| **30 jours après le trimestre** | Période de contestation et d'audit anti-fraude. Ensuite, inscription au registre des actions. |

**Pourquoi « 3 % par trimestre »** : la réserve se libère progressivement (environ la moitié en 6 ans), donc **les membres qui arrivent dans 3 ou 5 ans ont encore quelque chose à gagner**. Si l'on distribuait tout immédiatement, les premiers inscrits capteraient les 20 % pour presque rien.

Rester **au même rang**, si tous les rangs sont occupés, donne en actions réelles :

| Durée au même rang | v = 3 %/trimestre | v = 5 %/trimestre |
|---|---:|---:|
| 1 an | 11,5 % de la part du rang | 18,5 % |
| 3 ans | 30,6 % | 46,0 % |
| 5 ans | 45,6 % | 64,2 % |
| 10 ans | 70,4 % | 87,1 % |

Exemple avec la courbe A : rester 1er pendant 5 ans donne environ 2,3 % du capital en vraies actions, et la part en jeu reste ensuite disponible.

### 6.2 Le facteur réseau (indispensable au lancement)

Sans garde-fou, avec 30 utilisateurs la première année, celui qui fait une seule vente devient 1er et accumule des parts disproportionnées. Je propose donc :

`facteur_réseau = min(1, revenu E-Dome des 12 derniers mois / revenu de référence)`

Le revenu de référence est **à décider**, par exemple 500'000 CHF par an. Tant que le réseau est petit, les parts en jeu sont petites. Ce qui n'est pas distribué **reste dans la réserve** et n'est perdu par personne. La règle est simple à expliquer : « La part en jeu grandit avec E-Dome. »

### 6.3 Réponses aux questions du §7 de la demande

| Question | Réponse proposée |
|---|---|
| Détention immédiate ou conditionnelle ? | **Conditionnelle d'abord** (parts en jeu), puis **définitive** par fractions trimestrielles |
| Transferts automatiques entre utilisateurs ? | **Oui pour les parts en jeu** : c'est un simple recalcul contractuel, chaque mois. **Non pour les actions acquises** : elles ne bougent jamais sans l'accord du détenteur |
| Hebdomadaire ou mensuel ? | Classement **en continu**, parts en jeu **mensuelles**, acquisition **trimestrielle**. Une acquisition hebdomadaire multiplierait les frais, les événements fiscaux et les erreurs |
| Période de vérification ? | **Oui, 30 jours** après chaque trimestre, avant l'inscription au registre |
| Corriger une erreur après coup ? | Avant inscription : correction libre. Après inscription : **jamais de reprise**. On compense sur l'acquisition suivante (crédit ou débit de parts en jeu), sauf fraude |
| Utilisateur qui quitte E-Dome | Garde ses actions acquises (il reste actionnaire). Ses parts en jeu retournent à la réserve |
| Décès | Les actions acquises passent aux héritiers (transfert soumis au conseil, sans refus abusif). Les parts en jeu s'éteignent |
| Utilisateur qui refuse les règles | Il ne participe pas : le programme est une **adhésion volontaire**. Un changement de règles ne vaut que pour l'avenir. Celui qui le refuse garde ses actions acquises et sort du classement |
| Vendre avant de perdre sa place ? | **Le problème disparaît** : les parts en jeu sont incessibles, et une action acquise ne peut pas être perdue en descendant. S'y ajoutent un lock-up de 12 mois et des actions liées |
| Manipulation du classement | Voir §7 |

---

## 7. Le moteur de score

### 7.1 Principe : **1 point = 1 CHF de valeur réelle et vérifiée pour E-Dome**

Un score lisible, aligné sur la seule chose qui fait la valeur des actions (le revenu), et coûteux à falsifier.

| Composante | Points | Source existante | Pourquoi c'est difficile à truquer |
|---|---|---|---|
| **Revenu E-Dome généré comme apporteur** | 1 point par CHF de part E-Dome (`fee_chf`) d'un règlement `confirmed` | `settlements`, `apport_links` | Truquer coûte **12 % du montant en vrai argent** |
| Revenu E-Dome généré comme vendeur | 0,5 point par CHF | `settlements` (payeur) | Idem |
| **Vente conclue vérifiée** | + 200 points par vente comme apporteur ; + 100 comme vendeur ; jamais plus que les points de l'affaire | `deal_steps` statut « conclue » + **preuve d'inscription au registre foncier** (à ajouter) | Une vente immobilière suisse passe par un acte notarié et une inscription au registre foncier : **la preuve la plus solide qui existe** |
| Membres actifs apportés | 20 % des points gagnés par le filleul pendant 24 mois (en plus des siens, sans les réduire) | `referral_links`, sources de trafic (011) | Un faux compte rapporte 0, puisqu'il ne génère aucun revenu |
| Annonces de qualité | + 10 points par annonce vérifiée (`verified_at`) qui reçoit au moins 3 demandes qualifiées, plafonné à 50 par mois | `properties`, `inquiries`, migration 014 | Plafond, et vérification humaine |
| Régularité | × (1 + 0,02 par mois actif sur les 12 derniers mois), plafonné à × 1,24 | Calcul | Récompense la constance plutôt qu'un coup isolé |
| Pénalités | − 100 % du mois concerné en cas de signalement fondé (`listing_reports`) ou de règlement `disputed` tranché contre le membre | Migration 014, `settlements` | |

- **Fenêtre** : 12 mois glissants, avec un poids décroissant (mois récent = 1, mois le plus ancien = 0,25).
- **Contenus et engagement** : volontairement **faiblement pondérés et plafonnés**. Ce sont les signaux les plus faciles à fabriquer, et donner du capital pour des « posts » attirerait le spam.

### 7.2 Éligibilité

- Compte vérifié (KYC : identité et résidence en Suisse) ;
- contrat de participation signé ;
- au moins 200 points sur 12 mois ;
- **aucun lien d'identité entre l'apporteur et le vendeur d'une même opération** : même personne, même ménage, même IBAN ou même appareil.

### 7.3 Menaces et parades

| Attaque | Parade |
|---|---|
| Faux comptes (sybil) | KYC obligatoire pour être classé ; les points de parrainage n'arrivent qu'avec du revenu réel |
| Fausse vente entre complices | Preuve du registre foncier ; contrôle des liens (IBAN, adresse, appareil) ; audit aléatoire de 10 % des ventes avant chaque acquisition ; clause de fraude (rachat à la valeur nominale) |
| Commission gonflée artificiellement | Elle coûte 12 % en vrai argent ; plafond de points par opération (par ex. 5'000) ; contrôle de cohérence par rapport au prix |
| Parrainage abusif | Plafond de filleuls comptés ; filleul inactif = 0 point |
| Spam de contenus | Plafonds mensuels ; seules les annonces vérifiées ayant reçu des demandes comptent |
| Manipulation en fin de période | Score sur 12 mois glissants et moyenne trimestrielle des parts en jeu : un pic de dernière minute pèse peu |
| Collusion « je te laisse la 1re place » | Score fondé sur le revenu : céder des points revient à céder du revenu réel |
| Erreur ou abus interne | Instantanés hachés et publiés ; journal append-only ; double validation admin de chaque acquisition ; export trimestriel chez le fiduciaire |

**À tester avant le lancement** : le labo IA (`lab/sim`) peut simuler 10 000 agents dont, par exemple, 5 % de fraudeurs, et mesurer combien de capital ils captureraient avec chaque parade.

---

## 8. Architecture technique dans le code existant

### 8.1 Nouvelles tables (migration `018_participation`, à écrire plus tard)

| Table | Rôle |
|---|---|
| `participation_members` | Adhésion : `user_id`, statut KYC, résidence, date de signature du contrat, version du contrat, éligibilité |
| `score_events` | **Grand livre append-only** : `user_id`, type, points, `source_table`, `source_id`, `occurred_at`, `confirmed_at`, `reversed_by`. Il est alimenté **par déclencheurs** depuis `settlements` (passage à `confirmed`), `deal_steps` (vente conclue vérifiée), les parrainages et `listing_reports`. Aucune écriture par le client |
| `ranking_snapshots` | Instantané mensuel : période, `user_id`, score, rang, part en jeu (en millionièmes du capital), empreinte SHA-256 de l'ensemble |
| `vesting_events` | Acquisition trimestrielle : membre, nombre d'actions, statut `proposee → contestable → validee → inscrite`, deux validations admin |
| `share_register` | **Registre des actions légal** (art. 686 CO) : détenteur, nombre, date d'acquisition, mode, référence du document signé. Lecture limitée au détenteur et aux admins ; journal d'audit |
| `fraud_reviews` | Audits, décisions, recours |

Règles :
- RLS stricte, et écriture uniquement par la clé de service.
- Les points et les rangs ne sont **jamais** calculés côté client.
- Comme pour les migrations 010 à 017, le code doit continuer de fonctionner tant que la migration n'est pas appliquée.

### 8.2 Ce qui est réutilisé

| Existant | Usage |
|---|---|
| `supabase/migrations/008_reglements.sql` (`settlements`, statuts) | Source principale des points (revenu confirmé) |
| `009_apport.sql` (`apport_links`, `property_events`) | Attribution apporteur → bien |
| `010_parcours_vente.sql` (`deal_steps`, `sale_price`) | Ventes conclues |
| `011_sources_trafic.sql`, `src/lib/referral-links.ts` | Parrainage |
| `014_confiance.sql` (`listing_reports`, `verified_at`), `src/lib/trust.ts` | Qualité et pénalités |
| `src/lib/leads/score.ts` | Modèle d'un barème isolé et documenté |
| `src/app/api/cron/alertes` + `src/lib/cron-auth.ts` + `vercel.json` | Cron mensuel et trimestriel (`/api/cron/classement`) |
| `src/app/(app)/admin/traction` (revenu théorique), `admin-guard.ts` | Console `/admin/participation` (validation des acquisitions, audits) |
| `src/lib/email/templates.ts` | E-mails « Votre rang ce mois-ci », « Acquisition trimestrielle à valider » |
| `lab/sim` | Simulation des attaques et calibrage de la courbe |
| Composants `StatCard`, `MetricStrip`, `PageHeader` (DESIGN.md v2) | Pages membres ; la couleur laiton reste réservée aux montants |

### 8.3 Pages (seulement après validation juridique)

- `/participation` : règles, simulateur « si je reste 12ᵉ pendant 2 ans », sans montant en CHF promis.
- `/participation/classement` : classement public par **pseudonyme** (LPD : pas de noms par défaut).
- Espace membre : mon score, la ventilation des points, ma part en jeu, mes actions acquises, mes documents.
- `/admin/participation`.

---

## 9. Modèle économique

| Sujet | Analyse |
|---|---|
| **Fondateurs** | De 100 % à 80 % une fois la réserve entièrement acquise, et seulement à ce terme : avec v = 3 %, environ 70 % de la réserve est acquise après 10 ans |
| **Levées de fonds** | Une réserve communautaire est un argument (communauté alignée). Mais les investisseurs exigeront : une réserve exprimée en **nombre fixe d'actions** (diluée comme les autres lors des tours suivants, sans garantie de rester à 20 %) ; un drag-along ; une seule voix représentative ; et souvent des actions privilégiées pour eux. **À décider : la communauté est-elle protégée contre la dilution ?** (je recommande non, comme les fondateurs) |
| **Valorisation** | Elle n'existe pas aujourd'hui. Pour l'impôt, la valeur d'actions non cotées se calcule par formule (méthode des praticiens, circulaire n° 28 de la CSI) ou par le prix d'une transaction récente. **Elle est très basse tant que l'entreprise est jeune**, ce qui rend l'impôt à l'acquisition faible au début |
| **Dividendes** | Peu probables avant plusieurs années (startup). Ils sont soumis à l'impôt anticipé de 35 %, récupérable par un résident suisse qui les déclare |
| **Augmentation de capital** | Les membres ont un droit préférentiel de souscription, sauf suppression pour justes motifs : ils peuvent suivre, ou être dilués |
| **Vente d'E-Dome** | Les actionnaires de la communauté vendent au même prix (tag-along) et sont obligés de suivre (drag-along). **À décider : les parts en jeu non acquises sont-elles acquises par anticipation au moment de la vente ?** Recommandation : oui, 50 % des parts en jeu du dernier instantané |
| **Liquidité réelle** | Avant une vente ou une introduction en bourse, **aucune liquidité garantie**. La proposition : une fenêtre de rachat annuelle par E-Dome (si des réserves existent et dans la limite légale de 10 % d'actions propres), et plus tard un marché entre membres via un prestataire autorisé |

**Ce qu'il faut dire honnêtement aux utilisateurs** : « Vous devenez propriétaire d'une partie d'E-Dome. Cette part peut valoir beaucoup si E-Dome réussit, rien si elle échoue. Elle n'est pas un revenu et ne peut pas être revendue librement avant longtemps. » Votre revenu immédiat reste la commission d'apport.

---

## 10. Fiscalité (à valider par un fiscaliste)

- **Pour l'utilisateur** : une action reçue en contrepartie d'une performance est très probablement un **revenu imposable** à sa valeur vénale au moment de l'acquisition. Les règles favorables aux participations de collaborateurs (art. 17a ss LIFD, décote de 6 % par année de blocage) visent **les salariés**. Leur application à des membres non salariés est incertaine. Un apporteur actif, qui exerce déjà une activité indépendante, pourrait de plus devoir des **cotisations AVS** sur cette valeur. **[fiscaliste]**
- **Pour E-Dome** :
  - attestations annuelles à fournir ;
  - droit de timbre d'émission de 1 % au-delà d'une franchise de 1 million de CHF d'apports **[fiscaliste : vérifier l'application]** ;
  - traitement comptable de l'attribution.
- **Utilisateurs étrangers** : fiscalité de leur pays de résidence, d'où **la limitation aux résidents suisses en phase 1**.
- **Conséquence pratique** : plus l'attribution intervient tôt, plus la valeur est basse et plus l'impôt est faible. C'est un argument pour une première acquisition dès que la SA existe.

---

## 11. Risques majeurs

| Risque | Gravité | Parade |
|---|---|---|
| Promesse publique d'actions avant validation (qualification d'offre de valeurs mobilières, publicité) | **Élevée** | Rien de public avant l'avis d'avocat ; moteur de score interne d'abord |
| Reprise forcée contestée | Élevée | Supprimée par la mécanique en deux couches |
| Fraude pour capter des actions | Élevée | Score fondé sur le revenu, registre foncier, KYC, audit, clause de fraude, simulation |
| Impôt dû sur une valeur sans liquidité (« dry income ») | Moyenne | Attribution tôt, seuil minimal, fiche fiscale claire ; éventuellement E-Dome paie la valeur nominale |
| Coût d'administration de centaines de petits actionnaires | Moyenne | Seuil minimal, 250 rangs actifs au départ, outillage automatisé |
| Investisseurs rebutés | Moyenne | Pacte avec représentant commun, drag-along, nombre fixe d'actions |
| Perte de confiance si les règles changent | Moyenne | Changements pour l'avenir seulement, droits acquis intouchables, versions du contrat |
| Effet « tout pour les premiers inscrits » | Moyenne | Libération progressive (v = 3 %) et facteur réseau |
| Confusion avec le statut de courtier (part de 12 %) | À vérifier | Même avocat, même dossier |
| Données personnelles (classement public) | Faible | Pseudonymes par défaut, consentement |

---

## 12. Plan de réalisation

| Étape | Contenu | Prérequis | Code ? |
|---|---|---|---|
| **0. Décisions** | Tes réponses au §13 | — | Non |
| **1. Juridique et société** | Avocat en droit des sociétés et des marchés financiers (offre, publicité, art. 973d, faisabilité du capital conditionnel pour des tiers, clause de fraude) ; fiscaliste ; constitution de la SA avec les statuts adaptés (capital conditionnel, actions liées) ; rédaction du contrat de participation et du pacte | Budget avocat et notaire **à chiffrer par devis** | Non |
| **2. Moteur de score interne** (possible **dès maintenant**, sans aucune promesse) | Migration `score_events` et `ranking_snapshots` ; déclencheurs sur les tables existantes ; cron mensuel ; page admin **non publique** qui montre le classement calculé | Aucun : se calibre sur les vraies données | Oui |
| **3. Simulation des attaques** | Extension de `lab/sim` : fraudeurs, faux comptes, collusion ; choix de la courbe (A ou B), de `v` et du facteur réseau | Étape 2 | Oui |
| **4. Programme fermé (pilote)** | 20 à 50 membres volontaires, KYC, signature du contrat, parts en jeu visibles, **première acquisition réelle** à la fin du premier trimestre | Étapes 1 à 3 validées | Oui |
| **5. Ouverture** | Pages publiques, extension progressive à 250 puis 1 000 rangs, fenêtre de rachat annuelle | Retour d'expérience du pilote, avis d'avocat sur la communication | Oui |
| **6. Tokenisation (optionnelle)** | Conversion en droits-valeurs inscrits via un prestataire suisse, si un marché secondaire est souhaité | Volume suffisant, autorisations du partenaire | Oui |

---

## 13. Décisions qui t'appartiennent

1. **Forme de la société** : SA dès le départ, ou Sàrl puis transformation en SA avant le premier membre ? (Le programme exige une SA.)
2. **Courbe** : A (1er = 5 %), B (1er = 8 %) ou une autre valeur ?
3. **Nombre de rangs** : 250 au lancement puis 1 000, ou 1 000 tout de suite ?
4. **Rythme de libération `v`** : 3 % par trimestre (la réserve dure environ 10 ans) ou 5 % (plus rapide, moins pour les futurs membres) ?
5. **Revenu de référence du facteur réseau** (par ex. 500'000 CHF de revenu E-Dome par an) ?
6. **Droits de vote** : actions ordinaires avec vote, ou **bons de participation** (droits économiques identiques, sans vote, art. 656a ss CO) ?
7. **Dilution** : la communauté est-elle protégée lors des levées, ou diluée comme les fondateurs (recommandé) ?
8. **Vente d'E-Dome** : les parts en jeu sont-elles acquises par anticipation (recommandé : 50 %) ?
9. **Qui paie la valeur nominale** à l'exercice : l'utilisateur (quelques francs) ou E-Dome ?
10. **Résidence** : Suisse seulement au départ (recommandé) ?
11. **Feu vert pour l'étape 2** (moteur de score interne, non public), qui ne promet rien et qui est utile quelle que soit la suite ?

## 14. Questions précises pour l'avocat

1. Une attribution gratuite d'actions ou d'options, conditionnée à une performance sur la plateforme, est-elle une « offre » au sens de la LSFin ? Quelles exceptions (art. 36) s'appliquent, et comment communiquer sans faire de publicité réglementée ?
2. Le capital conditionnel (art. 653 CO) peut-il bénéficier à des utilisateurs non salariés (« tiers ») ? Quelle libération est admissible à la valeur nominale ?
3. La clause de fraude (option d'achat à la valeur nominale dans un contrat et dans le pacte) est-elle valable et exécutable ?
4. Les parts en jeu sont-elles bien de simples droits contractuels, et non des valeurs mobilières, tant qu'elles ne sont pas acquises ?
5. Quels motifs statutaires de refus de transfert pour des actions liées non cotées (art. 685b CO) ?
6. En cas de tokenisation, une clé de reprise de l'émetteur est-elle compatible avec l'art. 973d al. 2 CO ?
7. Le lien entre les actions de la communauté et la part de 12 % change-t-il l'analyse « courtier » ?
8. Quelle est la qualification fiscale et sociale (AVS) pour un membre non salarié ? **[fiscaliste]**

---

## Sources

- Actions propres, plafond de 10 % (art. 659 CO) : [droit-bilingue.ch, art. 659](https://www.droit-bilingue.ch/fr-en/2/22/220-659-913.html) ; motifs de refus pour les actions nominatives liées non cotées : [juriup.ch, art. 685b CO](https://juriup.ch/lois/co/art-685b/)
- Marge de fluctuation du capital (révision 2023) : [droit-bilingue.ch, art. 653s](https://droit-bilingue.ch/fr-en/2/22/220-653s-897.html) ; [WEKA, capital-actions](https://www.weka.ch/themes/droit/droit-des-societes/societe-anonyme-sa-et-sarl/article/capital-actions-ce-que-les-pme-doivent-savoir/)
- Sàrl, cession de parts et inscription des associés : [onlinekommentar.ch, art. 786 CO](https://onlinekommentar.ch/fr/kommentare/or786) ; [OFRC, communication 2009/1](https://www.bj.admin.ch/dam/bj/fr/data/wirtschaft/handelsregister/praxismitteilungen/praxismitteilung-2009-01.pdf.download.pdf/praxismitteilung-2009-01-f.pdf)
- Pactes d'actionnaires et obligation de vente : [droitpourlapratique.ch, convention d'actionnaires](https://droitpourlapratique.ch/subtheme/convention-dactionnaires)
- LSFin, dispenses de prospectus : [cdbf.ch](https://cdbf.ch/fr/1037/) ; [justement.ch, art. 36 FinSA](https://justement.ch/en/doc/act/ch/950_1/tit_3/chap_1/sec_1/art_36) ; [MLL, seuil de 500 investisseurs](https://mll-legal.com/wp-content/uploads/2020/09/499__1__500_Practical_approach_on_new_500-investor_threshold_exemption.pdf)
- Droits-valeurs inscrits (art. 973d CO) : [juriup.ch, art. 973d](https://juriup.ch/lois/co/art-973d/) ; [cdbf.ch](https://cdbf.ch/fr/1060/) ; [WEKA](https://www.weka.ch/themes/droit/droit-des-societes/societe-anonyme-sa-et-sarl/article/titres-reglementations-avancees-sur-les-papiers-valeurs-blockchain/)
- Systèmes de négociation DLT (FINMA) : [FINMA, autorisation](https://www.finma.ch/en/authorisation/fintech/dlt-handelssystem/) ; [FINMA, BX Digital, mars 2025](https://www.finma.ch/en/news/2025/03/20250318-mm-dlt-handelssystem/)
- Actions tokenisées de PME suisses : [KMU admin, interview](https://www.kmu.admin.ch/kmu/en/home/new/interview/2024/investors_can_invest_in_local_companies_thanks_to_tokenisation.html) ; [Startupticker, SDX et Aktionariat](https://startupticker.ch/en/news/sdx-makes-aktionariat-s-tokenized-shares-bankable) ; [DefiLlama, Aktionariat](https://defillama.com/rwa/platform/aktionariat)
- Solana Token-2022 : [Solana, extensions](https://solana.com/developers/docs/tokens/extensions.md) ; [Solana, choix des contrôles](https://solana.com/ar/developers/docs/tokenization/design/choosing-controls) ; [Solana, rent](https://solana.com/developers/docs/core/rent.md) ; [Solana, réduction de la rent](https://solana.com/fi/upgrades/reduced-rent)
- Imposition des participations : [AFC, participations de collaborateurs](https://www.estv.admin.ch/dam/fr/sd-web/diIxS4zHUnYR/2-13-mitarbeiterbeteiligungen.pdf) ; [Genève, pratique](https://www.ge.ch/imposition-participations-collaborateur/precisions-concernant-pratique) ; [Neuchâtel, circulaire 37](https://www.ne.ch/sites/default/files/2025-12/SCCO_Circulaire37_AFC_ImpositionParticipationsCollaborateur_IS.pdf)

Points non vérifiés sur le texte officiel (Fedlex), à confirmer par l'avocat :
- l'art. 653 CO (bénéficiaires « tiers ») ;
- l'art. 680 CO ;
- l'art. 656a CO (bons de participation) ;
- l'art. 859 CO (rémunération des parts de coopérative) ;
- la lettre exacte de l'art. 36 LSFin ;
- le droit de timbre d'émission.

Les simulations de ce document (courbes, acquisition) ont été calculées pour cette étude et sont reproductibles avec les formules du §5.2 et du §6.1.
