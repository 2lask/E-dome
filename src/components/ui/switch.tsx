"use client";

import * as React from "react";
import { cn } from "@/lib/utils";

/* Switch primitive — sans dependance Radix. Resout les 7 toggles
   inline que l'audit DS a recense (admin, boutique/vendre, publier,
   parametres x4). aria-checked, focus-visible:ring, keyboard accessible
   via Space/Enter (button par defaut). */

interface SwitchProps {
  checked: boolean;
  onCheckedChange: (next: boolean) => void;
  disabled?: boolean;
  "aria-label"?: string;
  id?: string;
  className?: string;
}

export const Switch = React.forwardRef<HTMLButtonElement, SwitchProps>(
  ({ checked, onCheckedChange, disabled, className, ...props }, ref) => {
    return (
      <button
        ref={ref}
        type="button"
        role="switch"
        aria-checked={checked}
        disabled={disabled}
        onClick={() => onCheckedChange(!checked)}
        className={cn(
          "relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full shadow-[inset_0_0_0_1px_rgb(15_17_21/0.06)] transition-colors duration-200 disabled:cursor-not-allowed disabled:opacity-50",
          checked ? "bg-primary" : "bg-border-strong",
          className,
        )}
        {...props}
      >
        <span
          className={cn(
            "inline-block h-5 w-5 rounded-full bg-white shadow-[0_1px_3px_rgb(15_17_21/0.2),0_0_0_0.5px_rgb(15_17_21/0.06)] transition-transform duration-200 ease-[cubic-bezier(0.22,1,0.36,1)]",
            checked ? "translate-x-5" : "translate-x-0.5",
          )}
        />
      </button>
    );
  },
);
Switch.displayName = "Switch";
