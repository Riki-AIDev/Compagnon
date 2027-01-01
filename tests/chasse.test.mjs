// Chasse au trésor : lecture du panneau (mots relevés sur de vraies captures, panneau redessiné) et trajets de vraies chasses.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { ChasseMoteur } from "../ui/js/chasse-moteur.js";
const R = JSON.parse(fs.readFileSync(path.join(import.meta.dirname, "chasse-releves.json"), "utf8"));
const indice = t => ({ dir: t[0], nom: t.slice(2) }), xy = t => t.split(",").map(Number);

/* Panneau redessiné : fond ardoise, flèches et repères orange (blanc : indice en cours) */
export function dessiner(p) {
  const im = { l: p.l, h: p.h, px: new Uint8Array(p.l * p.h * 4) }, point = (x, y, c) => { x = Math.round(x); y = Math.round(y); if (x >= 0 && y >= 0 && x < p.l && y < p.h) im.px.set([...c, 255], 4 * (y * p.l + x)); };
  for (let y = 0; y < p.h; y++) for (let x = 0; x < p.l; x++) point(x, y, [55, 57, 80]);
  p.fleches.forEach(([x, y, l, h], i) => {
    const dir = p.attendu[i][0], long = "→←".includes(dir) ? l : h, large = "→←".includes(dir) ? h : l;
    for (let a = 0; a < long; a++) for (let b = 0; b < large; b++) {
      const tete = a >= long * .55, demi = tete ? large / 2 * (long - a) / (long - Math.ceil(long * .55)) : large * .22;
      if (Math.abs(b - (large - 1) / 2) > demi) continue;
      const [u, v] = { "→": [a, b], "←": [l - 1 - a, b], "↓": [b, a], "↑": [b, h - 1 - a] }[dir];
      point(x + u, y + v, [240, 240, 240]);
    }
    for (let a = 0; a < 9; a++) for (let b = 0; b < 12; b++) point(250 + a, y + b, p.marques[i] === "1" ? [240, 180, 50] : [240, 240, 240]);
  });
  return im;
}
const mots = p => p.mots.map(([t, x, y, w, h]) => ({ t, x, y, w, h }));

test("chasse : le panneau est lu (départ, flèches, noms sur deux lignes, indices marqués)", () => {
  for (const p of R.panneaux) {
    const r = ChasseMoteur.lire(dessiner(p), [mots(p)]);
    assert.equal(r.depart.join(), p.depart);
    assert.deepEqual(r.indices.map(i => i.dir + " " + (ChasseMoteur.estPhorreur(i.nom) ? "Phorreur méfiant" : i.nom)), p.attendu);
    assert.equal(r.indices.map(i => +i.marque).join(""), p.marques);
    assert.ok(!r.doute && r.indices.every(i => !i.doute));
  }
});
test("chasse : un nom illisible ou des départs différents sont signalés, un panneau illisible est refusé", () => {
  const p = R.panneaux[0], abime = mots(p).map(m => m.t === "nimbos" ? { ...m, t: "xqzwk" } : m), im = dessiner(p);
  assert.equal(ChasseMoteur.lire(im, [abime]).indices[0].doute, true);
  assert.equal(ChasseMoteur.lire(im, [abime, mots(p)]).indices[0].doute, false, "la meilleure lecture est gardée");
  assert.equal(ChasseMoteur.lire(im, [mots(p), mots(p).map(m => /^\[/.test(m.t) ? { ...m, t: "[-26,31]" } : m)]).doute, true);
  assert.equal(ChasseMoteur.lire(im, [[]]), null);
  assert.equal(ChasseMoteur.reconnaitre("Kama peint").nom, "Kama peint");
});
const chercher = async (x, y, d) => { const c = R.cartes[x + "," + y + "," + d]; assert.ok(c, "recherche inattendue : " + [x, y, d]); return c.map(([x, y, d, ...noms]) => ({ x, y, d, noms })); };

test("chasse : l'arrivée calculée de chaque étape est le départ de la suivante", async () => {
  for (const e of R.etapes) { const r = await ChasseMoteur.suivre(xy(e.depart), e.indices.map(indice), chercher); assert.equal(r.type + " " + r.x + "," + r.y, "ok " + e.arrivee); }
});
test("chasse : Phorreur cherché, puis position demandée seulement si elle change la suite", async () => {
  const e = R.etapes.find(e => e.indices.some(i => /Phorreur/.test(i))), l = e.indices.map(indice);
  assert.deepEqual(await ChasseMoteur.suivre(xy(e.depart), l.slice(0, 2), chercher), { type: "phorreur", depuis: [-4, -24], sur: true, dir: "↑" });
  assert.deepEqual(await ChasseMoteur.suivre(xy(e.depart), l.slice(0, 3), chercher), { type: "ok", x: -4, y: -40, d: null, depuis: null });
  const cartes = async (x, y, d) => d === 6 ? [] : x === 0 && (y === -2 || y === -5) ? [{ x: 3, y, d: 3, noms: ["Cairn"] }] : [];
  const suite = [{ dir: "↑", nom: "Phorreur fourbe" }, { dir: "→", nom: "Cairn" }];
  assert.deepEqual(await ChasseMoteur.suivre([0, 0], suite, cartes), { type: "choix", rang: 0, options: [{ phorreur: [0, -2], x: 3, y: -2 }, { phorreur: [0, -5], x: 3, y: -5 }] });
  assert.equal((await ChasseMoteur.suivre([0, 0], suite, cartes, { 0: [0, -5] })).y, -5);
  assert.deepEqual(await ChasseMoteur.suivre([0, 0], [{ dir: "→", nom: "Dolmen" }], cartes), { type: "introuvable", rang: 0, depuis: [0, 0] });
});
test("chasse : un indice absent des données est déduit des suivants (Foire du Trool, 2027-01-01)", async () => {
  const foire = { "-9,-38": ["Ballons en forme de cœur"], "-9,-37": ["Chapeau dé"], "-11,-37": ["Bombe cœur"], "-11,-33": ["Étoile en papier plié"] };
  const cartes = sac => async (x, y, d) => { const t = sac ? { ...foire, "-9,-39": ["Sucre d'orge"] } : foire, [dx, dy] = { 0: [1, 0], 2: [0, 1], 4: [-1, 0], 6: [0, -1] }[d], r = []; for (let k = 1; k <= 10; k++) { const p = [x + dx * k, y + dy * k]; if (t[p]) r.push({ x: p[0], y: p[1], d: k, noms: t[p] }); } return r; };
  const l = ["↓ Sucre d'orge", "↓ Ballons en forme de cœur", "↓ Chapeau dé", "← Bombe cœur", "↓ Étoile en papier plié"].map(indice), va = (sac, n = 5) => ChasseMoteur.suivre([-9, -40], l.slice(0, n), cartes(sac));
  assert.deepEqual(await va(true), { type: "ok", x: -11, y: -33, d: 4, depuis: [-11, -37] });
  const r = await va(false);
  assert.deepEqual([r.type, r.x, r.y, r.deduit], ["ok", -11, -33, 0]);
  assert.deepEqual(await va(false, 1), { type: "introuvable", rang: 0, depuis: [-9, -40] }, "l'indice en cours ne se déduit pas");
  assert.equal((await ChasseMoteur.suivre([-9, -40], [l[0], { dir: "→", nom: "Cairn" }], cartes(false))).type, "introuvable", "la suite ne mène nulle part");
  const dessins = JSON.parse(fs.readFileSync(path.join(import.meta.dirname, "../donnees/dessins.json"), "utf8")).indices;
  assert.deepEqual(dessins[38760], ["Sucre d'orge"], "sac de sucres d'orge de la Foire du Trool");
  assert.deepEqual(dessins[2098], ["Trace de main en sang"], "deux mains rouges ([-12,-51], et trois relevés réels)");
});
test("chasse : un indice n'est pas proposé deux fois sur la même carte dans une étape", async () => {
  const ligne = [[1, ["Cairn"]], [3, ["Cairn", "Dolmen"]], [5, ["Cairn"]]];
  const cartes = async (x, y, d) => ligne.map(([a, noms]) => ({ x: a, y: 0, d: Math.abs(a - x), noms })).filter(c => d === 0 ? c.x > x : d === 4 && c.x < x);
  const va = async (t, connus) => { const r = await ChasseMoteur.suivre([0, 0], t.map(indice), cartes, connus); return r.type === "ok" ? r.x : r.type; };
  assert.equal(await va(["→ Cairn", "→ Dolmen", "← Cairn"]), "introuvable", "la carte 1 a déjà servi pour ce Cairn");
  assert.equal(await va(["→ Cairn", "→ Cairn", "→ Cairn", "← Dolmen"]), 3, "un autre indice sur une carte déjà visitée reste possible");
  assert.equal(await va(["→ Dolmen", "← Cairn", "→ Cairn"]), 3);
  assert.equal(await va(["→ Cairn", "→ Dolmen", "→ Cairn", "← Cairn"], { 0: [3, 0], 1: [3, 0] }), 1, "carte donnée par le joueur");
});
test("départ : chiffres pris pour des lettres par l'OCR (relevés sur de vraies captures)", () => {
  const lu = { "Départ [-11,-S11": [-11, -51], "Départ [-33,-1Sl": [-33, -15], "Départ [-33,-151": [-33, -15], "Départ [-23,-381": [-23, -38], "Départ [-26,37]": [-26, 37], "Départ [S,-O1": [5, 0], "Départ [-l2,B]": [-12, 8], "Départ": null, "Départ [-999,4]": null };
  for (const t in lu) assert.deepEqual(ChasseMoteur.lireDepart(t)?.map(v => v + 0) ?? null, lu[t], t);
});
