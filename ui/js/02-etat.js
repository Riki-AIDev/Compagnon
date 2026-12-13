/* ═══ État de l'application (tout ce qui est sauvegardé) ═══ */
let reglages = { quotidien: "07:00", hebdoJour: 2, hebdoHeure: "10:00", almanaxHeure: "00:00", langue: "fr" };
let etat = etatParDefaut();

function etatParDefaut() {
  return {
    version: 1,
    groupe: Array.from({ length: 8 }, (_, i) => ({ id: uid(), nom: "Personnage " + (i + 1), niveau: 1 })),
    objectifs: [{ id: uid(), texte: "Fight Club", type: "hebdo", fait: false }],
    almanax: { fait: "", cache: {}, icones: {} },
    resets: { quotidien: "", hebdo: "" },
    donjons: {},
    referenceId: "",
    derniereSynchro: "",
    theme: "ardoise",
    conseiller: { categorie: "", actif: {} },
    quetes: {},
    monstresSucces: { faits: {}, coches: {} },
    presentationFaite: false,
    notifications: { actif: true, recapHebdo: { actif: false, jour: 1, heure: "18:00" }, envoyes: {} }
  };
}

let minuteurSauvegarde = null;
function sauver() {
  clearTimeout(minuteurSauvegarde);
  minuteurSauvegarde = setTimeout(sauverMaintenant, 300);
}
function sauverMaintenant() {
  clearTimeout(minuteurSauvegarde);
  if (typeof noterGroupe === "function") noterGroupe();
  envoyer("sauver:" + JSON.stringify(etat));
}
window.addEventListener("beforeunload", sauverMaintenant);

let initRecu = false;
function demarrer(msg) {
  initRecu = true;
  etatLiaison("liaison OK · " + (msg.etat ? "sauvegarde retrouvée" : "aucune sauvegarde (première utilisation)"));
  reglages = Object.assign(reglages, msg.reglages || {});
  const caseZone = document.getElementById("opt-zone");
  if (caseZone) caseZone.checked = !!reglages.reduireZone;
  const casePastille = document.getElementById("opt-pastille");
  if (casePastille) casePastille.checked = !!reglages.pastille;
  const caseDemarrage = document.getElementById("opt-demarrage");
  if (caseDemarrage) caseDemarrage.checked = !!reglages.lancerDemarrage;
  const charge = msg.etat || {};
  const base = etatParDefaut();
  etat = {
    version: 1,
    groupe: Array.isArray(charge.groupe) ? charge.groupe : base.groupe,   // un groupe vide (données effacées) reste vide
    objectifs: Array.isArray(charge.objectifs) ? charge.objectifs : base.objectifs,
    almanax: Object.assign(base.almanax, charge.almanax || {}),
    resets: Object.assign(base.resets, charge.resets || {}),
    donjons: charge.donjons && typeof charge.donjons === "object" ? charge.donjons : {},
    referenceId: charge.referenceId || "",
    derniereSynchro: charge.derniereSynchro || "",
    theme: typeof charge.theme === "string" ? charge.theme : "ardoise",
    conseiller: Object.assign({ categorie: "", actif: {} }, charge.conseiller || {}),
    quetes: charge.quetes && typeof charge.quetes === "object" ? charge.quetes : {},
    monstresSucces: (() => { const m = charge.monstresSucces && typeof charge.monstresSucces === "object" ? charge.monstresSucces : {}; return { faits: m.faits && typeof m.faits === "object" ? m.faits : {}, coches: m.coches && typeof m.coches === "object" ? m.coches : {} }; })(),
    outils: charge.outils && typeof charge.outils === "object" ? charge.outils : {},   // outils (Dopeuls, Éternelle moisson) : cases cochées, noms téléchargés
    rapportImport: charge.rapportImport && typeof charge.rapportImport === "object" ? charge.rapportImport : {},   // ce que chaque import a reçu ou raté (écran « Vérification des données »)
    metiers: charge.metiers && typeof charge.metiers === "object" ? charge.metiers : {},   // liste de courses de craft : cibles, stock saisi, recettes téléchargées
    exploFaits: charge.exploFaits && typeof charge.exploFaits === "object" ? charge.exploFaits : {},
    fragmentsFaits: charge.fragmentsFaits && typeof charge.fragmentsFaits === "object" ? charge.fragmentsFaits : {},
    groupeSuivi: charge.groupeSuivi && typeof charge.groupeSuivi === "object" ? charge.groupeSuivi : { signature: "", date: "", rappel: "" },   // dernier changement de niveau du groupe
    monteeNiveaux: (() => {      // niveau actuel et niveau visé retenus pour chaque métier (outil Montée de métier)
      const o = {}, src = charge.monteeNiveaux && typeof charge.monteeNiveaux === "object" ? charge.monteeNiveaux : {};
      Object.keys(src).slice(0, 60).forEach(k => {
        const v = src[k], n = Math.floor(Number(v && v.niveau)), c = Math.floor(Number(v && v.cible));
        if (n >= 1 && n <= 200 && c >= 1 && c <= 200) o[String(k).slice(0, 60)] = { niveau: n, cible: c };
      });
      return o;
    })(),
    monteeExclus: Array.isArray(charge.monteeExclus) ? charge.monteeExclus.filter(Number.isInteger).slice(0, 300) : [],   // ressources écartées du calcul de montée de métier
    imagesAbsentes: charge.imagesAbsentes && typeof charge.imagesAbsentes === "object" ? charge.imagesAbsentes : {},   // images constatées absentes du site (non redemandées avant la prochaine version)
    imagesTypes: charge.imagesTypes && typeof charge.imagesTypes === "object" ? charge.imagesTypes : {},   // types d'objets cochés pour le téléchargement d'images
    imagesFaites: charge.imagesFaites && typeof charge.imagesFaites === "object" ? charge.imagesFaites : {},   // catégories d'images téléchargées : version de Compagnon
    imagesRangees: String(charge.imagesRangees || ""),                                                       // anciennes images déjà déplacées dans assets\images
    imagesVersion: String(charge.imagesVersion || ""),   // version de Compagnon pour laquelle les images de monstres ont été téléchargées
    presentationFaite: !!charge.presentationFaite,        // présentation de l'Assistant d'Otomaï déjà vue
    notifications: (() => { const n = charge.notifications && typeof charge.notifications === "object" ? charge.notifications : {};
      return { actif: n.actif !== false, recapHebdo: Object.assign({ actif: false, jour: 1, heure: "18:00" }, n.recapHebdo || {}), envoyes: n.envoyes && typeof n.envoyes === "object" ? n.envoyes : {} }; })(),
    vueDetaillee: charge.vueDetaillee !== false,
    regionsOuvertes: charge.regionsOuvertes && typeof charge.regionsOuvertes === "object" ? charge.regionsOuvertes : {},
    donneesQuetes: charge.donneesQuetes && Array.isArray(charge.donneesQuetes.regions) ? charge.donneesQuetes : null
  };
  if (!etat.conseiller.actif || typeof etat.conseiller.actif !== "object") etat.conseiller.actif = {};
  // l'ancien type « sur déclencheur » n'existe plus : ces objectifs deviennent hebdomadaires
  etat.objectifs.forEach(o => { if (o.type === "declencheur") { o.type = "hebdo"; o.fait = false; o.faitLe = ""; delete o.delaiHeures; delete o.rappelDispo; } });
  etat.groupe.forEach(p => { if (!p.id) p.id = uid(); });
  referentiel = msg.donjons && Array.isArray(msg.donjons.donjons) ? msg.donjons : null;
  if (referentiel) {
    referentiel.donjons.forEach(d => d.succes.forEach(s => { if (ESTBONUS.test(s.nom || "")) s.duo = true; }));
    const exp = referentiel.donjons.filter(estExpedition);
    referentiel.donjons = referentiel.donjons.filter(d => !estExpedition(d));
    referentiel.exclus = (referentiel.exclus || []).concat(exp.map(d => ({ nom: d.nom, raison: "expédition" })));
  }
  // liste des quêtes : fichier quetes.json, sinon copie gardée dans la sauvegarde principale
  referentielQuetes = msg.quetes && Array.isArray(msg.quetes.regions) ? msg.quetes : etat.donneesQuetes;
  if (typeof chargerBibliothequeRecettes === "function") chargerBibliothequeRecettes(msg.recettes);   // recettes de l'Atelier (data\recettes.json)
  if (!etat.almanax.cache) etat.almanax.cache = {};
  if (!etat.almanax.icones) etat.almanax.icones = {};
  appliquerTheme();
  afficherGroupe();
  afficherReglagesRappels();
  appliquerResets();
  ["quotidien", "hebdo"].forEach(afficherListe);
  afficherAlmanax();
  afficherBibliotheque();
  majQuetesAuDemarrage();
  majAccueilObjectifs();
  if (typeof afficherMetiers === "function") afficherMetiers();
  demanderAlmanax();
  if (!majAutoEnCours) { etapeSplash(100, "Prêt"); fermerSplash(); planifierPropositionImages(); planifierPropositionBestiaire(); planifierRangementImages(); setTimeout(verifierGroupe, 3200); lancerPresentationSiBesoin(); majEtatReseau(); }   // sinon l'écran reste jusqu'à la fin de la mise à jour automatique
}

/* Quêtes : affichage et état après chargement des données au démarrage */
function majQuetesAuDemarrage() {
  afficherQuetes();
  afficherRepetables();
  statutQuetes(referentielQuetes
    ? "Quêtes chargées : " + bilanQuetes().nbSucces + " succès, " + bilanQuetes().nbQuetes + " quêtes (import du " + new Date(referentielQuetes.date).toLocaleDateString("fr-FR") + ")."
    : "Aucune donnée de quêtes enregistrée (fichier data\\quetes.json absent ou vide).", false);
  miseAJourAuto();
}
/* Réimport automatique des données du jeu quand la version de Compagnon change (majeur ou mineur, pas correctif) */
let quetesApresDonjons = false;
/* Pendant une mise à jour automatique, la progression s'affiche sur l'écran d'ouverture (et non sur l'écran de blocage des imports manuels) */
let majAutoEnCours = false, phaseMaj = "", phasesMaj = [], minuteurMaj = null;
const POIDS_PHASES = { donjons: 15, quetes: 55, recettes: 30 };
let recettesApres = false;                 // la synchronisation des recettes de l'Atelier suit la phase en cours
/* Mise à jour automatique au démarrage : les phases (donjons → quêtes → recettes) s'enchaînent uniquement quand la précédente se déclare terminée
   (etapeMajSuivante), jamais en devinant d'après les messages d'état ; l'écran d'ouverture ne se ferme qu'à la fin de la dernière. */
function suiviMajAuto(texte, occupe) {
  if (!occupe) return;                                    // message d'information isolé : ne change ni la barre ni le déroulé
  clearTimeout(minuteurMaj);
  const total = phasesMaj.reduce((n, p) => n + POIDS_PHASES[p], 0) || 1;
  const avant = phasesMaj.slice(0, Math.max(0, phasesMaj.indexOf(phaseMaj))).reduce((n, p) => n + POIDS_PHASES[p], 0);
  const pct = 25 + 75 * (avant + (POIDS_PHASES[phaseMaj] || 0) * Math.min(1, fractionBlocage)) / total;
  etapeSplash(pct, texte);
  minuteurMaj = setTimeout(() => { journaliser("Mise à jour automatique : plus d'activité depuis 90 s pendant « " + phaseMaj + " », l'écran d'ouverture est libéré"); finMajAuto(); }, 90000);
}
function lancerPhaseMaj(phase) {
  phaseMaj = phase; fractionBlocage = 0;
  journaliser("Mise à jour automatique : phase « " + phase + " »");
  if (phase === "donjons") { statutImport("Mise à jour des données pour la version " + VERSION + "…", true); setTimeout(lancerImportDonjons, 500); }
  else if (phase === "quetes") setTimeout(lancerImportQuetes, 500);
  else setTimeout(lancerSyncRecettes, 500);
}
function etapeMajSuivante(finie) {                         // appelée à la fin de chaque phase, réussie ou non ; sans effet si ce n'est pas la phase en cours
  if (!majAutoEnCours || finie !== phaseMaj) return;
  clearTimeout(minuteurMaj);
  const suivante = phasesMaj[phasesMaj.indexOf(finie) + 1];
  if (suivante) {
    minuteurMaj = setTimeout(finMajAuto, 90000);
    setTimeout(() => lancerPhaseMaj(suivante), 600);
  } else finMajAuto();
}
function finMajAuto() {
  clearTimeout(minuteurMaj);
  majAutoEnCours = false; quetesApresDonjons = false; recettesApres = false;
  etapeSplash(100, "Prêt");
  fermerSplash();
  lancerPresentationSiBesoin();
  planifierPropositionBestiaire(); planifierRangementImages();
}
function miseAJourAuto() {
  if (majAutoEnCours) { journaliser("Mise à jour automatique : appel ignoré (déjà en cours)"); return; }   // jamais deux lancements en parallèle
  const donjonsPerimes = !referentiel || !donneesAJour(referentiel.versionApp);        // absentes (première utilisation) ou d'une autre version
  const quetesPerimees = !referentielQuetes || !donneesAJour(referentielQuetes.versionApp);
  const recettesPerimeesAuto = typeof recettesPerimees === "function" && recettesPerimees();
  journaliser("Mise à jour automatique (version " + VERSION + ") : donjons " + (donjonsPerimes ? "à faire" : "à jour") + ", quêtes " + (quetesPerimees ? "à faire" : "à jour") + ", recettes " + (recettesPerimeesAuto ? "à faire" : "à jour"));
  if (donjonsPerimes || quetesPerimees || recettesPerimeesAuto) {
    majAutoEnCours = true;
    phasesMaj = [donjonsPerimes ? "donjons" : null, quetesPerimees ? "quetes" : null, recettesPerimeesAuto ? "recettes" : null].filter(Boolean);
    phaseMaj = phasesMaj[0];
  }
  // la mise à jour ne démarre qu'une fois l'animation d'ouverture (logo, titre) entièrement terminée
  if (majAutoEnCours) {
    const attente = Math.max(400, DUREE_INTRO - (Date.now() - DEBUT_SPLASH));
    setTimeout(() => lancerPhaseMaj(phasesMaj[0]), attente);
  }
}
