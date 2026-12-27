/* ═══ Solution de quête détaillée : ce que la fenêtre principale ajoute avant d'ouvrir la fenêtre « Solution » ═══
   Objets à préparer (avec leur recette ou les monstres qui les donnent), chemin jusqu'aux cartes cachées, PNJ dont la position n'est connue
   que par une autre quête. Les dialogues sont demandés par la fenêtre elle-même (dialogues.rs). Tout est déduit des données : ce qui manque est dit. */
let sqNoms = null, sqPnj = null;
const SQ_PNJ = /^(?:Aller voir|Retourner voir|Ramener à|Montrer à|Parler à|Parler au|Discuter avec)\s+\*\*(.+?)\*\*/;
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
function sqPreparer(q) {
  const l = sqDemandes(q), deja = new Set(l.map(x => norm(x.nom)));
  (q.besoin || []).forEach(b => { if (b.nom && !deja.has(norm(b.nom))) l.push({ id: b.id, nom: b.nom, qte: b.qte || 1, img: b.img }); });
  return l.map(x => {
    const b = (q.besoin || []).find(y => norm(y.nom || "") === norm(x.nom)), id = x.id || (b && b.id) || sqObjetParNom(x.nom), o = id && encyObjet(id), r = id && bibliothequeRecettes.recettes[id];
    const zones = id && ency ? encyZonesFarm(id).slice(0, 2) : [];
    return { id: id || 0, nom: x.nom, qte: x.qte, fab: !!x.fab, img: (o && o.img) || x.img || (b && b.img) || "",
      recette: r ? r.ing.map(([i, n]) => ({ nom: (encyObjet(i) || {}).nom || "objet " + i, qte: n * x.qte })) : null,
      zones: zones.map(z => z.monstres.slice(0, 2).map(m => m.m.n).join(", ") + " (" + z.nom + ")"), inconnu: !o };
  });
}
/* PNJ vus à un seul endroit dans l'ensemble des quêtes */
function sqLieuPnj(nom) {
  if (!sqPnj || sqPnj.q !== referentielQuetes) {
    const m = new Map(), note = (n, x, y, c) => { if (!n || x === null || x === undefined) return; const k = norm(n); if (!m.has(k)) m.set(k, new Map()); m.get(k).set(x + "," + y, { x, y, carteId: c || 0 }); };
    const lire = q => { if (q.depart) note(q.depart.pnj, q.depart.x, q.depart.y, q.depart.carteId); (q.etapes || []).forEach(e => (e.objectifs || []).forEach(o => { const g = SQ_PNJ.exec(o.texte || ""); if (g) note(g[1], o.x, o.y, o.carteId); })); };
    ((referentielQuetes && referentielQuetes.regions) || []).forEach(r => r.succes.forEach(s => s.quetes.forEach(lire)));
    ((referentielQuetes && referentielQuetes.autres) || []).forEach(lire);
    sqPnj = { q: referentielQuetes, m };
  }
  const l = sqPnj.m.get(norm(nom));
  return l && l.size === 1 ? [...l.values()][0] : null;
}
function sqNomQuete(id) { const r = rechQuete(id); return r ? r.q.nom : "quête " + id; }
function sqChemin(carte) {
  const c = CHEMINS_QUETES[carte];
  return c ? c.map(([m, x, y, cellule, genre, quetes]) => ({ m, x, y, c: cellule, g: genre, si: quetes ? quetes.map(sqNomQuete) : null })) : null;
}
/* tout ce qui s'ajoute à une quête envoyée à la fenêtre Solution */
function solutionDetaillee(q) {
  const lieu = o => ({ ...o, chemin: o.carteId ? sqChemin(o.carteId) : null });
  return { depart: q.depart ? lieu(q.depart) : null, preparer: sqPreparer(q),
    etapes: (q.etapes || []).map(e => ({ ...e, objectifs: (e.objectifs || []).map(o => {
      const g = o.x === null || o.x === undefined ? SQ_PNJ.exec(o.texte || "") : null, vu = g && sqLieuPnj(g[1]);
      return lieu(vu ? { ...o, ...vu, vu: true } : o);
    }) })) };
}
/* sources des images (copie locale d'abord) pour les petites fenêtres */
function sqAvecImages(o) { return JSON.parse(JSON.stringify(o, (k, v) => v && typeof v === "object" && typeof v.img === "string" && v.img ? { ...v, src: sourcesImage(v.img) } : v)); }
function solutionAtelier(id, quetes) {  // bouton « + Atelier » de la fenêtre Solution ou de la recherche
  const x = (quetes || listeSolution).flatMap(sqPreparer).find(y => y.id === id && y.recette);
  if (x) metiersAjouter(id, x.qte);
}
