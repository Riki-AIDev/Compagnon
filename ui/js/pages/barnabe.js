/* Fenêtre « Barnabé dans l'espace » : aide au combat tactique de la quête 657.
   Pour ses alliés, le joueur suit le conseil ; pour chaque démon, il indique où il s'arrête et qui il touche, puis corrige les PV. Rien n'est lu dans le jeu. */
(function () {
  "use strict";
  const M = BarnabeMoteur, QUETE = 657, CLE = "compagnon-barnabe", T = M.TYPES;
  const pont = window.pontCompagnon || (window.chrome && window.chrome.webview);
  const envoyer = t => { if (pont) pont.postMessage(t); };
  appliquerThemePage(new URLSearchParams(location.search).get("theme") || "ardoise");
  const page = document.getElementById("ba-page");
  const ELEMENTS = { n: "Neutre", t: "Terre", f: "Feu", e: "Eau", a: "Air" };
  const DANGERS = {
    trantroa: ["Frappe en croix, en ligne ou en diagonale, à 3 cases au plus. Plus il est blessé, plus il frappe fort : garde-le pour la fin et achève-le vite."],
    vindeux: ["Frappe en ligne jusqu'à 6 cases. Mécontentement retire 3 PA : évite de rester en ligne avec lui."],
    seith: ["Le plus rapide (6 PM), mais il doit venir au contact ou à 3 cases au plus."],
    soissanth: ["Poison entre 5 et 10 cases : reste collé à lui ou derrière un bloc, il ne peut pas te viser."]
  };

  const neuf = () => ({ e: M.depart(), prep: true, fini: "", saisie: null, rang: 0 });   // rang : étape en cours du conseil
  let cibleJeu = "";
  let S = neuf(), corrections = {}, histoire = [], arrivee = null, outil = "", ouverts = { aide: true }, marquee = false, danger = "tous";
  try {
    const l = JSON.parse(localStorage.getItem(CLE) || "{}");
    if (l.corrections && typeof l.corrections === "object") corrections = l.corrections;
    if (l.S && l.S.e && l.S.e.u && l.S.e.u.barnabe && Array.isArray(l.S.e.ordre) && T[l.S.e.actif]) S = l.S;
    if (l.ouverts && typeof l.ouverts === "object") ouverts = l.ouverts;
    if (typeof l.danger === "string") danger = l.danger;
  } catch (_) { /* première ouverture */ }
  const ORIGINE = M.creerPlan();
  Object.keys(corrections).forEach(c => { if (corrections[c] === (ORIGINE.sol[c] ? "#" : ORIGINE.bloc[c] ? "X" : " ")) delete corrections[c]; });   // corrigé depuis dans le plan
  let plan = M.creerPlan(corrections), memoire = new Map();
  const garder = () => { try { localStorage.setItem(CLE, JSON.stringify({ S, corrections, ouverts, danger })); } catch (_) { /* rien */ } };
  const photo = () => { histoire.push(JSON.stringify(S)); if (histoire.length > 80) histoire.shift(); };
  const change = f => { photo(); f(); arrivee = null; afficher(); };
  const ennemi = k => T[k].camp === 2;
  if (S.saisie && !S.saisie.groupe) S.saisie = nouvelleSaisie();               // combat commencé avant la saisie groupée

  /* ── Déroulement ── */
  /* le calcul prend jusqu'à une seconde : celui du combattant suivant est fait d'avance, pendant que le joueur joue */
  function calculer(e, c) {
    const cle = JSON.stringify([e, corrections, c]);
    if (!memoire.has(cle)) { if (memoire.size > 12) memoire.clear(); memoire.set(cle, M.conseiller(plan, e, c === null ? M.COURTS : { ...M.COURTS, essais: 0, arrivee: c })); }
    return memoire.get(cle);
  }
  let avance = 0;
  function preparer() {
    clearTimeout(avance);
    avance = setTimeout(() => {
      const r = conseil(); if (!r || M.issue(r.apres)) return;
      const e = M.suivant(r.apres);
      if (!M.issue(e) && !ennemi(e.actif) && e.actif !== "moi") calculer(e, null);
    }, 120);
  }
  function conseil() {
    if (S.prep || S.fini || ennemi(S.e.actif) || verifie()) return null;
    return calculer(S.e, arrivee);
  }
  /* début de ton tour, aide sur le jeu : les PV estimés sont comparés à ceux du jeu avant tout conseil */
  const verifie = () => !!S.verif && jeu.actif() && !S.fini;
  function finVerif() { S.verif = null; lus = {}; lecture = ""; S.fini = M.issue(S.e); afficher(); }
  let lus = {}, lecture = "", brut = "";                                      // PV lus sous la souris, message affiché, texte brut (pour comprendre un échec)
  function lirePv(m, souris) {
    if (!verifie()) return;
    const pres = jeu.sous(souris, S.verif.map(k => [k, S.e.u[k].c]));
    const r = m.erreur ? { erreur: m.erreur } : LecturePv.voter(m.lectures, S.verif.map(k => [k, T[k].nom, T[k].pv]), pres);
    brut = (m.lectures || []).map(l => l.map(w => w.t).join(" ")).filter(Boolean).join(" | ");
    if (r.erreur) lecture = r.erreur;
    else { S.e.u[r.cle].pv = r.pv; lus[r.cle] = true; lecture = T[r.cle].nom + " : " + r.pv + " PV"; }
    afficher();
  }
  function terminer(e, deja) {                                                 // deja : le combattant suivant est déjà entré en jeu
    S.verif = null; S.saisie = null; S.rang = 0; cibleJeu = ""; S.fini = M.issue(e);
    S.e = S.fini || deja ? e : M.suivant(e);
    if (!S.fini) S.fini = M.issue(S.e);
    if (!S.fini && ennemi(S.e.actif)) S.saisie = nouvelleSaisie();
    if (!S.fini && S.e.actif === "moi") S.verif = S.e.ordre.filter(k => k !== "moi" && S.e.u[k].pv > 0);
  }
  const jouer = () => { const r = conseil(); if (r) change(() => terminer(r.apres)); };
  const passer = () => change(() => terminer(S.e));
  function annuler() { if (!histoire.length) return; S = JSON.parse(histoire.pop()); arrivee = null; afficher(); }
  /* touches du jeu : une étape à la fois, puis le combattant suivant */
  const lancerCombat = () => { outil = ""; change(() => { S.prep = false; }); };
  function etapeSuivante() {
    if (S.fini) return;
    if (S.prep) { lancerCombat(); return; }
    if (verifie()) { finVerif(); return; }
    if (ennemi(S.e.actif)) { demonsFinis(); return; }
    const r = conseil();
    if (r && (S.rang || 0) < gestes(r).length - 1) { S.rang = (S.rang || 0) + 1; afficher(); } else if (r) jouer(); else passer();
  }
  function etapePrecedente() {
    if (!S.prep && !S.fini && !ennemi(S.e.actif) && S.rang > 0) { S.rang--; afficher(); return; }
    cibleJeu = ""; annuler();
  }
  const commencer = () => { marquee = false; outil = ""; change(() => { S = neuf(); }); };
  /* Tour des démons. Ils jouent trop vite pour être suivis un par un : ceux qui se suivent sont saisis ensemble, une fois qu'ils ont tous joué, en cliquant
     là où ils sont. saisie = { groupe, choisi, pos: places changées, touches: { démon: [[sort, cible]] } } */
  function nouvelleSaisie() {
    const l = S.e.ordre.filter(k => S.e.u[k].pv > 0), i = l.indexOf(S.e.actif), groupe = [];
    for (let n = i; n < l.length && ennemi(l[n]); n++) groupe.push(l[n]);
    return { groupe, choisi: groupe.length === 1 ? groupe[0] : "", pos: {}, touches: {} };
  }
  const place = k => S.saisie && S.saisie.pos[k] !== undefined ? S.saisie.pos[k] : S.e.u[k].c;
  const occupant = c => Object.keys(S.e.u).find(k => S.e.u[k].pv > 0 && place(k) === c);
  /* cases que le démon pouvait rejoindre à pied : une aide pour l'œil, pas une limite */
  const pasDuDemon = k => ennemi(k) ? M.atteignables(plan, S.e.u[k].c, k === S.e.actif ? S.e.pm : T[k].pm, new Set(Object.keys(S.e.u).filter(q => q !== k && S.e.u[q].pv > 0).map(place))) : new Map();
  const estTouche = (d, s, a) => (S.saisie.touches[d] || []).some(x => x[0] === s && x[1] === a);
  function basculer(d, s, a) { change(() => { const l = S.saisie.touches[d] || []; S.saisie.touches[d] = estTouche(d, s, a) ? l.filter(x => x[0] !== s || x[1] !== a) : l.concat([[s, a]]); }); }
  function placer(k, c) {                                                      // sur une case prise, ils échangent
    change(() => { const la = occupant(c), y = place(k); if (la) S.saisie.pos[la] = y; S.saisie.pos[k] = c; S.saisie.choisi = S.saisie.groupe.length === 1 ? S.saisie.groupe[0] : ""; });
  }
  function choisir(k) { S.saisie.choisi = k; cibleJeu = ""; afficher(); }
  function clicSaisie(c, surJeu) {
    const ch = S.saisie.choisi, q = occupant(c);
    if (!ch) { if (q) choisir(q); return; }
    if (q === ch) { choisir(""); return; }
    if (!q || !ennemi(ch) || ennemi(q) || !surJeu) { cibleJeu = ""; if (q !== ch) placer(ch, c); return; }
    const portee = M.casesDangereuses(plan, S.e, ch).get(c) || [], possibles = M.sortsDe(ch).filter(s => portee.includes(s));   // un allié : il a été touché
    if (possibles.length === 1 && cibleJeu !== q && !(S.saisie.touches[ch] || []).some(x => x[1] === q && x[0] !== possibles[0])) { cibleJeu = ""; basculer(ch, possibles[0], q); return; }
    cibleJeu = cibleJeu === q ? "" : q; afficher();
  }
  function demonsFinis() {
    change(() => {
      const s = S.saisie; let e = S.e, passe = false;
      s.groupe.forEach((k, n) => {
        if (passe || e.actif !== k || M.issue(e)) return;                      // mort de poison entre-temps
        e = M.demonJoue(e, place(k), s.touches[k] || []);
        if (n < s.groupe.length - 1 && !M.issue(e)) { e = M.suivant(e); passe = !s.groupe.includes(e.actif); }
      });
      Object.keys(s.pos).forEach(k => { e.u[k].c = s.pos[k]; });
      terminer(e, passe);
    });
  }

  function clic(c) {
    if (outil === "case") {
      if (Object.values(S.e.u).some(x => x.pv > 0 && x.c === c)) return;
      const t = plan.sol[c] ? "X" : plan.bloc[c] ? " " : "#", o = ORIGINE.sol[c] ? "#" : ORIGINE.bloc[c] ? "X" : " ";
      if (t === o) delete corrections[c]; else corrections[c] = t;
      plan = M.creerPlan(corrections); memoire.clear(); arrivee = null; afficher(); return;
    }
    if (!plan.sol[c]) return;
    const la = Object.keys(S.e.u).find(k => S.e.u[k].pv > 0 && S.e.u[k].c === c);
    if (outil) {                                                             // placer un combattant ; sur une case prise, ils échangent ; dans tous les cas, plus rien n'est sélectionné ensuite
      const k = outil; outil = "";
      if (la === k) { afficher(); return; }
      if (S.saisie) { placer(k, c); return; }
      change(() => { const x = S.e.u[k], y = x.c; if (la) S.e.u[la].c = y; x.c = c; }); return;
    }
    if (S.saisie && !S.fini) { clicSaisie(c); return; }
    if (S.prep || (ouverts.corriger && la && la !== S.e.actif && !S.fini)) { if (la) { outil = la; arrivee = null; afficher(); } return; }
    if (S.fini) return;
    if (S.e.actif === "moi") return;
    arrivee = arrivee === c ? null : c; S.rang = 0;
    if (arrivee !== null && !conseil()) arrivee = null;
    afficher();
  }

  /* ── Carte ── */
  const bouton = (texte, f, classe, titre) => { const b = el("button", classe || "ba-bouton", texte); b.type = "button"; if (titre) { b.title = titre; b.setAttribute("aria-label", titre); } b.addEventListener("click", f); return b; };
  const svg = (nom, attrs, texte) => { const n = document.createElementNS("http://www.w3.org/2000/svg", nom); Object.entries(attrs).forEach(([k, v]) => n.setAttribute(k, v)); if (texte !== undefined) n.textContent = texte; return n; };
  const X = c => (M.J(c) - M.I(c)) * 30, Y = c => (M.I(c) + M.J(c)) * 15;
  const losange = (c, k) => { const x = X(c), y = Y(c); return `${x},${y - 15 * k} ${x + 30 * k},${y} ${x},${y + 15 * k} ${x - 30 * k},${y}`; };
  const voisin = c => [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([a, b]) => { const i = M.I(c) + a, j = M.J(c) + b; return M.existe(i, j) && (plan.sol[M.C(i, j)] || plan.bloc[M.C(i, j)]); });
  function portrait(k, classe) {
    const i = document.createElement("img"), u = "img/monsters/" + T[k].img + ".png"; i.className = classe; i.alt = "";
    chargerSources(i, [(typeof RACINE_ASSETS === "string" ? RACINE_ASSETS : "assets/") + "images/monstres/" + T[k].img + ".png", "https://api.dofusdb.fr/" + u], () => i.remove());
    return i;
  }
  function menaces() {                                                       // case → nombre de démons qui peuvent la toucher au prochain tour
    const m = new Map();
    if (danger !== "aucun" && !S.fini) M.demons(S.e).filter(k => danger === "tous" || danger === k).forEach(k => M.casesDangereuses(plan, S.e, k).forEach((_, c) => m.set(c, (m.get(c) || 0) + 1)));
    return m;
  }
  function carte() {
    let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
    for (let c = 0; c < M.NC; c++) if (plan.sol[c] || plan.bloc[c]) { x0 = Math.min(x0, X(c)); x1 = Math.max(x1, X(c)); y0 = Math.min(y0, Y(c)); y1 = Math.max(y1, Y(c)); }
    const m = outil === "case" ? 60 : 32, s = svg("svg", { viewBox: [x0 - m, y0 - m, x1 - x0 + 2 * m, y1 - y0 + 2 * m - 10].join(" "), class: "ba-carte" + (outil || (S.saisie && !S.fini) ? " ba-place" : ""), role: "img", "aria-label": "Carte du combat" });
    const r = conseil(), men = menaces(), choisi = S.saisie && !S.fini && !outil ? S.saisie.choisi : "", pas = choisi && ennemi(choisi) ? pasDuDemon(choisi) : null;
    for (let c = 0; c < M.NC; c++) {
      if (!plan.sol[c] && (outil !== "case" || !voisin(c))) continue;
      const n = men.get(c) || 0, p = svg("polygon", { points: losange(c, .97), class: "ba-case" + ((M.I(c) + M.J(c)) % 2 ? " ba-fonce" : "") + (plan.sol[c] ? "" : " ba-trou") + (pas ? (pas.has(c) ? " ba-pas" : " ba-hors") : n ? " ba-d" + Math.min(3, n) : "") + (S.prep && M.CASES_DEPART.includes(c) ? " ba-depart" : "") });
      p.addEventListener("click", () => clic(c)); s.append(p);
    }
    const saute = choisi ? place(choisi) : null, places = new Map();
    Object.keys(S.e.u).forEach(k => { if (S.e.u[k].pv > 0) places.set(place(k), k); });
    const cases = []; for (let c = 0; c < M.NC; c++) if (plan.bloc[c] || places.has(c)) cases.push(c);
    const traits = svg("g", {});
    if (pas && pas.get(saute) && pas.get(saute).length) traits.append(svg("polyline", { points: [S.e.u[choisi].c].concat(pas.get(saute)).map(k => X(k) + "," + Y(k)).join(" "), class: "ba-chemin" }));
    if (r) {                                                                 // étapes numérotées
      let ici = S.e.u[S.e.actif].c;
      r.etapes.forEach((t, n) => {
        const num = (c, classe, dy) => { const g = svg("g", { class: "ba-num " + classe }); g.append(svg("circle", { cx: X(c) + 17, cy: Y(c) + dy, r: 9 }), svg("text", { x: X(c) + 17, y: Y(c) + dy + 4 }, String(n + 1))); traits.append(g); };
        if (t.t === "va") { traits.append(svg("polyline", { points: [ici].concat(t.chemin).map(k => X(k) + "," + Y(k)).join(" "), class: "ba-chemin" }), svg("polygon", { points: losange(t.c, .72), class: "ba-cible" })); num(t.c, "ba-va", 0); ici = t.c; }
        else if (t.t === "appel") { traits.append(svg("polygon", { points: losange(t.c, .72), class: "ba-cible" }), svg("text", { x: X(t.c), y: Y(t.c) + 5, class: "ba-lettre" }, T[t.k].lettre)); }
        else if (t.c !== ici) { traits.append(svg("line", { x1: X(ici), y1: Y(ici) - 10, x2: X(t.c), y2: Y(t.c) - 10, class: "ba-tir" }), svg("polygon", { points: losange(t.c, .8), class: "ba-vise" })); num(t.c, "ba-sort", -26); }
        (t.deplaces || []).forEach(([, a, b]) => traits.append(svg("line", { x1: X(a), y1: Y(a), x2: X(b), y2: Y(b), class: "ba-glisse" }), svg("polygon", { points: losange(b, .62), class: "ba-arrivee" })));
      });
    }
    cases.sort((a, b) => Y(a) - Y(b)).forEach(c => {
      const x = X(c), y = Y(c);
      if (plan.bloc[c]) {
        const g = svg("g", { class: "ba-cube" });
        g.append(svg("polygon", { points: `${x - 29},${y} ${x},${y + 14} ${x},${y - 2} ${x - 29},${y - 16}`, class: "ba-cube-g" }), svg("polygon", { points: `${x + 29},${y} ${x},${y + 14} ${x},${y - 2} ${x + 29},${y - 16}`, class: "ba-cube-d" }), svg("polygon", { points: `${x},${y - 31} ${x + 29},${y - 16} ${x},${y - 2} ${x - 29},${y - 16}`, class: "ba-cube-h" }));
        g.addEventListener("click", () => clic(c)); s.append(g); return;
      }
      const k = places.get(c), g = svg("g", { class: "ba-pion ba-" + (ennemi(k) ? "ennemi" : k === "barnabe" ? "barnabe" : "allie") + (k === S.e.actif && !S.prep ? " ba-actif" : "") + (outil === k || choisi === k ? " ba-choisi" : "") });
      g.append(svg("ellipse", { cx: x, cy: y, rx: 22, ry: 11 }), svg("circle", { cx: x, cy: y - 13, r: 14 }), svg("text", { x, y: y - 8 }, T[k].lettre));
      s.append(g);
    });
    s.append(traits);
    return s;
  }

  /* ── Consigne ── */
  const avecLe = k => T[k].camp === 2 || k === "barnabe" ? T[k].nom : k === "eca" ? "l'Ecaflip" : "le " + T[k].nom;
  const nomCases = n => n + (n > 1 ? " cases" : " case");
  function phrase(t) {
    if (t.t === "va") return "Déplace-le sur la case bleue (" + nomCases(t.chemin.length) + ")";
    if (t.t === "appel") return "Invoque " + avecLe(t.k) + " sur la case « " + T[t.k].lettre + " »";
    const s = M.SORTS[t.s], sur = (t.touches || []).map(([k, n]) => (k === S.e.actif ? "lui-même" : avecLe(k)) + (n ? " (≈ " + n + ")" : "")).join(" et ");
    if (t.s === "muraille") return "Lance Muraille (petite protection autour de lui)";
    if (t.s === "evaporation") return "Lance Évaporation gastrique : touche " + sur;
    if (t.s === "engueulade") return "Lance Engueulade (+100 dommages) sur " + sur;
    if (t.s === "eponge") return "Lance Éponge (soin) sur " + sur;
    if (t.s === "chance") return "Lance Chance Tournante sur " + sur + " : les coups le soignent jusqu'au prochain tour de l'Ecaflip, puis lui font le double";
    if (t.s === "saut") return "Lance Saut du Félin (+1 PM) sur " + sur;
    return "Lance " + s.nom + " sur " + sur + ((t.deplaces || []).length ? (t.s === "morve" ? " : il est attiré" : " : il est poussé") + " sur la case violette" : "");
  }
  function blocConsigne() {
    const z = el("section", "ba-consigne"), a = el("div", "ba-actions"), k = S.e.actif;
    const retour = () => { const u = bouton("Annuler", annuler); u.disabled = !histoire.length; a.append(u); };
    if (S.fini === "gagne") {
      z.classList.add("ba-gagne");
      z.append(el("h2", "", "Les quatre démons sont vaincus !"), el("p", "", "Récupère Barnabé, puis retourne voir Krashtète Deumy et Maytésé Nyhil en [10,-12]."));
      const b = bouton(marquee ? "Quête cochée ✓" : "Cocher la quête", () => { envoyer("solution-valider:" + QUETE + ":1"); marquee = true; afficher(); }, "ba-bouton ba-principal"); b.disabled = marquee;
      a.append(b); retour(); z.append(a); return z;
    }
    if (S.fini) {
      z.classList.add("ba-perdu");
      z.append(el("h2", "", "Barnabé est à terre"), el("p", "", "Le combat est perdu : tu peux le recommencer. Si ce n'est pas le cas en jeu, clique sur « Annuler » et corrige ses PV."));
      a.append(bouton("Nouveau combat", commencer, "ba-bouton ba-principal")); retour(); z.append(a); return z;
    }
    if (S.prep) {
      z.append(el("h2", "", "Place les combattants comme dans ton jeu"), el("p", "", outil && outil !== "case" ? "Clique sur la case où se trouve " + (outil === "moi" ? "ton personnage" : T[outil].nom) + "." : "Clique sur un pion, puis sur sa case. Tes cases de départ possibles sont en bleu."));
      a.append(bouton("Commencer le combat", lancerCombat, "ba-bouton ba-principal"), bouton("Échanger toi et Barnabé", () => change(() => { const u = S.e.u, c = u.moi.c; u.moi.c = u.barnabe.c; u.barnabe.c = c; }))); retour(); z.append(a); return z;
    }
    if (ennemi(k)) {
      const s = S.saisie, d = s.choisi, seul = s.groupe.length === 1, qui = el("div", "ba-modes");
      z.classList.add("ba-tour-ennemi");
      z.append(el("h2", "", (seul ? "Au tour du démon " : "Au tour des démons ") + s.groupe.map(q => T[q].nom).join(", ")),
        el("p", "", seul ? "Laisse-le jouer. Clique ensuite sur la case où il est, et coche qui il a touché." : "Laisse-les tous jouer. Ensuite, pour chaque démon qui a bougé : clique son nom ou son pion, puis la case où il est maintenant. Ceux qui n'ont pas bougé restent comme ils sont."));
      s.groupe.forEach(q => { const b = bouton(T[q].nom + (s.pos[q] !== undefined ? " ✓" : ""), () => choisir(d === q ? "" : q), "ba-petit" + (d === q ? " actif" : "")); b.setAttribute("aria-pressed", String(d === q)); qui.append(b); });
      z.append(qui);
      if (d && ennemi(d)) {
        const g = el("div", "ba-coups"), portee = M.casesDangereuses(plan, S.e, d), loin = (s, q) => !(portee.get(place(q)) || []).includes(s);
        M.sortsDe(d).forEach(s => { const l = el("div", "ba-coup"); l.append(el("span", "", M.SORTS[s].nom)); M.allies(S.e).forEach(q => { const n = M.degats(S.e, d, q, M.SORTS[s]), oui = estTouche(d, s, q), b = bouton(T[q].nom, () => basculer(d, s, q), "ba-petit" + (oui ? " actif" : "") + (loin(s, q) ? " ba-loin" : ""), M.SORTS[s].nom + " sur " + T[q].nom + " (environ " + n + ")" + (loin(s, q) ? " : normalement hors de portée" : "")); b.setAttribute("aria-pressed", String(oui)); l.append(b); }); g.append(l); });
        z.append(g);
      }
      a.append(bouton("C'est fait", demonsFinis, "ba-bouton ba-principal", "Les positions sont bonnes (Entrée)")); retour(); z.append(a); return z;
    }
    if (verifie()) { z.append(el("h2", "", "À toi (l'épouvantail)"), el("p", "", "Vérifie d'abord les PV affichés sur le jeu, puis passe à la suite.")); if (brut) z.append(el("p", "ba-note", "Dernière lecture : " + brut.slice(0, 300))); a.append(bouton("PV corrects", finVerif, "ba-bouton ba-principal")); retour(); z.append(a); return z; }
    const r = conseil();
    z.append(el("small", "ba-sur", (arrivee !== null ? "Ton choix de case" : "À faire") + " · tour " + S.e.tour), el("h2", "", k === "moi" ? "À toi (l'épouvantail)" : "Joue " + avecLe(k)));
    if (r && r.etapes.length) { const ol = el("ol", "ba-etapes"); const g = jeu.actif() && gestes(r)[S.rang || 0]; r.etapes.forEach((t, n) => ol.append(el("li", (t.t === "va" ? "va" : "") + (g && n >= g.n0 && n <= g.n1 ? " ici" : ""), phrase(t)))); z.append(ol); }
    else z.append(el("p", "", "Rien d'utile ce tour-ci : passe ton tour."));
    if (r) {
      const t = r.total, b = t.barnabe || 0, pv = r.apres.u.barnabe.pv;
      if (r.apres.u.barnabe.chance === 1) z.append(el("p", "ba-suite", "Barnabé est protégé par Chance Tournante : les coups le soignent."));
      else if (b >= pv) z.append(el("p", "ba-alerte", "Attention : si tous les démons visent Barnabé, il peut tomber (jusqu'à " + b + " dégâts pour " + pv + " PV)."));
      else z.append(el("p", "ba-suite", b ? "Au pire, Barnabé perdra environ " + b + " PV sur " + pv + "." : "Barnabé est hors de portée des démons."));
      const m = Object.keys(t).filter(q => q !== "barnabe" && t[q] >= r.apres.u[q].pv && r.apres.u[q].chance !== 1).map(q => T[q].nom);
      if (m.length) z.append(el("p", "ba-suite", "En danger aussi : " + m.join(", ") + "."));
    }
    a.append(bouton("C'est fait", jouer, "ba-bouton ba-principal", "J'ai joué ce tour (Entrée)"));
    if (arrivee !== null) a.append(bouton("Revenir au conseil", () => { arrivee = null; afficher(); }));
    else a.append(bouton("Passer", passer, "ba-bouton", "Je n'ai pas joué ce tour, ou autrement"));
    retour(); z.append(a); return z;
  }
  /* ── Combattants : ordre de jeu et PV ── */
  function blocCombattants() {
    const z = el("section", "ba-frise");
    S.e.ordre.forEach(k => {
      const x = S.e.u[k], l = el("div", "ba-qui " + (ennemi(k) ? "ennemi" : "allie") + (k === S.e.actif && !S.prep ? " actif" : "") + (x.pv > 0 ? "" : " mort"));
      const b = bouton("", () => { if (S.prep) { outil = k; afficher(); return; } if (x.pv > 0 && k !== S.e.actif) change(() => { S.e.actif = k; S.e.pa = T[k].pa; S.e.pm = T[k].pm; S.e.lances = {}; S.rang = 0; cibleJeu = ""; S.saisie = ennemi(k) ? nouvelleSaisie() : null; }); }, "ba-tete", S.prep ? "Placer " + T[k].nom : "C'est au tour de " + T[k].nom);
      b.append(portrait(k, "ba-portrait"), el("strong", "", T[k].nom)); l.append(b);
      if (k !== "moi") {
        const i = document.createElement("input"); i.type = "number"; i.min = "0"; i.max = String(T[k].pv); i.value = String(x.pv); i.setAttribute("aria-label", "PV de " + T[k].nom);
        i.addEventListener("change", () => change(() => { x.pv = Math.max(0, Math.min(T[k].pv, Math.round(Number(i.value) || 0))); S.fini = M.issue(S.e); }));
        const j = el("span", "ba-jauge"), q = el("span", ""); q.style.width = 100 * x.pv / T[k].pv + "%"; j.append(q); l.append(i, j);
      } else l.append(el("small", "", "invulnérable"));
      z.append(l);
    });
    return z;
  }
  function blocDanger() {
    const z = el("div", "ba-modes"); z.append(el("small", "ba-sur", "Zones de danger :"));
    [["tous", "Tous"], ...M.demons(S.e).map(k => [k, T[k].nom]), ["aucun", "Aucune"]].forEach(([k, t]) => { const b = bouton(t, () => { danger = k; afficher(); }, "ba-petit" + (danger === k ? " actif" : "")); b.setAttribute("aria-pressed", String(danger === k)); z.append(b); });
    return z;
  }
  /* ── Aide posée sur le jeu ── */
  /* étapes du conseil regroupées en gestes : un déplacement et le sort qui suit, un même sort relancé sur la même cible */
  function gestes(r) {
    const l = []; let ici = S.e.u[S.e.actif].c;
    (r ? r.etapes : []).forEach((t, n) => {
      const d = l[l.length - 1];
      if (t.t === "va") { l.push({ de: ici, va: t, n0: n, n1: n }); ici = t.c; return; }
      if (t.t === "appel") { l.push({ appel: { c: t.c, nom: avecLe(t.k) }, n0: n, n1: n }); return; }
      const s = M.SORTS[t.s], sur = [...new Set((t.touches || []).map(x => x[0] === S.e.actif ? "lui-même" : T[x[0]].nom))].join(", ");
      if (d && d.va && !d.sort) d.sort = { c: t.c, s: t.s, img: s.img, nom: s.nom, sur, fois: 1 };
      else if (d && d.sort && d.sort.s === t.s && d.sort.c === t.c && t.s !== "saut") d.sort.fois++;
      else l.push({ sort: { c: t.c, s: t.s, img: s.img, nom: s.nom, sur, fois: 1 }, n0: n });
      l[l.length - 1].n1 = n;
      if (t.s === "saut") ici = t.c;
    });
    return l;
  }
  function dessinJeu(D, touche, retour, lire) {
    const k = S.e.actif, e = S.e, nom = q => q === "moi" ? "Toi" : T[q].nom;
    if (S.fini) return { titre: S.fini === "gagne" ? "Combat gagné !" : "Barnabé est à terre", touches: retour + " : revenir en arrière" };
    if (S.prep) { Object.keys(e.u).forEach(q => D.nom(e.u[q].c, nom(q), ennemi(q) ? "h-rouge" : "")); return { titre: "Avant le combat", suite: "Les noms doivent tomber sur les bons pions. Sinon, corrige dans la fenêtre Barnabé.", touches: touche + " quand le combat commence" }; }
    if (verifie()) return { survol: true, titre: "À toi (épouvantail)", gros: [["Vérifie les PV"]], suite: lecture || "Survole un personnage et appuie sur " + lire + ", ou clique un nombre pour l'écrire.", champs: S.verif.map(q => [q, nom(q), e.u[q].pv, T[q].pv, ennemi(q), !!lus[q]]), touches: touche + " : PV corrects · " + retour + " : retour" };
    if (ennemi(k)) {
      const s = S.saisie, d = s.choisi, seul = s.groupe.length === 1, pas = d ? pasDuDemon(d) : new Map(), portee = d && ennemi(d) ? M.casesDangereuses(plan, e, d) : new Map(), vivants = Object.keys(e.u).filter(q => e.u[q].pv > 0);
      if (d) for (let c = 0; c < M.NC; c++) if (plan.sol[c] && !occupant(c)) D.cliquable(c, .92, pas.has(c) ? "h-pas" : "h-libre");
      if (d) D.chemin([e.u[d].c].concat(pas.get(place(d)) || []));
      vivants.forEach(q => {
        const c = place(q), t = d && (s.touches[d] || []).some(x => x[1] === q);
        D.cliquable(c, .95, q === d ? "h-ici" : t ? "h-touche" : s.pos[q] !== undefined ? "h-place" : s.groupe.includes(q) ? "h-demon" : portee.has(c) ? "h-allie" : "h-loin");
        if (q === d) D.texte(D.x(c), D.y(c) + 5, nom(q), "h-nom"); else D.nom(c, nom(q), ennemi(q) ? "h-rouge" : "");
      });
      if (cibleJeu && d && ennemi(d)) { const sorts = M.sortsDe(d), c = place(cibleJeu), large = 140 * sorts.length, x0 = Math.max(4, Math.min(866 - large, D.x(c) - large / 2)); sorts.forEach((x, n) => D.bouton(x0 + n * 140, Math.max(4, D.y(c) - 72), 134, M.SORTS[x].nom, x + ":" + cibleJeu, estTouche(d, x, cibleJeu))); }
      const image = q => "https://api.dofusdb.fr/img/monsters/" + T[q].img + ".png";
      return { saisie: true, ennemi: true, titre: seul ? "Tour d'un démon" : "Tour des démons", gros: (d ? [d] : s.groupe).map(q => [nom(q) + (!d && s.pos[q] !== undefined ? " ✓" : ""), image(q)]),
        suite: d ? "Clique la case où il est maintenant" + (ennemi(d) ? ", puis ceux qu'il a touchés." : ".") : "Laisse-" + (seul ? "le" : "les tous") + " jouer. Puis clique le nom d'un démon mal placé, et la case où il est.",
        alerte: d ? (s.touches[d] || []).map(([x, q]) => M.SORTS[x].nom + " → " + nom(q)).join(" · ") : "", touches: touche + " : tout est bien placé · " + retour + " : retour" };
    }
    const r = conseil(), l = gestes(r), rang = Math.min(S.rang || 0, Math.max(0, l.length - 1)), g = l[rang];
    if (g) { D.apres(l[rang + 1]); D.geste(g); }
    const danger = r && (r.total.barnabe || 0) >= r.apres.u.barnabe.pv && r.apres.u.barnabe.chance !== 1;
    return { titre: k === "moi" ? "À toi (épouvantail)" : "Joue " + avecLe(k), compte: l.length > 1 ? (rang + 1) + "/" + l.length : "", gros: g ? jeu.lignesGeste(g) : [["Passe ton tour"]], suite: l[rang + 1] ? "Ensuite : " + jeu.resume(l[rang + 1]) : "", alerte: danger ? "Barnabé est en danger" : "", touches: touche + (rang < l.length - 1 ? " : suite" : " : tour fini") + " · " + retour + " : retour" };
  }
  function clicJeu(c) { if (!S.prep && !S.fini && S.saisie && plan.sol[c]) clicSaisie(c, true); }   // seulement pendant le tour des démons
  function actionJeu(s, q, n) {
    if (s === "pv") { if (verifie() && S.verif.includes(q) && Number(n) >= 0) { S.e.u[q].pv = Math.min(T[q].pv, Math.round(Number(n))); delete lus[q]; garder(); } return; }
    const d = S.saisie && S.saisie.choisi;
    if (S.prep || S.fini || !d || !ennemi(d) || !M.sortsDe(d).includes(s) || !M.allies(S.e).includes(q)) return;
    cibleJeu = ""; basculer(d, s, q);
  }
  const jeu = aideSurJeu({ M, qui: "barnabe", du: 5, dv: 29, envoyer, plan: () => plan, dessin: dessinJeu, suivant: etapeSuivante, precedent: etapePrecedente, clic: clicJeu, action: actionJeu, lire: lirePv, afficher: () => afficher(),
    images: Object.values(M.SORTS).map(s => s.img).filter(Boolean), note: "Pendant le tour des démons, tes clics sur la carte vont à l'aide, pas au jeu." });
  function repli(cle, titre, ...contenu) {
    const d = el("details", "ba-details"); d.open = !!ouverts[cle]; d.append(el("summary", "", titre), ...contenu);
    d.addEventListener("toggle", () => { ouverts[cle] = d.open; if (cle === "corriger" && !d.open && outil) { outil = ""; afficher(); } garder(); });
    return d;
  }
  function blocFiches() {
    const g = el("div", "ba-fiches");
    M.DEMONS.forEach(k => {
      const f = el("div", "ba-fiche"), res = T[k].res, faible = Object.keys(res).find(e => res[e] < 0), t = el("div", "");
      t.append(el("strong", "", T[k].nom), el("small", "", "Faible : " + ELEMENTS[faible] + " · résiste : " + Object.keys(res).filter(e => res[e] >= 20).map(e => ELEMENTS[e]).join(", ")), el("p", "", DANGERS[k][0]));
      f.append(portrait(k, "ba-grand"), t); g.append(f);
    });
    return repli("fiches", "Les quatre démons", g);
  }
  function blocCorriger() {
    const m = el("div", "ba-modes");
    [["", "Rien"], ...S.e.ordre.filter(k => S.e.u[k].pv > 0).map(k => [k, T[k].nom]), ["case", "Sol, bloc ou vide"]].forEach(([k, t]) => { const b = bouton(t, () => { outil = k; arrivee = null; afficher(); }, "ba-petit" + (outil === k ? " actif" : "")); b.setAttribute("aria-pressed", String(outil === k)); m.append(b); });
    const l = [m, el("p", "ba-note", outil === "case" ? "Chaque clic change la case : sol → bloc → vide → sol. C'est gardé pour les prochains combats." : outil ? "Clique sur la bonne case. Si elle est prise, les deux combattants échangent leur place." : "Choisis un combattant à déplacer (ici ou en cliquant son pion), ou « Sol, bloc ou vide » pour corriger la carte.")];
    if (Object.keys(corrections).length) l.push(bouton("Rétablir la carte d'origine (" + Object.keys(corrections).length + ")", () => { corrections = {}; plan = M.creerPlan(); memoire.clear(); afficher(); }, "ba-petit"));
    return repli("corriger", "Corriger une position ou la carte", ...l);
  }
  function blocAide() {
    const ul = el("ul", "");
    ["Tu es un épouvantail immobile et invulnérable. Tu joues aussi trois gladiateurs et Barnabé. Bats les quatre démons ; si Barnabé meurt, c'est perdu.",
      "Invoque les gladiateurs dans l'ordre indiqué : le dernier invoqué joue en premier.",
      "Tu sers d'appât : l'Ecaflip te donne des PM avec Saut du Félin pour que tu avances au tour suivant. Les démons s'acharnent sur toi (tu es invulnérable) pendant que les gladiateurs frappent.",
      "Un entraînement facultatif est proposé avant le vrai combat : profites-en pour vérifier la carte et l'ordre de jeu.",
      "À ton tour, suis les étapes numérotées, puis clique sur « C'est fait ». Clique sur une case de la carte pour choisir toi-même où finir : le conseil s'adapte.",
      "Au tour des démons, laisse-les jouer, puis clique la case où chacun est maintenant (et coche qui il a touché si tu l'as vu). Recopie ensuite les vrais PV : les dégâts affichés sont des moyennes sans coup critique.",
      "Un pion mal placé ? Utilise « Corriger ». Si l'ordre de jeu diffère, clique sur le portrait de celui qui joue."
    ].forEach(t => ul.append(el("li", "", t)));
    return repli("aide", "Comment ça marche", ul, el("p", "ba-note", "Sources : sorts et caractéristiques de DofusDB ; déroulement d'après le guide de Dofus pour les Noobs (merci à eux) ; carte vérifiée sur une capture de Dofus Unity. Compagnon ne lit rien dans le jeu. Sur 200 combats simulés, suivre le conseil en gagne environ trois sur quatre, moins d'un sur deux si les démons s'acharnent sur Barnabé : garde ton propre jugement."));
  }
  function afficher() {
    const haut = page.scrollTop, tete = el("header", "ba-entete"), t = el("div", "");
    t.append(el("h1", "", "Barnabé dans l'espace"), el("small", "", "Combat contre les quatre démons"));
    tete.append(t, liensQuete(QUETE, "barnabe-dans-l-espace", envoyer), bouton("Recommencer", commencer, "ba-petit", "Nouveau combat"));
    const boite = el("div", "ba-boite"); boite.append(carte());
    page.replaceChildren(tete, blocConsigne(), ...(pont ? [jeu.bloc()] : []), boite, blocDanger(), blocCombattants(), blocCorriger(), blocFiches(), blocAide());
    page.scrollTop = haut; garder(); jeu.maj(); preparer();
  }
  document.addEventListener("keydown", ev => {
    if (ev.key !== "Enter" || ev.ctrlKey || ev.altKey || ev.metaKey || /^(INPUT|SUMMARY|BUTTON|A)$/.test(ev.target.tagName) || S.prep || S.fini) return;
    ev.preventDefault(); if (ennemi(S.e.actif)) demonsFinis(); else if (conseil()) jouer();
  });
  if (pont) pont.addEventListener("message", e => { let m; try { m = JSON.parse(e.data); } catch (_) { return; } 
    if (m.type === "barnabe-etat") appliquerThemePage(m.theme);
    else jeu.recevoir(m);
  });
  afficher();
  envoyer("hud-cacher");                                                     // page rechargée : rien ne doit rester sur le jeu
  envoyer("outil-pret");
})();
