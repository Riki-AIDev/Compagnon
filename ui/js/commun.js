/* Fonctions partagées par l'interface principale et les fenêtres détachées (chasse, solution, outils). Aucune dépendance. */
/* Dossier des images gardées sur le PC : ..\assets avec AutoHotkey, servi par Rust (adresse assets.localhost) avec Tauri */
const RACINE_ASSETS = window.RACINE_ASSETS || "../assets/";
function el(balise, classe, texte) {
  const n = document.createElement(balise);
  if (classe) n.className = classe;
  if (texte !== undefined) n.textContent = texte;
  return n;
}
const norm = s => String(s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
const THEMES_PAGE = ["ardoise", "emeraude", "turquoise", "pourpre", "ivoire", "ebene"];
const appliquerThemePage = id => { document.body.dataset.theme = THEMES_PAGE.includes(id) ? id : "ardoise"; };
/* Essaie chaque adresse dans l'ordre (copie locale, puis DofusDB) ; echec() si aucune ne répond */
function chargerSources(img, sources, echec) {
  const l = [].concat(sources || []).filter(Boolean);
  let k = 0;
  const suite = () => { if (k < l.length) img.src = l[k++]; else echec(); };
  img.addEventListener("error", suite);
  suite();
}
function copierSecours(texte) {
  const t = document.createElement("textarea");
  t.value = texte; t.style.position = "fixed"; t.style.opacity = "0";
  document.body.appendChild(t); t.select();
  try { document.execCommand("copy"); } catch (_) { /* rien */ }
  t.remove();
}
function copierTexte(texte) {
  if (navigator.clipboard && navigator.clipboard.writeText) {
    return navigator.clipboard.writeText(texte).catch(() => copierSecours(texte));
  }
  return Promise.resolve(copierSecours(texte));
}
// Coordonnées cliquables : copie la commande à coller dans le jeu
function boutonCoord(x, y, libelle) {
  const commande = "/travel " + x + "," + y;
  const b = el("button", "coord", (libelle ? libelle + " " : "") + "[" + x + ", " + y + "]");
  b.type = "button";
  b.title = "Cliquer pour copier : " + commande;
  b.addEventListener("click", ev => {
    ev.preventDefault(); ev.stopPropagation();
    copierTexte(commande);
    const avant = b.textContent;
    b.textContent = "Copié !"; b.classList.add("copie");
    setTimeout(() => { b.textContent = avant; b.classList.remove("copie"); }, 1200);
  });
  return b;
}
function texteGras(parent, texte) {
  String(texte || "").split("**").forEach((morceau, i) => {
    if (!morceau) return;
    if (i % 2) parent.appendChild(el("strong", "", morceau)); else parent.append(morceau);
  });
}
