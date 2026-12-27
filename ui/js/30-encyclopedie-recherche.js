/* ═══ Encyclopédie : recherche dans toutes les catégories, où farmer, éléments d'un boss, « Faire maintenant » ═══ */

/* ── Versions d'un même monstre ──
   Le jeu a une fiche par version (quête, invocation, expédition…). La liste n'en garde qu'une par nom, les autres sont sur sa fiche. */
const encyAPart = m => /^(monstres? de quête|invocation)|\(expéditions\)/i.test(ency.races[m.r] || "");
const encyRare = m => /archimonstre|avis de recherche|nowel|vulkania|pwâk|événementiel|titans|anomalies/i.test(ency.races[m.r] || "") || /halouine/i.test(m.n);
const encyVersion = m => (encyAPart(m) ? 0 : 1e6) + m.z.length * 1000 + m.d.length;      // la plus grande = la version habituelle
function encyVersions(nom) {
  const x = encyRenvois();
  if (!x.versions) {
    x.versions = new Map();
    Object.entries(ency.monstres).forEach(([id, m]) => { if (m.z.length || m.d.length) x.versions.set(m.n, (x.versions.get(m.n) || []).concat(Number(id))); });
    x.versions.forEach(l => l.sort((a, b) => encyVersion(ency.monstres[b]) - encyVersion(ency.monstres[a]) || a - b));
  }
  return x.versions.get(nom) || [];
}
/* filtre : la meilleure version parmi celles qui restent après les autres filtres */
function encySansDoublon() {
  const gardes = new Map();
  return ([id, m], i, liste) => {
    if (!gardes.size) liste.forEach(([j, y]) => { const a = gardes.get(y.n); if (!a || encyVersion(y) > encyVersion(ency.monstres[a])) gardes.set(y.n, j); });
    return gardes.get(m.n) === id;
  };
}

/* objets internes au jeu : minuteries, objets invisibles, noms sans lettre */
const encyTechnique = o => /^\(MJ\)/.test(o[0]) || /invisible/i.test((ency.types[o[1]] || [])[0] || "") || !/\p{L}/u.test(o[0]);

/* ── Caractéristiques des équipements ── */
const ENCY_CARACS = [1, 23, 19, 26, 11, 12, 10, 15, 13, 14, 25, 18, 16, 88, 89, 90, 91, 92, 86, 84, 33, 34, 35, 36, 37, 48, 44, 49, 79, 78, 82, 83, 27, 28];
const encyNomCarac = c => { const n = Number(c); return ((n >= 88 && n <= 92) || n === 84 || n === 86 ? "Dommages " : n >= 33 && n <= 37 ? "Résistance " : "") + eqNomCarac(n); };
const encyCaracs = () => ENCY_CARACS.map(c => [c, encyNomCarac(c)]);
function encyValeurCarac(o, c) { return c ? o.e.filter(f => f[3] === Number(c) && f[4] !== 2).reduce((n, f) => n + eqValeur(f, "max"), 0) : 0; }

/* ── Où farmer une ressource : zones classées par la somme des taux des monstres qui la donnent ── */
function encyZonesFarm(id) {
  const tous = (encyRenvois().butin[id] || []).map(([m, , taux, cond]) => ({ id: m, taux, cond, m: ency.monstres[m] })).filter(x => !encyAPart(x.m));
  // les monstres rares ou de saison ne comptent que s'ils sont les seuls à donner l'objet, de même pour le butin sous conditions
  const courants = tous.filter(x => !encyRare(x.m)), base = courants.length ? courants : tous;
  const l = base.some(x => !x.cond) ? base.filter(x => !x.cond) : base, zones = new Map();
  l.forEach(x => new Set(x.m.z).forEach(z => {
    const [nom, dj, aire] = ency.zones[z] || [];
    if (!nom) return;
    if (!zones.has(nom)) zones.set(nom, { nom, dj, region: ency.aires[aire] || "", monstres: new Map() });
    const ici = zones.get(nom).monstres, a = ici.get(x.m.n);
    if (!a || a.taux < x.taux) ici.set(x.m.n, x);
  }));
  return [...zones.values()].map(z => ({ ...z, monstres: [...z.monstres.values()].sort((a, b) => b.taux - a.taux) }))
    .map(z => ({ ...z, total: z.monstres.reduce((n, x) => n + x.taux, 0), cond: z.monstres.some(x => x.cond) }))
    .sort((a, b) => b.total - a.total || a.nom.localeCompare(b.nom, "fr"));
}
function blocFarm(id) {
  const l = ency ? encyZonesFarm(id) : [];
  if (!l.length) return null;
  const ul = el("ol", "ency-farm"), ligne = z => {
    const li = el("li", ""), t = el("div", "ency-farm-texte"), d = z.dj && referentiel && referentiel.donjons.find(y => y.id === z.dj);
    const suite = z.region && z.region !== z.nom ? z.region : "", ic = el("div", "ency-farm-icones");
    t.append(d ? boutonEncy("🏰 " + z.nom, () => ouvrirFicheEncy("donjons", z.dj), "as-lien", "Ouvrir la fiche du donjon") : el("strong", "", z.nom));
    t.append(el("small", "", [suite, z.monstres.slice(0, 4).map(x => x.m.n + " " + texteTaux(x.taux, x.taux, x.cond)).join(", ") + (z.monstres.length > 4 ? "…" : "")].filter(Boolean).join(" · ")));
    z.monstres.slice(0, 4).forEach(x => { const b = boutonEncy("", () => ouvrirFicheEncy("bestiaire", x.id), "ency-farm-icone", x.m.n + " · " + texteNiveaux(niveauxMonstre(x.m))); b.append(iconeBestiaire(x.id)); ic.append(b); });
    li.append(t, ic);
    return li;
  };
  l.slice(0, 5).forEach(z => ul.append(ligne(z)));
  const suite = l.length > 5 ? [boutonEncy("Voir les " + l.length + " zones", ev => { ev.currentTarget.remove(); l.slice(5).forEach(z => ul.append(ligne(z))); }, "bouton-petit")] : [];
  if (typeof carteRessource === "function" && ency.monde) suite.push(boutonEncy("Voir sur la carte", () => carteRessource(id), "bouton-petit", "Montrer ces zones sur la carte du monde"));
  return blocEncy("Où la chercher", el("p", "note", "Les meilleures zones d'abord, d'après le taux de butin et le nombre de monstres différents qui la donnent." + (l.some(z => z.cond) ? " * sous conditions." : "")), ul, ...suite);
}

/* ── Éléments conseillés contre les boss d'un donjon ── */
const ENCY_ELEMENTS = ["Neutre", "Terre", "Feu", "Eau", "Air"];
function encyBoss(donjon) {
  if (!ency) return [];
  const ids = (encyRenvois().donjon[donjon] || []).filter(i => ency.monstres[i].b === 2 && ency.monstres[i].g.length && !encyAPart(ency.monstres[i]));
  return ids.map(id => {
    const m = ency.monstres[id], g = m.g[Math.floor((m.g.length - 1) / 2)];
    const res = ENCY_ELEMENTS.map((nom, i) => [nom, g[4 + i]]).sort((a, b) => a[1] - b[1]), bas = res[0][1], haut = res[4][1];
    return { id, nom: m.n, res, faible: bas < haut ? res.filter(r => r[1] === bas).map(r => r[0]) : [], fort: bas < haut ? res.filter(r => r[1] === haut).map(r => r[0]) : [] };
  });
}
const conseilBoss = b => b.faible.length ? "Frappe en " + b.faible.join(" ou ") + ", évite " + b.fort.join(" et ") : "Résistances égales partout";
function blocElements(d) {
  const l = encyBoss(d.id);
  if (!l.length) return null;
  const z = el("div", "boss-elements");
  l.forEach(b => {
    const li = el("div", "boss-ligne"), t = el("div", "boss-texte"), p = el("div", "boss-puces");
    t.append(el("strong", "", b.nom), el("small", "", conseilBoss(b)));
    b.res.forEach(([nom, v]) => {
      const s = el("span", "boss-puce" + (b.faible.includes(nom) ? " faible" : b.fort.includes(nom) ? " fort" : "")); s.append(icoCarac(CARAC_ELEMENTS[ENCY_ELEMENTS.indexOf(nom)]), nom + " " + String(v).replace("-", "−") + " %");
      s.title = "Résistance " + nom.toLowerCase() + " : " + v + " %"; p.append(s);
    });
    const ic = boutonEncy("", () => ouvrirFicheEncy("bestiaire", b.id), "ency-farm-icone", "Ouvrir la fiche de " + b.nom);
    ic.append(iconeBestiaire(b.id)); li.append(ic, t, p); z.append(li);
  });
  return z;
}

/* ── Conseils de donjon (donnees-conseils-donjons.js) : théorie tirée des sorts ; replié dans l'Assistant, qui montre déjà les cases ── */
function conseilsDonjon(id) {
  const c = CONSEILS_DONJONS[id]; if (!c) return null;
  return { bref: c.bref, blocs: [["⚠️ À éviter", c.eviter], ["✅ À faire", c.faire], ["❔ Pas certain", c.doute]].filter(x => x[1].length), ordre: c.ordre.filter(([m]) => ency && ency.monstres[m]).map(([m, t]) => ({ id: m, nom: ency.monstres[m].n, t })) };
}
const CONSEILS_NOTE = "Théorie : déduit des sorts du boss et des monstres du donjon, rien n'a été essayé en jeu.";
function blocConseils(d, ouvert) {
  const c = conseilsDonjon(d.id); if (!c) return null;
  const z = el("details", "dj-conseils"), grille = el("div", "dj-grille"), s = el("summary", ""); z.open = ouvert;
  s.append(el("strong", "", "Conseils pour ce donjon"), el("small", "", "théorie"));
  c.blocs.forEach(([t, l], i) => { const b = el("section", ["dj-eviter", "dj-faire"][i] || "dj-doute"), ul = el("ul", ""); l.forEach(x => ul.append(el("li", "", x))); b.append(el("h3", "", t), ul); grille.append(b); });
  if (c.ordre.length) {
    const b = el("section", "dj-ordre"), ol = el("ol", "");
    c.ordre.forEach(m => { const li = el("li", ""), t = el("span", ""), ic = boutonEncy("", () => ouvrirFicheEncy("bestiaire", m.id), "ency-farm-icone", "Ouvrir la fiche de " + m.nom); ic.append(iconeBestiaire(m.id)); t.append(el("strong", "", m.nom), " : " + m.t); li.append(ic, t); ol.append(li); });
    b.append(el("h3", "", "🎯 Par qui commencer"), ol); grille.insertBefore(b, grille.children[2] || null);
  }
  z.append(s, el("p", "dj-bref", c.bref), grille, el("p", "note", CONSEILS_NOTE + " Tous ces monstres ne sont pas forcément dans la salle du boss."));
  return z;
}

/* ── Succès d'un donjon à faire ensemble (calcul : succes-ensemble.js) ── */
const nomCourtSucces = s => ((s.nom || "").match(/\(([^()]*)\)\s*$/) || [])[1] || (s.defi ? s.defi.nom : "Vaincre le boss");
const ENSEMBLE_NOTE = "Théorie : calculé d'après la règle de chaque succès et les sorts des monstres du donjon, rien n'a été essayé en jeu.";
function ensembleDonjon(d, reste) {
  const r = SuccesEnsemble.calculer(d.id, d.succes || [], reste.filter(s => !s.facultatif)); if (!r) return null;   // Compagnon : rien à en dire, il est facultatif
  const n = r.combats.length;
  return {
    resume: n === 1 ? "Tous en un seul combat, d'après leurs règles" : n + " combats conseillés" + (r.mini < n ? ", " + r.mini + " en acceptant plus difficile" : ""), n,
    combats: r.combats.map((c, i) => ({ t: (n === 1 ? "En un seul combat" : "Combat " + (i + 1)) + (c.equipe ? " · " + c.equipe : ""), succes: c.succes, notes: [...(c.petit ? ["Trop dur à si peu ? Fais le succès " + (c.equipe[0] === "2" ? "Duo" : "Trio") + " dans un combat à part, et les autres avec tout ton groupe."] : []), ...c.notes] })),
    pourquoi: r.separes.map(k => nomCourtSucces(k.a) + " et " + nomCourtSucces(k.b) + (k.non ? " : impossible ensemble, " : " : difficile ensemble, ") + k.t + ".")
  };
}
function blocEnsemble(d, ouvert) {
  const p = progressionDonjon(d), r = ensembleDonjon(d, (d.succes || []).filter(s => !p.coches.has(s.id))); if (!r) return null;
  const z = el("details", "dj-conseils"), s = el("summary", ""), grille = el("div", "dj-grille"); z.open = ouvert;
  s.append(el("strong", "", "Succès à faire ensemble"), el("small", "", "théorie"));
  r.combats.forEach(c => {
    const b = el("section", "dj-combat"), l = el("div", "dj-lot"); b.append(el("h3", "", "⚔️ " + c.t), l);
    c.succes.forEach(x => { const t = el("span", "dj-lot-succes"); t.append(miniatureSucces(x, d) || "", el("span", "", nomCourtSucces(x))); t.title = [x.nom, descriptionSucces(x), toursDefi(x)].filter(Boolean).join("\n"); l.append(t); });
    if (c.notes.length) { const ul = el("ul", ""); c.notes.forEach(x => ul.append(el("li", "", x))); b.append(ul); }
    grille.append(b);
  });
  if (r.pourquoi.length) { const b = el("section", "dj-doute"), ul = el("ul", ""); r.pourquoi.forEach(x => ul.append(el("li", "", x))); b.append(el("h3", "", "Pourquoi les séparer"), ul); grille.append(b); }
  z.append(s, el("p", "dj-bref", r.resume + "."), grille, el("p", "note", ENSEMBLE_NOTE));
  return z;
}

/* ── « Faire maintenant » : l'objectif passe dans l'Assistant, même au-dessus du niveau du personnage ── */
function boutonFaire(cle) {
  const [genre, n] = cle.split(":"), id = Number(n), perso = persoReference();
  if (!perso || !referentiel || !referentielQuetes) return null;
  let reste = false;
  if (genre === "donjon") { const d = referentiel.donjons.find(x => x.id === id), p = d && progressionDonjon(d); reste = !!p && p.total > 0 && !p.termine; }
  else if (genre === "monstre") reste = !etatMonstres().faits[id] && (referentielQuetes.monstres || []).some(c => c.succes.some(s => s.id === id && s.monstres.length && !monstresSontSucces(s)));
  else { const s = referentielQuetes.regions.flatMap(r => r.succes).find(x => x.id === id); reste = !!s && !progressionSuccesQuetes(s).termine; }
  if (!reste) return null;
  const boutons = document.createDocumentFragment();     // fragment : les deux boutons vont directement dans le conteneur de l'appelant
  boutons.append(boutonEncy("Faire maintenant", () => guideFaire(cle), "bouton-petit", "En faire l'objectif de " + (perso.nom || "ce personnage") + " dans l'Assistant"),
    boutonEncy("Petite fenêtre", () => guideFaire(cle, true), "bouton-petit", "En faire l'objectif de " + (perso.nom || "ce personnage") + " et le suivre dans la petite fenêtre, par-dessus le jeu"));
  return boutons;
}

/* ── Recherche dans toutes les catégories ── */
const ENCY_PARTOUT = [["bestiaire", "Monstres"], ["donjons", "Donjons"], ["equipements", "Équipement"], ["panoplies", "Panoplies"], ["objets", "Objets"], ["succes", "Succès"], ["quetes", "Quêtes"], ["titres", "Titres et ornements"], ["defis", "Challenges"]];
function encyIndexPartout() {
  const x = encyRenvois();
  if (x.partout) return x.partout;
  const l = [], ajouter = (page, id, nom, info, icone, ouvrir) => { if (nom) l.push({ page, id, nom, n: norm(nom), info, icone, ouvrir: ouvrir || (() => ouvrirFicheEncy(page, id)) }); };
  if (ency) {
    const vus = new Set();
    Object.values(ency.monstres).forEach(m => {
      const id = encyVersions(m.n)[0];
      if (!id || vus.has(id)) return;
      vus.add(id); ajouter("bestiaire", id, m.n, texteNiveaux(niveauxMonstre(ency.monstres[id])), () => iconeBestiaire(id));
    });
    Object.entries(ency.objets).forEach(([id, o]) => { if (!estEquipement(id) && !encyTechnique(o)) ajouter("objets", Number(id), o[0], [(ency.types[o[1]] || [])[0], o[2] ? "niv. " + o[2] : ""].filter(Boolean).join(" · "), () => iconeOb(iconeItem(o[3]))); });
  }
  ((referentiel && referentiel.donjons) || []).forEach(d => ajouter("donjons", d.id, d.nom, "niv. " + (d.niveauOptimal || d.niveauMin), () => iconeDonjon(d, "petite")));
  if (bibliothequeEquip) {
    Object.entries(bibliothequeEquip.objets).forEach(([id, o]) => ajouter("equipements", Number(id), o.n, "niv. " + o.l, () => iconeOb(o.img)));
    Object.entries(bibliothequeEquip.panos).forEach(([id, p]) => { const pieces = x.pieces[id]; if (pieces && pieces.length) ajouter("panoplies", Number(id), p.n, "niv. " + p.l, () => iconeOb(bibliothequeEquip.objets[pieces[0]].img)); });
  }
  x.succes.forEach(s => ajouter("succes", s.id, s.nom, s.sous + (s.niv ? " · niv. " + s.niv : ""), () => iconeSucces(s, "petite")));
  if (ency) Object.entries(ency.titres || {}).forEach(([id, t]) => ajouter("titres", Number(id), t.n, t.g === "titre" ? "Titre" : "Ornement", () => iconeTitre(t)));
  if (ency) Object.entries(ency.defis || {}).forEach(([id, d]) => ajouter("defis", Number(id), d.n, "Challenge", () => iconeDefi(d)));
  const quetes = new Set();
  ((referentielQuetes && referentielQuetes.regions) || []).forEach(r => r.succes.forEach(s => s.quetes.forEach(q => {
    if (quetes.has(q.id)) return;
    quetes.add(q.id);
    ajouter("quetes", q.id, q.nom, s.nom + (q.niveau ? " · niv. " + q.niveau : ""), () => iconeSucces(s, "petite"), () => ouvrirFicheEncy("succes", s.id));
  })));
  // quêtes qui n'appartiennent à aucun succès : leur solution directement
  ((referentielQuetes && referentielQuetes.autres) || []).forEach(q => {
    if (quetes.has(q.id)) return;
    quetes.add(q.id);
    ajouter("quetes", q.id, q.nom, "Quête hors succès" + (q.niveau ? " · niv. " + q.niveau : ""), () => el("span", "ency-ico-quete", "📜"), () => ouvrirSolution(q, null, [q]));
  });
  return x.partout = l;
}
function encyChercherPartout(texte) {
  const t = norm(texte).trim(), mots = t.split(/\s+/).filter(Boolean).map(m => m.length > 3 ? m.replace(/s$/, "") : m);      // « bouftous » trouve aussi « Bouftou »
  if (t.length < 2) return [];
  const groupes = new Map();
  encyIndexPartout().forEach(x => {
    if (!mots.every(m => x.n.includes(m))) return;
    const rang = x.n === t ? 0 : x.n.startsWith(mots[0]) ? 1 : x.n.includes(" " + mots[0]) || x.n.includes("'" + mots[0]) ? 2 : 3;
    if (!groupes.has(x.page)) groupes.set(x.page, []);
    groupes.get(x.page).push({ x, rang });
  });
  return ENCY_PARTOUT.filter(([p]) => groupes.has(p)).map(([page, titre]) => {
    const l = groupes.get(page).sort((a, b) => a.rang - b.rang || a.x.nom.length - b.x.nom.length || a.x.nom.localeCompare(b.x.nom, "fr"));
    return { page, titre, exact: l[0].rang === 0, liste: l.map(y => y.x) };
  }).sort((a, b) => (a.exact ? 0 : 1) - (b.exact ? 0 : 1));                // un nom exact passe devant
}
function encyVoirTout(page, texte) {
  if (page === "quetes") page = "succes";                    // une quête se retrouve dans la fiche de son succès
  if (page === "donjons") {
    aller(page);
    const champ = document.getElementById("recherche-donjon");
    champ.value = texte; champ.dispatchEvent(new Event("input"));
    return;
  }
  const e = pageEncy(page);
  e.texte = texte; e.f = {}; e.min = e.max = ""; e.limite = ENCY_PAR_PAGE; e.dom = null;       // la page est reconstruite avec ce texte, sans filtre
  aller(page);
}
(function () {
  const boite = document.getElementById("ency-partout"), champ = document.getElementById("ency-partout-champ"), res = document.getElementById("ency-resultats");
  let minuteur = null;
  const fermer = () => { res.hidden = true; };
  const ouvrir = f => { fermer(); encyHistorique = []; f(); };
  function afficher() {
    const texte = champ.value.trim();
    if (texte.length < 2) { res.replaceChildren(); fermer(); return; }
    const l = encyChercherPartout(texte);
    res.replaceChildren(...l.map(g => {
      const b = el("section", "ency-groupe"), tete = el("div", "ency-groupe-tete");
      tete.append(el("strong", "", g.titre));
      if (g.liste.length > 4) tete.append(boutonEncy("Voir les " + nbEncy(g.liste.length), () => ouvrir(() => encyVoirTout(g.page, texte)), "as-lien"));
      b.append(tete, ...g.liste.slice(0, 4).map(x => {
        const li = boutonEncy("", () => ouvrir(x.ouvrir), "ency-resultat"), t = el("span", "nom-region", x.nom);
        if (x.info) t.append(el("span", "region-succes", x.info));
        li.append(x.icone(), t);
        return li;
      }));
      return b;
    }), ...(l.length ? [] : [el("p", "vide", "Rien ne correspond à « " + texte + " ».")]), ...(!ency && encyLu ? [el("p", "note", "Monstres et objets : données à télécharger d'abord (page Monstres).")] : []));
    res.hidden = false; res.scrollTop = 0;
  }
  champ.addEventListener("input", () => { clearTimeout(minuteur); minuteur = setTimeout(afficher, 120); });
  champ.addEventListener("focus", () => { if (res.children.length && champ.value.trim().length > 1) res.hidden = false; });
  boite.addEventListener("keydown", ev => {
    const b = [...res.querySelectorAll(".ency-resultat")], i = b.indexOf(document.activeElement);
    if (ev.key === "Escape") { fermer(); champ.focus(); fermer(); }
    else if (ev.key === "Enter" && ev.target === champ) { clearTimeout(minuteur); afficher(); const p = res.querySelector(".ency-resultat"); if (p) p.click(); }
    else if (ev.key === "ArrowDown" && b.length) { ev.preventDefault(); b[Math.min(i + 1, b.length - 1)].focus(); }
    else if (ev.key === "ArrowUp" && i >= 0) { ev.preventDefault(); (i ? b[i - 1] : champ).focus(); }
  });
  document.addEventListener("mousedown", ev => { if (!boite.contains(ev.target)) fermer(); });
})();
