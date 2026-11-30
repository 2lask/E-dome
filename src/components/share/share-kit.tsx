"use client";

import { useMemo, useState } from "react";
import {
  AtSign, Check, Copy, Download, Link2, Mail, MessageCircle, MessageSquare, Printer, QrCode, Send, Share2,
} from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { track } from "@/components/listing/track";
import { encodeQr, qrPath, qrSvg } from "@/lib/qr";
import { withSource, type SourceKey } from "@/lib/tracking";
import { cn } from "@/lib/utils";

/* ── Kit de partage ──────────────────────────────────────────────────────────
   Inspiré des « ressources partenaires » des programmes d'affiliation : tout
   ce qu'il faut pour diffuser UN bien avec SON lien, sans rien retaper.
   · le QR code du lien (SVG, PNG, affiche A5 à imprimer) ;
   · trois messages prêts (court, détaillé, e-mail), modifiables ;
   · un bouton par canal. Chaque lien porte `src=` : le tableau de bord
     sait ensuite quel canal a amené chaque visite.
   Utilisé par l'apporteur (lien `?ref=`) et par le vendeur (lien direct). */

export interface ShareKitProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  propertyId: string;
  /** Lien complet à partager (avec `?ref=` pour un apporteur). */
  url: string;
  title: string;
  city: string;
  /** Ex. « 1'200'000 CHF » ou « 2'150 CHF/mois ». */
  priceLabel?: string;
  /** Ex. « 4,5 pièces · 112 m² ». */
  facts?: string;
  cover?: string;
  /** Mention pour l'apporteur (« Vous touchez ≈ 9'504 CHF net »). */
  gainLine?: string;
}

type Tpl = "court" | "detail" | "email";

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c] as string);

export function ShareKit({ open, onOpenChange, propertyId, url, title, city, priceLabel, facts, cover, gainLine }: ShareKitProps) {
  const [tpl, setTpl] = useState<Tpl>("court");
  const [edits, setEdits] = useState<Partial<Record<Tpl, string>>>({});
  const [copied, setCopied] = useState<string | null>(null);

  const qrUrl = withSource(url, "qr");
  const matrix = useMemo(() => { try { return encodeQr(qrUrl); } catch { return null; } }, [qrUrl]);

  const base = (src: SourceKey) => withSource(url, src);
  const templates = (src: SourceKey): Record<Tpl, string> => {
    const link = base(src);
    const price = priceLabel ? `, ${priceLabel}` : "";
    return {
      court: `Salut ! ${title} à ${city}${price}. Je pense que ça peut t'intéresser : ${link}`,
      detail: [
        `Bonjour,`,
        ``,
        `Je vous transmets ce bien qui pourrait vous intéresser :`,
        `${title} — ${city}`,
        ...(facts ? [facts] : []),
        ...(priceLabel ? [priceLabel] : []),
        ``,
        `Photos, vidéo et contact direct avec le propriétaire ici : ${link}`,
      ].join("\n"),
      email: [
        `Objet : ${title} à ${city}`,
        ``,
        `Bonjour,`,
        ``,
        `J'ai pensé à vous en voyant ce bien : ${title}, à ${city}${price}.${facts ? ` ${facts}.` : ""}`,
        ``,
        `L'annonce complète (photos, vidéo, informations) et le contact du propriétaire : ${link}`,
        ``,
        `Belle journée,`,
      ].join("\n"),
    };
  };
  const textFor = (src: SourceKey) => edits[tpl] !== undefined
    ? (edits[tpl] as string).replaceAll(base("direct"), base(src))
    : templates(src)[tpl];
  const shown = edits[tpl] ?? templates("direct")[tpl];

  const flash = (k: string) => { setCopied(k); setTimeout(() => setCopied((c) => (c === k ? null : c)), 1800); };
  const copyText = async (k: string, text: string) => {
    try { await navigator.clipboard.writeText(text); track(propertyId, "partage"); flash(k); } catch { /* presse-papiers refusé */ }
  };
  const openUrl = (href: string) => {
    track(propertyId, "partage");
    const w = window.open(href, "_blank");
    if (w) w.opener = null;
  };

  const emailParts = () => {
    const t = tpl === "email" ? textFor("email") : templates("email").email;
    const [first, , ...rest] = t.split("\n");
    return { subject: first.replace(/^Objet : /, ""), body: rest.join("\n") };
  };

  const channels: { key: string; label: string; icon: React.ComponentType<{ className?: string }>; run: () => void }[] = [
    { key: "wa", label: "WhatsApp", icon: MessageCircle, run: () => openUrl(`https://wa.me/?text=${encodeURIComponent(textFor("whatsapp"))}`) },
    { key: "mail", label: "E-mail", icon: Mail, run: () => { const e = emailParts(); track(propertyId, "partage"); window.location.assign(`mailto:?subject=${encodeURIComponent(e.subject)}&body=${encodeURIComponent(e.body)}`); } },
    { key: "sms", label: "SMS", icon: MessageSquare, run: () => { track(propertyId, "partage"); window.location.assign(`sms:?&body=${encodeURIComponent(textFor("sms"))}`); } },
    { key: "tg", label: "Telegram", icon: Send, run: () => openUrl(`https://t.me/share/url?url=${encodeURIComponent(base("telegram"))}&text=${encodeURIComponent(`${title} à ${city}`)}`) },
    { key: "fb", label: "Facebook", icon: Share2, run: () => openUrl(`https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(base("facebook"))}`) },
    { key: "li", label: "LinkedIn", icon: AtSign, run: () => openUrl(`https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(base("linkedin"))}`) },
  ];

  const download = (name: string, href: string) => {
    const a = document.createElement("a");
    a.href = href;
    a.download = name;
    a.click();
  };
  const svgText = () => qrSvg(qrUrl);
  const downloadSvg = () => {
    const href = URL.createObjectURL(new Blob([svgText()], { type: "image/svg+xml" }));
    download("qr-e-dome.svg", href);
    setTimeout(() => URL.revokeObjectURL(href), 1000);
    track(propertyId, "partage");
  };
  const downloadPng = () => {
    if (!matrix) return;
    const quiet = 4, scale = 16, n = matrix.length + quiet * 2;
    const c = document.createElement("canvas");
    c.width = c.height = n * scale;
    const ctx = c.getContext("2d");
    if (!ctx) return;
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, c.width, c.height);
    ctx.fillStyle = "#12110e";
    matrix.forEach((row, y) => row.forEach((on, x) => { if (on) ctx.fillRect((x + quiet) * scale, (y + quiet) * scale, scale, scale); }));
    download("qr-e-dome.png", c.toDataURL("image/png"));
    track(propertyId, "partage");
  };
  /* Affiche A5 : titre, prix, QR, adresse courte. Ouverte dans un onglet et
     imprimée par le navigateur (aucun service tiers). */
  const printPoster = () => {
    const w = window.open("", "_blank");
    if (!w) return;
    w.opener = null;
    const shortUrl = qrUrl.replace(/^https?:\/\//, "").split("?")[0];
    w.document.write(`<!doctype html><html lang="fr"><head><meta charset="utf-8"><title>${esc(title)}</title>
<style>@page{size:A5;margin:12mm}*{box-sizing:border-box}body{font-family:system-ui,-apple-system,Segoe UI,sans-serif;color:#12110e;margin:0;text-align:center}
.photo{width:100%;height:58mm;object-fit:cover;border-radius:6mm}h1{font-size:20pt;line-height:1.15;margin:7mm 0 2mm}.meta{font-size:12pt;color:#555;margin:0}
.price{font-size:18pt;font-weight:700;margin:3mm 0 6mm}.qr{width:52mm;height:52mm}.cta{font-size:12pt;font-weight:600;margin:3mm 0 1mm}.url{font-size:9pt;color:#777;word-break:break-all}
.brand{margin-top:6mm;font-size:9pt;letter-spacing:.2em;text-transform:uppercase;color:#6b665e}</style></head><body>
${cover ? `<img class="photo" src="${esc(cover)}" alt="">` : ""}
<h1>${esc(title)}</h1><p class="meta">${esc(city)}${facts ? ` · ${esc(facts)}` : ""}</p>
${priceLabel ? `<p class="price">${esc(priceLabel)}</p>` : ""}
<div class="qr">${svgText().replace(/width="\d+" height="\d+"/, 'width="100%" height="100%"')}</div>
<p class="cta">Scannez pour voir photos, vidéo et contact</p><p class="url">${esc(shortUrl)}</p>
<p class="brand">E-Dome</p>
<script>window.onload=function(){setTimeout(function(){window.print()},300)}</script></body></html>`);
    w.document.close();
    track(propertyId, "partage");
  };
  const nativeShare = async () => {
    if (!navigator.share) return copyText("link", url);
    try { await navigator.share({ title, text: `${title} à ${city}`, url: base("direct") }); track(propertyId, "partage"); } catch { /* annulé */ }
  };

  const n = matrix ? matrix.length + 8 : 0;

  /* Bouton de fermeture du dialogue partagé : cible de 40 px (44 sur mobile). */
  const close = "[&>button:last-child]:right-3 [&>button:last-child]:top-3 [&>button:last-child]:flex [&>button:last-child]:h-11 [&>button:last-child]:w-11 [&>button:last-child]:items-center [&>button:last-child]:justify-center [&>button:last-child]:rounded-md [&>button:last-child]:opacity-100 [&>button:last-child]:text-muted-foreground [&>button:last-child:hover]:bg-subtle [&>button:last-child:hover]:text-foreground md:[&>button:last-child]:h-9 md:[&>button:last-child]:w-9";

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className={cn("block max-h-[92vh] w-[calc(100vw-24px)] max-w-[860px] overflow-y-auto overflow-x-hidden p-0", close)}>
        <div className="grid md:grid-cols-[300px_minmax(0,1fr)]">
          {/* ── QR code ── */}
          <div className="border-b bg-subtle/50 p-5 sm:p-6 md:border-b-0 md:border-r">
            <p className="eyebrow">Kit de partage</p>
            <DialogTitle className="mt-2 pr-10 text-[18px] font-semibold leading-snug tracking-[-0.01em] md:pr-0">{title}</DialogTitle>
            <DialogDescription className="mt-1 text-[13px] text-muted-foreground">{city}{priceLabel ? ` · ${priceLabel}` : ""}</DialogDescription>
            {gainLine && <Badge variant="prime" className="mt-3 whitespace-normal">{gainLine}</Badge>}
            <div className="mx-auto mt-5 w-full max-w-[200px] rounded-lg border bg-white p-3">
              {matrix ? (
                <svg viewBox={`0 0 ${n} ${n}`} className="block h-auto w-full" shapeRendering="crispEdges" role="img" aria-label="QR code de votre lien">
                  <rect width={n} height={n} fill="#fff" />
                  <path d={qrPath(matrix)} fill="#12110e" />
                </svg>
              ) : <p className="p-6 text-center text-[12px] text-muted-foreground">Lien trop long pour un QR code.</p>}
            </div>
            <p className="mt-3 text-center text-[12px] leading-relaxed text-muted-foreground">Chaque scan est compté comme une visite « QR code » sur votre lien.</p>
            <div className="mt-4 grid grid-cols-3 gap-2">
              <KitBtn onClick={downloadPng} icon={Download} label="PNG" />
              <KitBtn onClick={downloadSvg} icon={QrCode} label="SVG" />
              <KitBtn onClick={printPoster} icon={Printer} label="Affiche" />
            </div>
          </div>

          {/* ── Messages et canaux ── */}
          <div className="min-w-0 space-y-6 p-5 sm:p-6">
            <div>
              <StepLabel n={1}>Choisissez un message</StepLabel>
              <div role="tablist" aria-label="Modèle de message" className="mt-3 inline-flex rounded-lg bg-subtle p-1">
                {([["court", "Court"], ["detail", "Détaillé"], ["email", "E-mail"]] as const).map(([k, l]) => (
                  <button key={k} type="button" role="tab" aria-selected={tpl === k} onClick={() => setTpl(k)}
                    className={cn("h-10 rounded-md px-3.5 text-[13px] transition-colors duration-150 md:h-8", tpl === k ? "bg-card font-medium text-foreground shadow-xs" : "text-muted-foreground hover:text-foreground")}>{l}</button>
                ))}
              </div>
              <label className="mt-3 block">
                <span className="sr-only">Message</span>
                <Textarea value={shown} onChange={(e) => setEdits((m) => ({ ...m, [tpl]: e.target.value }))} rows={tpl === "court" ? 4 : 8} className="resize-y" />
              </label>
              <div className="mt-2 flex flex-wrap items-center gap-2">
                <Button type="button" variant="outline" size="sm" className="max-md:h-11" onClick={() => void copyText("msg", textFor("direct"))}>
                  {copied === "msg" ? <Check className="h-4 w-4 text-leman" aria-hidden /> : <Copy className="h-4 w-4" aria-hidden />}
                  {copied === "msg" ? "Message copié" : "Copier le message"}
                </Button>
                {edits[tpl] !== undefined && (
                  <Button type="button" variant="ghost" size="sm" className="text-muted-foreground max-md:h-11" onClick={() => setEdits((m) => { const n2 = { ...m }; delete n2[tpl]; return n2; })}>
                    Rétablir le modèle
                  </Button>
                )}
              </div>
            </div>

            <div>
              <StepLabel n={2}>Envoyez-le</StepLabel>
              <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3">
                {channels.map((c) => (
                  <Button key={c.key} type="button" variant="outline" onClick={c.run} className="justify-start">
                    <c.icon className="h-4 w-4 text-muted-foreground" aria-hidden />{c.label}
                  </Button>
                ))}
              </div>
            </div>

            <div>
              <StepLabel n={3}>Ou copiez votre lien</StepLabel>
              <div className="mt-3 flex items-center gap-1.5 rounded-lg border bg-card p-1 pl-3">
                <Link2 className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />
                <span className="min-w-0 flex-1 truncate font-mono text-[12px] text-secondary-text">{url}</span>
                <Button type="button" size="sm" variant="secondary" className="shrink-0 max-md:h-11" onClick={() => void copyText("link", url)}>
                  {copied === "link" ? <Check className="h-3.5 w-3.5 text-leman" aria-hidden /> : <Copy className="h-3.5 w-3.5" aria-hidden />}
                  {copied === "link" ? "Copié" : "Copier le lien"}
                </Button>
                <Button type="button" size="icon-sm" variant="ghost" onClick={() => void nativeShare()} aria-label="Partager avec une autre application" className="shrink-0 max-md:h-11 max-md:w-11">
                  <Share2 className="h-4 w-4" aria-hidden />
                </Button>
              </div>
            </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

function StepLabel({ n, children, className }: { n: number; children: React.ReactNode; className?: string }) {
  return (
    <p className={cn("flex items-center gap-2.5 text-sm font-medium", className)}>
      <span className="flex h-6 w-6 items-center justify-center rounded-full border text-[12px] font-medium tabular-nums text-muted-foreground" aria-hidden>{n}</span>
      {children}
    </p>
  );
}

function KitBtn({ onClick, icon: Icon, label }: { onClick: () => void; icon: React.ComponentType<{ className?: string }>; label: string }) {
  return (
    <Button type="button" variant="outline" size="sm" onClick={onClick} className="max-md:h-11">
      <Icon className="h-3.5 w-3.5" aria-hidden />{label}
    </Button>
  );
}
