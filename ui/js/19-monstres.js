/* Encyclopédie › Monstres : succès de monstres par catégorie (comme sur DofusDB), avec liste de contrôle des monstres */
let monstreSuccesSelectionne = 0, monstresCategorie = "";
const etatMonstres = () => progActive().monstresSucces;   // succès de monstres du personnage sélectionné
/* Monstre uniquement en donjon : toutes ses zones sont des zones de donjon (champ « dungeonId » de DofusDB) */
function monstresSeulementEnDonjon(s) {
  const res = [];
  s.monstres.forEach(m => {
    if (!enDonjonSeulement(m)) return;
    const donjons = m.donjons.map(z => (referentiel && referentiel.donjons.find(d => d.id === z.id)) || z);   // le donjon du référentiel (niveau minimum) s'il existe, sinon le nom de la zone
    res.push({ m, donjons });
  });
  return res;
}
function enDonjonSeulement(m) { return !!(m.donjons && m.donjons.length && !m.zonesLibres); }
function alerteDonjon(s) {
  const l = monstresSeulementEnDonjon(s);
  if (!l.length) return null;
  const a = el("div", "alerte-donjon");
  a.appendChild(el("strong", "", "⚠ Attention : donjon obligatoire"));
  l.forEach(({ m, donjons }) => a.appendChild(el("p", "", m.nom + " ne se trouve que dans " + donjons.map(d => d.nom + (d.niveauMin ? " (niveau " + d.niveauMin + " minimum)" : "")).join(", ") + ".")));
  return a;
}
function successMonstresFait(s) { return !!etatMonstres().faits[s.id]; }
function cochesSucces(s) { const c = etatMonstres().coches; return c[s.id] || (c[s.id] = {}); }
function rafraichirMonstres() { afficherMonstres(); afficherConseiller(); majAccueilMonstres(); }
function basculerMonstreSucces(s, mid) {
  const c = cochesSucces(s);
  if (c[mid]) delete c[mid]; else c[mid] = true;
  etatMonstres().faits[s.id] = s.monstres.length > 0 && s.monstres.every(m => c[m.id]) ? true : false;   // tous cochés = succès validé
  if (!etatMonstres().faits[s.id]) delete etatMonstres().faits[s.id];
  sauverMaintenant(); rafraichirMonstres();
}
function validerSuccesMonstre(s) {
  const e = etatMonstres();
  if (e.faits[s.id]) { delete e.faits[s.id]; delete e.coches[s.id]; }
  else { e.faits[s.id] = true; const c = cochesSucces(s); s.monstres.forEach(m => { c[m.id] = true; }); }
  sauverMaintenant(); rafraichirMonstres();
}
function construireFicheMonstreSucces(s) {
  const fait = successMonstresFait(s), c = cochesSucces(s);
  const entete = el("div", "reco-entete entete-monstre"), titre = el("div", "reco-titre");
  const mini = niveauReference();
  titre.append(el("h2", "", s.nom),
    el("span", "badge " + (s.niveau && mini && mini < s.niveau ? "" : "termine"), s.niveau ? "Niveau " + s.niveau + " minimum" : "Aucun niveau requis"),
    el("p", "note", s.description || ""));
  const bouton = el("button", fait ? "bouton-petit" : "bouton", fait ? "Annuler la validation" : "Valider le succès");
  bouton.type = "button";
  bouton.addEventListener("click", () => validerSuccesMonstre(s));
  entete.append(iconeSucces(s, "grande"), titre, bouton);
  const nb = s.monstres.filter(m => c[m.id]).length;
  const liste = el("ul", "liste-monstres-succes");
  s.monstres.forEach(m => {
    const li = el("li", "");
    const label = el("label", "case");
    const coche = document.createElement("input");
    coche.type = "checkbox"; coche.checked = !!c[m.id];
    coche.addEventListener("change", () => basculerMonstreSucces(s, m.id));
    const texte = el("span", "monstre-succes-texte");
    const enDonjon = enDonjonSeulement(m);
    texte.append(el("strong", "", (enDonjon ? "⚠ " : "") + m.nom + (m.qte > 1 ? " ×" + m.qte : "")), el("small", "", m.zones.length ? m.zones.join(" · ") + (enDonjon ? " (donjon)" : "") : "Zone inconnue"));
    label.append(coche, iconeMonstre(m.img, "petite", !!c[m.id]), texte);
    li.appendChild(label);
    liste.appendChild(li);
  });
  const alerte = alerteDonjon(s);
  return [entete, ...(alerte ? [alerte] : []), el("p", "note", s.monstres.length ? nb + " monstre(s) sur " + s.monstres.length + " battus" : "Aucun monstre listé pour ce succès."), liste];
}
function afficherMonstres() {
  const liste = document.getElementById("liste-monstres");
  if (!liste) return;
  const fiche = document.getElementById("fiche-monstres");
  const cats = (referentielQuetes && referentielQuetes.monstres) || [];
  const tous = cats.flatMap(c => c.succes);
  const faits = tous.filter(successMonstresFait).length;
  document.getElementById("monstres-barre").style.width = tous.length ? (100 * faits / tous.length) + "%" : "0%";
  document.getElementById("monstres-valeur").textContent = tous.length ? faits + " succès de monstres validés sur " + tous.length : "Importe les quêtes dans les Paramètres pour récupérer les succès de monstres.";
  const menu = document.getElementById("cat-monstres");
  if (monstresCategorie && !cats.some(c => String(c.id) === monstresCategorie)) monstresCategorie = "";
  // liste déroulante des régions, comme pour les quêtes (avancement entre parenthèses)
  menu.replaceChildren(new Option("Toutes les régions (" + faits + "/" + tous.length + ")", ""),
    ...cats.map(c => new Option(c.nom + " (" + c.succes.filter(successMonstresFait).length + "/" + c.succes.length + ")", String(c.id))));
  menu.value = monstresCategorie;
  const champ = document.getElementById("recherche-monstres");
  document.getElementById("effacer-monstres").hidden = !champ.value;
  liste.replaceChildren();
  if (!tous.length) { liste.appendChild(el("li", "vide", "Aucun succès de monstres enregistré. Lance l'import des quêtes dans les Paramètres.")); fiche.replaceChildren(el("p", "vide", "Sélectionne un succès pour voir ses monstres.")); document.getElementById("compte-monstres").textContent = ""; return; }
  const terme = norm(champ.value), bf = document.querySelector("#filtre-monstres button.actif"), filtre = bf ? bf.dataset.filtre : "tous", cat = monstresCategorie;
  let total = 0, visibles = 0;
  cats.forEach(c => {
    if (cat && String(c.id) !== cat) return;
    const lignes = c.succes.filter(s => {
      total++;
      const f = successMonstresFait(s);
      const ok = (!terme || norm(s.nom + " " + s.monstres.map(m => m.nom).join(" ")).includes(terme)) && (filtre === "tous" || (filtre === "afaire" && !f) || (filtre === "fait" && f));
      if (ok) visibles++;
      return ok;
    });
    if (!lignes.length) return;
    liste.appendChild(el("li", "groupe-titre", c.nom));
    lignes.forEach(s => {
      const f = successMonstresFait(s), n = s.monstres.filter(m => cochesSucces(s)[m.id]).length;
      const li = el("li", ""), b = el("button", "ligne-donjon" + (s.id === monstreSuccesSelectionne ? " actif" : ""));
      b.type = "button";
      b.append(iconeSucces(s, "petite"), el("span", "nom-region", s.nom + (s.niveau ? "  ·  niv. " + s.niveau : "")), el("span", "badge " + (f ? "termine" : n ? "semaine" : ""), f ? "Validé" : n ? n + "/" + s.monstres.length : "À faire"));
      b.addEventListener("click", () => { monstreSuccesSelectionne = s.id; afficherMonstres(); });
      li.appendChild(b); liste.appendChild(li);
    });
  });
  document.getElementById("compte-monstres").textContent = visibles + " / " + total + " succès";
  if (!visibles) liste.appendChild(el("li", "vide", "Aucun succès ne correspond."));
  if (!monstreSuccesSelectionne) {                       // rien de choisi : le succès proposé par l'Assistant, sinon le premier à faire à la portée du personnage
    const mini = niveauReference(), actif = tous.find(x => x.id === etat.conseiller.actif.Monstres && !successMonstresFait(x));
    const c = actif || tous.filter(x => !successMonstresFait(x) && (!mini || x.niveau <= mini)).sort((a, b) => a.niveau - b.niveau)[0];
    if (c) { monstreSuccesSelectionne = c.id; afficherMonstres(); return; }
  }
  const s = tous.find(x => x.id === monstreSuccesSelectionne);
  fiche.replaceChildren(...(s ? construireFicheMonstreSucces(s) : [el("p", "vide", "Sélectionne un succès pour voir ses monstres.")]));
}
document.getElementById("recherche-monstres").addEventListener("input", afficherMonstres);
document.getElementById("cat-monstres").addEventListener("change", e => { monstresCategorie = e.target.value; afficherMonstres(); });
document.querySelectorAll("#filtre-monstres button").forEach(b => b.addEventListener("click", () => { document.querySelectorAll("#filtre-monstres button").forEach(x => x.classList.toggle("actif", x === b)); afficherMonstres(); }));
document.getElementById("effacer-monstres").addEventListener("click", () => { const c = document.getElementById("recherche-monstres"); c.value = ""; c.focus(); afficherMonstres(); });

/* Conseiller : prochain succès de quêtes à avancer */
function candidatsQuetes() {
  if (!referentielQuetes || !etat.groupe.length) return [];
  const mini = niveauReference();                        // niveau du personnage sélectionné
  const res = [];
  referentielQuetes.regions.forEach(r => r.succes.forEach(s => {
    const p = progressionSuccesQuetes(s);
    if (p.termine) return;
    // on ne propose que les succès dont TOUTES les quêtes restantes sont à la portée du personnage sélectionné
    const trop = p.restantes.filter(q => (q.niveau || 0) > mini);
    if (trop.length) { res.tropHauts = (res.tropHauts || 0) + 1; return; }
    res.push({ s, r, p, niveau: p.restantes[0].niveau || 0 });
  }));
  res.sort((a, b) => (a.niveau - b.niveau) || a.s.nom.localeCompare(b.s.nom, "fr"));
  return res;
}
function contenuQuetes() {
  const out = [];
  if (!referentielQuetes) {
    out.push(el("p", "vide", "Importe d'abord les quêtes (Paramètres, depuis l'accueil)."));
    return out;
  }
  const cands = candidatsQuetes();
  const actifs = etat.conseiller.actif;
  let cible = cands.find(x => x.s.id === actifs.Quetes);
  if (!cible && cands.length) { cible = cands[0]; actifs.Quetes = cible.s.id; }
  if (!cands.length) actifs.Quetes = null;
  if (!cible) {
    const b = bilanQuetes();
    out.push(el("p", "vide", b.succesFinis === b.nbSucces ? "Tous les succès de quêtes sont terminés." : "Aucun succès dont toutes les quêtes sont à ton niveau pour l'instant."));
    if (cands.tropHauts) out.push(el("p", "note", cands.tropHauts + " succès contiennent des quêtes encore trop élevées pour le personnage sélectionné."));
    return out;
  }
  const entete = el("div", "reco-entete");
  const titre = el("div", "reco-titre");
  titre.appendChild(el("h3", "", cible.s.nom));
  titre.appendChild(el("small", "", cible.r.nom + " · " + cible.p.nb + " / " + cible.p.total + " quêtes faites"));
  entete.appendChild(titre);
  const bloc = el("div", "reco-objectif");
  bloc.appendChild(entete);
  const jauge = el("div", "jauge"); const barre = document.createElement("span");
  barre.style.width = (100 * cible.p.nb / cible.p.total) + "%"; jauge.appendChild(barre);
  bloc.appendChild(jauge);
  const recompensesReco = blocRecompensesSucces(cible.s);
  if (recompensesReco) bloc.appendChild(recompensesReco);
  bloc.appendChild(el("p", "", cible.p.restantes.length + " quête(s) restante(s) :"));
  const ul = el("ul", "liste-succes");
  cible.p.restantes.forEach(q => ul.appendChild(ligneQuete(q, cible.p.restantes, cible.s)));
  bloc.appendChild(ul);
  const actions = el("div", "reco-actions");
  const autre = el("button", "bouton", "Proposer un autre succès");
  autre.disabled = cands.length < 2;
  autre.addEventListener("click", () => {
    const autres = cands.filter(x => x.s.id !== cible.s.id);
    etat.conseiller.actif.Quetes = autres[Math.floor(Math.random() * autres.length)].s.id;
    sauver(); afficherConseiller();
  });
  actions.appendChild(autre);
  bloc.appendChild(actions);
  out.push(bloc);
  if (cands.tropHauts) out.push(el("p", "note", cands.tropHauts + " autre(s) succès sont écartés : ils contiennent des quêtes trop élevées pour le personnage sélectionné."));
  return out;
}
afficherQuetes();

document.querySelectorAll(".sommaire-param a").forEach(a => a.addEventListener("click", ev => {
  ev.preventDefault();
  const cible = document.getElementById(a.getAttribute("href").slice(1));
  if (cible) cible.scrollIntoView({ behavior: "smooth", block: "start" });
}));
