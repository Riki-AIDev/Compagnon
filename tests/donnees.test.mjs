import fs from "node:fs";
/* Conversion des fichiers du jeu en données pour Compagnon (donnees/convertir.mjs) : les parties qui ne demandent pas les fichiers */
import test from "node:test";
import assert from "node:assert/strict";
import { conversation } from "../donnees/convertir.mjs";

test("conversation regroupée par numéros de textes voisins", () => {
  const p = { dialogMessages: [[1, 100], [2, 102], [3, 300]], dialogReplies: [[9, 101], [8, 104], [7, 290]] };
  const l = conversation(p, 2);
  assert.deepEqual(l.map(x => x.texte), [100, 101, 102, 104]);
  assert.deepEqual(l[1], { dit: false, id: 9, texte: 101 });
  assert.equal(conversation(p, 3).length, 1);
  assert.equal(conversation(p, 9).length, 0, "une réponse n'est pas une réplique");
});

test("plus aucune adresse ni mention de l'ancienne source de données", () => {
  const mot = new RegExp(["dofus", "db"].join(""), "i"), lister = d => fs.readdirSync(d, { withFileTypes: true }).flatMap(x => x.isDirectory() ? (/^(target|node_modules|img|\.wrangler)$/.test(x.name) ? [] : lister(d + "/" + x.name)) : [d + "/" + x.name]);
  const fichiers = ["ui", "src-tauri/src", "docs", "relais", "donnees"].flatMap(lister).concat("README.md", "src-tauri/tauri.conf.json").filter(f => /\.(js|mjs|css|html|rs|md|json|jsonc)$/.test(f));
  assert.ok(fichiers.length > 100);
  assert.deepEqual(fichiers.filter(f => mot.test(fs.readFileSync(f, "utf8"))), []);
});

test("lieux déduits : PNJ vu ailleurs, zone citée, voisin, et rien sans indice", async () => {
  const { lieuxDeduits } = await import("../donnees/lieux.mjs");
  const noms = { 1: "Bob Lepêcheur", 2: "Cité d'Astrub", 3: "Astrub", 4: "Lire la pancarte de Bob Lepêcheur", 5: "Chercher un indice", 6: "Fouiller la Cité d'Astrub", 7: "Port", 8: "Entrer dans la grotte", 9: "Bouftou" };
  const m = l => new Map(l.map(x => [x.id, x])), o = (id, typeId, p, mapId = 0) => ({ id, typeId, mapId, parameters: { parameter0: p } });
  const l = [o(1, 1, 50, 100), o(2, 0, 4), o(3, 0, 5), o(4, 0, 6), o(5, 0, 5, 101), o(6, 0, 8), o(7, 0, 5), o(8, 1, 50), o(9, 6, 9)];
  const r = lieuxDeduits({ T: n => ({ fr: noms[n] || "" }), C: m([{ id: 100, posX: 3, posY: -5, subAreaId: 7, nameId: 0 }, { id: 101, posX: 4, posY: -5, subAreaId: 7, nameId: 0 }]), Z: m([{ id: 7, nameId: 2, dungeonId: 0 }]),
    N: m([{ id: 50, nameId: 1 }]), M: m([{ id: 9, nameId: 9, subareas: [7] }]), donjons: [], aires: [{ id: 1, nameId: 3 }], dialogue: () => "",
    quetes: [{ id: 1, startPosition: [], stepIds: [1] }], etapes: m([{ id: 1, objectiveIds: l.map(x => x.id) }]), objectifs: m(l) });
  assert.deepEqual([...r].map(([i, x]) => [i, x.par, x.l[0].carte, x.l[0].x]), [[2, "cite", "Cité d'Astrub", 3], [3, "voisin", "Cité d'Astrub", undefined], [4, "zone", "Cité d'Astrub", undefined], [8, "pnj1", "Cité d'Astrub", 3], [9, "monstre", "Cité d'Astrub", undefined]]);
});

test("lieux déduits : un PNJ qui se déplace n'est jamais donné comme sûr", async () => {
  const { lieuxDeduits } = await import("../donnees/lieux.mjs");
  const m = l => new Map(l.map(x => [x.id, x])), o = (id, n, mapId) => ({ id, typeId: 1, mapId, parameters: { parameter0: n } }), carte = (id, x) => ({ id, posX: x, posY: 1, subAreaId: 7, nameId: 0 });
  const l = [o(1, 50, 101), o(2, 50, 0), o(3, 50, 102), o(4, 51, 101), o(5, 51, 0), o(6, 51, 101), o(7, 51, 102), o(8, 52, 0), o(9, 52, 103), o(10, 52, 103)];
  const r = lieuxDeduits({ T: n => ({ fr: { 1: "Bob", 2: "Ana", 3: "Cleo", 4: "Port" }[n] || "" }), C: m([carte(101, 1), carte(102, 2), carte(103, 3)]), Z: m([{ id: 7, nameId: 4, dungeonId: 0 }]), N: m([{ id: 50, nameId: 1 }, { id: 51, nameId: 2 }, { id: 52, nameId: 3 }]), M: new Map(), donjons: [], aires: [], dialogue: () => "",
    quetes: [[1, 2, 3, 4, 5, 6, 7, 8], [9], [10]].map((ids, i) => ({ id: i + 1, startPosition: [], stepIds: [i + 1] })), etapes: m([[1, 2, 3, 4, 5, 6, 7, 8], [9], [10]].map((ids, i) => ({ id: i + 1, objectiveIds: ids }))), objectifs: m(l) });
  assert.deepEqual([...r].map(([i, x]) => [i, x.par, x.l.map(p => p.x)]), [[2, "bouge", [1, 2]], [5, "quete", [1]], [8, "pnj", [3]]]);
});

test("passages bloqués : ni liaison ni cases de sortie ; contradiction ou carte inconnue laissées ouvertes", async () => {
  const { passagesBloques } = await import("../donnees/convertir.mjs");
  const C = new Map([[1, 0], [2, 1], [3, 2], [4, 3], [5, 4], [6, 5]].map(([id, x]) => [id, { id, posX: x, posY: 0, worldMap: 1 }]));
  const jeu = { cartes: [[1, 0], [2, 1], [3, 4], [4, 0], [5, 0], [6, 0]].map(([id, s]) => ({ id, s })) };      // 2|3 : cases ouvertes des deux côtés
  const graphe = { nodes: [1, 2, 3, 4, 5].map(i => ({ id: i * 10, "map-id": i })), edges: [{ from: 30, to: 40, transitions: [] }, { from: 40, to: 30, transitions: [] }, { from: 40, to: 50, transitions: [] }] };
  assert.deepEqual(passagesBloques(jeu, C, graphe), [{ id: 1, bloque: ["0,0|1,0", "4,0>3,0"] }]);
});

test("paroles d'un personnage : répliques puis réponses, rien pour un bavard ; compléments bien formés", async () => {
  const { parolesDe } = await import("../donnees/convertir.mjs"), { COMPLEMENTS } = await import("../donnees/complements.mjs");
  const p = { dialogMessages: [[12, 501], [11, 500]], dialogReplies: [[91, 498], [90, 499]] };
  assert.deepEqual(parolesDe(p).map(x => [x.dit, x.id]), [[true, 11], [true, 12], [false, 91], [false, 90]]);
  assert.deepEqual(parolesDe(p, 3), []);
  Object.entries(COMPLEMENTS).forEach(([i, x]) => {
    assert.ok(Number(i) > 0 && ["guide", "suppose"].includes(x.par) && x.carte > 0, i);
    if (x.objet) assert.ok(x.objet.id > 0 && x.objet.carte > 0, i);
  });
});
