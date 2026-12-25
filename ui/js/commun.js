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
/* Essaie chaque adresse dans l'ordre (copie locale, puis DofusDB) ; echec() si aucune ne répond */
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

/* Deux liens vers la page d'une quête, dans le navigateur : Dofus pour les Noobs (guide complet, si on connaît sa page) et DofusDB.
   Les icônes viennent de chaque site ; sans réseau, leurs initiales les remplacent. */
const SITES_QUETES = {
  dpln: { nom: "Dofus pour les Noobs", court: "DN", titre: "Guide complet sur Dofus pour les Noobs", icone: "https://www.dofuspourlesnoobs.com/favicon.ico" },
  dofusdb: { nom: "DofusDB", court: "DB", titre: "Fiche de la quête sur DofusDB", icone: "https://dofusdb.fr/icons/favicon-32x32.png" }
};
export function liensQuete(id, page, envoi, avecNom) {
  const g = document.createElement("span");
  g.className = "liens-quete";
  [["dpln", page], ["dofusdb", id]].forEach(([s, v]) => {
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
