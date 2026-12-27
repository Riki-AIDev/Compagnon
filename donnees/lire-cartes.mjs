/* Lit les cartes du jeu installé (lecture seule) et garde ce qui sert à Compagnon : voisines, éléments récoltables, décors dans le cadre de jeu.
   node donnees/lire-cartes.mjs <dossier « Content » du jeu> <fichier de sortie>   (30 s environ, quatre fils) */
import fs from "node:fs";
import path from "node:path";
import { Worker, isMainThread, parentPort, workerData } from "node:worker_threads";
import { paquet, serie, objet } from "./unity.mjs";

/* cadre de jeu : au-delà, le décor des marges ne compte pas (mesuré sur 630 décors et 3 500 récoltes déjà connus) */
const DANS = (x, y) => x >= -620 && x <= 565 && y >= -380 && y <= 480, RECOLTABLE = (x, y) => x >= -640 && x <= 600 && y >= -360 && y <= 500;

/* côtés (1 est, 2 sud, 4 ouest, 8 nord) où une case praticable permet de quitter la carte ; numérotation du jeu : 28 cases par rangée double */
function sorties(cases) {
  let s = 0;
  cases.forEach((x, i) => {
    const m = Number(x.mapChangeData), col = i % 28;
    if (!Number(x.mov) || !m) return;
    if (m & 1 || (m & 130 && (col === 27 || col === 13))) s |= 1;
    if (m & 4 || (m & 10 && i >= 532)) s |= 2;
    if (m & 16 || (m & 40 && (col === 0 || col === 14))) s |= 4;
    if (m & 64 || (m & 160 && i < 28)) s |= 8;
  });
  return s;
}

function fichier(chemin) {
  const s = serie(paquet(chemin).fichiers[0].d), r = [];
  for (const o of s.objs) {
    if (o.type.cls !== 114) continue;
    const c = objet(o, s.refs), recoltes = [], decors = new Set();
    for (const { type, data: d } of c.references.RefIds) {
      if (type.class === "ClientInteractiveMapAnimatedElement") { if (RECOLTABLE(d.position.x, d.position.y)) recoltes.push(d.gfxId); }
      else if (type.class === "ClientMapElement" && DANS(d.position.x, d.position.y)) decors.add(d.gfxId);
    }
    r.push({ id: c.id, v: [c.rightNeighbourId, c.bottomNeighbourId, c.leftNeighbourId, c.topNeighbourId], r: recoltes, d: [...decors], s: sorties(c.cellsData) });
  }
  return r;
}
/* Tables de données du jeu que dofusdude ne publie pas (repères de la carte, noms des mondes) */
export function donnee(contenu, nom) {
  const s = serie(paquet(path.join(contenu, "Data", `data_assets_${nom}dataroot.asset.bundle`)).fichiers[0].d);
  return objet(s.objs.find(o => o.type.cls === 114), s.refs).references.RefIds.map(r => r.data).filter(Boolean);
}

if (!isMainThread) {
  workerData.forEach(f => parentPort.postMessage(fichier(f)));
} else if (process.argv[1] && import.meta.url.endsWith(path.basename(process.argv[1]))) {
  const [, , contenu, sortie] = process.argv, dossier = path.join(contenu, "Map", "Data");
  const l = fs.readdirSync(dossier).filter(f => /^mapdata.*\.bundle$/.test(f)).map(f => path.join(dossier, f)).sort((a, b) => fs.statSync(b).size - fs.statSync(a).size);
  const cartes = [];
  await Promise.all([0, 1, 2, 3].map(k => new Promise((ok, ko) => {
    const w = new Worker(new URL(import.meta.url), { workerData: l.filter((_, i) => i % 4 === k), resourceLimits: { maxOldGenerationSizeMb: 3000 } });
    w.on("message", m => cartes.push(...m)); w.on("error", ko); w.on("exit", ok);
  })));
  cartes.sort((a, b) => a.id - b.id);
  const reperes = donnee(contenu, "hints").filter(h => h.gfx === 410 && h.categoryId === 9).map(h => ({ id: h.id, mapId: h.mapId, x: h.x, y: h.y, worldMapId: h.worldMapId, subareaId: h.subareaId }));
  const mondes = donnee(contenu, "worldmaps").map(m => ({ id: m.id, nameId: m.nameId }));
  const chasses = donnee(contenu, "legendarytreasurehunts").map(x => ({ id: x.id, mapItemId: x.mapItemId }));
  if (cartes.length < 10000 || !reperes.length || !mondes.length) throw new Error("Lecture incomplète : " + [cartes.length, reperes.length, mondes.length]);
  fs.writeFileSync(sortie, JSON.stringify({ cartes, zaaps: reperes, mondes, chasses }));
  console.log(cartes.length + " cartes, " + reperes.length + " zaaps, " + mondes.length + " mondes");
}
