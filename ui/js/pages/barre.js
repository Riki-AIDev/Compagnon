/* Barre d'outils posée sur le jeu : chaque bouton ouvre ou ferme un outil. Elle ne lit rien dans le jeu. */
import { appliquerThemePage } from "../commun.js";
import "../icones.js";

const pont = window.pontCompagnon || (window.chrome && window.chrome.webview);
const envoyer = t => { if (pont) pont.postMessage(t); };
const boutons = [...document.querySelectorAll("[data-outil]")];
document.querySelectorAll("button").forEach(b => b.setAttribute("aria-label", b.title));
boutons.forEach(b => b.addEventListener("click", () => envoyer("barre-outil:" + b.dataset.outil)));
document.querySelectorAll("[data-action]").forEach(b => b.addEventListener("click", () => {
  if (b.dataset.action === "capturer") { b.disabled = true; setTimeout(() => { b.disabled = false; }, 2500); }
  envoyer("barre-" + b.dataset.action);
}));
document.getElementById("bo-poignee").addEventListener("mousedown", e => { if (e.button === 0) envoyer("barre-deplacer"); });
if (pont) pont.addEventListener("message", ev => {
  const m = typeof ev.data === "string" ? JSON.parse(ev.data) : ev.data;
  if (m.type === "theme") appliquerThemePage(m.id);
  else if (m.type === "barre-etat") boutons.forEach(b => { const o = m.ouverts.includes(b.dataset.outil); b.classList.toggle("actif", o); b.setAttribute("aria-pressed", String(o)); });
});
document.addEventListener("mouseenter", () => envoyer("barre-etat"));      // une fenêtre a pu être fermée entre-temps
envoyer("barre-pret");
