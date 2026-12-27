/* Succès dans les petites fenêtres posées sur le jeu : icône et nom ; la description vient dans une bulle au survol (ou au clavier). */
import { el, chargerSources } from "./commun.js";

let bulle = null;
export function fermerBulleSucces() { if (bulle) bulle.hidden = true; }
/* la bulle reste dans la fenêtre : sous la tuile, sinon au-dessus, sinon là où elle tient */
function montrer(cible, nom, detail) {
  if (!bulle) { bulle = el("div", "pf-bulle"); bulle.id = "pf-bulle"; bulle.setAttribute("role", "tooltip"); document.body.append(bulle); }
  bulle.replaceChildren(el("strong", "", nom), el("span", "", detail)); bulle.hidden = false;
  const c = cible.getBoundingClientRect(), h = bulle.offsetHeight, H = window.innerHeight;
  bulle.style.top = Math.max(4, c.bottom + 4 + h <= H - 4 ? c.bottom + 4 : c.top - 4 - h >= 4 ? c.top - 4 - h : H - h - 4) + "px";
}
/* bulle au survol d'un élément quelconque */
export function bulleSur(e, nom, detail) { e.tabIndex = 0; e.addEventListener("mouseenter", () => montrer(e, nom, detail)); e.addEventListener("focus", () => { if (e.matches(":focus-visible")) montrer(e, nom, detail); }); ["mouseleave", "blur"].forEach(x => e.addEventListener(x, fermerBulleSucces)); return e; }
/* x = { nom, detail, img: [adresses] } ; balise = "button" si un clic la valide */
export function tuileSucces(x, balise) {
  const t = el(balise || "span", "pf-succes"), ic = el("span", "pf-icone"), secours = () => { ic.classList.remove("defi"); ic.replaceChildren(el("span", "", "🏆")); };
  if (x.img && x.img.length) { const i = document.createElement("img"); i.alt = ""; ic.classList.toggle("defi", /\/challenges\//.test(x.img[0])); ic.append(i); chargerSources(i, x.img, secours); } else secours();
  t.append(ic, el("strong", "", x.nom));
  if (balise === "button") t.type = "button"; else t.tabIndex = 0;
  if (x.detail) {
    t.setAttribute("aria-label", x.nom + " : " + x.detail);
    t.addEventListener("mouseenter", () => montrer(t, x.nom, x.detail)); t.addEventListener("focus", () => { if (t.matches(":focus-visible")) montrer(t, x.nom, x.detail); });
    ["mouseleave", "blur"].forEach(e => t.addEventListener(e, fermerBulleSucces));
  }
  return t;
}
document.addEventListener("scroll", fermerBulleSucces, { capture: true, passive: true });
