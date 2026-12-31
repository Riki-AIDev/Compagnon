/* Conditions pour lancer une quête (ui/js/conditions-moteur.js), sur de vraies conditions du jeu */
import test from "node:test";
import assert from "node:assert/strict";
import { ConditionsQuete } from "../ui/js/conditions-moteur.js";

const ctx = (x = {}) => ({ niveau: 200, align: 0, camp: 0, breed: 9, faites: {}, commencee: () => false, etape: () => 0, quete: id => "Q" + id, classe: n => "C" + n, succes: id => ({ nom: "S" + id, fait: false }), objet: () => ({ nom: "Truc", eu: null }), ...x });
const lire = (c, x) => ConditionsQuete.lire(c, ctx(x));
test("conditions : niveau, classe, alignement, succès", () => {
  assert.deepEqual(lire(""), { ok: true, camp: true, avant: [], verifier: [], manque: [] });
  assert.deepEqual(lire("PL>49", { niveau: 49 }).manque, ["niveau 50"]); assert.ok(lire("PL>49", { niveau: 50 }).ok);
  assert.ok(!lire("Qf=1&PG=8").ok); assert.ok(lire("PG=9").ok); assert.ok(lire("PG=8", { breed: 0 }).ok, "classe inconnue : on ne bloque pas");
  assert.equal(lire("(Ps=1|Ps=2)&Pa>0").camp, false); assert.ok(lire("(Ps=1|Ps=2)&Pa>0", { camp: 2, align: 1 }).ok); assert.ok(!lire("PL>49&Ps!1&Ps!2", { camp: 1 }).ok);
  const s = lire("OA=586&Sc=830&PL>109"); assert.ok(!s.ok); assert.match(s.manque[0], /S586/); assert.ok(lire("OA=586", { succes: () => ({ nom: "", fait: true }) }).ok);
  assert.deepEqual(lire("OA=5", { succes: () => null }).verifier.length, 1);
});
test("conditions : quêtes avant, au choix, commencées, impossibles", () => {
  assert.deepEqual(lire("Qf=5&QF>6,0").avant, [[5], [6]]); assert.deepEqual(lire("Qa=5", { commencee: id => id === 5 }).avant, []);
  assert.deepEqual(lire("(Qf=5|(Qa=5&Qo>9))").avant, [[5, 5]]); assert.deepEqual(lire("Qf=7|Qf=8").avant, [[7, 8]]); assert.deepEqual(lire("Qf=7|Qf=8", { faites: { 8: true } }).avant, []);
  assert.ok(!lire("Qf!3", { faites: { 3: true } }).ok); assert.ok(lire("Qa!3&Qc!4&PZ=1&BT=1&Sc=702&Pm=12").ok);
  // une seule possibilité par classe : la bonne quête d'avant
  const c = "(Qf=1677&PG=17&Pm=1)|(Qf=1615&PG=9&Pm=2)|(Qf=938&PG=15&Pm=3)"; assert.deepEqual(lire(c).avant, [[1615]]); assert.ok(!lire(c, { breed: 4 }).ok);
});
test("conditions : ce qui se demande au joueur", () => {
  assert.match(lire("PO>11540,9").verifier[0], /10 × « Truc »/); assert.deepEqual(lire("PO=5", { objet: () => ({ nom: "D", eu: true }) }).verifier, []); assert.ok(!lire("PO=5", { objet: () => ({ nom: "D", eu: false }) }).ok);
  assert.match(lire("PO=26207", { objet: () => ({ nom: "Quête 2434 objet 001", eu: null }) }).verifier[0], /au cours d'une autre quête/);
  assert.match(lire("PJ>41,169").verifier[0], /Chasseur au niveau 170/); assert.match(lire("PJ>a,199").verifier[0], /un métier au niveau 200/);
  assert.match(lire("PL>179&Qf=1&(WE=228|WE=252)&(DD>7,31746|PO!31746)").verifier[0], /Osavane : Naissance$/);
  assert.equal(lire("BT=1&(PO=12401|Sc=811)").verifier.length, 0, "une possibilité libre suffit"); assert.equal(lire("PO=1|PO=2").verifier.length, 1); assert.equal(lire("(PO!11267|DD>6,11267)").verifier.length, 0);
});
