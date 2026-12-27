/* ═══ Circuits de récolte : affichage dans la carte du monde (le calcul est dans circuits-moteur.js) ═══ */
{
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
    rec.cases.forEach((l, k) => { const la = l.filter(r => garder.has(r[0])); if (la.length) cases.set(k, la.filter((r, i) => !r[3] || la.findIndex(s => s[3] === r[3]) === i)); });      // un banc de poissons commun à plusieurs espèces ne compte qu'une fois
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
    const s = Math.max(CARTE_ZOOM_MIN, Math.min(CARTE_ZOOM_MAX, Math.min(w * .8 / (x1 - x0), h * .8 / ((y1 - y0) * carteRatio()))));
    carteCentrer((x0 + x1) / 2 - .5, (y0 + y1) / 2 - .5, s);
  };
  /* bloc du panneau : longueur, calcul, circuits proposés, étapes du circuit choisi */
  window.carteBlocCircuits = function () {
    const C = carteCircuits, b = el("div", "cm-p-bloc cm-circuits");
    const tete = el("div", "cm-circ-titre");
    tete.append(el("h4", "", "🔁 Circuits de récolte"));
    const nbMurs = cartePassages.entrees(carteVue.monde, "surface").length;
    const av = el("p", "cm-circ-avert", nbMurs ? "🧱 " + nbMurs.toLocaleString("fr-FR") + " passages bloqués évités, d'après les liaisons entre cartes du jeu. Quelques cartes coupées en deux peuvent encore t'obliger à un détour." : "⚠ À titre indicatif : les passages bloqués de ce monde ne sont pas connus.");
    av.title = "Un passage est faux ou manque ? Corrige-le avec « Modifier les passages », au-dessus de la carte. Récoltes lues dans les cartes du jeu ; pour les poissons, l'espèce exacte d'un banc n'est pas toujours connue.";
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
  window.carteDessinerCircuit = function (g, X, Y, s, sh) {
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
