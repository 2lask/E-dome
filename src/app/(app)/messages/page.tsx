import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/supabase/current-user";
import { listMyThreads } from "@/lib/supabase/link-message-actions";
import { LinkInbox } from "@/components/messages/link-inbox";
import { PageHeader } from "@/components/ui/page-header";
import { StatCard } from "@/components/ui/stat-card";

export const metadata: Metadata = { title: "Messages", robots: { index: false } };

/* ── /messages — vendeurs et apporteurs ──────────────────────────────────────
   Une conversation par lien d'apporteur (migration 012). Les demandes des
   acheteurs restent dans « Demandes ». `?l=<lien>` ouvre une conversation.
   En-tête standard (DESIGN.md §5.0) et compteurs réels. */
export default async function MessagesPage({ searchParams }: { searchParams: Promise<{ l?: string }> }) {
  const user = await getCurrentUser();
  if (!user) redirect("/auth/connexion?redirect=%2Fmessages");
  const [{ ready, threads }, sp] = await Promise.all([listMyThreads(), searchParams]);
  const unread = threads.reduce((n, t) => n + t.unread, 0);
  const showStats = ready && threads.length > 0;
  return (
    <div className="mx-auto w-full max-w-6xl">
      <PageHeader
        className="mb-8"
        title="Messages"
        description="Une conversation par lien : disponibilités, visites, questions sur le bien. Les demandes des acheteurs restent dans Demandes."
      />
      {showStats && (
        <div className="mb-8 grid grid-cols-2 gap-y-4 border-y py-4 sm:py-5 md:grid-cols-4 md:divide-x">
          <StatCard bare className="pr-3 md:pr-6" label="Conversations" value={String(threads.length)} />
          <StatCard bare className="pl-3 md:px-6" label="Non lus" value={String(unread)} tone={unread > 0 ? "accent" : "default"} />
          <StatCard bare className="pr-3 md:px-6" label="Avec mes apporteurs" value={String(threads.filter((t) => t.role === "vendeur").length)} />
          <StatCard bare className="pl-3 md:pl-6" label="Avec des propriétaires" value={String(threads.filter((t) => t.role === "apporteur").length)} />
        </div>
      )}
      <LinkInbox threads={threads} ready={ready} initial={sp.l ?? null} userId={user.id} />
    </div>
  );
}
