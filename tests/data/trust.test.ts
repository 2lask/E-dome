import assert from "node:assert/strict";
import { test } from "node:test";

import {
  REPORT_RATE_LIMIT, REPORT_REASONS, alertKindForStatus, apporteursToAlert, isOpenLead, isRateLimited, reportSchema, safetyTips,
  validateReport, zurichDay, type AlertLead,
} from "@/lib/trust";
import { buildEmail } from "@/lib/email/templates";

const PROP = "0b1c2d3e-4f50-4a6b-8c7d-9e0f1a2b3c4d";

/* ── Signalements ───────────────────────────────────────────────────────── */

test("T1 · un signalement valide est normalisé", () => {
  const r = validateReport({ propertyId: PROP.toUpperCase(), reason: "arnaque", details: "  On me demande la caution par virement.  ", contactEmail: " Lea@Example.CH " });
  assert.ok(r.ok);
  if (!r.ok) return;
  assert.equal(r.value.propertyId, PROP);
  assert.equal(r.value.details, "On me demande la caution par virement.");
  assert.equal(r.value.contactEmail, "lea@example.ch");
});

test("T2 · e-mail facultatif : vide → null ; mal formé → refus", () => {
  const ok = validateReport({ propertyId: PROP, reason: "deja-vendu" });
  assert.ok(ok.ok && ok.value.contactEmail === null && ok.value.details === "");
  const bad = validateReport({ propertyId: PROP, reason: "deja-vendu", contactEmail: "pas-une-adresse" });
  assert.equal(bad.ok, false);
});

test("T3 · raison obligatoire et dans la liste ; « autre » demande une précision", () => {
  assert.equal(validateReport({ propertyId: PROP, reason: "" }).ok, false);
  assert.equal(validateReport({ propertyId: PROP, reason: "spam" }).ok, false);
  assert.equal(validateReport({ propertyId: PROP, reason: "autre", details: "ok" }).ok, false);
  assert.equal(validateReport({ propertyId: PROP, reason: "autre", details: "Annonce en double" }).ok, true);
  for (const reason of REPORT_REASONS) assert.equal(reportSchema.safeParse({ propertyId: PROP, reason, details: "Détail suffisant" }).success, true);
});

test("T4 · détails limités à 1000 caractères, identifiant de bien contrôlé", () => {
  assert.equal(validateReport({ propertyId: PROP, reason: "arnaque", details: "x".repeat(1000) }).ok, true);
  assert.equal(validateReport({ propertyId: PROP, reason: "arnaque", details: "x".repeat(1001) }).ok, false);
  assert.equal(validateReport({ propertyId: "../../etc", reason: "arnaque" }).ok, false);
  assert.equal(validateReport(null).ok, false);
});

test("T5 · pot de miel rempli → refus marqué « robot »", () => {
  const r = validateReport({ propertyId: PROP, reason: "arnaque", website: "http://spam" });
  assert.equal(r.ok, false);
  assert.ok(!r.ok && r.bot === true);
});

test("T6 · anti-spam : 5 par heure glissante", () => {
  const now = Date.parse("2026-12-03T12:00:00Z");
  const recent = (n: number, minutesAgo: number) => Array.from({ length: n }, () => new Date(now - minutesAgo * 60_000).toISOString());
  assert.equal(REPORT_RATE_LIMIT, 5);
  assert.equal(isRateLimited(recent(4, 10), now), false);
  assert.equal(isRateLimited(recent(5, 10), now), true);
  /* Au-delà d'une heure, les anciens ne comptent plus. */
  assert.equal(isRateLimited([...recent(4, 10), ...recent(3, 61)], now), false);
});

/* ── Qui prévenir quand un bien est retiré ou vendu ─────────────────────── */

const SELLER = "seller";
const lead = (id: string, apporteur: string | null, status: string, created = "2026-11-01T10:00:00Z", extra: Partial<AlertLead> = {}): AlertLead => ({
  id, apporteur_id: apporteur, status, created_at: created, link_id: apporteur ? `link-${apporteur}` : null,
  commission_kind: "pourcentage", commission_amount_chf: null, commission_rate_pct: "1.5", ...extra,
});

test("A1 · seuls les leads OUVERTS d'un apporteur déclenchent une alerte", () => {
  assert.equal(isOpenLead("conclue"), false);
  assert.equal(isOpenLead("fermee"), false);
  for (const s of ["nouvelle", "en-cours", "visite", "offre"]) assert.equal(isOpenLead(s), true);
  const out = apporteursToAlert([
    lead("1", "marc", "conclue"),
    lead("2", "lea", "fermee"),
    lead("3", null, "nouvelle"),
    lead("4", "zoe", "visite"),
  ], SELLER);
  assert.deepEqual(out.map((o) => o.apporteurId), ["zoe"]);
});

test("A2 · un apporteur prévenu une seule fois, ses leads regroupés et triés", () => {
  const out = apporteursToAlert([
    lead("b", "marc", "offre", "2026-11-20T10:00:00Z"),
    lead("a", "marc", "nouvelle", "2026-11-02T10:00:00Z", { commission_kind: "fixe", commission_amount_chf: 800, commission_rate_pct: null }),
    lead("c", "marc", "conclue", "2026-11-25T10:00:00Z"),
  ], SELLER);
  assert.equal(out.length, 1);
  assert.equal(out[0].linkId, "link-marc");
  assert.deepEqual(out[0].leads.map((l) => l.created_at), ["2026-11-02T10:00:00Z", "2026-11-20T10:00:00Z"]);
  assert.deepEqual(out[0].leads[0], { created_at: "2026-11-02T10:00:00Z", status: "nouvelle", commission_kind: "fixe", commission_amount_chf: 800, commission_rate_pct: null });
  assert.equal(out[0].leads[1].commission_rate_pct, 1.5);
});

test("A3 · le vendeur n'est jamais son propre apporteur ; aucune donnée d'acheteur copiée", () => {
  const withPii = { ...lead("x", "lea", "nouvelle"), sender_email: "acheteur@example.com", sender_name: "Acheteur" } as AlertLead;
  const out = apporteursToAlert([lead("s", SELLER, "nouvelle"), withPii], SELLER);
  assert.deepEqual(out.map((o) => o.apporteurId), ["lea"]);
  assert.ok(!JSON.stringify(out).includes("acheteur@example.com"));
  assert.ok(!JSON.stringify(out).includes("Acheteur"));
  assert.deepEqual(apporteursToAlert([], SELLER), []);
});

test("A4 · l'alerte de statut : passage à « vendu » ou « loué » seulement", () => {
  assert.equal(alertKindForStatus("disponible", "vendu"), "vendu");
  assert.equal(alertKindForStatus("reserve", "loue"), "loue");
  assert.equal(alertKindForStatus("vendu", "vendu"), null);
  assert.equal(alertKindForStatus("vendu", "disponible"), null);
  assert.equal(alertKindForStatus("disponible", "reserve"), null);
  assert.equal(alertKindForStatus("disponible", undefined), null);
});

/* ── E-mail et conseils ─────────────────────────────────────────────────── */

test("A5 · e-mail « bien indisponible » : bon lien, rien sur l'acheteur, titre échappé", () => {
  const link = "11111111-2222-4333-8444-555555555555";
  const vendu = buildEmail({ kind: "bien-indisponible", propertyTitle: "Attique <b>", reason: "vendu", linkId: link }, "https://e-dome.example");
  assert.ok(vendu.text.includes(`https://e-dome.example/apporteurs/accord/${link}`));
  assert.ok(vendu.html.includes("Attique &lt;b&gt;"));
  assert.match(vendu.subject, /vendu/);
  const retire = buildEmail({ kind: "bien-indisponible", propertyTitle: "Villa", reason: "retire", linkId: null }, "https://e-dome.example");
  assert.ok(retire.text.includes("https://e-dome.example/tableau-de-bord?vue=apports"));
  /* Un identifiant de lien douteux n'entre pas dans l'URL. */
  const odd = buildEmail({ kind: "bien-indisponible", propertyTitle: "Villa", reason: "loue", linkId: "../x" }, "https://e-dome.example");
  assert.ok(!odd.text.includes("../x"));
});

test("A6 · conseils de sécurité : 3 ou 4 points, selon le type d'annonce", () => {
  for (const tx of ["vente", "location-lt", "location-ct"]) {
    const tips = safetyTips(tx);
    assert.ok(tips.length >= 3 && tips.length <= 4, tx);
    assert.ok(tips.some((t) => /Signalez/.test(t.title)), tx);
  }
  assert.ok(safetyTips("vente").some((t) => /notaire/.test(t.title)));
  assert.ok(safetyTips("location-lt").some((t) => /257e/.test(t.text)));
  assert.ok(!safetyTips("location-ct").some((t) => /257e/.test(t.text)));
  assert.equal(zurichDay("2026-12-02T23:30:00Z"), "2026-12-03");
});
