/* ═══ Barre d'outils sur le jeu, raccourci clavier et taille du texte ═══
   Ces réglages sont dans reglages.ini (Rust les applique) ; ici, seulement les boutons des Paramètres et de l'accueil. */
const TAILLES_TEXTE = [[100, "Normale"], [110, "Grande"], [125, "Très grande"]];
const OUTILS_BARRE = { guide: () => ouvrirGuide(), chasse: () => document.getElementById("btn-chasse").click(), dopeuls: () => ouvrirOutil("dopeuls"), moisson: () => ouvrirOutil("moisson"), trous: () => ouvrirTrous(), jour: () => ouvrirJour() };

function ouvrirDepuisBarre(outil) {
  if (!OUTILS_BARRE[outil]) return;
  OUTILS_BARRE[outil]();
  [400, 1500].forEach(d => setTimeout(() => envoyer("barre-etat"), d));        // la fenêtre met un instant à s'ouvrir
}
function recevoirBarre(msg) {
  reglages.barre = !!msg.actif;
  document.getElementById("opt-barre").checked = reglages.barre;
  if (reglages.barre) envoyer("barre-theme:" + (document.body.dataset.theme || "ardoise"));
}
function recevoirRaccourci(msg) {
  reglages.raccourci = msg.valeur; reglages.raccourciActif = true;
  document.getElementById("opt-raccourci").blur();
  afficherRaccourci(msg.erreur ? msg.erreur + " L'ancien raccourci est gardé." : "Raccourci enregistré.");
}
function afficherRaccourci(message) {
  const v = reglages.raccourci || "aucun", champ = document.getElementById("opt-raccourci");
  champ.value = v === "aucun" ? "Aucun" : v.split("+").join(" + ");
  document.getElementById("raccourci-statut").textContent = message || (reglages.raccourciActif === false ? champ.value + " est déjà utilisé par un autre logiciel : choisis-en un autre avec « Modifier »." : "");
  document.getElementById("btn-barre").title = "Une petite barre avec tous les outils, à poser sur le jeu" + (v === "aucun" ? "" : " (" + champ.value + " l'affiche ou la masque)");
}
/* Touches lues seulement quand le champ est sélectionné ; la lettre est celle du clavier utilisé (AZERTY compris) */
function lireRaccourci(ev) {
  const k = ev.keyCode, t = k >= 65 && k <= 90 || k >= 48 && k <= 57 ? String.fromCharCode(k) : k >= 112 && k <= 123 ? "F" + (k - 111) : "";
  const mods = [ev.ctrlKey && "Ctrl", ev.altKey && "Alt", ev.shiftKey && "Shift"].filter(Boolean);
  if (!t) return "";
  return mods.includes("Ctrl") || mods.includes("Alt") || t[0] === "F" && t.length > 1 ? [...mods, t].join("+") : "";
}
function afficherTailleTexte() {
  document.querySelectorAll("#choix-taille button").forEach(b => { const a = Number(b.dataset.taille) === (reglages.tailleTexte || 100); b.classList.toggle("actif", a); b.setAttribute("aria-pressed", String(a)); });
}
function afficherTailleFenetre() {
  document.querySelectorAll("#choix-mode-fenetre button").forEach(b => { const a = b.dataset.mode === (reglages.modeFenetre || "fenetre"); b.classList.toggle("actif", a); b.setAttribute("aria-pressed", String(a)); });
  document.querySelectorAll("#choix-fenetre button").forEach(b => { const a = b.dataset.taille === (reglages.tailleFenetre || "grande"); b.classList.toggle("actif", a); b.setAttribute("aria-pressed", String(a)); });
}
function afficherReglagesBarre() {
  afficherTailleFenetre();
  document.getElementById("opt-barre").checked = !!reglages.barre;
  afficherRaccourci(); afficherTailleTexte();
}
(() => {
  const q = id => document.getElementById(id);
  TAILLES_TEXTE.forEach(([n, nom]) => {
    const b = el("button", "bouton-petit", nom); b.type = "button"; b.dataset.taille = n; b.style.fontSize = Math.round(14 * n / 100) + "px";
    b.addEventListener("click", () => { reglages.tailleTexte = n; envoyer("taille-texte:" + n); afficherTailleTexte(); });
    q("choix-taille").appendChild(b);
  });
  [["grande", "Grande", "1920 × 1080"], ["moyenne", "Moyenne", "1560 × 960"], ["petite", "Petite", "1280 × 800"]].forEach(([n, nom, dim]) => {
    const b = el("button", "bouton-petit", nom + " · " + dim); b.type = "button"; b.dataset.taille = n;
    b.addEventListener("click", () => { reglages.tailleFenetre = n; reglages.modeFenetre = "fenetre"; envoyer("taille-fenetre:" + n); afficherTailleFenetre(); });
    q("choix-fenetre").appendChild(b);
  });
  [["plein", "Plein écran"], ["agrandi", "Plein écran fenêtré"], ["fenetre", "Fenêtré"]].forEach(([m, nom]) => {
    const b = el("button", "bouton-petit", nom); b.type = "button"; b.dataset.mode = m;
    b.addEventListener("click", () => { reglages.modeFenetre = m; envoyer("mode-fenetre:" + m); afficherTailleFenetre(); });
    q("choix-mode-fenetre").appendChild(b);
  });
  document.addEventListener("keydown", ev => { if (ev.key === "F11" && !ev.ctrlKey && !ev.altKey) { ev.preventDefault(); envoyer("plein-ecran-basculer"); } });
  q("btn-barre").addEventListener("click", () => {
    if (!pont) { etatLiaison("Cette fenêtre ne s'ouvre que depuis Compagnon lancé normalement"); return; }
    envoyer("barre-basculer");
  });
  q("opt-barre").addEventListener("change", () => envoyer("barre-basculer"));
  const ecouter = () => { q("opt-raccourci").value = "Appuie sur les touches…"; q("raccourci-statut").textContent = "Par exemple Ctrl + Alt + B, ou F8. Échap pour annuler."; };
  q("raccourci-modifier").addEventListener("click", () => { q("opt-raccourci").focus(); ecouter(); });
  q("opt-raccourci").addEventListener("focus", ecouter);
  q("opt-raccourci").addEventListener("blur", () => { if (q("opt-raccourci").value.endsWith("…")) afficherRaccourci(); });
  q("opt-raccourci").addEventListener("keydown", ev => {
    if (ev.key === "Escape") { ev.stopPropagation(); ev.target.blur(); return; }
    if (ev.key === "Tab") return;
    ev.preventDefault();
    if (["Control", "Alt", "Shift", "Meta", "AltGraph"].includes(ev.key)) return;
    const r = lireRaccourci(ev);
    if (r) envoyer("raccourci:" + r);
    else q("raccourci-statut").textContent = "Utilise Ctrl ou Alt avec une lettre ou un chiffre, ou une touche F1 à F12.";
  });
  q("raccourci-aucun").addEventListener("click", () => envoyer("raccourci:aucun"));
})();
