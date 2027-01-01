/* Fenêtre transparente sur le jeu : dessine le chemin reçu de la fenêtre « Salles à trous », ou les étapes de l'aide à un combat (combat-jeu.js).
   Modes : jeu (les clics traversent), placer (déplacer et agrandir), modifier (cliquer les cases), saisie (tour d'un démon : cliquer sa case et ses cibles), survol (vérifier les PV : seul le panneau reçoit la souris). */
import { SalleTrous } from "../trous-moteur.js";

const pont = window.pontCompagnon || (window.chrome && window.chrome.webview), envoyer = t => { if (pont) pont.postMessage(t); };
const plan = document.getElementById("plan"), cadre = document.getElementById("cadre"), poignee = document.getElementById("poignee"), coin = document.getElementById("coin"), fini = document.getElementById("fini");
let mode = "jeu";
const bandeau = document.getElementById("bandeau"), prechargees = {};
/* mode « survol » : la souris va au jeu partout sauf sur le panneau, dont voici la place (en millièmes de la fenêtre) */
const placePanneau = () => requestAnimationFrame(() => { const r = bandeau.getBoundingClientRect(); envoyer("hud-panneau:" + [r.left / innerWidth, r.top / innerHeight, r.width / innerWidth, r.height / innerHeight].map(v => Math.max(0, Math.round(v * 1000))).join()); });
/* nombres à recopier depuis le jeu : [clé, nom, valeur, maximum, ennemi] ; chaque frappe est envoyée */
function champs(l) {
  const z = document.createElement("div"); z.className = "champs";
  l.forEach(([cle, nom, valeur, max, ennemi, lu]) => {
    const b = document.createElement("label"), i = document.createElement("input"); if (ennemi) b.className = "ennemi";
    i.type = "text"; i.inputMode = "numeric"; i.maxLength = 5; i.value = valeur; i.classList.toggle("lu", !!lu);
    i.addEventListener("focus", () => i.select());
    i.addEventListener("input", () => { i.value = i.value.replace(/\D/g, ""); if (i.value !== "") envoyer("hud-action:pv:" + cle + ":" + Math.min(max, Number(i.value))); });
    i.addEventListener("keydown", ev => { if (ev.key !== "Enter") return; const t = [...z.querySelectorAll("input")]; t[(t.indexOf(i) + 1) % t.length].focus(); });
    b.append(nom, i); z.append(b);
  });
  return z;
}
/* b.file : golems annoncés [[nom, classe]] ; b.boutons : [[action, texte, classe, inactif]] */
function file(l) { const z = document.createElement("div"); z.className = "file"; l.forEach(([t, c]) => { const s = document.createElement("span"); s.className = c; s.textContent = t; z.append(s); }); return z; }
function boutons(l) {
  const z = document.createElement("div"); z.className = "boutons";
  l.forEach(([action, t, c, inactif]) => { const b = document.createElement("button"); b.type = "button"; b.className = c || ""; b.textContent = t; b.disabled = !!inactif; b.addEventListener("mousedown", ev => { if (ev.button === 0 && !inactif) { ev.preventDefault(); envoyer("hud-action:" + action); } }); z.append(b); });
  return z;
}
// icône pas encore téléchargée : rien plutôt qu'une image cassée ; elle est redemandée au dessin suivant
document.addEventListener("error", ev => { if (/^(img|image)$/i.test(ev.target.tagName || "")) ev.target.style.display = "none"; }, true);
/* e.formes : [balise, attributs, texte] ; « case » = clic renvoyé avec le numéro de case, « action » = bouton */
function combat(e) {
  const s = document.createElementNS("http://www.w3.org/2000/svg", "svg"); s.setAttribute("viewBox", "0 0 870 615"); s.setAttribute("preserveAspectRatio", "none");
  e.formes.forEach(([balise, a, texte]) => {
    const n = document.createElementNS("http://www.w3.org/2000/svg", balise);
    Object.entries(a).forEach(([k, v]) => { if (k !== "case" && k !== "action") n.setAttribute(k, v); });
    if (texte !== undefined) n.textContent = texte;
    const envoi = a.case !== undefined ? "hud-clic:" + a.case : a.action ? "hud-action:" + a.action : "";
    if (envoi && mode === "saisie") { n.style.cursor = "pointer"; n.addEventListener("mousedown", ev => { if (ev.button === 0) envoyer(envoi); }); } else n.style.pointerEvents = "none";
    s.append(n);
  });
  plan.replaceChildren(s);
  (e.images || []).forEach(u => { if (!prechargees[u]) { prechargees[u] = new Image(); prechargees[u].onerror = () => { delete prechargees[u]; }; prechargees[u].src = u; } });   // icônes prêtes avant leur tour
  const cles = (e.bandeau.champs || []).map(c => c[0]).join();
  if (cles && bandeau.dataset.champs === cles) {                             // saisie en cours : la case où l'on écrit n'est pas touchée
    const l = [...bandeau.querySelectorAll(".champs input")];
    e.bandeau.champs.forEach((c, n) => { if (l[n] !== document.activeElement || c[5]) l[n].value = c[2]; l[n].classList.toggle("lu", !!c[5]); });
    bandeau.querySelector(".suite").textContent = e.bandeau.suite; placePanneau(); return;
  }
  bandeau.dataset.champs = cles;
  const b = e.bandeau, ligne = (t, c, img) => { const d = document.createElement("div"); d.className = c; if (img) { const i = document.createElement("img"); i.src = img; i.alt = ""; d.append(i); } d.append(t); return d; };
  const titre = ligne(b.titre, "titre"); if (b.compte) titre.append(ligne(b.compte, "compte"));
  bandeau.className = b.ennemi ? "ennemi" : "";
  bandeau.replaceChildren(titre, ...(b.gros || []).map(([t, img]) => ligne(t, "gros", img)), ...(b.file ? [file(b.file)] : []), ...(b.alerte ? [ligne(b.alerte, "alerte")] : []), ...(b.suite ? [ligne(b.suite, "suite")] : []), ...(cles ? [champs(b.champs)] : []), ...(b.note ? [ligne(b.note, "suite")] : []), ...(b.boutons ? [boutons(b.boutons)] : []), ligne(b.touches, "touches"));
  if (mode === "survol" || b.lire) placePanneau();
}
function montrer(e) {
  mode = e.mode;
  bandeau.hidden = !e.bandeau;
  if (e.bandeau) combat(e); else plan.replaceChildren(SalleTrous.dessiner(Object.assign({}, e, { grille: mode !== "jeu" }), mode === "modifier" ? c => envoyer("hud-clic:" + c) : null));
  cadre.hidden = mode === "jeu" || mode === "saisie" || mode === "survol"; coin.hidden = mode !== "placer";
  poignee.textContent = mode === "placer" ? "⠿ Glisse pour placer la grille sur les cases du jeu" : "Clique sur les cases · les clics ne vont pas au jeu";
  poignee.style.cursor = mode === "placer" ? "move" : "default";
}
poignee.addEventListener("mousedown", e => { if (mode === "placer" && e.button === 0) { e.preventDefault(); envoyer("hud-deplacer"); } });
fini.addEventListener("click", () => envoyer("hud-fini"));
coin.addEventListener("pointerdown", e => {
  const x0 = e.screenX, l0 = innerWidth; let dernier = 0;
  coin.setPointerCapture(e.pointerId);
  const bouge = ev => { const t = Date.now(); if (t - dernier < 30) return; dernier = t; envoyer("hud-taille:" + Math.round((l0 + ev.screenX - x0) * devicePixelRatio)); };
  coin.addEventListener("pointermove", bouge);
  coin.addEventListener("pointerup", ev => { coin.removeEventListener("pointermove", bouge); dernier = 0; bouge(ev); }, { once: true });
});
if (pont) pont.addEventListener("message", e => { let m; try { m = JSON.parse(e.data); } catch (_) { return; } if (m.type === "hud") montrer(m); });
envoyer("hud-pret");
