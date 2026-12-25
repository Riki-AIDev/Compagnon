/* ═══ Bibliothèque des donjons ═══ */
// Les expéditions ne sont pas de vrais donjons : ni listées, ni recommandées
// Donjons « (Aventure) » : gardés dans la bibliothèque, jamais proposés par le conseiller
const estAventure = d => /\(\s*aventure\s*\)/i.test(d.nom || "");
const estExpedition = d => /exp[ée]dition/i.test(d.nom || "");
// Succès facultatifs (Duo, Trio, Quatuor, Compagnon) : jamais proposés, ne bloquent pas « terminé »
const ESTBONUS = /\((duo|trio|quatuor|compagnon)\)/i;
let referentiel = null;          // données du jeu importées (donjons.json)
let donjonSelectionne = null;
let exclusImport = [];
let importDonjons = [], importSucces = [], importDefis = [], importMonstres = [], donjonsGardes = [];


/* Comme les succès de monstres : un succès de donjon peut être coché à tout niveau, mais il n'est validé
   (compté, terminé, points) que si le personnage a le niveau du succès. coches = ce qui est coché ; faits = validés. */
/* Niveau réellement exigé par le jeu : l'objectif « PL>N » de DofusDB (Niveau N+1), souvent différent du « level » affiché
   (Koalaks sauvages : level 90, PL>99 ⇒ niveau 100 ; beaucoup de succès de donjons : level 100, PL>89 ⇒ 90). Lu à l'import (champ requis). */
function niveauRequisApi(s) {
  const pl = ((s && s.objectives) || []).filter(Boolean).map(o => String(o.criterion || "").match(/PL>(\d+)/)).filter(Boolean).map(m => Number(m[1]) + 1);
  return pl.length ? Math.max(...pl) : 0;
}
function niveauRequis(s) { return Number(s && s.requis) || Number(s && s.niveau) || 0; }
const succesDonjonNiveauOk = s => !(niveauRequis(s) > 0) || niveauReference() >= niveauRequis(s);
function progressionDonjon(d) {
  const prog = progActive().donjons[d.id] || { semaine: false, succes: [] };
  const coches = new Set(prog.succes);
  const faits = new Set(d.succes.filter(s => coches.has(s.id) && succesDonjonNiveauOk(s)).map(s => s.id));
  const reco = d.succes.filter(s => !s.duo);          // les succès Duo ne comptent pas
  const nb = reco.filter(s => faits.has(s.id)).length;
  const duoRestants = d.succes.filter(s => s.duo && !faits.has(s.id)).length;
  const termine = reco.length > 0 && nb === reco.length;
  const attente = d.succes.filter(s => coches.has(s.id) && !faits.has(s.id));      // cochés, en attente du niveau
  const tousCoches = reco.length > 0 && reco.every(s => coches.has(s.id));        // plus rien à faire dans le donjon
  return { faits, coches, attente, tousCoches, nb, total: reco.length, termine, duoRestants, completTotal: termine && duoRestants === 0, semaine: d.trousseau !== false && !!prog.semaine };
}
function progEcriture(id) {
  const dj = progActive().donjons;
  if (!dj[id]) dj[id] = { semaine: false, succes: [] };
  return dj[id];
}
const libelleEtat = p => p.termine ? (p.duoRestants ? "Bonus restant" : "Terminé") : p.semaine ? "Fait cette semaine" : "Disponible";
const classeEtat = p => p.termine ? (p.duoRestants ? "duo" : "termine") : p.semaine ? "semaine" : "";

function libelleNiveauDonjon(d) { return estAventure(d) ? "tous niveaux" : "niv. " + (niveauTrancheDonjon(d) || "?"); }
// Niveau servant au classement par tranche, comme dans le jeu : niveau du succès (le plus élevé du donjon), sinon niveau minimum du donjon
function niveauTrancheDonjon(d) {
  const niveaux = (d.succes || []).map(s => Number(s.niveau) || 0).filter(n => n > 0);
  return niveaux.length ? Math.max(...niveaux) : (Number(d.niveauMin) || 0);
}
function afficherBibliotheque() {
  const parchemin = document.querySelector(".parchemin");
  const y = parchemin.scrollTop;
  const ul = document.getElementById("liste-donjons");
  ul.replaceChildren();
  if (!referentiel) {
    const li = document.createElement("li");
    li.className = "vide";
    li.textContent = majAutoEnCours ? "Je prépare la liste des donjons, encore un instant." : "La liste n'a pas encore été importée. Lance l'import depuis les Paramètres.";
    ul.appendChild(li);
    document.getElementById("fiche-donjon").replaceChildren(ficheVide());
    majAccueilDonjons();
    afficherConseiller();
    return;
  }
  const terme = norm(document.getElementById("recherche-donjon").value);
  const filtre = document.getElementById("filtre-donjon").value;
  const bt = document.querySelector("#tranches-donjon button.actif");
  const tMin = bt ? Number(bt.dataset.min) : 0, tMax = bt ? Number(bt.dataset.max) : 999;
  const vus = new Set();
  const ordonnes = [...referentiel.donjons].sort((a, b) => (estAventure(a) - estAventure(b)) || (niveauTrancheDonjon(a) - niveauTrancheDonjon(b)) || a.nom.localeCompare(b.nom, "fr"));
  ordonnes.forEach(d => {
    const cle = d.nom + "|" + (d.succes || []).map(s => s.id).join(",");   // anciens imports : doublons identiques masqués
    if (vus.has(cle)) return; vus.add(cle);
    const p = progressionDonjon(d);
    if (terme && !norm(d.nom).includes(terme)) return;
    if (tMin > 0) { const n = niveauTrancheDonjon(d); if (n < tMin || n > tMax) return; }
    if (filtre === "disponibles" && (p.termine || p.semaine)) return;
    if (filtre === "semaine" && !(p.semaine && !p.termine)) return;
    if (filtre === "termines" && !p.completTotal) return;
    if (filtre === "duo" && !(p.termine && p.duoRestants)) return;
    const li = document.createElement("li");
    const b = document.createElement("button");
    b.className = "ligne-donjon" + (d.id === donjonSelectionne ? " actif" : "");
    const nom = document.createElement("span");
    nom.textContent = d.nom + " · " + libelleNiveauDonjon(d);
    const badge = document.createElement("span");
    badge.className = "badge " + classeEtat(p);
    badge.textContent = libelleEtat(p);
    b.append(iconeDonjon(d, "petite"), nom, badge);
    b.addEventListener("click", () => { encyHistorique = []; donjonSelectionne = d.id; afficherBibliotheque(); });
    li.appendChild(b);
    ul.appendChild(li);
  });
  if (!ul.children.length) {
    const li = document.createElement("li");
    li.className = "vide"; li.textContent = "Aucun donjon ne correspond.";
    ul.appendChild(li);
  }
  afficherFiche();
  majAccueilDonjons();
  afficherConseiller();
  parchemin.scrollTop = y;
}

function ficheVide() {
  const p = document.createElement("p");
  p.className = "vide";
  p.textContent = "Sélectionne un donjon pour voir ses succès, sa progression et son état de la semaine.";
  return p;
}

function afficherFiche() {
  const fiche = document.getElementById("fiche-donjon");
  if (donjonSelectionne == null && referentiel) {          // rien de choisi : on ouvre le donjon conseillé par l'Assistant
    const choisi = Number(objectifAssistant("donjon")), possibles = calculerDonjons().immediats, c = possibles.find(x => x.d.id === choisi) || possibles[0];
    if (c) { donjonSelectionne = c.d.id; afficherBibliotheque(); return; }   // nouveau rendu pour surligner aussi la ligne dans la liste
  }
  const d = referentiel && referentiel.donjons.find(x => x.id === donjonSelectionne);
  if (!d) { fiche.replaceChildren(ficheVide()); return; }
  const p = progressionDonjon(d);
  const contenu = [];
  const retour = typeof boutonRetourEncy === "function" ? boutonRetourEncy() : null;
  if (retour) contenu.push(retour);

  const enteteFiche = el("div", "reco-entete");
  enteteFiche.append(iconeDonjon(d, "grande"), el("h2", "", d.nom));
  contenu.push(enteteFiche);

  const infos = document.createElement("p");
  infos.className = "note";
  infos.replaceChildren(...infosDonjon(d).childNodes);
  contenu.push(infos);

  const entree = ency && ency.entrees && ency.entrees[d.id], faire = boutonFaire("donjon:" + d.id);
  if (Array.isArray(entree)) infos.append(" · Entrée ", boutonCoord(entree[0], entree[1]));
  if (faire) { const a = el("div", "ency-actions"); a.append(faire); enteteFiche.append(a); }
  const elements = blocElements(d);
  if (elements) contenu.push(elements);

  const jauge = document.createElement("div");
  jauge.className = "jauge"; jauge.style.marginTop = "10px";
  const barre = document.createElement("span");
  barre.style.width = p.total ? (100 * p.nb / p.total) + "%" : "0%";
  jauge.appendChild(barre);
  contenu.push(jauge);

  const actions = document.createElement("div");
  actions.className = "fiche-actions";
  if (p.termine) {
    const n = document.createElement("p");
    n.className = "note";
    n.textContent = p.duoRestants
      ? "Tous les succès obligatoires sont faits : ce donjon n'est plus proposé. Il reste " + p.duoRestants + " succès facultatifs (Duo, Trio, Compagnon…) à cocher à la main."
      : "Terminé définitivement : ce donjon ne sera plus proposé.";
    actions.appendChild(n);
  } else {
    if (p.attente.length) {
      const ref = persoReference(), niv = Math.max(...p.attente.map(niveauRequis));
      actions.appendChild(el("p", "note monstre-attente", (p.tousCoches ? "Tout est coché : " : "") + p.attente.length + " succès coché" + (p.attente.length > 1 ? "s" : "") + (p.attente.length > 1 ? " seront" : " sera") + " validé" + (p.attente.length > 1 ? "s" : "") + " quand " + (ref ? ref.nom : "le personnage") + " atteindra le niveau " + niv + "." + (p.tousCoches ? " Le donjon n'est plus proposé d'ici là." : "")));
    }
    if (p.semaine) {
      const n = document.createElement("p");
      n.className = "note";
      n.textContent = "En pause jusqu'au prochain reset hebdomadaire. Les succès cochés restent cochés.";
      actions.appendChild(n);
    }
  }
  contenu.push(actions);

  const ul = document.createElement("ul");
  ul.className = "liste-succes";
  if (!d.succes.length) {
    const li = document.createElement("li");
    li.className = "vide"; li.textContent = "Aucun succès lié à ce donjon dans les données importées.";
    ul.appendChild(li);
  }
  d.succes.forEach(s => {
    const li = document.createElement("li");
    const etiquette = document.createElement("label");
    etiquette.className = "case" + (p.faits.has(s.id) ? " fait" : p.coches.has(s.id) ? " attente" : "");
    const coche = document.createElement("input");
    coche.type = "checkbox"; coche.checked = p.coches.has(s.id);
    coche.addEventListener("change", () => {
      const prog = progEcriture(d.id);
      prog.succes = prog.succes.filter(id => id !== s.id);
      if (coche.checked) prog.succes.push(s.id);
      sauver(); afficherBibliotheque();
    });
    etiquette.appendChild(coche);
    const mini = miniatureSucces(s, d);
    if (mini) etiquette.appendChild(mini);
    const texte = document.createElement("span");
    texte.className = "succes-texte";
    const nom = document.createElement("span");
    nom.textContent = s.nom;
    if (s.duo) {
      const tag = document.createElement("span");
      const type = (s.nom.match(ESTBONUS) || ["", "duo"])[1];
      tag.className = "tag-duo"; tag.textContent = type.charAt(0).toUpperCase() + type.slice(1).toLowerCase() + " : jamais proposé";
      nom.appendChild(tag);
    }
    texte.appendChild(nom);
    if (p.coches.has(s.id) && !p.faits.has(s.id)) texte.appendChild(el("small", "succes-attente", "Coché : sera validé au niveau " + niveauRequis(s)));
    if (descriptionSucces(s)) {
      const desc = document.createElement("small");
      desc.textContent = descriptionSucces(s);
      texte.appendChild(desc);
    }
    if (toursDefi(s)) texte.appendChild(el("small", "detail-defi", toursDefi(s)));
    etiquette.appendChild(texte);
    const rec = vignettesRecompensesSucces(s.recompenses);
    if (rec) etiquette.appendChild(rec);
    li.appendChild(etiquette);
    ul.appendChild(li);
  });
  contenu.push(ul);
  const habitants = typeof blocMonstresDonjon === "function" ? blocMonstresDonjon(d) : null;
  if (habitants) contenu.push(habitants);
  fiche.replaceChildren(...contenu);
}

function majAccueilDonjons() {
  const barre = document.getElementById("acc-donjons-barre");
  const valeur = document.getElementById("acc-donjons-valeur");
  if (!barre || !valeur) return;
  if (!referentiel) { barre.style.width = "0%"; valeur.textContent = majAutoEnCours ? "Données en préparation…" : "Importe la liste dans les Paramètres"; return; }
  const total = referentiel.donjons.length;
  const finis = referentiel.donjons.filter(d => progressionDonjon(d).completTotal).length;
  barre.style.width = total ? (100 * finis / total) + "%" : "0%";
  valeur.textContent = finis + " sur " + total + " terminés";
}
