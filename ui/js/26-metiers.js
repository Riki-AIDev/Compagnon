/* ═══ Atelier : liste de courses de craft ═══
   Tu cherches un objet à fabriquer (même principe que la recherche d'indice de la chasse au trésor : suggestions et résultats
   au fil de la frappe). Compagnon télécharge sa recette sur DofusDB UNE seule fois puis la garde sur ton ordinateur
   (data\recettes.json) : ensuite tout est instantané et fonctionne hors connexion. Il développe les ingrédients eux-mêmes
   fabricables, additionne les ressources et retire ce que tu indiques avoir. Tout est saisi à la main : rien n'est lu dans le jeu.

   etat.metiers  (ta progression) = { liste:[{id,qte}], stock:{objetId:n} }
   bibliothequeRecettes (data\recettes.json) = { recettes:{id:{nom,niv,img,job,ing:[[id,qte]]}}, objets:{id:{nom,img,niv,rec}},
                                                 catalogue:{id:{nom,niv,job}}, sansRecette:[ids], panoplies:{id:{nom,niv,items:[ids]}},
                                                 drops:{objetId:[idsMonstres]}, bestiaire:{id:{nom,boss,imgs:[urls]}}, monstres:{id:{nom,img,boss,taux:{objetId:{p,c}|null}}} } */
let metiersImport = null;                        // téléchargement en cours : { file:[[genre, charge]], genre, minuteur, apres }
let bibliothequeRecettes = { recettes: {}, objets: {}, catalogue: {}, sansRecette: [], panoplies: {}, monstres: {}, drops: {}, bestiaire: {}, typesObjets: {}, iconesObjets: {}, recoltes: {}, protecteursRace: null, protecteursSrc: "", syncVersion: "", syncDate: "" };
let metiersTexteEnLigne = "", metiersTrouves = 0, metiersTrouvesPano = 0, metiersPanoEchec = false;
const frM = o => (o && (o.fr || o.en)) || "";
const paramUrl = s => encodeURIComponent(s).replace(/[!'()*]/g, c => "%" + c.charCodeAt(0).toString(16).toUpperCase());

function metiersEtat() {
  const m = etat.metiers && typeof etat.metiers === "object" ? etat.metiers : (etat.metiers = {});
  if (!Array.isArray(m.liste)) m.liste = [];
  if (!m.stock || typeof m.stock !== "object") m.stock = {};
  return m;
}

/* ── Bibliothèque locale (fichier data\recettes.json) ── */
let minuteurBibliotheque = null;
function sauverBibliotheque() {
  clearTimeout(minuteurBibliotheque);
  minuteurBibliotheque = setTimeout(() => envoyer("recettes-ref:" + JSON.stringify(Object.assign({ version: 1, date: new Date().toISOString() }, bibliothequeRecettes))), 400);
}
function chargerBibliothequeRecettes(b) {
  const o = b && typeof b === "object" ? b : {};
  bibliothequeRecettes = { recettes: o.recettes || {}, objets: o.objets || {}, catalogue: o.catalogue || {}, sansRecette: Array.isArray(o.sansRecette) ? o.sansRecette : [], panoplies: o.panoplies && typeof o.panoplies === "object" ? o.panoplies : {}, monstres: o.monstres && typeof o.monstres === "object" ? o.monstres : {}, drops: o.drops && typeof o.drops === "object" ? o.drops : {}, bestiaire: o.bestiaire && typeof o.bestiaire === "object" ? o.bestiaire : {}, typesObjets: o.typesObjets && typeof o.typesObjets === "object" ? o.typesObjets : {}, iconesObjets: o.iconesObjets && typeof o.iconesObjets === "object" ? o.iconesObjets : {}, recoltes: o.recoltes && typeof o.recoltes === "object" ? o.recoltes : {}, protecteursRace: o.protecteursRace && typeof o.protecteursRace === "object" ? o.protecteursRace : null, protecteursSrc: typeof o.protecteursSrc === "string" ? o.protecteursSrc : "", syncVersion: typeof o.syncVersion === "string" ? o.syncVersion : "", syncDate: typeof o.syncDate === "string" ? o.syncDate : "" };
  reconstruireSousDossiers();
  const bib = bibliothequeRecettes, m = etat.metiers;
  if (m && (m.recettes || m.objets)) {             // versions 1.11.23 et 1.11.24 : les recettes étaient gardées dans la progression
    Object.assign(bib.recettes, m.recettes || {}); Object.assign(bib.objets, m.objets || {});
    delete m.recettes; delete m.objets; delete m.noms; delete m.sansRecette;
    sauver(); sauverBibliotheque();
  }
  Object.keys(bib.recettes).forEach(id => { if (!bib.catalogue[id]) bib.catalogue[id] = { nom: bib.recettes[id].nom, niv: bib.recettes[id].niv, job: bib.recettes[id].job || "" }; });
}

function statutMetiers(texte, occupe, ko) {
  const s = document.getElementById("metiers-statut");
  if (!s) return;
  s.textContent = texte || ""; s.hidden = !texte;
  s.className = "pres-etat" + (ko ? " ko" : occupe ? "" : " ok");
}

/* ── Téléchargements (mêmes échanges que les imports, sans toucher à leur état) ── */
function metiersOccupe() { return !!(metiersImport || outilsImport || importQuetesEnCours || majAutoEnCours || (typeof equipImport !== "undefined" && equipImport)); }
function metiersLancer(file, apres, force) {
  if (!force && metiersOccupe()) { statutMetiers("Un autre téléchargement est en cours : réessaie dans un instant.", false, true); return false; }
  metiersImport = { file: file.slice(), genre: "", minuteur: null, apres };
  metiersSuivant();
  return true;
}
function metiersSuivant() {
  const t = metiersImport;
  if (!t) return;
  clearTimeout(t.minuteur);
  const prochain = t.file.shift();
  if (!prochain) {
    const apres = t.apres;
    metiersImport = null;
    sauverBibliotheque(); sauver();
    if (apres) apres(); else afficherMetiers();
    return;
  }
  t.genre = prochain[0] === "crexact" ? "crecherche" : prochain[0] === "cpanoexact" ? "cpanoplies" : prochain[0];
  t.minuteur = setTimeout(() => metiersErreur("aucune réponse au bout de 45 secondes"), 45000);
  envoyer("importer:" + prochain[0] + ":" + prochain[1]);
}
function metiersErreur(message) {
  const t = metiersImport;
  if (!t) return;
  clearTimeout(t.minuteur);
  journaliser("Atelier : échec (" + t.genre + ") : " + message);
  if (t.genre === "cotypes" || t.genre === "cobjets") { metiersImport = null; echecListeObjets(message); return; }
  if (metiersSync) {                                              // synchronisation complète : les panoplies sont un plus, les recettes non
    if (t.genre === "cpanotout") { metiersSync.panoOk = false; metiersSuivant(); return; }
    if (t.genre === "cbesti") { metiersSync.bestiOk = false; metiersSuivant(); return; }
    if (t.genre === "cjobs" || t.genre === "cskills") { metiersSync.recolteOk = false; metiersSuivant(); return; }
    metiersImport = null; metiersSync = null;
    noterSyncRapport("crtout", "echec", 0, message);
    statutMetiers("Échec du téléchargement des recettes : " + message + " (les recettes déjà enregistrées sont conservées).", false, true);
    blocage("", false); afficherMetiers(); etapeMajSuivante("recettes"); return;
  }
  if (t.genre === "crecherche" && !t.repli) {                   // le motif de recherche n'est peut-être pas géré : on retente avec le nom exact
    t.repli = true; t.file.unshift(["crexact", paramUrl(metiersTexteEnLigne)]); metiersSuivant(); return;
  }
  if (t.genre === "cpanoplies") {                               // les panoplies sont un plus : leur échec ne bloque pas la recherche des objets
    if (!t.repliPano) { t.repliPano = true; t.file.unshift(["cpanoexact", paramUrl(metiersTexteEnLigne)]); }
    else metiersPanoEchec = true;
    metiersSuivant(); return;
  }
  metiersImport = null;
  statutMetiers("Échec du téléchargement : " + message, false, true);
  afficherMetiers();
}
function metiersIngererRecettes(lignes, cible) {
  const meta = it => ({ nom: frM(it.name), img: it.img || "", niv: it.level || 0, rec: !!it.hasRecipe });
  lignes.forEach(r => {
    if (!r || !r.id) return;
    const ids = r.ingredientIds || [], qtes = r.quantities || [];
    cible.recettes[r.id] = { nom: frM(r.resultName), niv: r.resultLevel || 0, img: (r.result && r.result.img) || "", job: frM(r.job && r.job.name), ing: ids.map((i, k) => [i, qtes[k] || 1]) };
    const rx = v => typeof v === "number" && isFinite(v) && v > 0 ? v : 0;
    const cx = r.result ? (rx(r.result.craftXpRatio) || rx(r.result.type && r.result.type.craftXpRatio)) : 0;
    if (r.result && typeof r.result.craftConditionalCriterion === "string" && r.result.craftConditionalCriterion.trim()) cible.recettes[r.id].cd = 1;   // recette « conditionnée » (objet de quête…) : donne très peu d'expérience
    if (cx) cible.recettes[r.id].cx = cx;
    else if (r.result && r.result.craftXpRatio === 0) cible.recettes[r.id].cx = 0;      // ratio explicitement nul : la recette ne donne aucune expérience     // coefficient d'expérience de craft (utilisé par le calculateur de montée de métier)
    cible.catalogue[r.id] = { nom: cible.recettes[r.id].nom, niv: cible.recettes[r.id].niv, job: cible.recettes[r.id].job };
    if (r.result) cible.objets[r.id] = meta(r.result);
    (r.ingredients || []).forEach(it => { if (it && it.id) cible.objets[it.id] = meta(it); });
  });
}
/* panoplies : `filtre` (nom normalisé) ne garde que celles dont le nom correspond ; vide = toutes. Les pièces arrivent en identifiants ou en objets complets. */
function metiersIngererPanoplies(lignes, cible, filtre) {
  let n = 0;
  lignes.forEach(x => {
    const nom = frM(x && x.name);
    if (x && x.id && Array.isArray(x.items) && (!filtre || norm(nom).includes(filtre))) {
      cible.panoplies[x.id] = { nom, niv: x.level || 0, items: x.items.map(i => i && typeof i === "object" ? Number(i.id) : Number(i)).filter(i => Number.isInteger(i) && i > 0) };
      n++;
    }
  });
  return n;
}

/* ── Synchronisation complète des recettes (comme les autres données du jeu) ──
   Toutes les recettes et panoplies sont téléchargées, puis enregistrées dans data\recettes.json ; la recherche et les listes fonctionnent ensuite hors connexion.
   Elle se lance seule au démarrage quand la version de Compagnon a changé, et à la demande depuis l'Atelier. En cas d'échec, les recettes déjà enregistrées sont conservées. */
let metiersSync = null;
function recettesPerimees() { const b = bibliothequeRecettes; return !b.syncVersion || !donneesAJour(b.syncVersion); }
function metiersProgressionSync(msg, debut, fin, texte) {
  const pg = msg.page, f = pg && pg.total ? Math.min(1, ((pg.skip || 0) + ((pg.data || []).length)) / pg.total) : 0.5;
  fractionBlocage = Math.max(fractionBlocage, debut + (fin - debut) * f);
  blocage(texte, true);
  statutMetiers(texte, true);
}
function noterSyncRapport(genre, etatSync, n, erreur) {
  try {
    const r = rapportImport();
    r[genre] = { n: n || 0, etat: etatSync, date: new Date().toISOString() };
    if (erreur) r[genre].erreur = String(erreur).slice(0, 200);
    rafraichirVerification();
  } catch (_) { /* le suivi ne doit jamais gêner la synchronisation */ }
}
function lancerSyncRecettes() {
  if (metiersImport || (!majAutoEnCours && (outilsImport || importQuetesEnCours))) { setTimeout(lancerSyncRecettes, 1500); return; }    // un autre téléchargement est en cours : on attend sa fin
  if (majAutoEnCours) phaseMaj = "recettes";
  metiersSync = { recettes: {}, objets: {}, catalogue: {}, panoplies: {}, bestiaire: {}, jobs: {}, skills: [], nbR: 0, panoOk: true, bestiOk: true, recolteOk: true };
  fractionBlocage = 0;
  ["crtout", "cpanotout", "cbesti"].forEach(g => noterSyncRapport(g, "cours", 0));
  journaliser("Atelier : synchronisation complète des recettes (version " + VERSION + ")");
  blocage("Téléchargement des recettes…", true);
  statutMetiers("Téléchargement des recettes…", true);
  metiersLancer([["crtout", "1"], ["cpanotout", "1"], ["cbesti", "1"], ["cjobs", "1"], ["cskills", "1"]], finSyncRecettes, true);
}
function finSyncRecettes() {
  const s = metiersSync, bib = bibliothequeRecettes;
  metiersSync = null;
  if (!s || !Object.keys(s.recettes).length) {
    noterSyncRapport("crtout", "echec", 0, "aucune recette reçue");
    statutMetiers("Aucune recette reçue : les recettes déjà enregistrées sont conservées.", false, true);
    blocage("", false); afficherMetiers(); etapeMajSuivante("recettes"); return;
  }
  const gardees = {};                                     // recettes de la liste en cours absentes de la synchro : on les garde plutôt que de casser la liste
  const pile = metiersEtat().liste.map(c => c.id), vus = new Set();
  while (pile.length) {
    const id = pile.pop();
    if (vus.has(id)) continue;
    vus.add(id);
    const r = s.recettes[id] || bib.recettes[id];
    if (r && !s.recettes[id]) { gardees[id] = r; s.catalogue[id] = bib.catalogue[id] || { nom: r.nom, niv: r.niv, job: r.job || "" }; }
    if (r) r.ing.forEach(([i]) => pile.push(i));
  }
  bib.recettes = Object.assign({}, s.recettes, gardees);
  bib.objets = Object.assign({}, bib.objets, s.objets);
  bib.catalogue = s.catalogue;
  bib.sansRecette = [];                                   // toutes les recettes sont connues : un objet sans recette est une vraie ressource
  if (s.panoOk && Object.keys(s.panoplies).length) bib.panoplies = s.panoplies;
  if (s.bestiOk && Object.keys(s.bestiaire).length) bib.bestiaire = s.bestiaire;
  if (s.recolteOk) {                                      // récoltes : par métier, la liste (niveau, ressource) triée par niveau
    const rec = {};
    s.skills.forEach(k => {
      const nomJob = s.jobs[k.job] || "Métier " + k.job;
      const l = rec[nomJob] = rec[nomJob] || [];
      if (!l.some(v => v[0] === k.niv && v[1] === k.nom)) l.push([k.niv, k.nom, k.img || ""]);     // une même ressource peut avoir plusieurs compétences : un seul exemplaire
    });
    Object.keys(rec).forEach(j => rec[j].sort((a, b) => a[0] - b[0] || a[1].localeCompare(b[1], "fr")));
    if (Object.keys(rec).length) bib.recoltes = rec;
  }
  bib.syncVersion = VERSION; bib.syncDate = new Date().toISOString();
  sauverBibliotheque();
  noterSyncRapport("crtout", "ok", Object.keys(s.recettes).length);
  noterSyncRapport("cpanotout", s.panoOk ? "ok" : "echec", Object.keys(s.panoplies).length, s.panoOk ? "" : "panoplies non reçues");
  noterSyncRapport("cbesti", s.bestiOk ? "ok" : "echec", Object.keys(s.bestiaire).length, s.bestiOk ? "" : "bestiaire non reçu");
  journaliser("Atelier : " + Object.keys(s.recettes).length + " recettes, " + Object.keys(s.panoplies).length + " panoplies et " + Object.keys(s.bestiaire).length + " monstres enregistrés");
  statutMetiers(Object.keys(s.recettes).length + " recettes et " + Object.keys(s.panoplies).length + " panoplies enregistrées sur ton ordinateur (" + new Date().toLocaleDateString("fr-FR") + ").", false);
  blocage("Recettes à jour", false);
  sauver(); afficherMetiers();
  rafraichirCarteImages(); planifierPropositionBestiaire();
  etapeMajSuivante("recettes");
}

function recevoirImportMetiers(msg) {
  const t = metiersImport, bib = bibliothequeRecettes;
  if (t) { clearTimeout(t.minuteur); t.minuteur = setTimeout(() => metiersErreur("réponse interrompue"), 45000); }
  const lignes = (msg.page && msg.page.data) || [];
  if (msg.genre === "crecherche") {
    lignes.forEach(r => { if (r.id && !bib.catalogue[r.id]) bib.catalogue[r.id] = { nom: frM(r.resultName), niv: r.resultLevel || 0, job: frM(r.job && r.job.name) }; });
    metiersTrouves += lignes.length;
  } else if (msg.genre === "cpanoplies") {
    metiersTrouvesPano += metiersIngererPanoplies(lignes, bib, norm(metiersTexteEnLigne));
  } else if (msg.genre === "aobjets") {                         // icône des offrandes de l'Almanax
    lignes.forEach(x => {
      const m = x && typeof x.img === "string" && x.img.match(/\/img\/items\/(\d+)\.png/);
      const ic = m ? Number(m[1]) : (x && Number.isInteger(x.iconId) ? x.iconId : 0);
      if (x && x.id && ic) etat.almanax.icones[x.id] = "https://api.dofusdb.fr/img/items/" + ic + ".png";
    });
  } else if (msg.genre === "cdrops") {
    lignes.forEach(x => { if (x.id) bib.drops[x.id] = (Array.isArray(x.dropMonsterIds) ? x.dropMonsterIds : []).filter(Number.isInteger).slice(0, 20); });
  } else if (msg.genre === "cprotect") {                      // protecteurs de ressources (races 62 à 66) : nom et objets laissés
    bib.protecteursRace = bib.protecteursRace || {};
    lignes.forEach(x => {
      if (x && x.id) bib.protecteursRace[x.id] = { nom: frM(x.name), drops: (x.drops || []).filter(d => d && !d.isGlobal).map(d => d.objectId).filter(Number.isInteger).slice(0, 100) };   // les butins « globaux » (communs à tous les monstres) ne comptent pas
    });
  } else if (msg.genre === "cmonstres") {
    lignes.forEach(x => {
      if (!x.id) return;
      const mo = bib.monstres[x.id] = bib.monstres[x.id] || { nom: "", img: "", boss: 0, taux: {} };
      mo.nom = frM(x.name) || mo.nom; mo.imgs = metiersImagesMonstre(x); mo.boss = x.isBoss ? 2 : x.isMiniBoss ? 1 : 0;
      metiersDropCibles.forEach(cible => {                      // taux de drop de l'objet cherché : le meilleur parmi les grades du monstre
        const d = (x.drops || []).find(y => y.objectId === cible);
        const p = d && Array.isArray(d.percentDropsForGrades) ? Math.max(0, ...d.percentDropsForGrades.map(Number).filter(Number.isFinite)) : 0;
        mo.taux[cible] = p > 0 ? { p: Math.round(p * 1000) / 1000, c: d.hasCriterions ? 1 : 0 } : null;
      });
    });
  } else if (msg.genre === "cotypes") {                         // types d'objets : nom du type et de sa catégorie (Arme, Équipement, Ressource…)
    lignes.forEach(x => { if (x && x.id) bib.typesObjets[x.id] = { nom: frM(x.name), sup: frM(x.superType && x.superType.name) }; });
    metiersProgressionImages(msg, 0, 0.05, "types d'objets");
  } else if (msg.genre === "cobjets") {                         // une icône par objet : on ne garde que les numéros d'icône, par type
    lignes.forEach(x => {
      metiersLus++;
      const m = x && typeof x.img === "string" && x.img.match(/\/img\/items\/(\d+)\.png/);
      const ic = m ? Number(m[1]) : (x && Number.isInteger(x.iconId) ? x.iconId : 0);
      const tid = x && (Number.isInteger(x.typeId) ? x.typeId : x.type && x.type.id);
      if (!ic || !Number.isInteger(tid)) { metiersIgnores++; return; }
      (metiersIcones[tid] = metiersIcones[tid] || new Set()).add(ic);
    });
    metiersProgressionImages(msg, 0.05, 1, "objets");
  } else if (msg.genre === "crecettes") {
    metiersIngererRecettes(lignes, bib);
  } else if (msg.genre === "crtout" && metiersSync) {                 // synchronisation complète : on remplit une copie, remplacée seulement si tout s'est bien passé
    metiersIngererRecettes(lignes, metiersSync); metiersSync.nbR += lignes.length;
    metiersProgressionSync(msg, 0, 0.8, "Téléchargement des recettes… " + metiersSync.nbR);
  } else if (msg.genre === "cpanotout" && metiersSync) {
    metiersIngererPanoplies(lignes, metiersSync, "");
    metiersProgressionSync(msg, 0.8, 0.9, "Téléchargement des panoplies… " + Object.keys(metiersSync.panoplies).length);
  } else if (msg.genre === "cjobs" && metiersSync) {
    lignes.forEach(x => { if (x && x.id) metiersSync.jobs[x.id] = frM(x.name); });
  } else if (msg.genre === "cskills" && metiersSync) {                // compétences de récolte : métier, niveau minimum et nom de la ressource (l'XP se déduit du niveau)
    lignes.forEach(x => {
      const nom = x && x.item ? frM(x.item.name) : "";
      if (x && x.gatheredRessourceItem > 0 && nom && Number.isInteger(x.levelMin) && Number.isInteger(x.parentJobId)) metiersSync.skills.push({ job: x.parentJobId, niv: x.levelMin, nom, img: typeof x.item.img === "string" && /^https:\/\/api\.dofusdb\.fr\//.test(x.item.img) ? x.item.img : "" });
    });
    metiersProgressionSync(msg, 0.97, 1, "Téléchargement des récoltes…");
  } else if (msg.genre === "cbesti" && metiersSync) {                 // bestiaire : nom et adresses d'image de tous les monstres (les images se téléchargent à part, sur proposition)
    lignes.forEach(x => {
      if (!x || !x.id) return;
      const imgs = metiersImagesMonstre(x);
      if (imgs.length) metiersSync.bestiaire[x.id] = { nom: frM(x.name), boss: x.isBoss ? 2 : x.isMiniBoss ? 1 : 0, imgs };
    });
    metiersProgressionSync(msg, 0.9, 1, "Téléchargement du bestiaire… " + Object.keys(metiersSync.bestiaire).length);
  }
}

/* ── Recettes : celle de l'objet, puis celles de ses ingrédients fabricables, et ainsi de suite (seulement ce qui manque en local) ── */
function metiersCharger(ids, fin) {
  const bib = bibliothequeRecettes;
  const aFaire = [...new Set(ids)].filter(i => !bib.recettes[i] && !bib.sansRecette.includes(i));
  if (!aFaire.length) { fin(); return; }
  statutMetiers("Téléchargement des recettes (une seule fois, elles restent ensuite sur ton ordinateur)…", true);
  metiersLancer([["crecettes", aFaire.join(",")]], () => {
    aFaire.forEach(i => { if (!bib.recettes[i] && !bib.sansRecette.includes(i)) bib.sansRecette.push(i); });   // pas de recette trouvée : traité comme une ressource
    const suivants = new Set();
    Object.values(bib.recettes).forEach(r => r.ing.forEach(([i]) => { if (bib.objets[i] && bib.objets[i].rec) suivants.add(i); }));
    metiersCharger([...suivants], fin);
  });
}

/* images candidates d'un monstre, dans l'ordre : sa fiche, puis son rendu (« look », comme sur dofusdb.fr), puis son numéro d'image ; la première qui existe est gardée */
function metiersImagesMonstre(x) {
  const l = [];
  if (typeof x.img === "string" && x.img) l.push(x.img);
  if (x.look) { const hex = [...new TextEncoder().encode(String(x.look))].map(b => b.toString(16).padStart(2, "0")).join(""); l.push("https://renderer.dofusdb.fr/look/" + hex + "/full/1/300_300.png"); }
  if (x.gfxId) l.push("https://api.dofusdb.fr/img/monsters/" + x.gfxId + ".png");
  return [...new Set(l)];
}
function iconeMonstreAtelier(mo, surEchec, rang) {
  rang = rang || 0;
  const liste = mo.imgs && mo.imgs.length ? mo.imgs : (mo.img ? [mo.img] : []);
  const ic = iconeObjet(liste[rang] || "", () => {
    if (rang + 1 < liste.length) ic.replaceWith(iconeMonstreAtelier(mo, surEchec, rang + 1));      // cette image n'existe pas : on essaie la suivante
    else surEchec();
  });
  return ic;
}
/* protecteurs de ressources : les monstres des races 62 à 66 de DofusDB, avec les objets qu'ils laissent (utilisés pour écarter certaines recettes) */
const RACES_PROTECTEURS = "62-66";
function chargerProtecteurs(apres) {
  const bib = bibliothequeRecettes;
  if (metiersOccupe()) return;
  bib.protecteursRace = {};                                  // liste précédente (autres races) abandonnée
  metiersLancer([["cprotect", "1"]], () => { bib.protecteursSrc = RACES_PROTECTEURS; sauverBibliotheque(); if (apres) apres(); });
}
/* monstres qui dropent une ressource : liste des monstres de l'objet, puis leurs fiches (nom, image, taux) ; tout est gardé dans la bibliothèque */
let metiersDropCibles = [], metiersDropEnCours = null;
function metiersChargerMonstres(id) {
  const bib = bibliothequeRecettes;
  if (metiersOccupe()) return;
  const aTelecharger = () => (bib.drops[id] || []).filter(mid => !bib.monstres[mid] || bib.monstres[mid].taux[id] === undefined || !bib.monstres[mid].imgs).slice(0, 20);
  const etape2 = () => {
    const ids = aTelecharger();
    if (!ids.length) { sauverBibliotheque(); afficherMetiers(); return; }
    metiersDropCibles = [id];
    const lots = []; for (let i = 0; i < ids.length; i += 10) lots.push(["cmonstres", ids.slice(i, i + 10).join(",")]);
    metiersLancer(lots, () => { sauverBibliotheque(); metiersDropEnCours = null; afficherMetiers(); });
  };
  metiersDropEnCours = id;
  if (bib.drops[id] === undefined) metiersLancer([["cdrops", String(id)]], () => { if (bib.drops[id] === undefined) bib.drops[id] = []; etape2(); });
  else etape2();
  afficherMetiers();
}
/* monstres qui dropent la ressource, sous forme de tuiles */
function listeMonstres(id) {
  const bib = bibliothequeRecettes, zone = el("div", "mt-monstres");
  const encours = metiersDropEnCours === id && metiersImport;
  const liste = (bib.drops[id] || []).map(mid => ({ mid, mo: bib.monstres[mid] })).filter(x => x.mo && x.mo.taux && x.mo.taux[id]).sort((a, b) => b.mo.taux[id].p - a.mo.taux[id].p).slice(0, 6);
  if (!liste.length) {
    zone.appendChild(el("span", "mt-sous", encours ? "Recherche des monstres…" : bib.drops[id] === undefined ? "" : bib.drops[id].length ? "Taux de drop indisponibles." : "Aucun monstre ne la dropt (récolte, achat ou autre source)."));
    return zone;
  }
  liste.forEach(({ mo }) => {                              // mêmes tuiles que les recettes : image encadrée, taux en bas à droite, étoile en haut à gauche pour un boss
    const t = mo.taux[id];
    zone.appendChild(tuile(mo.nom || "Monstre", "", String(t.p).replace(".", ",") + " %" + (t.c ? " *" : ""),
      { sansCopie: true, moyen: true, etoile: !!mo.boss, iconeDe: surEchec => iconeMonstreAtelier(mo, surEchec),
        info: (mo.boss === 2 ? "boss · " : mo.boss === 1 ? "mini-boss · " : "") + "taux de drop " + String(t.p).replace(".", ",") + " %" + (t.c ? " (sous conditions : quête, niveau…)" : "") }));
  });
  return zone;
}

/* ── Calcul ── */
function metiersPlan() {
  const m = metiersEtat(), bib = bibliothequeRecettes;
  const stock = {};
  Object.keys(m.stock).forEach(k => { stock[k] = Number(m.stock[k]) || 0; });      // copie : le stock est consommé au fil du calcul
  const total = {}, brut = {}, fab = {}, feuilles = new Set();
  const besoin = (id, qte, prof, racine) => {
    if (!(qte > 0)) return;
    total[id] = (total[id] || 0) + qte;
    let reste = qte;
    if (!racine) { const u = Math.min(stock[id] || 0, reste); stock[id] = (stock[id] || 0) - u; reste -= u; }
    const r = bib.recettes[id];
    if (reste <= 0) { if (!r) feuilles.add(id); return; }
    if (r && prof < 8) { fab[id] = (fab[id] || 0) + reste; r.ing.forEach(([i, q]) => besoin(i, q * reste, prof + 1, false)); }
    else { brut[id] = (brut[id] || 0) + reste; feuilles.add(id); }
  };
  m.liste.forEach(c => { if (bib.recettes[c.id]) besoin(c.id, c.qte, 0, true); });
  return {
    feuilles: [...feuilles].map(id => ({ id: Number(id), total: total[id] || 0, reste: brut[id] || 0 })),
    fabriquer: Object.keys(fab).map(id => ({ id: Number(id), n: fab[id] })).filter(f => !m.liste.some(c => c.id === f.id))
  };
}

/* ── Actions ── */
function metiersAjouter(id, qte) {
  const m = metiersEtat(), bib = bibliothequeRecettes;
  if (metiersOccupe()) { statutMetiers("Un autre téléchargement est en cours : réessaie dans un instant.", false, true); return; }
  qte = Math.max(1, Math.floor(Number(qte) || 1));
  const c = m.liste.find(x => x.id === id);
  if (c) c.qte += qte; else m.liste.push({ id, qte });
  bib.sansRecette = bib.sansRecette.filter(x => x !== id);          // on retente : la base a pu être complétée
  const fini = () => {
    if (!bib.recettes[id]) { m.liste = m.liste.filter(x => x.id !== id); statutMetiers("Aucune recette de craft trouvée pour l'objet " + id + ".", false, true); }
    else statutMetiers("", false);
    sauver(); sauverBibliotheque(); afficherMetiers();
  };
  metiersCharger([id], fini);
  afficherMetiers();
}
/* panoplie : on ajoute chaque objet fabricable (un exemplaire) ; les pièces sans recette (drop, récompense…) sont simplement signalées */
function metiersAjouterPanoplie(id) {
  const m = metiersEtat(), bib = bibliothequeRecettes, p = bib.panoplies[id];
  if (!p || !p.items.length) return;
  if (metiersOccupe()) { statutMetiers("Un autre téléchargement est en cours : réessaie dans un instant.", false, true); return; }
  metiersCharger(p.items, () => {
    const faisables = p.items.filter(i => bib.recettes[i]), sans = p.items.length - faisables.length;
    faisables.forEach(i => { const c = m.liste.find(x => x.id === i); if (c) c.qte += 1; else m.liste.push({ id: i, qte: 1 }); });
    statutMetiers(faisables.length ? "Panoplie « " + p.nom + " » : " + faisables.length + " objet(s) ajouté(s) à la liste" + (sans ? " (" + sans + " sans recette de craft, ignoré(s))" : "") + "."
      : "Panoplie « " + p.nom + " » : aucune de ses pièces n'a de recette de craft.", false, !faisables.length);
    sauver(); sauverBibliotheque(); afficherMetiers();
  });
  afficherMetiers();
}
/* recherche en ligne : seulement quand rien ne correspond en local ; les résultats rejoignent la bibliothèque */
function metiersChercherEnLigne(texte) {
  texte = String(texte || "").trim();
  if (!texte) return;
  if (/^\d+$/.test(texte)) { metiersAjouter(Number(texte), 1); return; }
  metiersTexteEnLigne = texte; metiersTrouves = 0; metiersTrouvesPano = 0; metiersPanoEchec = false;
  const motif = texte.replace(/[.*+?^${}()|[\]\\]/g, "\\$&").split("").map(c => c.toLowerCase() !== c.toUpperCase() ? "[" + c.toLowerCase() + c.toUpperCase() + "]" : c).join("");
  statutMetiers("Recherche en ligne…", true);
  metiersLancer([["crecherche", paramUrl(motif)], ["cpanoplies", paramUrl(motif)]], metiersFinRecherche);
}
function metiersFinRecherche() {
  const n = metiersTrouves + metiersTrouvesPano;
  const detail = [metiersTrouves ? metiersTrouves + " objet(s)" : "", metiersTrouvesPano ? metiersTrouvesPano + " panoplie(s)" : ""].filter(Boolean).join(" et ");
  statutMetiers(n ? detail + " trouvé(s) et enregistré(s) sur ton ordinateur." + (metiersPanoEchec ? " (La recherche de panoplies n'a pas abouti.)" : "")
    : "Aucun résultat pour « " + metiersTexteEnLigne + " ». Essaie le nom exact, ou saisis l'identifiant de l'objet (le nombre à la fin de l'adresse de sa fiche DofusDB).", false, !n);
  afficherMetiers();
}
function metiersRafraichir() {
  const m = metiersEtat(), bib = bibliothequeRecettes;
  if (metiersOccupe()) return;
  const ids = m.liste.map(c => c.id);
  bib.recettes = {}; bib.objets = {}; bib.sansRecette = [];
  metiersCharger(ids, () => { statutMetiers("Recettes mises à jour.", false); sauver(); sauverBibliotheque(); afficherMetiers(); });
}

/* ── Affichage ── */
let metiersSelCible = null, metiersSelBesoin = null, metiersMinuteurCopie = null;
/* copie du nom d'un objet (à coller dans la recherche du jeu) ; un petit message le confirme près de l'écran */
function copierNomObjet(nom) {
  copierTexte(nom).then(() => {
    let b = document.getElementById("mt-copie");
    if (!b) { b = el("div", "mt-copie"); b.id = "mt-copie"; b.setAttribute("role", "status"); document.body.appendChild(b); }
    b.textContent = "« " + nom + " » copié"; b.classList.add("visible");
    clearTimeout(metiersMinuteurCopie); metiersMinuteurCopie = setTimeout(() => b.classList.remove("visible"), 1600);
  });
}
function boutonCopie(nom, classe) {
  const b = el("button", classe || "mt-copier", "⧉"); b.type = "button"; b.title = "Copier le nom : « " + nom + " »"; b.setAttribute("aria-label", "Copier le nom " + nom);
  b.addEventListener("click", ev => { ev.stopPropagation(); copierNomObjet(nom); });
  return b;
}
/* tuile compacte : icône, nom en petit, quantité en bas à droite ; cliquable si `clic` est fourni */
function tuile(nom, img, qte, o) {
  o = o || {};
  const t = el(o.clic ? "button" : "div", "mt-tuile" + (o.fait ? " mt-fait" : "") + (o.actif ? " actif" : ""));
  if (o.clic) { t.type = "button"; t.addEventListener("click", o.clic); }
  if (!o.sansCopie) t.dataset.nom = nom;
  if (!o.clic && !o.sansCopie) { t.classList.add("copiable"); t.addEventListener("click", () => copierNomObjet(nom)); }
  t.title = nom + (o.info ? " — " + o.info : "") + (o.sansCopie ? "" : o.clic ? " (clic droit : copier le nom)" : " (clic : copier le nom)");
  if (o.mini) t.classList.add("mt-mini");
  if (o.etoile) { const e = el("span", "mt-etoile", "★"); e.setAttribute("aria-label", "Boss"); t.appendChild(e); }
  if (o.moyen) t.classList.add("mt-moyen");
  const surEchec = () => t.classList.add("sans-img");
  t.append(o.iconeDe ? o.iconeDe(surEchec) : iconeObjet(img, surEchec), el("span", "mt-tuile-nom", nom), el("span", "mt-tuile-qte", qte));
  return t;
}
function iconeObjet(u, surEchec) {
  const img = document.createElement("img");
  img.className = "mt-icone"; img.alt = ""; img.loading = "lazy";
  chargerImage(img, u, () => { img.style.visibility = "hidden"; if (surEchec) surEchec(); });
  return img;
}
function stepper(valeur, min, surChange, libelle) {
  const bloc = el("span", "mt-stepper");
  const champ = document.createElement("input");
  champ.type = "number"; champ.min = String(min); champ.value = String(valeur); champ.setAttribute("aria-label", libelle);
  const maj = v => { v = Math.max(min, Math.floor(Number(v) || 0)); champ.value = String(v); surChange(v); };
  const moins = el("button", "", "−"), plus = el("button", "", "+");
  moins.type = plus.type = "button"; moins.setAttribute("aria-label", "Moins"); plus.setAttribute("aria-label", "Plus");
  moins.addEventListener("click", () => maj((Number(champ.value) || 0) - 1));
  plus.addEventListener("click", () => maj((Number(champ.value) || 0) + 1));
  champ.addEventListener("change", () => maj(champ.value));
  bloc.append(moins, champ, plus);
  return bloc;
}
function resultatsLocaux(texte) {
  const t = norm(texte.trim());
  if (!t) return [];
  const tri = (a, b) => (b.n.startsWith(t) - a.n.startsWith(t)) || a.nom.localeCompare(b.nom, "fr");
  const objets = Object.entries(bibliothequeRecettes.catalogue).map(([id, c]) => ({ id: Number(id), nom: c.nom || "", niv: c.niv || 0, job: c.job || "", n: norm(c.nom || "") })).filter(c => c.n.includes(t)).sort(tri);
  const panos = Object.entries(bibliothequeRecettes.panoplies).map(([id, p]) => ({ id: Number(id), nom: p.nom || "", niv: p.niv || 0, nb: (p.items || []).length, pano: true, n: norm(p.nom || "") })).filter(c => c.n.includes(t)).sort(tri);
  return panos.concat(objets);
}
/* un objet ou une panoplie vient d'être choisi : le champ et la liste de résultats se vident, prêts pour la recherche suivante */
function viderRechercheMetiers() {
  if (metiersOccupe()) return;                              // l'ajout est refusé pendant un autre téléchargement : on garde la recherche
  const champ = document.getElementById("metiers-recherche");
  champ.value = "";
  afficherRechercheMetiers();
}
function afficherRechercheMetiers() {
  const champ = document.getElementById("metiers-recherche");
  const texte = champ.value.trim();
  const zone = document.getElementById("metiers-resultats");
  const m = metiersEtat();
  const locaux = resultatsLocaux(texte);
  const nb = Object.keys(bibliothequeRecettes.catalogue).length, np = Object.keys(bibliothequeRecettes.panoplies).length;
  document.getElementById("metiers-compte").textContent = nb || np ? nb + " recette" + (nb > 1 ? "s" : "") + (np ? " et " + np + " panoplie" + (np > 1 ? "s" : "") : "") + " enregistrée" + (nb + np > 1 ? "s" : "") + " sur cet ordinateur" + (bibliothequeRecettes.syncDate ? " (synchronisées le " + new Date(bibliothequeRecettes.syncDate).toLocaleDateString("fr-FR") + ")" : "") + " : la recherche est instantanée et fonctionne hors connexion." : "Aucune recette enregistrée pour l'instant : la première recherche se fait en ligne, puis tout reste sur ton ordinateur.";
  const sorties = [];
  if (/^\d+$/.test(texte)) {
    const li = el("li", "mt-carte cliquable");
    li.append(el("div", "mt-nom", "Ajouter l'objet n° " + texte), el("span", "mt-ajout", "+ Ajouter"));
    li.addEventListener("click", () => { viderRechercheMetiers(); metiersAjouter(Number(texte), 1); });
    sorties.push(li);
  } else {
    locaux.slice(0, 12).forEach(r => {
      if (r.pano) {
        const li = el("li", "mt-carte cliquable mt-pano");
        li.tabIndex = 0; li.setAttribute("role", "button"); li.title = "Cliquer pour ajouter tous les objets fabricables de la panoplie";
        const nom = el("div", "mt-nom");
        nom.append(el("strong", "", r.nom), el("div", "mt-sous", "Panoplie · " + r.nb + " objet" + (r.nb > 1 ? "s" : "") + (r.niv ? " · niv. " + r.niv : "")));
        li.append(el("span", "mt-badge", "Panoplie"), nom, el("span", "mt-ajout", "+ Ajouter la panoplie"));
        const choisirPano = () => { viderRechercheMetiers(); metiersAjouterPanoplie(r.id); };
        li.addEventListener("click", choisirPano);
        li.addEventListener("keydown", ev => { if (ev.key === "Enter" || ev.key === " ") { ev.preventDefault(); choisirPano(); } });
        sorties.push(li);
        return;
      }
      const li = el("li", "mt-carte cliquable");
      li.tabIndex = 0; li.setAttribute("role", "button"); li.title = "Cliquer pour ajouter à la liste";
      const rec = bibliothequeRecettes.recettes[r.id], dans = m.liste.find(x => x.id === r.id);
      const nom = el("div", "mt-nom");
      nom.append(el("strong", "", r.nom), el("div", "mt-sous", "niv. " + r.niv + (r.job ? " · " + r.job : "")));
      li.append(iconeObjet(rec && rec.img), nom, el("span", "mt-ajout", dans ? "✓ dans la liste (× " + dans.qte + ") · + 1" : "+ Ajouter"));
      const choisir = () => { viderRechercheMetiers(); metiersAjouter(r.id, 1); };
      li.addEventListener("click", choisir);
      li.addEventListener("keydown", ev => { if (ev.key === "Enter" || ev.key === " ") { ev.preventDefault(); choisir(); } });
      sorties.push(li);
    });
    if (locaux.length > 12) sorties.push(el("li", "vide", locaux.length - 12 + " autre(s) résultat(s) : précise ta recherche."));
    if (texte.length >= 2 && !locaux.length) sorties.push(el("li", "vide", "Rien d'enregistré pour « " + texte + " ». Clique sur « Chercher en ligne » (ou appuie sur Entrée) pour le télécharger."));
  }
  zone.replaceChildren(...sorties);
}
function afficherMetiers() {
  const racine = document.getElementById("metiers");
  if (!racine) return;
  const m = metiersEtat(), bib = bibliothequeRecettes;
  const bouton = (t, f, classe) => { const b = el("button", classe || "bouton-petit", t); b.type = "button"; b.addEventListener("click", f); return b; };
  afficherRechercheMetiers();

  // objets à fabriquer : une tuile par objet (quantité en bas à droite), un clic ouvre la modification
  const cibles = document.getElementById("metiers-cibles");
  if (!m.liste.length) cibles.replaceChildren(el("p", "vide", "Rien à fabriquer pour l'instant : cherche un objet ci-dessus."));
  else {
    if (!m.liste.some(c => c.id === metiersSelCible)) metiersSelCible = null;
    const grille = el("div", "mt-grille");
    m.liste.forEach(c => {
      const r = bib.recettes[c.id];
      grille.appendChild(tuile(r ? r.nom : "Objet " + c.id, bib.objets[c.id] ? bib.objets[c.id].img : r && r.img, "× " + c.qte,
        { actif: metiersSelCible === c.id, info: r ? "niv. " + r.niv + (r.job ? " · " + r.job : "") : "recette non chargée", clic: () => { metiersSelCible = metiersSelCible === c.id ? null : c.id; afficherMetiers(); } }));
    });
    const sorties = [grille];
    const sel = m.liste.find(c => c.id === metiersSelCible);
    if (sel) {
      const r = bib.recettes[sel.id], pan = el("div", "mt-edition");
      const nom = el("div", "mt-nom");
      nom.append(el("strong", "", r ? r.nom : "Objet " + sel.id), el("div", "mt-sous", r ? "niv. " + r.niv + (r.job ? " · " + r.job : "") : "recette non chargée"));
      const retirer = bouton("Retirer", () => { m.liste = m.liste.filter(x => x !== sel); metiersSelCible = null; sauver(); afficherMetiers(); });
      pan.append(nom, boutonCopie(r ? r.nom : "Objet " + sel.id, "bouton-petit"), el("span", "mt-etiquette", "À fabriquer"), stepper(sel.qte, 1, v => { sel.qte = v; sauver(); afficherMetiers(); }, "Quantité à fabriquer"), retirer);
      sorties.push(pan);
    }
    const barre = el("div", "barre-groupe");
    barre.append(bouton("Mettre à jour toutes les recettes", () => { if (!metiersOccupe()) lancerSyncRecettes(); }), bouton("Tout vider", () => { m.liste = []; metiersSelCible = null; sauver(); afficherMetiers(); }));
    sorties.push(barre);
    cibles.replaceChildren(...sorties);
  }

  // ressources : tuiles côte à côte, quantité restante en bas à droite
  const besoins = document.getElementById("metiers-besoins");
  const p = metiersPlan();
  afficherEtapesMetiers(p);
  if (!p.feuilles.length) { besoins.replaceChildren(el("p", "vide", "Les ressources à rassembler apparaissent dès qu'un objet est ajouté.")); return; }
  const nomDe = id => (bib.objets[id] && bib.objets[id].nom) || "Objet " + id;
  const trier = (a, b) => nomDe(a.id).localeCompare(nomDe(b.id), "fr");
  const toutes = p.feuilles.slice().sort(trier), aRassembler = toutes.filter(f => f.reste > 0);   // une seule liste : une ressource complète reste à sa place, validée (✓)
  if (!toutes.some(f => f.id === metiersSelBesoin)) metiersSelBesoin = null;
  const sorties = [];
  const prets = toutes.length - aRassembler.length, tout = toutes.length;
  const entete = el("div", "mt-progression");
  const barreProg = el("div", "mt-barre"); const rempli = el("div", "mt-barre-rempli"); rempli.style.width = Math.round(100 * prets / tout) + "%"; barreProg.appendChild(rempli);
  entete.append(el("span", "mt-progression-texte", aRassembler.length ? prets + " ressource" + (prets > 1 ? "s" : "") + " prête" + (prets > 1 ? "s" : "") + " sur " + tout + " · clique sur une ressource pour indiquer ce que tu as" : "Tout est prêt : il ne reste qu'à fabriquer !"), barreProg);
  sorties.push(entete);
  const tuileRessource = f => tuile(nomDe(f.id), bib.objets[f.id] && bib.objets[f.id].img, f.reste > 0 ? String(f.reste) : "✓",
    { sansCopie: true, fait: f.reste <= 0, actif: metiersSelBesoin === f.id, info: "il en faut " + f.total + (f.reste > 0 ? " · reste " + f.reste : " · complet"),
      clic: () => { metiersSelBesoin = metiersSelBesoin === f.id ? null : f.id; if (metiersSelBesoin !== null && (bib.drops[f.id] === undefined || (bib.drops[f.id] || []).some(mid => !bib.monstres[mid] || !bib.monstres[mid].imgs || bib.monstres[mid].taux[f.id] === undefined))) metiersChargerMonstres(f.id); else afficherMetiers(); } });
  const edition = liste => {
    const f = liste.find(x => x.id === metiersSelBesoin);
    if (!f) return null;
    const pan = el("div", "mt-edition");
    const nom = el("div", "mt-nom");
    nom.append(el("strong", "", nomDe(f.id)), el("div", "mt-sous", "Il en faut " + f.total + (f.reste > 0 ? " · reste " + f.reste : " · complet")));
    const toutBtn = el("button", "mt-tout", "Tout"); toutBtn.type = "button"; toutBtn.title = "J'ai déjà tout ce qu'il faut"; toutBtn.hidden = f.reste <= 0;
    toutBtn.addEventListener("click", () => { m.stock[f.id] = (Number(m.stock[f.id]) || 0) + f.reste; sauver(); afficherMetiers(); });
    pan.append(nom, listeMonstres(f.id), el("span", "mt-etiquette", "J'en ai"), stepper(Number(m.stock[f.id]) || 0, 0, v => { m.stock[f.id] = v; sauver(); afficherMetiers(); }, "J'en ai"), toutBtn);
    return pan;
  };
  const g = el("div", "mt-grille"); toutes.forEach(f => g.appendChild(tuileRessource(f))); sorties.push(g);
  { const e = edition(toutes); if (e) sorties.push(e); }
  const barre = el("div", "barre-groupe");
  barre.appendChild(bouton("Copier la liste", () => {
    const l = ["Liste de courses Compagnon", ...m.liste.map(c => "À fabriquer : " + c.qte + " × " + ((bib.recettes[c.id] && bib.recettes[c.id].nom) || c.id)), ""];
    aRassembler.forEach(f => l.push(f.reste + " × " + nomDe(f.id)));
    copierTexte(l.join("\n")).then(() => statutMetiers("Liste copiée dans le presse-papiers.", false));
  }));
  sorties.push(barre);
  besoins.replaceChildren(...sorties);
}
/* carte « Étapes de fabrication » : chaque objet intermédiaire avec son niveau, son métier et sa recette (pour le nombre d'exemplaires à fabriquer) */
function afficherEtapesMetiers(p) {
  const zone = document.getElementById("metiers-etapes");
  if (!zone) return;
  const bib = bibliothequeRecettes;
  const nomDe = id => (bib.objets[id] && bib.objets[id].nom) || "Objet " + id;
  if (!p.fabriquer.length) { zone.replaceChildren(el("p", "vide", metiersEtat().liste.length ? "Aucune étape intermédiaire : tes objets se fabriquent directement avec les ressources." : "Les étapes apparaissent dès qu'un objet est ajouté.")); return; }
  const etapes = p.fabriquer.slice().sort((a, b) => ((bib.recettes[a.id] || {}).niv || 0) - ((bib.recettes[b.id] || {}).niv || 0) || nomDe(a.id).localeCompare(nomDe(b.id), "fr"));
  zone.replaceChildren(...etapes.map(f => {
    const r = bib.recettes[f.id];
    const bloc = el("div", "mt-etape");
    const titre = el("div", "mt-etape-titre");
    titre.dataset.nom = r ? r.nom : nomDe(f.id);
    titre.append(titre.dataset.nom + " ", el("span", "mt-etape-qte", "× " + f.n), el("span", "mt-etape-sous", r ? " · niv. " + r.niv + (r.job ? " · " + r.job : "") : ""), boutonCopie(titre.dataset.nom));
    bloc.appendChild(titre);
    const rang = el("div", "mt-etape-rang");                      // recette d'UN exemplaire ; le nombre à fabriquer est dans le titre
    if (r) r.ing.forEach(([i, q]) => rang.appendChild(tuile(nomDe(i), bib.objets[i] && bib.objets[i].img, "× " + q, { info: "pour 1 exemplaire", mini: true })));
    bloc.appendChild(rang);
    return bloc;
  }));
}
document.getElementById("metiers").addEventListener("contextmenu", ev => {   // clic droit sur n'importe quel objet de l'Atelier : copie son nom
  const c = ev.target.closest && ev.target.closest("[data-nom]");
  if (!c) return;
  ev.preventDefault(); copierNomObjet(c.dataset.nom);
});
document.getElementById("metiers-chercher").addEventListener("click", () => metiersChercherEnLigne(document.getElementById("metiers-recherche").value));
document.getElementById("metiers-recherche").addEventListener("input", afficherRechercheMetiers);
document.getElementById("metiers-recherche").addEventListener("keydown", ev => {
  if (ev.key !== "Enter") return;
  const t = ev.target.value.trim();
  if (!t) return;
  if (/^\d+$/.test(t) || !resultatsLocaux(t).length) metiersChercherEnLigne(t);   // sinon : les résultats sont déjà affichés, un clic suffit
});

/* ── Export / import d'une liste de courses ──
   Le fichier (.json) contient la liste, le stock saisi et les recettes nécessaires : il s'importe donc même hors connexion. */
function statutListe(texte, ko) {
  const s = document.getElementById("metiers-statut-liste");
  if (!s) return;
  s.textContent = texte || ""; s.hidden = !texte; s.className = "pres-etat" + (ko ? " ko" : " ok");
}
function atelierExporter() {
  const m = metiersEtat(), bib = bibliothequeRecettes;
  if (!m.liste.length) { statutListe("La liste est vide : rien à exporter.", true); return; }
  const vus = new Set(), recettes = {}, objets = {}, pile = m.liste.map(c => c.id);
  while (pile.length) {                                     // les recettes atteintes depuis la liste, et seulement elles
    const id = pile.pop();
    if (vus.has(id)) continue;
    vus.add(id);
    if (bib.objets[id]) objets[id] = bib.objets[id];
    const r = bib.recettes[id];
    if (r) { recettes[id] = r; r.ing.forEach(([i]) => pile.push(i)); }
  }
  const stock = {};
  Object.keys(m.stock).forEach(k => { if (vus.has(Number(k)) && Number(m.stock[k]) > 0) stock[k] = m.stock[k]; });
  statutListe("");
  envoyer("liste-export:" + JSON.stringify({ type: "compagnon-atelier", version: 1, date: new Date().toISOString(), liste: m.liste, stock, recettes, objets }));
}
let listeEnAttente = null;
function atelierRecevoirListe(msg) {
  let o = null;
  try { o = JSON.parse(msg.contenu); } catch (_) { /* testé juste après */ }
  const entier = (v, max) => { v = Math.floor(Number(v)); return Number.isFinite(v) && v >= 0 && v <= max ? v : null; };
  if (!o || o.type !== "compagnon-atelier" || !Array.isArray(o.liste)) { statutListe("Ce fichier n'est pas une liste de l'Atelier : rien n'a été modifié.", true); return; }
  // on ne garde que ce qui a la bonne forme : le fichier peut venir de n'importe qui
  const liste = o.liste.slice(0, 200).map(c => ({ id: entier(c && c.id, 1e9), qte: entier(c && c.qte, 99999) })).filter(c => c.id && c.qte);
  if (!liste.length) { statutListe("Cette liste ne contient aucun objet exploitable : rien n'a été modifié.", true); return; }
  const stock = {};
  Object.keys(o.stock && typeof o.stock === "object" ? o.stock : {}).forEach(k => { const v = entier(o.stock[k], 1e9); if (v !== null && /^\d+$/.test(k)) stock[k] = v; });
  const recettes = {}, objets = {};
  Object.entries(o.recettes && typeof o.recettes === "object" ? o.recettes : {}).forEach(([id, r]) => {
    if (!/^\d+$/.test(id) || !r || typeof r.nom !== "string" || !Array.isArray(r.ing)) return;
    const ing = r.ing.slice(0, 40).map(x => [entier(x && x[0], 1e9), entier(x && x[1], 99999)]).filter(x => x[0] && x[1]);
    recettes[id] = { nom: r.nom.slice(0, 120), niv: entier(r.niv, 1000) || 0, img: typeof r.img === "string" && /^https:\/\/api\.dofusdb\.fr\//.test(r.img) ? r.img : "", job: typeof r.job === "string" ? r.job.slice(0, 60) : "", ing, ...(r.cx !== undefined && r.cx !== null && Number(r.cx) >= 0 && Number(r.cx) <= 1000 ? { cx: Number(r.cx) } : {}), ...(r.cd ? { cd: 1 } : {}) };
  });
  Object.entries(o.objets && typeof o.objets === "object" ? o.objets : {}).forEach(([id, x]) => {
    if (!/^\d+$/.test(id) || !x || typeof x.nom !== "string") return;
    objets[id] = { nom: x.nom.slice(0, 120), img: typeof x.img === "string" && /^https:\/\/api\.dofusdb\.fr\//.test(x.img) ? x.img : "", niv: entier(x.niv, 1000) || 0, rec: !!x.rec };
  });
  listeEnAttente = { liste, stock, recettes, objets, nom: msg.nom || "ce fichier" };
  const m = metiersEtat(), zone = document.getElementById("metiers-import-confirm");
  statutListe("");
  if (!m.liste.length) { atelierAppliquerListe("remplacer"); return; }           // rien à écraser : on charge directement
  const barre = el("div", "barre-groupe");
  [["Remplacer ma liste", "remplacer", "bouton"], ["Ajouter à ma liste", "ajouter", "bouton-petit"], ["Annuler", "", "bouton-petit"]].forEach(([t, mode, cl]) => {
    const b = el("button", cl, t); b.type = "button";
    b.addEventListener("click", () => mode ? atelierAppliquerListe(mode) : (listeEnAttente = null, zone.hidden = true));
    barre.appendChild(b);
  });
  zone.replaceChildren(el("p", "", "« " + listeEnAttente.nom + " » contient " + liste.length + " objet(s) à fabriquer. Que veux-tu faire de ta liste actuelle (" + m.liste.length + " objet(s)) ?"), barre);
  zone.hidden = false;
}
function atelierAppliquerListe(mode) {
  const a = listeEnAttente, m = metiersEtat(), bib = bibliothequeRecettes;
  if (!a) return;
  listeEnAttente = null;
  document.getElementById("metiers-import-confirm").hidden = true;
  Object.entries(a.recettes).forEach(([id, r]) => { if (!bib.recettes[id]) { bib.recettes[id] = r; bib.sansRecette = bib.sansRecette.filter(x => x !== Number(id)); } if (!bib.catalogue[id]) bib.catalogue[id] = { nom: r.nom, niv: r.niv, job: r.job }; });
  Object.entries(a.objets).forEach(([id, x]) => { if (!bib.objets[id]) bib.objets[id] = x; });
  if (mode === "remplacer") { m.liste = a.liste.map(c => ({ id: c.id, qte: c.qte })); m.stock = Object.assign({}, a.stock); }
  else {
    a.liste.forEach(c => { const e = m.liste.find(x => x.id === c.id); if (e) e.qte += c.qte; else m.liste.push({ id: c.id, qte: c.qte }); });
    Object.keys(a.stock).forEach(k => { m.stock[k] = (Number(m.stock[k]) || 0) + a.stock[k]; });
  }
  sauver(); sauverBibliotheque(); afficherMetiers();
  const manquants = [...new Set(m.liste.map(c => c.id))].filter(id => !bib.recettes[id] && !bib.sansRecette.includes(id));
  const fini = () => { statutListe("Liste importée (" + a.liste.length + " objet(s))."); sauver(); sauverBibliotheque(); afficherMetiers(); };
  if (!manquants.length || metiersOccupe()) { fini(); return; }
  metiersCharger(manquants, fini);                          // recettes absentes du fichier : téléchargées une fois
}
document.getElementById("metiers-exporter").addEventListener("click", atelierExporter);
document.getElementById("metiers-importer").addEventListener("click", () => { statutListe(""); envoyer("liste-import"); });
