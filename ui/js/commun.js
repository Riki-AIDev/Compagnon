/* Fonctions partagées par l'interface principale et les fenêtres détachées (chasse, solution, outils). Aucune dépendance. */
/* Dossier des images gardées sur le PC : ..\assets avec AutoHotkey, servi par Rust (adresse assets.localhost) avec Tauri */
export const RACINE_ASSETS = window.RACINE_ASSETS || "../assets/";
export function el(balise, classe, texte) {
  const n = document.createElement(balise);
  if (classe) n.className = classe;
  if (texte !== undefined) n.textContent = texte;
  return n;
}
export const norm = s => String(s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
const THEMES_PAGE = ["ardoise", "emeraude", "turquoise", "pourpre", "ivoire", "ebene"];
export const appliquerThemePage = id => { document.body.dataset.theme = THEMES_PAGE.includes(id) ? id : "ardoise"; };
/* Essaie chaque adresse dans l'ordre (copie locale, puis en ligne) ; echec() si aucune ne répond */
export function chargerSources(img, sources, echec) {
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
export function copierTexte(texte) {
  if (navigator.clipboard && navigator.clipboard.writeText) {
    return navigator.clipboard.writeText(texte).catch(() => copierSecours(texte));
  }
  return Promise.resolve(copierSecours(texte));
}
// Coordonnées cliquables : copie la commande à coller dans le jeu ; dans la fenêtre principale, un second bouton les montre sur la carte du monde
export function boutonCoord(x, y, libelle) {
  const b = boutonCopieTravel(x, y, libelle);
  return typeof carteBoutonCoord === "function" ? carteBoutonCoord(b, x, y) : b;
}
function boutonCopieTravel(x, y, libelle) {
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
export function texteGras(parent, texte) {
  String(texte || "").split("**").forEach((morceau, i) => {
    if (!morceau) return;
    if (i % 2) parent.appendChild(el("strong", "", morceau)); else parent.append(morceau);
  });
}

/* Bouton d'une fenêtre annexe : ouvre le rapport dans la fenêtre principale (71-signaler.js), déjà rempli ; plus : { genre, sujet, indice } */
export function boutonRapport(envoi, cat, plus, texte) {
  const b = el("button", "bouton-petit", texte || "⚑ Signaler ou proposer");
  b.type = "button"; b.title = "Prévenir l'auteur de Compagnon qu'une information est fausse, ou proposer un ajout, avec des captures";
  b.addEventListener("click", () => envoi("outil-action:" + JSON.stringify({ outil: "rapport", cat, ...plus })));
  return b;
}
/* Lien vers le guide complet d'une quête, dans le navigateur : Dofus pour les Noobs, si on connaît sa page.
   L'icône vient du site ; sans réseau, ses initiales la remplacent. */
const SITES_QUETES = {
  dpln: { nom: "Dofus pour les Noobs", court: "DN", titre: "Guide complet sur Dofus pour les Noobs", icone: "https://www.dofuspourlesnoobs.com/favicon.ico" }
};
export function liensQuete(page, envoi, avecNom) {
  const g = document.createElement("span");
  g.className = "liens-quete";
  [["dpln", page]].forEach(([s, v]) => {
    if (!v) return;
    const x = SITES_QUETES[s], b = document.createElement("button"), i = document.createElement("img");
    b.type = "button"; b.className = "lien-quete"; b.title = x.titre + " (dans ton navigateur)"; b.setAttribute("aria-label", x.titre);
    i.alt = ""; i.loading = "lazy"; i.src = x.icone;
    i.addEventListener("error", () => { const t = document.createElement("span"); t.textContent = x.court; i.replaceWith(t); });
    b.append(i, ...(avecNom ? [x.nom] : []));
    b.addEventListener("click", () => envoi("lien-site:" + s + ":" + v));
    g.append(b);
  });
  return g;
}
