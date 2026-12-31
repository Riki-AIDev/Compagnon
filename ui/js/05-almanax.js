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
  if ((cache[jour] && cache[demain]) || (almanaxLocal(jour) && almanaxLocal(demain))) { afficherAlmanax(); return; }
  statutAlmanax("Mise à jour de l'Almanax…", false);
  envoyer(`almanax:${jour}|${demain}`);
}
/* Le format de Dofusdude est gardé tel quel ; l'autre est celui des versions jusqu'à la 2.8.1.4 (journées encore en mémoire). */
function normaliserAlmanax(d) {
  if (!d) return d;
  const e = Array.isArray(d) ? d[0] : (Array.isArray(d.data) ? d.data[0] : d);
  if (!e || !Array.isArray(e.itemIds)) return Array.isArray(d) || Array.isArray(d.data) ? null : d;
  const fr = o => (o && (o.fr || o.en)) || "";
  const it = (e.items || [])[0] || {};
  return { src: "jeu", nom: fr(it.name), quantite: (e.quantities || [])[0] ?? "", image: it.img || "", idObjet: Number(e.itemIds[0]) || 0,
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
  if (donnees && donnees.src) return { nom: donnees.nom, quantite: donnees.quantite, image: donnees.image, idObjet: donnees.idObjet, bonus: donnees.bonus };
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
function iconeAlmanax(info) {
  let icone;
  const n = String(info.image || "").match(/(?:^dofus:items|\/img\/items?)\/(\d+)/);      // calendrier du jeu, ou réponse en ligne
  if (n) {                                          // même dossier que les autres objets, téléchargée une seule fois
    icone = document.createElement("img");
    icone.alt = "";
    chargerImage(icone, "dofus:items/" + n[1], () => icone.replaceWith(Object.assign(document.createElement("div"), { className: "icone" })));
  } else {
    icone = document.createElement("div");
  }
  icone.classList.add("icone");
  return icone;
}
function afficherAlmanax() {
  if (typeof majAccueil === "function") majAccueil();
  const jour = dateAlmanax(0), demain = dateAlmanax(1);
  const cache = etat.almanax.cache;
  const manquant = [jour, demain].some(d => !cache[d] && !almanaxLocal(d));
  [["almanax-jour", jour], ["almanax-demain", demain]].forEach(([id, date]) => {
    const conteneur = document.getElementById(id);
    conteneur.replaceChildren();
    const donnees = cache[date], local = almanaxLocal(date);
    if (!donnees && !local) {
      const p = document.createElement("p");
      p.className = "vide"; p.textContent = "Données indisponibles pour le moment.";
      conteneur.appendChild(p);
      return;
    }
    const info = local || lireAlmanax(donnees);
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
