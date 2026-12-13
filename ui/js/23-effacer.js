/* ═══ Effacer les données de l'utilisateur (avancement, groupe, objectifs…) ═══ */
function effacerDonneesUtilisateur() {
  const gardees = { theme: etat.theme, imagesVersion: etat.imagesVersion, donneesQuetes: etat.donneesQuetes, rapportImport: etat.rapportImport, presentationFaite: etat.presentationFaite };
  etat = Object.assign(etatParDefaut(), {
    progression: {}, regionsOuvertes: {}, vueDetaillee: true,
    groupeSuivi: { signature: "", date: "", rappel: "" }
  }, gardees);
  etat.groupe = []; etat.referenceId = "";        // plus aucun personnage : le groupe est à recréer
  noterInstantaneProgression();
  majSelectReference();
  appliquerTheme();
  afficherGroupe();
  appliquerResets();
  ["quotidien", "hebdo"].forEach(afficherListe);
  afficherAlmanax();
  afficherBibliotheque();
  afficherQuetes();
  afficherRepetables();
  afficherAvis();
  if (typeof afficherMetiers === "function") afficherMetiers();
  majAccueilObjectifs();
  majAccueilQuetes();
  majAccueilMonstres();
  if (typeof majAccueilDonjons === "function") majAccueilDonjons();
  afficherGroupeAccueil();
  afficherConseiller();
  sauverMaintenant();
}
document.getElementById("btn-effacer-donnees").addEventListener("click", () => { document.getElementById("effacer-confirm").hidden = false; document.getElementById("effacer-statut").textContent = ""; });
document.getElementById("btn-effacer-non").addEventListener("click", () => { document.getElementById("effacer-confirm").hidden = true; });
document.getElementById("btn-effacer-oui").addEventListener("click", () => {
  document.getElementById("effacer-confirm").hidden = true;
  effacerDonneesUtilisateur();
  document.getElementById("effacer-statut").textContent = "";
  fermerPresentation();                                   // on repart de zéro : l'Assistant de démarrage se relance
  etat.presentationFaite = false; presentation.demarree = false;
  sauverMaintenant();
  lancerPresentationSiBesoin();
});

{ const sv = document.getElementById("splash-version"); if (sv) sv.textContent = "v" + VERSION; }
