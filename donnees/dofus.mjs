/* Guide des Dofus du jeu → ui/js/donnees-dofus.js. Usage : node donnees/dofus.mjs <Content du jeu installé> <dossier dofusdude>
   Le jeu n'est que lu (table DofusProgressions, absente de dofusdude) ; les noms viennent de dofusdude. */
import fs from "node:fs";
import path from "node:path";
import { objet, paquet, serie } from "./unity.mjs";
const [, , jeu, dude] = process.argv, lire = f => JSON.parse(fs.readFileSync(path.join(dude, f + ".json"), "utf8"));
const liste = x => Array.isArray(x) ? x : x.references ? x.references.RefIds.map(r => r.data) : Object.values(x), fr = lire("fr"), T = fr.entries || fr.texts || fr;
const par = f => new Map(liste(lire(f)).filter(Boolean).map(x => [x.id, x])), quetes = par("quests"), pnj = par("npcs"), objets = [...par("items").values()];
const s = serie(paquet(path.join(jeu, "Data", "data_assets_dofusprogressionsdataroot.asset.bundle")).fichiers[0].d);
const tous = s.objs.filter(o => o.type.cls === 114).flatMap(o => (objet(o, s.refs).references || { RefIds: [] }).RefIds).map(r => r.data).filter(Boolean).sort((a, b) => a.order - b.order);
const nom = (m, id) => { const x = m.get(id); if (!x) throw new Error("inconnu : " + id); return T[x.nameId]; };
const etape = e => e.type === 3 ? [3, e.value, nom(quetes, e.value), quetes.get(e.value).levelMin] : e.type === 2 ? [2, e.value, nom(pnj, e.value)] : [e.type, e.value];
const lignes = tous.map(p => ({
  id: p.id, nom: T[p.nameId], objets: objets.filter(o => o.typeId === 23 && T[o.nameId] === T[p.nameId]).map(o => o.id), min: p.minLevel, max: p.maxLevel,
  ...(p.isPrimordial ? { primordial: 1 } : {}), ...(p.isEvent ? { evenement: 1 } : {}), avant: p.prerequisites.map(etape), etapes: p.steps.map(etape) }));
fs.writeFileSync("ui/js/donnees-dofus.js", `/* Guide des Dofus du jeu, dans son ordre (fabriqué par donnees/dofus.mjs) : objets = le Dofus chez les objets, avant = à finir avant de commencer, etapes = à suivre.
   Une étape : [1, succès] ; [2, PNJ à qui parler, nom] ; [3, quête, nom, niveau] ; [4, numéro « id » d'un autre Dofus] */
const DOFUS_JEU = [
${lignes.map(l => "  " + JSON.stringify(l)).join(",\n")}
];
`);
console.log(lignes.length, "entrées");
