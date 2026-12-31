/* ═══ Carte du monde : panneau de détail, mise en avant et recherche ═══ */
/* ── Panneau de détail d'une case ── */
function carteMajPanneau() {
  const p = carteDom.panneau, D = carteDonnees(), e = carteEtat;
  const blocs = [];
  if (D && e.choix) {
    const [x, y] = e.choix, sz = D.pos.get(carteCle(x, y)), ici = carteIci(x, y), info = sz !== undefined ? D.infos.get(sz) : null;
    const tete = el("div", "cm-p-tete");
    const copier = carteBouton("📋 Copier /travel " + x + "," + y, () => carteCopierTravel(x, y), "bouton-petit cm-p-travel", "Copier la commande à coller dans le chat du jeu");
    tete.append(el("h3", "", "[" + x + ", " + y + "]"), copier);
    blocs.push(tete);
    if (info) {
      blocs.push(el("p", "cm-p-zone", info.n + (info.l ? " · niveau " + info.l : "")), el("p", "note", info.aire));
      const act = el("div", "cm-p-actions");
      act.append(carteBouton("Toute la zone en avant", () => carteMettreEnAvant("zone", info.aire, new Set([...D.infos.values()].filter(i => i.a === info.a).map(i => i.id)))));
      if (szPossible() && szIndex().parId.has(sz)) act.append(carteBouton("Suivre dans l'Assistant", () => { szAller(sz); carteReperes = null; carteCalculerReperes(); carteDessiner(); etatLiaison("L'Assistant suit maintenant : " + info.n); }));
      blocs.push(act);
    } else blocs.push(el("p", "note", "Aucune carte connue à cette position."));
    if (ici.zaaps.length) {
      const b = el("div", "cm-p-bloc cm-p-zaap"); b.append(el("h4", "", "🌀 Zaap : " + ici.zaaps.map(z => z.nom).join(", ")));
      if (ici.zaaps.some(z => z.sortie)) b.append(el("p", "note", "Zaap de sortie : il permet de quitter cette dimension vers les autres zaaps, mais on ne peut pas y venir par zaap."));
      const n = ici.zaaps.reduce((n, z) => n + z.sert.length, 0);
      if (n) b.append(el("p", "note", "Sert de zaap à " + n + " sous-zone" + (n > 1 ? "s" : "") + "."));
      blocs.push(b);
    } else if (info) {
      const z = carteZaapProche(x, y);
      if (z) { const b = el("div", "cm-p-bloc cm-p-zaap"); b.append(el("h4", "", "🌀 Zaap le plus proche"), carteBouton(z.nom + " [" + z.x + ", " + z.y + "] · " + z.d + " carte" + (z.d > 1 ? "s" : "") + (z.sortie ? " · sortie seulement" : ""), () => carteVoir(z.x, z.y, z.wm), "as-lien", "Aller au zaap sur la carte"), carteBouton("📋 /travel " + z.x + "," + z.y, () => carteCopierTravel(z.x, z.y), "bouton-petit")); blocs.push(b); }
    }
    if (ici.objectif) {
      const b = el("div", "cm-p-bloc"); b.append(el("h4", "", "🎯 Objectif de l'Assistant"), el("p", "", ici.objectif.nom), el("p", "note", ici.objectif.etape || ""), carteBouton("Ouvrir l'Assistant", () => aller("conseiller")));
      blocs.push(b);
    }
    if (ici.donjons.length) {
      const b = el("div", "cm-p-bloc"); b.append(el("h4", "", "🏰 Entrée de donjon"));
      ici.donjons.forEach(d => b.append(carteBouton(d.nom + (d.niv ? " · niv. " + d.niv : ""), () => ouvrirFicheEncy("donjons", d.id), "as-lien")));
      blocs.push(b);
    }
    if (ici.quetes.length) {
      const b = el("div", "cm-p-bloc"), ul = el("ul", "cm-p-quetes");
      b.append(el("h4", "", "❗ Quêtes qui commencent ici (" + ici.quetes.length + ")"));
      ici.quetes.sort((a, c) => (a.fait ? 1 : 0) - (c.fait ? 1 : 0) || a.nom.localeCompare(c.nom, "fr")).forEach(p => {
        const li = el("li", p.fait ? "fait" : "");
        li.append(carteBouton((p.fait ? "✓ " : "") + p.nom, () => ouvrirSolution(p.q, p.s, [p.q]), "as-lien", "Ouvrir la solution de la quête"));
        if (p.pnj) li.append(el("small", "", " auprès de " + p.pnj));
        ul.append(li);
      });
      b.append(ul); blocs.push(b);
    }
    carteCacheesIci(x, y).forEach(z => {
      const i = D.infos.get(z), b = el("div", "cm-p-bloc cm-p-cachee");
      b.append(el("h4", "", "⤵ Aussi à cette position : " + i.n), el("p", "note", [i.aire, i.l ? "niveau " + i.l : "", carteCoordsSz(z).length + " cartes"].filter(Boolean).join(" · ")));
      const act = el("div", "cm-p-actions");
      act.append(carteBouton("Voir toute la sous-zone", () => carteMettreEnAvant("zone", i.n, new Set([z]))));
      if (szPossible() && szIndex().parId.has(z)) act.append(carteBouton("Suivre dans l'Assistant", () => { szAller(z); carteReperes = null; carteCalculerReperes(); carteDessiner(); etatLiaison("L'Assistant suit maintenant : " + i.n); }));
      b.append(act);
      const mons = ency ? carteMonstresCache(z) : [];
      if (mons.length) { const ic = el("div", "cm-p-monstres"); mons.slice(0, 18).forEach(m => { const bt = boutonEncy("", () => ouvrirFicheEncy("bestiaire", m.id), "ency-farm-icone", m.n); bt.append(iconeBestiaire(m.id)); ic.append(bt); }); b.append(ic); }
      blocs.push(b);
    });
    const rc = carteRecoltesIci(x, y);
    if (rc.length) {
      const b = el("div", "cm-p-bloc"), ul = el("ul", "cm-p-recoltes");
      b.append(el("h4", "", "🌿 Ressources à récolter (" + rc.length + ")"));
      rc.forEach(([id, q, sous, doute]) => {
        const li = el("li"), bt = carteBouton("", () => carteBasculerRecolte(id), "as-lien" + (carteVue.recoltes.includes(id) ? " cm-p-choisie" : ""), carteVue.recoltes.includes(id) ? "Ne plus montrer cette ressource" : "Montrer aussi cette ressource sur la carte"), o = ency.objets[id];
        const img = document.createElement("img"); img.alt = ""; img.className = "cm-p-icone";
        if (o && o[3]) chargerImage(img, iconeItem(o[3]), () => img.remove()); else img.remove();
        bt.append(img, carteNomObjet(id) + (o && o[2] ? " · niv. " + o[2] : ""));
        li.append(bt, el("small", "", (doute ? " ×" + q + " au plus" : " ×" + q) + (sous ? " · souterrain" : "")));
        ul.append(li);
      });
      b.append(ul);
      if (rc.some(r => r[3])) b.append(el("p", "note", "« Au plus » : le jeu dessine plusieurs poissons de la même façon. L'espèce exacte de ces bancs n'est pas connue, c'est l'une de celles de la zone."));
      blocs.push(b);
    }
    if (info && ency) {
      const mons = carteMonstres(sz);
      if (mons.length) {
        const b = el("div", "cm-p-bloc"), ic = el("div", "cm-p-monstres");
        b.append(el("h4", "", "Monstres de la sous-zone (" + mons.length + ")"));
        mons.slice(0, 24).forEach(m => { const bt = boutonEncy("", () => ouvrirFicheEncy("bestiaire", m.id), "ency-farm-icone", m.n); bt.append(iconeBestiaire(m.id)); ic.append(bt); });
        b.append(ic); blocs.push(b);
      }
    }
    if (e.ressource && sz !== undefined && e.ressource.ids.has(sz)) {
      const z = e.ressource.zones.find(z => z.ids.has(sz));
      if (z) { const b = el("div", "cm-p-bloc"); b.append(el("h4", "", "Ressource : " + e.ressource.nom), el("p", "", z.monstres.slice(0, 6).map(m => m.m.n + " " + texteTaux(m.taux, m.taux, m.cond)).join(", "))); blocs.push(b); }
    }
  } else {
    blocs.push(el("h3", "", "Carte du monde"),
      el("p", "note", "Glisse pour te déplacer, molette pour zoomer, clic sur une case pour voir ce qui s'y trouve."));
    const leg = el("ul", "cm-legende");
    [["donjon", "Entrée de donjon"], ["quete", "Départ de quête à faire"], ["repetable", "Départ de quête répétable"], ["faite", "Départ de quête déjà faite"], ["zaap", "Zaap"], ["souterrain", "Souterrain ou sous-zone cachée"], ["cm-l-objectif", "Objectif de l'Assistant"], ["cm-l-assistant", "Zone suivie par l'Assistant"]].forEach(([c, t]) => { const li = el("li"); li.append(c.startsWith("cm-") ? el("i", c) : carteIconeImage(c, 20), " " + t); leg.append(li); });
    blocs.push(leg);
    const R = carteReperes;
    if (R && R.objectif && carteVue.calques.objectif) blocs.push(carteBouton("🎯 Aller à l'objectif : " + R.objectif.nom, () => carteVoir(R.objectif.x, R.objectif.y, R.objectif.wm)));
    if (R && R.assistant && carteVue.calques.assistant) blocs.push(carteBouton("Voir la zone de l'Assistant : " + R.assistant.nom, () => carteCadrerSur(R.assistant.ids)));
    blocs.push(el("p", "note cm-source", "Positions et récoltes : données du jeu. " + (carteJeuCalage() ? "Images : ton jeu, © Ankama." : "Dessin : Compagnon, sans image du jeu.")));
  }
  if (typeof carteBlocCircuits === "function" && carteRecolte()) blocs.splice(e.choix ? 0 : 1, 0, carteBlocCircuits());   // circuits de récolte (48-circuits-recolte.js)
  if (e.trajet) blocs.splice(e.choix ? 1 : 0, 0, carteBlocTrajet());      // trajet d'une quête (60-solution-quete.js)
  blocs.push(sgBouton("carte", () => (carteVue.monde ? "monde " + carteVue.monde : "") + (e.choix ? ", position [" + e.choix.join(", ") + "]" : "")));
  p.replaceChildren(...blocs);
}
function carteBouton(texte, f, classe, titre) { const b = el("button", classe || "bouton-petit", texte); b.type = "button"; if (titre) b.title = titre; b.addEventListener("click", f); return b; }
function carteMonstres(sz) {
  const l = [], vus = new Set();
  Object.entries(ency.monstres).forEach(([id, m]) => {
    if (!m.z.includes(sz) || vus.has(m.n) || encyAPart(m)) return;
    vus.add(m.n); l.push({ id: Number(id), n: m.n, niv: (m.g[0] || [0])[0] });
  });
  return l.sort((a, b) => a.niv - b.niv);
}

/* ── Mise en avant (ressource, zone) et pastilles de filtre ── */
function carteMettreEnAvant(genre, nom, ids, zones) {
  carteEtat.ressource = genre === "ressource" ? { nom, ids, zones } : null;
  carteEtat.zone = genre === "zone" ? { nom, ids } : null;
  const D = carteDonnees();
  // la ressource ou la zone peut être dans l'autre monde (Incarnam)
  if (D && ![...ids].some(z => D.parSz.has(z) || D.parSzCache.has(z))) {
    const autre = carteMondes().map(m => m[0]).find(wm => wm !== carteVue.monde && [...ids].some(z => D.szMonde.get(z) === wm));
    if (autre) { carteVue.monde = autre; carteGarder(); carteAfficher(); }
  }
  carteMajFiltres(); carteMajPanneau();
  if (!carteCadrerSur(ids)) carteDessiner();
}
function carteMajFiltres() {
  const f = carteDom.filtres, e = carteEtat, l = [];
  const pastille = (texte, retirer) => { const b = el("button", "cm-pastille", texte + " ✕"); b.type = "button"; b.title = "Retirer"; b.addEventListener("click", retirer); return b; };
  if (e.ressource) l.push(pastille("Ressource : " + e.ressource.nom + " (" + e.ressource.zones.length + " sous-zones)", () => { e.ressource = null; carteMajFiltres(); carteMajPanneau(); carteDessiner(); }));
  const rec = carteRecolte();
  if (rec) {
    rec.ids.size <= 6 ? [...rec.ids].forEach(id => l.push(pastille("🌿 " + carteNomObjet(id), () => carteBasculerRecolte(id))))
      : l.push(pastille("🌿 " + rec.ids.size + " ressources", () => carteChoisirRecoltes([])));
    if (rec.ids.size > 1 && rec.ids.size <= 6) l.push(pastille("Tout retirer", () => carteChoisirRecoltes([])));
    l.push(el("span", "cm-filtres-note", rec.cases.size + " cartes · autres icônes masquées"));
  }
  if (e.trajet) l.push(pastille("🧭 Trajet : " + e.trajet.nom, carteRetirerTrajet));
  if (e.zone) l.push(pastille("Zone : " + e.zone.nom, () => { e.zone = null; carteMajFiltres(); carteDessiner(); }));
  if (e.marque) l.push(pastille("Position [" + e.marque.join(", ") + "]", () => { e.marque = null; carteMajFiltres(); carteDessiner(); }));
  f.replaceChildren(...l); f.hidden = !l.length;
}
/* sous-zones où trouver une ressource (mêmes règles que « Où la chercher » de l'Encyclopédie) */
function carteRessource(id) {
  if (!ency) return;
  const zones = encyZonesFarm(id), parNom = new Map();
  Object.entries(ency.zones).forEach(([z, v]) => { const k = v[0]; if (!parNom.has(k)) parNom.set(k, []); parNom.get(k).push(Number(z)); });
  const l = zones.map(z => ({ ...z, ids: new Set(parNom.get(z.nom) || []) })), ids = new Set(l.flatMap(z => [...z.ids]));
  const o = ency.objets[id];
  aller("carte");
  carteMettreEnAvant("ressource", o ? o[0] : "objet " + id, ids, l);
  if (!ids.size) etatLiaison("Aucune zone connue pour cette ressource");
}
function carteVoir(x, y, wm) {
  aller("carte");
  const D0 = ency && ency.monde;
  if (wm && D0 && D0[wm]) carteVue.monde = String(wm);
  else if (D0 && D0[1] && !D0[1][carteCle(x, y)] && D0[2] && D0[2][carteCle(x, y)]) carteVue.monde = "2";
  else carteVue.monde = "1";
  carteGarder();
  carteEtat.marque = [x, y]; carteEtat.choix = [x, y];
  carteAfficher();
  if (carteDonnees()) carteCentrer(x, y, Math.max(carteEtat.s, 26));
}

/* ── Recherche : coordonnées, sous-zones, zones, donjons, ressources ── */
function carteChercher(valider) {
  const d = carteDom, t = d.recherche.value.trim(), D = carteDonnees();
  const m = t.match(/^\[?\s*(-?\d+)\s*[,;\s]\s*(-?\d+)\s*\]?$/) || t.match(/\/travel\s+(-?\d+)\s*[,;\s]\s*(-?\d+)/i);
  if (m) { d.resultats.hidden = true; if (valider) carteVoir(Number(m[1]), Number(m[2])); return; }
  if (t.length < 2 || !D) { d.resultats.hidden = true; return; }
  const n = norm(t), res = [];
  const aires = new Map();
  Object.keys(ency.monde).forEach(wm => Object.values(ency.monde[wm]).forEach(sz => { const i = carteSousZone(sz); if (!aires.has(i.aire)) aires.set(i.aire, { a: i.a, ids: new Set() }); aires.get(i.aire).ids.add(sz); }));
  aires.forEach((v, nom) => { if (nom && norm(nom).includes(n)) res.push({ t: nom, g: "Zone", f: () => carteMettreEnAvant("zone", nom, v.ids) }); });
  const vus = new Set();
  Object.keys(ency.monde).forEach(wm => new Set([...Object.values(ency.monde[wm]), ...Object.values((ency.mondeSous || {})[wm] || {}).flat()]).forEach(sz => {
    const i = carteSousZone(sz);
    if (vus.has(i.n + i.aire) || !norm(i.n).includes(n)) return;
    vus.add(i.n + i.aire);
    res.push({ t: i.n, g: "Sous-zone · " + i.aire, f: () => carteMettreEnAvant("zone", i.n, new Set([sz])) });
  }));
  ((carteReperes && carteReperes.zaaps) || []).forEach(p => { if (norm(p.nom).includes(n) || "zaap".includes(n) || n.startsWith("zaap")) res.push({ t: "Zaap : " + p.nom + " [" + p.x + ", " + p.y + "]" + (p.sortie ? " · sortie seulement" : ""), g: "Zaap", f: () => carteVoir(p.x, p.y, p.wm) }); });
  ((carteReperes && carteReperes.donjons) || []).forEach(p => { if (norm(p.nom).includes(n)) res.push({ t: p.nom, g: "Donjon", f: () => carteVoir(p.x, p.y, p.wm) }); });
  const butin = encyRenvois().butin, objets = [];
  Object.keys(butin).forEach(id => { const o = ency.objets[id]; if (o && norm(o[0]).includes(n)) objets.push([Number(id), o[0]]); });
  objets.sort((a, b) => a[1].length - b[1].length).slice(0, 6).forEach(([id, nom]) => res.push({ t: nom, g: "Ressource", f: () => carteRessource(id) }));
  const recolte = carteIndexRecoltes();
  if (recolte) [...recolte.objets.keys()].filter(id => norm(carteNomObjet(id)).includes(n)).slice(0, 6).forEach(id => res.push({ t: carteNomObjet(id), g: "Récolte", f: () => carteBasculerRecolte(id, true) }));
  res.sort((a, b) => (norm(a.t).startsWith(n) ? 0 : 1) - (norm(b.t).startsWith(n) ? 0 : 1));
  if (valider && res.length) { res[0].f(); d.resultats.hidden = true; return; }
  d.resultats.replaceChildren(...(res.length ? res.slice(0, 10).map(r => {
    const li = el("li"), b = el("button", "", ""); b.type = "button";
    b.append(el("strong", "", r.t), el("small", "", r.g));
    b.addEventListener("mousedown", ev => { ev.preventDefault(); r.f(); d.resultats.hidden = true; });
    li.append(b); return li;
  }) : [el("li", "vide", "Rien trouvé")]));
  d.resultats.hidden = false;
}

/* bouton « voir sur la carte » placé à côté de chaque bouton de coordonnées (boutonCoord, commun.js) */
function carteBoutonCoord(b, x, y) {
  const groupe = el("span", "coord-groupe"), v = el("button", "coord-carte", "");
  v.type = "button"; v.title = "Voir [" + x + ", " + y + "] sur la carte du monde";
  v.append(icone("carte"));
  v.addEventListener("click", ev => { ev.preventDefault(); ev.stopPropagation(); carteVoir(x, y); });
  groupe.append(b, v);
  return groupe;
}
