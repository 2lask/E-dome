import { AuthForm } from "@/components/auth/auth-form";

/* Le chemin de retour est lu ici, côté serveur : le formulaire arrive complet
   dans le HTML. */
export default async function InscriptionPage({ searchParams }: { searchParams: Promise<{ redirect?: string | string[] }> }) {
  return <AuthForm mode="signup" returnTo={(await searchParams).redirect} />;
}
