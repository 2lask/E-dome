"use client";

import * as React from "react";
import { cn } from "@/lib/utils";

/* Onglets (DESIGN.md §5.5), sans Radix, API shadcn.
   Deux formes, choisies sur <TabsList variant> :
   · `segmented` (défaut) : contrôle segmenté — rail --subtle, onglet actif
     blanc. Pour basculer une VUE (7 j / 30 j / 90 j, Liste / Carte).
   · `line` : onglets soulignés — l'actif porte un trait léman de 2 px. Pour
     les SECTIONS d'une page. */

type TabsVariant = "segmented" | "line";
const VariantContext = React.createContext<TabsVariant>("segmented");

interface TabsContextValue {
  value: string;
  setValue: (v: string) => void;
}

const TabsContext = React.createContext<TabsContextValue | null>(null);

function useTabsCtx(): TabsContextValue {
  const ctx = React.useContext(TabsContext);
  if (!ctx) throw new Error("Tabs.* must be used within <Tabs>");
  return ctx;
}

interface TabsProps extends React.HTMLAttributes<HTMLDivElement> {
  defaultValue: string;
  value?: string;
  onValueChange?: (v: string) => void;
}

export function Tabs({
  defaultValue,
  value: controlled,
  onValueChange,
  className,
  children,
  ...props
}: TabsProps) {
  const [internal, setInternal] = React.useState(defaultValue);
  const value = controlled ?? internal;
  const setValue = (v: string) => {
    if (controlled === undefined) setInternal(v);
    onValueChange?.(v);
  };

  return (
    <TabsContext.Provider value={{ value, setValue }}>
      <div className={cn("flex flex-col gap-2", className)} {...props}>
        {children}
      </div>
    </TabsContext.Provider>
  );
}

export function TabsList({
  className,
  children,
  variant = "segmented",
  ...props
}: React.HTMLAttributes<HTMLDivElement> & { variant?: TabsVariant }) {
  return (
    <VariantContext.Provider value={variant}>
      <div
        role="tablist"
        className={cn(
          variant === "line"
            ? "flex items-end gap-6 border-b text-muted-foreground"
            : "inline-flex h-10 items-center justify-center gap-0.5 rounded-lg bg-subtle p-1 text-muted-foreground shadow-[inset_0_0_0_1px_rgb(15_17_21/0.04)]",
          className,
        )}
        {...props}
      >
        {children}
      </div>
    </VariantContext.Provider>
  );
}

interface TabsTriggerProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  value: string;
}

export function TabsTrigger({
  value,
  className,
  children,
  disabled,
  ...props
}: TabsTriggerProps) {
  const ctx = useTabsCtx();
  const variant = React.useContext(VariantContext);
  const active = ctx.value === value;
  return (
    <button
      role="tab"
      type="button"
      aria-selected={active}
      data-state={active ? "active" : "inactive"}
      disabled={disabled}
      onClick={() => !disabled && ctx.setValue(value)}
      className={cn(
        "inline-flex items-center justify-center gap-1.5 whitespace-nowrap text-sm font-medium tracking-[-0.006em] transition-[color,background-color,box-shadow,border-color] duration-150",
        "disabled:pointer-events-none disabled:opacity-50",
        variant === "line"
          ? cn(
              "-mb-px h-11 border-b-2 px-0.5",
              active ? "border-leman text-foreground" : "border-transparent hover:border-border-strong hover:text-foreground",
            )
          : cn(
              "h-8 rounded-md px-3",
              active ? "segmented-active text-foreground" : "hover:bg-ink/[0.04] hover:text-foreground",
            ),
        className,
      )}
      {...props}
    >
      {children}
    </button>
  );
}

interface TabsContentProps extends React.HTMLAttributes<HTMLDivElement> {
  value: string;
}

export function TabsContent({
  value,
  className,
  children,
  ...props
}: TabsContentProps) {
  const ctx = useTabsCtx();
  if (ctx.value !== value) return null;
  return (
    <div
      role="tabpanel"
      data-state="active"
      className={cn(
        "mt-4 animate-fade-in",
        className,
      )}
      {...props}
    >
      {children}
    </div>
  );
}
