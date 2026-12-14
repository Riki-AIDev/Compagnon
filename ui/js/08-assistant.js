/* ═══ Conseiller d'aventure ═══ */
function persoReference() {
  const choisi = etat.groupe.find(p => p.id === etat.referenceId);
  if (choisi) return choisi;
  return etat.groupe.reduce((m, p) => (!m || (Number(p.niveau) || 0) < (Number(m.niveau) || 0)) ? p : m, null);
}
function majSelectReference() {
  const sel = document.getElementById("select-reference");
  if (!sel) return;
  const auto = persoReference();
  sel.replaceChildren(new Option("Automatique : niveau le plus bas" + (auto && !etat.groupe.some(p => p.id === etat.referenceId) ? " (" + auto.nom + ")" : ""), ""));
  etat.groupe.forEach(p => sel.appendChild(new Option(p.nom + (classeDe(p.classe) ? " · " + classeDe(p.classe).nom : "") + " (niv. " + p.niveau + ")", p.id)));
  sel.value = etat.groupe.some(p => p.id === etat.referenceId) ? etat.referenceId : "";
  // bandeau : personnage avec lequel on joue (du plus bas au plus haut niveau), et rappel au-dessus des compteurs de l'accueil
  const zone = document.getElementById("perso-actif"), choix = document.getElementById("select-perso-actif"), pour = document.getElementById("acc-pour");
  if (zone && choix) {
    const tries = [...etat.groupe].sort((a, b) => (niveauPerso(a) - niveauPerso(b)) || String(a.nom).localeCompare(String(b.nom), "fr"));
    choix.replaceChildren(...tries.map(p => new Option((p.nom || "Sans nom") + " · niv. " + p.niveau, p.id)));
    zone.hidden = !tries.length;
    if (auto) choix.value = auto.id;
  }
  if (pour) {
    pour.hidden = !auto;
    if (auto) pour.textContent = "Donjons, quêtes et monstres : progression de " + (auto.nom || "ce personnage") + " (niveau " + auto.niveau + ").";
  }
}
document.getElementById("select-perso-actif").addEventListener("change", e => choisirReference(e.target.value));
document.getElementById("select-reference").addEventListener("change", e => choisirReference(e.target.value));
/* Changer de personnage (liste « Personnage de référence » ou clic sur sa carte à l'accueil) : tout l'affichage suit sa progression */
function choisirReference(id) {
  propagerProgression();                                  // les validations du personnage précédent sont reportées avant de changer
  etat.referenceId = id;
  noterInstantaneProgression();
  sauver(); majSelectReference(); majBadgesReference();
  afficherBibliotheque(); afficherQuetes(); afficherAvis(); afficherMonstres(); afficherConseiller();
  majAccueilQuetes(); majAccueilMonstres(); majAccueilDonjons();
}

/* Donjons : classement en réalisables / bloqués par le niveau / à garder pour plus tard */
function calculerDonjons() {
  const res = { immediats: [], bloques: [], plusTard: [], termines: 0, sansSucces: 0 };
  if (!referentiel || !etat.groupe.length) return res;       // sans personnage, aucun conseil
  const ref = persoReference();                     // conseils pour le personnage sélectionné
  const niveaux = ref ? [{ nom: ref.nom, niveau: Number(ref.niveau) || 0 }] : [];
  referentiel.donjons.forEach(d => {                  // déjà triés du plus facile au plus difficile
    if (estAventure(d)) return;                       // exclus du conseiller
    const p = progressionDonjon(d);
    if (!p.total) { res.sansSucces++; return; }
    if (p.termine) { res.termines++; return; }
    if (p.semaine) { res.plusTard.push({ d, p }); return; }
    const manque = niveaux.filter(x => x.niveau < d.niveauMin);
    if (manque.length) res.bloques.push({ d, p, manque });
    else res.immediats.push({ d, p });
  });
  return res;
}
function objectifDonjons(calc) {
  const actifs = etat.conseiller.actif;
  let cible = calc.immediats.find(x => x.d.id === actifs.Donjons);
  if (!cible && calc.immediats.length) { cible = calc.immediats[0]; actifs.Donjons = cible.d.id; }
  if (!calc.immediats.length) actifs.Donjons = null;
  return cible || null;
}



/* Visuel d'un donjon : image propre au donjon si connue, sinon icône d'un de ses succès */
function imageDonjon(d) {
  if (d.img) return d.img;
  const s = (d.succes || []).find(x => !x.duo && x.img) || (d.succes || []).find(x => x.img);
  return s ? s.img : "";
}
function iconeDonjon(d, taille) {
  const boite = el("span", "icone-donjon " + (taille || "petite"));
  const url = imageDonjon(d);
  const secours = () => { boite.replaceChildren(el("span", "icone-secours", "🏰")); };
  if (!url) { secours(); return boite; }
  const img = document.createElement("img");
  img.alt = ""; img.loading = "lazy";
  chargerImage(img, url, secours);
  boite.appendChild(img);
  return boite;
}

const CHALLENGES = new Map([[1, "Zombie"], [2, "Statue"], [3, "Premier"], [4, "Dernier"], [5, "Économe"], [6, "Versatile"], [8, "Nomade"], [9, "Barbare"], [10, "Ordonné"], [11, "Mystique des éléments"], [17, "Intouchable"], [19, "Mains propres"], [20, "Élémentaire"], [25, "Désordonné"], [30, "Les petits d'abord"], [31, "Focus"], [32, "Élitiste"], [33, "Survivant"], [34, "Imprévisible"], [35, "Tueur à gages"], [36, "Hardi"], [37, "Collant"], [38, "Blitzkrieg"], [39, "Misanthrope"], [40, "Prudent"], [42, "Deux pour le prix d'un"], [44, "Partage"], [45, "Duel"], [46, "Chacun son monstre"], [51, "Bombombragogo"], [52, "Mutinerie kwapa"], [53, "Mutinerie du Sarkapwane"], [54, "Mutinerie de la Kokom"], [55, "Mutinerie de l'Akakwa"], [56, "Mutinerie du Betto"], [57, "Ami des Bombombres"], [58, "Kwaboom 2 en 1"], [59, "Rien ne sert de se cacher"], [60, "Ultra instinct"], [61, "Combat rapproché"], [62, "J'y suis, j'y reste"], [63, "Feu l'artifice"], [64, "Distance de sécurité"], [65, "Voyage en terrain kouïu"], [66, "La contre-poterie"], [67, "M et Mme Samovar ont un fils..."], [68, "Le jardin que pierre a bâti"], [69, "Le Sein-Supplice"], [70, "Images du monde flottant"], [71, "D'une pierre deux kouï"], [72, "Le Kin-Fu d'abord"], [73, "Le Kang-Fu d'abord"], [74, "Armure des vents"], [75, "Rinku meurtrier"], [76, "Contre vent contraire"], [481, "Ça va plonger chérie"], [482, "Courber l'épine"], [483, "Mémoire des éléments"], [484, "Un régime équilibré"], [489, "Madurasse Masque"], [490, "Tête dure"], [491, "Anti-kopiage"], [492, "Maître kopiste"], [493, "Tel l'esprit qui croyait prendre"], [494, "Kaokuriche"], [495, "Tsume-grozu"], [496, "Un, deux, troix, BOZU !"], [497, "Onigovrille"], [498, "Lantervalle"], [499, "Saïffe zaune"], [500, "Lune Vengeresse"], [501, "Tambour Guignon"], [502, "Mille Pétales de Cerisier"], [503, "Combat à l'aveuglette"], [504, "La Danse du Lion"], [505, "Lotus pour un"], [507, "Souffle du Printemps"], [508, "Lotus et bouche cousue"], [509, "Domakuropitmisation"], [510, "Domakurobligeance"], [511, "Dorigamise à mort"], [512, "Dorigamiséricorde"], [513, "Pas de bras, pas de tracas"], [514, "Liaison dangereuse"], [961, "Infatigable"], [962, "Sans-cœur"], [963, "En ligne et contre tous"], [964, "De la même lignée"], [965, "La diagonale du plein"], [966, "Miroir"], [967, "Tueur à vue"], [968, "Pas vu pas pris"], [969, "En ligne de mire"], [970, "J'en ai fait un pin's"], [971, "Raser les murs"], [972, "Suis-moi je te fuis, fuis-moi je te suis"], [973, "Conquérant"], [974, "Doume"], [975, "Légitime défense"], [976, "Martyr"]].map(([n, nom]) => [nom.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]/g, ""), n]));
let versionIcones = 1;
function recevoirIcones(msg) {
  const statut = document.getElementById("import-statut");
  const bouton = document.getElementById("btn-icones");
  if (msg.fin) {
    bouton.disabled = false;
    versionIcones++;
    statut.textContent = msg.message;
    afficherBibliotheque();
    rafraichirCarteImages();
    if (chaineImages) { const forcer = chaineImages !== "cat"; chaineImages = false; lancerImagesMonstres(forcer); }
  } else {
    statut.textContent = "Téléchargement des icônes : " + msg.fait + " sur " + msg.total + "…";
    rafraichirCarteImages();
  }
}
let chaineImages = false;                       // présentation : icônes des challenges, puis images des monstres
function idsIconesChallenges() {
  const connus = new Set();
  if (referentiel) referentiel.donjons.forEach(d => d.succes.forEach(s => { if (s.defi && s.defi.icone) connus.add(s.defi.icone); }));
  return [...(connus.size ? connus : new Set(CHALLENGES.values()))];
}
function lancerIcones() {
  const ids = idsIconesChallenges();
  document.getElementById("btn-icones").disabled = true;
  document.getElementById("import-statut").textContent = "Téléchargement des icônes : 0 sur " + ids.length + "…";
  rafraichirCarteImages();
  envoyer("icones:https://api.dofusdb.fr/img/challenges/|" + ids.join(","));
}
document.getElementById("btn-icones").addEventListener("click", lancerIcones);
function imageSucces(s) {
  if (s.defi && s.defi.icone) return RACINE_ASSETS + "images/challenges/" + s.defi.icone + ".png?v=" + versionIcones;
  const entre = (s.nom || "").match(/\(([^()]*)\)\s*$/);   // « Kardorim (Zombie) » : le challenge est entre parenthèses
  const cle = (entre ? entre[1] : s.nom || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]/g, "");
  const n = CHALLENGES.get(cle);
  return n ? RACINE_ASSETS + "images/challenges/" + n + ".png?v=" + versionIcones : "";
}
function nomDefi(s) {
  if (s.defi && s.defi.nom) return s.defi.nom;
  const entre = (s.nom || "").match(/\(([^()]*)\)\s*$/);
  return entre && !/^(duo|trio|quatuor|sp[ée]cial)$/i.test(entre[1]) ? entre[1] : "";
}
function descriptionSucces(s) {
  if (detailDefi(s)) return detailDefi(s);          // challenge connu : sa description remplace l'objectif
  const d = s.description || "";
  const nom = nomDefi(s);
  return d.replace(/\[challenge,\d+\]/g, nom ? "« " + nom + " »" : "demandé");
}
// Critère « ST<20 » : nombre de tours (lecture supposée : ST = tours écoulés)
function toursDefi(s) {
  if (s.defi && /\{1\}/.test(s.defi.description || "")) return "";
  const m = ((s.defi && s.defi.critere) || "").match(/ST\s*(<=|>=|<|>|=)\s*(\d+)/);
  if (!m) return "";
  const n = m[2];
  const texte = { "<": "moins de " + n + " tours", "<=": "au plus " + n + " tours", ">": "plus de " + n + " tours", ">=": "au moins " + n + " tours", "=": "exactement " + n + " tours" }[m[1]];
  return "Nombre de tours : " + texte;
}
function nombreToursDefi(s) {
  const m = ((s.defi && s.defi.critere) || "").match(/ST\s*(?:<=|>=|<|>|=)\s*(\d+)/);
  return m ? m[1] : "";
}
function detailDefi(s) {
  if (!s.defi || !s.defi.description) return "";
  return s.defi.description
    .replace(/\{0\}/g, s.defi.cible || "le monstre désigné")
    .replace(/\{1\}/g, nombreToursDefi(s) || "?");
}
function succesBossSeul(s) {
  return !s.duo && !s.defi && !/\[challenge,\d+\]/.test(s.description || "");
}
function miniatureSucces(s, d) {
  if (d && succesBossSeul(s)) {
    // même cadre que les icônes de challenge, avec l'image du donjon
    const boite = el("span", "icone-succes");
    const url = imageDonjon(d);
    const secours = () => { boite.replaceChildren(el("span", "icone-secours", "🏰")); };
    if (!url) { secours(); return boite; }
    const im = document.createElement("img");
    im.alt = ""; im.loading = "lazy";
    chargerImage(im, url, secours);
    boite.appendChild(im);
    return boite;
  }
  const url = imageSucces(s);
  if (!url) return null;
  const boite = el("span", "icone-succes");
  const im = document.createElement("img");
  im.alt = ""; im.loading = "lazy";
  im.addEventListener("error", () => { boite.replaceChildren(el("span", "icone-erreur", "!")); boite.title = "Image introuvable : " + url; });
  im.src = url;
  boite.appendChild(im);
  return boite;
}

// Difficulté en étoiles (échelle : le plus haut niveau connu dans les données, au moins 5)
function etoiles(valeur) {
  const n = Math.max(0, Math.round(Number(valeur) || 0));
  const max = Math.max(5, n, ...((referentiel && referentiel.donjons) || []).map(d => Number(d.difficulte) || 0));
  const s = el("span", "etoiles", "★".repeat(n) + "☆".repeat(max - n));
  s.title = "Difficulté " + n + " sur " + max;
  s.setAttribute("aria-label", s.title);
  return s;
}
function infosDonjon(d) {
  const p = el("p", "note");
  p.append("Niveau minimum " + d.niveauMin + " · Niveau conseillé " + d.niveauOptimal + " · ", etoiles(d.difficulte));
  return p;
}
/* Réplique de l'Assistant d'Otomaï ({perso} = personnage de référence) */
/* Répliques de l'Assistant d'Otomaï. {perso} = nom du personnage de référence (ou « aventurier »).
   Lore limité à ce qui est établi : Otomaï est alchimiste et inventeur, il a découvert l'île qui porte son nom,
   y mène ses expériences sur le vivant, a élevé Ogrest, a créé de faux Dofus Ocre et une potion contre la myxomatose. */
const REPLIQUES_ASSISTANT = [
  "Ah, te revoilà, {perso} ! Le maître est plongé dans ses fioles, mais ton carnet, lui, est à jour. Par quoi commence-t-on ?",
  "Bienvenue, {perso}. Ici, tout est expérience, même ta progression. Voyons ce qu'il te reste à accomplir.",
  "Le maître dit qu'on ne réussit une potion qu'en suivant la recette. Pour ton aventure, c'est pareil, {perso} : une étape après l'autre.",
  "Ne touche à aucune fiole, {perso}. Pour le reste, je suis à ta disposition : choisis une catégorie.",
  "L'île est un grand laboratoire, {perso}, et chaque créature qui y vit est le fruit d'une expérience. Toi, on va te trouver des objectifs sur mesure.",
  "Otomaï a découvert cette île pour y travailler en paix. Moi, je veille à ce que tu ne te perdes pas dans tes quêtes.",
  "Une bonne alchimie demande de la patience, {perso}. Une bonne progression aussi. Que veux-tu travailler ?",
  "Tiens, {perso} ! Le maître prétend avoir tout noté, mais c'est moi qui tiens les comptes. Dis-moi ce qui t'intéresse.",
  "Quelques Dofus Ocre traînent par ici, mais attention : le maître en fabrique aussi de faux. Ce n'est pas le cas de mes conseils, {perso}.",
  "Chaque grande découverte commence par une question. Quelle est la tienne aujourd'hui, {perso} ?",
  "Les expériences du maître ont donné une faune introuvable ailleurs. Ton parcours à toi mérite le même soin, {perso}.",
  "Rien ne presse, {perso}. Même la plus fameuse potion a besoin de temps pour mijoter. Que préparons-nous ?",
  "J'ai rangé tes progrès avec soin, {perso}. Il ne manque qu'une décision : quelle catégorie veux-tu travailler ?",
  "Le maître soigne les corps et les créatures, moi je soigne ton carnet. Allons-y, {perso}."
];
let indiceReplique = Math.floor(Math.random() * REPLIQUES_ASSISTANT.length);
function nouvelleReplique() {   // appelée à chaque ouverture de l'onglet : une réplique différente de la précédente
  if (REPLIQUES_ASSISTANT.length < 2) return;
  let i;
  do { i = Math.floor(Math.random() * REPLIQUES_ASSISTANT.length); } while (i === indiceReplique);
  indiceReplique = i;
}
function majReplique() {
  const t = document.getElementById("assistant-texte");
  if (!t) return;
  const ref = persoReference();
  const nom = ref && ref.nom && !/^Personnage \d+$/.test(ref.nom) ? ref.nom : "aventurier";   // nom par défaut : « aventurier »
  t.textContent = REPLIQUES_ASSISTANT[indiceReplique].split("{perso}").join(nom);
}

/* Assistant, catégorie Exploration : un avis de recherche pas encore capturé, avec la même fiche que dans l'Encyclopédie */
function contenuExploration() {
  const out = [];
  if (!referentielQuetes) { out.push(el("p", "vide", "Importe d'abord les quêtes (Paramètres).")); return out; }
  if (!etat.groupe.length) { out.push(el("p", "vide", "Ajoute tes personnages (Paramètres, Mon groupe) pour que je te propose un avis à ta portée.")); return out; }
  const { entrees } = bestiaireAvis();
  if (!entrees.length) { out.push(el("p", "vide", "Aucun avis de recherche enregistré. Lance l'import des quêtes dans les Paramètres.")); return out; }
  // niveau de référence : celui du personnage sélectionné
  const moyenne = niveauReference();
  const niveauAvis = e => Math.max(0, ...e.quetes.map(q => q.niveau || 0));
  // seuls les avis dont la carte a au moins un fragment lâché par un monstre
  const avecFragments = e => !!(e.chasse && (e.chasse.fragments || []).some(fr => (fr.monstres || []).length));
  const restants = entrees.filter(e => avecFragments(e) && !entreeFaite(e));
  const cands = restants.filter(e => niveauAvis(e) <= moyenne);
  const actifs = etat.conseiller.actif;
  let e = entrees.find(x => x.cle === actifs.Exploration && avecFragments(x) && !entreeFaite(x));
  if (!e) { e = cands.length ? cands[Math.floor(Math.random() * cands.length)] : null; actifs.Exploration = e ? e.cle : null; if (e) sauver(); }   // tirage au sort
  if (!e) {
    out.push(el("p", "vide", restants.length
      ? "Il reste " + restants.length + " avis avec fragments de carte, mais tous sont au-dessus du niveau de ton personnage sélectionné (" + moyenne + ")."
      : "Tous les avis de recherche avec fragments de carte sont capturés : bravo !"));
    return out;
  }
  const barre = el("div", "avis-proposition");
  barre.appendChild(el("p", "note", "Tiré au sort parmi " + cands.length + " avis à ta portée (niveau du personnage sélectionné : " + moyenne + ") · " + restants.length + " avis avec fragments restants"));
  if (cands.length > 1) {
    const autre = el("button", "bouton-petit", "🎲 Tirer un autre avis");
    autre.type = "button";
    autre.addEventListener("click", () => {
      const autres = cands.filter(x => x.cle !== e.cle);
      actifs.Exploration = autres[Math.floor(Math.random() * autres.length)].cle; sauver(); afficherConseiller();
    });
    barre.appendChild(autre);
  }
  out.push(barre);
  out.push(...construireFicheAvis(e, entrees, cle => { actifs.Exploration = cle; sauver(); afficherConseiller(); }));
  return out;
}
/* Assistant, catégorie Monstres : les succès de monstres restants, dans l'ordre de niveau */
function contenuMonstres() {
  const out = [];
  const cats = (referentielQuetes && referentielQuetes.monstres) || [];
  if (!referentielQuetes || !cats.length) { out.push(el("p", "vide", "Importe d'abord les quêtes (Paramètres) pour récupérer les succès de monstres.")); return out; }
  const restants = cats.flatMap(c => c.succes.map(s => ({ s, cat: c.nom }))).filter(x => !successMonstresFait(x.s))
    .sort((a, b) => (a.s.niveau - b.s.niveau) || (a.s.ordre - b.s.ordre) || a.s.nom.localeCompare(b.s.nom, "fr"));
  if (!restants.length) { out.push(el("p", "vide", "Tous les succès de monstres sont validés : bravo !")); return out; }
  const mini = niveauReference();
  const aPortee = mini ? restants.filter(x => x.s.niveau <= mini) : restants;
  const liste = aPortee.length ? aPortee : restants;
  const actifs = etat.conseiller.actif;
  let cible = liste.find(x => x.s.id === actifs.Monstres) || liste[0];
  actifs.Monstres = cible.s.id;
  out.push(...construireFicheMonstreSucces(cible.s));
  const suivants = liste.filter(x => x.s.id !== cible.s.id).slice(0, 6);
  if (suivants.length) {
    out.push(el("h3", "sous-titre", "Ensuite"));
    const ul = el("ul", "liste-donjons");
    suivants.forEach(({ s }) => {
      const li = el("li", ""), b = el("button", "ligne-donjon");
      b.type = "button";
      b.append(iconeSucces(s, "petite"), el("span", "nom-region", s.nom + (s.niveau ? "  ·  niv. " + s.niveau : "")),
        ...(monstresSeulementEnDonjon(s).length ? [el("span", "badge", "⚠ donjon")] : []),
        el("span", "badge", s.monstres.filter(m => cochesSucces(s)[m.id]).length + "/" + s.monstres.length));
      b.addEventListener("click", () => { actifs.Monstres = s.id; sauver(); afficherConseiller(); });
      li.appendChild(b); ul.appendChild(li);
    });
    out.push(ul);
  }
  return out;
}
function afficherConseiller() {
  majReplique();
  const reco = document.getElementById("reco");
  if (!reco) return;
  const cat = etat.conseiller.categorie;
  document.querySelectorAll("#choix-categorie button").forEach(b => b.classList.toggle("actif", b.dataset.cat === cat));

  const calc = calculerDonjons();
  const cible = objectifDonjons(calc);
  majEtapeAccueil(cible);

  const contenu = [el("h2", "", cat ? "Objectif proposé : " + cat : "Objectif proposé")];
  if (!cat) {
    contenu.push(el("p", "vide", "Choisis une catégorie pour voir la recommandation."));
  } else if (cat === "Quêtes") {
    contenu.push(...contenuQuetes());
  } else if (cat === "Exploration") {
    contenu.push(...contenuExploration());
  } else if (cat === "Monstres") {
    contenu.push(...contenuMonstres());
  } else if (cat !== "Donjons") {
    contenu.push(el("p", "vide", "Cette catégorie sera disponible prochainement : elle demande d'importer d'autres données du jeu. Ton choix est gardé."));
  } else {
    contenu.push(...contenuDonjons(calc, cible));
  }
  reco.replaceChildren(...contenu);
}

function contenuDonjons(calc, cible) {
  const out = [];
  const ref = persoReference();
  if (ref) out.push(el("p", "note", "Progression suivie : " + ref.nom + " (niveau " + ref.niveau + ")"));
  if (!referentiel) {
    out.push(el("p", "vide", "Importe d'abord la liste des donjons (Paramètres, depuis l'accueil)."));
    return out;
  }

  if (cible) {
    const bloc = el("div", "reco-objectif");
    const entete = el("div", "reco-entete");
    const titreReco = el("div", "reco-titre");
    titreReco.appendChild(el("h3", "", cible.d.nom));
    titreReco.appendChild(infosDonjon(cible.d));
    entete.append(iconeDonjon(cible.d, "grande"), titreReco);
    const fait = el("button", "bouton reco-fait", "Donjon fait cette semaine");
    fait.addEventListener("click", () => { progEcriture(cible.d.id).semaine = true; sauver(); afficherBibliotheque(); });
    if (cible.d.trousseau !== false) entete.appendChild(fait);
    bloc.appendChild(entete);
    const faits = cible.p.faits;
    const restants = cible.d.succes.filter(s => !s.duo && !faits.has(s.id));
    bloc.appendChild(el("p", "", restants.length + " succès à réaliser :"));
    const ul = el("ul", "liste-succes");
    restants.forEach(s => {
      const li = document.createElement("li");
      const etiquette = el("label", "case");
      const coche = document.createElement("input");
      coche.type = "checkbox";
      coche.addEventListener("change", () => {
        if (!coche.checked) return;
        const prog = progEcriture(cible.d.id);
        if (!prog.succes.includes(s.id)) prog.succes.push(s.id);
        sauver(); afficherBibliotheque();
      });
      const texte = el("span", "succes-texte");
      texte.appendChild(el("span", "", s.nom));
      if (descriptionSucces(s)) texte.appendChild(el("small", "", descriptionSucces(s)));
      if (toursDefi(s)) texte.appendChild(el("small", "detail-defi", toursDefi(s)));
      const mini = miniatureSucces(s, cible.d);
      etiquette.append(...[coche, mini, texte].filter(Boolean));
      li.appendChild(etiquette);
      ul.appendChild(li);
    });
    bloc.appendChild(ul);

    const actions = el("div", "reco-actions");
    const autre = el("button", "bouton", "Proposer un autre donjon");
    autre.disabled = calc.immediats.length < 2;
    autre.addEventListener("click", () => {
      const autres = calc.immediats.filter(x => x.d.id !== cible.d.id);
      etat.conseiller.actif.Donjons = autres[Math.floor(Math.random() * autres.length)].d.id;
      sauver(); afficherConseiller();
    });
    actions.append(autre);
    bloc.appendChild(actions);
    out.push(bloc);
  } else if (calc.bloques.length) {
    out.push(el("p", "vide", "Aucun donjon réalisable pour l'instant avec le niveau actuel du groupe."));
  } else if (calc.plusTard.length) {
    out.push(el("p", "vide", "Tous les donjons restants ont été faits cette semaine. Ils redeviendront disponibles au reset hebdomadaire."));
  } else {
    out.push(el("p", "vide", "Plus aucun donjon à proposer : tout est terminé."));
  }

  return out;
}

function majEtapeAccueil(cible) {
  const p = document.getElementById("acc-etape");
  if (!p) return;
  if (!referentiel) p.textContent = "Importe la liste des donjons pour recevoir des recommandations.";
  else if (cible) p.textContent = "Donjons : " + cible.d.nom + " (niveau " + cible.d.niveauMin + " minimum).";
  else p.textContent = "Aucun donjon réalisable pour le moment.";
}

document.querySelectorAll("#choix-categorie button").forEach(b => {
  b.addEventListener("click", () => {
    etat.conseiller.categorie = b.dataset.cat;
    sauver(); afficherConseiller();
  });
});

/* Image de l'Assistant d'Otomaï : ui\img\assistant.png, sinon assets\assistant.png (dossier de données), sinon un médaillon neutre */
function imageAssistant(img) {
  const sources = ["img/assistant.png", RACINE_ASSETS + "assistant.png"];
  let k = 0;
  img.addEventListener("error", () => {
    if (++k < sources.length) img.src = sources[k];
    else if (img.isConnected) img.replaceWith(avatarAssistantParDefaut());
  });
  img.src = sources[0];
}
function avatarAssistantParDefaut() {
  const d = document.createElement("div");
  d.className = "assistant-defaut";
  d.appendChild(icone("flask"));
  return d;
}
function bouftouParDefaut() {
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.setAttribute("viewBox", "0 0 76 64");
  svg.innerHTML = `
    <circle cx="38" cy="34" r="22" fill="#f1e6c8" stroke="#c9972b" stroke-width="2"/>
    <circle cx="24" cy="26" r="9" fill="#f1e6c8" stroke="#c9972b" stroke-width="2"/>
    <circle cx="52" cy="26" r="9" fill="#f1e6c8" stroke="#c9972b" stroke-width="2"/>
    <ellipse cx="38" cy="38" rx="11" ry="9" fill="#e0b979"/>
    <circle cx="33" cy="35" r="2" fill="#33220f"/><circle cx="43" cy="35" r="2" fill="#33220f"/>`;
  return svg;
}
