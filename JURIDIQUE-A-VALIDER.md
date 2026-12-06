# Questions à valider par un avocat

Document destiné à un conseil juridique suisse. Chaque point porte : la
question précise, l'enjeu, la position retenue à ce jour, et **ce qui change si
elle tombe**.

Le raisonnement complet est dans [`analyse/juridique.md`](analyse/juridique.md),
les arbitrages dans [`DECISIONS.md`](DECISIONS.md). Rien de ce qui suit n'a été
validé par un professionnel : ce sont des positions de travail, prises pour
pouvoir avancer, et conçues pour être réversibles.

**Contexte.** E-Dome est une plateforme immobilière suisse en construction,
sans société constituée à ce jour. Elle se présente comme un réseau
professionnel avec une couche transactionnelle, et non comme une agence. Quatre
règles fondent le modèle :

1. E-Dome ne signe aucun mandat.
2. E-Dome ne négocie aucun prix.
3. E-Dome ne perçoit aucune commission sur le prix d'une vente ni sur un
   loyer ; sa seule rémunération sur les biens est une part de 12 % de la
   commission d'apport, due seulement si celle-ci l'est. *(reformulée le
   26.11.2026, voir ci-dessous)*
4. E-Dome n'est jamais dépositaire des fonds de ses utilisateurs ; la
   commission est payée directement par le vendeur à l'apporteur, seule la
   part E-Dome est versée à E-Dome. *(reformulée le 26.11.2026)*

> **Mise à jour du 26.11.2026 — à relire en premier.** Avec la commission v2
> (fixe ou %, due par défaut à la conclusion), l'ancienne règle 3 (« aucune
> rémunération dont l'exigibilité dépend de la conclusion ») était devenue
> FAUSSE : la part E-Dome (12 %) d'une commission due à la vente dépend de la
> conclusion. Elle a été réécrite pour dire ce qui est vrai, dans l'interface
> et dans les conditions (§2, généré depuis `src/lib/model/rules.ts`).
> **Questions :** (a) cette part, liée à la conclusion, fait-elle d'E-Dome un
> courtier au sens de l'art. 412 CO (avec les conséquences cantonales, p. ex.
> Tessin, et le projet genevois PL 13732) ? (b) la règle 2 (« n'indique à
> personne une occasion de conclure en échange d'une rémunération ») reste-t-elle
> exacte alors que la plateforme présente les biens aux apporteurs et perçoit
> cette part ? (c) si la réponse inquiète : repli possible sur une part E-Dome
> forfaitaire et non conditionnée (abonnement apporteur ou frais fixes vendeur),
> ou sur des commissions fixes dues à l'acceptation uniquement.

---

## 0. LE NOUVEAU MODÈLE D'AFFILIATION — priorité absolue de relecture (Mission 2)

*Ajouté à la demande du fondateur, en tête, parce que l'analyse interne (agent
juridique, `analyse2/juridique-modele.md`) conclut que la mécanique « prime sur
les biens » n'est pas une extension mineure du programme apporteurs mais un
**changement de nature de risque**.*

**Le mécanisme.** Le vendeur d'un bien (vente ou location longue durée) fixe une
**prime en francs** (fourchette de travail 50–3 000 CHF, cf. §0.4), payée
lorsqu'il **accepte** une mise en relation amenée par un apporteur (une demande
de visite acceptée). Le paiement **ne dépend jamais** de la conclusion de la
vente. E-Dome prélève une part **à l'intérieur** de cette prime (hypothèse de
travail 12 %, plancher 3 CHF).

### 0.1 — La mise en relation acceptée est-elle distincte du courtage ? [LE POINT CENTRAL]

**Position de travail, à confirmer.** Pour **E-Dome**, les règles 1 et 2 (aucun
mandat, aucune négociation) restent tenues : elle n'indique pas elle-même
l'occasion de conclure. **Pour l'apporteur, en revanche, l'analyse interne
penche vers un risque réel** : amener une visite acceptée, c'est *indiquer une
occasion de conclure* (art. 412 CO), et déconnecter le paiement de la vente
n'écarte que **l'exigibilité conditionnée** (art. 413 CO), pas la
**qualification** — c'est exactement le principe déjà retenu dans `rules.ts`
(« un forfait non conditionné versé à un intermédiaire reste du courtage »).

> **Ce qui change si ça tombe.** L'apporteur immobilier serait un courtier de
> fait, soumis aux régimes d'autorisation là où ils existent. À trancher :
> l'apporteur agit-il à titre non professionnel/occasionnel (souvent hors champ)
> ou peut-il en faire une activité ?

### 0.2 — E-Dome prélève 12 % de la prime : le garde-fou, précisé [DÉCISION FONDATEUR + QUESTION AVOCAT]

**Décision du fondateur (2026-09-25) : E-Dome prélève 12 %** (paramétrable).
Motif : le risque de qualification en courtage (art. 412) pèse sur
**l'apporteur**, pas sur E-Dome ; **en Suisse le courtage est une activité
libre**, donc facturer un service à quelqu'un qui exerce une activité légale
n'expose pas E-Dome. Renoncer au revenu couvrirait un risque qui n'est pas le
nôtre et laisserait un pôle sans modèle économique.

**Le garde-fou est précisé, pas abandonné.** L'ancienne formule « sur une
commission, E-Dome ne prélève rien » visait la **commission d'une AGENCE sur une
vente immobilière**. Une **prime de mise en relation — fixe, en francs,
indépendante de la conclusion — n'est pas une commission.** Cette distinction
doit être rendue explicite dans `rules.ts`, les CGU et le glossaire, pour qu'on
ne puisse plus les confondre.

> **Question ajoutée par le fondateur, à confirmer par l'avocat.** Le fait que
> l'apporteur puisse être qualifié de **courtier** (art. 412) expose-t-il
> **E-Dome**, en Suisse, à un titre quelconque — **complicité**, **organisation
> d'une activité soumise à autorisation**, responsabilité de plateforme, ou
> autre ? La position de travail est que non (courtage = activité libre ; E-Dome
> fournit un outil et facture un service), mais le point doit être validé.

### 0.3 — Le risque « 1 % » : deux risques distincts

Si les vendeurs fixent spontanément leur prime autour de 1 % du prix, le système
**ressemble** à une commission de vente. À distinguer : **(a) la qualification**
(indépendante du montant — le design ne la corrige pas) et **(b) la
simulation/preuve** (art. 18 CO — le design peut l'écarter). **Verrous retenus :**
prime en CHF **jamais** indexée ni suggérée depuis le prix ; **plafond
recalibré à 3 000 CHF** (10 000 CHF ≈ 1 % d'un bien à 1 M, donc contre-productif) ;
une seule prime par annonce, fixée à la publication ; aucun affichage en % nulle
part ; aucun complément conditionné à la vente.

### 0.4 — Angles morts signalés

- **Contournement du déclencheur** : « visite acceptée » est robuste contre la
  conditionnalité, pas contre la visite-prétexte sur un deal déjà conclu ni la
  répétition sur le même acheteur → événement daté et vérifiable requis.
- **Collusion vendeur/apporteur** (comptes liés) : le seuil unique de 1 000 CHF
  est un faux sentiment de sécurité → détection **par paire de comptes** et
  **par cumul**, pas seulement par montant.
- **KYC transfrontière** (UAE, Maroc) : base de transfert nLPD à confirmer.
- **Trois mécaniques sous un seul mot « apporteur »** (abonnement / prime biens /
  affiliation marketplace) : elles portent des risques différents et devraient
  avoir **trois traitements distincts** dans les CGU.

### 0.5 — Dans quels pays le mécanisme « prime biens » est-il praticable ?

| Pays | Volet BIENS (prime CHF) | Volet MARKETPLACE (%) |
| --- | --- | --- |
| **Suisse** | À adapter (verrous ci-dessus + mise en garde apporteur) | OK |
| **France** | **EXCLU** — loi Hoguet, carte T (plus exposé que le cas déjà écarté) | OK |
| **Allemagne** | **EXCLU** — §34c GewO + régime résidentiel | OK |
| **Portugal** | **EXCLU** — licence AMI/IMPIC | OK |
| **Royaume-Uni** | À adapter — Estate Agents Act 1979 + AML | OK |
| **UAE** | À adapter — voie RERA International Broker à activer | OK |
| **Maroc** | À adapter — régime en évolution, à vérifier | OK |

Le volet **marketplace (%)** est confirmé **hors** courtage immobilier (art. 417
CO et les régimes de courtage visent l'immeuble, pas les formations/services) :
OK dans les sept pays, réserves seulement fiscales/déclaratives (DAC7). **Les
profils étrangers de la démo doivent refléter ces restrictions** (un profil
France/Allemagne/Portugal ne touche jamais de prime immobilière).

---

## 1. La reformulation de la règle 3 — et le rang des règles 1 et 2

**Question.** La formulation suivante protège-t-elle effectivement du
requalification en courtage, et les règles 1 et 2 suffisent-elles à couvrir le
critère de l'activité ?

> E-Dome ne perçoit aucune rémunération dont le **montant** ou l'**exigibilité**
> dépend de la conclusion d'une vente ou d'un bail d'habitation ou de locaux
> commerciaux. Ses prix sont fixés à l'avance, dus indépendamment du résultat,
> et identiques pour tous les utilisateurs d'une même formule.

**Enjeu.** Tout le modèle économique. Si E-Dome est courtier : responsabilité
pour conseil (art. 398 CO), révocabilité du mandat (art. 404 CO), réduction
judiciaire des commissions excessives sur les ventes d'immeubles (art. 417 CO,
droit impératif), double courtage quasi systématique (art. 415 CO), autorisation
cantonale dans certains cantons — et position de concurrente de ses propres
clientes agences.

**Position retenue.** Le cahier des charges initial affirmait qu'« une
rémunération proportionnelle et conditionnée à la conclusion correspond au
courtage (art. 412 et 413 CO) ». Notre analyse conclut que c'est inexact :
l'art. 412 CO définit le courtage par l'**activité** — indiquer une occasion de
conclure, ou servir d'intermédiaire pour la négociation, moyennant salaire — et
ne dit rien du mode de calcul ; l'art. 413 CO règle le droit au salaire et ne
qualifie rien. Conséquences retenues :

- un **forfait conditionné à la vente** est du courtage, et c'est le montage le
  plus dangereux — celui que la règle d'origine laissait passer ;
- un **pourcentage non conditionné**, assis sur un stock (biens actifs, sièges,
  volume publié) et non sur le produit de transactions conclues, n'est pas du
  courtage ;
- **la règle 3 ne protège de rien à elle seule.** Ce sont les règles 1 et 2 qui
  portent le critère de l'activité. Un forfait non conditionné versé à
  quelqu'un qui sert d'intermédiaire resterait du courtage.

**Sous-questions.**

- La qualification d'un **abonnement indexé sur le volume** (nombre de biens
  actifs, nombre d'agents) est-elle bien hors courtage, dès lors qu'il est dû
  indépendamment de toute conclusion ?
- L'argument « E-Dome fait comme les portails suisses, qui vendent de la
  visibilité à prix fixe » tient-il, sachant que les portails **n'organisent pas**
  de programme d'apporteurs rémunérés, **n'attribuent pas** de demandes
  d'accompagnement et **ne délivrent pas** de badge professionnel ?
- Un abonnement d'agence présenté comme donnant « accès aux vendeurs qui nous
  ont sollicités » redevient-il une rémunération pour l'indication d'occasions
  de conclure — payée par l'agence au lieu du particulier ?

**Si la position tombe.** Trois issues, par ordre de coût croissant : retirer le
prix indexé au volume du catalogue de formules (coût limité, il n'est pas encore
vendu) ; revoir la distribution des demandes d'accompagnement, dont dépend
l'argument de vente numéro un de l'Espace agence (coût élevé — voir §5) ;
assumer le statut de courtier, ce qui contredit le positionnement entier et la
promesse faite aux agences.

---

## 2. Frais directs ou frais destinataires — le choix le plus structurant

**Question.** Lequel des deux schémas d'encaissement est compatible avec la
règle 4, et quelles en sont les conséquences en matière de TVA et de
responsabilité ?

**Enjeu.** Avec les **frais destinataires**, les fonds transitent par le compte
de plateforme et E-Dome devient **vendeur apparent**. C'est exactement le
critère qui, sur les biens, déclenche l'art. 20a LTVA (§3). Avec les **frais
directs**, la promesse commerciale « taux tout compris » tombe : le prestataire
débite le vendeur, qui voit deux prélèvements.

| | Frais directs | Frais destinataires |
| --- | --- | --- |
| Règle 4 | Respectée au sens strict | Fragilisée : transit, même bref |
| Vendeur apparent | Le vendeur | **E-Dome** |
| TVA | Chacun facture sa part | Risque de facturer le prix entier |
| Responsabilité | Entre acheteur et vendeur | E-Dome exposée |
| Frais du prestataire | Au vendeur | Absorbés par E-Dome |
| Promesse « tout compris » | Tombe | Tenable |

**Position retenue.** **Frais directs par défaut**, parce que c'est l'option qui
respecte la règle 4 au sens strict. Le modèle de données représente les deux :
le panneau de flux d'argent porte une ligne « frais de paiement » distincte.

**Sous-questions.**

- Un transit de quelques secondes par le solde d'un prestataire agréé, sans
  libre disposition, sans intérêt et avec reversement immédiat, est-il
  compatible avec la règle 4 et hors du champ des dépôts du public ? Notre
  lecture retient les bornes de l'art. 5 al. 3 let. c de l'ordonnance sur les
  banques — aucun intérêt, exécution sous 60 jours. **À confirmer.**
- Le statut de vendeur apparent emporte-t-il, hors biens physiques, une
  responsabilité sur la conformité de la prestation ?
- La formulation de la règle 4 ci-dessous est-elle exacte dans les deux
  schémas ?

> E-Dome n'est jamais dépositaire des fonds de ses utilisateurs. Les paiements
> sont exécutés par un prestataire agréé. E-Dome ne dispose librement d'aucune
> somme appartenant à un utilisateur, ne verse aucun intérêt et ne conserve
> aucun solde : tout montant destiné à un tiers lui est reversé sans délai.

**Si la position tombe** (c'est-à-dire si les frais destinataires sont imposés
ou interdits) : dans un sens, la ligne « frais de paiement » apparaît séparément
sur chaque écran et le discours passe de « 12 %, tout compris » à « 12 % plus
les frais de votre prestataire » — environ **3,15 points** de taux perçu en
moins sur chaque pôle, ou un taux affiché plus élevé. Dans l'autre, il faut
réexaminer l'exposition TVA et de responsabilité sur l'ensemble des pôles, pas
seulement la boutique.

---

## 3. TVA — formations et boutique

**Question a) — art. 20a LTVA et boutique.** L'article répute l'exploitant
d'une plateforme fournisseur de la prestation lorsqu'il facilite une
**livraison de biens** au point que vendeur et acheteur concluent le contrat sur
la plateforme. Confirmez-vous qu'il vise les **biens** et non les services,
l'hébergement et les formations ?

**Enjeu.** Si l'article s'étend au-delà des biens, E-Dome devrait facturer le
prix entier avec TVA sur plusieurs pôles et en répondre — ce qui détruit
l'économie du modèle et contredit la règle 4.

**Position retenue.** La boutique reste en **affiliation seule** : E-Dome ne
facilite aucune livraison, ne conclut aucun contrat de vente de biens et
n'encaisse rien. C'est le **motif principal** de cette décision, avant tout
motif stratégique.

**Question b) — formations et prestataires étrangers.** La commission d'E-Dome
est une prestation de services, taxée à 8,1 % lorsque le destinataire est en
Suisse. Pour un créateur ou un hôte domicilié hors de Suisse, notre lecture
place la prestation au lieu du destinataire, donc **hors champ suisse**, avec
auto-liquidation chez lui. **À confirmer**, y compris la base d'article.

**Question c) — assujettissement et impôt sur les acquisitions.** Nous
envisageons un assujettissement volontaire dès le premier jour : une trentaine
d'abonnements d'agence franchissent déjà le seuil de 100 000 CHF, et l'impôt sur
les acquisitions frappe les services électroniques achetés à l'étranger — les
factures d'API d'intelligence artificielle comprises — au-delà d'un seuil que
nous croyons être de 10 000 CHF par an. **À confirmer.**

**Question d) — TTC ou HT.** Notre position : prix **TTC** aux particuliers
(prix effectivement à payer), **HT avec TVA séparée** aux professionnels, qui la
déduisent. Confirmez-vous l'obligation d'afficher TTC au consommateur, et sa
base ?

**Si la position tombe.** Sur (a) : le pôle boutique disparaît entièrement au
lieu de rester en affiliation, et l'exposition doit être réexaminée sur les
autres pôles. Sur (b) : il faut un traitement TVA **par transaction** et non un
taux global — le modèle de données le prévoit déjà par un champ dédié, mais les
écrans de prix changent. Sur (d) : tous les prix affichés changent de base.

---

## 4. Le programme apporteurs

**Question.** Le dispositif ci-dessous expose-t-il E-Dome à être regardée comme
organisant du courtage, et les formulations affichées sont-elles suffisantes ?

**Enjeu.** Notre analyse retient qu'un apporteur rémunéré pour avoir amené un
vendeur à une agence **est lui-même courtier** (courtage d'indication). Le
risque pour E-Dome n'est pas d'être courtière : c'est **d'organiser et
d'outiller** du courtage et d'en percevoir une part.

**Position retenue.**

- **Assiette** : le revenu **net encaissé par E-Dome, hors TVA, après frais de
  paiement**. Jamais un pourcentage du prix payé par le client.
- **Sur une commission d'agence, E-Dome ne prélève rien et ne reverse rien.**
  Elle ne calcule pas, ne suggère aucun barème, n'affiche aucune estimation, ne
  garantit rien, n'encaisse rien : l'outil enregistre ce que l'agence déclare.
- **Prime fixe** admise, mais versée seulement après un premier encaissement
  réel, et sur un critère d'activation objectif, vérifiable et **affiché avant
  l'apport**.
- **Pas de parrainage à deux niveaux** : profondeur bornée à 1 par
  construction. Base invoquée : la vente en boule de neige visée par la LCD —
  **lettre exacte à vérifier**.
- **Déclaration obligatoire avant le premier lien** : pays de résidence fiscale,
  particulier ou entreprise avec numéro IDE, engagement de ne pas négocier ni
  représenter.
- **Restriction géographique en `pays × type d'apport`** : Suisse ouvert (avec
  avertissement au Tessin) ; France et Émirats arabes unis, apport lié à une
  transaction **immobilière** désactivé ; ailleurs, apports immobiliers bloqués
  par défaut, apports non immobiliers ouverts.

**Sous-questions.**

- L'apporteur doit-il un statut ou une déclaration réglementaire ? Au-delà de
  quel seuil un numéro IDE devient-il exigible ?
- Sa rémunération relève-t-elle de l'AVS si l'activité est régulière, et de la
  TVA ?
- Le blocage en France est-il justifié ? Notre analyse relève un arrêt de la
  Cour d'appel de Dijon du 19 février 2009 jugeant qu'un site diffusant des
  annonces, rémunéré 1 % du prix en cas de vente, ne faisait pas d'entremise au
  sens de la loi Hoguet — mais c'est une cour d'appel, en 2009, avant ALUR, et
  l'exercice illégal est pénalement sanctionné. Nous maintenons le blocage par
  prudence, en tant qu'**organisateur** du réseau depuis la Suisse.
- Aux Émirats, le règlement de Dubaï n° 85 de 2006 prévoit une catégorie
  « International Broker » au registre RERA : est-ce une voie de conformité
  praticable, et le régime est-il bien émirat par émirat ?
- Des obligations de filtrage des sanctions (SECO) s'appliquent-elles à une
  plateforme non financière qui verse des sommes à des personnes physiques à
  l'étranger ?

**Les quatre formulations que nous prévoyons d'afficher** figurent au §3 de
`analyse/juridique.md`. Elles disent à l'apporteur ce que **lui** risque, et non
ce qu'E-Dome n'est pas. Merci de les relire mot pour mot.

**Si la position tombe.** Le programme apporteurs est le plan d'acquisition
principal. Si l'assiette ou le mécanisme sont jugés insuffisants, il faut soit
le restreindre aux apports non immobiliers — ce qui en retire l'essentiel de la
valeur —, soit le suspendre jusqu'à mise en conformité.

---

## 5. Les demandes d'accompagnement

**Question.** Le mécanisme ci-dessous évite-t-il la qualification de vente de
contacts, et par là le retour du courtage par la porte de l'abonnement ?

**Enjeu.** C'est l'argument de vente numéro un de l'Espace agence, principale
source de revenu récurrent. Notre analyse retient que la phrase « on ne vend pas
des contacts » n'est pas du positionnement mais **une condition de validité du
modèle**, et qu'elle doit figurer dans les conditions générales.

**Position retenue.** Une agence ne reçoit jamais un contact : elle voit une
**fiche anonyme** — type de bien, surface, fourchette de prix, commune,
échéance — et elle y **postule**. Les fiches sont visibles par **toutes** les
agences vérifiées du rayon, dans un ordre **chronologique**, jamais pondéré par
l'abonnement. Aucun paiement pour voir, aucun paiement pour postuler. Le
particulier compare et **ouvre le contact** lui-même : l'identité ne circule
qu'à cet instant. L'abonnement limite un **volume** de candidatures ouvertes
simultanément, jamais un **accès**.

**Sous-question.** Le critère de distribution doit-il être publié dans les
conditions générales pour être opposable ?

**Si la position tombe.** L'Espace agence perd son argument principal. Il
resterait les outils et la page publique — ce qui est vendable, mais contre des
logiciels métier installés depuis quinze ans.

---

## 6. Points de conformité à confirmer, sans position arrêtée

| Point | Ce que nous croyons | Statut |
| --- | --- | --- |
| **Autorisation cantonale du courtage** | Identifiée avec certitude au **Tessin** (LFid, RL 953.100). **Genève et Vaud : non vérifié** | **Ne rien écrire** dans les conditions à leur sujet |
| **Seuil hébergement / bail** | Une location de courte durée bascule vers le bail au-delà d'une certaine durée | Champ prévu au modèle, **valeur inconnue** |
| **Formule officielle du loyer initial** | Obligatoire dans NW, ZG, FR, VD, NE, GE, ZH, parfois seulement dans certaines communes selon la pénurie | Table éditable prévue ; **liste à confirmer** |
| **Numéro d'enregistrement UE, courte durée** | Exigible **depuis le 20 mai 2026** (règlement (UE) 2024/1028), et c'est la **plateforme** qui doit vérifier | **Urgent** : nous sommes en septembre 2026. Ce n'est pas un champ « après le lancement » |
| **Garantie de loyer** | Plafonnée à 3 mois (art. 257e CO), sur un compte au nom du locataire, **jamais détenue par E-Dome** | Aucun champ de détention ne doit exister au schéma |
| **Frais à la charge du locataire** | Interdits ; base invoquée art. 254 CO (transaction couplée) | Rendu **impossible par le schéma**, pas seulement par le code |
| **Avis** | Aucun avis sans transaction rattachée ; avantage reçu à déclarer | Champ obligatoire au modèle |
| **DSA / P2B** | Suspension motivée avec voie de recours ; paramètres de classement publiés | **Articles à vérifier** ; applicable seulement à l'ouverture de l'UE |
| **DAC7 / DPI** | Déclaration par les plateformes | Confirmation trouvée **seulement** pour les crypto-actifs (CARF, dès 2026). **À vérifier** pour l'immobilier |
| **Lex Koller (LFAIE)** | Information des acheteurs domiciliés à l'étranger sur les biens résidentiels suisses. Contingents cantonaux pour les logements de vacances | **Base d'article à vérifier** pour les contingents. Ne jamais écrire qu'un bien est « éligible aux acheteurs étrangers » |
| **Achat intégré iOS** | Ne s'applique pas à une application web installable. S'appliquerait à une application native distribuée par l'App Store vendant du contenu numérique | Décision reportée, **datée**. Échéance ferme : le prix différencié web / iOS doit être **prêt avant la première soumission** de `mobile/` à l'App Store, pas après. Une application soumise avec du contenu numérique payant et sans achat intégré est rejetée au titre de la règle 3.1.1 ; la corriger après un rejet coûte un cycle de revue complet |

> **Les conditions générales réécrites (étape 7).** `/conditions` passe de dix
> à treize sections, et les **quatre règles sont en §2, avant toute clause
> tarifaire, en toutes lettres** — composées depuis `PLATFORM_RULES`, donc
> impossibles à faire diverger de l'interface. Deux corrections de fond
> révélées à la rédaction : l'ancien glossaire définissait « Commission » comme
> « pourcentage prélevé par la Plateforme sur les transactions réalisées »
> (la règle 3 contredite dans les définitions), et confondait l'hôte de courte
> durée avec le vendeur. Le barème du §6 est **généré depuis `RATES`**. Tout
> ceci reste soumis à votre relecture — c'est un texte de maquette, pas un
> document validé.

> **Où ces points apparaissent dans la maquette (étape 5).** L'étape finale de
> `/publier` n'affiche plus de frais pour la vente et la location longue durée :
> c'est un **écran d'obligations** (`src/content/publier-obligations.ts`) qui
> rappelle au vendeur ou au bailleur la formule officielle du loyer initial, le
> droit de vendre/louer, la garantie de loyer, l'information Lex Koller, et —
> pour la courte durée — le numéro d'enregistrement. **Ces textes sont
> indicatifs et attendent votre relecture** ; ils ne prétendent pas être
> exhaustifs ni juridiquement définitifs.

---

> **Photos de profil de la démonstration (Mission 2, D16).** Les portraits
> Unsplash utilisés jusqu'ici représentaient des personnes **réelles** (des
> modèles photographiés), présentées comme des utilisateurs fictifs — un point
> de droit à l'image signalé par l'analyse juridique. Ils sont remplacés par des
> **visages synthétiques** (StyleGAN, via thispersondoesnotexist.com), qui ne
> représentent aucune personne existante, servis depuis `public/avatars/`.
> **À vérifier :** la licence du modèle StyleGAN2 (NVIDIA) est non commerciale.
> Acceptable pour une maquette de démonstration ; avant tout usage commercial ou
> promotionnel de ces images, confirmer le régime des images générées ou les
> remplacer par une source sous licence commerciale explicite.

---

## 7. Ce que nous nous interdisons déjà

Liste tenue à jour dans `analyse/juridique.md` §10. Les points les plus
structurants, pour que le conseil sache ce qui est **déjà** exclu :

- toute rémunération, forfait compris, due seulement si la vente ou le bail se
  conclut — y compris un « frais de dossier remboursé si ça ne se vend pas » ;
- tout prélèvement sur la commission d'une agence ;
- le mot « courtier », le rôle correspondant, et tout badge suggérant qu'E-Dome
  mandate quelqu'un ;
- vendre, réserver, prioriser ou pondérer contre paiement l'attribution d'une
  demande d'accompagnement ;
- un taux d'apporteur sans son assiette dans la même phrase ;
- le parrainage à deux niveaux ;
- toute promesse ou projection de rendement présentée comme un résultat
  attendu ;
- un avis sans transaction, ou sollicité contre avantage non déclaré ;
- du contenu sponsorisé non étiqueté, un classement modifié par paiement sans
  mention ;
- tout écran suggérant qu'E-Dome détient, séquestre ou garantit des fonds.

---

## Ajout 2026-11-19 — reprise de bail et récompenses (lancement)

1. **Prime offerte par un locataire sortant** à qui lui présente un locataire de
   remplacement (art. 264 CO). Hypothèse : relève du courtage (activité libre en
   Suisse, hors Tessin) ; montant fixe, dû à l'acceptation du contact, jamais un
   pourcentage du loyer. **À confirmer**, en particulier pour **Genève et Vaud**,
   qui encadrent certaines pratiques de location.
2. **Recherches à récompense** (chantier suivant) : un chercheur de logement ou
   une agence offre une récompense à qui lui trouve un bien ou un vendeur.
   Vérifier qu'une récompense payée par un **locataire** n'entre pas dans une
   interdiction cantonale de frais à la charge du locataire.
3. Texte affiché au locataire sortant (« ne rien exiger du repreneur », reprise
   de mobilier facultative) : relecture souhaitée.

## Règlements des primes et récompenses (migration 008) — à valider

- **Pilote sans intermédiaire financier** : le payeur verse le montant net
  directement à l'apporteur (TWINT, virement) ; E-Dome ne détient jamais les
  fonds. À confirmer : cette organisation n'exige aucune autorisation (LBA /
  intermédiation financière) tant qu'E-Dome ne touche pas l'argent.
- **Part E-Dome** (12 %, 3 CHF min.) : enregistrée mais non encaissée pendant le
  pilote. À décider : facturation (et TVA dès le seuil applicable) ou
  encaissement via le prestataire agréé (Stripe Connect, Payrexx).
- **Fiscalité et AVS des apporteurs** : les gains sont un revenu à déclarer ;
  une activité régulière peut relever de l'activité indépendante (AVS). À
  préciser dans l'aide et les conditions.
- **Coordonnées bancaires** : visibles du seul payeur d'un règlement en cours ;
  mentionner ce traitement dans la politique de confidentialité (nLPD).

## Commission d'apport v2 (lancement du 25.11.2026) — À VALIDER EN PRIORITÉ

Le modèle passe de la « prime fixe due à l'acceptation, jamais liée à la vente »
à une **commission d'apport** (courtage d'indication, art. 412 ss CO) :
fixe (50–50'000 CHF) ou **pourcentage du prix de vente final (0,1–3 %)**, due
**à la conclusion** (art. 413 CO) ou, si fixe, dès l'acceptation du contact.

Points à faire confirmer par un avocat avant d'annoncer publiquement les
commissions en pourcentage :
- **E-Dome perçoit une part (12 %) d'une commission liée à la conclusion** : E-Dome
  devient-il lui-même courtier ou sous-courtier ? Aucune autorisation en NE et VD
  selon la vérification rapide ; **Tessin exclu** (licence de fiduciaire
  immobilier) ; **Genève** : projet PL 13732 (registre, inscription) à suivre.
- **Forme du contrat** : l'acceptation en ligne et horodatée des conditions par
  le vendeur suffit-elle comme contrat de courtage ? Faut-il un écrit séparé ?
- **Preuve du lien de causalité** : lien tracé 60 jours + historique horodaté.
  Durée de 60 jours raisonnable ? Que se passe-t-il si l'acheteur revient après ?
- **Réduction judiciaire** (art. 417 CO) : plafond prudent de 3 % retenu.
- **Location** : commission fixe à la charge du bailleur uniquement ; vérifier les
  règles cantonales sur les frais facturés aux locataires.
- **Suivi des visites** (nLPD) : identifiant aléatoire en cookie, pas d'adresse IP ;
  mentionner le cookie et sa finalité dans la politique de confidentialité ;
  faut-il un bandeau de consentement ? (cookie fonctionnel/statistique interne).
- **TVA** sur la part E-Dome dès le seuil applicable.

## Ajouts du 5 décembre 2026

1. **La Part du réseau** (CGU §7 bis, docs/PROPRIETE-COMMUNAUTAIRE.md, V3).
   - Vérifier que la redistribution de 20 % du revenu selon un classement n'est ni un jeu d'argent au sens de la LJAr (pas de mise, pas de hasard), ni une offre de valeurs mobilières (LSFin), ni un placement collectif (LPCC).
   - Préciser la qualification fiscale et AVS des montants versés, ainsi que les attestations à remettre.
   - Vérifier la validité de la clause de restitution en cas de fraude.
2. **Facturation de la part E-Dome** (CGU §8) : facture au vendeur à 30 jours, conservation 10 ans. Questions à poser :
   - les mentions obligatoires d'une facture (raison sociale, IDE) ;
   - l'assujettissement TVA (seuil de 100'000 CHF, art. 10 LTVA) ;
   - les intérêts moratoires éventuels.
3. **Désabonnement en un clic** : les alertes de recherche sont suspendues, jamais supprimées. Conformité LPD à confirmer.

## Ajout du 6 décembre 2026

1. **Retrait d'une annonce et suspension d'un compte** (CGU §10 bis). Questions à poser :
   - la mise en garde envoyée aux personnes qui ont écrit au sujet d'une annonce soupçonnée de fraude : formulation prudente (atteinte à l'honneur, art. 173 ss CP ; protection de la personnalité, art. 28 CC) ;
   - la durée de conservation des motifs de retrait et des signalements.
