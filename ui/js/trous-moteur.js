/* Salles à trous : grille des cartes du jeu (560 cases, 14 par rangée), salles connues, recherche de chemin et dessin.
   Sol, portes et trous viennent des cartes du jeu (3.8.4.9) : dessin du trou posé au centre de sa case (Tofus, Tofulailler), planches manquantes (Scarafeuilles),
   cases de chute de world-graph.json. Les deux salles des Wabbits sont aussi recoupées avec des captures. « doute » = case évitée par prudence, sans preuve. */
import { SALLES_SOL } from "./donnees-salles.js";
export const SalleTrous = (function () {
  const W = 870, H = 615;                                    // une carte : 29 demi-cases de large, 41 demi-cases de haut
  const uv = c => { const v = Math.floor(c / 14); return [2 * (c % 14) + v % 2, v]; };
  const caseDe = (u, v) => u < 0 || v < 0 || u > 27 || v > 39 || (u + v) % 2 ? -1 : v * 14 + (u - v % 2) / 2;
  const centre = c => { const [u, v] = uv(c); return [(u + 1) * 30, (v + 1) * 15]; };
  const PAS = [[-1, -1, 1], [1, -1, 1], [-1, 1, 1], [1, 1, 1], [0, -2, 1.5], [0, 2, 1.5], [-2, 0, 1.5], [2, 0, 1.5]];
  const voisins = c => { const [u, v] = uv(c); return PAS.map(([a, b, k]) => [caseDe(u + a, v + b), k]).filter(x => x[0] >= 0); };

  /* complet : tous les trous sont connus, le chemin peut partir de n'importe quelle case ; porte : case à cliquer pour sortir */
  const SALLES = [
    { id: "wabbit-1", complet: true, depart: 147, arrivee: 554, nom: "Souterrain des Wabbits, 1re salle", pos: "[23,-8]", note: "Les trous sont visibles. Traverse de haut en bas.",
      trous: [162, 176, 177, 190, 203, 273, 301, 354, 356, 368, 369, 370, 371, 382, 384, 413, 424, 426, 497, 511, 524, 525, 526, 539],
      chemins: [["Vers la salle noire", [147, 175, 189, 217, 231, 259, 287, 315, 343, 357, 385, 399, 427, 455, 469, 484, 512, 540, 554]]] },
    { id: "wabbit-2", nom: "Souterrain des Wabbits, salle noire", pos: "[23,-7]", note: "Les trous sont invisibles et un seul est connu (en rouge) : suis le chemin case par case. Wob est derrière la porte en haut à gauche.", trous: [328],
      chemins: [
        ["Vers Wob (en haut à gauche)", [177, 191, 206, 220, 248, 276, 275, 274, 288, 316, 344, 372, 400, 428, 427, 440, 454, 482, 510, 509, 494, 466, 438, 424, 437, 451, 450, 422, 394, 380, 352, 324, 311, 312, 284, 269, 255, 227, 212, 198]],
        ["Vers la sortie du bas", [177, 191, 206, 220, 248, 276, 275, 274, 288, 316, 344, 372, 400, 428, 442, 457, 471, 486, 500]]] },
    { id: "tofus", nom: "Donjon des Tofus, 2e salle", pos: "[5,6]", complet: true, porte: 248, depart: 437, arrivee: 262, note: "Les 24 trous du jeu sont évités. À la fin, clique sur la porte.",
      trous: [188, 232, 261, 269, 288, 296, 324, 330, 331, 339, 351, 367, 371, 377, 381, 385, 394, 423, 466, 468, 495, 497, 498, 539] },
    { id: "tofu-royal", nom: "Tofulailler Royal, 3e salle", pos: "[5,6]", complet: true, porte: 241, depart: -1, arrivee: 256, note: "Les 21 trous du jeu sont évités. À la fin, clique sur la porte à gauche.",
      trous: [246, 258, 274, 298, 300, 314, 325, 330, 348, 357, 366, 368, 373, 375, 401, 414, 417, 423, 452, 495, 525] },
    { id: "scarafeuilles", nom: "Donjon des Scarafeuilles, 2e salle", pos: "[1,26]", complet: true, porte: 267, depart: 471, arrivee: 268, note: "Toutes les cases où il manque des planches sont évitées. À la fin, clique sur la porte à gauche.",
      trous: [272, 329, 338, 343, 368, 384, 387, 398, 399, 412, 429, 441, 443, 483] },
    { id: "craqueleurs-4", nom: "Pitons Rocheux des Craqueleurs, 4e salle", pos: "[-3,-7]", note: "Reste au milieu du pont : on tombe en marchant à côté.", trous: [179], doute: [148, 161, 192],
      chemins: [["Traverser le pont", [217, 204, 190, 177, 163, 150, 136, 123]]] },
    { id: "craqueleurs", nom: "Pitons Rocheux des Craqueleurs, 6e salle (pont invisible)", pos: "[-3,-7]", note: "Le pont est invisible : reste sur la ligne du milieu. Une case du bord fait tomber, les autres bords sont évités par prudence.",
      trous: [359], doute: [220, 234, 276, 290, 303, 317, 319, 330, 332, 344, 346, 357, 371, 373, 384, 386, 400, 413, 427],
      chemins: [["Traverser le pont", [412, 399, 385, 372, 358, 345, 331, 318, 304, 291, 277]]] }
  ];
  const lireSol = t => { const [n, h] = t.includes(".") ? t.split(".") : [0, t], l = []; [...h].forEach((x, i) => { for (let k = 0; k < 4; k++) if (parseInt(x, 16) >> k & 1) l.push((Number(n) + i) * 4 + k); }); return l; };
  SALLES.forEach(s => { s.sol = lireSol(SALLES_SOL[s.id]); });

  /* Chemin le plus court de l'arrivée au départ en évitant trous, bords douteux et décor, sans quitter le sol connu ; frôler un trou en diagonale coûte plus cher ; les cases déjà foulées sans tomber sont préférées. */
  function chercher(s) {
    if (!(s.depart >= 0) || !(s.arrivee >= 0)) return null;
    const non = new Set([...(s.trous || []), ...(s.doute || []), ...(s.decor || [])]), sures = new Set(s.surs || []), sol = s.sol && new Set(s.sol), libre = c => !non.has(c) && (!sol || sol.has(c));
    const frole = (a, b) => { const [u, v] = uv(a), [x, y] = uv(b); return u === x ? [caseDe(u - 1, (v + y) / 2), caseDe(u + 1, (v + y) / 2)] : v === y ? [caseDe((u + x) / 2, v - 1), caseDe((u + x) / 2, v + 1)] : []; };
    const d = new Array(560).fill(Infinity), de = new Array(560).fill(-1), faits = new Set();
    d[s.depart] = 0;
    for (;;) {
      let c = -1;
      for (let i = 0; i < 560; i++) if (!faits.has(i) && d[i] < Infinity && (c < 0 || d[i] < d[c])) c = i;
      if (c < 0) return null;
      if (c === s.arrivee) break;
      faits.add(c);
      voisins(c).forEach(([n, k]) => { if (!libre(n)) return; const x = d[c] + .6 * frole(c, n).filter(q => !libre(q)).length + k * (sures.has(n) ? .3 : 1); if (x < d[n] - 1e-9) { d[n] = x; de[n] = c; } });
    }
    const l = [];
    for (let c = s.arrivee; c >= 0; c = de[c]) l.unshift(c);
    return l;
  }

  const svg = (nom, a, texte) => { const n = document.createElementNS("http://www.w3.org/2000/svg", nom); Object.entries(a).forEach(([k, v]) => n.setAttribute(k, v)); if (texte !== undefined) n.textContent = texte; return n; };
  const losange = (c, k) => { const [x, y] = centre(c); return `${x},${y - 15 * k} ${x + 30 * k},${y} ${x},${y + 15 * k} ${x - 30 * k},${y}`; };
  /* o : { chemin, trous, decor, surs, depart, arrivee, couleur, opacite, numeros, voirTrous, grille } ; clic(case) facultatif */
  function dessiner(o, clic) {
    const s = svg("svg", { viewBox: `0 0 ${W} ${H}`, preserveAspectRatio: "none" });
    const poly = (c, k, a) => { const p = svg("polygon", Object.assign({ points: losange(c, k) }, a)); s.appendChild(p); return p; };
    if (o.grille) for (const c of o.sol || Array.from({ length: 560 }, (_, i) => i)) {            // un fond presque invisible suffit pour que la case reçoive le clic
      const p = poly(c, 1, o.sol ? { fill: "rgba(150,165,180,.22)", stroke: "rgba(160,190,210,.45)", "stroke-width": 1 } : { fill: "rgba(10,20,26,.18)", stroke: "rgba(120,225,255,.55)", "stroke-width": 1 });
      if (clic) { p.style.cursor = "pointer"; p.addEventListener("click", () => clic(c)); }
    }
    const marque = (l, a) => (l || []).forEach(c => poly(c, .86, Object.assign({ "pointer-events": "none" }, a)));
    if (o.grille) { marque(o.surs, { fill: "rgba(80,200,110,.35)" }); marque(o.decor, { fill: "rgba(120,125,135,.75)" }); }
    if (o.voirTrous || o.grille) marque(o.trous, { fill: "rgba(225,50,50,.45)", stroke: "#ff5b5b", "stroke-width": 2 });
    if (o.voirTrous || o.grille) marque(o.doute, { fill: "rgba(235,150,40,.3)", stroke: "#e9a03b", "stroke-width": 1.5, "stroke-dasharray": "5 4" });
    if (o.porte >= 0) { const [x, y] = centre(o.porte); poly(o.porte, .86, { fill: "none", stroke: "#4fd66a", "stroke-width": 3, "pointer-events": "none" }); if (o.grille) s.append(svg("text", { x, y: y + 5, "text-anchor": "middle", "font-size": 15, "font-weight": 700, fill: "#4fd66a", "pointer-events": "none" }, "porte")); }
    const ch = o.chemin || [], g = svg("g", { opacity: o.opacite === undefined ? 1 : o.opacite, "pointer-events": "none" });
    ch.forEach((c, i) => {
      const [x, y] = centre(c), bout = i === ch.length - 1;
      g.append(svg("polygon", { points: losange(c, .9), fill: bout ? "#4fd66a" : o.couleur || "#19c3e6", stroke: "#06222a", "stroke-width": 1.5 }));
      if (o.numeros !== false) g.append(svg("text", { x, y: y + 5, "text-anchor": "middle", "font-size": 14, "font-weight": 700, "font-family": "Segoe UI, sans-serif", fill: "#06222a" }, i + 1));
    });
    s.appendChild(g);
    if (o.grille) [[o.depart, "D"], [o.arrivee, "A"]].forEach(([c, t]) => { if (c >= 0 && !ch.includes(c)) { const [x, y] = centre(c); marque([c], { fill: "#ffd54a" }); s.append(svg("text", { x, y: y + 5, "text-anchor": "middle", "font-size": 15, "font-weight": 700, "pointer-events": "none" }, t)); } });
    return s;
  }
  return { SALLES, chercher, voisins, dessiner, centre, caseDe };
})();
