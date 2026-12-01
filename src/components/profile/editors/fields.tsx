"use client";

import React, { useId } from "react";
import type { z } from "zod";
import { MONTHS_FR } from "@/lib/profile-types";

/* Primitives de formulaire partagées par les modales d'édition. Validation
   affichée en temps réel : chaque modale calcule ses erreurs via zodErrors()
   et ne les montre qu'une fois le champ touché (ou après tentative de save). */

/** Extrait la 1ʳᵉ erreur par champ d'un safeParse zod (path[0] → message). */
export function zodErrors(schema: z.ZodTypeAny, values: unknown): Record<string, string> {
  const res = schema.safeParse(values);
  if (res.success) return {};
  const out: Record<string, string> = {};
  for (const issue of res.error.issues) {
    const key = String(issue.path[0] ?? "_");
    if (!out[key]) out[key] = issue.message;
  }
  return out;
}

const baseInput =
  "w-full rounded-lg border bg-card px-3 py-2 text-[15px] text-foreground transition-[border-color,box-shadow] duration-150 placeholder:text-muted-foreground hover:border-foreground/45 focus-visible:outline-none focus-visible:border-leman focus-visible:ring-[3px] focus-visible:ring-leman/15 max-md:min-h-11 md:text-sm";

export function Field({
  label,
  required,
  error,
  hint,
  counter,
  children,
}: {
  label: string;
  required?: boolean;
  error?: string;
  hint?: string;
  counter?: { value: number; max: number };
  children: React.ReactNode;
}) {
  return (
    <div>
      <div className="mb-1.5 flex items-baseline justify-between">
        <label className="block text-[13px] font-medium text-foreground">
          {label} {required && <span className="text-danger">*</span>}
        </label>
        {counter && (
          <span className={`text-[12px] tabular-nums ${counter.value > counter.max ? "text-danger" : "text-muted-foreground"}`}>
            {counter.value}/{counter.max}
          </span>
        )}
      </div>
      {children}
      {error ? (
        <p className="mt-1.5 text-[12px] text-danger">{error}</p>
      ) : hint ? (
        <p className="mt-1.5 text-[12px] text-muted-foreground">{hint}</p>
      ) : null}
    </div>
  );
}

export function TextInput({
  error,
  ...props
}: React.InputHTMLAttributes<HTMLInputElement> & { error?: boolean }) {
  return (
    <input
      {...props}
      className={`${baseInput} ${error ? "border-danger" : "border-input"}`}
    />
  );
}

export function TextArea({
  error,
  ...props
}: React.TextareaHTMLAttributes<HTMLTextAreaElement> & { error?: boolean }) {
  return (
    <textarea
      {...props}
      className={`${baseInput} resize-none ${error ? "border-danger" : "border-input"}`}
    />
  );
}

export function SelectInput({
  error,
  children,
  ...props
}: React.SelectHTMLAttributes<HTMLSelectElement> & { error?: boolean }) {
  return (
    <select
      {...props}
      className={`${baseInput} ${error ? "border-danger" : "border-input"}`}
    >
      {children}
    </select>
  );
}

/* Sélecteur mois + année, utilisé pour les périodes d'expérience. */
export function MonthYearPicker({
  month,
  year,
  onMonth,
  onYear,
  disabled,
}: {
  month?: number;
  year?: number;
  onMonth: (m: number) => void;
  onYear: (y: number) => void;
  disabled?: boolean;
}) {
  const currentYear = new Date().getFullYear();
  const years = Array.from({ length: 60 }, (_, i) => currentYear + 4 - i);
  return (
    <div className="grid grid-cols-2 gap-2">
      <SelectInput
        value={month ?? ""}
        disabled={disabled}
        onChange={(e) => onMonth(Number(e.target.value))}
        aria-label="Mois"
      >
        <option value="" disabled>Mois</option>
        {MONTHS_FR.map((m, i) => (
          <option key={i} value={i + 1}>{m}</option>
        ))}
      </SelectInput>
      <SelectInput
        value={year ?? ""}
        disabled={disabled}
        onChange={(e) => onYear(Number(e.target.value))}
        aria-label="Année"
      >
        <option value="" disabled>Année</option>
        {years.map((y) => (
          <option key={y} value={y}>{y}</option>
        ))}
      </SelectInput>
    </div>
  );
}

export function Toggle({
  checked,
  onChange,
  label,
}: {
  checked: boolean;
  onChange: (v: boolean) => void;
  label: string;
}) {
  const id = useId();
  return (
    <div className="flex items-center gap-2.5">
      <button
        id={id}
        type="button"
        role="switch"
        aria-checked={checked}
        onClick={() => onChange(!checked)}
        className={`relative shrink-0 rounded-full transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 ${checked ? "bg-primary" : "bg-input"}`}
        style={{ height: 22, width: 40 }}
      >
        <span
          className="absolute top-[3px] h-4 w-4 rounded-full bg-white shadow-xs transition-transform duration-150"
          style={{ transform: checked ? "translateX(20px)" : "translateX(2px)" }}
        />
      </button>
      <label htmlFor={id} className="text-sm text-foreground cursor-pointer select-none">
        {label}
      </label>
    </div>
  );
}
