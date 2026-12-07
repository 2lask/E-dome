"use client";

import { useRef, useState } from "react";
import { useAction } from "@/lib/use-action";
import { useRouter } from "next/navigation";
import { FileText, Upload, Trash2, Eye, Loader2, ShieldCheck, Check, Circle, Database, Lock } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { PageHeader } from "@/components/ui/page-header";
import { useToast } from "@/components/ui/toast";
import { createClient } from "@/lib/supabase/client";
import {
  createDossierUpload, deleteDossierDoc, openMyDoc, registerDossierDoc, revokeAllMyShares, saveMyDossier,
} from "@/lib/supabase/dossier-actions";
import { DOC_KINDS, PERMITS, SITUATIONS, dossierScore, type DocKind, type Dossier, type DossierDoc } from "@/lib/dossier";
import { formatNumber } from "@/lib/format";
import { cn } from "@/lib/utils";

/* ── Mon dossier de location ─────────────────────────────────────────────────
   Rempli une fois, joint en un clic à toute demande de location. Les pièces
   sont privées : seul·e le/la titulaire et les propriétaires à qui il/elle
   écrit (lien temporaire, 30 jours, révocable) peuvent les ouvrir. */

const MAX_BYTES = 10 * 1024 * 1024;
const selectCls = "h-10 w-full rounded-lg border border-input bg-card px-3 text-[15px] transition-[border-color,box-shadow] duration-150 hover:border-foreground/45 focus-visible:outline-none focus-visible:border-leman focus-visible:ring-[3px] focus-visible:ring-leman/15 max-md:min-h-11 md:text-sm";
const LABEL = "mb-1.5 block text-[13px] font-medium";

export function DossierEditor({ initial, docs, ready }: { initial: Dossier; docs: DossierDoc[]; ready: boolean }) {
  const router = useRouter();
  const { addToast } = useToast();
  const [d, setD] = useState(initial);
  const [isPending, startTransition] = useAction();
  const [uploading, setUploading] = useState<DocKind | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const [kindToUpload, setKindToUpload] = useState<DocKind>("poursuites");
  const set = <K extends keyof Dossier>(k: K, v: Dossier[K]) => setD((s) => ({ ...s, [k]: v }));
  const score = dossierScore(d, docs);

  const save = () =>
    startTransition(async () => {
      const res = await saveMyDossier(d);
      if (!res.ok) { addToast(res.error, "error"); return; }
      addToast("Dossier enregistré.", "success");
      router.refresh();
    });

  const pick = (kind: DocKind) => { setKindToUpload(kind); fileRef.current?.click(); };
  const upload = async (file: File | undefined) => {
    if (!file) return;
    if (file.size > MAX_BYTES) { addToast("Fichier trop lourd (10 Mo au plus).", "error"); return; }
    setUploading(kindToUpload);
    try {
      /* Le dossier doit exister avant d'y rattacher une pièce. */
      if (!d.updatedAt) await saveMyDossier(d);
      const signed = await createDossierUpload(file.type);
      if (!signed.ok) { addToast(signed.error, "error"); return; }
      const supabase = createClient();
      const up = await supabase?.storage.from("dossiers").uploadToSignedUrl(signed.path, signed.token, file, { contentType: file.type });
      if (!up || up.error) { addToast("L'envoi a échoué.", "error"); return; }
      const reg = await registerDossierDoc(kindToUpload, signed.path, file.name);
      if (!reg.ok) { addToast(reg.error, "error"); return; }
      addToast("Pièce ajoutée.", "success");
      router.refresh();
    } finally {
      setUploading(null);
    }
  };

  const open = async (id: string) => {
    const res = await openMyDoc(id);
    if (res.ok) window.open(res.url, "_blank", "noopener,noreferrer");
    else addToast(res.error, "error");
  };
  const remove = (id: string) =>
    startTransition(async () => {
      const res = await deleteDossierDoc(id);
      if (!res.ok) { addToast(res.error, "error"); return; }
      router.refresh();
    });
  const revoke = () =>
    startTransition(async () => {
      const res = await revokeAllMyShares();
      if (res.ok) addToast(res.count ? `${res.count} lien${res.count > 1 ? "s" : ""} de partage révoqué${res.count > 1 ? "s" : ""}.` : "Aucun lien actif.", "info");
    });

  return (
    <div className="mx-auto w-full max-w-6xl">
      <PageHeader
        className="mb-8"
        title="Mon dossier de location"
        description="Remplissez-le une fois. Joignez-le ensuite en un clic à chaque demande de location : le propriétaire reçoit un dossier complet, vous ne refaites plus jamais les mêmes copies."
      />

      {!ready && (
        <div role="status" className="mb-6 flex items-start gap-3 rounded-xl border bg-card p-4 text-[13px]">
          <Database className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />
          <p><span className="font-medium">Base à mettre à jour.</span> Le dossier attend la migration <code className="rounded bg-subtle px-1 font-mono">supabase/migrations/005_dossier.sql</code>.</p>
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
        <div className="min-w-0 space-y-6">
          <Card>
            <CardHeader className="border-b">
              <CardTitle as="h2">Votre situation</CardTitle>
            </CardHeader>
            <CardContent className="space-y-5 pt-5 sm:pt-6">
            <div className="grid gap-5 sm:grid-cols-2 sm:gap-4">
              <label className="block"><span className={LABEL}>Situation</span>
                <select className={selectCls} value={d.situation} onChange={(e) => set("situation", e.target.value)}>
                  <option value="">Choisir…</option>{SITUATIONS.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
                </select></label>
              <label className="block"><span className={LABEL}>Employeur ou école</span>
                <Input value={d.employer} onChange={(e) => set("employer", e.target.value)} placeholder="Ex. HE-Arc, Migros, indépendant" /></label>
              <label className="block"><span className={LABEL}>Revenu mensuel net (ménage)</span>
                <Input value={d.monthlyIncome ? formatNumber(d.monthlyIncome) : ""} onChange={(e) => set("monthlyIncome", Number(e.target.value.replace(/[^\d]/g, "")) || null)}
                  inputMode="numeric" placeholder="0" trailing={<span className="pr-2 text-[13px] text-muted-foreground">CHF</span>} /></label>
              <label className="block"><span className={LABEL}>Nationalité ou permis</span>
                <select className={selectCls} value={d.permit} onChange={(e) => set("permit", e.target.value)}>
                  <option value="">Choisir…</option>{PERMITS.map((p) => <option key={p.value} value={p.value}>{p.label}</option>)}
                </select></label>
              <label className="block"><span className={LABEL}>Adultes</span>
                <Input value={String(d.occupants)} onChange={(e) => set("occupants", Number(e.target.value.replace(/[^\d]/g, "")) || 1)} inputMode="numeric" /></label>
              <label className="block"><span className={LABEL}>Enfants</span>
                <Input value={String(d.children)} onChange={(e) => set("children", Number(e.target.value.replace(/[^\d]/g, "")) || 0)} inputMode="numeric" /></label>
            </div>
            <div className="flex flex-wrap gap-x-6 gap-y-1 text-sm">
              <label className="flex min-h-11 cursor-pointer items-center gap-2 md:min-h-0"><input type="checkbox" className="h-4 w-4 accent-[var(--leman)]" checked={d.pets} onChange={(e) => set("pets", e.target.checked)} /> Animaux</label>
              <label className="flex min-h-11 cursor-pointer items-center gap-2 md:min-h-0"><input type="checkbox" className="h-4 w-4 accent-[var(--leman)]" checked={d.smoker} onChange={(e) => set("smoker", e.target.checked)} /> Fumeur·se</label>
            </div>
            <label className="block"><span className={LABEL}>Présentation</span>
              <Textarea value={d.intro} onChange={(e) => set("intro", e.target.value)} rows={4} maxLength={2000}
                placeholder="Qui vous êtes, pourquoi vous déménagez, ce qui fait de vous un bon locataire." /></label>
            <div className="flex justify-end border-t pt-5">
              <Button onClick={save} disabled={isPending} className="w-full sm:w-auto">{isPending && <Loader2 className="h-4 w-4 animate-spin" aria-hidden />} Enregistrer</Button>
            </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="border-b">
              <CardTitle as="h2" className="flex items-center gap-2"><Lock className="h-4 w-4 text-muted-foreground" aria-hidden />Pièces justificatives</CardTitle>
              <CardDescription>PDF ou photo, 10 Mo au plus. Stockées en privé ; jamais visibles publiquement.</CardDescription>
            </CardHeader>
            <ul className="divide-y">
              {DOC_KINDS.map((k) => {
                const mine = docs.filter((x) => x.kind === k.kind);
                return (
                  <li key={k.kind} className="px-5 py-4 sm:px-6">
                    <div className="flex flex-wrap items-start gap-3">
                      <div className="min-w-0 flex-1">
                        <p className="flex items-center gap-2 text-sm font-medium">
                          {mine.length ? <Check className="h-4 w-4 shrink-0 text-success" aria-label="Fournie" /> : <Circle className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />}
                          {k.label}{k.required ? "" : <span className="text-[12px] font-normal text-muted-foreground"> · facultatif</span>}
                        </p>
                        <p className="ml-6 mt-0.5 text-[13px] leading-snug text-muted-foreground">{k.hint}</p>
                      </div>
                      <Button size="sm" variant="outline" disabled={uploading !== null || !ready} onClick={() => pick(k.kind)}>
                        {uploading === k.kind ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : <Upload className="h-4 w-4" aria-hidden />} Ajouter
                      </Button>
                    </div>
                    {mine.length > 0 && (
                      <ul className="ml-6 mt-2 space-y-1">
                        {mine.map((doc) => (
                          <li key={doc.id} className="flex items-center gap-1 text-[13px]">
                            <FileText className="mr-1 h-3.5 w-3.5 shrink-0 text-muted-foreground" aria-hidden />
                            <span className="min-w-0 flex-1 truncate">{doc.name || "Document"}</span>
                            <button type="button" onClick={() => void open(doc.id)} className="inline-flex h-11 w-11 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-subtle hover:text-foreground md:h-8 md:w-8" aria-label={`Ouvrir ${doc.name || "le document"}`}><Eye className="h-4 w-4" aria-hidden /></button>
                            <button type="button" onClick={() => remove(doc.id)} className="inline-flex h-11 w-11 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-danger-soft hover:text-danger md:h-8 md:w-8" aria-label={`Supprimer ${doc.name || "le document"}`}><Trash2 className="h-4 w-4" aria-hidden /></button>
                          </li>
                        ))}
                      </ul>
                    )}
                  </li>
                );
              })}
            </ul>
            <input ref={fileRef} type="file" accept="application/pdf,image/jpeg,image/png,image/webp" className="hidden"
              onChange={(e) => { void upload(e.target.files?.[0]); e.target.value = ""; }} />
          </Card>
        </div>

        <aside className="space-y-4 lg:sticky lg:top-6 lg:self-start">
          <Card className="p-5">
            <p className="text-[13px] text-muted-foreground">Dossier complet à</p>
            <p className={cn("mt-2 text-[28px] font-semibold leading-none tracking-[-0.02em] tabular-nums", score.pct === 100 ? "text-leman" : "text-foreground")}>{score.pct} %</p>
            <div className="mt-4 h-1.5 overflow-hidden rounded-full bg-subtle" role="progressbar" aria-valuenow={score.pct} aria-valuemin={0} aria-valuemax={100} aria-label="Complétude du dossier">
              <div className="h-full rounded-full bg-leman transition-[width] duration-200" style={{ width: `${score.pct}%` }} />
            </div>
            {score.missing.length > 0 ? (
              <>
                <p className="mt-4 text-[12px] font-medium text-muted-foreground">À compléter</p>
                <ul className="mt-1.5 space-y-1.5 text-[13px] text-secondary-text">
                  {score.missing.map((m) => <li key={m} className="flex items-center gap-2"><Circle className="h-3.5 w-3.5 shrink-0 text-muted-foreground" aria-hidden />{m}</li>)}
                </ul>
              </>
            ) : (
              <p className="mt-4 text-[13px] text-muted-foreground">Prêt à être joint à vos demandes de location.</p>
            )}
          </Card>
          <Card className="p-5 text-[13px] leading-relaxed text-muted-foreground">
            <p className="flex items-center gap-2 text-[15px] font-semibold text-foreground"><ShieldCheck className="h-4 w-4 text-muted-foreground" aria-hidden /> Qui voit votre dossier ?</p>
            <p className="mt-1.5">Seulement les propriétaires à qui vous écrivez en cochant « Joindre mon dossier », via un lien personnel valable 30 jours. Vous pouvez tout révoquer à tout moment.</p>
            <Button size="sm" variant="outline" className="mt-4 max-md:min-h-11" onClick={revoke} disabled={isPending}>Révoquer tous mes liens</Button>
          </Card>
        </aside>
      </div>
    </div>
  );
}
