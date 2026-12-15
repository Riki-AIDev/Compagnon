// Vérifications sans navigateur : versions, syntaxe, calculs. Lancer avec « npm test ».
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url), racine = path.join(import.meta.dirname, ".."), lire = f => fs.readFileSync(path.join(racine, f), "utf8");
const js = ["ui/js", "ui/js/pages"].flatMap(d => fs.readdirSync(path.join(racine, d)).filter(f => f.endsWith(".js")).map(f => d + "/" + f));

test("le numéro de version est le même partout, avec ses notes", () => {
  const { VERSION, HISTORIQUE } = new Function(lire("ui/js/version.js") + ";return { VERSION, HISTORIQUE };")();
  assert.equal(JSON.parse(lire("src-tauri/tauri.conf.json")).version, VERSION);
  assert.equal(JSON.parse(lire("package.json")).version, VERSION);
  assert.equal(lire("src-tauri/Cargo.toml").match(/^version = "(.+?)"/m)[1], VERSION);
  assert.ok(HISTORIQUE.some(e => e[0] === VERSION), "notes de version manquantes pour " + VERSION);
});

test("chaque fichier JavaScript se lit sans erreur", () => js.forEach(f => new vm.Script(lire(f), { filename: f })));

test("chaque fichier appelé par une page existe", () => {
  fs.readdirSync(path.join(racine, "ui")).filter(f => f.endsWith(".html")).forEach(p => {
    for (const [, f] of lire("ui/" + p).matchAll(/<(?:script src|link rel="stylesheet" href)="([^"]+)"/g)) assert.ok(fs.existsSync(path.join(racine, "ui", f)), p + " → " + f);
  });
  for (const [, f] of lire("ui/css/compagnon.css").matchAll(/url\("([^"]+)"\)/g)) assert.ok(fs.existsSync(path.join(racine, "ui/css", f)), f);
});

test("salles à trous : chemins continus, aucun trou traversé", () => {
  const M = require("../ui/js/trous-moteur.js");
  M.SALLES.forEach(s => s.chemins.forEach(([nom, c]) => {
    assert.ok(!c.some(x => s.trous.includes(x)), s.id + " : trou sur « " + nom + " »");
    c.slice(1).forEach((x, i) => assert.ok(M.voisins(c[i]).some(v => v[0] === x), s.id + " : saut de " + c[i] + " à " + x));
  }));
});

test("validation en groupe : qui la reçoit, correction sans toucher à l'existant", () => {
  const c = vm.createContext({ window: { addEventListener() {} }, document: { getElementById: () => null }, setTimeout, clearTimeout, uid: () => "x", envoyer() {} });
  vm.runInContext(lire("ui/js/02-etat.js") + `
    ;var persoReference = () => etat.groupe.find(p => p.id === etat.referenceId);
    etat.groupe = [{ id: "a", niveau: 80 }, { id: "b", niveau: 50 }, { id: "c", niveau: 200, omega: 10 }, { id: "d", niveau: 80 }];
    etat.referenceId = "a"; progressionDe("d").quetes[7] = true;
    const valider = id => { noterInstantaneProgression(); progressionDe("a").quetes[id] = true; propagerProgression(); return ["a", "b", "c", "d"].filter(p => progressionDe(p).quetes[id]).join(""); };
    var auto = valider(1); etat.presents = ["a", "b"]; var choisi = valider(2); etat.presents = ["b", "c"]; var seul = valider(3);
    var n = { chemin: ["quetes", "7"], valeur: true }, deja = appliquerNouveaute(progressionDe("d"), n), neuf = appliquerNouveaute(progressionDe("b"), n);
    retirerNouveaute(progressionDe("b"), n); var retire = !progressionDe("b").quetes[7];`, c);
  assert.equal(c.auto, "acd"); assert.equal(c.choisi, "ab"); assert.equal(c.seul, "a");
  assert.equal(c.deja, false); assert.equal(c.neuf, true); assert.equal(c.retire, true);
});

test("une âme en peine : le moteur propose un coup dès le départ", () => {
  const A = require("../ui/js/ame-moteur.js"), r = A.conseiller(A.creerPlan(), A.depart(), "GSOSGSOS");
  assert.ok(r && !r.enferme && r.tours.length > 0);
});
