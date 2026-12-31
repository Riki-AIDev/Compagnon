/* Convertit les fichiers bruts du jeu publiés par dofusdude (https://github.com/dofusdude/dofus3-main, GPL-3.0)
   en petites tables que Compagnon télécharge : node donnees/convertir.mjs <dossier des fichiers bruts> <cartes.json de lire-cartes.mjs> <dossier de sortie> <version du jeu>
   Le dossier des fichiers bruts contient aussi world-graph.json (liaisons entre cartes, Dofus-Batteries-Included/DDC, MIT).
   Une table = un fichier « nom.jsonl.gz », une fiche par ligne (« id<tabulation>JSON »). Rien n'est inventé : ce qui est déduit est signalé. */
import fs from "node:fs";
import path from "node:path";
import { gzipSync } from "node:zlib";
import { createHash } from "node:crypto";
import { lieuxDeduits, lecteur } from "./lieux.mjs";
import { COMPLEMENTS } from "./complements.mjs";

export const FICHIERS = ["achievements", "achievement_categories", "achievement_objectives", "achievement_rewards", "areas", "breeds", "breed_roles", "challenges", "characteristics", "dungeons", "effects", "fr",
  "item_sets", "item_types", "items", "jobs", "maps_information", "monster_races", "monsters", "npcs", "npc_messages", "ornaments", "quests", "quest_objectives", "quest_steps", "quest_step_rewards",
  "recipes", "skills", "spells", "spell_levels", "spell_states", "spell_variants", "subareas", "titles", "almanax", "documents"];

/* Les fiches se citent par des numéros internes (rid) trop grands pour un nombre JavaScript : lus comme du texte, puis remplacés par ce qu'ils désignent */
export function lire(dossier, nom) {
  const j = JSON.parse(fs.readFileSync(path.join(dossier, nom + ".json"), "utf8").replace(/"rid": ?(-?\d+)/g, '"rid":"$1"'));
  const parRid = new Map(j.references.RefIds.map(x => [x.rid, x.data]));
  const net = v => {
    if (Array.isArray(v)) return v.map(net);
    if (!v || typeof v !== "object") return v;
    const k = Object.keys(v);
    if (k.length === 1) {
      if (k[0] === "Array" || k[0] === "values") return net(v[k[0]]);
      if (k[0] === "rid") return net(parRid.get(v.rid) ?? null);
    }
    k.forEach(x => { v[x] = net(v[x]); });
    return v;
  };
  return j.objectsById.m_values.Array.map(x => net(parRid.get(x.rid))).filter(Boolean);
}

/* drapeaux compactés du jeu : position de chaque bit, retrouvée par comparaison avec les données déjà connues de Compagnon */
const bit = (x, n) => (x.m_flags >>> n) & 1;
const BOSS = 2, MINIBOSS = 3, DEUX_MAINS = 3, PORTEE_MODIFIABLE = 6, EN_LIGNE = 0, EN_DIAGONALE = 1, LIGNE_DE_VUE = 2, EFFET_VISIBLE = 0, CARTE_PRIORITAIRE = 23, CARTE_EXTERIEURE = 1;

/* familles d'objets (superTypeId) : sans nom dans les fichiers du jeu */
const FAMILLES = { 1: "Amulette", 2: "Arme", 3: "Anneau", 4: "Ceinture", 5: "Bottes", 6: "Consommable", 7: "Bouclier", 9: "Ressource", 10: "Chapeau", 11: "Cape", 12: "Familier", 13: "Dofus / Trophée / Prysmaradite", 14: "Objet de quête", 15: "Mutation", 16: "Nourriture", 17: "Bénédiction",
  18: "Malédiction", 19: "Bonus de jeu de rôle", 20: "Suiveur", 22: "Cosmétiques", 23: "Compagnon", 25: "Costume", 26: "Certificat", 69: "Équipement de percepteur", 70: "Consommables de combat" };

/* « Aller voir #1 »… : textes des objectifs selon leur type ; {npc,12} est remplacé par le nom dans l'interface */
const OBJECTIFS = {
  1: p => `Aller voir {npc,${p[0]}}`, 2: p => `Montrer à {npc,${p[0]}} : ${p[2]} {item,${p[1]}}`, 3: p => `Ramener à {npc,${p[0]}} : x${p[2]} {item,${p[1]}}`,
  6: p => `Vaincre x${p[1]} {monster,${p[0]}} en un seul combat`, 7: p => `Monstre à vaincre : {monster,${p[0]}}`, 8: p => `Utiliser : {item,${p[0]}}`, 9: p => `Retourner voir {npc,${p[0]}}`,
  12: p => `Rapporter ${p[2]} âme de {monster,${p[1]}} à {npc,${p[0]}}.`, 13: p => `Éliminer {monster,${p[0]}}.`, 14: p => `Vaincre x${p[1]} {monster,${p[0]}}`,
  17: p => `Fabriquer ${p[1]} {item,${p[0]}} et fermer l'interface`,
};

/* Une réplique et ses réponses ont des numéros de texte voisins : on regroupe celles qui se suivent (déduction, pas une donnée du jeu) */
const ORNER = { 724: "t", 726: "o" };                         // effets « Titre : » et « Ornement : »
const ECART = 4, LONGUEUR = 14;
/* Tout ce que dit un personnage de quête : ses répliques, puis les réponses, dans l'ordre où le jeu les range ; rien s'il parle trop (il sert ailleurs) */
export function parolesDe(pnj, max = 16) {
  const paires = (l, dit) => (l || []).filter(Array.isArray).map(([id, texte]) => ({ dit, id, texte }));
  const l = paires(pnj.dialogMessages, true).sort((a, b) => a.id - b.id).concat(paires(pnj.dialogReplies, false));
  return l.length <= max ? l : [];
}
export function conversation(pnj, dialogue) {
  const paires = (l, dit) => (l || []).filter(Array.isArray).map(([id, texte]) => ({ dit, id, texte }));
  const l = paires(pnj.dialogMessages, true).concat(paires(pnj.dialogReplies, false)).sort((a, b) => a.texte - b.texte);
  const i = l.findIndex(x => x.dit && x.id === dialogue);
  if (i < 0) return [];
  let a = i, b = i;
  while (a > 0 && l[a].texte - l[a - 1].texte <= ECART && b - a < LONGUEUR / 2) a--;
  while (b + 1 < l.length && l[b + 1].texte - l[b].texte <= ECART && b - a + 1 < LONGUEUR) b++;
  return l.slice(a, b + 1);
}

/* Plusieurs cartes à la même position d'un monde (1 840 en 0,0, cartes d'essai comprises) : seule la prioritaire est celle du joueur */
const poidsCarte = c => 2 * bit(c, CARTE_PRIORITAIRE) + bit(c, CARTE_EXTERIEURE);
export function cartesVisibles(C) {
  const mieux = new Map(), cle = c => c.worldMap + "," + c.posX + "," + c.posY;
  C.forEach(c => { if (c.worldMap > 0) mieux.set(cle(c), Math.max(mieux.get(cle(c)) || 0, poidsCarte(c))); });
  return c => !(c.worldMap > 0) || poidsCarte(c) === mieux.get(cle(c));
}

/* Chasse au trésor, Monde des Douze : indices de chaque position (i) et passages qui ne mènent pas à la position voisine (s : direction 0 est, 2 sud, 4 ouest, 6 nord) */
const DIRECTIONS = { east: [0, 1, 0], south: [2, 0, 1], west: [4, -1, 0], north: [6, 0, -1] };
export function chasse(jeu, dessins, C, graphe) {
  const pos = new Map(), carte = i => { const c = C.get(i); return c && c.worldMap === 1 ? c : null; };
  const fiche = c => { const k = c.posX + "," + c.posY; return pos.get(k) || pos.set(k, { p: [c.posX, c.posY], i: new Set(), v: {} }).get(k); };
  C.forEach(c => { if (c.worldMap === 1) fiche(c); });
  const visible = cartesVisibles(C);
  jeu.cartes.forEach(x => { const c = carte(x.id); if (c && visible(c)) x.d.forEach(g => (dessins.indices[g] || []).forEach(n => fiche(c).i.add(n))); });
  const noeuds = new Map(graphe.nodes.map(n => [n.id, n["map-id"]]));
  graphe.edges.forEach(e => {
    const a = carte(noeuds.get(e.from)), b = carte(noeuds.get(e.to));
    if (a && b) (e.transitions || []).forEach(t => { const d = /^(scroll|map)/.test(t.type) && DIRECTIONS[t.direction]; if (d) (fiche(a).v[d[0]] || (fiche(a).v[d[0]] = [])).push([b.posX, b.posY]); });
  });
  return [...pos.values()].map((f, n) => {
    const s = {};
    Object.values(DIRECTIONS).forEach(([d, dx, dy]) => {
      const ecart = p => Math.abs(p[0] - f.p[0] - dx) + Math.abs(p[1] - f.p[1] - dy), l = (f.v[d] || []).sort((a, b) => ecart(a) - ecart(b));
      if (l.length && ecart(l[0]) > 0 && ecart(l[0]) <= 3) s[d] = l[0];
    });
    return { id: n + 1, p: f.p, i: [...f.i].sort(), ...(Object.keys(s).length ? { s } : {}) };
  });
}

/* Passages bloqués à pied entre deux positions voisines d'un même monde : aucune liaison dans le graphe du jeu, ET pas de cases de sortie des deux côtés.
   Mesuré le 2026-12-27 (Monde des Douze) : sur 1 071 bords sans liaison, 958 n'ont aucune case de sortie, 83 d'un seul côté, 30 des deux (contradiction : laissés ouverts).
   Une carte que le graphe ne connaît pas ne bloque rien. « a|b » : dans les deux sens ; « a>b » : on ne va pas de a à b. */
export function passagesBloques(jeu, C, graphe) {
  const cote = new Map(jeu.cartes.map(x => [x.id, x.s || 0])), carte = new Map(graphe.nodes.map(n => [n.id, n["map-id"]])), connues = new Set(carte.values());
  const mondes = new Map(), cle = c => c.posX + "," + c.posY, liens = new Set();
  C.forEach(c => { if (!(c.worldMap > 0)) return; const m = mondes.get(c.worldMap) || mondes.set(c.worldMap, new Map()).get(c.worldMap), k = cle(c), p = m.get(k) || m.set(k, { s: 0, connue: false }).get(k); p.s |= cote.get(c.id) || 0; p.connue = p.connue || connues.has(c.id); });
  graphe.edges.forEach(e => { const a = C.get(carte.get(e.from)), b = C.get(carte.get(e.to)); if (a && b && a.worldMap === b.worldMap) liens.add(a.worldMap + ":" + cle(a) + ">" + cle(b)); });
  return [...mondes].sort((a, b) => a[0] - b[0]).map(([id, m]) => {
    const l = [];
    m.forEach((p, k) => {
      const [x, y] = k.split(",").map(Number);
      [[1, 0, 1, 4], [0, 1, 2, 8]].forEach(([dx, dy, sort, entre]) => {
        const v = (x + dx) + "," + (y + dy), q = m.get(v);
        if (!q || !p.connue || !q.connue || (p.s & sort && q.s & entre)) return;
        const va = liens.has(id + ":" + k + ">" + v), vient = liens.has(id + ":" + v + ">" + k);
        if (!va && !vient) l.push(k + "|" + v); else if (!va) l.push(k + ">" + v); else if (!vient) l.push(v + ">" + k);
      });
    });
    return { id, bloque: l };
  }).filter(x => x.bloque.length);
}

export function convertir(dossier, jeu, dessins) {
  const fr = JSON.parse(fs.readFileSync(path.join(dossier, "fr.json"), "utf8")).entries;
  const T = n => ({ fr: fr[n] || "" }), table = n => lire(dossier, n), parId = l => new Map(l.map(x => [x.id, x]));
  const img = (genre, n) => (n > 0 || (n === 0 && genre === "ornaments") ? `dofus:${genre}/${n}` : "");
  const items = table("items"), I = parId(items), types = parId(table("item_types")), effets = parId(table("effects"));
  const recettes = table("recipes"), recetteDe = new Map(recettes.map(r => [r.resultId, r])), metiers = parId(table("jobs"));
  const monstres = table("monsters"), M = parId(monstres), quetes = table("quests"), etapes = parId(table("quest_steps")), objectifs = parId(table("quest_objectives")), prixEtapes = parId(table("quest_step_rewards"));
  const cartes = table("maps_information").sort((a, b) => a.id - b.id), C = parId(cartes), pnj = table("npcs"), N = parId(pnj), sousZones = table("subareas"), Z = parId(sousZones);
  const donjons = table("dungeons"), succes = table("achievements"), A = parId(succes), conditions = parId(table("achievement_objectives")), prixSucces = parId(table("achievement_rewards")), titres = parId(table("titles")), ornements = parId(table("ornaments"));
  const s = {};

  /* ── Objets, recettes, équipement ── */
  const objet = i => { const x = I.get(i); return x && { id: i, name: T(x.nameId), img: img("items", x.iconId), level: x.level, hasRecipe: recetteDe.has(i) }; };
  /* les malus sont écrits en négatif, et les dégâts d'une arme (catégorie 2) ne portent sur aucune caractéristique */
  const sansTexte = new Set([10, 148, 285, 983, 1175]);       // attitude, suiveur, date d'échange, sorts : leur texte ne contient qu'un numéro
  const listeEffets = l => (l || []).filter(e => e && !sansTexte.has(e.actionId)).map(e => { const d = effets.get(e.actionId) || {}, s = d.characteristicOperator === "-" ? -1 : 1, n = v => (v ? s * v : 0);
    return { effectId: e.actionId, from: n(e.diceNum), to: n(e.diceSide), value: n(e.value), characteristic: d.category === 2 ? -1 : d.characteristic ?? -1, category: d.category ?? 0 }; });
  /* cartes de trésor légendaire et leur numéro de chasse (fichiers du jeu) */
  const tresors = new Map(jeu.chasses.map(x => [x.mapItemId, x.id]));
  s.objets = items.map(x => ({ id: x.id, name: T(x.nameId), typeId: x.typeId, level: x.level, iconId: x.iconId, img: img("items", x.iconId), description: T(x.descriptionId), criterions: x.criterions || "",
    ...(x.dropMonsterIds.length ? { dropMonsterIds: x.dropMonsterIds } : {}), ...(x.typeId === 175 ? { recipeIds: x.recipeIds } : {}), ...(tresors.has(x.id) ? { startLegendaryTreasureHunt: tresors.get(x.id) } : {}) }));
  s.equipements = items.filter(x => x.possibleEffects.length || x.itemSetId > 0 || (types.get(x.typeId) || {}).categoryId === 0).map(x => ({ id: x.id, name: T(x.nameId), typeId: x.typeId, level: x.level, iconId: x.iconId, img: img("items", x.iconId), itemSetId: x.itemSetId, criterions: x.criterions || "",
    effects: listeEffets(x.possibleEffects), ...(x.apCost ? { apCost: x.apCost, minRange: x.minRange, range: x.range, criticalHitProbability: x.criticalHitProbability, criticalHitBonus: x.criticalHitBonus, twoHanded: !!bit(x, DEUX_MAINS) } : {}) }));
  s.types = [...types.values()].map(x => ({ id: x.id, name: T(x.nameId), superTypeId: x.superTypeId, superType: { name: { fr: FAMILLES[x.superTypeId] || "" } } }));
  s.recettes = recettes.filter(r => I.has(r.resultId)).map(r => { const x = I.get(r.resultId); return { id: r.resultId, resultId: r.resultId, resultName: T(x.nameId), resultLevel: r.resultLevel, jobId: r.jobId, job: { name: T((metiers.get(r.jobId) || {}).nameId) },
    ingredientIds: r.ingredientIds, quantities: r.quantities, ingredients: r.ingredientIds.map(objet).filter(Boolean),
    result: { ...objet(r.resultId), craftXpRatio: x.craftXpRatio, craftConditionalCriterion: x.craftConditionalCriterion || "", type: { craftXpRatio: (types.get(x.typeId) || {}).craftXpRatio ?? -1 } } }; });
  s.metiers = [...metiers.values()].map(x => ({ id: x.id, name: T(x.nameId) }));
  s.competences = table("skills").map(x => ({ id: x.id, name: T(x.nameId), parentJobId: x.parentJobId, levelMin: x.levelMin, gatheredRessourceItem: x.gatheredRessourceItem, item: objet(x.gatheredRessourceItem) || null }));
  s.panoplies = table("item_sets").map(x => ({ id: x.id, name: T(x.nameId), items: x.items, level: Math.max(0, ...x.items.map(i => (I.get(i) || {}).level || 0)), effects: (x.effects || []).map(l => listeEffets(Array.isArray(l) ? l : [])) }));
  s.effets = [...effets.values()].map(x => ({ id: x.id, description: T(x.descriptionId), characteristic: x.characteristic, characteristicOperator: x.characteristicOperator, category: x.category, effectPowerRate: x.effectPowerRate }));
  s.caracteristiques = table("characteristics").map(x => ({ id: x.id, keyword: x.keyword, name: T(x.nameId), categoryId: x.categoryId, order: x.order, visible: !!x.visible }));

  /* ── Monstres, lieux ── */
  const ficheMonstre = x => ({ id: x.id, name: T(x.nameId), img: img("monsters", x.gfxId), gfxId: x.gfxId, subareas: x.subareas });
  s.monstres = monstres.map(x => ({ ...ficheMonstre(x), race: x.race, isBoss: !!bit(x, BOSS), isMiniBoss: !!bit(x, MINIBOSS), isBounty: !!x.isBounty,
    grades: x.grades.map(g => ({ level: g.level, lifePoints: g.lifePoints, actionPoints: g.actionPoints, movementPoints: g.movementPoints, reductionNeutral: g.reductionNeutral, reductionEarth: g.reductionEarth, reductionFire: g.reductionFire, reductionWater: g.reductionWater, reductionAir: g.reductionAir })),
    drops: x.drops.map(d => ({ objectId: d.objectId, percentDropsForGrades: d.percentDropsForGrades, hasCriterions: !!d.hasCriterions })) }));
  s.races = table("monster_races").map(x => ({ id: x.id, name: T(x.nameId) }));
  s["sous-zones"] = sousZones.map(x => ({ id: x.id, name: T(x.nameId), areaId: x.areaId, level: x.level, mapIds: x.mapIds, dungeonId: x.dungeonId, displayOnWorldMap: !!x.displayOnWorldMap, monsters: x.monsters, associatedZaapMapId: x.associatedZaapMapId }));
  s.zones = table("areas").map(x => ({ id: x.id, name: T(x.nameId) }));
  s.cartes = cartes.map(x => ({ id: x.id, posX: x.posX, posY: x.posY, subAreaId: x.subAreaId, worldMap: x.worldMap, outdoor: !!bit(x, CARTE_EXTERIEURE), hasPriorityOnWorldmap: !!bit(x, CARTE_PRIORITAIRE) }));
  const salles = new Map(donjons.flatMap(d => d.mapIds.map(m => [m, d.id])));
  s.donjons = donjons.map(x => ({ id: x.id, name: T(x.nameId), achievements: x.achievements, availableOnKeyring: !!x.availableOnKeyring, minLevel: x.minLevel, optimalPlayerLevel: x.optimalPlayerLevel, difficulty: x.difficulty,
    entranceMapId: x.entranceMapId, exitMapId: x.exitMapId, mapIds: x.mapIds, subarea: (sousZones.find(z => z.dungeonId === x.id) || C.get(x.mapIds[0]) || {})[sousZones.some(z => z.dungeonId === x.id) ? "id" : "subAreaId"] || 0 }));
  s.defis = table("challenges").map(x => ({ id: x.id, name: T(x.nameId), description: T(x.descriptionId), iconId: x.iconId, completionCriterion: x.completionCriterion, targetMonsterId: x.targetMonsterId, categoryId: x.categoryId, incompatibleChallenges: x.incompatibleChallenges }));
  s.pnj = pnj.map(x => ({ id: x.id, name: T(x.nameId) }));

  /* ── Carte du monde : ce que les cartes du jeu montrent (lire-cartes.mjs) ── */
  s.zaaps = jeu.zaaps;
  s.mondes = jeu.mondes.map(m => ({ id: m.id, name: T(m.nameId) }));
  /* une ressource n'est gardée que si la sous-zone l'annonce (sauf l'eau des puits, jamais annoncée) ; un banc commun à plusieurs poissons : tous ceux de la sous-zone, avec « doute » = numéro du dessin commun.
     Écartées : la zone d'essai du jeu et, hors des cartes du monde (grottes, mines), les cartes où aucun chemin ne mène (événements passés). */
  const graphe = JSON.parse(fs.readFileSync(path.join(dossier, "world-graph.json"), "utf8")), atteinte = new Set(graphe.nodes.map(n => n["map-id"]));
  const jouable = c => T((Z.get(c.subAreaId) || {}).nameId).fr !== "Test conventionné" && (c.worldMap > 0 || atteinte.has(c.id));
  /* une mine ou une grotte n'a pas de monde : celui de sa région, sinon la mine d'Incarnam se retrouverait en Amakna, aux mêmes coordonnées */
  const parRegion = new Map(), region = c => (Z.get(c.subAreaId) || {}).areaId;
  C.forEach(c => { if (c.worldMap > 0) { const m = parRegion.get(region(c)) || parRegion.set(region(c), new Map()).get(region(c)); m.set(c.worldMap, (m.get(c.worldMap) || 0) + 1); } });
  const surface = c => c.worldMap > 0 ? 0 : ([...(parRegion.get(region(c)) || [])].sort((a, b) => b[1] - a[1])[0] || [0])[0];
  const EAU = "224", visible = cartesVisibles(C);
  s.recoltes = jeu.cartes.flatMap(x => {
    const c = C.get(x.id), ici = new Set(c && (Z.get(c.subAreaId) || {}).harvestables), q = new Map();
    if (c && visible(c) && jouable(c)) x.r.forEach(g => { const l = (dessins.recoltes[g] || []).filter(o => String(g) === EAU || ici.has(o)); l.forEach(o => { const k = o + (l.length > 1 ? "?" + g : ""); q.set(k, (q.get(k) || 0) + 1); }); });
    return q.size ? [{ id: x.id, pos: { posX: c.posX, posY: c.posY, worldMap: c.worldMap, ...(surface(c) ? { surface: surface(c) } : {}) }, quantities: [...q].map(([k, n]) => ({ item: parseInt(k), quantity: n, ...(k.includes("?") ? { doute: +k.split("?")[1] } : {}) })) }] : [];
  });
  s.chasse = chasse(jeu, dessins, C, graphe);
  s.passages = passagesBloques(jeu, C, graphe);

  /* ── Quêtes ── */
  const messages = parId(table("npc_messages")), dit = i => i > 0 ? T((messages.get(i) || {}).messageId).fr.trim() : "";
  const deduits = lieuxDeduits({ T, C, Z, N, M, donjons, aires: table("areas"), quetes, etapes, objectifs, dialogue: o => dit(o.dialogId) });
  /* livres et parchemins lisibles en jeu, reconnus par leur titre dans un objectif */
  const sansBalises = t => t.replace(/<br ?\/?>|<\/p>/g, "\n").replace(/<[^>]*>/g, "").replace(/&nbsp;/g, " ").replace(/[ \t]+/g, " ").replace(/ ?\n ?/g, "\n").replace(/\n{3,}/g, "\n\n").trim();
  const livres = table("documents").map(d => ({ titre: T(d.titleId).fr.trim(), texte: sansBalises(T(d.contentId).fr) })).filter(d => d.texte.length > 20), lireLivres = lecteur(livres.map(d => [d.titre, d]), 8);
  const nomCarte = m => T((C.get(m) || {}).nameId).fr;
  const place = m => { const c = C.get(m); return { x: c.posX, y: c.posY, carte: nomCarte(m) || T((Z.get(c.subAreaId) || {}).nameId).fr, carteId: m }; };
  Object.entries(COMPLEMENTS).forEach(([i, x]) => { if (objectifs.has(+i) && C.has(x.carte)) deduits.set(+i, { par: x.par, l: [place(x.carte)] }); });
  const aRamasser = i => { const x = (COMPLEMENTS[i] || {}).objet; return x && I.has(x.id) && C.has(x.carte) ? { ramasser: { id: x.id, nom: T(I.get(x.id).nameId).fr, grotte: !(C.get(x.carte).worldMap > 0), ...place(x.carte) } } : {}; };
  /* PNJ nommé dans un objectif libre, minuscules comprises (« une mélodie du fantôme coquet ») : nom d'au moins deux mots porté par une seule fiche */
  const mots = t => String(t).replace(/’/g, "'").toLowerCase().trim(), pnjNoms = new Map();
  N.forEach(n => { const k = mots(T(n.nameId).fr); if (k.length >= 8 && / /.test(k)) pnjNoms.set(k, pnjNoms.has(k) ? 0 : n.id); });
  const PNJ_LIBRES = [...pnjNoms].filter(x => x[1]).sort((a, b) => b[0].length - a[0].length), borne = c => !c || !/[\p{L}\p{N}-]/u.test(c);
  const pnjDe = o => {
    if ((COMPLEMENTS[o.id] || {}).pnj) return COMPLEMENTS[o.id].pnj;
    if ([1, 9].includes(o.typeId)) return o.parameters.parameter0;
    if (o.typeId !== 0) return 0;
    const t = mots(T(o.parameters.parameter0).fr), x = PNJ_LIBRES.find(([k]) => { const i = t.indexOf(k); return i >= 0 && borne(t[i - 1]) && borne(t[i + k.length]); });
    return x ? x[1] : 0;
  };
  const objectif = o => {
    const p = [0, 1, 2, 3, 4].map(k => o.parameters["parameter" + k]), c = o.mapId > 0 && C.get(o.mapId);
    const texte = o.typeId === 4 ? "Découvrir la carte : " + T(p[0]).fr : o.typeId === 5 ? "Découvrir la zone " + T((Z.get(p[0]) || {}).nameId).fr
      : o.typeId === 16 ? `Vaincre x${p[1]} {monster,${p[0]}} sur la carte ${T(p[3]).fr || T(p[4]).fr || nomCarte(p[2]) || "indiquée"} en un seul combat` : OBJECTIFS[o.typeId] ? OBJECTIFS[o.typeId](p) : T(p[0]).fr;
    return { id: o.id, typeId: o.typeId, text: { fr: texte }, ...(deduits.has(o.id) ? { deduit: deduits.get(o.id) } : {}), ...aRamasser(o.id), ...(o.coords && Math.abs(o.coords.x) < 1000 ? { coords: o.coords } : {}), ...(c ? { map: { id: c.id, posX: c.posX, posY: c.posY, name: { fr: nomCarte(c.id) } } } : {}) };
  };
  /* objets à apporter : ce que les objectifs demandent de montrer, de ramener ou de fabriquer (ingrédients), et ce qu'il faut posséder pour la commencer (PO=).
     Un objet de quête (catégorie 3) s'obtient pendant la quête, sauf s'il se fabrique : ses ingrédients comptent */
  const besoins = (l, critere) => {
    const faits = new Map(), ramene = new Map();                // fabriqué pendant la quête, puis ramené ou utilisé dans un autre : ses ingrédients seulement, une fois
    l.forEach(o => { const p = o.parameters; if (o.typeId === 17) faits.set(p.parameter0, (faits.get(p.parameter0) || 0) + p.parameter1); if (o.typeId === 2 || o.typeId === 3) ramene.set(p.parameter1, (ramene.get(p.parameter1) || 0) + p.parameter2); });
    const m = new Map(), deQuete = i => (types.get((I.get(i) || {}).typeId) || {}).categoryId === 3, plus = (i, n) => { if (I.has(i) && !deQuete(i) && !faits.has(i)) m.set(i, (m.get(i) || 0) + n); };
    const ajoute = (i, n) => { const r = deQuete(i) && recetteDe.get(i); if (r) r.ingredientIds.forEach((j, k) => plus(j, r.quantities[k] * n)); else plus(i, n); };
    l.forEach(o => { const p = o.parameters; if ((o.typeId === 2 || o.typeId === 3) && !faits.has(p.parameter1)) ajoute(p.parameter1, p.parameter2); });
    faits.forEach((n, f) => { const r = recetteDe.get(f); if (r) r.ingredientIds.forEach((i, k) => ajoute(i, r.quantities[k] * Math.max(n, ramene.get(f) || 0))); });
    for (const [, i] of String(critere).matchAll(/PO=(\d+)/g)) if (I.has(+i) && !m.has(+i) && !/^Quête \d+ objet/.test(T(I.get(+i).nameId).fr)) m.set(+i, 1);      // les objets techniques du jeu n'ont pas de vrai nom
    return { items: [...m.keys()], quantities: [...m.values()] };
  };
  const donneurs = new Map(), deQueteType = new Set([...types.values()].filter(t => t.categoryId === 3).map(t => t.id));
  monstres.forEach(m => m.drops.forEach(d => donneurs.set(d.objectId, (donneurs.get(d.objectId) || []).concat(m))));
  /* quêtes où un personnage sert : ses paroles ne sont montrées que s'il n'appartient qu'à une seule */
  const presences = new Map(), servir = (n, q) => { if (n > 0) (presences.get(n) || presences.set(n, new Set()).get(n)).add(q); };
  quetes.forEach(q => { q.startPosition.forEach(d => servir(d.npcId, q.id)); q.stepIds.flatMap(i => (etapes.get(i) || { objectiveIds: [] }).objectiveIds).map(i => objectifs.get(i)).filter(Boolean).forEach(o => servir([2, 3].includes(o.typeId) ? o.parameters.parameter0 : pnjDe(o), q.id)); });
  const dialogues = [];
  s.quetes = quetes.map(q => {
    const pas = q.stepIds.map(i => etapes.get(i)).filter(Boolean), tous = pas.flatMap(e => e.objectiveIds.map(i => objectifs.get(i)).filter(Boolean));
    const ids = [...new Set(q.startPosition.map(d => d.npcId).concat(tous.filter(o => [1, 2, 3, 9].includes(o.typeId)).map(o => o.parameters.parameter0)))].filter(i => N.has(i)).sort((a, b) => a - b), dits = {};
    pas.forEach((e, k) => {
      const texte = e.dialogId > 0 && T((messages.get(e.dialogId) || {}).messageId).fr;
      if (!texte) return;
      const qui = ids.map(i => ({ nom: T(N.get(i).nameId).fr, l: conversation(N.get(i), e.dialogId) })).find(x => x.l.length) || { nom: "", l: [] };
      const suite = qui.l.map(x => ({ p: x.dit, cle: x.dit && x.id === e.dialogId, t: x.dit ? T((messages.get(x.id) || {}).messageId).fr : T(x.texte).fr })).filter(x => x.t);
      dits[k] = { pnj: qui.nom, texte, suite: suite.length > 1 ? suite : [] };
    });
    /* ce que le jeu dit pour un objectif précis, sauf s'il répète le dialogue de l'étape ; clé « étape.objectif » */
    const precis = {}, lus = new Map(), paroles = {}, entendus = new Set();
    pas.forEach((e, k) => e.objectiveIds.map(i => objectifs.get(i)).filter(Boolean).forEach((o, i) => {
      const t = dit(o.dialogId); if (t && !(dits[k] && dits[k].texte.trim() === t)) precis[k + "." + i] = t;
      const qui = pnjDe(o), l = N.has(qui) && presences.get(qui).size === 1 && !entendus.has(qui) ? parolesDe(N.get(qui)) : [], nomQui = l.length ? T(N.get(qui).nameId).fr : "";
      if (l.length && !(dits[k] && dits[k].pnj === nomQui && dits[k].suite.length)) {
        const suite = l.map(x => ({ p: x.dit, t: (x.dit ? T((messages.get(x.id) || {}).messageId).fr : T(x.texte).fr).trim() })).filter(x => x.t && x.t !== t);
        if (suite.length) { entendus.add(qui); paroles[k + "." + i] = { pnj: nomQui, suite }; }
      }
      if (o.typeId === 0 && /livre|parchemin|carnet|journal|lettre|note|manuscrit|\blire\b/i.test(T(o.parameters.parameter0).fr)) lireLivres(T(o.parameters.parameter0).fr).forEach(x => { if (x.v.length === 1) lus.set(k + "." + i, x.v[0]); });
    }));
    if (Object.keys(dits).length || Object.keys(precis).length || lus.size || entendus.size) dialogues.push({ id: q.id, etapes: dits, ...(Object.keys(precis).length ? { objectifs: precis } : {}), ...(lus.size ? { livres: Object.fromEntries(lus) } : {}), ...(entendus.size ? { paroles } : {}) });
    /* donjons où elle mène : les salles de ses objectifs, et celui du seul boss qui donne un objet de quête à ramener */
    const donjonObjet = i => { const l = (deQueteType.has((I.get(i) || {}).typeId) && donneurs.get(i)) || []; return l.length ? l.map(m => m.subareas.map(z => (Z.get(z) || {}).dungeonId).filter(d => d > 0)).reduce((a, b) => a.filter(d => b.includes(d))).sort((a, b) => a - b)[0] : 0; };
    const lieux = [...new Set(tous.map(o => salles.get(o.mapId) || (![1, 2, 3, 9].includes(o.typeId) && Z.get((C.get(o.mapId) || {}).subAreaId) || {}).dungeonId).concat(tous.filter(o => o.typeId === 2 || o.typeId === 3).map(o => donjonObjet(o.parameters.parameter1))).filter(d => d > 0))];
    return { id: q.id, name: T(q.nameId), categoryId: q.categoryId, levelMin: q.levelMin, levelMax: q.levelMax, repeatType: q.repeatType, repeatLimit: q.repeatLimit, isEvent: !!q.isEvent, startCriterion: q.startCriterion, startPosition: q.startPosition, need: besoins(tous, q.startCriterion), dungeons: lieux,
      steps: pas.map(e => ({ id: e.id, name: T(e.nameId), description: T(e.descriptionId), optimalLevel: e.optimalLevel, duration: e.duration, objectives: e.objectiveIds.map(i => objectifs.get(i)).filter(Boolean).map(objectif),
        rewards: e.rewardsIds.map(i => prixEtapes.get(i)).filter(Boolean).map(r => ({ experienceRatio: r.experienceRatio, kamasRatio: r.kamasRatio, itemsReward: r.itemsReward, items: r.itemsReward.map(p => objet(p[0])).filter(Boolean) })) })) };
  });
  s.dialogues = dialogues;

  /* ── Succès ── */
  const lisible = crit => {                                   // fiche du monstre (« Ef>12 ») ou du succès (« OA=12 ») cité par une condition
    const m = String(crit).match(/^\(*([A-Za-z]{2})[>=](\d+)/), x = m && (m[1][0] === "E" ? M.get(+m[2]) : m[1] === "OA" ? A.get(+m[2]) : null);
    return !x ? [] : m[1] === "OA" ? [[{ id: x.id, name: T(x.nameId), img: img("achievements", x.iconId) }]] : [[ficheMonstre(x)]];
  };
  const cites = (l, code) => [...new Set(l.flatMap(o => [...String(o.criterion).matchAll(code)].map(m => +m[1])))];
  s.succes = succes.map(x => {
    const l = x.objectiveIds.map(i => conditions.get(i)).filter(Boolean);
    return { id: x.id, name: T(x.nameId), description: T(x.descriptionId), categoryId: x.categoryId, level: x.level, points: x.points, order: x.order, iconId: x.iconId, img: img("achievements", x.iconId),
      need: { quests: cites(l, /Qf=(\d+)/g), achievements: cites(l, /OA=(\d+)/g) },
      objectives: l.map(o => ({ id: o.id, order: o.order, criterion: o.criterion, name: T(o.nameId), readableCriterion: lisible(o.criterion) })),
      rewards: x.rewardIds.map(i => prixSucces.get(i)).filter(Boolean).map(r => ({ experienceRatio: r.experienceRatio, kamasRatio: r.kamasRatio, itemsReward: r.itemsReward, itemsQuantityReward: r.itemsQuantityReward, items: r.itemsReward.map(objet).filter(Boolean),
        titles: r.titlesReward.map(i => titres.get(i)).filter(Boolean).map(t => ({ id: t.id, nameMale: T(t.nameMaleId) })), ornaments: r.ornamentsReward.map(i => ornements.get(i)).filter(Boolean).map(o => ({ id: o.id, name: T(o.nameId), img: img("ornaments", o.assetId) })) })) };
  });

  /* ── Titres et ornements : d'où ils viennent (succès, quêtes, objets et panoplies qui les donnent) ── */
  const sources = new Map(), note = (cle, sorte, i) => { const x = sources.get(cle) || sources.set(cle, { succes: [], quetes: [], objets: [], panoplies: [] }).get(cle); if (!x[sorte].includes(i)) x[sorte].push(i); };
  const recus = (r, sorte, i) => { (r.titlesReward || []).forEach(t => note("t" + t, sorte, i)); (r.ornamentsReward || []).forEach(o => note("o" + o, sorte, i)); };
  succes.forEach(x => x.rewardIds.forEach(i => { if (prixSucces.has(i)) recus(prixSucces.get(i), "succes", x.id); }));
  const queteDe = new Map(quetes.flatMap(q => q.stepIds.map(e => [e, q.id])));
  table("quest_step_rewards").forEach(r => { if (queteDe.has(r.stepId)) recus(r, "quetes", queteDe.get(r.stepId)); });
  const parEffet = (l, sorte, i) => l.flat(9).filter(Boolean).forEach(e => { const g = ORNER[e.actionId]; if (g) note(g + (e.value || e.diceNum), sorte, i); });
  const effetsDe = v => !v || typeof v !== "object" ? [] : v.actionId !== undefined ? [v] : Object.values(v).flatMap(effetsDe);
  items.forEach(x => parEffet(effetsDe(x.possibleEffects), "objets", x.id));
  table("item_sets").forEach(x => parEffet(effetsDe(x.effects), "panoplies", x.id));
  s.titres = [...titres.values()].map(t => ({ id: t.id, genre: "titre", name: T(t.nameMaleId), nameFemale: T(t.nameFemaleId), visible: t.visible, ...sources.get("t" + t.id) }))
    .concat([...ornements.values()].map(o => ({ id: o.id + 100000, genre: "ornement", name: T(o.nameId), img: img("ornaments", o.assetId), visible: o.visible, ...sources.get("o" + o.id) }))).filter(x => x.name.fr);

  /* ── Almanax : une fiche par jour (calendrier publié par dofusdude, un an d'avance), fête du jour prise dans les fichiers du jeu ── */
  const jours = new Map(), offre = new Map(table("almanax").map(a => { const p = (objectifs.get(a.objectiveId) || {}).parameters || {}; return [[a.npcId, p.parameter1, p.parameter2].join(), a]; }));
  const receveur = new Map(table("almanax").map(a => [T((N.get(a.npcId) || {}).nameId).fr, a.npcId]));
  JSON.parse(fs.readFileSync(path.join(dossier, "MAPPED_ALMANAX.json"), "utf8")).forEach(x => (x.days || []).forEach(d => {
    const o = x.offering, a = offre.get([receveur.get(x.offeringReceiver), o.itemId, o.quantity].join());
    jours.set(d, { id: Number(d.replaceAll("-", "")), date: d, receveur: x.offeringReceiver, objet: o.itemId, quantite: o.quantity, type: x.bonusType.fr, bonus: x.bonus.fr.replace(/\{\{[^{}]*?::([^{}]*)\}\}/g, "$1").replace(/<[^>]+>/g, ""), fete: a ? T(a.celebrationNameId).fr : "" });
  }));
  s.almanax = [...jours.values()].sort((a, b) => a.id - b.id);
  s["categories-succes"] = table("achievement_categories").map(x => ({ id: x.id, name: T(x.nameId), parentId: x.parentId, order: x.order, achievementIds: x.achievementIds }));

  /* ── Classes et sorts ── */
  s.classes = table("breeds").map(x => ({ id: x.id, shortName: T(x.shortNameId), description: T(x.descriptionId), gameplayDescription: T(x.gameplayDescriptionId), complexity: x.complexity, breedRoles: x.breedRoles.map(r => ({ roleId: r.roleId, value: r.value, order: r.order, description: T(r.descriptionId) })) }));
  s.roles = table("breed_roles").map(x => ({ id: x.id, name: T(x.nameId) }));
  const sorts = parId(table("spells")), variantes = table("spell_variants"), classes = new Set(s.classes.map(c => c.id));
  s["paires-sorts"] = variantes.map(v => ({ id: v.id, breedId: v.breedId, spells: v.spellIds.map(i => sorts.get(i)).filter(Boolean).map(x => ({ id: x.id, name: T(x.nameId), description: T(x.descriptionId), img: x.iconId > 0 ? "dofus:spells/sort_" + x.iconId : "", order: x.order, spellLevels: x.spellLevels })) }));
  const siens = new Set(variantes.filter(v => classes.has(v.breedId) || v.breedId === 19).flatMap(v => v.spellIds)), niveaux = table("spell_levels"), cite = new Set();
  niveaux.forEach(l => { if (siens.has(l.spellId)) l.effects.forEach(e => { if ([400, 401, 402].includes(e.actionId)) cite.add(e.diceNum); }); });
  const effetSort = e => ({ effectId: e.actionId, diceNum: e.diceNum, diceSide: e.diceSide, value: e.value, duration: e.duration, delay: e.delay, random: e.random, targetMask: e.targetMask, triggers: e.triggers, visibleInTooltip: !!bit(e, EFFET_VISIBLE), zoneDescr: e.zoneDescr && { shape: e.zoneDescr.shape, param1: e.zoneDescr.param1 } });
  s["niveaux-sorts"] = niveaux.filter(l => siens.has(l.spellId) || cite.has(l.spellId)).map(l => ({ id: l.id, spellId: l.spellId, grade: l.grade, minPlayerLevel: l.minPlayerLevel, apCost: l.apCost, minRange: l.minRange, range: l.range, rangeCanBeBoosted: !!bit(l, PORTEE_MODIFIABLE),
    castInLine: !!bit(l, EN_LIGNE), castInDiagonal: !!bit(l, EN_DIAGONALE), castTestLos: !!bit(l, LIGNE_DE_VUE), maxCastPerTurn: l.maxCastPerTurn, maxCastPerTarget: l.maxCastPerTarget, minCastInterval: l.minCastInterval, initialCooldown: l.initialCooldown,
    criticalHitProbability: l.criticalHitProbability, maxStack: l.maxStack, effects: l.effects.map(effetSort), criticalEffect: l.criticalEffect.map(effetSort) }));
  s.sorts = [...sorts.values()].map(x => ({ id: x.id, name: T(x.nameId) })).filter(x => x.name.fr);
  s.etats = table("spell_states").map(x => ({ id: x.id, name: T(x.nameId) })).filter(x => x.name.fr);
  return s;
}

/* Écrit les tables et leur sommaire ; une table vide est une erreur (format du jeu changé), jamais publiée */
export function ecrire(tables, sortie, version) {
  fs.mkdirSync(sortie, { recursive: true });
  const sommaire = { version, source: "dofusdude/dofus3-main (GPL-3.0), Dofus-Batteries-Included/DDC (MIT)", tables: {} };
  for (const [nom, l] of Object.entries(tables)) {
    if (!l.length) throw new Error("Table vide : " + nom);
    const gz = gzipSync(l.map(x => x.id + "\t" + JSON.stringify(x)).join("\n"), { level: 9 });
    fs.writeFileSync(path.join(sortie, nom + ".jsonl.gz"), gz);
    sommaire.tables[nom] = { n: l.length, octets: gz.length, sha256: createHash("sha256").update(gz).digest("hex") };
  }
  fs.writeFileSync(path.join(sortie, "sommaire.json"), JSON.stringify(sommaire));
  return sommaire;
}

if (process.argv[1] && import.meta.url.endsWith(path.basename(process.argv[1]))) {
  const [, , brut, cartes, sortie, version] = process.argv, lu = f => JSON.parse(fs.readFileSync(f, "utf8"));
  const r = ecrire(convertir(brut, lu(cartes), lu(new URL("./dessins.json", import.meta.url))), sortie, version);
  Object.entries(r.tables).forEach(([n, t]) => console.log(n.padEnd(20), String(t.n).padStart(6), (t.octets / 1024).toFixed(0).padStart(6) + " Ko"));
  console.log("Total", (Object.values(r.tables).reduce((n, t) => n + t.octets, 0) / 1e6).toFixed(1), "Mo");
}
