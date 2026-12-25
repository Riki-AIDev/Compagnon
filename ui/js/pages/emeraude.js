/* Fenêtre « Dofus Émeraude » : aide au combat tactique contre le Dark Vlad (quête 1471 « Ultime réminiscence »).
   Le joueur indique où est le Dark Vlad, ce qu'il a lancé et les relances lues dans ses boosts ; la fenêtre conseille le tour. Rien n'est lu dans le jeu. */
(function () {
  "use strict";
  const M = EmeraudeMoteur, QUETE = 1471, CLE = "compagnon-emeraude";
  const pont = window.pontCompagnon || (window.chrome && window.chrome.webview);
  const envoyer = t => { if (pont) pont.postMessage(t); };
  appliquerThemePage(new URLSearchParams(location.search).get("theme") || "ardoise");
  const page = document.getElementById("em-page");
  const NOMS_VLAD = { fd: "Flammes Diagonales", ek: "Épée Kibrûl", vit: "Vitesse (+3 PM)" };

  const SORTS_VLAD = { pm: ["Pression Montante", 11946], fd: ["Flammes Diagonales", 12362], ek: ["Épée Kibrûl", 1523] };
  // vers : case où s'arrête le Dark Vlad ; sort : ce qu'il a lancé (saisi sur le jeu) ; relu : relances recopiées pendant son tour ; rang : geste en cours ; pret : combat commencé sur le jeu
  const neuf = () => ({ e: M.depart(), phase: "vlad", tour: 1, fini: "", vers: null, sort: "", relu: {}, rang: 0, pret: false });
  let S = neuf(), corrections = {}, histoire = [], manuel = null, outil = "jouer", correctionOuverte = false, aideOuverte = true, marquee = false, voirDanger = true;
  try {
    const l = JSON.parse(localStorage.getItem(CLE) || "{}");
    if (l.corrections && typeof l.corrections === "object") corrections = l.corrections;
    if (l.S && l.S.e && Number.isInteger(l.S.e.moi) && Number.isInteger(l.S.e.vlad) && l.S.e.compteurs) S = l.S;
    aideOuverte = l.aide !== false; voirDanger = l.danger !== false;
  } catch (_) { /* première ouverture */ }
  const ORIGINE = M.creerPlan();
  let plan = M.creerPlan(corrections), memoire = { cle: "", r: null };
  const garder = () => { try { localStorage.setItem(CLE, JSON.stringify({ S, corrections, aide: aideOuverte, danger: voirDanger })); } catch (_) { /* rien */ } };
  const photo = () => { histoire.push(JSON.stringify(S)); if (histoire.length > 80) histoire.shift(); };

  /* ── Conseil ── */
  function conseil() {
    if (S.phase !== "moi" || S.fini) return null;
    const cle = JSON.stringify([S.e, corrections]);
    if (memoire.cle !== cle) memoire = { cle, r: M.conseiller(plan, S.e) };
    return memoire.r;
  }
  function coupManuel() {                                  // clic sur une case : le meilleur coup qui finit là
    if (!manuel || S.phase !== "moi") return null;
    let mieux = null;
    for (const coup of M.coups(plan, S.e)) {
      if (coup.moi !== manuel) continue;
      const apres = M.appliquer(S.e, coup), note = (M.menace(plan, apres.vlad, apres.moi, S.e.compteurs, apres.courageux) ? 1000 : 0) - (M.SORTS[coup.sort] && M.SORTS[coup.sort].degats ? 100 : 0) + (coup.clair ? 50 : 0) + (coup.sort === "vivacite" ? 5 : 0) + coup.avant.length + coup.apres.length;
      if (!mieux || note < mieux.note) mieux = { coup, apres, note };
    }
    if (mieux) mieux.menace = M.menace(plan, mieux.apres.vlad, mieux.apres.moi, S.e.compteurs, mieux.apres.courageux);
    return mieux;
  }
  const choix = () => coupManuel() || conseil();
  const cases = n => n + (n > 1 ? " cases" : " case");
  function phrases(r) {
    const c = r.coup, l = [];
    if (c.clair) l.push(["Lance Clairvoyance : toutes tes relances repartent à zéro", "✦"]);
    if (c.sort === "vivacite") {
      l.push(["Lance Vivacité (+3 PM)", "✦"]);
      l.push(c.apres.length ? ["Va sur la case bleue (" + cases(c.apres.length) + ")", "➜"] : ["Ne bouge pas", "•"]);
      return l;
    }
    if (!c.sort) {                                       // sans sort : un seul déplacement
      const n = c.avant.length + c.apres.length;
      l.push(n ? ["Va sur la case bleue (" + cases(n) + "), sans lancer de sort", "➜"] : ["Ne bouge pas : passe ton tour", "•"]);
      return l;
    }
    if (c.avant.length) l.push(["Va sur la case " + (c.apres.length || c.sort === "courage" ? "jaune" : "bleue") + " (" + cases(c.avant.length) + ")", "➜"]);
    if (c.sort === "ardeur" || c.sort === "ferocite") l.push(["Lance " + M.SORTS[c.sort].nom + " sur le Dark Vlad (" + M.DEGATS + ")", "✦"]);
    else if (c.sort === "courage") l.push(["Lance Courage sur le Dark Vlad : vous échangez vos places et tu es protégé un tour", "✦"]);
    else if (c.sort === "vigueur") l.push(["Lance Vigueur d'antan (+1 200 PV)", "✦"]);
    if (c.apres.length) l.push(["Puis va sur la case bleue (" + cases(c.apres.length) + ")", "➜"]);
    if (!l.length) l.push(["Ne bouge pas : passe ton tour", "•"]);
    return l;
  }
  function jouer() {
    const r = choix();
    if (!r || S.phase !== "moi" || S.fini) return;
    photo();
    S.e = r.apres;
    S.phase = "vlad"; S.vers = null; S.sort = ""; S.relu = {}; S.rang = 0; lecture = "";
    if (S.e.pvVlad <= 0) S.fini = "gagne";
    manuel = null; afficher();
  }
  /* cases où il peut s'arrêter → chemin ; au-delà de 3 cases, il a forcément lancé Vitesse */
  const pasDuVlad = () => M.atteignables(plan, S.e.vlad, M.PM_VLAD + (M.pret(S.e.compteurs.vit) ? M.BONUS_PM : 0), S.e.moi);
  const arriveeVlad = () => Number.isInteger(S.vers) ? S.vers : S.e.vlad;
  function relances() {                                      // relances du Dark Vlad au prochain tour du joueur
    const c = { ...M.tourSuivant(S.e).compteurs }, l = pasDuVlad().get(arriveeVlad());
    if (S.sort === "fd" || S.sort === "ek") c[S.sort] = null;     // nouvelle relance : à relire dans ses boosts
    if (l && l.length > M.PM_VLAD) c.vit = null;
    return { ...c, ...(S.relu || {}) };
  }
  /* Le Dark Vlad a joué : sort lancé (« pm » Pression Montante, « fd », « ek » ou « rien ») */
  function vladAJoue(sort) {
    if (S.phase !== "vlad" || S.fini) return;
    photo();
    const touche = (sort === "fd" || sort === "ek") && !S.e.courageux;
    if (S.sort !== sort) S.relu = {};
    S.sort = sort;
    const e = M.tourSuivant(S.e);
    e.compteurs = relances(); e.vlad = arriveeVlad();
    if (touche) e.malus = (e.malus || 0) + 1;
    e.pvMoi = Math.max(0, e.pvMoi - (sort === "pm" ? 300 : 0));
    S.e = e; S.phase = "moi"; S.tour++; S.vers = null; S.sort = ""; S.relu = {}; S.rang = 0; S.pret = true;
    manuel = null; afficher();
  }
  function annuler() { if (!histoire.length) return; S = JSON.parse(histoire.pop()); manuel = null; afficher(); }
  function commencer() { photo(); S = neuf(); marquee = false; manuel = null; outil = "jouer"; afficher(); }

  /* ── Clics sur la carte ── */
  function clic(c) {
    if (outil === "case") {
      if (c === S.e.moi || c === S.e.vlad) return;
      const t = plan.sol[c] ? "X" : plan.bloc[c] ? " " : "#", o = ORIGINE.sol[c] ? "#" : ORIGINE.bloc[c] ? "X" : " ";
      if (t === o) delete corrections[c]; else corrections[c] = t;
      plan = M.creerPlan(corrections); memoire.cle = ""; manuel = null; afficher(); return;
    }
    if (!plan.sol[c]) return;
    if (outil === "moi" || outil === "vlad") {
      const k = outil === "moi" ? "moi" : "vlad", autre = outil === "moi" ? S.e.vlad : S.e.moi;
      if (c === autre) return;
      photo(); S.e[k] = c; S.vers = null; S.rang = 0; manuel = null; afficher(); return;
    }
    if (S.fini) return;
    if (S.phase === "vlad") { if (pasDuVlad().has(c)) { S.vers = c === S.e.vlad ? null : c; afficher(); } return; }
    manuel = manuel === c ? null : c; S.rang = 0;
    if (!coupManuel()) manuel = null;
    afficher();
  }

  /* ── Affichage ── */
  const bouton = (texte, f, classe, titre) => { const b = el("button", classe || "em-bouton", texte); b.type = "button"; if (titre) b.title = titre; b.addEventListener("click", f); return b; };
  const svg = (nom, attrs, texte) => { const n = document.createElementNS("http://www.w3.org/2000/svg", nom); Object.entries(attrs).forEach(([k, v]) => n.setAttribute(k, v)); if (texte !== undefined) n.textContent = texte; return n; };
  const X = c => (M.J(c) - M.I(c)) * 30, Y = c => (M.I(c) + M.J(c)) * 15;
  const losange = (c, k) => { const x = X(c), y = Y(c), r = k || 1; return `${x},${y - 15 * r} ${x + 30 * r},${y} ${x},${y + 15 * r} ${x - 30 * r},${y}`; };
  function bornes() {
    let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
    for (let c = 0; c < plan.sol.length; c++) {
      if (!plan.sol[c] && !plan.bloc[c] && outil !== "case") continue;
      x0 = Math.min(x0, X(c)); x1 = Math.max(x1, X(c)); y0 = Math.min(y0, Y(c)); y1 = Math.max(y1, Y(c));
    }
    return [x0 - 34, y0 - 40, x1 - x0 + 68, y1 - y0 + 60];
  }
  function pion(s, c, classe, lettre) {
    const x = X(c), y = Y(c);
    s.append(svg("ellipse", { cx: x, cy: y, rx: 20, ry: 10, class: "em-ombre" }), svg("circle", { cx: x, cy: y - 14, r: 13, class: "em-pion " + classe }), svg("text", { x, y: y - 9, class: "em-lettre" }, lettre));
  }
  function carte() {
    const pas = S.phase === "vlad" && !S.fini && outil === "jouer" ? pasDuVlad() : null;
    const s = svg("svg", { viewBox: bornes().join(" "), class: "em-carte em-outil-" + outil, role: "img", "aria-label": "Carte du combat" });
    const r = choix(), danger = voirDanger && S.phase === "moi" && !S.fini ? M.casesDangereuses(plan, r && r.coup.sort === "courage" ? r.apres.vlad : S.e.vlad, S.e.compteurs) : new Set();
    for (let c = 0; c < plan.sol.length; c++) {
      if (!plan.sol[c] || plan.bloc[c]) {
        if (outil !== "case") continue;
        if (!ORIGINE.sol[c] && !ORIGINE.bloc[c] && !corrections[c] && !voisinDuPlateau(c)) continue;
      }
      const p = svg("polygon", { points: losange(c, .96), class: "em-case" + ((M.I(c) + M.J(c)) % 2 ? " em-fonce" : "") + (plan.sol[c] ? "" : plan.bloc[c] ? " em-bloc" : " em-trou") + (danger.has(c) ? " em-danger" : "") + (!pas ? "" : !pas.has(c) ? " em-hors" : pas.get(c).length > M.PM_VLAD ? " em-vite" : " em-pas") });
      p.addEventListener("click", () => clic(c));
      s.appendChild(p);
    }
    for (let c = 0; c < plan.bloc.length; c++) if (plan.bloc[c]) {          // blocs en relief
      const x = X(c), y = Y(c), g = svg("g", { class: "em-cube" });
      g.append(svg("polygon", { points: `${x - 29},${y} ${x},${y + 14} ${x},${y - 4} ${x - 29},${y - 18}`, class: "em-cube-g" }), svg("polygon", { points: `${x + 29},${y} ${x},${y + 14} ${x},${y - 4} ${x + 29},${y - 18}`, class: "em-cube-d" }), svg("polygon", { points: `${x},${y - 33} ${x + 29},${y - 18} ${x},${y - 4} ${x - 29},${y - 18}`, class: "em-cube-h" }));
      g.addEventListener("click", () => clic(c));
      s.appendChild(g);
    }
    if (r && S.phase === "moi" && !S.fini) {
      const c = r.coup, pts = [S.e.moi].concat(c.avant);
      if (c.sort === "courage") {
        if (pts.length > 1) s.append(svg("polyline", { points: pts.map(k => X(k) + "," + Y(k)).join(" "), class: "em-chemin" }));
        s.append(svg("line", { x1: X(c.lance), y1: Y(c.lance), x2: X(S.e.vlad), y2: Y(S.e.vlad), class: "em-echange" }));
        if (c.apres.length) s.append(svg("polyline", { points: [S.e.vlad].concat(c.apres).map(k => X(k) + "," + Y(k)).join(" "), class: "em-chemin" }));
      } else {
        const tout = pts.concat(c.apres);
        if (tout.length > 1) s.append(svg("polyline", { points: tout.map(k => X(k) + "," + Y(k)).join(" "), class: "em-chemin" }));
      }
      if (c.sort && c.sort !== "vivacite" && c.lance !== undefined && c.lance !== c.moi) s.append(svg("polygon", { points: losange(c.lance, .7), class: "em-lance" }));
      if (c.sort === "ardeur" || c.sort === "ferocite") s.append(svg("line", { x1: X(c.lance), y1: Y(c.lance) - 14, x2: X(S.e.vlad), y2: Y(S.e.vlad) - 14, class: "em-tir" }));
      if (c.moi !== S.e.moi || c.sort === "courage") s.append(svg("polygon", { points: losange(c.moi, .72), class: "em-cible" }));
    }
    if (pas && arriveeVlad() !== S.e.vlad) s.append(svg("polyline", { points: [S.e.vlad].concat(pas.get(S.vers) || []).map(k => X(k) + "," + Y(k)).join(" "), class: "em-chemin em-chemin-vlad" }));
    pion(s, pas ? arriveeVlad() : S.e.vlad, "em-vlad", "V");
    pion(s, S.e.moi, "em-moi" + (S.e.courageux ? " em-protege" : ""), "R");
    return s;
  }
  /* ── Aide posée sur le jeu ── */
  function gestes(r) {
    if (!r) return [];
    const c = r.coup, l = [], sort = (k, cible, sur) => ({ c: cible, img: M.SORTS[k].img, nom: M.SORTS[k].nom, sur, fois: 1 });
    if (c.clair) l.push({ sort: sort("clairvoyance", S.e.moi, "") });
    if (c.sort === "vivacite" || !c.sort) {                                  // Vivacité d'abord, puis un seul trajet
      if (c.sort) l.push({ sort: sort("vivacite", S.e.moi, "") });
      const tout = c.avant.concat(c.apres);
      if (tout.length) l.push({ de: S.e.moi, va: { c: c.moi, chemin: tout } });
      return l;
    }
    const la = c.avant.length ? c.avant[c.avant.length - 1] : S.e.moi, g = c.avant.length ? { de: S.e.moi, va: { c: la, chemin: c.avant } } : {};
    g.sort = c.sort === "vigueur" ? sort("vigueur", la, "") : sort(c.sort, S.e.vlad, "Dark Vlad");
    l.push(g);
    if (c.apres.length) l.push({ de: c.sort === "courage" ? S.e.vlad : la, va: { c: c.moi, chemin: c.apres } });
    return l;
  }
  const attend = () => S.tour === 1 && S.phase === "vlad" && !S.pret;        // placement : les clics restent au jeu
  /* PV lus sous la souris, à la demande : avant de jouer, sinon les dégâts du tour seraient retirés deux fois */
  let lecture = "";
  function lirePv(m, souris) {
    if (S.phase !== "moi" || S.fini) return;
    if (S.rang > 0) { lecture = "Lis les PV avant de commencer ton tour."; afficher(); return; }
    const r = m.erreur ? { erreur: m.erreur } : LecturePv.voter(m.lectures, [["vlad", "Vlad", M.PV_VLAD], ["moi", "Prysmaradoth", M.PV_MOI]], jeu.sous(souris, [["vlad", S.e.vlad], ["moi", S.e.moi]]));
    if (r.erreur || r.pv < 1) lecture = String(r.erreur || "PV non lus : réessaie.").replace("Prysmaradoth", "Toi");
    else { const cle = r.cle === "vlad" ? "pvVlad" : "pvMoi"; if (S.e[cle] !== r.pv) { photo(); S.e[cle] = r.pv; } lecture = (r.cle === "vlad" ? "Dark Vlad" : "Toi") + " : " + r.pv.toLocaleString("fr-FR") + " PV, noté"; }
    afficher();
  }
  function dessinJeu(D, touche, retour, lire) {
    if (S.fini) return { titre: "Le Dark Vlad est vaincu !", touches: retour + " : revenir en arrière" };
    if (attend()) { D.nom(S.e.vlad, "Dark Vlad", "h-rouge"); D.nom(S.e.moi, "Toi"); return { titre: "Avant le combat", suite: "Les noms doivent tomber sur les bons pions. Sinon, corrige dans la fenêtre Émeraude.", touches: touche + " quand le combat commence" }; }
    if (S.phase === "vlad") {
      const pas = pasDuVlad(), ici = arriveeVlad(), c = relances();
      pas.forEach((l, k) => { if (k !== ici) D.cliquable(k, .92, "h-pas" + (l.length > M.PM_VLAD ? " h-vite" : "")); });
      D.chemin([S.e.vlad].concat(pas.get(ici) || []));
      D.poly(ici, .92, "h-ici"); D.texte(D.x(ici), D.y(ici) + 5, "Dark Vlad", "h-nom"); D.nom(S.e.moi, "Toi");
      Object.entries(SORTS_VLAD).forEach(([k, [nom, img]], n) => D.bouton(262 + n * 200, 62, 192, nom, "sort:" + k, S.sort === k, img));
      [["vit", "Vitesse"], ["fd", "Relance"], ["ek", "Relance"]].forEach(([k, nom], n) => { const x = 262 + n * 200; D.texte(x + 62, 114, nom + " : " + (c[k] === null ? "?" : c[k]), "h-nom"); D.bouton(x + 126, 96, 30, "−", "moins:" + k); D.bouton(x + 160, 96, 30, "+", "plus:" + k); });
      return { saisie: true, ennemi: true, titre: "Tour " + S.tour, gros: [["Dark Vlad"]], suite: "Clique sa case d'arrivée, puis son sort.", alerte: S.sort ? SORTS_VLAD[S.sort][0] : "", touches: touche + " : tour fini · " + retour + " : retour" };
    }
    const r = choix(), l = gestes(r), rang = Math.min(S.rang || 0, Math.max(0, l.length - 1)), g = l[rang];
    if (g) { D.apres(l[rang + 1]); D.geste(g); }
    const pv = "Dark Vlad " + S.e.pvVlad.toLocaleString("fr-FR") + " PV · toi " + S.e.pvMoi.toLocaleString("fr-FR") + " PV";
    return { lire: true, note: (lecture || pv) + (rang ? "" : " · " + lire + " sur un personnage : lire ses PV"), titre: "À toi", compte: l.length > 1 ? (rang + 1) + "/" + l.length : "", gros: g ? jeu.lignesGeste(g) : [["Passe ton tour"]], suite: l[rang + 1] ? "Ensuite : " + jeu.resume(l[rang + 1]) : "", alerte: r && r.menace ? "Il pourra te toucher : " + NOMS_VLAD[r.menace] : "", touches: touche + (rang < l.length - 1 ? " : suite" : " : tour fini") + " · " + retour + " : retour" };
  }
  function suiteJeu() {
    if (S.fini) return;
    if (attend()) { photo(); S.pret = true; afficher(); return; }
    if (S.phase === "vlad") { vladAJoue(S.sort || "rien"); return; }
    if ((S.rang || 0) < gestes(choix()).length - 1) { S.rang = (S.rang || 0) + 1; afficher(); } else jouer();
  }
  function retourJeu() {
    if (S.phase === "moi" && !S.fini && S.rang > 0) S.rang--;
    else if (S.phase === "vlad" && (S.sort || Number.isInteger(S.vers))) { S.sort = ""; S.vers = null; S.relu = {}; } else { annuler(); return; }
    afficher();
  }
  function actionJeu(a, k) {
    if (S.phase !== "vlad" || S.fini || attend()) return;
    if (a === "sort" && SORTS_VLAD[k]) { S.sort = S.sort === k ? "" : k; S.relu = {}; }
    else if ((a === "moins" || a === "plus") && NOMS_VLAD[k]) { const v = relances()[k]; S.relu = { ...S.relu, [k]: Math.max(0, Math.min(30, (v || 0) + (a === "plus" ? 1 : -1))) }; } else return;
    afficher();
  }
  const jeu = aideSurJeu({ M, qui: "emeraude", du: -16, dv: -10, envoyer, plan: () => plan, dessin: dessinJeu, suivant: suiteJeu, precedent: retourJeu, action: actionJeu, lire: lirePv, afficher: () => afficher(),
    clic: c => { if (S.phase === "vlad" && !S.fini && !attend() && pasDuVlad().has(c)) { S.vers = c === S.e.vlad ? null : c; afficher(); } },
    images: Object.values(M.SORTS).map(s => s.img).concat(Object.values(SORTS_VLAD).map(s => s[1])), note: "Pendant le tour du Dark Vlad, tes clics sur la carte vont à l'aide, pas au jeu." });
  function voisinDuPlateau(c) {
    const i = M.I(c), j = M.J(c);
    return [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([a, b]) => M.existe(i + a, j + b) && (plan.sol[M.C(i + a, j + b)] || plan.bloc[M.C(i + a, j + b)]));
  }
  function compteur(nom, k) {
    const s = el("span", "em-compteur"), v = S.e.compteurs[k];
    const regler = n => { photo(); const x = S.e.compteurs[k]; S.e.compteurs[k] = n === "?" ? null : Math.max(0, Math.min(30, (x === null ? 1 : x) + n)); manuel = null; afficher(); };
    const moins = bouton("−", () => regler(-1), "em-petit"), plus = bouton("+", () => regler(1), "em-petit"), inconnu = bouton("?", () => regler("?"), "em-petit" + (v === null ? " actif" : ""), "Je ne sais pas");
    moins.setAttribute("aria-label", nom + " : un tour de moins"); plus.setAttribute("aria-label", nom + " : un tour de plus");
    s.append(el("span", "em-c-nom", nom), moins, el("b", M.pret(v) ? "em-alerte-txt" : "", v === null ? "?" : String(v)), plus, inconnu);
    return s;
  }
  function blocVlad() {
    const z = el("section", "em-boosts");
    z.appendChild(el("small", "em-sur", "Relances du Dark Vlad (lues dans ses boosts : « dans x tours »)"));
    const l = el("div", "em-compteurs");
    ["fd", "ek", "vit"].forEach(k => l.appendChild(compteur(NOMS_VLAD[k], k)));
    z.appendChild(l);
    return z;
  }
  function blocConsigne() {
    const z = el("section", "em-consigne");
    if (S.fini === "gagne") {
      z.classList.add("em-gagne");
      z.append(el("h2", "", "Le Dark Vlad est vaincu !"), el("p", "", "Parle ensuite à Goultard et à Mériana, puis prends le Dofus Émeraude."));
      const a = el("div", "em-actions"), b = bouton(marquee ? "Quête cochée ✓" : "Cocher la quête", () => { envoyer("solution-valider:" + QUETE + ":1"); marquee = true; afficher(); }, "em-bouton em-principal");
      b.disabled = marquee;
      a.append(b, bouton("Annuler", annuler), bouton("Nouveau combat", commencer));
      z.appendChild(a); return z;
    }
    if (S.phase === "vlad") {
      z.append(el("h2", "", S.tour === 1 ? "Le Dark Vlad joue en premier" : "Au tour du Dark Vlad"),
        el("p", "", "Clique sur la case où il s'arrête, parmi les cases claires (orange : seulement avec Vitesse), puis indique ce qu'il a lancé."));
      const a = el("div", "em-sorts-vlad");
      [["pm", "Pression Montante", "1"], ["fd", "Flammes Diagonales", "2"], ["ek", "Épée Kibrûl", "3"], ["rien", "Rien", "4"]].forEach(([k, t, touche]) => a.appendChild(bouton(t, () => vladAJoue(k), "em-bouton em-v-" + k, "Touche " + touche)));
      z.appendChild(a);
      const u = bouton("Annuler", annuler, "em-petit"); u.disabled = !histoire.length;
      const w = el("div", "em-actions"); w.appendChild(u); z.appendChild(w);
      return z;
    }
    const r = choix(), m = !!coupManuel();
    if (!r) {
      z.classList.add("em-perdu");
      z.append(el("h2", "", "Aucun coup possible"), el("p", "", "Vérifie la position des deux combattants et la carte (« Corriger »)."));
    } else {
      z.appendChild(el("small", "em-sur", m ? "Ton choix" : "À faire ce tour"));
      const ol = el("ol", "em-etapes");
      phrases(r).forEach(([t, f]) => { const li = el("li", ""); li.append(el("span", "em-fleche", f), el("strong", "", t)); ol.appendChild(li); });
      z.appendChild(ol);
      const inconnus = ["fd", "ek", "vit"].filter(k => S.e.compteurs[k] === null).map(k => NOMS_VLAD[k]);
      if (r.menace) z.appendChild(el("p", "em-alerte", "Attention : il pourra quand même te toucher avec " + NOMS_VLAD[r.menace] + ". Aucune case sûre n'est à ta portée."));
      else if (r.apres.courageux) z.appendChild(el("p", "em-suite", "Protégé par Courage : ses Flammes Diagonales et son Épée Kibrûl ne te toucheront pas ce tour-ci."));
      else z.appendChild(el("p", "em-suite", "Ensuite, il ne pourra te toucher ni avec Flammes Diagonales ni avec Épée Kibrûl, même en avançant au plus près."));
      if (inconnus.length) z.appendChild(el("p", "em-note", "Relance inconnue (" + inconnus.join(", ") + ") : Compagnon suppose que le sort est prêt."));
    }
    const a = el("div", "em-actions");
    if (r) a.appendChild(bouton("C'est fait", jouer, "em-bouton em-principal", "Entrée"));
    if (m) a.appendChild(bouton("Revenir au conseil", () => { manuel = null; afficher(); }));
    const u = bouton("Annuler", annuler); u.disabled = !histoire.length; a.appendChild(u);
    z.appendChild(a);
    return z;
  }
  function blocEtat() {
    const z = el("div", "em-etat"), x = (nom, v, classe) => { const s = el("span", classe || ""); s.append(nom + " ", el("b", "", v)); z.appendChild(s); };
    x("Tour", String(S.tour)); x("Dark Vlad", S.e.pvVlad + " PV"); x("Toi", S.e.pvMoi + " PV");
    if (S.e.malus) x("Rés. Feu", "−" + 50 * S.e.malus + " %", "em-mauvais");
    const r = el("div", "em-relances");
    M.ORDRE.concat("clairvoyance").forEach(k => {
      const n = k === "clairvoyance" ? (S.e.clairvoyance ? -1 : 0) : S.e.relances[k];
      const s = el("span", "em-relance" + (n === 0 ? " pret" : ""));
      s.append(el("small", "", M.SORTS[k].nom), el("b", "", n === -1 ? "utilisé" : n ? "dans " + n : "prêt"));
      r.appendChild(s);
    });
    const tout = el("div", "em-etat-tout"); tout.append(z, r);
    return tout;
  }
  function blocCorriger() {
    const d = el("details", "em-details"); d.open = correctionOuverte;
    d.addEventListener("toggle", () => { if (d.open === correctionOuverte) return; correctionOuverte = d.open; if (!d.open) outil = "jouer"; afficher(); });
    d.appendChild(el("summary", "", "Corriger"));
    const modes = el("div", "em-modes");
    [["jouer", "Jouer"], ["moi", "Placer le Reflet"], ["vlad", "Placer le Dark Vlad"], ["case", "Sol, bloc ou vide"]].forEach(([k, t]) => { const b = bouton(t, () => { outil = k; manuel = null; afficher(); }, "em-petit" + (outil === k ? " actif" : "")); b.setAttribute("aria-pressed", String(outil === k)); modes.appendChild(b); });
    const aide = { jouer: "Clique sur une case pour choisir toi-même où finir ton tour.", moi: "Clique sur la case où se trouve ton Reflet.", vlad: "Clique sur la case où se trouve le Dark Vlad.", "case": "Chaque clic change la case : sol → bloc → vide → sol. C'est gardé pour les prochains combats." };
    const regl = el("div", "em-reglages");
    const nombre = (nom, lire, ecrire, pas, max) => {
      const s = el("span", ""), v = n => { photo(); ecrire(Math.min(max, Math.max(0, lire() + n))); manuel = null; afficher(); };
      const moins = bouton("−", () => v(-pas), "em-petit"), plus = bouton("+", () => v(pas), "em-petit");
      moins.setAttribute("aria-label", nom + " : moins"); plus.setAttribute("aria-label", nom + " : plus");
      s.append(nom + " ", moins, el("b", "", String(lire())), plus); regl.appendChild(s);
    };
    nombre("PV du Dark Vlad", () => S.e.pvVlad, n => { S.e.pvVlad = n; }, 100, M.PV_VLAD * 2);
    nombre("Tes PV", () => S.e.pvMoi, n => { S.e.pvMoi = n; }, 100, M.PV_MOI);
    nombre("Malus Feu (×50 %)", () => S.e.malus || 0, n => { S.e.malus = n; }, 1, 10);
    M.ORDRE.forEach(k => nombre(M.SORTS[k].nom + " dans", () => S.e.relances[k], n => { S.e.relances[k] = n; }, 1, M.RELANCE));
    const lib = el("label", "em-case-a-cocher"), cb = document.createElement("input");
    cb.type = "checkbox"; cb.checked = S.e.clairvoyance; cb.addEventListener("change", () => { photo(); S.e.clairvoyance = cb.checked; afficher(); });
    lib.append(cb, " Clairvoyance déjà utilisée");
    const dg = el("label", "em-case-a-cocher"), cd = document.createElement("input");
    cd.type = "checkbox"; cd.checked = voirDanger; cd.addEventListener("change", () => { voirDanger = cd.checked; afficher(); });
    dg.append(cd, " Montrer en rouge les cases où il peut te toucher");
    const fin = el("div", "em-actions");
    fin.append(bouton("Le combat est gagné", () => { photo(); S.fini = "gagne"; afficher(); }, "em-petit"));
    if (Object.keys(corrections).length) fin.appendChild(bouton("Rétablir la carte d'origine (" + Object.keys(corrections).length + ")", () => { corrections = {}; plan = M.creerPlan(); memoire.cle = ""; afficher(); }, "em-petit"));
    d.append(modes, el("p", "em-note", aide[outil]), regl, lib, dg, fin);
    return d;
  }
  function blocAide() {
    const d = el("details", "em-details"); d.open = aideOuverte;
    d.addEventListener("toggle", () => { aideOuverte = d.open; garder(); });
    d.appendChild(el("summary", "", "Comment ça marche"));
    const ul = el("ul", "");
    ["Tu joues seul, transformé en Reflet de Prysmaradoth (10 000 PV, 4 PA, 4 PM) ; le Dark Vlad (15 000 PV, 3 PM) joue en premier.",
      "À éviter : ses Flammes Diagonales (en diagonale, à 2 cases ou plus, avec ligne de vue) et son Épée Kibrûl (à 2 cases au plus). Elles volent beaucoup de PV et retirent 50 % de résistance Feu jusqu'à la fin du combat. Pression Montante (300 dommages Feu, à toute distance) ne s'évite pas.",
      "Reste en ligne avec lui, loin, ou derrière un bloc. Au bord de la carte, Courage échange vos places et te protège un tour. Vivacité donne 3 PM. Clairvoyance (une seule fois) remet toutes tes relances à zéro.",
      "À chaque tour : clique la case où s'arrête le Dark Vlad, dis ce qu'il a lancé, recopie les relances de ses boosts, joue le coup conseillé puis clique sur « C'est fait ».",
      "La carte vient d'une capture d'une vidéo du combat ; un bout était caché. Si une case ne correspond pas, corrige-la. Compagnon ne lit rien dans le jeu.",
    ].forEach(t => ul.appendChild(el("li", "", t)));
    d.appendChild(ul);
    d.appendChild(el("p", "em-note", "Sources : sorts et caractéristiques de DofusDB ; conseils inspirés des guides de Gamosaurus et d'un guide de joueur ; carte relevée sur la vidéo de Persodax « Tuto Dark Vlad : Combat final EMERAUDE »."));
    return d;
  }
  function afficher() {
    const haut = page.scrollTop;
    const tete = el("header", "em-tete"), t = el("div", "");
    t.append(el("h1", "", "Dofus Émeraude"), el("small", "", "Combat contre le Dark Vlad (Ultime réminiscence)"));
    tete.append(t, bouton("Nouveau combat", commencer, "em-petit"));
    const boite = el("div", "em-boite"); boite.appendChild(carte());
    page.replaceChildren(tete, blocConsigne(), ...(pont ? [jeu.bloc()] : []), blocVlad(), blocEtat(), boite, blocCorriger(), blocAide());
    page.scrollTop = haut;
    garder(); jeu.maj();
  }
  document.addEventListener("keydown", ev => {
    if (ev.ctrlKey || ev.altKey || ev.metaKey || /^(INPUT|SUMMARY)$/.test(ev.target.tagName)) return;
    const v = { 1: "pm", 2: "fd", 3: "ek", 4: "rien" }[ev.key];
    if (v && S.phase === "vlad") vladAJoue(v);
    else if (ev.key === "Enter" && ev.target.tagName !== "BUTTON" && S.phase === "moi") jouer();
    else return;
    ev.preventDefault();
  });
  if (pont) pont.addEventListener("message", e => {
    let m; try { m = JSON.parse(e.data); } catch (_) { return; }
    if (m.type === "emeraude-etat") appliquerThemePage(m.theme); else jeu.recevoir(m);
  });
  afficher();
  envoyer("hud-cacher");                                                     // page rechargée : rien ne doit rester sur le jeu
  envoyer("outil-pret");
})();
