/* ═══ Assistant : « Mes conseils » ═══
   Un but par personnage, l'objectif qui le sert le mieux avec ses raisons, et ce qui passe juste derrière. Aucune durée n'est affichée : les temps du moteur ne servent qu'à comparer (demande de l'utilisateur).
   Le choix vient de 65-assistant-note.js et assistant-moteur.js ; étapes, cases, validation et petite fenêtre restent ceux de 08b-guide.js. */
const CONSEIL_BUTS = [["equilibre", "Un peu de tout"], ["dofus", "Un Dofus"], ["niveau", "Monter de niveau"], ["succes", "Points de succès"], ["histoire", "L'histoire"]];
const CONSEIL_REFUS = [["genre", "Pas ce type de contenu"], ["long", "Trop long"], ["dur", "Trop difficile"], ["", "Juste pas aujourd'hui"]];
let conseilQuestion = null, conseilPlusOuvert = false;           // question posée après « Autre chose » : { perso, cle, nom }
const conseilBut = () => guideEtat().buts[guidePerso()] || { but: "equilibre", vise: 0 };
const conseilRefus = () => { const r = guideEtat().refus, id = guidePerso(); return r[id] || (r[id] = []); };
/* Remplace guideChoisir hors du mode « Par zone » (même forme de résultat, plus « conseil ») */
function conseilChoisir() {
  const c = guideEtat(), id = guidePerso(), envie = c.envie || "", b = conseilBut(), r = noteConseils(b.but, b.vise);
  const tri = r.classement.filter(x => !envie || x.o.genre === envie);
  let choix = tri.find(x => x.o.cle === c.objectifs[id]) || null;
  if (!choix && tri.length) {
    choix = tri[0];
    c.objectifs[id] = choix.o.cle; sauver();
  }
  const conseil = { r, tri, choix }, tous = r.liste.map(x => x.o), niveauFini = guideNiveauFini(tous);
  if (!choix) return { objectif: null, tous, liste: [], niveauFini, conseil };
  const o = choix.o.o;
  o.atelier = guideAtelier(o, guideBesoins()); o.lieu = conseilLieu(choix.o);
  if (guideCle !== id + o.cle) { guideCle = id + o.cle; guideVue = 0; }
  const etapes = o.etapes();
  guideVue = Math.max(0, Math.min(guideVue, etapes.length - 1));
  return { objectif: o, etapes, etape: etapes[guideVue] || null, tous, liste: tri.map(x => x.o.o), niveauFini, conseil };
}
const conseilLieu = x => (x.lieu && szNom(x.lieu.sz)) || x.o.regions[0] || "";

/* ── Actions ── */
function conseilChanger(but, vise) {
  const id = guidePerso();
  guideEtat().buts[id] = { but, vise: vise || 0 };
  delete guideEtat().objectifs[id]; conseilQuestion = null;
  sauver(); afficherConseiller();
}
function conseilTaille(n) {
  const c = guideEtat(), id = guidePerso();
  c.taille = n;
  if (c.force[id] !== c.objectifs[id]) delete c.objectifs[id];
  sauver(); afficherConseiller();
}
function conseilPasser() {
  const c = guideEtat(), id = guidePerso(), g = conseilChoisir(), x = g.conseil.choix;
  if (!x) return;
  c.refus[id] = conseilRefus().filter(y => y.cle !== x.o.cle).concat({ cle: x.o.cle, genre: x.o.genre, niveau: x.o.niveau, minutes: Math.round(x.o.minutes), t: Date.now(), r: "" }).slice(-40);
  conseilQuestion = { perso: id, cle: x.o.cle, nom: x.o.nom };
  delete c.objectifs[id]; delete c.force[id];
  sauver(); afficherConseiller();
}
function conseilRepondre(raison) {
  const y = conseilQuestion && conseilRefus().find(z => z.cle === conseilQuestion.cle);
  conseilQuestion = null;
  if (y && raison) { y.r = raison; delete guideEtat().objectifs[guidePerso()]; }      // la raison peut écarter aussi l'objectif qui vient d'être proposé
  sauver(); afficherConseiller();
}
/* la raison est oubliée ; l'objectif refusé aujourd'hui reste pour demain */
function conseilOublier(vise) { conseilRefus().forEach(y => { if (vise(y)) y.r = ""; }); sauver(); afficherConseiller(); }
function conseilMode(mode) {
  if ((etat.conseiller.mode || "conseil") === mode) return;
  etat.conseiller.mode = mode; delete guideEtat().objectifs[guidePerso()];
  sauver(); afficherConseiller();
}

/* ── Page ── */
function conseilOnglets() {
  const z = el("div", "as-onglets");
  if (!szPossible()) return z;
  [["conseil", "Mes conseils"], ["zone", "Par zone"]].forEach(([m, nom]) => {
    const b = boutonEncy(nom, () => conseilMode(m), "as-onglet", m === "zone" ? "Vider une zone ou une sous-zone, du plus facile au plus dur" : "Ce qui sert le mieux ton but");
    b.setAttribute("aria-pressed", String((szMode() ? "zone" : "conseil") === m)); z.append(b);
  });
  return z;
}
function conseilPuces(liste, actif, action, nom) {
  const z = el("div", "as-puces"); z.setAttribute("role", "group"); z.setAttribute("aria-label", nom);
  liste.forEach(([v, t]) => { const b = boutonEncy(t, () => action(v), "as-puce"); b.setAttribute("aria-pressed", String(v === actif)); z.append(b); });
  return z;
}
/* Dofus visé : choix, avancement, et ce qui bloque */
function conseilDofus(g) {
  const { r } = g.conseil, d = r.dofus.find(x => x.id === r.c.vise), z = el("div", "as-dofus");
  if (!d) { z.append(el("p", "note", "Tous les Dofus connus de Compagnon sont obtenus : bravo !")); return z; }
  const s = el("select", "as-envie"), haut = el("div", "as-dofus-tete"), img = document.createElement("img"), ch = noteChemin(d), l = [];
  s.setAttribute("aria-label", "Dofus visé");
  r.dofus.slice().sort((a, b) => a.reste - b.reste).forEach(x => s.append(new Option(x.nom + " (" + (x.noeuds > 1 ? "reste " + x.noeuds + " étapes" : "dernière étape") + ")", x.id)));
  s.value = d.id; s.addEventListener("change", () => conseilChanger("dofus", Number(s.value)));
  img.alt = ""; img.className = "as-dofus-img"; if (d.img) { chargerImage(img, d.img, () => img.remove()); haut.append(img); }
  haut.append(s);
  if (ch.pret.length) l.push(ch.pret.length + " faisable" + (ch.pret.length > 1 ? "s" : "") + " maintenant");
  if (ch.niveau.length) l.push(ch.niveau.length + " à partir du niveau " + ch.niveauMin);
  if (ch.avant.length) l.push(ch.avant.length + " après d'autres quêtes");
  if (ch.condition.length) l.push(ch.condition.length + " avec une condition à remplir (" + [...new Set(ch.condition.flatMap(x => x.manque))].slice(0, 2).join(", ") + ")");
  z.append(haut, el("p", "note", l.length ? "Quêtes restantes : " + l.join(", ") + "." : "Il ne reste que des succès ou des objets à obtenir."));
  if (g.conseil.choix && !g.conseil.tri.some(x => x.o.dofus.some(y => y.id === d.id))) z.append(el("p", "as-alerte", "Rien n'est faisable maintenant pour ce Dofus" + (ch.niveauMin && !ch.pret.length ? " : il faut d'abord atteindre le niveau " + ch.niveauMin : "") + ". En attendant, je te propose ce qui t'aide le plus par ailleurs."));
  z.append(boutonEncy("Voir toutes ses étapes", () => { etat.route.filtre = String(d.id); sauver(); aller("quetes"); }, "as-lien", "Ouvre la feuille de route de ce Dofus"));
  return z;
}
/* à combien on joue : amis compris, le nombre peut dépasser ses propres personnages */
function conseilEquipe() {
  const z = el("div", "as-equipe"), n = guideEtat().taille || 0, moi = persoReference(), partage = etat.groupe.filter(p => p.id !== moi.id && recoitValidation(moi, p)).length;
  guideEtat().taille = 0; const auto = noteTaille(); guideEtat().taille = n;
  z.append(el("h3", "", "À combien jouez-vous ?"), conseilPuces([[0, "Auto (" + auto + ")"], ...[1, 2, 3, 4, 5, 6, 7, 8].map(x => [x, x === 1 ? "Solo" : String(x)])], n, conseilTaille, "Taille du groupe"));
  if (n && partage + 1 > n) {
    const p = el("p", "note", "Ce que tu valides va encore à " + partage + " autre" + (partage > 1 ? "s" : "") + " personnage" + (partage > 1 ? "s" : "") + ". ");
    p.append(boutonEncy("Choisir qui joue", ouvrirPresents, "as-lien")); z.append(p);
  }
  return z;
}
/* ce que l'Assistant a retenu des refus, chaque ligne s'enlève */
function conseilMemoire() {
  const l = AssistantMoteur.refusActifs(conseilRefus(), Date.now()).filter(x => x.r), z = el("div", "as-memoire"), vus = new Set();
  l.slice().reverse().forEach(x => {
    const t = x.r === "genre" ? "moins de : " + (GUIDE_GENRES[x.genre] || "").toLowerCase() : x.r === "long" ? "moins de contenus longs" : "plus facile (" + (GUIDE_GENRES[x.genre] || "").toLowerCase() + ")";
    if (vus.has(t)) return;
    vus.add(t);
    z.append(boutonEncy(t + " ✕", () => conseilOublier(y => y.r === x.r && (x.r === "long" || y.genre === x.genre)), "sz-puce", "Ne plus en tenir compte"));
  });
  if (z.children.length) z.prepend(el("span", "note", "J'en tiens compte :"));
  return z;
}
function conseilLigne(x, note, titreNote) {
  const li = el("li", "sz-ligne"), t = el("div", "sz-ligne-texte"), d = el("div", "sz-ligne-droite"), p = el("span", "sz-pastille", note);
  if (titreNote) p.title = titreNote;
  t.append(el("strong", "", x.o.nom), el("small", "", [GUIDE_GENRES[x.o.genre], guideTexteNiveau(x.o.o), conseilLieu(x.o)].filter(Boolean).join(" · ")));
  t.title = x.o.nom;
  d.append(p, boutonEncy("Faire", () => guidePrendre(x.o.cle), "bouton-petit sz-faire", "En faire l'objectif en cours"));
  li.append(iconeObjectif(x.o.o, "petite"), t, d);
  return li;
}
function conseilColonne(g) {
  const { r, tri, choix } = g.conseil, z = el("section", "sz-bandeau as-conseil"), but = el("section", "as-but"), memoire = conseilMemoire(), nom = (persoReference() || {}).nom;
  but.append(el("h3", "", "Le but de " + (nom || "ce personnage")), conseilPuces(CONSEIL_BUTS, r.c.but, v => conseilChanger(v, 0), "But"));
  if (r.c.but === "dofus") but.append(conseilDofus(g));
  if (memoire.children.length) but.append(memoire);
  z.append(conseilOnglets(), but, conseilEquipe());
  const passes = new Set(conseilRefus().filter(x => AssistantMoteur.memeJour(x.t, Date.now())).map(x => x.cle)), suite = tri.filter(x => x !== choix && !passes.has(x.o.cle)).slice(0, 12);
  if (choix && suite.length) {
    const s = el("section", "as-derriere"), ul = el("ul", "sz-lignes"), montrer = l => l.forEach(x => ul.append(conseilLigne(x, x.note > choix.note ? "aussi intéressant" : AssistantMoteur.ecart(choix, x), AssistantMoteur.raisons(x, r.c).join(", "))));
    montrer(suite.slice(0, conseilPlusOuvert ? 12 : 3));
    s.append(el("h3", "", "Juste derrière"), ul);
    if (suite.length > 3) s.append(boutonEncy(conseilPlusOuvert ? "En montrer moins" : "En voir plus", () => { conseilPlusOuvert = !conseilPlusOuvert; afficherConseiller(); }, "as-lien"));
    z.append(s);
  }
  return z;
}
/* sous le titre de l'objectif : les raisons qui ont pesé */
function conseilPourquoi(g) {
  const { choix, r } = g.conseil, l = AssistantMoteur.raisons(choix, r.c).slice(0, 5), z = el("section", "as-pourquoi"), ul = el("ul", "");
  const force = guideEtat().force[guidePerso()] === choix.o.cle;
  if (force) l.unshift("c'est toi qui l'as choisi");
  if (choix.o.niveau > r.c.niveau) l.push("attention, il est au-dessus de ton niveau : fais-toi aider");
  if (!l.length) return null;
  l.forEach(t => ul.append(el("li", "", t[0].toUpperCase() + t.slice(1))));
  z.append(el("h3", "", "Pourquoi celui-là"), ul);
  return z;
}
function conseilQuestionBloc() {
  if (!conseilQuestion || conseilQuestion.perso !== guidePerso()) return null;
  const z = el("section", "as-question"), l = el("div", "as-puces");
  CONSEIL_REFUS.forEach(([v, t]) => l.append(boutonEncy(t, () => conseilRepondre(v), "as-puce")));
  z.append(el("p", "", "« " + conseilQuestion.nom + " » attendra demain. Une raison particulière ?"), l);
  return z;
}
function conseilVide(g) {
  const z = el("section", "sz-suite"), envie = guideEtat().envie;
  z.append(el("h3", "", envie ? "Plus rien de ce type à ta portée" : "Plus rien à ta portée pour l'instant"), el("p", "note", envie ? "Choisis un autre type de contenu en bas de la page." : "Bravo ! Reviens quand tu auras pris des niveaux."));
  if (g.niveauFini) z.append(blocNiveau());
  return z;
}
function conseilParole(g) {
  const o = g.objectif, graine = [...(o.cle + new Date().toDateString())].reduce((n, c) => (n * 31 + c.charCodeAt(0)) >>> 0, 7), debut = PAROLES_DEBUT[o.genre] || PAROLES_DEBUT.quete;
  if (o.genre === "parler") return guideParole(o);
  return debut[graine % debut.length] + " " + PAROLES_FIN[(graine >>> 3) % PAROLES_FIN.length];
}
/* une ligne pour la petite fenêtre : la première raison */
function conseilDonneesGuide(g) {
  const { choix, r } = g.conseil;
  return { pourquoi: choix ? AssistantMoteur.raisons(choix, r.c)[0] || "" : "" };
}
