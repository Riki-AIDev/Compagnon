/* ═══ Équipement : création de stuffs ═══
   Données : objets équipables, effets, caractéristiques et bonus de panoplies téléchargés depuis l'API DofusDB
   (genres eobjets / eeffets / ecarac / epanos), gardés dans equipements.json et lus à la première ouverture de l'onglet.
   Les stuffs (etat.stuffs) ne sont rattachés à aucun personnage. Rien n'est lu dans le jeu. */
const EQ_VERSION_DONNEES = 2;                 // 2 : poids des effets (effectPowerRate) et runes de forgemagie, pour 45-forgemagie.js
const EQ_CATEGORIES = {
  chapeau: { nom: "Chapeau", types: [16] },
  cape: { nom: "Cape", types: [17] },
  amulette: { nom: "Amulette", types: [1] },
  anneau: { nom: "Anneau", types: [9] },
  ceinture: { nom: "Ceinture", types: [10] },
  bottes: { nom: "Bottes", types: [11] },
  arme: { nom: "Arme", types: [2, 3, 4, 5, 6, 7, 8, 19, 20, 21, 22, 114, 271] },
  bouclier: { nom: "Bouclier", types: [82] },
  familier: { nom: "Familier / monture", types: [18, 121, 331, 332, 333] },
  dofus: { nom: "Dofus / trophée", types: [23, 151, 217] }
};
const EQ_EMPLACEMENTS = [
  ["chapeau", "chapeau"], ["cape", "cape"], ["amulette", "amulette"], ["anneau1", "anneau"], ["anneau2", "anneau"],
  ["ceinture", "ceinture"], ["bottes", "bottes"], ["arme", "arme"], ["bouclier", "bouclier"], ["familier", "familier"],
  ["dofus1", "dofus"], ["dofus2", "dofus"], ["dofus3", "dofus"], ["dofus4", "dofus"], ["dofus5", "dofus"], ["dofus6", "dofus"]
].map(([id, cat]) => ({ id, cat }));
// caractéristiques de base (identifiants DofusDB) : points répartis et parchemins
const EQ_BASE = [[11, "Vitalité"], [12, "Sagesse"], [10, "Force"], [15, "Intelligence"], [13, "Chance"], [14, "Agilité"]];
const EQ_NOMS_SECOURS = { 1: "PA", 23: "PM", 19: "Portée", 44: "Initiative", 26: "Invocations", 18: "% Critique", 48: "Prospection", 11: "Vitalité", 12: "Sagesse", 10: "Force", 15: "Intelligence", 13: "Chance", 14: "Agilité", 25: "Puissance", 49: "Soins" };
const EQ_EXOS_IDS = [1, 23, 19];
const EQ_CRITERES = { S: [10, "Force"], I: [15, "Intelligence"], C: [13, "Chance"], A: [14, "Agilité"], W: [12, "Sagesse"], V: [11, "Vitalité"], P: [1, "PA"], M: [23, "PM"] };

let bibliothequeEquip = null, equipDemande = false, equipLu = false, equipImport = null, equipFiltreCat = "", equipSurvol = null;

/* ── État : stuffs enregistrés ── */
function normaliserStuffs(liste) {
  if (!Array.isArray(liste)) return [];
  const nombres = o => { const r = {}; if (o && typeof o === "object") EQ_BASE.forEach(([c]) => { const n = Math.floor(Number(o[c])); if (n > 0) r[c] = Math.min(n, 2000); }); return r; };
  return liste.filter(s => s && typeof s === "object").slice(0, 100).map(s => {
    const objets = {};
    if (s.objets && typeof s.objets === "object") EQ_EMPLACEMENTS.forEach(e => { const id = Math.floor(Number(s.objets[e.id])); if (id > 0) objets[e.id] = id; });
    const niv = Math.floor(Number(s.niveau));
    const exos = {}; EQ_EXOS_IDS.forEach(c => { if (s.exos && s.exos[c]) exos[c] = 1; });
    const fm = Array.isArray(s.fm) ? s.fm.filter(x => Array.isArray(x) && Number.isInteger(x[0]) && Number.isInteger(x[1]) && x[1]).slice(0, 30).map(x => [x[0], Math.max(-9999, Math.min(9999, x[1]))]) : [];
    return { id: String(s.id || uid()).slice(0, 40), nom: String(s.nom || "Stuff").slice(0, 60), niveau: niv >= 1 && niv <= 200 ? niv : 200,
      jet: ["max", "min", "moy"].includes(s.jet) ? s.jet : "max", base: nombres(s.base), parcho: nombres(s.parcho), objets,
      classe: typeof s.classe === "string" ? s.classe.slice(0, 20) : "", perso: typeof s.perso === "string" ? s.perso.slice(0, 40) : "",
      exos, fm, note: typeof s.note === "string" ? s.note.slice(0, 1000) : "" };
  });
}
function stuffsListe() { if (!Array.isArray(etat.stuffs)) etat.stuffs = []; return etat.stuffs; }
function stuffActif() {
  const l = stuffsListe();
  if (!l.length) { l.push(normaliserStuffs([{ nom: "Mon premier stuff", niveau: 200 }])[0]); etat.stuffActif = l[0].id; }
  return l.find(s => s.id === etat.stuffActif) || l[0];
}

/* ── Données : lecture et téléchargement ── */
function ouvrirEquipement() {
  if (!bibliothequeEquip && !equipDemande) { equipDemande = true; envoyer("equipements-lire"); }
  afficherEquipement();
}
/* Objets réservés aux MJ et développeurs : « (MJ) » dans le nom, ou condition qui n'est remplie que par un niveau d'administration
   (PX, ex. « PX=3|PX=5 » du Surpuissant Chacha de Combat). Un objet qui a aussi une condition de joueur (« …|PX=A ») est gardé. */
function eqReserveMJ(o) {
  if (/\(MJ\)\s*$/i.test(o.n || "")) return true;
  const n = o.c ? eqAnalyserCritere(o.c) : null;
  const queMJ = x => !!x && (x.op === "|" ? queMJ(x.g) && queMJ(x.d) : x.op === "&" ? queMJ(x.g) || queMJ(x.d) : x.code === "PX");
  return queMJ(n);
}
function recevoirEquipements(msg) {
  const d = msg.data;
  equipLu = true;
  bibliothequeEquip = d && d.objets && d.version === EQ_VERSION_DONNEES ? d : null; eqListe = null;
  if (bibliothequeEquip) Object.keys(bibliothequeEquip.objets).forEach(id => { if (eqReserveMJ(bibliothequeEquip.objets[id])) delete bibliothequeEquip.objets[id]; });
  afficherEquipement(); afficherEncyVisible();
}
function equipLancerImport() {
  if (equipImport) return;
  if ((typeof metiersOccupe === "function" && metiersOccupe()) || majAutoEnCours) { equipStatut("Un autre téléchargement est en cours : nouvel essai dans quelques secondes…"); setTimeout(equipLancerImport, 4000); return; }
  const types = [...new Set(Object.values(EQ_CATEGORIES).flatMap(c => c.types))].join(",");
  equipImport = { file: [["eobjets", "eobjets:" + types, "objets"], ["eeffets", "eeffets:", "effets"], ["ecarac", "ecarac:", "caractéristiques"], ["epanos", "epanos:", "panoplies"], ["eruns", "eruns:", "runes de forgemagie"]],
    etape: 0, recu: { eobjets: [], eeffets: [], ecarac: [], epanos: [], eruns: [] }, genre: "" };
  equipEtapeSuivante();
}
function equipEtapeSuivante() {
  const t = equipImport, e = t.file[t.etape];
  if (!e) return equipAssembler();
  t.genre = e[0];
  equipStatut("Téléchargement des " + e[2] + "…");
  notifImages("Équipement : téléchargement des " + e[2] + "…", 100 * t.etape / t.file.length);
  envoyer("importer:" + e[1]);
}
function recevoirImportEquip(msg) {
  const t = equipImport, lignes = (msg.page && msg.page.data) || [];
  lignes.forEach(x => t.recu[t.genre].push(x));
  const pg = msg.page || {}, f = pg.total ? Math.min(1, ((pg.skip || 0) + lignes.length) / pg.total) : 0;
  notifImages("Équipement : " + t.file[t.etape][2] + " · " + Math.round(100 * f) + " %", 100 * (t.etape + f) / t.file.length);
}
function finImportEquip() { equipImport.etape++; setTimeout(equipEtapeSuivante, 300); }
function erreurImportEquip(message) {
  equipImport = null;
  equipStatut("Échec du téléchargement : " + message);
  notifImages("Équipement : échec du téléchargement", 100, 6000);
  afficherEquipement(); afficherEncyVisible();
}
const eqEffet = f => [f.effectId, Number(f.from) || 0, Number(f.to) || 0, f.characteristic, f.category];
function equipAssembler() {
  const r = equipImport.recu, b = { version: EQ_VERSION_DONNEES, date: new Date().toISOString().slice(0, 10), objets: {}, effets: {}, carac: {}, panos: {}, runes: {} };
  r.eobjets.forEach(x => {
    if (!x || !x.id) return;
    const o = { n: frM(x.name), t: x.typeId, l: Number(x.level) || 1, img: x.img || "", s: Number(x.itemSetId) > 0 ? x.itemSetId : 0, c: x.criterions || "", e: (x.effects || []).map(eqEffet) };
    if (x.apCost) o.a = { pa: x.apCost, po: [Number(x.minRange) || 0, Number(x.range) || 0], cc: Number(x.criticalHitProbability) || 0, bcc: Number(x.criticalHitBonus) || 0, deux: !!x.twoHanded };
    if (o.n && !eqReserveMJ(o)) b.objets[x.id] = o;
  });
  r.epanos.forEach(x => { if (x && x.id) b.panos[x.id] = { n: frM(x.name), l: Number(x.level) || 0, b: (x.effects || []).map(l => (l || []).map(eqEffet)) }; });
  const utiles = new Set();
  Object.values(b.objets).forEach(o => o.e.forEach(f => utiles.add(f[0])));
  Object.values(b.panos).forEach(p => p.b.forEach(l => l.forEach(f => utiles.add(f[0]))));
  /* runes : ce que chacune ajoute (effet, valeur) ; leur poids se calcule avec celui de l'effet (w = effectPowerRate du jeu) */
  r.eruns.forEach(x => {
    const e = ((x && x.effects) || []).filter(f => f && f.effectId > 0).map(f => [f.effectId, Math.max(Number(f.from) || 0, Number(f.to) || 0)]).filter(f => f[1] > 0);
    if (x && x.id && e.length) { b.runes[x.id] = { n: frM(x.name), l: Number(x.level) || 1, img: x.img || "", e }; e.forEach(f => utiles.add(f[0])); }
  });
  r.eeffets.forEach(x => { if (x && utiles.has(x.id)) b.effets[x.id] = { d: frM(x.description), c: x.characteristic, op: x.characteristicOperator || "+", w: Number(x.effectPowerRate) || 0 }; });
  r.ecarac.forEach(x => { if (x && x.id >= 0) b.carac[x.id] = { n: frM(x.name), k: x.keyword || "", o: Number(x.order) || 0 }; });
  equipImport = null;
  const nb = Object.keys(b.objets).length;
  if (!nb) { equipStatut("Aucun objet reçu : réessaie plus tard."); notifImages("Équipement : aucun objet reçu", 100, 6000); afficherEquipement(); return; }
  bibliothequeEquip = b; eqListe = null;
  envoyer("equipements-ref:" + JSON.stringify(b));
  notifImages("Équipement : " + nb + " objets enregistrés", 100, 4000);
  equipStatut("");
  afficherEquipement(); afficherEncyVisible();
}
function equipStatut(texte) { const p = document.getElementById("eq-statut"); if (p) { p.textContent = texte; p.hidden = !texte; } }

/* ── Calculs ── */
const eqObjet = id => bibliothequeEquip && bibliothequeEquip.objets[id];
function eqCategorie(o) { return Object.keys(EQ_CATEGORIES).find(k => EQ_CATEGORIES[k].types.includes(o.t)) || ""; }
function eqValeur(f, jet) {
  const a = f[1], b = f[2], plage = b && b !== a;
  let v = !plage ? a : jet === "min" ? Math.min(a, b) : jet === "moy" ? Math.round((a + b) / 2) : Math.max(a, b);
  const def = bibliothequeEquip.effets[f[0]];
  if (def && def.op === "-" && v > 0) v = -v;                          // effet de malus dont la valeur est donnée sans signe
  return v;
}
function eqAjouterEffets(total, effets, jet) {
  effets.forEach(f => { if (f[4] === 2 || f[3] == null || f[3] < 0) return; total[f[3]] = (total[f[3]] || 0) + eqValeur(f, jet); });
}
function eqPanoplies(s) {
  const parSet = {};
  new Set(Object.values(s.objets)).forEach(id => { const o = eqObjet(id); if (o && o.s) (parSet[o.s] = parSet[o.s] || []).push(id); });
  return Object.entries(parSet).map(([sid, ids]) => {
    const p = bibliothequeEquip.panos[sid];
    return { id: Number(sid), nom: p ? p.n : "Panoplie " + sid, nb: ids.length, bonus: p && ids.length >= 2 ? (p.b[ids.length - 1] || []) : [] };
  }).sort((a, b) => b.nb - a.nb);
}
function eqTotaux(s, objets) {
  objets = objets || s.objets;
  const t = {};
  EQ_BASE.forEach(([c]) => { t[c] = (s.base[c] || 0) + (s.parcho[c] || 0); });
  t[1] = 6 + (s.niveau >= 100 ? 1 : 0); t[23] = 3; t[26] = 1; t[48] = 100; t[40] = 1000;
  Object.values(objets).forEach(id => { const o = eqObjet(id); if (o) eqAjouterEffets(t, o.e, s.jet); });
  eqPanoplies(Object.assign({}, s, { objets })).forEach(p => eqAjouterEffets(t, p.bonus, "max"));
  Object.keys(s.exos || {}).forEach(c => { t[c] = (t[c] || 0) + 1; });             // exos de forgemagie
  (s.fm || []).forEach(([c, v]) => { t[c] = (t[c] || 0) + v; });                  // autres bonus de forgemagie
  // valeurs dérivées des caractéristiques (formules usuelles du jeu)
  const f = k => Math.max(0, t[k] || 0);
  t[44] = (t[44] || 0) + f(10) + f(15) + f(13) + f(14);
  t[48] += Math.floor(f(13) / 10);
  t[40] += 5 * f(10);
  t[78] = (t[78] || 0) + Math.floor(f(14) / 10); t[79] = (t[79] || 0) + Math.floor(f(14) / 10);
  [27, 28, 82, 83].forEach(k => { t[k] = (t[k] || 0) + Math.floor(f(12) / 10); });
  t.pv = 50 + 5 * s.niveau + (t[11] || 0);
  return t;
}
function eqNomCarac(c) {
  const x = bibliothequeEquip && bibliothequeEquip.carac[c];
  return (x && x.n) || EQ_NOMS_SECOURS[c] || "Caractéristique " + c;
}
function texteEffet(f) {
  const def = bibliothequeEquip.effets[f[0]];
  const a = f[1], b = f[2], plage = b && b !== a;
  let t = def && def.d ? def.d : "#1{{~1~2 à }}#2 " + eqNomCarac(f[3]);
  const absolu = /-\s*#1/.test(t);
  const n = v => String(absolu ? Math.abs(v) : v);
  t = t.replace(/\{\{~1~2([^}]*)\}\}/g, (_, milieu) => plage ? milieu : "").replace(/\{\{[^}]*\}\}/g, "");
  t = t.replace(/#1/g, n(a)).replace(/#2/g, plage ? n(b) : "").replace(/#3/g, "");
  return t.replace(/\s+/g, " ").trim();
}

/* ── Conditions d'équipement ── */
function eqAnalyserCritere(texte) {
  // « CI>399|CC>399&PL>50 » : & et | de même priorité dans les données, parenthèses possibles
  const jetons = String(texte || "").match(/\(|\)|&|\||[^()&|]+/g) || [];
  let i = 0;
  const expr = () => {
    let gauche = terme();
    while (jetons[i] === "&" || jetons[i] === "|") { const op = jetons[i++]; const droite = terme(); gauche = { op, g: gauche, d: droite }; }
    return gauche;
  };
  const terme = () => {
    if (jetons[i] === "(") { i++; const e = expr(); if (jetons[i] === ")") i++; return e; }
    const brut = (jetons[i++] || "").trim(), m = brut.match(/^([A-Za-z]{2})([<>=!~])(.*)$/);
    return m ? { code: m[1], cmp: m[2], val: m[3] } : { code: "?", brut };
  };
  return jetons.length ? expr() : null;
}
function eqEvaluer(n, s, t) {        // renvoie { ok: true | false | null (inconnu), texte }
  if (!n) return { ok: true, texte: "" };
  if (n.op) {
    const g = eqEvaluer(n.g, s, t), d = eqEvaluer(n.d, s, t);
    const ok = n.op === "&" ? (g.ok === false || d.ok === false ? false : g.ok && d.ok ? true : null)
      : (g.ok === true || d.ok === true ? true : g.ok === false && d.ok === false ? false : null);
    return { ok, texte: g.texte + (n.op === "&" ? " et " : " ou ") + d.texte };
  }
  const comparer = (v, cmp, x) => cmp === ">" ? v > x : cmp === "<" ? v < x : cmp === "=" ? v === x : cmp === "!" ? v !== x : null;
  const signe = { ">": " > ", "<": " < ", "=": " = ", "!": " ≠ ", "~": " ~ " }[n.cmp] || " ";
  const x = Number(n.val);
  if (n.code === "PL") return { ok: comparer(s.niveau, n.cmp, x), texte: "Niveau" + signe + n.val };
  if (n.code[0] === "C" && EQ_CRITERES[n.code[1].toUpperCase()]) {
    const [c, nom] = EQ_CRITERES[n.code[1].toUpperCase()], base = n.code[1] === n.code[1].toLowerCase();
    const v = base ? (s.base[c] || 0) + (s.parcho[c] || 0) : (t[c] || 0);
    return { ok: comparer(v, n.cmp, x), texte: nom + (base ? " de base" : "") + signe + n.val };
  }
  const autres = { PJ: "métier", Pj: "métier", Ps: "alignement", Pa: "niveau d'alignement", PO: "objet possédé", Qa: "quête", Qf: "quête terminée", Qo: "quête en cours", PX: "abonnement", Sc: "succès", BI: "condition particulière", pk: "panoplie" };
  return { ok: null, texte: (autres[n.code] ? autres[n.code] + " " : "") + (n.brut || (n.code + n.cmp + n.val)) + " (à vérifier en jeu)" };
}
function eqProblemes(s) {
  const pb = {}, t = eqTotaux(s), ajouter = (slot, txt) => { (pb[slot] = pb[slot] || []).push(txt); };
  Object.entries(s.objets).forEach(([slot, id]) => {
    const o = eqObjet(id);
    if (!o) { ajouter(slot, "Objet inconnu des données (n° " + id + ")"); return; }
    if (o.l > s.niveau) ajouter(slot, "Niveau " + o.l + " requis");
    if (o.c) {
      const sans = Object.assign({}, s.objets); delete sans[slot];
      const r = eqEvaluer(eqAnalyserCritere(o.c), s, eqTotaux(s, sans));        // la condition se vérifie sans l'objet lui-même
      if (r.ok === false) ajouter(slot, "Condition non remplie : " + r.texte);   // les conditions inconnues (métier, alignement, quête…) restent affichées sur la fiche
    }
  });
  const o1 = s.objets.anneau1, o2 = s.objets.anneau2;
  if (o1 && o1 === o2 && eqObjet(o1) && eqObjet(o1).s) ajouter("anneau2", "Deux anneaux identiques d'une même panoplie ne peuvent pas être portés ensemble");
  const vus = {};
  EQ_EMPLACEMENTS.filter(e => e.cat === "dofus").forEach(e => { const id = s.objets[e.id]; if (!id) return; if (vus[id]) ajouter(e.id, "Ce Dofus ou trophée est déjà équipé"); vus[id] = true; });
  const arme = eqObjet(s.objets.arme);
  if (arme && arme.a && arme.a.deux && s.objets.bouclier) ajouter("bouclier", "Arme à deux mains : pas de bouclier possible");
  return { pb, t };
}

/* ── Affichage ── */
// pictogrammes (caractères colorés, pas d'images du jeu) : [symbole, couleur]
const EQ_ICO = {
  pv: ["♥", "#e5485f"], 1: ["★", "#46a8ff"], 23: ["◆", "#56c86f"], 19: ["◉", "#2cc6b6"], 26: ["✪", "#e0913c"],
  25: ["ϟ", "#f2c230"], 18: ["❢", "#e5484d"], 44: ["➹", "#b874e0"], 48: ["⌕", "#58a4e6"], 40: ["⚖", "#c9c9c9"], 49: ["✚", "#e5484d"],
  78: ["➜", "#7fd05c"], 27: ["⛨", "#46a8ff"], 28: ["⛨", "#56c86f"], 79: ["✋", "#d8b84a"], 82: ["★", "#2f86d9"], 83: ["◆", "#3fa556"],
  124: ["⛨", "#e05656"], 141: ["⛨", "#f2c94a"], 142: ["⛨", "#94b6e6"], 69: ["✧", "#d0a050"], 70: ["✧", "#cfcfcf"], 121: ["⛨", "#e0a656"], 87: ["⛨", "#e5484d"], 85: ["⛨", "#e0913c"],
  86: ["✸", "#e8603a"], 84: ["➔", "#f0923a"], 123: ["✦", "#f2c94a"], 122: ["⚔", "#94b6e6"], 125: ["✊", "#e05656"], 120: ["➶", "#e0a656"],
  16: ["✸", "#cfcfcf"], 92: ["●", "#bdbdbd"], 88: ["▲", "#b5803e"], 89: ["✹", "#ee6a2e"], 90: ["●", "#43a1ea"], 91: ["☁", "#55c674"],
  37: ["●", "#bdbdbd"], 33: ["▲", "#b5803e"], 34: ["✹", "#ee6a2e"], 35: ["●", "#43a1ea"], 36: ["☁", "#55c674"],
  58: ["●", "#bdbdbd"], 54: ["▲", "#b5803e"], 55: ["✹", "#ee6a2e"], 56: ["●", "#43a1ea"], 57: ["☁", "#55c674"], 50: ["↺", "#cfcfcf"],
  11: ["♥", "#e5485f"], 12: ["☾", "#a77ae6"], 10: ["▲", "#b5803e"], 15: ["✹", "#ee6a2e"], 13: ["●", "#43a1ea"], 14: ["☁", "#55c674"]
};
// colonnes du panneau de caractéristiques (gauche, droite), par groupes
const EQ_GROUPES = [        // [catégorie, statistiques, celles du résumé quand elle est repliée]
  ["Principales", [["pv", "Points de vie"], [1, "PA"], [23, "PM"], [19, "Portée"], [26, "Invocations"], [25, "Puissance"], [18, "% Critique"], [44, "Initiative"], [48, "Prospection"], [40, "Pods"], [49, "Soins"]], ["pv", 1, 23, 19]],
  ["Entrave et placement", [[78, "Fuite"], [79, "Tacle"], [27, "Esquive PA"], [82, "Retrait PA"], [28, "Esquive PM"], [83, "Retrait PM"]], [78, 79]],
  ["Dommages", [[16, "Dommages"], [86, "Do critiques"], [92, "Do neutre"], [84, "Do poussée"], [88, "Do terre"], [123, "% Do sorts"], [89, "Do feu"], [122, "% Do armes"], [90, "Do eau"], [125, "% Do mêlée"], [91, "Do air"], [120, "% Do distance"]], [88, 89, 90, 91]],
  ["Résistances", [[87, "Rés. critiques"], [124, "% Rés. mêlée"], [85, "Rés. poussée"], [121, "% Rés. distance"], [141, "% Rés. sorts"], [142, "% Rés. armes"]], []]
];
const EQ_RES = [["Neutre", 37, 58, 92], ["Terre", 33, 54, 88], ["Feu", 34, 55, 89], ["Eau", 35, 56, 90], ["Air", 36, 57, 91]];
const EQ_DEJA_AFFICHEES = new Set(["pv", ...EQ_GROUPES.flatMap(g => g[1].map(x => x[0])), ...EQ_RES.flatMap(r => [r[1], r[2]]), ...EQ_BASE.map(b => b[0])]);
const EQ_SLOTS_GAUCHE = ["chapeau", "cape", "arme", "bouclier", "familier"], EQ_SLOTS_DROITE = ["amulette", "anneau1", "anneau2", "ceinture", "bottes"];
const EQ_EXOS = [[1, "+1 PA"], [23, "+1 PM"], [19, "+1 Portée"]];
const icoCarac = c => { const i = EQ_ICO[c] || ["•", "var(--muted)"]; const s = el("span", "eq-ico", i[0]); s.style.color = i[1]; return s; };

/* Points de caractéristiques : 5 par niveau gagné jusqu'au niveau 200 (995 au niveau 200), et la conversion n'est pas 1 pour 1 :
   - Vitalité : 1 point = 1 Vitalité (Sacrieur : 1 point = 2 Vitalité) ;
   - Sagesse : 3 points = 1 Sagesse ;
   - Force, Intelligence, Chance, Agilité : 1 point par unité jusqu'à 100, 2 jusqu'à 200, 3 jusqu'à 300, 4 au-delà (Sacrieur : 3 points dès le départ). */
const EQ_ELEMENTS = [10, 15, 13, 14];
function eqCoutTotal(c, n, classe) {
  if (c === 11) return classe === "sacrieur" ? Math.ceil(n / 2) : n;
  if (c === 12 || (classe === "sacrieur" && EQ_ELEMENTS.includes(c))) return 3 * n;
  let t = 0; for (let v = 0; v < n; v++) t += v < 100 ? 1 : v < 200 ? 2 : v < 300 ? 3 : 4;
  return t;
}
// valeur la plus haute qu'on obtient avec « pts » points investis dans la caractéristique (le reste n'est pas dépensé)
function eqValeurPourPoints(c, pts, classe) {
  let n = 0;
  while (n < 5000 && eqCoutTotal(c, n + 1, classe) <= pts) n++;
  return n;
}
const eqCoutSuivant = (c, v, classe) => eqCoutTotal(c, v + 1, classe) - eqCoutTotal(c, v, classe);
const eqPointsTotaux = s => 5 * (Math.min(200, s.niveau) - 1);
const eqPointsRestants = s => eqPointsTotaux(s) - EQ_BASE.reduce((n, [c]) => n + eqCoutTotal(c, s.base[c] || 0, s.classe), 0);
function eqRegleCout(c, classe) {
  if (c === 11) return classe === "sacrieur" ? "1 point = 2 Vitalité (Sacrieur)" : "1 point = 1 Vitalité";
  if (c === 12) return "3 points = 1 Sagesse";
  if (classe === "sacrieur") return "3 points = 1 (Sacrieur)";
  return "1 point par unité jusqu'à 100, 2 jusqu'à 200, 3 jusqu'à 300, 4 au-delà";
}

function eqPersoLie(s) { return s.perso ? (etat.groupe || []).find(p => p.id === s.perso) || null : null; }
function eqSuivrePerso(s) {             // un stuff lié à un personnage du groupe reprend sa classe et son niveau
  const p = eqPersoLie(s);
  if (!p) { s.perso = ""; return; }
  if (p.classe) s.classe = p.classe;
  s.niveau = Math.max(1, Math.min(200, Number(p.niveau) || 1));
}

function afficherEquipement() {
  const fm = document.getElementById("forgemagie");                    // la forgemagie lit les mêmes données : à rafraîchir quand elles arrivent
  if (fm && fm.classList.contains("visible") && typeof afficherForgemagie === "function") afficherForgemagie();
  const zone = document.getElementById("eq-contenu");
  if (!zone) return;
  masquerBulle();
  if (!bibliothequeEquip) {
    const carte = el("div", "carte eq-vide");
    carte.append(el("h2", "", "Équipement"), el("p", "note", equipImport ? "Téléchargement en cours…" : equipDemande ? "Les données d'équipement ne sont pas encore sur cet ordinateur. Elles viennent de la base communautaire DofusDB (environ une minute à télécharger, une seule fois)." : "Chargement…"));
    if (equipDemande && !equipImport) {
      const b = el("button", "bouton", "Télécharger les équipements");
      b.type = "button"; b.addEventListener("click", equipLancerImport);
      carte.appendChild(b);
    }
    const st = el("p", "note eq-statut"); st.id = "eq-statut"; st.hidden = true; carte.appendChild(st);
    zone.replaceChildren(carte);
    return;
  }
  const s = stuffActif();
  eqSuivrePerso(s);
  const page = document.querySelector(".parchemin"), haut = page ? page.scrollTop : 0;
  const defil = [".eq-gauche", ".eq-centre"].map(c => { const n = zone.querySelector(c); return n ? n.scrollTop : 0; });
  const statut = el("p", "note eq-statut"); statut.id = "eq-statut"; statut.hidden = true;
  const grille = el("div", "eq-grille");
  if (eqListe) eqListe.remplir(true); else eqListe = listeObjets();      // la liste reste la même carte : recherche et défilement conservés
  grille.append(colonneGauche(s), panneauBuild(s), eqListe.carte);
  zone.replaceChildren(barreStuffs(s), statut, grille);
  majStats(s);
  if (page) page.scrollTop = haut;
  [".eq-gauche", ".eq-centre"].forEach((c, i) => { zone.querySelector(c).scrollTop = defil[i]; });
}
function boutonEq(txt, titre, f, classe) { const b = el("button", classe || "bouton-petit", txt); b.type = "button"; if (titre) b.title = titre; b.addEventListener("click", f); return b; }
function barreStuffs(s) {
  const barre = el("div", "eq-barre");
  const sel = document.createElement("select"); sel.className = "eq-select"; sel.setAttribute("aria-label", "Stuff affiché");
  stuffsListe().forEach(x => { const c = classeDe(x.classe); sel.appendChild(new Option(x.nom + (c ? " · " + c.nom : "") + " · niv. " + x.niveau, x.id)); });
  sel.value = s.id;
  sel.addEventListener("change", () => { etat.stuffActif = sel.value; eqSlotCible = ""; sauver(); afficherEquipement(); });
  const jet = document.createElement("select"); jet.className = "eq-jet"; jet.title = "Valeur retenue pour les objets dont les effets varient";
  [["max", "Jets maximum"], ["moy", "Jets moyens"], ["min", "Jets minimum"]].forEach(([v, t]) => jet.appendChild(new Option(t, v)));
  jet.value = s.jet; jet.addEventListener("change", () => { s.jet = jet.value; sauver(); afficherEquipement(); });
  barre.append(el("span", "eq-lbl", "Mes stuffs"), sel,
    boutonEq("Nouveau", "Créer un stuff vide", () => { const n = normaliserStuffs([{ nom: "Nouveau stuff", niveau: s.niveau, classe: s.classe }])[0]; stuffsListe().push(n); etat.stuffActif = n.id; sauver(); afficherEquipement(); }),
    boutonEq("Dupliquer", "Créer une copie de ce stuff", () => { const n = JSON.parse(JSON.stringify(s)); n.id = uid(); n.nom = (s.nom + " (copie)").slice(0, 60); stuffsListe().push(n); etat.stuffActif = n.id; sauver(); afficherEquipement(); }),
    boutonEq("Supprimer", "Supprimer ce stuff", () => demanderConfirmation("Supprimer le stuff « " + s.nom + " » ?", "Supprimer").then(ok => { if (!ok) return; etat.stuffs = stuffsListe().filter(x => x !== s); etat.stuffActif = ""; sauver(); afficherEquipement(); })),
    el("span", "eq-sep"), jet,
    boutonEq("Exporter", "Copier un code à partager (Discord, amis…)", () => { copierTexte(codeStuff(s)); equipStatut("Code du stuff copié : colle-le où tu veux pour le partager."); }),
    boutonEq("Importer", "Coller le code d'un stuff partagé", () => equipDemanderTexte("Colle le code du stuff", "", v => importerCodeStuff(v), true)),
    boutonEq("Depuis le jeu", "Créer un stuff à partir d'une capture de ta fiche d'équipement (ou du profil d'un joueur)", ouvrirImportJeu),
    boutonEq("Vers l'Atelier", "Ajouter les objets fabricables de ce stuff à la liste de l'Atelier", () => stuffVersAtelier(s)));
  barre.querySelectorAll("button")[6].after(boutonEq("Mettre à jour", "Télécharger à nouveau les objets depuis DofusDB", () => equipLancerImport()));
  return barre;
}

/* Caractéristiques de base : points et parchemins */
function panneauCaracs(s) {
  const carte = el("article", "carte eq-caracs");
  const t = eqTotaux(s), restants = eqPointsRestants(s);
  const tete = el("div", "eq-base-grille");
  const cellule = (classe, enfant) => { const d = el("div", classe); if (enfant) d.append(...[].concat(enfant)); return d; };
  // ligne 1 : pictogrammes, ligne 2 : totaux, ligne 3 : apport des objets
  tete.appendChild(cellule("eq-bg-lbl"));
  EQ_BASE.forEach(([c, nom]) => { const d = cellule("eq-bg-ico", icoCarac(c)); d.title = nom; tete.appendChild(d); });
  tete.appendChild(cellule("eq-bg-lbl"));
  EQ_BASE.forEach(([c]) => { const d = cellule("eq-bg-total"); d.dataset.c = c; d.textContent = t[c] || 0; tete.appendChild(d); });
  tete.appendChild(cellule("eq-bg-lbl", el("small", "", "objets")));
  EQ_BASE.forEach(([c]) => tete.appendChild(cellule("eq-bg-objets", el("span", "", String((t[c] || 0) - (s.base[c] || 0) - (s.parcho[c] || 0))))));
  // ligne 4 : boutons − / +, ligne 5 : points investis, ligne 6 : parchemins
  tete.appendChild(cellule("eq-bg-lbl"));
  EQ_BASE.forEach(([c, nom]) => {
    const d = cellule("eq-bg-pas");
    const changer = (sens, ev) => {
      let n = ev && ev.shiftKey ? 10 : 1, v = s.base[c] || 0;
      while (n-- > 0) {
        if (sens < 0) { if (v <= 0) break; v--; }
        else { if (eqPointsRestants(Object.assign({}, s, { base: Object.assign({}, s.base, { [c]: v }) })) < eqCoutSuivant(c, v, s.classe)) break; v++; }
      }
      if (v) s.base[c] = v; else delete s.base[c];
      sauver(); afficherEquipement();
    };
    const moins = boutonEq("−", "Retirer un point en " + nom + " (Maj : 10)", ev => changer(-1, ev), "eq-pas");
    const plus = boutonEq("+", "Ajouter 1 en " + nom + " : coûte " + eqCoutSuivant(c, s.base[c] || 0, s.classe) + " point(s) · " + eqRegleCout(c, s.classe) + " (Maj : 10 d'un coup)", ev => changer(1, ev), "eq-pas");
    d.append(moins, plus); tete.appendChild(d);
  });
  // coût du prochain point dans chaque caractéristique
  tete.appendChild(cellule("eq-bg-lbl", el("small", "", "coût")));
  EQ_BASE.forEach(([c, nom]) => { const k = eqCoutSuivant(c, s.base[c] || 0, s.classe), d = cellule("eq-bg-cout", el("span", "", k ? k + " pt" + (k > 1 ? "s" : "") : "offert")); d.title = nom + " : " + eqRegleCout(c, s.classe) + " (investi : " + eqCoutTotal(c, s.base[c] || 0, s.classe) + " points)"; tete.appendChild(d); });
  // points investis : on saisit des points, la caractéristique obtenue est calculée palier par palier, le surplus reste à répartir
  const pts = cellule("eq-bg-lbl eq-bg-pts" + (restants < 0 ? " ko" : ""), [el("strong", "", String(restants)), el("small", "", " pts")]);
  pts.title = (restants < 0 ? "Trop de points répartis pour ce niveau. " : "Points restant à répartir : saisis à droite les points à investir dans chaque caractéristique. ") + "5 points par niveau gagné : " + eqPointsTotaux(s) + " au niveau " + s.niveau + ". PA : 6, +1 au niveau 100.";
  tete.appendChild(pts);
  EQ_BASE.forEach(([c, nom]) => {
    const investi = eqCoutTotal(c, s.base[c] || 0, s.classe);
    const x = document.createElement("input"); x.type = "number"; x.min = 0; x.value = investi; x.className = "eq-bg-champ eq-bg-investi";
    x.title = nom + " : points de caractéristiques à investir. La valeur obtenue est calculée automatiquement (" + eqRegleCout(c, s.classe) + ") ; ce qui ne suffit pas pour une unité de plus reste à répartir ailleurs.";
    x.addEventListener("change", () => {
      const dispo = eqPointsRestants(s) + investi;
      const voulu = Math.max(0, Math.floor(Number(x.value) || 0)), pts = Math.min(voulu, Math.max(0, dispo));
      const v = eqValeurPourPoints(c, pts, s.classe);
      if (v) s.base[c] = v; else delete s.base[c];
      sauver(); afficherEquipement();
      const utilise = eqCoutTotal(c, v, s.classe);
      equipStatut(nom + " : " + v + " pour " + utilise + " point" + (utilise > 1 ? "s" : "") + (voulu > pts ? " (seulement " + pts + " disponibles)" : "") +
        (pts > utilise ? " · " + (pts - utilise) + " point" + (pts - utilise > 1 ? "s" : "") + " de surplus laissé" + (pts - utilise > 1 ? "s" : "") + " à répartir" : "") + " · " + eqPointsRestants(s) + " restant" + (eqPointsRestants(s) > 1 ? "s" : "") + ".");
    });
    tete.appendChild(cellule("", x));
  });
  const champ = (o, c, plafond, titre) => {
    const x = document.createElement("input"); x.type = "number"; x.min = 0; x.max = plafond; x.value = o[c] || 0; x.className = "eq-bg-champ"; x.title = titre;
    x.addEventListener("change", () => { const n = Math.max(0, Math.min(plafond, Math.floor(Number(x.value) || 0))); if (n) o[c] = n; else delete o[c]; sauver(); afficherEquipement(); });
    return x;
  };
  const base = cellule("eq-bg-lbl", el("small", "", "base")); base.title = "Valeur de base obtenue (modifiable directement)";
  tete.appendChild(base);
  EQ_BASE.forEach(([c, nom]) => tete.appendChild(cellule("", champ(s.base, c, 2000, nom + " : valeur investie avec les points de caractéristiques"))));
  const parcho = cellule("eq-bg-lbl", el("span", "eq-ico eq-parcho", "📜")); parcho.title = "Parchemins de caractéristiques (100 au maximum)";
  tete.appendChild(parcho);
  EQ_BASE.forEach(([c, nom]) => tete.appendChild(cellule("", champ(s.parcho, c, 100, nom + " : parchemins"))));
  const raccourcis = el("div", "eq-bg-raccourcis");
  raccourcis.append(
    boutonEq("Parchotter tout (100)", "Met 100 en parchemins dans les six caractéristiques", () => { EQ_BASE.forEach(([c]) => { s.parcho[c] = 100; }); sauver(); afficherEquipement(); }, "eq-lien"),
    boutonEq("Remettre les points à zéro", "Efface la répartition des points de caractéristiques", () => { s.base = {}; sauver(); afficherEquipement(); }, "eq-lien"));
  carte.append(tete, raccourcis);
  return carte;
}
/* Lignes cliquables « nom à gauche, résumé à droite » : le détail s'ouvre juste en dessous, une seule à la fois : la colonne garde sa hauteur */
let eqOuverte = "";
function ligneDepliante(carte, cle, nom, resume, detail) {
  const bloc = el("div", "eq-pli"), ouvert = eqOuverte === carte + cle;
  const tete = boutonEq("", "", () => {
    const ouvrir = eqOuverte !== carte + cle;
    eqOuverte = ouvrir ? carte + cle : "";
    document.querySelectorAll(".eq-pli").forEach(b => { const o = ouvrir && b === bloc; b.classList.toggle("ouvert", o); b.firstElementChild.setAttribute("aria-expanded", String(o)); });
    if (ouvrir) bloc.scrollIntoView({ block: "nearest" });
  }, "eq-pli-tete");
  tete.setAttribute("aria-expanded", String(ouvert));
  bloc.classList.toggle("ouvert", ouvert);
  const droite = el("span", "eq-pli-resume"); droite.append(...resume);
  tete.append(el("span", "eq-pli-nom", nom), droite, el("span", "eq-pli-signe"));
  const corps = el("div", "eq-pli-corps"); corps.append(...detail);
  bloc.append(tete, corps);
  return bloc;
}
/* Colonne de gauche : caractéristiques, statistiques par catégories, puis panoplies */
function colonneGauche(s) {
  const col = el("div", "eq-gauche");
  const stats = el("article", "carte eq-stats"), corps = el("div", ""); corps.id = "eq-stats-corps";
  stats.append(el("h3", "", "Statistiques"), corps);
  const panos = el("article", "carte eq-panos"), actives = eqPanoplies(s).filter(p => p.nb >= 2);
  panos.appendChild(el("h3", "", "Bonus de panoplie"));
  if (!actives.length) panos.appendChild(el("p", "note", "Aucune panoplie active : il faut au moins 2 objets de la même."));
  const liste = el("div", "");
  actives.forEach(p => {
    const ul = el("ul", "eq-effets");
    p.bonus.forEach(f => { const li = el("li", ""); li.append(icoCarac(f[3]), document.createTextNode(" " + texteEffet(f, "max"))); ul.appendChild(li); });
    liste.appendChild(ligneDepliante("panos", String(p.id), p.nom, [p.nb + " objets"], [p.bonus.length ? ul : el("p", "note", "Pas de bonus à ce nombre d'objets.")]));
  });
  panos.appendChild(liste);
  col.append(panneauCaracs(s), stats, panos);
  return col;
}
function majStats(s) {
  const corps = document.getElementById("eq-stats-corps");
  if (!corps) return;
  const t = eqTotaux(s);
  let comp = null;
  if (equipSurvol) {
    const o = eqObjet(equipSurvol);
    if (o && !Object.values(s.objets).includes(equipSurvol)) { const essai = Object.assign({}, s.objets), slot = emplacementLibre(s, eqCategorie(o)); if (slot) { essai[slot] = equipSurvol; comp = eqTotaux(s, essai); } }
  }
  const val = (x, c) => c === "pv" ? x.pv : x[c] || 0;
  const delta = c => { const d = comp ? val(comp, c) - val(t, c) : 0; return d ? el("span", "eq-delta " + (d > 0 ? "plus" : "moins"), (d > 0 ? "+" : "") + d) : el("span", "eq-delta"); };
  const ligne = (c, nom) => { const li = el("li", val(t, c) ? "" : "zero"); li.append(icoCarac(c), el("span", "eq-stat-nom", nom), el("span", "eq-stat-val", String(val(t, c))), delta(c)); return li; };
  const change = cs => { const d = comp ? cs.map(c => val(comp, c) - val(t, c)) : []; return [[d.filter(x => x > 0).length, "plus", "▲"], [d.filter(x => x < 0).length, "moins", "▼"]].filter(x => x[0]).map(([n, k, f]) => el("span", "eq-delta " + k, f + n)); };
  const liste = l => { const ul = el("ul", "eq-stat-liste"); l.forEach(([c, n]) => ul.appendChild(ligne(c, n))); return ul; };
  const resume = (cs, tous) => [...change(tous), ...cs.map(c => { const x = el("span", "eq-mini"); x.append(icoCarac(c), String(val(t, c))); return x; })];
  // résistances par élément : % puis fixe
  const res = el("div", "eq-res");
  EQ_RES.forEach(([nom, pc, fixe, ico]) => {
    const d = el("div", "eq-res-col"); d.title = "Résistances " + nom.toLowerCase();
    const p = el("strong", "", val(t, pc) + " %"), f = el("span", "", String(val(t, fixe)));
    d.append(icoCarac(ico), p, f);
    if (comp) { const dp = val(comp, pc) - val(t, pc), df = val(comp, fixe) - val(t, fixe); d.appendChild(el("span", "eq-delta " + (dp + df > 0 ? "plus" : "moins"), [dp ? (dp > 0 ? "+" : "") + dp + " %" : "", df ? (df > 0 ? "+" : "") + df : ""].filter(Boolean).join(" · "))); }
    res.appendChild(d);
  });
  const autres = [...new Set(Object.keys(t).concat(comp ? Object.keys(comp) : []))].map(k => isNaN(k) ? k : Number(k))
    .filter(k => !EQ_DEJA_AFFICHEES.has(k) && (val(t, k) || (comp && val(comp, k))));
  const blocs = EQ_GROUPES.map(([nom, l, cs]) => {
    const tous = l.map(x => x[0]);
    if (nom !== "Résistances") return ligneDepliante("stats", nom, nom, resume(cs, tous), [liste(l)]);
    const mini = EQ_RES.map(([n, pc, , ico]) => { const x = el("span", "eq-mini"); x.title = n; x.append(icoCarac(ico), String(val(t, pc))); return x; });
    return ligneDepliante("stats", nom, nom, [...change(tous.concat(EQ_RES.flatMap(x => [x[1], x[2]]))), ...mini], [res, liste(l)]);
  });
  blocs.push(ligneDepliante("stats", "Autres", "Autres", [...change(autres), String(autres.length)], [autres.length ? liste(autres.map(c => [c, eqNomCarac(c)])) : el("p", "note", "Aucune autre statistique sur ce stuff.")]));
  const alertes = [];
  if (t[1] > 12) alertes.push("Plus de 12 PA : le jeu plafonne les PA à 12.");
  if (t[23] > 6) alertes.push("Plus de 6 PM : le jeu plafonne les PM à 6.");
  corps.replaceChildren(...blocs, ...alertes.map(a => el("p", "eq-alerte-texte", a)));
  document.querySelectorAll(".eq-bg-total").forEach(d => {
    const c = Number(d.dataset.c), dd = comp ? val(comp, c) - val(t, c) : 0;
    d.replaceChildren(document.createTextNode(String(val(t, c))));
    if (dd) d.appendChild(el("span", "eq-delta " + (dd > 0 ? "plus" : "moins"), (dd > 0 ? "+" : "") + dd));
  });
}

/* Colonne centrale : infos du build (nom, classe, personnage lié, niveau, forgemagie) et emplacements */
function panneauBuild(s) {
  const col = el("div", "eq-centre");
  const infos = el("article", "carte eq-infos");
  const l1 = el("div", "eq-infos-ligne");
  const med = medaillonGarde("eq-medaillon", s.classe);
  const nom = document.createElement("input"); nom.className = "eq-nom-build"; nom.value = s.nom; nom.placeholder = "Nom du build"; nom.maxLength = 60;
  nom.addEventListener("change", () => { s.nom = nom.value.trim().slice(0, 60) || "Stuff"; sauver(); afficherEquipement(); });
  const lie = eqPersoLie(s);
  const niv = document.createElement("input"); niv.type = "number"; niv.min = 1; niv.max = 200; niv.value = s.niveau; niv.className = "eq-niveau";
  niv.disabled = !!lie; niv.title = lie ? "Niveau repris du personnage lié" : "Niveau du personnage pour ce stuff";
  niv.addEventListener("change", () => { s.niveau = Math.max(1, Math.min(200, Math.floor(Number(niv.value) || 200))); sauver(); afficherEquipement(); });
  l1.append(med, nom, el("span", "eq-lbl", "Niv."), niv);
  const l2 = el("div", "eq-infos-ligne");
  const cls = document.createElement("select"); cls.className = "eq-classe"; cls.disabled = !!(lie && lie.classe);
  cls.title = cls.disabled ? "Classe reprise du personnage lié" : "Classe de ce stuff";
  cls.appendChild(new Option("Classe : aucune", ""));
  CLASSES.forEach(c => cls.appendChild(new Option(c.nom, c.id)));
  cls.value = classeDe(s.classe) ? s.classe : "";
  cls.addEventListener("change", () => { s.classe = cls.value; sauver(); afficherEquipement(); });
  const perso = document.createElement("select"); perso.className = "eq-perso-lie"; perso.title = "Lier ce stuff à un personnage de ton groupe : sa classe et son niveau seront suivis";
  perso.appendChild(new Option("Personnage lié : aucun", ""));
  (etat.groupe || []).forEach(p => { const c = classeDe(p.classe); perso.appendChild(new Option(p.nom + (c ? " · " + c.nom : "") + " · niv. " + (p.niveau || 1), p.id)); });
  perso.value = lie ? lie.id : "";
  perso.addEventListener("change", () => { s.perso = perso.value; eqSuivrePerso(s); sauver(); afficherEquipement(); });
  l2.append(cls, perso);
  // forgemagie globale : exos PA / PM / PO et bonus libres
  const fm = el("div", "eq-fm");
  EQ_EXOS.forEach(([c, txt]) => {
    const b = boutonEq("", "Exo " + txt + " (forgemagie) sur un des objets", () => { s.exos[c] = s.exos[c] ? 0 : 1; if (!s.exos[c]) delete s.exos[c]; sauver(); afficherEquipement(); }, "eq-exo" + (s.exos[c] ? " actif" : ""));
    b.append(document.createTextNode(txt + " "), icoCarac(c)); fm.appendChild(b);
  });
  const fmCarac = document.createElement("select"); fmCarac.className = "eq-fm-carac";
  const choix = Object.keys(bibliothequeEquip.carac).map(Number).filter(c => EQ_ICO[c] && c !== 0).map(c => [c, eqNomCarac(c)]).sort((a, b) => a[1].localeCompare(b[1], "fr"));
  choix.forEach(([c, n]) => fmCarac.appendChild(new Option(n, c)));
  fmCarac.value = "11";
  const fmVal = document.createElement("input"); fmVal.type = "number"; fmVal.value = 1; fmVal.className = "eq-fm-val";
  const fmAjout = boutonEq("Ajouter", "Ajouter ce bonus de forgemagie au stuff", () => { const v = Math.floor(Number(fmVal.value) || 0); if (!v) return; s.fm.push([Number(fmCarac.value), v]); sauver(); afficherEquipement(); }, "bouton-petit");
  const fmLigne = el("div", "eq-fm-ligne"); fmLigne.append(fmCarac, fmVal, fmAjout);
  const puces = el("div", "eq-fm-puces");
  s.fm.forEach(([c, v], i) => { const p = boutonEq("", "Retirer ce bonus", () => { s.fm.splice(i, 1); sauver(); afficherEquipement(); }, "eq-puce"); p.append(icoCarac(c), document.createTextNode((v > 0 ? "+" : "") + v + " " + eqNomCarac(c) + " ✕")); puces.appendChild(p); });
  const fmBloc = el("div", "eq-fm-bloc"), fmRang = el("div", "eq-fm-rang"); fmRang.append(el("span", "eq-lbl", "Forgemagie"), fm, fmLigne); fmBloc.append(fmRang, puces);
  const ligneHaut = el("div", "eq-infos-haut"); ligneHaut.append(l1, l2);
  infos.append(ligneHaut, fmBloc);

  // poupée : 5 emplacements à gauche, l'illustration de la classe au centre, 5 à droite, les Dofus en dessous
  const { pb } = eqProblemes(s);
  const poupee = el("article", "carte eq-poupee");
  const gauche = el("div", "eq-col-slots"), droite = el("div", "eq-col-slots"), centre = el("div", "eq-scene");
  EQ_SLOTS_GAUCHE.forEach(id => gauche.appendChild(caseSlot(s, id, pb)));
  EQ_SLOTS_DROITE.forEach(id => droite.appendChild(caseSlot(s, id, pb)));
  const c = classeDe(s.classe);
  const grand = medaillonGarde("eq-grand-medaillon", s.classe);
  centre.append(grand, el("strong", "eq-scene-nom", c ? c.nom : "Aucune classe"), el("span", "eq-scene-sous", lie ? "lié à " + lie.nom : "niveau " + s.niveau));
  const haut = el("div", "eq-poupee-haut"); haut.append(gauche, centre, droite);
  const dofus = el("div", "eq-dofus");
  EQ_EMPLACEMENTS.filter(e => e.cat === "dofus").forEach(e => dofus.appendChild(caseSlot(s, e.id, pb)));
  poupee.append(haut, dofus);

  // conditions et note
  const suite = el("article", "carte eq-suite");
  const textes = Object.entries(pb).flatMap(([slot, l]) => l.map(x => (eqObjet(s.objets[slot]) || {}).n + " : " + x));
  if (textes.length) { const ul = el("ul", "eq-problemes"); textes.forEach(x => ul.appendChild(el("li", "", x))); suite.appendChild(ul); }
  else if (Object.keys(s.objets).length) suite.appendChild(el("p", "note eq-ok", "✓ Conditions d'équipement remplies"));
  const note = document.createElement("textarea"); note.className = "eq-note"; note.value = s.note; note.maxLength = 1000; note.placeholder = "Idées, sorts joués, objets à viser…";
  note.addEventListener("change", () => { s.note = note.value.slice(0, 1000); sauver(); });
  suite.appendChild(note);
  col.append(infos, poupee, suite);
  return col;
}
function caseSlot(s, slotId, pb) {
  const e = EQ_EMPLACEMENTS.find(x => x.id === slotId), id = s.objets[slotId], o = id && eqObjet(id), c = EQ_CATEGORIES[e.cat];
  const b = el("div", "eq-slot eq-cat-" + e.cat + (o ? " plein" : "") + (pb[slotId] ? " probleme" : "") + (eqSlotCible === slotId ? " cible" : ""));
  b.tabIndex = 0; b.dataset.slot = slotId;
  b.title = (o && pb[slotId] ? "⚠ " + pb[slotId].join("\n⚠ ") + "\n" : "") + (o ? "Clic : choisir un autre objet · clic droit : retirer · glisser : déplacer" : c.nom + " : clique pour choisir un objet, ou glisse-en un ici");
  if (o) b.appendChild(iconeSlot(slotId, o.img));
  else b.appendChild(el("span", "eq-slot-vide", c.nom.split(" /")[0]));
  if (pb[slotId]) b.appendChild(el("span", "eq-alerte", "!"));
  b.addEventListener("mouseenter", () => { if (o && !eqDrag) montrerBulle(s, id, b, false); });
  b.addEventListener("mouseleave", masquerBulle);
  b.addEventListener("mousedown", ev => { if (o) eqDebutGlisser(ev, { type: "slot", slot: slotId }, o.img, e.cat); });
  b.addEventListener("click", () => { if (Date.now() - eqFinGlisser < 250) return; choisirSlot(slotId); });
  b.addEventListener("keydown", ev => { if (ev.key === "Enter") choisirSlot(slotId); if (ev.key === "Delete" && o) retirerSlot(slotId); });
  b.addEventListener("contextmenu", ev => { ev.preventDefault(); if (o) retirerSlot(slotId); });
  return b;
}
// icônes des emplacements gardées d'un affichage à l'autre : pas de rechargement ni de clignotement
const eqIconesSlots = new Map();
function iconeSlot(slotId, url) {
  const cle = slotId + "|" + url;
  let img = eqIconesSlots.get(cle);
  if (!img) { img = iconeObjet(url); img.draggable = false; eqIconesSlots.set(cle, img); }
  return img;
}
const eqMedaillons = new Map();
function medaillonGarde(variante, classe) {
  const cle = variante + "|" + (classe || "");
  let n = eqMedaillons.get(cle);
  if (!n) { n = el("div", "medaillon " + variante); remplirMedaillon(n, classe); eqMedaillons.set(cle, n); }
  return n;
}
function retirerSlot(slotId) { const s = stuffActif(); delete s.objets[slotId]; sauver(); afficherEquipement(); }
// emplacement choisi : la liste se limite à sa catégorie et un double-clic sur un objet l'y place
function choisirSlot(slotId) {
  eqSlotCible = eqSlotCible === slotId ? "" : slotId;
  const e = EQ_EMPLACEMENTS.find(x => x.id === slotId);
  equipFiltreCat = eqSlotCible ? e.cat : "";
  document.querySelectorAll(".eq-slot").forEach(b => b.classList.toggle("cible", b.dataset.slot === eqSlotCible));
  if (eqListe) eqListe.remplir(true);
}
function nomSlot(slotId) {
  const e = EQ_EMPLACEMENTS.find(x => x.id === slotId), memes = EQ_EMPLACEMENTS.filter(x => x.cat === e.cat);
  return EQ_CATEGORIES[e.cat].nom.split(" /")[0] + (memes.length > 1 ? " " + (memes.indexOf(e) + 1) : "");
}

/* Glisser-déposer à la souris (le glisser du navigateur est intercepté par la fenêtre Tauri sous Windows) */
let eqDrag = null, eqFinGlisser = 0;
function eqDebutGlisser(ev, source, img, cat) {
  if (ev.button !== 0) return;
  ev.preventDefault();                      // pas de sélection de texte ni de glisser d'image du navigateur
  eqDrag = { source, img, cat, x: ev.clientX, y: ev.clientY, actif: false };
}
function eqSousCurseur(ev) {
  const n = document.elementFromPoint(ev.clientX, ev.clientY);
  return { slot: n && n.closest(".eq-slot"), liste: n && n.closest(".eq-liste") };
}
document.addEventListener("mousemove", ev => {
  const d = eqDrag;
  if (!d) return;
  if (!d.actif) {
    if (Math.hypot(ev.clientX - d.x, ev.clientY - d.y) < 6) return;
    d.actif = true;
    masquerBulle();
    d.fantome = el("div", "eq-fantome");
    if (d.img) { const i = iconeObjet(d.img); i.draggable = false; d.fantome.appendChild(i); }
    document.body.appendChild(d.fantome);
    document.body.classList.add("eq-glisse-" + d.cat);
    if (d.source.type === "slot") document.body.classList.add("eq-retrait-possible");
  }
  d.fantome.style.left = ev.clientX + "px"; d.fantome.style.top = ev.clientY + "px";
  const { slot } = eqSousCurseur(ev);
  document.querySelectorAll(".eq-slot.survol").forEach(b => { if (b !== slot) b.classList.remove("survol"); });
  if (slot) slot.classList.add("survol");
});
function eqArreterGlisser() {
  const d = eqDrag; eqDrag = null;
  if (!d || !d.actif) return d;
  if (d.fantome) d.fantome.remove();
  document.body.classList.remove("eq-glisse-" + d.cat, "eq-retrait-possible");
  document.querySelectorAll(".eq-slot.survol").forEach(b => b.classList.remove("survol"));
  eqFinGlisser = Date.now();
  return d;
}
document.addEventListener("mouseup", ev => {
  const d = eqArreterGlisser();
  if (!d || !d.actif) return;
  const { slot, liste } = eqSousCurseur(ev), s = stuffActif(), vers = slot && slot.dataset.slot;
  if (d.source.type === "objet") { if (vers) equiper(s, d.source.id, vers); return; }
  const depuis = d.source.slot;
  if (vers && vers !== depuis) {
    const de = EQ_EMPLACEMENTS.find(x => x.id === depuis), a = EQ_EMPLACEMENTS.find(x => x.id === vers);
    if (de.cat !== a.cat) { equipStatut("Cet objet ne va pas dans cet emplacement (" + EQ_CATEGORIES[a.cat].nom + ")."); return; }
    const tmp = s.objets[vers]; s.objets[vers] = s.objets[depuis]; if (tmp) s.objets[depuis] = tmp; else delete s.objets[depuis];
    sauver(); afficherEquipement();
  } else if (!vers && liste) retirerSlot(depuis);       // déposé sur la liste : retiré du stuff
});
window.addEventListener("blur", eqArreterGlisser);
document.addEventListener("keydown", ev => { if (ev.key === "Escape" && eqDrag) eqArreterGlisser(); });

/* Colonne de droite : liste des objets (recherche par nom, filtre par emplacement et par caractéristiques, glisser-déposer)
   La carte est gardée d'un affichage à l'autre : la recherche, les filtres et la position dans la liste restent en place. */
const EQ_FILTRE_GROUPES = [
  ["Caractéristiques primaires", [[1, "PA"], [23, "PM"], [19, "Portée"], [26, "Invocations"], [11, "Vitalité"], [10, "Force"], [15, "Intelligence"], [13, "Chance"], [14, "Agilité"], [12, "Sagesse"], [25, "Puissance"], [18, "Critique"]]],
  ["Caractéristiques secondaires", [[79, "Tacle"], [78, "Fuite"], [82, "Retrait PA"], [27, "Esquive PA"], [83, "Retrait PM"], [28, "Esquive PM"], [44, "Initiative"], [49, "Soins"], [48, "Prospection"], [40, "Pods"]]],
  ["Dommages", [[16, "Dommages"], [92, "Neutre"], [88, "Terre"], [89, "Feu"], [90, "Eau"], [91, "Air"], [86, "Critiques"], [84, "Poussée"], [50, "Renvoi"], [70, "Dommages pièges"], [69, "Puissance pièges"], [123, "Sorts (%)"], [122, "Armes (%)"], [125, "Mêlée (%)"], [120, "Distance (%)"]]],
  ["Résistances", [[58, "Neutre (fixe)"], [37, "Neutre (%)"], [54, "Terre (fixe)"], [33, "Terre (%)"], [55, "Feu (fixe)"], [34, "Feu (%)"], [56, "Eau (fixe)"], [35, "Eau (%)"], [57, "Air (fixe)"], [36, "Air (%)"], [87, "Critiques (fixe)"], [85, "Poussée (fixe)"], [141, "Sorts (%)"], [142, "Armes (%)"], [124, "Mêlée (%)"], [121, "Distance (%)"]]]
];
const eqFiltres = { texte: "", caracs: [], min: 1, max: 200, equipables: true, replies: {} };
let eqListe = null, eqSlotCible = "";
function nomFiltreCarac(c) {
  for (const [titre, l] of EQ_FILTRE_GROUPES) { const x = l.find(y => y[0] === c); if (x) return (titre === "Résistances" ? "Rés. " : titre === "Dommages" && c !== 16 ? "Do " : "") + x[1]; }
  return eqNomCarac(c);
}
function listeObjets() {
  const carte = el("article", "carte eq-liste");
  carte.appendChild(el("h3", "", "Objets"));
  const champ = document.createElement("input"); champ.type = "search"; champ.placeholder = "Rechercher par nom"; champ.className = "eq-recherche";
  const cat = document.createElement("select"); cat.appendChild(new Option("Tous les emplacements", ""));
  Object.entries(EQ_CATEGORIES).forEach(([k, c]) => cat.appendChild(new Option(c.nom, k)));
  // caractéristiques à mettre en avant : cases à cocher par groupes repliables
  const choixCar = el("div", "eq-car");
  const bouton = boutonEq("", "Afficher seulement les objets qui ont ces caractéristiques, triés par leur valeur", () => { panneau.hidden = !panneau.hidden; }, "eq-car-bouton");
  const panneau = el("div", "eq-car-panneau"); panneau.hidden = true;
  const presentes = new Set(); Object.values(bibliothequeEquip.objets).forEach(o => o.e.forEach(f => { if (f[4] !== 2 && f[3] >= 0) presentes.add(f[3]); }));
  const dejaGroupees = new Set(EQ_FILTRE_GROUPES.flatMap(g => g[1].map(x => x[0])));
  const groupes = EQ_FILTRE_GROUPES.map(([t, l]) => [t, l.filter(x => presentes.has(x[0]))]);
  const autres = [...presentes].filter(c => !dejaGroupees.has(c)).map(c => [c, eqNomCarac(c)]).sort((a, b) => a[1].localeCompare(b[1], "fr"));
  if (autres.length) groupes.push(["Autres", autres]);
  const cases = [];
  groupes.forEach(([titre, l]) => {
    const g = el("div", "eq-car-groupe" + (eqFiltres.replies[titre] ? " replie" : ""));
    const tete = boutonEq("", "Replier ou déplier", () => { eqFiltres.replies[titre] = !eqFiltres.replies[titre]; g.classList.toggle("replie"); }, "eq-car-titre");
    tete.append(el("span", "", titre), el("span", "eq-car-signe"));
    const ul = el("ul", "");
    l.forEach(([c, nom]) => {
      const li = el("li", ""), lbl = el("label", ""), x = document.createElement("input");
      x.type = "checkbox"; x.value = c; x.checked = eqFiltres.caracs.includes(c);
      x.addEventListener("change", () => { eqFiltres.caracs = cases.filter(k => k.checked).map(k => Number(k.value)); remplir(); });
      cases.push(x);
      lbl.append(x, icoCarac(c), el("span", "", nom)); li.appendChild(lbl); ul.appendChild(li);
    });
    g.append(tete, ul); panneau.appendChild(g);
  });
  const vider = boutonEq("Tout décocher", "", () => { cases.forEach(k => { k.checked = false; }); eqFiltres.caracs = []; remplir(); }, "eq-lien");
  panneau.appendChild(vider);
  choixCar.append(bouton, panneau);
  document.addEventListener("mousedown", ev => { if (!panneau.hidden && !choixCar.contains(ev.target)) panneau.hidden = true; });
  const min = document.createElement("input"), max = document.createElement("input");
  [min, max].forEach((x, i) => { x.type = "number"; x.min = 1; x.max = 200; x.value = i ? eqFiltres.max : eqFiltres.min; x.className = "eq-borne"; x.title = i ? "Niveau maximum" : "Niveau minimum"; });
  const eqp = document.createElement("input"); eqp.type = "checkbox"; eqp.checked = eqFiltres.equipables;
  const lblEq = el("label", "eq-case"); lblEq.append(eqp, document.createTextNode(" Jusqu'au niveau du stuff"));
  const ligne2 = el("div", "eq-filtres"); ligne2.append(el("span", "eq-lbl", "Niveau"), min, el("span", "eq-lbl", "à"), max, lblEq);
  const cible = el("div", "eq-cible"); cible.hidden = true;
  const ul = el("ul", "eq-resultats"), compte = el("p", "note eq-compte");
  const remplir = garderPosition => {
    const s = stuffActif();
    cat.value = equipFiltreCat;
    eqFiltres.texte = champ.value; eqFiltres.equipables = eqp.checked;
    eqFiltres.min = Math.max(1, Number(min.value) || 1); eqFiltres.max = Math.min(200, Number(max.value) || 200);
    const n = eqFiltres.caracs.length;
    bouton.replaceChildren(document.createTextNode(n ? "Caractéristiques : " + eqFiltres.caracs.map(nomFiltreCarac).join(", ") : "Toutes les caractéristiques"), el("span", "eq-car-fleche", "▾"));
    if (eqSlotCible) {
      cible.hidden = false;
      const x = boutonEq("✕", "Ne plus cibler cet emplacement", () => choisirSlot(eqSlotCible), "eq-cible-x");
      cible.replaceChildren(el("span", "", "Emplacement choisi : " + nomSlot(eqSlotCible) + ". Double-clique sur un objet pour l'y mettre."), x);
    } else cible.hidden = true;
    const t = norm(champ.value.trim()), types = equipFiltreCat ? EQ_CATEGORIES[equipFiltreCat].types : null;
    const plafond = eqp.checked ? Math.min(eqFiltres.max, s.niveau) : eqFiltres.max;
    let res = Object.entries(bibliothequeEquip.objets).filter(([, o]) => (!types || types.includes(o.t)) && o.l >= eqFiltres.min && o.l <= plafond && (!t || norm(o.n).includes(t)));
    const valeur = (o, c) => o.e.reduce((v, f) => f[3] === c && f[4] !== 2 ? v + eqValeur(f, s.jet) : v, 0);
    if (n) {
      res = res.map(([id, o]) => [id, o, eqFiltres.caracs.map(c => [c, valeur(o, c)])]).filter(r => r[2].every(v => v[1] > 0));
      res.sort((a, b) => b[2].reduce((v, x) => v + x[1], 0) - a[2].reduce((v, x) => v + x[1], 0) || b[1].l - a[1].l);
    } else res.sort((a, b) => b[1].l - a[1].l || a[1].n.localeCompare(b[1].n, "fr"));
    compte.textContent = res.length + " objet" + (res.length > 1 ? "s" : "") + (res.length > 150 ? " (150 premiers affichés)" : "") + " · glisse-les sur un emplacement ou double-clique";
    const pos = ul.scrollTop;
    ul.replaceChildren(...res.slice(0, 150).map(([id, o, v]) => ligneObjet(Number(id), o, s, v || null)));
    ul.scrollTop = garderPosition ? pos : 0;
  };
  champ.addEventListener("input", () => remplir());
  [min, max].forEach(x => x.addEventListener("input", () => remplir()));
  eqp.addEventListener("change", () => remplir());
  cat.addEventListener("change", () => { equipFiltreCat = cat.value; if (eqSlotCible && EQ_EMPLACEMENTS.find(e => e.id === eqSlotCible).cat !== cat.value) { eqSlotCible = ""; document.querySelectorAll(".eq-slot.cible").forEach(b => b.classList.remove("cible")); } remplir(); });
  const ligne = el("div", "eq-filtres"); ligne.append(cat);
  carte.append(champ, ligne, choixCar, ligne2, cible, compte, ul);
  remplir();
  return { carte, remplir };
}
function ligneObjet(id, o, s, valeurs) {
  const li = el("li", "eq-objet");
  li.tabIndex = 0;
  const nom = el("span", "eq-nom"); nom.append(el("strong", "", o.n), el("small", "", (EQ_CATEGORIES[eqCategorie(o)] || {}).nom + " · niv. " + o.l + (o.l > s.niveau ? " · trop haut" : "")));
  const ico = iconeObjet(o.img); ico.draggable = false;
  li.append(ico, nom);
  if (valeurs) { const v = el("span", "eq-vals"); valeurs.forEach(([c, x]) => { const p = el("span", "eq-val"); p.append(icoCarac(c), document.createTextNode((x > 0 ? "+" : "") + x)); v.appendChild(p); }); li.appendChild(v); }
  if (o.l > s.niveau) li.classList.add("trop-haut");
  li.addEventListener("mousedown", ev => eqDebutGlisser(ev, { type: "objet", id }, o.img, eqCategorie(o)));
  li.addEventListener("dblclick", () => equiper(stuffActif(), id));
  li.addEventListener("keydown", ev => { if (ev.key === "Enter") equiper(stuffActif(), id); });
  li.addEventListener("mouseenter", () => { if (!eqDrag) montrerBulle(stuffActif(), id, li, true); });
  li.addEventListener("mouseleave", masquerBulle);
  return li;
}
function emplacementLibre(s, cat) {
  const places = EQ_EMPLACEMENTS.filter(e => e.cat === cat);
  return (places.find(e => !s.objets[e.id]) || places[0] || {}).id;
}
function equiper(s, id, slot) {
  const o = eqObjet(id); if (!o) return;
  const cat = eqCategorie(o);
  if (!slot && eqSlotCible && EQ_EMPLACEMENTS.find(e => e.id === eqSlotCible).cat === cat) slot = eqSlotCible;   // emplacement choisi d'un clic
  if (slot) { const e = EQ_EMPLACEMENTS.find(x => x.id === slot); if (!e || e.cat !== cat) { equipStatut("Cet objet ne va pas dans cet emplacement (" + EQ_CATEGORIES[e ? e.cat : cat].nom + ")."); return; } }
  slot = slot || emplacementLibre(s, cat);
  if (!slot) return;
  s.objets[slot] = id;
  if (cat === "arme" && o.a && o.a.deux) delete s.objets.bouclier;
  equipSurvol = null;
  sauver(); afficherEquipement();
}

/* Bulle d'objet (au survol de la liste ou d'un emplacement) ; depuis la liste, les statistiques montrent aussi la différence */
function eqListeEffets(effets, arme) {
  const ul = el("ul", "eq-effets");
  if (arme) ul.appendChild(el("li", "eq-arme", arme.pa + " PA · portée " + arme.po[0] + "–" + arme.po[1] + (arme.cc ? " · critique " + arme.cc + " % (+" + arme.bcc + ")" : "") + (arme.deux ? " · deux mains" : "")));
  effets.forEach(f => { const li = el("li", f[4] === 2 ? "eq-degats" : eqValeur(f, "max") < 0 ? "negatif" : ""); if (f[4] !== 2) li.appendChild(icoCarac(f[3])); li.appendChild(document.createTextNode(" " + texteEffet(f))); ul.appendChild(li); });
  return ul;
}
function montrerBulle(s, id, ancre, comparer) {
  const o = eqObjet(id);
  if (!o) return;
  let bulle = document.getElementById("eq-bulle");
  if (!bulle) { bulle = el("div", "eq-bulle"); bulle.id = "eq-bulle"; document.body.appendChild(bulle); }
  const tete = el("div", "eq-fiche-tete"), titre = el("div", "");
  titre.append(el("strong", "", o.n), el("small", "", (EQ_CATEGORIES[eqCategorie(o)] || {}).nom + " · niveau " + o.l + (o.s && bibliothequeEquip.panos[o.s] ? " · " + bibliothequeEquip.panos[o.s].n : "")));
  tete.append(iconeObjet(o.img), titre);
  bulle.replaceChildren(tete, eqListeEffets(o.e, o.a));
  if (o.c) { const r = eqEvaluer(eqAnalyserCritere(o.c), s, eqTotaux(s)); bulle.appendChild(el("p", "eq-condition" + (r.ok === false ? " ko" : ""), "Condition : " + r.texte)); }
  if (comparer) bulle.appendChild(el("p", "eq-bulle-aide", "Double-clic ou glisser pour l'équiper · différence affichée dans les caractéristiques"));
  bulle.hidden = false;
  const r = ancre.getBoundingClientRect(), l = 330;
  bulle.style.left = (r.left - l - 12 > 8 ? r.left - l - 12 : r.right + 12) + "px";
  bulle.style.top = Math.max(8, Math.min(window.innerHeight - bulle.offsetHeight - 8, r.top - 10)) + "px";
  if (comparer) { equipSurvol = id; majStats(s); }
}
function masquerBulle() {
  const bulle = document.getElementById("eq-bulle");
  if (bulle) bulle.hidden = true;
  if (equipSurvol) { equipSurvol = null; const s = bibliothequeEquip && stuffActif(); if (s) majStats(s); }
}

/* ── Partage : code texte à copier-coller ── */
const PREFIXE_STUFF = "COMPAGNON-STUFF:";
function codeStuff(s) {
  const o = { v: 1, n: s.nom, l: s.niveau, j: s.jet, b: s.base, p: s.parcho, o: s.objets, c: s.classe, x: s.exos, f: s.fm, t: s.note };
  return PREFIXE_STUFF + btoa(unescape(encodeURIComponent(JSON.stringify(o))));
}
function importerCodeStuff(texte) {
  try {
    const brut = String(texte || "").trim().replace(/^COMPAGNON-STUFF:/i, "");
    const o = JSON.parse(decodeURIComponent(escape(atob(brut))));
    const [s] = normaliserStuffs([{ id: uid(), nom: o.n, niveau: o.l, jet: o.j, base: o.b, parcho: o.p, objets: o.o, classe: o.c, exos: o.x, fm: o.f, note: o.t }]);
    if (!s) throw new Error("vide");
    stuffsListe().push(s); etat.stuffActif = s.id; sauver(); afficherEquipement();
    const inconnus = Object.values(s.objets).filter(id => !eqObjet(id)).length;
    equipStatut("Stuff « " + s.nom + " » importé" + (inconnus ? " (" + inconnus + " objet(s) inconnu(s) des données : mets à jour les équipements)" : "") + ".");
  } catch (_) { equipStatut("Ce code n'est pas un stuff Compagnon valide."); }
}
function stuffVersAtelier(s) {
  const ids = [...new Set(Object.values(s.objets))];
  if (!ids.length) { equipStatut("Ce stuff est vide."); return; }
  if (typeof metiersOccupe === "function" && metiersOccupe()) { equipStatut("Un téléchargement est en cours : réessaie dans un instant."); return; }
  ids.forEach(id => metiersAjouter(id, 1));
  equipStatut(ids.length + " objet(s) ajouté(s) à la liste de l'Atelier (les objets sans recette y seront signalés).");
}
function equipDemanderTexte(titre, valeur, ok, long) {
  const fond = el("div", "presentation eq-modale");
  const boite = el("div", "carte eq-modale-boite");
  const champ = document.createElement(long ? "textarea" : "input");
  champ.value = valeur; champ.className = "eq-modale-champ";
  const valider = el("button", "bouton", "Valider"), annuler = el("button", "bouton-petit", "Annuler");
  valider.type = annuler.type = "button";
  const fermer = () => fond.remove();
  valider.addEventListener("click", () => { const v = champ.value.trim(); fermer(); if (v) ok(v); });
  annuler.addEventListener("click", fermer);
  champ.addEventListener("keydown", ev => { if (ev.key === "Enter" && !long) valider.click(); if (ev.key === "Escape") fermer(); });
  const actions = el("div", "eq-modale-actions"); actions.append(annuler, valider);
  boite.append(el("h2", "", titre), champ, actions);
  fond.appendChild(boite);
  document.body.appendChild(fond);
  champ.focus(); if (!long) champ.select();
}

/* ── Import d'un stuff depuis le jeu : une capture de la fiche d'équipement (collée, choisie ou prise par la pastille) ──
   La reconnaissance (repérage des cases, comparaison des icônes) est faite par Compagnon sur cette seule image. */
const EQ_CAT_RECO = { chapeau: "chapeau", cape: "cape", arme: "arme", bouclier: "bouclier", familier: "familier", amulette: "amulette", anneau: "anneau", ceinture: "ceinture", bottes: "bottes", dofus: "dofus" };
let eqImport = null;           // {fond, boite, statut, zone, canvas, coller}
function ouvrirImportJeu() {
  if (!bibliothequeEquip || eqImport) return;
  const fond = el("div", "presentation eq-modale"), boite = el("div", "carte eq-import");
  const fermer = boutonEq("✕", "Fermer", fermerImportJeu, "eq-import-fermer");
  const etapes = el("ol", "eq-import-etapes");
  [["Dans le jeu, ouvre ton ", "inventaire", " (ou l'onglet Équipement du profil d'un joueur)."],
   ["Fais une capture : ", "Win + Maj + S", " puis colle-la ici avec Ctrl + V, ou choisis une image, ou utilise la pastille."],
   ["Vérifie les objets reconnus, puis crée le stuff.", "", ""]].forEach(([a, b, c]) => { const li = el("li", ""); li.append(document.createTextNode(a)); if (b) li.appendChild(el("strong", "", b)); li.append(document.createTextNode(c)); etapes.appendChild(li); });
  const fichier = document.createElement("input"); fichier.type = "file"; fichier.accept = "image/*"; fichier.hidden = true;
  fichier.addEventListener("change", () => { if (fichier.files[0]) importerImageJeu(fichier.files[0]); fichier.value = ""; });
  const choisir = boutonEq("Choisir une image…", "Une capture d'écran enregistrée sur ton PC", () => fichier.click());
  const pastille = boutonEq(reglages.pastille ? "Capturer avec la pastille" : "Afficher la pastille et capturer", "Clique ensuite sur la pastille, au-dessus de la fenêtre du jeu", () => {
    if (!reglages.pastille) envoyer("pastille:1");
    envoyer("equip-capture-armer:1");
    statutImportJeu("Clique sur la fenêtre du jeu (fiche d'équipement ouverte), puis sur la pastille.");
  });
  const actions = el("div", "eq-import-actions"); actions.append(el("span", "eq-import-coller", "Ctrl + V pour coller une capture"), choisir, pastille, fichier);
  const statut = el("p", "note eq-import-statut"), zone = el("div", "eq-import-zone");
  boite.append(fermer, el("h2", "", "Importer un stuff depuis le jeu"), etapes, actions, statut, zone);
  fond.appendChild(boite);
  fond.addEventListener("mousedown", ev => { if (ev.target === fond) fermerImportJeu(); });
  document.body.appendChild(fond);
  const coller = ev => {
    const it = [...(ev.clipboardData ? ev.clipboardData.items : [])].find(i => i.type.startsWith("image/"));
    if (!it) { statutImportJeu("Le presse-papiers ne contient pas d'image : fais d'abord une capture (Win + Maj + S)."); return; }
    ev.preventDefault(); importerImageJeu(it.getAsFile());
  };
  const clavier = ev => { if (ev.key === "Escape") fermerImportJeu(); };
  document.addEventListener("paste", coller); document.addEventListener("keydown", clavier);
  eqImport = { fond, statut, zone, coller, clavier, canvas: null };
}
function fermerImportJeu() {
  if (!eqImport) return;
  envoyer("equip-capture-armer:0");
  document.removeEventListener("paste", eqImport.coller); document.removeEventListener("keydown", eqImport.clavier);
  eqImport.fond.remove(); eqImport = null;
}
function statutImportJeu(t, ko) { if (eqImport) { eqImport.statut.textContent = t; eqImport.statut.classList.toggle("ko", !!ko); } }
// toute image (collée, fichier, pastille) est redessinée en PNG : c'est ce format que lit la reconnaissance
function importerImageJeu(source) {
  if (!eqImport) return;
  statutImportJeu("Lecture de l'image…");
  const img = new Image();
  img.onload = () => {
    const c = document.createElement("canvas"); c.width = img.naturalWidth; c.height = img.naturalHeight;
    c.getContext("2d").drawImage(img, 0, 0);
    if (typeof source !== "string") URL.revokeObjectURL(img.src);
    eqImport.canvas = c;
    const png = c.toDataURL("image/png").split(",")[1];
    eqImport.zone.replaceChildren();
    statutImportJeu("Recherche de la fiche d'équipement sur l'image…");
    envoyer("equip-reconnaitre:" + JSON.stringify({ img: png, cand: candidatsReconnaissance() }));
  };
  img.onerror = () => statutImportJeu("Image illisible.", true);
  img.src = typeof source === "string" ? "data:image/png;base64," + source : URL.createObjectURL(source);
}
// icônes à comparer pour chaque catégorie d'emplacement : [chemin local de l'icône, adresse DofusDB, objets qui l'utilisent]
function candidatsReconnaissance() {
  const parCat = {};
  Object.entries(bibliothequeEquip.objets).forEach(([id, o]) => {
    const cat = eqCategorie(o); if (!cat || !o.img || !estImageMonstre(o.img)) return;
    const c = parCat[EQ_CAT_RECO[cat]] = parCat[EQ_CAT_RECO[cat]] || new Map();
    const rel = cheminImage(o.img);
    if (!c.has(rel)) c.set(rel, [rel, o.img, []]);
    c.get(rel)[2].push(Number(id));
  });
  const r = {}; Object.entries(parCat).forEach(([k, m]) => { r[k] = [...m.values()]; });
  return r;
}
function recevoirImageStuff(msg) {
  if (!eqImport) return;
  if (!msg.ok) { statutImportJeu(msg.message || "Capture impossible.", true); return; }
  importerImageJeu(msg.img);
}
function recevoirEtapeReco(msg) { statutImportJeu(msg.texte || ""); }
function recevoirReco(msg) {
  if (!eqImport) return;
  if (!msg.ok) { statutImportJeu(msg.message || "Reconnaissance impossible.", true); return; }
  const parSlot = {}; (msg.cases || []).forEach(c => { parSlot[c.slot] = c; });
  const reconnus = (msg.cases || []).filter(c => !c.vide && c.sur).length;
  statutImportJeu(reconnus + " objet" + (reconnus > 1 ? "s" : "") + " reconnu" + (reconnus > 1 ? "s" : "") + ". Vérifie chaque ligne : les cases incertaines sont laissées vides, choisis l'objet dans la liste si besoin.");
  const table = el("div", "eq-import-liste"), choix = {};
  EQ_EMPLACEMENTS.forEach(e => {
    const c = parSlot[e.id]; if (!c) return;
    const ligne = el("div", "eq-import-ligne" + (c.vide ? " vide" : c.sur ? " sur" : " incertain"));
    // aperçu de la case capturée
    const apercu = document.createElement("canvas"); apercu.width = apercu.height = 44; apercu.className = "eq-import-apercu";
    if (eqImport.canvas) apercu.getContext("2d").drawImage(eqImport.canvas, c.x, c.y, c.s, c.s, 0, 0, 44, 44);
    const sel = document.createElement("select"); sel.className = "eq-import-select";
    sel.appendChild(new Option("— Vide —", ""));
    const ids = []; (c.propositions || []).forEach(p => (p.ids || []).forEach(id => { if (eqObjet(id) && !ids.includes(id)) ids.push(id); }));
    ids.forEach(id => { const o = eqObjet(id); sel.appendChild(new Option(o.n + " · niv. " + o.l, id)); });
    if (!c.vide && c.sur && ids.length) {
      // plusieurs objets partagent parfois la même icône : le plus haut niveau d'abord
      const memeIcone = (c.propositions[0].ids || []).filter(eqObjet).sort((a, b) => eqObjet(b).l - eqObjet(a).l);
      sel.value = String(memeIcone[0] || ids[0]);
    }
    const etiquette = el("span", "eq-import-etat", c.vide ? "vide" : c.sur ? "reconnu" : "à vérifier");
    const icone = el("span", "eq-import-icone");
    const majIcone = () => { const o = eqObjet(Number(sel.value)); icone.replaceChildren(o ? iconeObjet(o.img) : el("span", "", "—")); choix[e.id] = Number(sel.value) || 0; };
    sel.addEventListener("change", majIcone); majIcone();
    ligne.append(el("span", "eq-import-nom", nomSlot(e.id)), apercu, el("span", "eq-import-fleche", "→"), icone, sel, etiquette);
    table.appendChild(ligne);
  });
  const creer = boutonEq("Créer le stuff", "Ajoute un nouveau stuff avec ces objets", () => {
    const objets = {}; Object.entries(choix).forEach(([slot, id]) => { if (id) objets[slot] = id; });
    const s = normaliserStuffs([{ nom: "Stuff importé du jeu", niveau: stuffActif().niveau, classe: stuffActif().classe, objets }])[0];
    stuffsListe().push(s); etat.stuffActif = s.id; sauver();
    fermerImportJeu(); afficherEquipement();
    equipStatut("Stuff importé : " + Object.keys(objets).length + " objet(s). Pense à régler le niveau, la classe et les caractéristiques de base.");
  }, "bouton");
  const bas = el("div", "eq-import-bas"); bas.appendChild(creer);
  eqImport.zone.replaceChildren(table, bas);
}
