import { NextResponse } from "next/server";
import { z } from "zod";
import Anthropic from "@anthropic-ai/sdk";
import { isAiConfigured, runAssistant, type ChatMessage } from "@/lib/ai/provider";
import { consumeAiQuota } from "@/lib/ai/quota-server";
import { getPlan } from "@/lib/ai/entitlements";
import { contextBlock } from "@/lib/ai/prompt";
import { createClient } from "@/lib/supabase/server";

/* Route de l'assistant IA. Ordre : validation → quota (server-side) →
   LLM + outils. La clé API reste server-only ; si elle est absente, on
   renvoie une réponse claire (200) pour que la démo continue de fonctionner.

   Clé de quota : l'identifiant du compte connecté (session obligatoire en
   production) ; `sessionId` seulement en démo locale sans Supabase. */

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const BodySchema = z.object({
  messages: z
    .array(z.object({ role: z.enum(["user", "assistant"]), content: z.string().min(1).max(8000) }))
    .min(1)
    .max(30),
  sessionId: z.string().min(1).max(100).optional(),
  /* NE PAS rajouter "plan" ici. La formule doit etre derivee cote serveur de
     l'utilisateur authentifie, jamais lue dans le corps de la requete : sinon
     n'importe qui envoie {"plan":"enterprise"} et obtient un quota infini. */
  context: z
    .object({ currentPropertyId: z.string().optional(), route: z.string().optional() })
    .optional(),
});

export async function POST(req: Request) {
  let body: z.infer<typeof BodySchema>;
  try {
    body = BodySchema.parse(await req.json());
  } catch {
    return NextResponse.json({ error: "Requête invalide" }, { status: 400 });
  }

  /* Session OBLIGATOIRE dès que Supabase est configuré (production) : la clé
     Anthropic est réelle, une route anonyme laisserait n'importe qui
     consommer les crédits en changeant de `sessionId`. Le quota est compté
     par compte, en base. Sans Supabase : démo locale. */
  const supabase = await createClient();
  let key = body.sessionId ?? "anon";
  if (supabase) {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
      return NextResponse.json(
        { error: "auth_required", message: "Connectez-vous (c'est gratuit) pour utiliser le copilote IA : il analyse les biens, les offres et les rendements avec vous." },
        { status: 401 },
      );
    }
    key = `user:${user.id}`;
  }
  const plan = getPlan("free");

  // Assistant non activé : on le dit, sans décompter ni parler de configuration.
  if (!isAiConfigured()) {
    return NextResponse.json({
      text: "L'assistant n'est pas encore ouvert. Vous pouvez déjà chercher un bien dans l'Explorer, ou nous écrire depuis la page Contact.",
      toolTrace: [],
      configured: false,
    });
  }

  // Quota appliqué côté serveur, avant tout appel au modèle.
  const quota = await consumeAiQuota(key, plan.id);
  if (!quota.allowed) {
    const message =
      quota.reason === "membre" ? `Vous avez utilisé vos ${quota.limit} questions du mois. Le compteur repart le 1er.`
      : quota.reason === "plateforme" ? "L'assistant a répondu à beaucoup de monde ce mois-ci : il revient le 1er."
      : "L'assistant est momentanément indisponible. Réessayez dans un instant.";
    return NextResponse.json({ error: "quota_exceeded", message }, { status: quota.reason === "indisponible" ? 503 : 429 });
  }
  const usage = { used: quota.used, remaining: quota.remaining, plan: plan.id };

  const messages: ChatMessage[] = body.messages.slice(-16);
  const systemExtra = contextBlock({
    currentPropertyId: body.context?.currentPropertyId,
    route: body.context?.route,
    plan: plan.name,
  });

  try {
    const result = await runAssistant({ messages, systemExtra, maxToolCalls: plan.maxToolCalls });
    return NextResponse.json({
      text: result.text || "Je n'ai pas de réponse à formuler pour cette demande.",
      toolTrace: result.toolTrace,
      configured: true,
      model: result.model,
      usage,
    });
  } catch (e) {
    await quota.refund().catch(() => {}); // une réponse ratée n'est pas décomptée
    /* La cause exacte (clé, crédits, modèle) va au journal du serveur, pour
       l'équipe. La personne lit une phrase utile, jamais notre configuration. */
    console.error("[ai/chat]", e instanceof Anthropic.APIError ? `Anthropic ${e.status} : ${e.message}` : e);
    const busy = e instanceof Anthropic.APIError && (e.status === 429 || e.status === 529);
    const message = busy
      ? "L'assistant est très demandé. Réessayez dans quelques secondes."
      : "L'assistant n'a pas pu répondre. Réessayez dans un instant ; cette question n'est pas décomptée.";
    return NextResponse.json({ error: "ai_error", message }, { status: 502 });
  }
}
