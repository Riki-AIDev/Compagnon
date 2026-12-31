/* ═══ Objectifs (refonte après la 2.7.0) : objectifs par personnage, rythmes, compteurs, modèles, catégories, suivi ═══
   Un objectif : { id, texte, cat, pour, r, cible, queteId?, travel?, note?, rappel?, special?, av }
   - pour : "compte" (une seule case pour tout le compte), "tous" (chaque personnage du groupe) ou [identifiants]
   - r (rythme) : { t: jour | semaine | jours | n | mois | unique | recharge, jour, heure, jours, n, depuis, jm, fin, h }
   - av (avancement) : { <personnage ou "compte"> : { v: valeur, p: période où elle a été posée, le: date } }
     Une valeur ne compte que pour la période où elle a été posée : la remise à zéro n'efface rien, elle se lit (objPeriode).
   - special : "almanax" (case reliée à l'offrande du jour), "trousseau" (donjons du trousseau, remis à zéro le mardi à 10 h).
   Les anciens objectifs { type: quotidien | hebdo, fait } sont repris tels quels pour « tout le compte » (objNormaliser). */
const OBJECTIFS_CHANTIER = false;        // true : la page redevient « en chantier » (#agenda-chantier), tout le reste est gardé
document.body.classList.toggle("objectifs-chantier", OBJECTIFS_CHANTIER);

const OBJ_RYTHMES = { jour: "Chaque jour", semaine: "Chaque semaine", jours: "Certains jours", n: "Tous les X jours", mois: "Chaque mois", unique: "Une seule fois", recharge: "Après une recharge" };
const OBJ_QUOTIDIENS = ["jour", "jours"];          // rythmes comptés dans « Aujourd'hui », la série et le calendrier
const OBJ_MAX = 150, OBJ_JOURS_GARDES = 120;
const objNombre = (v, min, max, defaut) => { const n = Math.round(Number(v)); return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : defaut; };
const objDateValide = s => /^\d{4}-\d{2}-\d{2}$/.test(String(s || "")) ? String(s) : "";
const objHeureValide = s => /^\d{1,2}:\d{2}$/.test(String(s || "")) ? String(s) : "";

/* ── Données ── */
function objNormaliser(o) {
  o = o && typeof o === "object" ? o : {};
  const ancien = o.type === "quotidien" || o.type === "hebdo" || o.type === "declencheur";
  const r0 = o.r && typeof o.r === "object" ? o.r : { t: o.type === "quotidien" ? "jour" : "semaine" };
  const t = OBJ_RYTHMES[r0.t] ? r0.t : "jour";
  const r = { t };
  if (t === "semaine") { r.jour = objNombre(r0.jour, 0, 6, reglages.hebdoJour); r.heure = objHeureValide(r0.heure) || reglages.hebdoHeure; }
  if (t === "jours") r.jours = [...new Set((Array.isArray(r0.jours) ? r0.jours : [1, 3, 5]).map(Number).filter(j => j >= 0 && j <= 6))].sort();
  if (t === "n") { r.n = objNombre(r0.n, 2, 90, 3); r.depuis = objDateValide(r0.depuis) || ymd(objJourJeu()); }
  if (t === "mois") r.jm = objNombre(r0.jm, 1, 28, 1);
  if (t === "unique") r.fin = objDateValide(r0.fin);
  if (t === "recharge") r.h = objNombre(r0.h, 1, 24 * 14, 22);
  const pour = o.pour === "tous" || o.pour === "compte" ? o.pour : Array.isArray(o.pour) ? o.pour.map(String).slice(0, 40) : "compte";
  const n = {
    id: String(o.id || uid()).slice(0, 20), texte: String(o.texte || "").slice(0, 120), cat: String(o.cat || "").slice(0, 40), pour, r,
    cible: t === "recharge" ? 1 : objNombre(o.cible, 1, 9999, 1), av: {}
  };
  if (Number.isInteger(o.queteId)) n.queteId = o.queteId;
  if (/^-?\d+,-?\d+$/.test(String(o.travel || ""))) n.travel = String(o.travel);
  if (o.note) n.note = String(o.note).slice(0, 300);
  if (o.rappel && typeof o.rappel === "object" && (objHeureValide(o.rappel.heure) || o.rappel.recharge)) {
    n.rappel = {};
    if (objHeureValide(o.rappel.heure)) n.rappel.heure = objHeureValide(o.rappel.heure);
    if (Number.isInteger(o.rappel.jour) && o.rappel.jour >= 0 && o.rappel.jour <= 6) n.rappel.jour = o.rappel.jour;
    if (o.rappel.recharge) n.rappel.recharge = true;
  }
  if (["almanax", "trousseau"].includes(o.special)) n.special = o.special;
  if (o.guilde && MISSIONS.some(m => m[0] === o.guilde.m) && objDateValide(o.guilde.s)) n.guilde = { m: o.guilde.m, s: o.guilde.s };      // mission de guilde de la semaine (68-missions-guilde.js)
  if (ancien) {             // reprise : l'objectif coché le reste pour la période en cours
    if (o.fait && o.type !== "declencheur") n.av.compte = { v: 1, p: objPeriode(n), le: o.faitLe || new Date().toISOString() };
  } else if (o.av && typeof o.av === "object") {
    Object.entries(o.av).slice(0, 60).forEach(([k, a]) => {
      if (!a || typeof a !== "object") return;
      const v = objNombre(a.v, 0, 9999, 0);
      if (v > 0) n.av[String(k).slice(0, 40)] = { v, p: String(a.p || "").slice(0, 20), le: String(a.le || "").slice(0, 30) };
    });
  }
  return n;
}
function objNormaliserVue(v) {
  v = v && typeof v === "object" ? v : {};
  return { filtre: v.filtre === "tout" ? "tout" : "jour", masquer: !!v.masquer, cal: !!v.cal,
    cats: (Array.isArray(v.cats) ? v.cats : []).map(c => String(c).slice(0, 40)).slice(0, 40),
    replies: Object.fromEntries(Object.entries(v.replies && typeof v.replies === "object" ? v.replies : {}).filter(([, x]) => x).slice(0, 40).map(([k]) => [String(k).slice(0, 40), true])) };
}
function objNormaliserJours(j) {
  const o = {};
  Object.entries(j && typeof j === "object" ? j : {}).forEach(([k, v]) => { if (objDateValide(k) && Array.isArray(v)) o[k] = [objNombre(v[0], 0, 9999, 0), objNombre(v[1], 0, 9999, 0)]; });
  return o;
}

/* ── Périodes ── */
const objJourJeu = (d = new Date()) => { const j = dernierResetQuotidien(d); j.setHours(12, 0, 0, 0); return j; };   // jour de jeu (commence à l'heure des quotidiens)
function objPeriode(o, d = new Date()) {
  const r = o.r || {}, j = objJourJeu(d);
  if (o.special === "almanax") return "a" + dateAlmanax(0);
  switch (r.t) {
    case "semaine": return "s" + ymd(dernierResetHebdo(d, r.jour, r.heure));
    case "jours": return "d" + ymd(j);
    case "n": { const dep = new Date((r.depuis || ymd(j)) + "T12:00:00"); return "n" + Math.floor(Math.round((j - dep) / 864e5) / (r.n || 3)); }
    case "mois": { const m = new Date(j); if (m.getDate() < (r.jm || 1)) m.setMonth(m.getMonth() - 1); return "m" + m.getFullYear() + "-" + (m.getMonth() + 1); }
    case "unique": return "u";
    case "recharge": return "r";
    default: return "d" + ymd(j);
  }
}
/* Faisable dans la période en cours : certains jours seulement, ou avant la date de fin */
function objActif(o, d = new Date()) {
  const r = o.r || {};
  if (r.t === "jours") return (r.jours || []).includes(objJourJeu(d).getDay());
  if (r.t === "unique" && r.fin) return ymd(objJourJeu(d)) <= r.fin;
  return true;
}
const objExpire = o => o.r.t === "unique" && !!o.r.fin && ymd(objJourJeu()) > o.r.fin;
function objCases(o) {
  if (o.pour === "compte") return ["compte"];
  const ids = etat.groupe.map(p => p.id);
  return o.pour === "tous" ? ids : ids.filter(id => o.pour.includes(id));
}
function objValeur(o, slot) {
  if (o.special === "almanax") return etat.almanax.fait === dateAlmanax(0) ? o.cible : 0;
  const a = o.av[slot];
  if (!a) return 0;
  if (o.r.t === "recharge") return Date.now() < new Date(a.le).getTime() + o.r.h * 3600e3 ? 1 : 0;
  return a.p === objPeriode(o) ? a.v : 0;
}
const objFait = (o, slot) => objValeur(o, slot) >= o.cible;
const objToutFait = o => objCases(o).every(s => objFait(o, s));
function objRechargeRestante(o, slot) {
  const a = o.av[slot];
  return o.r.t === "recharge" && a ? Math.max(0, new Date(a.le).getTime() + o.r.h * 3600e3 - Date.now()) : 0;
}
const objDuree = ms => { const m = Math.ceil(ms / 60000), h = Math.floor(m / 60), j = Math.floor(h / 24); return j >= 2 ? j + " j" : h ? h + " h " + String(m % 60).padStart(2, "0") : m + " min"; };
const objNomCase = slot => slot === "compte" ? "" : ((etat.groupe.find(p => p.id === slot) || {}).nom || "?");

/* ── Modifier une case ── */
const objToutFiniNote = new Set();      // « tout est fait pour X » n'est noté qu'une fois par jour
function objRegler(o, slot, v) {
  const avant = objFait(o, slot);
  v = Math.max(0, Math.min(o.cible, Math.round(v)));
  if (o.special === "almanax") {
    const jour = dateAlmanax(0);
    etat.almanax.fait = v >= o.cible ? jour : "";
    const c = document.getElementById("alm-fait"); if (c) c.checked = !!etat.almanax.fait;
  } else if (v > 0) o.av[slot] = { v, p: objPeriode(o), le: new Date().toISOString() };
  else delete o.av[slot];
  const apres = objFait(o, slot);
  if (apres && !avant && typeof noterJournal === "function") {
    noterJournal("objectif", o.texte + (slot !== "compte" ? " (" + objNomCase(slot) + ")" : ""));
    objVerifierToutFini();
  }
  if (apres !== avant && o.special !== "almanax") {                    // historique complet (l'offrande y est notée par hcSurveiller)
    const k = "o:" + o.id + ":" + slot + ":" + objPeriode(o);
    if (apres) hcNoter(o.guilde ? "guilde" : "objectif", o.texte, { i: slot, d: o.guilde ? GM_PAR_ID.get(o.guilde.m).quoi : o.cible > 1 ? o.cible + " / " + o.cible : "", k }); else hcCorriger(k, { x: 1 });
  }
  objNoterJour(); sauver(); objMaj();
}
/* Tous les objectifs du jour sont faits pour un personnage (ou pour le compte) : une ligne dans la session en cours */
function objVerifierToutFini() {
  const jour = ymd(objJourJeu()), du = objDuJour();
  const parCase = {};
  du.forEach(([o, s]) => { (parCase[s] = parCase[s] || []).push(objFait(o, s)); });
  Object.entries(parCase).forEach(([s, l]) => {
    const cle = jour + "|" + s;
    if (l.length && l.every(Boolean) && !objToutFiniNote.has(cle)) {
      objToutFiniNote.add(cle);
      noterJournal("objectif", s === "compte" ? "Tous les objectifs du jour du compte sont faits" : "Tous les objectifs du jour sont faits pour " + objNomCase(s));
    }
  });
}

/* ── Suivi : jour, série, semaine ── */
const objDuJour = () => etat.objectifs.filter(o => OBJ_QUOTIDIENS.includes(o.r.t) && objActif(o)).flatMap(o => objCases(o).map(s => [o, s]));
function objNoterJour() {
  const du = objDuJour(), cle = ymd(objJourJeu());
  if (!etat.objJours) etat.objJours = {};
  if (du.length) etat.objJours[cle] = [du.filter(([o, s]) => objFait(o, s)).length, du.length];
  const limite = new Date(objJourJeu()); limite.setDate(limite.getDate() - OBJ_JOURS_GARDES);
  Object.keys(etat.objJours).forEach(k => { if (k < ymd(limite)) delete etat.objJours[k]; });
}
const objJourComplet = k => { const v = (etat.objJours || {})[k]; return !!v && v[1] > 0 && v[0] >= v[1]; };
function objSerie() {
  const d = objJourJeu();
  if (!objJourComplet(ymd(d))) d.setDate(d.getDate() - 1);      // la journée en cours n'interrompt pas la série tant qu'elle n'est pas finie
  let n = 0;
  while (objJourComplet(ymd(d)) && n < 400) { n++; d.setDate(d.getDate() - 1); }
  return n;
}
function objSemaine() {
  const debut = dernierResetHebdo(new Date()), d = objJourJeu(), j = etat.objJours || {};
  let faits = 0, total = 0;
  for (let i = 0; i < 7; i++) { const k = ymd(d); if (new Date(k + "T23:59:59") < debut) break; if (j[k]) { faits += j[k][0]; total += j[k][1]; } d.setDate(d.getDate() - 1); }
  const hebdo = etat.objectifs.filter(o => o.r.t === "semaine").flatMap(o => objCases(o).map(s => objFait(o, s)));
  return { pct: total ? Math.floor(100 * faits / total) : null, hebdoFaits: hebdo.filter(Boolean).length, hebdoTotal: hebdo.length };
}
/* Avancement résumé (accueil) : cases du jour et cases de la semaine */
function objResume() {
  const du = objDuJour(), hebdo = etat.objectifs.filter(o => o.r.t === "semaine").flatMap(o => objCases(o).map(s => [o, s]));
  return { jour: [du.filter(([o, s]) => objFait(o, s)).length, du.length], semaine: [hebdo.filter(([o, s]) => objFait(o, s)).length, hebdo.length] };
}

/* ── Textes ── */
function objRythmeTexte(o) {
  const r = o.r;
  switch (r.t) {
    case "semaine": return "Chaque semaine · " + JOURS_COURTS[r.jour].toLowerCase() + " " + r.heure;
    case "jours": return (r.jours || []).map(j => JOURS_COURTS[j].toLowerCase()).join(", ") || "Aucun jour choisi";
    case "n": return "Tous les " + r.n + " jours";
    case "mois": return "Chaque mois · le " + r.jm;
    case "unique": return r.fin ? "Avant le " + new Date(r.fin + "T12:00:00").toLocaleDateString("fr-FR", { day: "numeric", month: "long" }) : "Une seule fois";
    case "recharge": return "Recharge de " + objDuree(r.h * 3600e3);
    default: return "Chaque jour";
  }
}
function objProchaineRemise(o) {
  const r = o.r, now = new Date();
  if (o.special === "almanax" || r.t === "jour" || r.t === "jours") { const d = dernierResetQuotidien(now); d.setDate(d.getDate() + 1); return d - now; }
  if (r.t === "semaine") { const d = dernierResetHebdo(now, r.jour, r.heure); d.setDate(d.getDate() + 7); return d - now; }
  return 0;
}
function objDepart(o) {
  if (o.travel) { const [x, y] = o.travel.split(",").map(Number); return { x, y }; }
  if (!o.queteId || !referentielQuetes || !referentielQuetes.repetables) return null;
  const ref = referentielQuetes.repetables.find(r => r.id === o.queteId);
  if (!ref) return null;
  if (ref.depart) return ref.depart;
  for (const e of ((ref.quete && ref.quete.etapes) || []))
    for (const ob of e.objectifs || []) if (ob.x !== null && ob.x !== undefined) return { x: ob.x, y: ob.y };
  return null;
}
/* Donjons du trousseau faits cette semaine, par personnage (case « semaine » des donjons) */
const objTrousseau = id => Object.values(((etat.progression || {})[id] || {}).donjons || {}).filter(p => p && p.semaine).length;

/* ── Page ── */
let objTimer = null;
function objMaj() {
  if (!etatCharge) return;
  clearTimeout(objTimer);
  objTimer = setTimeout(() => { objAfficher(); if (typeof majAccueil === "function") majAccueil(); objSyncJour(); }, 30);
}
/* Après une sauvegarde faite ailleurs (offrande de l'Almanax, donjon du trousseau…) : la page et la petite fenêtre suivent */
let objTimerSauvegarde = null;
function objSurSauvegarde() { clearTimeout(objTimerSauvegarde); objTimerSauvegarde = setTimeout(() => { objAfficher(); objSyncJour(); }, 120); }
function objCategories() {
  const vues = etat.objVue.cats, presentes = [...new Set(etat.objectifs.map(o => o.cat))];
  return [...vues.filter(c => presentes.includes(c)), ...presentes.filter(c => !vues.includes(c))];
}
const objNomCat = c => c || "Général";
function objCaseBouton(o, slot) {
  const v = objValeur(o, slot), fait = v >= o.cible, reste = objRechargeRestante(o, slot);
  const b = el("button", "obj-case" + (fait ? " fait" : "") + (o.cible > 1 ? " compteur" : "") + (reste ? " recharge" : ""));
  b.type = "button";
  const qui = slot === "compte" ? "tout le compte" : objNomCase(slot);
  if (reste) { b.textContent = "⏳ " + objDuree(reste); b.title = "De nouveau faisable dans " + objDuree(reste) + " (" + qui + "). Clic : annuler"; }
  else if (o.cible > 1) { b.textContent = v + "/" + o.cible; b.title = qui + " : clic pour +1, clic droit pour −1"; }
  else { b.textContent = fait ? "✓" : ""; b.title = (fait ? "Fait" : "À faire") + " : " + qui; }
  b.setAttribute("aria-pressed", String(fait));
  b.addEventListener("click", () => objRegler(o, slot, o.cible > 1 ? Math.min(o.cible, v + 1) : fait ? 0 : 1));
  b.addEventListener("contextmenu", ev => { if (o.cible > 1) { ev.preventDefault(); objRegler(o, slot, v - 1); } });
  return b;
}
function objAfficher() {
  const zone = document.getElementById("obj-zone");
  if (!zone || !etatCharge || OBJECTIFS_CHANTIER || !document.getElementById("agenda").classList.contains("visible")) return;   // redessiné à l'ouverture de la page
  objNoterJour();
  const persos = etat.groupe, vue = etat.objVue;
  // en-tête : avancement, série, semaine, boutons
  const res = objResume(), serie = objSerie(), sem = objSemaine();
  const tuile = (val, nom, aide, pct) => { const t = el("div", "obj-tuile"); t.title = aide; t.append(el("strong", "", val), el("span", "", nom)); if (pct !== undefined) { const j = el("i", "obj-tuile-jauge"); j.style.setProperty("--p", pct + "%"); t.appendChild(j); } return t; };
  const tuiles = el("div", "obj-tuiles");
  tuiles.append(
    tuile(res.jour[1] ? res.jour[0] + "/" + res.jour[1] : "–", "Aujourd'hui", "Cases des objectifs du jour cochées", res.jour[1] ? 100 * res.jour[0] / res.jour[1] : 0),
    tuile(res.semaine[1] ? res.semaine[0] + "/" + res.semaine[1] : "–", "Cette semaine", "Cases des objectifs hebdomadaires cochées", res.semaine[1] ? 100 * res.semaine[0] / res.semaine[1] : 0),
    tuile(serie ? serie + " j" : "0", "Série", "Jours d'affilée où tous les objectifs du jour ont été faits"),
    tuile(sem.pct === null ? "–" : sem.pct + " %", "Régularité", "Part des objectifs du jour faits depuis la dernière remise à zéro hebdomadaire"));
  const outils = el("div", "obj-outils");
  const filtre = el("div", "obj-filtre");
  [["jour", "Aujourd'hui"], ["tout", "Tout"]].forEach(([f, nom]) => {
    const b = el("button", f === vue.filtre ? "actif" : "", nom); b.type = "button";
    b.addEventListener("click", () => { vue.filtre = f; sauver(); objAfficher(); });
    filtre.appendChild(b);
  });
  const masquer = el("label", "case petit"), cm = document.createElement("input");
  cm.type = "checkbox"; cm.checked = vue.masquer;
  cm.addEventListener("change", () => { vue.masquer = cm.checked; sauver(); objAfficher(); });
  masquer.append(cm, " Masquer ce qui est fait");
  outils.append(filtre, masquer, el("span", "obj-espace"),
    boutonEncy(vue.cal ? "Masquer le calendrier" : "Calendrier", () => { vue.cal = !vue.cal; sauver(); objAfficher(); }, "bouton-petit", "Les 8 dernières semaines"),
    boutonEncy("Missions de guilde", () => gmFenetre(), "bouton-petit", "Suivre les missions de ta guilde cette semaine, et les partager avec un code"),
    boutonEncy("Modèles", () => objModeles(), "bouton-petit", "Ajouter un objectif tout prêt : Almanax, trousseau, quêtes répétables"),
    boutonEncy("+ Nouvel objectif", () => objEditeur(null), "bouton", "Créer un objectif"));
  const tete = el("div", "carte obj-tete");
  tete.append(tuiles, outils);
  const sorties = [tete];
  if (vue.cal) sorties.push(objCalendrier());

  // tableau
  const visibles = etat.objectifs.filter(o => vue.filtre === "tout" || (objActif(o) && !objExpire(o))).filter(o => !vue.masquer || !objToutFait(o));
  const carte = el("div", "carte obj-table-carte");
  if (!etat.objectifs.length) {
    carte.append(el("p", "vide", "Aucun objectif pour l'instant."), el("p", "note", "Crée le tien avec « + Nouvel objectif », ou pars d'un modèle (offrande de l'Almanax, trousseau de donjons, quêtes répétables)."));
    sorties.push(carte); zone.replaceChildren(...sorties); return;
  }
  const table = el("table", "obj-table"), thead = document.createElement("thead"), tr0 = document.createElement("tr");
  tr0.append(el("th", "obj-col-poignee"), el("th", "obj-col-nom", "Objectif"));
  persos.forEach(p => { const th = el("th", "obj-col-perso"); th.append(el("span", "", p.nom || "?"), el("small", "", "niv. " + (p.niveau || "?"))); tr0.appendChild(th); });
  tr0.appendChild(el("th", "obj-col-actions"));
  thead.appendChild(tr0); table.appendChild(thead);
  const tbody = document.createElement("tbody");
  const nbCol = persos.length + 3;
  objCategories().forEach(cat => {
    const liste = visibles.filter(o => o.cat === cat), toutes = etat.objectifs.filter(o => o.cat === cat);
    if (!liste.length && vue.filtre !== "tout") return;
    const replie = !!vue.replies[objNomCat(cat)];
    const trc = el("tr", "obj-cat" + (replie ? " replie" : "")), tdc = el("td");
    tdc.colSpan = nbCol;
    const poig = el("span", "obj-poignee", "⠿"); poig.draggable = true; poig.title = "Glisser pour déplacer la catégorie";
    poig.addEventListener("dragstart", ev => { ev.dataTransfer.setData("text/plain", "cat:" + cat); ev.dataTransfer.effectAllowed = "move"; });
    const bas = toutes.flatMap(o => objActif(o) ? objCases(o).map(s => objFait(o, s)) : []);
    const titre = el("button", "obj-cat-titre"); titre.type = "button";
    titre.append(el("span", "obj-cat-fleche", replie ? "▸" : "▾"), el("strong", "", objNomCat(cat)), el("span", "note", bas.length ? bas.filter(Boolean).length + "/" + bas.length : ""));
    titre.addEventListener("click", () => { if (replie) delete vue.replies[objNomCat(cat)]; else vue.replies[objNomCat(cat)] = true; sauver(); objAfficher(); });
    tdc.append(poig, titre); trc.appendChild(tdc);
    objCibleDepot(trc, null, cat);
    tbody.appendChild(trc);
    if (replie) return;
    liste.forEach(o => tbody.appendChild(objLigne(o, persos)));
  });
  table.appendChild(tbody);
  carte.appendChild(table);
  if (!visibles.length) carte.appendChild(el("p", "vide", vue.filtre === "jour" ? "Rien à faire aujourd'hui : tout est fini, ou tes objectifs ne tombent pas ce jour-là. Choisis « Tout » pour les voir." : "Tout est fait."));
  sorties.push(carte);
  zone.replaceChildren(...sorties);
}
function objLigne(o, persos) {
  const tr = el("tr", "obj-ligne" + (objToutFait(o) ? " fini" : "") + (!objActif(o) || objExpire(o) ? " inactif" : ""));
  tr.dataset.id = o.id;
  const poig = el("td", "obj-col-poignee"), p = el("span", "obj-poignee", "⠿");
  p.draggable = true; p.title = "Glisser pour déplacer";
  p.addEventListener("dragstart", ev => { ev.dataTransfer.setData("text/plain", "obj:" + o.id); ev.dataTransfer.effectAllowed = "move"; tr.classList.add("glisse"); });
  p.addEventListener("dragend", () => tr.classList.remove("glisse"));
  poig.appendChild(p);
  const nom = el("td", "obj-col-nom"), t = el("div", "obj-nom");
  t.append(el("strong", "", o.texte || "Sans nom"));
  const d = objDepart(o);
  if (d) t.appendChild(boutonCoord(d.x, d.y));
  const meta = el("div", "obj-meta");
  meta.appendChild(el("span", "obj-badge", objRythmeTexte(o)));
  if (objExpire(o)) meta.appendChild(el("span", "obj-badge alerte", "Expiré"));
  else if (!objActif(o)) meta.appendChild(el("span", "obj-badge", "Pas aujourd'hui"));
  const rem = objProchaineRemise(o);
  if (rem && objActif(o)) meta.appendChild(el("span", "note", "remise à zéro dans " + objDuree(rem)));
  if (o.rappel && (o.rappel.heure || o.rappel.recharge)) meta.appendChild(el("span", "note", "🔔 " + (o.rappel.heure ? (o.rappel.jour !== undefined ? JOURS_COURTS[o.rappel.jour].toLowerCase() + " " : "") + o.rappel.heure : "fin de recharge")));
  if (o.special === "trousseau") { const l = objCases(o).map(s => objNomCase(s) + " " + objTrousseau(s)).join(" · "); if (l) meta.appendChild(el("span", "note", "Donjons notés cette semaine : " + l)); }
  if (o.guilde) { const m = GM_PAR_ID.get(o.guilde.m); meta.append(el("span", "note", m.quoi), el("span", "note", gmBase(m))); }
  if (o.note) { const n = el("span", "obj-note", "📝 " + o.note); meta.appendChild(n); }
  nom.append(t, meta);
  tr.append(poig, nom);
  if (o.pour === "compte") {
    const td = el("td", "obj-cellule obj-compte"); td.colSpan = Math.max(1, persos.length);
    const l = el("div", "obj-compte-contenu"); l.append(objCaseBouton(o, "compte"), el("span", "note", "pour tout le compte"));
    td.appendChild(l); tr.appendChild(td);
  } else {
    const cases = new Set(objCases(o));
    persos.forEach(pr => { const td = el("td", "obj-cellule"); td.appendChild(cases.has(pr.id) ? objCaseBouton(o, pr.id) : el("span", "obj-sans", "·")); tr.appendChild(td); });
  }
  const act = el("td", "obj-col-actions");
  act.append(boutonEncy("⧉", () => suiviObjectif(o), "obj-modifier" + (suivi({ g: "obj", id: o.id }) ? " obj-suivi" : ""), "Suivre sur le jeu, avec d'autres si tu veux ; reclique pour le retirer du suivi"));
  if (o.guilde) act.append(boutonEncy("✕", () => gmRetirer([o.guilde.m]), "obj-modifier", "Retirer cette mission"));
  else act.append(boutonEncy("✎", () => objEditeur(o), "obj-modifier", "Modifier ou supprimer"));
  tr.appendChild(act);
  objCibleDepot(tr, o.id, o.cat);
  return tr;
}
/* Glisser-déposer : un objectif se pose avant la ligne visée (et prend sa catégorie), ou à la fin d'une catégorie ; une catégorie se pose avant une autre */
function objCibleDepot(tr, avantId, cat) {
  tr.addEventListener("dragover", ev => { ev.preventDefault(); tr.classList.add("depot"); });
  tr.addEventListener("dragleave", () => tr.classList.remove("depot"));
  tr.addEventListener("drop", ev => {
    ev.preventDefault(); tr.classList.remove("depot");
    const v = ev.dataTransfer.getData("text/plain");
    if (v.startsWith("obj:")) {
      const id = v.slice(4), i = etat.objectifs.findIndex(o => o.id === id);
      if (i < 0 || id === avantId) return;
      const [o] = etat.objectifs.splice(i, 1);
      o.cat = cat;
      let j = avantId ? etat.objectifs.findIndex(x => x.id === avantId) : -1;
      if (j < 0) { j = etat.objectifs.length; for (let k = etat.objectifs.length - 1; k >= 0; k--) if (etat.objectifs[k].cat === cat) { j = k + 1; break; } }
      etat.objectifs.splice(j, 0, o);
    } else if (v.startsWith("cat:")) {
      const c = v.slice(4); if (c === cat) return;
      const ordre = objCategories().filter(x => x !== c);
      ordre.splice(Math.max(0, ordre.indexOf(cat)), 0, c);
      etat.objVue.cats = ordre;
    } else return;
    sauver(); objMaj();
  });
}
function objCalendrier() {
  const c = el("div", "carte obj-cal"), grille = el("div", "obj-cal-grille");
  const fin = objJourJeu(), debut = new Date(fin);
  debut.setDate(debut.getDate() - 55 - ((debut.getDay() + 6) % 7));        // 8 semaines complètes, du lundi
  ["L", "M", "M", "J", "V", "S", "D"].forEach(j => grille.appendChild(el("span", "obj-cal-jour", j)));
  const j = etat.objJours || {};
  for (const d = new Date(debut); d <= fin || d.getDay() !== 1; d.setDate(d.getDate() + 1)) {
    const k = ymd(d), v = j[k], futur = d > fin;
    const niveau = futur ? "futur" : !v ? "vide" : v[0] >= v[1] ? "complet" : v[0] === 0 ? "rien" : "partiel";
    const s = el("span", "obj-cal-case " + niveau);
    s.title = d.toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long" }) + (futur ? "" : v ? " : " + v[0] + "/" + v[1] : " : pas de donnée");
    if (v && !futur && v[0] < v[1] && v[0] > 0) s.style.setProperty("--p", String(v[0] / v[1]));
    grille.appendChild(s);
    if (d.getDay() === 0 && d > fin) break;
  }
  const legende = el("p", "note obj-cal-legende", "Chaque case est un jour : pleine si tous les objectifs du jour ont été faits. Les jours sans Compagnon ouvert n'ont pas de donnée.");
  c.append(el("h3", "", "Les 8 dernières semaines"), grille, legende);
  return c;
}

/* ── Fenêtre de création et de modification ── */
function objFermerModale() { document.querySelectorAll(".obj-modale-fond").forEach(f => f.remove()); }
function objModale(titre) {
  objFermerModale();
  const fond = el("div", "presentation obj-modale-fond"), boite = el("div", "obj-modale");
  fond.setAttribute("role", "dialog"); fond.setAttribute("aria-modal", "true"); fond.setAttribute("aria-label", titre);
  fond.addEventListener("click", ev => { if (ev.target === fond) objFermerModale(); });
  fond.addEventListener("keydown", ev => { if (ev.key === "Escape") objFermerModale(); });
  const tete = el("div", "obj-modale-tete");
  tete.append(el("h2", "", titre), boutonEncy("✕", objFermerModale, "obj-fermer", "Fermer"));
  boite.appendChild(tete); fond.appendChild(boite); document.body.appendChild(fond);
  return boite;
}
function objChamp(libelle, controle, aide) {
  const l = el("label", "obj-champ"); l.append(el("span", "obj-champ-nom", libelle), controle);
  if (aide) l.appendChild(el("small", "note", aide));
  return l;
}
function objEditeur(o) {
  const nouveau = !o;
  const brouillon = objNormaliser(o ? JSON.parse(JSON.stringify(o)) : { texte: "", pour: "tous", r: { t: "jour" }, cat: "" });
  const boite = objModale(nouveau ? "Nouvel objectif" : "Modifier l'objectif");
  const corps = el("div", "obj-form");
  const input = (type, valeur, attrs = {}) => { const i = document.createElement("input"); i.type = type; i.value = valeur; i.className = "saisie"; Object.assign(i, attrs); return i; };
  const texte = input("text", brouillon.texte, { placeholder: "Par exemple : Quête du Kolizéum, récolter le blé…", maxLength: 120 });
  const cat = input("text", brouillon.cat, { placeholder: "Général", maxLength: 40 });
  const liste = document.createElement("datalist"); liste.id = "obj-cats";
  objCategories().filter(Boolean).forEach(c => liste.appendChild(new Option(c)));
  cat.setAttribute("list", "obj-cats");
  corps.append(objChamp("Nom", texte), objChamp("Catégorie", cat, "Les objectifs de même catégorie sont regroupés."), liste);
  if (brouillon.special) corps.appendChild(el("p", "note", brouillon.special === "almanax" ? "Relié à l'offrande de l'Almanax : cocher l'un coche l'autre." : "Trousseau de donjons : remis à zéro par le jeu chaque mardi à 10 h."));

  // pour qui
  const pour = el("div", "obj-pour");
  let choixPour = brouillon.pour === "compte" ? "compte" : brouillon.pour === "tous" ? "tous" : "choix";
  const persosChoisis = new Set(Array.isArray(brouillon.pour) ? brouillon.pour : etat.groupe.map(p => p.id));
  const zonePersos = el("div", "obj-persos");
  const peindrePour = () => { zonePersos.hidden = choixPour !== "choix"; };
  [["compte", "Tout le compte", "une seule case"], ["tous", "Chaque personnage", "une case par personnage du groupe"], ["choix", "Certains personnages", "à choisir"]].forEach(([v, nom, aide]) => {
    const l = el("label", "case"), r = document.createElement("input");
    r.type = "radio"; r.name = "obj-pour"; r.checked = v === choixPour; r.disabled = brouillon.special === "almanax" && v !== "compte";
    r.addEventListener("change", () => { choixPour = v; peindrePour(); });
    l.append(r, el("strong", "", nom), el("span", "note", " " + aide)); pour.appendChild(l);
  });
  etat.groupe.forEach(p => {
    const l = el("label", "case"), c = document.createElement("input");
    c.type = "checkbox"; c.checked = persosChoisis.has(p.id);
    c.addEventListener("change", () => { if (c.checked) persosChoisis.add(p.id); else persosChoisis.delete(p.id); });
    l.append(c, " " + (p.nom || "?")); zonePersos.appendChild(l);
  });
  pour.appendChild(zonePersos); peindrePour();
  corps.appendChild(objChamp("Pour qui", pour));

  // rythme
  const rythme = document.createElement("select"); rythme.className = "saisie";
  Object.entries(OBJ_RYTHMES).forEach(([k, v]) => rythme.appendChild(new Option(v, k)));
  rythme.value = brouillon.r.t; rythme.disabled = !!brouillon.special;
  const details = el("div", "obj-rythme-details");
  const r = Object.assign({ jour: reglages.hebdoJour, heure: reglages.hebdoHeure, jours: [1, 3, 5], n: 3, jm: 1, fin: "", h: 22 }, brouillon.r);
  const peindreRythme = () => {
    details.replaceChildren();
    const t = rythme.value;
    if (t === "jour") details.appendChild(el("p", "note", "Remis à zéro chaque jour à " + reglages.quotidien + " (heure réglable dans les Paramètres)."));
    if (t === "semaine") {
      const j = document.createElement("select"); j.className = "saisie";
      [1, 2, 3, 4, 5, 6, 0].forEach(x => j.appendChild(new Option(JOURS_SEMAINE[x], String(x))));
      j.value = String(r.jour); j.addEventListener("change", () => { r.jour = Number(j.value); });
      const h = input("time", r.heure); h.addEventListener("input", () => { r.heure = h.value || reglages.hebdoHeure; });
      details.append(objChamp("Remise à zéro le", j), objChamp("à", h));
    }
    if (t === "jours") {
      const g = el("div", "obj-jours");
      [1, 2, 3, 4, 5, 6, 0].forEach(x => {
        const b = el("button", r.jours.includes(x) ? "actif" : "", JOURS_COURTS[x]); b.type = "button";
        b.addEventListener("click", () => { r.jours = r.jours.includes(x) ? r.jours.filter(y => y !== x) : [...r.jours, x]; b.classList.toggle("actif"); });
        g.appendChild(b);
      });
      details.appendChild(objChamp("Les jours", g, "L'objectif n'apparaît dans « Aujourd'hui » que ces jours-là."));
    }
    if (t === "n") { const n = input("number", r.n, { min: 2, max: 90 }); n.addEventListener("input", () => { r.n = Number(n.value); }); details.appendChild(objChamp("Tous les … jours", n, "Compté à partir de la création de l'objectif.")); }
    if (t === "mois") { const n = input("number", r.jm, { min: 1, max: 28 }); n.addEventListener("input", () => { r.jm = Number(n.value); }); details.appendChild(objChamp("Remise à zéro le … du mois", n)); }
    if (t === "unique") { const f = input("date", r.fin); f.addEventListener("input", () => { r.fin = f.value; }); details.appendChild(objChamp("Date de fin (facultative)", f, "Pratique pour un événement : l'objectif est signalé expiré après cette date.")); }
    if (t === "recharge") { const h = input("number", r.h, { min: 1, max: 336 }); h.addEventListener("input", () => { r.h = Number(h.value); }); details.appendChild(objChamp("Recharge (heures)", h, "Une fois coché, l'objectif redevient faisable après ce délai, compté depuis le moment où tu as coché.")); }
    peindreRappel();
  };
  rythme.addEventListener("change", peindreRythme);
  corps.append(objChamp("Rythme", rythme), details);

  // compteur
  const cible = input("number", brouillon.cible, { min: 1, max: 9999 });
  const champCible = objChamp("Nombre à atteindre", cible, "1 = une simple case. Plus : un compteur (clic pour +1, clic droit pour −1).");
  corps.appendChild(champCible);

  // lieu, note
  const travel = input("text", brouillon.travel ? "/travel " + brouillon.travel : "", { placeholder: "/travel x,y" });
  const note = document.createElement("textarea"); note.className = "saisie"; note.rows = 2; note.maxLength = 300; note.value = brouillon.note || ""; note.placeholder = "Ce qu'il faut emporter, le PNJ à voir…";
  corps.append(objChamp("Coordonnées", travel, brouillon.queteId ? "Vide : point de départ de la quête liée." : "Facultatif : bouton pour copier la commande /travel."), objChamp("Note", note));
  if (brouillon.queteId) {
    const q = ((referentielQuetes && referentielQuetes.repetables) || []).find(x => x.id === brouillon.queteId);
    const lien = el("p", "note obj-lien", "Quête liée : " + (q ? q.nom : "n°" + brouillon.queteId) + " ");
    lien.appendChild(boutonEncy("Retirer le lien", () => { delete brouillon.queteId; lien.remove(); }, "lien"));
    corps.appendChild(lien);
  }

  // rappel
  const zoneRappel = el("div", "obj-rappel");
  const rappelHeure = input("time", (brouillon.rappel && brouillon.rappel.heure) || "");
  const rappelJour = document.createElement("select"); rappelJour.className = "saisie";
  [1, 2, 3, 4, 5, 6, 0].forEach(x => rappelJour.appendChild(new Option(JOURS_SEMAINE[x], String(x))));
  rappelJour.value = String(brouillon.rappel && brouillon.rappel.jour !== undefined ? brouillon.rappel.jour : r.jour);
  const rappelRecharge = document.createElement("input"); rappelRecharge.type = "checkbox"; rappelRecharge.checked = !!(brouillon.rappel && brouillon.rappel.recharge);
  function peindreRappel() {
    zoneRappel.replaceChildren();
    const t = rythme.value;
    zoneRappel.appendChild(objChamp(t === "unique" ? "Rappel le jour de la fin, à" : "Rappel à", rappelHeure, t === "unique" ? "Vide : rappel à 18:00 le jour de la date de fin, s'il en a une." : "Vide : pas de rappel. Notification seulement s'il reste quelque chose à faire."));
    if (t === "semaine" || t === "mois") zoneRappel.appendChild(objChamp("le", rappelJour));
    if (t === "recharge") { const l = el("label", "case"); l.append(rappelRecharge, " Me prévenir quand la recharge est finie"); zoneRappel.appendChild(l); }
  }
  corps.appendChild(zoneRappel);
  peindreRythme();

  // boutons
  const pied = el("div", "obj-modale-pied");
  if (!nouveau) pied.appendChild(boutonEncy("Supprimer", () => {
    if (!confirm("Supprimer l'objectif « " + (o.texte || "Sans nom") + " » ?")) return;
    etat.objectifs = etat.objectifs.filter(x => x.id !== o.id);
    objFermerModale(); sauver(); objMaj();
  }, "bouton-petit obj-supprimer"));
  pied.appendChild(el("span", "obj-espace"));
  pied.appendChild(boutonEncy("Annuler", objFermerModale, "bouton-petit"));
  const erreur = el("p", "note obj-erreur");
  pied.appendChild(boutonEncy(nouveau ? "Créer" : "Enregistrer", () => {
    const nomV = texte.value.trim();
    if (!nomV) { erreur.textContent = "Donne un nom à l'objectif."; texte.focus(); return; }
    if (choixPour === "choix" && !persosChoisis.size) { erreur.textContent = "Choisis au moins un personnage."; return; }
    if (rythme.value === "jours" && !r.jours.length) { erreur.textContent = "Choisis au moins un jour."; return; }
    const m = travel.value.replace(/\/travel/i, "").match(/(-?\d+)\s*[,;\s]\s*(-?\d+)/);
    const final = objNormaliser({
      ...brouillon, texte: nomV, cat: cat.value.trim(), pour: choixPour === "choix" ? [...persosChoisis] : choixPour,
      r: brouillon.special ? brouillon.r : Object.assign({}, r, { t: rythme.value }), cible: Number(cible.value) || 1,
      travel: m ? m[1] + "," + m[2] : "", note: note.value.trim(),
      rappel: { heure: rappelHeure.value, jour: (rythme.value === "semaine" || rythme.value === "mois") && rappelHeure.value ? Number(rappelJour.value) : undefined, recharge: rythme.value === "recharge" && rappelRecharge.checked },
      av: brouillon.av
    });
    Object.keys(final.av).forEach(k => { if (!objCases(final).includes(k)) delete final.av[k]; });     // cases qui n'existent plus (autres personnages)
    if (o && o.r.t !== final.r.t) final.av = {};                                                        // autre rythme : l'avancement repart de zéro
    if (nouveau) { if (etat.objectifs.length >= OBJ_MAX) { erreur.textContent = "Tu as déjà " + OBJ_MAX + " objectifs : supprimes-en un d'abord."; return; } etat.objectifs.push(final); }
    else etat.objectifs[etat.objectifs.findIndex(x => x.id === o.id)] = final;
    objFermerModale(); sauver(); objMaj();
  }, "bouton"));
  boite.append(corps, erreur, pied);
  setTimeout(() => texte.focus(), 30);
}

/* ── Modèles : objectifs tout prêts, seulement à partir de ce que Compagnon connaît déjà ── */
const objRepet = { terme: "", tout: false };
function objModeles() {
  const boite = objModale("Modèles d'objectifs");
  const ajouter = modele => {
    if (etat.objectifs.length >= OBJ_MAX) return;
    etat.objectifs.push(objNormaliser(Object.assign({ id: uid() }, modele)));
    sauver(); objMaj(); objModeles();
  };
  const blocs = el("div", "obj-modeles");
  const tuile = (titre, texte, existe, modele) => {
    const t = el("div", "obj-modele" + (existe ? " deja" : ""));
    t.append(el("strong", "", titre), el("p", "note", texte), existe ? el("span", "obj-badge", "Déjà dans ta liste") : boutonEncy("Ajouter", () => ajouter(modele), "bouton-petit"));
    return t;
  };
  blocs.append(
    tuile("Offrande de l'Almanax", "Une case pour tout le compte, reliée à la case « Offrande déposée » de l'accueil.", etat.objectifs.some(o => o.special === "almanax"),
      { texte: "Déposer l'offrande de l'Almanax", cat: "Almanax", pour: "compte", r: { t: "jour" }, special: "almanax" }),
    tuile("Trousseau de donjons", "Une case par personnage, remise à zéro le mardi à 10 h comme dans le jeu ; rappelle les donjons notés « faits cette semaine ».", etat.objectifs.some(o => o.special === "trousseau"),
      { texte: "Trousseau de donjons", cat: "Donjons", pour: "tous", r: { t: "semaine", jour: 2, heure: "10:00" }, special: "trousseau" }));
  boite.appendChild(blocs);

  // quêtes répétables
  const zone = el("div", "obj-repet");
  zone.appendChild(el("h3", "", "Quêtes répétables"));
  const liste = (referentielQuetes && referentielQuetes.repetables) || [];
  if (!liste.length) { zone.appendChild(el("p", "note", "Les quêtes ne sont pas encore téléchargées : elles le seront à la prochaine mise à jour des données.")); boite.appendChild(zone); return; }
  const champ = document.createElement("input"); champ.type = "search"; champ.className = "saisie"; champ.placeholder = "Chercher une quête quotidienne ou hebdomadaire…"; champ.value = objRepet.terme;
  const tout = el("label", "case petit"), ct = document.createElement("input"); ct.type = "checkbox"; ct.checked = objRepet.tout;
  tout.append(ct, " Toutes les quêtes répétables (événements compris)");
  const res = el("ul", "obj-repet-liste");
  const deja = new Set(etat.objectifs.map(o => o.queteId).filter(Boolean));
  const maj = () => {
    res.replaceChildren();
    const terme = norm(champ.value);
    let n = 0, total = 0;
    liste.forEach(q => {
      if (!objRepet.tout && (q.evt || (q.type !== 1 && q.type !== 2))) return;
      if (terme && !norm(q.nom).includes(terme)) return;
      if (deja.has(q.id)) return;
      total++;
      if (n >= 30) return;
      n++;
      const li = el("li"), b = el("button", "obj-repet-quete"); b.type = "button";
      const genre = q.type === 1 ? "quotidienne" : q.type === 2 ? "hebdomadaire" : "répétable";
      b.append(el("span", "", q.nom), el("small", "", genre + (q.niveau ? " · niv. " + q.niveau : "") + (q.evt ? " · événement" : "")));
      b.title = "Ajouter pour chaque personnage";
      b.addEventListener("click", () => ajouter({ texte: q.nom, queteId: q.id, cat: "Quêtes", pour: "tous", r: { t: q.type === 2 ? "semaine" : "jour" } }));
      li.appendChild(b); res.appendChild(li);
    });
    if (!n) res.appendChild(el("li", "note", "Aucune quête ne correspond."));
    else if (total > n) res.appendChild(el("li", "note", "… et " + (total - n) + " autres : précise ta recherche."));
  };
  champ.addEventListener("input", () => { objRepet.terme = champ.value; maj(); });
  ct.addEventListener("change", () => { objRepet.tout = ct.checked; maj(); });
  maj();
  zone.append(champ, tout, res);
  boite.appendChild(zone);
}

/* ── « Ma journée » : ce qui reste à faire aujourd'hui, regroupé par personnage (accueil, petite fenêtre) ── */
function objJournee() {
  const actifs = etat.objectifs.filter(o => objActif(o) && !objExpire(o));
  const groupes = [{ id: "compte", nom: "Tout le compte" }, ...etat.groupe.map(p => ({ id: p.id, nom: p.nom || "?" }))];
  return groupes.map(g => ({ ...g, lignes: actifs.filter(o => objCases(o).includes(g.id)).map(o => ({ o, v: objValeur(o, g.id), fait: objFait(o, g.id), reste: objRechargeRestante(o, g.id) })) })).filter(g => g.lignes.length);
}
function objZoneJournee(zone, options = {}) {
  const groupes = objJournee();
  if (!groupes.length) { zone.replaceChildren(el("p", "vide", etat.objectifs.length ? "Rien de prévu aujourd'hui." : "Aucun objectif : crée-les dans la page Objectifs.")); return; }
  const sorties = [];
  groupes.forEach(g => {
    const faits = g.lignes.filter(l => l.fait).length;
    const bloc = el("div", "obj-jour-groupe" + (faits === g.lignes.length ? " fini" : "")), tete = el("div", "obj-jour-tete");
    tete.append(el("strong", "", g.nom), el("span", "note", faits + "/" + g.lignes.length));
    bloc.appendChild(tete);
    g.lignes.filter(l => !options.restants || !l.fait).forEach(l => {
      const ligne = el("div", "obj-jour-ligne" + (l.fait ? " fait" : ""));
      ligne.append(objCaseBouton(l.o, g.id), el("span", "obj-jour-texte", l.o.texte));
      const d = objDepart(l.o); if (d) ligne.appendChild(boutonCoord(d.x, d.y));
      bloc.appendChild(ligne);
    });
    if (options.restants && faits === g.lignes.length) bloc.appendChild(el("p", "note", "Tout est fait ✓"));
    sorties.push(bloc);
  });
  zone.replaceChildren(...sorties);
}

/* ── Rappels (appelé par verifierRappels, 11-apparence-rappels.js) ── */
function objRappels(maintenant, aujourdhui, echu, une) {
  etat.objectifs.forEach(o => {
    const cases = objCases(o), restants = cases.filter(s => !objFait(o, s));
    const qui = restants.length && o.pour !== "compte" ? "\nÀ faire pour : " + restants.map(objNomCase).join(", ") : "";
    const lieu = o.travel ? "\n/travel " + o.travel : "";
    const rp = o.rappel || {};
    if (rp.heure && restants.length && objActif(o) && !objExpire(o)) {
      const jourOk = rp.jour === undefined || rp.jour === maintenant.getDay();
      if (jourOk && echu(rp.heure)) une("obj|" + o.id + "|" + aujourdhui, o.r.t === "semaine" ? "Objectif de la semaine" : "Objectif du jour", o.texte + qui + lieu);
    }
    // date de fin : le jour même, à l'heure du rappel ou à 18:00
    if (o.r.t === "unique" && o.r.fin === ymd(objJourJeu(maintenant)) && restants.length && echu(rp.heure || "18:00"))
      une("objfin|" + o.id, "Dernier jour pour un objectif", o.texte + qui + lieu);
    // fin de recharge
    if (o.r.t === "recharge" && rp.recharge) cases.forEach(s => {
      const a = o.av[s]; if (!a) return;
      const finCharge = new Date(a.le).getTime() + o.r.h * 3600e3, ecart = maintenant - finCharge;
      if (ecart >= 0 && ecart < 3 * 3600e3) une("objr|" + o.id + "|" + s + "|" + a.le, "Recharge terminée", o.texte + (s !== "compte" ? " (" + objNomCase(s) + ")" : "") + " est de nouveau faisable." + lieu);
    });
  });
}
function objRecapHebdo() {
  return etat.objectifs.filter(o => o.r.t === "semaine").map(o => [o, objCases(o).filter(s => !objFait(o, s))]).filter(([, r]) => r.length)
    .map(([o, r]) => "• " + o.texte + (o.pour !== "compte" ? " (" + r.map(objNomCase).join(", ") + ")" : ""));
}

/* ── Petite fenêtre « Ma journée » sur le jeu (toolbox) : jour.html, pages/jour.js ── */
let objJourOuvert = false;
function objDonneesJour() {
  return { type: "jour", theme: document.body.dataset.theme || "ardoise", groupes: objJournee().map(g => ({ id: g.id, nom: g.nom, lignes: g.lignes.map(l => ({ id: l.o.id, texte: l.o.texte, v: l.v, cible: l.o.cible, fait: l.fait, reste: l.reste ? objDuree(l.reste) : "", coord: (d => d ? d.x + "," + d.y : "")(objDepart(l.o)) })) })) };
}
function ouvrirJour() {
  if (!pont) { etatLiaison("Cette fenêtre ne s'ouvre que depuis Compagnon lancé normalement"); return; }
  objJourOuvert = true;
  envoyer("jour-ouvrir:" + JSON.stringify(objDonneesJour()));
}
function objSyncJour() { if (objJourOuvert && pont) envoyer("jour-sync:" + JSON.stringify(objDonneesJour())); }
function objActionJour(a) {
  const o = etat.objectifs.find(x => x.id === a.id);
  if (!o || !objCases(o).includes(a.slot)) { objSyncJour(); return; }
  const v = objValeur(o, a.slot);
  objRegler(o, a.slot, a.moins ? v - 1 : o.cible > 1 ? v + 1 : objFait(o, a.slot) ? 0 : 1);
}

/* La page change d'elle-même quand une période se termine (appelé chaque minute par appliquerResets) */
let objSignature = "";
function objVerifierPeriodes() {
  gmNettoyer();
  const s = etat.objectifs.map(o => objPeriode(o) + (o.r.t === "recharge" ? Object.keys(o.av).map(k => objRechargeRestante(o, k) > 0).join("") : "") + objActif(o)).join("|") + ymd(objJourJeu());
  if (s !== objSignature) { const premiere = !objSignature; objSignature = s; if (!premiere) objMaj(); }
}
