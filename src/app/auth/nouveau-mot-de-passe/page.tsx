import type { Metadata } from "next";
import { PasswordUpdate } from "@/components/auth/password-reset";

export const metadata: Metadata = { title: "Nouveau mot de passe", robots: { index: false, follow: false } };

export default function NouveauMotDePassePage() {
  return <PasswordUpdate />;
}
