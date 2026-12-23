/* Points de téléportation du Monde des Douze et trajet de la chasse aux Dopeuls.
   Positions des zaaps : repères « Zaap » du jeu (DofusDB, genre gzaapsjeu de l'Encyclopédie).
   Transports (dirigeable, bateau, plateforme, portail, points de téléportation) : donnés par l'utilisateur le 2026-12-21.
   Dans Dofus Unity, « /travel x,y » téléporte de lui-même au zaap débloqué le plus proche de la destination,
   puis le personnage marche. Utilisable dans node (module.exports) pour les tests. */
(function (racine) {
  "use strict";

  // zaaps d'Amakna à débloquer avant la chasse (proposés dans la fenêtre)
  const ZAAPS_AMAKNA = [
    { k: "sufokia", nom: "Sufokia", x: 13, y: 26 },
    { k: "rivage", nom: "Rivage sufokien", x: 10, y: 22 },
    { k: "foret", nom: "Bord de la forêt maléfique", x: -1, y: 13 },
    { k: "bouftous", nom: "Coin des Bouftous", x: 5, y: 7 },
    { k: "madrestam", nom: "Port de Madrestam", x: 7, y: -4 },
    { k: "village", nom: "Village d'Amakna", x: -2, y: 0 },
    { k: "chateau", nom: "Château d'Amakna", x: 3, y: -5 },
    { k: "craqueleurs", nom: "Montagne des Craqueleurs", x: -5, y: -8 }
  ];
  // zaaps facultatifs, hors du continent : ils évitent un transport
  const ZAAP_SOURCE = { k: "source", nom: "Lac Originel (La Source)", x: 20, y: 67 };
  const ZAAP_FORGELANCE = { k: "forgelance", nom: "Forgelance", x: 39, y: -82 };
  const ZAAPS_LOINTAINS = [ZAAP_SOURCE, ZAAP_FORGELANCE];

  // /travel vers le temple prend tout seul le transport (dit par l'utilisateur le 2026-12-21) : on copie le /travel du temple
  // temples hors du continent : on n'y va pas à pied, seulement par un transport (ou un zaap sur place)
  const ACCES_TEMPLES = {
    245104642: { transports: [{ nom: "le portail de La Source", x: -2, y: -2 }], zaap: "source" },     // Bellaphone
    226493185: { transports: [{ nom: "le dirigeable", x: -2, y: 4 }], zaap: "forgelance" },                                  // Forgelance
    177210626: { transports: [{ nom: "le bateau", x: 12, y: 3 }] },                                      // Ouginak
    163053570: { transports: [{ nom: "la plateforme", x: -4, y: -2 }] },                                 // Huppermage
    96471552: { transports: [{ nom: "le sous-marin", x: 9, y: 1 }] },                                    // Steamer
    148636161: { transports: [{ nom: "le point de téléportation", x: 14, y: 26 }, { nom: "le point de téléportation", x: 4, y: 0 }] }   // Eliotrope
  };

  // coût d'un saut, compté en cartes à pied (un zaap fait gagner du temps, mais pas rien)
  const COUT_ZAAP = 4, COUT_TRANSPORT = 3;

  const dist = (a, b) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
  const tousZaaps = () => ZAAPS_AMAKNA.concat(ZAAPS_LOINTAINS);

  /* Meilleure façon d'aller d'une position (ou de nulle part au départ) à un point du continent.
     de = { x, y, isole } ; isole : on ne peut pas en partir à pied (temple hors du continent). */
  function allerA(de, vers, zaaps) {
    let mieux = null;
    if (de && !de.isole) mieux = { cout: dist(de, vers), pied: dist(de, vers) };
    zaaps.forEach(z => {
      if (ZAAPS_LOINTAINS.includes(z)) return;              // zaaps hors du continent : seulement pour leur temple
      const c = COUT_ZAAP + dist(z, vers);
      if (!mieux || c < mieux.cout) mieux = { cout: c, zaap: z, pied: dist(z, vers) };
    });
    if (!mieux) mieux = { cout: 99, pied: 0 };            // aucun zaap débloqué et départ isolé
    return mieux;
  }

  /* Façon d'atteindre un temple : { cout, cible:{x,y}, zaap?, transport?, pied, apres:{x,y,isole} } */
  function atteindre(de, t, zaaps) {
    const acces = ACCES_TEMPLES[t.id];
    if (!acces) {
      const a = allerA(de, t, zaaps);
      return Object.assign(a, { cible: { x: t.x, y: t.y }, apres: { x: t.x, y: t.y } });
    }
    let mieux = null;
    if (acces.zaap) {
      const z = zaaps.find(x => x.k === acces.zaap);
      // /travel va au zaap débloqué le plus proche de la destination : celui d'ici passe avant le transport
      if (z) return { cout: COUT_ZAAP + dist(z, t), zaap: z, pied: dist(z, t), cible: { x: t.x, y: t.y }, apres: { x: t.x, y: t.y, isole: true } };
    }
    acces.transports.forEach(tr => {
      const a = allerA(de, tr, zaaps), c = a.cout + COUT_TRANSPORT;
      if (!mieux || c < mieux.cout) mieux = Object.assign(a, { cout: c, transport: tr, cible: { x: t.x, y: t.y }, apres: { x: tr.x, y: tr.y } });
    });
    return mieux;
  }

  function coutTour(ordre, depart, M) {
    let c = depart[ordre[0]];
    for (let i = 1; i < ordre.length; i++) c += M[ordre[i - 1]][ordre[i]];
    return c;
  }

  /* Ordre des temples : plus proche voisin depuis chaque départ, puis améliorations (déplacer un temple,
     retourner un morceau) tant que le tour raccourcit. temples = [{ id, x, y }] ; debloques = { clé: true } */
  function trajetDopeuls(temples, debloques, sens) {
    const zaaps = tousZaaps().filter(z => debloques && debloques[z.k]);
    const n = temples.length;
    if (!n) return { route: [], total: 0, zaaps };
    const depart = temples.map(t => atteindre(null, t, zaaps).cout);
    const M = temples.map(a => { const apres = atteindre(null, a, zaaps).apres; return temples.map(b => a === b ? 0 : atteindre(apres, b, zaaps).cout); });
    let meilleur = null, coutMeilleur = Infinity;
    for (let s = 0; s < n; s++) {
      const ordre = [s], reste = new Set(temples.map((_, i) => i)); reste.delete(s);
      while (reste.size) {
        const der = ordre[ordre.length - 1]; let b = -1;
        reste.forEach(j => { if (b < 0 || M[der][j] < M[der][b]) b = j; });
        ordre.push(b); reste.delete(b);
      }
      let c = coutTour(ordre, depart, M), mieux = true;
      while (mieux) {
        mieux = false;
        for (let i = 0; i < n && !mieux; i++) for (let j = 0; j < n && !mieux; j++) {
          if (i === j) continue;
          const o1 = ordre.slice(), [x] = o1.splice(i, 1); o1.splice(j, 0, x);        // déplacer un temple
          const c1 = coutTour(o1, depart, M);
          if (c1 < c - 1e-9) { ordre.splice(0, n, ...o1); c = c1; mieux = true; continue; }
          if (j > i + 1) {                                                              // retourner un morceau
            const o2 = ordre.slice(0, i).concat(ordre.slice(i, j + 1).reverse(), ordre.slice(j + 1));
            const c2 = coutTour(o2, depart, M);
            if (c2 < c - 1e-9) { ordre.splice(0, n, ...o2); c = c2; mieux = true; }
          }
        }
      }
      if (c < coutMeilleur) { coutMeilleur = c; meilleur = ordre; }
    }
    const route = meilleur.map(i => temples[i]);
    if (sens) route.reverse();
    return { route, total: coutTour(meilleur, depart, M), zaaps };
  }

  /* Chemin de chaque temple de la route, chacun depuis l'endroit où le précédent a laissé le joueur
     (point de départ du transport, ou temple). Renvoie un tableau aligné sur route. */
  function etapes(route, debloques) {
    const zaaps = tousZaaps().filter(z => debloques && debloques[z.k]);
    let de = null;
    return route.map(t => { const c = atteindre(de, t, zaaps); de = c.apres; return c; });
  }

  const api = { ZAAPS_AMAKNA, ZAAP_SOURCE, ZAAP_FORGELANCE, ZAAPS_LOINTAINS, ACCES_TEMPLES, COUT_ZAAP, COUT_TRANSPORT, trajetDopeuls, etapes, atteindre };
  racine.TRANSPORTS = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof window !== "undefined" ? window : globalThis);
