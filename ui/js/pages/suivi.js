/* Suivi d'un objectif posé sur le jeu : le contenu vient de la fenêtre principale (69-suivi-jeu.js), chaque clic y retourne. Rien n'est lu dans le jeu. */
import { el, appliquerThemePage, boutonCoord, texteGras } from "../commun.js";

const pont = window.pontCompagnon || (window.chrome && window.chrome.webview);
const envoyer = t => { if (pont) pont.postMessage(t); };
appliquerThemePage(new URLSearchParams(location.search).get("theme") || "ardoise");
const zone = document.getElementById("sv"), corps = document.getElementById("sv-corps"), mini = document.getElementById("sv-mini");
let S = null, hauteur = 0;
const agir = (a, plus) => envoyer("suivi-action:" + JSON.stringify({ a, ...plus }));
function bouton(texte, f, classe, titre) { const b = el("button", classe || "", texte); b.type = "button"; if (titre) { b.title = titre; b.setAttribute("aria-label", titre); } b.addEventListener("click", f); return b; }
function jauge(v, max) { const j = el("div", "en-jauge"), i = el("i", ""); i.style.width = Math.min(100, 100 * v / Math.max(1, max)) + "%"; j.append(i); return j; }
function lieu(l) {
  const p = el("p", "sv-lieu", (l.nom || "") + " ");
  if (Number.isFinite(l.x)) { const b = boutonCoord(l.x, l.y); b.addEventListener("click", () => setTimeout(() => envoyer("suivi-jeu"), 150)); p.append(b); }
  if (l.doute) p.append(el("small", "", " à vérifier"));
  return p;
}
/* une ligne par case : compteur (− / + / pas plus grands) ou simple case */
function ligne(k, l, seul) {
  const d = el("div", "sv-ligne" + (l.fait ? " fait" : "")), h = el("div", "sv-l-haut");
  h.append(el("span", "", l.nom || ""), el("strong", "", l.max > 1 ? l.v + " / " + l.max : l.fait ? "✓" : l.reste ? "⏳ " + l.reste : "à faire"));
  if (l.nom || (l.max > 1 && seul)) d.append(h);         // à plusieurs, le compteur est déjà sur la ligne du titre
  if (l.max > 1) d.append(jauge(l.v, l.max));
  const b = el("div", "en-boutons serre");
  if (l.max > 1) {
    const plus = n => bouton("+" + n, () => agir("plus", { k, s: l.s, n }), n === 1 ? "fort" : "", "Ajouter " + n), moins = bouton("−1", () => agir("plus", { k, s: l.s, n: -1 }), "", "Retirer 1");
    moins.disabled = !l.v; b.append(moins, plus(1));
    if (l.max >= 10) b.append(plus(4), plus(8));
  } else b.append(bouton(l.fait ? "↩ Annuler" : "✓ Fait", () => agir("plus", { k, s: l.s, n: l.fait ? -1 : 1 }), l.fait ? "" : "fort"));
  d.append(b); return d;
}
const court = B => B.fini ? "✓" : B.total > 1 ? B.faits + " / " + B.total : "à faire";
/* un élément suivi ; à plusieurs, chacun a son titre, se replie d'un clic et se retire avec ✕ */
function bloc(B, seul) {
  const d = el("section", "sv-bloc" + (B.fini ? " fini" : "")), k = B.k, plie = !seul && replies.has(k);
  if (!seul) {
    const t = el("div", "sv-b-tete"), titre = bouton("", () => { if (plie) replies.delete(k); else replies.add(k); localStorage.setItem(CLE_PLIS, JSON.stringify([...replies])); rendre(); envoyer("suivi-jeu"); }, "sv-b-titre", (plie ? "Déplier " : "Replier ") + B.titre);
    titre.setAttribute("aria-expanded", String(!plie)); titre.append(el("strong", "", B.titre), el("span", "", court(B)));
    t.append(titre, bouton("✕", () => agir("choisir", { k }), "sv-b-retirer", "Ne plus suivre " + B.titre)); d.append(t);
    if (plie) { if (B.total > 1) d.append(jauge(B.faits, B.total)); return d; }
  }
  if (B.sous) d.append(el("p", "en-titre", B.sous));
  if (B.coord) d.append(lieu(B.coord));
  if (B.lignes) d.append(...B.lignes.map(l => ligne(k, l, seul)));
  if (B.quete) {
    const q = B.quete, b = el("div", "en-boutons");
    d.append(el("p", "en-titre", B.fini ? "Quête terminée ✓" : "Objectif " + (B.faits + 1) + " sur " + B.total), jauge(B.faits, B.total));
    if (q.texte && !B.fini) { const p = el("p", "sv-etape"); texteGras(p, q.texte); d.append(p); }
    if (q.lieu && !B.fini) d.append(lieu(q.lieu));
    if (q.suite && !B.fini && seul) { const p = el("p", "sv-suite", "Ensuite : "); const s = el("span", ""); texteGras(s, q.suite); p.append(s); d.append(p); }
    if (B.faits || B.fini) b.append(bouton("‹", () => agir("retour", { k }), "sv-etroit", "Revenir à l'objectif d'avant"));
    if (!B.fini) b.append(bouton(B.faits + 1 >= B.total ? "✓ Fait, quête finie" : "✓ Fait", () => agir("fait", { k }), "fort"));
    b.append(bouton("Solution", () => agir("solution", { k }), "", "Ouvrir la solution complète"));
    d.append(b);
  }
  return d;
}
/* liste à cocher : tout ce qui peut être suivi */
function choisir() {
  const z = el("div", "sv-choix"), plein = S.choix.filter(c => c.actif).length >= S.max; let groupe = null;
  S.choix.forEach(c => {
    if (c.groupe !== groupe) { groupe = c.groupe; z.append(el("p", "en-titre", groupe)); }
    const l = el("label", ""), i = document.createElement("input"); i.type = "checkbox"; i.checked = c.actif; i.disabled = plein && !c.actif;
    i.addEventListener("change", () => agir("choisir", { k: c.k })); l.append(i, el("span", "", c.nom)); z.append(l);
  });
  if (!S.choix.length) z.append(el("p", "en-titre", "Aucun objectif à suivre : ajoute-en dans Compagnon."));
  if (plein) z.append(el("p", "en-titre", S.max + " au plus."));
  return z;
}
let choix = false;
const CLE_PLIS = "compagnon-suivi-plis", replies = new Set((() => { try { return JSON.parse(localStorage.getItem(CLE_PLIS)) || []; } catch (_) { return []; } })());
const boutonChoix = document.getElementById("sv-choisir");
boutonChoix.addEventListener("click", () => { choix = !choix; if (choix) localStorage.setItem("compagnon-suivi-mini", "0"); rendre(); envoyer("suivi-jeu"); });
function rendre() {
  if (!S) return;
  const y = zone.scrollTop, L = S.lecture, B = S.blocs || [], petit = !L && localStorage.getItem("compagnon-suivi-mini") === "1", seul = B.length === 1, titre = L ? S.titre : seul ? B[0].titre : "Suivi" + (B.length ? " (" + B.length + ")" : "");
  mini.hidden = boutonChoix.hidden = !!L;
  zone.classList.toggle("mini", petit); mini.textContent = petit ? "▴" : "▾"; mini.setAttribute("aria-expanded", String(!petit));
  document.getElementById("sv-titre").textContent = titre; document.getElementById("sv-titre").title = titre;
  const liste = !L && !petit && (choix || !B.length), out = [];
  boutonChoix.classList.toggle("actif", liste); boutonChoix.setAttribute("aria-expanded", String(liste));
  if (L) {
    const b = el("div", "en-boutons"), lire = bouton(L.bouton, () => agir("lire"), "fort", "Une seule copie de l'écran, maintenant"); lire.disabled = L.occupe;
    b.append(lire); if (L.finir) b.append(bouton("Terminer", () => agir("finir"), "", "Vérifier les missions lues dans Compagnon"));
    out.push(el("p", "sv-etape", L.texte), el("p", "sv-court", S.faits + " / " + S.total), jauge(S.faits, S.total), b);
  } else if (petit) {
    B.forEach(x => { const l = el("div", "sv-l-mini" + (x.fini ? " fini" : "")); if (!seul) l.append(el("span", "", x.titre)); l.append(el("strong", "", x.fini && seul ? "Terminé ✓" : court(x))); out.push(l); if (x.total > 1) out.push(jauge(x.faits, x.total)); });
    if (!B.length) out.push(el("p", "sv-court", "Rien de choisi"));
  } else if (liste) out.push(choisir(), bouton("Terminé", () => { choix = false; rendre(); envoyer("suivi-jeu"); }, "fort"));
  else out.push(...B.map(x => bloc(x, seul)));
  corps.replaceChildren(...out); mesurer(); zone.scrollTop = y;
}
function mesurer() { const h = zone.offsetHeight; if (h && h !== hauteur) { hauteur = h; envoyer("suivi-hauteur:" + h); } }
mini.addEventListener("click", () => { localStorage.setItem("compagnon-suivi-mini", localStorage.getItem("compagnon-suivi-mini") === "1" ? "0" : "1"); rendre(); envoyer("suivi-jeu"); });
/* transparence du fond : les textes restent pleins */
const opacite = document.getElementById("sv-opacite"), CLE = "compagnon-suivi-transparence", poser = () => zone.style.setProperty("--plein", 100 - Number(opacite.value) + "%");
opacite.value = localStorage.getItem(CLE) || "45"; poser();
opacite.addEventListener("input", () => { poser(); localStorage.setItem(CLE, opacite.value); });
opacite.addEventListener("change", () => envoyer("suivi-jeu"));
document.getElementById("sv-fermer").addEventListener("click", () => envoyer("suivi-fermer"));
document.getElementById("sv-poignee").addEventListener("mousedown", e => { if (e.button === 0) envoyer("suivi-deplacer"); });
if (pont) pont.addEventListener("message", ev => { const m = typeof ev.data === "string" ? JSON.parse(ev.data) : ev.data; if (m.type === "suivi") { S = m; appliquerThemePage(m.theme); rendre(); } });
envoyer("suivi-pret");
