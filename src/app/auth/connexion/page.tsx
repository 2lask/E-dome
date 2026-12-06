import { AuthForm } from "@/components/auth/auth-form";

/* Le chemin de retour est lu ici, côté serveur : le formulaire arrive complet
   dans le HTML. */
export default async function ConnexionPage({ searchParams }: { searchParams: Promise<{ redirect?: string | string[] }> }) {
  return <AuthForm mode="login" returnTo={(await searchParams).redirect} />;
}
