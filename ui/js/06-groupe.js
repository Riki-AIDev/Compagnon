/* ═══ Groupe ═══ */
// Icônes originales (symboles + couleurs) : ce ne sont pas les illustrations officielles.
// Pour utiliser tes propres images : assets/classes/<identifiant>.png (ex. iop.png)
const CLASSES = [
  { id: "feca", breed: 1,       nom: "Féca",       symbole: "🛡️", couleur: "#5b7fa6" },
  { id: "osamodas", breed: 2,   nom: "Osamodas",   symbole: "🐉", couleur: "#6a8f3f" },
  { id: "enutrof", breed: 3,    nom: "Enutrof",    symbole: "💰", couleur: "#b58a1f" },
  { id: "sram", breed: 4,       nom: "Sram",       symbole: "🗡️", couleur: "#4a4a5e" },
  { id: "xelor", breed: 5,      nom: "Xélor",      symbole: "⏳", couleur: "#7a5aa6" },
  { id: "ecaflip", breed: 6,    nom: "Écaflip",    symbole: "🎲", couleur: "#b2542f" },
  { id: "eniripsa", breed: 7,   nom: "Eniripsa",   symbole: "💖", couleur: "#c4688f" },
  { id: "iop", breed: 8,        nom: "Iop",        symbole: "⚔️", couleur: "#b8402e" },
  { id: "cra", breed: 9,        nom: "Crâ",        symbole: "🏹", couleur: "#3f8a74" },
  { id: "sadida", breed: 10,     nom: "Sadida",     symbole: "🌿", couleur: "#4f8f3a" },
  { id: "sacrieur", breed: 11,   nom: "Sacrieur",   symbole: "🩸", couleur: "#8e2a2a" },
  { id: "pandawa", breed: 12,    nom: "Pandawa",    symbole: "🍶", couleur: "#8a7a4a" },
  { id: "roublard", breed: 13,   nom: "Roublard",   symbole: "💣", couleur: "#6b4a2e" },
  { id: "zobal", breed: 14,      nom: "Zobal",      symbole: "🎭", couleur: "#a8602f" },
  { id: "steamer", breed: 15,    nom: "Steamer",    symbole: "⚙️", couleur: "#5a6a78" },
  { id: "eliotrope", breed: 16,  nom: "Éliotrope",  symbole: "🌀", couleur: "#3a8fb0" },
  { id: "huppermage", breed: 17, nom: "Huppermage", symbole: "🔮", couleur: "#6a4fa0" },
  { id: "ouginak", breed: 18,    nom: "Ouginak",    symbole: "🐺", couleur: "#6e5a4a" },
  { id: "forgelance", breed: 20, nom: "Forgelance", symbole: "🔱", couleur: "#a0522d" },
  { id: "bellaphone", breed: 21, nom: "Bellaphone", symbole: "🎶", couleur: "#2f8f8f" }
];
const classeDe = id => CLASSES.find(c => c.id === id) || null;

const grilleGroupe = document.getElementById("grille-groupe");

function remplirMedaillon(zone, classeId) {
  const c = classeDe(classeId);
  zone.replaceChildren();
  zone.style.background = c ? c.couleur : "#8a7a5a";
  const symbole = document.createElement("span");
  symbole.textContent = c ? c.symbole : "❔";
  if (!c) { zone.appendChild(symbole); return; }
  // 1) sprite féminin ui/classes/<classe>.png  2) ton image locale assets/classes/<classe>.png  3) le symbole de secours
  const sources = ["img/classes/" + c.id + ".png", RACINE_ASSETS + "classes/" + c.id + ".png"];
  const img = document.createElement("img");
  img.alt = "";
  let essai = 0;
  img.className = "illustration";                  // illustration de la classe (programme ou dossier assets), en remplissage : elle occupe tout le médaillon
  img.onerror = () => {
    essai++;
    if (essai < sources.length) img.src = sources[essai];
    else img.replaceWith(symbole);
  };
  img.src = sources[0];
  zone.appendChild(img);
}

// Ailes vectorielles (nettes à toutes les tailles) : plus le grade est haut, plus elles sont fournies
const SVG_EPAULE = [112, 88];
function plumeCourbe(L, l, b) {   // plume asymétrique dont la pointe se relève
  const f = n => n.toFixed(1);
  return "M0,0 C" + f(L * 0.28) + "," + f(-l) + " " + f(L * 0.72) + "," + f(-l * 1.1 + b * 0.6) + " " + f(L) + "," + f(b) +
    " C" + f(L * 0.74) + "," + f(l * 0.85 + b * 0.6) + " " + f(L * 0.3) + "," + f(l * 0.9) + " 0,0Z";
}
function aileAnge(g) {
  const or = g >= 3, E = SVG_EPAULE;
  const nPrim = 3 + g, nSec = 2 + g, nCov = 3 + g;
  const defs = '<defs><linearGradient id="pa' + g + '" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#ffffff"/><stop offset="1" stop-color="#cfe6fb"/></linearGradient>' +
    '<linearGradient id="pb' + g + '" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#e6f2ff"/><stop offset="1" stop-color="#9ecaf2"/></linearGradient></defs>';
  const trait = or ? "#d1ae4c" : "#8fb8e0";
  const rang = (n, a0, a1, L0, L1, l, courbe, fond) => {
    let out = "";
    for (let i = 0; i < n; i++) {
      const t = n === 1 ? 0 : i / (n - 1);
      const ang = a0 + (a1 - a0) * t, L = L0 + (L1 - L0) * Math.sin(t * Math.PI * 0.5 + 0.0);
      const b = L * courbe;
      out += '<g transform="translate(' + E[0] + " " + E[1] + ") rotate(" + ang.toFixed(1) + ')"><path d="' + plumeCourbe(L, l, b) + '" fill="url(#' + fond + g + ')" stroke="' + trait + '" stroke-width="1.1" stroke-linejoin="round"/>' +
        '<path d="M' + (L * 0.08).toFixed(1) + ',0 Q' + (L * 0.55).toFixed(1) + "," + (b * 0.35).toFixed(1) + " " + (L * 0.93).toFixed(1) + "," + (b * 0.92).toFixed(1) + '" fill="none" stroke="#9ec2e6" stroke-width=".7" opacity=".8"/></g>';
    }
    return out;
  };
  let svg = defs;
  svg += rang(nPrim, 232, 188, 70, 104, 9, 0.16, "pb");        // grandes plumes (rangée arrière, bleutée)
  svg += rang(nSec, 214, 172, 56, 82, 8.5, 0.12, "pa");        // plumes moyennes
  svg += rang(nCov, 246, 196, 26, 44, 6.5, 0.1, "pa");         // petites plumes de couverture
  return '<svg viewBox="0 0 120 120" preserveAspectRatio="xMaxYMid meet" aria-hidden="true">' + svg + '</svg>';
}
function aileDemon(g) {
  const nf = [0, 3, 3, 4, 4, 5][g] || 3, S = SVG_EPAULE;
  const E = [100, 52], W = [58, 14 - (g >= 4 ? 4 : 0)];      // coude puis poignet (bord d'attaque)
  const tips = [];
  for (let k = 0; k < nf; k++) {
    const t = nf === 1 ? 0 : k / (nf - 1);
    const ang = (186 - t * 86) * Math.PI / 180;
    const len = 52 + 14 * Math.sin(t * Math.PI * 0.8) + (g >= 3 ? 6 : 0);
    tips.push([W[0] + len * Math.cos(ang), W[1] - len * Math.sin(ang) * -1]);
  }
  const f = n => n.toFixed(1);
  const bord = "M" + S[0] + "," + S[1] + " Q" + E[0] + "," + (E[1] + 6) + " " + E[0] + "," + E[1] + " Q" + (E[0] - 18) + "," + (E[1] - 40) + " " + W[0] + "," + W[1];
  let d = bord;
  tips.forEach((T, k) => {
    d += " L" + f(T[0]) + "," + f(T[1]);
    const suiv = tips[k + 1] || [S[0] - 6, S[1] + 4];
    const mx = (T[0] + suiv[0]) / 2, my = (T[1] + suiv[1]) / 2;
    d += " Q" + f(mx + (S[0] - mx) * 0.3) + "," + f(my + (S[1] - my) * 0.3) + " " + f(suiv[0]) + "," + f(suiv[1]);
  });
  d += "Z";
  const veine = tips.map(T => '<path d="M' + W[0] + "," + W[1] + " L" + f(T[0]) + "," + f(T[1]) + '" stroke="#2a0510" stroke-width="2.4" stroke-linecap="round"/><path d="M' + W[0] + "," + W[1] + " L" + f(T[0]) + "," + f(T[1]) + '" stroke="#e0566d" stroke-width=".7" opacity=".7" transform="translate(-.6 -.6)"/>').join("");
  const griffe = '<path d="M' + (W[0] + 3) + "," + (W[1] + 3) + " Q" + (W[0] - 2) + "," + (W[1] - 8) + " " + (W[0] - 10) + "," + (W[1] - 20 - g * 1.5) + " Q" + (W[0] - 8) + "," + (W[1] - 4) + " " + (W[0] - 7) + "," + (W[1] + 5) + 'Z" fill="#f3e7cf" stroke="#2a0510" stroke-width="1.1" stroke-linejoin="round"/>';
  const defs = '<defs><radialGradient id="gd' + g + '" cx="0.95" cy="0.8" r="1.1"><stop offset="0" stop-color="#e2374f"/><stop offset=".55" stop-color="#a51d36"/><stop offset="1" stop-color="#4a0816"/></radialGradient></defs>';
  return '<svg viewBox="0 0 120 120" preserveAspectRatio="xMaxYMid meet" aria-hidden="true">' + defs +
    '<path d="' + d + '" fill="url(#gd' + g + ')" stroke="#2a0510" stroke-width="1.8" stroke-linejoin="round"/>' + veine +
    '<path d="' + bord + '" fill="none" stroke="#2a0510" stroke-width="' + (3.4 + g * 0.3).toFixed(1) + '" stroke-linecap="round" stroke-linejoin="round"/>' +
    '<path d="' + bord + '" fill="none" stroke="#e8586f" stroke-width=".9" opacity=".75" transform="translate(-.7 -.7)"/>' + griffe + '</svg>';
}
const RANGS_ALIGNEMENT = ["Recrue", "Aspirant", "Défenseur", "Champion", "Stratège", "Héros"];
function blocAlignement(perso) {
  const al = alignementDe(perso.alignement);
  const boite = el("div", "align-lu");
  if (!al.id) {
    boite.classList.add("align-neutre");
    boite.appendChild(el("span", "align-nom", "Neutre"));
    boite.title = "Neutre";
    return boite;
  }
  const niv = Math.min(100, Math.max(0, Number(perso.niveauAlignement) || 0));
  const g = Math.min(5, gradeAlignement(niv));
  boite.classList.add("align-" + al.id);
  const nom = el("span", "align-nom", al.nom);
  const rang = el("span", "align-rang", RANGS_ALIGNEMENT[g] + " · grade " + g);
  const barre = el("span", "align-barre");
  const rempli = el("span", "align-barre-niv");
  rempli.style.width = (g >= 5 ? 100 : (niv % 20) * 5) + "%";
  barre.appendChild(rempli);
  boite.title = al.nom + " · " + RANGS_ALIGNEMENT[g] + " (grade " + g + ") · niveau d'alignement " + niv;
  boite.append(nom, rang, barre);
  return boite;
}
function laurier(valeur, type) {
  // couronne de laurier : deux branches qui partent du bas, feuilles par paires, ouverte en haut
  const cx = 32, cy = 25, r = 19, rad = d => d * Math.PI / 180;
  let feuilles = "", tige = "";
  const NB = 9;
  for (let i = 0; i < NB; i++) {
    const t = 8 + i * (136 / (NB - 1));                 // angle depuis le bas, en degrés
    const x = cx - r * Math.sin(rad(t)), y = cy + r * Math.cos(rad(t));
    const tan = Math.atan2(-Math.sin(rad(t)), -Math.cos(rad(t))) * 180 / Math.PI; // direction de la branche vers le haut
    const taille = 1 - 0.38 * (i / (NB - 1));           // feuilles plus petites vers la pointe
    [-42, 42].forEach(dec => {
      const phi = tan + dec, L = 7.2 * taille;
      const fx = x + (L / 2) * Math.cos(rad(phi)), fy = y + (L / 2) * Math.sin(rad(phi));
      feuilles += '<ellipse class="' + (dec < 0 ? "f-ext" : "f-int") + '" cx="' + fx.toFixed(1) + '" cy="' + fy.toFixed(1) + '" rx="' + (L / 2).toFixed(1) + '" ry="' + (2.3 * taille).toFixed(1) + '" transform="rotate(' + phi.toFixed(1) + " " + fx.toFixed(1) + " " + fy.toFixed(1) + ')"/>';
    });
  }
  const dTige = "M" + cx + "," + (cy + r) + " A" + r + "," + r + " 0 0 1 " + (cx - r * Math.sin(rad(144))).toFixed(1) + "," + (cy + r * Math.cos(rad(144))).toFixed(1);
  const moitie = '<path class="tige" d="' + dTige + '"/>' + feuilles;
  const boite = el("div", "laurier-omega laurier-" + type);
  boite.title = (type === "omega" ? "Niveau oméga " : "Niveau ") + valeur;
  boite.innerHTML = '<svg viewBox="0 0 64 48" aria-hidden="true"><g>' + moitie + '</g><g transform="translate(64,0) scale(-1,1)">' + moitie + '</g>' +
    '<path class="noeud" d="M32,44 L26,48 L29,43.5 Z M32,44 L38,48 L35,43.5 Z"/><circle class="noeud" cx="32" cy="43.8" r="1.8"/></svg>';
  const nombre = el("span", "laurier-nombre", String(valeur));
  nombre.dataset.chiffres = Math.min(4, String(valeur).length);
  boite.appendChild(nombre);
  return boite;
}
const SVG_COURONNE = '<svg viewBox="0 0 32 24" aria-hidden="true"><defs><linearGradient id="cr-g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffe27a"/><stop offset="1" stop-color="#d49a1c"/></linearGradient></defs><path d="M3,20 L1.5,6 L10,13 L16,2.5 L22,13 L30.5,6 L29,20Z" fill="url(#cr-g)" stroke="#8a6410" stroke-width="1.4" stroke-linejoin="round"/><rect x="3" y="18.5" width="26" height="3.6" rx="1.4" fill="#c58a12" stroke="#8a6410" stroke-width="1"/><circle cx="1.8" cy="5.6" r="2" fill="#fff3b0" stroke="#8a6410" stroke-width=".8"/><circle cx="16" cy="2.6" r="2.2" fill="#ff6a7a" stroke="#8a6410" stroke-width=".8"/><circle cx="30.2" cy="5.6" r="2" fill="#fff3b0" stroke="#8a6410" stroke-width=".8"/></svg>';
function couronneRef() {
  const c = document.createElement("span");
  c.className = "perso-ref couronne-ref";
  c.title = "Personnage de référence";
  c.innerHTML = SVG_COURONNE;
  return c;
}
/* Mon groupe en liste courte (nouvelle interface) : une ligne par personnage, un clic pour jouer avec lui */
function afficherGroupeCompact() {
  const zone = document.getElementById("acc-groupe");
  if (!zone) return;
  const ref = persoReference();
  if (!etat.groupe.length) { zone.replaceChildren(el("p", "vide", "Ajoute tes personnages dans les Paramètres.")); return; }
  zone.replaceChildren(...[...etat.groupe].sort((a, b) => niveauPerso(b) - niveauPerso(a)).map(perso => {
    const actif = ref && ref.id === perso.id, b = el("button", "acc-perso" + (actif ? " actif" : "")), c = classeDe(perso.classe), al = alignementDe(perso.alignement).id;
    b.type = "button"; b.title = actif ? "Personnage joué" : "Jouer avec " + (perso.nom || "ce personnage");
    b.addEventListener("click", () => { if (!actif) choisirReference(perso.id); });
    const m = el("div", "medaillon"); remplirMedaillon(m, perso.classe);
    const t = el("div", "acc-texte"), niv = Number(perso.niveau) || 1, om = Number(perso.omega) || 0;
    t.append(el("strong", "", perso.nom || "Sans nom"), el("small", "", (c ? c.nom : "Classe ?") + (al === "bontarien" ? " · Bonta" : al === "brakmarien" ? " · Brâkmar" : "")));
    b.append(m, t, el("span", "acc-niveau", niv >= 200 && om > 0 ? "Ω " + om : String(niv)));
    return b;
  }));
}
function afficherGroupeAccueil() {
  afficherGroupeCompact();
  const grille = document.getElementById("grille-groupe-accueil");
  if (!grille) return;
  grille.replaceChildren();
  const ref = persoReference();
  document.getElementById("acc-groupe-vide").hidden = etat.groupe.length > 0;
  etat.groupe.forEach(perso => {
    const carte = el("article", "perso-carte perso-lecture choisissable" + (ref && ref.id === perso.id ? " est-reference" : ""));
    carte.title = ref && ref.id === perso.id ? "Personnage sélectionné : l'Assistant et l'Encyclopédie suivent sa progression" : "Jouer avec " + (perso.nom || "ce personnage") + " (l'Assistant et l'Encyclopédie suivront sa progression)";
    carte.addEventListener("click", () => { if (!ref || ref.id !== perso.id) choisirReference(perso.id); });
    const haut = el("div", "perso-haut"); haut.appendChild(couronneRef());
    const medaillon = el("div", "medaillon");
    remplirMedaillon(medaillon, perso.classe);
    const c = classeDe(perso.classe);
    const zone = el("div", "zone-ailes");
    const al = alignementDe(perso.alignement).id;
    if (al === "bontarien" || al === "brakmarien") {
      const g = Math.min(5, gradeAlignement(perso.niveauAlignement));
      zone.classList.add("ailes-" + (al === "bontarien" ? "ange" : "demon"));
      zone.style.setProperty("--g", g);
      zone.title = (al === "bontarien" ? "Bontarien" : "Brâkmarien") + " · grade " + g;
      if (g > 0) ["gauche", "droite"].forEach(cote => {
        const w = el("span", "aile aile-" + cote);
        w.innerHTML = al === "bontarien" ? aileAnge(g) : aileDemon(g);
        zone.appendChild(w);
      });
    }
    const niv = Math.max(0, Math.min(200, Number(perso.niveau) || 0));
    zone.title = (zone.title ? zone.title + " · " : "") + "niveau " + niv + " sur 200";
    zone.appendChild(medaillon);
    carte.append(haut, zone, ...((Number(perso.niveau) || 1) >= 200 && Number(perso.omega) > 0
        ? [laurier(Number(perso.omega), "omega")]
        : [laurier(Number(perso.niveau) || 1, "niveau"), ...(Number(perso.omega) > 0 ? [laurier(Number(perso.omega), "omega")] : [])]), el("strong", "nom-lu", perso.nom || "Sans nom"), el("span", "classe-lue", c ? c.nom : "Classe non définie"),
 blocAlignement(perso));
    grille.appendChild(carte);
  });
}
function majAccueilObjectifs() {
  [["quotidien", "acc-obj", "Aucun objectif quotidien"], ["hebdo", "acc-hebdo", "Aucun objectif hebdomadaire"]].forEach(([type, id, vide]) => {
    const liste = etat.objectifs.filter(o => o.type === type);
    const faits = liste.filter(o => o.fait).length;
    const barre = document.getElementById(id + "-barre"), v = document.getElementById(id + "-valeur");
    if (!barre) return;
    barre.style.width = liste.length ? (100 * faits / liste.length) + "%" : "0%";
    v.textContent = liste.length ? faits + " sur " + liste.length + " réalisés" : vide;
  });
}
function majAccueilQuetes() {
  const barre = document.getElementById("acc-quetes-barre"), v = document.getElementById("acc-quetes-valeur");
  if (!barre) return;
  if (!referentielQuetes) { barre.style.width = "0%"; v.textContent = majAutoEnCours ? "Données en préparation…" : "Importe les quêtes dans les Paramètres"; return; }
  const b = bilanQuetes();
  barre.style.width = b.nbSucces ? (100 * b.succesFinis / b.nbSucces) + "%" : "0%";
  v.textContent = b.succesFinis + " succès sur " + b.nbSucces + " terminés";
}
function majAccueilMonstres() {
  const barre = document.getElementById("acc-monstres-barre"), v = document.getElementById("acc-monstres-valeur");
  if (!barre) return;
  const tous = ((referentielQuetes && referentielQuetes.monstres) || []).flatMap(c => c.succes);
  if (!tous.length) { barre.style.width = "0%"; v.textContent = majAutoEnCours ? "Données en préparation…" : "Importe les quêtes dans les Paramètres"; return; }
  const faits = tous.filter(successMonstresFait).length;
  barre.style.width = (100 * faits / tous.length) + "%";
  v.textContent = faits + " succès sur " + tous.length + " validés";
}
function majBadgesReference() {
  afficherGroupeAccueil();
  const ref = persoReference();
  grilleGroupe.querySelectorAll(".perso-rang").forEach(carte => {
    carte.classList.toggle("est-reference", !!ref && carte.dataset.id === ref.id);
  });
}

const ALIGNEMENTS = [
  { id: "", nom: "Neutre" },
  { id: "bontarien", nom: "Bontarien" },
  { id: "brakmarien", nom: "Brâkmarien" },
  { id: "mercenaire", nom: "Mercenaire" }
];
const alignementDe = id => ALIGNEMENTS.find(x => x.id === id) || ALIGNEMENTS[0];
// 1 grade tous les 20 niveaux d'alignement
const gradeAlignement = niv => Math.floor((Math.max(0, Number(niv) || 0)) / 20);

function afficherGroupe() {
  grilleGroupe.replaceChildren();
  etat.groupe.forEach((perso, i) => {
    const rang = document.createElement("div");
    rang.className = "perso-rang";
    rang.dataset.id = perso.id;
    rang.innerHTML = `
      <div class="medaillon"></div>
      <div class="rang-champs">
        <div class="rang-ligne">
          <input type="text" class="nom-perso" aria-label="Nom du personnage ${i + 1}" placeholder="Nom">
          <span class="perso-ref couronne-ref" title="Personnage de référence">${SVG_COURONNE}</span>
          <button class="suppr-mini" title="Supprimer" aria-label="Supprimer le personnage ${i + 1}">×</button>
        </div>
        <div class="rang-ligne">
          <select class="classe-perso" aria-label="Classe du personnage ${i + 1}"></select>
          <label class="mini">Niv. <input type="number" class="niveau-perso" min="1" max="200" aria-label="Niveau du personnage ${i + 1}"></label>
          <label class="mini omega-niv" title="Niveau oméga (à partir du niveau 200)">Ω <input type="number" class="omega-perso" min="0" max="999" aria-label="Niveau oméga du personnage ${i + 1}"></label>
        </div>
        <div class="rang-ligne">
          <select class="align-perso" aria-label="Alignement du personnage ${i + 1}"></select>
          <label class="mini align-niv">Niv. align. <input type="number" class="niveau-align" min="0" max="100" aria-label="Niveau d'alignement du personnage ${i + 1}"></label>
          <span class="grade-align"></span>
        </div>
      </div>`;
    const medaillon = rang.querySelector(".medaillon");
    const nom = rang.querySelector(".nom-perso");
    const classe = rang.querySelector(".classe-perso");
    const niveau = rang.querySelector(".niveau-perso");
    const align = rang.querySelector(".align-perso");
    const nivAlign = rang.querySelector(".niveau-align");
    const omega = rang.querySelector(".omega-perso");
    const majOmega = () => { const ok = Number(perso.niveau) >= 200; rang.querySelector(".omega-niv").hidden = !ok; if (!ok) perso.omega = 0; omega.value = Number(perso.omega) || 0; };
    const grade = rang.querySelector(".grade-align");

    classe.appendChild(new Option("Classe : non définie", ""));
    CLASSES.forEach(c => classe.appendChild(new Option(c.nom, c.id)));
    ALIGNEMENTS.forEach(x => align.appendChild(new Option(x.id ? x.nom : "Alignement : neutre", x.id)));
    classe.value = classeDe(perso.classe) ? perso.classe : "";
    align.value = alignementDe(perso.alignement).id;
    nom.value = perso.nom;
    niveau.value = perso.niveau;
    majOmega();
    perso.niveauAlignement = Math.min(100, Number(perso.niveauAlignement) || 0); nivAlign.value = perso.niveauAlignement;
    remplirMedaillon(medaillon, classe.value);
    const majAlign = () => {
      const actif = !!alignementDe(perso.alignement).id;
      rang.classList.toggle("align-actif", actif);
      nivAlign.disabled = !actif;
      grade.textContent = actif ? "Grade " + gradeAlignement(perso.niveauAlignement) : "";
      rang.dataset.align = perso.alignement || "";
    };
    majAlign();

    nom.addEventListener("input", () => { perso.nom = nom.value; sauver(); majSelectReference(); afficherConseiller(); afficherGroupeAccueil(); });
    omega.addEventListener("input", () => { perso.omega = Math.min(999, Math.max(0, Math.floor(Number(omega.value) || 0))); sauver(); afficherGroupeAccueil(); });
    niveau.addEventListener("input", () => { perso.niveau = Number(niveau.value); majOmega(); sauver(); afficherGroupeAccueil(); majSelectReference(); majBadgesReference(); afficherConseiller(); });
    classe.addEventListener("change", () => { perso.classe = classe.value; remplirMedaillon(medaillon, classe.value); sauver(); majBadgesReference(); afficherQuetes(); afficherConseiller(); });
    align.addEventListener("change", () => { perso.alignement = align.value; majAlign(); sauver(); afficherGroupeAccueil(); });
    nivAlign.addEventListener("input", () => {
      perso.niveauAlignement = Math.min(100, Math.max(0, Math.floor(Number(nivAlign.value) || 0)));
      majAlign(); sauver(); afficherGroupeAccueil();
    });
    rang.querySelector(".suppr-mini").addEventListener("click", () => {
      demanderConfirmation("Supprimer " + (perso.nom || "ce personnage") + " ?", "Supprimer").then(ok => {
        if (!ok) return;
        etat.groupe.splice(i, 1); afficherGroupe(); sauver();
      });
    });
    grilleGroupe.appendChild(rang);
  });
  majSelectReference();
  majBadgesReference();
  afficherConseiller();
  const ajout = document.getElementById("ajout-perso");
  ajout.disabled = etat.groupe.length >= MAX_PERSOS;
  ajout.title = ajout.disabled ? "8 personnages au maximum" : "";
}
document.getElementById("ajout-perso").addEventListener("click", () => {
  if (etat.groupe.length >= MAX_PERSOS) return;            // 8 personnages au maximum
  etat.groupe.push({ id: uid(), nom: "Personnage " + (etat.groupe.length + 1), niveau: 1, classe: "", alignement: "", niveauAlignement: 0 });
  afficherGroupe(); sauver();
});


function statutSynchro(texte) { document.getElementById("synchro-statut").textContent = texte; }
