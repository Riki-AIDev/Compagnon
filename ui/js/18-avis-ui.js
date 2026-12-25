function iconeMonstre(url, taille, capture) {
  // url : une adresse, ou une liste d'adresses (mosaïque pour un avis qui désigne plusieurs monstres)
  const urls = Array.isArray(url) ? url.filter(Boolean) : (url ? [url] : []);
  const boite = el("span", "icone-donjon " + (taille || "petite") + (urls.length > 1 ? " mosaique m" + urls.length : "") + (capture ? " capture" : ""));
  const secours = () => { boite.replaceChildren(el("span", "icone-secours", "👹")); boite.classList.remove("mosaique"); };
  if (!urls.length) { secours(); return boite; }
  urls.forEach(u => {
    const img = document.createElement("img");
    img.alt = ""; img.loading = "lazy";
    chargerImage(img, u, () => { if (urls.length === 1) secours(); else img.remove(); });
    boite.appendChild(img);
  });
  return boite;
}
/* Fiche d'un avis de recherche : la même dans l'Encyclopédie et dans l'Assistant */
function construireFicheAvis(e, entrees, ouvrir) {
  const blocs = [];
  const entete = el("div", "reco-entete");
  const titre = el("div", "reco-titre");
  titre.appendChild(el("h3", "", e.nom));
  titre.appendChild(el("small", "", e.niveau ? "Niveau " + e.niveau : ""));
  entete.append(iconeMonstre(e.imgs && e.imgs.length > 1 ? e.imgs : e.img, "grande", entreeFaite(e)), titre);
  // récompense de la capture (objets donnés par la quête), à droite du nom et du niveau
  const objetsRec = new Map();
  e.quetes.forEach(q => (q.etapes || []).forEach(et => ((et.recompenses && et.recompenses.objets) || []).forEach(o => {
    const k = o.id || o.nom;
    if (objetsRec.has(k)) objetsRec.get(k).qte = (objetsRec.get(k).qte || 1) + (o.qte || 1); else objetsRec.set(k, { ...o });
  })));
  if (objetsRec.size) {
    const rc = el("div", "recompense-capture");
    rc.appendChild(el("small", "", "Récompense"));
    const vg = el("span", "vignettes recompenses");
    [...objetsRec.values()].forEach(o => vg.appendChild(vignetteObjet(o)));
    rc.appendChild(vg);
    entete.appendChild(rc);
  }
  blocs.push(entete);

  // succès lié (une case : coche ou décoche les quêtes de cet avis)
  blocs.push(el("h4", "", "Succès lié"));
  const s = e.succes, fq = quetesFaites();
  const etiquette = el("div", "succes-lie");
  const faitE = entreeFaite(e);
  const texte = el("span", "succes-texte");
  texte.appendChild(el("span", "", s.nom));
  texte.appendChild(el("small", "", s.points ? s.points + " pts" : ""));
  const bouton = el("button", "bouton-capture" + (faitE ? " fait" : ""), faitE ? "✓ Capturé" : "Marquer comme capturé");
  bouton.type = "button";
  bouton.title = faitE ? "Cliquer pour repasser en « à faire »" : "Marquer cet avis comme capturé";
  bouton.addEventListener("click", () => { e.quetes.forEach(q => { if (faitE) delete fq[q.id]; else fq[q.id] = true; }); sauverMaintenant(); afficherAvis(); afficherConseiller(); });
  etiquette.append(iconeSucces(s, "moyenne"), texte, bouton);
  blocs.push(etiquette);
  // infos de l'avis, rangées en lignes « libellé | valeur » : prérequis (pastilles), niveau conseillé, livraison du monstre
  const conds = [...new Set(e.quetes.flatMap(q => conditionsQuete(q.critere)))];
  const niv = Math.max(0, ...e.quetes.map(q => q.niveau || 0));
  let depart = null;
  for (const q of e.quetes) { for (const et of q.etapes || []) { depart = (et.objectifs || []).find(o => o.x !== null && o.x !== undefined); if (depart) break; } if (depart) break; }
  if (conds.length || niv || depart || (e.zones && e.zones.length)) {
    const infos = el("div", "infos-avis");
    const ligne = (libelle, contenu) => { infos.appendChild(el("span", "infos-libelle", libelle)); const v = el("span", "infos-valeur"); v.append(...contenu); infos.appendChild(v); };
    if (conds.length) ligne("Prérequis", conds.map(c => el("span", "pastille-condition", c)));
    if (niv) ligne("Niveau conseillé", [el("span", "", String(niv))]);
    if (e.zones && e.zones.length) ligne("Où le trouver", e.zones.map(z => el("span", "pastille-zone", z)));
    if (depart) ligne("Livraison", [boutonCoord(depart.x, depart.y, depart.carte)]);
    blocs.push(infos);
  }
  // récompenses du succès : seulement si la récompense de la quête n'est pas déjà affichée en haut
  const rec = objetsRec.size ? null : blocRecompensesSucces(s);
  if (rec) blocs.push(rec);

  // fragments de la carte : cases à cocher, puis les monstres qui les lâchent (n° du fragment au-dessus de l'icône, pourcentage en dessous, zones au survol)
  const c = e.chasse;
  if (c && c.fragments.length) {
    blocs.push(el("h4", "", "Fragments de la carte"));
    // « Fragment de carte de X 2/4 » → « Fragment 2 » : on n'affiche pas le total
    const numero = fr => { const m = fr.nom.match(/(\d+)\s*\/\s*\d+\s*$/); return m ? "Fragment " + m[1] : fr.nom; };
    const colonnes = el("div", "fragments-colonnes");
    c.fragments.forEach(fr => {
      const bloc = el("div", "bloc-fragment");
      bloc.appendChild(el("h5", "titre-fragment", numero(fr)));
      const grille = el("div", "grille-drops");
      if (!fr.monstres.length) grille.appendChild(el("small", "", "Provenance inconnue."));
      fr.monstres.forEach(m => {
        const cible = entrees.find(x => x.cle === norm(m.nom) || norm(sansArticle(x.nom)) === norm(sansArticle(m.nom)));
        const lien = cible && cible.cle !== e.cle;
        const carte = el(lien ? "button" : "div", "drop-monstre");
        if (lien) { carte.type = "button"; carte.addEventListener("click", () => ouvrir(cible.cle)); }
        const pastille = el("span", "drop-image");
        pastille.appendChild(iconeMonstre(m.img, "moyenne", !!(cible && entreeFaite(cible))));
        const bulle = el("span", "drop-bulle");
        bulle.appendChild(el("strong", "", m.nom));
        if (m.zones.length) {
          const zl = el("ul", "drop-zones");
          m.zones.slice(0, 12).forEach(z => zl.appendChild(el("li", "", z)));
          if (m.zones.length > 12) zl.appendChild(el("li", "plus", "… et " + (m.zones.length - 12) + " autres"));
          bulle.appendChild(zl);
        } else bulle.appendChild(el("span", "", "Zones inconnues"));
        if (lien) bulle.appendChild(el("em", "", "Clique pour ouvrir son avis"));
        pastille.appendChild(bulle);
        carte.append(pastille, el("span", "drop-taux", m.taux !== null ? m.taux + " %" : "—"));
        grille.appendChild(carte);
      });
      bloc.appendChild(grille);
      colonnes.appendChild(bloc);
    });
    blocs.push(colonnes);
  }
  return blocs;
}
/* liste réunie par succès ; un titre se clique pour replier son groupe (retenu jusqu'à la fermeture) */
const avisReplies = new Set();
const avisAFragments = e => !!(e.chasse && e.chasse.fragments.length);
function titreAvis(s, membres, ouvert) {
  const faits = membres.filter(entreeFaite).length, b = el("button", "avis-succes" + (faits === membres.length ? " fait" : ""));
  b.type = "button"; b.setAttribute("aria-expanded", String(ouvert));
  b.append(iconeSucces(s, "petite"), el("strong", "", s.nom), el("small", "", faits + " / " + membres.length), el("span", "avis-fleche", ouvert ? "▾" : "▸"));
  b.addEventListener("click", () => { if (avisReplies.has(s.id)) avisReplies.delete(s.id); else avisReplies.add(s.id); afficherAvis(); });
  const li = el("li", "avis-groupe"); li.append(b);
  return li;
}
function afficherAvis() {
  const liste = document.getElementById("liste-avis");
  if (!liste) return;
  const fiche = document.getElementById("fiche-avis");
  const { entrees, idx } = bestiaireAvis();
  const feuilles = [...idx.values()].filter(n => !(n.enfants && n.enfants.length));
  const faites = feuilles.filter(n => avisFait(n, idx)).length;
  document.getElementById("avis-barre").style.width = feuilles.length ? (100 * faites / feuilles.length) + "%" : "0%";
  document.getElementById("avis-valeur").textContent = entrees.length ? entrees.filter(entreeFaite).length + " monstres capturés sur " + entrees.length + " · " + faites + " succès d'avis terminés sur " + feuilles.length : "Importe les quêtes dans les Paramètres";
  liste.replaceChildren();
  const champ = document.getElementById("recherche-avis");
  document.getElementById("effacer-avis").hidden = !champ.value;
  if (!entrees.length) {
    liste.appendChild(el("li", "vide", "Aucun avis de recherche enregistré. Lance l'import des quêtes dans les Paramètres."));
    fiche.replaceChildren(el("p", "vide", "Sélectionne un monstre pour voir son avis."));
    document.getElementById("compte-avis").textContent = "";
    return;
  }
  const terme = norm(champ.value);
  const bf = document.querySelector("#filtre-avis button.actif");
  const filtre = bf ? bf.dataset.filtre : "tous";
  const etatE = e => { const f = quetesFaites(); const nb = e.quetes.filter(q => f[q.id]).length; return entreeFaite(e) ? "fait" : nb ? "cours" : "afaire"; };
  const texteRecherche = e => norm([e.nom, e.succes.nom, ...e.quetes.map(q => q.nom),
    ...(e.chasse ? [e.chasse.carte, ...e.chasse.fragments.flatMap(f => [f.nom, ...f.monstres.map(m => m.nom)])] : [])].join(" "));
  const fragments = document.getElementById("avis-fragments").classList.contains("actif");
  const visibles = entrees.filter(e => (!fragments || avisAFragments(e)) && (!terme || texteRecherche(e).includes(terme)) && (filtre === "tous" || (filtre === "afaire" && etatE(e) !== "fait") || (filtre === "fait" && etatE(e) === "fait")));
  document.getElementById("compte-avis").textContent = visibles.length + " / " + entrees.length + " monstres";
  const groupes = new Map();                            // entrées déjà triées par niveau : les succès suivent leur monstre le plus facile
  entrees.forEach(e => { const g = groupes.get(e.succes.id) || { s: e.succes, tous: [], vus: [] }; g.tous.push(e); if (visibles.includes(e)) g.vus.push(e); groupes.set(e.succes.id, g); });
  const ajouter = e => {
    const li = el("li", "");
    const s = etatE(e);
    const b = el("button", "ligne-donjon" + (e.cle === avisSelectionne ? " actif" : ""));
    b.type = "button";
    b.append(iconeMonstre(e.imgs && e.imgs.length > 1 ? e.imgs : e.img, "petite", s === "fait"), el("span", "nom-region", e.nom + (e.niveau ? "  ·  niv. " + e.niveau : "")),
      el("span", "badge " + (s === "fait" ? "termine" : s === "cours" ? "semaine" : ""), s === "fait" ? "Capturé" : s === "cours" ? "En cours" : "À faire"));
    b.addEventListener("click", () => { avisSelectionne = e.cle; afficherAvis(); });
    li.appendChild(b);
    liste.appendChild(li);
  };
  groupes.forEach(g => {
    if (!g.vus.length) return;
    const ouvert = !!terme || !avisReplies.has(g.s.id);      // une recherche montre toujours ses résultats
    liste.appendChild(titreAvis(g.s, g.tous, ouvert));
    if (ouvert) g.vus.forEach(ajouter);
  });
  if (!visibles.length) liste.appendChild(el("li", "vide", "Aucun monstre ne correspond."));

  if (avisSelectionne == null) {                         // rien de choisi : le premier avis à faire à la portée du personnage
    const mini = niveauReference(), niv = x => Math.max(0, ...x.quetes.map(q => q.niveau || 0));
    const c = entrees.find(x => !entreeFaite(x) && (!mini || niv(x) <= mini));
    if (c) { avisSelectionne = c.cle; afficherAvis(); return; }
  }
  const e = entrees.find(x => x.cle === avisSelectionne);
  if (!e) { fiche.replaceChildren(el("p", "vide", "Sélectionne un monstre pour voir son avis.")); return; }
  fiche.replaceChildren(...construireFicheAvis(e, entrees, cle => { avisSelectionne = cle; afficherAvis(); }));
}
document.getElementById("recherche-avis").addEventListener("input", afficherAvis);
document.querySelectorAll("#filtre-avis button").forEach(b => b.addEventListener("click", () => {
  document.querySelectorAll("#filtre-avis button").forEach(x => x.classList.toggle("actif", x === b));
  afficherAvis();
}));
document.getElementById("avis-fragments").addEventListener("click", ev => {
  const b = ev.currentTarget;
  b.setAttribute("aria-pressed", String(b.classList.toggle("actif")));
  afficherAvis();
});
document.getElementById("effacer-avis").addEventListener("click", () => { const c = document.getElementById("recherche-avis"); c.value = ""; c.focus(); afficherAvis(); });
