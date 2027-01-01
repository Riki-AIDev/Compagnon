"use strict";

/* ═══ Pont avec l'application (Rust) ═══ */
const pont = window.pontCompagnon || (window.chrome && window.chrome.webview);
function envoyer(texte) { if (pont) { if (typeof noterEnvoi === "function") noterEnvoi(texte); pont.postMessage(texte); } }
if (pont) {
  pont.addEventListener("message", e => {   // toute erreur de traitement est journalisée avec sa trace (le message du navigateur seul est parfois vide)
    let type = "?";
    try { type = JSON.parse(e.data).type; } catch (_) { /* ignoré */ }
    try { traiterMessage(e); } catch (err) { journaliser("Erreur (message " + type + ") : " + (err && err.stack ? err.stack : err)); }
  });
  const traiterMessage = e => {
    let msg;
    try { msg = JSON.parse(e.data); } catch (_) { return; }
    if (msg.type === "init") { etapeSplash(25, "Chargement des données…"); demarrer(msg); }
    else if (msg.type === "maj-dispo") recevoirMajDispo(msg);             // nouvelle version de Compagnon publiée
    else if (msg.type === "maj-progression") recevoirMajProgression(msg);
    else if (msg.type === "maj-erreur") recevoirMajErreur(msg);
    else if (msg.type === "almanax") recevoirAlmanax(msg);
    else if (msg.type === "evenements") recevoirEvenements(msg);         // dates d'ouverture de Nowel, Halouine, Pwâk et Vulkania
    else if (msg.type === "capture") { if (msg.auto) chargerImageCapture(msg).then(px => appliquerCaptureAuto(msg.mots || [], px, msg.lignes)); else chargerImageCapture(msg).then(px => recevoirCapture(msg.mots || [], "", px, msg.lignes)); }
    else if (msg.type === "capture-reponse") reponseCapture(!!msg.ok);
    else if (msg.type === "barre") recevoirBarre(msg);
    else if (msg.type === "barre-outil") ouvrirDepuisBarre(msg.outil);
    else if (msg.type === "echange-envoi") recevoirEnvoiEchange(msg);
    else if (msg.type === "echange-liste") recevoirListeEchanges(msg);
    else if (msg.type === "raccourci") recevoirRaccourci(msg);
    else if (msg.type === "musique") recevoirMusique(msg);
    else if (msg.type === "carte-enregistree") recevoirCarteId(msg);
    else if (msg.type === "editeur") recevoirEditeur(msg);
    else if (msg.type === "passages-enregistres") cartePassagesEnregistres(msg);
    else if (msg.type === "atelier-partage") recevoirAtelierPartage(msg);
    else if (msg.type === "pastille") { reglages.pastille = !!msg.actif; const c = document.getElementById("opt-pastille"); if (c) c.checked = !!msg.actif; }
    else if (msg.type === "capture-erreur" && msg.auto) notifier("Capture impossible", msg.message, true);
    else if (msg.type === "capture-erreur") { arreterCapture(); recevoirCapture([], "Lecture automatique impossible (" + msg.message + "). Tu peux saisir les niveaux à la main ci-dessous."); }
    else if (msg.type === "capture-annule") arreterCapture();
    else if (msg.type === "images-monstres") recevoirImagesMonstres(msg);
    else if (msg.type === "carte-jeu") recevoirCarteJeu(msg);
    else if (msg.type === "image-jeu") recevoirImageJeu(msg);
    else if (msg.type === "images-paquets") { if (msg.genres === "items") imgToutObjetsRecus(msg.ok); }
    else if (msg.type === "images-etat") recevoirEtatImages(msg);
    else if (msg.type === "quetes-ecrit") { etat.donneesQuetes = null; const p = document.getElementById("import-quetes-statut"); if (p) p.textContent = (p.textContent || "") + " Enregistré dans data\\quetes.json (" + Math.round(msg.octets / 1024) + " Ko)."; }   // simple texte : ne doit jamais toucher à l'écran d'ouverture ni au blocage
    else if (msg.type === "import") { noterImport(msg); recevoirImport(msg); }
    else if (msg.type === "import-fin") { noterImport(msg); finImport(msg.genre); }
    else if (msg.type === "import-erreur") { noterImport(msg); erreurImport(msg.message); }
    else if (msg.type === "sauvegardes") recevoirListeSauvegardes(msg);
    else if (msg.type === "restauration") recevoirRestauration(msg);
    else if (msg.type === "info-sauvegarde") statutSauvegarde(msg.message, !msg.ok);
    else if (msg.type === "demarrage-etat") { reglages.lancerDemarrage = !!msg.actif; const c = document.getElementById("opt-demarrage"); if (c) c.checked = !!msg.actif; }
    else if (msg.type === "solution-valider") basculerQuete(Number(msg.id), !!msg.fait, listeSolution);
    else if (msg.type === "outil-action") { if (msg.a && msg.a.outil === "jour") objActionJour(msg.a); else if (msg.a && msg.a.outil === "quete") ouvrirOutilQuete(Number(msg.a.id)); else if (msg.a && msg.a.outil === "solution") solutionAtelier(Number(msg.a.id)); else if (msg.a && msg.a.outil === "suivre") suiviQuete(Number(msg.a.id)); else if (msg.a && msg.a.outil === "signaler") { envoyer("recherche-lancer:barre-compagnon"); sgOuvrir("quete", Number(msg.a.id)); } else if (msg.a && msg.a.outil === "rapport") sgDepuisFenetre(msg.a); else if (msg.a && msg.a.outil === "chasse-finie") hcNoter("chasse", "Chasse au trésor terminée"); else if (msg.a && msg.a.outil === "pas") sqPoserPas(Number(msg.a.id), Number(msg.a.n) || 0); else if (msg.a && msg.a.outil === "trajet") { const q = listeSolution.find(x => x.id === Number(msg.a.id)); if (q) sqVoirTrajet(q, Number(msg.a.n) || 0); } else actionOutil(msg.a || {}); }
    else if (msg.type === "guide-action") actionGuide(msg.a);
    else if (msg.type === "notif-action") elActionNotif(String(msg.a || ""));          // boutons des notifications d'élevage (52-elevage-calculs.js)
    else if (msg.type === "equipements") recevoirEquipements(msg);
    else if (msg.type === "encyclopedie") recevoirEncyclopedie(msg);
    else if (msg.type === "classes") recevoirClasses(msg);
    else if (msg.type === "recherche") rechRecevoir(msg);                                  // barre de recherche sur le jeu (58-recherche-jeu.js)
    else if (msg.type === "enclos-reglage" || msg.type === "hdv-reglage") jeuReglage(msg);   // 59-sur-le-jeu.js
    else if (msg.type === "suivi-action") suiviAction(msg.a || {});                          // 69-suivi-jeu.js
    else if (msg.type === "missions-lues") gmRecevoirLecture(msg);                            // 68b-missions-lecture.js
    else if (msg.type === "historique-complet") hcRecevoir(msg);                             // 70-historique-complet.js
    else if (msg.type === "signalement") sgRecevoir(msg);                                    // 71-signaler.js
    else if (msg.type === "enclos-action") enclosAction(msg.a || {});
    else if (msg.type === "equip-image") recevoirImageStuff(msg);
    else if (msg.type === "equip-reco-etape") recevoirEtapeReco(msg);
    else if (msg.type === "equip-reco") recevoirReco(msg);
    else if (msg.type === "sauve") etatLiaison("Progression enregistrée à " + new Date().toLocaleTimeString("fr-FR"));
  };
}

document.getElementById("opt-demarrage").addEventListener("change", ev => {
  reglages.lancerDemarrage = ev.target.checked;
  envoyer("reglage-demarrage:" + (ev.target.checked ? "1" : "0"));
});
document.getElementById("opt-pastille").addEventListener("change", ev => {
  reglages.pastille = ev.target.checked;
  envoyer("pastille:" + (ev.target.checked ? "1" : "0"));
});
document.getElementById("opt-zone").addEventListener("change", ev => {
  reglages.reduireZone = ev.target.checked;
  envoyer("reglage-zone:" + (ev.target.checked ? "1" : "0"));
});

/* ═══ Diagnostic de la liaison (affiché en bas de la fenêtre) ═══ */
function etatLiaison(texte) {
  const zone = document.getElementById("liaison");
  if (zone) zone.textContent = "Compagnon " + VERSION + " · " + texte;
}

/* ═══ Utilitaires ═══ */
const pad = n => String(n).padStart(2, "0");
const ymd = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
/* Confirmation dans la fenêtre (les boîtes confirm() du navigateur ne sont pas utilisables dans la version Tauri) */
function demanderConfirmation(texte, libelleOk) {
  return new Promise(resoudre => {
    const fond = el("div", "presentation confirmation-fond"), boite = el("div", "carte confirmation-boite");
    const non = el("button", "bouton-petit", "Annuler"), oui = el("button", "bouton", libelleOk || "Confirmer");
    non.type = oui.type = "button";
    const fermer = v => { fond.remove(); document.removeEventListener("keydown", clavier, true); resoudre(v); };
    const clavier = ev => { if (ev.key === "Escape") { ev.preventDefault(); fermer(false); } else if (ev.key === "Enter") { ev.preventDefault(); fermer(true); } };
    non.addEventListener("click", () => fermer(false)); oui.addEventListener("click", () => fermer(true));
    fond.addEventListener("mousedown", ev => { if (ev.target === fond) fermer(false); });
    const actions = el("div", "confirmation-actions"); actions.append(non, oui);
    boite.append(el("p", "", texte), actions); fond.appendChild(boite); document.body.appendChild(fond);
    document.addEventListener("keydown", clavier, true); oui.focus();
  });
}
const uid = () => Math.random().toString(36).slice(2, 10);
const heureMin = s => { const [h, m] = String(s).split(":").map(Number); return [h || 0, m || 0]; };
