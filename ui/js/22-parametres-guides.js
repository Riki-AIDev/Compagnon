/* ═══ Paramètres guidés : fenêtre de l'Assistant d'Otomaï avec le menu des étapes à gauche ═══
   Elle sert de présentation au premier démarrage et de page de paramètres ensuite. Les cartes de la page
   « parametres » (groupe, données, almanax…) y sont déplacées à l'affichage puis rangées à la fermeture : leurs boutons et leurs
   identifiants restent donc ceux de toujours. */
const presentation = { guide: false, ouverte: false, reduite: false, etape: 0, demarree: false, deplaces: [] };
const presentationActive = () => presentation.ouverte || presentation.reduite;
const SECTIONS_PARAM = [
  { id: "sync", titre: "Synchronisation", cartes: ["param-donnees"] },
  { id: "apparence", titre: "Apparence", cartes: ["param-apparence"] },
  { id: "groupe", titre: "Mon groupe", cartes: ["param-groupe"] },
  { id: "avance", titre: "Avancé", cartes: ["param-fenetre", "param-notifs", "param-assistant"] }
];
const ETAPES_GUIDE = ["sync", "apparence", "groupe"];      // le guide de premier démarrage : 3 étapes seulement
const indexSection = id => Math.max(0, SECTIONS_PARAM.findIndex(s => s.id === id));

function lancerPresentationSiBesoin() {
  if (etat.presentationFaite || presentation.demarree) return;
  presentation.demarree = true;
  propositionImagesFaite = true;                 // au premier démarrage, c'est la fenêtre qui propose les images
  setTimeout(() => ouvrirPresentation(0, true), 900);
}
function rendreCartesParametres() {              // les cartes retournent dans la page cachée
  const page = document.getElementById("parametres");
  presentation.deplaces.forEach(c => page.appendChild(c));
  presentation.deplaces = [];
}
function ouvrirPresentation(etape, guide) {
  presentation.guide = !!guide;
  presentation.etape = Math.max(0, Math.min((guide ? ETAPES_GUIDE.length : SECTIONS_PARAM.length) - 1, etape || 0));
  presentation.ouverte = true; presentation.reduite = false; presentation.demarree = true;
  afficherPresentation();
}
function ouvrirParametres(idSection) { ouvrirPresentation(idSection ? indexSection(idSection) : 0); }
function fermerPresentation() {                  // ferme la fenêtre (et considère la présentation comme vue)
  rendreCartesParametres();
  presentation.ouverte = false; presentation.reduite = false;
  if (!etat.presentationFaite) { etat.presentationFaite = true; sauver(); }
  const fond = document.getElementById("presentation"); if (fond) fond.remove();
  const reprise = document.getElementById("presentation-reprise"); if (reprise) reprise.remove();
}
document.addEventListener("keydown", ev => { if (ev.key === "Escape" && presentation.ouverte) fermerPresentation(); });
function nomAventurier() {
  const ref = persoReference();
  return ref && ref.nom && !/^Personnage \d+$/.test(ref.nom) ? ref.nom : "aventurier";
}
const nom_ = () => nomAventurier();

/* Contenu de chaque étape : « voix » et « texte » vont dans la bulle de l'Assistant, « controles » dans la zone de droite */
function contenuSection(id, guide) {
  const p = t => el("p", "pres-texte", t);
  const liste = items => { const ul = el("ul", "pres-liste"); items.forEach(t => ul.appendChild(el("li", "", t))); return ul; };
  const bouton = (t, f, primaire) => { const b = el("button", primaire ? "bouton" : "bouton-petit", t); b.type = "button"; b.addEventListener("click", f); return b; };
  const barre = (...bs) => { const d = el("div", "barre-groupe"); bs.forEach(b => d.appendChild(b)); return d; };
  if (id === "sync") {
    const nbDonjons = referentiel ? referentiel.donjons.length : 0;
    const bq = referentielQuetes ? bilanQuetes() : null;
    const ok = !!(referentiel && referentielQuetes);
    const etatSync = el("p", "pres-etat " + (ok ? "ok" : "ko"), ok
      ? "Données du jeu synchronisées : " + nbDonjons + " donjons, " + bq.nbSucces + " succès de quêtes, " + bq.nbQuetes + " quêtes."
      : "La synchronisation n'a pas pu se terminer (connexion ?). Elle sera retentée au prochain lancement, ou tout de suite avec le bouton ci-dessous.");
    const n = referentielQuetes ? adressesImagesMonstres().length : 0;
    const deja = etat.imagesVersion && donneesAJour(etat.imagesVersion);
    const etatImg = el("p", "pres-etat " + (deja ? "ok" : ""), deja ? "Les images de monstres sont déjà téléchargées." : "À télécharger : les icônes des challenges" + (n ? " et environ " + n + " images de monstres." : " et les images de monstres."));
    const tout = bouton(deja ? "Tout retélécharger (challenges et monstres)" : "Télécharger les images manquantes", () => {
      chaineImages = true; lancerIcones(); etatImg.textContent = "Téléchargement lancé : il continue en arrière-plan (suivi en haut à droite).";
      tout.disabled = true;
    }, !deja);
    const resync = bouton("Resynchroniser les données du jeu", () => { fermerPresentation(); quetesApresDonjons = true; recettesApres = true; lancerImportDonjons(); }, !ok);
    if (!guide) { rafraichirVerification(); return { voix: "", texte: [], controles: [], apres: [carteImages()] }; }
    return {
      voix: "Bienvenue, " + nom_() + " ! Je suis l'assistant du maître Otomaï. Je prépare ton carnet en trois étapes rapides.",
      texte: [p("D'abord les données du jeu, qui se synchronisent seules, et les images."), etatSync, etatImg],
      controles: [barre(resync, tout)]
    };
  }
  if (!guide) return { voix: "", texte: [], controles: [], apres: id === "avance" ? [carteSauvegardes()] : [] };
  if (id === "apparence") return { voix: "Commençons par l'ambiance, " + nom_() + ". Quelle couleur préfères-tu pour ton carnet ?", texte: [p("Un clic sur un thème l'applique tout de suite. Tu pourras en changer à tout moment.")], controles: [] };
  if (id === "groupe") return {
    voix: "Dernière étape : ton groupe, " + nom_() + ". Il me sert à te conseiller des donjons à ta mesure.",
    texte: [p("Renseigne tes personnages, ou laisse une capture d'écran de fin de combat les remplir. La couronne marque le personnage de référence.")],
    controles: []
  };
  return { voix: "Voilà, " + nom_() + ". Ici, le comportement de la fenêtre, les notifications, puis les actions les plus définitives à manier avec précaution.", texte: [p("Compagnon peut se lancer avec Windows et rester près de l'horloge. Effacer tes données remet ton avancement à zéro.")], controles: [] };
}

function afficherPresentation() {
  let fond = document.getElementById("presentation");
  if (!fond) {
    fond = el("div", "presentation");
    fond.id = "presentation";
    fond.setAttribute("role", "dialog"); fond.setAttribute("aria-modal", "true"); fond.setAttribute("aria-label", "Paramètres");
    fond.addEventListener("mousedown", ev => { if (ev.target === fond && etat.presentationFaite) fermerPresentation(); });
    document.body.appendChild(fond);
  }
  const reprise = document.getElementById("presentation-reprise"); if (reprise) reprise.remove();
  rendreCartesParametres();                       // les cartes de l'étape précédente repartent dans la page
  const guide = presentation.guide, n = presentation.etape;
  const section = guide ? SECTIONS_PARAM[indexSection(ETAPES_GUIDE[n])] : SECTIONS_PARAM[n];
  const c = contenuSection(section.id, guide);
  const carte = el("div", "pg-fenetre" + (guide ? " pg-guide" : ""));
  const droite = el("div", "pg-droite");

  if (guide) {
    // guide de premier démarrage : bulle de l'Assistant + trois étapes
    const pts = el("div", "pg-points"); pts.setAttribute("aria-label", "Étape " + (n + 1) + " sur " + ETAPES_GUIDE.length);
    ETAPES_GUIDE.forEach((_, i) => pts.appendChild(el("span", "pg-point" + (i === n ? " actif" : (i < n ? " fait" : "")))));
    const ligne = el("div", "assistant-ligne pg-ligne");
    const photo = el("div", "assistant-photo");
    const img = document.createElement("img"); img.src = "img/assistant.png"; img.alt = "L'Assistant d'Otomaï";
    img.addEventListener("error", () => { if (img.isConnected) img.replaceWith(avatarAssistantParDefaut()); });
    photo.appendChild(img);
    const bulle = el("div", "assistant-bulle");
    bulle.append(el("div", "assistant-nom", "Assistant d'Otomaï · étape " + (n + 1) + " sur " + ETAPES_GUIDE.length), el("div", "assistant-texte", c.voix));
    c.texte.forEach(x => bulle.appendChild(x));
    ligne.append(photo, bulle);
    droite.append(pts, ligne);
  } else {
    // paramètres : menu horizontal, sans l'Assistant
    const menu = el("nav", "pg-menu"); menu.setAttribute("aria-label", "Sections des paramètres");
    menu.appendChild(el("div", "pg-menu-titre", "Paramètres"));
    SECTIONS_PARAM.forEach((s, i) => {
      const b = el("button", "pg-menu-item" + (i === n ? " actif" : ""));
      b.type = "button";
      b.append(el("span", "pg-num", String(i + 1)), el("span", "pg-libelle", s.titre));
      if (i === n) b.setAttribute("aria-current", "page");
      b.addEventListener("click", () => { presentation.etape = i; afficherPresentation(); });
      menu.appendChild(b);
    });
    carte.appendChild(menu);
  }

  const zone = el("div", "pg-contenu");
  c.controles.forEach(x => zone.appendChild(x));
  section.cartes.forEach(id => {
    if (guide && id === "param-donnees") return;
    const art = document.getElementById(id); if (art) { zone.appendChild(art); presentation.deplaces.push(art); }
  });

  (c.apres || []).forEach(x => zone.appendChild(x));       // blocs ajoutés après les cartes de la section

  const pied = el("div", "pg-pied");
  const nav = el("div", "pres-nav");
  if (guide) {
    const fermer = el("button", "bouton-petit", "Passer le guide");
    fermer.type = "button"; fermer.addEventListener("click", fermerPresentation);
    if (n > 0) { const pr = el("button", "bouton-petit", "‹ Précédent"); pr.type = "button"; pr.addEventListener("click", () => { presentation.etape--; afficherPresentation(); }); nav.appendChild(pr); }
    const dernier = n === ETAPES_GUIDE.length - 1;
    const suiv = el("button", "bouton", dernier ? "Terminer" : "Suivant ›"); suiv.type = "button";
    suiv.addEventListener("click", () => { if (dernier) fermerPresentation(); else { presentation.etape++; afficherPresentation(); } });
    nav.appendChild(suiv);
    pied.append(fermer, nav);
  } else {
    const fermer = el("button", "bouton", "Fermer"); fermer.type = "button"; fermer.addEventListener("click", fermerPresentation);
    pied.style.justifyContent = "flex-end"; pied.appendChild(fermer);
  }
  droite.append(zone, pied);
  carte.appendChild(droite);
  fond.replaceChildren(carte);
}
