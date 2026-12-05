import { NextResponse, type NextRequest } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { verifyAlertToken } from "@/lib/unsubscribe";

/* ── /api/desabonnement — couper une alerte de recherche sans connexion ──────
   RFC 8058 : la messagerie (Gmail, Apple Mail…) envoie un POST
   `List-Unsubscribe=One-Click` ; l'alerte est suspendue (active = false),
   jamais supprimée. Un GET (clic humain, ou robot qui inspecte les liens)
   n'agit pas : il affiche une page avec un bouton qui fait le POST.
   Le jeton (HMAC, src/lib/unsubscribe.ts) ne désigne qu'UNE alerte. */

export const dynamic = "force-dynamic";

const page = (title: string, body: string, form = "") => `<!DOCTYPE html><html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>${title} · E-Dome</title>
<style>body{margin:0;font:15px/1.55 system-ui,-apple-system,"Segoe UI",sans-serif;background:#f5f6f8;color:#15171b;display:grid;place-items:center;min-height:100vh;padding:24px}main{max-width:440px;background:#fff;border:1px solid #e2e5ea;border-radius:14px;padding:32px}h1{font-size:20px;letter-spacing:-.02em;margin:0 0 8px}p{color:#3b414a;margin:0 0 16px}button{font:inherit;font-weight:600;background:#0d5f58;color:#fff;border:0;border-radius:10px;padding:12px 18px;cursor:pointer}a{color:#0d5f58}</style></head>
<body><main><h1>${title}</h1><p>${body}</p>${form}<p style="margin:16px 0 0;font-size:13px"><a href="/alertes">Gérer mes alertes</a></p></main></body></html>`;

const html = (s: string, status = 200) => new NextResponse(s, { status, headers: { "content-type": "text/html; charset=utf-8", "x-robots-tag": "noindex" } });

function params(req: NextRequest) {
  const a = req.nextUrl.searchParams.get("a") ?? "";
  const t = req.nextUrl.searchParams.get("t") ?? "";
  return /^[0-9a-f-]{36}$/i.test(a) && verifyAlertToken(a, t) ? { a, t } : null;
}

export async function GET(req: NextRequest) {
  const p = params(req);
  if (!p) return html(page("Lien expiré", "Ce lien de désabonnement n'est pas valide. Vous pouvez gérer vos alertes depuis votre compte."), 400);
  const action = `/api/desabonnement?a=${p.a}&t=${encodeURIComponent(p.t)}`;
  return html(page("Suspendre cette alerte ?", "Vous ne recevrez plus d'e-mail pour cette alerte de recherche. Vous pourrez la réactiver à tout moment.", `<form method="post" action="${action}"><button type="submit">Suspendre l'alerte</button></form>`));
}

export async function POST(req: NextRequest) {
  const p = params(req);
  if (!p) return html(page("Lien expiré", "Ce lien de désabonnement n'est pas valide."), 400);
  const admin = createAdminClient();
  if (!admin) return html(page("Indisponible", "Réessayez dans un instant."), 503);
  const { error } = await admin.from("saved_searches").update({ active: false }).eq("id", p.a);
  if (error) return html(page("Indisponible", "Réessayez dans un instant."), 503);
  return html(page("Alerte suspendue", "Vous ne recevrez plus d'e-mail pour cette alerte."));
}
