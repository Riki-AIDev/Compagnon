/* Fenêtre de confirmation avant de modifier le groupe après une capture (confirm.html). */
(function () {
  "use strict";
  const p = new URLSearchParams(location.search);
  if (/^(ardoise|emeraude|turquoise|pourpre|ivoire|ebene)$/.test(p.get("theme") || "")) document.body.dataset.theme = p.get("theme");
  const lignes = s => (s || "").split("|").join("\n");
  document.getElementById("changements").textContent = lignes(p.get("c"));
  document.getElementById("remarques").textContent = lignes(p.get("r"));
  let hauteur = 0;
  const mesurer = () => { const h = Math.ceil(document.querySelector(".boutons").getBoundingClientRect().bottom + scrollY) + 16; if (h !== hauteur && window.pontCompagnon) { hauteur = h; window.pontCompagnon.postMessage("confirmer-hauteur:" + h); } };
  addEventListener("resize", mesurer); setTimeout(mesurer, 60);
  let repondu = false;
  const repondre = ok => { if (repondu || !window.pontCompagnon) return; repondu = true; window.pontCompagnon.postMessage("confirmer-reponse:" + (ok ? "1" : "0")); };
  document.getElementById("oui").addEventListener("click", () => repondre(true));
  document.getElementById("non").addEventListener("click", () => repondre(false));
  document.addEventListener("keydown", e => { if (e.key === "Escape") repondre(false); else if (e.key === "Enter") repondre(true); });
})();
