import { getCurrentUser } from "@/lib/supabase/current-user";
import { AdminNav } from "@/components/admin/admin-nav";

/* Navigation de l'équipe, commune à toutes les pages /admin. Elle n'ouvre
   aucun droit : chaque page et chaque action revérifie `isAdmin`. */
export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const user = await getCurrentUser();
  return (
    <>
      {user?.isAdmin && <AdminNav />}
      {children}
    </>
  );
}
