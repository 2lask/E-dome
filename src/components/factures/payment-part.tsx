import type { BillingIdentity, Invoice } from "@/lib/supabase/invoice-actions";
import { formatReference } from "@/lib/qr-bill";

/* ── Section paiement de la QR-facture (format suisse, 210 × 105 mm) ─────────
   Récépissé (62 mm) à gauche, section paiement (148 mm) à droite, séparés
   par un pointillé avec ciseaux ; titres et ordre des rubriques selon les
   « Swiss Implementation Guidelines QR-bill » : Compte / Payable à,
   Référence, Payable par, Monnaie, Montant, Point de dépôt. Police
   sans empattement, 6–11 pt, noir sur blanc. Unités en mm pour que
   l'impression A4 soit exacte. */

const amountText = (n: number) =>
  n.toFixed(2).replace(/\B(?=(\d{3})+(?!\d))/g, " ");

function Field({ title, children, size = "pay" }: { title: string; children: React.ReactNode; size?: "pay" | "rec" }) {
  return (
    <div style={{ marginBottom: size === "pay" ? "3.5mm" : "2.8mm" }}>
      <p style={{ fontSize: size === "pay" ? "8pt" : "6pt", fontWeight: 700, lineHeight: 1.3 }}>{title}</p>
      <div style={{ fontSize: size === "pay" ? "10pt" : "8pt", lineHeight: 1.3 }}>{children}</div>
    </div>
  );
}

function Creditor({ b }: { b: BillingIdentity }) {
  const c = b.creditor;
  return (
    <>
      <span className="block">{b.ibanDisplay}</span>
      <span className="block">{c.name}</span>
      {(c.street || c.buildingNumber) && <span className="block">{[c.street, c.buildingNumber].filter(Boolean).join(" ")}</span>}
      <span className="block">{c.postalCode} {c.town}</span>
    </>
  );
}

/** Cadre « Payable par » à remplir à la main (débiteur non indiqué). */
function Blank({ w, h }: { w: string; h: string }) {
  const corner = (pos: React.CSSProperties) => (
    <span style={{ position: "absolute", width: "3mm", height: "2mm", ...pos }} />
  );
  return (
    <div style={{ position: "relative", width: w, height: h, marginTop: "1mm" }} aria-label="Zone à remplir">
      {corner({ top: 0, left: 0, borderTop: "0.75pt solid #000", borderLeft: "0.75pt solid #000" })}
      {corner({ top: 0, right: 0, borderTop: "0.75pt solid #000", borderRight: "0.75pt solid #000" })}
      {corner({ bottom: 0, left: 0, borderBottom: "0.75pt solid #000", borderLeft: "0.75pt solid #000" })}
      {corner({ bottom: 0, right: 0, borderBottom: "0.75pt solid #000", borderRight: "0.75pt solid #000" })}
    </div>
  );
}

export function PaymentPart({ invoice, billing, svg }: { invoice: Invoice; billing: BillingIdentity; svg: string }) {
  const ref = formatReference(invoice.reference);
  return (
    <section
      aria-label="Section paiement de la QR-facture"
      className="qr-bill bg-white text-black"
      style={{ width: "210mm", height: "105mm", display: "flex", fontFamily: "Helvetica, Arial, sans-serif", borderTop: "0.75pt dashed #000", position: "relative" }}
    >
      <span aria-hidden style={{ position: "absolute", top: "-2.2mm", left: "4mm", fontSize: "9pt", lineHeight: 1, background: "#fff" }}>✂</span>

      {/* Récépissé */}
      <div style={{ width: "62mm", padding: "5mm", borderRight: "0.75pt dashed #000", display: "flex", flexDirection: "column" }}>
        <p style={{ fontSize: "11pt", fontWeight: 700, marginBottom: "3mm" }}>Récépissé</p>
        <Field title="Compte / Payable à" size="rec"><Creditor b={billing} /></Field>
        <Field title="Référence" size="rec">{ref}</Field>
        <Field title="Payable par (nom/adresse)" size="rec"><Blank w="52mm" h="20mm" /></Field>
        <div style={{ display: "flex", gap: "6mm", marginTop: "auto" }}>
          <Field title="Monnaie" size="rec">CHF</Field>
          <Field title="Montant" size="rec">{amountText(invoice.amountChf)}</Field>
        </div>
        <p style={{ fontSize: "6pt", fontWeight: 700, textAlign: "right" }}>Point de dépôt</p>
      </div>

      {/* Section paiement */}
      <div style={{ width: "148mm", padding: "5mm", display: "flex", gap: "5mm" }}>
        <div style={{ width: "51mm", display: "flex", flexDirection: "column" }}>
          <p style={{ fontSize: "11pt", fontWeight: 700, marginBottom: "5mm" }}>Section paiement</p>
          <div style={{ width: "46mm", height: "46mm" }} dangerouslySetInnerHTML={{ __html: svg }} />
          <div style={{ display: "flex", gap: "6mm", marginTop: "5mm" }}>
            <Field title="Monnaie">CHF</Field>
            <Field title="Montant">{amountText(invoice.amountChf)}</Field>
          </div>
        </div>
        <div style={{ flex: 1, minWidth: 0 }}>
          <Field title="Compte / Payable à"><Creditor b={billing} /></Field>
          <Field title="Référence">{ref}</Field>
          <Field title="Informations supplémentaires">Facture {invoice.number}</Field>
          <Field title="Payable par (nom/adresse)"><Blank w="65mm" h="25mm" /></Field>
        </div>
      </div>
    </section>
  );
}
