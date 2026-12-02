# Plan produit — E-Dome avant et après le lancement

*Audit du 2 décembre 2026, branche `feat/plateforme-v2`. Lecture de `MODELE.md`,
`REBUILD.md`, `LANCEMENT.md`, `FEUILLE-DE-ROUTE.md`, `JURIDIQUE-A-VALIDER.md`,
`DESIGN.md`, de la navigation (`src/lib/nav.ts`), des pages parquées
(`next.config.ts`), des routes de `src/app/(app)/`, des migrations 002 à 012 et
des écrans principaux (`src/components/listing`, `publish`, `demandes`,
`business`, `home`, `messages`, `layout`, `auth`). Le serveur de développement
ne répondait pas sur le port 3002 : aucune capture n'a été prise, le jugement
visuel repose sur le code et sur `DESIGN.md`.*

Le modèle ne change pas : publication gratuite, commission d'apport facultative
fixée par le propriétaire, 88 % pour l'apporteur, 12 % pour E-Dome (3 CHF au
minimum), aucun fonds détenu, Suisse romande d'abord, thème clair et accent
Léman.

---

## 0. Le verdict en cinq lignes

1. **La mécanique est plus solide que la vitrine.** Le parcours de vente (lead,
   visite, offres, étapes jusqu'à l'acte, commission calculée, règlement
   confirmé des deux côtés) est rare, même chez les grands portails. Il a été
   testé de bout en bout (21 contrôles sur 21, `LANCEMENT.md` §5).
2. **La recherche est celle d'un prototype.** Pas de carte, pas d'alerte, pas
   de favoris, pas de « pièces » (la norme suisse : « 3,5 pièces »), pas de NPA,
   des filtres qui ne vivent pas dans l'URL et un catalogue filtré dans le
   navigateur, plafonné à 200 biens.
3. **La confiance repose sur la bonne foi de chacun.** Aucun propriétaire
   n'est vérifié, aucune annonce ne peut être signalée, et la commission ne
   devient due que si le propriétaire déclare lui-même « Vendu ». L'apporteur
   n'a ni garantie ni historique de paiement à consulter.
4. **Le produit n'existe pas hors de l'onglet ouvert.** Les e-mails dépendent
   d'une configuration Resend pas encore confirmée. Il n'y a ni push ni PWA
   installable (le service worker actuel ne fait que se désinscrire), et l'app
   `mobile/` charge encore l'ancienne maquette `/feed`.
5. **Le vrai risque du lancement, c'est le marché vide.** Un acheteur qui voit
   six biens ne revient pas, et un apporteur qui ne voit aucun bien à
   commission non plus. Le plan doit traiter l'offre avant de polir.

---

## 1. Diagnostic parcours par parcours

### 1.1 Propriétaire : publier, recevoir, négocier, conclure

**Ce qui est déjà au niveau**
- Le formulaire de publication tient en une page, avec un aperçu en direct et
  un score de qualité (3 photos, titre, 250 caractères, surface, vidéo,
  commission). C'est la bonne idée d'Airbnb : guider vers une meilleure
  annonce.
- Les vraies photos sont stockées (Supabase Storage, URL signées), on peut
  ajouter une vidéo et changer la photo de couverture.
- L'éditeur de commission propose un montant fixe ou un pourcentage pour une
  vente, et seulement un montant fixe pour une location. Les conditions sont
  acceptées et horodatées.
- **Demandes** : une boîte unique avec un pipeline, un historique journalisé,
  des boutons Appeler, WhatsApp et e-mail, et le badge « lead apporté par… ».
- **Négociation** : offres et contre-offres, financement déclaré, durée de
  validité, écart au prix demandé, étapes suisses jusqu'à l'acte (promesse
  de paiement, acompte chez le notaire) et liste des documents pour le notaire.
- Tableau de bord en temps réel, kit de diffusion (newhome, Homegate,
  ImmoScout24, groupes locaux), aperçu de partage généré avec photo, prix et
  commission.

**Ce qui est faible ou manquant**
- **Les champs d'une annonce suisse sont incomplets.** On saisit des
  « chambres » et des « salles d'eau », jamais le nombre de pièces, que tout
  acheteur romand cherche en premier. Il manque aussi le NPA, la disponibilité
  pour une vente, l'étage (la colonne existe, le formulaire ne la propose pas),
  l'année de construction, les places de parc et, pour une location, la
  séparation entre loyer net et charges. Une fiche sans ces données paraît
  amateur face à Homegate.
- **Aucune géolocalisation.** `lat` et `lng` existent dans la table mais ne
  sont jamais remplies, ce qui rend toute carte impossible.
- **Aucun agenda de visites.** La demande de visite propose une date libre,
  et chaque visite se négocie au téléphone.
- **La conversation avec l'acheteur sort de la plateforme** (WhatsApp ou
  téléphone). C'est rapide, mais E-Dome perd l'historique, ce qui fragilise la
  preuve de causalité pour l'apporteur.
- **Le cycle de vie de l'annonce manque.** Aucun statut public « réservé » ou
  « sous offre », aucune expiration, aucune relance du type « votre annonce
  est-elle toujours disponible ? ». Une location louée reste en ligne tant que
  le propriétaire ne la retire pas. Les annonces périmées sont la première
  plainte des utilisateurs de portails.
- **Aucune aide au prix.** L'estimation est bloquée, à juste titre, car elle
  serait inventée. Mais le propriétaire n'a aucun repère : ni comparables
  internes, ni lien vers un outil externe.
- **Les notifications ne sont pas garanties** tant que `RESEND_API_KEY`,
  `EDOME_EMAIL_FROM` et le SMTP d'authentification ne sont pas confirmés en
  production. Un vendeur qui n'apprend pas qu'une demande est arrivée ne
  revient pas.

**Ce qui casse la confiance**
- La part de 12 % est réglée volontairement, par virement sur l'IBAN d'E-Dome
  ou sur « facture par e-mail ». Pour le vendeur, c'est flou (« qui me
  facture, quand ? ») et, pour E-Dome, c'est un risque de recouvrement.
- Le vendeur ne sait pas qui est l'apporteur : aucun profil, aucune
  vérification, aucun historique.

### 1.2 Acheteur ou locataire : trouver, évaluer, contacter

**Ce qui est déjà au niveau**
- L'Explorer ne montre que des biens réels, avec des états vides honnêtes.
  Aucune fausse donnée, ce qui est rare et précieux.
- La fiche du bien a été pensée pour convertir : prix affiché une seule fois,
  chiffres clés, galerie, vidéo, équipements, colonne de contact fixe, barre
  Contacter et Recommander sur mobile, calculateur « Puis-je me l'offrir ? ».
- On peut faire une demande sans compte, avec un pot de miel contre les robots.
- Le dossier de location est réutilisable et suit la norme romande (extrait
  des poursuites, fiches de salaire, pièce d'identité). Il se partage par un
  lien de 30 jours.

**Ce qui est faible ou manquant**
- **La recherche ne tient pas à l'échelle.** `listPublicProperties(200)` charge
  au plus 200 biens et les filtre dans le navigateur : au 201ᵉ, des résultats
  disparaissent sans prévenir. Les filtres ne sont pas dans l'URL : on ne
  peut ni partager une recherche, ni la retrouver avec « retour », ni
  l'enregistrer.
- **Pas de carte et pas de recherche par zone.** En Suisse, on cherche par
  commune, par NPA et par trajet, pas par mot-clé.
- **Pas d'alertes et pas de favoris** (`/favoris` redirige vers l'Explorer).
  Ce sont les deux fonctions qui font revenir un chercheur, et toutes les
  références les ont.
- Il manque des filtres par surface, par pièces et par disponibilité, ainsi
  qu'un tri « nouveautés ». La fiche n'affiche ni date de publication ni date
  de mise à jour.
- La fiche ne dit rien de la réactivité du propriétaire (délai de réponse) ni
  de son statut (vérifié ou non).

**Ce qui casse la confiance**
- **Personne n'est vérifié, et aucune annonce ne peut être signalée.** Sur
  les petites annonces de location, l'arnaque à la caution (« je suis à
  l'étranger, versez d'abord ») est un schéma connu. Une plateforme « sans
  agence » qui ne vérifie rien attire précisément ce schéma. Un seul cas
  médiatisé suffirait à tuer la marque en Suisse romande.
- La mention « proposé par son propriétaire » n'est pas prouvée.

### 1.3 Apporteur : trouver un bien, partager, suivre, être payé

**Ce qui est déjà au niveau**
- Sur la fiche, l'apporteur voit son gain net avant de partager, comme chez
  Whop ou Gumroad, puis obtient un lien personnel en un geste avec partage
  WhatsApp.
- L'attribution dure 60 jours et suit le dernier lien utilisé. Les visites
  sont tracées sans adresse IP.
- L'espace `/apporteurs` offre un lien en un geste, des chiffres sur 30 jours
  et un simulateur. Un tableau de bord suit chaque lien, et une messagerie
  vendeur ↔ apporteur est rattachée au lien.
- **Règlements** : montants figés (brut, part E-Dome, net), IBAN contrôlé, le
  payeur déclare le paiement, l'apporteur confirme ou conteste, et les
  transitions sont garanties en base.

**Ce qui est faible ou manquant**
- **L'attribution dépend d'un cookie.** Si le lien est ouvert sur un téléphone
  et la demande envoyée plus tard depuis un ordinateur, ou si l'acheteur
  appelle directement le numéro vu ailleurs, l'apporteur perd le lead. Il
  n'existe aucun moyen de « présenter un contact » de façon déclarative, avec
  le consentement de l'acheteur, sur un bien à commission v2 (le flux
  `createIntroduction` date de la prime v1).
- **Il n'y a pas de catalogue d'apporteur** : ni liste des biens à commission
  filtrable près de chez lui ou par montant, ni alerte « nouveau bien à
  commission à Lausanne ».
- **Le suivi n'est pas poussé.** L'apporteur doit ouvrir le tableau de bord
  pour savoir que son lead a visité ou fait une offre. Aucun e-mail ne lui
  annonce chaque étape.
- Rien sur ses obligations : revenu à déclarer, statut d'indépendant au-delà
  d'un certain volume, exclusion du Tessin. Il manque une page claire.

**Ce qui casse la confiance** (le point le plus grave du produit)
- **« Serai-je vraiment payé ? »** La commission ne devient due que si le
  vendeur passe lui-même la demande à « Vendu ». Rien n'empêche un vendeur de
  marquer « Perdu » puis de signer chez le notaire avec le même acheteur.
  L'apporteur n'a aucun moyen de le voir, aucune preuve exportable de
  l'accord et aucun historique de paiement du vendeur. Sans réponse à cette
  question, les bons apporteurs, ceux qui ont un vrai réseau, ne
  s'engageront pas.

---

## 2. Comparaison avec les références

Seules sont citées des fonctions publiques et générales de ces services.

| Point | Références | E-Dome aujourd'hui | Écart à combler |
|---|---|---|---|
| **Recherche** | Homegate, ImmoScout24 et newhome : filtres par commune ou NPA, rayon, pièces, surface, prix, disponibilité, et recherche dans l'URL. Comparis agrège les annonces de plusieurs portails. | Mot-clé, ville, type, budget, chambres. Filtrage dans le navigateur, rien dans l'URL. | Recherche côté serveur, filtres dans l'URL, pièces, NPA et surface. |
| **Carte** | Zillow, Airbnb, Homegate et ImmoScout24 : carte avec épingles de prix synchronisée avec la liste. Rightmove permet de dessiner sa zone de recherche. | Aucune carte (`maplibre-gl` retiré, aucune coordonnée). | Géocodage à la publication, puis carte et liste. |
| **Alertes** | Toutes les références : recherche enregistrée et alerte par e-mail ou push. | Aucune. | Alertes e-mail dès le lancement, push ensuite. |
| **Favoris** | Toutes les références (« wishlists » chez Airbnb). | Redirection vers l'Explorer. | Table `favorites` et cœur sur la carte du bien. |
| **Fiche** | Homegate et ImmoScout24 : pièces, étage, année, disponibilité, charges, plans. Zillow : historique de prix, demande de visite à un créneau. Rightmove : étiquettes « ajouté aujourd'hui » et « prix réduit ». | Bonne structure, mais données suisses incomplètes et aucune date affichée. | Champs suisses, dates, plans, statut « réservé ». |
| **Confiance** | Airbnb : identité vérifiée, avis des deux côtés liés à un séjour, taux de réponse. anibis : conseils anti-arnaque et signalement d'annonce. | Aucune vérification, aucun signalement, aucun avis. | Téléphone vérifié, signalement, conseils anti-arnaque, puis identité et avis liés à une transaction. |
| **Messagerie** | Airbnb et anibis : messagerie interne liée à l'annonce, coordonnées protégées. | Demande, puis WhatsApp, téléphone ou e-mail. Messagerie interne seulement entre vendeur et apporteur. | Fil acheteur ↔ vendeur dans la demande (historique et preuve), WhatsApp restant possible. |
| **Notifications** | Push et e-mail pour chaque message, chaque nouvelle annonce correspondante et chaque changement de prix. | E-mails codés (8 types), activation incertaine en production. Aucun push. | Resend actif, e-mails pour l'apporteur à chaque étape, web push. |
| **Mobile** | Applications iOS et Android natives chez toutes les références. | Site responsive soigné (barres fixes, cibles de 44 px). Ni PWA ni application, et un wrapper Expo obsolète. | PWA installable et push, puis Capacitor. |
| **Rapidité** | Recherche instantanée, images optimisées. | Rendu serveur, mais 200 biens chargés d'un coup et images signées non optimisées par `next/image`. | Pagination serveur, vignettes. |
| **Onboarding** | Airbnb : parcours d'hôte pas à pas. Stripe : liste d'activation. | Liste « Démarrer » sur l'accueil du membre, formulaire en une page. | Parcours de première annonce guidé, liste d'activation par rôle. |

**Ce qu'E-Dome a et que les portails suisses n'ont pas** : la commission
d'apport transparente et tracée, le parcours de vente jusqu'à l'acte côté
vendeur particulier, la publication gratuite sans renouvellement automatique
et le dossier de location réutilisable. Il faut les mettre en avant, pas les
cacher derrière une recherche faible.

---

## 3. À refaire entièrement ou à créer

### 3.1 À REFAIRE ENTIÈREMENT

| Élément | Pourquoi |
|---|---|
| **La recherche (Explorer)** | Le filtrage dans le navigateur sur 200 biens au plus, sans état dans l'URL, ne peut évoluer ni vers les alertes, ni vers la carte, ni vers des pages indexables. Il faut la refaire côté serveur : requête paramétrée, `searchParams` comme seule source de vérité, pagination, tri « nouveautés » et nombre de résultats. |
| **Le modèle de données d'une annonce** | Ajouter les pièces (au demi près), le NPA, la commune normalisée, les coordonnées, l'étage, l'année, la disponibilité, le loyer net et les charges, le parc, les plans et un **statut** (en ligne, réservé, vendu ou loué, retiré), plus une date de dernière confirmation. Sans ce socle, la carte, les alertes et la confiance restent impossibles. |
| **Le formulaire de publication** | Le passer en **parcours guidé par étapes** pour une première annonce : adresse avec autocomplétion et NPA, faits, photos, prix, commission, vérification du téléphone, aperçu. Il faut aussi la saisie depuis un téléphone (photos prises sur place). La page unique peut rester pour la modification. |
| **Le service worker et l'application `mobile/`** | Le service worker actuel n'est qu'un dispositif de désinscription, et l'app Expo charge `/feed`, une page parquée. Il faut repartir proprement : manifeste vérifié, service worker minimal (hors ligne et push) et supprimer le wrapper Expo. |
| **Le règlement de la part E-Dome** | Remplacer « IBAN en variable d'environnement ou facture par e-mail » par une **QR-facture suisse générée automatiquement** à la création du règlement (bibliothèque `swissqrbill`, déjà repérée dans `FEUILLE-DE-ROUTE.md`), avec relances. C'est le revenu de l'entreprise : il ne peut pas dépendre de la bonne volonté. |

### 3.2 À CRÉER

| Élément | Pourquoi |
|---|---|
| **Vérification du téléphone** (code SMS) pour publier et pour obtenir un lien d'apporteur | C'est le barrage minimal contre les fausses annonces et les comptes jetables, et la base de la détection de collusion déjà prévue (`MODELE.md` §4). |
| **Badge « Propriétaire vérifié »** (identité, puis justificatif de propriété comme un extrait du registre foncier ou une facture, vérifiés à la main au début) | Sans agence, la seule garantie offerte à l'acheteur, c'est E-Dome. Un contrôle manuel reste faisable tant qu'il y a moins de 100 annonces. |
| **Signalement d'annonce, modération et conseils anti-arnaque** sur chaque fiche de location (« ne versez jamais rien avant d'avoir visité et signé ») | C'est ce qu'anibis affiche, et c'est le risque de réputation n°1. |
| **Recherches enregistrées et alertes e-mail** | C'est le moteur de rétention d'un chercheur. Au lancement, cela sert aussi à **mesurer la demande** même quand l'offre est vide (voir §6). |
| **Favoris** | C'est le premier geste d'engagement d'un chercheur, et un signal utile au propriétaire (« 12 personnes ont enregistré votre bien », si le chiffre est réel). |
| **Carte avec liste synchronisée** (MapLibre et tuiles swisstopo ou OSM) | C'est le standard du marché. À livrer une fois le géocodage en place et l'offre suffisante pour qu'une carte ne soit pas vide. |
| **Fil acheteur ↔ propriétaire dans la demande** | Il garde l'historique (preuve de causalité pour l'apporteur), protège les coordonnées et permet le push. WhatsApp reste un bouton, pas le seul canal. |
| **Créneaux de visite** proposés par le propriétaire | Fini les allers-retours par téléphone. Chaque visite devient un événement daté, la meilleure preuve de causalité. |
| **Garanties pour l'apporteur** : (1) un **récapitulatif de l'accord** en PDF (bien, conditions, date d'acceptation, lien), téléchargeable ; (2) un **e-mail à chaque étape** de son lead ; (3) la **déclaration de vente croisée** : si le bien passe à « vendu » ou est retiré alors qu'un lead apporté était en offre, l'apporteur est notifié et peut demander une confirmation ; (4) la **fiabilité de paiement** visible sur le profil du vendeur (« a réglé 2 commissions sur 2 ») | Ces quatre mesures traitent la question « serai-je payé ? » sans détenir de fonds et sans sortir du modèle. |
| **Présentation déclarative d'un contact** (v2) : l'apporteur saisit le prénom et l'e-mail de l'acheteur, l'acheteur confirme par e-mail, l'attribution est faite | Elle couvre le cas où l'acheteur change d'appareil ou appelle directement, sans dépendre du cookie. |
| **Catalogue apporteur et alertes « biens à commission »** | L'apporteur cherche des occasions par zone et par montant, pas par bien. |
| **Page « Confiance et sécurité »** et page « Être apporteur : vos obligations » | Elles disent qui vérifie quoi, comment la commission est prouvée, ce qu'E-Dome ne fait pas (mandat, prix, fonds), et ce qui concerne la fiscalité et le Tessin. |
| **Relance de fraîcheur** des annonces (e-mail « toujours disponible ? » tous les 14 jours, masquage automatique sans réponse) | Les annonces périmées détruisent la confiance plus vite que l'absence d'annonces. |
| **Web push** (PWA installée ; Safari sur iOS accepte le push pour une PWA ajoutée à l'écran d'accueil) | Le vendeur doit savoir en quelques minutes qu'une demande est arrivée : la vitesse de réponse fait la vente. |
| **Application Capacitor** (iOS et Android) | Elle se justifie une fois la PWA et le push validés. C'est la recommandation déjà retenue pour l'App Store. |

### 3.3 À NE PAS faire maintenant (pour rester concentré)
- Réactiver le fil social, les reels, les lives, la boutique ou les formations : ils restent parqués.
- Une estimation automatique « maison » : elle serait inventée, et le blocage est juste. Proposer plutôt un lien vers un estimateur externe, ou des comparables internes à partir de 10 ventes par commune.
- Les abonnements pro : pas avant que la boucle d'apport tourne.

---

## 4. Plan priorisé

Effort : **S** (≤ 2 jours), **M** (≤ 1 semaine), **L** (> 1 semaine).

### Horizon 1 — avant la mise en ligne (bloquant)

| # | Élément | Effort | Impact | Dépendances |
|---|---|---|---|---|
| 1 | **Fondations de production** : `APPLIQUER-TOUT.sql` jusqu'à 012, `db:check` au vert, SMTP d'authentification, Resend actif, variables Vercel, test réel `test:real` rejoué sur la production | S | Sans cela, rien ne fonctionne : ni inscriptions, ni demandes, ni e-mails | Fondateur (accès Supabase et Vercel) |
| 2 | **Champs suisses de l'annonce** : pièces, NPA, étage, disponibilité, loyer net et charges, parc. Affichage sur la carte du bien et sur la fiche | M | Crédibilité immédiate face à Homegate ; nécessaire aux filtres | Migration 013 |
| 3 | **Recherche côté serveur et filtres dans l'URL** : pièces, NPA ou commune, surface, tri « nouveautés », pagination | M | Recherche partageable, retour fonctionnel, base des alertes | 2 |
| 4 | **Téléphone vérifié** pour publier et pour obtenir un lien d'apporteur ; **signalement d'annonce** ; **conseils anti-arnaque** sur les fiches de location ; file de modération dans `/admin` | M | Barrage contre l'arnaque, risque de réputation n°1 | Prestataire SMS (Twilio ou équivalent suisse) |
| 5 | **Garanties apporteur, version 1** : récapitulatif PDF de l'accord, e-mail à chaque étape du lead, notification si le bien est retiré ou vendu alors qu'un lead apporté est actif | M | Répond à « serai-je payé ? » ; condition pour recruter des apporteurs sérieux | 1 |
| 6 | **QR-facture automatique** de la part E-Dome, avec une relance à 7 et 14 jours | S | Revenu réellement encaissé | Profil de paiement E-Dome (NPA et localité) |
| 7 | **Statut et fraîcheur des annonces** : « réservé », « vendu » ou « loué » visibles, date de publication sur la fiche | S | Aucune annonce fantôme dès le premier jour | 2 |
| 8 | **Offre d'amorçage** : 30 vrais biens à Neuchâtel et Lausanne avant d'ouvrir, avec photos de qualité (voir §6) | L (temps humain) | Sans offre, rien d'autre ne compte | Fondateur, terrain |
| 9 | **Validation juridique** des points 0.1, 0.2 et de la mise à jour du 26.11 dans `JURIDIQUE-A-VALIDER.md`, avant d'afficher des commissions en pourcentage | S (côté produit) | Évite de devoir démonter le cœur du modèle après le lancement | Avocat |

### Horizon 2 — les 30 premiers jours

| # | Élément | Effort | Impact | Dépendances |
|---|---|---|---|---|
| 10 | **Recherches enregistrées et alertes e-mail** (immédiates ou quotidiennes), y compris « prévenez-moi » sur un résultat vide | M | Rétention des chercheurs ; mesure de la demande pour convaincre les propriétaires | 3, 1 |
| 11 | **Favoris** | S | Engagement, signal utile au vendeur | 1 |
| 12 | **Parcours guidé de première annonce** (étapes, autocomplétion d'adresse et de NPA, photos depuis le téléphone, brouillon sauvegardé) | M | Plus de premières annonces terminées | 2 |
| 13 | **Géocodage à la publication** (adresse vers coordonnées, géocodeur swisstopo gratuit ou Nominatim), avec la possibilité de n'afficher que le quartier | S | Prépare la carte sans bloquer | 2 |
| 14 | **PWA propre et web push** (nouvelle demande, nouveau message, étape du lead pour l'apporteur) ; suppression du wrapper Expo | M | Réactivité des vendeurs, présence sur l'écran d'accueil | 1 |
| 15 | **Créneaux de visite** proposés par le propriétaire et réservés par l'acheteur | M | Moins de friction, preuve datée de causalité | 1 |
| 16 | **Catalogue apporteur** (biens à commission par commune et montant) et **alerte « nouveau bien à commission »** | S | Activation et rétention des apporteurs | 10 |
| 17 | **Page « Confiance et sécurité »** et page sur les obligations de l'apporteur | S | Lève les objections avant l'inscription | 9 |
| 18 | **Relance de fraîcheur** des annonces (14 jours, masquage sans réponse) | S | Catalogue propre | 7 |

### Horizon 3 — trois mois

| # | Élément | Effort | Impact | Dépendances |
|---|---|---|---|---|
| 19 | **Carte interactive avec liste synchronisée**, puis recherche par zone dessinée | L | Standard du marché ; utile dès qu'il y a environ 50 biens par ville | 13 |
| 20 | **Fil acheteur ↔ propriétaire dans la demande** (coordonnées protégées, WhatsApp en option) | M | Historique et preuve ; push | 14 |
| 21 | **Badge « Propriétaire vérifié »** (identité, puis justificatif de propriété) | M | Confiance acheteur, valeur différenciante | Prestataire d'identité, ou contrôle manuel au début |
| 22 | **Présentation déclarative d'un contact v2**, avec consentement de l'acheteur | M | Attribution robuste au-delà du cookie | 5 |
| 23 | **Fiabilité de paiement** visible et **avis liés à une transaction** (vendeur ↔ apporteur, vendeur ↔ acheteur) | M | Réputation, effet de réseau | 6, 20 |
| 24 | **Application Capacitor** (iOS et Android), push natif | L | Présence dans les stores, objectif App Store | 14 ; décisions sur l'achat intégré et les commissions (mémoire App Store) |
| 25 | **Comparables internes et lien vers un estimateur externe** sur la fiche et dans la publication | M | Aide au prix sans rien inventer | Volume de ventes |
| 26 | **Réactivation mesurée des reprises de bail** comme porte d'entrée (voir §6) | S | Offre liquide en location | 2, 4 |

---

## 5. Indicateurs à suivre dès le lancement

Toutes les sources existent déjà (`property_events`, `inquiries`,
`apport_links`, `settlements`, `/admin/traction`), à condition d'y ajouter
`favorites`, `saved_searches` et le statut des annonces. Chaque indicateur se
suit **par semaine** et **par ville** (Neuchâtel, Lausanne).

| Indicateur | Définition précise | Pourquoi |
|---|---|---|
| **Activation propriétaire** | Part des comptes qui publient une annonce de qualité ≥ 4 sur 6 dans les 7 jours suivant l'inscription | Mesure la qualité du parcours de publication |
| **Délai jusqu'à la première annonce** | Médiane entre l'inscription et la publication ; part des formulaires commencés puis abandonnés | Repère où le formulaire perd les gens |
| **Biens actifs par ville** | Annonces en ligne confirmées depuis moins de 14 jours | La vraie santé de l'offre (le « marché vide ») |
| **Part de biens à commission** | Annonces avec commission ÷ annonces actives | Le carburant des apporteurs |
| **Premier lead** | Part des annonces qui reçoivent ≥ 1 demande dans les 7 jours ; demandes par annonce et par semaine | La promesse au propriétaire est-elle tenue ? |
| **Délai de réponse du vendeur** | Médiane entre la demande et le premier changement de statut | Un vendeur lent tue la conversion |
| **Activation apporteur** | Part des comptes apporteurs qui génèrent ≥ 1 lien **et** ≥ 1 visite tracée dans les 7 jours | Ce qui compte, c'est partager, pas s'inscrire |
| **Premier lien partagé** | Liens créés, liens avec ≥ 1 clic, clics par lien | Mesure la viralité réelle |
| **Conversion par lien** | Visites → demandes → visites physiques → offres → ventes, par source (lien d'apporteur ou trafic direct) | La valeur ajoutée des apporteurs |
| **Rétention des chercheurs** | Part des visiteurs avec une alerte ou un favori qui reviennent sous 14 jours | La recherche fonctionne-t-elle ? |
| **Règlements** | Commissions dues, déclarées payées, confirmées, contestées ; délai jusqu'au paiement ; part E-Dome encaissée ou facturée | La boucle complète, et le revenu |
| **Signaux de confiance** | Signalements par 100 annonces, annonces retirées par la modération, contestations de règlement | Alerte précoce sur l'arnaque et la mauvaise foi |

**Objectif de lecture à 30 jours** (seuils internes, à ajuster, pas des
promesses publiques) : au moins 30 biens actifs par ville de lancement, plus
de la moitié des annonces avec une demande sous 7 jours, et au moins un
parcours complet lien → vente → règlement confirmé.

---

## 6. Risques produit et de confiance

### 6.1 Le marché vide (risque n°1)

Une plateforme d'annonces sans annonces ne retient personne, et un programme
d'apport sans biens à commission ne recrute personne. Les traitements, par
ordre d'efficacité :

1. **Densité avant étendue.** Deux villes seulement, Neuchâtel et Lausanne,
   comme prévu. Ne pas ouvrir Genève ni le Valais avant 30 biens actifs par
   ville. Les pages `/ville/…` existent déjà : il faut les remplir avant
   d'ouvrir les autres.
2. **Amorçage manuel de l'offre** (conciergerie, non automatisable) : le
   fondateur démarche les propriétaires qui vendent seuls (annonces de
   particuliers sur newhome et anibis, panneaux « à vendre »), propose une
   **publication faite pour eux** (photos, texte avec le copilote, mise en
   ligne avec leur accord écrit) et leur montre l'argument : la publication
   est gratuite et sans renouvellement automatique, et un réseau
   d'apporteurs travaille pour eux.
3. **La reprise de bail comme porte d'entrée.** Elle est codée mais sortie de
   la navigation au lancement. C'est l'offre la plus liquide en Suisse
   romande : le locataire sortant a un intérêt urgent à trouver un
   remplaçant, et les chercheurs sont nombreux. La réactiver dans l'Explorer
   (pas forcément dans la navigation) donne du volume et du trafic récurrent.
   **À décider par le fondateur**, car elle avait été parquée volontairement.
4. **Capturer la demande avant l'offre.** Les alertes et le « prévenez-moi »
   sur une recherche vide transforment un Explorer vide en liste d'attente
   qualifiée. Le chiffre réel (« 41 personnes attendent un 3,5 pièces à
   Neuchâtel ») devient l'argument pour convaincre les propriétaires. Il ne
   doit être affiché que s'il est vrai et mesuré.
5. **Diffuser ailleurs avec le lien E-Dome.** Le kit de diffusion existe :
   l'annonce publiée sur newhome (gratuit pour les particuliers) ou dans les
   groupes locaux renvoie vers la fiche E-Dome, et le suivi est conservé.
6. **Ne jamais remplir de faux.** L'honnêteté actuelle des états vides est un
   atout. On soigne l'état vide (alerte, invitation à publier, lien vers la
   ville voisine), on ne fabrique ni annonce ni compteur.

### 6.2 Les autres risques

| Risque | Gravité | Traitement |
|---|---|---|
| **Arnaque à la location** (fausse annonce, caution demandée à distance) | Très haute : un seul cas médiatisé suffit | Téléphone vérifié, signalement, conseils anti-arnaque visibles, modération manuelle des premières annonces de chaque compte, badge vérifié ensuite |
| **Contournement de la commission** (vendeur qui marque « perdu » puis vend à l'acheteur apporté) | Haute : il détruit l'adhésion des apporteurs | Récapitulatif PDF de l'accord, notification de l'apporteur à chaque changement, fiabilité de paiement visible, contestation outillée, rappel des conditions acceptées (art. 413 CO : la causalité prouvée par le lien et l'historique) |
| **Perte d'attribution** (changement d'appareil, appel direct) | Moyenne | Présentation déclarative avec consentement de l'acheteur ; fil interne à la demande |
| **Requalification juridique de la part de 12 %** (question ouverte du 26.11) | Haute, structurelle | Avis d'avocat avant le lancement public ; repli déjà identifié (part forfaitaire non conditionnée, ou commission fixe due à l'acceptation) ; garder le code paramétrable (`src/lib/model/rules.ts`) |
| **Part E-Dome non encaissée** | Moyenne, sur le revenu | QR-facture automatique et relances ; suivi « facturé, encaissé » dans `/admin` |
| **Annonces périmées** | Moyenne | Relance de fraîcheur, masquage automatique, date de confirmation affichée |
| **Vendeur qui ne répond pas** | Moyenne | Notifications fiables (e-mail, puis push), délai de réponse affiché au vendeur lui-même, rappel après 24 h |
| **Complexité perçue** (sept entrées de navigation, vocabulaire de commission) | Moyenne | Le visiteur voit trois portes : chercher, vendre, recommander. Le jargon (« courtage d'indication », « déclencheur ») reste dans les conditions, pas dans l'interface |
| **Dette visible** (wrapper Expo obsolète, service worker de désinscription, composants « cinematic » et « glow » encore présents après le passage au sobre) | Faible, mais trahit l'amateurisme | Nettoyage avant toute publication sur un store |

---

## 7. Les dix actions les plus importantes, dans l'ordre

1. **Mettre la production en état de marche** : base à jour jusqu'à 012, SMTP,
   Resend, variables d'environnement, test réel rejoué en production.
2. **Amorcer l'offre à la main** : 30 vrais biens par ville (Neuchâtel,
   Lausanne), publiés pour leurs propriétaires si besoin, avant d'ouvrir
   largement.
3. **Compléter l'annonce suisse** : pièces, NPA, étage, disponibilité, loyer
   net et charges, statut et date.
4. **Refaire la recherche côté serveur**, avec des filtres dans l'URL et la
   pagination.
5. **Poser le socle de confiance** : téléphone vérifié, signalement, conseils
   anti-arnaque, modération des premières annonces.
6. **Donner des garanties à l'apporteur** : récapitulatif PDF de l'accord,
   e-mail à chaque étape, alerte si le bien est retiré ou vendu pendant qu'un
   lead apporté est actif.
7. **Encaisser la part E-Dome** avec une QR-facture automatique et des
   relances.
8. **Lancer les alertes et les favoris**, y compris « prévenez-moi » sur une
   recherche vide, pour retenir les chercheurs et mesurer la demande.
9. **Créer la PWA installable avec push** et supprimer le wrapper Expo, puis
   passer à Capacitor à trois mois.
10. **Géocoder, puis ouvrir la carte** dès qu'il y a environ 50 biens par
    ville, avec des créneaux de visite et un fil acheteur ↔ propriétaire dans
    la demande.
