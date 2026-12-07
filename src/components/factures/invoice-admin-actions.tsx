"use client";

import { useState } from "react";
import { useAction } from "@/lib/use-action";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { cancelInvoice, markInvoicePaid } from "@/lib/supabase/invoice-actions";

/* Pointage d'une facture par l'équipe : « Payée » (après réception sur le
   compte d'E-Dome) ou « Annuler » (motif obligatoire, gardé dans la note). */
export function InvoiceAdminActions({ id }: { id: string }) {
  const router = useRouter();
  const [pending, start] = useAction();
  const [error, setError] = useState("");
  const run = (fn: () => Promise<{ ok: boolean; error?: string }>) =>
    start(async () => {
      setError("");
      const r = await fn();
      if (!r.ok) setError(r.error ?? "Erreur.");
      else router.refresh();
    });
  return (
    <div className="flex flex-wrap items-center justify-end gap-2">
      <Button size="sm" disabled={pending} onClick={() => run(() => markInvoicePaid(id))}>Payée</Button>
      <Button
        size="sm"
        variant="outline"
        disabled={pending}
        onClick={() => {
          const note = window.prompt("Motif de l'annulation (gardé avec la facture)");
          if (note !== null) run(() => cancelInvoice(id, note));
        }}
      >
        Annuler
      </Button>
      {error && <p role="alert" className="w-full text-right text-[12px] text-danger">{error}</p>}
    </div>
  );
}
