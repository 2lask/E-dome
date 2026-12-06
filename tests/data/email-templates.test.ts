import assert from "node:assert/strict";
import { test } from "node:test";

import { buildEmail, escapeHtml, type Notice, type NoticeKind } from "@/lib/email/templates";
import { EMAIL_SAMPLES } from "@/lib/email/samples";

const SITE = "https://e-dome.example/";

test("E1 · le texte d'un membre est échappé dans le HTML", () => {
  const e = buildEmail({ kind: "demande", propertyTitle: "<script>x</script>", senderName: "A&B", visit: false }, SITE);
  assert.ok(!e.html.includes("<script>x</script>"));
  assert.ok(e.html.includes("&lt;script&gt;"));
  assert.ok(e.html.includes("A&amp;B"));
  assert.equal(escapeHtml(`"'`), "&quot;&#39;");
});

test("E2 · chaque e-mail mène au bon endroit et propose de se désabonner", () => {
  const cases: [Notice, string][] = [
    [{ kind: "demande", propertyTitle: "3 pièces", senderName: "Léa", visit: true }, "/demandes"],
    [{ kind: "mise-en-relation", propertyTitle: "Villa", amountChf: 1500 }, "/demandes"],
    [{ kind: "proposition", searchTitle: "Logement à louer · Lausanne", rewardChf: 500 }, "/demandes"],
    [{ kind: "decision-relation", propertyTitle: "Villa", accepted: true, netChf: 1320 }, "/reglements"],
    [{ kind: "decision-relation", propertyTitle: "Villa", accepted: false, netChf: 1320 }, "/apporteurs"],
    [{ kind: "paiement-declare", netChf: 440 }, "/reglements"],
    [{ kind: "facture", number: "ED-2026-000001", amountChf: 1680, dueLabel: "4 janvier 2027", invoiceId: "abc" }, "/factures/abc"],
    [{ kind: "decision-proposition", searchTitle: "Logement", accepted: false, netChf: 440 }, "/recherches"],
  ];
  for (const [n, path] of cases) {
    const e = buildEmail(n, SITE);
    assert.ok(e.text.includes(`https://e-dome.example${path}`), `${n.kind} → ${path}`);
    assert.ok(e.text.includes("/parametres/notifications"));
    assert.ok(e.html.includes("/parametres/notifications"));
    assert.ok(e.subject.length <= 90, `${n.kind} : sujet trop long`);
  }
});

test("E3 · montants au format suisse, objet qui dit la décision", () => {
  const e = buildEmail({ kind: "decision-relation", propertyTitle: "Villa", accepted: true, netChf: 2640 }, SITE);
  assert.equal(e.subject, "Contact accepté · Villa");
  assert.ok(e.text.includes("2'640 CHF") && e.html.includes("2&#39;640 CHF"));
  assert.ok(buildEmail({ kind: "paiement-declare", netChf: 12320 }, SITE).subject.includes("12'320 CHF"));
  const r = buildEmail({ kind: "decision-relation", propertyTitle: "Villa", accepted: false, netChf: 2640 }, SITE);
  assert.ok(r.text.includes("Rien n'est dû"));
});

test("E4 · aucun e-mail ne contient de coordonnées (le modèle n'en reçoit pas)", () => {
  const e = buildEmail({ kind: "mise-en-relation", propertyTitle: "Villa", amountChf: 800 }, SITE);
  assert.ok(!/@|\+41|\b0\d{2} ?\d{3}/.test(e.text.replace(/https?:\/\/\S+/g, "")));
});

test("E5 · la conciergerie reçoit un résumé sans coordonnées", () => {
  const e = buildEmail({ kind: "demenagement", services: ["Nettoyage de fin de bail"], fromCity: "Neuchâtel", moveDate: "2026-12-31" }, SITE);
  assert.ok(e.text.includes("/admin/demenagement"));
  assert.ok(e.subject.includes("Neuchâtel"));
  assert.ok(!e.text.replace(/https?:\/\/\S+/g, "").includes("@"));
});

/* ── Gabarit commun, tous types ─────────────────────────────────────────── */

const ALL_KINDS: NoticeKind[] = [
  "demande", "mise-en-relation", "proposition", "decision-relation", "decision-proposition", "demenagement",
  "paiement-declare", "facture", "demande-envoyee", "message", "message-demande", "creneaux-visite", "bien-indisponible", "alerte-recherche", "annonce-retiree",
];

test("E6 · chaque type a un exemple, un objet non vide, un HTML complet et un texte", () => {
  for (const k of ALL_KINDS) assert.ok(EMAIL_SAMPLES.some((s) => s.kind === k), `exemple manquant : ${k}`);
  for (const s of EMAIL_SAMPLES) {
    const e = buildEmail(s.notice, SITE);
    assert.ok(e.subject.trim().length > 0 && e.subject.length <= 90, `${s.id} : objet`);
    assert.ok(!/[\r\n]/.test(e.subject), `${s.id} : objet sur une ligne`);
    assert.match(e.html, /^<!DOCTYPE html>/, s.id);
    assert.ok(e.html.includes('<html lang="fr"'), `${s.id} : lang`);
    assert.ok(e.html.includes('name="color-scheme"'), `${s.id} : mode sombre`);
    assert.ok(e.html.includes("mso-hide:all"), `${s.id} : pré-entête caché`);
    assert.ok(/Vous recevez cet e-mail parce qu(e |')/.test(e.html), `${s.id} : raison`);
    assert.ok(/Vous recevez cet e-mail parce qu(e |')/.test(e.text), `${s.id} : raison (texte)`);
    /* Chaque <table> est de présentation. */
    const tables = e.html.match(/<table\b[^>]*>/g) ?? [];
    assert.ok(tables.length > 0 && tables.every((t) => t.includes('role="presentation"')), `${s.id} : role`);
    assert.ok(e.text.trim().length > 40 && !/<[a-z]/i.test(e.text), `${s.id} : texte brut`);
  }
});

test("E7 · tous les liens sont absolus, sur NEXT_PUBLIC_SITE_URL", () => {
  for (const s of EMAIL_SAMPLES) {
    const e = buildEmail(s.notice, SITE);
    const hrefs = [...e.html.matchAll(/href="([^"]*)"/g)].map((m) => m[1].replace(/&amp;/g, "&"));
    assert.ok(hrefs.length >= 3, `${s.id} : liens`);
    for (const h of hrefs) assert.ok(h.startsWith("https://e-dome.example/"), `${s.id} : lien relatif ou étranger ${h}`);
    for (const u of e.text.match(/https?:\/\/\S+/g) ?? []) assert.ok(u.startsWith("https://e-dome.example/"), `${s.id} : ${u}`);
    assert.ok(!e.html.includes("//parametres") && !e.text.includes("example//"), `${s.id} : double barre`);
  }
});

test("E8 · e-mails destinés à l'apporteur : rien sur l'acheteur", () => {
  const apporteur = EMAIL_SAMPLES.filter((s) => s.toApporteur);
  assert.ok(apporteur.length >= 6);
  for (const s of apporteur) {
    const e = buildEmail(s.notice, SITE);
    for (const body of [e.text, e.html, e.subject]) {
      const noUrls = body.replace(/https?:\/\/[^\s"<]+/g, "");
      assert.ok(!/[\w.+-]+@[\w-]+\.[\w.]+/.test(noUrls), `${s.id} : adresse e-mail`);
      assert.ok(!/\+41|\b0\d{2} ?\d{3} ?\d{2} ?\d{2}\b/.test(noUrls), `${s.id} : téléphone`);
      assert.ok(!/Léa|acheteur|acheteuse/i.test(noUrls), `${s.id} : acheteur nommé`);
    }
  }
});

test("E9 · le contenu d'un message n'est jamais recopié", () => {
  for (const s of EMAIL_SAMPLES.filter((x) => x.kind === "message" || x.kind === "message-demande")) {
    assert.ok(buildEmail(s.notice, SITE).text.includes("n'est pas recopié"), s.id);
  }
});

test("E10 · injection : les titres saisis sont échappés partout (objet compris dans <title>)", () => {
  const evil = `"><img src=x onerror=alert(1)><script>alert('x')</script>`;
  const notices: Notice[] = [
    { kind: "demande", propertyTitle: evil, senderName: evil, visit: true },
    { kind: "mise-en-relation", propertyTitle: evil, amountChf: 100 },
    { kind: "proposition", searchTitle: evil, rewardChf: 100 },
    { kind: "decision-relation", propertyTitle: evil, accepted: true, netChf: 88 },
    { kind: "decision-proposition", searchTitle: evil, accepted: false, netChf: 88 },
    { kind: "message", propertyTitle: evil },
    { kind: "message-demande", propertyTitle: evil, toBuyer: true },
    { kind: "creneaux-visite", propertyTitle: evil, event: "annule", toBuyer: false },
    { kind: "bien-indisponible", propertyTitle: evil, reason: "loue", linkId: evil },
    { kind: "alerte-recherche", alertLabel: evil, titles: [evil], total: 1, query: evil },
    { kind: "demenagement", services: [evil], fromCity: evil, moveDate: evil },
  ];
  for (const n of notices) {
    const e = buildEmail(n, SITE);
    assert.ok(!e.html.includes("<script>alert"), `${n.kind} : script`);
    assert.ok(!e.html.includes("<img"), `${n.kind} : img`);
    assert.ok(e.html.includes("&quot;&gt;&lt;img"), `${n.kind} : échappé`);
    for (const h of [...e.html.matchAll(/href="([^"]*)"/g)].map((m) => m[1])) assert.ok(!/[<>"']|alert\(/.test(h), `${n.kind} : lien ${h}`);
  }
});

test("E11 · List-Unsubscribe seulement sur les alertes (non transactionnelles)", () => {
  for (const s of EMAIL_SAMPLES) {
    const e = buildEmail(s.notice, SITE);
    if (s.kind === "alerte-recherche") {
      assert.deepEqual(e.headers, { "List-Unsubscribe": "<https://e-dome.example/alertes>" });
    } else {
      assert.equal(e.headers, undefined, s.id);
    }
  }
});

test("E12 · laiton réservé aux montants, mention des fonds là où il y a de l'argent", () => {
  const ok = buildEmail({ kind: "decision-relation", propertyTitle: "Villa", accepted: true, netChf: 12320 }, SITE);
  assert.ok(ok.html.includes("#86590b") && ok.text.includes("ne détient jamais les fonds"));
  const msg = buildEmail({ kind: "message", propertyTitle: "Villa" }, SITE);
  assert.ok(!msg.html.includes("#86590b;") && !msg.text.includes("ne détient jamais les fonds"));
});
