# E-mails d'authentification Supabase (français, aux couleurs d'E-Dome)

À coller dans Supabase → Authentication → Emails → Templates, en remplaçant le contenu existant :

| Modèle Supabase | Fichier | Objet conseillé |
|---|---|---|
| Confirm signup | `confirmation.html` | Confirmez votre adresse · E-Dome |
| Reset password | `recovery.html` | Votre nouveau mot de passe · E-Dome |
| Magic link | `magic-link.html` | Votre lien de connexion · E-Dome |
| Change email address | `email-change.html` | Confirmez votre nouvelle adresse · E-Dome |
| Invite user | `invite.html` | Invitation à E-Dome |

Le bouton utilise `{{ .ConfirmationURL }}`, la variable officielle de Supabase.

Dans Supabase → Authentication → URL Configuration, ajoutez aussi :
- la **Site URL** : le domaine définitif ;
- les **Redirect URLs** : `https://<domaine>/auth/callback` et `https://<domaine>/**`.

Sans ces réglages, le lien « Mot de passe oublié » renvoie vers une mauvaise adresse.
