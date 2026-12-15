/* ═══ Almanax ═══ */
let dateJourAffichee = "";
function dateAlmanax(decalageJours = 0) {
  const [h, m] = heureMin(reglages.almanaxHeure);
  const d = new Date(Date.now() - (h * 60 + m) * 60000);
  d.setDate(d.getDate() + decalageJours);
  return ymd(d);
}
function demanderAlmanax() {
  const jour = dateAlmanax(0), demain = dateAlmanax(1);
  dateJourAffichee = jour;
  const cache = etat.almanax.cache;
  if (cache[jour] && cache[demain]) { afficherAlmanax(); return; }
  statutAlmanax("Mise à jour de l'Almanax…", false);
  envoyer(`almanax:${jour}|${demain}`);
}
/* DofusDB : une entrée par jour (itemIds, quantities, items[] avec l'image, desc.fr avec des balises <b>) ; on n'en garde que l'utile (la réponse complète pèse plusieurs Ko).
   Le format de Dofusdude (secours) est conservé tel quel. */
function normaliserAlmanax(d) {
  if (!d) return d;
  const e = Array.isArray(d) ? d[0] : (Array.isArray(d.data) ? d.data[0] : d);
  if (!e || !Array.isArray(e.itemIds)) return Array.isArray(d) || Array.isArray(d.data) ? null : d;
  const fr = o => (o && (o.fr || o.en)) || "";
  const it = (e.items || [])[0] || {};
  return { src: "dofusdb", nom: fr(it.name), quantite: (e.quantities || [])[0] ?? "", image: it.img || "", idObjet: Number(e.itemIds[0]) || 0,
    bonus: fr(e.desc).replace(/<[^>]+>/g, ""), titreBonus: fr(e.name) };
}
function recevoirAlmanax(msg) {
  msg.jour = normaliserAlmanax(msg.jour); msg.demain = normaliserAlmanax(msg.demain);
  const [jour, demain] = msg.dates;
  if (msg.jour) etat.almanax.cache[jour] = msg.jour;
  if (msg.demain) etat.almanax.cache[demain] = msg.demain;
  Object.keys(etat.almanax.cache).forEach(d => { if (d < dateAlmanax(0)) delete etat.almanax.cache[d]; });
  afficherAlmanax();
  sauver();
}
function lireAlmanax(donnees) {
  if (donnees && donnees.src === "dofusdb") return { nom: donnees.nom, quantite: donnees.quantite, image: donnees.image, idObjet: donnees.idObjet, bonus: donnees.bonus };
  const tribut = donnees.tribute || {};
  const objet = tribut.item || {};
  const images = objet.image_urls || {};
  return {
    nom: objet.name || tribut.name || "",
    quantite: tribut.quantity ?? "",
    image: images.icon || images.sd || images.hq || "",
    idObjet: Number(objet.ankama_id) || 0,
    bonus: (donnees.bonus && donnees.bonus.description) || ""
  };
}
let iconesAlmanaxDemandees = 0;
function demanderIconesAlmanax() {                  // numéro d'icône des offrandes (une toute petite requête DofusDB), puis réaffichage
  if (Date.now() - iconesAlmanaxDemandees < 30000) return;
  iconesAlmanaxDemandees = Date.now();
  const ids = [...new Set(Object.values(etat.almanax.cache).map(d => lireAlmanax(d).idObjet).filter(i => i && !etat.almanax.icones[i]))];
  if (!ids.length || !enLigne()) return;
  const essai = () => {
    if (typeof metiersOccupe === "function" && metiersOccupe()) { setTimeout(essai, 5000); return; }
    metiersLancer([["aobjets", ids.join(",")]], afficherAlmanax);
  };
  setTimeout(essai, 1500);
}
function iconeAlmanax(info) {
  let icone;
  const urlIcone = /^https:\/\/api\.dofusdb\.fr\//.test(info.image || "") ? info.image : (info.idObjet ? etat.almanax.icones[info.idObjet] : "");
  if (urlIcone) {                                   // icône de l'objet d'après DofusDB : même dossier que les autres objets, téléchargée une seule fois
    icone = document.createElement("img");
    icone.alt = "";
    chargerImage(icone, urlIcone, () => icone.replaceWith(Object.assign(document.createElement("div"), { className: "icone" })));
  } else {
    if (info.idObjet) demanderIconesAlmanax();
    icone = document.createElement("div");
  }
  icone.classList.add("icone");
  return icone;
}
function afficherAlmanax() {
  if (typeof majAccueil === "function") majAccueil();
  const jour = dateAlmanax(0), demain = dateAlmanax(1);
  const cache = etat.almanax.cache;
  const manquant = !cache[jour] || !cache[demain];
  [["almanax-jour", jour], ["almanax-demain", demain]].forEach(([id, date]) => {
    const conteneur = document.getElementById(id);
    conteneur.replaceChildren();
    const donnees = cache[date];
    if (!donnees) {
      const p = document.createElement("p");
      p.className = "vide"; p.textContent = "Données indisponibles pour le moment.";
      conteneur.appendChild(p);
      return;
    }
    const info = lireAlmanax(donnees);
    if (!info.nom) {
      const p = document.createElement("p");
      p.className = "vide";
      p.textContent = "Format de réponse inattendu : " + JSON.stringify(donnees).slice(0, 180);
      conteneur.appendChild(p);
      return;
    }
    const objet = document.createElement("div");
    objet.className = "objet";
    const icone = iconeAlmanax(info);
    const texte = document.createElement("div");
    const nom = document.createElement("strong"); nom.textContent = info.nom;
    texte.append(nom, document.createElement("br"), "Quantité : " + info.quantite);
    objet.append(icone, texte);
    conteneur.appendChild(objet);
    if (info.bonus) {
      const b = document.createElement("p");
      b.className = "bonus"; b.textContent = info.bonus;
      conteneur.appendChild(b);
    }
  });
  document.getElementById("alm-fait").checked = etat.almanax.fait === jour;
  statutAlmanax(manquant ? "Impossible de joindre la source en ligne (dofusdu.de)." : "Source : dofusdu.de", manquant);
}
function statutAlmanax(texte, afficherBouton) {
  document.getElementById("almanax-statut").textContent = texte;
  document.getElementById("alm-reessayer").hidden = !afficherBouton;
}
document.getElementById("alm-fait").addEventListener("change", e => {
  etat.almanax.fait = e.target.checked ? dateAlmanax(0) : "";
  sauver();
});
document.getElementById("alm-reessayer").addEventListener("click", demanderAlmanax);
