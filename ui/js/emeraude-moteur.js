/* Combat tactique de la quête « Ultime réminiscence » (1471, Dofus Émeraude) : le joueur, transformé en Reflet de Prysmaradoth, affronte seul
   le Dark Vlad, qui joue en premier. Aucune dépendance, utilisable dans node.
   Règles : données du jeu, monstres 3577 (Reflet : 10 000 PV, 4 PA, 4 PM, sorts 4312 à 4317) et 3578 (Dark Vlad : 15 000 PV, 3 PA, 3 PM, sorts 4308 à 4310).
   Le sort « Vitesse » du Dark Vlad (+3 PM de temps en temps, relance visible dans ses boosts) n'est pas dans les données du jeu : il vient d'un guide
   fourni par l'utilisateur.
   Plan : relevé sur une capture du mode tactique de Dofus Unity (vidéo « Tuto Dark Vlad : Combat final EMERAUDE » de Persodax), grille recalée
   sur le damier ; la zone de déplacement verte du Reflet (4 PM) confirme le calage. Le bas du plateau est en partie caché par l'interface et par
   la caméra de la vidéo : bords corrigés par l'utilisateur (7 cases vides près de la caméra, une case vide au bord droit et deux au bord bas à gauche, deux cases ajoutées en bas).
   Recoupé le 2027-01-01 avec les captures du vrai combat de l'utilisateur : tout concorde, sauf un trou en (0, 36), caché par le Dark Vlad au départ. # = sol, X = bloc (bloque la vue), espace = vide ou trou. Ligne = i, colonne = j - JMIN. */
const EMERAUDE_PLAN = [
  "          #####     ",
  "         ######     ",
  "       ########     ",
  "       ####X ##     ",
  "      ############# ",
  "###  ############## ",
  "####################",
  "###########XX## ####",
  "###########XX#######",
  "     ### # #########",
  "      ##############",
  "      ###########   ",
  "      ####X######   ",
  "        #########   ",
  "        #####       ",
  "           ##       "
];
export const EmeraudeMoteur = (function () {
  const IMIN = -7, JMIN = 21, NI = EMERAUDE_PLAN.length, NJ = EMERAUDE_PLAN[0].length;
  const existe = (i, j) => i >= IMIN && i < IMIN + NI && j >= JMIN && j < JMIN + NJ;
  const C = (i, j) => (i - IMIN) * NJ + (j - JMIN);                         // numéro de case
  const I = c => Math.floor(c / NJ) + IMIN, J = c => c % NJ + JMIN;
  const DEPART_MOI = C(0, 28), DEPART_VLAD = C(1, 37);                      // positions au début du combat (capture)
  const PV_MOI = 10000, PV_VLAD = 15000, PM = 4, PM_VLAD = 3, BONUS_PM = 3, RELANCE = 5, DEGATS = 1800, SOIN = 1200;
  /* Sorts du Reflet */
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
    return { sol, bloc, voisins, vu: new Map() };                            // vu : résultats déjà calculés sur ce plan (le même calcul revient des milliers de fois)
  }
  function retenir(plan, cle, calcul) {
    let r = plan.vu.get(cle);
    if (r === undefined) { if (plan.vu.size > 150000) plan.vu.clear(); r = calcul(); plan.vu.set(cle, r); }
    return r;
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
  const atteignables = (plan, depart, pm, bloque) => retenir(plan, ((depart * 400 + (bloque === undefined ? 399 : bloque)) * 10 + pm) * 8, () => parcourir(plan, depart, pm, bloque));
  function parcourir(plan, depart, pm, bloque) {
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
    const pm = pmVlad(compteurs);
    return retenir(plan, ((v * 400 + p) * 10 + pm) * 8 + 1 + (fd ? 1 : 0) + (ek ? 2 : 0), () => frappe(plan, v, p, pm, fd, ek));
  }
  function frappe(plan, v, p, pm, fd, ek) {
    let res = "";
    for (const q of atteignables(plan, v, pm, p).keys()) {
      const d = distance(q, p);
      if (ek && d <= 2 && ligneDeVue(plan, q, p)) return "ek";
      if (fd && d >= 2 && enDiagonale(q, p) && ligneDeVue(plan, q, p)) res = "fd";
    }
    return res;
  }
  /* Noms écrits dans le chat de combat. Le Dark Vlad y annonce ses gros sorts un tour à l'avance (sorts cachés 4311, 4318, 4319 et 4326 des données
     du jeu, confirmés tour par tour sur deux captures du chat d'un vrai combat, 2027-01-01) : Cyclairvoyance, tous les 3 tours, tire la suite ;
     Diagonale prépare Flammes Diagonales pour son tour suivant et bloque Épée Kibrûl ; Courte Portée fait l'inverse ; Vitesse bloque les deux tout de
     suite et donne 3 PM à son tour suivant. */
  const CHAT = { pm: "Pression Montante", fd: "Flammes Diagonales", ek: "Épée Kibrûl", diag: "Diagonale", courte: "Courte Portée", vit: "Vitesse", cycle: "Cyclairvoyance" };
  const BLOQUE = 20, SANS_VITESSE = 9;
  const AU_DEPART = { fd: BLOQUE, ek: BLOQUE, vit: SANS_VITESSE };            // relances initiales : aucun gros sort à son premier tour
  /* Les suites possibles : tour (0 = celui de Cyclairvoyance) où chaque annonce est lancée. La suite 6 des données est la même que la troisième. */
  const SUITES = [{ diag: 0, courte: 1, vit: 3 }, { diag: 0, courte: 2, vit: 2 }, { diag: 1, courte: 2, vit: 1 }, { diag: 1, courte: 0, vit: 3 }, { diag: 2, courte: 0, vit: 2 }];
  /* Annonces vues depuis la dernière Cyclairvoyance, un tour par élément ; « ? » dans un tour = une ligne n'a pas été lue, null = rien de connu */
  const suivreSuite = (suite, lus, doute, sorts = doute ? lus.concat("?") : lus) => (doute && !suite && !lus.includes("cycle") ? null : sorts.includes("cycle") ? [sorts] : suite ? suite.concat([sorts]) : null);
  /* Commencera-t-il son prochain tour par Vitesse, qui bloque ses deux gros sorts ? Vrai seulement si toutes les suites encore possibles le disent. */
  const suitesPossibles = suite => SUITES.filter(s => suite.every((vus, n) => ["diag", "courte", "vit"].every(k => (k === "vit" && n === 0) || vus.includes(k) === (s[k] === n) || (vus.includes("?") && !vus.includes(k)))));   // au tour 0, Vitesse peut venir de la suite d'avant
  /* Diagonale ou Courte Portée lue au dernier tour : elle règle ses deux gros sorts quoi qu'il manque d'autre, Vitesse se déduit des suites possibles */
  const annonceCertaine = suite => !!suite && ["diag", "courte"].some(k => suite[suite.length - 1].includes(k));
  function vitesseSure(suite) {
    if (!suite) return false;
    const l = suitesPossibles(suite);
    return l.length > 0 && l.every(s => s.vit === suite.length);
  }
  /* Compteurs pour son tour suivant, d'après les sorts qu'il vient de lancer (suite : avec ceux-ci). doute : une ligne n'a pas été lue, rien n'est donc écarté. */
  function apresAnnonces(compteurs, sorts, doute, suite) {
    let { fd, ek } = compteurs;
    const a = k => sorts.includes(k), baisse = n => (n === null || n === undefined ? null : Math.max(0, n - 1));
    if (a("vit")) fd = ek = BLOQUE;
    if (a("fd")) fd = BLOQUE;
    if (a("ek")) ek = BLOQUE;
    const c = { fd: a("diag") ? 0 : a("courte") ? BLOQUE : baisse(fd), ek: a("courte") ? 0 : a("diag") ? BLOQUE : baisse(ek), vit: a("vit") ? 0 : SANS_VITESSE };
    if (vitesseSure(suite)) c.fd = c.ek = BLOQUE;
    if (doute) (annonceCertaine(suite) ? ["vit"] : Object.keys(c)).forEach(k => { if (!pret(c[k])) c[k] = null; });
    return c;
  }
  /* Son sort touche : dommages augmentés de moitié par malus de résistance Feu ; les gros sorts lui rendent la moitié (relevé dans le chat : 300, 450, 600 ; 1 800, 2 700) */
  function subir(e, sort) {
    const gros = sort === "fd" || sort === "ek";
    if (sort !== "pm" && (!gros || e.courageux)) return e;
    const d = (gros ? DEGATS : 300) * (1 + .5 * (e.malus || 0));
    return { ...e, pvMoi: Math.max(0, e.pvMoi - d), pvVlad: gros ? Math.min(PV_VLAD, e.pvVlad + d / 2) : e.pvVlad, malus: (e.malus || 0) + (gros ? 1 : 0) };
  }
  /* Rejoue ce que le chat raconte depuis « e » (début du tour du joueur) : evts = [["moi" | "vlad", sort]] dans l'ordre. Un tour du Dark Vlad finit par son
     attaque ; seul le premier peut ne pas en avoir, et le dernier si la main est revenue au joueur (aMoi). null si son dernier tour n'est pas complet.
     doute : une de ses lignes n'a pas été lue. */
  function rejouer(e, suite, tour, evts, doute, aMoi) {
    let annonces = [], sort = null;
    const fini = s => {
      suite = suivreSuite(suite, annonces, doute);
      e = { ...tourSuivant(subir(e, s)), compteurs: apresAnnonces(e.compteurs, annonces.concat(s), doute, suite) };
      annonces = []; sort = s; tour++;
    };
    for (const [qui, s] of evts) {
      if (qui === "moi") {
        if (annonces.length && tour === 1) fini("rien");
        e = s === "clairvoyance" ? { ...e, clairvoyance: true, relances: Object.fromEntries(ORDRE.map(k => [k, 0])) } : appliquer(e, { clair: false, sort: s, moi: e.moi, vlad: e.vlad });
      } else if (s === "pm" || s === "fd" || s === "ek") fini(s);
      else {
        if (s === "cycle" && annonces.includes("cycle")) fini("rien");       // premier tour sans attaque, suivi d'une nouvelle suite
        annonces.push(s);
      }
    }
    if (annonces.length && (tour === 1 || aMoi)) fini("rien");
    return sort === null || annonces.length ? null : { e, suite, tour, sort };
  }
  /* Cases où le joueur serait touché à son prochain tour si le Dark Vlad est en v (affichage) */
  function casesDangereuses(plan, v, compteurs) {
    const res = new Set();
    for (let c = 0; c < plan.sol.length; c++) if (plan.sol[c] && c !== v && menace(plan, v, c, compteurs, false)) res.add(c);
    return res;
  }
  /* Case où il s'arrête s'il vient au plus près */
  const approche = (plan, v, p, pm) => retenir(plan, ((v * 400 + p) * 10 + pm) * 8 + 5, () => auPlusPres(plan, v, p, pm));
  function auPlusPres(plan, v, p, pm) {
    let mieux = v, dm = distance(v, p);
    for (const q of atteignables(plan, v, pm, p).keys()) { const d = distance(q, p); if (d < dm) { dm = d; mieux = q; } }
    return mieux;
  }

  /* Soin prêt et utile : tous les PV rendus comptent, ou rien d'autre n'est prêt et il manque des PV. Un tour sans autre sort doit alors l'utiliser. */
  const soinGratuit = e => !e.relances.vigueur && e.pvMoi < PV_MOI && (e.pvMoi <= PV_MOI - SOIN || ORDRE.every(k => k === "vigueur" || e.relances[k] > 0));
  /* ── Le tour du joueur ──
     État : { moi, vlad, relances: { ardeur, ferocite, vivacite, vigueur, courage } (tours avant de pouvoir relancer, 0 = prêt), clairvoyance (déjà
     utilisée), compteurs: { fd, ek, vit }, pvMoi, pvVlad, malus (nombre de −50 % de résistance Feu reçus) }.
     Un coup : [Clairvoyance, 1 PA], puis déplacement, un sort à 3 PA, déplacement ; 4 PM en tout, 7 avec Vivacité (lancée d'abord). */
  function coups(plan, e) {
    const res = [], options = [false], soin = soinGratuit(e), vus = new Map();   // vus : un seul chemin par résultat, le plus court
    if (!e.clairvoyance && ORDRE.some(k => e.relances[k] > 0)) options.push(true);
    for (const clair of options) {
      const dispo = k => clair || !e.relances[k];
      vus.clear();
      if (dispo("vivacite")) for (const [c, ch] of atteignables(plan, e.moi, PM + BONUS_PM, e.vlad)) res.push({ clair, sort: "vivacite", avant: [], apres: ch, moi: c, vlad: e.vlad });
      for (const [a, ch1] of atteignables(plan, e.moi, PM, e.vlad)) {
        const reste = PM - ch1.length;
        const fin = (de, vlad, sort) => { for (const [b, ch2] of atteignables(plan, de, reste, vlad)) {
          const cle = sort + b * 400 + (sort === "courage" ? vlad : 0), vu = vus.get(cle), pas = ch1.length + ch2.length;
          if (vu !== undefined && res[vu].avant.length + res[vu].apres.length <= pas) continue;
          const coup = { clair, sort, lance: a, avant: ch1, apres: ch2, moi: b, vlad };
          if (vu === undefined) { vus.set(cle, res.length); res.push(coup); } else res[vu] = coup;
        } };
        if (!clair && !soin && a === e.moi) fin(a, e.vlad, "");                              // se déplacer sans rien lancer : jamais si le soin peut servir
        ["ardeur", "ferocite"].forEach(k => { if (dispo(k) && peutLancer(plan, SORTS[k], a, e.vlad)) fin(a, e.vlad, k); });
        if (dispo("vigueur") && a === e.moi) fin(a, e.vlad, "vigueur");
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
    if (apres.pvVlad <= 0) return -1e6 + (coup.clair ? 1 : 0);                 // ce coup termine le combat : rien d'autre ne compte
    let n = 0;
    const m = menace(plan, apres.vlad, apres.moi, e.compteurs, apres.courageux);
    if (m) n += R.touche;
    if (SORTS[coup.sort] && SORTS[coup.sort].degats) n -= R.degats;
    if (coup.sort === "vigueur") n += e.pvMoi <= PV_MOI - SOIN - 1500 ? -R.soin : soinGratuit(e) ? 0 : R.soin;
    if (coup.clair) n += R.clair;
    if (coup.sort === "vivacite") n += R.vivacite;                          // 5 tours de relance : seulement si elle sert
    if (coup.sort === "courage" && !menace(plan, apres.vlad, apres.moi, e.compteurs, false)) n += R.courageGaspille;
    const d = distance(apres.moi, apres.vlad);
    n -= Math.min(d, 9) * R.loin;                                            // rester loin, si possible en ligne
    if (enLigne(apres.moi, apres.vlad)) n -= R.ligne;
    if (enDiagonale(apres.moi, apres.vlad)) n += R.diagonale;
    // place pour fuir au tour suivant : il vient au plus près, puis on compte les cases sûres à portée
    const suite = tourSuivant(apres), lui = approche(plan, apres.vlad, apres.moi, pmVlad(e.compteurs));
    const danger = suite.compteurs, cle = ((lui * 400 + apres.moi) * 10 + pmVlad(danger)) * 8 + 6 + ((pret(danger.fd) ? 1 : 0) + (pret(danger.ek) ? 2 : 0)) * 1e8;
    const sures = retenir(plan, cle, () => { let n = 0; for (const c of atteignables(plan, apres.moi, PM, lui).keys()) if (!menace(plan, lui, c, danger, false) && ++n >= 12) break; return n; });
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
    if (mieux) mieux.menace = mieux.apres.pvVlad <= 0 ? "" : menace(plan, mieux.apres.vlad, mieux.apres.moi, e.compteurs, mieux.apres.courageux);
    return mieux;
  }
  /* ── Prévoir plusieurs tours ──
     Les annonces de ses prochains tours : suites encore possibles d'après celles déjà vues (« suite », depuis Cyclairvoyance), puis une nouvelle tous les 3 tours. */
  const annoncesDe = (blocs, k) => {
    const s = blocs[Math.floor(k / 3)], i = k % 3, l = i ? [] : ["cycle"], veille = blocs[Math.floor(k / 3) - 1];
    if (!i && veille && veille.vit === 3) l.push("vit");
    return l.concat(["diag", "courte", "vit"].filter(c => s[c] === i));
  };
  /* Son tour : il frappe avec un gros sort s'il le peut, sinon il vient au plus près et lance Pression Montante (relevé sur de vrais
     combats) ; « de » départage les cases qui se valent, son choix exact n'étant pas connu. */
  /* Cases où il peut finir son tour : celles d'où il touche avec un gros sort, et celles au plus près du joueur */
  const arrivees = (plan, v, p, pm, fd, ek) => retenir(plan, ((v * 400 + p) * 10 + pm) * 8 + 7 + ((fd ? 1 : 0) + (ek ? 2 : 0)) * 1e8, () => {
    const res = { ek: [], fd: [], pm: [] };
    let dm = Infinity;
    for (const q of atteignables(plan, v, pm, p).keys()) {
      const d = distance(q, p), vue = (ek && d <= 2) || (fd && d >= 2 && enDiagonale(q, p)) ? ligneDeVue(plan, q, p) : false;
      if (ek && d <= 2 && vue) res.ek.push(q);
      else if (fd && vue) res.fd.push(q);
      if (d < dm) { dm = d; res.pm = []; }
      if (d === dm) res.pm.push(q);
    }
    return res;
  });
  function tourDuVlad(plan, e, annonces, de) {
    const bloque = annonces.includes("vit"), c = { fd: bloque ? BLOQUE : e.compteurs.fd, ek: bloque ? BLOQUE : e.compteurs.ek, vit: e.compteurs.vit }, pm = pmVlad(c);
    const l = arrivees(plan, e.vlad, e.moi, pm, pret(c.fd), pret(c.ek)), sort = l.ek.length ? "ek" : l.fd.length ? "fd" : "pm";
    return { sort, e: subir({ ...e, vlad: l[sort][de % l[sort].length] }, sort) };
  }
  /* Valeur d'une situation : mes PV, moins ceux qu'il me prendra encore le temps de le finir */
  const valeur = (e, R) => {
    if (e.pvVlad <= 0) return 12000 + e.pvMoi;
    if (e.pvMoi <= 0) return -12000 - e.pvVlad;
    const usure = R.usure * (1 + .5 * (e.malus || 0)), r = e.relances;        // un sort déjà relancé vaut mieux qu'un sort encore à attendre : sans cela, frapper plus tard paraîtrait égal
    return e.pvMoi - e.pvVlad * usure - R.attente * ((r.ardeur + r.ferocite) * DEGATS * usure + r.vigueur * SOIN) / RELANCE;
  };
  const PREVISION = { choix: 16, parSort: 4, suites: 12, tours: 7, usure: 1, attente: 1, note: .2, chance: 3000 };   // départagés par simulation
  /* Conseil après avoir joué les tours suivants dans la tête : les meilleurs coups du tour sont essayés contre les mêmes suites d'annonces. Sans annonces
     connues (chat non lu), le conseil du tour seul. */
  function prevoir(plan, e, suite, reglages) {
    const R = { ...PREVISION, ...reglages }, notes = new Map();
    const seul = conseiller(plan, e);
    if (!seul || seul.apres.pvVlad <= 0 || !suite || !suite.length) return seul;
    e = { ...e, compteurs: { fd: e.compteurs.fd || 0, ek: e.compteurs.ek || 0, vit: e.compteurs.vit || 0 } };   // inconnu : jugé prêt
    for (const coup of coups(plan, e)) {                                       // un seul chemin par résultat, le plus court
      const apres = appliquer(e, coup), cle = [coup.clair, coup.sort, apres.moi, apres.vlad].join(), note = noter(plan, e, coup, apres, REGLAGES) + (coup.avant.length + coup.apres.length) * .01, vu = notes.get(cle);
      if (!vu || note < vu.note) notes.set(cle, { coup, apres, note });
    }
    const tous = [...notes.values()].sort((a, b) => a.note - b.note), choix = [], parSort = {};
    for (const c of tous) { const k = c.coup.sort + c.coup.clair; parSort[k] = (parSort[k] || 0) + 1; if (parSort[k] <= R.parSort || choix.length < R.choix / 2) choix.push(c); if (choix.length >= R.choix) break; }   // chaque sort a sa chance
    const possibles = suitesPossibles(suite).length ? suitesPossibles(suite) : SUITES;
    let g = 7;
    const hasard = () => (g = g * 48271 % 2147483647) % SUITES.length, futurs = Array.from({ length: R.suites }, (_, n) => [possibles[n % possibles.length], ...Array.from({ length: Math.ceil(R.tours / 3) + 2 }, hasard).map(n => SUITES[n])]);
    const tirage = (n, t) => (n * 7919 + t * 104729 + 31) * 48271 % 2147483647 % 9973;
    for (const c of choix) {
      let total = 0;
      for (const [n, blocs] of futurs.entries()) {
        let x = c.apres, vus = suite;
        for (let t = 0; t < R.tours && x.pvVlad > 0; t++) {
          const dit = annoncesDe(blocs, suite.length + t), lui = tourDuVlad(plan, x, dit, tirage(n, t));
          x = lui.e;
          if (x.pvMoi <= 0) break;
          vus = suivreSuite(vus, dit);
          x = { ...tourSuivant(x), compteurs: apresAnnonces(x.compteurs, dit.concat(lui.sort), false, vus) };
          x = conseiller(plan, x).apres;
        }
        total += 20000 / (1 + Math.exp(-valeur(x, R) / R.chance));
      }
      c.valeur = total / futurs.length - c.note * R.note;
    }
    const mieux = choix.reduce((a, b) => (b.valeur > a.valeur ? b : a));
    return { ...mieux, menace: menace(plan, mieux.apres.vlad, mieux.apres.moi, e.compteurs, mieux.apres.courageux) };
  }
  const depart = () => ({ moi: DEPART_MOI, vlad: DEPART_VLAD, relances: { ardeur: 0, ferocite: 0, vivacite: 0, vigueur: 0, courage: 0 }, clairvoyance: false,
    compteurs: { fd: null, ek: null, vit: null }, courageux: false, pvMoi: PV_MOI, pvVlad: PV_VLAD, malus: 0 });
  return { IMIN, JMIN, NI, NJ, C, I, J, existe, DEPART_VLAD, PV_MOI, PV_VLAD, PM, PM_VLAD, BONUS_PM, RELANCE, DEGATS, SORTS, ORDRE, REGLAGES, creerPlan, distance, enLigne, ligneDeVue, atteignables, pret, menace, CHAT, AU_DEPART, apresAnnonces, suivreSuite, vitesseSure, subir, rejouer, casesDangereuses, coups, appliquer, tourSuivant, conseiller, prevoir, depart };
})();
