/* ═══ Accueil : la journée, l'objectif en cours, l'Atelier et ce qui est presque terminé ═══
   Tout vient de données déjà gérées ailleurs (04, 05, 08b, 26, 29) : l'accueil les montre et y renvoie, il ne stocke rien. */
const ACC_PRESQUE = 6, ACC_OBJETS = 5, ACC_RESSOURCES = 12;
let accMinuteur = null;
/* appelé à chaque changement (sauver, aller, almanax…) ; ne fait rien tant que l'accueil n'est pas à l'écran */
function majAccueil() {
  clearTimeout(accMinuteur);
  accMinuteur = setTimeout(afficherAccueil, 60);
}
function afficherAccueil() {
  const page = document.getElementById("accueil");
  if (!etatCharge || !page.classList.contains("visible")) return;
  if (!encyDemande) { encyDemande = true; envoyer("encyclopedie-lire"); setTimeout(() => { if (!encyLu) { encyLu = true; majAccueil(); } }, 3000); }
  const g = encyLu && referentiel && referentielQuetes && etat.groupe.length ? guideChoisir() : null;
  accSalut(); accJournee(); accAlmanax(); accObjectif(g); accAtelier(); accPresque(g); accSucces(); accJournal();
}

/* ── Depuis l'ouverture : ce qui s'est passé pendant cette séance (gardé en mémoire seulement) ── */
const journalSession = [], JOURNAL_ICONES = { ouverture: "✦", niveau: "⬆", succes: "★", quete: "✓", objectif: "◎", almanax: "✿" };
function noterJournal(genre, texte) {
  journalSession.unshift({ t: Date.now(), genre, texte });
  journalSession.length = Math.min(journalSession.length, 200);
  majAccueil();
}
function accJournal() {
  const z = document.getElementById("acc-journal");
  z.replaceChildren(...journalSession.map(x => {
    const l = el("div", "acc-journal-ligne j-" + x.genre);
    l.append(el("span", "acc-journal-ico", JOURNAL_ICONES[x.genre] || "•"), el("span", "acc-journal-texte", x.texte), el("time", "", new Date(x.t).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" })));
    return l;
  }));
  if (journalSession.length < 2) z.append(el("p", "vide", "Tes niveaux lus en fin de combat, tes succès et tes objectifs du jour s'afficheront ici."));
}
noterJournal("ouverture", "Compagnon est ouvert : bonne aventure !");
/* ── Salutation (nouvelle interface) ── */
function accSalut() {
  const z = document.getElementById("acc-salut"), p = persoReference(), h = new Date().getHours();
  z.hidden = !p;
  if (!p) return;
  const date = new Date().toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long" });
  const toolbox = boutonEncy("Ouvrir la toolbox", () => document.getElementById("btn-barre").click(), "bouton acc-toolbox", "Les petits outils à poser sur le jeu : guide, chasse au trésor, Dopeuls, moisson, salles à trous");
  z.replaceChildren(el("strong", "", (h >= 18 || h < 5 ? "Bonsoir, " : "Bonjour, ") + p.nom), el("span", "", date + " · niveau " + (p.niveau || "?")), toolbox);
  document.querySelector("#acc-objectif-carte h2").textContent = document.body.classList.contains("refonte") ? "À faire" : "Objectif en cours";
}
const optRefonte = document.getElementById("opt-refonte");
optRefonte.checked = document.body.classList.contains("refonte");
optRefonte.addEventListener("change", () => { document.body.classList.toggle("refonte", optRefonte.checked); placerOutils(); majAccueil(); localStorage.setItem("compagnon-refonte", optRefonte.checked ? "1" : "0"); });
/* Nouvelle interface : la rangée d'outils de l'accueil passe dans le menu latéral (au-dessus de « Tu joues avec ») ; ancienne : elle revient sur l'accueil. */
function placerOutils() {
  const nav = document.querySelector(".acc-outils"); if (!nav) return;
  if (document.body.classList.contains("refonte")) document.querySelector(".bandeau").insertBefore(nav, document.getElementById("perso-actif"));
  else document.getElementById("accueil").insertBefore(nav, document.querySelector("#accueil .acc-blocs"));
}
placerOutils();

/* ── Ma journée ── */
function accOffrande(titre, date) {
  const b = el("div", "acc-offrande"), donnees = etat.almanax.cache[date], info = donnees ? lireAlmanax(donnees) : null;
  const t = el("div", "acc-texte");
  t.append(el("small", "", titre), el("strong", "", info && info.nom ? info.quantite + " × " + info.nom : "Indisponible pour le moment"));
  if (info && info.bonus) { const p = el("p", "acc-bonus", info.bonus); p.title = info.bonus; t.appendChild(p); }
  b.append(info && info.nom ? iconeAlmanax(info) : el("div", "icone"), t);
  return b;
}
/* Carte « Almanax du jour » (nouvelle interface, au-dessus de « À faire ») : l'offrande du jour seulement */
function accAlmanax() {
  const zone = document.getElementById("acc-almanax"), jour = dateAlmanax(0);
  if (!zone) return;
  const depose = el("label", "case" + (etat.almanax.fait === jour ? " fait" : "")), coche = document.createElement("input");
  coche.type = "checkbox"; coche.checked = etat.almanax.fait === jour;
  coche.addEventListener("change", () => {
    etat.almanax.fait = coche.checked ? jour : "";
    if (coche.checked) noterJournal("almanax", "Offrande de l'Almanax déposée");
    document.getElementById("alm-fait").checked = coche.checked;
    sauver();
  });
  depose.append(coche, el("span", "", "Offrande déposée"));
  const offrande = accOffrande("", jour);
  offrande.querySelector("small").remove();
  offrande.appendChild(depose);
  zone.replaceChildren(offrande);
}
function accJournee() {
  const zone = document.getElementById("acc-journee"), jour = dateAlmanax(0);
  const depose = el("label", "case" + (etat.almanax.fait === jour ? " fait" : "")), coche = document.createElement("input");
  coche.type = "checkbox"; coche.checked = etat.almanax.fait === jour;
  coche.addEventListener("change", () => {
    etat.almanax.fait = coche.checked ? jour : "";
    if (coche.checked) noterJournal("almanax", "Offrande de l'Almanax déposée");
    document.getElementById("alm-fait").checked = coche.checked;
    sauver();
  });
  depose.append(coche, el("span", "", "Offrande déposée"));
  const sorties = [accOffrande("Almanax du jour", jour), depose, accOffrande("Demain, à préparer", dateAlmanax(1))], listes = el("div", "acc-journee-listes");
  [["quotidien", "Aujourd'hui"], ["hebdo", "Cette semaine"]].forEach(([type, titre]) => {
    const liste = etat.objectifs.filter(o => o.type === type), bloc = el("div", "acc-liste"), tete = el("div", "acc-liste-tete");
    tete.append(el("strong", "", titre), el("span", "note", liste.length ? liste.filter(o => o.fait).length + " / " + liste.length : ""));
    bloc.appendChild(tete);
    if (!liste.length) bloc.appendChild(el("p", "note", "Aucun objectif."));
    liste.forEach(o => {
      const l = el("label", "case" + (o.fait ? " fait" : "")), c = document.createElement("input");
      c.type = "checkbox"; c.checked = !!o.fait;
      c.addEventListener("change", () => { o.fait = c.checked; if (o.fait) journalObjectif(o); o.faitLe = o.fait ? new Date().toISOString() : ""; afficherListe(type); sauver(); });
      const m = o.travel ? o.travel.split(",").map(Number) : null, d = m ? { x: m[0], y: m[1] } : departObjectif(o);
      l.append(c, el("span", "", o.texte));
      if (d) l.appendChild(boutonCoord(d.x, d.y));
      bloc.appendChild(l);
    });
    listes.appendChild(bloc);
  });
  sorties.push(listes);
  zone.replaceChildren(...sorties);
}

/* ── Objectif en cours (celui de l'Assistant) ── */
function accObjectif(g) {
  const zone = document.getElementById("acc-objectif");
  if (!g) {
    zone.replaceChildren(el("p", "vide", !etat.groupe.length ? "Ajoute tes personnages dans les Paramètres pour recevoir un objectif." : !referentiel || !referentielQuetes ? majAutoEnCours ? "Je prépare les données du jeu, encore une minute." : "Importe les donjons et les quêtes dans les Paramètres." : "Un instant…"));
    return;
  }
  const o = g.objectif, e = g.etape, sorties = [];
  if (!o || !e) sorties.push(el("p", "vide", "Plus rien à ta portée pour l'instant : bravo !"));
  else {
    const tete = el("button", "acc-obj-tete"), t = el("div", "acc-texte"), j = el("div", "jauge"), r = document.createElement("span");
    tete.type = "button"; tete.title = "Voir la fiche"; tete.addEventListener("click", () => ouvrirFicheObjectif(o));
    r.style.width = (100 * o.fait / o.total) + "%"; j.appendChild(r);
    const ligne = el("div", "as-jauge"); ligne.append(j, el("span", "", o.fait + " / " + o.total));
    t.append(el("small", "", [GUIDE_GENRES[o.genre], guideTexteNiveau(o), o.regions[0] || ""].filter(Boolean).join(" · ")), el("strong", "", o.nom), ligne);
    tete.append(iconeObjectif(o, "moyenne"), t);
    const etape = el("div", "acc-etape");
    etape.append(el("small", "", "Prochaine étape"), el("strong", "", e.titre));
    if (e.texte) { const p = el("p"); texteGras(p, e.texte); p.title = e.texte.split("**").join(""); etape.appendChild(p); }
    if (e.lieu || e.coords) { const p = el("div", "acc-lieu", e.lieu || ""); if (e.coords) p.append(" ", boutonCoord(e.coords[0], e.coords[1])); etape.appendChild(p); }
    sorties.push(tete, etape);
    const b = el("div", "acc-boutons");
    b.append(boutonEncy("✓ C'est fait", guideValider, "bouton-petit", "Valider : " + e.titre), boutonEncy("Afficher sur le jeu ⧉", ouvrirGuide, "bouton-petit", "Petite fenêtre à garder au-dessus du jeu"));
    if (e.quete) b.append(liensDeQuete(e.quete.id));          // guides de la quête : Dofus pour les Noobs et DofusDB
    sorties.push(b);
  }
  if (g.niveauFini) sorties.push(boutonEncy("Ton niveau est-il à jour ?", () => aller("conseiller"), "as-lien", "Presque tout est fait autour du niveau " + niveauReference()));
  if (guidePeutAnnuler()) sorties.push(boutonEncy("Annuler « " + guideAnnulation.texte + " »", guideAnnuler, "as-lien", "Revenir sur la dernière validation"));
  zone.replaceChildren(...sorties);
}

/* ── Atelier ── */
function accAtelier() {
  const zone = document.getElementById("acc-atelier"), m = metiersEtat(), bib = bibliothequeRecettes;
  if (!m.liste.length) {
    const l = el("div", "acc-boutons"); l.append(el("p", "vide", "Rien à fabriquer pour l'instant."), boutonEncy("Choisir un objet", () => aller("metiers")));
    zone.replaceChildren(l);
    return;
  }
  const plus = n => el("span", "acc-plus", "+ " + n);
  const faire = el("div", "mt-grille"), p = metiersPlan();
  m.liste.slice(0, ACC_OBJETS).forEach(c => {
    const r = bib.recettes[c.id], ob = bib.objets[c.id];
    faire.appendChild(tuile(r ? r.nom : "Objet " + c.id, (ob && ob.img) || (r && r.img), "× " + c.qte, { moyen: true, sansCopie: true, info: "ouvrir l'Atelier", clic: () => { metiersSelCible = c.id; aller("metiers"); afficherMetiers(); } }));
  });
  if (m.liste.length > ACC_OBJETS) faire.appendChild(plus(m.liste.length - ACC_OBJETS));
  const sorties = [el("small", "acc-etiquette", "À fabriquer"), faire];
  if (p.feuilles.length) {
    const manque = p.feuilles.filter(f => f.reste > 0).sort((a, b) => b.reste - a.reste), prets = p.feuilles.length - manque.length;
    const j = el("div", "jauge"), r = document.createElement("span"); r.style.width = (100 * prets / p.feuilles.length) + "%"; j.appendChild(r);
    const ligne = el("div", "as-jauge"); ligne.append(j, el("span", "", prets + " / " + p.feuilles.length + " prêtes"));
    sorties.push(el("small", "acc-etiquette", manque.length ? "Ressources qui manquent" : "Toutes les ressources sont prêtes"), ligne);
    if (manque.length) {
      const l = el("div", "mt-grille");
      manque.slice(0, ACC_RESSOURCES).forEach(f => { const ob = bib.objets[f.id] || {}; l.appendChild(tuile(ob.nom || "Objet " + f.id, ob.img, nbEncy(f.reste), { moyen: true })); });
      if (manque.length > ACC_RESSOURCES) l.appendChild(plus(manque.length - ACC_RESSOURCES));
      sorties.push(l);
    }
  }
  zone.replaceChildren(...sorties);
}

/* ── Presque terminés : commencés, une ou deux choses à faire, à la portée du personnage ── */
function accPresque(g) {
  const zone = document.getElementById("acc-presque"), carte = document.getElementById("acc-presque-carte");
  const faire = document.getElementById("acc-faire-presque");
  carte.hidden = !g; faire.replaceChildren();
  if (!g) return;
  const l = g.tous.filter(o => o.fait > 0 && o.total - o.fait <= 2 && !o.suite && !(g.objectif && o.cle === g.objectif.cle))
    .sort((a, b) => (a.total - a.fait) - (b.total - b.fait) || b.fait / b.total - a.fait / a.total).slice(0, ACC_PRESQUE);
  if (!l.length) { zone.replaceChildren(el("p", "vide", "Rien à une ou deux étapes de la fin pour l'instant.")); return; }
  const lignes = () => l.map(o => {
    const c = el("div", "acc-presque"), voir = el("button", "acc-presque-voir"), t = el("div", "acc-texte"), reste = o.total - o.fait, noms = [...new Set(o.etapes().map(e => e.groupe || e.titre))].slice(0, reste).join(", ");
    voir.type = "button"; voir.title = "Voir la fiche"; voir.addEventListener("click", () => ouvrirFicheObjectif(o));
    const d = el("span", "acc-reste", "Reste " + reste + " : " + noms); d.title = noms;
    t.append(el("small", "", GUIDE_GENRES[o.genre] + " · " + o.fait + " / " + o.total), el("strong", "", o.nom), d);
    voir.append(iconeObjectif(o, "petite"), t);
    c.append(voir, boutonEncy("Faire", () => guideFaire(o.cle), "bouton-petit", "En faire l'objectif de l'Assistant"));
    return c;
  });
  zone.replaceChildren(...lignes());
  faire.replaceChildren(el("small", "acc-etiquette", "Presque terminés"), ...lignes().slice(0, 4));
}
const journalObjectif = o => noterJournal("objectif", (o.type === "quotidien" ? "Objectif du jour" : o.type === "hebdo" ? "Objectif de la semaine" : "Objectif") + " : " + o.texte);

/* ── Total des succès ── */
function accSucces() {
  const carte = document.getElementById("acc-succes-carte");
  carte.hidden = !ency;
  if (!ency) return;
  const tous = [...encyRenvois().succes.values()].filter(s => !succesAPart(s)), faits = tous.filter(s => succesFait(s)), points = faits.reduce((n, s) => n + (s.points || 0), 0);
  document.getElementById("acc-succes-barre").style.width = (tous.length ? 100 * faits.length / tous.length : 0) + "%";
  document.getElementById("acc-succes-valeur").textContent = nbEncy(faits.length) + " sur " + nbEncy(tous.length) + " · " + nbEncy(points) + " points";
}
