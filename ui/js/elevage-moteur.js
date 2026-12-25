/* ═══ Élevage : règles et calculs (page Élevage, 51-elevage.js ; utilisable dans node pour les tests) ═══
   Règles de Dofus 3.5 à 3.8, recoupées le 2026-12-23 : descriptions des objets du jeu (DofusDB : plafonds des carburants, +20 % de l'Optimakina,
   niveaux des filets) et guides publics (sérénité, vitesse des jauges, chances, génétons), crédités dans la page.
   Si une mise à jour du jeu change un chiffre, c'est ici qu'il faut le corriger. */
(function (racine) {
  const JAUGE = 20000, SERENITE = 5000, NEUTRE = 2000, TIC = 10;       // points par jauge, sérénité extrême, zone moyenne, secondes par passage
  /* paliers d'une jauge d'enclos : jusqu'où elle va, ce qu'elle perd (et donne) toutes les 10 s, carburant et niveau d'éleveur pour le fabriquer */
  const PALIERS = [
    { min: 0, max: 80000, par: 10, nom: "Extrait", niveau: 5 },
    { min: 80000, max: 140000, par: 20, nom: "Philtre", niveau: 55 },
    { min: 140000, max: 180000, par: 30, nom: "Potion", niveau: 105 },
    { min: 180000, max: 200000, par: 40, nom: "Élixir", niveau: 155 }
  ];
  const ENCLOS = [["Débutant", 1, -18, 0], ["Novice", 40, -19, 0], ["Apprenti", 80, -20, 0], ["Initié", 120, -20, 2], ["Vétéran", 160, -19, 2], ["Maître", 200, -18, 2]];
  const GENETONS = [0, 2, 4, 8, 16, 30, 60, 120, 240, 500, 0];          // par parent, selon sa génération
  const XP = { 100: 172668, 200: 867582 };                              // expérience pour amener une monture du niveau 1 à 100 ou 200

  const palierDe = v => PALIERS.findIndex(p => v <= p.max);
  /* une jauge de la monture monte-t-elle avec cette sérénité ? */
  function peut(jauge, s) {
    if (jauge === "endurance") return s < 0;
    if (jauge === "amour") return s > 0;
    if (jauge === "maturite") return Math.abs(s) <= NEUTRE;
    if (jauge === "plus") return s < SERENITE;
    if (jauge === "moins") return s > -SERENITE;
    return jauge === "xp";
  }
  const zone = s => s < -NEUTRE ? "rouge" : s < 0 ? "bleu" : s === 0 ? "zero" : s <= NEUTRE ? "violet" : "vert";
  const feconde = m => m.endurance >= JAUGE && m.maturite >= JAUGE && m.amour >= JAUGE;
  const pleine = (m, j) => ["endurance", "maturite", "amour"].includes(j) && m[j] >= JAUGE;
  const utile = (m, j) => peut(j, m.serenite) && !pleine(m, j);
  /* un passage de 10 secondes ; actives = 2 jauges au plus */
  function tic(m, actives, par) {
    const n = { ...m }, bons = actives.slice(0, 2).filter(j => utile(m, j));       // jugé avant le passage : l'ordre des jauges ne change rien
    bons.forEach(j => {
      if (j === "plus") n.serenite = Math.min(SERENITE, n.serenite + par);
      else if (j === "moins") n.serenite = Math.max(-SERENITE, n.serenite - par);
      else if (j === "xp") n.xp = (n.xp || 0) + par;
      else n[j] = Math.min(JAUGE, n[j] + par);
    });
    n.temps = (m.temps || 0) + TIC;
    n.carburant = (m.carburant || 0) + bons.length * par;               // une jauge qui ne sert à personne ne se vide pas
    return n;
  }
  /* avance de « secondes » ; avec jusquAu, s'arrête dès qu'il faut changer quelque chose (humeur changée, jauge pleine, jauge inutile) */
  function avancer(m, actives, palier, secondes, jusquAu) {
    const par = PALIERS[palier].par;
    for (let t = 0; t < secondes; t += TIC) {
      if (jusquAu && actives.some(j => !utile(m, j))) break;
      const z = zone(m.serenite), n = tic(m, actives, par);
      const change = jusquAu && (zone(n.serenite) !== z || actives.some(j => pleine(n, j)));
      m = n;
      if (change) break;
    }
    return m;
  }
  /* les deux jauges à activer maintenant, pour rendre la monture féconde le plus vite possible sans dépasser la zone moyenne */
  function conseil(m) {
    if (feconde(m)) return ["xp"];
    const e = m.endurance < JAUGE, a = m.amour < JAUGE, t = m.maturite < JAUGE, s = m.serenite, bas = s < 0;
    if (s < -NEUTRE) return e ? ["endurance", "plus"] : ["plus", "xp"];
    if (s > NEUTRE) return a ? ["amour", "moins"] : ["moins", "xp"];
    const ici = bas ? (e && "endurance") : s > 0 && a && "amour";
    if (ici) return [ici, t ? "maturite" : "xp"];
    if (a || e) return [a ? "plus" : "moins", t ? "maturite" : "xp"].slice(0, 2);      // il faut passer de l'autre côté de zéro
    return ["maturite", "xp"];
  }
  /* chance d'obtenir la génération cible, en % */
  const chance = (n1, n2, optimakina, almanax) => Math.min(100, Math.round((30 + 0.15 * (n1 + n2) + (optimakina ? 20 : 0) + (almanax ? 20 : 0)) * 100) / 100);
  const genetons = (g1, g2) => GENETONS[g1] + GENETONS[g2];
  const dureePalier = i => (PALIERS[i].max - PALIERS[i].min) / PALIERS[i].par * TIC;
  /* secondes pour vider une jauge remplie à v */
  const dureeVidage = v => PALIERS.reduce((s, p) => s + Math.max(0, Math.min(v, p.max) - p.min) / p.par * TIC, 0);

  /* points gagnés par chaque monture (= points perdus par la jauge) à partir d'une jauge remplie à « reserve », paliers traversés compris */
  function pourPoints(points, reserve) {
    const gagne = Math.min(points, reserve), reste = reserve - gagne;
    return { secondes: Math.ceil((dureeVidage(reserve) - dureeVidage(reste)) / TIC) * TIC, gagne, reste, atteint: gagne >= points };
  }
  /* étapes jusqu'à « féconde » en suivant conseil(), jauges gardées au même palier : { etapes: [{ j, s, de, a }], secondes, carburant: par jauge, total } */
  function programme(depart, palier) {
    let m = { ...depart, temps: 0, carburant: 0 };
    const etapes = [], carburant = {};
    for (let i = 0; i < 30 && !feconde(m); i++) {
      const j = conseil(m), n = avancer(m, j, palier, 1e6, true), s = n.temps - m.temps;
      if (!s) break;
      j.forEach(k => { carburant[k] = (carburant[k] || 0) + s / TIC * PALIERS[palier].par; });
      const d = etapes[etapes.length - 1];
      /* passer juste de l'autre côté de zéro ne prend que quelques secondes : compté dans l'étape précédente, qui fait déjà bouger la sérénité dans ce sens */
      const bref = d && s <= 60 && j.some(k => (k === "plus" || k === "moins") && d.j.includes(k));
      if (d && (bref || d.j.join() === j.join())) { d.s += s; d.a = n.serenite; } else etapes.push({ j, s, de: m.serenite, a: n.serenite });
      m = n;
    }
    return { etapes, secondes: m.temps, carburant, total: Object.values(carburant).reduce((a, b) => a + b, 0), fin: m };
  }
  const auMoinsUn = (p, n) => 1 - (1 - p) ** n;
  /* niveau que les deux parents doivent avoir pour atteindre cette chance (peut dépasser 200 : impossible) */
  const niveauPour = (cible, optimakina, almanax) => Math.max(1, Math.ceil((cible - 30 - (optimakina ? 20 : 0) - (almanax ? 20 : 0)) / 0.3 - 1e-9));

  /* ── Plan pour obtenir une monture ──
     montures : Map id → { g, croix: [[a, b]] } ; stock : { id: [mâles, femelles, stériles] } ; p : chance par naissance (0 à 1) ; clones : deux stériles de même couleur en rendent une ;
     choix : { id: numéro du croisement préféré }. Estimation en moyenne : une monture ratée n'est pas comptée comme utile. */
  const fraiches = (n, clones) => clones ? Math.ceil((n + 1) / 2) : n;            // montures à fournir pour n accouplements (x montures servent 2x − 1 fois avec le clonage)
  function planifier({ montures, cible, stock, p, clones, choix }) {
    const dispo = id => { const s = (stock || {})[id] || [0, 0, 0]; return s[0] + s[1] + (clones ? Math.floor(s[2] / 2) : 0); };
    const facteur = clones ? (1 / p + 1) / 2 : 1 / p, couts = new Map();
    const cout = id => { if (couts.has(id)) return couts.get(id); const m = montures.get(id); const c = id !== cible && dispo(id) ? .01 : m.g === 1 ? 1 : Math.min(...m.croix.map(x => (cout(x[0]) + cout(x[1])) * facteur)); couts.set(id, c); return c; };
    const recette = id => { const l = montures.get(id).croix, v = (choix || {})[id]; if (l[v]) return v; let k = 0; l.forEach((x, i) => { if (cout(x[0]) + cout(x[1]) < cout(l[k][0]) + cout(l[k][1]) - 1e-9) k = i; }); return k; };
    const besoin = new Map([[cible, 1]]), etapes = [], captures = [], pris = [];
    for (let g = montures.get(cible).g; g >= 1; g--) for (const [id, n] of [...besoin]) {
      if (montures.get(id).g !== g) continue;
      const deja = id === cible ? 0 : Math.min(n, dispo(id)), reste = n - deja;
      if (deja) pris.push({ id, n: deja });
      if (!reste) continue;
      if (g === 1) { captures.push({ id, n: reste }); continue; }
      const k = recette(id), [a, b] = montures.get(id).croix[k], couples = Math.ceil(reste / p - 1e-9), x = fraiches(couples, clones);
      [a, b].forEach(q => besoin.set(q, (besoin.get(q) || 0) + x));
      etapes.push({ id, naissances: reste, couples, a, b, k });
    }
    return { etapes: etapes.reverse(), captures, pris, total: captures.reduce((s, c) => s + c.n, 0), couples: etapes.reduce((s, e) => s + e.couples, 0) };
  }

  const E = { JAUGE, SERENITE, NEUTRE, PALIERS, ENCLOS, GENETONS, XP, palierDe, peut, zone, feconde, pleine, utile, avancer, conseil, chance, genetons, dureePalier, dureeVidage, pourPoints, programme, auMoinsUn, niveauPour, planifier };
  if (typeof module !== "undefined" && module.exports) module.exports = E; else racine.Elevage = E;
})(typeof window !== "undefined" ? window : globalThis);
