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
  b.append(el("strong", "", nb(but)), el("small", "", l.sur ? "copier" : "vérifie")); b.title = (l.lot ? "Lot de " + l.lot + " : " : "") + "prix lu " + nb(l.prix) + (l.sur ? "" : ", lecture incertaine : vérifie-le") + ". Clic : copier " + but;
  b.addEventListener("click", () => { envoyer("hdv-copier:" + but); corps.querySelectorAll(".copie").forEach(x => { x.classList.remove("copie"); x.lastChild.textContent = x.classList.contains("doute") ? "vérifie" : "copier"; }); b.classList.add("copie"); b.lastChild.textContent = "copié ✓"; });
  return b;
}
/* ce qui a été noté pour l'export des prix : objet, prix moyen, serveur ; un clic retire le relevé si l'objet est mal reconnu */
const pied = document.getElementById("hv-pied");
function montrerReleve(r) {
  pied.hidden = !r; pied.disabled = !r || !r.id; pied.className = "hv-pied" + (r && r.erreur ? " doute" : ""); if (!r) return;
  if (!r.id) { pied.title = r.erreur || ""; pied.replaceChildren(el("small", "", r.erreur || "Lecture de l'objet…")); return; }
  const moyen = r.prixMoyen ? "moyen " + nb(r.prixMoyen) : "prix moyen non lu";
  pied.title = r.nom + " (n° " + (r.idsPossibles || [r.id]).join(" ou ") + "), " + moyen + ", " + r.serveur + ". Mauvais objet ? Clic : retirer ce relevé";
  pied.replaceChildren(el("strong", "", "✓ " + r.nom), el("small", "", moyen), el("small", "", r.serveur));
}
pied.addEventListener("click", () => { pied.disabled = true; envoyer("hdv-retirer"); });
if (pont) pont.addEventListener("message", ev => {
  const m = typeof ev.data === "string" ? JSON.parse(ev.data) : ev.data;
  if (m.theme) appliquerThemePage(m.theme);
  if (m.type === "hdv") { lire.disabled = false; document.body.classList.toggle("pose", !!m.lignes); corps.replaceChildren(...(m.lignes ? m.lignes.map(bouton) : [el("p", "", m.message)])); montrerReleve(m.releve); }
  else if (m.type === "hdv-releve") montrerReleve(m.releve);
});
envoyer("hdv-pret");
