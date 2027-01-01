// Calculs d'équipement et recherche de stuff, sans navigateur, sur de petites données inventées.
import test from "node:test";
import assert from "node:assert/strict";
import { Equipement as E } from "../ui/js/equipement-moteur.js";
import { RechercheEquipement as R } from "../ui/js/recherche-equipement-moteur.js";

const effets = {}; for (let c = 1; c < 130; c++) effets[c] = { d: "", c, op: "+", w: 1 }; effets[900] = { d: "", c: 23, op: "-", w: 1 };
const objet = (t, e, plus = {}) => ({ n: "o", t, l: 50, img: "", s: 0, c: "", e: e.map(([c, v, a]) => [c, v, a || 0, c, 0]), ...plus });
const stuff = plus => ({ niveau: 200, jet: "max", base: {}, parcho: {}, classe: "cra", objets: {}, ...plus });
const cherche = (b, d, o = {}) => R.chercher({ b: { effets, panos: {}, ...b }, s: stuff(), elements: [10], but: "degats", mini: {}, ...d }, { departs: 3, essais: 3000, ...o });

test("équipement : points de caractéristiques", () => {
  assert.deepEqual([100, 101, 200, 300, 301].map(n => E.coutTotal(10, n, "cra")), [100, 102, 300, 600, 604]);
  assert.deepEqual([E.coutTotal(10, 5, "sacrieur"), E.coutTotal(11, 9, "sacrieur"), E.coutTotal(12, 7, "cra"), E.valeurPourPoints(10, 995, "cra")], [15, 5, 21, 398]);
  assert.equal(E.pointsRestants(stuff({ base: { 10: 398 } })), 3);
});
test("équipement : jets, malus, dégâts d'arme écartés, panoplie sans doublon", () => {
  const b = { effets, objets: { 1: { ...objet(16, [[11, 10, 20]], { s: 9 }), e: [[11, 10, 20, 11, 0], [900, 1, 0, 23, 0], [88, 50, 0, 88, 2]] }, 2: objet(17, [], { s: 9 }) }, panos: { 9: { n: "P", b: [[], [[1, 1, 0, 1, 0]]] } } };
  const t = (jet, objets) => E.deriver(E.avecObjets(b, stuff({ jet }), objets), 200);
  assert.deepEqual(["max", "moy", "min"].map(j => t(j, { chapeau: 1 })[11]), [20, 15, 10]);
  assert.deepEqual([t("max", { chapeau: 1 })[23], t("max", { chapeau: 1 })[88], t("max", { chapeau: 1, cape: 2 })[1], t("max", { anneau1: 2, anneau2: 2 })[1]], [2, undefined, 8, 7]);
  assert.equal(t("max", { chapeau: 1 }).pv, 1070); assert.equal(E.bonusPanoplie(b, { chapeau: 1, cape: 2 }), 1);
});
test("équipement : conditions vraies, fausses ou inconnues", () => {
  const ok = (c, t, bonus) => E.evaluer(E.analyserCritere(c), stuff({ parcho: { 10: 100 } }), t || {}, bonus).ok;
  assert.deepEqual([ok(""), ok("PL>199"), ok("CS>299&(CI>299|CC>299)", { 10: 300, 13: 300 }), ok("CP<12", { 1: 12 }), ok("Cs>99"), ok("PJ>2,10"), ok("PJ>2,10|PL>10"), ok("PJ>2,10&PL<10"), ok("pk<2", {}, 1), ok("pk<2", {}, 2), ok("pk<2")],
    [true, true, true, false, true, null, true, false, true, false, null]);
});

test("recherche : même résultat qu'en essayant toutes les combinaisons", async () => {
  // 5 emplacements de 5 objets, avec une panoplie et des conditions : 6^5 équipements possibles
  let g = 7; const al = n => (g = g * 48271 % 2147483647) % n, types = [16, 17, 1, 10, 11], objets = {}; let id = 0;
  types.forEach((t, i) => { for (let k = 0; k < 5; k++) objets[++id] = objet(t, [[10, al(90)], [11, al(300)], [88, al(25)], ...(al(4) ? [] : [[1, 1]])], { s: k === 0 ? 9 : 0, c: k === 1 ? "CS>" + (480 + 10 * i) : k === 2 && i < 2 ? "CP<8" : "" }); });
  const panos = { 9: { n: "P", b: [[], [[10, 20, 0, 10, 0]], [[10, 60, 0, 10, 0]], [[10, 90, 0, 10, 0]], [[10, 100, 0, 10, 0], [1, 1, 0, 1, 0]]] } }, slots = ["chapeau", "cape", "amulette", "ceinture", "bottes"];
  const s = stuff({ base: { 10: 300 } }), [trouve] = await cherche({ objets, panos }, { s, mini: { 1: 9 } });
  let top = -Infinity;      // la note de chaque combinaison vient d'une recherche où tout est imposé
  for (let n = 0; n < 6 ** 5; n++) {
    const fixes = {}; let r = n; slots.forEach((e, i) => { const k = r % 6; r = Math.floor(r / 6); if (k) fixes[e] = 5 * i + k; });
    const [x] = await cherche({ objets: Object.fromEntries(Object.values(fixes).map(k => [k, objets[k]])), panos }, { s, mini: { 1: 9 }, fixes }, { departs: 0 });
    if (!x.refus.length) top = Math.max(top, x.note);
  }
  assert.equal(trouve.refus.length, 0); assert.ok(Math.abs(trouve.note - top) < 1e-9, trouve.note + " au lieu de " + top);
});
test("recherche : règles du jeu respectées", async () => {
  const fort = [[10, 400]], objets = {
    1: objet(23, fort), 2: objet(217, fort), 3: objet(217, fort), 4: objet(9, fort, { s: 9 }), 5: objet(6, [[10, 900]], { a: { pa: 4, deux: true } }), 6: objet(82, [[10, 100]]), 7: objet(6, [[10, 50]], { a: { pa: 4, deux: false } }),
    8: objet(16, [[10, 999]], { l: 201 }), 9: objet(16, [[10, 999]], { c: "PL<100" }), 10: objet(16, [[10, 800]], { c: "PJ>2,10" }), 11: objet(16, [[10, 10]]), 12: objet(17, [[1, 5]], { c: "CP<12" }), 13: objet(17, [[1, 4]], { c: "CP<12" }) };
  const [r] = await cherche({ objets }, {}), l = Object.values(r.objets);
  assert.equal(l.filter(x => x === 1).length, 1); assert.equal(l.filter(x => x === 2 || x === 3).length, 1); assert.equal(l.filter(x => x === 4).length, 1);
  assert.deepEqual([r.objets.arme, r.objets.bouclier, r.objets.chapeau, r.objets.cape, r.totaux[1]], [5, undefined, 11, 13, 11]);
  const [v] = await cherche({ objets }, { verifier: true, exclus: [5] });
  assert.deepEqual([v.objets.chapeau, v.douteux, v.objets.arme, v.objets.bouclier], [10, ["chapeau"], 7, 6]);
});
test("recherche : trophée limité en bonus de panoplie, minimums, objets gardés, sens de la priorité", async () => {
  const objets = { 1: objet(16, [[10, 20]], { s: 9 }), 2: objet(17, [[10, 20]], { s: 9 }), 3: objet(1, [[10, 20]], { s: 9 }), 4: objet(151, [[10, 300]], { c: "pk<2" }), 5: objet(11, [[11, 900]]), 6: objet(11, [[10, 100]]), 7: objet(11, [[23, 1]]) };
  const panos = { 9: { n: "P", b: [[], [[10, 30, 0, 10, 0]], [[10, 60, 0, 10, 0]]] } }, b = { objets, panos }, un = async d => (await cherche(b, d))[0];
  const r = await un({}); assert.equal(r.objets.dofus1 || Object.values(r.objets).find(x => x === 4), 4); assert.equal(E.bonusPanoplie({ objets, panos }, r.objets), 1); assert.equal(r.refus.length, 0);
  assert.deepEqual([(await un({})).objets.bottes, (await un({ but: "resistance" })).objets.bottes, (await un({ mini: { 23: 4 } })).objets.bottes, (await un({ fixes: { bottes: 5 } })).objets.bottes], [6, 5, 7, 5]);
  assert.deepEqual((await un({ mini: { 23: 6 } })).manques, [{ c: 23, voulu: 6, obtenu: 4 }]);
  assert.equal((await un({ plus: { 23: 1 }, mini: { 23: 4 } })).objets.bottes === 7, false);      // l'exo prévu suffit
});
test("recherche : reproductible, arrêtable, et points répartis sans dépasser", async () => {
  const objets = Object.fromEntries(Array.from({ length: 60 }, (_, i) => [i + 1, objet([16, 17, 1, 9, 10, 11][i % 6], [[10, i * 7 % 50], [11, i * 13 % 90]])]));
  const [a, b] = [await cherche({ objets }, {}), await cherche({ objets }, {})]; assert.deepEqual(a.map(x => x.objets), b.map(x => x.objets));
  let n = 0; assert.equal(await cherche({ objets }, {}, { essais: 1e7, progres: () => ++n < 2 }), null);
  assert.deepEqual((await cherche({ objets: {} }, {})).map(x => x.objets), [{}]);
  for (const [e, but] of [[[10], "degats"], [[10, 13], "equilibre"], [[10], "resistance"]]) { const s = stuff({ base: { 12: 50 } }), base = R.repartir(s, e, but), reste = E.pointsRestants({ ...s, base }); assert.ok(reste >= 0 && reste < 8, String(reste)); assert.equal(base[12], 50); }
});
