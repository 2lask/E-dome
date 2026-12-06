/* ── Erreurs de Supabase Auth, en français ───────────────────────────────────
   Partagé par le formulaire des pages /auth (auth-form.tsx) et l'inscription
   intégrée (inline-auth.tsx) : un même message pour une même erreur. */

const ERRORS: [RegExp, string][] = [
  [/invalid login credentials/i, "E-mail ou mot de passe incorrect."],
  [/email not confirmed/i, "Confirmez d'abord votre adresse : un lien vous a été envoyé par e-mail."],
  [/user already registered/i, "Un compte existe déjà avec cet e-mail. Connectez-vous."],
  [/user is banned|user_banned/i, "Ce compte est suspendu. Écrivez-nous via la page Contact si vous pensez que c'est une erreur."],
  [/password should be at least/i, "Le mot de passe doit contenir au moins 8 caractères."],
  /* Service d'e-mail de Supabase saturé ou refusé (pas de SMTP configuré). */
  [/sending (confirmation|magic link)|email rate limit|error sending/i, "Nous n'avons pas pu envoyer l'e-mail de confirmation. Réessayez dans quelques minutes ou écrivez-nous via la page Contact."],
  [/rate limit|too many/i, "Trop de tentatives. Patientez une minute puis réessayez."],
  [/network|fetch/i, "Connexion impossible. Vérifiez votre réseau."],
];

export const translateAuthError = (m: string) => ERRORS.find(([re]) => re.test(m))?.[1] ?? "Une erreur s'est produite. Réessayez.";
