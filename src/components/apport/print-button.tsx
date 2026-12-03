"use client";

import { Printer } from "lucide-react";
import { Button } from "@/components/ui/button";

/* Ouvre la boîte d'impression du navigateur (qui propose aussi « Enregistrer
   en PDF »). Masqué à l'impression. */
export function PrintButton() {
  return (
    <Button type="button" onClick={() => window.print()} className="print:hidden">
      <Printer className="h-4 w-4" aria-hidden />
      Imprimer ou enregistrer en PDF
    </Button>
  );
}
