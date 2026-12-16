/* ═══ Suivi des quêtes d'alignement (Encyclopédie › Quêtes › Alignement) ═══
   Chaque camp a 100 étapes : une quête qui demande le niveau d'alignement n (« Pa=n ») mène au niveau n+1.
   Le niveau d'alignement du personnage (perso.niveauAlignement) est la seule chose enregistrée : cocher une étape le change, et le grade, l'accueil
   et les succès d'alignement suivent. Les quêtes d'un ordre sont retenues à part (perso.ordre = sa première quête, perso.rangOrdre = 0 à 5). */
const CAMPS_ALIGNEMENT = { bontarien: { ps: 1, ville: "Bonta" }, brakmarien: { ps: 2, ville: "Brâkmar" } };
let alignCache = null, alignAnnulation = null;
const alignOuverts = new Map();

/* donnée reçue → forme gardée dans encyclopedie.json */
function alignReduire(x) {
  const q = reduireQuete(x), lieux = new Set();
  (x.steps || []).forEach(e => (e.objectives || []).filter(Boolean).forEach(o => (((o.need || {}).generated || {}).dungeons || []).forEach(d => lieux.add(Number(d)))));
  return { id: x.id, nom: frM(x.name), niveau: Number(x.levelMin) || 0, critere: q.critere, besoin: q.besoin, donjons: [...lieux], etapes: q.etapes };
}
function alignPnj(quetes) {
  const ids = new Set();
  Object.values(quetes || {}).forEach(q => q.etapes.forEach(e => [e.description, ...e.objectifs.map(o => o.texte)].forEach(t => { for (const m of String(t).matchAll(/\{npc,(\d+)/g)) ids.add(Number(m[1])); })));
  return [...ids];
}
/* { etapes: [quête du niveau 0 → 1, …], suites: Map(id → quêtes au choix), ordres: [[rang 1, …, rang 5], …] } */
function alignCamp(camp) {
  const src = ency && ency.alignement, c = CAMPS_ALIGNEMENT[camp];
  if (!src || !c) return null;
  if (!alignCache || alignCache.src !== src) alignCache = { src };
  if (alignCache[camp]) return alignCache[camp];
  // « à apporter » = de vrais objets : les personnages suiveurs (type 32) et effets de jeu de rôle (31) s'obtiennent pendant la quête
  const vrai = b => ![31, 32].includes((ency.objets[b.id] || [])[1]);
  const tous = Object.values(src).map(q => ({ ...q, besoin: q.besoin.filter(vrai) })), siens = tous.filter(q => q.critere.startsWith("Ps=" + c.ps)), etapes = [], suites = new Map(), ordres = [];
  siens.forEach(q => { const n = q.critere.match(/&Pa=(\d+)&PL>/); if (n) etapes[Number(n[1])] = q; });
  etapes.forEach((q, i) => {                                // objets et donjons recoupés à la main (donnees-alignement.js)
    const o = ALIGN_OBJETS[camp][i + 1], d = ALIGN_DONJONS[camp][i + 1];
    if (o) q.besoin = o.map(([id, qte, note]) => ({ id, qte, note: note || "" }));
    if (d) q.donjons = d;
  });
  siens.filter(q => !/PL>/.test(q.critere) && !/Pr=/.test(q.critere)).forEach(q => {          // dénouements au choix : rattachés à l'étape de même niveau
    const n = q.critere.match(/Pa=(\d+)/), e = n ? etapes[Number(n[1])] : etapes[etapes.findIndex(y => y && y.critere.includes("Qf=" + q.id)) - 1];
    if (e) suites.set(e.id, (suites.get(e.id) || []).concat(q));
  });
  siens.filter(q => /Pr=/.test(q.critere)).forEach(q => {
    const rangs = [q];
    for (let s = q; (s = tous.find(y => /Pr=/.test(y.critere) && new RegExp("Q[fF][=>]" + s.id + "(?!\\d)").test(y.critere))) && rangs.length < 5;) rangs.push(s);
    ordres.push(rangs);
  });
  return alignCache[camp] = { etapes, suites, ordres };
}
/* Textes de DofusDB : les numéros de PNJ, monstres et objets laissent place à leur nom */
function alignTexte(t) {
  // carte sans nom : la mention est retirée, la position est déjà donnée à côté
  return String(t || "").replace(/ sur la carte \{map,\d+(?:::)?\}/g, "").replace(/\{map,\d+::([^}]+)\}/g, "**$1**").replace(/\{(\w+),(\d+)[^}]*\}/g, (_, type, id) => {
    const n = type === "npc" ? (ency.pnj || {})[id] : type === "monster" ? (ency.monstres[id] || {}).n : type === "item" ? (ency.objets[id] || [])[0] : type === "subarea" ? (ency.zones[id] || [])[0] : "";
    return n ? "**" + n + "**" : "…";
  }).trim();
}
function alignQuete(q) {              // prête pour la fenêtre « Solution »
  return { ...q, classes: [], besoin: q.besoin.map(b => ({ ...b, nom: alignNomObjet(b) + (b.id && b.note ? " (" + b.note + ")" : ""), img: alignImage(b.id) })),
    etapes: q.etapes.map(e => ({ ...e, description: alignTexte(e.description), objectifs: e.objectifs.map(o => ({ ...o, texte: alignTexte(o.texte) })) })) };
}
const alignNomObjet = b => b.id ? (ency.objets[b.id] || [])[0] || "Objet " + b.id : b.note;
const alignImage = id => { const o = ency.objets[id]; return o && o[3] ? "https://api.dofusdb.fr/img/items/" + o[3] + ".png" : ""; };
const alignNiveau = p => Math.min(100, Math.max(0, Math.floor(Number(p && p.niveauAlignement) || 0)));
const alignRequis = q => { const m = q.critere.match(/PL>(\d+)/); return m ? Number(m[1]) + 1 : q.niveau; };
/* Autres personnages du même camp arrivés à la même étape : ils peuvent la valider en même temps */
const alignCompagnons = p => etat.groupe.filter(x => x.id !== p.id && x.alignement === p.alignement && alignNiveau(x) === alignNiveau(p) && (Number(x.niveau) || 0) >= (Number(p.niveau) || 0));

function alignNoter(persos, texte, changer) {
  alignAnnulation = { texte, avant: persos.map(p => [p.id, p.alignement || "", alignNiveau(p), p.ordre || 0, p.rangOrdre || 0]) };
  persos.forEach(changer);
  alignRafraichir();
}
function alignRafraichir() {
  if (typeof oublierPoints === "function") oublierPoints();
  sauver(); afficherGroupe(); majBadgesReference(); afficherRoute(); afficherEncyVisible(); afficherConseiller();
  synchroSolution();
}
function alignAnnuler() {
  if (!alignAnnulation) return;
  alignAnnulation.avant.forEach(([id, camp, niv, ordre, rang]) => { const p = etat.groupe.find(x => x.id === id); if (p) Object.assign(p, { alignement: camp, niveauAlignement: niv, ordre, rangOrdre: rang }); });
  alignAnnulation = null;
  alignRafraichir();
}
function alignMettre(p, niv, texte) { alignNoter([p], texte || p.nom + " : alignement " + niv, x => { x.niveauAlignement = niv; }); }
/* Quête d'alignement ? → sa place, pour le personnage sélectionné. Sert à la fenêtre « Solution ». */
function alignPlace(id) {
  const p = persoReference(), c = p && alignCamp(p.alignement);
  if (!c) return null;
  const n = c.etapes.findIndex(q => q && (q.id === id || (c.suites.get(q.id) || []).some(s => s.id === id)));
  if (n >= 0) return { p, genre: "etape", n, fait: alignNiveau(p) > n };
  for (const o of c.ordres) { const r = o.findIndex(q => q.id === id); if (r >= 0) return { p, genre: "ordre", o, n: r, fait: p.ordre === o[0].id && (p.rangOrdre || 0) > r }; }
  return null;
}
/* Renvoie vrai si la quête relevait de ce suivi */
function alignBasculer(id, fait) {
  const l = alignPlace(id);
  if (!l) return false;
  if (l.fait === !!fait) return true;
  const niv = fait ? l.n + 1 : l.n;
  if (l.genre === "etape") alignMettre(l.p, niv);
  else alignNoter([l.p], l.p.nom + " : rang " + niv + " de l'ordre", x => { x.ordre = l.o[0].id; x.rangOrdre = niv; });
  return true;
}

/* ── Affichage ── */
const alignNomOrdre = o => "Ordre " + o[0].nom.replace(/^.*Disciple /, "");
const alignNomRang = q => q.nom.replace(/^Apprentissage : /, "");
function alignBesoins(besoins) {
  const l = el("div", "al-besoins");
  besoins.forEach(b => {
    const o = ency.objets[b.id], v = el("span", "al-besoin");
    if (b.id) v.append(iconeObjet(alignImage(b.id)));
    v.append(el("strong", "", "×" + b.qte), o ? boutonEncy(o[0], () => ouvrirFicheEncy("objets", b.id), "as-lien", "Où le trouver, à quoi il sert") : el("span", "", alignNomObjet(b)));
    if (b.id && b.note) v.append(el("small", "note", b.note));
    l.appendChild(v);
  });
  return l;
}
function alignDonjons(ids) {
  const l = el("div", "al-besoins");
  ids.forEach(id => { const d = referentiel && referentiel.donjons.find(x => x.id === id); if (d) l.appendChild(boutonEncy("🏰 " + d.nom + (d.niveauOptimal ? " · niveau " + d.niveauOptimal : ""), () => ouvrirFicheEncy("donjons", d.id), "pastille-zone pastille-lien", "Ouvrir la fiche du donjon"));
    else { const z = Object.values(ency.zones).find(y => y[1] === id); if (z) l.appendChild(el("span", "pastille-zone", "🏰 " + z[0])); } });      // donjon de quête, sans fiche
  return l.childNodes.length ? l : null;
}
function alignSomme(quetes) {
  const t = new Map(), d = new Set();
  quetes.forEach(q => { q.besoin.forEach(b => {                                  // un objet qu'on garde ne sert qu'en un exemplaire pour toutes les quêtes
    const x = t.get(b.id);
    if (!x) t.set(b.id, { ...b }); else x.qte = /à garder/.test(b.note) && /à garder/.test(x.note) ? Math.max(x.qte, b.qte) : x.qte + b.qte;
  }); q.donjons.forEach(x => d.add(x)); });
  return { besoins: [...t.values()], donjons: [...d] };
}
function alignChoixCamp(p) {
  const c = el("article", "carte rt-fil"), l = el("div", "al-camps");
  c.append(el("h2", "", "Quel est le camp de " + p.nom + " ?"), el("p", "note", p.alignement === "mercenaire" ? "Les mercenaires n'ont pas de quêtes d'alignement." : "Choisis son camp pour suivre ses quêtes d'alignement et son grade."));
  Object.entries(CAMPS_ALIGNEMENT).forEach(([id, x]) => l.appendChild(routeBouton("bouton", x.ville, () => alignNoter([p], p.nom + " : " + x.ville, y => { y.alignement = id; }))));
  c.appendChild(l);
  return c;
}
function alignProchaine(p, c, niv) {
  const q = c.etapes[niv], carte = el("article", "carte rt-fil al-prochaine"), requis = alignRequis(q), niveau = Number(p.niveau) || 0;
  carte.append(el("span", "rt-ici", "Prochaine étape · alignement " + niv + " → " + (niv + 1)), el("h2", "", q.nom));
  if (niveau < requis) carte.appendChild(el("p", "note al-bloque", "Il faut être niveau " + requis + " : " + p.nom + " est niveau " + niveau + "."));
  else carte.appendChild(el("p", "note", "Niveau " + requis + " requis"));
  if (q.besoin.length) carte.append(el("h3", "sous-titre", "À apporter"), alignBesoins(q.besoin));
  const dj = alignDonjons(q.donjons);
  if (dj) carte.append(el("h3", "sous-titre", "Passe par"), dj);
  const obj = q.etapes.flatMap(e => e.objectifs).filter(o => o.texte);
  if (obj.length) {
    const l = el("ol", "al-objectifs");
    obj.forEach(o => { const li = el("li"); li.append(alignTexte(o.texte).replace(/\*\*/g, "")); if (Number.isFinite(o.x) && o.x !== null) li.append(" ", boutonCoord(o.x, o.y)); l.appendChild(li); });
    carte.append(el("h3", "sous-titre", "Objectifs"), l);
  }
  const suites = c.suites.get(q.id);
  if (suites) carte.appendChild(el("p", "note", "La fin dépend de ton choix, une seule de ces quêtes compte : " + suites.map(s => s.nom).join(", ") + "."));
  const pied = el("div", "rt-pied"), avec = alignCompagnons(p);
  const bouton = routeBouton("bouton", "✓ C'est fait", () => alignMettre(p, niv + 1));
  pied.appendChild(bouton);
  if (avec.length) {
    const b = routeBouton("bouton-petit", "Fait aussi par " + avec.map(x => x.nom).join(", "), () => alignNoter([p, ...avec], "Alignement " + (niv + 1) + " pour " + [p, ...avec].map(x => x.nom).join(", "), x => { x.niveauAlignement = niv + 1; }));
    b.title = "Même camp et même étape : valider pour eux en même temps"; pied.appendChild(b);
  }
  pied.append(routeBouton("bouton-solution", "Solution", () => ouvrirSolution(alignQuete(q), null, [q, ...(suites || [])].map(alignQuete))), liensDeQuete(q.id));
  carte.appendChild(pied);
  return carte;
}
function alignPreparer(p, c, niv) {
  const fin = (Math.floor(niv / 20) + 1) * 20, reste = c.etapes.slice(niv, fin), s = alignSomme(reste), carte = el("article", "carte rt-fil");
  carte.append(el("h2", "", "À préparer pour le grade " + fin / 20), el("p", "note", reste.length + (reste.length > 1 ? " quêtes" : " quête") + ", niveau " + Math.max(...reste.map(alignRequis)) + " pour toutes les faire"));
  if (s.besoins.length) {
    carte.append(el("h3", "sous-titre", "Ressources"), alignBesoins(s.besoins));
    const craft = s.besoins.filter(b => (bibliothequeRecettes.recettes || {})[b.id]);
    if (craft.length) {
      const pied = el("div", "rt-pied");
      pied.append(boutonAction("Fabriquer à l'Atelier (" + craft.length + ")", "✓ Ajouté à l'Atelier", "Ajoute à l'Atelier ce qui peut se fabriquer", () => {
        const l = metiersEtat().liste;
        craft.forEach(b => { const x = l.find(y => y.id === b.id); if (x) x.qte = Math.max(x.qte, b.qte); else l.push({ id: b.id, qte: b.qte }); });
        sauver(); afficherMetiers();
      }));
      carte.appendChild(pied);
    }
  } else carte.appendChild(el("p", "note", "Aucune ressource à réunir d'avance."));
  const dj = alignDonjons(s.donjons);
  if (dj) carte.append(el("h3", "sous-titre", "Donjons à traverser"), dj);
  carte.appendChild(el("p", "note al-source", "Objets et donjons recoupés avec le guide Dofus pour les Noobs. Certaines quêtes demandent aussi des kamas, un métier ou l'aide d'autres joueurs."));
  return carte;
}
function alignLigne(q, fait, action, texte, suites) {
  const r = el("div", "ligne-quete"), et = el("label", "case"), t = el("span", "succes-texte"), c = document.createElement("input");
  c.type = "checkbox"; c.checked = fait; c.setAttribute("aria-label", q.nom); c.addEventListener("change", () => action(c.checked));
  t.append(el("span", "", texte), el("small", "", ["Niveau " + alignRequis(q), ...q.besoin.map(b => b.qte + " × " + alignNomObjet(b))].join(" · ")));
  et.append(c, t); r.append(et, routeBouton("bouton-solution", "Solution", () => ouvrirSolution(alignQuete(q), null, [q, ...(suites || [])].map(alignQuete))), liensDeQuete(q.id));
  return r;
}
function alignListe(p, c, niv) {
  const carte = el("article", "carte rt-fil"); carte.appendChild(el("h2", "", "Les 100 étapes"));
  for (let g = 0; g < 5; g++) {
    const siens = c.etapes.slice(g * 20, g * 20 + 20), nb = Math.max(0, Math.min(20, niv - g * 20)), ouvert = alignOuverts.has(g) ? alignOuverts.get(g) : false;
    const h = routeBouton("rt-tranche" + (ouvert ? " ouverte" : ""), "", () => { alignOuverts.set(g, !ouvert); afficherRoute(); });
    h.setAttribute("aria-expanded", String(ouvert));
    h.append(el("span", "rt-chevron", "›"), el("strong", "", "Grade " + (g + 1)), el("span", "rt-mini", "alignement " + (g * 20 + 1) + " à " + (g * 20 + 20)), el("small", "", nb + " / 20"), routeJauge(nb, 20));
    carte.appendChild(h);
    if (!ouvert) continue;
    const l = el("div", "rt-quetes");
    siens.forEach((q, i) => { const n = g * 20 + i; l.appendChild(alignLigne(q, niv > n, v => alignMettre(p, v ? n + 1 : n), (n + 1) + ". " + q.nom, c.suites.get(q.id))); });
    carte.appendChild(l);
  }
  return carte;
}
function alignOrdres(p, c, niv) {
  const carte = el("article", "carte rt-fil"), choisi = c.ordres.find(o => o[0].id === p.ordre), rang = choisi ? Math.min(5, Number(p.rangOrdre) || 0) : 0;
  carte.append(el("h2", "", "Ordre"), el("p", "note", "Un nouveau rang s'ouvre tous les 20 niveaux d'alignement."));
  const l = el("div", "al-camps");
  c.ordres.forEach(o => {
    const b = routeBouton("bouton-petit" + (o === choisi ? " actif" : ""), alignNomOrdre(o), () => { if (o !== choisi) alignNoter([p], p.nom + " : " + alignNomOrdre(o), x => { x.ordre = o[0].id; x.rangOrdre = 0; }); });
    b.setAttribute("aria-pressed", String(o === choisi)); l.appendChild(b);
  });
  carte.appendChild(l);
  if (choisi) {
    const z = el("div", "rt-quetes");
    choisi.forEach((q, i) => { const r = alignLigne(q, rang > i, v => alignNoter([p], p.nom + " : rang " + (v ? i + 1 : i) + " de l'ordre", x => { x.rangOrdre = v ? i + 1 : i; }), "Rang " + (i + 1) + " : " + alignNomRang(q)); if (niv < (i + 1) * 20) { r.classList.add("al-loin"); r.title = "Demande le niveau d'alignement " + (i + 1) * 20; } z.appendChild(r); });
    carte.appendChild(z);
  }
  return carte;
}
function alignPage() {
  const p = persoReference(), bloc = t => [el("p", "vide", t)];
  if (!p) return bloc("Ajoute d'abord un personnage dans les Paramètres.");
  if (!ency.alignement) return bloc(encyImport ? "Je télécharge les quêtes d'alignement, encore quelques secondes." : "Les quêtes d'alignement n'ont pas encore été téléchargées : elles le seront au prochain lancement de Compagnon.");
  const c = alignCamp(p.alignement), res = [];
  if (alignAnnulation) {
    const a = el("p", "note rt-annuler al-annuler", alignAnnulation.texte + ". "); a.setAttribute("role", "status");
    a.appendChild(routeBouton("as-lien", "Annuler", alignAnnuler)); res.push(a);
  }
  if (!c) return res.concat(alignChoixCamp(p));
  const niv = alignNiveau(p), g = Math.min(5, gradeAlignement(niv)), tete = el("article", "carte rt-fil al-tete"), gauche = el("div"), saisie = el("label", "montee-champ"), champ = document.createElement("input");
  gauche.append(el("h2", "", p.nom + " · " + CAMPS_ALIGNEMENT[p.alignement].ville), el("p", "note", RANGS_ALIGNEMENT[g] + " · grade " + g + " · alignement " + niv + " sur 100"));
  champ.type = "number"; champ.min = 0; champ.max = 100; champ.value = niv;
  champ.addEventListener("change", () => alignMettre(p, Math.min(100, Math.max(0, Math.floor(Number(champ.value) || 0)))));
  saisie.append(el("span", "", "Niveau d'alignement"), champ); tete.append(gauche, saisie, routeJauge(niv, 100));
  res.push(tete);
  if (niv < 100 && c.etapes.length === 100) { const deux = el("div", "al-deux"); deux.append(alignProchaine(p, c, niv), alignPreparer(p, c, niv)); res.push(deux); }
  else if (niv >= 100) res.push(el("p", "vide", "Alignement 100 atteint. Bravo !"));
  return res.concat(alignListe(p, c, niv), niv >= 20 ? alignOrdres(p, c, niv) : []);      // un ordre ne se rejoint qu'à partir de 20
}
