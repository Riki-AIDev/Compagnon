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
    return { id: String(s.id || uid()).slice(0, 40), nom: String(s.nom || "Stuff").slice(0, 60), niveau: niv >= 1 && niv <= 200 ? niv : 200,
      jet: ["max", "min", "moy"].includes(s.jet) ? s.jet : "max", base: nombres(s.base), parcho: nombres(s.parcho), objets };
  });
}
function stuffsListe() { if (!Array.isArray(etat.stuffs)) etat.stuffs = []; return etat.stuffs; }
function stuffActif() {
  const l = stuffsListe();
  if (!l.length) { l.push({ id: uid(), nom: "Mon premier stuff", niveau: 200, jet: "max", base: {}, parcho: {}, objets: {} }); etat.stuffActif = l[0].id; }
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
  t[1] = 6 + (s.niveau >= 100 ? 1 : 0); t[23] = 3; t[26] = 1; t[48] = 100;
  Object.values(objets).forEach(id => { const o = eqObjet(id); if (o) eqAjouterEffets(t, o.e, s.jet); });
  eqPanoplies(Object.assign({}, s, { objets })).forEach(p => eqAjouterEffets(t, p.bonus, "max"));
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
function afficherEquipement() {
  const zone = document.getElementById("eq-contenu");
  if (!zone) return;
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
  zone.replaceChildren(barreStuffs(s), el("p", "note eq-statut"), corpsEquipement(s));
  zone.querySelector(".eq-statut").id = "eq-statut"; zone.querySelector(".eq-statut").hidden = true;
}
function barreStuffs(s) {
  const barre = el("div", "carte eq-barre");
  const sel = document.createElement("select"); sel.className = "eq-select"; sel.setAttribute("aria-label", "Stuff affiché");
  stuffsListe().forEach(x => sel.appendChild(new Option(x.nom + " · niv. " + x.niveau, x.id)));
  sel.value = s.id;
  sel.addEventListener("change", () => { etat.stuffActif = sel.value; sauver(); afficherEquipement(); });
  const bouton = (txt, titre, f) => { const b = el("button", "bouton-petit", txt); b.type = "button"; b.title = titre; b.addEventListener("click", f); return b; };
  const niv = document.createElement("input"); niv.type = "number"; niv.min = 1; niv.max = 200; niv.value = s.niveau; niv.className = "eq-niveau"; niv.title = "Niveau du personnage pour ce stuff";
  niv.addEventListener("change", () => { s.niveau = Math.max(1, Math.min(200, Math.floor(Number(niv.value) || 200))); sauver(); afficherEquipement(); });
  const jet = document.createElement("select"); jet.className = "eq-jet"; jet.title = "Valeur retenue pour les objets dont les effets varient";
  [["max", "Jets maximum"], ["moy", "Jets moyens"], ["min", "Jets minimum"]].forEach(([v, t]) => jet.appendChild(new Option(t, v)));
  jet.value = s.jet; jet.addEventListener("change", () => { s.jet = jet.value; sauver(); afficherEquipement(); });
  const lbl = t => el("span", "eq-lbl", t);
  barre.append(lbl("Stuff"), sel,
    bouton("Nouveau", "Créer un stuff vide", () => { const n = { id: uid(), nom: "Nouveau stuff", niveau: s.niveau, jet: "max", base: {}, parcho: {}, objets: {} }; stuffsListe().push(n); etat.stuffActif = n.id; sauver(); afficherEquipement(); }),
    bouton("Renommer", "Changer le nom de ce stuff", () => equipDemanderTexte("Nom du stuff", s.nom, v => { s.nom = v.slice(0, 60) || s.nom; sauver(); afficherEquipement(); })),
    bouton("Dupliquer", "Créer une copie de ce stuff", () => { const n = JSON.parse(JSON.stringify(s)); n.id = uid(); n.nom = (s.nom + " (copie)").slice(0, 60); stuffsListe().push(n); etat.stuffActif = n.id; sauver(); afficherEquipement(); }),
    bouton("Supprimer", "Supprimer ce stuff", () => { if (!confirm("Supprimer le stuff « " + s.nom + " » ?")) return; etat.stuffs = stuffsListe().filter(x => x !== s); etat.stuffActif = ""; sauver(); afficherEquipement(); }),
    lbl("Niveau"), niv, jet,
    bouton("Exporter", "Copier un code à partager (Discord, amis…)", () => { copierTexte(codeStuff(s)); equipStatut("Code du stuff copié : colle-le où tu veux pour le partager."); }),
    bouton("Importer", "Coller le code d'un stuff partagé", () => equipDemanderTexte("Colle le code du stuff", "", v => importerCodeStuff(v), true)),
    bouton("Vers l'Atelier", "Ajouter les objets fabricables de ce stuff à la liste de l'Atelier", () => stuffVersAtelier(s)));
  return barre;
}
function corpsEquipement(s) {
  const grille = el("div", "eq-grille");
  grille.append(listeObjets(s), panneauEquipe(s), panneauStats(s));
  return grille;
}

/* Liste des objets : recherche par nom, filtre par emplacement et par caractéristique, glisser-déposer */
const eqFiltres = { texte: "", carac: "", min: 1, max: 200, equipables: true };
function listeObjets(s) {
  const carte = el("article", "carte eq-liste");
  carte.appendChild(el("h2", "", "Objets"));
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
    compte.textContent = res.length + " objet" + (res.length > 1 ? "s" : "") + (res.length > 150 ? " (150 premiers affichés)" : "");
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
  li.title = "Glisse l'objet sur un emplacement, ou double-clique pour l'équiper";
  const nom = el("span", "eq-nom"); nom.append(el("strong", "", o.n), el("small", "", (EQ_CATEGORIES[eqCategorie(o)] || {}).nom + " · niv. " + o.l + (o.l > s.niveau ? " · trop haut" : "")));
  li.append(iconeObjet(o.img), nom);
  if (valeur !== null) li.appendChild(el("span", "eq-val", (valeur > 0 ? "+" : "") + valeur));
  if (o.l > s.niveau) li.classList.add("trop-haut");
  li.addEventListener("dragstart", ev => { ev.dataTransfer.setData("text/eq-objet", String(id)); ev.dataTransfer.effectAllowed = "copy"; document.body.classList.add("eq-glisse-" + eqCategorie(o)); });
  li.addEventListener("dragend", () => { document.body.className = document.body.className.replace(/\s?eq-glisse-\w+/g, ""); });
  li.addEventListener("dblclick", () => equiper(s, id));
  li.addEventListener("keydown", ev => { if (ev.key === "Enter") equiper(s, id); });
  li.addEventListener("mouseenter", () => survolObjet(s, id, li));
  li.addEventListener("mouseleave", () => survolObjet(s, null));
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

/* Emplacements équipés et panoplies */
function panneauEquipe(s) {
  const carte = el("article", "carte eq-equipe");
  carte.appendChild(el("h2", "", "Équipement"));
  const { pb } = eqProblemes(s);
  const grille = el("div", "eq-slots");
  EQ_EMPLACEMENTS.forEach(e => {
    const id = s.objets[e.id], o = id && eqObjet(id), c = EQ_CATEGORIES[e.cat];
    const b = el("div", "eq-slot eq-cat-" + e.cat + (o ? " plein" : "") + (pb[e.id] ? " probleme" : ""));
    b.tabIndex = 0;
    b.title = o ? o.n + " (niv. " + o.l + ")" + (pb[e.id] ? "\n⚠ " + pb[e.id].join("\n⚠ ") : "") + "\nClic : voir la fiche · clic droit : retirer · glisser : déplacer"
      : c.nom + " : glisse un objet ici, ou clique pour filtrer la liste";
    if (o) { b.appendChild(iconeObjet(o.img)); b.draggable = true; }
    else b.appendChild(el("span", "eq-slot-vide", c.nom));
    if (pb[e.id]) b.appendChild(el("span", "eq-alerte", "!"));
    b.addEventListener("click", () => { if (o) survolObjet(s, id, b, true); else { equipFiltreCat = e.cat; afficherEquipement(); } });
    b.addEventListener("contextmenu", ev => { ev.preventDefault(); if (o) { delete s.objets[e.id]; sauver(); afficherEquipement(); } });
    b.addEventListener("dragstart", ev => { ev.dataTransfer.setData("text/eq-slot", e.id); ev.dataTransfer.effectAllowed = "move"; });
    b.addEventListener("dragover", ev => { if (ev.dataTransfer.types.includes("text/eq-objet") || ev.dataTransfer.types.includes("text/eq-slot")) { ev.preventDefault(); b.classList.add("survol"); } });
    b.addEventListener("dragleave", () => b.classList.remove("survol"));
    b.addEventListener("drop", ev => {
      ev.preventDefault(); b.classList.remove("survol");
      const nouveau = Number(ev.dataTransfer.getData("text/eq-objet")), depuis = ev.dataTransfer.getData("text/eq-slot");
      if (nouveau) return equiper(s, nouveau, e.id);
      if (depuis && depuis !== e.id) {
        const de = EQ_EMPLACEMENTS.find(x => x.id === depuis);
        if (de.cat !== e.cat) { equipStatut("Cet objet ne va pas dans cet emplacement."); return; }
        const tmp = s.objets[e.id]; s.objets[e.id] = s.objets[depuis]; if (tmp) s.objets[depuis] = tmp; else delete s.objets[depuis];
        sauver(); afficherEquipement();
      }
    });
    grille.appendChild(b);
  });
  carte.appendChild(grille);
  const problemes = Object.entries(pb);
  if (problemes.length) {
    const ul = el("ul", "eq-problemes");
    problemes.forEach(([slot, l]) => l.forEach(t => ul.appendChild(el("li", /à vérifier/.test(t) ? "a-verifier" : "", (eqObjet(s.objets[slot]) || {}).n + " : " + t))));
    carte.append(el("h3", "", "Conditions"), ul);
  } else if (Object.keys(s.objets).length) carte.appendChild(el("p", "note eq-ok", "✓ Toutes les conditions d'équipement sont remplies."));
  const panos = eqPanoplies(s).filter(p => p.nb >= 2);
  if (panos.length) {
    carte.appendChild(el("h3", "", "Panoplies"));
    panos.forEach(p => {
      const d = el("details", "eq-pano"), sum = el("summary", "", p.nom + " · " + p.nb + " objets");
      const ul = el("ul", "eq-effets"); p.bonus.forEach(f => ul.appendChild(el("li", "", texteEffet(f, "max"))));
      d.append(sum, ul); carte.appendChild(d);
    });
  }
  const fiche = el("div", "eq-fiche"); fiche.id = "eq-fiche";
  fiche.appendChild(el("p", "note", "Survole un objet de la liste pour voir ses effets et la différence avec ce que tu portes."));
  carte.appendChild(fiche);
  return carte;
}
function survolObjet(s, id, ancre, fixe) {
  equipSurvol = id;
  const fiche = document.getElementById("eq-fiche");
  if (!fiche) return;
  majStats(s);
  if (!id) { if (!fiche.dataset.fixe) fiche.replaceChildren(el("p", "note", "Survole un objet de la liste pour voir ses effets et la différence avec ce que tu portes.")); return; }
  if (fixe) fiche.dataset.fixe = "1"; else delete fiche.dataset.fixe;
  const o = eqObjet(id);
  const tete = el("div", "eq-fiche-tete"), titre = el("div", "");
  titre.append(el("strong", "", o.n), el("small", "", (EQ_CATEGORIES[eqCategorie(o)] || {}).nom + " · niveau " + o.l + (o.s && bibliothequeEquip.panos[o.s] ? " · " + bibliothequeEquip.panos[o.s].n : "")));
  tete.append(iconeObjet(o.img), titre);
  const ul = el("ul", "eq-effets");
  if (o.a) ul.appendChild(el("li", "eq-arme", o.a.pa + " PA · portée " + o.a.po[0] + "–" + o.a.po[1] + (o.a.cc ? " · critique " + o.a.cc + " % (+" + o.a.bcc + ")" : "") + (o.a.deux ? " · deux mains" : "")));
  o.e.forEach(f => ul.appendChild(el("li", f[4] === 2 ? "eq-degats" : eqValeur(f, "max") < 0 ? "negatif" : "", texteEffet(f))));
  fiche.replaceChildren(tete, ul);
  if (o.c) { const r = eqEvaluer(eqAnalyserCritere(o.c), s, eqTotaux(s)); fiche.appendChild(el("p", "eq-condition" + (r.ok === false ? " ko" : ""), "Condition : " + r.texte)); }
}

/* Statistiques totales (avec la comparaison de l'objet survolé) et caractéristiques de base */
function panneauStats(s) {
  const carte = el("article", "carte eq-stats");
  carte.appendChild(el("h2", "", "Statistiques"));
  const corps = el("div", ""); corps.id = "eq-stats-corps";
  carte.appendChild(corps);
  const base = el("details", "eq-base"); base.open = !Object.keys(s.base).length;
  base.appendChild(el("summary", "", "Caractéristiques de base et parchemins"));
  const tab = el("div", "eq-base-grille");
  tab.append(el("span", ""), el("span", "eq-lbl", "Points"), el("span", "eq-lbl", "Parchemins"));
  EQ_BASE.forEach(([c, nom]) => {
    const champ = (o, plafond) => { const x = document.createElement("input"); x.type = "number"; x.min = 0; x.max = plafond; x.value = o[c] || ""; x.placeholder = "0";
      x.addEventListener("change", () => { const n = Math.max(0, Math.min(plafond, Math.floor(Number(x.value) || 0))); if (n) o[c] = n; else delete o[c]; sauver(); afficherEquipement(); }); return x; };
    tab.append(el("span", "", nom), champ(s.base, 2000), champ(s.parcho, 100));
  });
  base.appendChild(tab);
  carte.appendChild(base);
  setTimeout(() => majStats(s), 0);
  return carte;
}
function majStats(s) {
  const corps = document.getElementById("eq-stats-corps");
  if (!corps) return;
  const t = eqTotaux(s);
  let comp = null;
  if (equipSurvol) {
    const o = eqObjet(equipSurvol), cat = o && eqCategorie(o);
    if (o) { const essai = Object.assign({}, s.objets), dejaPorte = Object.values(s.objets).includes(equipSurvol); if (!dejaPorte) { const slot = emplacementLibre(s, cat); if (slot) essai[slot] = equipSurvol; } comp = eqTotaux(s, essai); }
  }
  const ligne = (c, nom) => {
    const v = c === "pv" ? t.pv : t[c] || 0, d = comp ? (c === "pv" ? comp.pv : comp[c] || 0) - v : 0;
    const li = el("li", "");
    li.append(el("span", "eq-stat-nom", nom), el("span", "eq-stat-val", String(v)));
    if (d) li.appendChild(el("span", "eq-delta " + (d > 0 ? "plus" : "moins"), (d > 0 ? "+" : "") + d));
    return li;
  };
  const bloc = (titre, ids) => { if (!ids.length) return null; const d = el("div", "eq-bloc"); const ul = el("ul", "eq-stat-liste"); ids.forEach(([c, n]) => ul.appendChild(ligne(c, n))); d.append(el("h3", "", titre), ul); return d; };
  const principales = [["pv", "Points de vie"]].concat(EQ_PRINCIPALES.map(c => [c, eqNomCarac(c)]));
  const autres = [...new Set(Object.keys(t).concat(comp ? Object.keys(comp) : []))].filter(k => k !== "pv" && !EQ_PRINCIPALES.includes(Number(k)) && ((t[k] || 0) || (comp && comp[k])))
    .map(Number).sort((a, b) => ((bibliothequeEquip.carac[a] || {}).o || 999) - ((bibliothequeEquip.carac[b] || {}).o || 999));
  const mot = c => ((bibliothequeEquip.carac[c] || {}).k + " " + eqNomCarac(c)).toLowerCase();
  const res = autres.filter(c => /resist|résist/.test(mot(c))), dom = autres.filter(c => !res.includes(c) && /damage|dommage|degat|dégât/.test(mot(c))), div = autres.filter(c => !res.includes(c) && !dom.includes(c));
  const alertes = [];
  if (t[1] > 12) alertes.push("Plus de 12 PA : le jeu plafonne les PA.");
  if (t[23] > 6) alertes.push("Plus de 6 PM : le jeu plafonne les PM.");
  corps.replaceChildren(...[bloc("Principales", principales), bloc("Dommages", dom.map(c => [c, eqNomCarac(c)])), bloc("Résistances", res.map(c => [c, eqNomCarac(c)])), bloc("Autres", div.map(c => [c, eqNomCarac(c)]))].filter(Boolean),
    ...alertes.map(a => el("p", "eq-alerte-texte", a)));
}

/* ── Partage : code texte à copier-coller ── */
const PREFIXE_STUFF = "COMPAGNON-STUFF:";
function codeStuff(s) {
  const o = { v: 1, n: s.nom, l: s.niveau, j: s.jet, b: s.base, p: s.parcho, o: s.objets };
  return PREFIXE_STUFF + btoa(unescape(encodeURIComponent(JSON.stringify(o))));
}
function importerCodeStuff(texte) {
  try {
    const brut = String(texte || "").trim().replace(/^COMPAGNON-STUFF:/i, "");
    const o = JSON.parse(decodeURIComponent(escape(atob(brut))));
    const [s] = normaliserStuffs([{ id: uid(), nom: o.n, niveau: o.l, jet: o.j, base: o.b, parcho: o.p, objets: o.o }]);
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
