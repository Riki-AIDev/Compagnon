/* Fenêtre « Salles à trous » : choix de la salle, chemin, placement du HUD sur le jeu et salles personnelles. Rien n'est lu dans le jeu. */
import { el, appliquerThemePage, boutonRapport } from "../commun.js";
import { SalleTrous } from "../trous-moteur.js";

const M = SalleTrous, CLE = "compagnon-trous", PREFIXE = "COMPAGNON-SALLE:";
const pont = window.pontCompagnon, envoyer = t => { if (pont) pont.postMessage(t); };
appliquerThemePage(new URLSearchParams(location.search).get("theme") || "ardoise");
const page = document.getElementById("am-page");
const cases = l => [...new Set((Array.isArray(l) ? l : []).filter(c => Number.isInteger(c) && c >= 0 && c < 560))];
const uneCase = c => Number.isInteger(c) && c >= 0 && c < 560 ? c : -1;
const nettoyer = s => ({ id: "p" + Date.now().toString(36) + Math.floor(Math.random() * 1e6).toString(36), nom: String(s.nom || "Ma salle").slice(0, 60), trous: cases(s.trous), decor: cases(s.decor), surs: cases(s.surs), main: cases(s.main), depart: uneCase(s.depart), arrivee: uneCase(s.arrivee) });
let R = { salle: M.SALLES[0].id, chemin: 0, opacite: 1, couleur: "#19c3e6", numeros: true, voirTrous: false, perso: [], departs: {} };
try {
  const l = JSON.parse(localStorage.getItem(CLE) || "{}");
  ["salle", "couleur"].forEach(k => { if (typeof l[k] === "string") R[k] = l[k]; });
  ["numeros", "voirTrous"].forEach(k => { if (typeof l[k] === "boolean") R[k] = l[k]; });
  if (l.departs && typeof l.departs === "object") M.SALLES.forEach(s => { const c = uneCase(l.departs[s.id]); if (s.sol.includes(c)) R.departs[s.id] = c; });
  if (l.opacite >= .2 && l.opacite <= 1) R.opacite = l.opacite;
  if (Array.isArray(l.perso)) R.perso = l.perso.map(s => Object.assign(nettoyer(s), { id: String(s.id) }));
} catch (_) { /* première ouverture */ }
let jeuVisible = true;
let mode = "", outil = "depart", info = "", histoire = [];             // mode du HUD : "" caché, jeu, placer, modifier
const garder = () => { try { localStorage.setItem(CLE, JSON.stringify(R)); } catch (_) { /* rien */ } };
const perso = () => R.perso.find(s => s.id === R.salle);
const salle = () => perso() || M.SALLES.find(s => s.id === R.salle) || M.SALLES[0];
const departDe = s => perso() ? s.depart : uneCase(R.departs[s.id]) >= 0 && s.complet ? R.departs[s.id] : uneCase(s.depart);
function chemin() { const s = salle(); if (s.complet && (!s.chemins || R.departs[s.id] >= 0)) return M.chercher(Object.assign({}, s, { depart: departDe(s) })) || []; return s.chemins ? (s.chemins[R.chemin] || s.chemins[0])[1] : s.main.length ? s.main : M.chercher(s) || []; }
function dessin(grille) { const s = salle(); return { chemin: chemin(), trous: s.trous, decor: s.decor, surs: s.surs, doute: s.doute, porte: s.porte, sol: grille ? s.sol : undefined, depart: departDe(s), arrivee: s.arrivee, couleur: R.couleur, opacite: R.opacite, numeros: R.numeros, voirTrous: R.voirTrous, grille }; }
function hud(nouveau) {
  if (nouveau !== undefined) mode = nouveau;
  envoyer(mode ? "hud-etat:" + JSON.stringify(Object.assign({ type: "hud", mode }, dessin(false))) : "hud-cacher");
}
const maj = () => { garder(); afficher(); if (mode) hud(); };
const bascule = (l, c) => l.includes(c) ? l.filter(x => x !== c) : l.concat(c);

function clic(c) {
  if (!perso()) { const s = salle(); if (!s.complet || s.trous.includes(c)) return; R.departs[s.id] = c; info = chemin().length ? "" : "Aucun chemin sûr depuis cette case."; maj(); return; }
  const s = perso();
  histoire.push(JSON.stringify(s)); if (histoire.length > 60) histoire.shift();
  const ch = chemin(), sans = k => { s[k] = s[k].filter(x => x !== c); };
  if (outil === "depart" || outil === "arrivee") { s[outil] = c; sans("trous"); sans("decor"); }
  else if (outil === "trou") { s.trous = bascule(s.trous, c); sans("surs"); sans("decor"); }
  else if (outil === "decor") { s.decor = bascule(s.decor, c); sans("surs"); sans("trous"); }
  else if (outil === "sure") { s.surs = bascule(s.surs, c); sans("trous"); sans("decor"); }
  else if (outil === "main") s.main = bascule(s.main, c);
  else if (outil === "tombe") {                            // tout ce qui précède la chute est sûr, la case est un trou
    const i = ch.indexOf(c);
    if (i > 0) s.surs = cases(s.surs.concat(ch.slice(0, i)));
    sans("surs"); if (!s.trous.includes(c)) s.trous.push(c);
    if (s.main.includes(c)) s.main = [];
  }
  if (outil === "depart") outil = "arrivee"; else if (outil === "arrivee") outil = "tombe";
  info = ""; maj();
}
const bouton = (t, f, classe, titre) => { const b = el("button", classe || "am-petit", t); b.type = "button"; if (titre) b.title = titre; b.addEventListener("click", f); return b; };
const choisir = id => { R.salle = id; R.chemin = 0; histoire = []; info = ""; if (mode === "modifier" && !perso()) mode = "jeu"; maj(); };
function creer(base, texte) { const s = nettoyer(base); R.perso.push(s); choisir(s.id); outil = s.depart >= 0 ? "trou" : "depart"; info = texte || ""; afficher(); }

function blocSalle() {
  const z = el("section", "tr-salle"), sel = document.createElement("select"); sel.setAttribute("aria-label", "Salle");
  const g1 = document.createElement("optgroup"), g2 = document.createElement("optgroup"); g1.label = "Salles connues"; g2.label = "Mes salles";
  M.SALLES.forEach(s => g1.appendChild(new Option(s.nom + " " + s.pos, s.id))); R.perso.forEach(s => g2.appendChild(new Option(s.nom, s.id)));
  sel.append(g1); if (R.perso.length) sel.append(g2);
  sel.value = salle().id; sel.addEventListener("change", () => choisir(sel.value));
  z.append(sel, bouton("Nouvelle salle", () => creer({ nom: "Salle " + (R.perso.length + 1) }, "Place d'abord la case de départ, puis l'arrivée."), "am-petit", "Pour une salle qui n'est pas dans la liste"));
  const s = salle();
  if (s.chemins && s.chemins.length > 1) { const m = el("div", "am-modes tr-large"); s.chemins.forEach(([n], i) => m.appendChild(bouton(n, () => { R.chemin = i; maj(); }, "am-petit" + (R.chemin === i ? " actif" : "")))); z.appendChild(m); }
  if (s.note) z.appendChild(el("p", "am-note tr-large", s.note));
  if (s.complet) {
    z.appendChild(el("p", (departDe(s) < 0 ? "am-alerte" : "am-note") + " tr-large", departDe(s) < 0 ? "Clique sur le plan, là où est ton personnage." : "Clique sur le plan pour partir d'une autre case."));
    if (R.departs[s.id] >= 0) z.appendChild(bouton(uneCase(s.depart) >= 0 || s.chemins ? "Départ habituel" : "Effacer le départ", () => { delete R.departs[s.id]; info = ""; maj(); }));
  }
  return z;
}
function blocHud() {
  const z = el("section", "am-consigne"), a = el("div", "am-actions");
  a.append(bouton(mode ? "Masquer le chemin" : "Afficher sur le jeu", () => { hud(mode ? "" : "jeu"); afficher(); }, "am-bouton am-principal"),
    bouton(mode === "placer" ? "Terminer" : "Placer", () => { hud(mode === "placer" ? "jeu" : "placer"); afficher(); }, "am-bouton" + (mode === "placer" ? " actif" : ""), "Déplacer et agrandir le chemin sur le jeu"));
  z.appendChild(a);
  if (mode === "placer") {
    z.appendChild(el("p", "am-note", "Fais coïncider la grille avec les cases du jeu (dans Dofus, Maj + & affiche la grille). Une seule fois suffit : toutes les salles ont la même grille."));
    const r = el("div", "am-modes"), pas = (t, v, titre) => { const b = bouton(t, e => { const k = e.shiftKey ? 10 : 1; envoyer("hud-bouger:" + v.map(x => x * k).join(",")); }, "am-petit", titre + " (Maj : 10 pixels)"); b.setAttribute("aria-label", titre); r.appendChild(b); };
    pas("←", [-1, 0, 0], "À gauche"); pas("→", [1, 0, 0], "À droite"); pas("↑", [0, -1, 0], "En haut"); pas("↓", [0, 1, 0], "En bas"); pas("−", [0, 0, -2], "Plus petit"); pas("+", [0, 0, 2], "Plus grand");
    r.appendChild(bouton("Recentrer sur le jeu", () => envoyer("hud-recentrer"), "am-petit", "Oublie ton réglage et reprend la position calculée d'après la fenêtre de Dofus"));
    z.appendChild(r);
  } else z.appendChild(el("p", "am-note", mode && !jeuVisible ? "La fenêtre de Dofus est fermée, réduite ou recouverte : le chemin reviendra avec elle." : mode === "jeu" ? "Les clics traversent le chemin et vont au jeu. Clique chaque case dans l'ordre, sans courir." : "Le chemin se pose sur le jeu, tout le reste est transparent."));
  return z;
}
function blocOptions() {
  const z = el("div", "tr-options"), op = document.createElement("input"), co = document.createElement("input");
  op.type = "range"; op.min = 20; op.max = 100; op.step = 5; op.value = R.opacite * 100; op.addEventListener("input", () => { R.opacite = op.value / 100; garder(); if (mode) hud(); });
  co.type = "color"; co.value = R.couleur; co.addEventListener("change", () => { R.couleur = co.value; maj(); });
  const lab = (t, x) => { const l = el("label", ""); l.append(t + " ", x); z.appendChild(l); };
  const coche = (t, k) => { const x = document.createElement("input"); x.type = "checkbox"; x.checked = R[k]; x.addEventListener("change", () => { R[k] = x.checked; maj(); }); const l = el("label", ""); l.append(x, " " + t); z.appendChild(l); };
  lab("Opacité", op); lab("Couleur", co); coche("Numéros", "numeros"); coche("Trous", "voirTrous");
  return z;
}
function blocEditeur() {
  const s = perso(), z = el("section", "tr-edit");
  if (!s) { z.appendChild(bouton("Corriger cette salle", () => { const b = salle(), ch = chemin(); creer({ nom: b.nom + " (corrigée)", trous: b.trous, decor: Array.from({ length: 560 }, (_, c) => c).filter(c => !b.sol.includes(c)).concat(b.doute || []), surs: b.trous.length ? [] : ch, depart: ch[0], arrivee: ch.length ? ch[ch.length - 1] : b.arrivee, main: ch }, "Copie modifiable créée."); }, "am-petit", "Crée une copie que tu peux modifier")); z.appendChild(bouton("Importer un code", importer)); return z; }
  const nom = document.createElement("input"); nom.value = s.nom; nom.maxLength = 60; nom.setAttribute("aria-label", "Nom de la salle"); nom.addEventListener("change", () => { s.nom = nom.value.trim() || "Ma salle"; maj(); });
  const m = el("div", "am-modes");
  [["depart", "Départ"], ["arrivee", "Arrivée"], ["tombe", "Je suis tombé ici"], ["trou", "Trou"], ["decor", "Mur ou décor"], ["sure", "Case sûre"], ["main", "Tracer à la main"]].forEach(([k, t]) => { const b = bouton(t, () => { outil = k; afficher(); }, "am-petit" + (outil === k ? " actif" : "")); b.setAttribute("aria-pressed", String(outil === k)); m.appendChild(b); });
  const aide = { depart: "Clique sur la case où tu arrives dans la salle.", arrivee: "Clique sur la case de sortie.", tombe: "Suis le chemin proposé. Si tu tombes, clique sur la case fautive : celles d'avant deviennent sûres et un autre chemin est calculé.", trou: "Clique sur un trou visible pour l'éviter.", decor: "Clique sur les cases où l'on ne peut pas marcher.", sure: "Clique sur une case où tu as déjà marché sans tomber.", main: "Clique les cases dans l'ordre : ce tracé remplace le chemin calculé." };
  const r = el("div", "am-modes");
  r.append(bouton(mode === "modifier" ? "Rendre les clics au jeu" : "Cliquer sur le jeu", () => { hud(mode === "modifier" ? "jeu" : "modifier"); afficher(); }, "am-petit" + (mode === "modifier" ? " actif" : ""), "Indique les cases directement par-dessus le jeu"),
    bouton("Je suis arrivé", () => { s.surs = cases(s.surs.concat(chemin())); info = "Chemin retenu : toutes ses cases sont sûres."; maj(); }, "am-petit", "Retient tout le chemin comme sûr"));
  const an = bouton("Annuler", () => { Object.assign(s, JSON.parse(histoire.pop())); maj(); }); an.disabled = !histoire.length; r.appendChild(an);
  if (s.main.length) r.appendChild(bouton("Effacer le tracé", () => { histoire.push(JSON.stringify(s)); s.main = []; maj(); }));
  const fin = el("div", "am-modes");
  fin.append(bouton("Copier le code", () => { const x = Object.assign({}, s); delete x.id; navigator.clipboard.writeText(PREFIXE + btoa(unescape(encodeURIComponent(JSON.stringify(x))))).then(() => { info = "Code copié : il suffit de le coller à un ami."; afficher(); }, () => { info = "Copie impossible."; afficher(); }); }), bouton("Importer un code", importer));
  let sur = false; const sup = bouton("Supprimer", () => { if (!sur) { sur = true; sup.textContent = "Confirmer ?"; return; } R.perso = R.perso.filter(x => x !== s); choisir(M.SALLES[0].id); }); fin.appendChild(sup);
  z.append(nom, m, el("p", "am-note", aide[outil]), r, fin);
  if (s.depart >= 0 && s.arrivee >= 0 && !chemin().length) z.appendChild(el("p", "am-alerte", "Aucun chemin possible avec ces trous : retire une case notée par erreur."));
  return z;
}
function importer() {
  const z = el("div", "tr-import"), t = document.createElement("input"); t.placeholder = "Colle le code ici"; t.setAttribute("aria-label", "Code de la salle");
  z.append(t, bouton("Importer", () => {
    try { const c = t.value.trim(); if (!c.startsWith(PREFIXE)) throw 0; creer(JSON.parse(decodeURIComponent(escape(atob(c.slice(PREFIXE.length))))), "Salle importée."); }
    catch (_) { info = "Ce code n'est pas celui d'une salle."; afficher(); }
  }));
  page.querySelector(".tr-edit").replaceChildren(z); t.focus();
}
function afficher() {
  const haut = page.scrollTop, tete = el("header", "am-tete"), t = el("div", "");
  t.append(el("h1", "", "Salles à trous"), el("small", "", "Le bon chemin, posé sur le jeu")); tete.appendChild(t);
  const boite = el("div", "am-boite tr-carte"); boite.appendChild(M.dessiner(dessin(true), perso() || salle().complet ? clic : null));
  const i = el("p", "am-alerte", info); i.setAttribute("role", "status"); i.hidden = !info;
  page.replaceChildren(tete, blocSalle(), blocHud(), blocOptions(), boite, i, blocEditeur(), boutonRapport(envoyer, "donjon", { sujet: "Salles à trous" }));
  page.scrollTop = haut;
}
if (pont) pont.addEventListener("message", e => {
  let m; try { m = JSON.parse(e.data); } catch (_) { return; }
  if (m.type === "trous-etat") { appliquerThemePage(m.theme); if (m.salle && M.SALLES.some(s => s.id === m.salle)) choisir(m.salle); }
  else if (m.type === "hud-clic") clic(m.c);
  else if (m.type === "hud-jeu") { jeuVisible = m.visible; afficher(); }
  else if (m.type === "hud-fini") { hud("jeu"); afficher(); }
  else if (m.type === "hud-ferme") { mode = ""; afficher(); }
});
afficher();
envoyer("outil-pret");
