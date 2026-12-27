/* Classes : lecture des sorts des données du jeu, sans page ni réseau (utilisable dans node).
   Forme d'un effet rangé : [effet, a, b, valeur, durée, délai, hasard, cibles, déclencheur, zone, taille, visible, critique a, critique b]. */
export const Classes = (() => {
  const VERSION = 2, COMMUNS = 19;
  const ELEMENTS = [["Neutre", "#9aa0a6"], ["Terre", "#b0793c"], ["Feu", "#e0563b"], ["Eau", "#3f8fe0"], ["Air", "#4caf6a"]];
  /* effet → élément ; « m » = meilleur élément du lanceur ; les 101x dépendent des PM restants (comptés sans déplacement) */
  const DEGATS = { 91: 3, 92: 1, 93: 4, 94: 2, 95: 0, 96: 3, 97: 1, 98: 4, 99: 2, 100: 0, 1012: 0, 1013: 4, 1014: 3, 1015: 2, 1016: 1, 2822: "m", 2828: "m" };
  const VOLS = new Set([91, 92, 93, 94, 95, 2828]), SOINS = new Set([81, 108, 2998, 2999, 3000]);
  const POSES = { 400: "piège", 401: "glyphe", 402: "glyphe" };
  const RETRAITS = { pm: new Set([77, 127, 169, 441, 1080]), pa: new Set([84, 101, 168, 440, 1079]) };
  const NOMMES = new Set([792, 1160, 2794]), BASE = 293;
  const fr = t => (t && typeof t === "object" ? t.fr : t) || "";
  const lettre = z => String.fromCharCode((z && z.shape) || 80);

  /* ── Données ── */
  const demandes = lignes => {                               // sorts posés (pièges, glyphes), noms, monstres et états à demander ensuite
    const sous = new Set(), noms = new Set(), monstres = new Set(), etats = new Set();
    lignes.forEach(l => (l.effects || []).forEach(e => {
      if (POSES[e.effectId]) sous.add(e.diceNum);
      if (!e.visibleInTooltip) return;
      if (NOMMES.has(e.effectId)) noms.add(e.diceNum);
      if ([181, 405, 1008, 1011, 2796].includes(e.effectId)) monstres.add(e.diceNum);
      if ([950, 951, 952].includes(e.effectId)) etats.add(e.value);
      String(e.targetMask || "").split(",").forEach(t => { const m = /^\*?E(\d+)$/.exec(t); if (m) etats.add(Number(m[1])); });
    }));
    return { sous: [...sous], noms: [...noms], monstres: [...monstres], etats: [...etats] };
  };
  function effets(l) {
    const crit = l.criticalEffect || [];
    const pareil = crit.length === (l.effects || []).length;
    return (l.effects || []).map((e, i) => {
      const c = pareil && crit[i].effectId === e.effectId ? crit[i] : e, z = e.zoneDescr || {};
      return [e.effectId, e.diceNum || 0, e.diceSide || 0, e.value || 0, e.duration || 0, e.delay || 0, e.random || 0, e.targetMask || "", e.triggers || "I", lettre(z), z.param1 || 0, e.visibleInTooltip ? 1 : 0, c.diceNum || 0, c.diceSide || 0];
    }).filter(e => e[11] || e[0] === 950 || e[0] === 951);
  }
  function ranger(recu) {
    const b = { version: VERSION, date: new Date().toISOString().slice(0, 10), classes: {}, paires: [], sorts: {}, sous: {}, effets: {}, noms: {}, monstres: {}, etats: {}, roles: {} };
    const niveaux = new Map();
    recu.kniveaux.forEach(l => { if (!niveaux.has(l.spellId)) niveaux.set(l.spellId, []); niveaux.get(l.spellId).push(l); });
    recu.kclasses.forEach(c => { b.classes[c.id] = { n: fr(c.shortName), d: fr(c.description), j: fr(c.gameplayDescription), c: c.complexity || 0, r: (c.breedRoles || []).filter(r => r.order >= 0).sort((x, y) => x.order - y.order).map(r => [r.roleId, r.value, fr(r.description)]) }; });
    recu.ksorts.forEach(p => {
      const ids = p.spells.map(s => s.id).filter(id => niveaux.has(id));
      if (!ids.length) return;
      b.paires.push([p.breedId, ids]);
      p.spells.forEach(s => {
        if (!niveaux.has(s.id)) return;
        b.sorts[s.id] = { n: fr(s.name), d: fr(s.description), i: s.img || "", b: p.breedId, o: s.order || 0, g: niveaux.get(s.id).sort((x, y) => x.grade - y.grade).map(l => ({
          l: l.minPlayerLevel || 1, pa: l.apCost || 0, po: [l.minRange || 0, l.range || 0], m: l.rangeCanBeBoosted ? 1 : 0, li: l.castInLine ? 1 : 0, di: l.castInDiagonal ? 1 : 0, v: l.castTestLos ? 1 : 0,
          t: l.maxCastPerTurn || 0, c: l.maxCastPerTarget || 0, r: l.minCastInterval || 0, i: l.initialCooldown || 0, k: l.criticalHitProbability || 0, s: l.maxStack || 0, e: effets(l) })) };
      });
    });
    recu.ksous.forEach(l => { (b.sous[l.spellId] = b.sous[l.spellId] || {})[l.grade] = effets(l); });
    const utiles = new Set(Object.values(b.sorts).flatMap(s => s.g.flatMap(g => g.e.map(e => e[0]))).concat(Object.values(b.sous).flatMap(s => Object.values(s).flatMap(l => l.map(e => e[0])))));
    recu.keffets.forEach(e => { if (utiles.has(e.id)) b.effets[e.id] = fr(e.description); });
    [["knoms", "noms"], ["kmonstres", "monstres"], ["ketats", "etats"], ["kroles", "roles"]].forEach(([de, vers]) => recu[de].forEach(x => { b[vers][x.id] = fr(x.name); }));
    return b;
  }

  /* ── Textes ── */
  const propre = t => String(t || "").replace(/\{\{(?:spell|state|item|monster)[^}]*?::([\s\S]*?)\}\}/g, "$1").replace(/<sprite name="([^"]*)">/g, (_, n) => ({ terre: "Terre", feu: "Feu", eau: "Eau", air: "Air", tour: "tour" }[n] || "")).replace(/<[^>]*>/g, "").replace(/ {2,}/g, " ").trim();
  const FORMES = { C: "cercle", X: "croix", L: "ligne", T: "ligne perpendiculaire", O: "anneau", G: "carré", Q: "croix sans centre", U: "demi-cercle", V: "cône" };
  function texteEffet(b, e) {
    const [id, x, y, v] = e, nomSort = n => propre(b.noms[n] || (b.sorts[n] || {}).n || "");
    if (NOMMES.has(id)) return nomSort(x);
    const un = [181, 405, 1008, 1011, 2796].includes(id) ? b.monstres[x] || "une invocation" : /^#1 :/.test(b.effets[id] || "") ? nomSort(x) || "Sort" : x;
    const trois = [950, 951, 952].includes(id) ? b.etats[v] || "inconnu" : v;
    const texte = String(b.effets[id] || "").replace(/\{\{~1~2([^}]*)\}\}/g, (_, t) => x && y ? t : "").replace(/\{\{~ps\}\}(\{\{~zs\}\})?/g, Math.abs(x) > 1 ? "s" : "").replace(/\{\{~[^}]*\}\}/g, "");
    return propre(texte.replace(/#1/g, un).replace(/#2/g, y || (/#1.*#2/.test(texte) ? "" : y)).replace(/#3/g, trois));
  }
  function precisions(b, e) {                                // à qui, quand, combien de temps
    const l = [], m = e[7].split(","), dec = e[8].split("|");
    const allies = m.some(t => /^[aghlmd]$/.test(t)), ennemis = m.some(t => /^[ALMHD]$/.test(t)), soi = m.includes("C") || (m.includes("c") && !allies);
    if (soi && !allies && !ennemis) l.push("sur soi"); else if (allies && !ennemis) l.push("alliés"); else if (ennemis && !allies) l.push("ennemis");
    m.forEach(t => { const r = /^(\*?)([EV])(\d+)$/.exec(t); if (!r) return; if (r[2] === "V") l.push((r[1] ? "si tu as" : "si la cible a") + " moins de " + r[3] + " % de vie"); else if (b.etats[r[3]]) l.push((r[1] ? "si tu as l'état " : "si la cible a l'état ") + b.etats[r[3]]); });
    if (m.some(t => /^ICH\{?\d/.test(t))) l.push("dans la Bellaura"); else if (m.some(t => /^ich\{?\d/.test(t))) l.push("hors de la Bellaura");
    if (e[6]) l.push(String(Math.round(e[6] * 10) / 10).replace(".", ",") + " % de chances");
    if (e[5]) l.push("dans " + e[5] + " tour" + (e[5] > 1 ? "s" : ""));
    if (dec.includes("TE")) l.push("en fin de tour"); else if (dec.includes("TB")) l.push("en début de tour"); else if (!dec.includes("I")) l.push(dec.some(t => /^D/.test(t)) ? "quand la cible subit des dommages" : "sous condition");
    if (e[4] > 0) l.push(e[4] + " tour" + (e[4] > 1 ? "s" : "")); else if (e[4] < 0) l.push("durée illimitée");
    if (FORMES[e[9]] && e[10]) l.push(FORMES[e[9]] + " de " + e[10]);
    return l;
  }
  const grade = (s, niveau) => s.g.filter(g => g.l <= niveau).pop() || null;
  const estVisible = e => !!e[11];
  function poses(b, g) { return g.e.filter(e => e[11] && POSES[e[0]] && b.sous[e[1]]).flatMap(e => { const l = b.sous[e[1]]; return (l[e[2]] || l[1] || []).filter(estVisible).map(x => ({ x, pose: e })); }); }
  function elements(b, g) {                                  // éléments des dommages du sort (« m » = meilleur élément)
    return [...new Set(g.e.filter(estVisible).concat(poses(b, g).map(p => p.x)).filter(e => DEGATS[e[0]] !== undefined && viseEnnemi(e[7])).map(e => DEGATS[e[0]]))];
  }
  /* familles d'un sort, pour les filtres */
  function familles(b, g) {
    const f = new Set(), l = g.e.filter(estVisible);
    if (elements(b, g).length) f.add("degats");
    l.forEach(e => {
      const id = e[0], t = b.effets[id] || "";
      if (SOINS.has(id) || VOLS.has(id) || id === 1109 || /^#1.*soin/i.test(t)) f.add("soins");
      if (id === 1020 || id === 1040 || /bouclier/i.test(t)) f.add("protection");
      if (RETRAITS.pm.has(id) || RETRAITS.pa.has(id) || id === 116) f.add("entrave");
      if ([4, 5, 6, 8, 1041, 1042, 1099, 1100, 1101, 1103, 1104, 1105, 1106, 783, 50].includes(id)) f.add("placement");
      if ([111, 112, 115, 117, 118, 119, 123, 126, 128, 138, 414, 418, 1163, 1171, 2800, 2804, 2812, BASE].includes(id)) f.add("bonus");
      if ([180, 181, 405, 1008, 1011, 2796].includes(id)) f.add("invocation");
      if (POSES[id] || id === 1091 || id === 1165) f.add("pose");
    });
    return [...f];
  }

  /* cibles d'un effet : une majuscule seule = un ennemi */
  const viseEnnemi = m => m.split(",").some(t => /^[ALMHD]$/.test(t));
  return { VERSION, COMMUNS, ELEMENTS, demandes, ranger, propre, texteEffet, precisions, grade, elements, familles, poses };
})();
