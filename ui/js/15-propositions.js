const filePropositions = [];
let propositionAffichee = false;
function proposer(texte, libelleOui, onOui, onNon) {
  filePropositions.push({ texte, libelleOui, onOui, onNon });
  suivantProposition();
}
function suivantProposition() {
  if (propositionAffichee || !filePropositions.length) return;
  if (presentationActive()) { setTimeout(suivantProposition, 3000); return; }   // la présentation passe d'abord
  if (majAutoEnCours || document.getElementById("btn-images-monstres").disabled) { setTimeout(suivantProposition, 3000); return; }   // on attend la fin du travail en cours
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
