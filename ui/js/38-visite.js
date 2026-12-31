/* ═══ Visite guidée du premier lancement, présentée par l'Assistant ═══
   Il parcourt les vraies pages de Compagnon : le reste de l'écran est assombri, sauf ce dont il parle (« cibles »). Trois étapes servent aussi à régler
   l'essentiel (thème, personnages, images) avec les mêmes cartes que les Paramètres. Elle démarre sans attendre le téléchargement des données
   et se relance depuis les Paramètres. */
const visite = { ouverte: false, etape: 0, sens: 1, minuteur: null, place: "" };
const ETAPES_VISITE = [
  { id: "bienvenue", titre: "Bienvenue dans Compagnon !", textes: () => [
    "Je suis l'Assistant, et voici ton carnet de bord pour Dofus. Il retient ce que tu as fait, te dit quoi faire ensuite et garde tes outils sous la main, même par-dessus le jeu.",
    "Il ne joue jamais à ta place : il ne lit pas la mémoire du jeu et n'y fait aucune action. C'est toi qui coches ce que tu as fait, et ta progression reste sur ton ordinateur.",
    "Je te fais visiter ? Il y en a pour deux minutes."], suivant: "Commencer la visite" },
  { id: "theme", titre: "Choisis ton ambiance", textes: () => ["Un clic applique le thème et la taille du texte tout de suite. Tu pourras en changer quand tu veux."], carte: "param-apparence" },
  { id: "groupe", titre: "Présente-moi tes personnages", textes: () => ["Donne au premier son nom, sa classe et son niveau : je m'en sers pour te proposer des choses faisables. Tu joues à plusieurs ? Ajoute les autres, jusqu'à huit, chacun garde sa propre progression."], carte: "param-groupe",
    suivant: () => etat.groupe.length ? "Suivant" : "Plus tard" },
  { id: "perso", page: "accueil", cibles: ["#perso-actif"], titre: "Avec qui joues-tu ?", textes: () => ["Choisis ici ton personnage du moment : tout Compagnon affiche sa progression et s'adapte à son niveau.",
    ...(etat.groupe.length > 1 ? ["Le bouton « avec » dit quels autres personnages reçoivent aussi ce que tu valides, quand vous jouez ensemble."] : [])] },
  { id: "accueil", page: "accueil", cibles: [".acc-blocs"], titre: "L'accueil, pour savoir où tu en es", textes: () => ["Ta journée, ton objectif en cours, ce qu'il te reste à fabriquer et ce qui est presque terminé : tout est réuni ici."] },
  { id: "assistant", page: "conseiller", cibles: ["#conseiller .assistant-carte"], titre: "Ici, c'est chez moi", textes: () => [
    "Choisis le but de ton personnage : un Dofus, des niveaux, des points de succès… Je compare tout ce que tu peux faire, je te propose le plus utile et je te dis pourquoi.",
    "Dis-moi aussi à combien vous jouez. « Autre chose » te propose la suite, et je retiens tes raisons.",
    "Une erreur ? L'historique, en bas de la page, permet de tout annuler."] },
  ...(OBJECTIFS_CHANTIER ? [] : [{ id: "objectifs", page: "agenda", cibles: ["#obj-zone"], titre: "Tes objectifs réguliers", textes: () => ["Tout ce que tu refais souvent : chaque jour, chaque semaine, certains jours ou après une recharge. Une case par personnage, ou une seule pour tout le compte, et des compteurs pour ce qui se fait plusieurs fois.", "Pars d'un modèle (offrande de l'Almanax, trousseau, quêtes répétables) ou crée les tiens. Tout se remet à zéro au bon moment, et la série de jours réussis s'affiche en haut."] }]),
  { id: "menu", page: "accueil", cibles: ["#menu"], titre: "Le menu", textes: () => ["Accueil, Assistant et Objectifs restent toujours visibles. Le reste est rangé par groupes : ta progression, l'Encyclopédie, ton personnage, les métiers et les outils. Un clic sur un groupe le déplie."] },
  { id: "route", page: "quetes", cibles: ["#quetes"], titre: "La feuille de route des Dofus", textes: () => ["Les quêtes de l'histoire principale et des Dofus, rangées dans l'ordre où les faire. Cocher une quête coche aussi celles qu'elle demandait."] },
  { id: "encyclopedie", page: "donjons", cibles: [".ency-tete"], titre: "Ta progression et l'Encyclopédie", textes: () => ["« Progression » réunit ce que tu coches : quêtes, donjons, succès et avis de recherche. « Encyclopédie » réunit ce que tu consultes : carte, monstres, objets, équipements, panoplies et classes. Cette recherche fouille partout.",
    "La première fois, il faut télécharger leurs données : compte environ une minute."] },
  { id: "almanax", page: "almanax-annee", cibles: ["#almanax-annee"], titre: "L'Almanax de l'année", textes: () => ["Le bonus et l'offrande de chaque jour, jusqu'à un an à l'avance. Cherche une zone ou un bonus, et prépare tes offrandes d'avance : la liste est à droite."] },
  { id: "historique", page: "historique", cibles: ["#historique"], titre: "Ton historique", textes: () => ["Tout ce que tu notes ici reste écrit : quêtes, donjons, succès, niveaux, fabrications… Filtre par personnage, par type ou par période."] },
  { id: "carte", page: "carte", cibles: ["#carte"], titre: "La carte du monde", textes: () => ["Toute la carte du jeu, dessinée par zones : entrées de donjons, départs de quêtes et ton objectif du moment. Cherche des coordonnées, une zone ou une ressource, puis clique sur une case pour voir ce qu'on y trouve.",
    "Le petit bouton carte à côté de chaque coordonnée t'amène ici."] },
  { id: "classes", page: "classes", cibles: ["#classes"], titre: "Les classes", textes: () => ["Les sorts de chaque classe, avec leurs effets, leurs éléments et leurs variantes."] },
  { id: "equipement", page: "equipement", cibles: ["#equipement"], titre: "Mes équipements", textes: () => ["Compose un stuff, vois ses statistiques et ses bonus de panoplie, puis garde-le ou partage-le avec un code."] },
  { id: "niveaux", page: "niveaux", cibles: ["#niveaux"], titre: "Tes niveaux", textes: () => ["L'XP qu'il te reste avant ton objectif, pour un personnage, l'Oméga, un métier, une monture, un familier ou ta guilde. Note tes gains : je calcule ton rythme."] },
  { id: "identite", page: "identite", cibles: ["#identite"], titre: "Ta carte d'identité", textes: () => ["Une image de ton personnage à montrer aux autres : classe, niveau, succès, Dofus obtenus. Copie-la et colle-la sur Discord, ou enregistre-la."] },
  { id: "atelier", page: "metiers", cibles: ["#metiers > .carte"], titre: "L'Atelier", textes: () => ["Dis-moi ce que tu veux fabriquer : je calcule toutes les ressources à réunir et les étapes, dans l'ordre.", "« Montée de métier » trouve aussi les crafts ou les récoltes pour atteindre le niveau que tu vises.", "Pour fabriquer à plusieurs, partage ta liste : tes amis la rejoignent avec un code et chacun coche ce qu'il a fabriqué."] },
  { id: "forgemagie", page: "forgemagie", cibles: ["#forgemagie"], titre: "La forgemagie", textes: () => ["Un tutoriel pas à pas en 10 chapitres (poids, runes, reliquat, over et exo, méthode), avec des exemples calculés et un petit quiz à chaque chapitre. Ensuite, « À toi de jouer » suit ta propre forge rune par rune."] },
  { id: "elevage", page: "elevage", cibles: ["#elevage"], titre: "L'élevage", textes: () => ["Un tutoriel en 10 chapitres sur l'élevage actuel : capture, sérénité, enclos, accouplement. Avec des schémas à manipuler, comme une monture à rendre féconde toi-même. L'onglet Calculateurs te donne les durées et les chances, avec un minuteur qui te prévient. Dans Mon élevage, tu notes tes montures et tu vois les croisements jusqu'à la couleur voulue."] },
  { id: "echanges", page: "echanges", cibles: ["#echanges"], titre: "Les échanges d'archimonstres", textes: () => ["Indique tes archimonstres en double, publie ton annonce : tu ouvres ton stand. Les stands des autres joueurs de ton serveur montrent ce qu'ils proposent et cherchent, et ce qui t'intéresse est mis en avant."] },
  { id: "outils", page: "accueil", groupe: "outils", cibles: ["[data-groupe=outils]"], titre: "Des outils par-dessus le jeu", textes: () => ["Le groupe « Outils » contient tout ce qui s'affiche sur Dofus. Chasse au trésor, Dopeuls, Éternelle moisson, chemin des salles à trous : chacun s'ouvre dans une petite fenêtre qui reste au-dessus de Dofus.",
    "La recherche sur le jeu les réunit tous, avec les monstres, objets, donjons et quêtes." + (reglages.raccourci && reglages.raccourci !== "aucun" ? " Le raccourci " + reglages.raccourci.split("+").join(" + ") + " l'affiche ou la masque." : "")] },
  { id: "images", titre: "Où garder les images ?", textes: () => ["Elles viennent du jeu et se gardent sur ton PC. Si tu hésites, garde le choix conseillé."], contenu: () => [carteModesImages()] },
  { id: "parametres", page: "accueil", cibles: [".bouton-param"], titre: "Pour tout régler", textes: () => ["Personnages, thème, images, sauvegardes, notifications, démarrage avec Windows : tout est dans les Paramètres. Tu peux aussi y revoir cette visite."] },
  { id: "fin", titre: "À toi de jouer !", textes: () => etat.groupe.length
    ? ["Tu as vu l'essentiel. Commence par cocher ce que tu as déjà fait, dans l'Encyclopédie ou au fil de mes propositions : plus ton carnet est à jour, mieux je te conseille."]
    : ["Tu as vu l'essentiel. Il me manque juste un personnage pour te conseiller : ajoutes-en un quand tu veux."],
    suivant: () => etat.groupe.length ? "Voir mon premier objectif" : "Ajouter un personnage" }
];
const visiteCibles = e => (e.cibles || []).map(c => document.querySelector(c)).filter(x => x && x.offsetWidth > 0 && x.offsetHeight > 0);

function lancerPresentationSiBesoin() {
  if (etat.presentationFaite || presentation.demarree) return;
  presentation.demarree = true;
  setTimeout(() => ouvrirVisite(), 900);
}
function ouvrirVisite() {
  fermerPresentation();
  document.querySelectorAll("#visite").forEach(x => x.remove());
  const fond = el("div", "visite"); fond.id = "visite";
  fond.setAttribute("role", "dialog"); fond.setAttribute("aria-modal", "true"); fond.setAttribute("aria-label", "Visite guidée de Compagnon");
  document.body.appendChild(fond);
  document.querySelector(".cadre").inert = true;             // on regarde, on ne clique pas : la visite garde la main
  visite.ouverte = true; visite.etape = 0; visite.sens = 1;
  clearInterval(visite.minuteur); visite.minuteur = setInterval(placerVisite, 250);      // les pages se remplissent pendant la visite : l'éclairage suit
  afficherVisite();
}
function fermerVisite(page) {                                // vue ou passée : elle ne revient plus d'elle-même
  if (!visite.ouverte) return;
  clearInterval(visite.minuteur);
  rendreCartesParametres();
  visite.ouverte = false;
  const fond = document.getElementById("visite"); if (fond) fond.remove();
  document.querySelector(".cadre").inert = false;
  etat.presentationFaite = true; sauver();
  aller(page || "accueil");
}
function visiteAller(sens) {
  const n = visite.etape + sens;
  if (n < 0) return;
  if (n >= ETAPES_VISITE.length) {
    const vide = !etat.groupe.length;
    fermerVisite(vide ? "accueil" : "conseiller");
    if (vide) ouvrirParametres("groupe");
    return;
  }
  visite.etape = n; visite.sens = sens;
  afficherVisite();
}
function afficherVisite() {
  const e = ETAPES_VISITE[visite.etape], fond = document.getElementById("visite");
  rendreCartesParametres();
  if (e.page) {
    aller(e.page); if (e.groupe) menuOuvrir(e.groupe);
    const c = visiteCibles(e);
    if (!c.length) { visiteAller(visite.sens); return; }       // rien à montrer (aucun personnage, par exemple) : étape sautée
    if (c[0].offsetHeight < innerHeight / 2) c[0].scrollIntoView({ block: "nearest" });       // plus grande : on montre son début
  }
  const bulle = el("section", "vi-bulle" + (e.page ? "" : " vi-centre") + (e.carte || e.contenu ? " vi-large" : "")), tete = el("div", "vi-tete"), photo = el("div", "assistant-photo"), mots = el("div", "vi-mots"), img = document.createElement("img");
  img.alt = "L'Assistant"; photo.appendChild(img); imageAssistant(img);
  const titre = el("h2", "", e.titre); titre.id = "vi-titre";
  mots.append(titre, ...e.textes().map(t => el("p", "", t)));
  tete.append(photo, mots); bulle.appendChild(tete);
  if (e.carte || e.contenu) {
    const zone = el("div", "vi-contenu"), carte = e.carte && document.getElementById(e.carte);
    if (carte) { zone.appendChild(carte); presentation.deplaces.push(carte); }
    if (e.contenu) zone.append(...e.contenu());
    bulle.appendChild(zone);
  }
  const donnees = el("p", "vi-donnees"); donnees.hidden = true;
  const pied = el("div", "vi-pied"), jauge = el("div", "vi-jauge"), avance = el("span"), nav = el("div", "vi-nav"), dernier = visite.etape === ETAPES_VISITE.length - 1;
  avance.style.width = 100 * (visite.etape + 1) / ETAPES_VISITE.length + "%"; jauge.appendChild(avance);
  const bouton = (texte, f, classe) => { const b = el("button", classe, texte); b.type = "button"; b.addEventListener("click", f); return b; };
  const suivant = bouton(visiteSuivant(e), () => visiteAller(1), "bouton vi-suivant");
  if (visite.etape) nav.append(bouton("Précédent", () => visiteAller(-1), "bouton-petit"));
  nav.append(suivant);
  pied.append(bouton(dernier ? "Terminer" : "Passer la visite", () => fermerVisite(), "as-lien"), nav);
  bulle.append(donnees, jauge, pied);
  fond.innerHTML = '<svg class="vi-voile" aria-hidden="true"><path fill-rule="evenodd"/><g></g></svg>';
  fond.appendChild(bulle);
  visite.place = "";
  placerVisite();
  suivant.focus({ preventScroll: true });
}
const visiteSuivant = e => typeof e.suivant === "function" ? e.suivant() : e.suivant || "Suivant";
/* Trous de lumière autour des cibles, et bulle posée à côté sans les cacher */
function placerVisite() {
  const fond = document.getElementById("visite"), bulle = fond && fond.querySelector(".vi-bulle");
  if (!bulle) return;
  const e = ETAPES_VISITE[visite.etape], L = fond.clientWidth, H = fond.clientHeight, M = 14;
  const donnees = bulle.querySelector(".vi-donnees");
  donnees.hidden = !majAutoEnCours;
  if (majAutoEnCours) donnees.textContent = "Pendant ce temps, je prépare les données du jeu. " + ((document.getElementById("notif-texte").textContent.match(/\d+ %/) || [""])[0]);
  bulle.querySelector(".vi-suivant").textContent = visiteSuivant(e);
  let zones = visiteCibles(e).map(c => c.getBoundingClientRect()).map(r => ({ x: r.left, y: r.top, d: r.right, b: r.bottom }));
  if (zones.length > 1 && e.uni) zones = [zones.reduce((a, r) => ({ x: Math.min(a.x, r.x), y: Math.min(a.y, r.y), d: Math.max(a.d, r.d), b: Math.max(a.b, r.b) }))];
  const onglet = e.page && document.querySelector(".onglets button.actif"), lb = bulle.offsetWidth, hb = bulle.offsetHeight;
  const cle = [L, H, lb, hb, ...zones.flatMap(r => Object.values(r).map(Math.round))].join();
  if (cle === visite.place) return;
  visite.place = cle;
  let x = (L - lb) / 2, y = (H - hb) / 2, cote = "";
  const z = zones[zones.length - 1];
  if (z) {
    zones.forEach(r => { r.x = Math.max(4, r.x - 8); r.y = Math.max(4, r.y - 8); r.d = Math.min(L - 4, r.d + 8); r.b = Math.min(H - 4, r.b + 8); });
    if (z.b + M + hb > H - M && z.y - M - hb < M) z.b = Math.max(z.y + 60, H - hb - 2 * M);       // trop haut pour laisser la place : on n'éclaire que le début
    cote = z.b + M + hb <= H - M + 1 ? "bas" : "haut";
    y = cote === "bas" ? z.b + M : Math.max(M, z.y - M - hb);
    x = Math.max(M, Math.min(L - lb - M, (z.x + z.d) / 2 - lb / 2));
  }
  bulle.style.left = Math.round(x) + "px"; bulle.style.top = Math.round(Math.max(M, y)) + "px"; bulle.dataset.cote = cote;
  if (onglet && zones.length && !zones.some(r => r.y < onglet.getBoundingClientRect().bottom)) { const r = onglet.getBoundingClientRect(); zones.unshift({ x: r.left + 4, y: r.top + 4, d: r.right - 4, b: r.bottom - 2 }); }
  const trou = r => { const c = Math.min(12, (r.d - r.x) / 2, (r.b - r.y) / 2), w = r.d - r.x - 2 * c, h = r.b - r.y - 2 * c; return `M${r.x + c} ${r.y}h${w}a${c} ${c} 0 0 1 ${c} ${c}v${h}a${c} ${c} 0 0 1 ${-c} ${c}h${-w}a${c} ${c} 0 0 1 ${-c} ${-c}v${-h}a${c} ${c} 0 0 1 ${c} ${-c}Z`; };
  fond.querySelector("path").setAttribute("d", `M0 0H${L}V${H}H0Z` + zones.map(trou).join(""));
  fond.querySelector("g").innerHTML = zones.map(r => `<path d="${trou(r)}"/>`).join("");
}
window.addEventListener("resize", placerVisite);
document.addEventListener("keydown", ev => {
  if (!visite.ouverte || document.querySelector(".confirmation-fond")) return;
  if (ev.key === "Escape") { fermerVisite(); return; }
  if (/^(INPUT|SELECT|TEXTAREA)$/.test(ev.target.tagName)) return;                // les flèches servent alors au champ
  if (ev.key === "ArrowRight" && visite.etape < ETAPES_VISITE.length - 1) visiteAller(1);
  if (ev.key === "ArrowLeft") visiteAller(-1);
});
