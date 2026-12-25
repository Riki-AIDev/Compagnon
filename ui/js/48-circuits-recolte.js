/* ═══ Circuits de récolte sur la carte du monde ═══
   Demande de l'utilisateur (2026-12-22) : pour les ressources choisies dans la carte, proposer des boucles qui reviennent
   à leur départ (les premières ressources ont repoussé au retour), le plus longues possible dans la limite réglée,
   à pied : le seul zaap utilisé est celui du départ. On ne marche que sur des cartes connues (jamais la mer ni les trous) ;
   DofusDB ne donne pas les passages bloqués : seuls ceux signalés sur la carte (49-passages.js) sont évités. Ressources : /recoltable de DofusDB (ency.recoltes).
   Le moteur (CircuitsRecolte) est utilisable dans node pour les tests. */
(function (racine) {
  "use strict";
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
      troncons.forEach(t => t.pas.forEach((k, i) => {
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

  const api = { calculer, parcours };
  racine.CircuitsRecolte = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof window !== "undefined" ? window : globalThis);

/* ───────────── Affichage dans la carte du monde (fenêtre principale seulement) ───────────── */
if (typeof window !== "undefined" && typeof document !== "undefined") {
  window.carteCircuits = { cle: "", liste: null, choisi: -1, calcul: false };
  const CIRCUIT_LONGUEURS = [20, 40, 60, 80, 120], CIRCUIT_SAUT = 4;
  // minerais écartés des circuits (demande de l'utilisateur, 2026-12-22 : mines éparpillées, pas faits pour une boucle)
  window.carteEstMinerai = id => !!(ency && ency.objets[id] && /minerai/i.test(((ency.types || {})[ency.objets[id][1]] || [])[0] || ""));
  window.carteCircuitIds = () => { const I = carteIndexRecoltes(); return carteVue.recoltes.filter(id => I && I.objets.has(id) && !carteEstMinerai(id)); };
  // ressource du circuit : 0 = toutes les ressources choisies (hors minerais), sinon une seule
  window.carteCircuitRessource = function () {
    const ids = carteCircuitIds(), r = Number(carteVue.circuitRessource) || 0;
    return ids.includes(r) ? r : 0;
  };
  window.carteCircuitSauts = () => carteVue.circuitZaaps === true;
  const reglages = () => [carteVue.monde, carteVue.recoltes.join("."), carteVue.circuitLongueur || 60, carteCircuitSauts(), carteCircuitRessource()].join("|") + "#";
  window.carteCircuitCle = () => reglages() + cartePassages.version();
  /* un passage vient d'être bloqué ou débloqué : refaire les circuits affichés, une fois la saisie en pause */
  let minuteur = 0;
  window.carteCircuitsPerimes = function () {
    clearTimeout(minuteur);
    const affiches = () => carteCircuits.liste && carteCircuits.cle.startsWith(reglages());
    if (affiches()) minuteur = setTimeout(() => { if (affiches() && carteCircuits.cle !== carteCircuitCle()) carteCalculerCircuits(true); }, 700);
  };
  window.carteCircuitActif = function () {
    const C = carteCircuits;
    return C.liste && C.cle === carteCircuitCle() && C.choisi >= 0 ? C.liste[C.choisi] : null;
  };
  window.carteCalculerCircuits = function (suite) {          // suite : même circuit après un changement de passage, sans bouger la vue
    const rec = carteRecolte(), D = carteDonnees();
    if (!rec || !D) return;
    const r1 = carteCircuitRessource(), garder = new Set(r1 ? [r1] : carteCircuitIds()), cases = new Map();
    rec.cases.forEach((l, k) => { const la = l.filter(r => garder.has(r[0])); if (la.length) cases.set(k, la); });
    const C = carteCircuits, avant = suite && C.liste ? { rien: C.liste.length > 0 && C.choisi < 0, zaap: C.liste[C.choisi] && C.liste[C.choisi].zaap } : null;
    C.calcul = true; carteMajPanneau();
    setTimeout(() => {
      const zaaps = carteDuMonde((carteReperes && carteReperes.zaaps) || []).filter(z => !z.sortie);
      try {
        C.liste = CircuitsRecolte.calculer({ pos: D.pos, cases, zaaps, longueur: carteVue.circuitLongueur || 60, nb: 3, saut: carteCircuitSauts() ? CIRCUIT_SAUT : 0, murs: cartePassages.murs(carteVue.monde, "surface") });
      } catch (err) { C.liste = []; console.error(err); }
      C.cle = carteCircuitCle(); C.choisi = C.liste.length ? 0 : -1; C.calcul = false;
      if (avant && avant.rien) C.choisi = -1;
      else if (avant && avant.zaap) C.choisi = Math.max(C.choisi, C.liste.findIndex(r => r.zaap.x === avant.zaap.x && r.zaap.y === avant.zaap.y));
      carteMajPanneau(); carteDessiner();
      const a = carteCircuitActif(); if (a && !suite) carteCadrerCircuit(a);
    }, 30);
  };
  window.carteCadrerCircuit = function (c) {
    const xs = c.chemin.map(p => p[0]), ys = c.chemin.map(p => p[1]);
    const [w, h] = carteTaille(), x0 = Math.min(...xs), x1 = Math.max(...xs) + 1, y0 = Math.min(...ys), y1 = Math.max(...ys) + 1;
    const s = Math.max(CARTE_ZOOM_MIN, Math.min(CARTE_ZOOM_MAX, Math.min(w * .8 / (x1 - x0), h * .8 / ((y1 - y0) * CARTE_RATIO))));
    carteCentrer((x0 + x1) / 2 - .5, (y0 + y1) / 2 - .5, s);
  };
  const resume = r => {
    const tot = new Map();
    r.etapes.forEach(e => e.recoltes.forEach(([id, q]) => tot.set(id, (tot.get(id) || 0) + q)));
    return [...tot].sort((a, b) => b[1] - a[1]).map(([id, q]) => q + " " + carteNomObjet(id)).join(", ");
  };
  /* bloc du panneau : longueur, calcul, circuits proposés, étapes du circuit choisi */
  window.carteBlocCircuits = function () {
    const C = carteCircuits, b = el("div", "cm-p-bloc cm-circuits");
    const tete = el("div", "cm-circ-titre");
    tete.append(el("h4", "", "🔁 Circuits de récolte"));
    const nbMurs = cartePassages.entrees(carteVue.monde, "surface").length;
    const av = el("p", "cm-circ-avert", "⚠ À titre indicatif : seuls les passages bloqués signalés sur la carte sont évités (" + nbMurs + " ici). D'autres barrières du jeu peuvent t'obliger à un détour.");
    av.title = "Un passage manque ? Ajoute-le avec « Modifier les passages », au-dessus de la carte. Récoltes d'après DofusDB (2022-2023).";
    b.append(tete, av);
    const ids = carteCircuitIds(), minerais = carteVue.recoltes.filter(carteEstMinerai).length;
    if (!ids.length) { b.append(el("p", "note", "Pas de circuit pour les minerais (mines trop éparpillées) : choisis du bois, des céréales, des plantes ou des poissons.")); return b; }
    // réglages sur une ligne : ressource, longueur, calcul
    const reg = el("div", "cm-circ-reglage");
    if (ids.length > 1) {
      const sr = document.createElement("select"); sr.title = "Ressource du circuit";
      sr.append(new Option("Toutes (" + ids.length + ")", 0), ...ids.map(id => new Option(carteNomObjet(id), id)));
      sr.value = String(carteCircuitRessource());
      sr.addEventListener("change", () => { carteVue.circuitRessource = Number(sr.value); carteGarder(); carteMajPanneau(); carteDessiner(); });
      reg.append(sr);
    }
    const sl = document.createElement("select"); sl.title = "Longueur au plus (aller et retour)";
    CIRCUIT_LONGUEURS.forEach(n => sl.append(new Option(n + " cartes", n)));
    sl.value = String(carteVue.circuitLongueur || 60);
    sl.addEventListener("change", () => { carteVue.circuitLongueur = Number(sl.value); carteGarder(); carteMajPanneau(); carteDessiner(); });
    reg.append(sl, carteBouton(C.calcul ? "Calcul…" : "Calculer", () => carteCalculerCircuits(), "bouton-petit cm-circ-calculer"));
    b.append(reg);
    const lz = el("label", "cm-circ-sauts"), cz = document.createElement("input");
    cz.type = "checkbox"; cz.checked = carteCircuitSauts();
    cz.addEventListener("change", () => { carteVue.circuitZaaps = cz.checked; carteGarder(); carteMajPanneau(); carteDessiner(); });
    lz.title = "Entre deux ressources éloignées, /travel téléporte au zaap le plus proche (un saut compte pour " + CIRCUIT_SAUT + " cartes). Sinon : tout à pied depuis le zaap de départ.";
    lz.append(cz, " Zaaps en cours de route" + (minerais ? " · minerais ignorés" : ""));
    b.append(lz);
    if (!C.liste || C.cle !== carteCircuitCle()) return b;
    if (!C.liste.length) { b.append(el("p", "note", "Aucun circuit trouvé : essaie une longueur plus grande.")); return b; }
    // circuits proposés : une ligne chacun
    const liste = el("div", "cm-circ-liste");
    C.liste.forEach((r, i) => {
      const bt = carteBouton("", () => { C.choisi = C.choisi === i ? -1 : i; carteMajPanneau(); carteDessiner(); if (C.choisi === i) carteCadrerCircuit(r); }, "cm-circ" + (C.choisi === i ? " actif" : ""));
      bt.title = r.etapes.length + " cartes à récolter";
      bt.append(el("span", "cm-circ-nom", "🌀 " + r.zaap.nom), el("span", "cm-circ-pts", r.points + " pts"),
        el("small", "", r.aPied + " cartes" + (r.sauts ? " · " + r.sauts + " zaap" + (r.sauts > 1 ? "s" : "") : "")));
      liste.append(bt);
    });
    b.append(liste);
    // étapes du circuit choisi : pastilles numérotées, comme sur la carte
    const a = carteCircuitActif();
    if (a) {
      const act = el("div", "cm-circ-actions");
      act.append(carteBouton("📋 /travel " + a.zaap.x + "," + a.zaap.y, () => carteCopierTravel(a.zaap.x, a.zaap.y), "bouton-petit", "Copier le /travel du zaap de départ"), el("small", "", "puis suis le tracé"));
      const etapes = el("div", "cm-circ-etapes");
      a.etapes.forEach((e, n) => {
        if (e.saut) etapes.append(carteBouton("🌀 /travel", () => carteCopierTravel(e.x, e.y), "cm-circ-pas cm-circ-saut", "Zaap « " + e.saut.nom + " » : copier le /travel vers [" + e.x + ", " + e.y + "]"));
        const p = carteBouton("", () => carteVoir(e.x, e.y), "cm-circ-pas", "[" + e.x + ", " + e.y + "] : " + e.recoltes.map(([id, q]) => q + " " + carteNomObjet(id)).join(", "));
        p.append(el("b", "", String(n + 1)), " ×" + e.recoltes.reduce((s, r) => s + r[1], 0));
        etapes.append(p);
      });
      b.append(act, etapes);
    }
    return b;
  };
  /* tracé du circuit choisi : ligne case par case, numéros des cartes à récolter, zaap de départ */
  window.carteDessinerCircuit = function (g, X, Y, s, sh, T) {
    const a = carteCircuitActif();
    if (!a) return;
    const cx = p => X(p[0]) + s / 2, cy = p => Y(p[1]) + sh / 2;
    g.save();
    g.lineJoin = "round"; g.lineCap = "round";
    g.beginPath(); a.troncons.forEach(t => t.pas.forEach((p, i) => (i ? g.lineTo(cx(p), cy(p)) : g.moveTo(cx(p), cy(p)))));
    g.lineWidth = Math.max(3, Math.min(9, s * .22)) + 3; g.strokeStyle = "rgba(255,255,255,.85)"; g.stroke();
    g.lineWidth = Math.max(3, Math.min(9, s * .22)); g.strokeStyle = "#d9480f"; g.stroke();
    if (s >= 9) {
      const r = Math.max(6, Math.min(11, s * .3));
      g.font = "700 " + Math.round(r * 1.1) + "px system-ui, sans-serif"; g.textAlign = "center"; g.textBaseline = "middle";
      a.etapes.forEach((e, i) => {
        const x = cx([e.x, e.y]), y = cy([e.x, e.y]);
        g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fillStyle = "#d9480f"; g.fill(); g.lineWidth = 2; g.strokeStyle = "#fff"; g.stroke();
        g.fillStyle = "#fff"; g.fillText(String(i + 1), x, y + .5);
      });
    }
    const tz = Math.max(16, Math.min(30, sh * 1.2));
    a.troncons.forEach(t => { if (t.saut) carteIcone(g, "zaap", cx([t.saut.x, t.saut.y]), cy([t.saut.x, t.saut.y]), tz * .8); });
    carteIcone(g, "zaap", cx([a.zaap.x, a.zaap.y]), cy([a.zaap.x, a.zaap.y]), tz);
    g.restore();
  };
}
