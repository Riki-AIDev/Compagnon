/* Bouton de chasse au trésor posé sur le jeu : un clic (ou sa touche) lit une fois le panneau et copie le /travel de l'indice en cours. */
import { el, appliquerThemePage } from "../commun.js";
import { ChasseMoteur } from "../chasse-moteur.js";

const pont = window.pontCompagnon || (window.chrome && window.chrome.webview);
const envoyer = t => { if (pont) pont.postMessage(t); };
appliquerThemePage(new URLSearchParams(location.search).get("theme") || "ardoise");
const zone = document.getElementById("ind-message"), bouton = document.getElementById("ind-lire");
let occupe = false, minuteur = null, panneau = null;
const corrections = {};               // carte où un indice a vraiment été trouvé, donnée par le joueur ; clé : départ et indices jusqu'à lui

/* La fenêtre suit la hauteur de son contenu, même quand une ligne s'ajoute après coup (« /travel copié ») */
let derniere = 0;
function mesurer() { const h = Math.ceil(document.getElementById("ind").getBoundingClientRect().height); if (h !== derniere) { derniere = h; envoyer("indice-hauteur:" + h); } }
new ResizeObserver(mesurer).observe(document.getElementById("ind"));
function montrer(genre, ...lignes) {
  zone.className = "ind-message " + genre; zone.hidden = false;
  zone.replaceChildren(...lignes.filter(Boolean)); mesurer(); scrollTo(0, 0);
}
/* Dessins des tuiles : la flèche de l'indice, ou un signe (bravo, attention, épée du combat) */
const SENS = { "→": ["vers la droite", 0], "↓": ["vers le bas", 90], "←": ["vers la gauche", 180], "↑": ["vers le haut", 270] };
const TRACES = { fleche: "M4 12h15M13 5.5l6.5 6.5-6.5 6.5", bravo: "M4.5 12.5l5 5 10-11", attention: "M12 5v8.5M12 18.4v.2", combat: "M20 4l-1 5-8.5 8.5-4-4L15 5zM5 12l7 7M8 16l-4 4" };
function tuile(trace, dir) {
  const t = el("span", "ind-tuile"), ns = "http://www.w3.org/2000/svg", s = document.createElementNS(ns, "svg"), p = document.createElementNS(ns, "path");
  s.setAttribute("viewBox", "0 0 24 24"); s.setAttribute("aria-hidden", "true"); p.setAttribute("d", TRACES[trace]);
  if (dir) { p.setAttribute("transform", "rotate(" + SENS[dir][1] + " 12 12)"); t.setAttribute("role", "img"); t.setAttribute("aria-label", SENS[dir][0]); }
  s.append(p); t.append(s); return t;
}
const avis = (trace, texte) => { const d = el("div", "ind-tete"); d.append(tuile(trace), el("p", "", texte)); return d; };
/* En-tête d'un indice : sa flèche, où on en est dans la chasse, son nom, puis la carte où aller si elle est connue */
function tete(i, but) {
  const d = el("div", "ind-tete"), c = el("div", "ind-corps"), e = panneau.etape;
  c.append(el("p", "ind-ou", (e ? "Étape " + e[0] + "/" + e[1] + " · " : "") + "Indice " + panneau.indices.length), el("p", "ind-titre", i.nom));
  if (but) c.append(but);
  d.append(tuile("fleche", i.dir), c); return d;
}
function statut(genre, texte) { const s = zone.querySelector(".ind-statut"); if (s) { s.className = "ind-statut " + genre; s.textContent = texte; } }
function fin() { occupe = false; clearTimeout(minuteur); bouton.disabled = false; bouton.classList.remove("occupe"); }
function erreur(texte) { fin(); montrer("alerte", avis("attention", texte)); envoyer("indice-jeu"); }
const petit = (texte, action, titre) => { const b = el("button", "bouton-petit", texte); b.type = "button"; if (titre) b.title = titre; b.addEventListener("click", action); return b; };
const pos = c => "[" + c[0] + ",\u00a0" + c[1] + "]";      // jamais coupée en fin de ligne
const nomIndice = i => i.dir + " " + i.nom;

/* ── Cartes à indices : demandées à Compagnon, qui les garde sur le PC ── */
const attentes = new Map();
function chercher(x, y, dir) {
  const cle = x + "," + y + "," + dir;
  if (!attentes.has(cle)) {
    const a = {}; a.promesse = new Promise((ok, non) => { a.ok = ok; a.non = non; });
    a.promesse.catch(() => attentes.delete(cle));       // une recherche ratée pourra être refaite
    attentes.set(cle, a); envoyer("chasse:" + cle);
  }
  return attentes.get(cle).promesse;
}
function recevoirCartes(m) {
  const a = attentes.get(m.x + "," + m.y + "," + m.dir);
  if (!a) return;
  if (m.type === "chasse-erreur") a.non(new Error(m.message));
  else a.ok((m.page.data || []).map(c => ({ x: c.posX, y: c.posY, d: c.distance, noms: (c.pois || []).map(p => p.name.fr || p.name.en || "") })));
}
/* Dès qu'une carte est connue, ses quatre directions se chargent pendant que le joueur s'y rend */
const charger = c => Object.values(ChasseMoteur.DIRS).forEach(d => chercher(c[0], c[1], d).catch(() => {}));

/* ── Lecture ── */
function lire() {
  if (occupe) return;
  occupe = true; bouton.disabled = true; bouton.classList.add("occupe");
  minuteur = setTimeout(() => erreur("Pas de réponse : réessaie."), 25000);
  envoyer("indice-lire");
}
function pixels(img) {
  return new Promise((ok, non) => {
    const i = new Image();
    i.onload = () => { const c = document.createElement("canvas"); c.width = i.naturalWidth; c.height = i.naturalHeight; const x = c.getContext("2d", { willReadFrequently: true }); x.drawImage(i, 0, 0); ok({ l: c.width, h: c.height, px: x.getImageData(0, 0, c.width, c.height).data }); };
    i.onerror = () => non(new Error("Image illisible"));
    i.src = "data:image/png;base64," + img;
  });
}
async function recevoirPanneau(m) {
  if (!occupe) return;
  try {
    const p = ChasseMoteur.lire(await pixels(m.img), m.lectures);
    if (!p) return erreur("Le départ de l'étape n'a pas pu être lu. Réessaie, ou utilise la recherche de la fenêtre de chasse.");
    panneau = p; await calculer();
  } catch (e) { erreur(/HTTP|Connexion/.test(e.message) ? "Les données du jeu ne sont pas encore sur ton PC : vérifie ta connexion, puis réessaie." : "Lecture impossible : " + e.message); }
}
const cleRang = i => panneau.depart + "|" + panneau.indices.slice(0, i + 1).map(nomIndice).join("|");

async function calculer() {
  const { depart, indices } = panneau, n = indices.length - 1, i = indices[n];
  if (!i) { const combat = panneau.etape && panneau.etape[0] === panneau.etape[1]; fin(); montrer(combat ? "ok" : "alerte", combat ? avis("combat", "Dernière étape : c'est l'heure du combat !") : avis("attention", "Aucun indice lu dans le panneau. Réessaie.")); envoyer("indice-jeu"); return; }
  if (i.marque) { fin(); montrer("ok", avis("bravo", "Tous les indices affichés sont marqués : clique sur « Valider » dans le jeu.")); envoyer("indice-jeu"); return; }
  const connus = {};
  indices.forEach((_, k) => { const c = corrections[cleRang(k)]; if (c) connus[k] = c; });
  const r = await ChasseMoteur.suivre(depart, indices, chercher, connus);
  fin();
  const ailleurs = () => petit("Corriger ma position", () => demander(n - 1, "Où es-tu ?"), "Si le trajet part du mauvais endroit : donne ta position actuelle");
  if (r.type === "ok") {
    const douteux = panneau.doute || indices.some(x => x.doute), c = [r.x, r.y], copie = () => envoyer("indice-copier:" + c);
    const but = el("p", "ind-but"); but.append(el("strong", "", pos(c)), ...(r.d ? [" ", el("span", "ind-distance", "à " + r.d + " carte" + (r.d > 1 ? "s" : ""))] : []));
    const pied = el("div", "ind-pied"); pied.append(petit(douteux ? "Copier quand même" : "Recopier", () => { copie(); envoyer("indice-jeu"); }), ...(n > 0 ? [ailleurs()] : []));
    const absent = r.deduit != null ? el("p", "ind-note", "« " + nomIndice(indices[r.deduit]) + " » manque dans les données : carte déduite des indices suivants.") : null;
    montrer(douteux ? "alerte" : "ok", tete(i, but), absent, el("p", "ind-statut"), pied);
    if (douteux) statut("doute", "Lecture incertaine : compare avec le panneau avant de copier."); else copie();
    charger(c); envoyer("indice-jeu");
  } else if (r.type === "phorreur") {
    const p = el("p", ""); p.append("Cherche le Phorreur ", el("strong", "", SENS[r.dir][0]), r.sur ? " depuis " + pos(r.depuis) + "," : " depuis ta position,", " 10 cartes au plus.");
    montrer("phorreur", tete(i), p, el("p", "ind-note", "Quand tu l'as trouvé et marqué, relance la lecture : l'indice suivant sera calculé."));
    envoyer("indice-jeu");
  } else if (r.type === "choix") {
    demander(r.rang, ChasseMoteur.estPhorreur(indices[r.rang].nom) ? "Où était le " + indices[r.rang].nom + " ?" : "Où as-tu trouvé « " + indices[r.rang].nom + " » ?", r.options.map(o => o.phorreur), tete(i));
  } else {
    const rate = indices[r.rang], pied = el("div", "ind-pied"); if (r.rang > 0) pied.append(petit("Corriger ma position", () => demander(n - 1, "Où es-tu ?")));
    pied.append(petit("Proposer cet indice", () => envoyer("indice-rapport:" + JSON.stringify({ outil: "rapport", cat: "chasse", genre: "ajout", indice: rate.nom })), "Une fois l'indice trouvé et validé dans le jeu : donne sa position et deux captures, pour l'ajouter à Compagnon"));
    montrer("alerte", tete(i), el("p", "", "« " + nomIndice(rate) + " » est introuvable" + (r.depuis ? " depuis " + pos(r.depuis) : "") + ". Il manque peut-être dans les données de Compagnon."), pied.childElementCount ? pied : null);
    envoyer("indice-jeu");
  }
}
/* Position donnée par le joueur : la carte où l'indice « rang » a été trouvé. Le trajet repart de là. */
function demander(rang, question, choix = [], titre = null) {
  if (!panneau || rang < 0) return;
  const cle = cleRang(rang), donner = c => { corrections[cle] = c; occupe = true; bouton.disabled = true; calculer().catch(() => erreur("Les données du jeu ne sont pas encore sur ton PC : vérifie ta connexion, puis réessaie.")); };
  const f = el("form", "ind-position"), champ = el("input", "saisie"), ok = el("button", "bouton-petit", "OK");
  champ.placeholder = "-4,-32"; champ.setAttribute("aria-label", "Position x,y"); champ.autocomplete = "off"; ok.type = "submit";
  f.append(champ, ok);
  f.addEventListener("submit", e => {
    e.preventDefault();
    const m = champ.value.match(/(-?\d{1,3})\s*[,; ]\s*(-?\d{1,3})/);
    if (m) donner([Number(m[1]), Number(m[2])]); else { champ.value = ""; champ.placeholder = "Exemple : -4,-32"; }
  });
  const puces = el("div", "ind-puces"); choix.forEach(c => puces.append(petit(c.join(","), () => donner(c))));
  montrer("phorreur", titre, el("p", "ind-question", question), el("p", "ind-note", (choix.length ? "Choisis la carte, ou écris sa position." : "Écris la position affichée en haut à gauche du jeu.")), choix.length ? puces : null, f);
}

bouton.addEventListener("click", lire);
document.getElementById("ind-fermer").addEventListener("click", () => envoyer("indice-fermer"));
document.getElementById("ind-poignee").addEventListener("mousedown", e => { if (e.button === 0) envoyer("indice-deplacer"); });
if (pont) pont.addEventListener("message", ev => {
  let m; try { m = JSON.parse(ev.data); } catch (_) { return; }
  if (m.type === "panneau") recevoirPanneau(m);
  else if (m.type === "panneau-erreur") erreur(m.message);
  else if (m.type === "chasse" || m.type === "chasse-erreur") recevoirCartes(m);
  else if (m.type === "indice-touche") lire();
  else if (m.type === "indice-etat") bouton.textContent = "Lire l'indice" + (m.active ? " (" + m.touche + ")" : "");
  else if (m.type === "indice-copie") statut(m.ok ? "copie" : "doute", m.ok ? "/travel copié : colle-le dans le jeu." : "La copie a échoué : clique sur « Recopier ».");
});
envoyer("indice-pret");
