/* ═══ Équipement : création de stuffs ═══
   Données : objets équipables, effets, caractéristiques et bonus de panoplies téléchargés depuis l'API DofusDB
   (genres eobjets / eeffets / ecarac / epanos), gardés dans equipements.json et lus à la première ouverture de l'onglet.
   Les stuffs (etat.stuffs) ne sont rattachés à aucun personnage. Rien n'est lu dans le jeu. */
const EQ_VERSION_DONNEES = 1;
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
const EQ_PRINCIPALES = [1, 23, 19, 44, 26, 18, 48, 11, 12, 10, 15, 13, 14, 25, 49];
const EQ_NOMS_SECOURS = { 1: "PA", 23: "PM", 19: "Portée", 44: "Initiative", 26: "Invocations", 18: "% Critique", 48: "Prospection", 11: "Vitalité", 12: "Sagesse", 10: "Force", 15: "Intelligence", 13: "Chance", 14: "Agilité", 25: "Puissance", 49: "Soins" };
const EQ_EXOS_IDS = [1, 23, 19];
const EQ_CRITERES = { S: [10, "Force"], I: [15, "Intelligence"], C: [13, "Chance"], A: [14, "Agilité"], W: [12, "Sagesse"], V: [11, "Vitalité"], P: [1, "PA"], M: [23, "PM"] };

let bibliothequeEquip = null, equipDemande = false, equipImport = null, equipFiltreCat = "", equipSurvol = null;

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
function recevoirEquipements(msg) {
  const d = msg.data;
  bibliothequeEquip = d && d.objets && d.version === EQ_VERSION_DONNEES ? d : null;
  afficherEquipement();
}
function equipLancerImport() {
  if (equipImport) return;
  if ((typeof metiersOccupe === "function" && metiersOccupe()) || majAutoEnCours) { equipStatut("Un autre téléchargement est en cours : nouvel essai dans quelques secondes…"); setTimeout(equipLancerImport, 4000); return; }
  const types = [...new Set(Object.values(EQ_CATEGORIES).flatMap(c => c.types))].join(",");
  equipImport = { file: [["eobjets", "eobjets:" + types, "objets"], ["eeffets", "eeffets:", "effets"], ["ecarac", "ecarac:", "caractéristiques"], ["epanos", "epanos:", "panoplies"]],
    etape: 0, recu: { eobjets: [], eeffets: [], ecarac: [], epanos: [] }, genre: "" };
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
  afficherEquipement();
}
const eqEffet = f => [f.effectId, Number(f.from) || 0, Number(f.to) || 0, f.characteristic, f.category];
function equipAssembler() {
  const r = equipImport.recu, b = { version: EQ_VERSION_DONNEES, date: new Date().toISOString().slice(0, 10), objets: {}, effets: {}, carac: {}, panos: {} };
  r.eobjets.forEach(x => {
    if (!x || !x.id) return;
    const o = { n: frM(x.name), t: x.typeId, l: Number(x.level) || 1, img: x.img || "", s: Number(x.itemSetId) > 0 ? x.itemSetId : 0, c: x.criterions || "", e: (x.effects || []).map(eqEffet) };
    if (x.apCost) o.a = { pa: x.apCost, po: [Number(x.minRange) || 0, Number(x.range) || 0], cc: Number(x.criticalHitProbability) || 0, bcc: Number(x.criticalHitBonus) || 0, deux: !!x.twoHanded };
    if (o.n) b.objets[x.id] = o;
  });
  r.epanos.forEach(x => { if (x && x.id) b.panos[x.id] = { n: frM(x.name), l: Number(x.level) || 0, b: (x.effects || []).map(l => (l || []).map(eqEffet)) }; });
  const utiles = new Set();
  Object.values(b.objets).forEach(o => o.e.forEach(f => utiles.add(f[0])));
  Object.values(b.panos).forEach(p => p.b.forEach(l => l.forEach(f => utiles.add(f[0]))));
  r.eeffets.forEach(x => { if (x && utiles.has(x.id)) b.effets[x.id] = { d: frM(x.description), c: x.characteristic, op: x.characteristicOperator || "+" }; });
  r.ecarac.forEach(x => { if (x && x.id >= 0) b.carac[x.id] = { n: frM(x.name), k: x.keyword || "", o: Number(x.order) || 0 }; });
  equipImport = null;
  const nb = Object.keys(b.objets).length;
  if (!nb) { equipStatut("Aucun objet reçu : réessaie plus tard."); notifImages("Équipement : aucun objet reçu", 100, 6000); afficherEquipement(); return; }
  bibliothequeEquip = b;
  envoyer("equipements-ref:" + JSON.stringify(b));
  notifImages("Équipement : " + nb + " objets enregistrés", 100, 4000);
  equipStatut("");
  afficherEquipement();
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
function texteEffet(f, jet) {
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
  124: ["⛨", "#e05656"], 121: ["⛨", "#e0a656"], 87: ["⛨", "#e5484d"], 85: ["⛨", "#e0913c"],
  86: ["✸", "#e8603a"], 84: ["➔", "#f0923a"], 123: ["✦", "#f2c94a"], 122: ["⚔", "#94b6e6"], 125: ["✊", "#e05656"], 120: ["➶", "#e0a656"],
  16: ["✸", "#cfcfcf"], 92: ["●", "#bdbdbd"], 88: ["▲", "#b5803e"], 89: ["✹", "#ee6a2e"], 90: ["●", "#43a1ea"], 91: ["☁", "#55c674"],
  37: ["●", "#bdbdbd"], 33: ["▲", "#b5803e"], 34: ["✹", "#ee6a2e"], 35: ["●", "#43a1ea"], 36: ["☁", "#55c674"],
  58: ["●", "#bdbdbd"], 54: ["▲", "#b5803e"], 55: ["✹", "#ee6a2e"], 56: ["●", "#43a1ea"], 57: ["☁", "#55c674"], 50: ["↺", "#cfcfcf"],
  11: ["♥", "#e5485f"], 12: ["☾", "#a77ae6"], 10: ["▲", "#b5803e"], 15: ["✹", "#ee6a2e"], 13: ["●", "#43a1ea"], 14: ["☁", "#55c674"]
};
// colonnes du panneau de caractéristiques (gauche, droite), par groupes
const EQ_GROUPES = [
  [[["pv", "Points de vie"], [1, "PA"], [23, "PM"], [19, "Portée"], [26, "Invocations"]],
   [[25, "Puissance"], [18, "% Critique"], [44, "Initiative"], [48, "Prospection"], [40, "Pods"], [49, "Soins"]]],
  [[[78, "Fuite"], [27, "Esquive PA"], [28, "Esquive PM"]], [[79, "Tacle"], [82, "Retrait PA"], [83, "Retrait PM"]]],
  [[[124, "% Rés. mêlée"], [121, "% Rés. distance"]], [[87, "Rés. critiques"], [85, "Rés. poussée"]]],
  [[[86, "Do critiques"], [84, "Do poussée"], [123, "% Do sorts"], [122, "% Do armes"], [125, "% Do mêlée"], [120, "% Do distance"]],
   [[16, "Dommages"], [92, "Do neutre"], [88, "Do terre"], [89, "Do feu"], [90, "Do eau"], [91, "Do air"]]]
];
const EQ_RES = [["Neutre", 37, 58, 92], ["Terre", 33, 54, 88], ["Feu", 34, 55, 89], ["Eau", 35, 56, 90], ["Air", 36, 57, 91]];
const EQ_DEJA_AFFICHEES = new Set(["pv", ...EQ_GROUPES.flat(2).map(x => x[0]), ...EQ_RES.flatMap(r => [r[1], r[2]]), ...EQ_BASE.map(b => b[0])]);
const EQ_SLOTS_GAUCHE = ["chapeau", "cape", "arme", "bouclier", "familier"], EQ_SLOTS_DROITE = ["amulette", "anneau1", "anneau2", "ceinture", "bottes"];
const EQ_EXOS = [[1, "+1 PA"], [23, "+1 PM"], [19, "+1 Portée"]];
const icoCarac = c => { const i = EQ_ICO[c] || ["•", "var(--muted)"]; const s = el("span", "eq-ico", i[0]); s.style.color = i[1]; return s; };

/* points de caractéristiques : 5 par niveau ; Vitalité 1 pour 1, Sagesse 3 pour 1, les autres 1 à 4 points selon le palier de 100 */
const eqCoutPoint = (c, v) => c === 11 ? 1 : c === 12 ? 3 : v < 100 ? 1 : v < 200 ? 2 : v < 300 ? 3 : 4;
const eqCoutTotal = (c, n) => { let t = 0; for (let v = 0; v < n; v++) t += eqCoutPoint(c, v); return t; };
const eqPointsRestants = s => 5 * (s.niveau - 1) - EQ_BASE.reduce((n, [c]) => n + eqCoutTotal(c, s.base[c] || 0), 0);

function eqPersoLie(s) { return s.perso ? (etat.groupe || []).find(p => p.id === s.perso) || null : null; }
function eqSuivrePerso(s) {             // un stuff lié à un personnage du groupe reprend sa classe et son niveau
  const p = eqPersoLie(s);
  if (!p) { s.perso = ""; return; }
  if (p.classe) s.classe = p.classe;
  s.niveau = Math.max(1, Math.min(200, Number(p.niveau) || 1));
}

function afficherEquipement() {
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
  const statut = el("p", "note eq-statut"); statut.id = "eq-statut"; statut.hidden = true;
  const grille = el("div", "eq-grille");
  grille.append(panneauCaracs(s), panneauBuild(s), listeObjets(s));
  zone.replaceChildren(barreStuffs(s), statut, grille);
  majStats(s);
}
function boutonEq(txt, titre, f, classe) { const b = el("button", classe || "bouton-petit", txt); b.type = "button"; if (titre) b.title = titre; b.addEventListener("click", f); return b; }
function barreStuffs(s) {
  const barre = el("div", "eq-barre");
  const sel = document.createElement("select"); sel.className = "eq-select"; sel.setAttribute("aria-label", "Stuff affiché");
  stuffsListe().forEach(x => { const c = classeDe(x.classe); sel.appendChild(new Option(x.nom + (c ? " · " + c.nom : "") + " · niv. " + x.niveau, x.id)); });
  sel.value = s.id;
  sel.addEventListener("change", () => { etat.stuffActif = sel.value; sauver(); afficherEquipement(); });
  const jet = document.createElement("select"); jet.className = "eq-jet"; jet.title = "Valeur retenue pour les objets dont les effets varient";
  [["max", "Jets maximum"], ["moy", "Jets moyens"], ["min", "Jets minimum"]].forEach(([v, t]) => jet.appendChild(new Option(t, v)));
  jet.value = s.jet; jet.addEventListener("change", () => { s.jet = jet.value; sauver(); afficherEquipement(); });
  barre.append(el("span", "eq-lbl", "Mes stuffs"), sel,
    boutonEq("Nouveau", "Créer un stuff vide", () => { const n = normaliserStuffs([{ nom: "Nouveau stuff", niveau: s.niveau, classe: s.classe }])[0]; stuffsListe().push(n); etat.stuffActif = n.id; sauver(); afficherEquipement(); }),
    boutonEq("Dupliquer", "Créer une copie de ce stuff", () => { const n = JSON.parse(JSON.stringify(s)); n.id = uid(); n.nom = (s.nom + " (copie)").slice(0, 60); stuffsListe().push(n); etat.stuffActif = n.id; sauver(); afficherEquipement(); }),
    boutonEq("Supprimer", "Supprimer ce stuff", () => { if (!confirm("Supprimer le stuff « " + s.nom + " » ?")) return; etat.stuffs = stuffsListe().filter(x => x !== s); etat.stuffActif = ""; sauver(); afficherEquipement(); }),
    el("span", "eq-sep"), jet,
    boutonEq("Exporter", "Copier un code à partager (Discord, amis…)", () => { copierTexte(codeStuff(s)); equipStatut("Code du stuff copié : colle-le où tu veux pour le partager."); }),
    boutonEq("Importer", "Coller le code d'un stuff partagé", () => equipDemanderTexte("Colle le code du stuff", "", v => importerCodeStuff(v), true)),
    boutonEq("Vers l'Atelier", "Ajouter les objets fabricables de ce stuff à la liste de l'Atelier", () => stuffVersAtelier(s)));
  return barre;
}

/* Colonne de gauche : caractéristiques de base (points et parchemins) puis toutes les statistiques */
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
        else { if (eqPointsRestants(Object.assign({}, s, { base: Object.assign({}, s.base, { [c]: v }) })) < eqCoutPoint(c, v)) break; v++; }
      }
      if (v) s.base[c] = v; else delete s.base[c];
      sauver(); afficherEquipement();
    };
    const moins = boutonEq("−", "Retirer un point en " + nom + " (Maj : 10)", ev => changer(-1, ev), "eq-pas");
    const plus = boutonEq("+", "Ajouter un point en " + nom + " (coût actuel : " + eqCoutPoint(c, s.base[c] || 0) + " point(s) ; Maj : 10)", ev => changer(1, ev), "eq-pas");
    d.append(moins, plus); tete.appendChild(d);
  });
  const champ = (o, c, plafond, titre) => {
    const x = document.createElement("input"); x.type = "number"; x.min = 0; x.max = plafond; x.value = o[c] || 0; x.className = "eq-bg-champ"; x.title = titre;
    x.addEventListener("change", () => { const n = Math.max(0, Math.min(plafond, Math.floor(Number(x.value) || 0))); if (n) o[c] = n; else delete o[c]; sauver(); afficherEquipement(); });
    return x;
  };
  const pts = cellule("eq-bg-lbl eq-bg-pts" + (restants < 0 ? " ko" : ""), [el("strong", "", String(restants)), el("small", "", " pts")]);
  pts.title = restants < 0 ? "Trop de points répartis pour ce niveau" : "Points de caractéristiques restant à répartir (5 par niveau)";
  tete.appendChild(pts);
  EQ_BASE.forEach(([c, nom]) => tete.appendChild(cellule("", champ(s.base, c, 2000, nom + " : valeur investie avec les points de caractéristiques"))));
  const parcho = cellule("eq-bg-lbl", el("span", "eq-ico eq-parcho", "📜")); parcho.title = "Parchemins de caractéristiques (100 au maximum)";
  tete.appendChild(parcho);
  EQ_BASE.forEach(([c, nom]) => tete.appendChild(cellule("", champ(s.parcho, c, 100, nom + " : parchemins"))));
  const raccourcis = el("div", "eq-bg-raccourcis");
  raccourcis.append(
    boutonEq("Parchotter tout (100)", "Met 100 en parchemins dans les six caractéristiques", () => { EQ_BASE.forEach(([c]) => { s.parcho[c] = 100; }); sauver(); afficherEquipement(); }, "eq-lien"),
    boutonEq("Remettre les points à zéro", "Efface la répartition des points de caractéristiques", () => { s.base = {}; sauver(); afficherEquipement(); }, "eq-lien"));
  carte.append(tete, raccourcis);
  const stats = el("div", "eq-stats-corps"); stats.id = "eq-stats-corps";
  carte.appendChild(stats);
  return carte;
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
  const blocs = EQ_GROUPES.map(([g, d]) => {
    const bloc = el("div", "eq-groupe");
    [g, d].forEach(col => { const ul = el("ul", "eq-stat-liste"); col.forEach(([c, n]) => ul.appendChild(ligne(c, n))); bloc.appendChild(ul); });
    return bloc;
  });
  // résistances par élément : % puis fixe
  const res = el("div", "eq-res");
  EQ_RES.forEach(([nom, pc, fixe, ico]) => {
    const d = el("div", "eq-res-col"); d.title = "Résistances " + nom.toLowerCase();
    const p = el("strong", "", val(t, pc) + " %"), f = el("span", "", String(val(t, fixe)));
    d.append(icoCarac(ico), p, f);
    if (comp) { const dp = val(comp, pc) - val(t, pc), df = val(comp, fixe) - val(t, fixe); if (dp || df) d.appendChild(el("span", "eq-delta " + (dp + df > 0 ? "plus" : "moins"), [dp ? (dp > 0 ? "+" : "") + dp + " %" : "", df ? (df > 0 ? "+" : "") + df : ""].filter(Boolean).join(" · "))); }
    res.appendChild(d);
  });
  const autres = [...new Set(Object.keys(t).concat(comp ? Object.keys(comp) : []))].map(k => isNaN(k) ? k : Number(k))
    .filter(k => !EQ_DEJA_AFFICHEES.has(k) && (val(t, k) || (comp && val(comp, k))));
  const blocAutres = autres.length ? (() => { const ul = el("ul", "eq-stat-liste eq-autres"); autres.forEach(c => ul.appendChild(ligne(c, eqNomCarac(c)))); return ul; })() : null;
  const alertes = [];
  if (t[1] > 12) alertes.push("Plus de 12 PA : le jeu plafonne les PA à 12.");
  if (t[23] > 6) alertes.push("Plus de 6 PM : le jeu plafonne les PM à 6.");
  corps.replaceChildren(...blocs, res, ...(blocAutres ? [blocAutres] : []), ...alertes.map(a => el("p", "eq-alerte-texte", a)));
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
  infos.appendChild(el("h3", "", "Infos du build"));
  const l1 = el("div", "eq-infos-ligne");
  const med = el("div", "medaillon eq-medaillon"); remplirMedaillon(med, s.classe);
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
  const fmBloc = el("div", "eq-fm-bloc"); fmBloc.append(el("h3", "", "Forgemagie"), fm, fmLigne, puces);
  infos.append(l1, l2, fmBloc);

  // poupée : 5 emplacements à gauche, l'illustration de la classe au centre, 5 à droite, les Dofus en dessous
  const { pb } = eqProblemes(s);
  const poupee = el("article", "carte eq-poupee");
  const gauche = el("div", "eq-col-slots"), droite = el("div", "eq-col-slots"), centre = el("div", "eq-scene");
  EQ_SLOTS_GAUCHE.forEach(id => gauche.appendChild(caseSlot(s, id, pb)));
  EQ_SLOTS_DROITE.forEach(id => droite.appendChild(caseSlot(s, id, pb)));
  const c = classeDe(s.classe);
  const grand = el("div", "medaillon eq-grand-medaillon"); remplirMedaillon(grand, s.classe);
  centre.append(grand, el("strong", "eq-scene-nom", c ? c.nom : "Aucune classe"), el("span", "eq-scene-sous", lie ? "lié à " + lie.nom : "niveau " + s.niveau));
  const haut = el("div", "eq-poupee-haut"); haut.append(gauche, centre, droite);
  const dofus = el("div", "eq-dofus");
  EQ_EMPLACEMENTS.filter(e => e.cat === "dofus").forEach(e => dofus.appendChild(caseSlot(s, e.id, pb)));
  poupee.append(haut, dofus);

  // conditions, panoplies, note
  const suite = el("article", "carte eq-suite");
  const problemes = Object.entries(pb);
  if (problemes.length) {
    const ul = el("ul", "eq-problemes");
    problemes.forEach(([slot, l]) => l.forEach(txt => ul.appendChild(el("li", "", (eqObjet(s.objets[slot]) || {}).n + " : " + txt))));
    suite.append(el("h3", "", "Conditions"), ul);
  } else if (Object.keys(s.objets).length) suite.appendChild(el("p", "note eq-ok", "✓ Toutes les conditions d'équipement vérifiables sont remplies."));
  suite.appendChild(el("h3", "", "Bonus de panoplie"));
  const panos = eqPanoplies(s).filter(p => p.nb >= 2);
  if (!panos.length) suite.appendChild(el("p", "note", "Aucune panoplie active (2 objets d'une même panoplie au minimum)."));
  panos.forEach(p => {
    const d = el("div", "eq-pano");
    const ul = el("ul", "eq-effets"); p.bonus.forEach(f => { const li = el("li", ""); li.append(icoCarac(f[3]), document.createTextNode(" " + texteEffet(f, "max"))); ul.appendChild(li); });
    d.append(el("strong", "", p.nom + " · " + p.nb + " objets"), ul); suite.appendChild(d);
  });
  suite.appendChild(el("h3", "", "Note"));
  const note = document.createElement("textarea"); note.className = "eq-note"; note.value = s.note; note.maxLength = 1000; note.placeholder = "Idées, sorts joués, objets à viser…";
  note.addEventListener("change", () => { s.note = note.value.slice(0, 1000); sauver(); });
  suite.appendChild(note);
  col.append(infos, poupee, suite);
  return col;
}
function caseSlot(s, slotId, pb) {
  const e = EQ_EMPLACEMENTS.find(x => x.id === slotId), id = s.objets[slotId], o = id && eqObjet(id), c = EQ_CATEGORIES[e.cat];
  const b = el("div", "eq-slot eq-cat-" + e.cat + (o ? " plein" : "") + (pb[slotId] ? " probleme" : ""));
  b.tabIndex = 0;
  b.title = o ? (pb[slotId] ? "⚠ " + pb[slotId].join("\n⚠ ") + "\n" : "") + "Clic droit : retirer · glisser : déplacer"
    : c.nom + " : glisse un objet ici, ou clique pour filtrer la liste";
  if (o) { b.appendChild(iconeObjet(o.img)); b.draggable = true; }
  else b.appendChild(el("span", "eq-slot-vide", c.nom.split(" /")[0]));
  if (pb[slotId]) b.appendChild(el("span", "eq-alerte", "!"));
  b.addEventListener("mouseenter", () => { if (o) montrerBulle(s, id, b, false); });
  b.addEventListener("mouseleave", masquerBulle);
  b.addEventListener("click", () => { if (!o) { equipFiltreCat = e.cat; afficherEquipement(); } });
  b.addEventListener("contextmenu", ev => { ev.preventDefault(); if (o) { delete s.objets[slotId]; sauver(); afficherEquipement(); } });
  b.addEventListener("dragstart", ev => { masquerBulle(); ev.dataTransfer.setData("text/eq-slot", slotId); ev.dataTransfer.effectAllowed = "move"; });
  b.addEventListener("dragover", ev => { if (ev.dataTransfer.types.includes("text/eq-objet") || ev.dataTransfer.types.includes("text/eq-slot")) { ev.preventDefault(); b.classList.add("survol"); } });
  b.addEventListener("dragleave", () => b.classList.remove("survol"));
  b.addEventListener("drop", ev => {
    ev.preventDefault(); b.classList.remove("survol");
    const nouveau = Number(ev.dataTransfer.getData("text/eq-objet")), depuis = ev.dataTransfer.getData("text/eq-slot");
    if (nouveau) return equiper(s, nouveau, slotId);
    if (depuis && depuis !== slotId) {
      const de = EQ_EMPLACEMENTS.find(x => x.id === depuis);
      if (de.cat !== e.cat) { equipStatut("Cet objet ne va pas dans cet emplacement."); return; }
      const tmp = s.objets[slotId]; s.objets[slotId] = s.objets[depuis]; if (tmp) s.objets[depuis] = tmp; else delete s.objets[depuis];
      sauver(); afficherEquipement();
    }
  });
  return b;
}

/* Colonne de droite : liste des objets (recherche par nom, filtre par emplacement et par caractéristique, glisser-déposer) */
const eqFiltres = { texte: "", carac: "", min: 1, max: 200, equipables: true };
function listeObjets(s) {
  const carte = el("article", "carte eq-liste");
  carte.appendChild(el("h3", "", "Objets"));
  const champ = document.createElement("input"); champ.type = "search"; champ.placeholder = "Rechercher par nom"; champ.value = eqFiltres.texte; champ.className = "eq-recherche";
  const cat = document.createElement("select"); cat.appendChild(new Option("Tous les emplacements", ""));
  Object.entries(EQ_CATEGORIES).forEach(([k, c]) => cat.appendChild(new Option(c.nom, k))); cat.value = equipFiltreCat;
  const car = document.createElement("select"); car.appendChild(new Option("Toutes les caractéristiques", ""));
  const presentes = new Set(); Object.values(bibliothequeEquip.objets).forEach(o => o.e.forEach(f => { if (f[4] !== 2 && f[3] >= 0) presentes.add(f[3]); }));
  [...presentes].map(c => [c, eqNomCarac(c)]).sort((a, b) => a[1].localeCompare(b[1], "fr")).forEach(([c, n]) => car.appendChild(new Option(n, c)));
  car.value = eqFiltres.carac;
  const min = document.createElement("input"), max = document.createElement("input");
  [min, max].forEach((x, i) => { x.type = "number"; x.min = 1; x.max = 200; x.value = i ? eqFiltres.max : eqFiltres.min; x.className = "eq-borne"; x.title = i ? "Niveau maximum" : "Niveau minimum"; });
  const eqp = document.createElement("input"); eqp.type = "checkbox"; eqp.checked = eqFiltres.equipables;
  const lblEq = el("label", "eq-case"); lblEq.append(eqp, document.createTextNode(" Jusqu'au niveau du stuff"));
  const ligne = el("div", "eq-filtres"); ligne.append(cat, car);
  const ligne2 = el("div", "eq-filtres"); ligne2.append(el("span", "eq-lbl", "Niveau"), min, el("span", "eq-lbl", "à"), max, lblEq);
  const ul = el("ul", "eq-resultats"), compte = el("p", "note eq-compte");
  const remplir = () => {
    eqFiltres.texte = champ.value; eqFiltres.carac = car.value; equipFiltreCat = cat.value; eqFiltres.equipables = eqp.checked;
    eqFiltres.min = Math.max(1, Number(min.value) || 1); eqFiltres.max = Math.min(200, Number(max.value) || 200);
    const t = norm(champ.value.trim()), c = car.value === "" ? null : Number(car.value), types = cat.value ? EQ_CATEGORIES[cat.value].types : null;
    const plafond = eqp.checked ? Math.min(eqFiltres.max, s.niveau) : eqFiltres.max;
    let res = Object.entries(bibliothequeEquip.objets).filter(([, o]) => (!types || types.includes(o.t)) && o.l >= eqFiltres.min && o.l <= plafond && (!t || norm(o.n).includes(t)));
    const valeurCarac = o => o.e.reduce((n, f) => f[3] === c && f[4] !== 2 ? n + eqValeur(f, s.jet) : n, 0);
    if (c !== null) res = res.filter(([, o]) => valeurCarac(o) > 0).sort((a, b) => valeurCarac(b[1]) - valeurCarac(a[1]) || b[1].l - a[1].l);
    else res.sort((a, b) => b[1].l - a[1].l || a[1].n.localeCompare(b[1].n, "fr"));
    compte.textContent = res.length + " objet" + (res.length > 1 ? "s" : "") + (res.length > 150 ? " (150 premiers affichés)" : "") + " · glisse-les sur un emplacement";
    ul.replaceChildren(...res.slice(0, 150).map(([id, o]) => ligneObjet(Number(id), o, s, c !== null ? valeurCarac(o) : null)));
  };
  [champ, min, max].forEach(x => x.addEventListener("input", remplir));
  [cat, car, eqp].forEach(x => x.addEventListener("change", remplir));
  // déposer un objet équipé sur la liste : il est retiré du stuff
  ul.addEventListener("dragover", ev => { if (ev.dataTransfer.types.includes("text/eq-slot")) ev.preventDefault(); });
  ul.addEventListener("drop", ev => { const slot = ev.dataTransfer.getData("text/eq-slot"); if (slot) { ev.preventDefault(); delete s.objets[slot]; sauver(); afficherEquipement(); } });
  carte.append(champ, ligne, ligne2, compte, ul);
  remplir();
  return carte;
}
function ligneObjet(id, o, s, valeur) {
  const li = el("li", "eq-objet");
  li.draggable = true; li.tabIndex = 0;
  const nom = el("span", "eq-nom"); nom.append(el("strong", "", o.n), el("small", "", (EQ_CATEGORIES[eqCategorie(o)] || {}).nom + " · niv. " + o.l + (o.l > s.niveau ? " · trop haut" : "")));
  li.append(iconeObjet(o.img), nom);
  if (valeur !== null) li.appendChild(el("span", "eq-val", (valeur > 0 ? "+" : "") + valeur));
  if (o.l > s.niveau) li.classList.add("trop-haut");
  li.addEventListener("dragstart", ev => { masquerBulle(); ev.dataTransfer.setData("text/eq-objet", String(id)); ev.dataTransfer.effectAllowed = "copy"; document.body.classList.add("eq-glisse-" + eqCategorie(o)); });
  li.addEventListener("dragend", () => { document.body.className = document.body.className.replace(/\s?eq-glisse-\w+/g, ""); });
  li.addEventListener("dblclick", () => equiper(s, id));
  li.addEventListener("keydown", ev => { if (ev.key === "Enter") equiper(s, id); });
  li.addEventListener("mouseenter", () => montrerBulle(s, id, li, true));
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
  if (slot) { const e = EQ_EMPLACEMENTS.find(x => x.id === slot); if (!e || e.cat !== cat) { equipStatut("Cet objet ne va pas dans cet emplacement (" + EQ_CATEGORIES[cat].nom + ")."); return; } }
  slot = slot || emplacementLibre(s, cat);
  if (!slot) return;
  s.objets[slot] = id;
  if (cat === "arme" && o.a && o.a.deux) delete s.objets.bouclier;
  equipSurvol = null;
  sauver(); afficherEquipement();
}

/* Bulle d'objet (au survol de la liste ou d'un emplacement) ; depuis la liste, les statistiques montrent aussi la différence */
function montrerBulle(s, id, ancre, comparer) {
  const o = eqObjet(id);
  if (!o) return;
  let bulle = document.getElementById("eq-bulle");
  if (!bulle) { bulle = el("div", "eq-bulle"); bulle.id = "eq-bulle"; document.body.appendChild(bulle); }
  const tete = el("div", "eq-fiche-tete"), titre = el("div", "");
  titre.append(el("strong", "", o.n), el("small", "", (EQ_CATEGORIES[eqCategorie(o)] || {}).nom + " · niveau " + o.l + (o.s && bibliothequeEquip.panos[o.s] ? " · " + bibliothequeEquip.panos[o.s].n : "")));
  tete.append(iconeObjet(o.img), titre);
  const ul = el("ul", "eq-effets");
  if (o.a) ul.appendChild(el("li", "eq-arme", o.a.pa + " PA · portée " + o.a.po[0] + "–" + o.a.po[1] + (o.a.cc ? " · critique " + o.a.cc + " % (+" + o.a.bcc + ")" : "") + (o.a.deux ? " · deux mains" : "")));
  o.e.forEach(f => { const li = el("li", f[4] === 2 ? "eq-degats" : eqValeur(f, "max") < 0 ? "negatif" : ""); if (f[4] !== 2) li.appendChild(icoCarac(f[3])); li.appendChild(document.createTextNode(" " + texteEffet(f))); ul.appendChild(li); });
  bulle.replaceChildren(tete, ul);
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
document.getElementById("eq-maj").addEventListener("click", () => equipLancerImport());
