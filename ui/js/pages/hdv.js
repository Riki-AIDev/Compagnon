/* Prix en hôtel de vente : un bouton « prix − 1 » en face de chaque lot lu à l'écran (hdv.rs). Le clic copie seulement ; le joueur colle lui-même. */
import { el, appliquerThemePage } from "../commun.js";

const pont = window.pontCompagnon || (window.chrome && window.chrome.webview);
const envoyer = t => { if (pont) pont.postMessage(t); };
appliquerThemePage(new URLSearchParams(location.search).get("theme") || "ardoise");
const corps = document.getElementById("hv-corps"), lire = document.getElementById("hv-lire"), nb = n => n.toLocaleString("fr-FR");
lire.addEventListener("click", () => { lire.disabled = true; envoyer("hdv-lire"); });
document.getElementById("hv-fermer").addEventListener("click", () => envoyer("hdv-fermer"));
document.getElementById("hv-poignee").addEventListener("mousedown", e => { if (e.button === 0) envoyer("hdv-deplacer"); });
function bouton(l) {
  const b = el("button", "hv-prix" + (l.sur ? "" : " doute")), but = Math.max(1, l.prix - 1); b.type = "button";
  b.style.top = l.y + "px"; b.style.height = l.h + "px";
  b.append(el("strong", "", nb(but))); if (l.monstres) b.append(el("span", "hv-monstres", "×" + l.monstres));
  b.append(el("small", "", l.sur ? "copier" : "vérifie")); b.title = (l.lot ? "Lot de " + l.lot + " : " : "") + (l.monstres ? l.monstres + " monstres, " : "") + "prix lu " + nb(l.prix) + (l.sur ? "" : ", lecture incertaine : vérifie-le") + ". Clic : copier " + but;
  b.addEventListener("click", () => { envoyer("hdv-copier:" + but); corps.querySelectorAll(".copie").forEach(x => { x.classList.remove("copie"); x.lastChild.textContent = x.classList.contains("doute") ? "vérifie" : "copier"; }); b.classList.add("copie"); b.lastChild.textContent = "copié ✓"; });
  return b;
}
if (pont) pont.addEventListener("message", ev => {
  const m = typeof ev.data === "string" ? JSON.parse(ev.data) : ev.data;
  if (m.theme) appliquerThemePage(m.theme);
  if (m.type === "hdv") { lire.disabled = false; document.body.classList.toggle("pose", !!m.lignes); corps.replaceChildren(...(m.lignes ? m.lignes.map(bouton) : [el("p", "", m.message)])); }
});
envoyer("hdv-pret");
