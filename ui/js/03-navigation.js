/* ═══ Navigation entre les onglets ═══ */
const SOUS_PAGES = ["bestiaire", "donjons", "equipements", "panoplies", "objets", "succes", "quetes", "avis"];
let derniereSousPage = "donjons";
function aller(page) {
  if (page === "parametres") { ouvrirParametres(); return; }       // les paramètres s'ouvrent dans la fenêtre guidée
  let sous = null;
  if (SOUS_PAGES.includes(page)) { sous = page; page = "encyclopedie"; }
  else if (page === "encyclopedie") sous = derniereSousPage;
  const versAssistant = page === "conseiller" && !document.getElementById("conseiller").classList.contains("visible");
  document.querySelectorAll(".page").forEach(p => p.classList.toggle("visible", p.id === page));
  document.querySelectorAll(".onglets button").forEach(b => b.classList.toggle("actif", b.dataset.page === page));
  if (sous) {
    derniereSousPage = sous;
    if (sous === "quetes" && typeof afficherQuetes === "function") afficherQuetes();
    if (sous === "avis" && typeof afficherAvis === "function") afficherAvis();
    document.querySelectorAll(".sous-page").forEach(p => p.classList.toggle("visible", p.id === sous));
    document.querySelectorAll("#encyclopedie > .sous-onglets button").forEach(b => b.classList.toggle("actif", b.dataset.sous === sous));
    if (typeof ouvrirEncyclopedie === "function") ouvrirEncyclopedie(sous);
    if (sous === "quetes") afficherRoute();
  }
  if (versAssistant) { nouvelleReplique(); ouvrirAssistant(); }
  if (page === "accueil") majAccueil();
  if (page === "echanges" && typeof ouvrirEchanges === "function") ouvrirEchanges(true);
  if (page === "equipement" && typeof ouvrirEquipement === "function") ouvrirEquipement();
  if (page === "identite" && typeof ouvrirCarteId === "function") ouvrirCarteId();
  if (page === "forgemagie" && typeof ouvrirForgemagie === "function") ouvrirForgemagie();
  if (page === "multicompte" && typeof ouvrirMulticompte === "function") ouvrirMulticompte();
  if (page === "metiers" && typeof ouvrirAtelierPartage === "function") ouvrirAtelierPartage();
  document.querySelector(".parchemin").scrollTop = 0;
}
document.querySelectorAll("#encyclopedie > .sous-onglets button").forEach(b => b.addEventListener("click", () => aller(b.dataset.sous)));
// chasse au trésor : s'ouvre dans sa propre fenêtre (gérée par Rust)
document.getElementById("btn-chasse").addEventListener("click", () => {
  if (!pont) { etatLiaison("Cette fenêtre ne s'ouvre que depuis Compagnon lancé normalement"); return; }
  envoyer("detacher-chasse:" + (document.body.dataset.theme || "ardoise"));
});
document.getElementById("btn-dopeuls").addEventListener("click", () => ouvrirOutil("dopeuls"));
document.getElementById("btn-trous").addEventListener("click", () => ouvrirTrous());
document.getElementById("btn-identite").addEventListener("click", () => aller("identite"));
document.getElementById("btn-forgemagie").addEventListener("click", () => aller("forgemagie"));
document.getElementById("btn-multicompte").addEventListener("click", () => aller("multicompte"));
document.getElementById("btn-moisson").addEventListener("click", () => ouvrirOutil("moisson"));
document.getElementById("btn-montee").addEventListener("click", () => ouvrirMontee());
document.querySelectorAll(".onglets button").forEach(b => b.addEventListener("click", () => aller(b.dataset.page)));
document.querySelectorAll("[data-aller]").forEach(b => b.addEventListener("click", () => aller(b.dataset.aller)));

/* ═══ Resets automatiques ═══ */
function dernierResetQuotidien(maintenant) {
  const [h, m] = heureMin(reglages.quotidien);
  const d = new Date(maintenant);
  d.setHours(h, m, 0, 0);
  if (d > maintenant) d.setDate(d.getDate() - 1);
  return d;
}
function dernierResetHebdo(maintenant, jour = reglages.hebdoJour, heure = reglages.hebdoHeure) {
  const [h, m] = heureMin(heure);
  const d = new Date(maintenant);
  d.setHours(h, m, 0, 0);
  d.setDate(d.getDate() - ((d.getDay() - jour + 7) % 7));
  if (d > maintenant) d.setDate(d.getDate() - 7);
  return d;
}
function appliquerResets() {
  const maintenant = new Date();
  let modifie = false;
  // trousseau des donjons : remis à zéro par le jeu chaque mardi à 10 h, quel que soit le réglage des objectifs hebdomadaires
  const trousseau = dernierResetHebdo(maintenant, 2, "10:00").toISOString();
  if (!etat.resets.trousseau || etat.resets.trousseau < trousseau) {
    const avant = etat.resets.trousseau || etat.resets.hebdo;                // première fois : dernière remise à zéro connue
    if (avant && avant < trousseau) { Object.values(etat.progression || {}).forEach(pr => Object.values(pr.donjons || {}).forEach(p => { p.semaine = false; })); afficherBibliotheque(); }
    etat.resets.trousseau = trousseau;
    modifie = true;
  }
  [["quotidien", dernierResetQuotidien(maintenant)], ["hebdo", dernierResetHebdo(maintenant)]].forEach(([type, date]) => {
    const iso = date.toISOString();
    if (!etat.resets[type]) {            // première utilisation : on note juste la date
      etat.resets[type] = iso;
      modifie = true;
    } else if (etat.resets[type] < iso) { // un reset est passé depuis la dernière fois
      etat.objectifs.filter(o => o.type === type).forEach(o => { o.fait = false; });
      etat.resets[type] = iso;
      modifie = true;
      afficherListe(type);
    }
  });
  if (modifie) sauver();
}
