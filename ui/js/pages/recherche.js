/* Résultats de la recherche sur le jeu, sous le champ de la barre (barre.html, barre.js) : affiche la liste ou la fiche préparée par la fenêtre principale (58-recherche-jeu.js). */
import { el, appliquerThemePage, boutonCoord, chargerSources, liensQuete } from "../commun.js";
import { corpsQuete, marquerPas, dialogues, demanderDialogues } from "../solution-corps.js";
import { tuileSucces, fermerBulleSucces } from "../succes-tuiles.js";

const pont = window.pontCompagnon || (window.chrome && window.chrome.webview);
const envoyer = t => { if (pont) pont.postMessage(t); };
const zone = document.getElementById("re");
const agir = k => envoyer("recherche-action:" + k);
function image(x) { const b = el("span", "re-img"), secours = () => b.replaceChildren(el("span", "", x.ico || "▫️")); if (x.img && x.img.length) { const i = document.createElement("img"); i.alt = ""; b.append(i); chargerSources(i, x.img, secours); } else secours(); return b; }
function bouton(texte, k, classe, titre) { const b = el("button", classe || "bouton-petit", texte); b.type = "button"; if (titre) { b.title = titre; b.setAttribute("aria-label", titre); } b.addEventListener("click", () => agir(k)); return b; }
/* après la copie d'un /travel, le clavier retourne au jeu */
function coord(c) { const s = el("span", "re-coord"); s.append(boutonCoord(c[0], c[1])); s.addEventListener("click", () => setTimeout(() => envoyer("recherche-jeu"), 250)); return s; }
function ligne(x) {
  const l = el("div", "re-ligne"), b = bouton("", x.k, "re-choix"), t = el("span", "re-texte");
  if (x.n !== undefined) b.dataset.n = x.n;
  t.append(el("strong", "", x.nom)); if (x.info) t.append(el("small", "", x.info));
  b.append(image(x), t); if (x.v) b.append(el("em", "", x.v));
  l.append(b); if (x.coord) l.append(coord(x.coord)); return l;
}
function choisir(i) { document.querySelectorAll(".re-choix").forEach(b => { const a = Number(b.dataset.n) === i && b.dataset.n !== undefined; b.classList.toggle("actif", a); if (a) b.scrollIntoView({ block: "nearest" }); }); }
/* solution d'une quête, dans la fiche ; redessinée seule quand ses dialogues arrivent */
let solution = null;
function rendreSolution() { return corpsQuete(solution.q, { atelier: id => agir("action:atelier-" + id), cocher: cocherObjectif, carte: n => agir("action:trajet-" + n) }); }
/* le dernier objectif valide la quête ; en décocher un dans une quête validée la rouvre */
function cocherObjectif(n) {
  const q = solution.q, total = q.etapes.reduce((s, e) => s + (e.objectifs || []).length, 0);
  if (n >= total) { if (!q.fait) agir("action:quete"); return; }
  if (q.fait) { agir("action:reprendre-" + n); return; }
  q.pas = n; marquerPas(solution.z, n, false); agir("action:pas-" + n);
}
function poserSolution(q) {
  const z = el("section", "solution re-solution");
  solution = { q, z }; demanderDialogues(q.id, envoyer);
  z.append(liensQuete(q.guide, envoyer, true), rendreSolution());
  z.addEventListener("click", ev => { if (ev.target.closest(".coord")) setTimeout(() => envoyer("recherche-jeu"), 250); });
  z.addEventListener("toggle", mesurer, true); z.addEventListener("load", mesurer, true);
  return z;
}
function rendre(m) {
  solution = null;
  fermerBulleSucces();
  const epingle = bouton("📌", "action:epingler", "re-outil" + (m.epingle ? " actif" : ""), m.epingle ? "Ne plus garder affiché" : "Garder affiché pendant le jeu"), fermer = bouton("✕", "action:fermer", "re-outil", "Fermer");
  if (m.fiche) {
    const f = m.fiche, tete = el("header", "re-tete"), t = el("div", "re-titres"), corps = el("div", "re-corps"), pied = el("footer", "re-pied");
    t.append(el("h1", "", f.nom), el("small", "", f.sous || ""));
    tete.append(bouton("←", "action:retour", "re-outil", "Retour"), image(f), t, epingle, fermer);
    if (f.coord && !f.solution) { const p = el("p", "re-aller", (f.coordNom || "Y aller") + " : "); p.append(coord(f.coord)); corps.append(p); }
    if (f.solution) corps.append(poserSolution(f.solution));
    f.blocs.forEach(b => {
      const s = el("section", "re-bloc"); if (b.t) s.append(el("h2", "", b.t));
      if (b.p) { const z = el("div", "re-puces"); b.p.forEach(p => { const x = el("span", p.ton || ""); if (p.i && p.i.length) { const g = document.createElement("img"); g.alt = ""; chargerSources(g, p.i, () => g.remove()); x.append(g); } x.append(p.n + " ", el("b", "", String(p.v))); z.append(x); }); s.append(z); }
      if (b.s) { const z = el("div", "pf-liste"); z.append(...b.s.map(x => tuileSucces(x))); s.append(z); }
      (b.x || []).forEach(x => s.append(el("p", "", x)));
      s.append(...(b.l || []).map(ligne)); corps.append(s);
    });
    pied.append(...f.actions.map(a => bouton(a.t, a.k)));
    zone.replaceChildren(tete, corps, pied);
  } else {
    const corps = el("div", "re-corps"), tete = el("div", "re-barre"); tete.append(el("small", "", "↑ ↓ choisir · Entrée ouvrir · Échap jeu"), epingle, fermer);
    m.groupes.forEach(g => { const s = el("section", "re-bloc"); s.append(el("h2", "", g.t + (g.plus ? " (+" + g.plus + ")" : "")), ...g.l.map(ligne)); corps.append(s); });
    if (m.vide) corps.append(el("p", "note", m.vide)); if (m.note) corps.append(el("p", "note", m.note));
    zone.replaceChildren(tete, corps); choisir(m.i);
  }
  mesurer();
}
/* hauteur que prendrait tout le contenu, quelle que soit celle de la fenêtre */
function mesurer() { const c = zone.querySelector(".re-corps"), y = c ? c.scrollTop : 0; zone.classList.add("mesure"); const h = [...zone.children].reduce((n, e) => n + e.offsetHeight, 2); zone.classList.remove("mesure"); if (c) c.scrollTop = y; envoyer("recherche-hauteur:" + h); }
document.addEventListener("keydown", ev => {
  if (zone.hidden || ev.target.id === "bo-champ") return;      // le champ a ses propres touches
  const t = { ArrowUp: "haut", ArrowDown: "bas", Escape: "echap" }[ev.key];
  if (t) { ev.preventDefault(); envoyer("recherche-touche:" + t); }
});
if (pont) pont.addEventListener("message", ev => {
  const m = typeof ev.data === "string" ? JSON.parse(ev.data) : ev.data;
  if (m.type === "recherche") { appliquerThemePage(m.theme); zone.hidden = false; rendre(m); } else if (m.type === "recherche-choix") choisir(m.i);
  else if (m.type === "quete-dialogues") {
    if (m.erreur) { dialogues.delete(m.id); return; }
    dialogues.set(m.id, m);
    if (solution && solution.q.id === m.id) { solution.z.querySelector(".solution-corps").replaceWith(rendreSolution()); mesurer(); }
  } else if (m.type === "recherche-vue" && !m.visible) {
    solution = null; fermerBulleSucces(); zone.replaceChildren(); zone.hidden = true; }
});
