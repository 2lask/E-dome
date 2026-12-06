# Lancement d'E-Dome

## ★ Actions du fondateur — la liste unique (tenue à jour le 05.12.2026)

Tout le reste est fait dans le code. Ces étapes demandent ton compte, ta signature ou ta décision. Elles sont dans l'ordre conseillé ; compte environ une heure pour la partie technique, hors démarches juridiques.

**Suivre l'avancement : `/admin`** (menu du compte → « Équipe E-Dome »). La page vérifie elle-même la base, les réglages et les variables, et dit ce qui manque.

### A. Base de données (Supabase), environ 10 minutes
1. **Coller `supabase/APPLIQUER-TOUT.sql`** dans Supabase → SQL Editor → Run. Il contient les migrations jusqu'à 023, toutes rejouables. Le fichier complet a été exécuté deux fois de suite dans un Postgres jetable, avec 34 règles vérifiées (`scripts/test-sql.mjs`). Vérifier ensuite avec `npm run db:check`.
2. **Authentication → Providers → Email** : désactiver « Confirm email ». C'est le plus gros levier mesuré par la simulation. L'accès admin reste protégé par le marqueur `edome_admin`.
3. **Authentication → Emails → Templates** : coller les 5 modèles français de `supabase/email-templates/` (voir le README de ce dossier).
4. **Authentication → URL Configuration** : Site URL = le domaine définitif ; Redirect URLs = `https://<domaine>/auth/callback` et `https://<domaine>/**`.
5. *(Conseillé)* **Authentication → Providers → Email** : activer « Secure password change ». Le site redemande déjà l'ancien mot de passe ; ce réglage l'impose aussi à qui appellerait l'API directement.
6. **Supprimer l'annonce de test « rrsfrxggg »**, encore visible sur l'accueil (Mes biens → Supprimer).

### B. Domaine et e-mails, environ 20 minutes
7. **Choisir le domaine définitif** (e-dome.ch ou edome.world) et le brancher sur le projet Vercel `plateforme`.
8. **Resend** : vérifier le domaine (SPF, DKIM, DMARC, §7 ci-dessous).

### C. Variables Vercel (Production)

| Variable | Valeur |
|---|---|
| `NEXT_PUBLIC_SITE_URL` | `https://<domaine>` |
| `RESEND_API_KEY`, `EDOME_EMAIL_FROM` | clé Resend ; `E-Dome <notifications@<domaine>>` |
| `CRON_SECRET` | 32 caractères aléatoires (tâches quotidiennes : alertes, clôture de la cagnotte, rappels de factures) |
| `LEAD_IP_SALT` | 32 caractères aléatoires (limites anti-abus partagées entre serveurs) |
| `EDOME_UNSUBSCRIBE_SECRET` | 32 caractères aléatoires (liens de désabonnement et de rattachement) ; facultatif |
| `EDOME_PAYOUT_HOLDER`, `EDOME_PAYOUT_IBAN` | raison sociale, IBAN ordinaire du compte de la société |
| `EDOME_BILLING_STREET`, `EDOME_BILLING_BUILDING`, `EDOME_BILLING_POSTCODE`, `EDOME_BILLING_TOWN`, `EDOME_BILLING_UID` | adresse du siège, IDE (facultatif) |
| `EDOME_AI_MONTHLY_LIMIT` | plafond de questions à l'assistant pour TOUTE la plateforme et par mois (2000 par défaut, 0 pour le fermer) ; chaque membre en a 20 |
| `EDOME_ADMIN_EMAILS` | déjà en place ; après tout nouveau compte d'équipe, lancer `node scripts/grant-admin.mjs` |

**Ne pas activer PostHog** (`NEXT_PUBLIC_POSTHOG_KEY`) sans bandeau de consentement. Plausible (`NEXT_PUBLIC_PLAUSIBLE_DOMAIN`), qui n'utilise pas de cookie, peut être activé.

### D. Surveillance, environ 5 minutes
9. Créer une sonde gratuite (UptimeRobot ou Better Stack) sur `https://<domaine>/api/sante`. Elle répond 200 si tout va bien, 503 si la base ne répond pas.

### E. Juridique et société (avant toute communication publique)
10. **Constituer la société.** Les CGU et les factures parlent d'« E-Dome Sàrl ».
11. **Rendez-vous avocat**, avec la liste de `JURIDIQUE-A-VALIDER.md` : part de 12 %, Part du réseau, facturation, CGU, confidentialité.
12. **Fiduciaire** : TVA (seuil de 100'000 CHF), AVS et attestations de la Part du réseau.

### F. Mise en ligne
13. Me dire **« go mise en ligne »** : je fusionne `feat/plateforme-v2` dans `master` (production), puis je vérifie le site en ligne.

---

## Historique : lancement prévu le mercredi 25 novembre 2026

**Focus unique : l'apport d'affaires et les commissions.** Un bien mis en valeur
(photos, vidéo, informations), des apporteurs qui le recommandent avec un lien
tracé, un parcours de vente suivi jusqu'à l'acte, une commission calculée et
réglée, et un tableau de bord qui montre tout en temps réel.

Rien n'est effacé : les autres pôles (recherches, dossier, déménagement,
agence) restent dans le code mais sortent de la navigation jusqu'après le
lancement.

## 1. Cadre légal (vérification rapide, à faire confirmer par un avocat)

| Point | Constat | Conséquence produit |
|---|---|---|
| Courtage (art. 412–418 CO) | Le courtier d'**indication** signale une occasion de conclure ; c'est un contrat légal en Suisse. | La commission d'apport est un **courtage d'indication**. Accord accepté en ligne par le vendeur (horodaté). |
| Autorisation | Aucune autorisation fédérale. Pas de loi cantonale de courtage à Genève (projet PL 13732 déposé en déc. 2025, pas en vigueur). Le **Tessin** soumet le courtage immobilier à une autorisation de fiduciaire. | Lancement NE et VD. **Tessin exclu.** Genève : surveiller PL 13732. |
| Quand la commission est due (art. 413 CO) | Quand le contrat (vente) est **conclu grâce** à l'indication ; il faut un **lien de causalité**. Règle dispositive : les parties peuvent convenir autre chose. | Par défaut, due **à la conclusion** (vente signée). Le lien tracé et la mise en relation horodatée **prouvent la causalité**. Option « due à l'acceptation du contact » pour un montant fixe. |
| Montant | Fixe ou pourcentage, libre ; le juge peut réduire une commission excessive (art. 417 CO). | Fixe de 50 à 50'000 CHF, ou de 0,1 % à 3 % du prix de vente (plafond prudent). Le pourcentage n'est possible que pour une vente. |
| Location | Frais à la charge du locataire encadrés selon les cantons. | En location : montant **fixe payé par le propriétaire** seulement. |
| Fonds | E-Dome ne détient pas l'argent (pas d'intermédiation financière). | Règlements directs (TWINT, virement), suivis et confirmés ; prestataire agréé plus tard. |
| Données (nLPD) | Les leads sont des données personnelles. | Consentement du contact, coordonnées révélées seulement aux parties, suivi des visites **sans adresse IP** (identifiant aléatoire). |

Sources : weka.ch (courtage immobilier), lawinside.ch (courtage d'indication), droitpourlapratique.ch (art. 413 et 417 CO), ge.ch (PL 13732), my-swiss-company.com (Tessin). **À valider par un avocat** avant d'annoncer des commissions en pourcentage.

## 2. Ce qui est livré pour le 25

1. **Commission v2** : fixe ou pourcentage, déclencheur (conclusion ou acceptation), conditions acceptées par le vendeur.
2. **Lien d'apporteur tracé** par bien : visites, partages et leads attribués automatiquement (60 jours).
3. **Parcours de vente** : lead → contacté → visite → offre → vendu (prix final) ou perdu. À « vendu », la commission est **calculée et créée automatiquement** comme règlement dû à l'apporteur.
4. **Tableau de bord temps réel** : vues, visiteurs, leads, conversion, entonnoir, ventes, chiffre d'affaires, commissions, bénéfice net ; par bien et par apporteur. Mise à jour en direct (Supabase Realtime).
5. **Page de bien vitrine** : grand visuel ou vidéo en fond, galerie, vidéo, chiffres clés, carte, compteur de vues, bloc apporteur « recommandez et gagnez ».
6. **Navigation recentrée** et finitions de design.

## 3. Ce que le fondateur doit faire avant le 25

- [ ] **BLOQUANT — inscriptions** : sans SMTP personnalisé, Supabase n'envoie l'e-mail de confirmation qu'aux membres de l'équipe du projet (2/heure). Avant le lancement : soit désactiver « Confirm email » (Authentication → Sign In / Providers → Email), soit configurer un SMTP (Authentication → Emails → SMTP Settings ; Resend ou Brevo).
- [ ] Coller `supabase/APPLIQUER-TOUT.sql` dans Supabase (inclut les migrations 009 et 010), puis `npm run db:check`.
- [ ] Variables Vercel : `EDOME_ADMIN_EMAILS`, `NEXT_PUBLIC_SITE_URL`, et Resend (`RESEND_API_KEY`, `EDOME_EMAIL_FROM`).
- [ ] Variable Vercel `CRON_SECRET` (alertes de recherche par e-mail) : voir la section 6.
- [ ] *(Remplacé par la facturation, §8 et liste en tête.)*
- [ ] Publier 5 à 10 vrais biens (photos, vidéo si possible, commission).
- [ ] Faire relire par un avocat : conditions de commission, `JURIDIQUE-A-VALIDER.md`.
- [ ] Donner le feu vert pour **fusionner `feat/plateforme-v2` dans `master`** (= mise en production Vercel).

## 4. État au 22.11.2026 (branche `feat/plateforme-v2`)

| Étape | Commit | Livré |
|---|---|---|
| Plan, légal, commission v2, migration 009 | `b7afb3f` | `LANCEMENT.md`, `lib/commission.ts`, `009_apport.sql` |
| Commission dans la publication et Mes biens | `ccb1ea7` | éditeur partagé, repli v1 tant que 009 n'est pas appliquée |
| Liens tracés, suivi, vente conclue | `a7195ae` | `/api/track`, attribution 60 j, Demandes « Vendu » + prix final |
| Tableau de bord temps réel | `be6a58c` | `/tableau-de-bord` vendeur + apporteur, Supabase Realtime |
| Vitrine des biens | `13a1f84` | grand visuel vidéo/photo, galerie, vidéo, bloc apporteur |
| Textes juridiques alignés | `d0c3ea7` | conditions, confidentialité (cookies), pages |
| Espace apporteur, pages publiques v2 | `72581bb` | `/apporteurs` (lien en un geste, chiffres 30 j, simulateur), accueil refait |
| Fiche de bien mobile | `eb5f249` | barre fixe Contacter / Recommander |
| Parcours vendeur | `2fe39d9` | Demandes : Appeler / WhatsApp / e-mail, badge apporteur ; Partager dans Mes biens |
| Parcours de vente (offres → acte) | à venir | migration 010, offres et étapes suisses jusqu'à l'acte dans Demandes |

Vérifié : types, lint (0 erreur), 133 tests de données, build, 44 tests de bout
en bout ; captures avec un compte et un bien temporaires (supprimés).

**Bloquant pour le lancement : la base.** Sans `APPLIQUER-TOUT.sql`, il n'y a ni
Demandes, ni liens tracés, ni statistiques, ni règlements, et une commission en
pourcentage ne peut pas être enregistrée.

### Test de bout en bout à faire dès que la base est à jour
1. Vendeur : publier un bien avec photos, vidéo et commission 1 %.
2. Apporteur (2e compte) : « Obtenir mon lien » sur la fiche, ouvrir le lien
   dans une fenêtre privée, envoyer une demande.
3. Vendeur : la demande porte « Lead apporté par… » ; la faire avancer jusqu'à
   « Vendu » avec un prix final → règlement créé dans `/reglements`.
4. Tableau de bord des deux côtés : vues, lead, vente, commission en direct.

## 5. Test réel du 22.11.2026 — 21/21 contrôles réussis

Base à jour (002 → 009). `npm run test:real` (serveur lancé sur le port 3002)
rejoue toute la boucle avec trois comptes temporaires, supprimés ensuite :
publication avec commission 1 % → lien d'apporteur → visite tracée par le lien
→ demande du visiteur → lead attribué, commission figée → activité en direct
reçue → vente conclue à 1'400'000 CHF → règlement automatique (14'000 brut,
1'680 E-Dome, 12'320 net) → TWINT visible du payeur → paiement déclaré puis
confirmé → tableaux de bord vendeur et apporteur justes.
Sécurité vérifiée : le vendeur ne peut ni retirer l'apporteur, ni baisser la
commission, ni modifier une vente conclue ; personne ne peut écrire de faux
événements ; l'apporteur ne voit que les événements de son lien.
Corrigé pendant le test : abonnement temps réel ouvert avant le chargement de la
session (aucun événement reçu) ; l'apporteur voit désormais son gain NET ; les
vues du propriétaire sur sa propre annonce ne sont plus comptées.

## 6. Favoris, alertes de recherche et site installable (03.12.2026)

**Base.** Migration `015_favoris_alertes.sql` (incluse dans `APPLIQUER-TOUT.sql`) :
tables `favorites` et `saved_searches`, RLS « chacun les siens », 10 alertes au
plus par compte. Vérifier ensuite avec `npm run db:check` (ligne 015).
Tant qu'elle n'est pas appliquée : le cœur répond « Les favoris arrivent
bientôt », le bouton d'alerte « Les alertes arrivent bientôt », et `/favoris`
et `/alertes` l'expliquent ; rien ne plante.

**E-mails d'alerte : `CRON_SECRET`.**
1. Générer un secret d'au moins 16 caractères (32 conseillés), par exemple
   `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`.
2. Vercel → Settings → Environment Variables : `CRON_SECRET` = ce secret
   (Production), puis redéployer.
3. `vercel.json` déclare un cron quotidien (`0 6 * * *`, 6 h UTC, soit 7 h ou
   8 h en Suisse) sur `/api/cron/alertes`. Vercel envoie lui-même l'en-tête
   `Authorization: Bearer <CRON_SECRET>`. Sans le bon secret, ou sans
   `CRON_SECRET` configuré, le point d'entrée répond 401 et ne lit rien.
4. Il faut aussi Resend (`RESEND_API_KEY`, `EDOME_EMAIL_FROM`,
   `NEXT_PUBLIC_SITE_URL`) : sans lui, le cron répond « Resend non configuré »
   et n'envoie ni ne marque rien.

Fréquences : « Un e-mail par jour au plus » (quotidienne) et « Dès que
possible » (instantanée). Avec le seul cron quotidien de `vercel.json`, les
deux partent au même passage. Pour des alertes instantanées réelles, appeler
aussi `/api/cron/alertes?frequence=instantanee` plus souvent (par exemple
toutes les 15 minutes) : cron Vercel d'un plan Pro, ou planificateur externe
avec l'en-tête `x-cron-secret: <CRON_SECRET>`. Test manuel :
`curl -H "Authorization: Bearer $CRON_SECRET" https://<domaine>/api/cron/alertes`.

**Mesure de la demande.** Chaque alerte créée depuis un Explorer vide
(« Prévenez-moi ») est une ligne de `saved_searches` avec ses filtres :
`select params, count(*) from saved_searches group by params` dans Supabase
donne la demande réelle par recherche. À n'afficher publiquement que mesuré.

**Site installable.** `public/manifest.json` (icônes 192, 512 et 512
« maskable »), `public/sw.js` (page hors ligne, cache des seuls fichiers
`/_next/static` ; jamais de page HTML, d'appel `/api` ni de Supabase),
enregistré en production seulement (`src/components/pwa-register.tsx` ; en
développement, il désinscrit tout service worker comme avant). Changer
`VERSION` dans `sw.js` à chaque modification de ce fichier. « Installer
l'application » est dans le menu du compte (Chrome, Edge, Android ; aide
« Partager → Sur l'écran d'accueil » sur iPhone). Les notifications push ne
sont pas faites : elles demandent une décision et des clés VAPID.

## 7. E-mails : Resend et délivrabilité (05.12.2026)

**Ce qui est prêt.** Tous les e-mails de notification passent par un gabarit
commun (`src/lib/email/layout.ts`) : HTML en tableaux, 600 px, version texte
brut, pré-entête, mode sombre, raison de l'envoi et lien vers
`/parametres/notifications` en pied. Les modèles sont dans
`src/lib/email/templates.ts`. Aperçu de chaque e-mail, sur des données
d'exemple : `/admin/emails` (même accès que `/admin/confiance`,
`EDOME_ADMIN_EMAILS` ; rien n'y est envoyé). Lien depuis la console `/admin`.

**À configurer (rien n'est envoyé tant que ce n'est pas fait) :**
1. **Domaine vérifié.** Resend → Domains → Add domain. Resend recommande un
   sous-domaine d'envoi plutôt que le domaine racine, par exemple
   `notifications.<domaine>` : la réputation des notifications reste séparée
   de celle des e-mails de l'équipe.
2. **SPF et DKIM.** Copier EXACTEMENT les enregistrements DNS de l'onglet
   « Records » du domaine dans Resend (TXT pour la clé DKIM, MX et TXT SPF sur
   le sous-domaine de retour, `send.<domaine>` par défaut). Sur Cloudflare, ne
   pas activer le proxy (nuage orange) sur ces enregistrements. Attendre le
   statut « Verified ».
3. **DMARC.** Ajouter un TXT `_dmarc.<domaine>` :
   `v=DMARC1; p=none; rua=mailto:<adresse de rapports>;`. Vérifier dans les
   en-têtes d'un e-mail reçu que `dmarc=pass`, puis passer à
   `p=quarantine`, enfin `p=reject`, en gardant `rua`.
4. **Adresse d'expédition.** `EDOME_EMAIL_FROM` = `E-Dome <notifications@<sous-domaine vérifié>>`.
   Le domaine de l'adresse DOIT être celui vérifié à l'étape 1.
5. **Variables Vercel** (Production) : `RESEND_API_KEY` (clé « Sending
   access » limitée à ce domaine, jamais préfixée `NEXT_PUBLIC_`),
   `EDOME_EMAIL_FROM`, `NEXT_PUBLIC_SITE_URL` (adresse publique, sans barre
   finale ; tous les liens des e-mails en dépendent). Redéployer.
6. **Premier essai.** Se créer un compte de test, déclencher une notification
   (une demande sur un de ses biens, par exemple), puis vérifier la réception
   sur Gmail et Outlook, l'absence du dossier « Indésirables » et
   `dmarc=pass`. Le journal serveur n'écrit que le type d'e-mail et le statut,
   jamais l'adresse.

**Désinscription.** Les e-mails transactionnels (demandes, décisions,
règlements, messages, visites) n'ont pas d'en-tête de désinscription ; le pied
mène aux réglages, et `email_notifications = false` coupe tout. Les **alertes
de recherche**, non transactionnelles, portent l'en-tête
`List-Unsubscribe: <https://<domaine>/alertes>`, passé par le champ
`headers` de l'API Resend (documenté : « Custom headers to add to the
email »). Limite connue : il n'y a pas encore de désinscription « en un
clic » (RFC 8058, `List-Unsubscribe-Post: List-Unsubscribe=One-Click`), qui
demande une adresse acceptant un `POST` sans connexion, donc un jeton signé
par alerte. Gmail et Yahoo l'exigent des expéditeurs de plus de 5'000
e-mails par jour : à faire avant d'atteindre ce volume.

## 8. Facturation de la part E-Dome (12 %) par QR-facture (05.12.2026)

**Ce qui est livré.**
- **Création automatique.** Dès qu'un règlement passe à « confirmé », la base crée une facture (migration 019, `edome_invoices`) :
  - numéro au format ED-AAAA-000001 ;
  - référence de créancier ISO 11649 (« RF… ») ;
  - échéance à 30 jours.

  Le vendeur reçoit l'e-mail « Facture ED-… ».
- **Document imprimable** : `/factures/[id]`, au format A4, avec la section paiement suisse (récépissé + section paiement, QR code avec croix suisse). Le code est conforme à la version 0200 et a été vérifié par un décodage OpenCV. Les tests sont dans `tests/data/qr-bill.test.ts`, dont l'exemple officiel RF18 5390 0754 7034.
- **Liste du vendeur** : `/factures`, et lien depuis `/reglements`.
- **Console de l'équipe** : `/admin/factures`, pour pointer « Payée » à réception du virement, ou « Annuler » avec un motif.
- **Lien avec la Part du réseau** : dès que la facturation est active, le revenu du mois correspond aux **factures payées**, c'est-à-dire au revenu encaissé. Avant, c'est une estimation, indiquée comme telle sur la page.
- **Conservation 10 ans** (art. 958f CO) : une facture survit à la suppression du compte ou du règlement, et le nom du payeur reste figé dessus.

**Variables Vercel à ajouter** (publiques par nature, puisqu'elles figurent sur chaque facture) :

| Variable | Exemple |
|---|---|
| `EDOME_PAYOUT_HOLDER` | E-Dome Sàrl (raison sociale exacte) |
| `EDOME_PAYOUT_IBAN` | IBAN **ordinaire** du compte de la société (pas un QR-IBAN) |
| `EDOME_BILLING_STREET`, `EDOME_BILLING_BUILDING` | Adresse du siège |
| `EDOME_BILLING_POSTCODE`, `EDOME_BILLING_TOWN` | 2000, Neuchâtel |
| `EDOME_BILLING_UID` | CHE-123.456.789 (facultatif) |

Tant que ces variables manquent, la facture s'affiche sans QR code, avec la mention « coordonnées bientôt disponibles ».

**TVA** : aucune TVA n'est indiquée sur les factures. L'assujettissement n'est obligatoire qu'au-delà de 100'000 CHF de chiffre d'affaires annuel (art. 10 LTVA). **À confirmer avec le fiduciaire.** Si E-Dome s'assujettit, il faudra ajouter le numéro de TVA et le taux sur le document.
