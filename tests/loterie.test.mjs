// Objets « loterie » : relevés cohérents et calcul des chances. Lancer avec « npm test ».
import test from "node:test";
import assert from "node:assert/strict";
import { LOTERIE } from "../ui/js/donnees-loterie.js";
import { Loterie } from "../ui/js/loterie-moteur.js";

test("loterie : autant de lots que d'objets ouverts, aucun objet en double", () => {
  for (const r of Object.values(LOTERIE)) {
    const ids = r.familles.flatMap(f => f.objets.map(o => o[0]));
    assert.equal(new Set(ids).size, ids.length, r.nom);
    r.familles.forEach(f => f.objets.forEach(([id, nom, icone, n]) => assert.ok(id > 0 && nom && icone > 0 && n > 0 && n % f.lot === 0, r.nom + " : " + nom)));
    assert.equal(r.familles.reduce((s, f) => s + f.objets.reduce((t, o) => t + o[3], 0) / f.lot, 0), r.ouverts, r.nom);
  }
});
test("loterie : chances, marges et ordre", () => {
  const [a, b] = Loterie.marge(37, 216);
  assert.ok(Math.abs(a - .127) < .001 && Math.abs(b - .227) < .001);
  assert.equal(Loterie.marge(0, 10)[0], 0);
  const s = Loterie.resumer({ ouverts: 10, familles: [{ nom: "Rare", lot: 1, objets: [[1, "x", 1, 1]] }, { nom: "Fées", lot: 3, objets: [[2, "y", 1, 9], [3, "z", 1, 18]] }] });
  assert.deepEqual([s.recus, s.sortes, s.familles.map(f => f.nom), s.familles[0].chance, s.familles[0].objets[0].nom], [28, 3, ["Fées", "Rare"], .9, "z"]);
  for (const r of Object.values(LOTERIE)) assert.ok(Math.abs(Loterie.resumer(r).familles.reduce((t, f) => t + f.chance, 0) - 1) < 1e-9, r.nom);
});
