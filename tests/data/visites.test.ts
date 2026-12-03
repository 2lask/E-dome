import assert from "node:assert/strict";
import { test } from "node:test";

import {
  buildIcs, checkNewSlots, formatSlotRangeZurich, formatSlotZurich, icsEscape, statusAfterVisitAccepted, zurichLocalToIso,
} from "@/lib/visites";
import { buildEmail } from "@/lib/email/templates";

const NOW = new Date("2026-12-03T10:00:00Z");

test("VS1 · créneau affiché en heure de Zurich, format suisse", () => {
  /* Hiver : UTC+1. 13 h 30 UTC = 14 h 30 à Zurich. */
  assert.equal(formatSlotZurich("2026-12-08T13:30:00Z", NOW), "mardi 8 décembre, 14 h 30");
  /* Été : UTC+2. 07 h 00 UTC = 9 h 00 à Zurich, autre année affichée. */
  assert.equal(formatSlotZurich("2027-07-06T07:00:00Z", NOW), "mardi 6 juillet 2027, 9 h 00");
  /* Minuit passé en UTC mais pas à Zurich : le jour suit Zurich. */
  assert.equal(formatSlotZurich("2026-12-09T23:15:00Z", NOW), "jeudi 10 décembre, 0 h 15");
  assert.equal(formatSlotRangeZurich("2026-12-08T13:30:00Z", 45, NOW), "mardi 8 décembre, 14 h 30 – 15 h 15");
});

test("VS2 · saisie en heure de Zurich → instant UTC, quel que soit le fuseau du serveur", () => {
  assert.equal(zurichLocalToIso("2026-12-09", "14:30"), "2026-12-09T13:30:00.000Z");
  assert.equal(zurichLocalToIso("2027-07-06", "09:00"), "2027-07-06T07:00:00.000Z");
  /* Jour du passage à l'heure d'été (29 mars 2026, 2 h → 3 h). */
  assert.equal(zurichLocalToIso("2026-03-29", "12:00"), "2026-03-29T10:00:00.000Z");
  assert.equal(zurichLocalToIso("2026-02-31", "10:00"), null);
  assert.equal(zurichLocalToIso("2026-12-09", "25:00"), null);
  assert.equal(zurichLocalToIso("09.12.2026", "14:30"), null);
});

test("VS3 · règle des 3 créneaux futurs au plus", () => {
  const future = (h: number) => new Date(NOW.getTime() + h * 3600000).toISOString();
  const p = (h: number, d = 30) => ({ startsAt: future(h), durationMin: d });
  assert.deepEqual(checkNewSlots([], [p(24), p(48), p(72)], NOW), { ok: true });
  assert.equal(checkNewSlots([], [p(24), p(48), p(72), p(96)], NOW).ok, false);
  /* Deux déjà en attente : un seul de plus. */
  const two = [{ status: "propose" as const, startsAt: future(5) }, { status: "propose" as const, startsAt: future(6) }];
  assert.deepEqual(checkNewSlots(two, [p(24)], NOW), { ok: true });
  const r = checkNewSlots(two, [p(24), p(48)], NOW);
  assert.equal(r.ok, false);
  assert.match(!r.ok ? r.error : "", /encore en proposer 1/);
  /* Les créneaux passés, annulés, déclinés ou acceptés ne comptent pas. */
  const old = [
    { status: "propose" as const, startsAt: future(-2) },
    { status: "annule" as const, startsAt: future(10) },
    { status: "decline" as const, startsAt: future(11) },
    { status: "accepte" as const, startsAt: future(12) },
  ];
  assert.deepEqual(checkNewSlots(old, [p(24), p(48), p(72)], NOW), { ok: true });
  /* Passé, durée hors liste, doublon, liste vide. */
  assert.equal(checkNewSlots([], [p(-1)], NOW).ok, false);
  assert.equal(checkNewSlots([], [p(24, 20)], NOW).ok, false);
  assert.equal(checkNewSlots([], [p(24), p(24)], NOW).ok, false);
  assert.equal(checkNewSlots([], [], NOW).ok, false);
});

test("VS4 · créneau accepté : étape « visite » sans écraser une étape plus avancée", () => {
  assert.equal(statusAfterVisitAccepted("nouvelle"), "visite");
  assert.equal(statusAfterVisitAccepted("en-cours"), "visite");
  assert.equal(statusAfterVisitAccepted("visite"), "visite");
  assert.equal(statusAfterVisitAccepted("offre"), "offre");
  assert.equal(statusAfterVisitAccepted("conclue"), "conclue");
  assert.equal(statusAfterVisitAccepted("fermee"), "fermee");
});

test("VS5 · fichier .ics : structure, heures UTC, échappement, lignes pliées", () => {
  const ics = buildIcs({
    uid: "abc-123",
    startsAt: "2026-12-08T13:30:00.000Z",
    durationMin: 45,
    summary: "Visite : Attique, 5,5 pièces; vue lac",
    location: "Neuchâtel",
    description: "Visite convenue sur E-Dome.\nÀ bientôt",
    url: "https://e-dome.example/mes-demandes",
    now: new Date("2026-12-03T10:00:00Z"),
  });
  assert.ok(ics.startsWith("BEGIN:VCALENDAR\r\nVERSION:2.0\r\n"));
  assert.ok(ics.endsWith("END:VCALENDAR\r\n"));
  assert.ok(ics.includes("\r\nDTSTART:20261208T133000Z\r\n"));
  assert.ok(ics.includes("\r\nDTEND:20261208T141500Z\r\n"));
  assert.ok(ics.includes("\r\nDTSTAMP:20261203T100000Z\r\n"));
  assert.ok(ics.includes("\r\nUID:abc-123@e-dome\r\n"));
  assert.ok(ics.includes("SUMMARY:Visite : Attique\\, 5\\,5 pièces\\; vue lac"));
  assert.ok(ics.includes("DESCRIPTION:Visite convenue sur E-Dome.\\nÀ bientôt"));
  assert.equal(icsEscape("a\\b"), "a\\\\b");
  /* Aucune ligne de plus de 75 octets. */
  const long = buildIcs({ uid: "x", startsAt: "2026-12-08T13:30:00Z", durationMin: 30, summary: "Visite : " + "é".repeat(120) });
  for (const line of long.split("\r\n")) assert.ok(new TextEncoder().encode(line).length <= 75, line);
  assert.ok(long.includes("\r\n "));
});

test("VS6 · e-mails d'échange : lien vers la bonne page, aucun contenu recopié", () => {
  const SITE = "https://e-dome.example";
  const toSeller = buildEmail({ kind: "message-demande", propertyTitle: "Villa", toBuyer: false }, SITE);
  assert.ok(toSeller.text.includes(`${SITE}/demandes`));
  const toBuyer = buildEmail({ kind: "message-demande", propertyTitle: "Villa", toBuyer: true }, SITE);
  assert.ok(toBuyer.text.includes(`${SITE}/mes-demandes`));
  const slots = buildEmail({ kind: "creneaux-visite", propertyTitle: "Villa", event: "propose", toBuyer: true }, SITE);
  assert.ok(slots.text.includes(`${SITE}/mes-demandes`));
  const acc = buildEmail({ kind: "creneaux-visite", propertyTitle: "Villa", event: "accepte", toBuyer: false }, SITE);
  assert.ok(acc.text.includes(`${SITE}/demandes`));
  assert.ok(acc.subject.length <= 90);
});
