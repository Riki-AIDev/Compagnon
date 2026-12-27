/* ═══ Toutes les images sur le PC (au choix de l'utilisateur) ═══
   etat.imagesMode : "ligne" (lues sur DofusDB, rien n'est gardé), "fil" (gardées au premier affichage, par défaut), "tout" (toutes demandées d'avance).
   « Tout » : ce que Compagnon sait afficher, sauf les cartes des solutions de quêtes, par petits lots, en fond ; une image à l'écran passe devant, et la suite reprend au prochain lancement.
   etat.imagesTout : "" (autres modes), "encours", ou la version pour laquelle tout a été téléchargé. */
const IMG_LOT = 200;
const adressesUniques = l => [...new Set(l.filter(u => estImageMonstre(u)))];
let imgTout = null;                                            // { urls, i, nouveaux, echecs }
let imgToutTexte = "";
function adressesToutesImages() {
  const l = CLASSES.map(iconeClasse);
  if (ency) {
    Object.keys(ency.monstres).forEach(i => { const m = ency.monstres[i]; if (m.z.length || m.d.length) l.push(imagesMonstreEncy(i)[0]); });
    Object.values(ency.objets).forEach(o => { if (!encyTechnique(o)) l.push(iconeItem(o[3])); });
    encyRenvois().succes.forEach(s => { l.push(s.img); ((s.rec && s.rec.ornements) || []).forEach(o => l.push(o.img)); });
  }
  if (bibliothequeEquip) Object.values(bibliothequeEquip.objets).forEach(o => l.push(o.img));
  if (referentiel) referentiel.donjons.forEach(d => l.push(imageDonjon(d)));
  idsIconesChallenges().forEach(i => l.push("https://api.dofusdb.fr/img/challenges/" + i + ".png"));
  Object.values(bibliothequeRecettes.bestiaire).forEach(x => l.push(x.imgs && x.imgs[0]));
  [bibliothequeRecettes.objets, bibliothequeRecettes.recettes].forEach(o => Object.values(o).forEach(x => l.push(x.img)));
  l.push(...imagesDans([referentiel, referentielQuetes, etat.almanax, etat.outils]));
  return adressesUniques(l);
}
/* les adresses viennent de l'Encyclopédie et de l'équipement, lus à la première utilisation */
function imgDonneesPretes() {
  if (!encyDemande) { encyDemande = true; envoyer("encyclopedie-lire"); }
  if (!bibliothequeEquip && !equipDemande) { equipDemande = true; envoyer("equipements-lire"); }
  return encyLu && equipLu;
}
function imgToutDemander() {
  const u = adressesToutesImages();
  if (u.length) envoyer("images-etat:tout:" + u.map(x => cheminImage(x) + "=" + x).join("|"));
}
function imgToutLancer() {
  if (imgTout) return;
  if (!enLigne()) { imgToutTexte = "Pas de connexion internet."; rafraichirCarteImages(); return; }
  const urls = adressesToutesImages().filter(u => !estAbsente(u));
  if (!urls.length) return;
  imgTout = { urls, i: 0, nouveaux: 0, echecs: 0 };
  imgToutTexte = "";
  imgToutSuite();
}
/* lot suivant ; les images attendues à l'écran passent devant (elles rappellent cette fonction en finissant) */
function imgToutSuite() {
  if (!imgTout) return;
  if (demandeImagesEnCours) { setTimeout(imgToutSuite, 1500); return; }
  if (imagesAttendues.some(a => !imagesTentees.has(a.u))) { demanderImagesAbsentes(); if (demandeImagesEnCours) return; }
  if (imgTout.i >= imgTout.urls.length) { imgToutFin(); return; }
  const lot = imgTout.urls.slice(imgTout.i, imgTout.i + IMG_LOT);
  demandeImagesEnCours = "tout";
  envoyer("images:" + lot.map(u => cheminImage(u) + "=" + u).join("|"));
}
function imgToutLotFini(msg) {
  if (!imgTout) { rafraichirCarteImages(); return; }
  imgTout.nouveaux += msg.nouveaux || 0; imgTout.echecs += msg.echecs || 0;
  if (!enLigne()) { imgToutPause("Connexion perdue : la suite reprendra au prochain lancement."); return; }
  imgTout.i += IMG_LOT;
  imgToutProgres();
  imgToutSuite();
}
function imgToutProgres() {
  const n = Math.min(imgTout.i, imgTout.urls.length), pct = 100 * n / imgTout.urls.length;
  imgToutTexte = nbEncy(n) + " images vérifiées sur " + nbEncy(imgTout.urls.length) + " · " + nbEncy(imgTout.nouveaux) + " téléchargées";
  if (imgTout.nouveaux) notifImages("Toutes les images · " + Math.floor(pct) + " %", pct);      // rien à télécharger : pas de notification
  const p = document.getElementById("img-tout-texte");
  if (p) { p.textContent = imgToutTexte; document.getElementById("img-tout-barre").style.width = pct + "%"; } else rafraichirCarteImages();
}
function imgToutPause(texte) {
  imgTout = null; imgToutTexte = texte;
  notifImages(texte, 100, 4000);
  imgToutDemander(); rafraichirCarteImages();
}
function imgToutArreter() { choisirModeImages("fil"); notifImages("Téléchargement arrêté : les images déjà reçues sont gardées", 100, 4000); }
function imgToutFin() {
  const t = imgTout; imgTout = null;
  etat.imagesTout = VERSION; sauver();
  imgToutTexte = (t.nouveaux ? nbEncy(t.nouveaux) + " images téléchargées." : "Tout était déjà sur ton ordinateur.") + (t.echecs ? " " + t.echecs + " introuvable" + (t.echecs > 1 ? "s" : "") + " sur DofusDB." : "");
  if (t.nouveaux) notifImages("Toutes les images sont enregistrées", 100, 4000);
  journaliser("Images : téléchargement complet terminé, " + t.nouveaux + " reçues, " + t.echecs + " introuvables, " + t.urls.length + " vérifiées");
  imgToutDemander(); rafraichirCarteImages();
}
/* Au choix du mode et au lancement : reprend un téléchargement interrompu, ou complète après une mise à jour du jeu.
   L'Encyclopédie est téléchargée d'abord si elle manque : sans elle, ses monstres, objets et succès ne seraient pas comptés. */
let imgReprise = null, imgEncyDemandee = false;
function imgToutReprendre(essais) {
  clearTimeout(imgReprise);
  if (etat.imagesMode !== "tout" || donneesAJour(etat.imagesTout) || imgTout) return;
  const attendre = ms => { if (essais < 400) imgReprise = setTimeout(() => imgToutReprendre(essais + 1), ms); };
  if (!imgDonneesPretes()) { attendre(1000); return; }
  if (majAutoEnCours || metiersOccupe() || encyImport || equipImport || !referentiel || !referentielQuetes) { attendre(3000); return; }
  if (!ency && !imgEncyDemandee && enLigne()) { imgEncyDemandee = true; encyLancerImport(); attendre(3000); return; }
  imgToutLancer();
}

/* ── Réglage : d'où viennent les images ── */
const MODES_IMAGES = [
  ["ligne", "En ligne", "Lues sur DofusDB à chaque affichage, rien de nouveau n'est gardé. Pas d'images sans connexion."],
  ["fil", "Au fil de l'eau", "Chaque image est gardée la première fois qu'elle s'affiche. Conseillé."],
  ["tout", "Tout sur le PC", "Toutes les images sont téléchargées en arrière-plan, environ 250 Mo. Fonctionne sans connexion."]
];
function choisirModeImages(mode) {
  if (mode === etat.imagesMode) return;
  etat.imagesMode = mode; etat.imagesTout = mode === "tout" ? "encours" : "";
  imgToutTexte = "";
  if (mode === "tout") imgToutReprendre(0); else imgTout = null;      // le lot en cours se termine, les suivants ne partent pas
  imagesTentees.clear();
  sauver(); rafraichirCarteImages();
}
function carteModesImages() {
  const c = el("div", "img-modes"); c.id = "img-modes";
  c.setAttribute("role", "radiogroup"); c.setAttribute("aria-label", "D'où viennent les images");
  MODES_IMAGES.forEach(([mode, titre, texte]) => {
    const l = el("label", "img-mode" + (etat.imagesMode === mode ? " actif" : "")), r = document.createElement("input"), t = el("span", "");
    r.type = "radio"; r.name = "img-mode"; r.value = mode; r.checked = etat.imagesMode === mode;
    r.addEventListener("change", () => choisirModeImages(mode));
    t.append(el("strong", "", titre), el("small", "", texte));
    l.append(r, t); c.appendChild(l);
  });
  return c;
}
/* avancement du mode « Tout sur le PC » */
function carteImagesCompletes() {
  if (etat.imagesMode !== "tout") return null;
  const c = el("div", "img-tout"), e = etatImagesCats.tout, t = el("div", "img-tout-texte");
  if (!imgDonneesPretes()) { c.append(el("p", "note", "Lecture des données…")); clearTimeout(imgAttente); imgAttente = setTimeout(rafraichirCarteImages, 800); return c; }
  if (!e && !imgTout) imgToutDemander();
  const fini = !imgTout && donneesAJour(etat.imagesTout) && e && !e.manquantes;
  t.append(el("strong", "", fini ? nbEncy(e.total - e.absentes) + " images sont sur ton ordinateur" : imgTout ? "Téléchargement en cours" : encyImport || metiersOccupe() ? "Données du jeu en cours de téléchargement" : "Téléchargement en attente"));
  if (!fini) t.append(el("p", "note", "Tu peux continuer à utiliser Compagnon, ou le fermer : la suite reprendra au prochain lancement."));
  c.append(t);
  if (imgTout) {
    c.append(boutonEncy("Arrêter", imgToutArreter, "bouton-petit", "Revenir à « Au fil de l'eau »"));
    const j = el("div", "jauge"), r = document.createElement("span"); r.id = "img-tout-barre"; r.style.width = 100 * Math.min(1, imgTout.i / imgTout.urls.length) + "%"; j.appendChild(r); c.append(j);
  } else if (!fini) c.append(boutonEncy("Reprendre", () => imgToutReprendre(0)));
  if (imgToutTexte || imgTout) { const p = el("p", "note", imgToutTexte || "Démarrage…"); p.id = "img-tout-texte"; c.append(p); }
  return c;
}
let imgAttente = null;
function carteImages() { const c = el("div", "verif-carte"); c.id = "carte-images"; remplirCarteImages(c); return c; }
function rafraichirCarteImages() {
  const c = document.getElementById("carte-images"), g = document.getElementById("img-modes");
  if (c) remplirCarteImages(c); else if (g) g.replaceWith(carteModesImages());      // guide de premier démarrage : le choix seul
}
function remplirCarteImages(c) {
  c.replaceChildren(...[el("h3", "sous-titre", "Images"),
    el("p", "note", "Les images viennent de DofusDB. Les cartes des solutions de quêtes restent toujours en ligne. Les images déjà sur ton ordinateur y restent, quel que soit ton choix."),
    carteModesImages(), carteImagesCompletes()].filter(Boolean));
}
const etatImagesCats = {};                                    // « tout » → { total, manquantes, absentes }, compté sur les fichiers réels
function recevoirEtatImages(msg) {
  const absentes = (Array.isArray(msg.liste) ? msg.liste : []).filter(u => etat.imagesAbsentes[u]).length;
  etatImagesCats[msg.cle] = { total: msg.total, manquantes: Math.max(0, msg.manquantes - absentes), absentes };
  rafraichirCarteImages();
}
setTimeout(() => imgToutReprendre(0), 15000);
