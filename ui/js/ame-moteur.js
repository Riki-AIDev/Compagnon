/* Combat tactique de la quête « Une âme en peine » (Minogolem séculaire) : règles et calcul du meilleur coup. Aucune dépendance.
   Règles : sorts 4758, 4759, 4763, 4788 à 4790 de DofusDB et guide Dofus pour les Noobs. Plan relevé sur l'image de ce guide, puis recoupé
   avec celui de Teckium (capture du jeu de novembre 2026) : même sol, 24 blocs au départ. # = case où l'on marche, X = bloc fixe, espace = trou.
   Arrivée en haut, départ en bas. Un mur peut tomber sur la case verte (vu en jeu par Teckium) : elle n'est alors plus accessible. */
const AME_PLAN = [
  "              #              ",
  "             # #             ",
  "            #   #            ",
  "           #   # #           ",
  "          #   #   #          ",
  "         # # # # # #         ",
  "        #   #   #   #        ",
  "       X #   #   #   X       ",
  "      #   # X # X #   #      ",
  "     # # #   # # # # # #     ",
  "    # X #   #   #   # X #    ",
  "   # #   # #   # # # X # #   ",
  "  #   #   #   #   #   #   #  ",
  "   # # # # # # #   #   # #   ",
  "    #   #   #   #   #   # X  ",
  "   #   #   # X   # # # # #   ",
  "  #   #   # X #   #   # X #  ",
  "   # X # # # # # #   #   #   ",
  "    # X #   #   # X #   #    ",
  "   # # #   # #   # # # # #   ",
  "  #   #   #   # X #   #   #  ",
  "   # # # #   #   #   # # #   ",
  "    #   # X #   #   # X #    ",
  "   #   # #   # # # #   X #   ",
  "  #   # X #   #   #   # X #  ",
  "   # # # # # # # X # # # #   ",
  "    #   #   #   #   #   #    ",
  "     #   # # # # # # # #     ",
  "      #   # X #   # X #      ",
  "       # #   # # #   #       ",
  "        #   # X #   #        ",
  "         # # #   # #         ",
  "          #   #   #          ",
  "           # # # #           ",
  "            #   #            ",
  "             # #             ",
  "              #              "
];
const AmeMoteur = (function () {
  "use strict";
  const L = 29, H = AME_PLAN.length;                                       // une case = ligne * L + colonne ; seules les cases de même parité existent
  const DEPART = (H - 1) * L + 14, SORTIE = 14;
  const DIRS = [-L - 1, -L + 1, L - 1, L + 1];                              // haut gauche, haut droite, bas gauche, bas droite
  const COINS = { hg: 0, hd: 1, bg: 2, bd: 3 };
  const MUR_DE = { hg: L + 1, hd: L - 1, bg: -L + 1, bd: -L - 1 };          // le mur tombe du côté opposé au coin du golem
  const RELANCE = 10, PA = 10, PV = 50;
  const SERIES = ["GSOS", "GOSO", "SGOG", "OGSG", "OSGS", "SOGO"];          // ordres possibles (effets du sort « Labyrinthe ») : G sang, S sel, O or ; le 4e est toujours le 2e
  const colonne = c => c % L;

  /* Plan de la salle : sol[c] = 1 si on peut y marcher. « corrections » : cases dont l'état a été inversé par le joueur. */
  function creerPlan(corrections) {
    const sol = new Uint8Array(L * H), bloc = new Uint8Array(L * H);
    AME_PLAN.forEach((l, j) => { for (let i = 0; i < L; i++) { if (l[i] === "#") sol[j * L + i] = 1; else if (l[i] === "X") bloc[j * L + i] = 1; } });
    (corrections || []).forEach(c => { if (c >= 0 && c < sol.length && c !== DEPART && c !== SORTIE) { sol[c] = sol[c] ? 0 : 1; bloc[c] = 0; } });
    const voisins = [];
    for (let c = 0; c < sol.length; c++) voisins.push(sol[c] ? DIRS.map(d => c + d).filter(n => n >= 0 && n < sol.length && Math.abs(colonne(n) - colonne(c)) === 1 && sol[n]) : []);
    return { sol, bloc, voisins, distances: new Map() };
  }
  // ensemble de murs sous forme de texte trié : sert aussi de clé de mémoire
  const avecMur = (m, c) => { const l = m ? m.split(",") : []; l.push(String(c)); return l.sort().join(","); };
  const sansMur = (m, c) => m.split(",").filter(x => x !== String(c)).join(",");
  const aMur = (m, c) => ("," + m + ",").includes("," + c + ",");
  function distances(plan, murs) {                                          // nombre de cases jusqu'à la sortie, depuis chaque case
    let d = plan.distances.get(murs);
    if (d) return d;
    if (plan.distances.size > 60000) plan.distances.clear();
    d = new Uint8Array(L * H).fill(255);
    const bloque = new Uint8Array(L * H);
    if (murs) murs.split(",").forEach(c => { bloque[c] = 1; });
    if (!bloque[SORTIE]) d[SORTIE] = 0;
    for (let file = bloque[SORTIE] ? [] : [SORTIE]; file.length;) {
      const suite = [];
      for (const c of file) for (const n of plan.voisins[c]) if (d[n] === 255 && !bloque[n]) { d[n] = d[c] + 1; suite.push(n); }
      file = suite;
    }
    plan.distances.set(murs, d);
    return d;
  }
  const depart = () => ({ p: DEPART, murs: "", rapide: 0, decalage: 0, pv: PV, coins: { C: "hg", S: "hd", O: "bg", G: "bd" } });

  /* Le golem annoncé échange sa place avec le Séculaire, puis un mur tombe contre la momie */
  function jouerGolem(coins, g) {
    const la = coins[g];
    return { coins: { ...coins, [g]: coins.C, C: la }, sens: MUR_DE[la] };
  }
  function caseDuMur(plan, p, sens, murs) {                                 // -1 : trou, bloc ou mur déjà présent, rien n'apparaît
    const c = p + sens;
    return plan.voisins[p].includes(c) && !aMur(murs, c) ? c : -1;
  }

  /* Tout ce que la momie peut faire pendant un tour. Chaque coup : position, murs, relances, PV, étapes à suivre. */
  function coups(plan, e) {
    const res = new Map();
    const garder = (x, cout) => {
      const k = x.p + "|" + x.murs + "|" + x.r + "|" + x.d + "|" + x.pv, deja = res.get(k);
      if (!deja || deja.cout > cout) res.set(k, { p: x.p, murs: x.murs, rapide: Math.max(0, x.r - 1), decalage: Math.max(0, x.d - 1), pv: x.pv - 1, etapes: x.etapes, cout });
    };
    const explorer = x => {
      garder(x, x.etapes.length);
      if (x.p === SORTIE) return;
      if (x.pm > 0) for (const n of plan.voisins[x.p]) if (!aMur(x.murs, n) && !x.vues.includes(n)) explorer({ ...x, p: n, pm: x.pm - 1, vues: [...x.vues, n], etapes: [...x.etapes, { t: "va", c: n }] });
      if (x.pa > 0 && x.r === 0 && !x.aR) explorer({ ...x, pm: x.pm + 1, r: RELANCE, pa: x.pa - 1, aR: true, etapes: [...x.etapes, { t: "rapide" }] });
      if (x.pa > 0 && x.d === 0 && !x.aD) for (const s of DIRS) {
        const mur = x.p + s, vers = mur + s;
        if (aMur(x.murs, mur) && plan.voisins[mur].includes(vers) && !aMur(x.murs, vers)) explorer({ ...x, murs: avecMur(sansMur(x.murs, mur), vers), d: RELANCE, pa: x.pa - 1, aD: true, etapes: [...x.etapes, { t: "pousse", c: mur, vers }] });
      }
    };
    const base = { p: e.p, murs: e.murs, r: e.rapide, d: e.decalage, pv: e.pv, pm: 1, pa: PA, vues: [e.p], etapes: [], aR: false, aD: false };
    explorer(base);
    // Placidité juste assez de fois pour rendre un sort disponible tout de suite
    new Set([e.rapide, e.decalage]).forEach(n => {
      if (n > 0 && n < PA && n < e.pv - 1) {
        const avant = new Set(res.keys());
        explorer({ ...base, r: Math.max(0, e.rapide - n), d: Math.max(0, e.decalage - n), pv: e.pv - n, pa: PA - n, etapes: [{ t: "placidite", n }] });
        res.forEach((c, k) => { if (!avant.has(k) && !c.etapes.some(x => x.t === "rapide" || x.t === "pousse")) res.delete(k); });      // des PV perdus pour rien
      }
    });
    return [...res.values()];
  }
  function finirTour(plan, coins, g, coup) {                                // état au début du tour suivant
    const { coins: apres, sens } = jouerGolem(coins, g), mur = coup.p === SORTIE ? -1 : caseDuMur(plan, coup.p, sens, coup.murs);
    return { p: coup.p, murs: mur < 0 ? coup.murs : avecMur(coup.murs, mur), rapide: coup.rapide, decalage: coup.decalage, pv: coup.pv, coins: apres, mur };
  }
  const REGLAGES = { pv: .55, rapide: .15, decalage: .4, choix: 1, large: 80 };
  function noter(plan, e, tours, R) {                                       // plus c'est petit, mieux c'est
    const d = distances(plan, e.murs), reste = d[e.p];
    if (reste === 255) return 400 + (e.decalage + 1) * 3 - e.pv * .1;         // enfermé : seul Décalage peut encore ouvrir
    const marge = e.pv - reste, issues = plan.voisins[e.p].filter(n => !aMur(e.murs, n) && d[n] < reste).length;
    return reste + R.pv * (PV - e.pv - tours) + R.rapide * e.rapide + R.decalage * e.decalage - (issues > 1 ? R.choix : 0) + (marge < 0 ? 100 - marge * 5 : marge < 2 ? 3 : 0);
  }
  /* Meilleure suite de coups sur les golems annoncés (recherche en faisceau). Renvoie { etapes (par tour), gagne } ou null. */
  function conseiller(plan, e0, golems, reglages) {
    const R = Object.assign({}, REGLAGES, reglages);
    let front = [{ ...e0, avant: null }], coins = e0.coins, meilleur = null;
    for (let t = 0; t < golems.length; t++) {
      const suite = new Map();
      for (const e of front) for (const c of coups(plan, e)) {
        if (c.p === SORTIE) { if (!meilleur || c.pv > meilleur.pv) meilleur = { ...c, mur: -1, avant: e, coup: c }; continue; }
        if (c.pv <= 0) continue;
        const n = finirTour(plan, coins, golems[t], c), k = n.p + "|" + n.rapide + "|" + n.decalage + "|" + n.pv + "|" + n.murs;
        if (!suite.has(k)) { n.avant = e; n.coup = c; suite.set(k, n); }
      }
      if (meilleur) break;
      coins = jouerGolem(coins, golems[t]).coins;
      front = [...suite.values()];
      if (!front.length) return null;
      front.forEach(x => { x.note = noter(plan, x, PV - e0.pv + t + 1, R); });
      front.sort((a, b) => a.note - b.note || a.coup.cout - b.coup.cout);
      front = front.slice(0, R.large);
    }
    const fin = meilleur || front[0], tours = [];
    for (let x = fin; x && x.avant; x = x.avant) tours.unshift({ coup: x.coup, mur: x.mur });
    return { tours, gagne: !!meilleur, enferme: !meilleur && fin.note >= 400 };
  }
  /* Golems d'une série de 4 à partir de ce qui est déjà connu (« GS » → « GSOS ») ; inchangé s'il reste un doute */
  function completerSerie(debut) {
    const s = SERIES.filter(x => x.startsWith(debut));
    return s.length === 1 ? s[0] : debut;
  }
  return { L, H, DEPART, SORTIE, DIRS, COINS, SERIES, PV, creerPlan, depart, coups, finirTour, jouerGolem, conseiller, completerSerie, distances, aMur, avecMur, sansMur };
})();
if (typeof module !== "undefined") module.exports = AmeMoteur;
