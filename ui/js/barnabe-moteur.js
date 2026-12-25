/* Combat tactique de la quête « Barnabé dans l'espace » (657) : le joueur, transformé en Entraîneur (invulnérable, immobile), invoque trois gladiateurs
   et joue Barnabé, qui doit survivre, contre quatre démons. Aucune dépendance, utilisable dans node.
   Règles : DofusDB, monstres 3981 à 3989 (PV, PA, PM, résistances, sorts), relevés le 2026-12-24. Dommages = moyenne du sort × (1 + caractéristique / 100),
   sans coup critique : une estimation, le joueur recopie les vrais PV.
   Plan : relevé sur le guide de Dofus pour les Noobs (Dofus 2), puis corrigé case par case sur une capture de l'utilisateur (Dofus Unity 3.8, 2026-12-24).
   # = sol, X = bloc (coupe la vue), espace = vide ou fossé. Ligne = i, colonne = j − JMIN ; à l'écran, x = j − i et y = i + j. */
const BARNABE_PLAN = [
  "     ########         ",
  "   ############       ",
  "   ########X####      ",
  "  X########X#####     ",
  "  X X###### XX####    ",
  "  X X  ############   ",
  "  #################   ",
  " ########  XX#######  ",
  " #X X######X########  ",
  " #X X#########X X#### ",
  " ######X######X X#### ",
  " #####XX  ########### ",
  "  ################### ",
  "   #########  X X#### ",
  "   #XXX ######X X#### ",
  "   ####X######X X#### ",
  "    ###X############# ",
  "     #############    ",
  "        #########     ",
  "            #####     "
];
const BarnabeMoteur = (function () {
  "use strict";
  const IMIN = -18, JMIN = -10, NI = BARNABE_PLAN.length, NJ = BARNABE_PLAN[0].length, NC = NI * NJ;
  const existe = (i, j) => i >= IMIN && i < IMIN + NI && j >= JMIN && j < JMIN + NJ;
  const C = (i, j) => (i - IMIN) * NJ + (j - JMIN), I = c => Math.floor(c / NJ) + IMIN, J = c => c % NJ + JMIN;
  const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]];
  /* Combattants : res = résistances en % (n neutre, t terre, f feu, e eau, a air) ; mult = 1 + caractéristique / 100 */
  const TYPES = {
    moi: { nom: "Toi", lettre: "T", camp: 1, pv: 1, pa: 3, pm: -1, mult: 1, res: {}, img: 278 },
    eca: { nom: "Ecaflip", lettre: "E", camp: 1, pv: 2100, pa: 10, pm: 5, mult: 9, res: { t: 20, a: 20 }, img: 1260, appel: "appelEca" },
    cra: { nom: "Crâ", lettre: "C", camp: 1, pv: 2100, pa: 10, pm: 5, mult: 9, res: { f: 20, e: 20 }, img: 1258, appel: "appelCra" },
    feca: { nom: "Feca", lettre: "F", camp: 1, pv: 2100, pa: 10, pm: 5, mult: 9, res: { n: 10, t: 10, f: 10, e: 10, a: 10 }, img: 1259, appel: "appelFeca" },
    barnabe: { nom: "Barnabé", lettre: "B", camp: 1, pv: 5100, pa: 9, pm: 4, mult: 8, res: {}, img: 283 },
    trantroa: { nom: "Trantroa", lettre: "Tr", camp: 2, pv: 3900, pa: 12, pm: 5, mult: 5, res: { n: 2, t: -20, f: 25, e: 11, a: 22 }, img: 1215 },
    vindeux: { nom: "Vindeux", lettre: "V", camp: 2, pv: 3900, pa: 12, pm: 5, mult: 5, res: { n: 22, t: 2, f: -20, e: 25, a: 11 }, img: 1214 },
    seith: { nom: "Seith", lettre: "Se", camp: 2, pv: 3900, pa: 12, pm: 6, mult: 5, res: { n: -20, t: 25, f: 11, e: 22, a: 2 }, img: 1216 },
    soissanth: { nom: "Soissanth", lettre: "So", camp: 2, pv: 3900, pa: 12, pm: 5, mult: 5, res: { n: 25, t: 11, f: 22, e: 2, a: -20 }, img: 1217 }
  };
  /* Sorts : d = [[élément, moyenne], …] ; tour / cible = lancers au plus par tour / par cible ; forme de la portée : ligne, diag ; zone : x (croix), c (croix diagonale), r2 (cercle 2) */
  const SORTS = {
    eponge: { img: 15509, nom: "Éponge", de: "moi", pa: 3, min: 1, max: 15, tour: 1, init: 1 },
    engueulade: { img: 15499, nom: "Engueulade", de: "moi", pa: 3, min: 1, max: 15, tour: 1, relance: 4, init: 3 },
    bleuph: { img: 12297, nom: "Bleuph", de: "eca", pa: 3, min: 1, max: 4, vue: 1, cible: 1, d: [["ea", 33.5]] },
    saut: { img: 12298, nom: "Saut du Félin", de: "eca", pa: 1, min: 0, max: 2, vue: 1, tour: 3 },
    chance: { img: 12295, nom: "Chance Tournante", de: "eca", pa: 2, min: 0, max: 6, vue: 1, tour: 1, relance: 4 },
    recul: { img: 11876, nom: "Trait de Recul", de: "cra", pa: 4, min: 1, max: 8, vue: 1, ligne: 1, cible: 1, d: [["a", 24.5]], pousse: 4 },
    poison: { img: 11889, nom: "Trait Empoisonné", de: "cra", pa: 3, min: 2, max: 10, vue: 1, cible: 1, poison: 11.5 },
    magique: { img: 12527, nom: "Trait Magique", de: "cra", pa: 4, min: 1, max: 12, vue: 1, cible: 1, d: [["f", 26.5]] },
    muraille: { img: 12137, nom: "Muraille", de: "feca", pa: 2, soi: 1, tour: 1, relance: 3 },
    enflammee: { img: 12135, nom: "Attaque Enflammée", de: "feca", pa: 3, min: 1, max: 8, vue: 1, cible: 1, d: [["f", 18.5]] },
    cataracte: { img: 12134, nom: "Cataracte", de: "feca", pa: 3, min: 1, max: 5, vue: 1, tour: 1, zone: "c", d: [["n", 20.5]], retraitPa: 3 },
    morve: { nom: "Morve attractive", de: "barnabe", pa: 3, min: 1, max: 5, vue: 1, ligne: 1, tour: 1, d: [["e", 55.5]], vol: 1, attire: 5 },
    evaporation: { nom: "Évaporation gastrique", de: "barnabe", pa: 3, soi: 1, zone: "r2", tour: 1, d: [["a", 45.5]], retraitPa: 1, retraitPm: 1 },
    charge: { nom: "Charge porcine", de: "barnabe", pa: 3, min: 1, max: 2, vue: 1, ligne: 1, cible: 1, d: [["n", 65.5]], pousse: 1 },
    haleine: { nom: "Brute Haleine", de: "trantroa", pa: 5, min: 1, max: 3, vue: 1, ligne: 1, tour: 1, zone: "x", d: [["n", 40.5]], manquants: .33 },
    poing: { nom: "Poing terne", de: "trantroa", pa: 5, min: 1, max: 3, vue: 1, diag: 1, tour: 1, zone: "x", d: [["f", 40.5]], manquants: .33 },
    massurance: { nom: "Massurance", de: "vindeux", pa: 4, min: 1, max: 6, vue: 1, ligne: 1, tour: 2, cible: 1, d: [["a", 55.5]] },
    mecontentement: { nom: "Mécontentement", de: "vindeux", pa: 4, min: 2, max: 5, vue: 1, ligne: 1, tour: 2, cible: 1, d: [["e", 55.5]], retraitPa: 3 },
    tourbete: { nom: "Tourbête", de: "seith", pa: 4, min: 1, max: 3, vue: 1, tour: 2, cible: 1, d: [["a", 20], ["e", 20]] },
    massue: { nom: "Massue", de: "seith", pa: 4, min: 1, max: 1, tour: 2, cible: 1, d: [["t", 20], ["f", 20], ["n", 20]] },
    poinzon: { nom: "Poinzon", de: "soissanth", pa: 4, min: 5, max: 10, vue: 1, tour: 2, cible: 1, d: [["n", 45]] },
    taplaudissement: { nom: "Taplaudissement", de: "soissanth", pa: 4, min: 5, max: 10, vue: 1, ligne: 1, tour: 2, cible: 1, d: [["a", 20]] }
  };
  const sortsDe = k => Object.keys(SORTS).filter(s => SORTS[s].de === k);
  const GLADIATEURS = ["eca", "feca", "cra"], APPELS = ["cra", "feca", "eca"],   // APPELS : ordre d'invocation conseillé
    DEMONS = ["trantroa", "vindeux", "seith", "soissanth"];
  const DEPART = { moi: C(0, 0), barnabe: C(-1, -3), trantroa: C(-17, 1), vindeux: C(-18, -3), seith: C(-16, -6), soissanth: C(-14, -4) };
  const CASES_DEPART = [C(-5, -5), C(-4, 2), C(-1, -3), C(0, 0), C(-2, 7)];
  /* réglés par simulation (scratchpad, 2026-12-24) */
  const REGLAGES = { mort: 2935, racine: 101, trantroa: .52, danger: 1.1, barnabe: .8, risqueB: 1829, risqueG: 691, avance: 14, chance: 365, elan: 435, prudence: .08, puissance: .5, faisceau: 18, etapes: 99, trajets: 9, bonnes: 0, foyer: 1, marge: 1, essais: 0, suite: 1, force: 1.3, leurre: 0 };
  /* conseils donnés au joueur : 5 actions et deux déplacements au plus (avancer, frapper, se replier), les 10 meilleures fins de tour jouées à l'avance,
     l'Entraîneur sert d'appât. Contre des démons 30 % plus forts que prévu : 63 % de victoires simulées, 45 % sans anticipation ni appât (40 combats chacun) */
  const COURTS = { etapes: 5, trajets: 2, essais: 10, leurre: 2 };

  /* ── Plan ── */
  function creerPlan(corrections) {
    const sol = new Uint8Array(NC), bloc = new Uint8Array(NC);
    BARNABE_PLAN.forEach((l, k) => { for (let m = 0; m < NJ; m++) { if (l[m] === "#") sol[k * NJ + m] = 1; else if (l[m] === "X") bloc[k * NJ + m] = 1; } });
    Object.entries(corrections || {}).forEach(([c, t]) => { c = Number(c); if (!(c >= 0 && c < NC)) return; sol[c] = t === "#" ? 1 : 0; bloc[c] = t === "X" ? 1 : 0; });
    const voisins = [];
    for (let c = 0; c < NC; c++) voisins.push(sol[c] ? DIRS.map(([a, b]) => existe(I(c) + a, J(c) + b) ? C(I(c) + a, J(c) + b) : -1).filter(v => v >= 0 && sol[v]) : []);
    return { sol, bloc, voisins, vues: new Map(), zones: new Map(), dangers: new Map(), marches: new Map() };
  }
  const distance = (a, b) => Math.abs(I(a) - I(b)) + Math.abs(J(a) - J(b));
  /* cases traversées entre deux centres, sans les extrémités (null : un bloc coupe la vue) ; passer par un coin ne coupe pas */
  function traversees(plan, a, b) {
    const cle = a < b ? a * NC + b : b * NC + a;
    if (plan.vues.has(cle)) return plan.vues.get(cle);
    const i0 = I(a), j0 = J(a), di = I(b) - i0, dj = J(b) - j0, n = Math.max(Math.abs(di), Math.abs(dj)) * 8, l = [];
    let r = l;
    for (let k = 1; k < n; k++) {
      const fi = i0 + di * k / n, fj = j0 + dj * k / n, ri = Math.round(fi), rj = Math.round(fj);
      if (Math.abs(Math.abs(fi - ri) - .5) < 1e-9 || Math.abs(Math.abs(fj - rj) - .5) < 1e-9) continue;
      const c = C(ri, rj);
      if (c === a || c === b || l.includes(c)) continue;
      if (plan.bloc[c]) { r = null; break; }
      l.push(c);
    }
    plan.vues.set(cle, r);
    return r;
  }
  function vue(plan, a, b, occ) { const t = traversees(plan, a, b); return !!t && (!occ || !t.some(c => occ.has(c))); }
  /* portée d'un sort (sans la vue) : en diagonale, elle se compte en pas de diagonale */
  function aPortee(s, a, b) {
    const di = Math.abs(I(a) - I(b)), dj = Math.abs(J(a) - J(b));
    if (s.diag) return di === dj && di >= s.min && di <= s.max;
    if (s.ligne && di && dj) return false;
    return di + dj >= s.min && di + dj <= s.max;
  }
  function atteignables(plan, depart, pm, occ) {
    const res = new Map([[depart, []]]);
    for (let file = [depart], d = 0; file.length && d < pm; d++) {
      const suite = [];
      for (const c of file) for (const v of plan.voisins[c]) if (!res.has(v) && !(occ && occ.has(v))) { res.set(v, res.get(c).concat(v)); suite.push(v); }
      file = suite;
    }
    return res;
  }
  /* distance à pied depuis une case, sans tenir compte des combattants */
  function marche(plan, c) {
    if (plan.marches.has(c)) return plan.marches.get(c);
    const d = new Int16Array(NC).fill(99); d[c] = 0;
    for (let f = [c]; f.length;) { const s = []; for (const x of f) for (const v of plan.voisins[x]) if (d[v] === 99) { d[v] = d[x] + 1; s.push(v); } f = s; }
    plan.marches.set(c, d);
    return d;
  }
  const zone = (z, c) => {
    const i = I(c), j = J(c), l = [c];
    if (z === "x") DIRS.forEach(([a, b]) => existe(i + a, j + b) && l.push(C(i + a, j + b)));
    if (z === "c") [[1, 1], [1, -1], [-1, 1], [-1, -1]].forEach(([a, b]) => existe(i + a, j + b) && l.push(C(i + a, j + b)));
    if (z === "r2") for (let a = -2; a <= 2; a++) for (let b = -2; b <= 2; b++) if ((a || b) && Math.abs(a) + Math.abs(b) <= 2 && existe(i + a, j + b)) l.push(C(i + a, j + b));
    return l;
  };

  /* ── État : { tour, actif, ordre: [clés], u: { clé: { c, pv, rel: { sort: tours }, moinsPa, moinsPm, plusPm, bonus, chance, poison } }, pa, pm, lances } ── */
  const unite = (k, c) => ({ c, pv: TYPES[k].pv, rel: {}, moinsPa: 0, moinsPm: 0, plusPm: 0, bonus: 0, chance: 0, poison: 0 });
  function depart() {
    const u = {}; Object.keys(DEPART).forEach(k => { u[k] = unite(k, DEPART[k]); });
    Object.entries(SORTS).forEach(([k, s]) => { if (s.init) u.moi.rel[k] = s.init; });
    return entrer({ tour: 1, actif: "moi", ordre: ["moi", "trantroa", "barnabe", "vindeux", "seith", "soissanth"], u, pa: 0, pm: 0, lances: {} }, true);
  }
  const copier = e => { const u = {}; for (const k in e.u) { const x = e.u[k]; u[k] = { ...x, rel: { ...x.rel } }; } return { ...e, ordre: e.ordre.slice(), u, lances: { ...e.lances } }; };
  const vivant = (e, k) => !!e.u[k] && e.u[k].pv > 0;
  const demons = e => DEMONS.filter(k => vivant(e, k)), allies = e => ["barnabe"].concat(GLADIATEURS).filter(k => vivant(e, k));
  const issue = e => !vivant(e, "barnabe") ? "perdu" : demons(e).length ? "" : "gagne";
  const occupees = (e, sauf) => { const s = new Set(); for (const k in e.u) if (k !== sauf && e.u[k].pv > 0) s.add(e.u[k].c); return s; };
  /* début du tour du combattant actif : relances, poison, PA et PM disponibles (modifie e) */
  function entrer(e, premier) {
    const x = e.u[e.actif], t = TYPES[e.actif];
    if (!premier) for (const s in x.rel) if (x.rel[s] > 0 && !--x.rel[s]) delete x.rel[s];
    if (x.poison > 0) { x.poison--; x.pv = Math.max(0, x.pv - Math.round(SORTS.poison.poison * TYPES.cra.mult * (1 - (t.res.n || 0) / 100))); }
    if (e.actif === "eca") for (const k in e.u) if (e.u[k].chance) e.u[k].chance = e.u[k].chance === 1 ? 2 : 0;
    if (e.actif === "moi") for (const k in e.u) e.u[k].bonus = 0;
    e.pa = Math.max(0, t.pa - x.moinsPa); e.pm = Math.max(0, t.pm - x.moinsPm + x.plusPm); e.lances = {};
    x.moinsPa = 0; x.moinsPm = 0; x.plusPm = 0;
    return e;
  }
  /* passe au combattant suivant encore en vie */
  function suivant(e0) {
    const e = copier(e0);
    for (let n = 0, i = e.ordre.indexOf(e.actif); n < e.ordre.length; n++) {
      i = (i + 1) % e.ordre.length; if (!i) e.tour++;
      if (!vivant(e, e.ordre[i])) continue;
      e.actif = e.ordre[i]; entrer(e);
      if (vivant(e, e.actif)) break;                                          // mort du poison : au suivant
    }
    return e;
  }

  /* ── Effets d'un sort ── */
  function degats(e, de, vers, s) {
    if (!s.d || vers === "moi") return 0;
    const a = TYPES[de], b = TYPES[vers], x = e.u[vers];
    let n = 0;
    for (const [el, v] of s.d) { const r = el === "ea" ? ((b.res.e || 0) + (b.res.a || 0)) / 2 : b.res[el] || 0; n += (v * a.mult + e.u[de].bonus) * (1 - r / 100); }
    if (s.manquants) n += s.manquants * (a.pv - e.u[de].pv) * (1 - (b.res[s.d[0][0]] || 0) / 100);
    if (x.chance === 2) n *= 2;
    return Math.round(n);
  }
  function blesser(e, k, n) { const x = e.u[k]; x.pv = x.chance === 1 ? Math.min(TYPES[k].pv, x.pv + n) : Math.max(0, x.pv - n); }
  function glisser(plan, e, k, di, dj, n) {
    const occ = occupees(e, k);
    for (; n > 0; n--) { const i = I(e.u[k].c) + di, j = J(e.u[k].c) + dj; if (!existe(i, j) || !plan.sol[C(i, j)] || occ.has(C(i, j))) return; e.u[k].c = C(i, j); }
  }
  const camp = k => TYPES[k].camp;
  /* lance un sort : nouvel état, e.touches = [[clé, dégâts]] */
  function lancer(plan, e0, cle, c) {
    const e = copier(e0), s = SORTS[cle], de = e.actif, x = e.u[de], touches = [], deplaces = [], centre = s.soi ? x.c : c;
    e.pa -= s.pa; e.lances[cle] = (e.lances[cle] || 0) + 1;
    if (s.relance) x.rel[cle] = s.relance;
    const sur = Object.keys(e.u).filter(k => vivant(e, k) && (s.zone ? zone(s.zone, centre).includes(e.u[k].c) : e.u[k].c === centre));
    if (cle === "eponge") sur.forEach(k => { const y = e.u[k]; y.pv = Math.min(TYPES[k].pv, y.pv + Math.round(TYPES[k].pv / 10)); touches.push([k, 0]); });
    else if (cle === "engueulade") allies(e).filter(k => zone("x", c).includes(e.u[k].c)).forEach(k => { e.u[k].bonus = 100; touches.push([k, 0]); });
    else if (cle === "saut") sur.forEach(k => { if (k === de) e.pm++; else e.u[k].plusPm++; touches.push([k, 0]); });
    else if (cle === "chance") sur.forEach(k => { e.u[k].chance = 1; touches.push([k, 0]); });
    else if (cle === "poison") sur.forEach(k => { e.u[k].poison = 2; e.lances[cle + "@" + k] = 1; touches.push([k, 0]); });
    else if (cle !== "muraille") sur.filter(k => camp(k) !== camp(de)).forEach(k => {
      const n = degats(e0, de, k, s);
      blesser(e, k, n); touches.push([k, n]);
      if (s.vol) x.pv = Math.min(TYPES[de].pv, x.pv + Math.round(n / 2));
      if (s.cible) e.lances[cle + "@" + k] = 1;
      if (s.retraitPa) e.u[k].moinsPa += s.retraitPa;
      if (s.retraitPm) e.u[k].moinsPm += s.retraitPm;
      if (e.u[k].pv > 0 && (s.pousse || s.attire)) { const avant = e.u[k].c, di = Math.sign(I(c) - I(x.c)), dj = Math.sign(J(c) - J(x.c)); if (s.pousse) glisser(plan, e, k, di, dj, s.pousse); else glisser(plan, e, k, -di, -dj, s.attire); if (e.u[k].c !== avant) deplaces.push([k, avant, e.u[k].c]); }
    });
    e.touches = touches; e.deplaces = deplaces;
    return e;
  }
  const disponible = (e, cle) => { const s = SORTS[cle]; return e.pa >= s.pa && !e.u[e.actif].rel[cle] && (!s.tour || (e.lances[cle] || 0) < s.tour); };
  /* cases visées utiles d'un sort offensif, depuis la case « a » */
  function visees(plan, e, cle, a, occ, leurre) {                              // leurre : l'Entraîneur, invulnérable, compte aussi comme cible
    const s = SORTS[cle], ennemis = Object.keys(e.u).filter(k => vivant(e, k) && camp(k) !== camp(e.actif) && (leurre || k !== "moi")), l = [];
    if (s.soi) return ennemis.some(k => distance(a, e.u[k].c) <= 2) ? [a] : [];
    const cases = new Set();
    ennemis.forEach(k => { if (s.cible && e.lances[cle + "@" + k]) return; if (cle === "poison" && e.u[k].poison > 1) return; if (s.zone) zone(s.zone, e.u[k].c).forEach(c => (plan.sol[c]) && cases.add(c)); else cases.add(e.u[k].c); });
    cases.forEach(c => { if (aPortee(s, a, c) && (!s.vue || vue(plan, a, c, occ))) l.push(c); });
    return l;
  }

  /* ── Danger : ce qu'un démon peut infliger à une case à son prochain tour (il se déplace puis frappe) ; les combattants ne gênent pas : prudent ── */
  function dangerSorts(plan, k, c, pm, vers) {                                 // sorts du démon k (en c, avec pm) qui peuvent toucher la case vers
    const cle = k + "," + c + "," + pm + "," + vers;
    if (plan.dangers.has(cle)) return plan.dangers.get(cle);
    const cz = c + "," + pm;
    if (!plan.zones.has(cz)) plan.zones.set(cz, [...atteignables(plan, c, pm).keys()]);
    const l = sortsDe(k).filter(s => plan.zones.get(cz).some(a => a !== vers && aPortee(SORTS[s], a, vers) && (!SORTS[s].vue || vue(plan, a, vers))));
    plan.dangers.set(cle, l);
    return l;
  }
  const pmDe = (e, k) => Math.max(0, TYPES[k].pm - e.u[k].moinsPm), paDe = (e, k) => Math.max(0, TYPES[k].pa - e.u[k].moinsPa);
  function dangerSur(plan, e, k, vers, qui) {                                  // dégâts de k sur le combattant « qui » s'il est en « vers »
    let pa = paDe(e, k), n = 0;
    for (const s of dangerSorts(plan, k, e.u[k].c, pmDe(e, k), vers).map(s => [s, degats(e, k, qui, SORTS[s])]).sort((a, b) => b[1] - a[1])) { if (pa < SORTS[s[0]].pa) continue; pa -= SORTS[s[0]].pa; n += s[1]; }
    return n;
  }
  function casesDangereuses(plan, e, k) {                                      // Map case → sorts qui peuvent l'atteindre
    const m = new Map();
    if (vivant(e, k)) for (let c = 0; c < NC; c++) if (plan.sol[c]) { const l = dangerSorts(plan, k, e.u[k].c, pmDe(e, k), c); if (l.length) m.set(c, l); }
    return m;
  }

  /* ── Note d'une situation (plus haut = mieux) ── */
  function valeur(e, R) {
    const d = demons(e), seul = d.length === 1;
    let v = 0;
    d.forEach(k => { const pv = e.u[k].pv, reste = Math.max(0, pv - e.u[k].poison * 80); v -= R.mort + R.racine * 62.4 * Math.pow(reste / 3900, R.puissance) * (k === "trantroa" && !seul ? R.trantroa : 1) + (k === "trantroa" && !seul ? 1800 * (1 - R.trantroa) : 0); v += e.u[k].moinsPa * 12 + e.u[k].moinsPm * 8; });
    allies(e).forEach(k => { v += e.u[k].pv * (k === "barnabe" ? .25 * R.barnabe : .25) + (k === "barnabe" ? 0 : 500); });
    return v;
  }
  function risque(plan, e, R) {
    const d = demons(e), a = allies(e), total = {}, attendu = {};
    a.forEach(k => { total[k] = 0; attendu[k] = 0; });
    d.forEach(m => { const l = a.map(k => [k, dangerSur(plan, e, m, e.u[k].c, k)]).filter(x => x[1] > 0); l.forEach(([k, n]) => { total[k] += n * R.marge; attendu[k] += n / Math.pow(l.length, R.foyer); }); });
    let r = 0;
    a.forEach(k => {
      const b = k === "barnabe", x = e.u[k];
      if (x.chance === 1) { r -= Math.min(attendu[k], TYPES[k].pv - x.pv) * .5; return; }
      r += attendu[k] * R.danger * (b ? R.barnabe : 1);
      if (total[k] >= x.pv) r += (b ? R.risqueB : R.risqueG) * Math.min(1, total[k] / x.pv - .6);
      else if (b) r += R.risqueB * R.prudence * Math.pow(total[k] / x.pv, 3);
    });
    return { r, total };
  }
  function approche(plan, e, k, R) {                                           // se rapprocher du combat quand on ne peut pas frapper
    const d = demons(e); if (!d.length) return 0;
    const m = marche(plan, e.u[k].c), ideal = { cra: 7, feca: 5, eca: 4, barnabe: 3 }[k] || 3;
    return Math.max(0, Math.min(...d.map(x => m[e.u[x].c] * (x === "trantroa" && d.length > 1 ? 1.3 : 1))) - ideal) * R.avance;
  }

  /* ── Conseil : suite de déplacements et de sorts du combattant actif ── */
  function conseiller(plan, e, options) {
    if (e.actif === "moi") return conseillerMoi(plan, e, { ...REGLAGES, ...(options || {}) });
    const R = { ...REGLAGES, ...(options || {}) }, k = e.actif, arrivee = options ? options.arrivee : undefined, offensifs = sortsDe(k).filter(s => SORTS[s].d || SORTS[s].poison);
    let mieux = null; const fins = [];
    const trajets = n => n.etapes.reduce((s, t) => s + (t.t === "va" ? 1 : 0), 0);
    const finir = n => {                                                       // dernier déplacement : la case la plus sûre
      const base = n.v, fige = arrivee === undefined && (n.etapes.length >= R.etapes || trajets(n) >= R.trajets);
      for (const [c, chemin] of atteignables(plan, n.e.u[k].c, n.e.pm, occupees(n.e, k))) {
        if (arrivee !== undefined && c !== arrivee) continue;
        if (fige && chemin.length) continue;                                   // tour déjà assez long : on reste là
        const f = n.e, avant = f.u[k].c; f.u[k].c = c;
        const q = risque(plan, f, R), note = base - q.r - approche(plan, f, k, R) - chemin.length * .5;
        if (!mieux || note > mieux.note || R.essais) { const z = copier(f); z.pm -= chemin.length; const x = { note, e: z, etapes: chemin.length ? n.etapes.concat({ t: "va", c, chemin }) : n.etapes, total: q.total }; if (R.essais) fins.push(x); if (!mieux || note > mieux.note) mieux = x; }
        f.u[k].c = avant;
      }
    };
    /* aides de l'Ecaflip : avant de frapper ou non */
    let noeuds = [{ e: copier(e), etapes: [], v: valeur(e, R) }];
    if (k === "eca") noeuds = noeuds.concat(aides(plan, noeuds[0], R));
    for (let p = 0; p < 5 && noeuds.length; p++) {
      noeuds.forEach(finir);
      const suite = [];
      for (const n of noeuds) {
        const occ = occupees(n.e, k), dispo = offensifs.filter(s => disponible(n.e, s));
        if (!dispo.length) continue;
        const vus = new Map(), bouge = trajets(n) < R.trajets, place = R.etapes - n.etapes.length, coups = [];
        if (place < 1) continue;
        for (const [a, chemin] of atteignables(plan, n.e.u[k].c, n.e.pm, occ)) for (const s of dispo) for (const c of visees(plan, n.e, s, a, occ)) {
          const cle = s + (SORTS[s].soi ? "" : "@" + c) + (SORTS[s].pousse || SORTS[s].attire || SORTS[s].soi ? "/" + Math.sign(I(a) - I(c)) + Math.sign(J(a) - J(c)) + (SORTS[s].soi ? a : "") : ""), v = vus.get(cle);
          if (chemin.length && (!bouge || place < 2)) continue;
          coups.push([a, chemin, s, c]);
          if (!v) vus.set(cle, [[a, chemin, s, c]]); else if (v.length < 2) v.push([a, chemin, s, c]);
        }
        /* cases d'où l'on peut tout lancer sans rebouger : elles donnent des tours courts */
        const nb = new Map(); coups.forEach(x => nb.set(x[0], (nb.get(x[0]) || 0) + 1));
        const bonnes = new Set([...nb].sort((x, y) => y[1] - x[1]).slice(0, 6).map(x => x[0]));
        if (R.bonnes) vus.set("bonnes", coups.filter(x => bonnes.has(x[0])));
        for (const l of vus.values()) for (const [a, chemin, s, c] of l) {
          const d = copier(n.e); d.u[k].c = a; d.pm -= chemin.length;
          const f = lancer(plan, d, s, c), et = n.etapes.slice();
          if (chemin.length) et.push({ t: "va", c: a, chemin });
          et.push({ t: "sort", s, c, touches: f.touches, deplaces: f.deplaces });
          suite.push({ e: f, etapes: et, v: valeur(f, R) });
        }
      }
      suite.sort((a, b) => b.v - a.v);
      const cles = new Set(); noeuds = [];
      for (const n of suite) { const x = Object.keys(n.e.u).map(q => n.e.u[q].c + ":" + Math.round(n.e.u[q].pv)).join() + n.e.pa; if (cles.has(x)) continue; cles.add(x); noeuds.push(n); if (noeuds.length >= R.faisceau) break; }
    }
    if (!mieux) return null;
    if (R.essais && demons(mieux.e).length) mieux = anticiper(plan, fins, k, R);
    if (mieux.etapes.length < R.etapes || R.leurre) completer(plan, mieux, k, R, e);
    const q = risque(plan, mieux.e, R);
    return { etapes: mieux.etapes, apres: mieux.e, note: mieux.note, total: q.total };
  }
  /* ── Anticipation : les meilleures fins de tour sont jouées jusqu'au prochain tour du combattant, avec les réponses des démons ── */
  function anticiper(plan, fins, k, R) {
    fins.sort((a, b) => b.note - a.note);
    const vus = new Map(), l = [];
    for (const f of fins) {                                                    // des options différentes : trois cases d'arrivée au plus pour les mêmes sorts
      const s = f.etapes.filter(t => t.t === "sort").map(t => t.s + "@" + t.c).sort().join(), n = vus.get(s) || 0;
      if (n >= 3) continue;
      vus.set(s, n + 1); l.push(f);
      if (l.length >= R.essais) break;
    }
    l.forEach(f => { f.vue = prevoir(plan, f.e, k, R); });
    return l.reduce((a, b) => (b.vue + b.note * .1 > a.vue + a.note * .1 ? b : a));
  }
  const prevoir = (plan, e, k, R) => PREVUS.reduce((s, pol) => s + derouler(plan, e, k, pol, R), 0) / PREVUS.length;
  function derouler(plan, e, k, pol, R) {
    const simple = { ...R, essais: 0, faisceau: 3, bonnes: 0 };
    for (let n = 0, tours = 0; n < 9 * R.suite && !issue(e); n++) {
      e = suivant(e);
      if (issue(e) || (e.actif === k && ++tours >= R.suite)) break;
      if (camp(e.actif) === 2) e = demonProbable(plan, e, pol, R.force);
      else { const r = conseiller(plan, e, simple); if (r) e = r.apres; }
    }
    const fin = issue(e);
    return fin === "perdu" ? -30000 : fin === "gagne" ? 20000 : valeur(e, R) - risque(plan, e, R).r;
  }
  /* tour probable d'un démon : il frappe tant qu'il peut, puis s'approche ; pol = cible préférée (« proche » et « leurre » : il se laisse
     attirer par l'Entraîneur, comme le disent des joueurs), force = marge sur ses dommages, alea = tirage entre 0 et 1 (simulations) */
  const PREVUS = ["proche", "leurre", "degats"];
  function demonProbable(plan, e, pol, force, alea) {
    const k = e.actif, leurre = pol === "proche" || pol === "leurre" || pol === "hasard", interet = (q, d) => (pol === q ? 2000 : 0) + (pol === "faible" ? 1500 * (1 - e.u[q].pv / TYPES[q].pv) : 0) + (pol === "proche" ? 1500 - 60 * distance(e.u[k].c, e.u[q].c) : 0) + (q === "moi" ? (pol === "leurre" ? 2500 : pol === "hasard" ? 300 : 0) : 0);
    e = copier(e);
    for (let n = 0; n < 3 && !issue(e); n++) {
      const occ = occupees(e, k); let b = null;
      for (const [a, ch] of atteignables(plan, e.u[k].c, e.pm, occ)) for (const s of sortsDe(k)) {
        if (!disponible(e, s)) continue;
        for (const c of visees(plan, e, s, a, occ, leurre)) {
          const z = SORTS[s].zone ? zone(SORTS[s].zone, c) : null; let v = -ch.length * 3 + (alea ? alea() * (pol === "hasard" ? 1500 : 40) : 0);
          for (const q of leurre ? allies(e).concat("moi") : allies(e)) if (z ? z.includes(e.u[q].c) : e.u[q].c === c) { const d = degats(e, k, q, SORTS[s]) * force; v += d + (q !== "moi" && d >= e.u[q].pv ? 800 : 0) + interet(q); }
          if (v > 0 && (!b || v > b.v)) b = { v, a, pas: ch.length, s, c };
        }
      }
      if (!b) break;
      e.u[k].c = b.a; e.pm -= b.pas;
      const f = lancer(plan, e, b.s, b.c);
      const fois = force * (alea ? .85 + alea() * .45 : 1);
      for (const q in f.u) if (camp(q) === 1 && f.u[q].pv < e.u[q].pv) f.u[q].pv = Math.max(0, Math.round(e.u[q].pv - (e.u[q].pv - f.u[q].pv) * fois));
      e = f;
    }
    const cibles = leurre ? allies(e).concat("moi") : allies(e); if (!cibles.length) return e;
    let m = null;
    for (const a of atteignables(plan, e.u[k].c, e.pm, occupees(e, k)).keys()) { const d = Math.min(...cibles.map(q => distance(a, e.u[q].c))), v = k === "soissanth" ? -Math.abs(d - 7) : -d; if (!m || v > m.v) m = { v, a }; }
    if (m) e.u[k].c = m.a;
    return e;
  }
  function aides(plan, n, R) {                                                 // Chance Tournante sur un allié en grand danger
    const l = [];
    if (!disponible(n.e, "chance")) return l;
    const q = risque(plan, n.e, R), pres = vivant(n.e, "barnabe") && demons(n.e).filter(d => distance(n.e.u[d].c, n.e.u.barnabe.c) <= 7).length;
    for (const a of allies(n.e)) if ((q.total[a] >= n.e.u[a].pv * .5 || (a === "barnabe" && pres)) && !n.e.u[a].chance && distance(n.e.u.eca.c, n.e.u[a].c) <= 6 && (a === "eca" || vue(plan, n.e.u.eca.c, n.e.u[a].c, occupees(n.e, "eca")))) {
      const f = lancer(plan, n.e, "chance", n.e.u[a].c);
      l.push({ e: f, etapes: [{ t: "sort", s: "chance", c: n.e.u[a].c, touches: f.touches }], v: valeur(f, R) - R.chance + (a === "barnabe" ? R.elan * Math.min(2, pres) : 0) });
    }
    return l;
  }
  function completer(plan, m, k, R, depuis) {                                          // PA restants : Muraille, Saut du Félin pour un allié qui n'a pas encore joué
    const e = m.e, c = e.u[k].c;
    if (k === "feca" && disponible(e, "muraille") && allies(e).filter(a => distance(c, e.u[a].c) <= 3).length) { m.e = lancer(plan, e, "muraille", c); m.etapes = m.etapes.concat({ t: "sort", s: "muraille", c, touches: [] }); }
    if (k === "eca" && R.leurre && disponible(e, "saut") && distance(depuis.u.eca.c, depuis.u.moi.c) <= 2 && vue(plan, depuis.u.eca.c, depuis.u.moi.c, occupees(depuis, k))) {
      const n = Math.min(3, e.pa);                                             // il part de −1 PM : il faut au moins deux Sauts pour qu'il avance
      if (n >= 2) { for (let i = 0; i < n; i++) m.etapes.unshift({ t: "sort", s: "saut", c: e.u.moi.c, touches: [["moi", 0]] }); m.e = copier(e); m.e.pa -= n; m.e.lances.saut = n; m.e.u.moi.plusPm += n; return; }
    }
    if (k === "eca" && disponible(e, "saut")) {
      const cible = ["barnabe", "cra", "feca"].find(a => vivant(e, a) && distance(c, e.u[a].c) <= 2 && vue(plan, c, e.u[a].c, occupees(e, k)));
      if (cible) { m.e = lancer(plan, e, "saut", e.u[cible].c); m.etapes = m.etapes.concat({ t: "sort", s: "saut", c: e.u[cible].c, touches: m.e.touches }); }
    }
  }
  /* Entraîneur : invoquer les trois gladiateurs, puis Engueulade ou Éponge */
  function conseillerMoi(plan, e0, R) {
    let e = copier(e0), moi = e.u.moi.c; const etapes = [];
    if (e.pm > 0 && R.leurre) {                                                // il avance pour attirer les démons loin du Crâ et de Barnabé
      let mieux = null;
      for (const [c, chemin] of atteignables(plan, moi, e.pm, occupees(e, "moi"))) {
        const f = copier(e); f.u.moi.c = c; f.pm -= chemin.length;
        const note = R.essais && R.leurre < 2 ? prevoir(plan, f, "moi", R) - chemin.length : -demons(e).reduce((s, d) => s + distance(c, e.u[d].c), 0);
        if (!mieux || note > mieux.note) mieux = { note, c, chemin, f };
      }
      if (mieux && mieux.chemin.length) { e = mieux.f; moi = mieux.c; etapes.push({ t: "va", c: moi, chemin: mieux.chemin }); }
    }
    const manquants = APPELS.filter(k => !e.u[k]);
    for (const k of manquants) {
      if (e.pa < 1) break;
      const occ = occupees(e); let mieux = null;
      for (let c = 0; c < NC; c++) {
        if (!plan.sol[c] || occ.has(c) || distance(moi, c) > 3) continue;
        e.u[k] = unite(k, c);
        const q = risque(plan, e, R), note = -q.r - approche(plan, e, k, R) - plan.voisins[c].filter(v => occ.has(v)).length * 6;
        if (!mieux || note > mieux.note) mieux = { note, c };
      }
      delete e.u[k];
      if (!mieux) break;
      e = invoquer(e, k, mieux.c); etapes.push({ t: "appel", k, c: mieux.c });
    }
    if (!manquants.length || e.pa >= 3) {
      let mieux = null;
      const d = demons(e), portee = { cra: 12, feca: 8, eca: 4, barnabe: 3 }, coups = { cra: 2.5, feca: 2, eca: 2, barnabe: 3 };
      if (disponible(e, "engueulade")) for (let c = 0; c < NC; c++) {
        if (!plan.sol[c] || distance(moi, c) > 15 || distance(moi, c) < 1) continue;
        const sur = allies(e).filter(k => zone("x", c).includes(e.u[k].c));
        const v = sur.reduce((s, k) => s + (d.some(m => distance(e.u[k].c, e.u[m].c) <= TYPES[k].pm + portee[k]) ? 100 * coups[k] : 0), 0);
        if (v > 260 && (!mieux || v > mieux.v)) mieux = { v, s: "engueulade", c };
      }
      if (disponible(e, "eponge")) GLADIATEURS.filter(k => vivant(e, k) && distance(moi, e.u[k].c) <= 15 && distance(moi, e.u[k].c) >= 1).forEach(k => { const x = e.u[k], v = Math.min(210, TYPES[k].pv - x.pv) * (x.pv < 1000 ? 1.5 : 1.1); if (v > 30 && (!mieux || v > mieux.v)) mieux = { v, s: "eponge", c: x.c }; });
      if (mieux) { e = lancer(plan, e, mieux.s, mieux.c); etapes.push({ t: "sort", s: mieux.s, c: mieux.c, touches: e.touches }); }
    }
    return { etapes, apres: e, note: 0, total: risque(plan, e, R).total };
  }
  function invoquer(e0, k, c) {
    const e = copier(e0); e.u[k] = unite(k, c); e.pa--;
    e.ordre.splice(e.ordre.indexOf("moi") + 1, 0, k);                         // le dernier invoqué joue le premier (constaté en jeu)
    return e;
  }
  /* un démon a joué : il est en c, touches = [[sort, allié]] ; dégâts estimés, à corriger par le joueur */
  function demonJoue(e0, c, touches) {
    const e = copier(e0), k = e.actif; e.u[k].c = c;
    touches.forEach(([s, a]) => { if (!vivant(e, a)) return; blesser(e, a, degats(e, k, a, SORTS[s])); if (SORTS[s].retraitPa) e.u[a].moinsPa += SORTS[s].retraitPa; });
    return e;
  }
  return { demonProbable, APPELS, COURTS, NI, NJ, NC, IMIN, JMIN, C, I, J, existe, TYPES, SORTS, GLADIATEURS, DEMONS, CASES_DEPART, REGLAGES, sortsDe, creerPlan, distance, vue, aPortee, atteignables, zone, depart, unite, copier, vivant, demons, allies, issue, occupees, suivant, degats, lancer, disponible, visees, casesDangereuses, dangerSur, conseiller, invoquer, demonJoue };
})();
if (typeof module !== "undefined" && module.exports) module.exports = BarnabeMoteur;
