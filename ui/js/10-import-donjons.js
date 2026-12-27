/* ── Import depuis la base communautaire (via Rust) ── */
/* Blocage de l'interface pendant une mise à jour des données (import) */
let minuteurBlocage = null;
let fractionBlocage = 0;                     // avancement de l'import, 0 à 1 (ne recule jamais)
const ETAPES_DONJONS = ["donjons", "succes", "defis", "monstres"];         // enchaînement de la synchronisation des donjons : la barre progresse d'une étape à l'autre
const ETAPES_IMPORT = ["repetables", "categories", "qsucces", "qtout", "qzones", "qaires", "quetes", "qmonstres", "qpnj", "qobjets", "qcartes", "avismap", "avisbounty", "avisslug", "avisnom", "avisfrag", "avisdrop", "avismon", "avisss", "msucces", "mzones"];
function avancerImport(genre, msg) {
  let f;
  const i = ETAPES_IMPORT.indexOf(genre);
  const pg = msg && msg.page;
  const interne = pg && pg.total ? Math.min(1, (((pg.skip || 0) + ((pg.data || []).length)) / pg.total)) : (msg ? 0.5 : 1);
  const j = ETAPES_DONJONS.indexOf(genre);
  if (i >= 0) f = (i + interne) / ETAPES_IMPORT.length;
  else if (j >= 0) f = (j + interne) / ETAPES_DONJONS.length;
  else f = interne;
  if (f > fractionBlocage) fractionBlocage = f;
}
function blocage(texte, occupe) {
  if (majAutoEnCours) { suiviMajAuto(texte, occupe); return; }
  const o = document.getElementById("blocage");
  if (!o) return;
  const fond = document.querySelectorAll("body > *:not(#blocage):not(script)");
  clearTimeout(minuteurBlocage);
  if (!occupe) { o.hidden = true; fractionBlocage = 0; fond.forEach(n => n.inert = false); return; }
  o.hidden = false;
  const pct = Math.round(Math.min(1, fractionBlocage) * 100);
  document.getElementById("blocage-remplissage").style.width = pct + "%";
  document.getElementById("blocage-pct").textContent = pct + " %";
  fond.forEach(n => { n.inert = true; });
  document.getElementById("blocage-texte").textContent = texte;
  document.getElementById("blocage-forcer").hidden = true;
  // sécurité : si rien ne bouge pendant une minute, on propose de débloquer
  minuteurBlocage = setTimeout(() => { document.getElementById("blocage-forcer").hidden = false; }, 60000);
}
document.getElementById("blocage-forcer").addEventListener("click", () => {
  importQuetesEnCours = false;
  blocage("", false);
  ["btn-import", "btn-import-quetes"].forEach(id => { const b = document.getElementById(id); if (b) b.disabled = false; });
});
function statutImport(texte, occupe) {
  blocage(texte, !!occupe);
  document.getElementById("import-statut").textContent = texte;
  document.getElementById("btn-import").disabled = !!occupe;
}
function recevoirImport(msg) {
  if (encyImport && encyImport.genre === msg.genre) return recevoirImportEncy(msg);
  if (classesImport && classesImport.genre === msg.genre) return recevoirImportClasses(msg);
  if (equipImport && equipImport.genre === msg.genre) return recevoirImportEquip(msg);
  if (metiersImport && metiersImport.genre === msg.genre) return recevoirImportMetiers(msg);
  if (outilsImport && outilsImport.genre === msg.genre) return recevoirImportOutils(msg);
  avancerImport(msg.genre, msg);
  if (ETAPES_IMPORT.includes(msg.genre)) {
    try { return recevoirImportQuetes(msg); }
    catch (e) { importQuetesEnCours = false; statutQuetes("Erreur pendant l'import des quêtes : " + e.message, false); return; }
  }
  const lignes = (msg.page && msg.page.data) || [];
  if (msg.genre === "donjons") {
    lignes.forEach(x => importDonjons.push(x));
    statutImport("Téléchargement des donjons…", true);
  } else if (msg.genre === "monstres") {
    lignes.forEach(x => importMonstres.push(x));
    statutImport("Téléchargement des monstres…", true);
  } else if (msg.genre === "defis") {
    lignes.forEach(x => importDefis.push(x));
    statutImport("Téléchargement des challenges…", true);
  } else {
    lignes.forEach(x => importSucces.push(x));
    statutImport("Téléchargement des succès…", true);
  }
}
function finImport(genre) {
  if (encyImport && encyImport.genre === genre) return encyEtapeFinie();
  if (classesImport && classesImport.genre === genre) return finImportClasses();
  if (equipImport && equipImport.genre === genre) return finImportEquip();
  if (metiersImport && metiersImport.genre === genre) return metiersSuivant();
  if (outilsImport && outilsImport.genre === genre) return outilsSuivant();
  avancerImport(genre, null);
  if (ETAPES_IMPORT.includes(genre)) return finImportQuetes(genre);
  if (genre === "donjons") {
    const parId = new Map(importDonjons.map(d => [d.id, d]));
    const tous = [...parId.values()];
    donjonsGardes = tous;                                      // tous les donjons, trousseau ou non
    exclusImport = [];
    const ids = new Set();
    donjonsGardes.forEach(d => (d.achievements || []).forEach(id => ids.add(id)));
    if (!ids.size) { assemblerReferentiel(); return; }
    statutImport("Téléchargement des succès…", true);
    envoyer("importer:succes:" + [...ids].join(","));
  } else if (genre === "defis") {
    const ids = new Set();
    importDefis.forEach(c => {
      const d = (c.description && (c.description.fr || c.description.en)) || "";
      if (d.includes("{0}") && c.targetMonsterId) ids.add(c.targetMonsterId);
    });
    if (!ids.size) { assemblerReferentiel(); return; }
    statutImport("Téléchargement des monstres cibles…", true);
    envoyer("importer:monstres:" + [...ids].join(","));
  } else if (genre === "succes") {
    const ids = new Set();
    importSucces.forEach(s => {
      const d = (s.description && (s.description.fr || s.description.en)) || "";
      for (const m of d.matchAll(/\[challenge,(\d+)\]/g)) ids.add(m[1]);
    });
    if (!ids.size) { assemblerReferentiel(); return; }
    statutImport("Téléchargement des challenges…", true);
    envoyer("importer:defis:" + [...ids].join(","));
  } else {
    assemblerReferentiel();
  }
}
function erreurImport(message) {
  if (encyImport) { erreurImportEncy(message); return; }
  if (classesImport) { erreurImportClasses(message); return; }
  if (equipImport) { erreurImportEquip(message); return; }
  if (metiersImport) { metiersErreur(message); return; }
  if (outilsImport) { outilsImport = null; outilsStatutTexte = "Échec du téléchargement des noms : " + message; syncOutil(); return; }
  if (importQuetesEnCours) { importQuetesEnCours = false; statutQuetes("Échec de l'import : " + message, false); etapeMajSuivante("quetes"); return; }
  statutImport("Échec de l'import : " + message, false);
  etapeMajSuivante("donjons");
}
function assemblerReferentiel() {
  const succesParId = new Map(importSucces.map(s => [s.id, s]));
  const monstresParId = new Map(importMonstres.map(m => [m.id, m]));
  const defisParId = new Map(importDefis.map(c => [c.id, {
    id: c.id,
    nom: (c.name && (c.name.fr || c.name.en)) || "",
    description: (c.description && (c.description.fr || c.description.en)) || "",
    icone: c.iconId,
    critere: c.completionCriterion || "",
    cibleId: c.targetMonsterId || 0,
    cible: ((m) => (m && m.name && (m.name.fr || m.name.en)) || "")(monstresParId.get(c.targetMonsterId))
  }]));
  const donjons = donjonsGardes.map(d => ({
    id: d.id,
    nom: (d.name && (d.name.fr || d.name.en)) || ("Donjon " + d.id),
    trousseau: !!d.availableOnKeyring,
    img: d.img || d.iconUrl || "",
    niveauMin: d.minLevel,
    entree: Number(d.entranceMapId) || 0, sz: Number(d.subarea) || 0,      // carte d'entrée et sous-zone des salles (Assistant par sous-zone)
    niveauOptimal: d.optimalPlayerLevel,
    difficulte: d.difficulty,
    succes: (d.achievements || []).map(id => succesParId.get(id)).filter(Boolean).map(s => {
      const nom = (s.name && (s.name.fr || s.name.en)) || "";
      const description = (s.description && (s.description.fr || s.description.en)) || "";
      const ref = description.match(/\[challenge,(\d+)\]/);
      return {
        id: s.id, nom,
        description,
        defi: ref ? (defisParId.get(Number(ref[1])) || null) : null,
        points: s.points, img: s.img || "",
        niveau: Number(s.level) || 0,
        requis: niveauRequisApi(s) || undefined,        // niveau exigé par le jeu (PL>N), si les données le donnent
        recompenses: recompensesSucces(s),
        facultatif: ESTBONUS.test(nom)
      };
    })
  })).sort((a, b) => (estAventure(a) - estAventure(b)) || (a.niveauMin - b.niveauMin) || a.nom.localeCompare(b.nom, "fr"));   // les donjons « (Aventure) » (tous niveaux) en fin de liste
  const expeditions = donjons.filter(estExpedition).map(d => ({ nom: d.nom, raison: "expédition" }));
  const sansSuccesListe = donjons.filter(d => !estExpedition(d) && !d.succes.length).map(d => ({ nom: d.nom, raison: "aucun succès trouvé" }));
  const vus = new Set();                                   // les données répètent certains donjons à l'identique (ex. Pinacle du Temple (Aventure) ×5) : un seul exemplaire
  const garde = donjons.filter(d => !estExpedition(d) && d.succes.length).filter(d => { const cle = d.nom + "|" + d.succes.map(s => s.id).join(","); if (vus.has(cle)) return false; vus.add(cle); return true; });
  referentiel = { version: 1, versionApp: VERSION, date: new Date().toISOString(), donjons: garde, exclus: [...exclusImport, ...expeditions, ...sansSuccesListe] };
  envoyer("referentiel:" + JSON.stringify(referentiel));
  importDonjons = []; importSucces = []; importDefis = []; importMonstres = []; donjonsGardes = [];
  const sansSucces = garde.filter(d => !d.succes.length).length;
  const tousSucces = garde.flatMap(d => d.succes);
  const avecRef = tousSucces.filter(s => /\[challenge,\d+\]/.test(s.description)).length;
  const relies = tousSucces.filter(s => s.defi).length;
  const diagnostic = " Challenges : " + defisParId.size + " reçus, " + relies + " reliés sur " + avecRef + " succès concernés.";
  statutImport(garde.length + " donjons importés" + (referentiel.exclus.length ? ", " + referentiel.exclus.length + " écartés" : "") + (sansSucces ? " (" + sansSucces + " sans succès trouvé)" : "") + "." + diagnostic +
    " (" + new Date().toLocaleDateString("fr-FR") + ")", false);
  afficherBibliotheque();
  if (quetesApresDonjons) { quetesApresDonjons = false; setTimeout(lancerImportQuetes, 800); }
  etapeMajSuivante("donjons");
}
function lancerImportDonjons() {
  if (metiersImport) { setTimeout(lancerImportDonjons, 1500); return; }      // un téléchargement de recettes est en cours : on attend sa fin
  if (majAutoEnCours) phaseMaj = "donjons";
  importDonjons = []; importSucces = []; importDefis = []; importMonstres = []; donjonsGardes = [];
  statutImport("Téléchargement des donjons…", true);
  envoyer("importer:donjons");
}
document.getElementById("btn-import").addEventListener("click", lancerImportDonjons);
document.getElementById("recherche-donjon").addEventListener("input", afficherBibliotheque);
document.querySelectorAll("#tranches-donjon button").forEach(b => b.addEventListener("click", () => {
  document.querySelectorAll("#tranches-donjon button").forEach(x => x.classList.toggle("actif", x === b));
  afficherBibliotheque();
}));
document.getElementById("filtre-donjon").addEventListener("change", afficherBibliotheque);
