/* Barre de recherche posée sur le jeu : elle envoie ce qu'on y écrit, la fenêtre principale cherche et les résultats s'affichent dans la même fenêtre (recherche.js).
   Elle ne lit rien dans le jeu. */
import { appliquerThemePage } from "../commun.js";

const pont = window.pontCompagnon || (window.chrome && window.chrome.webview);
const envoyer = t => { if (pont) pont.postMessage(t); };
const champ = document.getElementById("bo-champ"), vider = document.getElementById("bo-vider");
let minuteur = null, ouverts = false, muet = false;
document.querySelectorAll("button").forEach(b => b.setAttribute("aria-label", b.title));
const chercher = () => { clearTimeout(minuteur); vider.hidden = !champ.value; envoyer("recherche-texte:" + champ.value); };
champ.addEventListener("input", () => { vider.hidden = !champ.value; clearTimeout(minuteur); minuteur = setTimeout(chercher, 90); });
champ.addEventListener("focus", () => { if (!ouverts && !muet) chercher(); });
champ.addEventListener("mousedown", () => { if (!ouverts && document.activeElement === champ) chercher(); });
window.addEventListener("blur", () => setTimeout(() => envoyer("recherche-quitte"), 200));
champ.addEventListener("keydown", ev => {
  const t = { ArrowUp: "haut", ArrowDown: "bas", Enter: "entree", Escape: "echap" }[ev.key];
  if (!t) return;
  ev.preventDefault();
  if (t === "echap" && !ouverts) { envoyer("recherche-jeu"); return; }
  if (t === "entree") chercher();
  envoyer("recherche-touche:" + t);
});
vider.addEventListener("click", () => { champ.value = ""; chercher(); champ.focus(); });
document.getElementById("bo-fermer").addEventListener("click", () => envoyer("barre-fermer"));
document.getElementById("bo-poignee").addEventListener("mousedown", e => { if (e.button === 0) envoyer("barre-deplacer"); });
if (pont) pont.addEventListener("message", ev => {
  const m = typeof ev.data === "string" ? JSON.parse(ev.data) : ev.data;
  if (m.type === "theme") appliquerThemePage(m.id);
  else if (m.type === "barre-focus") { champ.focus(); champ.select(); chercher(); }
  else if (m.type === "recherche-vue") { ouverts = m.visible; if (!ouverts) { champ.value = ""; vider.hidden = true; if (document.hasFocus()) { muet = true; champ.focus(); muet = false; } } }
  else if (m.type === "recherche-sens") document.body.classList.toggle("vers-le-haut", m.haut);
});
envoyer("barre-pret");
