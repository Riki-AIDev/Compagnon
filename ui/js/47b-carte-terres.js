/* ═══ Carte du monde : dessin des terres (fonds, côtes, villes, eau, montagnes, champs) ═══ */
/* fonds dessinés (aucune image), un par ambiance de monde : couleurs du haut et du bas (sombre, clair), bord des terres, motif */
const CARTE_FONDS = {
  mer: { c: [["#3d5f57", "#2b4843"], ["#cbdcab", "#b2d3b4"]], bord: [["rgba(220,240,230,.1)", "rgba(230,245,238,.2)"], ["rgba(255,255,255,.3)", "rgba(255,255,255,.55)"]], motif: "remous", trait: ["rgba(200,235,220,.09)", "rgba(255,255,255,.3)"], parchemin: true },
  ciel: { c: [["#2b4a78", "#3d6296"], ["#9fd0f5", "#d4ecfb"]], bord: [["rgba(255,255,255,.08)", "rgba(255,255,255,.14)"], ["rgba(255,255,255,.35)", "rgba(255,255,255,.55)"]], motif: "nuages", trait: ["rgba(225,235,250,.22)", "rgba(255,255,255,.85)"] },
  abysse: { c: [["#06233a", "#020d18"], ["#3a7fa6", "#1d4f73"]], bord: [["rgba(40,120,150,.2)", "rgba(60,150,170,.28)"], ["rgba(120,200,220,.3)", "rgba(160,220,235,.45)"]], motif: "bulles", trait: ["rgba(150,220,255,.2)", "rgba(220,245,255,.45)"] },
  caverne: { c: [["#1d1a1f", "#141216"], ["#5d5660", "#4a444d"]], bord: [["rgba(0,0,0,.25)", "rgba(0,0,0,.35)"], ["rgba(0,0,0,.12)", "rgba(0,0,0,.2)"]], motif: "cailloux", trait: ["rgba(255,255,255,.06)", "rgba(255,255,255,.12)"] },
  or: { c: [["#2a2112", "#18120a"], ["#7a6440", "#5c4a2e"]], bord: [["rgba(0,0,0,.25)", "rgba(0,0,0,.35)"], ["rgba(0,0,0,.12)", "rgba(0,0,0,.2)"]], motif: "pepites", trait: ["rgba(240,200,90,.35)", "rgba(255,220,110,.7)"] },
  glace: { c: [["#1f3446", "#152534"], ["#dcecf6", "#b9d6e8"]], bord: [["rgba(200,230,250,.1)", "rgba(220,240,255,.16)"], ["rgba(255,255,255,.45)", "rgba(255,255,255,.7)"]], motif: "flocons", trait: ["rgba(220,240,255,.25)", "rgba(110,150,185,.45)"] },
  desert: { c: [["#3d2f1c", "#2b2013"], ["#ecd39a", "#d8b673"]], bord: [["rgba(0,0,0,.18)", "rgba(0,0,0,.26)"], ["rgba(150,100,40,.12)", "rgba(150,100,40,.2)"]], motif: "dunes", trait: ["rgba(240,200,130,.14)", "rgba(150,100,40,.32)"] },
  foret: { c: [["#13281a", "#0b1a10"], ["#6f9c5e", "#557f47"]], bord: [["rgba(0,0,0,.2)", "rgba(0,0,0,.3)"], ["rgba(0,40,0,.12)", "rgba(0,40,0,.2)"]], motif: "feuilles", trait: ["rgba(120,190,110,.18)", "rgba(30,70,25,.3)"] },
  nuit: { c: [["#160f24", "#0a0612"], ["#3b2d55", "#271c3c"]], bord: [["rgba(150,110,220,.08)", "rgba(150,110,220,.14)"], ["rgba(190,160,240,.15)", "rgba(190,160,240,.25)"]], motif: "etoiles", trait: ["rgba(220,200,255,.5)", "rgba(240,230,255,.75)"] },
  temps: { c: [["#0d1838", "#060b1f"], ["#33427a", "#1f2a57"]], bord: [["rgba(120,160,255,.1)", "rgba(120,160,255,.16)"], ["rgba(170,200,255,.18)", "rgba(170,200,255,.28)"]], motif: "rouages", trait: ["rgba(150,180,255,.2)", "rgba(200,215,255,.35)"] },
  jeu: { c: [["#3a0f1e", "#240812"], ["#a8344f", "#7d2238"]], bord: [["rgba(0,0,0,.25)", "rgba(0,0,0,.35)"], ["rgba(0,0,0,.12)", "rgba(0,0,0,.2)"]], motif: "cartes", trait: ["rgba(255,200,210,.14)", "rgba(255,230,235,.32)"] },
  encre: { c: [["#23201b", "#151310"], ["#efe6d2", "#ddd0b3"]], bord: [["rgba(0,0,0,.2)", "rgba(0,0,0,.3)"], ["rgba(60,40,20,.1)", "rgba(60,40,20,.18)"]], motif: "encre", trait: ["rgba(230,220,200,.1)", "rgba(30,25,20,.22)"] },
  vase: { c: [["#1a2414", "#10170c"], ["#7a8a52", "#5e6c3c"]], bord: [["rgba(120,160,40,.12)", "rgba(140,180,40,.2)"], ["rgba(170,210,60,.2)", "rgba(190,230,80,.32)"]], motif: "bulles", trait: ["rgba(160,210,70,.25)", "rgba(210,240,120,.5)"] },
  guerre: { c: [["#2a1612", "#170b08"], ["#7d5a48", "#5c3f31"]], bord: [["rgba(0,0,0,.25)", "rgba(0,0,0,.35)"], ["rgba(0,0,0,.12)", "rgba(0,0,0,.2)"]], motif: "braises", trait: ["rgba(255,120,40,.5)", "rgba(255,150,60,.75)"] },
  lave: { c: [["#2b0d06", "#160502"], ["#8a3418", "#5e200d"]], bord: [["rgba(255,110,30,.14)", "rgba(255,140,40,.22)"], ["rgba(255,170,70,.25)", "rgba(255,200,90,.38)"]], motif: "braises", trait: ["rgba(255,140,40,.55)", "rgba(255,190,80,.8)"] }
};
/* ambiance de chaque monde, d'après ce qu'il représente dans le jeu (îles, dimensions, souterrains…) */
const CARTE_AMBIANCES = { 1: "mer", 2: "ciel", 3: "caverne", 4: "caverne", 5: "caverne", 6: "encre", 7: "glace", 8: "vase", 9: "caverne", 10: "foret", 12: "glace", 13: "or", 14: "nuit",
  15: "temps", 16: "jeu", 17: "abysse", 18: "desert", 19: "temps", 20: "mer", 21: "mer", 22: "mer", 24: "guerre", 25: "vase", 26: "desert", 27: "mer", 28: "encre", 29: "jeu",
  30: "nuit", 31: "caverne", 32: "caverne", 33: "abysse", 34: "foret", 35: "nuit", 36: "lave", 37: "abysse", 38: "mer", 39: "lave", 40: "foret", 41: "ciel", 43: "abysse" };
const carteAmbiance = () => carteSous() ? "caverne" : CARTE_AMBIANCES[carteVue.monde] || "caverne";
const carteHasard = (x, y, n) => { let v = Math.imul(x * 374761393 + y * 668265263 + n * 2246822519, 1274126177); v ^= v >>> 13; v = Math.imul(v, 1103515245); return ((v ^ (v >>> 16)) >>> 0) / 4294967296; };
function carteFond(g, D, T, w, h, s, sh, X, Y, visible, sous) {
  const nomFond = carteAmbiance(), F = CARTE_FONDS[nomFond], i = T.sombre ? 0 : 1, fond = g.createLinearGradient(0, 0, 0, h);
  fond.addColorStop(0, F.c[i][0]); fond.addColorStop(1, F.c[i][1]);
  g.fillStyle = fond; g.fillRect(0, 0, w, h);
  if (F.parchemin) {                                          // aquarelle : grandes taches douces et brumes blanches, posées sur la carte
    const pa = Math.max(4, Math.ceil(260 / s)), ax0 = Math.floor(-carteEtat.ox / s / pa) * pa - pa, ay0 = Math.floor(-carteEtat.oy / sh / pa) * pa - pa;
    for (let y = ay0; Y(y) < h + sh * pa; y += pa) for (let x = ax0; X(x) < w + s * pa; x += pa) {
      const ix = Math.round(x / pa), iy = Math.round(y / pa), q = carteHasard(ix, iy, 11);
      const cx = X(x + carteHasard(ix, iy, 12) * pa), cy = Y(y + carteHasard(ix, iy, 13) * pa), rr = s * pa * (.45 + carteHasard(ix, iy, 14) * .5);
      const coul = q < .4 ? "120,150,90" : q < .7 ? "255,255,245" : q < .85 ? "215,170,90" : "90,140,130", a = q < .4 ? .16 : q < .7 ? .3 : .14;
      const d = g.createRadialGradient(cx, cy, 0, cx, cy, rr); d.addColorStop(0, "rgba(" + coul + "," + a + ")"); d.addColorStop(1, "rgba(" + coul + ",0)");
      g.fillStyle = d; g.fillRect(cx - rr, cy - rr, rr * 2, rr * 2);
    }
  }
  // motif posé sur la carte (il suit le déplacement), une case de motif fait au moins 46 pixels
  const pas = Math.max(1, Math.ceil(46 / s)), x0 = Math.floor(-carteEtat.ox / s / pas) * pas - pas, y0 = Math.floor(-carteEtat.oy / sh / pas) * pas - pas;
  const t = Math.max(5, Math.min(18, s * pas * .22)), trait = F.trait[i];
  g.save(); g.strokeStyle = trait; g.fillStyle = trait; g.lineWidth = Math.max(1, Math.min(2, s / 12)); g.lineCap = "round"; g.lineJoin = "round";
  if (F.motif === "nuages" || F.motif === "dunes") g.globalAlpha = 1;
  const grand = F.motif === "nuages" || F.motif === "remous" ? 3 : F.motif === "dunes" ? 2 : 1;          // nuages et dunes : plus espacés
  g.beginPath();
  for (let y = y0 - pas * grand; Y(y) < h + sh * pas * grand; y += pas * grand) for (let x = x0 - pas * grand; X(x) < w + s * pas * grand; x += pas * grand) {
    const ix = Math.round(x / pas), iy = Math.round(y / pas), r1 = carteHasard(ix, iy, 1), r2 = carteHasard(ix, iy, 2), r3 = carteHasard(ix, iy, 3);
    const cx = X(x + ((iy / grand) % 2 ? .5 : 0) * pas * grand + (r1 - .5) * pas * .5), cy = Y(y + (r2 - .5) * pas * .5);
    switch (F.motif) {
      case "remous": if (r3 > .45) { const k = t * (.9 + r1 * .5); for (let j = 1; j <= 4; j++) { g.moveTo(cx + j * k, cy); g.arc(cx, cy, j * k, 0, Math.PI * 2); } } break;
      case "vagues": g.moveTo(cx - t, cy); g.quadraticCurveTo(cx - t / 2, cy - t * .55, cx, cy); g.quadraticCurveTo(cx + t / 2, cy + t * .55, cx + t, cy); break;
      case "nuages": { const k = t * (1.6 + r3 * 1.4); [[-1.1, .25, .55], [-.45, -.15, .75], [.35, -.05, .65], [1, .3, .5], [0, .35, .6]].forEach(([dx, dy, r]) => { g.moveTo(cx + dx * k + r * k, cy + dy * k); g.arc(cx + dx * k, cy + dy * k, r * k, 0, Math.PI * 2); }); break; }
      case "bulles": [[0, 0, .35], [.5, -.7, .2], [-.35, -1.1, .13]].forEach(([dx, dy, r]) => { if (r3 > .25) { g.moveTo(cx + dx * t + r * t, cy + dy * t); g.arc(cx + dx * t, cy + dy * t, r * t, 0, Math.PI * 2); } }); break;
      case "cailloux": case "pepites": { const n = 5 + Math.floor(r3 * 3), k = t * (F.motif === "pepites" ? .3 : .45) * (.6 + r1); for (let j = 0; j < n; j++) { const a = j / n * Math.PI * 2, rr = k * (.7 + carteHasard(ix + j, iy, 4) * .5); j ? g.lineTo(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr * .8) : g.moveTo(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr * .8); } g.closePath(); break; }
      case "flocons": { const k = t * .4 * (.6 + r3 * .6); for (let j = 0; j < 3; j++) { const a = j * Math.PI / 3 + r1; g.moveTo(cx - Math.cos(a) * k, cy - Math.sin(a) * k); g.lineTo(cx + Math.cos(a) * k, cy + Math.sin(a) * k); } break; }
      case "dunes": { const k = t * 2.2; g.moveTo(cx - k, cy + k * .15); g.quadraticCurveTo(cx - k * .2, cy - k * .35, cx + k * .5, cy - k * .05); g.quadraticCurveTo(cx + k * .8, cy + k * .1, cx + k, cy + k * .2); break; }
      case "feuilles": { const k = t * .5, a = r3 * Math.PI; g.moveTo(cx - Math.cos(a) * k, cy - Math.sin(a) * k); g.quadraticCurveTo(cx - Math.sin(a) * k * .6, cy + Math.cos(a) * k * .6, cx + Math.cos(a) * k, cy + Math.sin(a) * k); g.quadraticCurveTo(cx + Math.sin(a) * k * .6, cy - Math.cos(a) * k * .6, cx - Math.cos(a) * k, cy - Math.sin(a) * k); break; }
      case "etoiles": { const k = t * (r3 > .85 ? .45 : .12); if (r3 > .85) { g.moveTo(cx - k, cy); g.lineTo(cx + k, cy); g.moveTo(cx, cy - k); g.lineTo(cx, cy + k); } else { g.moveTo(cx + k, cy); g.arc(cx, cy, k, 0, Math.PI * 2); } break; }
      case "rouages": if (r3 > .6) { const k = t * .5, n = 8; for (let j = 0; j <= n * 2; j++) { const a = j / (n * 2) * Math.PI * 2 + r1, rr = j % 2 ? k : k * .78; j ? g.lineTo(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr) : g.moveTo(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr); } g.moveTo(cx + k * .3, cy); g.arc(cx, cy, k * .3, 0, Math.PI * 2); } else { g.moveTo(cx + t * .08, cy); g.arc(cx, cy, t * .08, 0, Math.PI * 2); } break;
      case "cartes": break;                                       // symboles écrits après le tracé
      case "encre": { const k = t * (.25 + r3 * .4); g.moveTo(cx + k, cy); g.arc(cx, cy, k, 0, Math.PI * 2); if (r1 > .5) { g.moveTo(cx + k * 1.6 + k * .3, cy + k * .9); g.arc(cx + k * 1.6, cy + k * .9, k * .3, 0, Math.PI * 2); } break; }
      case "braises": { const k = t * (.06 + r3 * .1); g.moveTo(cx + k, cy); g.arc(cx, cy, k, 0, Math.PI * 2); break; }
    }
    if (F.motif === "cartes") { g.font = Math.round(t * 1.9) + "px serif"; g.fillText("♠♥♦♣"[Math.floor(r3 * 4)], cx - t * .6, cy + t * .6); }
  }
  if (["nuages", "bulles", "encre", "braises", "etoiles", "pepites", "feuilles"].includes(F.motif)) g.fill("nonzero");
  if (F.motif !== "cartes" && F.motif !== "nuages" && F.motif !== "braises" && F.motif !== "pepites") g.stroke();
  g.restore();
  if (F.parchemin) {                                          // bords de la feuille : vieux papier roussi
    const roux = T.sombre ? "rgba(120,70,25," : "rgba(205,135,55,", e = Math.min(70, Math.max(30, w * .05));
    [[0, 0, e, 0, 0, 0, e, h], [w, 0, w - e, 0, w - e, 0, e, h], [0, 0, 0, e, 0, 0, w, e], [0, h, 0, h - e, 0, h - e, w, e]].forEach(([ax, ay, bx, by, rx, ry, rw, rh]) => {
      const d = g.createLinearGradient(ax, ay, bx, by); d.addColorStop(0, roux + ".55)"); d.addColorStop(1, roux + "0)"); g.fillStyle = d; g.fillRect(rx, ry, rw, rh);
    });
  }
  const terres = sous ? D.cachees : D.pos;
  // ombre douce sous les terres, comme si elles flottaient un peu au-dessus de l'eau
  g.save(); g.beginPath();
  terres.forEach((v, k) => { const [x, y] = k.split(",").map(Number); if (visible(x, y)) g.rect(X(x), Y(y), s, sh); });
  g.shadowColor = T.sombre ? "rgba(0,0,0,.55)" : "rgba(30,50,40,.35)"; g.shadowBlur = Math.min(22, Math.max(4, s * .9)); g.shadowOffsetY = Math.min(8, s * .2);
  g.fillStyle = F.bord[i][1]; g.fill(); g.restore();
  // bord des terres : deux bandes autour des cartes (hauts-fonds, écume, brume…)
  [[.9, F.bord[i][0]], [.4, F.bord[i][1]]].forEach(([m, c]) => {
    const mx = s * m, my = sh * m, l = terres;
    g.fillStyle = c; g.beginPath();
    const rr = Math.min(mx, my) * 1.3;
    l.forEach((v, k) => { const [x, y] = k.split(",").map(Number); if (!visible(x, y)) return; g.moveTo(X(x) - mx + rr, Y(y) - my); g.roundRect ? g.roundRect(X(x) - mx, Y(y) - my, s + 2 * mx, sh + 2 * my, rr) : g.rect(X(x) - mx, Y(y) - my, s + 2 * mx, sh + 2 * my); });
    g.fill("nonzero");
  });
  // falaises : sous chaque carte qui n'a pas de terre en dessous, une tranche plus sombre donne du relief
  if (s >= 4) {
    const ep = Math.max(2, sh * .26);
    terres.forEach((v, k) => {
      const [x, y] = k.split(",").map(Number);
      if (!visible(x, y) || terres.has(x + "," + (y + 1))) return;
      g.fillStyle = carteCouleur(D.infos.get(sous ? v[0] : v), T.sombre); g.fillRect(X(x), Y(y + 1), s + .5, ep);
    });
    g.fillStyle = T.sombre ? "rgba(0,0,0,.5)" : "rgba(60,35,15,.42)"; g.beginPath();
    terres.forEach((v, k) => { const [x, y] = k.split(",").map(Number); if (visible(x, y) && !terres.has(x + "," + (y + 1))) g.rect(X(x), Y(y + 1), s + .5, ep); });
    g.fill();
  }
}
/* aspect peint des terres (dessin maison, aucune image) : touches de pinceau, lumière sur le haut des côtes, petits décors selon le terrain */
const CARTE_DECORS = { arbres: [0, 1, 2, 6, 28, 45, 46, 69, 79, 92, 93, 96, 102, 78], sapins: [42, 48, 49], rochers: [12, 26, 57, 66, 84, 86, 88], palmiers: [5, 30, 51, 95, 71],
  cactus: [61], maisons: [15, 18], bonta: [7], brakmar: [11], bonbons: [62], herbe: [8, 46], lave: [50], cristaux: [104, 55, 53] };
const CARTE_DECORS_SZ = { 32: "sufokia", 490: "palmiers", 56: "arbres", 6: "tombes", 896: "volcan", 31: "marais", 232: "marais", 233: "marais", 9: "mystere", 69: "arbres", 59: "tombes", 61: "tombes",
  600: "maisons", 601: "maisonsneige", 602: "neigeux", 603: "maisonsneige", 604: "sapins", 605: "arbremort", 606: "glacons", 608: "roc", 609: "arbremort",
  610: "ruines", 611: "volcan", 615: "neigeux", 834: "glacons", 902: "roc", 650: "maisons", 651: "neigeux", 652: "sapins" };
const CARTE_DENSES = { 69: 5, 9: 3, 59: 3, 61: 3, 6: 3, 601: 3, 603: 2, 608: 3, 902: 3, 606: 3, 604: 3, 652: 3, 609: 2 };     // décors par carte : forêt dense, cimetières
const CARTE_ILES = [6];                        // sous-zones séparées de la terre par un bras de mer (Cimetière d'Amakna)
const carteDecorDe = {};
Object.entries(CARTE_DECORS).forEach(([d, l]) => l.forEach(a => { carteDecorDe[a] = d; }));
/* ambiance relevée sur les captures fournies par l'utilisateur (nord et sud du continent, îles de l'est et de l'ouest) : couleurs et décors choisis à la main */
Object.assign(CARTE_TERRAINS, { 0: "#b4c23c", 8: "#bcc33f", 12: "#7b5a3b", 11: "#4b4452", 61: "#dba65a", 79: "#5d6a33", 86: "#4a3328", 93: "#3f4a3c", 57: "#d8c08e", 62: "#f0b7a8", 46: "#bcc23e", 6: "#4f6b2c", 104: "#e8d6a8" });
Object.assign(CARTE_TERRAINS_SZ, {
  519: "#b2ab86", 334: "#c9c25a", 33: "#3f5a28", 168: "#3a4f25", 169: "#5d7a30", 22: "#4f5a3a", 9: "#36303f", 1019: "#4b4a3a", 1017: "#7a6a3a",
  453: "#e8d08a", 454: "#b8c23c", 455: "#3d4a22", 457: "#4f5530", 471: "#4a4f2c", 472: "#3d5a26", 464: "#3d5a26", 451: "#e3cd8a", 465: "#d8c88e",
  943: "#433d40", 945: "#e9e4d6", 941: "#d4cc9c", 944: "#c9b48a", 942: "#5f7d34", 951: "#e2d3a8", 960: "#6a5a4a",
  873: "#d9a85a", 872: "#e6b86c", 874: "#d8c08e", 879: "#e0bf7c", 878: "#c99a58", 955: "#5a5f58", 952: "#6e7350",
  1031: "#34383b", 1026: "#e8ece9", 1029: "#3f4f32", 1024: "#b9a682", 1023: "#a89a7c", 969: "#3e2a22", 967: "#5a4636", 850: "#d8c08e",
  69: "#a9b53e", 23: "#c9a64c", 315: "#d1b05c", 11: "#b98f4a",
  10: "#c9c47a", 180: "#cfc8a0", 103: "#c2a860", 1: "#d8c79a", 479: "#9cc456", 485: "#b8c64a", 170: "#a7c24a", 5: "#bccd56", 482: "#4a7a32",
  4: "#5c8a38", 3: "#dcc65a", 12: "#a9c99c", 481: "#8fbf4a", 27: "#e2cf8e", 179: "#7d8a52", 8: "#9a7a4a", 277: "#a7814e", 276: "#8c7a50",
  95: "#dcd2b2", 30: "#cfc47e", 97: "#5f8a38", 98: "#d8c45a", 335: "#e3a76a", 173: "#b5c94e", 96: "#bba98a", 102: "#aaa697",
  182: "#cdbf7a", 235: "#c6bb5c", 234: "#4f7a3a", 231: "#93b85a", 253: "#b8743f", 230: "#6e6858", 275: "#4a6a40",
  522: "#6f4f33", 526: "#86643f", 57: "#7b5a3b", 517: "#80603e" });
Object.assign(CARTE_DECORS_SZ, { 69: "automne", 334: "palmiers", 33: "arbres", 168: "arbres", 169: "arbres", 22: "mystere", 1019: "mystere",
  453: "palmiers", 451: "palmiers", 455: "arbres", 472: "arbres", 457: "marais", 471: "marais", 465: "maisons",
  943: "volcan", 942: "arbres", 941: "palmiers", 944: "rochers", 951: "maisons", 945: "neigeux",
  873: "cactus", 872: "cactus", 878: "rochers", 879: "ruines", 955: "piliers", 952: "tombes", 1031: "piliers", 1026: "sapins", 1029: "arbres",
  1024: "ruines", 969: "volcan", 967: "brakmar", 850: "rochers", 1142: "palmiers", 1148: "ruines", 1146: "ruines", 1140: "palmiers", 1144: "palmiers",
  23: "dragoeufs", 315: "maisons", 11: "maisons",
  10: "maisons", 180: "maisons", 103: "tentes", 1: "maisons", 479: "arbres", 485: "herbe", 170: "fleurs", 5: "bouftous", 482: "arbres",
  4: "arbres", 3: "herbe", 68: "herbe", 12: "gelees", 481: "arbres", 27: "palmiers", 179: "arbremort", 8: "tentes", 277: "tentes", 276: "tentes",
  95: "maisons", 30: "maisons", 97: "arbres", 98: "herbe", 335: "rochers", 173: "herbe", 96: "rochers", 102: "tombes",
  182: "enclos", 235: "herbe", 234: "arbres", 231: "arbres", 253: "rochers", 230: "menhirs", 275: "bambous" });
Object.assign(CARTE_DENSES, { 234: 4, 275: 4, 230: 2, 95: 3, 30: 2, 97: 4, 102: 3, 23: 2, 315: 3, 11: 2, 10: 3, 180: 2, 1: 2, 482: 4, 4: 3, 12: 2, 8: 2, 277: 3, 276: 2, 5: 2 });
CARTE_DECORS_SZ[182] = "enclos";
Object.assign(CARTE_DENSES, { 33: 4, 168: 4, 455: 4, 472: 4, 942: 3, 1029: 4, 1026: 3, 1031: 3, 955: 2, 969: 3, 943: 2 });
/* grands motifs posés sur une sous-zone : crâne du Dédale du Dark Vlad, pyramide de la Cité Oubliée, arbre Hakam */
const CARTE_EMBLEMES = [{ sz: 1144, genre: "pyramide", t: 2.6 }, { sz: 9, genre: "crane", t: 2.4 }, { sz: 879, genre: "pyramide", t: 1.5 }, { sz: 464, genre: "arbre", t: 1.6 }];
function carteGriffes(g, D, s, sh, X, Y) {
  const cases = []; D.parSz.forEach((l, sz) => { if ((D.infos.get(sz) || {}).a === 104) cases.push(...l); });
  if (!cases.length) return;
  const mx = cases.reduce((a, p) => a + p[0], 0) / cases.length + .5, my = cases.reduce((a, p) => a + p[1], 0) / cases.length + .5;
  const rx = Math.max(...cases.map(([x]) => Math.abs(x + .5 - mx))) + 1.6, ry = Math.max(...cases.map(([, y]) => Math.abs(y + .5 - my))) + 1.6;
  const n = 15, griffes = [];
  for (let i = 0; i < n; i++) {
    const a = i / n * Math.PI * 2 + .2, gx = Math.floor(mx + Math.cos(a) * rx), gy = Math.floor(my + Math.sin(a) * ry);
    if (i % 5 === 3 || [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => D.pos.has((gx + dx) + "," + (gy + dy)))) continue;     // trouées, et jamais sur la terre
    const h = s * (1.6 + carteHasard(i, 7, 280) * 1.6) * (Math.sin(a) < 0 ? 1.25 : .8);
    griffes.push([X(mx + Math.cos(a) * rx), Y(my + Math.sin(a) * ry), h, s * (.45 + carteHasard(i, 9, 290) * .3), Math.cos(a)]);
  }
  griffes.sort((p, q) => p[1] - q[1]).forEach(([x, y, h, w, c]) => {
    const pointe = x - c * w * 1.2;                                    // la pointe se courbe vers l'intérieur
    g.fillStyle = "rgba(30,50,40,.25)"; g.beginPath(); g.ellipse(x + w * .3, y + w * .15, w * 1.2, w * .35, 0, 0, Math.PI * 2); g.fill();
    g.fillStyle = "#e8d0a6"; g.beginPath(); g.moveTo(x - w, y); g.quadraticCurveTo(x - w * .6, y - h * .6, pointe, y - h); g.quadraticCurveTo(x + w * .1, y - h * .45, x + w, y); g.closePath(); g.fill();
    g.fillStyle = "#c39d6e"; g.beginPath(); g.moveTo(x + w * .15, y); g.quadraticCurveTo(x + w * .1, y - h * .45, pointe, y - h); g.quadraticCurveTo(x + w * .4, y - h * .4, x + w, y); g.closePath(); g.fill();
    g.strokeStyle = "rgba(255,255,255,.85)"; g.lineWidth = Math.max(1, s * .05); g.beginPath(); g.moveTo(x - w, y); g.quadraticCurveTo(x - w * .6, y - h * .6, pointe, y - h); g.quadraticCurveTo(x + w * .1, y - h * .45, x + w, y); g.closePath(); g.stroke();
  });
}
function carteEmblemes(g, D, s, sh, X, Y) {
  if (s < 3) return;
  carteGriffes(g, D, s, sh, X, Y);
  CARTE_EMBLEMES.forEach(({ sz, genre, t }) => {
    const l = D.parSz.get(sz); if (!l || !l.length) return;
    const cx = X(l.reduce((a, p) => a + p[0], 0) / l.length) + s / 2, cy = Y(l.reduce((a, p) => a + p[1], 0) / l.length) + sh / 2, k = s * t;
    g.save();
    if (genre === "crane") {
      g.globalAlpha = .8; g.fillStyle = "#f3f1ea"; g.strokeStyle = "#2a2430"; g.lineWidth = Math.max(1, k * .04);
      [[-1, -1], [1, 1], [-1, 1], [1, -1]].forEach(([a, b]) => { g.beginPath(); g.ellipse(cx + a * k * .55, cy + k * .15 + b * k * .32, k * .17, k * .1, 0, 0, Math.PI * 2); g.fill(); g.stroke(); });
      g.beginPath(); g.moveTo(cx - k * .55, cy + k * .47); g.lineTo(cx + k * .55, cy - k * .17); g.moveTo(cx - k * .55, cy - k * .17); g.lineTo(cx + k * .55, cy + k * .47); g.lineWidth = k * .12; g.strokeStyle = "#f3f1ea"; g.stroke();
      g.lineWidth = Math.max(1, k * .04); g.strokeStyle = "#2a2430";
      g.beginPath(); g.arc(cx, cy - k * .15, k * .38, Math.PI * .85, Math.PI * 2.15); g.lineTo(cx + k * .22, cy + k * .2); g.lineTo(cx - k * .22, cy + k * .2); g.closePath(); g.fill(); g.stroke();
      g.fillStyle = "#2a2430"; [-1, 1].forEach(a => { g.beginPath(); g.ellipse(cx + a * k * .15, cy - k * .12, k * .1, k * .12, 0, 0, Math.PI * 2); g.fill(); });
      g.beginPath(); g.moveTo(cx, cy + k * .02); g.lineTo(cx - k * .05, cy + k * .1); g.lineTo(cx + k * .05, cy + k * .1); g.fill();
    } else if (genre === "pyramide") {
      g.fillStyle = "rgba(40,30,15,.3)"; g.beginPath(); g.ellipse(cx + k * .15, cy + k * .05, k * .7, k * .18, 0, 0, Math.PI * 2); g.fill();
      g.fillStyle = "#e7c98a"; g.beginPath(); g.moveTo(cx - k * .6, cy); g.lineTo(cx, cy - k * .8); g.lineTo(cx, cy + k * .05); g.closePath(); g.fill();
      g.fillStyle = "#b88a4e"; g.beginPath(); g.moveTo(cx, cy - k * .8); g.lineTo(cx + k * .6, cy); g.lineTo(cx, cy + k * .05); g.closePath(); g.fill();
      g.fillStyle = "#c0522e"; g.beginPath(); g.moveTo(cx, cy - k * .8); g.lineTo(cx - k * .14, cy - k * .61); g.lineTo(cx + k * .14, cy - k * .61); g.closePath(); g.fill();
      g.strokeStyle = "#6e4f28"; g.lineWidth = Math.max(.8, k * .025); g.beginPath(); g.moveTo(cx - k * .6, cy); g.lineTo(cx, cy - k * .8); g.lineTo(cx + k * .6, cy); g.stroke();
    } else {
      g.fillStyle = "#6b4a2a"; g.fillRect(cx - k * .1, cy - k * .6, k * .2, k * .65);
      [[0, -.95, .55, "#2f4f22"], [-.35, -.75, .38, "#3b5e28"], [.35, -.8, .4, "#3b5e28"], [-.1, -1.15, .3, "#58823a"]].forEach(([a, b, rr, c]) => { g.fillStyle = c; g.beginPath(); g.arc(cx + a * k, cy + b * k, rr * k, 0, Math.PI * 2); g.fill(); });
    }
    g.restore();
  });
}
function carteHslDe(info, sombre, dl) {
  const c = carteCouleur(info, sombre), m = c.match(/hsl\((\d+),(\d+)%,(\d+)%\)/);
  return m ? "hsl(" + m[1] + "," + m[2] + "%," + Math.max(4, Math.min(97, Number(m[3]) + dl)) + "%)" : c;
}
function cartePeindre(g, D, T, s, sh, X, Y, visible) {
  if (s < 6) return;
  const lum = T.sombre ? 8 : 10;
  // touches de pinceau : deux taches douces par carte, l'une plus claire, l'autre plus foncée
  D.parSz.forEach((l, sz) => {
    const info = D.infos.get(sz);
    [[lum, 1], [-lum, 2]].forEach(([dl, n]) => {
      g.fillStyle = carteHslDe(info, T.sombre, dl); g.globalAlpha = .3; g.beginPath();
      l.forEach(([x, y]) => {
        if (!visible(x, y)) return;
        const r1 = carteHasard(x, y, n * 7), r2 = carteHasard(x, y, n * 7 + 1), r3 = carteHasard(x, y, n * 7 + 2);
        const cx = X(x) + s * (.15 + r1 * .7), cy = Y(y) + sh * (.15 + r2 * .7), rx = s * (.18 + r3 * .22), ry = sh * (.16 + r3 * .2);
        g.moveTo(cx + rx, cy); g.ellipse(cx, cy, rx, ry, r1 * Math.PI, 0, Math.PI * 2);
      });
      g.fill();
    });
  });
  g.globalAlpha = 1;
  // lumière sur le haut des côtes (bord sans terre au-dessus)
  g.fillStyle = T.sombre ? "rgba(255,255,255,.1)" : "rgba(255,255,240,.35)"; g.beginPath();
  D.pos.forEach((sz, k) => { const [x, y] = k.split(",").map(Number); if (visible(x, y) && !D.pos.has(x + "," + (y - 1))) g.rect(X(x), Y(y), s + .5, Math.max(1.5, sh * .12)); });
  g.fill();
  if (s < 16) return;
  // petits décors : un ou deux par carte, toujours au même endroit
  D.parSz.forEach((l, sz) => {
    const info = D.infos.get(sz), type = CARTE_DECORS_SZ[sz] || carteDecorDe[info.a];
    if (!type) return;
    const fonce = carteHslDe(info, T.sombre, T.sombre ? -10 : -26), clair = carteHslDe(info, T.sombre, T.sombre ? 14 : 18);
    l.forEach(([x, y]) => {
      if (!visible(x, y)) return;
      const dense = CARTE_DENSES[sz], nb = dense || (carteHasard(x, y, 30) > .55 ? 2 : 1);
      for (let j = 0; j < nb; j++) {
        if (!dense && carteHasard(x, y, 40 + j) < .25) continue;
        const cx = X(x) + s * (.2 + carteHasard(x, y, 50 + j) * .6), cy = Y(y) + sh * (.3 + carteHasard(x, y, 60 + j) * .55), k = Math.min(s, 46) * (.13 + carteHasard(x, y, 70 + j) * .07);
        carteDecor(g, type, cx, cy, k, fonce, clair, T);
      }
    });
  });
}
function carteDecor(g, type, x, y, k, fonce, clair, T) {
  const ombre = T.sombre ? "rgba(0,0,0,.35)" : "rgba(40,30,10,.22)";
  g.fillStyle = ombre; g.beginPath(); g.ellipse(x, y + k * .15, k * .9, k * .3, 0, 0, Math.PI * 2); g.fill();
  if (type === "arbres") {
    g.fillStyle = "#6b4a2a"; g.fillRect(x - k * .12, y - k * .5, k * .24, k * .55);
    g.fillStyle = fonce; g.beginPath(); g.arc(x, y - k * .9, k * .62, 0, Math.PI * 2); g.fill();
    g.fillStyle = clair; g.beginPath(); g.arc(x - k * .2, y - k * 1.08, k * .28, 0, Math.PI * 2); g.fill();
  } else if (type === "sapins") {
    g.fillStyle = "#3f6a55"; g.beginPath(); g.moveTo(x, y - k * 1.7); g.lineTo(x + k * .6, y - k * .1); g.lineTo(x - k * .6, y - k * .1); g.closePath(); g.fill();
    g.fillStyle = "#f4f8fb"; g.beginPath(); g.moveTo(x, y - k * 1.7); g.lineTo(x + k * .28, y - k * 1); g.lineTo(x - k * .28, y - k * 1); g.closePath(); g.fill();
  } else if (type === "rochers") {
    g.fillStyle = fonce; g.beginPath(); g.moveTo(x - k * .7, y); g.lineTo(x - k * .4, y - k * .7); g.lineTo(x + k * .2, y - k * .9); g.lineTo(x + k * .7, y - k * .2); g.lineTo(x + k * .6, y); g.closePath(); g.fill();
    g.fillStyle = clair; g.beginPath(); g.moveTo(x - k * .4, y - k * .7); g.lineTo(x + k * .2, y - k * .9); g.lineTo(x, y - k * .45); g.closePath(); g.fill();
  } else if (type === "palmiers") {
    g.strokeStyle = "#8a6a3a"; g.lineWidth = Math.max(1, k * .16); g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + k * .3, y - k * .6, x + k * .1, y - k * 1.2); g.stroke();
    g.fillStyle = "#4f8f3a"; [-2.6, -1.9, -1.2, -.5].forEach(a => { g.beginPath(); g.ellipse(x + k * .1 + Math.cos(a) * k * .45, y - k * 1.2 + Math.sin(a) * k * .25, k * .5, k * .14, a, 0, Math.PI * 2); g.fill(); });
  } else if (type === "cactus") {
    g.fillStyle = "#5f8f4a"; g.fillRect(x - k * .14, y - k * 1.1, k * .28, k * 1.1); g.fillRect(x - k * .5, y - k * .7, k * .2, k * .4); g.fillRect(x - k * .5, y - k * .5, k * .4, k * .14);
  } else if (type === "maisons") {
    g.fillStyle = clair; g.fillRect(x - k * .5, y - k * .7, k, k * .7);
    g.fillStyle = fonce; g.beginPath(); g.moveTo(x - k * .65, y - k * .65); g.lineTo(x, y - k * 1.25); g.lineTo(x + k * .65, y - k * .65); g.closePath(); g.fill();
  } else if (type === "sufokia") {
    g.fillStyle = "#fbf8f0"; g.fillRect(x - k * .5, y - k * .8, k, k * .8);
    g.fillStyle = "#3aa7b8"; g.beginPath(); g.arc(x, y - k * .8, k * .5, Math.PI, 0); g.fill();
    g.strokeStyle = "rgba(90,80,60,.6)"; g.lineWidth = Math.max(.6, k * .06); g.strokeRect(x - k * .5, y - k * .8, k, k * .8);
  } else if (type === "herbe") {             // touffes d'herbe et petit buisson
    g.strokeStyle = fonce; g.lineWidth = Math.max(.8, k * .1); g.lineCap = "round"; g.beginPath();
    [-.3, 0, .3].forEach((dx, j) => { g.moveTo(x + dx * k, y); g.lineTo(x + dx * k * 1.5, y - k * (.45 + j % 2 * .2)); }); g.stroke();
    if (carteHasard(Math.round(x), Math.round(y), 270) > .6) { g.fillStyle = fonce; g.beginPath(); g.arc(x + k * .6, y - k * .25, k * .3, 0, Math.PI * 2); g.fill(); g.fillStyle = clair; g.beginPath(); g.arc(x + k * .52, y - k * .35, k * .12, 0, Math.PI * 2); g.fill(); }
  } else if (type === "automne") {            // arbre aux feuilles rousses
    g.fillStyle = "#6b4a2a"; g.fillRect(x - k * .12, y - k * .5, k * .24, k * .55);
    g.fillStyle = "#b8492a"; g.beginPath(); g.arc(x, y - k * .9, k * .55, 0, Math.PI * 2); g.fill();
    g.fillStyle = "#e08a3a"; g.beginPath(); g.arc(x - k * .18, y - k * 1.05, k * .26, 0, Math.PI * 2); g.fill();
  } else if (type === "bonta") {              // maison blanche au toit bleu
    g.fillStyle = "#f4f1e8"; g.fillRect(x - k * .5, y - k * .6, k, k * .6);
    g.fillStyle = "#3d6fb0"; g.beginPath(); g.moveTo(x - k * .62, y - k * .55); g.lineTo(x, y - k * 1.15); g.lineTo(x + k * .62, y - k * .55); g.closePath(); g.fill();
    g.strokeStyle = "rgba(40,50,80,.5)"; g.lineWidth = .8; g.strokeRect(x - k * .5, y - k * .6, k, k * .6);
  } else if (type === "brakmar") {            // maison sombre aux fenêtres rougeoyantes
    g.fillStyle = "#2f2a33"; g.fillRect(x - k * .5, y - k * .6, k, k * .6);
    g.fillStyle = "#7a2b28"; g.beginPath(); g.moveTo(x - k * .6, y - k * .55); g.lineTo(x, y - k * 1.2); g.lineTo(x + k * .6, y - k * .55); g.closePath(); g.fill();
    g.fillStyle = "#ffb347"; g.fillRect(x - k * .3, y - k * .42, k * .16, k * .16); g.fillRect(x + k * .12, y - k * .42, k * .16, k * .16);
  } else if (type === "bonbons") {            // Nimotopia : petites maisons roses
    g.fillStyle = "#fbe3d9"; g.fillRect(x - k * .45, y - k * .55, k * .9, k * .55);
    g.fillStyle = "#e86a8c"; g.beginPath(); g.arc(x, y - k * .55, k * .5, Math.PI, 0); g.fill();
  } else if (type === "piliers") {            // aiguilles de roche sombre
    [[-.35, 1.3], [.1, 1.8], [.45, 1.1]].forEach(([dx, h]) => {
      const bx = x + dx * k;
      g.fillStyle = "#2c3033"; g.beginPath(); g.moveTo(bx - k * .2, y); g.lineTo(bx - k * .14, y - k * h); g.quadraticCurveTo(bx, y - k * (h + .3), bx + k * .14, y - k * h); g.lineTo(bx + k * .2, y); g.closePath(); g.fill();
      g.fillStyle = "#5b6166"; g.fillRect(bx - k * .12, y - k * h, k * .08, k * h * .8);
    });
  } else if (type === "enclos") {            // enclos d'élevage : barrière de bois et petite grange
    g.strokeStyle = "#7a5a34"; g.lineWidth = Math.max(.8, k * .08); g.strokeRect(x - k * .8, y - k * .5, k * 1.6, k * .7);
    g.fillStyle = "#b5523b"; g.beginPath(); g.moveTo(x - k * .3, y - k * .3); g.lineTo(x, y - k * .75); g.lineTo(x + k * .3, y - k * .3); g.closePath(); g.fill();
    g.fillStyle = "#d9c49a"; g.fillRect(x - k * .25, y - k * .3, k * .5, k * .35);
  } else if (type === "menhirs") {            // pierres levées et ossements
    [[-.35, 1.1], [.2, .8]].forEach(([dx, h]) => { const bx = x + dx * k; g.fillStyle = "#8d877a"; g.beginPath(); g.moveTo(bx - k * .18, y); g.lineTo(bx - k * .14, y - k * h); g.quadraticCurveTo(bx, y - k * (h + .2), bx + k * .14, y - k * h); g.lineTo(bx + k * .18, y); g.closePath(); g.fill(); g.strokeStyle = "#4f4a40"; g.lineWidth = .8; g.stroke(); });
    g.strokeStyle = "#f1ece0"; g.lineWidth = Math.max(1, k * .1); g.lineCap = "round"; g.beginPath(); g.moveTo(x + k * .4, y - k * .05); g.lineTo(x + k * .8, y - k * .2); g.stroke();
  } else if (type === "bambous") {            // tiges de bambou
    [-.3, 0, .3].forEach((dx, j) => {
      const bx = x + dx * k, h = k * (1.1 + j % 2 * .4);
      g.strokeStyle = "#6f8f3a"; g.lineWidth = Math.max(1, k * .12); g.beginPath(); g.moveTo(bx, y); g.lineTo(bx, y - h); g.stroke();
      g.fillStyle = "#8fb54a"; g.beginPath(); g.ellipse(bx + k * .15, y - h * .8, k * .2, k * .07, -.5, 0, Math.PI * 2); g.fill();
    });
  } else if (type === "dragoeufs") {
    if (carteHasard(Math.round(x), Math.round(y), 300) > .5) carteDecor(g, "arbremort", x, y, k, "#6e5636", clair, T);
    else { g.fillStyle = "#9d9384"; g.beginPath(); g.ellipse(x, y - k * .3, k * .5, k * .38, 0, 0, Math.PI * 2); g.fill(); g.fillStyle = "#c9c0b0"; g.beginPath(); g.ellipse(x - k * .15, y - k * .45, k * .2, k * .13, 0, 0, Math.PI * 2); g.fill(); }
  } else if (type === "tentes") {            // tente de campement
    g.fillStyle = "#b08a52"; g.beginPath(); g.moveTo(x - k * .6, y); g.lineTo(x, y - k * .9); g.lineTo(x + k * .6, y); g.closePath(); g.fill();
    g.fillStyle = "#7a5a34"; g.beginPath(); g.moveTo(x, y - k * .9); g.lineTo(x + k * .6, y); g.lineTo(x + k * .1, y); g.closePath(); g.fill();
    g.fillStyle = "#3a2a1a"; g.beginPath(); g.moveTo(x - k * .12, y); g.lineTo(x, y - k * .4); g.lineTo(x + k * .12, y); g.closePath(); g.fill();
  } else if (type === "bouftous") {           // bouftous qui paissent
    [[-.3, 0], [.35, -.15]].forEach(([dx, dy]) => {
      const bx = x + dx * k, by = y + dy * k;
      g.fillStyle = "#fbf8ef"; [[-.15, 0], [.12, -.05], [0, -.15]].forEach(([a, b]) => { g.beginPath(); g.arc(bx + a * k, by - k * .25 + b * k, k * .2, 0, Math.PI * 2); g.fill(); });
      g.fillStyle = "#5a4636"; g.beginPath(); g.arc(bx + k * .3, by - k * .25, k * .1, 0, Math.PI * 2); g.fill();
    });
  } else if (type === "gelees") {             // gelées colorées
    [["#e86a8c", -.3, 0], ["#5fa8e0", .25, -.1], ["#8fd35a", 0, .1]].forEach(([c, dx, dy]) => {
      const bx = x + dx * k, by = y + dy * k;
      g.fillStyle = c; g.beginPath(); g.ellipse(bx, by - k * .15, k * .22, k * .17, 0, Math.PI, 0); g.lineTo(bx + k * .22, by); g.lineTo(bx - k * .22, by); g.closePath(); g.fill();
      g.fillStyle = "rgba(255,255,255,.7)"; g.beginPath(); g.arc(bx - k * .07, by - k * .2, k * .05, 0, Math.PI * 2); g.fill();
    });
  } else if (type === "fleurs") {             // herbe fleurie
    carteDecor(g, "herbe", x, y, k, fonce, clair, T);
    ["#f2d24a", "#e86a5a", "#f4f1e8"].forEach((c, j) => { g.fillStyle = c; g.beginPath(); g.arc(x + (j - 1) * k * .4, y - k * (.5 + j % 2 * .15), k * .1, 0, Math.PI * 2); g.fill(); });
  } else if (type === "neigeux") {           // arbre nu couvert de givre
    g.strokeStyle = "#6c6256"; g.lineWidth = Math.max(1, k * .14); g.lineCap = "round"; g.beginPath();
    g.moveTo(x, y); g.lineTo(x, y - k * 1.1); g.moveTo(x, y - k * .6); g.lineTo(x - k * .35, y - k * .95); g.moveTo(x, y - k * .8); g.lineTo(x + k * .35, y - k * 1.15); g.stroke();
    g.fillStyle = "#ffffff"; [[0, -1.15], [-.35, -.98], [.35, -1.18]].forEach(([a, b]) => { g.beginPath(); g.arc(x + a * k, y + b * k, k * .16, 0, Math.PI * 2); g.fill(); });
  } else if (type === "arbremort") {          // arbre pétrifié, gris ou brun
    g.strokeStyle = fonce; g.lineWidth = Math.max(1, k * .18); g.lineCap = "round"; g.beginPath();
    g.moveTo(x, y); g.lineTo(x + k * .05, y - k * 1.2); g.moveTo(x + k * .02, y - k * .55); g.lineTo(x - k * .45, y - k * .9); g.moveTo(x + k * .04, y - k * .85); g.lineTo(x + k * .42, y - k * 1.1); g.stroke();
    g.fillStyle = "#f6f7f5"; g.beginPath(); g.arc(x + k * .05, y - k * 1.22, k * .13, 0, Math.PI * 2); g.fill();
  } else if (type === "glacons") {            // blocs de glace bleue
    [[-.35, 0, .55], [.3, -.1, .45]].forEach(([dx, dy, t]) => {
      const bx = x + dx * k, by = y + dy * k, w = k * t;
      g.fillStyle = "#7fb4d6"; g.fillRect(bx - w / 2, by - w, w, w);
      g.fillStyle = "#cfe8f6"; g.beginPath(); g.moveTo(bx - w / 2, by - w); g.lineTo(bx - w / 4, by - w * 1.3); g.lineTo(bx + w * .75, by - w * 1.3); g.lineTo(bx + w / 2, by - w); g.closePath(); g.fill();
      g.fillStyle = "#5d93b8"; g.beginPath(); g.moveTo(bx + w / 2, by); g.lineTo(bx + w / 2, by - w); g.lineTo(bx + w * .75, by - w * 1.3); g.lineTo(bx + w * .75, by - w * .3); g.closePath(); g.fill();
    });
  } else if (type === "roc") {                // falaises en blocs sombres, dessus clair
    [[-.3, .05, .7, 1], [.35, -.05, .55, .8]].forEach(([dx, dy, t, h]) => {
      const bx = x + dx * k, by = y + dy * k, w = k * t, hh = k * h;
      g.fillStyle = "#353b3e"; g.fillRect(bx - w / 2, by - hh, w, hh);
      g.fillStyle = "#6f777b"; g.fillRect(bx - w / 2, by - hh - w * .3, w, w * .3);
      g.fillStyle = "#262b2d"; g.fillRect(bx + w * .2, by - hh, w * .3, hh);
    });
  } else if (type === "ruines") {             // colonnes et pans de mur en ruine
    g.fillStyle = "#cdbf98"; g.fillRect(x - k * .5, y - k * .9, k * .22, k * .9); g.fillRect(x + k * .25, y - k * .6, k * .22, k * .6); g.fillRect(x - k * .5, y - k * .25, k, k * .25);
    g.strokeStyle = "#6d6248"; g.lineWidth = .8; g.strokeRect(x - k * .5, y - k * .9, k * .22, k * .9); g.strokeRect(x + k * .25, y - k * .6, k * .22, k * .6);
  } else if (type === "maisonsneige") {       // maison de pierre au toit enneigé
    g.fillStyle = "#b9ad98"; g.fillRect(x - k * .5, y - k * .6, k, k * .6);
    g.fillStyle = "#7a5a44"; g.fillRect(x - k * .12, y - k * .35, k * .24, k * .35);
    g.fillStyle = "#fbfcfd"; g.beginPath(); g.moveTo(x - k * .65, y - k * .55); g.lineTo(x, y - k * 1.05); g.lineTo(x + k * .65, y - k * .55); g.closePath(); g.fill();
    g.strokeStyle = "rgba(80,90,100,.5)"; g.lineWidth = .8; g.stroke();
  } else if (type === "tombes") {
    g.fillStyle = "#8f8b82"; g.beginPath(); g.moveTo(x - k * .3, y); g.lineTo(x - k * .3, y - k * .6); g.arc(x, y - k * .6, k * .3, Math.PI, 0); g.lineTo(x + k * .3, y); g.closePath(); g.fill();
    g.strokeStyle = "#5e5a52"; g.lineWidth = Math.max(.6, k * .08); g.beginPath(); g.moveTo(x, y - k * .75); g.lineTo(x, y - k * .25); g.moveTo(x - k * .14, y - k * .58); g.lineTo(x + k * .14, y - k * .58); g.stroke();
  } else if (type === "champs") {
    g.strokeStyle = fonce; g.lineWidth = Math.max(1, k * .12); g.beginPath();
    for (let j = -1; j <= 1; j++) { g.moveTo(x - k * .8, y - k * .3 + j * k * .3); g.lineTo(x + k * .8, y - k * .45 + j * k * .3); }
    g.stroke();
  } else if (type === "marais") {              // roseaux, arbre mort et brume basse
    const b = g.createRadialGradient(x, y - k * .4, 0, x, y - k * .4, k * 1.8); b.addColorStop(0, "rgba(220,230,200,.35)"); b.addColorStop(1, "rgba(220,230,200,0)");
    g.fillStyle = b; g.fillRect(x - k * 1.8, y - k * 2.2, k * 3.6, k * 3.6);
    if (carteHasard(Math.round(x), Math.round(y), 260) > .5) {
      g.strokeStyle = "#4b3d2a"; g.lineWidth = Math.max(1, k * .14); g.lineCap = "round"; g.beginPath();
      g.moveTo(x, y); g.lineTo(x + k * .05, y - k * 1.2); g.moveTo(x + k * .02, y - k * .7); g.lineTo(x - k * .45, y - k * 1.05); g.moveTo(x + k * .04, y - k * .95); g.lineTo(x + k * .4, y - k * 1.3); g.stroke();
    } else {
      g.strokeStyle = "#3f5a2a"; g.lineWidth = Math.max(.8, k * .08); g.lineCap = "round"; g.beginPath();
      [-.35, -.1, .15, .38].forEach((dx, j) => { g.moveTo(x + dx * k, y); g.lineTo(x + dx * k * 1.3, y - k * (.8 + j % 2 * .3)); }); g.stroke();
      g.fillStyle = "#6b4a2a"; [-.35, .15].forEach((dx, j) => { g.beginPath(); g.ellipse(x + dx * k * 1.3, y - k * (.8 + j % 2 * .3), k * .07, k * .18, 0, 0, Math.PI * 2); g.fill(); });
    }
  } else if (type === "mystere") {             // arbres tordus, lueurs violettes, brouillard
    const b = g.createRadialGradient(x, y - k * .5, 0, x, y - k * .5, k * 2); b.addColorStop(0, "rgba(150,110,200,.28)"); b.addColorStop(1, "rgba(60,40,80,0)");
    g.fillStyle = b; g.fillRect(x - k * 2, y - k * 2.5, k * 4, k * 4);
    g.strokeStyle = "#1f1a26"; g.lineWidth = Math.max(1, k * .16); g.lineCap = "round"; g.beginPath();
    g.moveTo(x, y); g.quadraticCurveTo(x - k * .3, y - k * .6, x + k * .1, y - k * 1.2); g.moveTo(x - k * .05, y - k * .7); g.quadraticCurveTo(x - k * .5, y - k * .8, x - k * .6, y - k * 1.2);
    g.moveTo(x + k * .05, y - k * .95); g.quadraticCurveTo(x + k * .5, y - k * 1, x + k * .55, y - k * 1.35); g.stroke();
    g.fillStyle = "rgba(200,170,255,.8)"; g.beginPath(); g.arc(x + k * .7, y - k * .5, k * .09, 0, Math.PI * 2); g.arc(x - k * .6, y - k * .3, k * .07, 0, Math.PI * 2); g.fill();
  } else if (type === "volcan") {             // coulée de lave qui rougeoie, fissures et fumerolle
    const d = g.createRadialGradient(x, y - k * .3, 0, x, y - k * .3, k * 1.3); d.addColorStop(0, "rgba(255,200,70,.95)"); d.addColorStop(.5, "rgba(240,100,30,.7)"); d.addColorStop(1, "rgba(150,30,20,0)");
    g.fillStyle = d; g.beginPath(); g.ellipse(x, y - k * .3, k * 1.3, k * .8, 0, 0, Math.PI * 2); g.fill();
    g.strokeStyle = "#ff9a2e"; g.lineWidth = Math.max(1, k * .13); g.beginPath(); g.moveTo(x - k * 1.1, y - k * .1); g.lineTo(x - k * .4, y - k * .5); g.lineTo(x + k * .1, y - k * .15); g.lineTo(x + k, y - k * .55); g.stroke();
    g.fillStyle = "rgba(120,110,110,.35)"; g.beginPath(); g.arc(x + k * .3, y - k * 1.4, k * .3, 0, Math.PI * 2); g.arc(x + k * .55, y - k * 1.8, k * .22, 0, Math.PI * 2); g.fill();
  } else if (type === "lave") {
    g.strokeStyle = "#ff8a2a"; g.lineWidth = Math.max(1, k * .14); g.beginPath(); g.moveTo(x - k * .8, y - k * .2); g.lineTo(x - k * .2, y - k * .5); g.lineTo(x + k * .1, y - k * .1); g.lineTo(x + k * .8, y - k * .4); g.stroke();
  } else if (type === "cristaux") {
    g.fillStyle = clair; g.beginPath(); g.moveTo(x, y - k * 1.3); g.lineTo(x + k * .3, y - k * .2); g.lineTo(x - k * .3, y - k * .2); g.closePath(); g.fill();
    g.fillStyle = fonce; g.beginPath(); g.moveTo(x, y - k * 1.3); g.lineTo(x + k * .3, y - k * .2); g.lineTo(x, y - k * .2); g.closePath(); g.fill();
  }
}
/* remparts des villes (dessin maison) : un mur de pierre crénelé autour de leurs sous-zones, une tour à chaque angle */
const CARTE_VILLES = [[95], [30], [180], [466], [973, 974, 975, 976], [977, 978, 980, 982], [601], [611]];      // Astrub, Tainéla, Château d'Amakna, Village côtier, Bonta, Brâkmar
function carteRemparts(g, s, sh, X, Y, visible) {
  if (s < 4) return;
  const ep = Math.max(2, Math.min(7, s * .13)), pierre = "#cfc6b2", joint = "#6e6252", ombre = "rgba(40,30,20,.35)";
  CARTE_VILLES.forEach(ids => {
    const cases = carteCasesDe(new Set(ids));
    if (!cases.size) return;
    const dans = (x, y) => cases.has(carteCle(x, y)), segs = [], coins = new Map();
    cases.forEach(k => {
      const [x, y] = k.split(",").map(Number);
      // [x1, y1, x2, y2, dx, dy] : bord et direction de l'extérieur
      if (!dans(x + 1, y)) segs.push([x + 1, y, x + 1, y + 1, 1, 0]);
      if (!dans(x - 1, y)) segs.push([x, y, x, y + 1, -1, 0]);
      if (!dans(x, y + 1)) segs.push([x, y + 1, x + 1, y + 1, 0, 1]);
      if (!dans(x, y - 1)) segs.push([x, y, x + 1, y, 0, -1]);
    });
    segs.forEach(([a, b, c, d, dx]) => [[a, b], [c, d]].forEach(([px, py]) => { const k = px + "," + py, v = coins.get(k) || { h: 0, v: 0 }; v[dx ? "v" : "h"]++; coins.set(k, v); }));
    const vu = ([a, b, c, d]) => visible(Math.min(a, c), Math.min(b, d)) || visible(Math.min(a, c) - 1, Math.min(b, d) - 1);
    const trace = (couleur, largeur, dy) => { g.beginPath(); segs.forEach(sg => { if (!vu(sg)) return; g.moveTo(X(sg[0]), Y(sg[1]) + dy); g.lineTo(X(sg[2]), Y(sg[3]) + dy); }); g.strokeStyle = couleur; g.lineWidth = largeur; g.lineCap = "square"; g.stroke(); };
    trace(ombre, ep + 2, ep * .5);                     // ombre portée
    trace(joint, ep + 2, 0);                           // contour sombre
    trace(pierre, ep, 0);                              // pierre
    if (s >= 12) {                                     // créneaux, côté extérieur
      const m = Math.max(2, ep * .7), n = Math.max(2, Math.round(s / (m * 2.6)));
      g.fillStyle = pierre; g.strokeStyle = joint; g.lineWidth = 1; g.beginPath();
      segs.forEach(sg => {
        if (!vu(sg)) return;
        const [a, b, c, d, dx, dy] = sg;
        for (let j = 0; j < n; j++) {
          const t = (j + .5) / n, px = X(a + (c - a) * t), py = Y(b + (d - b) * t), ox = dx * (ep / 2 + m / 2), oy = dy * (ep / 2 + m / 2);
          g.rect(px + ox - m / 2, py + oy - m / 2, m, m);
        }
      });
      g.fill(); g.stroke();
    }
    // tours aux angles (là où un bord horizontal rencontre un bord vertical)
    const r = Math.max(2.5, Math.min(10, ep * 1.25));
    coins.forEach((v, k) => {
      if (!v.h || !v.v) return;
      const [px, py] = k.split(",").map(Number);
      if (!visible(px, py) && !visible(px - 1, py - 1)) return;
      const cx = X(px), cy = Y(py);
      g.fillStyle = ombre; g.beginPath(); g.ellipse(cx, cy + r * .5, r * 1.1, r * .7, 0, 0, Math.PI * 2); g.fill();
      g.fillStyle = pierre; g.strokeStyle = joint; g.lineWidth = 1.2; g.beginPath(); g.arc(cx, cy, r, 0, Math.PI * 2); g.fill(); g.stroke();
      if (s >= 12) { g.fillStyle = "#b5523b"; g.beginPath(); g.moveTo(cx - r * .8, cy - r * .2); g.lineTo(cx, cy - r * 1.9); g.lineTo(cx + r * .8, cy - r * .2); g.closePath(); g.fill(); g.stroke(); }
    });
  });
}
/* points d'eau (dessin maison) : lacs, mares des marais, rivière, petites mares dans les prairies et oasis */
const CARTE_EAUX = { lac: [1119, 1137], geles: [615, 606], mares: [231], etangs: [56, 941], marais: [31, 232, 233, 457, 471], riviere: [479], canaux: [32] };
const CARTE_EAU_GELEE = new Set([615]), CARTE_MARES_RARES = new Set([0, 61]);      // lac gelé de Frigost ; mares d'Amakna et oasis de Saharach
function carteEaux(g, D, s, sh, X, Y, visible) {
  if (s < 5) return;
  const eau = "#4fa9c9", eauClair = "#8fd3e6", gele = "#a9dff0", geleClair = "#e4f7fc", vase = "#5d7d5a", vaseClair = "#86a77a", bord = "rgba(40,70,60,.45)";
  const flaque = (cx, cy, rx, ry, a, fond, reflet) => {
    g.fillStyle = bord; g.beginPath(); g.ellipse(cx, cy + ry * .12, rx * 1.08, ry * 1.12, a, 0, Math.PI * 2); g.fill();
    g.fillStyle = fond; g.beginPath(); g.ellipse(cx, cy, rx, ry, a, 0, Math.PI * 2); g.fill();
    g.fillStyle = reflet; g.beginPath(); g.ellipse(cx - rx * .25, cy - ry * .3, rx * .35, ry * .18, a, 0, Math.PI * 2); g.fill();
  };
  // lacs : une étendue d'eau qui se prolonge d'une carte à l'autre, avec une rive tout autour
  CARTE_EAUX.lac.forEach(sz => {
    const l = D.parSz.get(sz); if (!l) return;
    const ici = new Set(l.map(([x, y]) => carteCle(x, y))), dans = (x, y) => ici.has(carteCle(x, y)), m = .2;
    const fond = CARTE_EAU_GELEE.has(sz) ? gele : eau, reflet = CARTE_EAU_GELEE.has(sz) ? geleClair : eauClair;
    const forme = (marge) => { g.beginPath(); l.forEach(([x, y]) => {
      if (!visible(x, y)) return;
      const x0 = X(x) + (dans(x - 1, y) ? 0 : s * marge), x1 = X(x + 1) - (dans(x + 1, y) ? 0 : s * marge), y0 = Y(y) + (dans(x, y - 1) ? 0 : sh * marge), y1 = Y(y + 1) - (dans(x, y + 1) ? 0 : sh * marge);
      const n = dans(x, y - 1), so = dans(x, y + 1), o = dans(x - 1, y), e = dans(x + 1, y), rr = Math.min(s, sh) * .35;
      g.moveTo(x0, y0); g.roundRect ? g.roundRect(x0, y0, x1 - x0 + .5, y1 - y0 + .5, [!n && !o ? rr : 0, !n && !e ? rr : 0, !so && !e ? rr : 0, !so && !o ? rr : 0]) : g.rect(x0, y0, x1 - x0 + .5, y1 - y0 + .5);
    }); };
    g.fillStyle = "rgba(235,225,190,.75)"; forme(m * .45); g.fill();              // rive de sable
    g.fillStyle = fond; forme(m); g.fill();
    if (s >= 10) { g.strokeStyle = reflet; g.lineWidth = Math.max(1, s / 22); g.lineCap = "round"; g.beginPath();
      l.forEach(([x, y]) => { if (!visible(x, y) || carteHasard(x, y, 90) < .5) return; const cx = X(x) + s * (.3 + carteHasard(x, y, 91) * .4), cy = Y(y) + sh * (.3 + carteHasard(x, y, 92) * .4), k = s * .14;
        g.moveTo(cx - k, cy); g.quadraticCurveTo(cx, cy - k * .5, cx + k, cy); });
      g.stroke(); }
  });
  // mares (Lacs enchantés), marais (eau vaseuse), petites mares rares des prairies et oasis
  const mares = (l, part, fond, reflet, taille) => l.forEach(([x, y]) => {
    if (!visible(x, y) || carteHasard(x, y, 80) > part) return;
    flaque(X(x) + s * (.3 + carteHasard(x, y, 81) * .4), Y(y) + sh * (.3 + carteHasard(x, y, 82) * .4), s * taille * (.7 + carteHasard(x, y, 83) * .5), sh * taille * (.55 + carteHasard(x, y, 84) * .35), (carteHasard(x, y, 85) - .5) * .8, fond, reflet);
  });
  CARTE_EAUX.mares.forEach(sz => mares(D.parSz.get(sz) || [], .65, eau, eauClair, .3));
  CARTE_EAUX.geles.forEach(sz => mares(D.parSz.get(sz) || [], sz === 615 ? .6 : .25, "#5fc2c9", "#bfeef0", sz === 615 ? .7 : .4));
  [23, 315, 11].forEach(sz => mares(D.parSz.get(sz) || [], sz === 23 ? .5 : .2, "#6fb3a3", "#b5e0d4", sz === 23 ? .48 : .3));
  CARTE_EAUX.etangs.forEach(sz => mares(D.parSz.get(sz) || [], .16, eau, eauClair, .62));     // quelques grands étangs dans la plaine
  // canaux de Sufokia : de l'eau turquoise entre les maisons, d'une carte à l'autre
  const laves = [...D.parSz.keys()].filter(sz => (D.infos.get(sz) || {}).a === 11 || sz === 896 || sz === 943);
  [...CARTE_EAUX.canaux.map(sz => [sz, [["rgba(90,80,60,.5)", .26], ["#3fb9c6", .2], ["#9fe6ee", .05]]]), ...laves.map(sz => [sz, [["rgba(30,15,15,.6)", .24], ["#f07a22", .17], ["#ffd36a", .06]]])].forEach(([sz, couches]) => {
    const l = D.parSz.get(sz); if (!l) return;
    const ici = new Set(l.map(([x, y]) => carteCle(x, y))), c = (x, y) => [X(x) + s / 2, Y(y) + sh / 2];
    couches.forEach(([coul, larg]) => {
      g.strokeStyle = coul; g.lineWidth = Math.max(1.5, s * larg); g.lineCap = "butt"; g.lineJoin = "miter"; g.beginPath();
      l.forEach(([x, y]) => [[1, 0], [0, 1]].forEach(([dx, dy]) => {
        if (!ici.has(carteCle(x + dx, y + dy)) || carteHasard(x * 3 + dx, y * 3 + dy, 170) > .5 || (!visible(x, y) && !visible(x + dx, y + dy))) return;
        const [ax, ay] = c(x, y), [bx, by] = c(x + dx, y + dy); g.moveTo(ax, ay); g.lineTo(bx, by);
      }));
      g.stroke();
    });
  });
  CARTE_EAUX.marais.forEach(sz => mares(D.parSz.get(sz) || [], .8, vase, vaseClair, .34));
  D.parSz.forEach((l, sz) => { if (CARTE_MARES_RARES.has(D.infos.get(sz).a)) mares(l, .05, eau, eauClair, .2); });
  // rivière : un ruban d'eau qui relie les cartes voisines
  CARTE_EAUX.riviere.forEach(sz => {
    const l = D.parSz.get(sz); if (!l) return;
    const ici = new Set(l.map(([x, y]) => carteCle(x, y))), c = (x, y) => [X(x) + s / 2, Y(y) + sh / 2];
    [[bord, .34], [eau, .26], [eauClair, .07]].forEach(([coul, larg]) => {
      g.strokeStyle = coul; g.lineWidth = Math.max(2, s * larg); g.lineCap = "round"; g.lineJoin = "round"; g.beginPath();
      l.forEach(([x, y]) => [[1, 0], [0, 1]].forEach(([dx, dy]) => {
        if (!ici.has(carteCle(x + dx, y + dy)) || (!visible(x, y) && !visible(x + dx, y + dy))) return;
        const [ax, ay] = c(x, y), [bx, by] = c(x + dx, y + dy), o = (carteHasard(x, y, 95 + dx) - .5) * s * .3;
        g.moveTo(ax, ay); g.quadraticCurveTo((ax + bx) / 2 + dy * o, (ay + by) / 2 + dx * o, bx, by);
      }));
      g.stroke();
    });
  });
}
/* une carte de terre, ses coins tournés vers la mer arrondis (côtes douces plutôt qu'en escalier) */
function carteCaseRonde(g, terres, x, y, px, py, s, sh) {
  const r = Math.min(s, sh) * .42;
  if (r < 2 || !g.roundRect) { g.fillRect(px, py, s + .5, sh + .5); return; }
  const t = (dx, dy) => terres.has((x + dx) + "," + (y + dy)), n = t(0, -1), so = t(0, 1), o = t(-1, 0), e = t(1, 0);
  if (n && so && o && e) { g.fillRect(px, py, s + .5, sh + .5); return; }
  g.beginPath(); g.roundRect(px, py, s + .5, sh + .5, [!n && !o ? r : 0, !n && !e ? r : 0, !so && !e ? r : 0, !so && !o ? r : 0]); g.fill();
}
/* montagnes (dessin maison) : pics ombrés, un versant éclairé, l'autre dans l'ombre, neige au sommet des plus hauts */
const CARTE_MONTS = { 2: 1, 480: .7, 519: 1, 521: 1, 54: .9, 955: .9, 878: .9, 768: 1, 70: .35, 525: .3, 253: .5, 96: .4 };
const CARTE_MONTS_AIRES = { 78: .3 };                  // Montagne des Koalaks, Pandala
const CARTE_NEIGE = new Set([611, 521, 2]);
CARTE_MONTS[945] = .8; CARTE_NEIGE.add(945);            // Aerdala : sommets enneigés
function carteMontagnes(g, D, T, s, sh, X, Y, visible) {
  if (s < 6) return;
  const pics = [];
  D.parSz.forEach((l, sz) => {
    const info = D.infos.get(sz), dens = CARTE_MONTS[sz] || CARTE_MONTS_AIRES[info.a] || 0;
    if (!dens) return;
    const clair = carteHslDe(info, false, 16), fonce = carteHslDe(info, false, -24), neige = CARTE_NEIGE.has(sz) || info.a === 48;
    l.forEach(([x, y]) => {
      if (!visible(x, y) && !visible(x, y + 1)) return;
      const plateau = info.a === 8 || sz === 2 || sz === 480;
      for (let j = 0; j < (plateau ? 1 : 3); j++) {
        if (carteHasard(x, y, 120 + j) > dens * (plateau ? .5 : j ? .7 : 1)) continue;
        const k = Math.min(s, 70) * (.22 + carteHasard(x, y, 130 + j) * .16) * (j ? .8 : 1.15);
        const mesa = info.a === 8 || sz === 2 || sz === 480;
        pics.push([X(x) + s * (.2 + carteHasard(x, y, 140 + j) * .6), Y(y) + sh * (.45 + carteHasard(x, y, 150 + j) * .45), k, mesa ? "#f4ebb0" : clair, mesa ? "#cdb66a" : fonce, neige && !mesa, mesa]);
      }
    });
  });
  carteTrousPics(D, s, sh, X, Y, visible, pics);
  pics.sort((a, b) => a[1] - b[1]);
  const trait = "rgba(50,35,20,.55)";
  pics.forEach(([cx, cy, k, clair, fonce, neige, mesa]) => {
    if (mesa) {                                                     // plateau à deux terrasses, dessus plat et clair
      const lg = k * 1.25, h = k * .55;
      g.fillStyle = "rgba(40,30,15,.25)"; g.beginPath(); g.ellipse(cx + k * .25, cy + k * .05, lg * 1.15, k * .3, 0, 0, Math.PI * 2); g.fill();
      [[1, 0], [.62, h * .95]].forEach(([t, dy]) => {
        const w = lg * t, y0 = cy - dy;
        g.fillStyle = fonce; g.fillRect(cx - w, y0 - h, w * 2, h);
        g.fillStyle = "rgba(90,70,30,.25)"; g.fillRect(cx + w * .35, y0 - h, w * .65, h);
        g.fillStyle = clair; g.beginPath(); g.ellipse(cx, y0 - h, w, k * .22 * t + 1, 0, 0, Math.PI * 2); g.fill();
        g.strokeStyle = "rgba(90,70,30,.5)"; g.lineWidth = Math.max(.7, k * .05); g.strokeRect(cx - w, y0 - h, w * 2, h);
      });
      return;
    }
    const hpic = k * 1.9, lg = k * 1.15, sx = cx + k * .12;          // sommet un peu décalé
    g.fillStyle = "rgba(40,30,15,.25)"; g.beginPath(); g.ellipse(cx + k * .2, cy, lg * 1.1, k * .28, 0, 0, Math.PI * 2); g.fill();
    g.fillStyle = clair; g.beginPath(); g.moveTo(cx - lg, cy); g.lineTo(sx, cy - hpic); g.lineTo(sx + k * .05, cy); g.closePath(); g.fill();
    g.fillStyle = fonce; g.beginPath(); g.moveTo(sx, cy - hpic); g.lineTo(cx + lg, cy); g.lineTo(sx + k * .05, cy); g.closePath(); g.fill();
    if (neige) {
      const t = .38;
      g.fillStyle = "#f6fafc"; g.beginPath(); g.moveTo(sx, cy - hpic); g.lineTo(sx - (sx - cx + lg) * t, cy - hpic * (1 - t)); g.lineTo(sx - k * .1, cy - hpic * (1 - t * .7)); g.lineTo(sx + k * .08, cy - hpic * (1 - t)); g.lineTo(sx + (cx + lg - sx) * t, cy - hpic * (1 - t)); g.closePath(); g.fill();
    }
    g.strokeStyle = trait; g.lineWidth = Math.max(.8, k * .07); g.lineJoin = "round";
    g.beginPath(); g.moveTo(cx - lg, cy); g.lineTo(sx, cy - hpic); g.lineTo(cx + lg, cy); g.stroke();
  });
}
function carteIles(g, D, s, sh, X, Y, visible) {
  const larg = .32;
  CARTE_ILES.forEach(sz => {
    const l = D.parSz.get(sz); if (!l) return;
    const autre = (x, y) => { const z = D.pos.get(x + "," + y); return z !== undefined && z !== sz; };
    [["rgba(255,255,255,.75)", larg + .08], ["#b7d6b8", larg]].forEach(([coul, k]) => {
      g.fillStyle = coul; g.beginPath();
      l.forEach(([x, y]) => {
        if (!visible(x, y)) return;
        const a = s * k, b = sh * k;
        if (autre(x + 1, y)) g.rect(X(x + 1) - a / 2, Y(y) - b / 2, a, sh + b);
        if (autre(x - 1, y)) g.rect(X(x) - a / 2, Y(y) - b / 2, a, sh + b);
        if (autre(x, y + 1)) g.rect(X(x) - a / 2, Y(y + 1) - b / 2, s + a, b);
        if (autre(x, y - 1)) g.rect(X(x) - a / 2, Y(y) - b / 2, s + a, b);
      });
      g.fill();
    });
  });
}
/* enceintes d'un autre genre : palissade de pieux autour de Gisgoul, barrière de rochers autour du Village des Dopeuls */
const CARTE_ENCEINTES = [{ ids: [71], genre: "palissade" }, { ids: [62], genre: "rochers" },
  { ids: [31, 232, 233], contre: [8, 276, 277], genre: "rochers" }];          // barrière naturelle entre les marécages et les campements gobelins et bworks
function carteBords(ids, contre) {
  const cases = carteCasesDe(new Set(ids)), D = carteDonnees(), face = contre ? new Set(contre) : null, segs = [];
  const bord = (x, y) => !cases.has(carteCle(x, y)) && (!face || face.has(D.pos.get(carteCle(x, y))));      // avec « contre » : seulement face à ces sous-zones
  cases.forEach(k => {
    const [x, y] = k.split(",").map(Number);
    if (bord(x + 1, y)) segs.push([x + 1, y, x + 1, y + 1, 1, 0]);
    if (bord(x - 1, y)) segs.push([x, y, x, y + 1, -1, 0]);
    if (bord(x, y + 1)) segs.push([x, y + 1, x + 1, y + 1, 0, 1]);
    if (bord(x, y - 1)) segs.push([x, y, x + 1, y, 0, -1]);
  });
  return segs;
}
function carteEnceintes(g, s, sh, X, Y, visible) {
  if (s < 5) return;
  CARTE_ENCEINTES.forEach(({ ids, genre, contre }) => {
    const segs = carteBords(ids, contre).filter(([a, b, c, d]) => visible(Math.min(a, c), Math.min(b, d)) || visible(Math.min(a, c) - 1, Math.min(b, d) - 1));
    const pas = genre === "palissade" ? Math.max(3, s / 7) : Math.max(4, s / 4.5);
    const points = [];
    segs.forEach(([a, b, c, d, dx, dy]) => {
      const lg = Math.hypot(X(c) - X(a), Y(d) - Y(b)), n = Math.max(1, Math.round(lg / pas));
      for (let j = 0; j < n; j++) { const t = (j + .5) / n; points.push([X(a + (c - a) * t), Y(b + (d - b) * t), dx, dy, carteHasard(Math.round((a + c) * 50 + j), Math.round((b + d) * 50), 200)]); }
    });
    points.sort((p, q) => p[1] - q[1]);
    if (genre === "palissade") {
      const h = Math.max(4, Math.min(16, s * .3)), lg = Math.max(1.5, pas * .6);
      g.strokeStyle = "#4a3320"; g.lineWidth = Math.max(1, h * .14); g.beginPath();
      segs.forEach(([a, b, c, d]) => { g.moveTo(X(a), Y(b) - h * .45); g.lineTo(X(c), Y(d) - h * .45); }); g.stroke();       // traverse
      points.forEach(([x, y, , , r]) => {
        const hh = h * (.8 + r * .4);
        g.fillStyle = "#6b4a2c"; g.beginPath(); g.moveTo(x - lg / 2, y); g.lineTo(x - lg / 2, y - hh * .8); g.lineTo(x, y - hh); g.lineTo(x + lg / 2, y - hh * .8); g.lineTo(x + lg / 2, y); g.closePath(); g.fill();
        g.strokeStyle = "#2e1f12"; g.lineWidth = .8; g.stroke();
      });
    } else {
      points.forEach(([x, y, dx, dy, r]) => {
        const k = Math.max(2.5, Math.min(14, s * (.13 + r * .1))), cx = x + dx * k * .3, cy = y + dy * k * .3;
        g.fillStyle = "rgba(40,30,20,.3)"; g.beginPath(); g.ellipse(cx, cy + k * .35, k * 1.05, k * .4, 0, 0, Math.PI * 2); g.fill();
        g.fillStyle = "#8d877c"; g.beginPath(); g.ellipse(cx, cy - k * .2, k, k * .75, r, 0, Math.PI * 2); g.fill();
        g.fillStyle = "#b9b3a6"; g.beginPath(); g.ellipse(cx - k * .3, cy - k * .45, k * .45, k * .3, r, 0, Math.PI * 2); g.fill();
        g.strokeStyle = "#4e4a42"; g.lineWidth = .8; g.beginPath(); g.ellipse(cx, cy - k * .2, k, k * .75, r, 0, Math.PI * 2); g.stroke();
      });
    }
  });
}
/* trous fermés au milieu des terres (positions sans carte) : très hautes montagnes près de Cania, lave près de Brâkmar et des Marches Magmatiques */
const CARTE_TROUS_MONTS = new Set([525, 54, 521, 519, 70, 611]), CARTE_TROUS_LAVE = new Set([611, 896, 280, 977, 978, 980, 982, 886, 61]);
function carteTrous(D) {
  if (D._trous) return D._trous;
  const [x0, y0, x1, y1] = D.bornes, dehors = new Set(), pile = [];
  for (let x = x0 - 1; x <= x1; x++) pile.push([x, y0 - 1], [x, y1]);
  for (let y = y0 - 1; y <= y1; y++) pile.push([x0 - 1, y], [x1, y]);
  while (pile.length) {
    const [x, y] = pile.pop(), k = x + "," + y;
    if (dehors.has(k) || x < x0 - 1 || x > x1 || y < y0 - 1 || y > y1 || D.pos.has(k)) continue;
    dehors.add(k); pile.push([x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]);
  }
  const fait = new Set(), trous = [];
  for (let x = x0; x < x1; x++) for (let y = y0; y < y1; y++) {
    const k0 = x + "," + y;
    if (D.pos.has(k0) || dehors.has(k0) || fait.has(k0)) continue;
    const cases = [], p = [[x, y]], vois = new Set();
    while (p.length) {
      const [a, b] = p.pop(), k = a + "," + b;
      if (fait.has(k) || dehors.has(k)) continue;
      if (D.pos.has(k)) { vois.add(D.pos.get(k)); continue; }
      fait.add(k); cases.push([a, b]); p.push([a + 1, b], [a - 1, b], [a, b + 1], [a, b - 1]);
    }
    const genre = [...vois].some(z => CARTE_TROUS_LAVE.has(z)) ? "lave" : [...vois].some(z => CARTE_TROUS_MONTS.has(z)) ? "montagne" : "";
    if (genre) trous.push({ genre, cases, neige: [...vois].includes(611), mesa: [...vois].some(z => (D.infos.get(z) || {}).a === 8) });
  }
  return D._trous = trous;
}
function carteTrousFond(g, D, s, sh, X, Y, visible) {
  carteTrous(D).forEach(t => {
    t.cases.forEach(([x, y]) => {
      if (!visible(x, y)) return;
      if (t.genre === "montagne") { g.fillStyle = t.neige ? "#d9e2e8" : t.mesa ? "#e4d690" : "#a89474"; g.fillRect(X(x), Y(y), s + .5, sh + .5); }
      else {
        g.fillStyle = "#3a2a30"; g.fillRect(X(x), Y(y), s + .5, sh + .5);
        const cx = X(x) + s / 2, cy = Y(y) + sh / 2, rr = Math.max(s, sh) * .62, d = g.createRadialGradient(cx, cy, 0, cx, cy, rr);
        d.addColorStop(0, "rgba(255,190,60,.95)"); d.addColorStop(.45, "rgba(240,110,30,.8)"); d.addColorStop(1, "rgba(120,30,20,0)");
        g.fillStyle = d; g.fillRect(X(x), Y(y), s + .5, sh + .5);
      }
    });
  });
}
/* grands pics des trous montagneux, ajoutés aux autres montagnes */
function carteTrousPics(D, s, sh, X, Y, visible, pics) {
  carteTrous(D).forEach(t => {
    if (t.genre !== "montagne") return;
    t.cases.forEach(([x, y]) => {
      if (!visible(x, y) && !visible(x, y + 1)) return;
      for (let j = 0; j < (t.mesa ? 1 : 2); j++) {
        if (t.mesa && carteHasard(x, y, 215) > .45) continue;          // plateaux de Cania : plus espacés
        const k = Math.min(s, 70) * (.42 + carteHasard(x, y, 210 + j) * .25) * (j ? .75 : 1);
        pics.push([X(x) + s * (.15 + carteHasard(x, y, 220 + j) * .7), Y(y) + sh * (.55 + carteHasard(x, y, 230 + j) * .45), k, t.neige ? "#eef3f6" : t.mesa ? "#f4ebb0" : "#c4b08a", t.neige ? "#9fb0bc" : t.mesa ? "#cdb66a" : "#7d6a4e", !t.mesa, t.mesa]);
      }
    });
  });
}
/* cuvette des Terres Désacrées : un petit village au fond, entouré de falaises qui descendent */
const CARTE_CUVETTES = [{ sz: 517, x: -15, y: 25, r: 1 }];
function carteCuvettes(g, D, s, sh, X, Y, visible) {
  if (s < 5) return;
  CARTE_CUVETTES.forEach(c => {
    const cases = new Set();
    for (let dx = -c.r; dx <= c.r; dx++) for (let dy = -c.r; dy <= c.r; dy++) if (D.pos.get((c.x + dx) + "," + (c.y + dy)) === c.sz) cases.add((c.x + dx) + "," + (c.y + dy));
    const dans = (x, y) => cases.has(x + "," + y);
    g.fillStyle = "rgba(40,25,15,.18)";                                 // fond plus bas, un peu dans l'ombre
    cases.forEach(k => { const [x, y] = k.split(",").map(Number); if (visible(x, y)) g.fillRect(X(x), Y(y), s + .5, sh + .5); });
    const ep = Math.max(3, sh * .3);
    cases.forEach(k => {
      const [x, y] = k.split(",").map(Number);
      if (!visible(x, y)) return;
      const bande = (x0, y0, w, h, a, b, coul) => { const d = g.createLinearGradient(a[0], a[1], b[0], b[1]); d.addColorStop(0, coul); d.addColorStop(1, "rgba(60,40,25,0)"); g.fillStyle = d; g.fillRect(x0, y0, w, h); };
      // paroi éclairée au nord (on la voit de face), dans l'ombre sur les côtés, simple rebord au sud
      if (!dans(x, y - 1)) bande(X(x), Y(y), s, ep, [0, Y(y)], [0, Y(y) + ep], "rgba(95,65,40,.85)");
      if (!dans(x - 1, y)) bande(X(x), Y(y), ep * .7, sh, [X(x), 0], [X(x) + ep * .7, 0], "rgba(60,40,25,.7)");
      if (!dans(x + 1, y)) bande(X(x + 1) - ep * .7, Y(y), ep * .7, sh, [X(x + 1), 0], [X(x + 1) - ep * .7, 0], "rgba(60,40,25,.7)");
      if (!dans(x, y + 1)) bande(X(x), Y(y + 1) - ep * .35, s, ep * .35, [0, Y(y + 1)], [0, Y(y + 1) - ep * .35], "rgba(60,40,25,.6)");
    });
    if (s >= 14) cases.forEach(k => {                                     // maisons du village
      const [x, y] = k.split(",").map(Number);
      if (!visible(x, y)) return;
      for (let j = 0; j < 2; j++) carteDecor(g, "maisons", X(x) + s * (.3 + carteHasard(x, y, 240 + j) * .4), Y(y) + sh * (.45 + carteHasard(x, y, 250 + j) * .4), Math.min(s, 46) * .16, "#7a4a3a", "#d9c9a8", { sombre: false });
    });
  });
}
/* champs cultivés : chaque carte découpée en parcelles (blé doré, blé vert, terre labourée), sillons et meules */
const CARTE_CHAMPS = [68, 3, 485, 98];
function carteChamps(g, D, s, sh, X, Y, visible) {
  if (s < 5) return;
  const teintes = ["#e2c44e", "#d4b13c", "#a9b94a", "#9a7446", "#e8d36a"];
  CARTE_CHAMPS.forEach(sz => (D.parSz.get(sz) || []).forEach(([x, y]) => {
    if (!visible(x, y)) return;
    const x0 = X(x), y0 = Y(y), m = Math.max(1, s * .06), vertical = carteHasard(x, y, 310) > .5, n = 2 + Math.floor(carteHasard(x, y, 320) * 2);
    for (let i = 0; i < n; i++) {
      const c = teintes[Math.floor(carteHasard(x * 7 + i, y, 330) * teintes.length)];
      const px = vertical ? x0 + s * i / n : x0, py = vertical ? y0 : y0 + sh * i / n, pw = vertical ? s / n : s, ph = vertical ? sh : sh / n;
      g.fillStyle = c; g.fillRect(px + m, py + m, pw - 2 * m, ph - 2 * m);
      if (s >= 10) {                                                  // sillons
        g.strokeStyle = "rgba(90,60,25,.3)"; g.lineWidth = Math.max(.6, s * .02); g.beginPath();
        const nb = Math.max(2, Math.round((vertical ? pw : ph) / Math.max(3, s * .08)));
        for (let j = 1; j < nb; j++) {
          if (vertical) { const lx = px + m + (pw - 2 * m) * j / nb; g.moveTo(lx, py + m); g.lineTo(lx, py + ph - m); }
          else { const ly = py + m + (ph - 2 * m) * j / nb; g.moveTo(px + m, ly); g.lineTo(px + pw - m, ly); }
        }
        g.stroke();
      }
    }
    if (s >= 16 && carteHasard(x, y, 340) > .55) {                    // meule de foin
      const cx = x0 + s * (.25 + carteHasard(x, y, 350) * .5), cy = y0 + sh * (.4 + carteHasard(x, y, 360) * .4), k = Math.min(s, 46) * .12;
      g.fillStyle = "rgba(60,40,15,.25)"; g.beginPath(); g.ellipse(cx, cy + k * .2, k * 1.1, k * .35, 0, 0, Math.PI * 2); g.fill();
      g.fillStyle = "#e6c35a"; g.beginPath(); g.arc(cx, cy - k * .3, k * .8, Math.PI, 0); g.lineTo(cx + k * .8, cy + k * .1); g.lineTo(cx - k * .8, cy + k * .1); g.closePath(); g.fill();
      g.strokeStyle = "#9a7a32"; g.lineWidth = .8; g.stroke();
    }
  }));
}
function carteMonstresCache(sz) {
  const D = carteDonnees();
  if (!D.monstres.has(sz)) D.monstres.set(sz, carteMonstres(sz));
  return D.monstres.get(sz);
}
