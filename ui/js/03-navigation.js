/* ═══ Navigation entre les onglets ═══ */
const SOUS_PAGES = ["donjons", "quetes", "repetables", "monstres", "avis"];
let derniereSousPage = "donjons";
function voletQuetes(volet, section) {
  const racine = document.getElementById(section || "quetes");
  racine.querySelectorAll(".volet").forEach(v => v.classList.toggle("visible", v.id === "volet-" + volet || v.id === volet));
  racine.querySelectorAll(".niveau2 button").forEach(b => b.classList.toggle("actif", b.dataset.volet === volet));
}
document.querySelectorAll("#quetes .niveau2 button").forEach(b => b.addEventListener("click", () => voletQuetes(b.dataset.volet, "quetes")));
function aller(page) {
  if (page === "parametres") { ouvrirParametres(); return; }       // les paramètres s'ouvrent dans la fenêtre guidée
  let sous = null;
  if (page === "repetables") { voletQuetes("repetables"); page = "quetes"; }
  if (SOUS_PAGES.includes(page)) { sous = page; page = "encyclopedie"; }
  else if (page === "encyclopedie") sous = derniereSousPage;
  if (page === "conseiller" && !document.getElementById("conseiller").classList.contains("visible")) { nouvelleReplique(); majReplique(); }
  document.querySelectorAll(".page").forEach(p => p.classList.toggle("visible", p.id === page));
  document.querySelectorAll(".onglets button").forEach(b => b.classList.toggle("actif", b.dataset.page === page));
  if (sous) {
    derniereSousPage = sous;
    if (sous === "quetes" && typeof afficherQuetes === "function") afficherQuetes();
    if (sous === "avis" && typeof afficherAvis === "function") afficherAvis();
    if (sous === "monstres" && typeof afficherMonstres === "function") afficherMonstres();
    document.querySelectorAll(".sous-page").forEach(p => p.classList.toggle("visible", p.id === sous));
    document.querySelectorAll("#encyclopedie > .sous-onglets button").forEach(b => b.classList.toggle("actif", b.dataset.sous === sous));
  }
  if (page === "equipement" && typeof ouvrirEquipement === "function") ouvrirEquipement();
  document.querySelector(".parchemin").scrollTop = 0;
}
document.querySelectorAll("#encyclopedie > .sous-onglets button").forEach(b => b.addEventListener("click", () => aller(b.dataset.sous)));
// chasse au trésor : s'ouvre dans sa propre fenêtre (gérée par AutoHotkey)
document.getElementById("btn-chasse").addEventListener("click", () => {
  if (!pont) { etatLiaison("Cette fenêtre ne s'ouvre que depuis Compagnon lancé normalement"); return; }
  envoyer("detacher-chasse:" + (document.body.dataset.theme || "ardoise"));
});
document.getElementById("btn-dopeuls").addEventListener("click", () => ouvrirOutil("dopeuls"));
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
function dernierResetHebdo(maintenant) {
  const [h, m] = heureMin(reglages.hebdoHeure);
  const d = new Date(maintenant);
  d.setHours(h, m, 0, 0);
  d.setDate(d.getDate() - ((d.getDay() - reglages.hebdoJour + 7) % 7));
  if (d > maintenant) d.setDate(d.getDate() - 7);
  return d;
}
function appliquerResets() {
  const maintenant = new Date();
  let modifie = false;
  [["quotidien", dernierResetQuotidien(maintenant)], ["hebdo", dernierResetHebdo(maintenant)]].forEach(([type, date]) => {
    const iso = date.toISOString();
    if (!etat.resets[type]) {            // première utilisation : on note juste la date
      etat.resets[type] = iso;
      modifie = true;
    } else if (etat.resets[type] < iso) { // un reset est passé depuis la dernière fois
      etat.objectifs.filter(o => o.type === type).forEach(o => { o.fait = false; });
      if (type === "hebdo") {
        Object.values(etat.progression || {}).forEach(pr => Object.values(pr.donjons || {}).forEach(p => { p.semaine = false; }));   // tous les personnages
        afficherBibliotheque();
      }
      etat.resets[type] = iso;
      modifie = true;
      afficherListe(type);
    }
  });
  if (modifie) sauver();
}
