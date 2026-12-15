/* Salles à trous : grille des cartes du jeu (560 cases, 14 par rangée), salles connues, recherche de chemin et dessin. Aucune dépendance.
   Cases relevées sur les images des guides de Dofus pour les Noobs ; les deux salles des Wabbits sont recoupées avec des captures du jeu (3.8). */
const SalleTrous = (function () {
  "use strict";
  const W = 870, H = 615;                                    // une carte : 29 demi-cases de large, 41 demi-cases de haut
  const uv = c => { const v = Math.floor(c / 14); return [2 * (c % 14) + v % 2, v]; };
  const caseDe = (u, v) => u < 0 || v < 0 || u > 27 || v > 39 || (u + v) % 2 ? -1 : v * 14 + (u - v % 2) / 2;
  const centre = c => { const [u, v] = uv(c); return [(u + 1) * 30, (v + 1) * 15]; };
  const PAS = [[-1, -1, 1], [1, -1, 1], [-1, 1, 1], [1, 1, 1], [0, -2, 1.5], [0, 2, 1.5], [-2, 0, 1.5], [2, 0, 1.5]];
  const voisins = c => { const [u, v] = uv(c); return PAS.map(([a, b, k]) => [caseDe(u + a, v + b), k]).filter(x => x[0] >= 0); };

  const SALLES = [
    { id: "wabbit-1", nom: "Souterrain des Wabbits, 1re salle", pos: "[23,-8]", note: "Les trous sont visibles. Traverse de haut en bas.",
      trous: [162, 176, 177, 190, 203, 273, 301, 354, 356, 368, 369, 370, 371, 382, 384, 413, 424, 426, 497, 511, 524, 525, 526, 539],
      chemins: [["Vers la salle noire", [147, 175, 189, 217, 231, 259, 287, 315, 343, 357, 385, 399, 427, 455, 469, 484, 512, 540, 554]]] },
    { id: "wabbit-2", nom: "Souterrain des Wabbits, salle noire", pos: "[23,-7]", note: "Les trous sont invisibles : avance case par case. Wob est derrière la porte en haut à gauche.", trous: [],
      chemins: [
        ["Vers Wob (en haut à gauche)", [177, 191, 206, 220, 248, 276, 275, 274, 288, 316, 344, 372, 400, 428, 427, 440, 454, 482, 510, 509, 494, 466, 438, 424, 437, 451, 450, 422, 394, 380, 352, 324, 311, 312, 284, 269, 255, 227, 212, 198]],
        ["Vers la sortie du bas", [177, 191, 206, 220, 248, 276, 275, 274, 288, 316, 344, 372, 400, 428, 442, 457, 471, 486, 500]]] },
    { id: "craqueleurs", nom: "Pitons Rocheux des Craqueleurs, pont invisible", pos: "[-3,-7]", note: "À vérifier en jeu : relevé sur une image ancienne. Le pont est invisible, reste sur la ligne du milieu.", trous: [],
      chemins: [["Traverser le pont", [412, 399, 385, 372, 358, 345, 331, 318, 304, 291, 277]]] },
    { id: "tofus", nom: "Donjon des Tofus, 2e salle", pos: "[5,6]", note: "Le chemin passe par le milieu et évite tous les trous visibles.", trous: [232, 261, 269, 288, 296, 324, 330, 331, 367, 371, 381, 394, 466, 468, 495, 497],
      chemins: [["Vers la salle suivante", [451, 437, 424, 438, 425, 439, 426, 412, 384, 356, 357, 344, 358, 345, 317, 303, 275, 262, 248]]] },
    { id: "scarafeuilles", nom: "Donjon des Scarafeuilles, 2e salle", pos: "[1,26]", note: "À vérifier en jeu : chemin tracé d'après la flèche d'un guide. Les trous sont visibles, regarde chaque case avant de cliquer.", trous: [],
      chemins: [["Vers la salle suivante", [471, 457, 442, 428, 414, 386, 373, 345, 331, 317, 302, 288, 287, 300, 299, 298, 284, 269, 268, 254]]] }
  ];

  /* Chemin le plus court de l'arrivée au départ en évitant trous et décor ; les cases déjà foulées sans tomber sont préférées. */
  function chercher(s) {
    if (!(s.depart >= 0) || !(s.arrivee >= 0)) return null;
    const non = new Set([...(s.trous || []), ...(s.decor || [])]), sures = new Set(s.surs || []);
    const d = new Array(560).fill(Infinity), de = new Array(560).fill(-1), faits = new Set();
    d[s.depart] = 0;
    for (;;) {
      let c = -1;
      for (let i = 0; i < 560; i++) if (!faits.has(i) && d[i] < Infinity && (c < 0 || d[i] < d[c])) c = i;
      if (c < 0) return null;
      if (c === s.arrivee) break;
      faits.add(c);
      voisins(c).forEach(([n, k]) => { if (non.has(n)) return; const x = d[c] + k * (sures.has(n) ? .3 : 1); if (x < d[n] - 1e-9) { d[n] = x; de[n] = c; } });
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
    if (o.grille) for (let c = 0; c < 560; c++) {            // un fond presque invisible suffit pour que la case reçoive le clic
      const p = poly(c, 1, { fill: "rgba(10,20,26,.18)", stroke: "rgba(120,225,255,.55)", "stroke-width": 1 });
      if (clic) { p.style.cursor = "pointer"; p.addEventListener("click", () => clic(c)); }
    }
    const marque = (l, a) => (l || []).forEach(c => poly(c, .86, Object.assign({ "pointer-events": "none" }, a)));
    if (o.grille) { marque(o.surs, { fill: "rgba(80,200,110,.35)" }); marque(o.decor, { fill: "rgba(120,125,135,.75)" }); }
    if (o.voirTrous || o.grille) marque(o.trous, { fill: "rgba(225,50,50,.45)", stroke: "#ff5b5b", "stroke-width": 2 });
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
if (typeof module !== "undefined") module.exports = SalleTrous;
