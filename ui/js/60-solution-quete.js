/* ═══ Solution de quête détaillée : ce que la fenêtre principale ajoute avant d'ouvrir la fenêtre « Solution » ═══
   Objets à préparer (avec leur recette ou les monstres qui les donnent), chemin jusqu'aux cartes cachées, lieux déduits (donnees/lieux.mjs, « deduit »),
   combats, donjons, trajet, avancement. Les dialogues sont demandés par la fenêtre elle-même (base.rs). Tout est déduit des données : ce qui manque est dit. */
let sqNoms = null;
const SQ_COMBAT = /^Vaincre (?:x?(\d+) )?\*\*(.+?)\*\*/;
const SQ_OBJET = /^(Ramener à|Montrer à|Rapporter|Fabriquer|Récupérer)(?=\s)/;
/* objets connus, par nom ; refait si les données changent */
function sqObjetParNom(nom) {
  if (!sqNoms || sqNoms.e !== ency || sqNoms.r !== bibliothequeRecettes.objets) {
    const m = new Map();
    Object.entries(bibliothequeRecettes.objets).forEach(([i, o]) => m.set(norm(o.nom || ""), Number(i)));
    Object.entries((ency && ency.objets) || {}).forEach(([i, o]) => m.set(norm(o[0]), Number(i)));
    if (bibliothequeEquip) Object.entries(bibliothequeEquip.objets).forEach(([i, o]) => m.set(norm(o.n), Number(i)));
    sqNoms = { e: ency, r: bibliothequeRecettes.objets, m };
  }
  return sqNoms.m.get(norm(nom)) || 0;
}
/* objets demandés par les objectifs : [nom, quantité] ; montrer le même objet deux fois n'en demande qu'un lot */
function sqDemandes(q) {
  const m = new Map();
  (q.etapes || []).forEach(e => (e.objectifs || []).forEach(o => {
    const g = SQ_OBJET.exec(o.texte || "");
    if (!g || /âme de/.test(o.texte)) return;
    const reste = g[1].endsWith("à") ? o.texte.split(" : ").slice(1).join(" : ") : o.texte;
    [...reste.matchAll(/x?(\d+)\s*\*\*(.+?)\*\*/g)].forEach(([, n, nom]) => {
      const a = m.get(nom) || { rend: 0, montre: 0, fab: false };
      if (g[1] === "Montrer à") a.montre = Math.max(a.montre, Number(n)); else if (g[1] === "Fabriquer") { a.fab = true; a.montre = Math.max(a.montre, Number(n)); } else a.rend += Number(n);
      m.set(nom, a);
    });
  }));
  return [...m].map(([nom, a]) => ({ nom, qte: Math.max(a.rend, a.montre), fab: a.fab }));
}
/* objets à ramasser sur place avant un objectif (donnees/complements.mjs) */
const sqRamasser = q => (q.etapes || []).flatMap(e => (e.objectifs || []).map(o => o.ramasser).filter(Boolean));
function sqPreparer(q) {
  const sol = sqRamasser(q).map(r => ({ id: r.id, nom: r.nom, qte: 1, img: (encyObjet(r.id) || {}).img || "", recette: null, zones: [], ramasser: r }));
  const l = sqDemandes(q), deja = new Set(l.map(x => norm(x.nom)));
  (q.besoin || []).forEach(b => { if (b.nom && !deja.has(norm(b.nom))) l.push({ id: b.id, nom: b.nom, qte: b.qte || 1, img: b.img }); });
  return sol.concat(l.map(x => {
    const b = (q.besoin || []).find(y => norm(y.nom || "") === norm(x.nom)), id = x.id || (b && b.id) || sqObjetParNom(x.nom), o = id && encyObjet(id), r = id && bibliothequeRecettes.recettes[id];
    const zones = id && ency ? encyZonesFarm(id).slice(0, 2) : [];
    return { id: id || 0, nom: x.nom, qte: x.qte, fab: !!x.fab, img: (o && o.img) || x.img || (b && b.img) || "",
      recette: r ? r.ing.map(([i, n]) => ({ nom: (encyObjet(i) || {}).nom || "objet " + i, qte: n * x.qte })) : null,
      zones: zones.map(z => z.monstres.slice(0, 2).map(m => m.m.n).join(", ") + " (" + z.nom + ")"), inconnu: !o };
  }));
}
function sqNomQuete(id) { const r = rechQuete(id); return r ? r.q.nom : "quête " + id; }
function sqChemin(carte) {
  const c = CHEMINS_QUETES[carte];
  return c ? c.map(([m, x, y, cellule, genre, quetes]) => ({ m, x, y, c: cellule, g: genre, si: quetes ? quetes.map(sqNomQuete) : null })) : null;
}
/* PNJ vu une seule fois ailleurs, cité dans une phrase, ou qui se déplace : montré, mais à vérifier (donnees/lieux.mjs) */
const SQ_DOUTE = new Set(["pnj1", "cite", "bouge", "suppose"]);
/* résumé : combats annoncés, donjons, et arrêts dans l'ordre des objectifs (deux objectifs de suite au même endroit = un seul arrêt) */
function sqResume(q, objectifs) {
  const combats = new Map(), donjons = new Map(), arrets = [], R = referentiel ? guideReperes() : { parNom: new Map() };
  const donjon = id => { const d = referentiel && referentiel.donjons.find(x => x.id === id); if (d) donjons.set(id, { id, nom: d.nom, niveau: d.niveauMin || d.niveau || 0 }); };
  objectifs.map(o => o.ramasser).filter(Boolean).sort((a, b) => a.x - b.x || a.y - b.y).forEach(r => arrets.push({ n: arrets.length + 1, x: r.x, y: r.y, carte: r.carte || "", carteId: r.carteId || 0, deduit: false, objet: r.nom }));
  objectifs.forEach(o => {
    const c = SQ_COMBAT.exec(o.texte || "");
    if (c) combats.set(c[2], (combats.get(c[2]) || 0) + (Number(c[1]) || 1));
    if (o.carte) donjon(R.parNom.get(norm(o.carte.split(" - ")[0])));
    const u = o.deduit && o.deduit.l.length === 1 && !SQ_DOUTE.has(o.deduit.par) ? o.deduit.l[0] : null;      // un lieu incertain n'entre pas dans le trajet
    if (u && u.donjon) donjon(u.donjon);
    const p = Number.isFinite(o.x) ? o : u && Number.isFinite(u.x) ? { ...u, sur: false } : null;
    if (!p || (!p.x && !p.y && !p.carteId)) return;
    let a = arrets[arrets.length - 1];
    if (!a || a.objet || a.x !== p.x || a.y !== p.y) { a = { n: arrets.length + 1, x: p.x, y: p.y, carte: p.carte || "", carteId: p.carteId || 0, deduit: p.sur === false }; arrets.push(a); }
    o.arret = a.n;
  });
  return { combats: [...combats].map(([nom, qte]) => ({ nom, qte })), donjons: [...donjons.values()], arrets };
}
/* tout ce qui s'ajoute à une quête envoyée à la fenêtre Solution */
function solutionDetaillee(q) {
  const lieu = o => ({ ...o, chemin: o.carteId ? sqChemin(o.carteId) : null });
  const etapes = (q.etapes || []).map(e => ({ ...e, objectifs: (e.objectifs || []).map(lieu) })), tous = etapes.flatMap(e => e.objectifs);
  return { depart: q.depart ? lieu(q.depart) : null, preparer: sqPreparer(q), resume: sqResume(q, tous), pas: sqPas(q.id), etapes };
}
/* avancement objectif par objectif : le même que celui de l'Assistant, pour le personnage choisi */
const sqPas = id => Math.max(0, Number(guidePas()[id]) || 0);
function sqPoserPas(id, n) {
  const p = guidePas();
  if (n > 0) { p[id] = n; p["s" + id] = 1; } else { delete p[id]; delete p["s" + id]; delete p["d" + id]; }
  sauver(); afficherConseiller(); synchroSolution();
}
/* ── Trajet d'une quête sur la carte du monde ── */
function sqVoirTrajet(q, n) {
  const arrets = solutionDetaillee(q).resume.arrets;
  envoyer("recherche-lancer:barre-compagnon");                  // la fenêtre principale passe devant
  aller("carte");
  carteEtat.trajet = { id: q.id, nom: q.nom, arrets }; carteEtat.choix = null; carteEtat.marque = null;
  const poser = essais => {                                     // la carte peut être en cours de lecture
    if (!carteDonnees()) { if (essais) setTimeout(poser, 400, essais - 1); return; }
    arrets.forEach(a => { a.wm = carteMondeDe(a.carteId, a.x, a.y); });
    sqAllerArret(arrets.find(a => a.n === n) || null);
  };
  poser(25);
}
function sqAllerArret(a) {
  const l = carteEtat.trajet.arrets, but = a || l.find(x => x.wm);
  if (but && but.wm && but.wm !== carteVue.monde) { carteVue.monde = but.wm; carteGarder(); }
  carteEtat.trajet.vu = a;
  carteAfficher();
  if (a && a.wm) return carteCentrer(a.x, a.y, Math.max(carteEtat.s, 26));
  const ici = l.filter(x => x.wm === carteVue.monde); if (!ici.length) return;
  const xs = ici.map(x => x.x), ys = ici.map(x => x.y), [w, h] = carteTaille(), x0 = Math.min(...xs), x1 = Math.max(...xs) + 1, y0 = Math.min(...ys), y1 = Math.max(...ys) + 1;
  carteCentrer((x0 + x1) / 2 - .5, (y0 + y1) / 2 - .5, Math.min(30, (w - 120) / (x1 - x0), (h - 120) / ((y1 - y0) * carteRatio())));
}
function carteRetirerTrajet() { carteEtat.trajet = null; carteMajFiltres(); carteMajPanneau(); carteDessiner(); }
function carteBlocTrajet() {
  const t = carteEtat.trajet, b = el("div", "cm-p-bloc cm-p-trajet"), ol = el("ol", ""), fait = sqPas(t.id);
  b.append(el("h4", "", "🧭 Trajet : " + t.nom));
  t.arrets.forEach(a => {
    const li = el("li", "");
    li.append(carteBouton((a.carte ? a.carte + " " : "") + "[" + a.x + ", " + a.y + "]", () => sqAllerArret(a), "as-lien", a.wm ? "Voir sur la carte" : "Position absente de la carte du monde"),
      carteBouton("📋", () => carteCopierTravel(a.x, a.y), "as-lien", "Copier /travel " + a.x + "," + a.y));
    if (a.objet) li.append(el("small", "", " ramasser : " + a.objet));
    if (a.deduit) li.append(el("small", "", " lieu déduit"));
    if (!a.wm) li.append(el("small", "", " hors de la carte du monde"));
    ol.append(li);
  });
  b.append(t.arrets.length ? ol : el("p", "note", "Aucun objectif de cette quête n'a de position connue."), el("p", "note", "Dans l'ordre des objectifs, en ligne droite : ce n'est pas un chemin à suivre case par case."));
  const act = el("div", "cm-p-actions"), r = rechQuete(t.id);
  if (r) act.append(carteBouton("Ouvrir la solution" + (fait ? " (" + fait + " fait" + (fait > 1 ? "s" : "") + ")" : ""), () => ouvrirSolution(r.q, r.s, [r.q])));
  act.append(carteBouton("Retirer le trajet", carteRetirerTrajet));
  b.append(act); return b;
}
function carteDessinerTrajet(g, X, Y, s, sh) {
  const l = carteEtat.trajet.arrets.filter(a => a.wm === carteVue.monde); if (!l.length) return;
  const cx = a => X(a.x) + s / 2, cy = a => Y(a.y) + sh / 2, r = Math.max(9, Math.min(13, s * .4)), parCase = new Map();
  g.save(); g.lineJoin = g.lineCap = "round"; g.setLineDash([7, 6]);
  g.beginPath(); l.forEach((a, i) => (i ? g.lineTo(cx(a), cy(a)) : g.moveTo(cx(a), cy(a))));
  g.lineWidth = 5; g.strokeStyle = "rgba(255,255,255,.85)"; g.stroke(); g.lineWidth = 2.5; g.strokeStyle = "#6d28d9"; g.stroke(); g.setLineDash([]);
  l.forEach(a => { const k = carteCle(a.x, a.y); parCase.set(k, [...(parCase.get(k) || []), a]); });
  g.font = "700 11px system-ui, sans-serif"; g.textAlign = "center"; g.textBaseline = "middle";
  parCase.forEach(p => {                                        // plusieurs passages au même endroit : une seule pastille
    const x = cx(p[0]), y = cy(p[0]), t = p.length > 3 ? p[0].n + "…" + p[p.length - 1].n : p.map(a => a.n).join("·"), lg = Math.max(r * 2, g.measureText(t).width + 10);
    g.beginPath(); g.roundRect(x - lg / 2, y - r, lg, r * 2, r); g.fillStyle = "#6d28d9"; g.fill(); g.lineWidth = 2; g.strokeStyle = "#fff"; g.stroke(); g.fillStyle = "#fff"; g.fillText(t, x, y + .5);
  });
  g.restore();
}
/* sources des images (copie locale d'abord) pour les petites fenêtres */
function sqAvecImages(o) { return JSON.parse(JSON.stringify(o, (k, v) => v && typeof v === "object" && typeof v.img === "string" && v.img ? { ...v, src: sourcesImage(v.img) } : v)); }
function solutionAtelier(id, quetes) {  // bouton « + Atelier » de la fenêtre Solution ou de la recherche
  const x = (quetes || listeSolution).flatMap(sqPreparer).find(y => y.id === id && y.recette);
  if (x) metiersAjouter(id, x.qte);
}
