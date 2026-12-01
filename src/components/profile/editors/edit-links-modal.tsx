"use client";

import { useState } from "react";
import { X, Plus } from "lucide-react";
import { useApp } from "@/lib/context";
import { linkSchema } from "@/lib/profile-schema";
import { LINK_TYPE_LABELS, newId, type LinkType, type ProfileLink } from "@/lib/profile-types";
import { ModalShell } from "./modal-shell";
import { Field, TextInput, SelectInput, zodErrors } from "./fields";

/* Gère la liste des liens (site, réseaux, portfolio). Ajout formulaire +
   liste supprimable. */
export function EditLinksModal({ onClose }: { onClose: () => void }) {
  const { profile, updateProfile } = useApp();
  const [links, setLinks] = useState<ProfileLink[]>(profile.links);
  const [type, setType] = useState<LinkType>("website");
  const [url, setUrl] = useState("");
  const [label, setLabel] = useState("");
  const [touched, setTouched] = useState(false);

  const errors = zodErrors(linkSchema, { type, url, label });
  const urlError = touched ? errors.url : undefined;

  const add = () => {
    setTouched(true);
    if (Object.keys(errors).length > 0) return;
    setLinks((prev) => [...prev, { id: newId("ln"), type, url: url.trim(), label: label.trim() || undefined }]);
    setUrl("");
    setLabel("");
    setTouched(false);
  };

  const remove = (id: string) => setLinks((prev) => prev.filter((l) => l.id !== id));

  const save = () => {
    updateProfile({ links });
    onClose();
  };

  return (
    <ModalShell
      title="Modifier les liens"
      subtitle="Site web, réseaux sociaux, portfolio…"
      onClose={onClose}
      onSubmit={save}
    >
      <div className="rounded-xl border border-input bg-card p-3 space-y-3">
        <div className="grid grid-cols-2 gap-3">
          <Field label="Type">
            <SelectInput value={type} onChange={(e) => setType(e.target.value as LinkType)}>
              {(Object.keys(LINK_TYPE_LABELS) as LinkType[]).map((t) => (
                <option key={t} value={t}>{LINK_TYPE_LABELS[t]}</option>
              ))}
            </SelectInput>
          </Field>
          <Field label="Libellé (optionnel)">
            <TextInput value={label} onChange={(e) => setLabel(e.target.value)} placeholder="e-dome.ch" />
          </Field>
        </div>
        <Field label="URL" required error={urlError}>
          <TextInput
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            onBlur={() => setTouched(true)}
            error={!!urlError}
            placeholder="https://…"
          />
        </Field>
        <button
          type="button"
          onClick={add}
          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-border-strong bg-card text-foreground text-sm font-medium hover:bg-subtle transition-colors max-md:min-h-11"
        >
          <Plus size={16} /> Ajouter le lien
        </button>
      </div>

      {links.length === 0 ? (
        <p className="text-sm text-muted-foreground py-2 text-center">Aucun lien pour l'instant.</p>
      ) : (
        <ul className="space-y-1.5">
          {links.map((l) => (
            <li key={l.id} className="flex items-center gap-2 px-3 py-2 rounded-lg bg-card border border-border">
              <span className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground w-20 shrink-0">
                {LINK_TYPE_LABELS[l.type]}
              </span>
              <span className="text-sm text-foreground flex-1 truncate">{l.label || l.url}</span>
              <button type="button" onClick={() => remove(l.id)} aria-label="Supprimer" className="h-11 w-11 md:h-8 md:w-8 shrink-0 rounded-md flex items-center justify-center text-muted-foreground hover:bg-danger-soft hover:text-danger transition-colors">
                <X size={14} />
              </button>
            </li>
          ))}
        </ul>
      )}
    </ModalShell>
  );
}
