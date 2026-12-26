/* Notification en bas à droite de l'écran : un clic la ferme (notif.html). */
const p = new URLSearchParams(location.search);
if (/^(ardoise|emeraude|turquoise|pourpre|ivoire|ebene)$/.test(p.get("theme") || "")) document.body.dataset.theme = p.get("theme");
document.getElementById("titre").textContent = p.get("t") || "Compagnon";
document.getElementById("texte").textContent = p.get("m") || "";
// boutons facultatifs : b = [[action, texte]], c = action d'un clic ailleurs ; l'action repart vers la fenêtre principale
let boutons = []; try { boutons = JSON.parse(p.get("b") || "[]"); } catch {}
const dire = m => { if (window.pontCompagnon) window.pontCompagnon.postMessage(m); };
boutons.forEach(([action, texte]) => { const b = document.createElement("button"); b.textContent = texte; b.addEventListener("click", e => { e.stopPropagation(); dire("bouton:" + action); }); document.getElementById("boutons").append(b); });
// la fenêtre prend exactement la hauteur du texte, mesurée de nouveau quand sa taille change
let hauteur = 0;
const mesurer = () => { const h = Math.ceil(document.getElementById("contenu").getBoundingClientRect().height) + 22; if (h !== hauteur && window.pontCompagnon) { hauteur = h; window.pontCompagnon.postMessage("hauteur:" + h); } };
addEventListener("resize", mesurer); setTimeout(mesurer, 60);
document.body.addEventListener("click", () => dire(p.get("c") ? "bouton:" + p.get("c") : "fermer"));
