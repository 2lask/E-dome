"use client";

import { Printer } from "lucide-react";
import { Button } from "@/components/ui/button";

/** Imprimer ou enregistrer en PDF (boîte de dialogue du navigateur). */
export function PrintButton() {
  return (
    <Button type="button" variant="outline" onClick={() => window.print()}>
      <Printer className="h-4 w-4" aria-hidden /> Imprimer ou enregistrer en PDF
    </Button>
  );
}
