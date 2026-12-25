/* Combat tactique de la quête « Ultime réminiscence » (1471, Dofus Émeraude) : le joueur, transformé en Reflet de Prysmaradoth, affronte seul
   le Dark Vlad, qui joue en premier. Aucune dépendance, utilisable dans node.
   Règles : DofusDB, monstres 3577 (Reflet : 10 000 PV, 4 PA, 4 PM, sorts 4312 à 4317) et 3578 (Dark Vlad : 15 000 PV, 3 PA, 3 PM, sorts 4308 à 4310).
   Le sort « Vitesse » du Dark Vlad (+3 PM de temps en temps, relance visible dans ses boosts) n'est pas dans DofusDB : il vient d'un guide
   fourni par l'utilisateur.
   Plan : relevé sur une capture du mode tactique de Dofus Unity (vidéo « Tuto Dark Vlad : Combat final EMERAUDE » de Persodax), grille recalée
   sur le damier ; la zone de déplacement verte du Reflet (4 PM) confirme le calage. Le bas du plateau est en partie caché par l'interface et par
   la caméra de la vidéo : bords corrigés par l'utilisateur (7 cases vides près de la caméra, une case vide au bord droit et deux au bord bas à gauche, deux cases ajoutées en bas). # = sol, X = bloc (bloque la vue), espace = vide ou trou. Ligne = i, colonne = j - JMIN. */
const EMERAUDE_PLAN = [
  "          #####     ",
  "         ######     ",
  "       ########     ",
  "       ####X ##     ",
  "      ############# ",
  "###  ############## ",
  "####################",
  "###########XX#######",
  "###########XX#######",
  "     ### # #########",
  "      ##############",
  "      ###########   ",
  "      ####X######   ",
  "        #########   ",
  "        #####       ",
  "           ##       "
];
const EmeraudeMoteur = (function () {
  "use strict";
  const IMIN = -7, JMIN = 21, NI = EMERAUDE_PLAN.length, NJ = EMERAUDE_PLAN[0].length;
  const existe = (i, j) => i >= IMIN && i < IMIN + NI && j >= JMIN && j < JMIN + NJ;
  const C = (i, j) => (i - IMIN) * NJ + (j - JMIN);                         // numéro de case
  const I = c => Math.floor(c / NJ) + IMIN, J = c => c % NJ + JMIN;
  const DEPART_MOI = C(0, 28), DEPART_VLAD = C(1, 37);                      // positions au début du combat (capture)
  const PV_MOI = 10000, PV_VLAD = 15000, PM = 4, PM_VLAD = 3, BONUS_PM = 3, RELANCE = 5, DEGATS = 1800, SOIN = 1200;
  /* Sorts du Reflet (DofusDB) */
  const SORTS = {
    ardeur: { img: 12362, nom: "Ardeur", min: 1, max: 10, ligne: true, vue: true, degats: DEGATS },
    ferocite: { img: 1588, nom: "Férocité", min: 1, max: 3, ligne: false, vue: true, degats: DEGATS },
    vivacite: { img: 12086, nom: "Vivacité" },
    vigueur: { img: 131, nom: "Vigueur d'antan" },
    courage: { img: 15523, nom: "Courage", min: 1, max: 4, ligne: false, vue: true },
    clairvoyance: { img: 1594, nom: "Clairvoyance" }
  };
  const ORDRE = ["ardeur", "ferocite", "vivacite", "vigueur", "courage"];

  /* sol[c] = 1 : on peut y marcher ; bloc[c] = 1 : coupe la ligne de vue. corrections = { case: "#" | "X" | " " } */
  function creerPlan(corrections) {
    const sol = new Uint8Array(NI * NJ), bloc = new Uint8Array(NI * NJ);
    EMERAUDE_PLAN.forEach((l, k) => { for (let m = 0; m < NJ; m++) { if (l[m] === "#") sol[k * NJ + m] = 1; else if (l[m] === "X") bloc[k * NJ + m] = 1; } });
    Object.entries(corrections || {}).forEach(([c, t]) => {
      c = Number(c);
      if (!(c >= 0 && c < sol.length)) return;
      sol[c] = t === "#" ? 1 : 0; bloc[c] = t === "X" ? 1 : 0;
    });
    const voisins = [];
    for (let c = 0; c < sol.length; c++) {
      const i = I(c), j = J(c), v = [];
      if (sol[c]) [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(([a, b]) => { if (existe(i + a, j + b) && sol[C(i + a, j + b)]) v.push(C(i + a, j + b)); });
      voisins.push(v);
    }
    return { sol, bloc, voisins };
  }
  const distance = (a, b) => Math.abs(I(a) - I(b)) + Math.abs(J(a) - J(b));
  const enLigne = (a, b) => a !== b && (I(a) === I(b) || J(a) === J(b));
  const enDiagonale = (a, b) => a !== b && Math.abs(I(a) - I(b)) === Math.abs(J(a) - J(b));

  /* Ligne de vue : cases traversées par le segment entre les deux centres, sans les extrémités ; un bloc ou un combattant (« occupees ») la coupe.
     Les trous ne la coupent pas ; passer exactement par un coin ne la coupe pas. */
  function ligneDeVue(plan, a, b, occupees) {
    const i0 = I(a), j0 = J(a), di = I(b) - i0, dj = J(b) - j0, n = Math.max(Math.abs(di), Math.abs(dj)) * 8;
    for (let k = 1; k < n; k++) {
      const fi = i0 + di * k / n, fj = j0 + dj * k / n, ri = Math.round(fi), rj = Math.round(fj);
      if (Math.abs(Math.abs(fi - ri) - .5) < 1e-9 || Math.abs(Math.abs(fj - rj) - .5) < 1e-9 || !existe(ri, rj)) continue;
      const c = C(ri, rj);
      if (c !== a && c !== b && (plan.bloc[c] || (occupees && occupees.includes(c)))) return false;
    }
    return true;
  }
  /* Cases atteignables en pm pas au plus sans passer par « bloque » : Map case → chemin (sans la case de départ) */
  function atteignables(plan, depart, pm, bloque) {
    const res = new Map([[depart, []]]);
    for (let file = [depart], d = 0; file.length && d < pm; d++) {
      const suite = [];
      for (const c of file) for (const n of plan.voisins[c]) if (!res.has(n) && n !== bloque) { res.set(n, res.get(c).concat(n)); suite.push(n); }
      file = suite;
    }
    return res;
  }
  function peutLancer(plan, s, de, vers) {
    const d = distance(de, vers);
    return d >= s.min && d <= s.max && (!s.ligne || enLigne(de, vers)) && (!s.vue || ligneDeVue(plan, de, vers));
  }

  /* ── Le Dark Vlad ──
     Compteurs = nombre de tours affiché dans ses boosts (« Flammes Diagonales dans x tours ») ; null = inconnu.
     Par prudence, un sort est jugé possible à son prochain tour si le compteur vaut 1 ou moins, ou s'il est inconnu. */
  const pret = n => n === null || n === undefined || n <= 1;
  const pmVlad = compteurs => PM_VLAD + (pret(compteurs.vit) ? BONUS_PM : 0);
  /* Le Dark Vlad (en v) peut-il toucher le joueur (en p) avec Flammes Diagonales (« fd ») ou Épée Kibrûl (« ek ») à son prochain tour ?
     Flammes Diagonales : en diagonale, 2 cases ou plus, ligne de vue. Épée Kibrûl : 1 ou 2 cases, ligne de vue. */
  function menace(plan, v, p, compteurs, courageux) {
    if (courageux) return "";
    const fd = pret(compteurs.fd), ek = pret(compteurs.ek);
    if (!fd && !ek) return "";
    let res = "";
    for (const q of atteignables(plan, v, pmVlad(compteurs), p).keys()) {
      const d = distance(q, p);
      if (ek && d <= 2 && ligneDeVue(plan, q, p)) return "ek";
      if (fd && d >= 2 && enDiagonale(q, p) && ligneDeVue(plan, q, p)) res = "fd";
    }
    return res;
  }
  /* Cases où le joueur serait touché à son prochain tour si le Dark Vlad est en v (affichage) */
  function casesDangereuses(plan, v, compteurs) {
    const res = new Set();
    for (let c = 0; c < plan.sol.length; c++) if (plan.sol[c] && c !== v && menace(plan, v, c, compteurs, false)) res.add(c);
    return res;
  }
  /* Case où il s'arrête s'il vient au plus près */
  function approche(plan, v, p, pm) {
    let mieux = v, dm = distance(v, p);
    for (const q of atteignables(plan, v, pm, p).keys()) { const d = distance(q, p); if (d < dm) { dm = d; mieux = q; } }
    return mieux;
  }

  /* ── Le tour du joueur ──
     État : { moi, vlad, relances: { ardeur, ferocite, vivacite, vigueur, courage } (tours avant de pouvoir relancer, 0 = prêt), clairvoyance (déjà
     utilisée), compteurs: { fd, ek, vit }, pvMoi, pvVlad, malus (nombre de −50 % de résistance Feu reçus) }.
     Un coup : [Clairvoyance, 1 PA], puis déplacement, un sort à 3 PA, déplacement ; 4 PM en tout, 7 avec Vivacité (lancée d'abord). */
  function coups(plan, e) {
    const res = [], options = [false];
    if (!e.clairvoyance && ORDRE.some(k => e.relances[k] > 0)) options.push(true);
    for (const clair of options) {
      const dispo = k => clair || !e.relances[k];
      if (dispo("vivacite")) for (const [c, ch] of atteignables(plan, e.moi, PM + BONUS_PM, e.vlad)) res.push({ clair, sort: "vivacite", avant: [], apres: ch, moi: c, vlad: e.vlad });
      for (const [a, ch1] of atteignables(plan, e.moi, PM, e.vlad)) {
        const reste = PM - ch1.length;
        const fin = (de, vlad, sort) => { for (const [b, ch2] of atteignables(plan, de, reste, vlad)) res.push({ clair, sort, lance: a, avant: ch1, apres: ch2, moi: b, vlad }); };
        if (!clair) fin(a, e.vlad, "");
        ["ardeur", "ferocite"].forEach(k => { if (dispo(k) && peutLancer(plan, SORTS[k], a, e.vlad)) fin(a, e.vlad, k); });
        if (dispo("vigueur")) fin(a, e.vlad, "vigueur");
        if (dispo("courage") && peutLancer(plan, SORTS.courage, a, e.vlad)) fin(e.vlad, a, "courage");   // échange de place
      }
    }
    return res;
  }
  /* État juste après le coup (avant le tour du Dark Vlad) */
  function appliquer(e, coup) {
    const relances = {};
    ORDRE.forEach(k => { relances[k] = coup.clair ? 0 : e.relances[k]; });
    if (coup.sort) relances[coup.sort] = RELANCE;
    const s = SORTS[coup.sort];
    return {
      ...e, moi: coup.moi, vlad: coup.vlad, relances, clairvoyance: e.clairvoyance || coup.clair, courageux: coup.sort === "courage",
      pvVlad: Math.max(0, e.pvVlad - (s && s.degats ? s.degats : 0)),
      pvMoi: Math.min(PV_MOI, e.pvMoi + (coup.sort === "vigueur" ? SOIN : 0))
    };
  }
  /* Début du tour suivant du joueur : ses relances et les compteurs du Dark Vlad baissent de 1 */
  function tourSuivant(e) {
    const relances = {}, baisse = n => (n === null || n === undefined ? null : Math.max(0, n - 1));
    ORDRE.forEach(k => { relances[k] = Math.max(0, (e.relances[k] || 0) - 1); });
    return { ...e, relances, courageux: false, compteurs: { fd: baisse(e.compteurs.fd), ek: baisse(e.compteurs.ek), vit: baisse(e.compteurs.vit) } };
  }
  const REGLAGES = { touche: 1000, degats: 260, soin: 150, clair: 80, courageGaspille: 40, vivacite: 20, loin: 3, ligne: 4, diagonale: 6, place: 2.5, sansIssue: 300 };
  /* Note d'une fin de tour : plus c'est petit, mieux c'est */
  function noter(plan, e, coup, apres, R) {
    let n = 0;
    const m = menace(plan, apres.vlad, apres.moi, e.compteurs, apres.courageux);
    if (m) n += R.touche;
    if (SORTS[coup.sort] && SORTS[coup.sort].degats) n -= R.degats;
    if (coup.sort === "vigueur") n += e.pvMoi <= PV_MOI - SOIN - 1500 ? -R.soin : R.soin;
    if (coup.clair) n += R.clair;
    if (coup.sort === "vivacite") n += R.vivacite;                          // 5 tours de relance : seulement si elle sert
    if (coup.sort === "courage" && !menace(plan, apres.vlad, apres.moi, e.compteurs, false)) n += R.courageGaspille;
    const d = distance(apres.moi, apres.vlad);
    n -= Math.min(d, 9) * R.loin;                                            // rester loin, si possible en ligne
    if (enLigne(apres.moi, apres.vlad)) n -= R.ligne;
    if (enDiagonale(apres.moi, apres.vlad)) n += R.diagonale;
    // place pour fuir au tour suivant : il vient au plus près, puis on compte les cases sûres à portée
    const suite = tourSuivant(apres), lui = approche(plan, apres.vlad, apres.moi, pmVlad(e.compteurs));
    let sures = 0;
    for (const c of atteignables(plan, apres.moi, PM, lui).keys()) if (!menace(plan, lui, c, suite.compteurs, false) && ++sures >= 12) break;
    n -= sures * R.place;
    if (!sures && suite.relances.courage > 0 && suite.relances.vivacite > 0) n += R.sansIssue;
    return n;
  }
  /* Meilleur coup du tour : { coup, apres, menace (sort qui pourra te toucher malgré tout, ou ""), note } ou null */
  function conseiller(plan, e, reglages) {
    const R = Object.assign({}, REGLAGES, reglages);
    let mieux = null;
    for (const coup of coups(plan, e)) {
      const apres = appliquer(e, coup), note = noter(plan, e, coup, apres, R) + (coup.avant.length + coup.apres.length) * .01;
      if (!mieux || note < mieux.note) mieux = { coup, apres, note };
    }
    if (mieux) mieux.menace = menace(plan, mieux.apres.vlad, mieux.apres.moi, e.compteurs, mieux.apres.courageux);
    return mieux;
  }
  const depart = () => ({ moi: DEPART_MOI, vlad: DEPART_VLAD, relances: { ardeur: 0, ferocite: 0, vivacite: 0, vigueur: 0, courage: 0 }, clairvoyance: false,
    compteurs: { fd: null, ek: null, vit: null }, courageux: false, pvMoi: PV_MOI, pvVlad: PV_VLAD, malus: 0 });
  return { IMIN, JMIN, NI, NJ, C, I, J, existe, DEPART_MOI, DEPART_VLAD, PV_MOI, PV_VLAD, PM, PM_VLAD, BONUS_PM, RELANCE, DEGATS, SORTS, ORDRE, REGLAGES,
    creerPlan, distance, enLigne, enDiagonale, ligneDeVue, atteignables, peutLancer, pret, menace, casesDangereuses, approche, coups, appliquer, tourSuivant, conseiller, depart };
})();
if (typeof module !== "undefined") module.exports = EmeraudeMoteur;
