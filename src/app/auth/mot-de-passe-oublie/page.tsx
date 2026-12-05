import type { Metadata } from "next";
import { PasswordResetRequest } from "@/components/auth/password-reset";

export const metadata: Metadata = { title: "Mot de passe oublié", robots: { index: false, follow: false } };

export default function MotDePasseOubliePage() {
  return <PasswordResetRequest />;
}
