/* ═══ Assistant : ce que rapporte et ce que coûte chaque objectif ═══
   Pont entre la progression et assistant-moteur.js : les objectifs restent ceux de 08b-guide.js et 42-sous-zones.js, on leur ajoute de quoi les comparer.
   Rien n'est enregistré ici. */
let noteCache = null;
/* quêtes : lesquelles s'ouvrent grâce à une quête finie (critère Qf / Qa), directement ou en chaîne */
function noteGraphe() {
  if (noteCache && noteCache.q === referentielQuetes && noteCache.e === ency) return noteCache;
  const quetes = new Map(), suites = new Map(), entree = new Map(), zones = new Map();
  (referentielQuetes.regions || []).forEach(r => r.succes.forEach(s => s.quetes.forEach(q => quetes.set(q.id, q))));
  (referentielQuetes.autres || []).forEach(q => { if (!quetes.has(q.id)) quetes.set(q.id, q); });
  quetes.forEach(q => new Set([...String(q.critere || "").matchAll(/Q[fa]=(\d+)/g)].map(m => Number(m[1]))).forEach(id => { if (id !== q.id) (suites.get(id) || suites.set(id, new Set()).get(id)).add(q.id); }));
  // milieu de chaque sous-zone et distance (en cartes) au zaap le plus proche : le zaap de sortie seulement ne compte pas
  const zaaps = ((ency && ency.zaaps) || []).filter(z => !z[6]), positions = {};
  Object.entries((ency && ency.monde) || {}).forEach(([m, l]) => Object.entries(l).forEach(([p, sz]) => { (positions[sz] ||= { m: Number(m), l: [] }).l.push(p.split(",").map(Number)); }));
  Object.entries(positions).forEach(([sz, { m, l }]) => {
    const x = l.reduce((s, p) => s + p[0], 0) / l.length, y = l.reduce((s, p) => s + p[1], 0) / l.length;
    zones.set(Number(sz), noteLieu(Number(sz), m, x, y, zaaps));
  });
  return noteCache = { q: referentielQuetes, e: ency, quetes, suites, entree, zones, zaaps };
}
function noteLieu(sz, monde, x, y, zaaps) {
  const d = zaaps.filter(z => z[0] === monde).map(z => Math.abs(z[1] - x) + Math.abs(z[2] - y));
  return { sz, monde, x: Math.round(x), y: Math.round(y), zaap: d.length ? Math.round(Math.min(...d)) : 12 };
}
/* quêtes encore à faire qu'une liste de quêtes finit par ouvrir */
function noteOuvre(ids, faites) {
  const G = noteGraphe(), vus = new Set(ids), file = [...ids]; let n = 0;
  while (file.length) (G.suites.get(file.pop()) || []).forEach(i => { if (vus.has(i)) return; vus.add(i); file.push(i); if (!faites[i]) n++; });
  return n;
}
/* temps d'un objectif de quête, en minutes : estimation à partir de son texte */
function noteTempsObjectif(o, k) {
  const t = String(o.texte || "");
  if (/^(Vaincre|Tuer|Affronter|Combattre|Se débarrasser)/i.test(t)) return (/en un seul combat/i.test(t) ? 5 : 8) * k;
  if (/^(Ramener|Fabriquer|Récupérer|Collecter|Récolter)/i.test(t)) return 3;
  if (/^(Découvrir|Trouver|Chercher|Se rendre|Explorer)/i.test(t)) return 1.5;
  return 1;
}
/* temps d'une quête : ses objectifs et la durée donnée par le jeu (sans unité connue), à parts proches */
function noteMinutesQuete(q, k) {
  if (q.id === 439) return 3000;                              // L'éternelle moisson : capturer tous les monstres de la liste, des dizaines d'heures
  return Math.max(3, (q.etapes || []).reduce((s, e) => s + 0.6 * (e.objectifs || []).reduce((t, y) => t + noteTempsObjectif(y, k), 0) + 6 * (e.duree || 1) * Math.min(1, k + 0.2), 0) || 10);
}
/* Dofus encore à obtenir : ce qu'il leur reste, par nœud de la feuille de route */
function noteDofus() {
  if (!ency || !ency.succes) return { parNoeud: new Map(), liste: [], histoire: new Set() };
  const r = routeCalculer(), parNoeud = new Map(), liste = [];
  r.dofus.forEach(d => {
    const arrivee = r.ordre.find(n => n.cle === "d" + d.id);
    if ((d.guide && d.guide.evenement) || (arrivee && routeFait(arrivee))) return;
    const reste = [...d.noeuds].filter(n => n.genre !== "dofus" && !routeFait(n)), niveau = niveauReference(), travail = new Map(reste.map(n => [n.cle, n.q ? noteMinutesQuete(n.q, AssistantMoteur.allure(niveau, n.niv)) : 25]));
    const x = { id: d.id, nom: d.nom, img: d.img, noeuds: reste.length, liste: reste, travail, reste: [...travail.values()].reduce((s, v) => s + v, 0) };
    liste.push(x);
    reste.forEach(n => (parNoeud.get(n.cle) || parNoeud.set(n.cle, []).get(n.cle)).push(x));
  });
  return { parNoeud, liste, histoire: new Set(r.ordre.filter(n => n.histoire).map(n => n.cle)) };
}
/* personnages présents, autres que celui qui joue, à qui le même objectif sert encore */
function noteAmis(o, ids) {
  const moi = persoReference(), auto = !etat.presents;
  return etat.groupe.filter(p => {
    if (p.id === moi.id || !(recoitValidation(moi, p) || (auto && o.genre === "quete"))) return false;
    const g = etat.progression[p.id];
    if (!g) return true;
    if (o.genre === "quete") return ids.some(i => !g.quetes[i]);
    if (o.genre === "donjon") { const f = new Set(((g.donjons || {})[o.d.id] || {}).succes || []); return ids.some(i => !f.has(i)); }
    return o.genre === "monstre" && !((g.monstresSucces || {}).faits || {})[o.s.id];
  }).length;
}
/* un objectif de l'Assistant → ce que le moteur compare */
function noteObjectif(o, sz, D, besoins, faites) {
  const niveau = niveauReference(), k = AssistantMoteur.allure(niveau, o.niveau || 1), G = noteGraphe();
  const x = { cle: o.cle, genre: o.genre, nom: o.nom, niveau: o.niveau || 0, fait: o.fait, reste: o.total - o.fait, xp: 0, kamas: 0, points: 0, rare: 0, ouvre: 0, minutes: 5, o, lieu: G.zones.get(sz) || null, dofus: [] };
  const gagne = (r, n, duree) => { if (!r) return; x.xp += AssistantMoteur.xp(niveau, n, r.xp, duree); x.kamas += AssistantMoteur.kamas(Math.min(niveau, n), r.kamas, duree); x.rare += ((r.titres || []).length + (r.ornements || []).length + ((r.objets || []).length ? 0.5 : 0)); };
  const noeuds = [], points = id => { const s = (ency && ency.succes && ency.succes[id]) || {}; return Number(s.p) || 0; };
  let ids = [];
  if (o.genre === "parler") return Object.assign(x, { recompense: true, minutes: 3, reste: 1 });
  if (o.genre === "quete") {
    const lot = o.quetes || []; ids = lot.map(q => q.id);
    x.minutes = lot.reduce((s, q) => s + noteMinutesQuete(q, k), 0);
    lot.forEach(q => (q.etapes || []).forEach(e => {
      const n = queteAdaptative(q) ? niveau : e.niveau || q.niveau || 1;
      gagne({ ...e.recompenses, objets: [] }, n, e.duree || 1);
    }));
    ids.forEach(i => noeuds.push("q" + i));
    x.douteux = !!o.douteux;
    x.dansLot = lot.length; x.ouvre = noteOuvre(ids, faites);
    if (!o.hors && lot.length === x.reste) { gagne(o.s.recompenses, o.niveau); x.points = points(o.s.id); noeuds.push("s" + o.s.id); }      // le succès tombe à la fin du lot
    x.histoire = ids.some(i => D.histoire.has("q" + i));
  } else if (o.genre === "donjon") {
    const p = progressionDonjon(o.d), l = o.d.succes.filter(s => !s.facultatif && !p.coches.has(s.id)); ids = l.map(s => s.id);
    l.forEach(s => { x.points += Number(s.points) || 0; gagne(s.recompenses, s.niveau || o.niveau); noeuds.push("s" + s.id); });
    const r = SuccesEnsemble.calculer(o.d.id, o.d.succes, l);
    const regles = l.map(s => s.defi ? SuccesEnsemble.regle(s) : "");
    x.duo = regles.filter(y => y === "duo").length; x.trio = regles.filter(y => y === "trio").length;
    x.seulementPetit = regles.every(y => y === "duo" || y === "trio");      // rien d'autre à y faire pour un groupe plus grand
    x.combats = r ? Math.max(1, r.combats.length) : 1;
    x.minutes = x.combats * (18 + 6 * (Number(o.d.difficulte) || 3)) * k;
  } else {
    const coches = etatMonstres().coches[o.s.id] || {}, l = o.s.monstres.filter(m => !coches[m.id]); ids = l.map(m => m.id);
    x.points = points(o.s.id); gagne(o.s.recompenses, o.niveau); noeuds.push("s" + o.s.id);
    const lieux = new Set(monstresParZone(o.s.monstres, "").filter(y => !coches[y.m.id]).map(y => y.zone || y.m.id));
    x.minutes = l.reduce((s, m) => s + 4 * k * Math.min(5, m.qte || 1) + (enDonjonSeulement(m) ? 20 * k : 0), 0) + 3 * Math.max(0, lieux.size - 1) + l.filter(m => !(m.zones || []).length && !(m.donjons || []).length).length * 8;      // monstre sans lieu connu : le temps de le chercher
    x.minutes = Math.max(4, x.minutes);
  }
  const parDofus = new Map();
  [...new Set(noeuds)].forEach(c => (D.parNoeud.get(c) || []).forEach(d => { const y = parDofus.get(d) || parDofus.set(d, { n: 0, t: 0 }).get(d); y.n++; y.t += d.travail.get(c); }));
  x.dofus = [...parDofus].map(([d, y]) => ({ id: d.id, nom: d.nom, reste: d.reste, noeuds: d.noeuds, etapes: y.n, travail: Math.min(y.t, x.minutes) }));
  const ev = evDeObjectif(o); if (ev) { const y = evEtat(ev); x.fermeDans = y.jours || 0; x.fermeVers = y.par === "saison"; }
  x.atelier = guideAtelier(o, besoins).length;
  x.amis = noteAmis(o, ids);
  return x;
}
/* tout ce que le personnage peut faire maintenant, une seule fois chacun, avec son lieu */
function noteTous() {
  const D = noteDofus(), besoins = guideBesoins(), faites = quetesFaites(), exclus = guideExclus(), vus = new Map();
  if (szIndex().parId.size) szContenu().forEach((l, sz) => szDispo(l).forEach(y => { if (!vus.has(y.cle) || (y.genre === "monstre" && y.av[1] - y.av[0] > vus.get(y.cle).n)) vus.set(y.cle, { o: y.o, sz, n: y.av ? y.av[1] - y.av[0] : 0 }); }));
  guideObjectifs().forEach(o => { if (!vus.has(o.cle)) vus.set(o.cle, { o, sz: 0 }); });      // sans lieu connu, ou récompense à récupérer
  return { D, liste: [...vus.values()].filter(y => !exclus.includes(y.o.cle)).map(y => noteObjectif(y.o, y.sz, D, besoins, faites)) };
}
/* à combien on joue : choix du joueur, sinon les personnages présents, sinon tout le groupe */
function noteTaille() {
  const n = guideEtat().taille, r = persoReference();
  if (n) return n;
  return Math.min(8, etat.presents ? 1 + etat.groupe.filter(p => r && p.id !== r.id && recoitValidation(r, p)).length : etat.groupe.length) || 1;
}
function noteContexte(but, vise) {
  const n = niveauReference(), p = persoReference();
  const xp = n >= 200 ? Niveaux.palier("omega", Number(p.omega) || 0) : Niveaux.palier("perso", n), la = guideEtat().ici[p.id];      // dernière validation : on sait encore où il est
  return { niveau: n, taille: noteTaille(), but: but || "equilibre", vise: vise || 0, besoinXp: xp, ici: la && Date.now() - la.t < 3 * 3600000 ? noteGraphe().zones.get(la.sz) || null : null, refus: guideEtat().refus[p.id] || [], maintenant: Date.now() };
}
function noteConseils(but, vise) {
  const { D, liste } = noteTous();
  if (but === "dofus" && !D.liste.some(d => d.id === vise)) {      // aucun Dofus choisi, ou déjà obtenu : le plus proche, faisable maintenant de préférence
    const l = D.liste.slice().sort((a, b) => a.reste - b.reste), d = l.find(x => liste.some(o => o.dofus.some(y => y.id === x.id))) || l[0];
    vise = d ? d.id : 0;
  }
  const c = noteContexte(but, vise);
  return { c, dofus: D.liste, liste, classement: AssistantMoteur.classer(liste, c) };
}
/* chemin d'un Dofus visé : ce qui est faisable maintenant, et ce qui bloque le reste */
function noteChemin(d) {
  const p = persoReference(), faites = quetesFaites(), niveau = niveauReference(), G = noteGraphe(), res = { pret: [], niveau: [], avant: [], condition: [], autre: [] };
  const nom = id => (G.quetes.get(id) || {}).nom || "";
  d.liste.forEach(n => {
    if (!n.q) { res.autre.push({ n, nom: n.s.nom }); return; }
    const c = conditionsPerso(n.q, p, faites), avant = c.avant.filter(g => !g.some(id => faites[id])), reel = Math.max(n.niv || 0, niveauReelQuete(n.q, niveau));
    if (reel > niveau) res.niveau.push({ n, nom: n.q.nom, niveau: reel });
    else if (avant.length) res.avant.push({ n, nom: n.q.nom, avant: avant.map(g => nom(g[0])).filter(Boolean) });
    else if (!c.ok) res.condition.push({ n, nom: n.q.nom, manque: c.manque });
    else res.pret.push({ n, nom: n.q.nom });
  });
  res.niveauMin = res.niveau.length ? Math.min(...res.niveau.map(x => x.niveau)) : 0;
  return res;
}
