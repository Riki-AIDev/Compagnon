/* ═══ Équipement : création de stuffs ═══
   Données : objets équipables, effets, caractéristiques et bonus de panoplies téléchargés (données du jeu)
   (genres eobjets / eeffets / ecarac / epanos), gardés dans equipements.json et lus à la première ouverture de l'onglet.
   Les stuffs (etat.stuffs) ne sont rattachés à aucun personnage. Rien n'est lu dans le jeu. */
const EQ_VERSION_DONNEES = 3;                 // 2 : poids des effets (effectPowerRate) et runes de forgemagie, pour 45-forgemagie.js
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
// caractéristiques de base (identifiants du jeu) : points répartis et parchemins
const EQ_BASE = [[11, "Vitalité"], [12, "Sagesse"], [10, "Force"], [15, "Intelligence"], [13, "Chance"], [14, "Agilité"]];
const EQ_NOMS_SECOURS = { 1: "PA", 23: "PM", 19: "Portée", 44: "Initiative", 26: "Invocations", 18: "% Critique", 48: "Prospection", 11: "Vitalité", 12: "Sagesse", 10: "Force", 15: "Intelligence", 13: "Chance", 14: "Agilité", 25: "Puissance", 49: "Soins" };
const EQ_EXOS_IDS = [1, 23, 19];
const EQ_FORGEABLES = ["chapeau", "cape", "amulette", "anneau", "ceinture", "bottes", "arme", "bouclier"];       // les Dofus, trophées et montures ne se forgent pas
const EQ_CRITERES = { S: [10, "Force"], I: [15, "Intelligence"], C: [13, "Chance"], A: [14, "Agilité"], W: [12, "Sagesse"], V: [11, "Vitalité"], P: [1, "PA"], M: [23, "PM"] };

let bibliothequeEquip = null, equipDemande = false, equipLu = false, equipImport = null, equipFiltreCat = "", equipSurvol = null;

/* ── État : stuffs enregistrés ── */
function eqLireForge(x) {
  const exos = {}; EQ_EXOS_IDS.forEach(c => { if (x.exos && x.exos[c]) exos[c] = 1; });
  return { exos, fm: Array.isArray(x.fm) ? x.fm.filter(l => Array.isArray(l) && Number.isInteger(l[0]) && Number.isInteger(l[1]) && l[1]).slice(0, 30).map(l => [l[0], Math.max(-9999, Math.min(9999, l[1]))]) : [] };
}
function normaliserStuffs(liste) {
  if (!Array.isArray(liste)) return [];
  const nombres = o => { const r = {}; if (o && typeof o === "object") EQ_BASE.forEach(([c]) => { const n = Math.floor(Number(o[c])); if (n > 0) r[c] = Math.min(n, 2000); }); return r; };
  return liste.filter(s => s && typeof s === "object").slice(0, 100).map(s => {
    const objets = {};
    if (s.objets && typeof s.objets === "object") EQ_EMPLACEMENTS.forEach(e => { const id = Math.floor(Number(s.objets[e.id])); if (id > 0) objets[e.id] = id; });
    const niv = Math.floor(Number(s.niveau));
    const { exos, fm } = eqLireForge(s), forge = {};
    // forgemagie objet par objet : gardée seulement si l'objet forgé est toujours dans son emplacement
    EQ_EMPLACEMENTS.forEach(e => { const x = s.forge && s.forge[e.id]; if (x && EQ_FORGEABLES.includes(e.cat) && x.o === objets[e.id]) { const l = eqLireForge(x), drac = dracLire(x.drac); if (drac) l.drac = drac; if (drac || l.fm.length || Object.keys(l.exos).length) forge[e.id] = { o: x.o, ...l }; } });
    return { id: String(s.id || uid()).slice(0, 40), nom: String(s.nom || "Stuff").slice(0, 60), niveau: niv >= 1 && niv <= 200 ? niv : 200,
      jet: ["max", "min", "moy"].includes(s.jet) ? s.jet : "max", base: nombres(s.base), parcho: nombres(s.parcho), objets,
      classe: typeof s.classe === "string" ? s.classe.slice(0, 20) : "", perso: typeof s.perso === "string" ? s.perso.slice(0, 40) : "",
      exos, fm, forge, note: typeof s.note === "string" ? s.note.slice(0, 1000) : "" };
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
  if (metiersOccupe() || majAutoEnCours) { equipStatut("Un autre téléchargement est en cours : nouvel essai dans quelques secondes…"); setTimeout(equipLancerImport, 4000); return; }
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
  // forgemagie : celle de chaque objet porté, plus celle notée sans objet précis ; un seul exo PA, PM et PO compte par personnage
  const forges = [s, ...Object.keys(objets).map(slot => eqForge(s, slot, objets)).filter(Boolean)];
  EQ_EXOS_IDS.forEach(c => { if (forges.some(x => x.exos && x.exos[c])) t[c] = (t[c] || 0) + 1; });
  forges.forEach(x => (x.fm || []).forEach(([c, v]) => { t[c] = (t[c] || 0) + v; }));
  Object.keys(objets).forEach(slot => { const d = dracPose(s, slot, objets); if (d) Object.entries(d.delta).forEach(([c, v]) => { t[c] = (t[c] || 0) + v; }); });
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
/* ── Forgemagie objet par objet ── s.forge[emplacement] = { o: objet forgé, exos, fm } ; s.exos et s.fm : sans objet précis */
const eqForge = (s, slot, objets) => { const x = s.forge && s.forge[slot]; return x && x.o === (objets || s.objets)[slot] ? x : null; };
const eqForgeable = slot => EQ_FORGEABLES.includes((EQ_EMPLACEMENTS.find(e => e.id === slot) || {}).cat);
function eqForgeAEcrire(s, slot) {
  if (!slot) return s;
  if (!s.forge) s.forge = {};
  return eqForge(s, slot) || (s.forge[slot] = { o: s.objets[slot], exos: {}, fm: [] });
}
/* poser (ou retirer) un exo PA, PM ou PO : il quitte l'endroit où il était, puisqu'un seul compte */
function eqPoserExo(s, slot, c, oui) {
  [s, ...Object.values(s.forge || {})].forEach(x => { if (x.exos) delete x.exos[c]; });
  if (oui) eqForgeAEcrire(s, slot).exos[c] = 1;
}
/* Limites de l'aide du jeu : 101 de poids par ligne (vérifié au-dessus du maximum), et 101 pour tout l'objet en comptant les exos et ce qui dépasse des maximums ; un malus pèse moitié moins.
   Renvoie { lignes: caractéristiques qui dépassent, exo: poids total des exos et overs, ok } ; « plus » = bonus à essayer en plus [[caractéristique, valeur]]. */
function eqForgeBilan(s, slot, plus) {
  const o = eqObjet(s.objets[slot]), x = eqForge(s, slot) || { exos: {}, fm: [] }, ajouts = {}, lignes = [];
  if (!o) return { lignes, exo: 0, ok: true };
  [...Object.keys(x.exos).map(c => [Number(c), 1]), ...x.fm, ...(plus || [])].forEach(([c, v]) => { ajouts[c] = (ajouts[c] || 0) + v; });
  let exo = 0;
  Object.keys(ajouts).map(Number).forEach(c => {
    const w = Object.values(bibliothequeEquip.effets).filter(e => e.c === c && e.op !== "-" && e.w > 0).map(e => e.w); if (!w.length) return;
    const de = o.e.filter(f => f[3] === c && f[4] !== 2), max = de.reduce((n, f) => n + Math.max(eqValeur(f, "max"), eqValeur(f, "min")), 0), total = de.reduce((n, f) => n + eqValeur(f, s.jet), 0) + ajouts[c];
    const poids = n => n * Math.min(...w) * (n < 0 ? .5 : 1);
    if (total <= max) return;
    if (poids(total) > 101 + 1e-6) lignes.push(c);
    exo += poids(total) - poids(max);
  });
  exo = Math.round(exo * 100) / 100;
  return { lignes, exo, ok: !lignes.length && exo <= 101 };
}
const eqForgePossible = (s, slot, c, v) => eqForgeBilan(s, slot, [[c, v]]).ok;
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
  Object.keys(s.objets).forEach(slot => {
    if (!eqForge(s, slot)) return;
    if (!eqForgeBilan(s, slot).ok) ajouter(slot, "Forgemagie impossible : plus de 101 de poids en exo et over");
    const d = dracPose(s, slot); if (d && !d.ok) ajouter(slot, dracTitre(d.rune) + " impossible (" + d.raison + ")");
  });
  const o1 = s.objets.anneau1, o2 = s.objets.anneau2;
  if (o1 && o1 === o2 && eqObjet(o1) && eqObjet(o1).s) ajouter("anneau2", "Deux anneaux identiques d'une même panoplie ne peuvent pas être portés ensemble");
  const vus = {};
  EQ_EMPLACEMENTS.filter(e => e.cat === "dofus").forEach(e => { const id = s.objets[e.id]; if (!id) return; if (vus[id]) ajouter(e.id, "Ce Dofus ou trophée est déjà équipé"); vus[id] = true; });
  const arme = eqObjet(s.objets.arme);
  if (arme && arme.a && arme.a.deux && s.objets.bouclier) ajouter("bouclier", "Arme à deux mains : pas de bouclier possible");
  return { pb, t };
}
