import * as React from "react";
import { ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";

/* NativeSelect (DESIGN.md §5.3) : un <select> natif à l'allure d'un champ —
   40 px (44 px sur mobile), bord de champ, focus léman, chevron gris. Le
   natif garde le clavier, le lecteur d'écran et la roue du téléphone.
   `className` s'applique au conteneur (largeur), `selectClassName` au champ. */

export const nativeSelectCls =
  "h-10 w-full appearance-none rounded-lg border border-input bg-card pl-3 pr-9 text-[15px] text-foreground shadow-xs outline-none transition-[border-color,box-shadow] duration-150 max-md:min-h-11 md:text-sm hover:border-foreground/45 focus-visible:border-leman focus-visible:ring-[3px] focus-visible:ring-leman/15 aria-[invalid=true]:border-destructive disabled:cursor-not-allowed disabled:opacity-50";

export const NativeSelect = React.forwardRef<
  HTMLSelectElement,
  React.SelectHTMLAttributes<HTMLSelectElement> & { selectClassName?: string }
>(({ className, selectClassName, children, ...props }, ref) => (
  <div className={cn("relative", className)}>
    <select ref={ref} {...props} className={cn(nativeSelectCls, selectClassName)}>
      {children}
    </select>
    <ChevronDown className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
  </div>
));
NativeSelect.displayName = "NativeSelect";
