# Base locale : tout essayer sans toucher à la vraie base

`scripts/local-supabase.mjs` joue toutes les migrations du dépôt dans un Postgres en mémoire et imite la partie de Supabase que le site utilise : données avec leurs règles d'accès, comptes, fichiers, temps réel. Tout disparaît à l'arrêt. Aucun e-mail, aucune IA, aucun paiement.

## Lancer (Git Bash, à la racine du projet)

```bash
# Une seule fois, dans un dossier HORS du projet :
mkdir -p ~/edome-pg && (cd ~/edome-pg && npm init -y && npm i @electric-sql/pglite)

# Fenêtre 1 : la base
node scripts/local-supabase.mjs ~/edome-pg

# Fenêtre 2 : le site, branché dessus
eval "$(node scripts/local-supabase.mjs --env)"
rm -rf .next && npm run build && npm start
```

Le site est sur http://localhost:3002. Pour revenir à la vraie base : nouvelle fenêtre, puis `rm -rf .next && npm run build`, car l'adresse de la base est gravée à la construction.

## Épreuves (fenêtre 3, après le même `eval`)

| Commande | Ce qu'elle joue |
|---|---|
| `node scripts/test-complet.mjs <dossier>` | favori, échange, créneaux de visite, facture, signalement, retrait, suspension (base locale seulement) |
| `node scripts/test-real.mjs <dossier>` | une vente entière, de la publication au règlement |
| `node scripts/test-compte.mjs <dossier>` | profil, mot de passe, export, suppression |
| `npm run test:acces` | accessibilité des pages |

Sans le `eval`, les trois dernières utilisent la vraie base de `.env.local`.

## Limite

Ce n'est pas Supabase : une fonction de l'API que le site n'utilise pas encore peut manquer (le serveur l'affiche). Après avoir collé `APPLIQUER-TOUT.sql`, il faut rejouer `test-real` et `test-compte` sur la vraie base.
