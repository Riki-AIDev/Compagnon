const filePropositions = [];
let propositionAffichee = false;
function proposer(texte, libelleOui, onOui, onNon, options) {
  const p = { texte, libelleOui, onOui, onNon, libelleNon: (options && options.libelleNon) || "Plus tard", notes: options && options.notes };
  if (options && options.devant) filePropositions.unshift(p); else filePropositions.push(p);   // « devant » : passe avant les propositions en attente
  suivantProposition();
}
function suivantProposition() {
  if (propositionAffichee || !filePropositions.length) return;
  if (presentationActive()) { setTimeout(suivantProposition, 3000); return; }   // la présentation passe d'abord
  if (majAutoEnCours || majAppliEnCours) { setTimeout(suivantProposition, 3000); return; }   // on attend la fin du travail en cours
  const p = filePropositions.shift();
  propositionAffichee = true;
  const n = document.getElementById("notif-images");
  clearTimeout(minuteurNotif);
  n.hidden = false; n.classList.add("interactif");
  void n.offsetWidth; n.classList.add("visible");   // reflux forcé : la transition part bien de l'état caché
  document.getElementById("notif-texte").textContent = p.texte;
  const notes = document.getElementById("notif-notes");
  notes.replaceChildren(...(p.notes || []).map(([titre, texte]) => { const l = el("p"); if (titre) l.append(el("strong", "", titre), " : "); l.append(texte); return l; }));
  notes.hidden = !notes.childNodes.length; notes.scrollTop = 0;
  n.classList.toggle("detail", !notes.hidden);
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
  n.classList.remove("interactif", "detail");
  document.getElementById("notif-notes").hidden = true;
  if (cacher) { n.classList.remove("visible"); setTimeout(() => { if (!n.classList.contains("visible")) n.hidden = true; }, 500); }
  propositionAffichee = false;
  setTimeout(suivantProposition, 800);
}
/* Images des monstres : après l'écran d'ouverture, tant qu'elles ne correspondent pas à la version actuelle */

/* ═══ Nouvelle version de Compagnon : annoncée dans la notification (Installer / Refuser), affichée jusqu’au choix ═══
   Refuser : la notification se ferme, la mise à jour sera de nouveau proposée au prochain démarrage. */
let majAppliEnCours = false;                   // téléchargement et installation en cours
let majAppliProposee = false;
/* Notes de version → [titre, texte] par ligne. Les anciennes versions tiennent en un seul paragraphe : on coupe à chaque « Sujet : … ». */
function lignesNotes(notes) {
  return String(notes || "").replace(/\r/g, "").split(/\n+/).flatMap((l, i, t) => t.length > 1 ? [l] : l.split(/(?<=[.!?…]) (?=[A-ZÀ-Ý][^.:;()«»]{1,38} : )/)).map(l => l.replace(/^[-•*]\s*/, "").trim()).filter(Boolean)
    .map(l => { const x = l.match(/^([A-ZÀ-Ý][^.:;()«»]{1,38}) : (.+)$/s); return x ? [x[1], x[2].charAt(0).toUpperCase() + x[2].slice(1)] : ["", l]; });
}
function recevoirMajDispo(msg) {
  if (majAppliProposee || majAppliEnCours) return;
  majAppliProposee = true;
  const texte = "Compagnon " + versionAffichee(msg.version) + " est disponible";      // le programme donne le numéro technique (2.7.1001)
  proposer(texte, "Installer", () => {
    majAppliEnCours = true;
    notifImages("Préparation de la mise à jour…", 0);
    envoyer("maj-installer");
  }, null, { libelleNon: "Refuser", devant: true, notes: lignesNotes(msg.notes) });
}
function recevoirMajProgression(msg) { majAppliEnCours = true; notifImages(msg.texte, msg.pct); }
function recevoirMajErreur(msg) { majAppliEnCours = false; notifImages(msg.message, 100, 10000); }
