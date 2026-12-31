/* ═══ Menu et pages ═══ */
/* groupes du menu : un seul ouvert ; aller sur une page ouvre le sien. Le dernier ouvert est retenu. */
const MENU_CLE = "compagnon-menu";
function menuOuvrir(id) {
  document.querySelectorAll(".mn-groupe").forEach(g => { const o = g.dataset.groupe === id; g.classList.toggle("ouvert", o); g.querySelector(".mn-liste").hidden = !o; g.querySelector(".mn-titre").setAttribute("aria-expanded", String(o)); });
  localStorage.setItem(MENU_CLE, id || "");
}
function menuMarquer(page) {
  document.querySelectorAll("#menu button[data-page]").forEach(b => { const a = b.dataset.page === page; b.classList.toggle("actif", a); if (a) b.setAttribute("aria-current", "page"); else b.removeAttribute("aria-current"); });
  document.querySelectorAll(".mn-groupe").forEach(g => { const ici = !!g.querySelector('[data-page="' + page + '"]'); g.classList.toggle("ici", ici); if (ici && !g.classList.contains("ouvert")) menuOuvrir(g.dataset.groupe); });
}
const SOUS_PAGES = ["bestiaire", "donjons", "equipements", "panoplies", "objets", "succes", "quetes", "avis", "titres", "defis"];
let derniereSousPage = "donjons";
function aller(page) {
  if (page === "parametres") { ouvrirParametres(); return; }       // les paramètres s'ouvrent dans la fenêtre guidée
  let sous = null;
  if (SOUS_PAGES.includes(page)) { sous = page; page = "encyclopedie"; }
  else if (page === "encyclopedie") sous = derniereSousPage;
  const versAssistant = page === "conseiller" && !document.getElementById("conseiller").classList.contains("visible");
  document.querySelectorAll(".page").forEach(p => p.classList.toggle("visible", p.id === page));
  menuMarquer(sous || page);
  if (page === "agenda" && typeof objAfficher === "function") objAfficher();
  if (sous) {
    derniereSousPage = sous;
    if (sous === "quetes" && typeof afficherQuetes === "function") afficherQuetes();
    if (sous === "avis" && typeof afficherAvis === "function") afficherAvis();
    document.querySelectorAll(".sous-page").forEach(p => p.classList.toggle("visible", p.id === sous));
    document.getElementById("ency-titre").replaceChildren(...[...document.querySelector('#menu [data-page="' + sous + '"]').childNodes].map(x => x.cloneNode(true)));
    if (typeof ouvrirEncyclopedie === "function") ouvrirEncyclopedie(sous);
    if (sous === "quetes") afficherRoute();
  }
  if (versAssistant) { nouvelleReplique(); ouvrirAssistant(); }
  if (page === "accueil") majAccueil();
  if (page === "echanges" && typeof ouvrirEchanges === "function") ouvrirEchanges(true);
  if (page === "equipement" && typeof ouvrirEquipement === "function") ouvrirEquipement();
  if (page === "identite" && typeof ouvrirCarteId === "function") ouvrirCarteId();
  if (page === "forgemagie" && typeof ouvrirForgemagie === "function") ouvrirForgemagie();
  if (page === "elevage" && typeof ouvrirElevage === "function") ouvrirElevage();
  if (page === "niveaux" && typeof ouvrirNiveaux === "function") ouvrirNiveaux();
  if (page === "classes" && typeof ouvrirClasses === "function") ouvrirClasses();
  if (page === "historique") ouvrirHistorique();
  if (page === "almanax-annee" && typeof ouvrirAlmanax === "function") ouvrirAlmanax();
  if (page === "carte" && typeof ouvrirCarte === "function") ouvrirCarte();
  if (page === "metiers" && typeof ouvrirAtelierPartage === "function") ouvrirAtelierPartage();
  document.querySelector(".parchemin").scrollTop = 0;
}
document.querySelectorAll(".mn-titre").forEach(b => b.addEventListener("click", () => { const g = b.parentElement; menuOuvrir(g.classList.contains("ouvert") ? "" : g.dataset.groupe); }));
menuOuvrir(localStorage.getItem(MENU_CLE) || "progression");
// chasse au trésor : s'ouvre dans sa propre fenêtre (gérée par Rust)
document.getElementById("btn-chasse").addEventListener("click", () => {
  if (!pont) { etatLiaison("Cette fenêtre ne s'ouvre que depuis Compagnon lancé normalement"); return; }
  envoyer("detacher-chasse:" + (document.body.dataset.theme || "ardoise"));
});
document.getElementById("btn-dopeuls").addEventListener("click", () => ouvrirOutil("dopeuls"));
document.getElementById("btn-trous").addEventListener("click", () => ouvrirTrous());
document.getElementById("btn-moisson").addEventListener("click", () => ouvrirOutil("moisson"));
document.getElementById("btn-montee").addEventListener("click", () => ouvrirMontee());
document.querySelectorAll("#menu button[data-page]").forEach(b => b.addEventListener("click", () => aller(b.dataset.page)));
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
  // objectifs : rien à effacer, une case ne vaut que pour sa période (04-objectifs.js) ; la page se redessine quand une période change
  if (typeof objVerifierPeriodes === "function") objVerifierPeriodes();
  if (modifie) sauver();
}
