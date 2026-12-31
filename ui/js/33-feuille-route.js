/* ═══ Feuille de route des quêtes : l'histoire principale et tous les Dofus, tressés en un seul fil ═══
   Rien n'est écrit à la main, sauf ROUTE_HISTOIRE : les étapes viennent des prérequis des quêtes (referentielQuetes) et des conditions des succès (ency.succes[].k).
   Étape (« nœud ») : { cle, genre: "quete" | "succes" | "dofus", niv, deps:Set, dofus:Set, histoire, q | s | d } */
/* Histoire principale, déduite des prérequis (le jeu ne publie pas l'ordre de son onglet Aventure) : succès de quêtes par numéro, et régions entières */
const ROUTE_HISTOIRE = { succes: [1378, 1678, 5222, 7760, 7761], noms: ["Premier temps", "Second temps", "Mais où sont les Dofus ?"], regions: ["Eliocalypse"] };
const ROUTE_OCRE = [7754, 565];                              // le Dofus Ocre vient d'une quête : le succès ne l'annonce pas comme récompense
const ROUTE_ETAPES = { 5285: 835 };                         // condition portant sur une étape de quête (Qo) → sa quête : « Se faire passer pour le Wa Wabbit » est dans « L'œuf ou la cawotte ? »
const ROUTE_TYPE_DOFUS = 23;
/* quêtes demandées mais absentes des succès de quêtes */
const ROUTE_HORS = [
  { id: 439, nom: "L'éternelle moisson", niveau: 40, critere: "PL>39", lieu: "Otomaï", dofus: 7754, longue: true, note: "Très longue (capturer tous les monstres demandés) : à commencer tôt" },
  { id: 1665, nom: "L'ombre et la proie", niveau: 140, critere: "(Qa=1656&Qo>9997)|Qf=1656", lieu: "Île de Moon" }];
const ROUTE_KALIPTUS = { dofus: 8072, succes: 69 };          // offert en sortant vainqueur du Repaire de Skeunk (guide Millenium, rien dans les données du jeu)
const ROUTE_TRANCHES = [[1, 30], [31, 60], [61, 100], [101, 150], [151, 189], [190, 200]];
const routeTranche = niv => Math.max(0, ROUTE_TRANCHES.findIndex(t => niv <= t[1]));
let routeCache = null;

/* conditions réunies par ET (les groupes entre parenthèses restent entiers) */
function routeParties(critere) {
  const l = [];
  let prof = 0, cur = "";
  for (const ch of String(critere || "").replace(/\s/g, "")) {
    if (ch === "(") prof++;
    if (ch === ")") prof--;
    if (ch === "&" && !prof) { l.push(cur); cur = ""; } else cur += ch;
  }
  l.push(cur);
  return l.filter(Boolean).flatMap(p => /^\(.*\)$/.test(p) && !/\|/.test(p) && /&/.test(p) ? routeParties(p.slice(1, -1)) : [p]);
}
/* une condition → { quetes, succes, objets } ; dans une alternative « A ou B », la première quête connue suffit */
function routeLire(partie, connue) {
  const r = { quetes: [], succes: [], objets: [], pendant: /\|/.test(partie) ? [] : [...partie.matchAll(/Qa=(\d+)/g)].map(m => Number(m[1])).filter(connue) }, tous = re => [...partie.matchAll(re)].map(m => Number(m[1]));
  const q = tous(/Qf=(\d+)/g).concat(/\|/.test(partie) ? [] : tous(/Qo>(\d+)/g).map(i => ROUTE_ETAPES[i])).filter(connue), s = tous(/OA=(\d+)/g), o = tous(/PO=(\d+)/g);
  if (/\|/.test(partie)) {
    // « en cours ou finie », ou « la quête de ta classe » : une seule quête possible, donc obligatoire ; sinon, vrai choix
    const voies = partie.split("|").map(v => [...v.matchAll(/Q[fa]=(\d+)/g)].map(x => Number(x[1])));
    r.choix = voies.some(v => !v.length) || new Set(voies.flat().filter(connue)).size !== 1; if (q.length) r.quetes.push(q[0]); else if (s.length) r.succes.push(s[0]); } else { r.quetes = q; r.succes = s; r.objets = o; }
  return r;
}
function routeCalculer() {
  const ref = persoReference(), f = quetesFaites(), classe = [...classesDuGroupe()].join() + "|" + ((ref && ref.alignement) || "") + "|" + [710, 711, 1316].filter(i => f[i]), a = routeCache;      // l'alignement change les quêtes demandées
  if (a && a.q === referentielQuetes && a.e === ency && a.k === !!ency.conditions && a.classe === classe) return a;
  const S = encyRenvois().succes, quetes = new Map(), succesDe = new Map(), noeuds = new Map(), enCours = new Set();
  referentielQuetes.regions.forEach(r => r.succes.forEach(s => s.quetes.forEach((q, i) => { if (!quetes.has(q.id)) { quetes.set(q.id, q); succesDe.set(q.id, { s, r, i }); } })));
  ROUTE_HORS.forEach(h => {
    const q = { id: h.id, nom: h.nom, niveau: h.niveau, critere: h.critere, etapes: [], hors: h }, icone = h.dofus && encyObjet(h.dofus);
    quetes.set(h.id, q);
    succesDe.set(h.id, { s: { id: "h" + h.id, nom: h.nom, img: icone ? icone.img : "", quetes: [q], hors: true }, r: { nom: h.lieu }, i: 0 });
  });
  const dofus = [];
  S.forEach(s => ((s.rec && s.rec.objets) || []).forEach(o => { if (((ency.objets[o.id] || [])[1] === ROUTE_TYPE_DOFUS || estDofus(o.nom)) && !dofus.some(d => d.id === o.id)) dofus.push({ id: o.id, nom: o.nom, img: o.img, s }); }));
  const ocre = S.get(ROUTE_OCRE[1]), io = encyObjet(ROUTE_OCRE[0]);
  if (ocre && io && !dofus.some(d => d.id === io.id)) dofus.push({ id: io.id, nom: io.nom, img: io.img, s: ocre });
  const skeunk = S.get(ROUTE_KALIPTUS.succes), ik = encyObjet(ROUTE_KALIPTUS.dofus);
  if (skeunk && ik) dofus.push({ id: ik.id, nom: ik.nom, img: ik.img, s: skeunk, donjon: true });
  quetes.forEach(q => (q.etapes || []).forEach(e => ((e.recompenses && e.recompenses.objets) || []).forEach(o => {                // Dofus donné directement par une quête (Dofawa)
    if ((ency.objets[o.id] || [])[1] === ROUTE_TYPE_DOFUS && !dofus.some(d => d.id === o.id)) dofus.push({ id: o.id, nom: o.nom, img: o.img, quete: q.id, s: { id: "o" + o.id, nom: q.nom, desc: "", niv: q.niveau, parQuete: true } });
  })));

  const ajouts = dofusCompleter(dofus, S, quetes, succesDe);
  const connue = id => quetes.has(id) && quetePertinente(quetes.get(id));
  const lier = (n, partie) => {
    const r = routeLire(partie, connue);
    r.pendant.forEach(i => n.pendant.add(quete(i)));
    if (r.choix) r.quetes.forEach(i => n.choix.add("q" + i));
    r.quetes.forEach(i => ajoute(n, quete(i))); r.succes.forEach(i => succes(i).forEach(x => ajoute(n, x)));
    r.objets.forEach(i => { const d = dofus.find(x => x.id === i); if (d) ajoute(n, arrivee(d)); });
  };
  const ajoute = (n, x) => { if (x && x !== n) n.deps.add(x); };
  const creer = (cle, o) => { const n = Object.assign({ cle, niv: 1, deps: new Set(), choix: new Set(), pendant: new Set(), finit: new Set(), dofus: new Set(), histoire: false }, o); noeuds.set(cle, n); return n; };
  const quete = id => {
    const cle = "q" + id;
    if (noeuds.has(cle)) return noeuds.get(cle);
    const q = quetes.get(id), n = creer(cle, { genre: "quete", q, de: succesDe.get(id), niv: q.niveau || 1 });
    routeParties(q.critere).forEach(p => { const m = p.match(/^PL>(\d+)$/); if (m) n.niv = Math.max(n.niv, Number(m[1]) + 1); else lier(n, p); });
    return n;
  };
  /* étapes à finir pour un succès */
  const succes = id => {
    const s = S.get(id);
    if (!s || enCours.has(id)) return [];
    if (id === ROUTE_OCRE[1]) { const o = dofus.find(d => d.id === ROUTE_OCRE[0]); if (o) return [arrivee(o)]; }
    if (s.quete) return quetesDuSucces(s.quete).map(q => quete(q.id));
    const cle = "s" + id;
    if (noeuds.has(cle)) return [noeuds.get(cle)];
    const c = ((ency.succes[id] || {}).k || []), simples = c.length && c.every(x => /^\(?(OA|Qf)=\d+\)?$/.test(x[0]));
    enCours.add(id);
    let l;
    if (simples) l = c.flatMap(x => { const r = routeLire(x[0], connue); return [...r.quetes.map(quete), ...r.succes.flatMap(succes)]; });      // simple regroupement : ses étapes suffisent
    if (!l || !l.length) { const n = creer(cle, { genre: "succes", s, niv: s.niv || 1 }); c.forEach(x => lier(n, x[0])); l = [n]; }
    enCours.delete(id);
    return l;
  };
  const arrivee = d => {
    const cle = "d" + d.id;
    if (noeuds.has(cle)) return noeuds.get(cle);
    const n = creer(cle, { genre: "dofus", d, s: d.s, autres: [] });
    const c = (ency.succes[d.s.id] || {}).k || [];
    if (d.quete) ajoute(n, quete(d.quete));
    if (d.donjon) n.autres.push("Récompense du donjon " + d.s.nom);
    if (d.s.quete) succes(d.s.id).forEach(x => ajoute(n, x));
    c.forEach(x => { const avant = n.deps.size; lier(n, x[0]); if (n.deps.size === avant && x[1] && !routeLire(x[0], connue).quetes.length && !/^\(?OA=/.test(x[0])) n.autres.push(x[1]); });      // « Parler à Volkaragnar »…
    if (d.id === ROUTE_OCRE[0]) { const o = [...S.values()].find(s => s.id === 5220); if (o) succes(o.id).forEach(x => { ajoute(n, x); n.choix.add(x.cle); }); ajoute(n, quete(439)); n.note = "La série « Ocre d'ambre » n'est pas exigée pour l'obtenir"; }
    (d.etapes || []).forEach(([genre, id, nom]) => { if (genre === 1) succes(id).forEach(x => ajoute(n, x)); else if (genre === 3) ajoute(n, quete(id)); else if (genre === 2) n.autres.push("Parler à " + nom); });
    if (!n.deps.size) n.niv = Math.max(1, d.s.niv || 1);
    return n;
  };
  dofus.forEach(arrivee);
  // Dofus à posséder pour une quête, sauf celui que la quête permet justement d'obtenir
  const mene = (de, vers, vus) => de === vers || (!vus.has(de) && (vus.add(de), [...de.deps].some(x => mene(x, vers, vus))));
  [...noeuds.values()].forEach(n => ((n.q && n.q.besoin) || []).forEach(o => {
    const d = noeuds.get("d" + o.id);
    if (d && !mene(d, n, new Set())) n.deps.add(d);
  }));
  // guide des Dofus du jeu : ce qu'il demande en plus passe avant, sans jamais être coché en cascade
  dofus.filter(d => d.guide).forEach(d => {
    const n = noeuds.get("d" + d.id), g = d.guide;
    [...g.avant, ...g.etapes].flatMap(([genre, id]) => genre === 1 ? succes(id) : genre === 3 ? [quete(id)] : genre === 4 ? dofus.filter(x => x.guide && x.guide.id === id).map(arrivee) : [])
      .forEach(x => { if (x !== n && !n.deps.has(x) && !mene(x, n, new Set())) { n.deps.add(x); if (!ajouts.has(d.id) || !g.etapes.some(e => e[0] === 3 && "q" + e[1] === x.cle)) n.choix.add(x.cle); } });
  });
  // « Finir la quête X » parmi les étapes : X est obligatoire, et ne s'ouvre qu'une fois la quête commencée
  const parNom = new Map([...quetes.values()].filter(q => connue(q.id)).map(q => [q.nom, q.id]));
  for (let avant = -1; avant !== noeuds.size;) {
    avant = noeuds.size;
    [...noeuds.values()].filter(n => n.q).forEach(n => (n.q.etapes || []).forEach(e => (e.objectifs || []).forEach(o => {
      const m = String(o.texte || "").match(/^(?:Finir|Terminer) la quête\s*:?\s*\**(.+?)\**\s*$/), x = m && parNom.get(m[1]);
      if (x && x !== n.q.id) n.finit.add(quete(x));
    })));
  }
  // quête à faire pendant une autre : après elle dans la liste, et avant tout ce qui demande que l'autre soit finie
  [...noeuds.values()].forEach(n => n.pendant.forEach(x => {
    x.deps.forEach(y => { if (!mene(y, n, new Set())) { n.deps.add(y); if (x.choix.has(y.cle)) n.choix.add(y.cle); } });
    if (!mene(x, n, new Set())) { n.deps.add(x); n.choix.add(x.cle); }
    x.ouvre = (x.ouvre || new Set()).add(n);
  }));
  [...noeuds.values()].forEach(n => [...n.deps].forEach(x => {
    if (n.pendant.has(x)) return;
    [...x.finit, ...(x.ouvre || [])].forEach(y => { if (y !== n && !n.deps.has(y) && !mene(y, n, new Set())) { n.deps.add(y); if (!x.finit.has(y)) n.choix.add(y.cle); } });
  }));
  routeNotes([...noeuds.values()], quetes, connue);
  const marquer = (n, f, vus) => { if (vus.has(n)) return; vus.add(n); f(n); n.deps.forEach(x => marquer(x, f, vus)); n.finit.forEach(x => marquer(x, f, vus)); };
  dofus.forEach(d => { const vus = new Set(); marquer(arrivee(d), n => n.dofus.add(d.id), vus); d.noeuds = vus; });
  referentielQuetes.regions.forEach(r => r.succes.forEach(s => {
    if (!ROUTE_HISTOIRE.regions.includes(r.nom) && !ROUTE_HISTOIRE.succes.includes(s.id) && !ROUTE_HISTOIRE.noms.includes(s.nom)) return;
    quetesDuSucces(s).forEach(q => { quete(q.id).histoire = true; });
  }));
  [...noeuds.values()].filter(n => n.histoire).forEach(n => marquer(n, x => { x.histoire = x.histoire || x.genre === "quete"; }, new Set()));
  routeCache = { q: referentielQuetes, e: ency, k: !!ency.conditions, classe, dofus, ordre: routeOrdonner([...noeuds.values()]) };
  return routeCache;
}
/* Exigences que l'on découvre trop tard : objets, métier, quêtes simultanées */
function routeNotes(noeuds, quetes, connue) {
  const dans = new Set(noeuds.filter(n => n.q).map(n => n.q.id)), butin = encyRenvois().butin, recettes = bibliothequeRecettes.recettes, donne = new Map(), ouvre = new Map();
  quetes.forEach(q => {
    (q.etapes || []).forEach(e => ((e.recompenses && e.recompenses.objets) || []).forEach(o => donne.set(o.id, (donne.get(o.id) || []).concat(q))));
    if (!dans.has(q.id) && connue(q.id)) [...String(q.critere || "").matchAll(/Qa=(\d+)/g)].forEach(m => ouvre.set(Number(m[1]), (ouvre.get(Number(m[1])) || []).concat(q)));
  });
  const cite = l => l.map(x => "« " + (x.q ? x.q.nom : x.nom) + " »").join(", ");
  noeuds.filter(n => n.q).forEach(n => {
    const l = n.notes = [], c = String(n.q.critere || "");
    if (n.q.hors && n.q.hors.note) l.push(n.q.hors.note);
    if (n.pendant.size) l.push("À faire pendant " + cite([...n.pendant]));
    if (n.finit.size) l.push("Ne se termine qu'après " + cite([...n.finit]));
    const libres = ouvre.get(n.q.id);
    if (libres) l.push("Ouvre aussi " + cite(libres) + ", peut-être nécessaire" + (libres.length > 1 ? "s" : "") + " pour la finir");
    const metier = c.match(/PJ>a,(\d+)/);
    if (metier) l.push("Demande un métier niveau " + (Number(metier[1]) + 1));
    const objets = routeParties(c).filter(p => !/\|/.test(p)).flatMap(p => [...p.matchAll(/PO[=>](\d+)/g)].map(m => Number(m[1]))).filter(i => (ency.objets[i] || [])[1] !== ROUTE_TYPE_DOFUS);
    if (objets.length) l.push("Pour la commencer, avoir : " + objets.map(i => { const o = encyObjet(i), r = recettes[i]; return (o ? o.nom : "objet n° " + i) + (r ? " (fabriqué : " + r.job + " niveau " + r.niv + ")" : ""); }).join(", "));
    (n.q.besoin || []).forEach(b => {
      const g = donne.get(b.id);
      if (g && !butin[b.id] && !recettes[b.id] && !g.some(q => dans.has(q.id))) l.push(b.nom + " : obtenu dans la quête " + cite(g.slice(0, 2)));
    });
  });
}
/* Ordre à suivre : jamais une étape avant ses prérequis ; puis par niveau, en finissant autant que possible le succès commencé */
function routeOrdonner(tous) {
  const niv = new Map(), eff = (n, v) => { if (niv.has(n)) return niv.get(n); if (v.has(n)) return n.niv; v.add(n); const r = Math.max(n.niv, ...[...n.deps].map(x => eff(x, v))); niv.set(n, r); return r; };
  tous.forEach(n => { n.eff = eff(n, new Set()); });
  const reste = new Set(tous), ordre = [], groupe = n => n.genre === "quete" ? n.de.s.id : 0;
  let dernier = 0;
  while (reste.size) {
    let libres = [...reste].filter(n => ![...n.deps].some(x => reste.has(x)));
    if (!libres.length) libres = [...reste];                  // prérequis qui se mordent la queue : on avance quand même
    const min = Math.min(...libres.map(n => n.eff)), arr = libres.find(n => n.genre === "dofus" && (n.deps.size || n.eff <= min));
    const note = n => routeTranche(n.eff) * 1000 + (n.eff - min) - (dernier && groupe(n) === dernier ? 12 : 0) - (n.histoire ? 1.5 : 0) - Math.min(n.dofus.size, 6) * .2 + (n.de ? n.de.i * .01 : 0);
    const c = arr || libres.reduce((m, n) => note(n) < note(m) ? n : m);
    reste.delete(c); ordre.push(c);
    if (c.genre !== "dofus") dernier = groupe(c);
  }
  return ordre;
}
/* étapes voisines du même succès de quêtes → un seul bloc */
function routeBlocs(ordre) {
  const l = [];
  ordre.forEach(n => {
    const b = l[l.length - 1];
    if (b && n.genre === "quete" && b.genre === "quete" && b.de.s.id === n.de.s.id) { b.noeuds.push(n); return; }
    l.push({ genre: n.genre, de: n.de, n, noeuds: [n], niv: n.eff });
  });
  return l;
}

/* ── Suivi ── */
function routeFait(n) {
  const p = progActive();
  if (n.genre === "quete") return !!p.quetes[n.q.id];
  if (p.succes[n.s.id] || (!n.s.quete && succesFait(n.s))) return true;
  return n.genre === "dofus" && n.deps.size > 0 && !n.autres.length && [...n.deps].filter(x => !n.choix.has(x.cle)).every(routeFait);
}
/* Cocher une étape coche aussi ce qu'il a forcément fallu finir avant (jamais une quête qui n'était qu'une possibilité parmi d'autres) */
let routeAnnulation = null;
/* Ce que chaque case a ajouté (tous personnages, report compris), pour que la décocher le retire ; perdu à la fermeture : seules les quêtes propres à l'étape sont alors retirées */
const routeAjouts = new Map();
const routeFermes = n => [...n.deps].filter(x => !n.choix.has(x.cle)).concat([...n.finit]);
function routeRetirer(n) {
  const moi = String(guidePerso()), cle = moi + ":" + n.cle, ajouts = routeAjouts.get(cle) || {}, ordre = routeCalculer().ordre, p = progActive();
  const coche = x => x.genre === "quete" ? !!p.quetes[x.q.id] : !!p.succes[x.s.id];
  const a = ajouts[moi] || { quetes: [], succes: [] }, ajoute = x => x.genre === "quete" ? a.quetes.includes(String(x.q.id)) : a.succes.includes(String(x.s.id));
  // les quêtes propres au Dofus : celles que le clic avait ajoutées (ce qui était déjà fait avant reste fait), sinon toutes
  const siennes = n.genre === "dofus" ? routeFermes(n).filter(x => x.genre === "quete") : [], nouvelles = siennes.filter(x => ajoute(x) && coche(x));
  const propres = [n, ...(nouvelles.length ? nouvelles : siennes)], lot = new Set(propres);
  ordre.forEach(x => { if (ajoute(x)) lot.add(x); });
  // une étape dont dépend autre chose de coché reste cochée (sauf celles de la case elle-même)
  const garde = new Set(), garder = x => { if (garde.has(x)) return; garde.add(x); routeFermes(x).forEach(garder); };
  ordre.forEach(x => { if (!lot.has(x) && coche(x)) garder(x); });
  const otes = [...lot].filter(x => propres.includes(x) || !garde.has(x));
  otes.forEach(x => {
    const genre = x.genre === "quete" ? "quetes" : "succes", id = String(x.genre === "quete" ? x.q.id : x.s.id);
    delete p[genre][id];
    Object.keys(ajouts).forEach(i => { const autre = etat.progression[i]; if (autre && ajouts[i][genre].includes(id)) delete autre[genre][id]; });
  });
  routeAjouts.delete(cle);
}
function routeCocher(noeuds, fait, texte) {
  const p = progActive(), avant = JSON.stringify(etat.progression), vus = new Set();
  let nb = 0;
  const poser = n => {
    if (vus.has(n)) return;
    vus.add(n);
    if (!routeFait(n)) nb++;
    if (n.genre === "quete") p.quetes[n.q.id] = true;
    else if (n.genre === "succes" || n.autres.length || !n.deps.size) p.succes[n.s.id] = true;
    if (n.s && n.s.donjons && !succesFait(n.s)) n.s.donjons.forEach(([d, x]) => { const e = progEcriture(d.id); if (!e.succes.includes(x.id)) e.succes.push(x.id); });
    n.deps.forEach(x => { if (!n.choix.has(x.cle)) poser(x); });
    n.finit.forEach(poser);
  };
  if (fait) noeuds.forEach(poser);
  else noeuds.forEach(n => { routeRetirer(n); if (n.genre !== "quete") { delete p.succes[n.s.id]; if (n.s.donjons) n.s.donjons.forEach(([d, x]) => { const e = progEcriture(d.id); e.succes = e.succes.filter(i => i !== x.id); }); } });
  propagerProgression();
  if (fait) {
    const av = JSON.parse(avant), ajouts = {};
    Object.keys(etat.progression).forEach(i => { ajouts[i] = {}; ["quetes", "succes"].forEach(g => { const a = (av[i] && av[i][g]) || {}; ajouts[i][g] = Object.keys(etat.progression[i][g] || {}).filter(q => !a[q]); }); });
    noeuds.forEach(n => routeAjouts.set(guidePerso() + ":" + n.cle, ajouts));
  }
  const plus = fait ? nb - noeuds.length : 0;
  routeAnnulation = { avant, apres: JSON.stringify(etat.progression), perso: guidePerso(), texte: texte + (plus > 0 ? " : " + plus + " étape" + (plus > 1 ? "s" : "") + " nécessaire" + (plus > 1 ? "s" : "") + " avant " + (plus > 1 ? "ont été cochées" : "a été cochée") + " aussi" : "") };
  afficherRoute();
  guideSuite();
}
const routePeutAnnuler = () => !!routeAnnulation && routeAnnulation.perso === guidePerso() && routeAnnulation.apres === JSON.stringify(etat.progression);
function routeAnnuler() {
  if (!routePeutAnnuler()) return;
  etat.progression = JSON.parse(routeAnnulation.avant);
  routeAnnulation = null;
  noterInstantaneProgression();
  afficherRoute();
  guideSuite();
}

/* ── Affichage ── */
const routeOuverts = new Map();                              // blocs et tranches dépliés ou repliés à la main
let routeAller = false;
function routeFiltrer(f) { etat.route.filtre = String(f); routeOuverts.clear(); sauver(); afficherRoute(); }
function routeBouton(classe, texte, action) { const b = el("button", classe, texte); b.type = "button"; if (action) b.addEventListener("click", action); return b; }
function routeJauge(fait, total) { const j = el("div", "jauge"), s = el("span"); s.style.width = (total ? 100 * fait / total : 0) + "%"; j.appendChild(s); return j; }
const routeNomCourt = nom => nom.replace(/^Dofus (des |du |de la )?/, "");
function afficherRoute() {
  const zone = document.getElementById("volet-route");
  if (!zone || !document.getElementById("quetes").classList.contains("visible") || !document.getElementById("encyclopedie").classList.contains("visible")) return;
  if (!referentielQuetes) { zone.replaceChildren(el("p", "vide", majAutoEnCours ? "Je prépare les quêtes, encore une minute." : "Les quêtes n'ont pas encore été importées. Lance l'import depuis les Paramètres.")); return; }
  if (!ency) {
    const carte = el("article", "carte");
    carte.append(el("h2", "", "Feuille de route"), el("p", "note", encyLu ? "La feuille de route a besoin de l'Encyclopédie pour relier les quêtes et les Dofus (environ une minute)." : "Lecture de l'Encyclopédie…"));
    const st = el("p", "note ency-statut", encyStatutTexte); st.hidden = !encyStatutTexte;
    if (encyLu && !encyImport) carte.appendChild(routeBouton("bouton-petit", "Télécharger l'Encyclopédie", () => { encyLancerImport(); afficherRoute(); }));
    carte.appendChild(st);
    zone.replaceChildren(carte);
    return;
  }
  const r = routeCalculer(), reg = etat.route;
  const choisi = r.dofus.find(d => String(d.id) === reg.filtre) || null;
  if (!choisi && !["histoire", "alignement"].includes(reg.filtre)) reg.filtre = "tout";
  const arrivees = r.ordre.filter(n => n.genre === "dofus").sort((a, b) => dofusRang(a.d) - dofusRang(b.d));       // ordre du guide du jeu
  const garde = choisi ? n => n.dofus.has(choisi.id) : reg.filtre === "histoire" ? n => n.histoire || (n.genre === "dofus" && [...n.deps].some(x => x.histoire)) : () => true;
  const ordre = r.ordre.filter(garde), faits = new Map(r.ordre.map(n => [n, routeFait(n)]));
  const compte = l => [l.filter(n => faits.get(n)).length, l.length];

  /* choix : tout, histoire, ou un Dofus */
  const tete = el("article", "carte rt-tete"), vues = el("div", "rt-vues trois");
  const histoire = r.ordre.filter(n => n.histoire);
  [["tout", "Tout", compte(r.ordre)], ["histoire", "Histoire principale", compte(histoire)], ["alignement", "Alignement", [alignNiveau(persoReference()), 100]]].forEach(([f, t, c]) => {
    const b = routeBouton("rt-vue" + (reg.filtre === f ? " actif" : ""), "", () => routeFiltrer(f));
    b.setAttribute("aria-pressed", String(reg.filtre === f));
    b.append(el("strong", "", t), el("small", "", c[0] + " / " + c[1]), routeJauge(c[0], c[1]));
    vues.appendChild(b);
  });
  const grille = el("div", "rt-dofus");
  arrivees.forEach(a => {
    const actif = choisi === a.d, c = compte([...a.d.noeuds]), fini = faits.get(a);
    const b = routeBouton("rt-oeuf" + (actif ? " actif" : "") + (fini ? " fini" : ""), "", () => routeFiltrer(actif ? "tout" : a.d.id));
    b.title = a.d.nom + (fini ? " : obtenu" : " : " + c[0] + " étape(s) sur " + c[1]) + " · " + dofusNiveaux(a.d, a.eff);
    b.setAttribute("aria-pressed", String(actif));
    b.append(iconeObjet(a.d.img), el("span", "", routeNomCourt(a.d.nom)), el("small", "", fini ? "✓ Obtenu" : c[0] + " / " + c[1]));
    grille.appendChild(b);
  });
  tete.append(vues);
  if (reg.filtre === "alignement") { zone.replaceChildren(tete, ...alignPage()); return; }
  tete.append(dofusResume(arrivees, faits), grille);

  /* blocs et étape en cours : la première à faire que le niveau du personnage permet */
  let blocs = routeBlocs(ordre);
  const niveau = niveauReference() || 200, fini = b => b.noeuds.every(n => faits.get(n));
  const ici = blocs.find(b => b.noeuds.some(n => !faits.get(n) && n.eff <= niveau && !(n.q && n.q.hors && n.q.hors.longue) && !dofusEvenement(n))) || blocs.find(b => !fini(b));
  if (reg.masquer) blocs = blocs.filter(b => !fini(b));

  const barre = el("div", "rt-barre"), titre = el("div", "rt-titre");
  const total = compte(ordre);
  titre.append(el("h2", "", choisi ? choisi.guide ? "Toutes les quêtes, dans l'ordre" : choisi.nom : reg.filtre === "histoire" ? "Histoire principale" : "Toutes les quêtes de l'histoire et des Dofus"),
    el("p", "note", choisi ? choisi.s.nom + " · niveau " + Math.max(...ordre.map(n => n.eff)) + " pour tout finir · " + total[0] + " étape(s) sur " + total[1]
      : total[0] + " étapes faites sur " + total[1] + ", dans l'ordre à suivre"));
  const actions = el("div", "rt-actions");
  if (ici) actions.appendChild(routeBouton("bouton-petit", "Aller à mon étape", () => { routeOuverts.delete(ici.n.cle); routeOuverts.delete("t" + routeTranche(ici.niv)); routeAller = true; afficherRoute(); }));
  const arr = choisi && arrivees.find(n => n.d === choisi);
  if (arr) actions.appendChild(faits.get(arr) ? routeBouton("bouton-solution", "Je n'ai pas ce Dofus", () => routeCocher([arr], false, choisi.nom + " décoché")) : routeBouton("bouton-solution", "J'ai déjà ce Dofus", () => routeCocher([arr], true, choisi.nom + " obtenu")));
  const m = el("label", "case rt-masquer"), cm = document.createElement("input");
  cm.type = "checkbox"; cm.checked = reg.masquer;
  cm.addEventListener("change", () => { reg.masquer = cm.checked; sauver(); afficherRoute(); });
  m.append(cm, el("span", "", "Masquer ce qui est fait"));
  actions.appendChild(m);
  barre.append(titre, actions);

  const fil = el("article", "carte rt-fil");
  fil.appendChild(barre);
  if (routePeutAnnuler()) {
    const a = el("p", "note rt-annuler", routeAnnulation.texte + ". ");
    a.setAttribute("role", "status");
    a.appendChild(routeBouton("as-lien", "Annuler", routeAnnuler));
    fil.appendChild(a);
  }
  let visible = null;
  ROUTE_TRANCHES.forEach((t, i) => {
    const siens = blocs.filter(b => routeTranche(b.niv) === i);
    if (!siens.length) return;
    const c = compte(ordre.filter(n => routeTranche(n.eff) === i)), cle = "t" + i, contient = ici && routeTranche(ici.niv) === i;
    const ouvert = routeOuverts.has(cle) ? routeOuverts.get(cle) : !!choisi || contient;
    const h = routeBouton("rt-tranche" + (ouvert ? " ouverte" : ""), "", () => { routeOuverts.set(cle, !ouvert); afficherRoute(); });
    h.setAttribute("aria-expanded", String(ouvert));
    h.append(el("span", "rt-chevron", "›"), el("strong", "", "Niveaux " + t[0] + " à " + t[1]));
    const oeufs = el("span", "rt-mini");                    // Dofus obtenus dans cette tranche
    siens.filter(b => b.genre === "dofus").forEach(b => oeufs.appendChild(routeMini(b.n.d, faits.get(b.n))));
    h.append(oeufs, el("small", "", c[0] + " / " + c[1]), routeJauge(c[0], c[1]));
    fil.appendChild(h);
    if (!ouvert) return;
    const l = el("ol", "rt-liste");
    siens.forEach(b => { const li = routeBloc(b, b === ici, faits, niveau, r, choisi); if (b === ici) visible = li; l.appendChild(li); });
    fil.appendChild(l);
  });
  if (!blocs.length) fil.appendChild(el("p", "vide", "Tout est fait ici. Bravo !"));
  zone.replaceChildren(tete, ...(choisi && choisi.guide ? [dofusGuide(choisi, r, faits)] : []), fil);
  if (routeAller) { routeAller = false; if (visible) visible.scrollIntoView({ block: "center" }); }
}
function routeMini(d, obtenu) {
  const i = iconeObjet(d.img);
  i.classList.add("rt-mini-oeuf"); if (obtenu) i.classList.add("obtenu");
  i.title = d.nom; i.alt = d.nom;
  return i;
}
function routeBloc(b, ici, faits, niveau, r, choisi) {
  const nb = b.noeuds.filter(n => faits.get(n)).length, fini = nb === b.noeuds.length, loin = !fini && b.noeuds.every(n => faits.get(n) || n.eff > niveau);
  const li = el("li", "rt-bloc rt-b-" + b.genre + (fini ? " fini" : "") + (ici ? " ici" : "") + (loin ? " loin" : ""));
  const coche = (noeuds, texte, nom) => {
    const c = document.createElement("input");
    c.type = "checkbox"; c.checked = noeuds.every(n => faits.get(n)); c.setAttribute("aria-label", nom);
    c.addEventListener("change", () => routeCocher(noeuds, c.checked, texte));
    return c;
  };
  if (b.genre !== "quete") {                                 // un Dofus obtenu, ou un succès sans quête connue
    const n = b.n, dofus = b.genre === "dofus", ligne = el("label", "case rt-arrivee"), nom = dofus ? n.d.nom : n.s.nom;
    const t = el("span", "succes-texte");
    t.append(el("span", "", nom), el("small", "", (dofus ? [...n.autres, ...(n.note ? [n.note] : [])].join(" · ") || (n.s.parQuete ? "Récompense de la quête " : "Récompense du succès ") + n.s.nom : n.s.desc) + " · niveau " + n.eff));
    const c = coche([n], nom + (fini ? " décoché" : dofus ? " obtenu" : " terminé"), nom);
    ligne.append(c, dofus ? iconeObjet(n.d.img) : iconeSucces(n.s, "petite"), t);
    li.appendChild(ligne);
    return li;
  }
  const s = b.de.s, tous = quetesDuSucces(s), ouvert = routeOuverts.has(b.n.cle) ? routeOuverts.get(b.n.cle) : ici;
  const tete = routeBouton("rt-bloc-tete", "", () => { routeOuverts.set(b.n.cle, !ouvert); afficherRoute(); });
  tete.setAttribute("aria-expanded", String(ouvert));
  const texte = el("span", "rt-texte"), rangs = b.noeuds.map(n => tous.indexOf(n.q) + 1).sort((x, y) => x - y);
  const suite = rangs.every((x, i) => !i || x === rangs[i - 1] + 1), partie = b.noeuds.length < tous.length;
  const nom = el("strong", "", s.nom);
  if (b.noeuds.some(n => n.histoire)) { const h = el("span", "rt-histoire", "Histoire"); h.title = "Quête de l'histoire principale"; nom.append(" ", h); }
  texte.append(nom, el("small", "", b.de.r.nom + " · niveau " + b.niv + (partie ? " · " + (rangs.length === 1 ? "quête " + rangs[0] : suite ? "quêtes " + rangs[0] + " à " + rangs[rangs.length - 1] : b.noeuds.length + " quêtes") + " sur " + tous.length : "")));
  if (ici) texte.prepend(el("span", "rt-ici", nb ? "Étape en cours" : "Prochaine étape"));
  const pour = new Set(b.noeuds.flatMap(n => [...n.dofus])), mini = el("span", "rt-mini");
  const liste = r.dofus.filter(d => pour.has(d.id) && d !== choisi);
  liste.slice(0, 4).forEach(d => mini.appendChild(routeMini(d, false)));
  if (liste.length > 4) { const p = el("small", "", "+" + (liste.length - 4)); p.title = liste.slice(4).map(d => d.nom).join(", "); mini.appendChild(p); }
  tete.append(iconeSucces(s, "petite"), texte, mini, el("span", "rt-nb", fini ? "✓" : nb + " / " + b.noeuds.length), el("span", "rt-chevron" + (ouvert ? " ouvert" : ""), "›"));
  li.appendChild(tete);
  if (!ouvert) return li;
  const corps = el("div", "rt-quetes");
  b.noeuds.forEach(n => {
    const rang = el("div", "ligne-quete"), et = el("label", "case"), t = el("span", "succes-texte");
    t.append(el("span", "", n.q.nom), el("small", "", "Niveau " + n.niv));
    n.notes.forEach(x => t.appendChild(el("small", "rt-note", x)));
    et.append(coche([n], n.q.nom, n.q.nom), t);
    rang.appendChild(et);
    if (n.q.etapes && n.q.etapes.length) rang.appendChild(routeBouton("bouton-solution", "Solution", () => ouvrirSolution(n.q, s, tous)));
    rang.append(liensDeQuete(n.q.id), boutonSuiviQuete(n.q.id));
    const outil = boutonOutilQuete(n.q.id);
    if (outil) rang.appendChild(outil);
    corps.appendChild(rang);
  });
  const pied = el("div", "rt-pied");
  if (b.noeuds.length > 1) pied.appendChild(routeBouton("bouton-solution", fini ? "Tout décocher" : "Tout cocher", () => routeCocher(b.noeuds, !fini, s.nom + (fini ? " décoché" : ""))));
  const faire = !fini && !s.hors && boutonFaire("quete:" + s.id);
  if (faire) pied.appendChild(faire);
  if (!s.hors) pied.appendChild(routeBouton("as-lien", "Voir le succès", () => ouvrirFicheEncy("succes", s.id)));
  corps.appendChild(pied);
  li.appendChild(corps);
  return li;
}
