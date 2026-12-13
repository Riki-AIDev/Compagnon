/* ═══ Encyclopédie : quêtes répétables (quotidiennes, hebdomadaires…) ═══ */
let repSelectionnee = null;
const typeObjectif = t => t === 1 ? "quotidien" : "hebdo";
const libelleFrequence = t => t === 1 ? "quotidienne" : t === 2 ? "hebdomadaire" : "répétable";
function afficherRepetables() {
  const liste = document.getElementById("liste-rep");
  if (!liste) return;
  const fiche = document.getElementById("fiche-rep");
  liste.replaceChildren();
  const toutes = (referentielQuetes && referentielQuetes.repetables) || [];
  if (!toutes.length) {
    liste.appendChild(el("li", "vide", "Aucune quête répétable enregistrée. Lance l'import des quêtes dans les Paramètres."));
    fiche.replaceChildren(el("p", "vide", "Sélectionne une quête pour voir sa solution."));
    return;
  }
  const terme = norm(document.getElementById("recherche-rep").value);
  const filtre = document.getElementById("filtre-rep").value;
  const evt = document.getElementById("rep-evenements").checked;
  const visibles = toutes.filter(q => (evt || !q.evt) && (!terme || norm(q.nom).includes(terme))
    && (filtre === "tous" || (filtre === "autres" ? q.type > 2 || q.type === 0 : q.type === Number(filtre))));
  if (!visibles.length) liste.appendChild(el("li", "vide", "Aucune quête ne correspond."));
  visibles.slice(0, 300).forEach(q => {
    const li = el("li", "");
    const b = el("button", "ligne-donjon" + (q.id === repSelectionnee ? " actif" : ""));
    b.type = "button";
    b.append(el("span", "", q.nom), el("small", "", libelleFrequence(q.type) + (q.niveau ? " · niv. " + q.niveau : "") + (q.evt ? " · événement" : "")));
    b.addEventListener("click", () => { repSelectionnee = q.id; afficherRepetables(); });
    li.appendChild(b); liste.appendChild(li);
  });
  if (visibles.length > 300) liste.appendChild(el("li", "vide", "… affine la recherche pour voir les " + (visibles.length - 300) + " autres."));
  fiche.replaceChildren();
  const q = toutes.find(x => x.id === repSelectionnee);
  if (!q) { fiche.appendChild(el("p", "vide", "Sélectionne une quête pour voir sa solution.")); return; }
  const tete = el("div", "fiche-rep-entete");
  const titre = el("div", "");
  titre.append(el("h3", "", q.nom), el("p", "note", libelleFrequence(q.type) + (q.niveau ? " · niveau " + q.niveau : "") + (q.evt ? " · événement" : "")));
  const type = typeObjectif(q.type);
  const deja = etat.objectifs.some(o => o.queteId === q.id);
  const ajout = el("button", "bouton-petit", deja ? "Déjà dans Objectifs" : "Ajouter aux Objectifs (" + (type === "quotidien" ? "quotidiens" : type === "hebdo" ? "hebdomadaires" : "sur déclencheur") + ")");
  ajout.type = "button"; ajout.disabled = deja;
  ajout.addEventListener("click", () => {
    etat.objectifs.push({ id: uid(), texte: q.nom, queteId: q.id, type, fait: false });
    afficherListe(type); majJauge(type); sauver(); afficherRepetables();
  });
  tete.append(titre, ajout);
  fiche.appendChild(tete);
  if (q.quete && q.quete.etapes && q.quete.etapes.length) { const sol = solutionQuete(q.quete); sol.open = true; fiche.appendChild(sol); }
  else fiche.appendChild(el("p", "vide", "Solution indisponible : relance l'import des quêtes dans les Paramètres."));
}
["recherche-rep", "filtre-rep", "rep-evenements"].forEach(id => document.getElementById(id).addEventListener("input", afficherRepetables));
