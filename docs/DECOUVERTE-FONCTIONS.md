# Découverte des fonctions — chaque fonction au bon moment du parcours

Décembre 2026. Point de départ : la simulation du laboratoire (niveau 0,
`npm run lab:sim:compare -- --agents 10000 --seed 42`) montrait que Dossier,
Règlements, Recherches à récompense, Agences et Déménagement n'étaient **jamais**
vus, et que la messagerie et les créneaux de visite l'étaient par moins de 1 % des
agents. Ce document dit, fonction par fonction, à qui elle sert, à quel moment,
comment on y arrive, et ce qu'on en fait pour le lancement.

Cadre : le focus du lancement (`LANCEMENT.md`, `docs/BUSINESS-PLAN.md` §4) est la
**vente et la location à Neuchâtel, portées par les apporteurs**. `LANCEMENT.md`
sort déjà de la navigation « recherches, dossier, déménagement, agence » jusqu'après
le lancement. On ne les rajoute donc pas dans la navigation : on les montre **là où
elles servent**, ou on retire leurs derniers points d'entrée.

État de la base configurée dans `.env.local`, vérifié le 5 décembre 2026 par REST :
aucune ligne dans `searches` (recherches à récompense) ni dans `agencies` ; tables
`visit_slots`, `inquiry_messages` et `favorites` absentes (migrations 015 et 016 non
appliquées sur cette base). Messagerie, créneaux, favoris et alertes n'y sont donc
pas utilisables tant que ces migrations ne sont pas passées (`LANCEMENT.md` §6).

---

## 1. Fonction par fonction

| Fonction | À qui elle sert | Moment utile du parcours | Accès avant ce travail | Décision |
|---|---|---|---|---|
| **Dossier de location** (`/dossier`) | Locataire (et le bailleur qui le reçoit) | Au moment d'écrire au propriétaire d'une **location à l'année**, et juste après | Case « Joindre mon dossier » ou lien vers `/dossier` dans le formulaire, **seulement pour un membre** sur une location ; aucun lien pour un visiteur ; absent du menu du compte | **Intégrer** au formulaire (visiteur compris), après l'envoi, dans Mes demandes (joindre après coup) et dans le menu du compte |
| **Règlements** (`/reglements`) | Vendeur ou bailleur (paie), apporteur (reçoit) | Quand une commission devient due : vente conclue, mise en relation acceptée | Menu du compte, ⌘K, tableau de bord ; ligne « À faire » de l'accueil déjà présente (`member-home.tsx`, `settlementTodos`) ; un simple toast à la conclusion | **Garder** (cœur du revenu) et **relier** : lien « Voir le règlement » dans la demande conclue |
| **Recherches à récompense** (`/recherches`) | Chercheur qui offre une récompense, apporteur qui la gagne | Hors focus du lancement : un second mécanisme de récompense, à côté de la commission d'apport | Page publique, section de « Gagner » (affichée même vide), plan du site | **Retirer des points d'entrée** : la section de « Gagner » n'apparaît que si une recherche existe. **Pas** de « Publier une recherche à récompense » sur l'Explorer vide : « Prévenez-moi » suffit à capter la demande (`PLAN-PRODUIT.md` §6.1) |
| **Agences** (`/agences`, `/agence`) | Agences et régies qui récompensent des apporteurs | Après le lancement (formules pro non validées, `BUSINESS-PLAN.md` §3.1) | ⌘K (« Agences qui récompensent les apporteurs »), menu du compte et ⌘K (« Espace agence »), plan du site | **Retirer des points d'entrée** : aucune agence inscrite, une page vide nuit à la confiance. Le code et les routes restent |
| **Déménagement** (`/demenagement`) | Acheteur ou locataire qui vient de conclure ; locataire sortant (reprise de bail) | **Après** la conclusion, pas avant : tant que le logement n'est pas trouvé, la proposition détourne de l'essentiel | Lien « Bientôt un déménagement ? » juste après l'envoi d'une demande de location ; page `/dossier` ; reprise de bail dans Mes biens | **Déplacer** : retiré de l'écran « Demande envoyée », proposé sur une demande **conclue** dans Mes demandes. À garder seulement si l'équipe transmet réellement les demandes aux artisans (`/admin/demenagement`) |
| **Messagerie acheteur-propriétaire** | Acheteur ou locataire **connecté**, propriétaire | Dès que le propriétaire répond | Dans Mes demandes, et par e-mail (« Lire le message » vers `/mes-demandes`) ; rien sur l'accueil du membre | **Intégrer** : ligne « À faire » « N messages non lus sur vos demandes » sur l'accueil |
| **Créneaux de visite** | Acheteur ou locataire connecté | Quand le propriétaire propose des dates | Dans Mes demandes, et par e-mail | **Intégrer** : ligne « À faire » « N créneaux de visite à choisir » sur l'accueil |
| **Mes demandes envoyées** (`/mes-demandes`) | Acheteur ou locataire connecté | Juste après l'envoi, puis à chaque réponse | Lien après l'envoi (membre), menu du compte, e-mails | **Garder** et **renforcer** : raccourci sur l'accueil dès qu'une demande existe, lignes « À faire » |
| **Alertes** (`/alertes`) | Chercheur | Recherche vide (« Prévenez-moi ») ou avec résultats | Explorer (bouton et état vide), menu du compte (« Favoris et alertes ») | **Garder telle quelle** : déjà au bon moment |
| **Favoris** (`/favoris`) | Chercheur | Sur la fiche et la carte d'un bien | Cœur sur la fiche et la carte, barre latérale, menu du compte | **Garder telle quelle** |

Remarque sur la messagerie : elle n'existe que pour un acheteur **connecté**. Dans la
simulation, la plupart des demandes viennent de visiteurs sans compte (lancement
prêt : 1 497 leads, 35 seulement avec un membre à qui le propriétaire a répondu).
Le vrai levier serait de rattacher une demande envoyée sans compte au compte créé
ensuite avec la même adresse e-mail. Ce n'est **pas** fait ici : cela touche à la
sécurité (preuve de possession de l'adresse) et au serveur, à décider à part.

---

## 2. Intégrations faites

Toutes suivent `DESIGN.md` v2 : liens léman ou lignes neutres, aucune bannière,
aucune nouvelle carte, cibles de 44 px sur mobile, texte de 12 px au moins.

1. **Fiche d'une location à l'année** (`src/app/(app)/explorer/[id]/page.tsx`,
   `src/components/listing/inquiry-form.tsx`). Le dossier n'est plus proposé sur les
   locations à la nuit (`location-ct`). Un **visiteur** voit, au-dessus du bouton
   d'envoi, « Locataire ? Préparez votre dossier de location une fois, joignez-le en
   un clic » (vers l'inscription, retour sur `/dossier`). Un membre garde la case
   « Joindre mon dossier » ou le lien « Préparez votre dossier ». `generateMetadata`
   n'est pas touché.
2. **Après l'envoi** (« Demande envoyée », texte intact) :
   - membre : « Suivre l'échange dans Mes demandes » ;
   - location : « Joindre votre dossier de location », avec une ligne qui dit
     comment (visiteur : compte gratuit, pour les prochaines demandes ; membre sans
     dossier : le préparer puis le joindre depuis Mes demandes ; membre qui avait
     décoché la case : en un clic depuis Mes demandes). Si le dossier est joint :
     « Votre dossier de location est joint ».
3. **Mes demandes** (`src/components/demandes/sent-demandes.tsx`) : sur une
   location en discussion, « Joindre mon dossier » ajoute le dossier à une demande
   **déjà envoyée** (nouvelle action `attachDossierToMyInquiry` dans
   `src/lib/supabase/demande-actions.ts` : même jeton personnel de 30 jours que la
   case du formulaire, seulement sur sa propre demande, ouverte, d'une location à
   l'année ; sans dossier : « Préparez d'abord votre dossier », avec le lien). Sur une
   demande **conclue** : « Prochaine étape, le déménagement… Demander des devis ».
   La liste charge pour cela le type du bien et la présence du jeton
   (`src/lib/supabase/inquiry-thread-actions.ts`).
4. **Accueil du membre** (`src/components/home/member-home.tsx`,
   `src/app/(app)/page.tsx`) : la ligne « N règlements à traiter » existait déjà.
   Ajouts côté acheteur : « N créneaux de visite à choisir » et « N messages non lus
   sur vos demandes » (vers la demande si une seule est concernée), et le raccourci
   « Mes demandes envoyées » dès qu'une demande existe.
5. **Demandes, vente conclue** (`src/components/demandes/demandes-inbox.tsx`) :
   « Voir le règlement » dans le bloc « Lead apporté par … » une fois la vente
   conclue, et dans le bloc d'une mise en relation acceptée (le règlement naît à
   l'acceptation).
6. **Menu du compte et ⌘K** (`account-menu.tsx`, `command-menu.tsx`) : ajout de
   « Dossier de location » ; retrait de « Agences qui récompensent les apporteurs »
   et de « Espace agence ».
7. **Gagner** (`src/components/business/apporteur-real.tsx`) : la section
   « Recherches à récompense » n'est affichée que si une recherche ou une
   proposition existe.

À faire par d'autres (hors de ce périmètre) : retirer `/agences` et `/recherches`
de `src/app/sitemap.ts` (référencement) tant qu'elles sont vides.

Captures Playwright (comptes `e2e-decouverte-*` et biens de test créés par l'API
admin et REST, supprimés ensuite ; aucun compte `e2e-*` restant vérifié) :
fiche de location en visiteur (bureau et 390 px), demande envoyée (visiteur, membre),
Mes demandes (erreur guidée sans dossier, dossier joint, demande conclue), menu du
compte, Demandes avec « Voir le règlement », accueil du vendeur avec « 1 règlement
à traiter », Gagner sans section vide, ⌘K « agence ». Les lignes « créneaux » et
« messages non lus » de l'accueil n'ont pas pu être capturées : la base de test n'a
pas la migration 016.

---

## 3. Effet mesuré dans la simulation (niveau 0)

Modèle mis à jour (`lab/sim/model/site.mjs`, version `2026-12-decouverte-contextuelle`) :
une liste `CONTEXTS` déclare où chaque fonction se montre **hors de sa page**
(fiche d'une location, demande envoyée, accueil du membre après une réponse,
conclusion). Le moteur (`lab/sim/engine.mjs`) émet ces moments ; la découverte
contextuelle tire ses nombres dans un **flux aléatoire à part**, si bien que tout le
reste de la simulation est identique (mêmes entonnoirs, mêmes leads) : l'écart
ci-dessous vient seulement des nouveaux chemins. Les visibilités de ces éléments
sont des **hypothèses**, comme celles des autres fonctions du modèle.
`lab/config/routes.json` : `/mes-demandes`, `/favoris`, `/alertes` ajoutées aux
routes membres.

Agents ayant **vu** la fonction, sur 10 000 (graine 42) :

| Fonction | Aujourd'hui | Lancement prêt | Lancement + ambassadeurs | Marché vide avec « Prévenez-moi » |
|---|---|---|---|---|
| Dossier de location | 0 → 1 883 | 0 → 1 997 | 0 → 2 070 | 0 → 1 869 |
| Mes demandes envoyées (nouvelle entrée du modèle) | 0 → 4 | 0 → 37 | 0 → 42 | 0 → 45 |
| Messagerie | 0 → 0 (016 absente) | 35 → 37 | 38 → 43 | 41 → 45 |
| Créneaux de visite | 0 → 0 (016 absente) | 17 → 23 | 15 → 24 | 22 → 32 |
| Règlements | 0 → 0 | 0 → 0 | 0 → 0 | 0 → 0 |
| Déménagement | 0 → 0 | 0 → 0 | 0 → 0 | 0 → 0 |
| Recherches, Agences | 0 → 0 | 0 → 0 | 0 → 0 | 0 → 0 |

Lecture :
- **Dossier** : de jamais vu à environ 1 agent sur 5, parce qu'il est désormais
  montré à tous ceux qui ouvrent une location, visiteurs compris. Le modèle ne
  simule pas sa préparation : « vu » ne veut pas dire « rempli ».
- **Messagerie et créneaux** restent sous 1 % : le goulot n'est pas la visibilité,
  c'est que peu de demandes viennent d'un membre connecté (voir la remarque du §1).
- **Règlements et Déménagement** restent à 0 parce que le modèle ne simule **ni la
  vente ni le bail conclus** ; leurs chemins sont déclarés (événement
  « conclusion ») mais jamais déclenchés. Ce n'est pas une mesure de leur
  découverte réelle.
- **Recherches et Agences** restent à 0, et c'est voulu : plus aucun lien n'y mène.
- Étalonnage contre le niveau 1 : inchangé (5/5 grandes étapes dans la tolérance
  dans l'échantillon, 3/5 hors échantillon, comme avant).

Rapports : `lab/runs/sim-20261205-130423/` (avant), `lab/runs/sim-20261205-131350/`
(après), ignorés par git.
