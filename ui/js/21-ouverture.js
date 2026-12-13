/* ═══ Écran d'ouverture : logo + titre, fermé quand les données sont chargées (affiché au moins 2 s, et 1 s sur « Prêt ») ═══ */
const DEBUT_SPLASH = Date.now();
let majAppliEnCours = false;                   // téléchargement et installation d’une nouvelle version de Compagnon en cours
const DUREE_INTRO = 2000;                      // fin des animations du logo, du titre et de la barre (≈ 1,6 s) + marge
(function () {
  const logo = document.querySelector(".logo-dofus");
  if (logo) document.getElementById("splash-logo").innerHTML = logo.outerHTML.replace(/dofus-corps/g, "dofus-corps-splash");
  setTimeout(() => etapeSplash(10, "Préparation de l'interface…"), 700);
  const filet = () => { if (majAppliEnCours) setTimeout(filet, 2000); else if (!majAutoEnCours) fermerSplash(); };
  setTimeout(filet, 8000);            // filet de sécurité : ne jamais rester bloqué sur l’écran d’ouverture (sauf pendant la mise à jour de Compagnon)
})();
function etapeSplash(pct, texte) {
  const r = document.getElementById("splash-remplissage"), t = document.getElementById("splash-texte");
  if (!r) return;
  const actuel = parseFloat(r.style.width) || 0;
  if (pct >= actuel) { r.style.width = pct + "%"; if (texte) t.textContent = texte; }
}
function fermerSplash() {
  const s = document.getElementById("splash");
  if (!s || s.classList.contains("fini")) return;
  setTimeout(() => { s.classList.add("fini"); setTimeout(() => s.remove(), 900); }, Math.max(1000, 2000 - (Date.now() - DEBUT_SPLASH)));
}

/* Portrait de l'Assistant : médaillon neutre tant que assets\assistant.png n'existe pas */
(function () {
  const img = document.querySelector(".assistant-photo img");
  if (!img) return;
  const secours = () => { if (img.isConnected) img.replaceWith(avatarAssistantParDefaut()); };
  if (img.complete && img.naturalWidth === 0) secours(); else img.addEventListener("error", secours);
})();
