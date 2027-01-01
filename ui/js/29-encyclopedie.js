/* ═══ Encyclopédie : monstres, équipement, panoplies, objets et succès ═══
   Les objets, monstres et succès viennent des données du jeu (genres gtypes … gsucces, src-tauri/src/base.rs) : téléchargés à la demande, gardés dans encyclopedie.json
   et lus à la première ouverture de l'Encyclopédie. L'équipement et les panoplies utilisent les données de l'onglet Équipement, les recettes
   celles de l'Atelier. Les pages se répondent : monstre ↔ butin ↔ recette ↔ panoplie ↔ succès ↔ donjon. Rien n'est lu dans le jeu.

   ency = { version, versionApp, date, types:{id:[nom,catégorie]}, objets:{id:[nom,type,niveau,icône,description]},
            monstres:{id:{n,r,b,g:[[niv,pv,pa,pm,neutre,terre,feu,eau,air]],z:[zones],d:[[objet,min,max,condition]],i}},
            races:{id:nom}, zones:{id:[nom,donjon,aire]}, aires:{id:nom}, cats:{id:[nom,parent,ordre]}, succes:{id:{n,d,c,l,p,o,i,r}},
            entrees:{donjon:[x,y]} (carte d'entrée ; complété après coup si le fichier est plus ancien),
            monde:{"1"|"2":{"x,y":sous-zone}} (carte du monde : Monde des Douze et Incarnam, la sous-zone visible de chaque position),
            mondeSous:{"1"|"2":{"x,y":[sous-zones]}} (sous-zones cachées sous la même position : souterrains, grottes…),
            recoltes:{"1"|"2":{"x,y":[[objet,quantité,souterrain]]}} (ressources récoltables par position, cartes souterraines comprises) } */
const ENCY_VERSION = 2, ENCY_PAR_PAGE = 120;
let ency = null, encyDemande = false, encyLu = false, encyImport = null, encyStatutTexte = "";
let encyIndex = null;                        // renvois calculés au chargement : qui laisse quoi, qui sert à quoi
const encyPages = {};                        // état de chaque page : fiche ouverte, filtres, éléments affichés
let encyHistorique = [];                     // fiches visitées par lien, pour le bouton Retour
const nbEncy = n => Number(n).toLocaleString("fr-FR");
const pluriel = (n, mot) => nbEncy(n) + " " + mot + (n > 1 ? "s" : "");
const iconeItem = n => n ? "dofus:items/" + n : "";

/* ── Lecture et téléchargement ── */
function ouvrirEncyclopedie(page) {
  if (!encyDemande) { encyDemande = true; envoyer("encyclopedie-lire"); }
  if (!bibliothequeEquip && !equipDemande) { equipDemande = true; envoyer("equipements-lire"); }
  if (ENCY_PAGES[page]) afficherEncy(page);
}
function recevoirEncyclopedie(msg) {
  const d = msg.data;
  encyLu = true;
  ency = d && d.version === ENCY_VERSION && d.objets && d.monstres && d.succes ? d : null;
  encyIndex = null;
  afficherEncyVisible(); afficherConseiller(); majAccueil(); afficherRoute();
  if (typeof carteRafraichir === "function") carteRafraichir();
  if (document.getElementById("donjons").classList.contains("visible")) afficherFiche();
  if (ency && encyIncomplete()) encyCompleter();
}
/* Fichier enregistré avant l'ajout des entrées de donjons ou des conditions des succès : seule la partie manquante est demandée, en fond */
const encyIncomplete = () => !ency.entrees || !ency.conditions || !ency.alignement || !ency.pnj || !ency.monde || !ency.mondeSous || !ency.recoltes || !ency.passages || !ency.mondesNoms || !ency.zaaps || ency.zaapsV !== 2 || !ency.almanax || !ency.titres || !ency.defis;
function encyCompleter() {
  if (!ency || !encyIncomplete() || encyImport) return;
  if (metiersOccupe()) { setTimeout(encyCompleter, 5000); return; }
  const complement = (ency.conditions ? [] : ["gconditions"]).concat(ency.entrees ? [] : ["gdonjons", "gcartes"], ency.alignement ? [] : ["galign"], ency.pnj ? [] : ["gpnj"], !ency.mondesNoms ? ["gmondes", "gzaapsjeu", "gzaaps", "gmonde", "grecoltes"] : !ency.zaaps || ency.zaapsV !== 2 ? ["gzaapsjeu", "gzaaps", "gmonde"].concat(ency.recoltes ? [] : ["grecoltes"]) : (ency.monde && ency.mondeSous ? [] : ["gmonde"]).concat(ency.recoltes ? [] : ["grecoltes"])).concat(ency.passages ? [] : ["gpassages"], ency.almanax ? [] : ["galmanax"], ency.titres ? [] : ["gtitres"], ency.defis ? [] : ["gdefis"]);
  if (!ency.entrees) ency.entrees = {};
  encyImport = { etape: 0, genre: "", minuteur: null, complement, b: ency };
  encyEtape();
}
function encyStatut(texte) {
  encyStatutTexte = texte;
  document.querySelectorAll(".ency-statut").forEach(p => { p.textContent = texte; p.hidden = !texte; });
  if (typeof carteDom !== "undefined" && carteDom && carteVisible() && !carteDonnees()) carteVide();
}
const ENCY_ETAPES = [["gtypes", "types d'objets"], ["gzones", "zones"], ["gaires", "régions"], ["graces", "familles de monstres"], ["gcats", "catégories de succès"],
  ["gsucces", "succès"], ["gconditions", "conditions des succès"], ["gmonstres", "monstres"], ["gobjets", "objets"], ["gdonjons", "entrées des donjons"], ["gcartes", "coordonnées des donjons"], ["galign", "quêtes d'alignement"], ["gpnj", "personnages des quêtes"], ["gmondes", "noms des mondes"], ["gzaapsjeu", "zaaps"], ["gzaaps", "zaaps des sous-zones"], ["gmonde", "carte du monde"], ["grecoltes", "ressources récoltables"], ["gpassages", "passages bloqués"], ["galmanax", "Almanax de l'année"], ["gtitres", "titres et ornements"], ["gdefis", "challenges"]];
const MONDE_INTERNE = 19;        // « Mappemondes » : cartes de rêves et de quêtes rangées là par le jeu, à des positions fictives ; ce n'est pas un lieu
const ENCY_FACULTATIFS = ["gconditions", "gaires", "graces", "gdonjons", "gcartes", "galign", "gpnj", "gmondes", "gzaapsjeu", "gzaaps", "gmonde", "grecoltes", "gpassages", "galmanax", "gtitres", "gdefis"];        // sans eux, il manque seulement un libellé
const ENCY_POIDS = { gobjets: 49, gmonstres: 25, gsucces: 12 };
function encyLancerImport() {
  if (encyImport) return;
  if (metiersOccupe()) { encyStatut("Un autre téléchargement est en cours : nouvel essai dans quelques secondes…"); setTimeout(encyLancerImport, 4000); return; }
  encyImport = { etape: 0, genre: "", minuteur: null,
    b: { version: ENCY_VERSION, versionApp: VERSION, date: new Date().toISOString(), types: {}, objets: {}, monstres: {}, races: {}, zones: {}, aires: {}, cats: {}, succes: {}, entrees: {} } };
  encyEtape();
  afficherEncyVisible();
}
function encyEtape() {
  const t = encyImport;
  if (!t) return;
  while (t.complement && ENCY_ETAPES[t.etape] && !t.complement.includes(ENCY_ETAPES[t.etape][0])) t.etape++;
  const e = ENCY_ETAPES[t.etape];
  if (!e) { encyTerminer(); return; }
  t.genre = e[0];
  encyVeille();
  if (!t.complement) encyStatut("Téléchargement : " + e[1] + "…");
  const cartes = e[0] === "gcartes" ? [...new Set(Object.values(t.b.entrees))] : null;
  const liste = e[0] === "gconditions" ? Object.keys(t.b.succes).filter(i => encyDemandeSucces(t.b.succes[i])) : e[0] === "gpnj" ? alignPnj(t.b.alignement) : cartes;
  if (liste && !liste.length) { encyEtapeFinie(); return; }
  envoyer("importer:" + e[0] + ":" + (liste ? liste.join(",") : 1));
}
/* succès qui en demandent d'autres, ou qui donnent un Dofus */
const estDofus = nom => /^(Dofus (?!\d)|Dokoko$|Dofawa$|Domakuro$|Dolmanax$|Dokille$|Dofoozbz$|Dorigami$)/.test(nom || "");
const encyDemandeSucces = s => /succès/i.test(s.d) || (((s.r || {}).objets) || []).some(o => estDofus(o.nom));
function encyVeille() {
  clearTimeout(encyImport.minuteur);
  encyImport.minuteur = setTimeout(() => erreurImportEncy("réponse interrompue"), 60000);
}
function recevoirImportEncy(msg) {
  const t = encyImport, pg = msg.page || {}, lignes = pg.data || [];
  encyVeille();
  lignes.forEach(x => { if (x && x.id !== undefined && x.id !== null) encyRanger(t.b, msg.genre, x); });
  if (msg.genre === "gmonde" && typeof carteProgression === "function") carteProgression(pg.total ? Math.min(1, ((pg.skip || 0) + lignes.length) / pg.total) : 0);
  if (t.complement) return;
  const poids = g => ENCY_POIDS[g] || 1.6;
  const avant = ENCY_ETAPES.slice(0, t.etape).reduce((n, e) => n + poids(e[0]), 0);
  const pct = Math.min(100, avant + poids(msg.genre) * (pg.total ? Math.min(1, ((pg.skip || 0) + lignes.length) / pg.total) : 1));
  const texte = "Encyclopédie : " + ENCY_ETAPES[t.etape][1] + " · " + Math.round(pct) + " %";
  notifImages(texte, pct);
  encyStatut(texte);
}
function encyRanger(b, genre, x) {
  const nom = frM(x.name);
  if (genre === "gtypes") b.types[x.id] = [nom, frM(x.superType && x.superType.name)];
  else if (genre === "gzones") b.zones[x.id] = [nom, Number(x.dungeonId) > 0 ? Number(x.dungeonId) : 0, Number(x.areaId) || 0];
  else if (genre === "gaires") b.aires[x.id] = nom;
  else if (genre === "gzaaps") { const z = Number(x.associatedZaapMapId); if (z > 0) { const l = (b._zaapIds || (b._zaapIds = {}))[z] || (b._zaapIds[z] = []); l.push(Number(x.id)); } }
  else if (genre === "gzaapsjeu") { const wm = Number(x.worldMapId); if (wm > 0 && Number.isInteger(x.x) && Number.isInteger(x.y)) (b._zaapsJeu || (b._zaapsJeu = [])).push([wm, x.x, x.y, Number(x.subareaId) || 0, Number(x.mapId) || 0]); }
  else if (genre === "gmondes") { if (nom) (b.mondesNoms || (b.mondesNoms = {}))[x.id] = nom; }
  else if (genre === "graces") b.races[x.id] = nom;
  else if (genre === "galign") (b.alignement || (b.alignement = {}))[x.id] = alignReduire(x);
  else if (genre === "gpnj") (b.pnj || (b.pnj = {}))[x.id] = nom;
  else if (["galmanax", "gtitres", "gdefis"].includes(genre)) almRanger(b, genre, x);
  else if (genre === "gcats") b.cats[x.id] = [nom, Number(x.parentId) || 0, Number(x.order) || 0];
  else if (genre === "gobjets") {
    if (!nom || eqReserveMJ({ n: nom, c: x.criterions || "" })) return;
    b.objets[x.id] = [nom, Number(x.typeId) || 0, Number(x.level) || 0, Number(x.iconId) || 0, frM(x.description)];
  } else if (genre === "gmonstres") {
    if (!nom) return;
    const taux = d => (Array.isArray(d.percentDropsForGrades) ? d.percentDropsForGrades : []).map(Number).filter(v => Number.isFinite(v) && v > 0);
    const arr = v => Math.round(v * 1000) / 1000;
    b.monstres[x.id] = { n: nom, r: Number(x.race) || 0, b: x.isBoss ? 2 : x.isMiniBoss ? 1 : 0, i: Number(x.gfxId) || 0,
      g: (x.grades || []).filter(Boolean).map(y => [y.level, y.lifePoints, y.actionPoints, y.movementPoints, y.reductionNeutral, y.reductionEarth, y.reductionFire, y.reductionWater, y.reductionAir].map(v => Number(v) || 0)),
      z: (x.subareas || []).map(Number).filter(Number.isInteger),
      d: (x.drops || []).filter(d => d && !d.isGlobal && taux(d).length).map(d => [d.objectId, arr(Math.min(...taux(d))), arr(Math.max(...taux(d))), d.hasCriterions ? 1 : 0]) };
  } else if (genre === "gdonjons") { if (Number(x.entranceMapId) > 0) b.entrees[x.id] = Number(x.entranceMapId); }
  else if (genre === "gcartes") {                            // le numéro de carte laisse place à ses coordonnées
    if (Number.isFinite(x.posX) && Number.isFinite(x.posY)) Object.keys(b.entrees).forEach(d => { if (b.entrees[d] === x.id) b.entrees[d] = [x.posX, x.posY]; });
  } else if (genre === "gmonde") {                            // une position peut porter plusieurs cartes (maisons, souterrains) : la carte du dessus l'emporte
    const wm = Number(x.worldMap), sz = Number(x.subAreaId);
    if (b._zaapIds && b._zaapIds[x.id] && wm > 0) (b._zaapPos || (b._zaapPos = {}))[x.id] = [wm, x.posX, x.posY, sz];
    if (!(wm > 0) || wm === MONDE_INTERNE || !Number.isInteger(x.posX) || !Number.isInteger(x.posY) || !Number.isInteger(sz)) return;
    const m = (b._monde || (b._monde = {}))[wm] || (b._monde[wm] = {}), k = x.posX + "," + x.posY, poids = (x.hasPriorityOnWorldmap ? 2 : 0) + (x.outdoor ? 1 : 0);
    if (!m[k]) m[k] = [sz, poids, []];
    else if (m[k][1] < poids) { m[k][2].push(m[k][0]); m[k][0] = sz; m[k][1] = poids; }
    else m[k][2].push(sz);
  } else if (genre === "gpassages") {                         // passages bloqués à pied, tirés des liaisons entre cartes (donnees/convertir.mjs) : { monde: ["a|b", "a>b"] }
    (b.passages || (b.passages = {}))[x.id] = x.bloque || [];
  } else if (genre === "grecoltes") {                         // toutes les cartes d'une position s'additionnent (mines et grottes comprises)
    const p = x.pos || {}, wm = Number(p.worldMap);
    if (!Number.isInteger(p.posX) || !Number.isInteger(p.posY)) return;
    const l = ((b._recoltes || (b._recoltes = [])));
    (x.quantities || []).filter(q => q && Number(q.item) > 0).forEach(q => l.push([wm, p.posX, p.posY, Number(q.item), Number(q.quantity) || 1, Number(q.doute) || 0, Number(p.surface) || 0]));
  } else if (genre === "gconditions") {                        // ce que demande un succès (autres succès, quêtes…) : feuille de route des quêtes
    b.conditions = true;
    if (b.succes[x.id]) b.succes[x.id].k = (x.objectives || []).filter(Boolean).sort((a, c) => (a.order || 0) - (c.order || 0)).map(o => [String(o.criterion || ""), frM(o.name)]);
  } else if (genre === "gsucces") {
    if (!nom) return;
    const r = recompensesSucces(x), s = { n: nom, d: frM(x.description), c: Number(x.categoryId) || 0, l: Number(x.level) || 0, p: Number(x.points) || 0, o: Number(x.order) || 0, i: x.img || "" };
    if (r.objets.length || r.titres.length || r.ornements.length || r.xp || r.kamas) s.r = r;
    b.succes[x.id] = s;
  }
}
function encyEtapeFinie() { encyImport.etape++; clearTimeout(encyImport.minuteur); setTimeout(encyEtape, 200); }
function erreurImportEncy(message) {
  const t = encyImport;
  if (!t) return;
  if (ENCY_FACULTATIFS.includes(t.genre)) {
    if (t.genre === "gconditions") delete t.b.conditions;      // incomplètes : redemandées au prochain lancement
    if (t.genre === "galign") delete t.b.alignement;
    if (t.genre === "gpnj") delete t.b.pnj;
    if (t.genre === "grecoltes") delete t.b._recoltes;
    if (t.genre === "gmonde") { delete t.b._monde; delete t.b._zaapIds; delete t.b._zaapPos; delete t.b._zaapsJeu; if (typeof carteProgression === "function") carteProgression(-1); }
    journaliser("Encyclopédie : " + t.genre + " non reçu (" + message + ")"); encyEtapeFinie(); return; }
  clearTimeout(t.minuteur);
  encyImport = null;
  journaliser("Encyclopédie : échec du téléchargement (" + t.genre + ") : " + message);
  notifImages("Encyclopédie : échec du téléchargement", 100, 6000);
  encyStatut("Échec du téléchargement : " + message + ". Les données précédentes sont conservées.");
  afficherEncyVisible();
}
function encyTerminer() {
  const b = encyImport.b, complement = encyImport.complement;
  clearTimeout(encyImport.minuteur);
  encyImport = null;
  Object.keys(b.entrees).forEach(d => { if (!Array.isArray(b.entrees[d])) delete b.entrees[d]; });
  if (!Object.keys(b.entrees).length) delete b.entrees;      // rien reçu : nouvel essai au prochain lancement
  if (b._monde) {                                            // positions retenues, sans leur poids
    const monde = {}, sous = {};
    Object.keys(b._monde).forEach(wm => {
      monde[wm] = {}; sous[wm] = {};
      Object.entries(b._monde[wm]).forEach(([k, v]) => { monde[wm][k] = v[0]; const autres = [...new Set(v[2])].filter(z => z !== v[0]); if (autres.length) sous[wm][k] = autres; });
    });
    delete b._monde;
    if (Object.keys(monde[1] || {}).length > 100) {
      b.monde = monde; b.mondeSous = sous; if (!b.mondesNoms) b.mondesNoms = {};
      // zaaps : [monde, x, y, sous-zone du zaap, carte, sous-zones qui l'ont pour zaap, 1 = sortie seulement]
      // les repères « Zaap » du jeu font foi : le zaap associé à une sous-zone n'existe pas toujours (Kartonpath, Minotoror…)
      // hors du Monde des Douze et d'Incarnam, un zaap associé sans repère est celui d'une dimension : on en sort, on n'y va pas
      if (b._zaapsJeu && b._zaapsJeu.length > 20) {
        const ids = b._zaapIds || {}, cle = (wm, x, y) => wm + ":" + x + "," + y, vus = new Set();
        b.zaaps = b._zaapsJeu.filter(z => !vus.has(cle(z[0], z[1], z[2])) && vus.add(cle(z[0], z[1], z[2]))).map(([wm, x, y, sz, carte]) => [wm, x, y, sz, carte, ids[carte] || [], 0]);
        Object.entries(b._zaapPos || {}).forEach(([id, [wm, x, y, sz]]) => { if (wm > 2 && !vus.has(cle(wm, x, y))) { vus.add(cle(wm, x, y)); b.zaaps.push([wm, x, y, sz, Number(id), ids[id] || [], 1]); } });
        b.zaapsV = 2;
      }
    }
    delete b._zaapIds; delete b._zaapPos; delete b._zaapsJeu;
  }
  if (b._recoltes) {                                         // rangées par position du Monde des Douze (1) ou d'Incarnam (2) ; une carte souterraine compte à sa position si elle existe en surface
    const monde = b.monde || (ency && ency.monde), rec = { 1: {}, 2: {} }, ici = (wm, k) => !!(monde[wm] && monde[wm][k] !== undefined);
    if (monde) b._recoltes.forEach(([wm, x, y, objet, qte, doute, region]) => {
      // dans son propre monde s'il est connu (Srambad, Ecaflipus…), sinon à la même position en surface, d'abord dans le monde de sa région (mine d'Incarnam)
      const k = x + "," + y, ou = wm > 0 && ici(wm, k) ? wm : region && ici(region, k) ? region : ici(1, k) ? 1 : ici(2, k) ? 2 : 0;
      if (!ou) return;
      const r = rec[ou] || (rec[ou] = {}), l = r[k] || (r[k] = []), a = l.find(r => r[0] === objet), sous = wm === ou ? 0 : 1;
      if (a) { a[1] += qte; a[2] = a[2] && sous; if (!doute) a.length = 3; } else l.push(doute ? [objet, qte, sous, doute] : [objet, qte, sous]);      // doute : numéro du banc commun à plusieurs poissons
    });
    delete b._recoltes;
    if (Object.keys(rec[1]).length > 100) b.recoltes = rec;
  }
  if (typeof carteRafraichir === "function") setTimeout(carteRafraichir, 0);
  setTimeout(almRafraichir, 0);
  if (complement) {
    if (b.entrees || b.conditions || b.alignement || b.mondeSous || b.recoltes || b.passages || b.mondesNoms || b.zaaps || b.almanax || b.titres) { guideReperesLus = null; afficherRoute(); envoyer("encyclopedie-ref:" + JSON.stringify(b)); afficherConseiller(); if (document.getElementById("donjons").classList.contains("visible")) afficherFiche(); }
    return;
  }
  const n = [b.monstres, b.objets, b.succes].map(o => Object.keys(o).length);
  if (n.some(x => !x)) { notifImages("Encyclopédie : données incomplètes", 100, 6000); encyStatut("Données reçues incomplètes : réessaie plus tard."); afficherEncyVisible(); return; }
  ency = b; encyLu = true; encyIndex = null;
  envoyer("encyclopedie-ref:" + JSON.stringify(b));
  notifImages("Encyclopédie : " + nbEncy(n[0]) + " monstres, " + nbEncy(n[1]) + " objets et " + nbEncy(n[2]) + " succès enregistrés", 100, 5000);
  encyStatut("");
  afficherEncyVisible(); afficherRoute();
  if (etat.imagesMode === "tout") { etat.imagesTout = "encours"; sauver(); imgToutReprendre(0); }      // ses images sont à compléter
  if (!bibliothequeEquip) equipLancerImport();               // l'équipement et les panoplies complètent l'Encyclopédie
}

/* ── Renvois entre les données (recalculés quand l'une d'elles est remplacée) ── */
function encyRenvois() {
  const a = encyIndex;
  if (a && a.recettes === bibliothequeRecettes.recettes && a.equip === bibliothequeEquip && a.dj === referentiel && a.q === referentielQuetes) return a;
  const x = encyIndex = { recettes: bibliothequeRecettes.recettes, equip: bibliothequeEquip, dj: referentiel, q: referentielQuetes,
    butin: {}, sert: {}, donne: {}, pieces: {}, donjon: {}, succesMonstre: {}, succes: null };
  const ajoute = (o, k, v) => { (o[k] = o[k] || []).push(v); };
  Object.entries((ency && ency.monstres) || {}).forEach(([id, m]) => {
    m.d.forEach(d => ajoute(x.butin, d[0], [Number(id), d[1], d[2], d[3]]));
    new Set(m.z.map(z => ency.zones[z] && ency.zones[z][1]).filter(Boolean)).forEach(dj => ajoute(x.donjon, dj, Number(id)));
  });
  Object.entries(bibliothequeRecettes.recettes).forEach(([id, r]) => r.ing.forEach(([i, q]) => ajoute(x.sert, i, [Number(id), q])));
  if (bibliothequeEquip) Object.entries(bibliothequeEquip.objets).forEach(([id, o]) => { if (o.s) ajoute(x.pieces, o.s, Number(id)); });
  x.succes = encySucces();
  x.succes.forEach(s => {
    ((s.rec && s.rec.objets) || []).forEach(o => ajoute(x.donne, o.id, s.id));
    if (s.monstre) s.monstre.monstres.forEach(m => ajoute(x.succesMonstre, m.id, s.id));
  });
  return x;
}
/* Tous les succès connus : ceux de l'Encyclopédie, complétés par ceux déjà suivis (donjons, quêtes, monstres, avis).
   Un succès suivi garde sa propre validation : le cocher ici ou dans sa page d'origine revient au même. */
function encySucces() {
  const res = new Map();
  const prendre = (id, o) => {
    const a = res.get(id);
    if (!a) { res.set(id, Object.assign({ id }, o)); return; }
    Object.keys(o).forEach(k => { if (a[k] === undefined || a[k] === "" || a[k] === 0) a[k] = o[k]; });
  };
  if (ency) Object.entries(ency.succes).forEach(([id, s]) => {
    const c = ency.cats[s.c], p = c && ency.cats[c[1]];
    if (/^temporis$/i.test((p || c || [""])[0])) return;      // serveurs temporaires : ces succès n'existent pas ailleurs, jamais montrés
    prendre(Number(id), { nom: s.n, desc: s.d, niv: s.l, points: s.p, img: s.i, rec: s.r, cat: "c" + s.c, groupe: p ? p[0] : c ? c[0] : "Autres", sous: c ? c[0] : "Autres", tri: [(p || c || [0, 0, 999])[2], p ? c[2] : 0], ordre: s.o || 0 });
  });
  ((referentiel && referentiel.donjons) || []).forEach(d => d.succes.forEach(s => {
    prendre(s.id, { nom: s.nom, desc: "", niv: s.niveau || d.niveauMin || 0, points: s.points || 0, img: s.img, rec: s.recompenses, cat: "donjons", groupe: s.facultatif ? "Compagnons" : "Donjons", sous: s.facultatif ? "Compagnons" : "Donjons", tri: [50, 0] });
    const r = res.get(s.id);
    r.desc = descriptionSucces(s) || r.desc;                  // le nom du challenge y est déjà remplacé
    (r.donjons = r.donjons || []).push([d, s]);
  }));
  ((referentielQuetes && referentielQuetes.regions) || []).forEach((r, i) => r.succes.forEach(s =>
    prendre(s.id, { nom: s.nom, desc: s.description, niv: s.niveau, points: 0, img: s.img, rec: s.recompenses, cat: "c" + r.id, groupe: "Quêtes", sous: r.nom, tri: [51, i], quete: s })));
  ((referentielQuetes && referentielQuetes.monstres) || []).forEach((c, i) => c.succes.forEach(s =>
    prendre(s.id, { nom: s.nom, desc: s.description, niv: s.niveau, points: s.points, img: s.img, cat: "c" + c.id, groupe: "Monstres", sous: c.nom, tri: [52, i], monstre: s })));
  ((referentielQuetes && referentielQuetes.avis) || []).forEach(s =>
    prendre(s.id, { nom: s.nom, desc: s.description, niv: s.niveau, points: s.points, img: s.img, rec: s.recompenses, cat: "avis", groupe: "Avis de recherche", sous: "Avis de recherche", tri: [53, 0], avis: s }));
  return res;
}
/* « Atteindre le niveau 100. » : se déduit du niveau du personnage */
function niveauDemande(s) { const n = succesNiveau(s); return n && n.genre === "perso" ? n.niv : 0; }
function succesFait(s, vus) { return succesFaitSeul(s, vus) || liesComplets(s.id); }      // un succès global se déduit de ceux qu'il demande
function succesFaitSeul(s, vus) {
  if (s.monstre) return successMonstresFait(s.monstre);
  if (s.quete) return progressionSuccesQuetes(s.quete).termine;
  if (s.donjons) return s.donjons.some(([d, x]) => ((progActive().donjons[d.id] || {}).succes || []).includes(x.id) && succesDonjonNiveauOk(x));
  if (s.avis) {
    const f = quetesFaites(), tous = encyRenvois().succes, deja = (vus || new Set()).add(s.id);
    const qs = quetesDuSucces(s.avis), en = (s.avis.enfants || []).filter(i => !deja.has(i));
    return qs.length + en.length > 0 && qs.every(q => f[q.id]) && en.every(i => tous.has(i) && succesFait(tous.get(i), deja));
  }
  return !!progActive().succes[s.id] || niveauAtteint(s);
}
/* succès de donjon coché avant d'avoir le niveau : il attend, sans être validé */
const succesCoche = s => !!s.donjons && s.donjons.some(([d, x]) => ((progActive().donjons[d.id] || {}).succes || []).includes(x.id));
/* les succès de quêtes et d'avis se déduisent des quêtes cochées : ils ne se basculent pas directement */
function basculerSucces(s) {
  if (entraineDe(s.id).length) { if (succesFait(s)) annulerGlobal(s.id); else validerGlobal(s.id); return; }
  if (s.monstre) { validerSuccesMonstre(s.monstre); return; }
  const fait = !succesFait(s) && !succesCoche(s);
  if (s.donjons) s.donjons.forEach(([d, x]) => { const p = progEcriture(d.id); p.succes = p.succes.filter(i => i !== x.id); if (fait) p.succes.push(x.id); });
  else if (fait) progActive().succes[s.id] = true;
  else delete progActive().succes[s.id];
  if (!fait) oublierGlobaux(s.id);
  sauverMaintenant();
  if (s.donjons) afficherBibliotheque();
  afficherEncyVisible();
}

/* ── Accès aux données ── */
const estEquipement = id => !!(bibliothequeEquip && bibliothequeEquip.objets[id]);
function encyObjet(id) {                     // un objet, d'où qu'il vienne : équipement, Encyclopédie, recettes
  const e = bibliothequeEquip && bibliothequeEquip.objets[id], o = ency && ency.objets[id], r = bibliothequeRecettes.objets[id];
  if (!e && !o && !r) return null;
  const t = o && ency.types[o[1]];
  return { id: Number(id), nom: (e && e.n) || (o && o[0]) || r.nom, niv: (e && e.l) || (o ? o[2] : r.niv) || 0, img: (e && e.img) || (o && iconeItem(o[3])) || (r && r.img) || "",
    type: (t && t[0]) || (e && (EQ_CATEGORIES[eqCategorie(e)] || {}).nom) || "", desc: (o && o[4]) || "", equip: e || null };
}
function imagesMonstreEncy(id) {
  const b = bibliothequeRecettes.bestiaire[id], m = ency && ency.monstres[id];
  return b && b.imgs && b.imgs.length ? b.imgs : m && m.i ? ["dofus:monsters/" + m.i] : [];
}
function iconeBestiaire(id, taille) {
  const boite = el("span", "icone-donjon " + (taille || "petite")), l = imagesMonstreEncy(id);
  const essayer = k => {
    if (k >= l.length) { boite.replaceChildren(el("span", "icone-secours", "👹")); return; }
    const img = document.createElement("img"); img.alt = ""; img.loading = "lazy";
    boite.replaceChildren(img);
    chargerImage(img, l[k], () => essayer(k + 1));
  };
  essayer(0);
  return boite;
}
function iconeOb(img, taille) {
  const b = el("span", "icone-donjon " + (taille || "petite"));
  b.appendChild(iconeObjet(img, () => setTimeout(() => b.replaceChildren(el("span", "icone-secours", "▫")), 0)));
  return b;
}
function niveauxMonstre(m) { const n = m.g.map(g => g[0]); return n.length ? [Math.min(...n), Math.max(...n)] : [0, 0]; }
const texteNiveaux = ([a, b]) => b ? (a === b ? "niv. " + a : "niv. " + a + " à " + b) : "";
const texteTaux = (a, b, c) => { const f = v => String(v).replace(".", ","); return (a === b ? f(a) : f(a) + " à " + f(b)) + " %" + (c ? " *" : ""); };
function boutonEncy(texte, f, classe, titre) { const b = el("button", classe || "bouton-petit", texte); b.type = "button"; if (titre) b.title = titre; b.addEventListener("click", f); return b; }
/* bouton d'action qui confirme brièvement son effet */
function boutonAction(texte, fait, titre, f) {
  const b = boutonEncy(texte, () => { f(); b.textContent = fait; setTimeout(() => { b.textContent = texte; }, 1500); }, "bouton-petit", titre);
  return b;
}

/* ── Passer d'une fiche à l'autre ── */
function ouvrirFicheEncy(page, id, retour) {
  const visible = document.querySelector("#encyclopedie .sous-page.visible");
  if (!retour && visible && document.getElementById("encyclopedie").classList.contains("visible")) {
    const de = visible.id, choix = de === "donjons" ? donjonSelectionne : encyPages[de] && encyPages[de].choix;
    if (choix) encyHistorique.push([de, choix]);
    if (encyHistorique.length > 50) encyHistorique.shift();
  }
  if (page === "donjons") { donjonSelectionne = id; aller("donjons"); afficherBibliotheque(); return; }
  pageEncy(page).choix = id;
  if (page === "succes") suivreArbreSucces(id);
  aller(page);
  const actif = encyPages[page].dom && encyPages[page].dom.liste.querySelector(".actif");
  if (actif) { const l = encyPages[page].dom.liste; l.scrollTop += actif.getBoundingClientRect().top - l.getBoundingClientRect().top - 60; }      // la liste seule défile, pas la page
}
function boutonRetourEncy() {
  const d = encyHistorique[encyHistorique.length - 1];
  return d ? boutonEncy("← Retour", () => { encyHistorique.pop(); ouvrirFicheEncy(d[0], d[1], true); }, "bouton-petit ency-retour", "Revenir à la fiche précédente") : null;
}
const ouvrirObjetEncy = id => ouvrirFicheEncy(estEquipement(id) ? "equipements" : "objets", id);
function tuileObjet(id, qte, info) {
  const o = encyObjet(id) || { nom: "Objet " + id, img: "" };
  return tuile(o.nom, o.img, qte, { sansCopie: true, info: [o.type, o.niv ? "niv. " + o.niv : "", info].filter(Boolean).join(" · "), clic: () => ouvrirObjetEncy(id) });
}
function tuileMonstre(id, qte, info) {
  const m = ency.monstres[id];
  return tuile(m.n, "", qte, { sansCopie: true, etoile: m.b === 2, info: [texteNiveaux(niveauxMonstre(m)), info].filter(Boolean).join(" · "), clic: () => ouvrirFicheEncy("bestiaire", id),
    iconeDe: echec => iconeMonstreAtelier({ imgs: imagesMonstreEncy(id) }, echec) });
}
/* grille de tuiles (fonctions qui les créent), repliée au-delà de `max` */
function grilleEncy(liste, max) {
  const g = el("div", "mt-grille");
  liste.slice(0, max).forEach(f => g.appendChild(f()));
  if (liste.length > max) g.appendChild(boutonEncy("+ " + nbEncy(liste.length - max), ev => { ev.currentTarget.remove(); liste.slice(max).forEach(f => g.appendChild(f())); }, "bouton-petit ency-plus", "Afficher la suite"));
  return g;
}
function blocEncy(titre, ...contenu) { const b = el("section", "ency-bloc"); b.append(el("h3", "", titre), ...contenu); return b; }
function lienSucces(id) {
  const s = encyRenvois().succes.get(id), f = succesFait(s), li = el("li", ""), b = boutonEncy("", () => ouvrirFicheEncy("succes", id), "ligne-donjon");
  b.append(iconeSucces(s, "petite"), el("span", "nom-region", s.nom + (s.niv ? "  ·  niv. " + s.niv : "")), el("span", "badge " + (f ? "termine" : ""), f ? "Validé" : "À faire"));
  li.appendChild(b);
  return li;
}
function listeLiensSucces(ids) { const ul = el("ul", "ency-liens"); [...new Set(ids)].forEach(i => ul.appendChild(lienSucces(i))); return ul; }
/* ajout à la fiche d'un donjon : monstres rencontrés */
function blocMonstresDonjon(d) {
  if (!ency) return null;
  const ids = [...(encyRenvois().donjon[d.id] || [])].sort((a, b) => ency.monstres[b].b - ency.monstres[a].b || ency.monstres[a].n.localeCompare(ency.monstres[b].n, "fr"));
  return ids.length ? blocEncy("Monstres du donjon", grilleEncy(ids.map(i => () => tuileMonstre(i, ency.monstres[i].b === 2 ? "boss" : "")), 24)) : null;
}

/* ── Fiches ── */
function enteteEncy(icone, nom, sous, actions) {
  const e = el("div", "reco-entete"), t = el("div", "reco-titre"), a = el("div", "ency-actions");
  t.append(el("h2", "", nom), el("p", "note", sous));
  a.append(...(actions || []));
  e.append(icone, t, a);
  return e;
}
/* Boss de donjon : sa force suit le nombre de personnages, de 4 (ou moins) à 8 ; ce sont ses cinq premiers grades. Au-delà : versions particulières.
   Vérifié sur les niveaux du Maître des Pantins, de la Gorgouille et du Kralamoure (proportionnels à 4, 5, 6, 7, 8). Les autres monstres ne suivent pas cette règle. */
function encyTaillesGroupe(m) {
  if (m.b !== 2 || m.g.length < 5 || encyAPart(m) || !m.z.some(z => ency.zones[z] && ency.zones[z][1])) return null;
  return m.g.map((g, i) => ["4 ou moins", "5", "6", "7", "8"][i] || "–");
}
function ficheMonstreEncy(id) {
  const m = ency.monstres[id], x = encyRenvois();
  const out = [enteteEncy(iconeBestiaire(id, "grande"), m.n, [m.b === 2 ? "Boss" : m.b === 1 ? "Mini-boss" : "", ency.races[m.r] || "", texteNiveaux(niveauxMonstre(m))].filter(Boolean).join(" · "), [boutonCopie(m.n, "bouton-petit")])];
  if (m.g.length) {
    const groupes = encyTaillesGroupe(m);
    const t = el("table", "ency-table"), tete = el("tr", ""), th = el("thead", ""), tb = el("tbody", ""), cadre = el("div", "ency-defile");
    if (groupes) { const h = el("th", "ency-col-groupe", "Groupe"); h.title = "Nombre de personnages au combat"; tete.appendChild(h); }
    ["Niveau", "Vie", "PA", "PM", "Neutre", "Terre", "Feu", "Eau", "Air"].forEach((c, i) => { const h = el("th", ""); if (i) h.append(icoCarac([0, 0, 1, 23, ...CARAC_ELEMENTS][i]), " "); h.append(c); if (i > 3) h.title = "Résistance " + c.toLowerCase(); tete.appendChild(h); });
    th.appendChild(tete);
    m.g.forEach((g, n) => { const tr = el("tr", ""); if (groupes) { const c = el("td", "ency-col-groupe", groupes[n]); if (n > 4) c.title = "Version particulière du boss"; tr.appendChild(c); } g.forEach((v, i) => tr.appendChild(el("td", i > 3 ? (v > 0 ? "res-plus" : v < 0 ? "res-moins" : "") : "", i > 3 ? v + " %" : nbEncy(v)))); tb.appendChild(tr); });
    t.append(th, tb); cadre.appendChild(t);
    out.push(blocEncy("Caractéristiques et résistances", cadre, ...(!groupes && m.g.length > 1 && !m.b ? [el("p", "note", "Chaque ligne est une version possible du monstre, sans lien avec la taille du groupe.")] : [])));
  }
  const zones = [...new Set(m.z)].filter(z => ency.zones[z] && ency.zones[z][0]);
  if (zones.length) {
    const p = el("div", "ency-zones"), vus = new Set();
    zones.forEach(z => {
      const [nom, dj, aire] = ency.zones[z], d = dj && referentiel && referentiel.donjons.find(y => y.id === dj);
      if (vus.has(nom)) return; vus.add(nom);
      const texte = nom + (!dj && ency.aires[aire] && ency.aires[aire] !== nom ? " (" + ency.aires[aire] + ")" : "");
      p.appendChild(d ? boutonEncy("🏰 " + texte, () => ouvrirFicheEncy("donjons", dj), "pastille-zone pastille-lien", "Ouvrir la fiche du donjon") : el("span", "pastille-zone", (dj ? "🏰 " : "") + texte));
    });
    out.push(blocEncy("Où le trouver", p));
  }
  if (m.d.length) {
    const l = m.d.slice().sort((a, b) => b[2] - a[2]);
    out.push(blocEncy("Butin", grilleEncy(l.map(([o, a, b, c]) => () => tuileObjet(o, texteTaux(b, b, c), "taux de drop " + texteTaux(a, b, c) + (c ? " (sous conditions)" : ""))), 40),
      ...(l.some(d => d[3]) ? [el("p", "note", "* sous conditions (quête, niveau, métier…)")] : [])));
  }
  const versions = encyVersions(m.n).filter(i => i !== Number(id));
  if (versions.length) out.push(blocEncy("Autres versions", grilleEncy(versions.map(i => () => tuileMonstre(i, "", ency.races[ency.monstres[i].r])), 12)));
  if (x.succesMonstre[id]) out.push(blocEncy("Compte pour ces succès", listeLiensSucces(x.succesMonstre[id])));
  if (out.length === 1) out.push(el("p", "vide", "Les données du jeu ne donnent pas d'autre information sur ce monstre."));
  return out;
}
function ficheObjetEncy(id) {
  const o = encyObjet(id), x = encyRenvois(), r = bibliothequeRecettes.recettes[id], e = o.equip, p = e && e.s && bibliothequeEquip.panos[e.s];
  const actions = [boutonCopie(o.nom, "bouton-petit")];
  if (r) actions.push(boutonAction("+ Atelier", "Ajouté ✓", "Ajouter à la liste de l'Atelier", () => metiersAjouter(Number(id), 1)));
  if (e) actions.push(boutonAction("+ Stuff", "Équipé ✓", "Équiper dans « " + stuffActif().nom + " » (page Mes équipements)", () => equiper(stuffActif(), Number(id))));
  const out = [enteteEncy(iconeOb(o.img, "grande"), o.nom, [o.type, o.niv ? "niveau " + o.niv : ""].filter(Boolean).join(" · "), actions)];
  if (o.desc) out.push(el("p", "ency-desc", o.desc));
  const loterie = blocLoterie(id);
  if (loterie) out.push(loterie);
  if (e) {
    const b = blocEncy("Effets", e.e.length || e.a ? eqListeEffets(e.e, e.a) : el("p", "note", "Aucun effet."));
    if (e.c) { const s = stuffActif(); b.appendChild(el("p", "note", "Condition : " + eqEvaluer(eqAnalyserCritere(e.c), s, eqTotaux(s), Equipement.bonusPanoplie(bibliothequeEquip, s.objets)).texte)); }
    out.push(b);
    if (p) out.push(blocEncy("Panoplie", boutonEncy(p.n + " · niv. " + p.l, () => ouvrirFicheEncy("panoplies", e.s), "pastille-zone pastille-lien", "Ouvrir la fiche de la panoplie")));
  }
  if (r) out.push(blocEncy("Recette" + (r.job ? " · " + r.job + " niv. " + r.niv : ""), grilleEncy(r.ing.map(([i, q]) => () => tuileObjet(i, "× " + q)), 20)));
  const farm = blocFarm(id);
  if (farm) out.push(farm);
  const butin = (x.butin[id] || []).slice().sort((a, b) => b[2] - a[2]);
  if (butin.length) out.push(blocEncy("Obtenu sur " + pluriel(butin.length, "monstre"), grilleEncy(butin.map(([m, a, b, c]) => () => tuileMonstre(m, texteTaux(b, b, c), "taux de drop " + texteTaux(a, b, c))), 24)));
  const sert = (x.sert[id] || []).slice().sort((a, b) => bibliothequeRecettes.recettes[a[0]].niv - bibliothequeRecettes.recettes[b[0]].niv);
  if (sert.length) out.push(blocEncy("Sert à fabriquer " + pluriel(sert.length, "objet"), grilleEncy(sert.map(([i, q]) => () => tuileObjet(i, "× " + q, "il en faut " + q)), 24)));
  if (x.donne[id]) out.push(blocEncy("Récompense de succès", listeLiensSucces(x.donne[id])));
  if (ency && !r && !butin.length && !x.donne[id] && !loterie) out.push(el("p", "note", "Ni recette, ni butin, ni récompense de succès connus : l'objet vient d'une autre source (quête, récolte, marchand, événement…)."));
  return out;
}
/* pièces qu'un même personnage peut porter ensemble : deux anneaux, une seule arme, etc. */
const encyPlaces = cat => EQ_EMPLACEMENTS.filter(e => e.cat === cat).length || 1;
/* statistiques d'une partie de la panoplie : { carac: { bas, haut, bonus } }, pièces (du plus petit au plus grand jet) et bonus de panoplie compris */
function encyTotalPanoplie(id, pieces, n = pieces.length) {
  const eq = bibliothequeEquip.objets, bonus = n >= 2 ? bibliothequeEquip.panos[id].b[n - 1] || [] : [], bas = {}, haut = {}, pano = {}, t = {};
  pieces.forEach(i => { eqAjouterEffets(bas, eq[i].e, "min"); eqAjouterEffets(haut, eq[i].e, "max"); });
  eqAjouterEffets(pano, bonus, "max");
  Object.keys({ ...haut, ...pano }).forEach(c => { const b = pano[c] || 0, x = (bas[c] || 0) + b, y = (haut[c] || 0) + b; if (x || y || b) t[c] = { bas: Math.min(x, y), haut: Math.max(x, y), bonus: b }; });
  return t;
}
/* hors de l'onglet Équipement, « Neutre » ou « Critiques » ne dit pas s'il s'agit de dommages ou de résistances */
function encyNomStat(c) {
  for (const [g, nom] of [["dommages", "Dommages"], ["resistances", "Résistance"]]) { const x = EQ_GROUPES[g].find(l => l[0] === c); if (x) return (x[1].startsWith("% ") ? "% " : "") + nom + " " + x[1].replace("% ", "").toLowerCase(); }
  return eqNomCarac(c);
}
/* totaux en petites cases, en trois groupes : principales (caractéristiques, PA, PM, portée), secondaires, résistances ; puis l'ordre de l'onglet Équipement */
function encyListeTotaux(t) {
  const premiers = [11, 12, 10, 15, 13, 14, 25, 1, 23, 19], suite = [...EQ_DEJA_AFFICHEES], signe = v => (v > 0 ? "+" : "") + nbEncy(v), zone = el("div", ""), resis = new Set(EQ_GROUPES.resistances.map(l => l[0]));
  const groupes = { Principales: el("ul", "ency-pano-stats"), Secondaires: el("ul", "ency-pano-stats"), "Résistances": el("ul", "ency-pano-stats") };
  const ordre = c => premiers.includes(c) ? premiers.indexOf(c) - 100 : suite.includes(c) ? suite.indexOf(c) : 999;
  Object.keys(t).map(Number).sort((a, b) => ordre(a) - ordre(b)).forEach(c => {
    const x = t[c], li = el("li", x.haut < 0 ? "negatif" : "");
    li.append(icoCarac(c), el("strong", "", x.bas === x.haut ? signe(x.haut) : signe(x.bas) + " à " + nbEncy(x.haut)), el("span", "", encyNomStat(c)));
    if (x.bonus) { li.classList.add("de-pano"); li.title = "Dont " + signe(x.bonus) + " de panoplie"; }
    groupes[premiers.includes(c) ? "Principales" : resis.has(c) ? "Résistances" : "Secondaires"].append(li);
  });
  Object.entries(groupes).forEach(([nom, ul]) => { if (ul.children.length) zone.append(el("h4", "ency-pano-groupe", nom), ul); });
  return zone;
}
/* bonus de la panoplie et statistiques des pièces à gauche, pièces portées à droite : les deux se suivent (choisir des pièces montre leur bonus, choisir un nombre met autant de pièces) */
function blocBonusPanoplie(id, pieces) {
  const eq = bibliothequeEquip.objets, bonus = bibliothequeEquip.panos[id].b, paliers = bonus.map((l, i) => [i + 1, l]).filter(([n, l]) => n >= 2 && l.length);
  const zone = el("div", ""), choix = el("div", "choix choix-filtre ency-paliers"), pose = el("div", "ency-pano-pieces"), titre = el("h3", ""), raccourcis = el("div", "ency-pano-actions"), duo = el("div", "ency-pano-duo");
  let mis = [];
  const cat = i => eqCategorie(eq[i]), libre = i => !mis.includes(i) && mis.filter(x => cat(x) === cat(i)).length < encyPlaces(cat(i));
  const completer = n => { pieces.forEach(i => { if (mis.length < n && libre(i)) mis.push(i); }); };
  const montrer = (n = mis.length) => {
    zone.replaceChildren(n ? encyListeTotaux(encyTotalPanoplie(id, mis, n)) : el("p", "note", "Choisis des pièces pour voir leur total."));
    choix.querySelectorAll("button").forEach(x => x.classList.toggle("actif", Number(x.dataset.n) === n));
    pose.querySelectorAll("button").forEach(x => { const oui = mis.includes(x.dataset.id); x.classList.toggle("actif", oui); x.setAttribute("aria-pressed", String(oui)); });
    titre.textContent = "Pièces portées : " + mis.length;
  };
  paliers.forEach(([n]) => { const b = boutonEncy(n + " pièces", () => { mis = mis.slice(0, n); completer(n); montrer(n); }, ""); b.dataset.n = n; choix.append(b); });
  pieces.forEach(i => {
    const b = boutonEncy("", () => {
      if (mis.includes(i)) mis = mis.filter(x => x !== i);
      else { if (!libre(i)) { const prise = mis.find(x => cat(x) === cat(i)); mis = mis.filter(x => x !== prise); } mis.push(i); }
      montrer();
    }, "ency-pano-piece", eq[i].n + " : mettre ou retirer");
    b.dataset.id = i; b.append(iconeOb(eq[i].img), el("span", "", eq[i].n)); pose.append(b);
  });
  raccourcis.append(boutonEncy("Toutes les pièces", () => { completer(99); montrer(); }, "bouton-petit"), boutonEncy("Aucune", () => { mis = []; montrer(); }, "bouton-petit"));
  completer(99); montrer();
  const gauche = blocEncy("Bonus de panoplie", choix, zone), droite = el("section", "ency-bloc"); droite.append(titre, pose, raccourcis);
  duo.append(gauche, droite); return duo;
}
function fichePanoplieEncy(id) {
  const eq = bibliothequeEquip.objets, p = bibliothequeEquip.panos[id], pieces = (encyRenvois().pieces[id] || []).slice().sort((a, b) => eq[a].l - eq[b].l);
  const out = [enteteEncy(iconeOb(pieces.length ? eq[pieces[0]].img : "", "grande"), p.n, "Niveau " + p.l + " · " + pluriel(pieces.length, "pièce"),
    pieces.some(i => bibliothequeRecettes.recettes[i]) && bibliothequeRecettes.panoplies[id] ? [boutonAction("+ Atelier", "Ajoutée ✓", "Ajouter toutes les pièces fabricables à la liste de l'Atelier", () => metiersAjouterPanoplie(Number(id)))] : [])];
  out.push(blocEncy("Pièces", grilleEncy(pieces.map(i => () => tuileObjet(i, "niv. " + eq[i].l)), 20)));
  if (pieces.length) out.push(blocBonusPanoplie(id, pieces.map(String)));
  return out;
}
function ficheSuccesEncy(id) {
  const x = encyRenvois(), s = x.succes.get(id), fait = succesFait(s);
  if (s.monstre) {
    const f = construireFicheMonstreSucces(s.monstre), liste = f[f.length - 1], li = liste.children;
    if (monstresSontSucces(s.monstre)) {                     // ce succès en demande d'autres, pas des monstres
      const b = f[0].querySelector(".ency-actions");
      b.lastElementChild.remove(); b.append(...boutonsGlobal(id));
      return [f[0], ...blocsLies(id)];
    }
    f.push(...blocsLies(id));
    if (ency) s.monstre.monstres.forEach((m, i) => { if (ency.monstres[m.id] && li[i]) li[i].appendChild(boutonEncy("Fiche", () => ouvrirFicheEncy("bestiaire", m.id), "bouton-petit", "Ouvrir la fiche du monstre")); });
    liste.classList.add("avec-fiches");
    return f;
  }
  const auto = !!(s.quete || s.avis || niveauDemande(s) || niveauAtteint(s));
  const out = [enteteEncy(iconeSucces(s, "grande"), s.nom, [s.groupe === s.sous ? s.sous : s.groupe + " › " + s.sous, s.niv ? "niveau " + s.niv : "", s.points ? pluriel(s.points, "point") : ""].filter(Boolean).join(" · "),
    auto ? [el("span", "badge " + (fait ? "termine" : ""), fait ? "Validé" : "À faire"), ...(s.quete ? [boutonFaire("quete:" + s.id)].filter(Boolean) : [])] : [...(s.donjons && !succesFacultatif(s) ? [boutonFaire("donjon:" + s.donjons[0][0].id)].filter(Boolean) : []), ...(entraineDe(s.id).length ? boutonsGlobal(s.id) : [boutonEncy(fait || succesCoche(s) ? "Annuler la validation" : "Valider le succès", () => basculerSucces(s), fait || succesCoche(s) ? "bouton-petit" : "bouton")])])];
  if (s.desc) out.push(el("p", "ency-desc", s.desc));
  if (!fait && succesCoche(s)) out.push(el("p", "note monstre-attente", "Coché : sera validé au niveau " + niveauRequis(s.donjons[0][1]) + "."));
  if (s.donjons) {
    const z = el("div", "ency-zones");
    s.donjons.forEach(([d]) => z.appendChild(boutonEncy("🏰 " + d.nom, () => ouvrirFicheEncy("donjons", d.id), "pastille-zone pastille-lien", "Ouvrir la fiche du donjon")));
    out.push(blocEncy("Donjon", z));
  }
  const rec = blocRecompensesSucces({ recompenses: s.rec });
  if (rec) out.push(rec);
  const suivi = s.quete || s.avis, qs = suivi ? quetesDuSucces(suivi) : [];
  if (qs.length) {
    const f = quetesFaites(), ul = el("ul", "liste-succes");
    qs.forEach(q => ul.appendChild(ligneQuete(q, qs, suivi)));
    if (s.quete && qs.length > 1) ul.appendChild(boutonEncy(fait ? "Tout décocher" : "Tout cocher", () => {
      const faites = quetesFaites();
      qs.forEach(q => { if (fait) delete faites[q.id]; else faites[q.id] = true; });
      sauverMaintenant(); afficherQuetes(); afficherEncyVisible(); afficherConseiller(); synchroSolution();
    }, "bouton-petit"));
    out.push(blocEncy("Quêtes (" + qs.filter(q => f[q.id]).length + " sur " + qs.length + ")", ul));
  }
  const enfants = s.avis ? (s.avis.enfants || []).filter(i => x.succes.has(i)) : [];
  if (enfants.length) out.push(blocEncy("Succès à obtenir", listeLiensSucces(enfants)));
  out.push(...blocsLies(id));
  return out;
}

/* ── Pages : une liste filtrable à gauche, une fiche à droite ── */
const optionsTriees = m => [...m].sort((a, b) => String(a[1]).localeCompare(String(b[1]), "fr"));
const ENCY_PAGES = {
  bestiaire: {
    chercher: "Rechercher un monstre", mot: "monstre", pret: () => !!ency,
    filtres: [
      { cle: "rang", titre: "Filtrer par rang", options: () => [["", "Tous les monstres"], ["2", "Boss"], ["1", "Mini-boss"], ["0", "Monstres ordinaires"], ["tout", "Avec invocations et monstres de quête"]] },
      { cle: "aire", titre: "Filtrer par région", options: () => [["", "Toutes les régions"], ...optionsTriees(Object.entries(ency.aires).filter(a => a[1]))] },
      { cle: "famille", titre: "Filtrer par famille", options: () => [["", "Toutes les familles"], ...optionsTriees(Object.entries(ency.races).filter(a => a[1]))] }],
    // sans zone ni butin : invocations, monstres de quête ou d'anciennes versions, montrés seulement à la demande
    lister: f => Object.entries(ency.monstres).filter(([, m]) => (f.rang === "tout" || ((m.z.length || m.d.length) && (!f.rang || m.b === Number(f.rang)))) && (!f.famille || m.r === Number(f.famille)) && (!f.aire || m.z.some(z => ency.zones[z] && ency.zones[z][2] === Number(f.aire))))
      .filter(f.rang === "tout" ? () => true : encySansDoublon())
      .map(([id, m]) => { const n = niveauxMonstre(m); return { id: Number(id), fin: encyAPart(m), nom: m.n, niv: n[0], max: n[1], sous: [texteNiveaux(n), ency.races[m.r]].filter(Boolean).join(" · "), badge: m.b === 2 ? ["Boss", "duo"] : m.b === 1 ? ["Mini-boss", ""] : null }; }),
    icone: l => iconeBestiaire(l.id), fiche: ficheMonstreEncy
  },
  equipements: {
    chercher: "Rechercher un équipement", mot: "équipement", equip: true, pret: () => !!bibliothequeEquip,
    filtres: [{ cle: "cat", titre: "Filtrer par emplacement", options: () => [["", "Tous les emplacements"], ...Object.entries(EQ_CATEGORIES).map(([k, c]) => [k, c.nom])] },
      { cle: "source", titre: "Filtrer par origine", options: () => [["", "Toutes les origines"], ["craft", "Fabricable"], ["pano", "Dans une panoplie"], ...(ency ? [["drop", "Laissé par un monstre"]] : [])] },
      { cle: "c1", titre: "Filtrer par caractéristique", options: () => [["", "Toutes les caractéristiques"], ...encyCaracs()] },
      { cle: "c2", titre: "Filtrer par une deuxième caractéristique", options: () => [["", "… et une deuxième"], ...encyCaracs()] }],
    lister: f => Object.entries(bibliothequeEquip.objets).filter(([id, o]) => (!f.c1 || encyValeurCarac(o, f.c1) > 0) && (!f.c2 || encyValeurCarac(o, f.c2) > 0) && (!f.cat || EQ_CATEGORIES[f.cat].types.includes(o.t)) && (!f.source || (f.source === "craft" ? bibliothequeRecettes.recettes[id] : f.source === "pano" ? o.s : encyRenvois().butin[id])))
      .map(([id, o]) => ({ id: Number(id), nom: o.n, niv: o.l, max: o.l, img: o.img, valeur: encyValeurCarac(o, f.c1 || f.c2), sous: [(EQ_CATEGORIES[eqCategorie(o)] || {}).nom + " · niv. " + o.l, ...[f.c1, f.c2].filter((c, i, l) => c && l.indexOf(c) === i).map(c => "+" + encyValeurCarac(o, c) + " " + encyNomCarac(c))].join(" · ") })),
    icone: l => iconeOb(l.img), fiche: ficheObjetEncy
  },
  panoplies: {
    chercher: "Rechercher une panoplie ou une pièce", mot: "panoplie", equip: true, pret: () => !!bibliothequeEquip, filtres: [],
    lister: () => Object.entries(bibliothequeEquip.panos).map(([id, p]) => ({ id, p, pieces: encyRenvois().pieces[id] || [] })).filter(x => x.p.n && x.pieces.length)
      .map(({ id, p, pieces }) => ({ id: Number(id), nom: p.n, cherche: pieces.map(i => bibliothequeEquip.objets[i].n).join(" "), niv: p.l, max: p.l, img: bibliothequeEquip.objets[pieces[0]].img, sous: "niv. " + p.l + " · " + pluriel(pieces.length, "pièce") })),
    icone: l => iconeOb(l.img), fiche: fichePanoplieEncy
  },
  objets: {
    chercher: "Rechercher une ressource, un consommable…", mot: "objet", pret: () => !!ency,
    filtres: [{ cle: "sup", titre: "Filtrer par catégorie", options: () => [["", "Toutes les catégories"], ["loterie", "🎁 Objet loterie"], ...[...new Set(encyTypesObjets().map(t => t[2]))].filter(Boolean).sort((a, b) => a.localeCompare(b, "fr")).map(s => [s, s])] },
      { cle: "type", titre: "Filtrer par type", options: f => [["", "Tous les types"], ...optionsTriees(encyTypesObjets().filter(t => !f.sup || (f.sup === "loterie" ? Number(t[0]) === Loterie.TYPE : t[2] === f.sup)).map(t => [t[0], t[1]]))] }],
    lister: f => Object.entries(ency.objets).filter(([id, o]) => !estEquipement(id) && !encyTechnique(o) && (!f.type || o[1] === Number(f.type)) && (!f.sup || (f.sup === "loterie" ? estLoterie(o) : (ency.types[o[1]] || [])[1] === f.sup)))
      .map(([id, o]) => ({ id: Number(id), nom: o[0], niv: o[2], max: o[2], img: iconeItem(o[3]), ...(estLoterie(o) && LOTERIE[id] ? { badge: ["Relevé", "termine"], valeur: f.sup === "loterie" ? 1 : 0 } : {}), sous: [(ency.types[o[1]] || [])[0], o[2] ? "niv. " + o[2] : ""].filter(Boolean).join(" · ") })),
    icone: l => iconeOb(l.img), fiche: ficheObjetEncy
  },
  succes: {
    chercher: "Rechercher un succès, une quête ou un monstre", mot: "succès", pret: () => encyRenvois().succes.size > 0, progression: true, arbre: true,
    filtres: [{ cle: "rec", titre: "Filtrer par récompense", options: () => [["", "Toutes les récompenses"], ["ornements", "Donne un ornement"], ["titres", "Donne un titre"], ["objets", "Donne un objet"]] },
      { cle: "etat", titre: "Filtrer par avancement", options: () => [["", "Faits et à faire"], ["afaire", "À faire"], ["fait", "Validés"]] }],
    // rangés comme dans le jeu ; une recherche porte sur toutes les catégories
    lister: (f, texte) => [...encyRenvois().succes.values()].filter(s => (texte || !f.groupe || (s.groupe === f.groupe && (!f.cat || s.cat === f.cat))) && (!f.rec || (s.rec && (s.rec[f.rec] || []).length)))
      .map(s => ({ s, fait: succesFait(s) })).filter(x => !f.etat || x.fait === (f.etat === "fait"))
      .map(({ s, fait }) => ({ id: s.id, nom: s.nom, cherche: s.monstre ? s.monstre.monstres.map(m => m.nom).join(" ") : (s.quete || s.avis) ? (s.quete || s.avis).quetes.map(q => q.nom).join(" ") : "", niv: s.niv, max: s.niv, s, fait, rangee: [s.tri[0], s.tri[1], s.ordre || 0], tete: f.cat ? "" : f.groupe && !texte ? (s.sous === s.groupe ? "" : s.sous) : s.groupe === s.sous ? s.sous : s.groupe + " › " + s.sous, sous: [texte ? s.sous : "", s.niv ? "niv. " + s.niv : "", s.points ? s.points + (s.points > 1 ? " pts" : " pt") : ""].filter(Boolean).join(" · "), badge: fait ? ["Validé", "termine"] : succesFacultatif(s) ? ["Facultatif", ""] : null })),
    icone: l => iconeSucces(l.s, "petite"), fiche: ficheSuccesEncy
  }
};
/* succès de compagnons : facultatifs, ils n'entrent dans un total qu'une fois validés (100 % reste possible sans eux) */
const succesFacultatif = s => /^compagnons$/i.test(s.groupe);
const succesComptes = () => { const l = [...encyRenvois().succes.values()].map(s => ({ s, fait: succesFait(s) })).filter(x => x.fait || !succesFacultatif(x.s)); return { tous: l.map(x => x.s), faits: l.filter(x => x.fait).map(x => x.s) }; };
function encyTypesObjets() {                 // types ayant au moins un objet hors équipement
  const vus = new Set(Object.entries(ency.objets).filter(([id]) => !estEquipement(id)).map(([, o]) => o[1]));
  return Object.entries(ency.types).filter(([id, t]) => t[0] && vus.has(Number(id))).map(([id, t]) => [id, t[0], t[1]]);
}
function encyGroupesSucces() {
  const g = new Map(), compter = (o, f) => { o.total++; if (f) o.faits++; };
  encyRenvois().succes.forEach(s => {
    const f = succesFait(s);
    if (!g.has(s.groupe)) g.set(s.groupe, { nom: s.groupe, tri: s.tri[0], total: 0, faits: 0, sous: new Map() });
    const x = g.get(s.groupe);
    compter(x, f);
    if (!x.sous.has(s.cat)) x.sous.set(s.cat, { cat: s.cat, nom: s.sous, tri: s.tri[1], total: 0, faits: 0 });
    compter(x.sous.get(s.cat), f);
  });
  return [...g.values()].sort((a, b) => a.tri - b.tri || a.nom.localeCompare(b.nom, "fr")).map(x => ({ ...x, sous: [...x.sous.values()].sort((a, b) => a.tri - b.tri) }));
}
/* Menu des succès : catégories et sous-catégories du jeu, dans le même ordre, avec l'avancement */
/* arrondi vers le bas : 100 % seulement quand tout est fait, « < 1 % » dès le premier succès */
const pourcentSucces = (faits, total) => !total ? "" : faits && faits * 100 < total ? "< 1 %" : Math.floor(faits * 100 / total) + " %";
function remplirArbreSucces() {
  const e = pageEncy("succes"), d = e.dom, y = d.arbre.scrollTop, cherche = !!e.texte.trim();
  const choisir = (groupe, cat) => { e.f.groupe = groupe; e.f.cat = cat; e.texte = d.champ.value = ""; e.limite = ENCY_PAR_PAGE; remplirArbreSucces(); remplirListeEncy("succes"); d.liste.scrollTop = 0; };
  const ligne = (x, classe, actif, f) => {
    const b = boutonEncy("", f, classe + (actif ? " actif" : "")), n = el("span", "arbre-compte" + (x.total && x.faits === x.total ? " complet" : ""), x.total && !x.sansCompte ? x.faits + " / " + x.total : "");
    if (actif) b.setAttribute("aria-current", "true");
    b.append(el("span", "arbre-nom", x.nom), n, el("span", "arbre-pct" + (x.total && x.faits === x.total ? " complet" : ""), pourcentSucces(x.faits, x.total)));
    return b;
  };
  const groupes = encyGroupesSucces(), somme = k => groupes.reduce((n, g) => n + (succesFacultatif({ groupe: g.nom }) ? g.faits : g[k]), 0);
  const out = [ligne({ nom: "Tous les succès", total: somme("total"), faits: somme("faits"), sansCompte: true }, "arbre-cat", !cherche && !e.f.groupe, () => choisir("", ""))];
  groupes.forEach(g => {
    const seul = g.sous.length === 1 && g.sous[0].nom === g.nom, ouvert = !seul && e.ouvert === g.nom;
    const b = ligne(g, "arbre-cat", !cherche && e.f.groupe === g.nom && !e.f.cat, () => { e.ouvert = ouvert && !e.f.cat ? "" : g.nom; choisir(g.nom, ""); });
    b.append(el("span", "arbre-fleche", seul ? "" : ouvert ? "▾" : "▸"));
    if (!seul) b.setAttribute("aria-expanded", String(ouvert));
    out.push(b);
    if (ouvert) g.sous.forEach(s => out.push(ligne(s, "arbre-sous", !cherche && e.f.cat === s.cat, () => choisir(g.nom, s.cat))));
  });
  d.arbre.replaceChildren(...out);
  d.arbre.scrollTop = y;
}
function suivreArbreSucces(id) {                // le menu se place sur la catégorie du succès ouvert par un lien
  const s = encyRenvois().succes.get(id), e = pageEncy("succes");
  if (!s) return;
  e.ouvert = e.f.groupe = s.groupe; e.f.cat = s.groupe === s.sous ? "" : s.cat; e.texte = ""; e.limite = 2000;
  if (e.dom) e.dom.champ.value = "";
}

function pageEncy(id) { return encyPages[id] || (encyPages[id] = { choix: 0, limite: ENCY_PAR_PAGE, f: {}, texte: "", min: "", max: "", dom: null }); }
function construirePageEncy(id) {
  const c = ENCY_PAGES[id], e = pageEncy(id), section = document.getElementById(id), d = {};
  const relister = () => { e.limite = ENCY_PAR_PAGE; if (c.arbre) remplirArbreSucces(); remplirListeEncy(id); d.liste.scrollTop = 0; };
  const gauche = el("article", "carte ency-liste"), barre = el("div", "barre-recherche"), loupe = el("span", "loupe", "🔍");
  loupe.setAttribute("aria-hidden", "true");
  d.champ = el("input"); d.champ.type = "search"; d.champ.placeholder = c.chercher; d.champ.setAttribute("aria-label", c.chercher); d.champ.autocomplete = "off"; d.champ.value = e.texte;
  d.champ.addEventListener("input", () => { e.texte = d.champ.value; relister(); });
  d.vider = boutonEncy("✕", () => { d.champ.value = e.texte = ""; d.champ.focus(); relister(); }, "effacer");
  d.vider.setAttribute("aria-label", "Effacer la recherche");
  barre.append(loupe, d.champ, d.vider);
  const filtres = el("div", "ency-filtres");
  d.selects = c.filtres.map(x => {
    const s = el("select"); s.title = x.titre; s.setAttribute("aria-label", x.titre);
    s.addEventListener("change", () => { e.f[x.cle] = s.value; remplirFiltresEncy(id); relister(); });
    filtres.appendChild(s);
    return s;
  });
  const niveaux = el("div", "ency-niveaux");
  [["min", "Niv. min"], ["max", "Niv. max"]].forEach(([k, t]) => {
    const i = el("input"); i.type = "number"; i.min = 0; i.placeholder = t; i.title = t; i.setAttribute("aria-label", t); i.value = e[k];
    i.addEventListener("input", () => { e[k] = i.value; relister(); });
    niveaux.appendChild(i);
  });
  if (!c.sansNiveau) filtres.appendChild(niveaux);
  if (c.arbre) { d.arbre = el("nav", "carte ency-arbre"); d.arbre.setAttribute("aria-label", "Catégories de succès"); }
  d.compte = el("p", "ency-compte"); d.liste = el("ul", "liste-donjons"); d.pied = el("div", "ency-pied");
  gauche.append(barre, filtres, d.compte, d.liste, d.pied);
  d.fiche = el("article", "carte ency-fiche");
  const deux = el("div", "deux-colonnes" + (c.arbre ? " trois-colonnes" : "")); deux.append(...(c.arbre ? [d.arbre] : []), gauche, d.fiche);
  section.replaceChildren();
  if (c.progression) {
    const p = el("article", "carte large ency-progression"), j = el("div", "jauge");
    d.barre = el("span"); j.appendChild(d.barre); d.valeur = el("p", "valeur");
    p.append(j, d.valeur); section.appendChild(p);
  }
  section.appendChild(deux);
  e.dom = d;
}
function remplirFiltresEncy(id) {
  const e = pageEncy(id);
  ENCY_PAGES[id].filtres.forEach((x, i) => {
    const s = e.dom.selects[i], o = x.options(e.f);
    if (!o.some(([v]) => String(v) === (e.f[x.cle] || ""))) e.f[x.cle] = "";
    s.replaceChildren(...o.map(([v, t]) => new Option(t, v)));
    s.value = e.f[x.cle] || "";
  });
}
function remplirListeEncy(id) {
  const c = ENCY_PAGES[id], e = pageEncy(id), d = e.dom, t = norm(e.texte).trim(), mots = t.split(/\s+/).filter(Boolean);
  const min = Number(e.min) || 0, max = Number(e.max) || 0;
  const rang = l => { const n = norm(l.nom); return n === t ? 0 : n.startsWith(t) ? 1 : 2; };
  const trouve = x => { if (!mots.length) return true; const s = norm(x.nom + " " + (x.cherche || "")); return mots.every(m => s.includes(m)); };
  const l = c.lister(e.f, t).filter(x => (!min || x.max >= min) && (!max || x.niv <= max) && trouve(x));
  if (t) l.forEach(x => { x.rang = rang(x); });
  const rangee = (a, b) => { for (let i = 0; i < a.rangee.length; i++) if (a.rangee[i] !== b.rangee[i]) return a.rangee[i] - b.rangee[i]; return 0; };
  l.sort((a, b) => (t ? a.rang - b.rang : 0) || (a.fin ? 1 : 0) - (b.fin ? 1 : 0) || (!t && a.rangee ? rangee(a, b) : 0) || (b.valeur || 0) - (a.valeur || 0) || (a.niv || 9999) - (b.niv || 9999) || a.nom.localeCompare(b.nom, "fr"));      // sans niveau : à la fin
  d.vider.hidden = !e.texte;
  d.compte.textContent = c.mot === "succès" ? nbEncy(l.length) + " succès · " + pluriel(l.filter(x => x.fait).length, "validé") : pluriel(l.length, c.mot);
  const y = d.liste.scrollTop;
  let tete = "";
  d.liste.replaceChildren(...l.slice(0, e.limite).flatMap(x => {
    const titre = !t && x.tete && x.tete !== tete ? [el("li", "ency-tete", tete = x.tete)] : [];
    const li = el("li", ""), n = el("span", "nom-region", x.nom);
    const b = boutonEncy("", () => {
      encyHistorique = []; e.choix = x.id;
      d.liste.querySelectorAll(".actif").forEach(a => a.classList.remove("actif")); b.classList.add("actif");
      remplirFicheEncy(id);
    }, "ligne-donjon" + (x.id === e.choix ? " actif" : ""));
    if (x.sous) n.appendChild(el("span", "region-succes", x.sous));
    b.append(c.icone(x), n); if (x.badge) b.appendChild(el("span", "badge " + x.badge[1], x.badge[0]));
    li.appendChild(b);
    return [...titre, li];
  }));
  if (l.length > e.limite) { const li = el("li", "ency-suite"); li.appendChild(boutonEncy("Afficher la suite (" + nbEncy(l.length - e.limite) + ")", () => { e.limite += ENCY_PAR_PAGE; remplirListeEncy(id); })); d.liste.appendChild(li); }
  if (!l.length) d.liste.appendChild(el("li", "vide", "Rien ne correspond : essaie un autre nom ou élargis les filtres."));
  d.liste.scrollTop = y;
}
function existeEncy(id, choix) {
  return id === "bestiaire" ? !!ency.monstres[choix] : id === "panoplies" ? !!bibliothequeEquip.panos[choix] : id === "succes" ? encyRenvois().succes.has(choix) : id === "titres" || id === "defis" ? !!ency[id][choix] : !!encyObjet(choix);
}
function remplirFicheEncy(id) {
  const e = pageEncy(id), retour = boutonRetourEncy();
  e.dom.fiche.replaceChildren(...(retour ? [retour] : []), ...(e.choix && existeEncy(id, e.choix) ? [...ENCY_PAGES[id].fiche(e.choix), sgBouton(id, () => { const l = e.dom.fiche.querySelector("h2, h3"); return (l ? l.textContent.trim() : "") + " (n° " + e.choix + ")"; })] : [el("p", "vide", "Choisis une ligne de la liste pour ouvrir sa fiche.")]));
}
function ligneStatutEncy() { const s = el("p", "note ency-statut", encyStatutTexte); s.hidden = !encyStatutTexte; return s; }
function carteSansDonnees(id) {
  const c = ENCY_PAGES[id], lu = c.equip ? equipLu : encyLu, enCours = c.equip ? equipImport : encyImport, carte = el("article", "carte ency-absent");
  carte.append(el("h2", "", "Données à télécharger"), el("p", "note", enCours ? "Téléchargement en cours : tu peux continuer à utiliser Compagnon." : !lu ? "Chargement…"
    : c.equip ? "L'équipement et les panoplies se téléchargent une seule fois, en quelques secondes."
    : "Les monstres, objets et succès se téléchargent une seule fois, sans bloquer l'appli."));
  if (lu && !enCours) carte.appendChild(boutonEncy("Télécharger", c.equip ? () => { equipLancerImport(); afficherEncyVisible(); } : encyLancerImport, "bouton"));
  carte.appendChild(ligneStatutEncy());
  return carte;
}
function afficherEncy(id) {
  const section = document.getElementById(id), c = ENCY_PAGES[id], e = pageEncy(id), page = document.querySelector(".parchemin"), haut = page.scrollTop;
  if (!section || !section.classList.contains("visible")) return;
  if (!c.pret()) { e.dom = null; section.replaceChildren(carteSansDonnees(id)); return; }
  if (!e.dom) construirePageEncy(id);
  const d = e.dom;
  if (id === "succes" && !e.choix) {                       // rien de choisi : le premier succès de monstres à faire à la portée du personnage
    const n = niveauReference(), s = [...encyRenvois().succes.values()].filter(x => x.monstre && !succesFait(x) && (!n || x.niv <= n)).sort((a, b) => a.niv - b.niv)[0];
    if (s) { e.choix = s.id; if (!e.f.groupe) suivreArbreSucces(s.id); }
  }
  if (c.arbre) remplirArbreSucces();
  remplirFiltresEncy(id);
  remplirListeEncy(id);
  remplirFicheEncy(id);
  if (c.progression) {
    const { tous, faits } = succesComptes(), pts = l => l.reduce((n, s) => n + (s.points || 0), 0);
    d.barre.style.width = 100 * faits.length / tous.length + "%";
    d.valeur.textContent = nbEncy(faits.length) + " succès validés sur " + nbEncy(tous.length) + (pts(tous) ? " · " + nbEncy(pts(faits)) + " points sur " + nbEncy(pts(tous)) : "");
  }
  // d'où viennent les données, et de quoi les rafraîchir
  const src = c.equip ? bibliothequeEquip : ency, enCours = c.equip ? equipImport : encyImport;
  d.pied.replaceChildren(el("span", "note", src ? "Données du " + new Date(src.date).toLocaleDateString("fr-FR") : "Seuls les succès de donjons, de quêtes et de monstres sont déjà là."));
  if (!enCours) d.pied.appendChild(boutonEncy(src ? "Mettre à jour" : "Télécharger tous les succès", c.equip ? equipLancerImport : encyLancerImport, "bouton-petit", "Télécharger les données du jeu"));
  d.pied.appendChild(ligneStatutEncy());
  page.scrollTop = haut;
}
function afficherEncyVisible() {
  if (document.getElementById("encyclopedie").classList.contains("visible")) Object.keys(ENCY_PAGES).forEach(afficherEncy);
}
