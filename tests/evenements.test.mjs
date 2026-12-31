// Événements du jeu : proposés seulement pendant une ouverture connue.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { EVENEMENTS, EVENEMENTS_DATES, Evenements as E } from "../ui/js/donnees-evenements.js";
const t = s => new Date(s).getTime(), ouvert = (id, quand, choix) => E.etat(id, EVENEMENTS_DATES, choix, t(quand)).ouvert;

test("les dates livrées sont celles du fichier en ligne, et toutes lisibles", () => {
  const f = JSON.parse(fs.readFileSync(new URL("../donnees/evenements.json", import.meta.url), "utf8"));
  assert.deepEqual(E.lire(f), EVENEMENTS_DATES);
  assert.deepEqual([...new Set(EVENEMENTS_DATES.map(d => d.id))].sort(), Object.keys(EVENEMENTS).sort());
});
test("ouvert pendant, fermé avant et après", () => {
  assert.equal(ouvert("nowel", "2026-12-30T20:00"), true);
  assert.equal(ouvert("nowel", "2027-01-06T10:00"), false);
  assert.equal(ouvert("halouine", "2026-12-30T20:00"), false);
  assert.equal(ouvert("halouine", "2026-11-12T08:59"), true);
});
test("sans date exacte, la saison décide, tous les ans", () => {
  for (const an of [2027, 2028, 2031]) for (const [id, dedans, dehors] of [["vulkania", "07-15", "06-20"], ["pwak", "04-10", "05-10"], ["halouine", "11-02", "11-20"], ["nowel", "12-20", "11-25"], ["nowel", "01-03", "01-15"]]) {
    if (an === 2027 && dedans === "01-03") continue;                        // édition 2026-2027 : dates exactes
    assert.equal(ouvert(id, an + "-" + dedans + "T12:00"), true, id + an); assert.equal(ouvert(id, an + "-" + dehors + "T12:00"), false, id + an);
  }
});
test("des dates exactes remplacent la saison de la même édition", () => {
  const l = [{ id: "pwak", du: "2027-03-23T09:00", au: "2027-04-13T09:00", source: "" }], o = q => E.etat("pwak", l, null, t(q));
  assert.equal(o("2027-03-25T12:00").ouvert, true); assert.equal(o("2027-04-20T12:00").ouvert, false); assert.equal(o("2028-04-20T12:00").ouvert, true);
});
test("le choix du joueur passe devant, puis expire", () => {
  assert.equal(ouvert("vulkania", "2027-06-15T12:00", { ouvert: true, jusqu: "2027-07-01" }), true);
  assert.equal(ouvert("vulkania", "2027-09-15T12:00", { ouvert: true, jusqu: "2027-08-01" }), false);
  assert.equal(ouvert("nowel", "2026-12-30T12:00", { ouvert: false, jusqu: "2027-01-20" }), false);
});
test("un fichier abîmé ou étranger est ignoré", () => {
  for (const v of [null, {}, { dates: [] }, { dates: [{ id: "autre", du: "2026-01-01T09:00", au: "2026-02-01T09:00" }] }, { dates: [{ id: "nowel", du: "demain", au: "2027" }] }]) assert.equal(E.lire(v), null);
});
