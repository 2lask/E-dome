import "server-only";
import { createAdminClient } from "./admin";

/* ── Durées de conservation (tâche quotidienne) ──────────────────────────────
   Ce que la politique de confidentialité promet, exécuté :
   - empreintes anti-abus (`lead_submissions`) : purgées chaque jour au-delà de 24 h (48 h au plus) ;
   - mesure d'audience interne (`property_events`) : 26 mois.
   Ne lève jamais : un échec est journalisé et repris le lendemain. */

export async function purgeOldTraces(): Promise<{ empreintes: boolean; audience: boolean }> {
  const admin = createAdminClient();
  if (!admin) return { empreintes: false, audience: false };
  const day = new Date(Date.now() - 86_400_000).toISOString();
  const old = new Date();
  old.setUTCMonth(old.getUTCMonth() - 26);
  const [a, b] = await Promise.all([
    admin.from("lead_submissions").delete().lt("created_at", day),
    admin.from("property_events").delete().lt("created_at", old.toISOString()),
  ]);
  if (a.error || b.error) console.error("[conservation] purge incomplète", a.error?.code ?? "", b.error?.code ?? "");
  return { empreintes: !a.error, audience: !b.error };
}
