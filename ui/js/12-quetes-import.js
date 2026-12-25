/* ═══ Quêtes et succès de quêtes ═══ */
// Format des données de quêtes : augmenté quand je change ce qui est enregistré ; une liste plus ancienne est rechargée toute seule au démarrage.
const CATEGORIE_AVIS = 42;                  // « Avis de recherche »
const CATEGORIE_QUETES = 8;                 // catégorie « Quêtes » des succès
const CATEGORIES_IGNOREES = [26, 42];
const QUETES_CAT_IGNOREES = [6, 9, 10, 24, 28, 31, 47];   // catégories de quêtes hors succès écartées : avis, alignement (page à part), tutoriel, événements, Almanax, Temporis       // Almanax et Avis de recherche : répétables, ne sont pas des quêtes à suivre
let referentielQuetes = null;               // données importées (quetes.json)

/* Ordre des quêtes d'un succès : une quête vient toujours après celles du même succès qu'elle demande (Qf= finie, Qa= commencée),
   à égalité dans l'ordre reçu (niveau, puis nom). Avant, seul le niveau comptait (« Première édition de donjons » : Donjon éducatif,
   qui demande Donjon en lambeaux, passait devant). Une boucle éventuelle est coupée par l'ordre reçu. */
function ordonnerQuetesSucces(quetes) {
  if (!Array.isArray(quetes) || quetes.length < 2) return quetes;
  const ids = new Set(quetes.map(q => q.id));
  const avant = new Map(quetes.map(q => [q.id, new Set([...String(q.critere || "").matchAll(/Q[fa]=(\d+)/g)].map(m => Number(m[1])).filter(id => id !== q.id && ids.has(id)))]));
  const reste = quetes.slice(), res = [], placees = new Set();
  while (reste.length) {
    let i = reste.findIndex(q => [...avant.get(q.id)].every(id => placees.has(id)));
    if (i < 0) i = 0;
    const q = reste.splice(i, 1)[0];
    res.push(q); placees.add(q.id);
  }
  quetes.splice(0, quetes.length, ...res);
  return quetes;
}
const nouvelImportQuetes = () => ({ cartes: new Map(), cats: [], succes: [], quetes: [], noms: { qmonstres: new Map(), qpnj: new Map(), qobjets: new Map() }, file: [], zones: [], aires: [], voulues: new Set(), repetables: [], repQuetes: [], avis: { maps: [], frags: [], mons: new Map(), ss: new Map(), bounty: new Map(), liste: [] }, mon: { cats: [], succes: [], zones: new Map() } });
let importQuetes = nouvelImportQuetes();
let importQuetesEnCours = false;

function statutQuetes(texte, occupe) {
  blocage(texte, !!occupe);
  const p = document.getElementById("import-quetes-statut");
  if (p) p.textContent = texte;
  const b = document.getElementById("btn-import-quetes");
  if (b) b.disabled = !!occupe;
}
function reduireQuete(x) {
  const fr = o => (o && (o.fr || o.en)) || "";
  return {
      // point de départ : carte et PNJ qui donne la quête (« startPosition » de DofusDB)
      depart: (x.startPosition || []).filter(s => s && Number(s.mapId) > 0).map(s => ({ carteId: Number(s.mapId), pnj: Number(s.npcId) || 0 }))[0] || null,
      id: x.id, cat: x.categoryId || 0, name: x.name, critere: String(x.startCriterion || ""), levelMin: x.levelMin, repeatType: x.repeatType, repeatLimit: x.repeatLimit, isEvent: x.isEvent,
      besoin: x.need && Array.isArray(x.need.items) ? x.need.items.map((id, i) => ({ id, qte: (x.need.quantities || [])[i] || 1 })) : [],
      etapes: (x.steps || []).map(e => {
        const objets = [];
        let xp = 0, kamas = 0;
        (e.rewards || []).forEach(r => {
          xp += r.experienceRatio || 0; kamas += r.kamasRatio || 0;
          (r.items || []).forEach(it => {
            const paire = (r.itemsReward || []).find(a => a && a[0] === it.id);
            objets.push({ id: it.id, nom: fr(it.name), img: it.img || "", qte: paire ? paire[1] : 1 });
          });
        });
        return {
          nom: fr(e.name), description: fr(e.description), niveau: e.optimalLevel || 0,
          recompenses: { xp, kamas, objets },
          objectifs: (e.objectives || []).filter(Boolean).map(o => {
            // position : « coords » pour les combats, sinon la carte de l'objectif (PNJ, objets à rapporter…)
            const p = o.coords && o.coords.x !== undefined ? { x: o.coords.x, y: o.coords.y } : (o.map && o.map.posX !== undefined ? { x: o.map.posX, y: o.map.posY } : null);
            if (o.map && o.map.posX !== undefined && importQuetes && importQuetes.cartes) importQuetes.cartes.set(o.map.id, { x: o.map.posX, y: o.map.posY, carte: fr(o.map.name) });
            return { texte: fr(o.text), x: p ? p.x : null, y: p ? p.y : null, carte: o.map && o.map.name ? fr(o.map.name) : "", carteId: o.map ? o.map.id : 0 };
          })
        };
      })
    };
}
// image d'un monstre : champ « img » s'il existe, sinon rendu de son « look » (comme sur dofusdb.fr : le texte du look, écrit en hexadécimal), sinon son numéro d'image
const imageMonstreApi = x => {
  if (x.img) return x.img;
  if (x.look) { const hex = [...new TextEncoder().encode(String(x.look))].map(b => b.toString(16).padStart(2, "0")).join(""); return "https://renderer.dofusdb.fr/look/" + hex + "/full/1/300_300.png"; }
  return x.gfxId ? "https://api.dofusdb.fr/img/monsters/" + x.gfxId + ".png" : "";
};
// « slug » DofusDB : nom en minuscules sans accents, mots séparés par des espaces (ex. « frakacia leukocytine »)
const slugMonstre = nom => encodeURIComponent(norm(nom).replace(/\s+/g, " ").trim()).replace(/'/g, "%27");
// « Le Gadoo » dans un titre de quête, « Gadoo » dans la base : on essaie aussi le nom sans article
const sansArticle = nom => String(nom || "").replace(/^(?:(?:le|la|les|un|une)\s+|l['’]\s*)/i, "").trim();
// deux noms désignent le même monstre : égaux (sans article) ou l'un commence par l'autre (« Guman » / « Guman le Cruel »)
const memeMonstre = (a, b) => { a = norm(sansArticle(a)); b = norm(sansArticle(b)); return !!a && !!b && (a === b || (Math.min(a.length, b.length) >= 4 && (a.startsWith(b + " ") || b.startsWith(a + " ")))); };
// carte de trésor et avis : la carte ne reprend pas toujours le surnom ou le titre (« Carte d'Aermyne Scalptaras » pour « Aermyne 'Braco' Scalptaras », « Carte de Kongoku » pour « le Grand Kongoku ») : tous ses mots doivent être dans le nom de l'avis
const carteDuMonstre = (carte, nom) => { if (memeMonstre(carte, nom)) return true; const c = motsMonstre(carte), n = motsMonstre(nom); return c.length > 0 && c.some(m => m.length >= 5) && c.every(m => n.includes(m)); };
// avis de groupe (« Guman », « Guerrier du KO ») : tous les monstres de la liste dont le nom contient les mots significatifs du nom cherché
const motsMonstre = n => norm(sansArticle(n)).split(/[^a-z0-9]+/).filter(m => m.length >= 3 && !["des", "les"].includes(m)).map(m => m.length > 4 ? m.replace(/s$/, "") : m);   // « guerriers » = « guerrier »
function groupeMonstres(liste, nom) {
  const q = motsMonstre(nom);
  if (!q.length) return [];
  return liste.filter(b => { const t = motsMonstre(b.nom || b.cle); return t.length && (q.every(m => t.includes(m)) || t.every(m => q.includes(m))); });
}
// dernière étape des avis : noms des sous-zones (monstres des fragments, fragments, et monstres d'avis eux-mêmes)
function avisZones() {
  const a = importQuetes.avis;
  const zones = new Set();
  a.mons.forEach(m => (m.subareas || []).forEach(z => zones.add(z)));
  a.frags.forEach(f => (f.dropSubAreaIds || []).forEach(z => zones.add(z)));
  a.liste.forEach(b => (b.sub || []).forEach(z => zones.add(z)));
  if (!zones.size) { debutMonstresSucces(); return; }
  envoyer("importer:avisss:" + [...zones].join(","));
}
/* Succès de monstres (catégorie « Monstres » de DofusDB) : succès, niveau requis, monstres à battre et leurs zones */
const CATEGORIE_MONSTRES = 25;
function debutMonstresSucces() {
  const cats = importQuetes.cats;
  const racine = cats.find(c => c.id === CATEGORIE_MONSTRES) || cats.find(c => !c.parentId && /^monstres$/i.test((c.name && (c.name.fr || c.name.en)) || ""));
  if (!racine) { assemblerQuetes(); return; }
  importQuetes.mon.cats = cats.filter(c => c.parentId === racine.id);
  const ids = new Set();
  importQuetes.mon.cats.forEach(c => (c.achievementIds || []).forEach(id => ids.add(id)));
  if (!ids.size) { assemblerQuetes(); return; }
  importQuetes.mon.voulus = ids; importQuetes.mon.essais = 0;
  statutQuetes("Téléchargement des succès de monstres…", true);
  envoyer("importer:msucces:" + [...ids].join(","));
}
/* quêtes demandées par un succès : le champ need.quests, et les objectifs « QF>832,0 » (quête 832 finie au moins une fois),
   seule forme employée par DofusDB pour les succès de quêtes journalières (« Wabbit en feu ») */
function quetesDuSuccesApi(s) {
  const ids = ((s.need && s.need.quests) || []).map(Number).filter(Number.isFinite);
  (s.objectives || []).filter(Boolean).sort((a, b) => (a.order || 0) - (b.order || 0)).forEach(o => {
    const m = String(o.criterion || "").match(/^\(*Q[Ff][>=](\d+)(?:,\d+)?\)*$/);
    if (m && !ids.includes(Number(m[1]))) ids.push(Number(m[1]));
  });
  return ids;
}
function reduireSuccesMonstre(s) {
  const fr = o => (o && (o.fr || o.en)) || "";
  const monstres = [], vus = new Set();
  (s.objectives || []).filter(Boolean).sort((a, b) => (a.order || 0) - (b.order || 0)).forEach(o => {
    const crit = String(o.criterion || "");
    const m = crit.match(/^\(*([A-Za-z]{2})[>=](\d+)(?:,(\d+))?/);
    if (!m || m[1][0] === "P") return;                       // niveau requis (PL…) et autres conditions de personnage : ignorés
    const id = Number(m[2]);
    if (vus.has(id)) return;
    let mon = null;
    (o.readableCriterion || []).forEach(p => (p || []).forEach(x => { if (x && typeof x === "object" && x.id === id) mon = x; }));
    if (!mon && m[1][0] !== "E") return;                     // ni fiche de monstre jointe ni critère de combat : pas un monstre
    vus.add(id);
    const qte = Number(m[3]) > 1 ? Number(m[3]) : 1;
    monstres.push({ id, nom: fr(mon && mon.name) || fr(o.name) || ("Monstre " + id), img: mon ? imageMonstreApi(mon) : "", zones: mon && Array.isArray(mon.subareas) ? mon.subareas : [], qte });
  });
  return { id: s.id, nom: fr(s.name), description: fr(s.description), niveau: Number(s.level) || 0, requis: niveauRequisApi(s) || undefined, points: s.points || 0, ordre: s.order || 0, img: s.img || "", monstres };
}
function assemblerMonstresSucces() {
  const zones = importQuetes.mon.zones;
  const nomZone = z => (zones.get(z) && zones.get(z).nom) || importQuetes.avis.ss.get(z) || "";
  const parId = new Map(importQuetes.mon.succes.map(s => [s.id, s]));
  /* succès toujours absents après les nouveaux essais : la version déjà connue est gardée */
  const anciens = new Map();
  ((referentielQuetes && referentielQuetes.monstres) || []).forEach(c => c.succes.forEach(s => anciens.set(s.id, s)));
  return importQuetes.mon.cats.slice().sort((a, b) => (a.order || 0) - (b.order || 0)).map(c => ({
    id: c.id,
    nom: (c.name && (c.name.fr || c.name.en)) || ("Catégorie " + c.id),
    succes: (c.achievementIds || []).filter(id => parId.has(id) || anciens.has(id))
      .map(id => parId.has(id) ? parId.get(id) : Object.assign({ ancien: true }, anciens.get(id)))
      .map(s => s.ancien ? s : ({ ...s, monstres: s.monstres.map(m => ({ ...m,
        zones: [...new Set(m.zones.map(nomZone).filter(Boolean))],
        donjons: [...new Map(m.zones.map(z => zones.get(z)).filter(z => z && z.donjon).map(z => [z.donjon, { id: z.donjon, nom: z.nom }])).values()],       // donjons des zones concernées
        zonesLibres: m.zones.filter(z => !(zones.get(z) && zones.get(z).donjon)).length })) }))
      .sort((a, b) => (a.niveau - b.niveau) || (a.ordre - b.ordre) || a.nom.localeCompare(b.nom, "fr"))
  })).filter(c => c.succes.length);
}
function recevoirImportQuetes(msg) {
  const lignes = (msg.page && msg.page.data) || [];
  const fr = o => (o && (o.fr || o.en)) || "";
  if (msg.genre === "msucces") { lignes.forEach(x => importQuetes.mon.succes.push(reduireSuccesMonstre(x))); statutQuetes("Téléchargement des succès de monstres…", true); return; }
  if (msg.genre === "mzones") { lignes.forEach(x => importQuetes.mon.zones.set(x.id, { nom: fr(x.name), donjon: Number(x.dungeonId) > 0 ? Number(x.dungeonId) : 0 })); statutQuetes("Téléchargement des zones des monstres…", true); return; }
  if (["avismap", "avisbounty", "avisslug", "avisnom", "avisfrag", "avisdrop", "avismon", "avisss"].includes(msg.genre)) {
    const a = importQuetes.avis;
    lignes.forEach(x => {
      if (msg.genre === "avismap") a.maps.push(x);
      else if (msg.genre === "avisbounty" || msg.genre === "avisslug" || msg.genre === "avisnom") { const u = imageMonstreApi(x); if (u) a.bounty.set(norm(fr(x.name)), u); a.liste.push({ cle: norm(sansArticle(fr(x.name))), nom: fr(x.name), img: u, sub: x.subareas || [] }); }
      else if (msg.genre === "avisfrag") a.frags.push(x);
      else if (msg.genre === "avismon") a.mons.set(x.id, x);
      else if (msg.genre === "avisdrop") { if ((x.drops || []).some(d => a.frags.some(f => f.id === d.objectId))) a.mons.set(x.id, x); }
      else a.ss.set(x.id, fr(x.name));
    });
    statutQuetes("Téléchargement des trésors légendaires et des monstres d'avis de recherche…", true);
    return;
  }
  if (msg.genre === "qcartes") {                             // coordonnées des cartes de départ inconnues
    lignes.forEach(x => { if (Number.isFinite(x.posX) && Number.isFinite(x.posY)) importQuetes.cartes.set(x.id, { x: x.posX, y: x.posY, carte: "" }); });
    statutQuetes("Téléchargement des points de départ…", true);
    return;
  }
  if (["qmonstres", "qpnj", "qobjets"].includes(msg.genre)) {
    lignes.forEach(x => importQuetes.noms[msg.genre].set(x.id, msg.genre === "qobjets" ? { nom: fr(x.name), img: x.img || (x.iconId ? "https://api.dofusdb.fr/img/items/" + x.iconId + ".png" : "") } : { nom: fr(x.name) }));
    statutQuetes("Téléchargement des noms…", true);
    return;
  }
  if (msg.genre === "repetables") {
    lignes.forEach(x => {
      let depart = null;
      for (const e of (x.steps || [])) {
        for (const o of (e.objectifs || e.objectives || [])) {
          const p = o.coords && o.coords.x !== undefined ? { x: o.coords.x, y: o.coords.y } : (o.map && o.map.posX !== undefined ? { x: o.map.posX, y: o.map.posY } : null);
          if (p) { depart = p; break; }
        }
        if (depart) break;
      }
      importQuetes.repetables.push({ id: x.id, nom: fr(x.name), niveau: x.levelMin || 0, type: x.repeatType || 0, evt: !!x.isEvent, depart });
      importQuetes.repQuetes.push(reduireQuete(x));
    });
    statutQuetes("Téléchargement des quêtes répétables…", true);
    return;
  }
  if (msg.genre === "qzones") { importQuetes.zones.push(...lignes); statutQuetes("Téléchargement des sous-zones…", true); return; }
  if (msg.genre === "qaires") { importQuetes.aires.push(...lignes); return; }
  if (msg.genre === "qtout") {
    // toutes les quêtes : celles des succès, et les autres sauf alignement, Almanax, événements, Temporis, tutoriel et répétables
    lignes.forEach(x => { if (importQuetes.voulues.has(x.id) || (!QUETES_CAT_IGNOREES.includes(x.categoryId) && !(x.repeatType > 0) && !x.isEvent)) importQuetes.quetes.push(reduireQuete(x)); });
    statutQuetes("Téléchargement des quêtes… (" + importQuetes.quetes.length + ")", true);
    return;
  }
  const cle = msg.genre === "categories" ? "cats" : msg.genre === "qsucces" ? "succes" : "quetes";
  lignes.forEach(x => {
    if (cle !== "quetes") { importQuetes[cle].push(x); return; }
    importQuetes.quetes.push(reduireQuete(x));
  });
  const noms = { cats: "catégories", succes: "succès de quêtes", quetes: "quêtes" };
  statutQuetes("Téléchargement des " + noms[cle] + "…", true);
}
function finImportQuetes(genre) {
  if (genre === "avismap") { envoyer("importer:avisbounty"); return; }
  if (genre === "avisbounty" || genre === "avisslug") {
    // monstres d'avis dont l'image manque : 1) recherche par « slug » (nom sans accents, en minuscules, avec des espaces), 2) recherche par nom exact
    const a = importQuetes.avis;
    const qParId = new Map(importQuetes.quetes.map(q => [q.id, q]));
    const manquants = new Map();
    importQuetes.succes.filter(s => (importQuetes.avisIds || []).includes(s.id)).forEach(s => ((s.need && s.need.quests) || []).forEach(qid => {
      const q = qParId.get(qid), m = q && String((q.name && (q.name.fr || q.name.en)) || "").match(/^on recherche\s+(.+)$/i);
      if (m && !a.bounty.has(norm(m[1])) && !a.bounty.has(norm(sansArticle(m[1])))) { manquants.set(norm(m[1]), m[1].trim()); const s2 = sansArticle(m[1]); if (s2 && norm(s2) !== norm(m[1])) manquants.set(norm(s2), s2); }
    }));
    if (manquants.size && genre === "avisbounty") { envoyer("importer:avisslug:" + [...manquants.values()].map(slugMonstre).join("|")); return; }
    if (manquants.size) { envoyer("importer:avisnom:" + [...manquants.values()].map(n => encodeURIComponent(n).replace(/'/g, "%27")).join("|")); return; }
    envoyer("importer:avisfrag"); return;
  }
  if (genre === "avisnom") { envoyer("importer:avisfrag"); return; }
  if (genre === "avisfrag") {
    const a = importQuetes.avis;
    const idsCartes = new Set(a.maps.map(m => m.id));
    a.frags = a.frags.filter(f => (f.recipeIds || []).some(r => idsCartes.has(r)));
    if (!a.frags.length) { avisZones(); return; }
    // 1) tous les monstres dont la table de drop contient l'un de ces fragments
    envoyer("importer:avisdrop:" + a.frags.map(f => f.id).join(","));
    return;
  }
  if (genre === "avisdrop" || genre === "avismon") {
    const a = importQuetes.avis;
    if (genre === "avisdrop") {
      // 2) monstres cités par les fragments eux-mêmes mais pas encore téléchargés
      const manquants = new Set();
      a.frags.forEach(f => (f.dropMonsterIds || []).forEach(m => { if (!a.mons.has(m)) manquants.add(m); }));
      if (manquants.size) { envoyer("importer:avismon:" + [...manquants].join(",")); return; }
    }
    avisZones();
    return;
  }
  if (genre === "avisss") { debutMonstresSucces(); return; }
  if (genre === "msucces") {
    /* DofusDB renvoie parfois des lots incomplets sans erreur (le 2026-12-19, l'île de la Cawotte et une partie de Général et Dopeuls manquaient) : on redemande ce qui manque, deux fois au plus */
    const recus = new Set(importQuetes.mon.succes.map(x => x.id)), absents = [...(importQuetes.mon.voulus || [])].filter(id => !recus.has(id));
    if (absents.length && importQuetes.mon.essais < 2) {
      importQuetes.mon.essais++;
      statutQuetes("Téléchargement des succès de monstres (nouvel essai pour " + absents.length + ")…", true);
      setTimeout(() => envoyer("importer:msucces:" + absents.join(",")), 1500);
      return;
    }
    importQuetes.mon.absents = absents;
    const connus = new Set(importQuetes.mon.zones.keys());   // toutes les zones sont demandées : il faut l'indicateur « donjon » de chacune
    const manquantes = new Set();
    importQuetes.mon.succes.forEach(s => s.monstres.forEach(m => m.zones.forEach(z => { if (!connus.has(z)) manquantes.add(z); })));
    if (manquantes.size) { statutQuetes("Téléchargement des zones des monstres…", true); envoyer("importer:mzones:" + [...manquantes].join(",")); return; }
    assemblerQuetes(); return;
  }
  if (genre === "mzones") { assemblerQuetes(); return; }
  if (genre === "repetables") {
    statutQuetes("Téléchargement des catégories…", true);
    envoyer("importer:categories");
  } else if (genre === "categories") {
    const retenues = importQuetes.cats.filter(c => c.parentId === CATEGORIE_QUETES && !CATEGORIES_IGNOREES.includes(c.id));
    importQuetes.retenues = retenues;
    const ids = new Set();
    retenues.forEach(c => (c.achievementIds || []).forEach(id => ids.add(id)));
    const catAvis = importQuetes.cats.find(c => c.id === CATEGORIE_AVIS);
    importQuetes.avisIds = catAvis ? (catAvis.achievementIds || []) : [];
    importQuetes.avisIds.forEach(id => ids.add(id));
    if (!ids.size) { importQuetesEnCours = false; statutQuetes("Aucune catégorie de quêtes trouvée dans la réponse (" + importQuetes.cats.length + " catégories reçues).", false); etapeMajSuivante("quetes"); return; }
    statutQuetes("Téléchargement des succès de quêtes…", true);
    envoyer("importer:qsucces:" + [...ids].join(","));
  } else if (genre === "qsucces") {
    const ids = new Set();
    importQuetes.succes.forEach(s => quetesDuSuccesApi(s).forEach(id => ids.add(id)));
    if (!ids.size) {
      importQuetesEnCours = false;
      statutQuetes("Import interrompu : " + importQuetes.succes.length + " succès reçus, mais aucun ne référence de quête (champ « need.quests » vide). Envoie-moi un exemple pour que j'adapte la lecture.", false);
      etapeMajSuivante("quetes");
      return;
    }
    statutQuetes("Téléchargement des quêtes…", true);
    importQuetes.voulues = ids;
    envoyer("importer:qtout");
  } else if (genre === "qtout") {
    statutQuetes("Téléchargement des sous-zones…", true);
    envoyer("importer:qzones");
  } else if (genre === "qzones") {
    envoyer("importer:qaires");
  } else if (genre === "quetes" || genre === "qaires") {
    // noms à résoudre dans les textes d'objectifs : {monster,12}, {npc,34}, {item,56}
    const types = { monster: ["qmonstres", new Set()], npc: ["qpnj", new Set()], item: ["qobjets", new Set()] };
    importQuetes.inconnus = new Set();
    const toutes = importQuetes.quetes.concat(importQuetes.repQuetes);
    toutes.forEach(q => (q.besoin || []).forEach(b => types.item[1].add(String(b.id))));
    toutes.forEach(q => { if (q.depart && q.depart.pnj) types.npc[1].add(String(q.depart.pnj)); });
    toutes.forEach(q => q.etapes.forEach(e => [e.description, ...e.objectifs.map(o => o.texte)].forEach(t => {
      for (const m of String(t || "").matchAll(/\{(\w+),(\d+)[^}]*\}/g)) {
        if (types[m[1]]) types[m[1]][1].add(m[2]); else importQuetes.inconnus.add(m[1]);
      }
    })));
    importQuetes.file = Object.values(types).filter(([, ids]) => ids.size).map(([g, ids]) => [g, [...ids]]);
    const cartes = [...new Set(toutes.filter(q => q.depart && !importQuetes.cartes.has(q.depart.carteId)).map(q => String(q.depart.carteId)))];
    if (cartes.length) importQuetes.file.push(["qcartes", cartes]);
    noms_suivant();
  } else {
    noms_suivant();
  }
}
function noms_suivant() {
  const prochain = importQuetes.file.shift();
  if (!prochain) {
    statutQuetes("Téléchargement des trésors légendaires…", true);
    envoyer("importer:avismap");
    return;
  }
  statutQuetes("Téléchargement des noms…", true);
  envoyer("importer:" + prochain[0] + ":" + prochain[1].join(","));
}
// Récompenses d'un succès : objets, titres et ornements (sans XP ni kamas)
function recompensesSucces(s) {
  const fr = o => (o && (o.fr || o.en)) || "";
  const nom = o => fr(o.name) || fr(o.nameMale) || fr(o.nameFemale) || fr(o.title) || "";
  const res = { objets: [], titres: [], ornements: [], xp: 0, kamas: 0 };   // xp / kamas : coefficients (1 = 100 %), pas des montants
  const vus = { objets: new Set(), titres: new Set(), ornements: new Set() };
  (s.rewards || []).forEach(r => {
    res.xp += Number(r.experienceRatio) || 0; res.kamas += Number(r.kamasRatio) || 0;
    (r.items || []).forEach(it => {
      if (!it || vus.objets.has(it.id)) return;
      vus.objets.add(it.id);
      const i = (r.itemsReward || []).indexOf(it.id);
      res.objets.push({ id: it.id, nom: fr(it.name), img: it.img || "", qte: i >= 0 && (r.itemsQuantityReward || [])[i] ? r.itemsQuantityReward[i] : 1 });
    });
    (r.titles || []).forEach(t => {
      if (!t || vus.titres.has(t.id)) return;
      vus.titres.add(t.id);
      res.titres.push({ id: t.id, nom: nom(t) || ("Titre " + t.id) });
    });
    (r.ornaments || []).forEach(o => {
      if (!o || vus.ornements.has(o.id)) return;
      vus.ornements.add(o.id);
      res.ornements.push({ id: o.id, nom: nom(o) || ("Ornement " + o.id), img: o.img || "" });
    });
  });
  return res;
}
/* Point de départ d'une quête : { x, y, carte, pnj } ; null si DofusDB ne le donne pas ou si la carte n'a pas de coordonnées */
function departQuete(q) {
  if (!q.depart) return null;
  const c = importQuetes.cartes.get(q.depart.carteId), n = q.depart.pnj && importQuetes.noms.qpnj.get(q.depart.pnj);
  if (!c) return null;
  return { x: c.x, y: c.y, carte: c.carte || "", pnj: (n && n.nom) || "", carteId: q.depart.carteId };
}
function assemblerQuetes() {
  const motifs = { monster: "qmonstres", npc: "qpnj", item: "qobjets" };
  const texte = t => String(t || "").replace(/\{(\w+),(\d+)[^}]*\}/g, (_, type, id) => { const n = motifs[type] && importQuetes.noms[motifs[type]].get(Number(id)); return n && n.nom ? "**" + n.nom + "**" : "…"; }).trim();
  const trouveAvis = (av, nom) => av.liste.find(b => b.cle === norm(sansArticle(nom))) || av.liste.find(b => memeMonstre(b.cle, nom));
  const imageAvis = (av, nom) => av.bounty.get(norm(nom)) || av.bounty.get(norm(sansArticle(nom))) || ((trouveAvis(av, nom) || {}).img) || "";
  // nom affiché : celui de DofusDB quand le monstre est retrouvé, sinon le titre de la quête sans article
  // une image, ou une mosaïque (jusqu'à 4) si le nom désigne tout un groupe de monstres
  const groupeDe = (av, nom) => groupeMonstres(av.liste, nom);
  const estGroupe = (av, nom) => new Set(groupeDe(av, nom).map(b => b.cle)).size >= 2 && !av.liste.some(b => b.cle === norm(sansArticle(nom)));
  const imagesAvis = (av, nom) => {
    if (estGroupe(av, nom)) { const g = [...new Set(groupeDe(av, nom).map(b => b.img).filter(Boolean))].slice(0, 4); if (g.length) return g; }
    const une = imageAvis(av, nom);
    return une ? [une] : [];
  };
  // sous-zones où se trouve le monstre d'avis (ou tout le groupe)
  const zonesAvis = (av, nom) => {
    const bs = estGroupe(av, nom) ? groupeDe(av, nom) : [trouveAvis(av, nom)].filter(Boolean);
    return [...new Set(bs.flatMap(b => b.sub || []))].map(z => av.ss.get(z)).filter(Boolean);
  };
  const nomAffiche = (av, nom) => (estGroupe(av, nom) ? "" : ((trouveAvis(av, nom) || {}).nom)) || sansArticle(nom) || nom;
  const nomFr = o => (o && (o.fr || o.en)) || "";
  const succesParId = new Map(importQuetes.succes.map(s => [s.id, s]));
  const quetesParId = new Map(importQuetes.quetes.map(q => [q.id, q]));
  let repetables = 0, evenements = 0, sansQuete = 0, introuvables = 0;
  const assemblerUneQuete = q => {
    return {
            id: q.id, nom: nomFr(q.name) || ("Quête " + q.id), niveau: q.levelMin || 0, depart: departQuete(q), critere: q.critere || "", classes: classesRequises(q.critere),
            besoin: (q.besoin || []).map(b => { const n = importQuetes.noms.qobjets.get(b.id) || {}; return { id: b.id, nom: n.nom || "", img: n.img || "", qte: b.qte }; }),
            etapes: (q.etapes || []).map(e => ({
              nom: texte(e.nom).replace(/\*\*/g, ""), description: texte(e.description).replace(/\*\*/g, ""), niveau: e.niveau || 0,
              recompenses: e.recompenses || { xp: 0, kamas: 0, objets: [] },
              objectifs: e.objectifs.map(o => ({ texte: texte(o.texte), x: o.x, y: o.y, carte: o.carte || "", carteId: o.carteId || 0 })).filter(o => o.texte)
            }))
          };
  };
  const regions = [];
  (importQuetes.retenues || []).slice().sort((a, b) => (a.order || 0) - (b.order || 0)).forEach(c => {
    const succes = [];
    (c.achievementIds || []).forEach(id => {
      const s = succesParId.get(id);
      if (!s) return;
      const vus = new Set();
      const quetes = [];
      quetesDuSuccesApi(s).forEach(qid => {
        if (vus.has(qid)) return;
        vus.add(qid);
        const q = quetesParId.get(qid);
        if (!q) { introuvables++; return; }
        if (q.isEvent) { evenements++; return; }
        /* quête journalière, hebdomadaire ou répétable : la faire une fois suffit au succès (« Wabbit en feu ») ; avant la 2.6, elles étaient écartées */
        const rep = (q.repeatLimit || 0) > 1 || (q.repeatType || 0) > 0 ? Math.min(3, q.repeatType || 3) : 0;
        if (rep) repetables++;
        quetes.push(Object.assign(assemblerUneQuete(q), rep ? { rep } : {}));
      });
      if (!quetes.length) { sansQuete++; return; }
      quetes.sort((x, y) => (x.niveau - y.niveau) || x.nom.localeCompare(y.nom, "fr"));
      const niveauMin = quetes[0].niveau;
      ordonnerQuetesSucces(quetes);
      succes.push({ id: s.id, nom: nomFr(s.name), description: nomFr(s.description), img: s.img || "", niveau: niveauMin, recompenses: recompensesSucces(s), quetes });
    });
    succes.sort((x, y) => (x.niveau - y.niveau) || x.nom.localeCompare(y.nom, "fr"));
    if (succes.length) regions.push({ id: c.id, nom: nomFr(c.name), succes });
  });
  // avis de recherche : arbre de succès, quêtes d'avis, monstres recherchés et trésors légendaires correspondantes
  const av = importQuetes.avis;
  const cartes = av.maps.map(m => {
    const base = nomFr(m.name).replace(/^carte\s+(de la |de l'|des |du |de |d')/i, "");
    const d = nomFr(m.description).match(/tr[ée]sor l[ée]gendaire\s+(?:de la |de l['’]|des |du |de |d['’])\s*(.+?)\s*\.?\s*$/i);   // « …le trésor légendaire de Frakacia Leukocytine. »
    return { id: m.id, nom: nomFr(m.name), chasse: m.startLegendaryTreasureHunt, base, bases: [base, d ? d[1] : ""].filter(Boolean) };
  });
  const chasseDe = nomMonstre => {
    let best = null, meilleur = 0;
    cartes.forEach(c => c.bases.forEach(b => { if (carteDuMonstre(b, nomMonstre) && norm(b).length > meilleur) { best = c; meilleur = norm(b).length; } }));
    if (!best) return null;
    const fragments = av.frags.filter(f => (f.recipeIds || []).includes(best.id)).sort((x, y) => nomFr(x.name).localeCompare(nomFr(y.name), "fr")).map(f => ({
      nom: nomFr(f.name),
      monstres: (() => {
        const ids = new Set(f.dropMonsterIds || []);
        av.mons.forEach(mo => { if ((mo.drops || []).some(x => x.objectId === f.id)) ids.add(mo.id); });
        return [...ids].map(id => {
          const mo = av.mons.get(id);
          if (!mo) return { nom: "Monstre " + id, taux: null, zones: [] };
          const d = (mo.drops || []).find(x => x.objectId === f.id);
          const pc = d && (d.percentDropsForGrades || []);
          const taux = pc && pc.length ? Math.max(...pc) : null;
          return { nom: nomFr(mo.name), taux, img: imageMonstreApi(mo), zones: (mo.subareas || []).map(z => av.ss.get(z)).filter(Boolean) };
        }).sort((x, y) => (y.taux || 0) - (x.taux || 0) || x.nom.localeCompare(y.nom, "fr"));
      })()
    }));
    return { carte: best.nom, chasseId: best.chasse, fragments };
  };
  const avisNoeuds = [];
  (importQuetes.avisIds || []).forEach(id => {
    const s = succesParId.get(id);
    if (!s) return;
    const quetes = [], vus = new Set(), monstres = new Map();
    ((s.need && s.need.quests) || []).forEach(qid => {
      if (vus.has(qid)) return;
      vus.add(qid);
      const q = quetesParId.get(qid);
      if (!q) return;
      const aq = assemblerUneQuete(q);
      quetes.push(aq);
      // monstre(s) de CETTE quête : titre « On recherche X », balises {monster,id}, ou nom d'une carte légendaire cité dans le texte
      const locaux = new Map();
      const ajouter = (cle, nom) => { if (nom && ![...locaux.values()].some(v => norm(v) === norm(nom))) locaux.set(cle, nom.trim()); };
      const mt = nomFr(q.name).match(/^on recherche\s+(.+)$/i);
      if (mt) ajouter("t", mt[1]);
      (q.etapes || []).forEach(e => [e.description, e.nom, ...(e.objectifs || []).map(o => o.texte)].forEach(t => {
        for (const m of String(t || "").matchAll(/\{monster,(\d+)/g)) {
          const n = importQuetes.noms.qmonstres.get(Number(m[1]));
          if (n && n.nom) ajouter("m" + m[1], n.nom);
        }
      }));
      if (!locaux.size) {
        const corps = norm(aq.nom + " " + aq.etapes.map(e => e.description + " " + e.objectifs.map(o => o.texte).join(" ")).join(" "));
        cartes.forEach(c => { const bn = norm(c.base); if (bn && corps.includes(bn)) ajouter("c" + c.id, c.bases[c.bases.length - 1]); });
      }
      aq.chasses = [...locaux.values()].map(nom => ({ nom: nomAffiche(av, nom), zones: zonesAvis(av, nom), imgs: imagesAvis(av, nom), img: estGroupe(av, nom) ? "" : imageAvis(av, nom), chasse: chasseDe(nom) }));
      aq.chasses.forEach(c => { if (![...monstres.values()].some(v => norm(v) === norm(c.nom))) monstres.set("q" + qid + c.nom, c.nom); });
    });
    quetes.sort((x, y) => (x.niveau - y.niveau) || x.nom.localeCompare(y.nom, "fr"));
    avisNoeuds.push({
      id: s.id, nom: nomFr(s.name), description: nomFr(s.description), points: s.points || 0, niveau: s.level || 0, img: s.img || "",
      recompenses: recompensesSucces(s), enfants: ((s.need && s.need.achievements) || []).map(Number).filter(Number.isFinite), quetes,
      monstres: [...monstres.values()].map(nom => ({ nom: nomAffiche(av, nom), imgs: imagesAvis(av, nom), img: estGroupe(av, nom) ? "" : imageAvis(av, nom), chasse: chasseDe(nom) }))
    });
  });
  const vusRep = new Set();
  const repParId = new Map(importQuetes.repQuetes.map(q => [q.id, q]));
  const listeRepetables = importQuetes.repetables.filter(q => q.nom && !vusRep.has(q.id) && vusRep.add(q.id)).map(q => ({ ...q, quete: repParId.get(q.id) ? assemblerUneQuete(repParId.get(q.id)) : null })).sort((x, y) => x.nom.localeCompare(y.nom, "fr"));
  // quêtes qui n'appartiennent à aucun succès (Terra Carta, La Malle aux trésors…)
  const dansSucces = new Set([...regions.flatMap(r => r.succes.flatMap(x => x.quetes.map(q => q.id))), ...avisNoeuds.flatMap(a => a.quetes.map(q => q.id))]);
  const autres = importQuetes.quetes.filter(q => !dansSucces.has(q.id) && !importQuetes.voulues.has(q.id) && !QUETES_CAT_IGNOREES.includes(q.cat) && !(q.repeatType > 0) && !q.isEvent)
    .map(assemblerUneQuete).sort((x, y) => x.niveau - y.niveau || x.nom.localeCompare(y.nom, "fr"));
  // sous-zones : nom, zone, niveau, donjon, cartes (pour retrouver la sous-zone d'une carte) et monstres des succès de monstres
  const monstresSucces = new Set(importQuetes.mon.succes.flatMap(x => x.monstres.map(m => m.id)));
  const sousZones = importQuetes.zones.map(z => ({ id: z.id, n: nomFr(z.name), a: z.areaId, l: z.level || 0, d: Number(z.dungeonId) >= 0 ? Number(z.dungeonId) : -1, v: z.displayOnWorldMap ? 1 : 0, c: z.mapIds || [], m: (z.monsters || []).filter(m => monstresSucces.has(m)) }));
  const aires = Object.fromEntries(importQuetes.aires.map(a => [a.id, nomFr(a.name)]));
  referentielQuetes = { version: 24, autres, sousZones, aires, versionApp: VERSION, date: new Date().toISOString(), regions, avis: avisNoeuds, repetables: listeRepetables, monstres: assemblerMonstresSucces() };
  envoyer("quetes-ref:" + JSON.stringify(referentielQuetes));
  etat.donneesQuetes = referentielQuetes;        // copie de secours dans la sauvegarde principale, retirée dès que quetes.json est bien écrit (« quetes-ecrit »)
  sauverMaintenant();
  const nbSucces = regions.reduce((n, r) => n + r.succes.length, 0);
  const nbQuetes = new Set(regions.flatMap(r => r.succes.flatMap(s => s.quetes.map(q => q.id)))).size;
  const nbClasse = new Set(regions.flatMap(r => r.succes.flatMap(x => x.quetes.filter(q => q.classes && q.classes.length).map(q => q.id)))).size;
  const nbMonsAvis = avisNoeuds.reduce((n, s) => n + (s.monstres || []).length, 0), nbImgAvis = avisNoeuds.reduce((n, s) => n + (s.monstres || []).filter(m => m.img).length, 0);
  const diagAvis = " Avis de recherche : " + avisNoeuds.length + " succès, images " + nbImgAvis + "/" + nbMonsAvis + " monstres d'avis, " + av.mons.size + " monstres de fragments (" + [...av.mons.values()].filter(m => imageMonstreApi(m)).length + " avec image), " + av.maps.length + " cartes." + (nbImgAvis < nbMonsAvis ? " Sans image : " + [...new Set(avisNoeuds.flatMap(s => (s.monstres || []).filter(m => !m.img).map(m => m.nom)))].slice(0, 12).join(", ") + "." : "");
  importQuetes = nouvelImportQuetes();
  importQuetesEnCours = false;
  statutQuetes(nbSucces + " succès de quêtes et " + nbQuetes + " quêtes importés (" + regions.length + " régions) et " + listeRepetables.length + " quêtes répétables. Dont " + repetables + " quêtes journalières, hebdomadaires ou répétables. Écartées des succès : " + evenements + " d'événement" + (sansQuete ? "; " + sansQuete + " succès sans quête exploitable" : "") + (introuvables ? "; " + introuvables + " quêtes non reçues" : "") + ". " + nbClasse + " quêtes réservées à une classe. (" + new Date().toLocaleDateString("fr-FR") + ")" + diagAvis, false);
  afficherQuetes();
  afficherAvis();
  afficherEncyVisible();
  afficherConseiller();
  etapeMajSuivante("quetes");
  if (!majAutoEnCours && recettesApres) { recettesApres = false; setTimeout(lancerSyncRecettes, 800); }   // mise à jour manuelle complète : les recettes suivent les quêtes
}
function lancerImportQuetes() {
  if (importQuetesEnCours) return;
  if (metiersImport) { setTimeout(lancerImportQuetes, 1500); return; }      // un téléchargement de recettes est en cours : on attend sa fin
  if (majAutoEnCours) phaseMaj = "quetes";
  importQuetes = nouvelImportQuetes();
  importQuetesEnCours = true;
  statutQuetes("Téléchargement des quêtes répétables…", true);
  envoyer("importer:repetables");
}
document.getElementById("btn-import-quetes").addEventListener("click", lancerImportQuetes);
