const filePropositions = [];
let propositionAffichee = false;
function proposer(texte, libelleOui, onOui, onNon, options) {
  const p = { texte, libelleOui, onOui, onNon, libelleNon: (options && options.libelleNon) || "Plus tard" };
  if (options && options.devant) filePropositions.unshift(p); else filePropositions.push(p);   // « devant » : passe avant les propositions en attente
  suivantProposition();
}
function suivantProposition() {
  if (propositionAffichee || !filePropositions.length) return;
  if (presentationActive()) { setTimeout(suivantProposition, 3000); return; }   // la présentation passe d'abord
  if (majAutoEnCours || majAppliEnCours || document.getElementById("btn-images-monstres").disabled) { setTimeout(suivantProposition, 3000); return; }   // on attend la fin du travail en cours
  const p = filePropositions.shift();
  propositionAffichee = true;
  const n = document.getElementById("notif-images");
  clearTimeout(minuteurNotif);
  n.hidden = false; n.classList.add("interactif");
  void n.offsetWidth; n.classList.add("visible");   // reflux forcé : la transition part bien de l'état caché
  document.getElementById("notif-texte").textContent = p.texte;
  document.getElementById("notif-remplissage").style.width = "0%";
  document.getElementById("notif-oui").textContent = p.libelleOui;
  document.getElementById("notif-oui").onclick = () => { masquerProposition(true); p.onOui(); };   // un téléchargement relance l'affichage de la notification avec sa barre
  document.getElementById("notif-non").textContent = p.libelleNon;
  document.getElementById("notif-non").onclick = () => { masquerProposition(true); if (p.onNon) p.onNon(); };
  document.getElementById("notif-actions").hidden = false;
}
function masquerProposition(cacher) {
  const n = document.getElementById("notif-images");
  document.getElementById("notif-actions").hidden = true;
  n.classList.remove("interactif");
  if (cacher) { n.classList.remove("visible"); setTimeout(() => { if (!n.classList.contains("visible")) n.hidden = true; }, 500); }
  propositionAffichee = false;
  setTimeout(suivantProposition, 800);
}
/* Images des monstres : après l'écran d'ouverture, tant qu'elles ne correspondent pas à la version actuelle */

/* ═══ Nouvelle version de Compagnon : annoncée dans la notification (Installer / Refuser), affichée jusqu’au choix ═══
   Refuser : la notification se ferme, la mise à jour sera de nouveau proposée au prochain démarrage. */
let majAppliEnCours = false;                   // téléchargement et installation en cours
let majAppliProposee = false;
function recevoirMajDispo(msg) {
  if (majAppliProposee || majAppliEnCours) return;
  majAppliProposee = true;
  const notes = String(msg.notes || "").trim();
  const texte = "Compagnon " + msg.version + " est disponible." + (notes ? " " + (notes.length > 240 ? notes.slice(0, 237) + "…" : notes) : "");
  proposer(texte, "Installer", () => {
    majAppliEnCours = true;
    notifImages("Préparation de la mise à jour…", 0);
    envoyer("maj-installer");
  }, null, { libelleNon: "Refuser", devant: true });
}
function recevoirMajProgression(msg) { majAppliEnCours = true; notifImages(msg.texte, msg.pct); }
function recevoirMajErreur(msg) { majAppliEnCours = false; notifImages(msg.message, 100, 10000); }
