"use client";

import { useState } from "react";
import { useAction } from "@/lib/use-action";
import { Switch } from "@/components/ui/switch";
import { setEmailNotifications } from "@/lib/supabase/notification-actions";
import { cn } from "@/lib/utils";

/* Interrupteur des e-mails de notification (enregistré immédiatement). */
export function EmailToggle({ initial, id }: { initial: boolean; id?: string }) {
  const [on, setOn] = useState(initial);
  const [error, setError] = useState(false);
  const [isPending, startTransition] = useAction();

  const toggle = () => {
    const next = !on;
    setOn(next);
    setError(false);
    startTransition(async () => {
      const res = await setEmailNotifications(next).catch(() => ({ ok: false }));
      if (!res.ok) { setOn(!next); setError(true); }
    });
  };

  return (
    <div className="flex flex-col items-end">
      <Switch
        id={id}
        checked={on}
        onCheckedChange={toggle}
        disabled={isPending}
        aria-label="Recevoir les e-mails de notification"
        /* Bord AA (3:1) quand l'interrupteur est éteint. */
        className={cn(!on && "bg-input")}
      />
      {error && <p role="alert" className="mt-1.5 text-[12px] text-danger">Non enregistré. Réessayez.</p>}
    </div>
  );
}
