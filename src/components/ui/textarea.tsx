import * as React from "react";
import { cn } from "@/lib/utils";

/* Textarea shadcn — meme API que Input, sans slot icon.
   Remplace les 15+ <textarea className={inputCls}> recopies. */

export type TextareaProps = React.TextareaHTMLAttributes<HTMLTextAreaElement>;

export const Textarea = React.forwardRef<HTMLTextAreaElement, TextareaProps>(
  ({ className, ...props }, ref) => {
    return (
      <textarea
        ref={ref}
        className={cn(
          "flex min-h-[96px] w-full rounded-lg border border-input bg-card px-3 py-2.5 text-[15px] leading-relaxed shadow-xs transition-[border-color,box-shadow] duration-150 md:text-sm",
          "placeholder:text-muted-foreground",
          "hover:border-foreground/45",
          "focus-visible:outline-none focus-visible:border-leman focus-visible:ring-[3px] focus-visible:ring-leman/15",
          "aria-[invalid=true]:border-destructive",
          "disabled:cursor-not-allowed disabled:opacity-50",
          className,
        )}
        {...props}
      />
    );
  },
);
Textarea.displayName = "Textarea";
