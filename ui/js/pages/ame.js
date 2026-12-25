/* Fenêtre « Une âme en peine » : aide au combat tactique contre le Minogolem séculaire.
   Le joueur indique les golems annoncés dans le jeu, la fenêtre calcule le coup à jouer. Rien n'est lu dans le jeu.
   L'aide peut aussi être posée sur le jeu (combat-jeu.js) : gestes un par un, golems annoncés saisis dans le panneau. */
(function () {
  "use strict";
  const M = AmeMoteur, QUETE = 1528, CLE = "compagnon-ame";
  const pont = window.pontCompagnon || (window.chrome && window.chrome.webview);
  const envoyer = t => { if (pont) pont.postMessage(t); };
  appliquerThemePage(new URLSearchParams(location.search).get("theme") || "ardoise");
  const page = document.getElementById("am-page");
  const GOLEMS = { O: ["Or", "d'Or"], S: ["Sel", "de Sel"], G: ["Sang", "de Sang"], C: ["Séculaire", "séculaire"] };
  const SENS = { [M.DIRS[0]]: ["↖", "en haut à gauche"], [M.DIRS[1]]: ["↗", "en haut à droite"], [M.DIRS[2]]: ["↙", "en bas à gauche"], [M.DIRS[3]]: ["↘", "en bas à droite"] };
  const COIN = { hg: "en haut à gauche", hd: "en haut à droite", bg: "en bas à gauche", bd: "en bas à droite" };

  const neuf = entrainement => ({ e: M.depart(), tour: 1, passes: "", golems: "", fini: "", rang: 0, pret: false, entrainement: !!entrainement });
  /* cale : décalage du plan sur la carte du jeu, trouvé d'un clic sur la momie ; outilJeu : correction demandée depuis le jeu */
  let cale = { du: 0, dv: 2 }, outilJeu = "", malCale = false;
  let S = neuf(false), corrections = [], libre = false, histoire = [], manuel = null, outil = "jouer", correctionOuverte = false, aideOuverte = true, marquee = false;
  try {
    const l = JSON.parse(localStorage.getItem(CLE) || "{}");
    if (Array.isArray(l.corrections)) corrections = l.corrections.filter(Number.isInteger);
    if (l.S && l.S.e && Number.isInteger(l.S.e.p) && l.S.e.coins) S = l.S;
    if (l.cale && Number.isInteger(l.cale.du) && Number.isInteger(l.cale.dv) && (l.cale.du + l.cale.dv) % 2 === 0) cale = l.cale;
    libre = !!l.libre; aideOuverte = l.aide !== false;
  } catch (_) { /* première ouverture */ }
  let plan = M.creerPlan(corrections), memoire = { cle: "", r: null };
  const garder = () => { try { localStorage.setItem(CLE, JSON.stringify({ S, corrections, libre, cale, aide: aideOuverte })); } catch (_) { /* rien */ } };
  const photo = () => { histoire.push(JSON.stringify(S)); if (histoire.length > 80) histoire.shift(); };

  /* ── Golems annoncés ── */
  const annonces = () => (Math.floor((S.tour - 1) / 4) + 2) * 4 - (S.tour - 1);       // le jeu annonce la série en cours et la suivante
  function debutSerie() { const t = S.passes + S.golems; return t.slice(t.length - t.length % 4); }
  const possible = g => S.golems.length < annonces() && (libre || M.SERIES.some(s => s.startsWith(debutSerie() + g)));
  function ajouter(g) {
    if (S.fini || !possible(g)) return;
    photo();
    const d = debutSerie(), s = libre ? d + g : M.completerSerie(d + g);
    S.golems += s.slice(d.length);
    S.rang = 0; manuel = null; afficher();
  }
  function effacer() {
    if (!S.golems) return;
    photo();
    const pos = (S.passes + S.golems).length % 4;
    S.golems = S.golems.slice(0, Math.max(0, S.golems.length - (!libre && pos === 0 ? 3 : 1)));   // les golems complétés tout seuls partent avec le deuxième
    S.rang = 0; manuel = null; afficher();
  }
  function tirer() { while (S.golems.length < annonces()) S.golems += M.SERIES[Math.floor(Math.random() * M.SERIES.length)]; }

  /* ── Conseil ── */
  function conseil() {
    if (!S.golems || S.fini) return null;
    const cle = JSON.stringify([S.e, S.golems, corrections]);
    if (memoire.cle !== cle) memoire = { cle, r: M.conseiller(plan, S.e, S.golems) };
    return memoire.r;
  }
  function coupManuel() {                                  // clic sur une case ou un mur : le coup le plus simple qui y correspond
    if (!manuel) return null;
    return M.coups(plan, S.e).filter(c => (manuel.p === undefined || c.p === manuel.p) && c.etapes.some(x => x.t === "pousse" && x.c === manuel.mur) === (manuel.mur !== undefined))
      .sort((a, b) => a.cout - b.cout || b.pv - a.pv)[0] || null;
  }
  const coupVoulu = () => { const m = coupManuel(); if (m) return m; const c = conseil(); return c && c.tours.length ? c.tours[0].coup : null; };
  function phrases(coup) {
    const l = [];
    let p = S.e.p, pas = [];
    const vider = () => { if (pas.length) l.push(pas.length === 1 ? ["Avance d'une case " + pas[0][1], pas[0][0]] : ["Avance de 2 cases : " + pas.map(x => x[1]).join(", puis "), pas.map(x => x[0]).join(" ")]); pas = []; };
    coup.etapes.forEach(x => {
      if (x.t === "va") { pas.push(SENS[x.c - p]); p = x.c; return; }
      vider();
      if (x.t === "placidite") l.push(["Lance Placidité " + (x.n > 1 ? x.n + " fois" : "1 fois") + " (−" + x.n + " PV)", "✦"]);
      else if (x.t === "rapide") l.push(["Lance Déplacement rapide", "✦"]);
      else l.push(["Lance Décalage sur le mur " + SENS[x.c - p][1], "✦"]);
    });
    vider();
    return l.length ? l : [["Passe ton tour sans bouger", "•"]];
  }
  function jouer() {
    const coup = coupVoulu();
    if (!coup || !S.golems || S.fini) return;
    photo();
    const n = M.finirTour(plan, S.e.coins, S.golems[0], coup);
    delete n.mur; S.rang = 0;
    S.e = n;
    if (n.p === M.SORTIE) S.fini = "gagne";
    else if (n.pv <= 0) S.fini = "perdu";
    else { S.passes += S.golems[0]; S.golems = S.golems.slice(1); S.tour++; if (S.entrainement) tirer(); }
    manuel = null; afficher();
  }
  function annuler() { if (!histoire.length) return; S = JSON.parse(histoire.pop()); manuel = null; afficher(); }
  function commencer(entrainement) { photo(); S = neuf(entrainement); marquee = false; manuel = null; outil = "jouer"; if (entrainement) tirer(); afficher(); }

  /* ── Clics sur la carte ── */
  function clic(c) {
    if (outil === "jouer") {
      if (S.fini || !S.golems) return;
      const m = Object.assign({}, manuel);
      if (M.aMur(S.e.murs, c)) { m.mur = m.mur === c ? undefined : c; delete m.p; } else m.p = c;
      manuel = m;
      if (!coupManuel()) { manuel = M.aMur(S.e.murs, c) ? null : { p: c }; if (!coupManuel()) manuel = null; }
      afficher(); return;
    }
    if (outil === "trou") {
      if (c === M.DEPART || c === M.SORTIE || c === S.e.p) return;
      corrections = corrections.includes(c) ? corrections.filter(x => x !== c) : corrections.concat(c);
      plan = M.creerPlan(corrections); memoire.cle = "";
    } else {
      if (!plan.sol[c]) return;
      if (outil === "moi") { if (M.aMur(S.e.murs, c)) return; photo(); S.e.p = c; S.fini = c === M.SORTIE ? "gagne" : ""; }
      else { if (c === S.e.p) return; photo(); S.e.murs = M.aMur(S.e.murs, c) ? M.sansMur(S.e.murs, c) : M.avecMur(S.e.murs, c); }
    }
    manuel = null; afficher();
  }

  /* ── Aide posée sur le jeu ── */
  const GRILLE = { NI: M.L, NJ: M.H, I: c => (Math.floor(c / M.L) - c % M.L) / 2, J: c => (Math.floor(c / M.L) + c % M.L) / 2, C: (i, j) => (i + j) * M.L + j - i, existe: (i, j) => i + j >= 0 && i + j < M.H && j - i >= 0 && j - i < M.L };
  const ICONES = { placidite: 15541, rapide: 2894, pousse: 12864 };
  function gestes(coup) {
    const l = []; let p = S.e.p, g = null;
    const sort = s => { if (g && !g.sort) g.sort = s; else l.push(g = { sort: s }); };
    coup.etapes.forEach(x => {
      if (x.t === "va") { if (!g || g.sort) l.push(g = { de: p, va: { c: x.c, chemin: [] } }); g.va.chemin.push(x.c); g.va.c = p = x.c; }
      else if (x.t === "placidite") sort({ c: p, img: ICONES.placidite, nom: "Placidité", sur: "", fois: x.n });
      else if (x.t === "rapide") sort({ c: p, img: ICONES.rapide, nom: "Déplacement rapide", sur: "", fois: 1 });
      else sort({ c: x.c, img: ICONES.pousse, nom: "Décalage", sur: "mur " + SENS[x.c - p][1], fois: 1 });
    });
    return l;
  }
  function dessinJeu(D, touche, retour) {
    if (S.fini) return { titre: S.fini === "gagne" ? "Case verte atteinte !" : "Plus de PV", touches: retour + " : revenir en arrière" };
    if (!S.pret) {
      for (let c = 0; c < plan.sol.length; c++) if (plan.sol[c]) D.poly(c, .9, "h-grille");
      D.poly(M.SORTIE, .9, "h-place"); D.nom(M.SORTIE, "Case verte"); D.poly(S.e.p, .9, "h-va"); D.nom(S.e.p, "Toi");
      for (let n = 0; n < 560; n++) D.brute(n, "h-libre");
      return { saisie: true, titre: "Avant le combat", gros: [["Clique sur ta momie"]], suite: "La grille se pose dessus : les cases tracées doivent suivre le sol du jeu.", alerte: malCale ? "Trop loin du départ : clique bien la case sous ta momie." : "", touches: touche + " : c'est aligné, on commence" };
    }
    if (outilJeu) {
      for (let c = 0; c < plan.sol.length; c++) if (plan.sol[c]) D.cliquable(c, .9, M.aMur(S.e.murs, c) ? "h-mur" : c === S.e.p ? "h-ici" : "h-pas");
      return { saisie: true, titre: "Corriger", gros: [[outilJeu === "moi" ? "Où est ta momie ?" : "Ajoute ou retire un mur"]], suite: "Clique la case. Les murs connus sont en marron.", boutons: [["outil:non", "Annuler"]], touches: touche + " : ne rien changer" };
    }
    const max = annonces(), manque = !S.entrainement && S.golems.length < max, nb = S.golems.length + 1, boutons = [], coup = coupVoulu();
    const file = Array.from({ length: max }, (_, k) => [S.golems[k] ? GOLEMS[S.golems[k]][0] : "?", (S.golems[k] ? "g-" + S.golems[k] : "") + (k ? "" : " premier") + (k && (S.tour - 1 + k) % 4 === 0 ? " coupe" : "")]);
    if (manque) ["O", "S", "G"].forEach(g => boutons.push(["golem:" + g, GOLEMS[g][0], "g-" + g, !possible(g)]));
    if (!S.entrainement && S.golems) boutons.push(["effacer:un", "⌫ Golem", "petit"]);
    boutons.push(["outil:moi", "Ma case", "petit"], ["outil:mur", "Un mur", "petit"], ["outil:caler", "Recaler", "petit"]);
    const commun = { survol: true, titre: "Tour " + S.tour + " · " + S.e.pv + " PV", file, boutons, note: manque ? "Golem dans " + nb + (nb > 1 ? " tours ?" : " tour ?") : "" };
    if (!S.golems) return { ...commun, gros: [["Quels golems ?"]], suite: "Survole les états du Minogolem séculaire, puis clique ici les golems annoncés.", touches: retour + " : retour" };
    if (!coup) return { ...commun, gros: [["Aucune issue"]], alerte: "Tu es enfermé : lance Ragequit et recommence.", touches: retour + " : retour" };
    const l = gestes(coup), rang = Math.min(S.rang || 0, Math.max(0, l.length - 1)), g = l[rang], f = M.finirTour(plan, S.e.coins, S.golems[0], coup).mur, c = conseil();
    if (f >= 0) { D.poly(f, .85, "h-mur"); D.nom(f, "Mur"); }
    if (g) { D.apres(l[rang + 1]); D.geste(g); }
    return { ...commun, compte: l.length > 1 ? (rang + 1) + "/" + l.length : "", gros: g ? jeu.lignesGeste(g) : [["Passe ton tour"]], suite: l[rang + 1] ? "Ensuite : " + jeu.resume(l[rang + 1]) : "",
      alerte: c && c.enferme ? "Tu vas être enfermé : attends Décalage, ou recommence." : manque && S.golems.length < Math.min(4, max) ? "Ajoute les golems annoncés." : "", touches: touche + (rang < l.length - 1 ? " : suite" : " : tour fini") + " · " + retour + " : retour" };
  }
  function suiteJeu() {
    if (S.fini) return;
    if (!S.pret) { S.pret = true; malCale = false; afficher(); return; }
    if (outilJeu) { outilJeu = ""; afficher(); return; }
    const coup = coupVoulu(); if (!coup || !S.golems) return;
    if ((S.rang || 0) < gestes(coup).length - 1) { S.rang = (S.rang || 0) + 1; afficher(); } else jouer();
  }
  function retourJeu() {
    if (outilJeu) outilJeu = ""; else if (S.pret && !S.fini && S.rang > 0) S.rang--; else { annuler(); return; }
    afficher();
  }
  function actionJeu(a, k) {
    if (S.fini || !S.pret) return;
    if (a === "golem" && !S.entrainement && "OSG".includes(k) && k) ajouter(k);
    else if (a === "effacer" && !S.entrainement) effacer();
    else if (a === "outil") { if (k === "caler") S.pret = false; outilJeu = k === "moi" || k === "mur" ? k : ""; afficher(); }
  }
  function brutJeu(n) {                                                        // calage : la case du jeu cliquée est celle de la momie
    if (S.pret || S.fini) return false;
    const v = Math.floor(n / 14), du = 2 * (n % 14) + v % 2 - S.e.p % M.L, dv = v - Math.floor(S.e.p / M.L);
    malCale = Math.abs(du) > 3 || dv < -2 || dv > 6;
    if (!malCale) { cale = { du, dv }; jeu.caler(du, dv); }
    afficher(); return true;
  }
  function clicJeu(c) { if (!outilJeu || S.fini) return; const avant = outil; outil = outilJeu; outilJeu = ""; S.rang = 0; clic(c); outil = avant; afficher(); }
  const jeu = aideSurJeu({ M: GRILLE, qui: "ame", ...cale, envoyer, plan: () => plan, dessin: dessinJeu, suivant: suiteJeu, precedent: retourJeu, action: actionJeu, clic: clicJeu, brut: brutJeu, afficher: () => afficher(),
    images: Object.values(ICONES), note: "Tes clics vont au jeu, sauf sur le panneau de l'aide." });

  /* ── Affichage ── */
  const bouton = (texte, f, classe, titre) => { const b = el("button", classe || "am-bouton", texte); b.type = "button"; if (titre) b.title = titre; b.addEventListener("click", f); return b; };
  const svg = (nom, attrs, texte) => { const n = document.createElementNS("http://www.w3.org/2000/svg", nom); Object.entries(attrs).forEach(([k, v]) => n.setAttribute(k, v)); if (texte !== undefined) n.textContent = texte; return n; };
  const X = c => (c % M.L) * 30, Y = c => Math.floor(c / M.L) * 15;
  const losange = (c, r) => { const x = X(c), y = Y(c), k = r || 1; return `${x},${y - 15 * k} ${x + 30 * k},${y} ${x},${y + 15 * k} ${x - 30 * k},${y}`; };
  function carte() {
    const s = svg("svg", { viewBox: "0 -24 840 588", class: "am-carte am-outil-" + outil, role: "img", "aria-label": "Carte du combat" });
    const coup = coupVoulu(), c0 = conseil(), suite = manuel ? null : c0;
    for (let c = 0; c < plan.sol.length; c++) {
      if ((Math.floor(c / M.L) + c % M.L) % 2) continue;
      const i = c % M.L, j = Math.floor(c / M.L);
      if (!plan.sol[c] && !plan.bloc[c] && !(outil === "trou" && i > 0 && i < 28 && Math.abs(i - 14) <= Math.min(j, 36 - j) + 1)) continue;
      const p = svg("polygon", { points: losange(c, .95), class: "am-case" + (plan.sol[c] ? "" : plan.bloc[c] ? " am-bloc" : " am-trou") + (c === M.SORTIE ? " am-sortie" : "") });
      p.addEventListener("click", () => clic(c));
      s.appendChild(p);
    }
    // golems aux quatre coins ; celui qui joue après ce tour est mis en avant
    const coins = { hg: [62, 14], hd: [778, 14], bg: [62, 526], bd: [778, 526] };
    Object.entries(S.e.coins).forEach(([g, ou]) => {
      const [x, y] = coins[ou], suivant = !S.fini && S.golems[0] === g;
      s.append(svg("circle", { cx: x, cy: y, r: 32, class: "am-golem am-" + g + (suivant ? " am-suivant" : "") }), svg("text", { x, y: y + 5, class: "am-golem-nom am-n-" + g }, g === "C" ? "Séc." : GOLEMS[g][0]));
    });
    const mur = (c, classe, n) => {
      const x = X(c), y = Y(c), g = svg("g", { class: "am-mur " + classe });
      g.append(svg("polygon", { points: `${x - 26},${y} ${x},${y + 13} ${x},${y - 5} ${x - 26},${y - 18}`, class: "am-mur-g" }), svg("polygon", { points: `${x + 26},${y} ${x},${y + 13} ${x},${y - 5} ${x + 26},${y - 18}`, class: "am-mur-d" }), svg("polygon", { points: `${x},${y - 31} ${x + 26},${y - 18} ${x},${y - 5} ${x - 26},${y - 18}`, class: "am-mur-h" }));
      if (n) g.append(svg("text", { x, y: y - 12, class: "am-mur-n" }, n));
      g.addEventListener("click", () => clic(c));
      s.appendChild(g);
    };
    if (suite) {                                             // chemin conseillé sur les tours annoncés
      let pts = [S.e.p];
      suite.tours.forEach(t => t.coup.etapes.forEach(x => { if (x.t === "va") pts.push(x.c); }));
      if (pts.length > 1) s.append(svg("polyline", { points: pts.map(c => X(c) + "," + Y(c)).join(" "), class: "am-chemin" }));
      const vus = new Map();
      suite.tours.forEach((t, k) => { const c = t.coup.p; if (c !== S.e.p) vus.set(c, (vus.has(c) ? vus.get(c) + "·" : "") + (k + 1)); });
      vus.forEach((n, c) => { if (c !== coup.p) s.append(svg("text", { x: X(c), y: Y(c) + 5, class: "am-num" }, n)); });
    }
    (S.e.murs ? S.e.murs.split(",").map(Number) : []).sort((a, b) => a - b).forEach(c => mur(c, ""));
    if (coup && !S.fini) {
      if (coup.p !== S.e.p) { s.append(svg("polygon", { points: losange(coup.p, .8), class: "am-cible" })); if (suite) s.append(svg("text", { x: X(coup.p), y: Y(coup.p) + 5, class: "am-num am-num-1" }, "1")); }
      coup.etapes.filter(x => x.t === "pousse").forEach(x => s.append(svg("line", { x1: X(x.c), y1: Y(x.c) - 8, x2: X(x.vers), y2: Y(x.vers), class: "am-pousse" })));
      const f = M.finirTour(plan, S.e.coins, S.golems[0], coup).mur;
      if (f >= 0) mur(f, "am-futur", "");
    }
    const x = X(S.e.p), y = Y(S.e.p);
    s.append(svg("ellipse", { cx: x, cy: y, rx: 20, ry: 10, class: "am-ombre" }), svg("path", { d: `M${x - 11},${y} v-20 a11,11 0 0 1 22,0 v20 q-11,6 -22,0z`, class: "am-momie" }), svg("circle", { cx: x - 4, cy: y - 20, r: 2, class: "am-oeil" }), svg("circle", { cx: x + 4, cy: y - 20, r: 2, class: "am-oeil" }));
    return s;
  }
  function blocTours() {
    const z = el("section", "am-tours"), l = el("div", "am-liste"), max = S.fini ? 0 : annonces();
    for (let k = 0; k < max; k++) {
      const g = S.golems[k], p = el("span", "am-jeton" + (g ? " am-j-" + g : "") + (k === 0 ? " premier" : "") + (k && (S.tour - 1 + k) % 4 === 0 ? " coupe" : ""));
      p.append(el("small", "", String(k + 1)), el("b", "", g ? GOLEMS[g][0] : "?"));
      p.title = "Dans " + (k + 1) + (k ? " tours" : " tour");
      l.appendChild(p);
    }
    z.appendChild(l);
    if (!S.entrainement && !S.fini) {
      const r = el("div", "am-saisie"), manque = S.golems.length < max, k = S.golems.length + 1;
      r.appendChild(el("span", "", manque ? "Golem dans " + k + (k > 1 ? " tours" : " tour") + " :" : "Les " + max + " prochains tours sont connus."));
      if (manque) ["O", "S", "G"].forEach((g, i) => { const b = bouton(GOLEMS[g][0], () => ajouter(g), "am-g am-g-" + g, "Touche " + (i + 1)); b.disabled = !possible(g); r.appendChild(b); });
      const e = bouton("⌫", effacer, "am-petit", "Effacer le dernier golem (Retour arrière)"); e.setAttribute("aria-label", "Effacer le dernier golem"); e.disabled = !S.golems; r.appendChild(e);
      z.appendChild(r);
    }
    return z;
  }
  function blocConsigne() {
    const z = el("section", "am-consigne");
    if (S.fini === "gagne") {
      z.classList.add("am-gagne");
      z.append(el("h2", "", "Case verte atteinte !"), el("p", "", S.entrainement ? "Entraînement réussi en " + S.tour + " tours. Tu peux tenter le vrai combat." : "Parle ensuite à Lorkos, puis à Apisaphé."));
      const a = el("div", "am-actions");
      if (!S.entrainement) { const b = bouton(marquee ? "Quête cochée ✓" : "Cocher la quête", () => { envoyer("solution-valider:" + QUETE + ":1"); marquee = true; afficher(); }, "am-bouton am-principal"); b.disabled = marquee; a.appendChild(b); }
      a.append(bouton("Annuler", annuler), bouton("Nouveau combat", () => commencer(S.entrainement)));
      z.appendChild(a); return z;
    }
    if (S.fini === "perdu") {
      z.classList.add("am-perdu");
      z.append(el("h2", "", "Plus de PV"), el("p", "", "Perdre ce combat ne coûte pas d'énergie : relance-le et recommence."));
      const a = el("div", "am-actions"); a.append(bouton("Nouveau combat", () => commencer(S.entrainement), "am-bouton am-principal"), bouton("Annuler", annuler)); z.appendChild(a); return z;
    }
    if (!S.golems) {
      z.append(el("h2", "", S.tour === 1 ? "Quels golems vont jouer ?" : "Nouvelle série : quels golems ?"),
        el("p", "", "Dans le jeu, survole les états du Minogolem séculaire : « État Or (dans 1 tour) ». Indique les deux premiers, puis ceux dans 5 et 6 tours ; Compagnon déduit les autres."));
      return z;
    }
    const c = conseil(), coup = coupVoulu(), m = !!coupManuel();
    if (!coup) {
      z.classList.add("am-perdu");
      z.append(el("h2", "", "Aucune issue trouvée"), el("p", "", "Tu es enfermé. Lance Ragequit et recommence : la défaite ne coûte pas d'énergie. Si la carte ne correspond pas au jeu, ouvre « Corriger »."));
    } else {
      z.appendChild(el("small", "am-sur", m ? "Ton choix" : "À faire ce tour"));
      const ol = el("ol", "am-etapes");
      phrases(coup).forEach(([t, f]) => { const li = el("li", ""); li.append(el("span", "am-fleche", f), el("strong", "", t)); ol.appendChild(li); });
      z.appendChild(ol);
      const g = S.golems[0], f = M.finirTour(plan, S.e.coins, g, coup).mur;
      z.appendChild(el("p", "am-suite", coup.p === M.SORTIE ? "Tu atteins la case verte." : "Ensuite, le golem " + GOLEMS[g][1] + (f < 0 ? " ne peut pas poser de mur." : " pose un mur " + SENS[f - coup.p][1] + " de toi.")));
      if (!m && c.enferme) z.appendChild(el("p", "am-alerte", "Attention : tu vas être enfermé. Attends que Décalage revienne, ou recommence avec Ragequit."));
      else if (!m && !S.entrainement && S.golems.length < Math.min(4, annonces())) z.appendChild(el("p", "am-alerte", "Indique plus de golems : le conseil sera plus sûr."));
    }
    const a = el("div", "am-actions");
    if (coup) a.appendChild(bouton("C'est fait", jouer, "am-bouton am-principal", "Entrée"));
    if (m) a.appendChild(bouton("Revenir au conseil", () => { manuel = null; afficher(); }));
    const u = bouton("Annuler", annuler); u.disabled = !histoire.length; a.appendChild(u);
    z.appendChild(a);
    return z;
  }
  function blocEtat() {
    const z = el("div", "am-etat"), x = (nom, v, pret) => { const s = el("span", pret ? "pret" : ""); s.append(nom + " ", el("b", "", v)); z.appendChild(s); };
    const relance = n => n ? "dans " + n + (n > 1 ? " tours" : " tour") : "prêt";
    x("Tour", String(S.tour)); x("PV", String(S.e.pv));
    x("Dépl. rapide", relance(S.e.rapide), !S.e.rapide); x("Décalage", relance(S.e.decalage), !S.e.decalage);
    return z;
  }
  function blocCorriger() {
    const d = el("details", "am-details"); d.open = correctionOuverte;
    d.addEventListener("toggle", () => { if (d.open === correctionOuverte) return; correctionOuverte = d.open; if (!d.open) outil = "jouer"; afficher(); });
    d.appendChild(el("summary", "", "Corriger"));
    const modes = el("div", "am-modes");
    [["jouer", "Jouer un autre coup"], ["moi", "Placer la momie"], ["mur", "Mettre ou ôter un mur"], ["trou", "Case ou trou"]].forEach(([k, t]) => { const b = bouton(t, () => { outil = k; manuel = null; afficher(); }, "am-petit" + (outil === k ? " actif" : "")); b.setAttribute("aria-pressed", String(outil === k)); modes.appendChild(b); });
    const aide = { jouer: "Clique sur une case proche pour y aller, ou sur un mur voisin pour le pousser.", moi: "Clique sur la case où se trouve ta momie.", mur: "Clique sur une case pour ajouter ou retirer un mur.", trou: "Si la salle est différente dans le jeu, clique sur les cases à inverser. C'est gardé pour les prochains combats." };
    const regl = el("div", "am-reglages");
    [["PV", "pv", 1, M.PV], ["Dépl. rapide dans", "rapide", 0, 10], ["Décalage dans", "decalage", 0, 10]].forEach(([nom, k, min, max]) => {
      const s = el("span", ""), v = n => { photo(); S.e[k] = Math.min(max, Math.max(min, S.e[k] + n)); manuel = null; afficher(); };
      const moins = bouton("−", () => v(-1), "am-petit"), plus = bouton("+", () => v(1), "am-petit");
      moins.setAttribute("aria-label", nom + " : enlever 1"); plus.setAttribute("aria-label", nom + " : ajouter 1");
      s.append(nom + " ", moins, el("b", "", String(S.e[k])), plus); regl.appendChild(s);
    });
    const lib = el("label", "am-libre"), cb = document.createElement("input");
    cb.type = "checkbox"; cb.checked = libre; cb.addEventListener("change", () => { libre = cb.checked; afficher(); });
    lib.append(cb, " Saisir tous les golems un par un (si l'ordre déduit est faux)");
    d.append(modes, el("p", "am-note", aide[outil]), regl, lib);
    if (corrections.length) d.appendChild(bouton("Rétablir la carte d'origine (" + corrections.length + " case" + (corrections.length > 1 ? "s modifiées" : " modifiée") + ")", () => { corrections = []; plan = M.creerPlan(); memoire.cle = ""; afficher(); }, "am-petit"));
    return d;
  }
  function blocAide() {
    const d = el("details", "am-details"); d.open = aideOuverte;
    d.addEventListener("toggle", () => { aideOuverte = d.open; garder(); });
    d.appendChild(el("summary", "", "Comment ça marche"));
    const ul = el("ul", "");
    ["But : atteindre la case verte avant de manquer de PV. Tu en perds 1 par tour.",
      "Après chaque tour, le golem annoncé échange sa place avec le Séculaire et pose un mur contre toi, du côté opposé à son coin.",
      "Indique les golems annoncés, joue le coup conseillé dans le jeu, puis clique sur « C'est fait ».",
      "Les golems suivent des séries de 4 tours : deux suffisent pour connaître la série.",
      "Compagnon ne lit rien dans le jeu. Si la carte ou un mur ne correspond pas à ce que tu vois, utilise « Corriger ».",
    ].forEach(t => ul.appendChild(el("li", "", t)));
    d.appendChild(ul);
    return d;
  }
  function afficher() {
    const haut = page.scrollTop;
    const tete = el("header", "am-tete"), t = el("div", "");
    t.append(el("h1", "", "Une âme en peine"), el("small", "", S.entrainement ? "Entraînement : golems tirés au hasard" : "Combat contre le Minogolem séculaire"));
    tete.append(t, bouton("Nouveau combat", () => commencer(false), "am-petit"), bouton("S'entraîner", () => commencer(true), "am-petit", "Un combat fictif pour s'exercer"));
    const boite = el("div", "am-boite"); boite.appendChild(carte());
    page.replaceChildren(tete, blocTours(), blocConsigne(), blocEtat(), ...(pont ? [jeu.bloc()] : []), boite, blocCorriger(), blocAide());
    page.scrollTop = haut;
    garder(); jeu.maj();
  }
  document.addEventListener("keydown", ev => {
    if (ev.ctrlKey || ev.altKey || ev.metaKey || /^(INPUT|SUMMARY)$/.test(ev.target.tagName)) return;
    const g = { 1: "O", 2: "S", 3: "G" }[ev.key];
    if (g && !S.entrainement) ajouter(g);
    else if (ev.key === "Backspace" && !S.entrainement) effacer();
    else if (ev.key === "Enter" && ev.target.tagName !== "BUTTON") jouer();
    else return;
    ev.preventDefault();
  });
  if (pont) pont.addEventListener("message", e => {
    let m; try { m = JSON.parse(e.data); } catch (_) { return; }
    if (m.type === "ame-etat") appliquerThemePage(m.theme); else jeu.recevoir(m);
  });
  afficher();
  envoyer("hud-cacher");                                                     // page rechargée : rien ne doit rester sur le jeu
  envoyer("outil-pret");
})();
