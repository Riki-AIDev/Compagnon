/* ═══ Calculs d'équipement : emplacements, points de caractéristiques, totaux et conditions ═══
   Sans page ni réseau (utilisable dans node) : les données du jeu (b = equipements.json : objets, effets, panos) sont toujours passées en argument.
   28-equipement.js en donne des raccourcis aux scripts classiques ; recherche-equipement-moteur.js s'en sert pour composer des stuffs. */
export const Equipement = (() => {
  const CATEGORIES = {
    chapeau: { nom: "Chapeau", types: [16] },
    cape: { nom: "Cape", types: [17] },
    amulette: { nom: "Amulette", types: [1] },
    anneau: { nom: "Anneau", types: [9] },
    ceinture: { nom: "Ceinture", types: [10] },
    bottes: { nom: "Bottes", types: [11] },
    arme: { nom: "Arme", types: [2, 3, 4, 5, 6, 7, 8, 19, 20, 21, 22, 114, 271] },
    bouclier: { nom: "Bouclier", types: [82] },
    familier: { nom: "Familier / monture", types: [18, 121, 331, 332, 333] },
    dofus: { nom: "Dofus / trophée", types: [23, 151, 217] }
  };
  const EMPLACEMENTS = [
    ["chapeau", "chapeau"], ["cape", "cape"], ["amulette", "amulette"], ["anneau1", "anneau"], ["anneau2", "anneau"],
    ["ceinture", "ceinture"], ["bottes", "bottes"], ["arme", "arme"], ["bouclier", "bouclier"], ["familier", "familier"],
    ["dofus1", "dofus"], ["dofus2", "dofus"], ["dofus3", "dofus"], ["dofus4", "dofus"], ["dofus5", "dofus"], ["dofus6", "dofus"]
  ].map(([id, cat]) => ({ id, cat }));
  // caractéristiques de base (identifiants du jeu) : points répartis et parchemins
  const BASE = [[11, "Vitalité"], [12, "Sagesse"], [10, "Force"], [15, "Intelligence"], [13, "Chance"], [14, "Agilité"]];
  const ELEMENTS = [10, 15, 13, 14];
  const CRITERES = { S: [10, "Force"], I: [15, "Intelligence"], C: [13, "Chance"], A: [14, "Agilité"], W: [12, "Sagesse"], V: [11, "Vitalité"], P: [1, "PA"], M: [23, "PM"] };
  const PAR_TYPE = new Map(Object.entries(CATEGORIES).flatMap(([k, c]) => c.types.map(t => [t, k])));
  const categorie = o => PAR_TYPE.get(o.t) || "";

  /* Points de caractéristiques : 5 par niveau gagné jusqu'au niveau 200 (995 au niveau 200), et la conversion n'est pas 1 pour 1 :
     - Vitalité : 1 point = 1 Vitalité (Sacrieur : 1 point = 2 Vitalité) ;
     - Sagesse : 3 points = 1 Sagesse ;
     - Force, Intelligence, Chance, Agilité : 1 point par unité jusqu'à 100, 2 jusqu'à 200, 3 jusqu'à 300, 4 au-delà (Sacrieur : 3 points dès le départ). */
  function coutTotal(c, n, classe) {
    if (c === 11) return classe === "sacrieur" ? Math.ceil(n / 2) : n;
    if (c === 12 || (classe === "sacrieur" && ELEMENTS.includes(c))) return 3 * n;
    let t = 0; for (let v = 0; v < n; v++) t += v < 100 ? 1 : v < 200 ? 2 : v < 300 ? 3 : 4;
    return t;
  }
  // valeur la plus haute qu'on obtient avec « pts » points investis dans la caractéristique (le reste n'est pas dépensé)
  function valeurPourPoints(c, pts, classe) {
    let n = 0;
    while (n < 5000 && coutTotal(c, n + 1, classe) <= pts) n++;
    return n;
  }
  const pointsTotaux = s => 5 * (Math.min(200, s.niveau) - 1);
  const pointsRestants = s => pointsTotaux(s) - BASE.reduce((n, [c]) => n + coutTotal(c, s.base[c] || 0, s.classe), 0);

  /* ── Effets ── f = [effet, de, à, caractéristique, catégorie] ; la catégorie 2 est celle des dégâts d'arme */
  function valeur(b, f, jet) {
    const de = f[1], a = f[2], plage = a && a !== de;
    let v = !plage ? de : jet === "min" ? Math.min(de, a) : jet === "moy" ? Math.round((de + a) / 2) : Math.max(de, a);
    const def = b.effets[f[0]];
    if (def && def.op === "-" && v > 0) v = -v;                          // effet de malus dont la valeur est donnée sans signe
    return v;
  }
  function ajouterEffets(b, total, effets, jet) {
    effets.forEach(f => { if (f[4] === 2 || f[3] == null || f[3] < 0) return; total[f[3]] = (total[f[3]] || 0) + valeur(b, f, jet); });
  }
  /* panoplies portées : un objet en double ne compte qu'une fois */
  function panoplies(b, objets) {
    const parSet = {};
    new Set(Object.values(objets)).forEach(id => { const o = b.objets[id]; if (o && o.s) (parSet[o.s] = parSet[o.s] || []).push(id); });
    return Object.entries(parSet).map(([sid, ids]) => {
      const p = b.panos[sid];
      return { id: Number(sid), nom: p ? p.n : "Panoplie " + sid, nb: ids.length, bonus: p && ids.length >= 2 ? (p.b[ids.length - 1] || []) : [] };
    }).sort((x, y) => y.nb - x.nb);
  }

  const bonusPanoplie = (b, objets) => panoplies(b, objets).reduce((n, p) => n + p.nb - 1, 0);

  /* ── Totaux ── en trois temps, pour que forgemagie et dracorunes s'ajoutent entre les objets et les valeurs dérivées */
  function depart(s) {
    const t = {};
    BASE.forEach(([c]) => { t[c] = (s.base[c] || 0) + (s.parcho[c] || 0); });
    t[1] = 6 + (s.niveau >= 100 ? 1 : 0); t[23] = 3; t[26] = 1; t[48] = 100; t[40] = 1000;
    return t;
  }
  function avecObjets(b, s, objets) {
    const t = depart(s);
    Object.values(objets).forEach(id => { const o = b.objets[id]; if (o) ajouterEffets(b, t, o.e, s.jet); });
    panoplies(b, objets).forEach(p => ajouterEffets(b, t, p.bonus, "max"));
    return t;
  }
  // valeurs dérivées des caractéristiques (formules usuelles du jeu)
  function deriver(t, niveau) {
    const f = k => Math.max(0, t[k] || 0);
    t[44] = (t[44] || 0) + f(10) + f(15) + f(13) + f(14);
    t[48] += Math.floor(f(13) / 10);
    t[40] += 5 * f(10);
    t[78] = (t[78] || 0) + Math.floor(f(14) / 10); t[79] = (t[79] || 0) + Math.floor(f(14) / 10);
    [27, 28, 82, 83].forEach(k => { t[k] = (t[k] || 0) + Math.floor(f(12) / 10); });
    t.pv = 50 + 5 * niveau + (t[11] || 0);
    return t;
  }

  /* ── Conditions d'équipement ── */
  function analyserCritere(texte) {
    // « CI>399|CC>399&PL>50 » : & et | de même priorité dans les données, parenthèses possibles
    const jetons = String(texte || "").match(/\(|\)|&|\||[^()&|]+/g) || [];
    let i = 0;
    const expr = () => {
      let gauche = terme();
      while (jetons[i] === "&" || jetons[i] === "|") { const op = jetons[i++]; const droite = terme(); gauche = { op, g: gauche, d: droite }; }
      return gauche;
    };
    const terme = () => {
      if (jetons[i] === "(") { i++; const e = expr(); if (jetons[i] === ")") i++; return e; }
      const brut = (jetons[i++] || "").trim(), m = brut.match(/^([A-Za-z]{2})([<>=!~])(.*)$/);
      return m ? { code: m[1], cmp: m[2], val: m[3] } : { code: "?", brut };
    };
    return jetons.length ? expr() : null;
  }
  const AUTRES = { PJ: "métier", Pj: "métier", Ps: "alignement", Pa: "niveau d'alignement", PO: "objet possédé", Qa: "quête", Qf: "quête terminée", Qo: "quête en cours", PX: "abonnement", Sc: "succès", BI: "condition particulière", pk: "panoplie" };
  const comparer = (v, cmp, x) => cmp === ">" ? v > x : cmp === "<" ? v < x : cmp === "=" ? v === x : cmp === "!" ? v !== x : null;
  /* « bonus » = nombre de bonus de panoplie portés (2 pièces d'une panoplie = 1, 3 pièces = 2…), pour les trophées qui le limitent ; inconnu s'il n'est pas donné */
  function evaluer(n, s, t, bonus) {        // renvoie { ok: true | false | null (inconnu), texte }
    if (!n) return { ok: true, texte: "" };
    if (n.op) {
      const g = evaluer(n.g, s, t, bonus), d = evaluer(n.d, s, t, bonus);
      const ok = n.op === "&" ? (g.ok === false || d.ok === false ? false : g.ok && d.ok ? true : null)
        : (g.ok === true || d.ok === true ? true : g.ok === false && d.ok === false ? false : null);
      return { ok, texte: g.texte + (n.op === "&" ? " et " : " ou ") + d.texte };
    }
    const signe = { ">": " > ", "<": " < ", "=": " = ", "!": " ≠ ", "~": " ~ " }[n.cmp] || " ";
    const x = Number(n.val);
    if (n.code === "PL") return { ok: comparer(s.niveau, n.cmp, x), texte: "Niveau" + signe + n.val };
    if (n.code === "pk" && bonus !== undefined) return { ok: comparer(bonus, n.cmp, x), texte: "Bonus de panoplie" + signe + n.val };
    if (n.code[0] === "C" && CRITERES[n.code[1].toUpperCase()]) {
      const [c, nom] = CRITERES[n.code[1].toUpperCase()], base = n.code[1] === n.code[1].toLowerCase();
      const v = base ? (s.base[c] || 0) + (s.parcho[c] || 0) : (t[c] || 0);
      return { ok: comparer(v, n.cmp, x), texte: nom + (base ? " de base" : "") + signe + n.val };
    }
    return { ok: null, texte: (AUTRES[n.code] ? AUTRES[n.code] + " " : "") + (n.brut || (n.code + n.cmp + n.val)) + " (à vérifier en jeu)" };
  }
  return { CATEGORIES, EMPLACEMENTS, BASE, ELEMENTS, CRITERES, categorie, coutTotal, valeurPourPoints, pointsTotaux, pointsRestants, valeur, ajouterEffets, panoplies, bonusPanoplie, depart, avecObjets, deriver, comparer, analyserCritere, evaluer };
})();
