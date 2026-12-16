/* Succès liés : « Dans les nuages » demande les neuf succès d'exploration d'Incarnam.
   - valider le succès global valide ceux qu'il demande (et les leurs) ; les avoir tous valide le global, sans rien enregistrer de plus ;
   - les liens viennent des conditions des succès (ency.succes[].k, critère OA=), rien n'est écrit à la main. */
const SUCCES_LIE = /^\(?OA=(\d+)\)?$/;
const liesDe = id => (((ency && ency.succes[id]) || {}).k || []).map(o => (String(o[0]).match(SUCCES_LIE) || [])[1]).filter(Boolean).map(Number).filter(i => i !== Number(id) && encyRenvois().succes.has(i));
/* vrai si ce succès ne demande QUE d'autres succès : lui seul peut être déduit des autres */
const estGlobal = id => { const k = ((ency && ency.succes[id]) || {}).k || []; return k.length > 0 && liesDe(id).length === k.length; };

/* ── Succès de niveaux ── */
/* « Atteindre le niveau 100 [dans 2 métiers | d'un alignement | avec la classe Bellaphone] » ; Temporis est un autre serveur, rien n'y est déduit */
function succesNiveau(s) {
  if (succesAPart(s)) return null;
  const pts = String(s.desc || "").match(/^Obtenir ([\d\s]+) points de succès\.?$/i);
  if (pts) return { genre: "points", niv: Number(pts[1].replace(/\s/g, "")), nb: 1, classe: "" };
  const r = String(s.desc || "").match(/^Atteindre le niveau (\d+)(?: dans (un|\d+) (métier)s?| d.un (alignement)| avec la classe (.+?))?\.?$/i);
  if (!r) return null;
  return { genre: r[3] ? "metier" : r[4] ? "alignement" : r[5] ? "classe" : "perso", niv: Number(r[1]), nb: r[3] ? Number(r[2]) || 1 : 1, classe: r[5] || "" };
}
/* points de succès du personnage, d'après ce qui est validé ici ; gardés le temps d'un affichage (les succès de points en rapportent 0) */
let pointsLus = null, pointsEnCours = false;
function pointsSucces() {
  if (pointsLus !== null) return pointsLus;
  if (pointsEnCours) return 0;
  pointsEnCours = true;
  let n = 0;
  try { encyRenvois().succes.forEach(s => { if (s.points && !succesAPart(s) && succesFait(s)) n += s.points; }); } finally { pointsEnCours = false; }
  queueMicrotask(oublierPoints);
  return pointsLus = n;
}
function oublierPoints() { pointsLus = null; }
/* ce que la fiche du personnage suffit à prouver ; les niveaux de métier n'y figurent pas */
function niveauAtteint(s) {
  const n = succesNiveau(s), p = persoReference();
  if (!n || !p) return false;
  if (n.genre === "points") return pointsSucces() >= n.niv;
  if (n.genre === "perso") return niveauReference() >= n.niv;
  if (n.genre === "alignement") return !!p.alignement && (Number(p.niveauAlignement) || 0) >= n.niv;
  return n.genre === "classe" && norm(p.classe) === norm(n.classe) && niveauReference() >= n.niv;
}
function paliersSous(id) {                                   // métier 200 entraîne 100 et 10 ; alignement 50 entraîne 40, 30…
  const x = encyRenvois();
  if (!x.niveaux) x.niveaux = [...x.succes.values()].map(s => [s.id, succesNiveau(s)]).filter(([, n]) => n && ["metier", "alignement", "points"].includes(n.genre));
  const a = x.niveaux.find(([i]) => i === Number(id));
  return a ? x.niveaux.filter(([i, n]) => i !== a[0] && n.genre === a[1].genre && n.niv <= a[1].niv && n.nb <= a[1].nb).map(([i]) => i) : [];
}
const entraineDe = id => [...liesDe(id), ...paliersSous(id)];
/* un niveau, un métier, un alignement ou un total de points ne vaut que pour le personnage qui l'a atteint : jamais reporté au groupe */
function succesPersonnel(id) {
  const s = ency && ency.succes[id], n = s && succesNiveau(encyRenvois().succes.get(Number(id)) || { desc: s.d });
  return !!n;
}

const liesEnCours = new Set();                               // garde-fou : deux succès qui se demanderaient l'un l'autre
function liesComplets(id) {
  if (liesEnCours.has(id) || !estGlobal(id)) return false;
  liesEnCours.add(id);
  try { return liesDe(id).every(i => succesFait(encyRenvois().succes.get(i))); } finally { liesEnCours.delete(id); }
}
function liesTous(id, vus) {                                 // ses succès liés, puis les leurs
  const v = vus || new Set([id]);
  entraineDe(id).forEach(i => { if (!v.has(i)) { v.add(i); liesTous(i, v); } });
  if (!vus) v.delete(id);
  return v;
}
const liesRestants = id => [...liesTous(id)].filter(i => !succesFait(encyRenvois().succes.get(i)));
function globauxDe(id) {                                     // les succès qui demandent celui-ci
  const x = encyRenvois();
  if (!x.globaux) { x.globaux = {}; x.succes.forEach(s => entraineDe(s.id).forEach(i => (x.globaux[i] = x.globaux[i] || []).push(s.id))); }
  return x.globaux[id] || [];
}

/* ── Valider, annuler ── */
function poserSucces(s, vus) {
  const v = vus || new Set();
  if (v.has(s.id)) return;
  v.add(s.id);
  entraineDe(s.id).forEach(i => poserSucces(encyRenvois().succes.get(i), v));
  if (succesFait(s)) return;
  const p = progActive(), suivi = s.quete || s.avis;
  if (s.monstre) poserSuccesMonstre(s.monstre);
  else if (s.donjons) s.donjons.forEach(([d, x]) => { const e = progEcriture(d.id); if (!e.succes.includes(x.id)) e.succes.push(x.id); });
  else if (suivi) {
    quetesDuSucces(suivi).forEach(q => { p.quetes[q.id] = true; });
    if (s.avis) (s.avis.enfants || []).forEach(i => { if (encyRenvois().succes.has(i)) poserSucces(encyRenvois().succes.get(i), v); });
  } else p.succes[s.id] = true;
}
function oublierGlobaux(id, vus) {                           // un succès retiré : les globaux enregistrés qui le demandent ne tiennent plus
  const v = vus || new Set(), p = progActive();
  globauxDe(id).forEach(i => { if (v.has(i)) return; v.add(i); delete p.succes[i]; oublierGlobaux(i, v); });
}
const succesAjouts = new Map();                              // ce que chaque validation a ajouté, pour n'annuler que cela (jusqu'à la fermeture)
const cleAjouts = id => { const r = persoReference(); return (r ? r.id : ID_SANS_GROUPE) + ":" + id; };
const succesAnnulable = id => succesAjouts.has(cleAjouts(id));
function rafraichirSucces() {
  afficherBibliotheque(); afficherQuetes(); afficherEncyVisible(); afficherConseiller(); majAccueilMonstres(); synchroSolution();
}
function validerGlobal(id) {
  const s = encyRenvois().succes.get(id), avant = JSON.parse(JSON.stringify(etat.progression || {})), ajouts = {};
  poserSucces(s);
  histoTitre = s.nom;
  sauverMaintenant();
  histoTitre = "";
  Object.keys(etat.progression).forEach(i => { ajouts[i] = nouveautesProgression(avant[i] || nettoyerProgression(null), etat.progression[i], [], []); });
  succesAjouts.set(cleAjouts(id), ajouts);
  rafraichirSucces();
}
function annulerGlobal(id) {
  const ajouts = succesAjouts.get(cleAjouts(id)), p = progActive(), s = encyRenvois().succes.get(id);
  succesAjouts.delete(cleAjouts(id));
  if (ajouts) Object.keys(ajouts).forEach(i => { if (etat.progression[i]) ajouts[i].forEach(n => retirerNouveaute(etat.progression[i], n)); });
  else {                                                     // validé avant que les succès soient liés : lui seul est retiré
    delete p.succes[id];
    if (s.monstre) { delete p.monstresSucces.faits[id]; const c = cochesSucces(s.monstre); s.monstre.monstres.forEach(m => { if (!p.monstresSucces.faits[m.id]) delete c[m.id]; }); }
  }
  oublierGlobaux(id);
  noterInstantaneProgression();
  sauverMaintenant();
  rafraichirSucces();
}

/* ── Fiche ── */
function boutonsGlobal(id) {
  const s = encyRenvois().succes.get(id), fait = succesFait(s), n = liesRestants(id).length, out = [];
  if (n) out.push(boutonEncy(fait ? "Valider aussi " + (n > 1 ? "les " + n + " succès liés" : "le succès lié") : "Valider avec " + (n > 1 ? "ses " + n + " succès liés" : "son succès lié"), () => validerGlobal(id), "bouton"));
  else if (!fait) out.push(boutonEncy("Valider le succès", () => validerGlobal(id), "bouton"));
  if (fait && (succesAnnulable(id) || !liesComplets(id))) out.push(boutonEncy("Annuler la validation", () => annulerGlobal(id), "bouton-petit"));
  else if (fait) out.push(el("span", "badge termine", "Validé"));
  return out;
}
function blocsLies(id) {
  const x = encyRenvois(), l = liesDe(id), paliers = paliersSous(id), g = globauxDe(id).filter(i => liesDe(i).includes(id)), out = [];
  if (l.length && !x.succes.get(id).avis) {
    const b = blocEncy("Succès à obtenir (" + l.filter(i => succesFait(x.succes.get(i))).length + " sur " + l.length + ")", listeLiensSucces(l));
    if (estGlobal(id) && succesFait(x.succes.get(id)) && liesComplets(id) && !succesAnnulable(id)) b.append(el("p", "note", "Validé parce que tous ces succès le sont : pour l'annuler, retire l'un d'eux."));
    out.push(b);
  }
  const niv = succesNiveau(x.succes.get(id));
  if (niv && niv.genre === "points") out.push(el("p", "note", nbEncy(pointsSucces()) + " points sur " + nbEncy(niv.niv) + ", d'après les succès validés dans Compagnon."));
  if (paliers.length) out.push(blocEncy("Entraîne aussi", listeLiensSucces(paliers)));
  if (g.length) out.push(blocEncy("Compte pour", listeLiensSucces(g)));
  return out;
}
