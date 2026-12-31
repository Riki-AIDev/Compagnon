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
/* Quêtes qui s'excluent selon l'alignement (La destinée / La fatalité / La rivalité) : une seule est demandée, celle déjà faite ou celle du camp du personnage */
function queteDeMonCamp(q) {
  const c = String(q.critere || "");
  if (!/Qf!/.test(c) || !/Ps[=!]/.test(c)) return true;
  const f = quetesFaites(), ref = persoReference();
  if (f[q.id]) return true;
  if ([...c.matchAll(/Qf!(\d+)/g)].some(m => f[m[1]])) return false;
  if (!ref) return true;
  const camp = { bontarien: 1, brakmarien: 2 }[ref.alignement] || 0, voulu = c.match(/Ps=(\d)/);
  return voulu ? Number(voulu[1]) === camp : !camp;
}
function quetePertinente(q, groupe) {
  if (!queteDeMonCamp(q)) return false;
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
/* Fenêtre détachée « Solution » (gérée par Rust, comme la chasse au trésor) : on lui envoie le succès, ses quêtes et leur état */
let listeSolution = [], solutionOuverte = false, derniereSynchro = "";
function ouvrirSolution(q, succes, liste) {
  if (!pont) { etatLiaison("Cette fenêtre ne s'ouvre que depuis Compagnon lancé normalement"); return; }
  listeSolution = succes ? quetesDuSucces(succes) : liste;
  if (!listeSolution.some(x => x.id === q.id)) listeSolution = liste;
  solutionOuverte = true;
  const faits = faitsSolution();
  const charge = {
    theme: document.body.dataset.theme || "ardoise",
    succes: succes ? succes.nom : "",
    index: Math.max(0, listeSolution.findIndex(x => x.id === q.id)),
    quetes: listeSolution.map(x => ({ id: x.id, nom: x.nom, niveau: x.niveau || 0, ...solutionDetaillee(x), guide: GUIDES_QUETES[x.id] || "", outil: (OUTILS_QUETES[x.id] || [])[1] || "", suivi: !!suiviChercheQuete(x.id) })),
    faits: Object.fromEntries(listeSolution.filter(x => faits[x.id]).map(x => [x.id, true]))
  };
  derniereSynchro = "";
  envoyer("solution-ouvrir:" + JSON.stringify(sqAvecImages(charge)));
}
/* quêtes faites, celles d'alignement comprises : elles découlent du niveau d'alignement */
function faitsSolution() {
  const f = { ...quetesFaites() };
  listeSolution.forEach(q => { const a = alignPlace(q.id); if (a) { if (a.fait) f[q.id] = true; else delete f[q.id]; } });
  return f;
}
function synchroSolution() {
  if (!solutionOuverte || !pont) return;
  const faits = faitsSolution();
  const f = JSON.stringify({ faits: Object.fromEntries(listeSolution.filter(x => faits[x.id]).map(x => [x.id, true])), pas: Object.fromEntries(listeSolution.map(x => [x.id, sqPas(x.id)]).filter(x => x[1])) });
  if (f === derniereSynchro) return;
  derniereSynchro = f;
  envoyer("solution-sync:" + JSON.stringify({ type: "faits", ...JSON.parse(f) }));
}
// En cochant une quête, celles qui la précèdent dans la liste affichée sont cochées aussi (décocher n'en change qu'une)
function basculerQuete(id, fait, liste) {
  if (sqPas(id)) { const p = guidePas(); delete p[id]; delete p["s" + id]; }      // finie ou à refaire : plus d'objectif en cours
  if (alignBasculer(id, fait)) return;                      // quête d'alignement : c'est le niveau d'alignement qui change
  const f = quetesFaites();
  if (fait) {
    f[id] = true;
    const i = (liste || []).findIndex(x => x.id === id);
    if (i > 0) liste.slice(0, i).forEach(x => { f[x.id] = true; });
  } else delete f[id];
  sauverMaintenant(); afficherQuetes(); afficherAvis(); afficherEncyVisible(); afficherConseiller();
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
  rangee.append(liensDeQuete(q.id), boutonSuiviQuete(q.id));
  const outil = boutonOutilQuete(q.id);
  if (outil) rangee.appendChild(outil);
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
function bilanQuetes() {
  const regions = (referentielQuetes && referentielQuetes.regions) || [];
  const f = quetesFaites();
  const succes = regions.flatMap(r => r.succes);
  const ids = new Set(succes.flatMap(s => quetesDuSucces(s).map(q => q.id)));
  return { nbSucces: succes.length, succesFinis: succes.filter(s => progressionSuccesQuetes(s).termine).length, nbQuetes: ids.size, quetesFaites: [...ids].filter(id => f[id]).length };
}
function afficherQuetes() {
  majAccueilQuetes();
  majAccueilMonstres();
  if (typeof afficherRoute === "function") afficherRoute();
}
