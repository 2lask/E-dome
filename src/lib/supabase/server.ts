import { createServerClient } from "@supabase/ssr";
import { AuthError } from "@supabase/supabase-js";
import { cookies } from "next/headers";
import * as React from "react";
import { isSuspended } from "./suspension";
import { getSupabaseAnonKey, getSupabaseUrl, isSupabaseConfigured } from "./config";

/* Server client : pour Server Components, Route Handlers, Server Actions.
   Retourne null si Supabase pas configure.

   UN client par rendu de page (React.cache), et une seule vérification de la
   session : une page appelle une dizaine de lectures, chacune redemandait à
   Supabase « qui est là ? » par le réseau. Dans une action ou une route,
   React.cache ne retient rien : chaque appel garde son propre client.
   Hors de React serveur (tests), `React.cache` n'existe pas. */

const perRequest: <T>(fn: () => T) => () => T =
  (React as { cache?: <T>(fn: () => T) => () => T }).cache ?? ((fn) => fn);

export const createClient = perRequest(async function createClient() {
  if (!isSupabaseConfigured()) {
    return null;
  }

  const cookieStore = await cookies();

  const client = createServerClient(getSupabaseUrl()!, getSupabaseAnonKey()!, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        try {
          cookiesToSet.forEach(({ name, value, options }) => {
            cookieStore.set(name, value, options);
          });
        } catch {
          /* Cas des Server Components : les cookies sont read-only.
             Ignore silencieusement — le middleware s'en charge. */
        }
      },
    },
  });

  /* Un compte suspendu garde un jeton valable jusqu'à une heure : le site le
     traite tout de suite comme déconnecté. La base le refuse aussi (023). */
  const readUser = client.auth.getUser.bind(client.auth);
  const getUser: typeof readUser = async (jwt) => {
    const res = await readUser(jwt);
    return isSuspended(res.data.user) ? { data: { user: null }, error: new AuthError("Compte suspendu", 403, "user_banned") } : res;
  };
  let session: ReturnType<typeof getUser> | null = null;
  client.auth.getUser = (jwt?: string) => (jwt ? getUser(jwt) : (session ??= getUser()));
  return client;
});
