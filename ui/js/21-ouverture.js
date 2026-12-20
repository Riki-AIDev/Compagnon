/* ═══ Écran d'ouverture : le logo et le titre, en fondu, pendant 2 s (demande de l'utilisateur : plus de barre ni de texte de chargement) ═══ */
const DEBUT_SPLASH = Date.now();
const DUREE_INTRO = 2000;                      // durée du logo à l'écran
(function () {
  const logo = document.querySelector(".logo-dofus");
  if (logo) document.getElementById("splash-logo").innerHTML = logo.outerHTML.replace(/dofus-corps/g, "dofus-corps-splash");
  setTimeout(() => { if (!majAutoEnCours) fermerSplash(); }, 8000);            // filet de sécurité : ne jamais rester bloqué sur l'écran d'ouverture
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
  setTimeout(() => { s.classList.add("fini"); setTimeout(() => s.remove(), 900); }, Math.max(0, DUREE_INTRO - (Date.now() - DEBUT_SPLASH)));
}

/* Portrait de l'Assistant : ui\img\assistant.png, sinon assets\assistant.png, sinon médaillon neutre */
(function () {
  const img = document.querySelector(".assistant-photo img");
  if (img) imageAssistant(img);
})();
