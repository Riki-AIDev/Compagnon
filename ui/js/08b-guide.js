/* ═══ Assistant : un seul objectif à la fois, choisi pour le personnage sélectionné ═══
   Donjons, succès de monstres et succès de quêtes sont ramenés à une même forme puis rangés : du plus facile au plus dur,
   en enchaînant tout ce qui se trouve dans la même région (guideOrdonner). L'objectif retenu ne change que s'il est fini ou passé (« Autre chose »).
   La petite fenêtre « guide » (guide.html) montre l'étape en cours par-dessus le jeu ; rien n'est lu dans le jeu. */
const GUIDE_GENRES = { donjon: "Donjon", monstre: "Succès de monstres", quete: "Quêtes", hq: "Quête", hg: "Quêtes", parler: "Récompense" };
// régions ouvertes seulement une partie de l'année (mois, de 1 à 12)
const GUIDE_SAISONS = { "Île de Nowel": [12, 1], "Île de Pwâk": [3, 4] };
// régions des quêtes dont le nom n'est pas celui de la carte du monde
const GUIDE_REGIONS = { "Bonta et Brâkmar": ["Bonta", "Brâkmar"], "Camps des Bworks et des Gobelins": ["Amakna"], "Cania": ["Plaines de Cania"], "Royaume d'Amakna": ["Amakna"],
  "Sidimote": ["Landes de Sidimote"], "Sufokia": ["Baie de Sufokia"], "Dimensions Divines": ["Enutrosor", "Srambad", "Xélorium", "Ecaflipus"] };
let guideVue = 0;                 // étape affichée (0 = la première qui reste)
let guideLot = null;              // tranche de niveaux de l'objectif retenu
let guideCle = "";                // objectif affiché, pour revenir à la première étape quand il change
let guideOuvert = false, guideEnvoye = "", guideAttente = null;
let guideAnnulation = null;       // { progression, apres, pas, objectif } : dernière validation, tant que rien d'autre n'a changé

/* ── Réglages gardés ── */
const guidePerso = () => { const r = persoReference(); return r ? r.id : ""; };
function guideEtat() {
  const c = etat.conseiller;
  ["objectifs", "zones", "pas", "niveaux", "force", "exclus"].forEach(k => { if (!c[k] || typeof c[k] !== "object") c[k] = {}; });
  const jour = new Date().toLocaleDateString("fr-CA");
  if (!c.passes || c.passes.jour !== jour) c.passes = { jour, liste: {} };      // « Autre chose » vaut pour la journée
  return c;
}
const guidePas = () => { const p = guideEtat().pas, id = guidePerso(); return p[id] || (p[id] = {}); };
/* « Autre chose » : l'objectif recule d'un rang, juste derrière celui qui le suivait ({ cle, apres }, dans l'ordre des clics, pour la journée) */
const guidePasses = () => { const l = guideEtat().passes.liste, id = guidePerso(); if (!Array.isArray(l[id])) l[id] = []; l[id] = l[id].filter(x => x && typeof x === "object" && x.cle); return l[id]; };
function guideOrdreReporte(liste) {
  const l = [...liste];
  guidePasses().forEach(({ cle, apres }) => {
    const i = l.findIndex(o => o.cle === cle);
    if (i < 0 || !l.some(o => o.cle === apres)) return;
    const [o] = l.splice(i, 1);
    l.splice(l.findIndex(x => x.cle === apres) + 1, 0, o);
  });
  return l;
}
/* « Ne plus proposer » : objectifs écartés par personnage, sans limite de durée ; « force » : objectif demandé par « Faire maintenant » */
const guideExclus = () => { const l = guideEtat().exclus, id = guidePerso(); return Array.isArray(l[id]) ? l[id] : (l[id] = []); };
/* Objectif retenu s'il est de ce genre (les pages de l'Encyclopédie s'ouvrent dessus) */
function objectifAssistant(genre) {
  const cle = guideEtat().objectifs[guidePerso()] || "";
  return cle.startsWith(genre + ":") ? cle.slice(genre.length + 1) : "";
}

/* ── Régions et coordonnées ── */
let guideReperesLus = null;
function guideReperes() {
  const a = guideReperesLus, e = typeof ency === "undefined" ? null : ency;
  if (a && a.ency === e && a.q === referentielQuetes && a.dj === referentiel) return a;
  const x = guideReperesLus = { ency: e, q: referentielQuetes, dj: referentiel, zones: new Map(), donjons: {}, coords: {}, aires: [], noms: new Set() };
  if (e) {
    Object.values(e.zones).forEach(([nom, donjon, aire]) => {
      const region = e.aires[aire] || "";
      if (!x.zones.has(nom) || x.zones.get(nom).donjon) x.zones.set(nom, { region, donjon });
      if (donjon) x.donjons[donjon] = region;
    });
    x.noms = new Set(Object.values(e.aires));
    x.aires = [...x.noms].map(nom => [nom, norm(nom).replace(/^(ile|archipel|montagne|foret|baie|plaines|landes|atoll) (de |des |du |d')?/, "")]).filter(y => y[1].length > 4);
  }
  // entrée des donjons : coordonnées de leur carte de sortie, données par les étapes de quêtes
  const parNom = new Map(((referentiel && referentiel.donjons) || []).map(d => [norm(d.nom), d.id]));
  ((referentielQuetes && referentielQuetes.regions) || []).forEach(r => r.succes.forEach(s => s.quetes.forEach(q => (q.etapes || []).forEach(t => (t.objectifs || []).forEach(o => {
    if (o.x === null || o.x === undefined || !o.carte) return;
    const m = o.carte.match(/^(.*) - Sortie$/), id = m && parNom.get(norm(m[1]));
    if (id && !x.coords[id]) x.coords[id] = [o.x, o.y];
  })))));
  if (e && e.entrees) Object.keys(e.entrees).forEach(d => { if (Array.isArray(e.entrees[d])) x.coords[d] = e.entrees[d]; });      // carte d'entrée donnée par les données du jeu : plus sûre et complète
  x.parNom = parNom;
  return x;
}
const regionZone = nom => { const z = guideReperes().zones.get(nom); return z ? z.region : ""; };
/* Région d'une quête : celle du succès si elle est précise, sinon celle du premier lieu reconnu dans ses étapes */
function regionsQuete(region, q) {
  const R = guideReperes();
  const connues = GUIDE_REGIONS[region] || (R.noms.has(region) ? [region] : []);
  if (connues.length === 1) return connues;                 // sinon (Dimensions, Bonta et Brâkmar…) : on regarde où se passe la quête
  for (const t of q.etapes || []) for (const o of t.objectifs || []) {
    if (!o.carte) continue;
    const donjon = R.parNom.get(norm(o.carte.split(" - ")[0]));
    if (donjon && R.donjons[donjon]) return [R.donjons[donjon]];
    if (regionZone(o.carte)) return [regionZone(o.carte)];
    const a = R.aires.find(y => norm(o.carte).includes(y[1]));
    if (a) return [a[0]];
  }
  return [];
}
/* Monstres rangés par zone : on prend à chaque fois la zone où il en reste le plus, de préférence dans la région voulue */
function monstresParZone(monstres, preferee) {
  const R = guideReperes(), out = [];
  const zones = m => {
    const libres = m.zones.filter(z => !(R.zones.get(z) || {}).donjon);
    return libres.length ? libres : m.zones;
  };
  let reste = monstres.map(m => ({ m, z: zones(m) })), region = preferee || "";
  while (reste.length) {
    const compte = new Map();
    reste.forEach(x => x.z.forEach(z => compte.set(z, (compte.get(z) || 0) + 1)));
    if (!compte.size) { reste.forEach(x => out.push({ m: x.m, zone: "", autres: 0 })); break; }
    let zone = "", note = -1;
    compte.forEach((n, z) => { const v = n + (region && regionZone(z) === region ? 0.5 : 0); if (v > note) { note = v; zone = z; } });
    const ici = reste.filter(x => x.z.includes(zone));
    ici.forEach(x => out.push({ m: x.m, zone, autres: ici.length - 1 }));
    reste = reste.filter(x => !x.z.includes(zone));
    region = regionZone(zone) || region;
  }
  return out;
}
const texteZone = zone => { const r = regionZone(zone); return zone + (r && !norm(zone).includes(norm(r)) ? " (" + r + ")" : ""); };

/* ── Une quête est-elle faisable par ce personnage ? (seules les conditions simples et sûres sont lues) ── */
function conditionsPerso(q, p, faites) {
  const res = { ok: true, camp: true, avant: [] }, niveau = Number(p.niveau) || 0, align = Number(p.niveauAlignement) || 0;
  const compare = (v, op, n) => op === ">" ? v > n : op === "<" ? v < n : v === n;
  const camp = { bontarien: 1, brakmarien: 2 }[p.alignement] || 0;
  // découpe au premier niveau de parenthèses ; « (a|(b&c)) » est lu jusqu'au bout
  const couper = (s, sep) => { const l = []; let prof = 0, cur = ""; for (const ch of s) { if (ch === "(") prof++; if (ch === ")") prof--; if (ch === sep && !prof) { l.push(cur); cur = ""; } else cur += ch; } l.push(cur); return l; };
  const nu = s => { s = s.trim(); for (;;) { if (s[0] !== "(") return s; let prof = 0, i = 0; for (; i < s.length; i++) { if (s[i] === "(") prof++; else if (s[i] === ")" && !--prof) break; } if (i !== s.length - 1) return s; s = s.slice(1, -1).trim(); } };
  const queteDe = x => { const m = x.match(/^Q[fa]=(\d+)$/) || x.match(/^Qo[>=](\d+)$/); if (!m) return 0; return x[1] === "o" ? (typeof ROUTE_ETAPES !== "undefined" && ROUTE_ETAPES[m[1]]) || 0 : Number(m[1]); };
  // la quête dont dépend une possibilité du choix (« Qa=X&Qo>N » = quête X commencée jusqu'à une étape : X compte) ; 0 si elle n'en demande aucune
  const queteChoix = s => { for (const x of couper(nu(s), "&")) { const y = nu(x); const id = couper(y, "|").length > 1 ? 0 : queteDe(y); if (id) return id; } return 0; };
  const lire = expr => couper(expr, "&").forEach(b => {
    const part = nu(b);
    if (!part) return;
    if (/^Ps=\d(\|Ps=\d)*$/.test(part)) { if (!part.split("|").some(x => Number(x.slice(3)) === camp)) res.ok = res.camp = false; return; }
    const choix = couper(part, "|");
    if (choix.length > 1) {
      // quête à finir (ou commencée) avant, au choix parmi plusieurs ; une possibilité sans quête (métier, objet, carte…) : on ne bloque pas
      const ids = choix.map(queteChoix);
      if (ids.every(Boolean)) res.avant.push(ids);
      return;
    }
    if (couper(part, "&").length > 1) { lire(part); return; }
    const id = queteDe(part);
    if (id && part.startsWith("Qa=") && (Number(guidePas()[id]) > 0 || guidePas()["s" + id] || guidePas()["d" + id])) return;   // quête commencée : suffit
    if (id) { res.avant.push([id]); return; }
    const exclu = part.match(/^Qf!(\d+)$/);                   // quête impossible une fois une autre terminée (choix exclusifs)
    if (exclu) { if (faites && faites[exclu[1]]) res.ok = false; return; }
    const m = part.match(/^(PL|Pa)([<>=])(\d+)$/);
    if (!m) return;
    const n = Number(m[3]);
    if (m[1] === "PL" && !compare(niveau, m[2], n)) res.ok = false;
    if (m[1] === "Pa" && !compare(align, m[2], n)) res.ok = false;
  });
  lire(String(q.critere || ""));
  return res;
}

/* ── Niveau réel d'une quête ──
   `niveau` = niveau à partir duquel elle s'ouvre ; `etapes[].niveau` = niveau conseillé. Ouverte tôt (130 ou moins) mais conseillée 200 : ses combats
   s'adaptent au personnage, elle compte donc comme étant à son niveau. Recoupé avec les monstres de quête (race 50) : ils ont une version
   tous les 20 niveaux jusqu'à 200, sauf dans QUETES_FIXES (2037 « Jusqu'au bout du rêve » : Crocobur, toujours 200). Sinon, c'est le niveau conseillé qui dit sa difficulté. */
const QUETES_FIXES = [2037];
const queteAdaptative = q => !QUETES_FIXES.includes(q.id) && (q.niveau || 0) <= 130 && (q.etapes || []).length > 0 && q.etapes.every(e => e.niveau === 200);
const niveauReelQuete = (q, niveau) => queteAdaptative(q) ? Math.max(q.niveau || 0, Math.min(200, niveau)) : Math.max(q.niveau || 0, ...(q.etapes || []).map(e => e.niveau || 0));
/* Un succès s'étale souvent sur des dizaines de niveaux : il est proposé par lots. Le lot = les quêtes faisables maintenant, dans la tranche de la plus facile ;
   le succès revient plus tard, à sa place, pour la suite. Renvoie null s'il n'y a rien à faire pour l'instant. */
function lotDeQuetes(restantes, perso, faites, tout) {
  const niveau = Number(perso.niveau) || 0, ici = new Set(restantes.map(q => q.id));
  const l = restantes.map((q, i) => { const c = conditionsPerso(q, perso, faites), reste = c.avant.filter(g => !g.some(id => faites[id]));
    return { q, i, c, reel: niveauReelQuete(q, niveau), dehors: reste.filter(g => !g.some(id => ici.has(id))).map(g => g[0]), dedans: reste.flatMap(g => g.filter(id => ici.has(id))) }; });
  if (!tout && l.some(x => !x.c.camp)) return null;           // réservé à un autre alignement
  const parId = new Map(l.map(x => [x.q.id, x]));
  for (let k = 0, change = true; change && k < l.length; k++) {                                        // une quête n'est jamais plus facile que celles à finir avant elle
    change = false;
    l.forEach(x => x.dedans.forEach(id => { const a = parId.get(id), n = Math.max(x.reel, a.reel), ok = x.c.ok && a.c.ok, d = x.dehors.length || !a.dehors.length ? x.dehors : a.dehors;
      if (n !== x.reel || ok !== x.c.ok || d !== x.dehors) { x.reel = n; x.c.ok = ok; x.dehors = d; change = true; } }));
  }
  let dispo = tout ? l : l.filter(x => x.c.ok && x.reel <= niveau);
  if (!dispo.length) return null;
  // une quête dont un prérequis (hors de ce succès) n'est pas fini n'est pas proposée : le prérequis passe d'abord, par son propre succès
  if (!tout) dispo = dispo.filter(x => !x.dehors.length);
  if (!dispo.length) return null;
  else if (dispo.some(x => !x.dehors.length)) dispo = dispo.filter(x => !x.dehors.length);
  dispo.sort((a, b) => a.reel - b.reel || a.i - b.i);
  // le lot = tout ce qui est faisable maintenant (une série n'est plus coupée entre deux tranches de niveau)
  const mini = dispo[0].reel, choisies = dispo.slice(), suite = l.filter(x => !choisies.includes(x)), lot = [];
  while (choisies.length) {                                  // dans le lot, une quête passe toujours après celles qu'elle demande
    const i = Math.max(0, choisies.findIndex(x => !x.dedans.some(id => choisies.some(y => y.q.id === id))));
    lot.push(...choisies.splice(i, 1));
  }
  return { quetes: lot.map(x => x.q), niveau: mini, adaptatif: lot.every(x => queteAdaptative(x.q)), avant: lot[0].dehors, suite: suite.length, suiteNiveau: suite.length ? Math.min(...suite.map(x => x.reel)) : 0 };
}

/* ── Étapes ── */
/* Une quête qui en ouvre d'autres (leur critère : « Qa=X », X commencée) : sa première étape la démarre, puis viennent les quêtes ouvertes, puis la fin de X
   (Combat de rue et ses quatre « Régler le problème de… », Les derniers rescapés et ses six « Finir la quête… »). */
const queteOuvertePar = q => { const m = String(q.critere || "").match(/(?:^|&)\(?Qa=(\d+)\)?(?=&|$)/); return m ? Number(m[1]) : 0; };
let guideQuetesParNom = null;
const queteParNom = nom => {
  if (!guideQuetesParNom) { guideQuetesParNom = new Map(); ((referentielQuetes && referentielQuetes.regions) || []).forEach(r => r.succes.forEach(s => (s.quetes || []).forEach(q => guideQuetesParNom.set(q.nom, q)))); }
  return guideQuetesParNom.get(nom);
};
/* nom d'une quête dans les étapes, avec son rythme si elle se répète (une fois suffit au succès, mais pas plus d'une par jour ou par semaine) */
const QUETE_RYTHME = { 1: "quête journalière", 2: "quête hebdomadaire", 3: "quête répétable" };
const titreQuete = q => q.rep && QUETE_RYTHME[q.rep] ? q.nom + " (" + QUETE_RYTHME[q.rep] + ")" : q.nom;
function etapesQuetes(quetes, lieuDefaut, valider) {
  const pas = guidePas(), dans = new Set(quetes.map(q => q.id)), ouvertes = new Map();
  quetes.forEach(q => { const x = queteOuvertePar(q); if (x && x !== q.id && dans.has(x)) (ouvertes.get(x) || ouvertes.set(x, []).get(x)).push(q); });
  const etapesDe = q => {
    const obj = (q.etapes || []).flatMap(t => t.objectifs || []);
    const fini = () => { delete pas[q.id]; delete pas["d" + q.id]; delete pas["s" + q.id]; valider(q); };
    const besoin = (q.besoin || []).map(o => (o.qte > 1 ? o.qte + " " : "") + o.nom).join(", ");
    if (!obj.length) return [{ groupe: q.nom, titre: titreQuete(q), texte: "", lieu: lieuDefaut, coords: null, besoin, quete: q, valider: fini }];
    const deja = Math.min(Number(pas[q.id]) || 0, obj.length - 1);
    // pas encore commencée et donnée ailleurs que son premier objectif : d'abord aller voir le PNJ qui la donne
    const dep = q.depart, premier = obj[0];
    const debut = !deja && !pas["s" + q.id] && dep && !(premier.x === dep.x && premier.y === dep.y) ? [{ groupe: q.nom, titre: titreQuete(q), depart: true, besoin,
      texte: "Commencer la quête" + (dep.pnj ? " auprès de **" + dep.pnj + "**" : ""), sous: "", lieu: dep.carte || "", coords: [dep.x, dep.y], quete: q, valider: () => { pas["s" + q.id] = 1; } }] : [];
    return debut.concat(obj.slice(deja).map((o, i) => {
      const k = deja + i, place = o.x !== null && o.x !== undefined;
      // « Finir la quête X » validée : X est cochée aussi
      const m = String(o.texte || "").match(/^(?:Finir|Terminer) la quête\s*:?\s*\**(.+?)\**\s*$/), autre = m && queteParNom(m[1]);
      const suite = k < obj.length - 1 ? () => { pas[q.id] = k + 1; } : fini;
      return { groupe: q.nom, titre: titreQuete(q), texte: o.texte, sous: obj.length > 1 ? (k + 1) + " sur " + obj.length : "", lieu: o.carte || (place ? "" : o.deduit && o.deduit.l.length === 1 && !SQ_DOUTE.has(o.deduit.par) ? "sans doute " + o.deduit.l[0].carte : lieuDefaut), coords: place ? [o.x, o.y] : null,
        besoin: k === 0 && !debut.length ? besoin : "", quete: q, valider: autre && autre.id !== q.id ? () => { suite(); valider(autre); } : suite };
    }));
  };
  const vus = new Set(), res = [];
  const poser = q => {
    if (vus.has(q.id)) return;
    vus.add(q.id);
    const l = etapesDe(q), sous = ouvertes.get(q.id) || [];
    if (!sous.length) { res.push(...l); return; }
    // avant les quêtes qu'elle ouvre : la démarrer chez son PNJ (ses propres étapes « Régler le problème de… » viennent après)
    const ouvre = " : elle ouvre " + sous.map(x => "« " + x.nom + " »").join(", ");
    if (!Number(pas[q.id]) && !pas["d" + q.id] && l[0] && l[0].depart) { const s = l.shift(); res.push(Object.assign({}, s, { texte: s.texte + ouvre, valider: () => { s.valider(); pas["d" + q.id] = 1; } })); }
    else if (!Number(pas[q.id]) && !pas["d" + q.id]) res.push(Object.assign({}, l[0], { texte: "Commencer la quête « " + q.nom + " » : elle ouvre " + sous.map(x => "« " + x.nom + " »").join(", "), sous: "", valider: () => { pas["d" + q.id] = 1; } }));
    sous.forEach(poser);
    res.push(...l);
  };
  quetes.filter(q => !dans.has(queteOuvertePar(q)) || queteOuvertePar(q) === q.id).forEach(poser);
  quetes.forEach(poser);
  return res;
}
function etapesDonjon(d, faits) {
  const c = guideReperes().coords[d.id] || null;
  return d.succes.filter(s => !s.facultatif && !faits.has(s.id)).map(s => ({
    groupe: s.nom, titre: s.nom, texte: [descriptionSucces(s), toursDefi(s)].filter(Boolean).join(" "), lieu: d.nom, coords: c,
    valider: () => { const p = progEcriture(d.id); if (!p.succes.includes(s.id)) p.succes.push(s.id); }
  }));
}
function etapesMonstres(s, range) {
  return range.map(({ m, zone }) => ({ m, zone, autres: range.filter(x => zone && x.zone === zone).length - 1 })).map(({ m, zone, autres }) => ({
    groupe: m.nom, zone, titre: m.nom + (m.qte > 1 ? " ×" + m.qte : ""), texte: (s.description || "").replace(/les monstres suivants/i, "ce monstre"), img: m.img,
    lieu: zone ? texteZone(zone) : "Zone inconnue", enDonjon: enDonjonSeulement(m), aide: autres ? "Au même endroit : " + autres + (autres > 1 ? " autres monstres" : " autre monstre") + " de la liste" : "", coords: null,
    valider: () => {
      cochesSucces(s)[m.id] = true;
      if (s.monstres.every(x => cochesSucces(s)[x.id])) etatMonstres().faits[s.id] = true;
    }
  }));
}
/* ── Tous les objectifs à la portée du personnage ── */
function guideObjectifs() {
  const perso = persoReference(), out = [];
  if (!perso) return out;
  const niveau = Number(perso.niveau) || 0, R = guideReperes(), derniere = guideEtat().zones[perso.id] || "";
  const donjonTrop = id => { const d = referentiel && referentiel.donjons.find(x => x.id === id); return !!d && d.niveauMin > niveau; };
  // objectif demandé par « Faire maintenant » : gardé même au-dessus du niveau, hors saison ou en pause
  const c = guideEtat(), force = c.force[perso.id] && c.force[perso.id] === c.objectifs[perso.id] ? c.force[perso.id] : "";
  const donjons = calculerDonjons().immediats;
  if (force.startsWith("donjon:") && !donjons.some(x => "donjon:" + x.d.id === force)) {
    const d = referentiel && referentiel.donjons.find(x => "donjon:" + x.id === force), p = d && progressionDonjon(d);
    if (p && p.total && !p.tousCoches) donjons.push({ d, p });
  }
  donjons.forEach(({ d, p }) => {
    const total = d.succes.filter(s => !s.facultatif).length, reste = d.succes.filter(s => !s.facultatif && !p.coches.has(s.id)).length;
    if (!reste) return;
    out.push({ cle: "donjon:" + d.id, genre: "donjon", nom: d.nom, niveau: d.niveauOptimal || d.niveauMin || 0, total, fait: total - reste, unite: "succès", regions: [R.donjons[d.id]].filter(Boolean), d,
      etapes: () => etapesDonjon(d, p.coches),
      cases: () => d.succes.filter(s => !s.facultatif).map(s => ({ id: s.id, nom: s.nom, detail: [descriptionSucces(s), toursDefi(s)].filter(Boolean).join(" "), fait: p.coches.has(s.id), img: succesBossSeul(s) ? imageDonjon(d) : imageSucces(s), icone: () => miniatureSucces(s, d) })) });
  });
  ((referentielQuetes && referentielQuetes.monstres) || []).forEach(c => c.succes.forEach(s => {
    const voulu = force === "monstre:" + s.id;
    if (monstresTousCoches(s) || monstresSontSucces(s) || (!voulu && (s.niveau || 0) > niveau) || !s.monstres.length) return;
    if (!voulu && monstresSeulementEnDonjon(s).some(x => x.donjons.every(y => donjonTrop(y.id)))) return;
    const coches = etatMonstres().coches[s.id] || {}, restants = s.monstres.filter(m => !coches[m.id]);
    const tous = monstresParZone(s.monstres, derniere), range = tous.filter(x => !coches[x.m.id]), compte = {};
    range.forEach(x => { const r = regionZone(x.zone); if (r) compte[r] = (compte[r] || 0) + 1; });
    out.push({ cle: "monstre:" + s.id, genre: "monstre", nom: s.nom, niveau: s.niveau || 0, total: s.monstres.length, fait: s.monstres.length - restants.length, unite: "monstre", s,
      regions: Object.keys(compte).filter(r => compte[r] >= restants.length / 2).sort((a, b) => compte[b] - compte[a]), sansLieu: range.every(x => !x.zone), etapes: () => etapesMonstres(s, range),
      cases: () => tous.map(({ m, zone }) => ({ id: m.id, nom: m.nom + (m.qte > 1 ? " ×" + m.qte : ""), detail: zone ? texteZone(zone) : "Zone inconnue", enDonjon: enDonjonSeulement(m), fait: !!coches[m.id], img: m.img, icone: () => iconeMonstre(m.img, "moyenne") })) });
  }));
  const faites = quetesFaites();
  ((referentielQuetes && referentielQuetes.regions) || []).forEach(r => r.succes.forEach(s => {
    const p = progressionSuccesQuetes(s), voulu = force === "quete:" + s.id;
    const lot = p.termine ? null : lotDeQuetes(p.restantes, perso, faites, false) || (voulu ? lotDeQuetes(p.restantes, perso, faites, true) : null);
    if (!lot) return;
    const regions = regionsQuete(r.nom, lot.quetes[0]);
    out.push({ cle: "quete:" + s.id, genre: "quete", nom: s.nom, niveau: lot.niveau, adaptatif: lot.adaptatif, suite: lot.suite, suiteNiveau: lot.suiteNiveau, total: p.total, fait: p.nb, unite: "quête", regions, s, r, avant: lot.avant,
      etapes: () => etapesQuetes(lot.quetes, regions[0] || "", q => { faites[q.id] = true; }) });
  }));
  out.push(...guideParler());
  const mois = new Date().getMonth() + 1;
  return out.filter(o => o.cle === force || !o.regions.length || o.regions.some(r => !GUIDE_SAISONS[r] || GUIDE_SAISONS[r].includes(mois)));
}

/* ── Succès dont tout est fait sauf la dernière condition « Parler à … » : la récompense à aller chercher ──
   « D'Incarnam à Astrub » (Dofus Argenté) demande quatre succès, puis « Parler à Rathrosk » ; de même les dieux Enutrof, Sram, Xélor, Ecaflip,
   Osamodas, Volkaragnar (Dofus Forgelave), les reines des Kabombz. Seules les conditions sûres sont lues : succès (OA=) et quêtes finies (Qf=). */
let guidePnjCache = null;
function guidePnjLieux(nom) {                                // positions connues d'un PNJ : les points de départ de ses quêtes
  if (!guidePnjCache || guidePnjCache.ref !== referentielQuetes) {
    const m = new Map(), vu = q => { const d = q && q.depart; if (!d || !d.pnj) return; const l = m.get(d.pnj) || m.set(d.pnj, []).get(d.pnj); if (!l.some(x => x.x === d.x && x.y === d.y)) l.push(d); };
    ((referentielQuetes && referentielQuetes.regions) || []).forEach(r => r.succes.forEach(x => (x.quetes || []).forEach(vu)));
    ((referentielQuetes && referentielQuetes.autres) || []).forEach(vu);
    guidePnjCache = { ref: referentielQuetes, m };
  }
  return guidePnjCache.m.get(nom) || [];
}
function guideParler() {
  if (typeof ency === "undefined" || !ency || !ency.succes || typeof encyRenvois !== "function") return [];
  const tous = encyRenvois().succes, faites = quetesFaites(), out = [];
  Object.entries(ency.succes).forEach(([id, s]) => {
    const k = s.k || [], parler = k.filter(c => /^\(?BI=\d+\)?$/.test(String(c[0])) && /^Parler (à|au|aux) /i.test(c[1] || ""));
    if (!parler.length) return;
    const reste = k.filter(c => !parler.includes(c)), moi = tous.get(Number(id));
    const pret = reste.length > 0 && reste.every(c => {
      const t = String(c[0]).replace(/[()\s]/g, ""), oa = t.match(/^OA=(\d+)$/), qf = t.match(/^Qf=(\d+)$/);
      if (oa) { const x = tous.get(Number(oa[1])); return !!x && succesFait(x); }
      return !!qf && !!faites[qf[1]];
    });
    if (!pret || !moi || succesFait(moi)) return;
    const qui = parler[0][1], pnj = qui.replace(/^Parler (à|au|aux) /i, ""), lieux = guidePnjLieux(pnj), ici = lieux.length === 1 ? lieux[0] : null;
    const objets = ((s.r && s.r.objets) || []).map(o => o.nom), cle = "parler:" + id;
    out.push({ cle, genre: "parler", nom: s.n, niveau: 0, total: 1, fait: 0, unite: "étape", regions: [], recompense: objets, pnj, qui, carteId: ici ? ici.carteId : 0,
      s: { id: Number(id), nom: s.n, img: s.i },
      etapes: () => [{ groupe: s.n, titre: qui, texte: "Tout ce que demande « " + s.n + " » est fait : il ne reste qu'à **" + qui.charAt(0).toLowerCase() + qui.slice(1) + "**." + (objets.length ? " Récompense : **" + objets.join(", ") + "**." : ""),
        lieu: ici ? ici.carte || "" : "", coords: ici ? [ici.x, ici.y] : null, img: s.i, valider: () => { progActive().succes[id] = true; } }] });
  });
  return out;
}

/* ── Ce que l'objectif rapporte à l'Atelier : ressources encore manquantes laissées par ses monstres ── */
function guideBesoins() {
  const l = etat.metiers && Array.isArray(etat.metiers.liste) && etat.metiers.liste.length ? metiersPlan().feuilles.filter(f => f.reste > 0) : [];
  return new Map(l.map(f => [f.id, f.reste]));
}
function guideAtelier(o, besoins) {
  if (!besoins.size || typeof ency === "undefined" || !ency || o.genre === "quete") return [];
  const ids = o.genre === "donjon" ? encyRenvois().donjon[o.d.id] || [] : o.s.monstres.filter(m => !(etatMonstres().coches[o.s.id] || {})[m.id]).map(m => m.id), res = new Map();
  ids.forEach(i => ((ency.monstres[i] || {}).d || []).forEach(([obj, , taux, cond]) => {
    if (cond || !besoins.has(obj)) return;
    const a = res.get(obj);
    if (!a || a.taux < taux) res.set(obj, { id: obj, reste: besoins.get(obj), taux, monstre: ency.monstres[i].n });
  }));
  return [...res.values()].sort((a, b) => b.taux - a.taux);
}
/* ── Monstres d'autres succès à battre au même endroit ──
   g = guideChoisir() ; `etapeSeule` : seulement là où se passe l'étape affichée (petite fenêtre) */
/* Quête de donjon, ou dont une étape se passe en donjon : le donjon de l'étape en cours, sinon le premier traversé par la quête */
function donjonDeQuete(g) {
  const o = g && g.objectif;
  if (!o || o.genre !== "quete" || !referentiel) return null;
  const R = guideReperes(), de = carte => { const id = carte && R.parNom.get(norm(String(carte).split(" - ")[0])); return id ? referentiel.donjons.find(d => d.id === id) || null : null; };
  const ici = g.etape && de(g.etape.lieu);
  if (ici) return ici;
  const q = g.etape && g.etape.quete;
  for (const e of (q && q.etapes) || []) for (const x of e.objectifs || []) { const d = de(x.carte); if (d) return d; }
  return null;
}
/* Succès de ce donjon pas encore validés (pour les proposer avec la quête) */
function succesDonjonQuete(g) {
  const d = donjonDeQuete(g);
  if (!d || (d.niveauMin || 0) > niveauReference()) return { d: null, l: [] };
  const coches = progressionDonjon(d).coches;
  return { d, l: (d.succes || []).filter(s => !s.facultatif && !coches.has(s.id)) };
}
function guideCocherDonjon(id) {
  guideAppliquer(g => {
    const { d, l } = succesDonjonQuete(g), s = l.find(x => x.id === id);
    if (!d || !s) return "";
    const p = progEcriture(d.id); if (!(p.succes || []).includes(id)) p.succes = (p.succes || []).concat(id);
    return s.nom;
  });
}
function guideAuPassage(g, etapeSeule) {
  const o = g.objectif, niveau = niveauReference(), res = new Map(), coches = etatMonstres().coches;
  if (!o) return [];
  const R = guideReperes(), zones = new Set(o.genre === "quete" ? [g.etape && R.zones.has(g.etape.lieu) ? g.etape.lieu : ""] : o.genre === "monstre" ? (etapeSeule ? [g.etape] : g.etapes).map(e => e && e.zone) : []);
  zones.delete(""); zones.delete(undefined);
  const dq = o.genre === "quete" ? donjonDeQuete(g) : null, dj = o.genre === "donjon" ? o.d : dq;
  const ici = m => dj ? (m.donjons || []).some(z => z.id === dj.id) : m.zones.some(z => zones.has(z));
  ((referentielQuetes && referentielQuetes.monstres) || []).forEach(c => c.succes.forEach(s => {
    if ((o.genre === "monstre" && s.id === o.s.id) || monstresTousCoches(s) || monstresSontSucces(s) || (s.niveau || 0) > niveau) return;
    const faits = coches[s.id] || {}, reste = s.monstres.filter(m => !faits[m.id]);
    reste.forEach(m => {
      if (!ici(m)) return;
      const a = res.get(m.id) || { id: m.id, m, zone: dj ? dj.nom : m.zones.find(z => zones.has(z)), succes: [], reste: 99 };
      a.succes.push(s); a.reste = Math.min(a.reste, reste.length);
      res.set(m.id, a);
    });
  }));
  return [...res.values()].sort((a, b) => a.reste - b.reste || b.succes.length - a.succes.length || a.m.nom.localeCompare(b.m.nom, "fr"));      // les succès les plus avancés d'abord
}
function guidePassage(id) {
  const vue = guideVue;
  guideAppliquer(g => {
    const x = guideAuPassage(g).find(y => y.id === id);
    if (!x) return "";
    x.succes.forEach(s => { const c = cochesSucces(s); c[id] = true; if (s.monstres.every(y => c[y.id])) etatMonstres().faits[s.id] = true; });
    return x.m.nom;
  }, vue);
}
/* ── Les autres personnages qui n'ont pas fini cet objectif et peuvent le faire ── */
function guideManqueAussi(o) {
  return etat.groupe.filter(p => {
    if (p.id === guidePerso() || (Number(p.niveau) || 0) < (o.genre === "donjon" ? o.d.niveauMin : o.adaptatif ? Math.min(...o.s.quetes.map(q => q.niveau || 0)) : o.niveau)) return false;
    const pr = progressionDe(p.id);
    if (o.genre === "donjon") { const f = (pr.donjons[o.d.id] || {}).succes || []; return o.d.succes.some(s => !s.facultatif && !f.includes(s.id)); }
    if (o.genre === "monstre") return !pr.monstresSucces.faits[o.s.id];
    if (o.genre === "parler") return !(pr.succes || {})[o.s.id];
    const c = classeDe(p.classe), g = new Set(c ? [c.breed] : []);
    return o.s.quetes.some(q => quetePertinente(q, g) && !pr.quetes[q.id]);
  });
}

/* ── Ordre des objectifs (choix de l'utilisateur) : du plus facile au plus dur, et tout ce qui est sur place à la suite ──
   Tranche de niveaux par tranche de niveaux ; dans une tranche, on finit une région (donjons, monstres et quêtes mêlés) avant de passer à une autre,
   en commençant par celle où le personnage se trouve, sinon par celle où il reste le plus à faire. */
const GUIDE_TRANCHE = 20;
const guideTranche = o => Math.max(1, Math.ceil((o.niveau || 0) / GUIDE_TRANCHE));
function guideOrdonner(liste, derniere) {
  const res = [], attend = o => (o.avant && o.avant.length) || o.sansLieu || !o.regions.length ? 1 : 0;       // une quête à finir avant, ou un lieu inconnu : en fin de tranche
  const parNiveau = (x, y) => x.niveau - y.niveau || (y.fait > 0) - (x.fait > 0) || (x.total - x.fait) - (y.total - y.fait) || (x.genre === "donjon" && y.genre === "donjon" ? (Number(x.d.difficulte) || 3) - (Number(y.d.difficulte) || 3) : 0) || x.nom.localeCompare(y.nom, "fr");
  let ici = derniere;
  // la région en cours passe d'abord tant qu'il y reste quelque chose à ton niveau, quelle que soit la tranche
  const niveau = niveauReference();
  if (derniere) {
    const surPlace = liste.filter(o => !attend(o) && o.regions.includes(derniere) && (o.niveau || 0) <= niveau).sort(parNiveau);
    surPlace.forEach(o => { o.lieu = derniere; o.autour = surPlace.length - 1; });
    res.push(...surPlace);
    liste = liste.filter(o => !surPlace.includes(o));
  }
  [...new Set(liste.map(guideTranche))].sort((a, b) => a - b).forEach(n => {
    const tranche = liste.filter(o => guideTranche(o) === n);
    let reste = tranche.filter(o => !attend(o));
    while (reste.length) {
      if (!reste.some(o => o.regions.includes(ici))) {
        const compte = {};
        reste.forEach(o => { compte[o.regions[0]] = (compte[o.regions[0]] || 0) + 1; });
        ici = Object.keys(compte).sort((a, b) => compte[b] - compte[a] || a.localeCompare(b, "fr"))[0];
      }
      const lot = reste.filter(o => o.regions.includes(ici)).sort(parNiveau);
      lot.forEach(o => { o.lieu = ici; o.autour = lot.length - 1; });
      res.push(...lot);
      reste = reste.filter(o => !lot.includes(o));
    }
    res.push(...tranche.filter(attend).sort(parNiveau).map(o => Object.assign(o, { lieu: o.regions[0] || "", autour: 0 })));
  });
  return res;
}
function guideClasser(liste) {
  const besoins = guideBesoins(), derniere = guideEtat().zones[guidePerso()] || "";
  liste.forEach(o => { o.memeRegion = !!derniere && o.regions.includes(derniere); o.atelier = guideAtelier(o, besoins); });
  return guideOrdonner(liste, derniere);
}
const guideTexteNiveau = o => o.adaptatif ? "s'adapte à ton niveau" : o.niveau ? "niveau " + o.niveau : "";
/* Ce que dit l'Assistant : la raison du choix, entourée d'une phrase d'ambiance (même phrase toute la journée pour un même objectif) */
const PAROLES_DEBUT = {
  donjon: ["Une porte de donjon grince quelque part, et elle t'attend.", "J'ai entendu le boss ronfler d'ici : c'est le moment.", "Une clé tinte au fond de ton sac… je crois savoir laquelle."],
  monstre: ["Les herbes hautes frémissent : du gibier pour ta collection !", "Une rumeur de taverne parle de créatures à traquer.", "Ton carnet de chasse réclame de nouvelles pages."],
  quete: ["Un parchemin vient de glisser jusqu'à tes bottes.", "Un villageois t'a fait signe en passant : il a besoin d'un héros.", "Les PNJ murmurent ton nom dans les auberges…"],
  parler: ["Quelqu'un t'attend avec un cadeau, et il commence à s'impatienter.", "Ta récompense est prête : il ne manque plus que toi.", "Bravo, le plus dur est fait ! Un dernier détour et c'est dans la poche."]
};
const PAROLES_FIN = ["Que la Déesse Eniripsa veille sur tes points de vie !", "Emporte quelques pains, la route est longue.", "Iop lui-même serait jaloux de ta détermination.", "Et si ça tourne mal, Ecaflip t'enverra un peu de chance.", "Je garde ta place au coin du feu."];
function guideParole(o) {
  const graine = [...(o.cle + new Date().toDateString())].reduce((n, c) => (n * 31 + c.charCodeAt(0)) >>> 0, 7), debut = PAROLES_DEBUT[o.genre] || PAROLES_DEBUT.quete;
  return debut[graine % debut.length] + " " + guideRaison(o) + " " + PAROLES_FIN[(graine >>> 3) % PAROLES_FIN.length];
}
function guideRaison(o) {
  if (o.genre === "parler") return "Tu as fini tout ce que demande « " + o.nom + " » : il ne reste qu'à aller voir " + o.pnj + (o.recompense.length ? " pour récupérer ta récompense (" + o.recompense.join(", ") + ")" : "") + ".";
  const niveau = niveauReference(), reste = o.total - o.fait, r = [], c = guideEtat();
  if (c.force[guidePerso()] === o.cle) r.push(o.niveau > niveau ? "c'est toi qui l'as choisi, mais il est de niveau " + o.niveau + " : fais-toi aider" : "c'est toi qui l'as choisi");
  else if (o.adaptatif) r.push("ses combats s'adaptent à ton niveau");
  else r.push(o.niveau > niveau ? "c'est un peu au-dessus de ton niveau (" + o.niveau + ")" : o.premier ? "c'est le plus facile qu'il te reste (niveau " + o.niveau + ")" : "c'est de niveau " + o.niveau);
  if (o.fait) r.push(reste === 1 ? "il ne reste plus qu'" + ({ donjon: "un succès", monstre: "un monstre", quete: "une quête" })[o.genre] : "tu en as déjà fait " + o.fait + " sur " + o.total);
  if (o.memeRegion) r.push("tu restes dans la même région (" + guideEtat().zones[guidePerso()] + ")");
  else if (o.autour > 1) r.push("il y a " + o.autour + " autres objectifs de ce niveau au même endroit (" + o.lieu + ")");
  if (o.atelier && o.atelier.length) r.push("il donne de quoi avancer dans ton Atelier");
  const t = r.length > 1 ? r.slice(0, -1).join(", ") + " et " + r[r.length - 1] : r[0];
  return t.charAt(0).toUpperCase() + t.slice(1) + ".";
}
/* L'objectif en cours : celui déjà retenu tant qu'il reste à faire, sinon le mieux noté parmi ceux qui n'ont pas été passés aujourd'hui */
function guideChoisir() {
  if (typeof szMode === "function" && szMode()) return szChoisir();       // Assistant par sous-zone (42-sous-zones.js)
  const c = guideEtat(), id = guidePerso(), envie = c.envie || "";
  const exclus = guideExclus(), tous = guideClasser(guideObjectifs()).filter(o => !exclus.includes(o.cle)), liste = tous.filter(o => !envie || o.genre === envie);
  if (tous.length) tous[0].premier = true;
  let o = liste.find(x => x.cle === c.objectifs[id]);
  if (o && o.genre === "donjon" && c.force[id] !== o.cle && progressionDonjon(o.d).semaine) { delete c.objectifs[id]; o = null; }
  // quêtes : le lot en cours est fini, la suite du succès est plus difficile et attend son tour
  if (o && guideLot && guideLot.id === id && guideLot.cle === o.cle && guideLot.tranche < guideTranche(o) && c.force[id] !== o.cle && !o.regions.includes(c.zones[id])) { delete c.objectifs[id]; o = null; }
  if (!o && liste.length) {
    o = guideOrdreReporte(liste)[0];
    c.objectifs[id] = o.cle; sauver();
  }
  guideLot = o ? { id, cle: o.cle, tranche: guideTranche(o) } : null;
  const niveauFini = guideNiveauFini(tous);
  if (!o) return { objectif: null, tous, liste, niveauFini };
  if (guideCle !== id + o.cle) { guideCle = id + o.cle; guideVue = 0; }
  const etapes = o.etapes();
  guideVue = Math.max(0, Math.min(guideVue, etapes.length - 1));
  return { objectif: o, etapes, etape: etapes[guideVue] || null, tous, liste, niveauFini };
}
/* Presque plus rien autour du niveau enregistré : le personnage a sûrement progressé sans que son niveau soit mis à jour.
   La question ne revient pas pour un niveau déjà confirmé (« niveaux » : niveau confirmé par personnage). */
const GUIDE_FIN_NIVEAU = 2;
const guideMarge = niveau => Math.max(10, niveau * 0.15);      // écart en dessous duquel un contenu est « à ton niveau »
function guideNiveauFini(tous) {
  const niveau = niveauReference();
  if (!niveau || niveau >= 200 || guideEtat().niveaux[guidePerso()] === niveau) return false;
  return tous.filter(o => niveau - o.niveau <= guideMarge(niveau)).length <= GUIDE_FIN_NIVEAU;
}
function guideNiveau(valeur) {
  const p = persoReference(), n = Math.floor(Number(valeur));
  if (!p || !(n >= 1 && n <= 200)) return false;
  const c = guideEtat();
  if (n === Number(p.niveau)) c.niveaux[p.id] = n;            // « toujours ce niveau » : on ne redemande pas
  else {
    p.niveau = n;
    if (n < 200) p.omega = 0;
    delete c.niveaux[p.id]; delete c.objectifs[p.id]; delete c.passes.liste[p.id];
    sauverMaintenant(); afficherGroupe(); afficherGroupeAccueil(); rafraichirProgression();
    return true;
  }
  sauver(); afficherConseiller();
  return true;
}
function blocNiveau() {
  const p = persoReference(), b = el("form", "as-niveau"), champ = document.createElement("input");
  champ.type = "number"; champ.min = 1; champ.max = 200; champ.value = p.niveau; champ.setAttribute("aria-label", "Niveau actuel de " + (p.nom || "ce personnage"));
  const maj = el("button", "bouton", "Mettre à jour"), garder = boutonEncy("Toujours niveau " + p.niveau, () => guideNiveau(p.niveau), "bouton-petit");
  maj.type = "submit";
  b.append(el("p", "", "Tu es presque au bout du contenu de niveau " + p.niveau + " : " + (p.nom || "ton personnage") + " a sûrement progressé. Quel est son niveau maintenant ?"), champ, maj, garder);
  b.addEventListener("submit", ev => { ev.preventDefault(); if (!guideNiveau(champ.value)) champ.focus(); });
  return b;
}

/* ── Actions (page de l'Assistant et petite fenêtre) ── */
function guidePasser() {
  const c = guideEtat(), id = guidePerso(), cle = c.objectifs[id];
  if (cle) {
    // la file vue à l'écran : l'objectif en cours, puis « À suivre » ; il passe juste derrière le premier de « À suivre »
    const suivant = guideOrdreReporte(guideChoisir().liste).find(o => o.cle !== cle), apres = suivant ? suivant.cle : "";
    const passes = guidePasses().filter(x => x.cle !== cle);
    if (apres) passes.push({ cle, apres });
    c.passes.liste[id] = passes;
  }
  delete c.objectifs[id];
  sauver(); afficherConseiller();
}
function guidePrendre(cle) {
  const c = guideEtat(), id = guidePerso();
  c.objectifs[id] = cle;
  c.passes.liste[id] = guidePasses().filter(x => x.cle !== cle);
  sauver(); afficherConseiller();
}
/* petite = true : on reste sur la page en cours (Encyclopédie) et la petite fenêtre s'ouvre sur cet objectif */
function guideFaire(cle, petite) {
  const c = guideEtat(), id = guidePerso();
  c.envie = ""; c.force[id] = cle;
  c.exclus[id] = guideExclus().filter(x => x !== cle);
  guidePrendre(cle);
  if (!petite) { aller("conseiller"); return; }
  ouvrirGuide();
}
function guideExclure() {
  const c = guideEtat(), id = guidePerso(), cle = c.objectifs[id];
  if (cle && !guideExclus().includes(cle)) guideExclus().push(cle);
  delete c.objectifs[id];
  sauver(); afficherConseiller();
}
function guideReprendre(cle) { guideEtat().exclus[guidePerso()] = guideExclus().filter(x => x !== cle); sauver(); afficherConseiller(); }
const guideValider = () => guideAppliquer(g => { g.etape.valider(); return g.etape.titre; });
const guideToutValider = () => guideAppliquer(g => { g.etapes.forEach(e => e.valider()); return g.objectif.nom; });
/* Toutes les étapes de la quête affichée : la quête est finie d'un coup */
const etapesDeQuete = g => g.etape && g.etape.quete ? g.etapes.filter(e => e.quete && e.quete.id === g.etape.quete.id) : [];
const guideQueteFinie = () => guideAppliquer(g => { const l = etapesDeQuete(g); if (!l.length) return ""; l.forEach(e => e.valider()); return g.etape.quete.nom || g.etape.titre; });
/* Coche ou décoche un succès du donjon, ou un monstre du succès */
function guideCocher(id) {
  guideAppliquer(g => {
    const o = g.objectif, x = o.cases && o.cases().find(y => y.id === id);
    if (!x) return "";
    if (o.genre === "donjon") {
      const p = progEcriture(o.d.id);
      p.succes = x.fait ? p.succes.filter(y => y !== id) : p.succes.concat(id);
    } else {
      const c = cochesSucces(o.s);
      if (x.fait) delete c[id]; else c[id] = true;
      if (o.s.monstres.every(y => c[y.id])) etatMonstres().faits[o.s.id] = true;
    }
    return x.nom;
  });
}
function guideAppliquer(action, vue) {
  const g = guideChoisir();
  if (!g.etape) return;
  const c = guideEtat(), id = guidePerso(), avant = { progression: JSON.stringify(etat.progression), pas: JSON.stringify(guidePas()), objectif: g.objectif.cle, perso: id };
  avant.texte = action(g);
  if (!avant.texte) return;
  if (g.objectif.regions.length) c.zones[id] = g.objectif.regions.includes(c.zones[id]) ? c.zones[id] : g.objectif.regions[0];
  guideVue = vue || 0;
  propagerProgression();
  guideAnnulation = { ...avant, apres: JSON.stringify(etat.progression) };
  guideSuite();
}
/* L'Assistant et la petite fenêtre répondent tout de suite ; l'enregistrement et les autres pages suivent, une seule fois pour plusieurs clics rapprochés */
let guideMinuteur = null;
function guideSuite() {
  afficherConseiller();
  sauver(); synchroSolution();
  clearTimeout(guideMinuteur);
  guideMinuteur = setTimeout(rafraichirProgression, 350);
}
function guidePeutAnnuler() { const a = guideAnnulation; return !!a && a.perso === guidePerso() && a.apres === JSON.stringify(etat.progression); }
function guideAnnuler() {
  if (!guidePeutAnnuler()) return;
  const a = guideAnnulation, c = guideEtat();
  guideAnnulation = null;
  etat.progression = JSON.parse(a.progression);
  c.pas[a.perso] = JSON.parse(a.pas);
  c.objectifs[a.perso] = a.objectif;
  guideVue = 0;
  noterInstantaneProgression();
  guideSuite();
}
function guideAvancer(n) { guideVue += n; afficherConseiller(); }
function actionGuide(a) {
  equipeDepuisGuide = true;                                // un Duo validé d'ici pose sa question dans la petite fenêtre
  try { actionDuGuide(a); } finally { equipeDepuisGuide = false; }
}
function actionDuGuide(a) {
  if (a === "fait") guideValider();
  else if (a === "prec") guideAvancer(-1);
  else if (a === "suiv") guideAvancer(1);
  else if (a === "autre") guidePasser();
  else if (a === "niveau") aller("conseiller");
  else if (/^equipe:\d+:[\d,]*$/.test(a)) equipeReponseGuide(a.slice(7));
  else if (/^histo:\d+$/.test(a)) actionHistorique(Number(a.slice(6)));
  else if (/^coche:\d+$/.test(a)) guideCocher(Number(a.slice(6)));
  else if (/^passage:\d+$/.test(a)) guidePassage(Number(a.slice(8)));
  else if (/^sdonjon:\d+$/.test(a)) guideCocherDonjon(Number(a.slice(8)));
  else if (a === "tout") guideToutValider();
  else if (a === "sz-suivante") { const g = guideChoisir(); if (g.zone && g.zone.suivante) szAller(g.zone.suivante); }
  else if (a === "quete") guideQueteFinie();
  else if (a === "solution") { const g = guideChoisir(); if (g.etape && g.etape.quete) ouvrirSolution(g.etape.quete, g.objectif.s, [g.etape.quete]); }
  else if (a === "annuler") guideAnnuler();
  else if (a === "ferme") { guideOuvert = false; guideEnvoye = ""; equipeQuestions = equipeQuestions.filter(q => !q.guide); }
}
function ouvrirGuide() {
  if (!pont) { etatLiaison("Cette fenêtre ne s'ouvre que depuis Compagnon lancé normalement"); return; }
  guideOuvert = true;
  guideEnvoye = JSON.stringify(donneesGuide(guideChoisir()));
  envoyer("guide-ouvrir:" + guideEnvoye);
}
function donneesGuide(g) {
  const o = g.objectif, e = g.etape, d = { theme: document.body.dataset.theme || "ardoise", annuler: guidePeutAnnuler(), equipe: equipeDonneesGuide(), historique: donneesHistorique(), niveau: g.niveauFini ? niveauReference() : 0, zone: g.zone ? szDonneesGuide(g) : null };
  if (!o || !e) return { ...d, vide: g.zone && g.zone.id ? "Plus rien de faisable maintenant dans « " + g.zone.nom + " »." : "Plus rien à proposer pour " + ((persoReference() || {}).nom || "ce personnage") + "." };
  const img = e.img || imageObjectif(o), locale = sourcesImage;
  const passage = guideAuPassage(g, true).slice(0, 7).map(x => ({ id: x.id, nom: x.m.nom, detail: "compte pour « " + x.succes.map(s => s.nom).join(" », « ") + " »", img: locale(x.m.img), enDonjon: "" }));
  const conseil = o.genre === "donjon" ? encyBoss(o.d.id).slice(0, 2).map((b, i, l) => (l.length > 1 ? b.nom + " : " : "") + conseilBoss(b)).join(" · ") : "";
  // succès réunis par combat dans la petite fenêtre : { t, ids, detail }
  const combats = (dj, l) => { const r = dj && l.length ? ensembleDonjon(dj, l) : null; return r ? r.combats.map(c => ({ t: c.t, ids: c.succes.map(s => s.id), detail: [...c.notes, ...r.pourquoi].join("\n") })) : null; };
  const aFaire = o.genre === "donjon" && o.cases ? new Set(o.cases().filter(x => !x.fait).map(x => x.id)) : new Set();
  return { ...d, passage, conseil, nommes: o.genre === "donjon", combats: o.genre === "donjon" ? combats(o.d, o.d.succes.filter(s => aFaire.has(s.id))) : null, cases: o.cases ? o.cases().map(x => ({ id: x.id, nom: x.nom, detail: x.detail, fait: x.fait, img: locale(x.img), enDonjon: x.enDonjon ? locale(imageEnDonjon()) : "" })) : [], objectif: o.nom, genre: GUIDE_GENRES[o.genre], fait: o.fait, total: o.total, titre: e.titre, texte: e.texte || "", sous: e.sous || "", lieu: e.lieu || "", coords: e.coords, besoin: e.besoin || "",
    quete: e.quete ? { id: e.quete.id, page: GUIDES_QUETES[e.quete.id] || "", plusieurs: etapesDeQuete(g).length > 1 } : null,
    tout: !o.cases,
    donjon: (sd => sd.l.length ? { nom: sd.d.nom, combats: combats(sd.d, sd.l), cases: sd.l.map(s => ({ id: s.id, nom: s.nom, detail: [descriptionSucces(s), toursDefi(s)].filter(Boolean).join(" "), fait: false, img: locale(succesBossSeul(s) ? imageDonjon(sd.d) : imageSucces(s)) })) } : null)(succesDonjonQuete(g)),
    index: guideVue, nombre: g.etapes.length, img: locale(img), enDonjon: e.enDonjon ? locale(imageEnDonjon()) : "" };
}
function synchroGuide(g) {
  if (!guideOuvert) return;
  const t = JSON.stringify(donneesGuide(g));
  if (t === guideEnvoye) return;
  guideEnvoye = t;
  envoyer("guide-sync:" + t);
}

/* ── Page de l'Assistant ── */
const imageObjectif = o => o.genre === "donjon" ? imageDonjon(o.d) : o.s.img;
const iconeObjectif = (o, taille) => o.genre === "donjon" ? iconeDonjon(o.d, taille) : iconeSucces(o.s, taille);
function ouvrirFicheObjectif(o) {
  if (o.hors) { ouvrirSolution(o.s.quetes[0], null, o.s.quetes); return; }      // quête hors succès : sa solution
  encyHistorique = [];
  if (o.genre === "donjon") ouvrirFicheEncy("donjons", o.d.id);
  else if (o.genre === "monstre") ouvrirFicheEncy("succes", o.s.id);
  else ouvrirFicheEncy("succes", o.s.id);      // ses quêtes y sont listées
}
function ouvrirAssistant() {                    // ouverture de l'onglet : les régions viennent de l'Encyclopédie, lue une seule fois
  if (!encyDemande) { encyDemande = true; envoyer("encyclopedie-lire"); guideAttente = setTimeout(() => { encyLu = true; afficherConseiller(); }, 3000); }
  afficherConseiller();
}
function afficherConseiller() {
  const reco = document.getElementById("reco"), bulle = document.getElementById("assistant-texte");
  if (!reco) return;
  const visible = document.getElementById("conseiller").classList.contains("visible");
  if (!visible && !guideOuvert) return;
  if (!referentiel || !referentielQuetes || !etat.groupe.length) {
    bulle.textContent = etat.groupe.length ? majAutoEnCours ? "Je dépoussière les vieux grimoires du Monde des Douze : encore une minute, et je te propose une aventure." : "Il me manque la liste des donjons et des quêtes : lance leur import dans les Paramètres." : "Ajoute tes personnages (Paramètres, Mon groupe) pour que je te trouve un objectif à ta portée.";
    reco.replaceChildren();
    return;
  }
  if (!encyLu) { bulle.textContent = "Un instant, je feuillette l'Encyclopédie à la lueur d'une chandelle…"; reco.replaceChildren(); return; }
  clearTimeout(guideAttente);
  const g = guideChoisir();
  synchroGuide(g);
  if (!visible) return;
  const o = g.objectif, e = g.etape, envie = guideEtat().envie || "";
  const choix = el("select", "as-envie");
  choix.setAttribute("aria-label", "Type d'objectif proposé");
  choix.append(new Option("Tous les contenus", ""), new Option("Donjons", "donjon"), new Option("Succès de monstres", "monstre"), new Option("Quêtes", "quete"));
  choix.value = envie;
  choix.addEventListener("change", () => { guideEtat().envie = choix.value; sauver(); afficherConseiller(); });
  if (typeof szMode === "function" && szMode()) choix.title = "Par sous-zone : choisir un type t'emmène dans la sous-zone la plus proche qui en a";
  const annuler = guidePeutAnnuler() ? boutonEncy("Annuler « " + guideAnnulation.texte + " »", guideAnnuler, "as-lien", "Revenir sur la dernière validation") : null;
  const pied = el("div", "as-pied");
  if (!o || !e) {
    majReplique();
    pied.append(choix, szChoixMode());
    if (annuler) pied.append(annuler);
    if (szMode()) { szPoser(reco, g, [], pied); return; }
    reco.className = "";
    reco.replaceChildren(el("p", "vide", envie ? "Plus rien à ta portée dans cette catégorie pour l'instant." : "Plus rien à ta portée pour l'instant : bravo !"), ...(g.niveauFini ? [blocNiveau()] : []), pied, ...[blocEcartes()].filter(Boolean), blocHistorique());
    return;
  }
  bulle.textContent = guideParole(o);
  // objectif
  const tete = el("div", "as-objectif"), titre = el("div", "as-titre");
  titre.append(el("small", "", [GUIDE_GENRES[o.genre], guideTexteNiveau(o), o.regions[0] || ""].filter(Boolean).join(" · ")), el("h2", "", o.nom));
  const jauge = el("div", "jauge"), rempli = document.createElement("span");
  rempli.style.width = (100 * o.fait / o.total) + "%"; jauge.appendChild(rempli);
  const ligne = el("div", "as-jauge");
  ligne.append(jauge, el("span", "", o.fait + " / " + o.total));
  titre.append(ligne);
  if (o.genre === "donjon" && e.coords) { const p = el("p", "as-lieu", "Y aller : "); p.append(boutonCoord(e.coords[0], e.coords[1])); titre.append(p); }
  tete.append(iconeObjectif(o, "grande"), titre);
  // donjon et monstres : tout est affiché, un clic coche ou décoche ; quêtes : l'étape en cours
  const cases = o.cases ? o.cases() : null, grille = el("div", "as-cases");
  (cases || []).forEach(x => {
    const b = el("button", "as-case" + (x.fait ? " fait" : "")), t = el("span", "as-case-texte"), ic = x.icone();
    b.type = "button"; b.setAttribute("aria-pressed", String(x.fait)); b.title = x.fait ? "Cliquer pour décocher" : "Cliquer quand c'est fait";
    const nom = el("strong", "", x.nom);
    if (x.enDonjon) nom.append(iconeEnDonjon());
    t.append(nom);
    if (x.detail) t.append(el("small", "", x.detail));
    if (ic) b.append(ic);
    b.append(t, el("span", "as-coche", "✓"));
    b.addEventListener("click", () => guideCocher(x.id));
    grille.append(b);
  });
  // ce qu'il faut savoir avant d'y aller
  const infos = [], elements = o.genre === "donjon" ? blocElements(o.d) : null, autres = guideManqueAussi(o);
  if (elements) infos.push(elements);
  const conseils = o.genre === "donjon" ? blocConseils(o.d, false) : null, ensemble = o.genre === "donjon" ? blocEnsemble(o.d, false) : null;
  if (ensemble) infos.push(ensemble);
  if (conseils) infos.push(conseils);
  if (o.atelier.length) {
    const p = el("p", "as-info", "Pour ton Atelier : ");
    o.atelier.slice(0, 3).forEach((x, i) => { if (i) p.append(", "); p.append(el("strong", "", x.reste + " × " + (encyObjet(x.id) || { nom: "ressource" }).nom), " (" + x.monstre + ", " + texteTaux(x.taux, x.taux) + ")"); });
    if (o.atelier.length > 3) p.append(" et " + (o.atelier.length - 3) + " autre" + (o.atelier.length > 4 ? "s" : "") + " ressource" + (o.atelier.length > 4 ? "s" : ""));
    infos.push(p);
  }
  if (o.suite) infos.push(el("p", "as-info", "Ensuite, " + (o.suite > 1 ? "les " + o.suite + " autres quêtes" : "la dernière quête") + " de ce succès : " + (o.suiteNiveau > o.niveau ? "niveau " + o.suiteNiveau + (o.suite > 1 ? " et plus" : "") : "d'autres conditions à remplir d'abord") + ". Je te " + (o.suite > 1 ? "les" : "la") + " proposerai le moment venu."));
  if (autres.length) { const p = el("p", "as-info", "Il manque aussi à " + (autres.length > 3 ? autres.length + " de tes personnages" : autres.map(x => x.nom || "un personnage").join(", ").replace(/, ([^,]*)$/, " et $1")) + "."); p.title = autres.map(x => x.nom + " (niv. " + x.niveau + ")").join(", "); infos.push(p); }
  // monstres d'autres succès au même endroit
  const passage = guideAuPassage(g), blocPassage = el("section", "as-passage");
  if (passage.length) {
    const ligneP = el("div", "as-cases"), montrer = l => l.forEach(x => {
      const b = el("button", "as-case"), t = el("span", "as-case-texte"), nom = el("strong", "", x.m.nom + (x.m.qte > 1 ? " ×" + x.m.qte : ""));
      b.type = "button"; b.title = "Cliquer quand c'est fait";
      t.append(nom, el("small", "", x.succes.map(s => s.nom).join(", ") + (x.reste === 1 ? " (le dernier !)" : "") + (zonesPassage > 1 ? " · " + x.zone : "")));
      b.append(iconeMonstre(x.m.img, "moyenne"), t, el("span", "as-coche", "✓"));
      b.addEventListener("click", () => guidePassage(x.id));
      ligneP.append(b);
    }), zonesPassage = new Set(passage.map(x => x.zone)).size;
    blocPassage.append(el("h3", "", "Tant que tu es ici"), el("p", "note", "Ces monstres comptent pour d'autres succès" + (zonesPassage === 1 ? " : " + passage[0].zone : "") + "."), ligneP);
    montrer(passage.slice(0, 6));
    if (passage.length > 6) blocPassage.append(boutonEncy("Voir les " + (passage.length - 6) + " autres", ev => { ev.currentTarget.remove(); montrer(passage.slice(6)); }, "as-lien"));
  }
  // quête de donjon : les succès du donjon à faire en même temps
  const sd = succesDonjonQuete(g);
  if (sd.l.length) {
    const ligneD = el("div", "as-cases");
    sd.l.forEach(s => {
      const b = el("button", "as-case"), t = el("span", "as-case-texte");
      b.type = "button"; b.title = "Cliquer quand c'est fait";
      t.append(el("strong", "", s.nom), el("small", "", [descriptionSucces(s), toursDefi(s)].filter(Boolean).join(" ")));
      b.append(miniatureSucces(s, sd.d), t, el("span", "as-coche", "✓"));
      b.addEventListener("click", () => guideCocherDonjon(s.id));
      ligneD.append(b);
    });
    blocPassage.prepend(el("h3", "", "Succès du donjon : " + sd.d.nom), el("p", "note", "Cette quête passe par ce donjon : profites-en pour ces succès."), ligneD);
  }
  const etape = el("div", "as-etape"), haut = el("div", "as-etape-tete");
  haut.append(el("small", "", (guideVue ? "Étape suivante" : "Étape en cours") + (e.sous ? " · " + e.sous : "")));
  if (g.etapes.length > 1) {
    const nav = el("span", "as-nav"), prec = boutonEncy("‹", () => guideAvancer(-1), "", "Étape précédente"), suiv = boutonEncy("›", () => guideAvancer(1), "", "Voir l'étape suivante");
    prec.disabled = !guideVue; suiv.disabled = guideVue >= g.etapes.length - 1;
    nav.append(prec, suiv); haut.append(nav);
  }
  const corps = el("div", "as-etape-corps"), texte = el("div", "as-etape-texte");
  texte.append(el("strong", "", e.titre));
  if (e.texte) { const p = el("p", ""); texteGras(p, e.texte); texte.append(p); }
  if (e.besoin) texte.append(el("p", "note", "À prévoir : " + e.besoin));
  if (e.lieu || e.coords) { const p = el("p", "as-lieu", e.lieu ? e.lieu + " " : ""); if (e.coords) p.append(boutonCoord(e.coords[0], e.coords[1])); texte.append(p); }
  corps.append(texte);
  etape.append(haut, corps);
  if (o.avant && o.avant.length) { const n = nomQueteGuide(o.avant[0]); if (n) etape.append(el("p", "note", "À finir avant : « " + n + " ».")); }
  // boutons
  const actions = el("div", "as-actions");
  actions.append(cases ? boutonEncy("Tout valider", guideToutValider, "bouton", "Cocher tout ce qui reste et passer à l'objectif suivant") : boutonEncy("C'est fait", guideValider, "bouton", "Valider cette étape et passer à la suivante"), boutonEncy("Autre chose", guidePasser, "bouton-petit", "Passer au suivant : celui-ci recule d’un rang et revient juste après"), boutonEncy("Ne plus proposer", guideExclure, "bouton-petit", "Écarter cet objectif pour ce personnage ; tu pourras le reprendre en bas de la page"),
    boutonEncy("⧉ Garder sur le jeu", ouvrirGuide, "bouton-petit", "Affiche l'étape en cours dans une petite fenêtre par-dessus le jeu"));
  if (o.genre === "donjon" && o.d.trousseau !== false) actions.append(boutonEncy("Fait cette semaine", () => { progEcriture(o.d.id).semaine = true; delete guideEtat().force[guidePerso()]; sauver(); afficherBibliotheque(); }, "bouton-petit", "Le donjon reviendra après la remise à zéro hebdomadaire"));
  if (etapesDeQuete(g).length > 1) actions.append(boutonEncy("Quête finie", guideQueteFinie, "bouton-petit", "Valider toutes les étapes de cette quête d'un coup"));
  if (!cases && g.etapes.length > 1) actions.append(boutonEncy("Tout valider", guideToutValider, "bouton-petit", "Valider tout ce qui reste de cet objectif d'un coup"));
  if (e.quete) actions.append(boutonEncy("Solution détaillée", () => ouvrirSolution(e.quete, o.s, [e.quete]), "bouton-petit", "Ouvre la solution complète de la quête, avec les cartes"));
  const outil = e.quete && boutonOutilQuete(e.quete.id, "bouton-petit");
  if (outil) actions.append(outil);
  if (e.quete) actions.append(liensDeQuete(e.quete.id));
  actions.append(boutonEncy("Voir la fiche", () => ouvrirFicheObjectif(o), "as-lien", "Ouvrir dans l'Encyclopédie"));
  // le reste, replié
  const noms = [...new Set(g.etapes.map(x => x.groupe))], contenu = [...(g.niveauFini ? [blocNiveau()] : []), tete, ...infos, cases ? grille : etape, actions, ...(passage.length || sd.l.length ? [blocPassage] : [])];
  if (!cases && noms.length > 1) {
    const det = el("details", "as-reste");
    det.open = guideResteOuvert;
    det.addEventListener("toggle", () => { guideResteOuvert = det.open; });
    det.append(el("summary", "", "Tout ce qu'il reste à faire (" + noms.length + ")"));
    const ul = el("ul", "");
    noms.forEach(n => {
      const li = el("li", ""), x = g.etapes.find(y => y.groupe === n);
      li.append(boutonEncy(x.titre, () => { guideVue = g.etapes.indexOf(x); afficherConseiller(); }, "as-lien" + (n === e.groupe ? " actif" : "")));
      ul.append(li);
    });
    det.append(ul);
    contenu.push(det);
  }
  const suite = guideSuivants(g);
  if (suite.length && !g.zone) {                            // par sous-zone : la liste de la sous-zone tient lieu de « À suivre »
    const bloc = el("section", "as-passage as-suivants"), ol = el("ol", "");
    suite.forEach(x => {
      const li = el("li", ""), b = boutonEncy("", () => guidePrendre(x.cle), "ligne-donjon", "Faire cet objectif maintenant"), n = el("span", "");
      n.append(el("strong", "", x.nom), el("small", "", [GUIDE_GENRES[x.genre], guideTexteNiveau(x), x.lieu].filter(Boolean).join(" · ")));
      b.append(iconeObjectif(x, "petite"), n, el("small", "", x.fait + " / " + x.total));
      li.append(b); ol.append(li);
    });
    bloc.append(el("h3", "", "À suivre"), ol);
    contenu.push(bloc);
  }
  pied.append(choix, szChoixMode());
  if (annuler) pied.append(annuler);
  if (g.zone) { szPoser(reco, g, contenu, pied); return; }
  reco.className = "";
  reco.replaceChildren(...contenu, pied, ...[blocEcartes()].filter(Boolean), blocHistorique());
}
/* Les prochains, dans l'ordre où ils seront proposés (sans ceux passés aujourd'hui) */
const guideSuivants = g => guideOrdreReporte(g.liste).filter(x => x !== g.objectif).slice(0, 5);
/* Objectifs écartés avec « Ne plus proposer », repliés, avec de quoi les reprendre */
let guideEcartesOuvert = false;
function blocEcartes() {
  const l = guideExclus();
  if (!l.length) return null;
  const det = el("details", "as-reste"), ul = el("ul", "");
  det.open = guideEcartesOuvert;
  det.addEventListener("toggle", () => { guideEcartesOuvert = det.open; });
  l.forEach(cle => {
    const [genre, id] = cle.split(":"), n = Number(id), li = el("li", "");
    const x = genre === "hq" ? (referentielQuetes.autres || []).find(q => q.id === n) : genre === "hg" ? { nom: "Quêtes de dévotion" } : genre === "parler" ? { nom: ((ency && ency.succes[n]) || {}).n || "" } : genre === "donjon" ? referentiel.donjons.find(d => d.id === n) : (genre === "monstre" ? referentielQuetes.monstres || [] : referentielQuetes.regions).flatMap(r => r.succes).find(s => s.id === n);
    li.append(el("span", "", (x ? x.nom : "Objectif retiré du jeu") + " · " + GUIDE_GENRES[genre]), boutonEncy("Reprendre", () => guideReprendre(cle), "as-lien", "Cet objectif pourra de nouveau être proposé"));
    ul.append(li);
  });
  det.append(el("summary", "", "Objectifs écartés (" + l.length + ")"), ul);
  return det;
}
let guideResteOuvert = false;
function nomQueteGuide(id) {
  for (const r of referentielQuetes.regions) for (const s of r.succes) { const q = s.quetes.find(x => x.id === id); if (q) return q.nom + " (" + s.nom + ")"; }
  return "";
}
