const JOURS_GROUPE_PERIME = 7, JOURS_REPORT_GROUPE = 2;
const signatureGroupe = () => etat.groupe.map(p => (Number(p.niveau) || 0) + "/" + (Number(p.omega) || 0)).join(",");
function noterGroupe() {                       // appelé à chaque sauvegarde : la date repart dès qu'un niveau change
  const s = signatureGroupe();
  if (!etat.groupeSuivi || etat.groupeSuivi.signature !== s) etat.groupeSuivi = { signature: s, date: new Date().toISOString(), rappel: "" };
}
function verifierGroupe() {
  if (!etat.groupe.length) return;
  const s = etat.groupeSuivi;
  if (!s || !s.date || s.signature !== signatureGroupe()) { noterGroupe(); sauver(); return; }   // première fois ou groupe modifié : le compte repart de maintenant
  const maintenant = Date.now();
  const jours = Math.floor((maintenant - Date.parse(s.date)) / 864e5);
  if (jours < JOURS_GROUPE_PERIME) return;
  if (s.rappel && maintenant < Date.parse(s.rappel)) return;
  proposer("Ton groupe n'a pas évolué depuis " + jours + " jours. Mettre à jour depuis une capture de combat ?", "Importer", () => {
    ouvrirParametres("groupe");
    setTimeout(() => document.getElementById("btn-capture").click(), 150);
  }, () => { etat.groupeSuivi.rappel = new Date(maintenant + JOURS_REPORT_GROUPE * 864e5).toISOString(); sauver(); });   // « Plus tard » : on ne redemande pas avant 2 jours
}
