"use client";

import { useState } from "react";
import { Check, Copy, Download } from "lucide-react";
import { Button } from "@/components/ui/button";

/* Payer depuis le téléphone qui affiche la facture : impossible de scanner son
   propre écran. On donne donc les champs à coller dans l'application bancaire,
   et le QR code en image, que la plupart savent importer. */

function Line({ label, value, copy }: { label: string; value: string; copy: string }) {
  const [done, setDone] = useState(false);
  return (
    <li className="flex items-center gap-2 py-1.5 pl-4 pr-1.5">
      <span className="min-w-0 flex-1">
        <span className="block text-[12px] text-muted-foreground">{label}</span>
        <span className="num block break-words text-[15px] font-medium">{value}</span>
      </span>
      <button
        type="button"
        aria-label={`Copier : ${label}`}
        className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg text-muted-foreground hover:bg-subtle hover:text-foreground"
        onClick={() => void navigator.clipboard.writeText(copy).then(() => { setDone(true); setTimeout(() => setDone(false), 1500); }, () => {})}
      >
        {done ? <Check className="h-4 w-4 text-leman" aria-hidden /> : <Copy className="h-4 w-4" aria-hidden />}
        <span className="sr-only" role="status">{done ? "Copié" : ""}</span>
      </button>
    </li>
  );
}

export function PhonePay({ number, amount, iban, holder, reference, svg }: { number: string; amount: string; iban: string; holder: string; reference: string; svg: string }) {
  const save = () => {
    const size = 1000, margin = 110; // marge de 5 mm autour du code, comme la norme
    const img = new Image();
    img.onload = () => {
      const c = document.createElement("canvas");
      c.width = c.height = size + margin * 2;
      const g = c.getContext("2d");
      if (!g) return;
      g.fillStyle = "#fff";
      g.fillRect(0, 0, c.width, c.height);
      g.imageSmoothingEnabled = false;
      g.drawImage(img, margin, margin, size, size);
      const a = document.createElement("a");
      a.href = c.toDataURL("image/png");
      a.download = `qr-facture-${number}.png`;
      a.click();
    };
    img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg.replace("<svg ", `<svg width="${size}" height="${size}" `))}`;
  };
  return (
    <section aria-labelledby="payer-t" className="no-print mx-4 mb-5 overflow-hidden rounded-xl border bg-card md:hidden">
      <h2 id="payer-t" className="px-4 pt-4 text-[17px] font-semibold tracking-[-0.015em]">Payer depuis ce téléphone</h2>
      <p className="px-4 pt-1 text-[13px] leading-relaxed text-muted-foreground">Enregistrez le QR code et importez-le dans votre application bancaire, ou copiez ces champs.</p>
      <ul className="mt-3 divide-y border-y">
        <Line label="Montant" value={`${amount} CHF`} copy={amount.replace(/'/g, "")} />
        <Line label="IBAN" value={iban} copy={iban.replace(/\s/g, "")} />
        <Line label="Bénéficiaire" value={holder} copy={holder} />
        <Line label="Référence" value={reference} copy={reference.replace(/\s/g, "")} />
      </ul>
      <div className="p-4"><Button type="button" className="w-full" onClick={save}><Download className="h-4 w-4" aria-hidden /> Enregistrer le QR code</Button></div>
    </section>
  );
}
