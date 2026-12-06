import { AppProvider } from "@/lib/context";
import { getCurrentUser } from "@/lib/supabase/current-user";

/* ── Contexte de démonstration ───────────────────────────────────────────────
   Les pôles parqués (next.config.ts), la console et les profils fictifs lisent
   encore `useApp()`. Ce contexte embarque tout le catalogue fictif : il
   n'enveloppe donc QUE ces pages, jamais la coquille (il pesait 50 Ko sur
   chaque page du site). */
export async function DemoProvider({ children }: { children: React.ReactNode }) {
  return <AppProvider currentUser={await getCurrentUser()}>{children}</AppProvider>;
}
