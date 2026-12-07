/* Chargé par NODE_OPTIONS en local seulement (local-supabase.mjs --env) : tout
   appel à Resend est détourné vers la base locale. Aucun e-mail ne part, et le
   code du site reste exactement celui de la production. */
if (process.env.TEST_LOCAL === "1") {
  const real = globalThis.fetch;
  globalThis.fetch = (input, init) => {
    const url = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
    if (!url.startsWith("https://api.resend.com/")) return real(input, init);
    return real(`${process.env.NEXT_PUBLIC_SUPABASE_URL}/courrier`, { method: "POST", headers: { "Content-Type": "application/json" }, body: init.body });
  };
}
