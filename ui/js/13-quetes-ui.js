function iconeSucces(s, taille) {
  const boite = el("span", "icone-donjon " + (taille || "petite"));
  const secours = () => { boite.replaceChildren(el("span", "icone-secours", "📜")); };
  if (!s.img) { secours(); return boite; }
  const img = document.createElement("img");
  img.alt = ""; img.loading = "lazy";
  chargerImage(img, s.img, secours);
  boite.appendChild(img);
  return boite;
}
// Quêtes réservées à une classe : critère de départ « PG=n » (n = numéro de la classe)
// conditions d'acceptation (startCriterion) : on ne traduit que les codes connus, les autres sont ignorés
// Ps = camp d'alignement (1 Bontarien, 2 Brâkmarien), Pa = niveau d'alignement, Pr = spécialisation d'alignement, PL = niveau, PG = classe, Qf = quête terminée, PZ = abonné
function conditionsQuete(critere) {
  const res = [];
  const niveau = (nom, op, n) => op === ">" ? nom + " " + (n + 1) + " minimum" : op === ">=" ? nom + " " + n + " minimum" : op === "<" ? nom + " " + (n - 1) + " maximum" : op === "<=" ? nom + " " + n + " maximum" : nom + " " + n;
  const camps = { 1: "Bontarien", 2: "Brâkmarien", 3: "Sérianne" };
  // découpe sur les « & » qui ne sont pas entre parenthèses
  const parties = [];
  let prof = 0, cur = "";
  for (const ch of String(critere || "")) {
    if (ch === "(") prof++;
    if (ch === ")") prof--;
    if (ch === "&" && prof === 0) { parties.push(cur); cur = ""; } else cur += ch;
  }
  if (cur) parties.push(cur);
  parties.forEach(brut => {
    const part = brut.trim().replace(/^\((.*)\)$/, "$1");
    const ors = part.split("|").map(s => s.trim());
    const camp = [], spe = [];
    let autre = null;
    ors.forEach(o => {
      let m;
      if ((m = o.match(/^Ps\s*=\s*(\d+)$/))) camp.push(camps[m[1]] || "n°" + m[1]);
      else if ((m = o.match(/^Pr\s*=\s*(\d+)$/))) spe.push(m[1]);
      else autre = autre || o;
    });
    if (camp.length) { res.push("Alignement " + camp.join(" ou ")); return; }
    if (spe.length) { res.push(spe.length > 1 ? "Spécialisation d'alignement (" + spe.length + " possibles)" : "Spécialisation d'alignement n° " + spe[0]); return; }
    let m = part.match(/^PL\s*(>=|<=|>|<|=)\s*(\d+)$/);
    if (m) { res.push(niveau("Niveau", m[1], Number(m[2]))); return; }
    m = part.match(/^Pa\s*(>=|<=|>|<|=)\s*(\d+)$/);
    if (m) { res.push(niveau("Niveau d'alignement", m[1], Number(m[2]))); return; }
    m = part.match(/^Qf\s*=\s*(\d+)$/);
    if (m) { res.push("Avoir terminé la quête n° " + m[1]); return; }
    if (/^PZ\s*=\s*1$/.test(part)) res.push("Compte abonné");
  });
  return res;
}
function classesRequises(critere) {
  const ids = [];
  for (const m of String(critere || "").matchAll(/PG\s*=\s*(\d+)/g)) ids.push(Number(m[1]));
  return ids;
}
function classesDuGroupe() {
  // seule la classe du personnage de référence compte
  const ids = new Set();
  const ref = persoReference();
  const c = ref ? classeDe(ref.classe) : null;
  if (c) ids.add(c.breed);
  return ids;
}
// une quête réservée à une classe n'est affichée que si c'est la classe du personnage de référence (si elle n'est pas renseignée, tout reste affiché)
function quetePertinente(q, groupe) {
  const g = groupe || classesDuGroupe();
  return !q.classes || !q.classes.length || !g.size || q.classes.some(c => g.has(c));
}
function quetesDuSucces(s) { const g = classesDuGroupe(); return s.quetes.filter(q => quetePertinente(q, g)); }
function quetesFaites() { return progActive().quetes; }   // quêtes du personnage sélectionné
function progressionSuccesQuetes(s) {
  const f = quetesFaites();
  const qs = quetesDuSucces(s);
  const nb = qs.filter(q => f[q.id]).length;
  return { nb, total: qs.length, termine: nb === qs.length, restantes: qs.filter(q => !f[q.id]) };
}
/* Fenêtre détachée « Solution » (gérée par AutoHotkey, comme la chasse au trésor) : on lui envoie le succès, ses quêtes et leur état */
let listeSolution = [], solutionOuverte = false, derniereSynchro = "";
function ouvrirSolution(q, succes, liste) {
  if (!pont) { etatLiaison("Cette fenêtre ne s'ouvre que depuis Compagnon lancé normalement"); return; }
  listeSolution = succes ? quetesDuSucces(succes) : liste;
  if (!listeSolution.some(x => x.id === q.id)) listeSolution = liste;
  solutionOuverte = true;
  const faits = quetesFaites();
  const charge = {
    theme: document.body.dataset.theme || "ardoise",
    succes: succes ? succes.nom : "",
    index: Math.max(0, listeSolution.findIndex(x => x.id === q.id)),
    quetes: listeSolution.map(x => ({ id: x.id, nom: x.nom, niveau: x.niveau || 0, besoin: x.besoin || [], etapes: x.etapes || [] })),
    faits: Object.fromEntries(listeSolution.filter(x => faits[x.id]).map(x => [x.id, true]))
  };
  derniereSynchro = JSON.stringify(charge.faits);
  envoyer("solution-ouvrir:" + JSON.stringify(charge));
}
function synchroSolution() {
  if (!solutionOuverte || !pont) return;
  const faits = quetesFaites();
  const f = JSON.stringify(Object.fromEntries(listeSolution.filter(x => faits[x.id]).map(x => [x.id, true])));
  if (f === derniereSynchro) return;
  derniereSynchro = f;
  envoyer("solution-sync:" + JSON.stringify({ type: "faits", faits: JSON.parse(f) }));
}
// En cochant une quête, celles qui la précèdent dans la liste affichée sont cochées aussi (décocher n'en change qu'une)
function basculerQuete(id, fait, liste) {
  const f = quetesFaites();
  if (fait) {
    f[id] = true;
    const i = (liste || []).findIndex(x => x.id === id);
    if (i > 0) liste.slice(0, i).forEach(x => { f[x.id] = true; });
  } else delete f[id];
  sauverMaintenant(); afficherQuetes(); afficherAvis(); afficherConseiller();
  synchroSolution();
}
function ligneQuete(q, liste, succes) {
  const li = document.createElement("li");
  const etiquette = el("label", "case");
  const coche = document.createElement("input");
  coche.type = "checkbox";
  coche.checked = !!quetesFaites()[q.id];
  coche.addEventListener("change", () => basculerQuete(q.id, coche.checked, liste));
  const texte = el("span", "succes-texte");
  texte.appendChild(el("span", "", q.nom));
  const infos = [];
  if (q.niveau) infos.push("Niveau " + q.niveau);
  if (q.classes && q.classes.length) infos.push("Classe : " + q.classes.map(b => (CLASSES.find(c => c.breed === b) || { nom: "n°" + b }).nom).join(", "));
  if (infos.length) texte.appendChild(el("small", "", infos.join(" · ")));
  etiquette.append(coche, texte);
  const rangee = el("div", "ligne-quete");
  rangee.appendChild(etiquette);
  if (q.etapes && q.etapes.length) {
    const sol = el("button", "bouton-solution", "Solution");
    sol.type = "button"; sol.title = "Afficher la solution complète de la quête";
    sol.addEventListener("click", () => ouvrirSolution(q, succes, liste));
    rangee.appendChild(sol);
  }
  li.appendChild(rangee);
  return li;
}
function blocRecompensesSucces(succes) {
  const r = succes && succes.recompenses;
  if (!r || (!(r.objets || []).length && !(r.titres || []).length && !(r.ornements || []).length)) return null;
  const bloc = el("div", "recompenses-succes");
  bloc.appendChild(el("h4", "", "Récompenses du succès"));
  const ligne = el("div", "vignettes");
  (r.objets || []).forEach(o => ligne.appendChild(vignetteObjet(o)));
  (r.ornements || []).forEach(o => {
    const v = vignetteObjet(o);
    v.classList.add("ornement");
    ligne.appendChild(v);
  });
  bloc.appendChild(ligne);
  const noms = [];
  (r.objets || []).forEach(o => { if (o.nom) noms.push(["Objet", o.nom + (o.qte > 1 ? " ×" + o.qte : "")]); });
  (r.titres || []).forEach(t => noms.push(["Titre", t.nom]));
  (r.ornements || []).forEach(o => noms.push(["Ornement", o.nom]));
  const ul = document.createElement("ul");
  noms.forEach(([type, nom]) => { const li = document.createElement("li"); li.append(type + " : ", el("strong", "", nom)); ul.appendChild(li); });
  bloc.appendChild(ul);
  return bloc;
}
// Récompenses d'un succès de donjon, en vignettes à droite de la ligne (objets, ornements ; titres en texte court)
function vignettesRecompensesSucces(r) {
  if (!r) return null;
  const objets = r.objets || [], ornements = r.ornements || [], titres = r.titres || [];
  if (!objets.length && !ornements.length && !titres.length) return null;
  const bloc = el("span", "vignettes recompenses-ligne");
  objets.forEach(o => bloc.appendChild(vignetteObjet(o)));
  ornements.forEach(o => { const v = vignetteObjet(o); v.classList.add("ornement"); bloc.appendChild(v); });
  titres.forEach(t => { const c = el("span", "puce-titre", "Titre : " + t.nom); c.title = "Titre : " + t.nom; bloc.appendChild(c); });
  return bloc;
}
function urlCarte(id) { return id ? "https://api.dofusdb.fr/img/maps/0.5/" + id + ".jpg" : ""; }
// texte avec **mots en gras** (noms de PNJ, monstres, objets)
function vignetteObjet(o) {
  const v = el("span", "vignette-objet");
  v.title = o.nom || "";
  if (o.img) {
    const img = document.createElement("img");
    img.alt = o.nom || ""; img.loading = "lazy";
    chargerImage(img, o.img, () => { img.replaceWith(el("span", "secours", "🎁")); });
    v.appendChild(img);
  } else v.appendChild(el("span", "secours", "🎁"));
  if (o.qte && o.qte > 1) v.appendChild(el("span", "qte", String(o.qte)));
  return v;
}
function solutionQuete(q) {
  const d = document.createElement("details");
  d.className = "solution";
  d.appendChild(el("summary", "", "Solution (" + q.etapes.length + " étape" + (q.etapes.length > 1 ? "s" : "") + ")"));
  const corps = el("div", "solution-corps");
  const detaille = etat.vueDetaillee !== false;
  const interrupteur = el("label", "vue-detaillee");
  const coche = document.createElement("input");
  coche.type = "checkbox"; coche.checked = etat.vueDetaillee !== false;
  coche.addEventListener("change", () => {
    etat.vueDetaillee = coche.checked; sauver();
    corps.querySelectorAll(".carte-objectif").forEach(c => c.hidden = !coche.checked);
    corps.querySelectorAll(".oeil").forEach(b => b.classList.toggle("actif", coche.checked));
  });
  interrupteur.append(coche, " Vue détaillée (images des cartes)");
  corps.appendChild(interrupteur);

  let depart = null;
  for (const e of q.etapes) { depart = (e.objectifs || []).find(o => o.x !== null && o.x !== undefined); if (depart) break; }
  if (depart) {
    const ligneDepart = el("div", "point-depart");
    ligneDepart.append(el("strong", "", "Point de départ : "), depart.carte ? depart.carte + " " : "", boutonCoord(depart.x, depart.y));
    corps.appendChild(ligneDepart);
  }
  if (q.besoin && q.besoin.length) {
    const bloc = el("div", "solution-besoin");
    bloc.appendChild(el("h4", "", "Vous aurez besoin de"));
    const ligne = el("div", "vignettes");
    q.besoin.forEach(o => ligne.appendChild(vignetteObjet(o)));
    bloc.appendChild(ligne);
    corps.appendChild(bloc);
  }
  q.etapes.forEach((e, i) => {
    const etape = el("div", "solution-etape");
    const titre = el("div", "etape-titre");
    titre.appendChild(el("strong", "", "Étape " + (i + 1) + (e.nom ? " - " + e.nom : "")));
    const r = e.recompenses;
    if (r && r.objets && r.objets.length) {
      const rec = el("span", "vignettes recompenses");
      r.objets.forEach(o => rec.appendChild(vignetteObjet(o)));
      titre.appendChild(rec);
    }
    etape.appendChild(titre);
    if (e.description) etape.appendChild(el("p", "note", e.description));
    const ul = document.createElement("ul");
    e.objectifs.forEach(o => {
      const li = document.createElement("li");
      const ligne = el("div", "objectif-ligne");
      texteGras(ligne, o.texte);
      const aPosition = o.x !== null && o.x !== undefined;
      if (aPosition) ligne.append(" ", boutonCoord(o.x, o.y));
      let carte = null;
      if (o.carteId) {
        const oeil = el("button", "oeil" + (detaille ? " actif" : ""), "👁");
        oeil.type = "button"; oeil.title = o.carte ? "Afficher / masquer la carte : " + o.carte : "Afficher / masquer la carte";
        oeil.addEventListener("click", () => { carte.hidden = !carte.hidden; oeil.classList.toggle("actif", !carte.hidden); });
        ligne.append(" ", oeil);
        carte = el("div", "carte-objectif");
        carte.hidden = !detaille;
        const img = document.createElement("img");
        img.alt = o.carte || "Carte"; img.loading = "lazy";
        img.addEventListener("error", () => { carte.replaceChildren(el("p", "note", "Image de la carte indisponible.")); });
        img.src = urlCarte(o.carteId);
        carte.appendChild(img);
        if (aPosition) { const pastille = boutonCoord(o.x, o.y); pastille.classList.add("sur-image"); carte.appendChild(pastille); }
        if (o.carte) carte.appendChild(el("span", "nom-carte", o.carte));
      }
      li.appendChild(ligne);
      if (carte) li.appendChild(carte);
      ul.appendChild(li);
    });
    etape.appendChild(ul);
    corps.appendChild(etape);
  });
  d.appendChild(corps);
  return d;
}

function bilanQuetes() {
  const regions = (referentielQuetes && referentielQuetes.regions) || [];
  const f = quetesFaites();
  const succes = regions.flatMap(r => r.succes);
  const ids = new Set(succes.flatMap(s => quetesDuSucces(s).map(q => q.id)));
  return { nbSucces: succes.length, succesFinis: succes.filter(s => progressionSuccesQuetes(s).termine).length, nbQuetes: ids.size, quetesFaites: [...ids].filter(id => f[id]).length };
}
function afficherQuetes() {
  const liste = document.getElementById("liste-succes-quetes");
  if (!liste) return;
  const fiche = document.getElementById("fiche-succes-quetes");
  majAccueilQuetes();
  majAccueilMonstres();
  const b = bilanQuetes();
  const maj = (idBarre, idValeur, fait, total, mot) => {
    document.getElementById(idBarre).style.width = total ? (100 * fait / total) + "%" : "0%";
    document.getElementById(idValeur).textContent = referentielQuetes ? fait + " " + mot + " sur " + total : "Importe les quêtes dans les Paramètres";
  };
  maj("q-barre-succes", "q-valeur-succes", b.succesFinis, b.nbSucces, "terminés");
  maj("q-barre-quetes", "q-valeur-quetes", b.quetesFaites, b.nbQuetes, "faites");
  liste.replaceChildren();
  if (!referentielQuetes) {
    liste.appendChild(el("li", "vide", "Les quêtes n'ont pas encore été importées. Lance l'import depuis les Paramètres ."));
    fiche.replaceChildren(el("p", "vide", "Sélectionne un succès pour voir ses quêtes."));
    return;
  }
  const selRegion = document.getElementById("filtre-region");
  if (selRegion.options.length !== referentielQuetes.regions.length + 1) {
    const courant = selRegion.value;
    selRegion.replaceChildren(new Option("Toutes les régions", ""), ...referentielQuetes.regions.map(r => new Option(r.nom, String(r.id))));
    selRegion.value = courant;
  }
  const terme = norm(document.getElementById("recherche-quete").value);
  const bq = document.querySelector("#filtre-quete button.actif");
  const filtre = bq ? bq.dataset.filtre : "tous";
  const region = selRegion.value;
  if (!etat.regionsOuvertes || typeof etat.regionsOuvertes !== "object") etat.regionsOuvertes = {};
  // même condition que le conseiller : un succès dont une quête restante dépasse le niveau du personnage sélectionné est masqué
  const mini = etat.groupe.length ? niveauReference() : Infinity;
  let masques = 0;
  const accessible = s => { const p = progressionSuccesQuetes(s); return p.termine || !p.restantes.some(q => (q.niveau || 0) > mini); };
  referentielQuetes.regions.forEach(r => {
    if (region && String(r.id) !== region) return;
    const lignes = [];
    r.succes.forEach(s => {
      if (!accessible(s)) { masques++; return; }
      const p = progressionSuccesQuetes(s);
      if (terme && !norm(s.nom).includes(terme) && !norm(r.nom).includes(terme) && !quetesDuSucces(s).some(q => norm(q.nom).includes(terme))) return;
      if (filtre === "afaire" && (p.termine || p.nb)) return;
      if (filtre === "encours" && (p.termine || !p.nb)) return;
      if (filtre === "termines" && !p.termine) return;
      const li = document.createElement("li");
      const bouton = document.createElement("button");
      bouton.className = "ligne-donjon" + (s.id === succesQuetesSelectionne ? " actif" : "");
      const nom = el("span", "nom-region");
      nom.append(s.nom);
      const badge = el("span", "badge " + (p.termine ? "termine" : p.nb ? "semaine" : ""), p.termine ? "Terminé" : p.nb ? "En cours" : "À faire");
      bouton.append(iconeSucces(s, "petite"), nom, badge);
      bouton.addEventListener("click", () => { succesQuetesSelectionne = s.id; etat.regionsOuvertes[r.id] = true; sauver(); afficherQuetes(); });
      li.appendChild(bouton);
      lignes.push(li);
    });
    if (!lignes.length) return;
    // en-tête de zone repliable (ouverte d'office pendant une recherche ou pour une zone choisie)
    const ouvert = !!terme || !!region || !!etat.regionsOuvertes[r.id];
    const visibles = r.succes.filter(accessible);
    const fait = visibles.filter(x => progressionSuccesQuetes(x).termine).length;
    const tete = document.createElement("li");
    tete.className = "tete-zone";
    const bt = document.createElement("button");
    bt.type = "button";
    bt.className = "groupe-zone" + (ouvert ? " ouvert" : "");
    bt.setAttribute("aria-expanded", String(ouvert));
    bt.append(el("span", "fleche", ouvert ? "▾" : "▸"), el("span", "zone-nom", r.nom), el("span", "zone-compte", fait + " / " + visibles.length));
    bt.addEventListener("click", () => {
      if (terme || region) return;
      etat.regionsOuvertes[r.id] = !etat.regionsOuvertes[r.id];
      sauver(); afficherQuetes();
    });
    tete.appendChild(bt);
    liste.appendChild(tete);
    if (ouvert) lignes.forEach(li => liste.appendChild(li));
  });
  if (!liste.children.length) liste.appendChild(el("li", "vide", "Aucun succès ne correspond."));
  if (masques && isFinite(mini)) liste.appendChild(el("li", "note", masques + " succès masqués : ils contiennent des quêtes au-dessus du niveau " + mini + " (niveau du personnage sélectionné)."));
  if (succesQuetesSelectionne == null) {                 // rien de choisi : on ouvre le succès conseillé par l'Assistant
    const cands = candidatsQuetes(), actif = etat.conseiller.actif.Quetes;
    const c = cands.find(x => x.s.id === actif) || cands[0];
    if (c) { succesQuetesSelectionne = c.s.id; afficherQuetes(); return; }
  }
  let trouve = null, regionTrouvee = null;
  referentielQuetes.regions.forEach(r => r.succes.forEach(s => { if (s.id === succesQuetesSelectionne) { trouve = s; regionTrouvee = r; } }));
  if (!trouve) { fiche.replaceChildren(el("p", "vide", "Sélectionne un succès pour voir ses quêtes.")); return; }
  const p = progressionSuccesQuetes(trouve);
  const entete = el("div", "reco-entete");
  const titre = el("div", "reco-titre");
  titre.appendChild(el("h3", "", trouve.nom));
  titre.appendChild(el("small", "", regionTrouvee.nom + " · " + p.nb + " quête(s) faite(s) sur " + p.total));
  entete.append(iconeSucces(trouve, "grande"), titre);
  const tout = el("button", "bouton reco-fait", p.termine ? "Tout décocher" : "Tout cocher");
  tout.addEventListener("click", () => {
    const f = quetesFaites();
    quetesDuSucces(trouve).forEach(q => { if (p.termine) delete f[q.id]; else f[q.id] = true; });
    sauverMaintenant(); afficherQuetes(); afficherConseiller();
    synchroSolution();
  });
  entete.appendChild(tout);
  const jauge = el("div", "jauge"); const barre = document.createElement("span");
  barre.style.width = (100 * p.nb / p.total) + "%"; jauge.appendChild(barre);
  const ul = el("ul", "liste-succes");
  const listeQuetes = quetesDuSucces(trouve);
  listeQuetes.forEach(q => ul.appendChild(ligneQuete(q, listeQuetes, trouve)));
  const blocs = [entete, jauge];
  if (trouve.description) blocs.push(el("p", "note", trouve.description));
  const recompenses = blocRecompensesSucces(trouve);
  if (recompenses) blocs.push(recompenses);
  blocs.push(ul);
  fiche.replaceChildren(...blocs);
}
document.querySelectorAll("#filtre-quete button").forEach(b => b.addEventListener("click", () => {
  document.querySelectorAll("#filtre-quete button").forEach(x => x.classList.toggle("actif", x === b));
  afficherQuetes();
}));
["recherche-quete", "filtre-region"].forEach(id => {
  const n = document.getElementById(id);
  n.addEventListener(id === "recherche-quete" ? "input" : "change", afficherQuetes);
});
