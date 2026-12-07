"use client";

/* Dernier filet : la mise en page elle-même a échoué. Aucune feuille de style
   ni composant du site n'est disponible ici, d'où les styles en ligne. */
export default function GlobalError({ retry }: { error: Error & { digest?: string }; retry: () => void }) {
  return (
    <html lang="fr">
      <body style={{ margin: 0, minHeight: "100vh", display: "grid", placeItems: "center", background: "#f5f6f8", color: "#15171b", fontFamily: "system-ui, sans-serif" }}>
        <title>E-Dome</title>
        <main role="alert" style={{ padding: 24, maxWidth: 420, textAlign: "center" }}>
          <h1 style={{ fontSize: 22, margin: 0 }}>Le site n&apos;a pas pu s&apos;afficher</h1>
          <p style={{ lineHeight: 1.6, color: "#3b414a" }}>Vérifiez votre connexion, puis réessayez.</p>
          <button type="button" onClick={() => retry()} style={{ minHeight: 44, padding: "0 20px", border: 0, borderRadius: 10, background: "#0d5f58", color: "#fff", font: "inherit", fontWeight: 600, cursor: "pointer" }}>Réessayer</button>
        </main>
      </body>
    </html>
  );
}
