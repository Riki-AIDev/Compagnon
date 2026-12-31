/* Missions de guilde du jeu → ui/js/donnees-missions.js. Usage : node donnees/missions.mjs <Content du jeu installé> <dossier dofusdude>
   Le jeu n'est que lu (tables guildmissions et guildmissionobjectives) ; les noms viennent de dofusdude. */
import fs from "node:fs";
import path from "node:path";
import { objet, paquet, serie } from "./unity.mjs";
const [, , jeu, dude] = process.argv, lire = f => JSON.parse(fs.readFileSync(path.join(dude, f + ".json"), "utf8"));
const liste = x => Array.isArray(x) ? x : x.references ? x.references.RefIds.map(r => r.data) : Object.values(x), fr = lire("fr"), T = fr.entries || fr.texts || fr;
const par = f => new Map(liste(lire(f)).filter(Boolean).map(x => [x.id, x]));
const table = n => { const s = serie(paquet(path.join(jeu, "Data", "data_assets_" + n + "dataroot.asset.bundle")).fichiers[0].d); return s.objs.filter(o => o.type.cls === 114).flatMap(o => (objet(o, s.refs).references || { RefIds: [] }).RefIds).map(r => r.data).filter(Boolean); };
const monstres = par("monsters"), races = par("monster_races"), objets = par("items"), quetes = par("quests"), zones = par("subareas"), objectifs = new Map(table("guildmissionobjectives").map(o => [o.id, o]));
const nom = (m, id) => { const x = m.get(id); if (!x) throw new Error("inconnu : " + id); return T[x.nameId]; };
/* {0} et {1} : quantité d'abord s'il y en a une, puis ce qui est visé */
function texte(o) {
  let t = T[o.descriptionId];
  if (o.stage) return "Démarrer un songe et terminer le palier " + o.stage;      // la difficulté est dans le nom de la mission
  const vise = o.objectId ? nom(objets, o.objectId) : o.monsterId ? nom(monstres, o.monsterId) : o.familyId ? nom(races, o.familyId) : o.minLevel ? "de niveau " + o.minLevel : o.quests.length ? nom(quetes, o.quests[0]) : "";
  const v = o.quantity ? [String(o.quantity), vise] : [vise.replace(/^de niveau /, "")];
  t = t.replace(/\{\{(?:chat)?monster,\d+::(.+?)\}\}/g, "$1").replace(/\{\{itemHover,(\d+)\}\}/g, (_, i) => nom(objets, Number(i))).replace(/\{(\d)\}/g, (_, i) => v[i] ?? "?").replace(/\.$/, "");
  if (/[{}?]|undefined/.test(t)) throw new Error("texte incomplet : " + o.id + " " + t);
  return t;
}
const l = table("guildmissions").sort((a, b) => a.recommendedLevel - b.recommendedLevel || a.id - b.id).map(m => {
  const o = objectifs.get(m.objectives[0]);
  if (m.objectives.length !== 1 || !o) throw new Error("mission " + m.id + " : un seul objectif attendu");
  return [m.id, T[m.nameId], m.superCategoryId, m.recommendedLevel, m.activityPoint, m.token, texte(o), o.quantity || 1, o.subareaId > 0 && zones.has(o.subareaId) ? nom(zones, o.subareaId) : "", m.rankId];
});
fs.writeFileSync("ui/js/donnees-missions.js", `/* Missions de guilde du jeu (fabriqué par donnees/missions.mjs) :
   [numéro, nom, catégorie, niveau conseillé, points d'activité, jetons, ce qu'il faut faire, quantité, zone, rang] */
/* rangs tels que le jeu les écrit dans « Gérer les missions » */
export const MISSIONS_RANGS = { 1: "Niv. 30 à 80", 2: "Niv. 81 à 130", 3: "Niv. 131 à 180", 4: "Niv. 181 à 200", 5: "Niv. 200+" };
export const MISSIONS_CATS = { 1: "Donjon", 2: "Régulation", 3: "Anomalie", 4: "Songes infinis", 5: "Contrats de guilde", 6: "Événements" };
export const MISSIONS = [
${l.map(x => "  " + JSON.stringify(x)).join(",\n")}
];
`);
console.log(l.length, "missions");
