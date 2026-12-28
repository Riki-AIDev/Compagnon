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

const iconeClasse = c => "dofus:breeds/Head_" + c.breed + "0";
/* portraits d'une classe, du meilleur au moins bon : ton image (assets/classes), le jeu installé (jeu.rs, 128 px), les données du jeu (64 px) */
const portraitsClasse = c => [RACINE_ASSETS + "classes/" + c.id + ".png", RACINE_ASSETS + "jeu/Head_" + c.breed + "0.png", ...sourcesImage(iconeClasse(c))];
/* grande illustration (1980 × 1024), lue dans le jeu installé et gardée ; null si le jeu n'est pas sur ce PC */
const imagesJeu = new Map();
function illustrationClasse(c) {
  const nom = "LevelUp" + c.breed;
  if (!imagesJeu.has(nom)) { let ok; const p = new Promise(r => { ok = r; }); p.repondre = ok; imagesJeu.set(nom, p); envoyer("image-jeu:" + nom); }
  return imagesJeu.get(nom);
}
function recevoirImageJeu(msg) { const p = imagesJeu.get(msg.nom); if (p) p.repondre(msg.ok ? RACINE_ASSETS + "jeu/" + msg.nom + ".png" : null); }
/* pose l'illustration en fond d'un cadre (classe « ill-classe ») dès qu'elle est prête ; rien ne change si elle manque */
function poserIllustration(cadre, c) {
  const i = document.createElement("img"); i.alt = ""; i.className = "ill-classe"; i.onerror = () => i.remove();
  illustrationClasse(c).then(u => { if (!u) return; i.onload = () => cadre.classList.add("avec-illustration"); i.src = u; cadre.prepend(i); });
  return i;
}
function agrandirIllustration(c) {
  illustrationClasse(c).then(u => {
    if (!u) return;
    const d = document.createElement("dialog"), i = document.createElement("img"); d.className = "ill-grand"; d.setAttribute("aria-label", "Illustration : " + c.nom);
    i.src = u; i.alt = "Illustration de la classe " + c.nom; d.append(i); d.addEventListener("click", () => d.close()); d.addEventListener("close", () => d.remove());
    document.body.append(d); d.showModal();
  });
}
function remplirMedaillon(zone, classeId) {
  const c = classeDe(classeId);
  zone.replaceChildren();
  zone.style.background = c ? c.couleur : "#8a7a5a";
  const symbole = document.createElement("span");
  symbole.textContent = c ? c.symbole : "❔";
  if (!c) { zone.appendChild(symbole); return; }
  // 1) ton image locale assets/classes/<classe>.png  2) le portrait du jeu installé  3) celui des données du jeu  4) le symbole de secours
  const img = document.createElement("img");
  img.alt = "";
  img.className = "illustration";                  // illustration de la classe (programme ou dossier assets), en remplissage : elle occupe tout le médaillon
  img.onerror = () => {
    if (!img.dataset.jeu) { img.dataset.jeu = "1"; img.className = "icone-classe"; img.src = RACINE_ASSETS + "jeu/Head_" + c.breed + "0.png"; return; }
    const icone = document.createElement("img"); icone.alt = ""; icone.className = "icone-classe";
    img.replaceWith(icone); chargerImage(icone, iconeClasse(c), () => icone.replaceWith(symbole));
  };
  img.src = RACINE_ASSETS + "classes/" + c.id + ".png";
  zone.appendChild(img);
}

const RANGS_ALIGNEMENT = ["Recrue", "Aspirant", "Défenseur", "Champion", "Stratège", "Héros"];
const SVG_COURONNE = '<svg viewBox="0 0 32 24" aria-hidden="true"><defs><linearGradient id="cr-g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffe27a"/><stop offset="1" stop-color="#d49a1c"/></linearGradient></defs><path d="M3,20 L1.5,6 L10,13 L16,2.5 L22,13 L30.5,6 L29,20Z" fill="url(#cr-g)" stroke="#8a6410" stroke-width="1.4" stroke-linejoin="round"/><rect x="3" y="18.5" width="26" height="3.6" rx="1.4" fill="#c58a12" stroke="#8a6410" stroke-width="1"/><circle cx="1.8" cy="5.6" r="2" fill="#fff3b0" stroke="#8a6410" stroke-width=".8"/><circle cx="16" cy="2.6" r="2.2" fill="#ff6a7a" stroke="#8a6410" stroke-width=".8"/><circle cx="30.2" cy="5.6" r="2" fill="#fff3b0" stroke="#8a6410" stroke-width=".8"/></svg>';
/* Mon groupe en liste courte : une ligne par personnage, un clic pour jouer avec lui */
function afficherGroupeAccueil() {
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
        <div class="rang-ligne">
          <select class="serveur-perso" aria-label="Serveur du personnage ${i + 1}" title="Les prix lus en hôtel de vente sont rangés par serveur"></select>
          <input type="text" class="serveur-autre" maxlength="25" placeholder="Nom du serveur" aria-label="Autre serveur du personnage ${i + 1}">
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

    if (typeof prixChoixServeur === "function") prixChoixServeur(perso, rang.querySelector(".serveur-perso"), rang.querySelector(".serveur-autre"));      // 65-prix-hdv.js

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
