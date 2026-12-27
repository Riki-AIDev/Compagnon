/* ═══ Guide des Dofus du jeu dans la feuille de route ═══
   DOFUS_JEU (donnees-dofus.js) donne l'ordre, les niveaux, les prérequis et les étapes de chaque Dofus ; les cases restent celles de la feuille de route. */
const dofusRang = d => d.guide ? DOFUS_JEU.indexOf(d.guide) : 99;
const dofusNiveaux = (d, niv) => d.guide ? "niveaux " + d.guide.min + " à " + d.guide.max : "niveau " + niv;
const dofusEvenement = n => n.dofus.size === 1 && DOFUS_JEU.some(g => g.evenement && g.objets.some(i => n.dofus.has(i)));      // seulement pendant un événement : jamais « l'étape en cours »

/* rattache chaque Dofus au guide, ajoute ceux que les récompenses ne donnent pas et les quêtes hors succès ; renvoie les Dofus ajoutés */
function dofusCompleter(dofus, S, quetes, succesDe) {
  const autres = new Map((referentielQuetes.autres || []).map(q => [q.id, q])), ajouts = new Set();
  DOFUS_JEU.forEach(g => {
    let d = dofus.find(x => g.objets.includes(x.id));
    const id = g.objets.find(i => ency.objets[i]);
    if (!d && id) {
      const o = encyObjet(id), fin = g.etapes.filter(e => e[0] === 1).map(e => S.get(e[1])).filter(Boolean).pop();
      dofus.push(d = { id, nom: o.nom, img: o.img, etapes: g.etapes, s: { id: "g" + g.id, nom: fin ? fin.nom : g.etapes[g.etapes.length - 1][2], desc: "", niv: g.max, parQuete: !fin } });
      ajouts.add(id);
    }
    if (d) d.guide = g;
    [...g.avant, ...g.etapes].forEach(([genre, i, nom, niveau]) => {
      if (genre !== 3 || quetes.has(i)) return;
      const q = Object.assign({ etapes: [] }, autres.get(i) || { id: i, nom, niveau, critere: "" }, { hors: { evenement: g.evenement, note: g.evenement ? "Seulement pendant l'événement" : "" } });
      quetes.set(i, q);
      succesDe.set(i, { s: { id: "h" + i, nom: q.nom, img: d ? d.img : "", quetes: [q], hors: true }, r: { nom: "Hors succès" }, i: 0 });
    });
  });
  return ajouts;
}
function dofusResume(arrivees, faits) {
  const nb = l => l.filter(n => faits.get(n)).length, prim = arrivees.filter(n => n.d.guide && n.d.guide.primordial), p = el("div", "gdf-resume");
  p.append(el("strong", "", nb(arrivees) + " Dofus sur " + arrivees.length), el("span", "", nb(prim) + " primordiaux sur " + prim.length));
  return p;
}
/* une étape du guide → { nom, detail, icone, fait, nb, noeud, ouvrir } */
function dofusEtape([genre, id, nom], d, r, faits) {
  if (genre === 4) {
    const x = r.dofus.find(y => y.guide && y.guide.id === id), n = x && r.ordre.find(y => y.d === x);
    return x && { nom: x.nom, detail: "Dofus", icone: iconeObjet(x.img), fait: !!faits.get(n), ouvrir: () => routeFiltrer(x.id) };
  }
  if (genre === 3) {
    const n = r.ordre.find(y => y.cle === "q" + id);
    return { nom, detail: "Quête", fait: !!quetesFaites()[id], noeud: n };
  }
  if (genre === 2) return { nom: "Parler à " + nom, detail: "Personnage", fait: r.ordre.some(y => y.d === d && faits.get(y)) };
  const s = encyRenvois().succes.get(id), l = s && s.quete ? quetesDuSucces(s.quete) : [], f = quetesFaites();
  return s && { nom: s.nom, detail: "Succès · niveau " + s.niv, icone: iconeSucces(s, "petite"), fait: succesFait(s), nb: l.length ? [l.filter(q => f[q.id]).length, l.length] : null, ouvrir: () => ouvrirFicheEncy("succes", id) };
}
function dofusLigne(e) {
  const li = el("li", "gdf-etape" + (e.fait ? " fini" : "")), t = el("span", "gdf-texte");
  t.append(el("strong", "", e.nom), el("small", "", e.detail + (e.nb && !e.fait ? " · " + e.nb[0] + " / " + e.nb[1] + " quêtes" : "")));
  if (e.noeud) {
    const c = document.createElement("input"), lab = el("label", "case gdf-case");
    c.type = "checkbox"; c.checked = e.fait; c.addEventListener("change", () => routeCocher([e.noeud], c.checked, e.nom + (c.checked ? " terminée" : " décochée")));
    lab.append(c, t); li.append(lab, liensDeQuete(e.noeud.q.id));
    return li;
  }
  const b = e.ouvrir ? routeBouton("gdf-bouton", "", e.ouvrir) : el("div", "gdf-bouton");
  b.append(e.fait ? el("span", "gdf-etat", "✓") : e.icone || el("span", "gdf-etat", "…"), t);
  if (e.nb && !e.fait) b.appendChild(routeJauge(e.nb[0], e.nb[1]));
  li.appendChild(b);
  return li;
}
function dofusGuide(d, r, faits) {
  const g = d.guide, carte = el("article", "carte gdf"), tete = el("div", "gdf-tete"), titres = el("div", ""), cols = el("div", "gdf-cols");
  titres.append(el("h2", "", d.nom), el("p", "note", "Dans le guide du jeu : niveaux " + g.min + " à " + g.max + (g.primordial ? " · Dofus primordial" : "") + (g.evenement ? " · seulement pendant un événement" : "")));
  tete.append(iconeObjet(d.img), titres); carte.append(tete, cols);
  [["Avant de commencer", g.avant], ["Étapes", g.etapes]].forEach(([titre, l]) => {
    const e = l.map(x => dofusEtape(x, d, r, faits)).filter(Boolean);
    if (!e.length) return;
    const col = el("section", ""), h = el("h3", "", titre + " "), ol = el("ol", "gdf-liste");
    h.appendChild(el("small", "", e.filter(x => x.fait).length + " / " + e.length));
    e.forEach(x => ol.appendChild(dofusLigne(x))); col.append(h, ol); cols.appendChild(col);
  });
  return carte;
}
