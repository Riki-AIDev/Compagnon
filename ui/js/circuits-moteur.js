/* ═══ Circuits de récolte sur la carte du monde ═══
   Demande de l'utilisateur (2026-12-22) : pour les ressources choisies dans la carte, proposer des boucles qui reviennent
   à leur départ (les premières ressources ont repoussé au retour), le plus longues possible dans la limite réglée,
   à pied : le seul zaap utilisé est celui du départ. On ne marche que sur des cartes connues (jamais la mer ni les trous) ;
   DofusDB ne donne pas les passages bloqués : seuls ceux signalés sur la carte (49-passages.js) sont évités. Ressources : /recoltable de DofusDB (ency.recoltes).
   Ici le calcul seul ; l'affichage est dans 48-circuits-recolte.js. */
export const CircuitsRecolte = (() => {
  const cle = (x, y) => x + "," + y;
  const xy = k => k.split(",").map(Number);

  /* distances à pied depuis une ou plusieurs cartes (largeur d'abord), jusqu'à max cartes ;
     parent pour refaire le chemin, origine = carte de départ la plus proche ;
     murs : Set des blocages, « x,y>X,Y » (on ne va pas de l'une à l'autre) ou « x,y » (carte infranchissable) */
  function parcours(pos, departs, max, murs = new Set()) {
    if (!Array.isArray(departs)) departs = [departs];
    const dist = new Map(), parent = new Map(), origine = new Map(), file = [];
    departs.forEach(k => { if (pos.has(k) && !murs.has(k) && !dist.has(k)) { dist.set(k, 0); origine.set(k, k); file.push(k); } });
    for (let i = 0; i < file.length; i++) {
      const k = file[i], d = dist.get(k);
      if (d >= max) continue;
      const [x, y] = xy(k);
      for (const v of [cle(x + 1, y), cle(x - 1, y), cle(x, y + 1), cle(x, y - 1)]) {
        if (!pos.has(v) || dist.has(v) || murs.has(v) || murs.has(k + ">" + v)) continue;
        dist.set(v, d + 1); parent.set(v, k); origine.set(v, origine.get(k)); file.push(v);
      }
    }
    return { dist, parent, origine };
  }
  function chemin(P, vers) {                // du départ de P jusqu'à « vers »
    const l = [vers];
    while (P.parent.has(l[l.length - 1])) l.push(P.parent.get(l[l.length - 1]));
    return l.reverse();
  }

  /* pos : Set ou Map des cartes du monde (« x,y ») ; cases : Map « x,y » → [[objet, quantité, souterrain]] des ressources choisies ;
     zaaps : [{ x, y, nom }] ; longueur : cartes à parcourir au plus (aller et retour compris) ; nb : circuits voulus ;
     saut : coût en cartes d'un /travel par zaap en cours de route (0 = à pied seulement, comme demandé au départ) ;
     murs : passages bloqués et cartes infranchissables (voir parcours) */
  function calculer({ pos, cases, zaaps, longueur = 60, nb = 3, saut = 0, murs = new Set() }) {
    const valeur = k => (cases.get(k) || []).reduce((n, r) => n + r[1], 0);
    const cache = new Map();
    const P = k => { let p = cache.get(k); if (!p) cache.set(k, p = parcours(pos, k, longueur, murs)); return p; };
    const pied = (a, b) => { const v = P(a).dist.get(b); return v === undefined ? Infinity : v; };
    const zcles = zaaps.map(z => cle(z.x, z.y)).filter(k => pos.has(k) && !murs.has(k)), zaapDe = new Map(zaaps.map(z => [cle(z.x, z.y), z]));
    // /travel en route : téléportation au zaap le plus proche de la destination, puis marche
    const proche = saut > 0 && zcles.length ? parcours(pos, zcles, longueur, murs) : null;
    const viaZaap = b => { const v = proche && proche.dist.get(b); return v === undefined || v === null ? Infinity : saut + v; };
    const d = (a, b) => Math.min(pied(a, b), viaZaap(b));
    const total = t => t.reduce((n, k, i) => n + d(k, t[(i + 1) % t.length]), 0);
    const resultats = [];
    zcles.forEach(zk => {
      const z = zaapDe.get(zk), depuis = parcours(pos, zk, Math.floor(longueur / 2), murs);
      const proximite = k => Math.min(depuis.dist.has(k) ? depuis.dist.get(k) : Infinity, viaZaap(k));
      let cands = [...cases.keys()].filter(k => k !== zk && proximite(k) <= longueur / 2);
      if (!cands.length) return;
      cands.sort((a, b) => valeur(b) / (proximite(b) + 4) - valeur(a) / (proximite(a) + 4));
      cands = cands.slice(0, 120);
      // insertion gourmande : la carte qui rapporte le plus par carte de détour, tant que la boucle tient dans la longueur
      let tour = [zk], lng = 0;
      const libres = new Set(cands);
      const inserer = () => {
        let ajout = false;
        for (;;) {
          let mieux = null;
          libres.forEach(c => {
            for (let i = 0; i < tour.length; i++) {
              const a = tour[i], b = tour[(i + 1) % tour.length];
              const delta = tour.length === 1 ? d(a, c) + d(c, a) : d(a, c) + d(c, b) - d(a, b);
              if (lng + delta > longueur) continue;
              const r = valeur(c) / (delta + .5);
              if (!mieux || r > mieux.r) mieux = { r, c, i, delta };
            }
          });
          if (!mieux) return ajout;
          tour.splice(mieux.i + 1, 0, mieux.c); lng += mieux.delta; libres.delete(mieux.c); ajout = true;
        }
      };
      const raccourcir = () => {                 // retourner un morceau de la boucle tant qu'elle raccourcit (coût exact : les sauts ne sont pas symétriques)
        let mieux = true;
        while (mieux) {
          mieux = false;
          for (let i = 1; i < tour.length - 1; i++) for (let j = i + 1; j < tour.length; j++) {
            const t = tour.slice(0, i).concat(tour.slice(i, j + 1).reverse(), tour.slice(j + 1)), c = total(t);
            if (c < lng - 1e-9) { tour = t; lng = c; mieux = true; }
          }
        }
      };
      lng = total(tour);
      for (let essai = 0; essai < 4; essai++) { const a = inserer(); raccourcir(); if (!a) break; }
      if (tour.length < 2) return;
      // chemin complet case par case, en tronçons (un nouveau tronçon à chaque saut de zaap) ; une ressource croisée en passant compte aussi
      const troncons = [{ saut: null, pas: [zk] }];
      for (let i = 0; i < tour.length; i++) {
        const a = tour[i], b = tour[(i + 1) % tour.length];
        if (pied(a, b) <= viaZaap(b)) troncons[troncons.length - 1].pas.push(...chemin(P(a), b).slice(1));
        else { const p = chemin(proche, b); troncons.push({ saut: zaapDe.get(p[0]), pas: p }); }
      }
      const vues = new Set(), etapes = [];
      troncons.forEach(t => t.pas.forEach(k => {
        if (vues.has(k) || !cases.has(k)) return;
        vues.add(k); const [x, y] = xy(k);
        etapes.push(Object.assign({ x, y, recoltes: cases.get(k) }, t.saut && !etapes.some(e => e.troncon === t) ? { saut: t.saut } : {}, { troncon: t }));
      }));
      etapes.forEach(e => delete e.troncon);
      const points = etapes.reduce((n, e) => n + e.recoltes.reduce((m, r) => m + r[1], 0), 0);
      const aPied = troncons.reduce((n, t) => n + t.pas.length - 1, 0), sauts = troncons.length - 1;
      troncons.forEach(t => { t.pas = t.pas.map(xy); });
      resultats.push({ zaap: z, longueur: aPied + sauts * saut, aPied, sauts, points, etapes, troncons, chemin: troncons.flatMap(t => t.pas), cles: vues });
    });
    // les meilleurs, sans deux circuits qui passent presque par les mêmes cartes
    resultats.sort((a, b) => b.points - a.points || a.longueur - b.longueur);
    const choisis = [];
    resultats.forEach(r => {
      if (choisis.length >= nb) return;
      if (choisis.some(c => [...r.cles].filter(k => c.cles.has(k)).length > .5 * r.cles.size)) return;
      choisis.push(r);
    });
    choisis.forEach(r => delete r.cles);
    return choisis;
  }

  return { calculer, parcours };
})();
