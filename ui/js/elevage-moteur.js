/* ═══ Élevage : règles et calculs (page Élevage, 51-elevage.js ) ═══
   Règles de Dofus 3.5 à 3.8, recoupées le 2026-12-23 : descriptions des objets du jeu (DofusDB : plafonds des carburants, +20 % de l'Optimakina,
   niveaux des filets) et guides publics (sérénité, vitesse des jauges, chances, génétons), crédités dans la page.
   Si une mise à jour du jeu change un chiffre, c'est ici qu'il faut le corriger. */
export const Elevage = (() => {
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
  /* enclos laissé seul pendant « secondes » : montures m, niveau des jauges r, deux jauges actives au plus. Chaque jauge avance à la vitesse de son propre niveau.
     Une jauge qui ne sert plus à aucune monture garde son contenu ; l'expérience sert toujours, donc descend jusqu'à zéro.
     etats : { jauge: { e: active | reserve (objectif atteint) | bloquee (mauvaise sérénité) | vide, depuis: secondes } } */
  function ecouler(depart, actives, secondes) {
    const l = depart.m.map(x => ({ ...x })), r = { ...depart.r }, js = actives.slice(0, 2), etats = {}, base = ["endurance", "maturite", "amour"];
    const voir = t => js.forEach(j => {
      const e = !(r[j] > 0) ? "vide" : l.some(m => utile(m, j)) ? "active" : !base.includes(j) || l.every(m => pleine(m, j)) ? "reserve" : "bloquee";
      if (!etats[j] || etats[j].e !== e) etats[j] = { e, depuis: t };
    });
    voir(0);
    for (let t = 0; t + TIC <= secondes; t += TIC) {
      const tour = js.filter(j => etats[j].e === "active").map(j => [j, Math.min(r[j], PALIERS[palierDe(r[j])].par), l.map(m => utile(m, j))]);
      if (!tour.length) break;
      tour.forEach(([j, par, qui]) => { r[j] -= par; l.forEach((m, i) => { if (!qui[i]) return;
        if (j === "plus") m.serenite = Math.min(SERENITE, m.serenite + par); else if (j === "moins") m.serenite = Math.max(-SERENITE, m.serenite - par);
        else if (j === "xp") m.xp = (m.xp || 0) + par; else m[j] = Math.min(JAUGE, m[j] + par); }); });
      voir(t + TIC);
    }
    return { m: l, r, etats };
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
  /* programme d'un lot de montures neuves (jauges à zéro), dont les sérénités vont de « basse » à « haute ». On suit la plus basse et la plus haute : les autres sont entre les deux.
     - méthode « pas » (celle de l'utilisateur) : tout descendre à « fond », remonter à « bas », endurance + maturité, passer à « haut », amour ;
     - sinon, méthode rapide : ne jamais laisser l'endurance ou l'amour à l'arrêt. On égalise le lot contre le bord le plus proche (−5 000 : endurance d'abord ; +5 000 : amour d'abord)
       avec cette jauge active pendant tout le trajet, et la maturité remplit les places libres. Un lot déjà groupé n'a pas besoin d'être égalisé.
     Avec depart (montures déjà avancées), les deux sens sont essayés et le plus rapide est gardé.
     Même forme que programme(), plus cote (bas ou haut) et egalise. */
  const GROUPE = 1400;          // écart de sérénité qui tient d'un seul côté de la zone moyenne, marge comprise
  function programmeLot({ basse, haute, methode, fond, bas, haut, depart, sensVoulu }, palier) {
    if (depart && !sensVoulu) return ["bas", "haut"].map(c => programmeLot({ methode, fond, bas, haut, depart, sensVoulu: c }, palier)).sort((a, b) => b.reussi - a.reussi || a.secondes - b.secondes)[0];
    const par = PALIERS[palier].par, etapes = [], carburant = {}, pas = methode === "pas", neuve = s => ({ serenite: s, endurance: 0, maturite: 0, amour: 0 });
    let l = depart ? depart.map(m => ({ ...m })) : [neuve(Math.min(basse, haute)), neuve(Math.max(basse, haute))], temps = 0;
    const cote = sensVoulu ? sensVoulu : pas || Math.max(l[1].serenite, 0) <= Math.max(-l[0].serenite, 0) ? "bas" : "haut", sens = cote === "bas" ? 1 : -1;
    const [debut, fin, recule, avance] = cote === "bas" ? ["endurance", "amour", "moins", "plus"] : ["amour", "endurance", "plus", "moins"];
    /* sérénités vues depuis le bord choisi : toujours de négatif à positif */
    const vues = () => l.map(m => m.serenite * sens), min = () => Math.min(...vues()), max = () => Math.max(...vues()), pleines = j => l.every(m => pleine(m, j));
    const faire = (j, fini) => {
      const de = l[1].serenite, depuis = temps;
      while (!fini()) {
        const servent = j.filter(k => l.some(m => utile(m, k)));
        if (!servent.length) break;
        servent.forEach(k => { carburant[k] = (carburant[k] || 0) + par; });
        l = l.map(m => tic(m, j, par)); temps += TIC;
      }
      if (temps > depuis) etapes.push({ j, s: temps - depuis, de, a: l[1].serenite });
    };
    let egalise = false;
    if (pas) {
      faire(["moins"], () => max() <= fond);
      faire(["plus", "endurance"], () => min() >= bas);
      faire(["endurance", "maturite"], () => pleines("endurance") && pleines("maturite"));
      faire(["plus"], () => min() >= haut);
      faire(["amour"], () => pleines("amour"));
    } else {
      const avant = cote === "bas" ? -bas : haut, apres = cote === "bas" ? haut : -bas;
      egalise = max() - min() > GROUPE;
      if (egalise) faire([recule, debut], () => max() <= -SERENITE);
      const ecart = max() - min(), cible = Math.max(-avant, ecart - 1950);
      if (min() < -NEUTRE || max() > -100) { if (max() > cible) faire([recule, debut], () => max() <= cible); else faire([avance, debut], () => max() >= cible); }
      faire([debut, "maturite"], () => pleines(debut));
      faire([avance, "maturite"], () => min() >= Math.min(apres, 1950 - ecart));
      faire([fin, "maturite"], () => pleines(fin) && pleines("maturite"));
    }
    return { etapes, secondes: temps, carburant, total: Object.values(carburant).reduce((x, y) => x + y, 0), fin: l, reussi: l.every(feconde), cote, egalise };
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

  return { JAUGE, SERENITE, NEUTRE, PALIERS, ENCLOS, XP, palierDe, peut, zone, feconde, utile, avancer, conseil, chance, genetons, dureePalier, dureeVidage, pourPoints, ecouler, programme, programmeLot, auMoinsUn, niveauPour, planifier };
})();
