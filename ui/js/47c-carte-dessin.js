/* ═══ Carte du monde : dessin de la vue et icônes ═══ */
/* ── Dessin ── */
function carteDessiner() {
  if (carteDessinDemande || !carteDom) return;
  carteDessinDemande = true;
  requestAnimationFrame(() => { carteDessinDemande = false; carteDessinerMaintenant(); });
}
let carteTheme = null;
function carteCouleursTheme() {
  const cle = (document.body.dataset.theme || "") + document.body.className;
  if (carteTheme && carteTheme.cle === cle) return carteTheme;
  const t = document.createElement("span"); carteDom.cadre.append(t);
  const lire = v => { t.style.color = "var(" + v + ")"; const m = getComputedStyle(t).color.match(/\d+(\.\d+)?/g) || [0, 0, 0]; return m.slice(0, 3).map(Number); };
  const accent = lire("--accent");
  t.remove();
  // la carte garde ses couleurs de jour quel que soit le thème (feuille peinte) : noms foncés sur un halo clair
  const surf = [250, 246, 234], ink = [46, 38, 28];
  const rgb = c => "rgb(" + c.join(",") + ")";
  return carteTheme = { cle, sombre: false, surf: rgb(surf), ink: rgb(ink), accent: rgb(accent), inkA: a => "rgba(" + ink.join(",") + "," + a + ")" };
}
function carteDessinerMaintenant() {
  const d = carteDom, D = carteDonnees(), c = d.canvas, [w, h] = carteTaille(), dpr = window.devicePixelRatio || 1;
  if (!carteVisible()) return;
  if (c.width !== Math.round(w * dpr) || c.height !== Math.round(h * dpr)) { c.width = Math.round(w * dpr); c.height = Math.round(h * dpr); c.style.width = w + "px"; c.style.height = h + "px"; }
  const g = c.getContext("2d");
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  g.clearRect(0, 0, w, h);
  if (!D) return;
  const T = carteCouleursTheme(), e = carteEtat, s = e.s, sh = s * carteRatio(), X = x => e.ox + x * s, Y = y => e.oy + y * sh;
  const R = carteReperes || {}, cal = carteVue.calques;
  // sous-zones mises en avant (ressource, zone cherchée) : les autres sont estompées
  const avant = e.ressource ? e.ressource.ids : e.zone ? e.zone.ids : null, rec = carteRecolte(), avantCases = avant ? carteCasesDe(avant) : null;
  const visible = (x, y) => X(x + 1) >= 0 && X(x) <= w && Y(y + 1) >= 0 && Y(y) <= h;
  const sous = carteSous(), estompe = k => (avantCases && !avantCases.has(k)) || (rec && !rec.cases.has(k));
  const reel = carteJeuDessiner(g, w, h, s, sh, X, Y);          // images du jeu, si le joueur les a acceptées
  if (!reel) carteFond(g, D, T, w, h, s, sh, X, Y, visible, sous);
  else if (avantCases || rec) carteJeuVoile(g, D, estompe, visible, X, Y, s, sh);
  if (sous) {
    // étage souterrain : la surface en ombre grise pour se repérer, les sous-zones cachées en couleur
    g.fillStyle = T.inkA(T.sombre ? .07 : .09);
    D.pos.forEach((sz, k) => { const [x, y] = k.split(",").map(Number); if (visible(x, y)) g.fillRect(X(x), Y(y), s + .5, sh + .5); });
    D.cachees.forEach((l, k) => {
      const [x, y] = k.split(",").map(Number);
      if (!visible(x, y)) return;
      g.globalAlpha = estompe(k) ? .28 : 1; g.fillStyle = carteCouleur(D.infos.get(l[0]), T.sombre); g.fillRect(X(x), Y(y), s + .5, sh + .5);
    });
  } else if (!reel) D.parSz.forEach((l, sz) => {
    g.fillStyle = carteCouleur(D.infos.get(sz), T.sombre);
    l.forEach(([x, y]) => { if (!visible(x, y)) return; g.globalAlpha = estompe(carteCle(x, y)) ? .28 : 1; carteCaseRonde(g, D.pos, x, y, X(x), Y(y), s, sh); });
  });
  g.globalAlpha = 1;
  if (!sous && !reel) { carteTrousFond(g, D, s, sh, X, Y, visible); carteIles(g, D, s, sh, X, Y, visible); }
  if (!sous && !reel && !avantCases && !rec) { cartePeindre(g, D, T, s, sh, X, Y, visible); carteEaux(g, D, s, sh, X, Y, visible); carteCuvettes(g, D, s, sh, X, Y, visible); carteChamps(g, D, s, sh, X, Y, visible); carteMontagnes(g, D, T, s, sh, X, Y, visible); }
  const tracer = (segs, couleur, epaisseur) => {
    g.beginPath();
    segs.forEach(([a, b, c2, d2]) => { g.moveTo(X(a), Y(b)); g.lineTo(X(c2), Y(d2)); });
    g.strokeStyle = couleur; g.lineWidth = epaisseur; g.stroke();
  };
  if (sous) tracer(D.bordsAire, T.inkA(.18), 1), tracer(D.bordsSous, T.inkA(.6), s >= 10 ? 1.6 : 1);
  else tracer(D.bordsAire, T.inkA(.16), 1);
  if (s >= 10) {                                               // quadrillage des cartes sur toute la feuille, terre et mer
    g.beginPath();
    for (let x = Math.floor(-e.ox / s); X(x) <= w; x++) { const px = Math.round(X(x)) + .5; g.moveTo(px, 0); g.lineTo(px, h); }
    for (let y = Math.floor(-e.oy / sh); Y(y) <= h; y++) { const py = Math.round(Y(y)) + .5; g.moveTo(0, py); g.lineTo(w, py); }
    g.strokeStyle = reel ? "rgba(255,255,255," + (s >= 14 ? .22 : .1) + ")" : T.sombre ? "rgba(255,255,255," + (s >= 14 ? .1 : .06) + ")" : "rgba(255,255,255," + (s >= 14 ? .5 : .32) + ")"; g.lineWidth = 1; g.stroke();
  }
  if (!sous && !reel) { carteRemparts(g, s, sh, X, Y, visible); carteEnceintes(g, s, sh, X, Y, visible); carteEmblemes(g, D, s, sh, X, Y); }
  // zone ou sous-zone survolée : éclaircie et entourée
  const survolee = e.cible ? new Set(e.cible.aire !== undefined ? D.aireSz.get(e.cible.aire) || [] : [e.cible.sz]) : null;
  if (survolee) {
    g.fillStyle = T.sombre || reel ? "rgba(255,255,255,.16)" : "rgba(255,255,255,.38)";
    survolee.forEach(sz => carteCoordsSz(sz).forEach(([x, y]) => { if (visible(x, y)) g.fillRect(X(x), Y(y), s + .5, sh + .5); }));
  }
  // sous-zone suivie par l'Assistant : contour
  if (cal.assistant && R.assistant) carteContour(g, R.assistant.ids, T.accent, 3, X, Y);
  if (avant) carteContour(g, avant, T.ink, 2, X, Y);
  if (survolee) carteContour(g, survolee, T.ink, 2.5, X, Y);
  // noms : zones de loin, sous-zones de près ; un nom qui en chevaucherait un autre n'est pas écrit
  const poses = [], ecrire = (texte, cx, cy, taille, gras) => {
    g.font = (gras ? "700 " : "600 ") + taille + "px system-ui, sans-serif";
    const tw = g.measureText(texte).width, r = [cx - tw / 2 - 3, cy - taille / 2 - 2, cx + tw / 2 + 3, cy + taille / 2 + 2];
    if (r[2] < 0 || r[0] > w || r[3] < 0 || r[1] > h || poses.some(p => r[0] < p[2] && p[0] < r[2] && r[1] < p[3] && p[1] < r[3])) return;
    poses.push(r);
    g.lineWidth = 3; g.strokeStyle = T.surf; g.lineJoin = "round"; g.strokeText(texte, cx - tw / 2, cy + taille / 3);
    g.fillStyle = T.ink; g.fillText(texte, cx - tw / 2, cy + taille / 3);
  };
  // sous-zones cachées : petit escalier dans le coin de la case
  if (!sous && cal.caches !== false && s >= 14) D.cachees.forEach((l, k) => {
    const [x, y] = k.split(",").map(Number);
    if (!visible(x, y)) return;
    const t = Math.min(14, sh * .42);
    carteIcone(g, "souterrain", X(x) + 3 + t / 2, Y(y) + 3 + t / 2, t);
  });
  // ressources récoltables choisies : icône de la ressource la plus abondante de chaque carte
  if (rec) rec.cases.forEach((liste, k) => {
    const [x, y] = k.split(",").map(Number);
    if (!visible(x, y)) return;
    const v = liste[0], cx = X(x) + s / 2, cy = Y(y) + sh / 2;
    // plusieurs ressources choisies sur la même carte : jusqu'à trois icônes côte à côte quand la place le permet
    const n = s >= 34 ? Math.min(3, liste.length) : 1, t = Math.min(40, Math.min(s / n, sh) * .86);
    const ims = s >= 12 ? liste.slice(0, n).map(r2 => carteImageObjet(r2[0])) : [];
    if (ims.length && ims.every(Boolean)) {
      ims.forEach((im, i) => {
        const ix = cx + (i - (n - 1) / 2) * t * 1.12;
        g.beginPath(); g.arc(ix, cy, t * .56, 0, Math.PI * 2); g.fillStyle = T.sombre ? "rgba(20,24,28,.72)" : "rgba(255,255,255,.8)"; g.fill();
        g.lineWidth = 1.5; g.strokeStyle = "#3fae49"; g.stroke();
        g.drawImage(im, ix - t * .45, cy - t * .45, t * .9, t * .9);
      });
    } else {
      const r2 = Math.max(2.5, Math.min(6, sh * .3));
      g.beginPath(); g.moveTo(cx, cy - r2); g.lineTo(cx + r2, cy); g.lineTo(cx, cy + r2); g.lineTo(cx - r2, cy); g.closePath();
      g.fillStyle = "#4cc35a"; g.fill(); g.lineWidth = 1; g.strokeStyle = "#123d17"; g.stroke();
    }
    if (s >= 26) {
      const q = liste.length > n ? "+" + (liste.length - n) : n > 1 ? "" : "×" + v[1];
      g.font = "700 11px system-ui, sans-serif"; g.lineWidth = 3; g.strokeStyle = T.surf; g.strokeText(q, X(x) + s - g.measureText(q).width - 3, Y(y) + sh - 3);
      g.fillStyle = T.ink; g.fillText(q, X(x) + s - g.measureText(q).width - 3, Y(y) + sh - 3);
    }
  });
  // repères
  const taille = Math.max(9, Math.min(28, sh * 1.05)), place = (x, y, genre, dx, k) => {
    const cx = X(x) + s / 2 + (dx || 0) * taille * .42, cy = Y(y) + sh / 2;
    if (cx < -20 || cx > w + 20 || cy < -20 || cy > h + 20) return;
    carteIcone(g, genre, cx, cy, taille * (k || 1));
  };
  // une ressource choisie (récolte ou butin) : seules ses icônes restent, les quêtes, donjons et l'objectif sont masqués
  const icones = !(rec || e.ressource);
  if (sous) g.globalAlpha = .35;                               // sous terre : les repères de la surface restent visibles, en retrait
  const deux = new Set(icones && cal.donjons && cal.quetes ? carteDuMonde(R.donjons || []).map(p => carteCle(p.x, p.y)) : []);
  if (icones && cal.quetes && s >= 5) {
    // une seule icône par carte : « à faire » l'emporte sur « déjà faite »
    const parCase = new Map();
    carteDuMonde(R.quetes || []).forEach(p => { if (cal.faites || !p.fait) { const k = carteCle(p.x, p.y); const g1 = p.fait ? "faite" : p.q.rep ? "repetable" : "quete", rang = { faite: 0, repetable: 1, quete: 2 }; if (!parCase.has(k) || rang[g1] > rang[parCase.get(k)]) parCase.set(k, g1); } });
    [...parCase].sort((a, b) => (a[1] === "faite" ? 0 : 1) - (b[1] === "faite" ? 0 : 1)).forEach(([k, genre]) => { const [x, y] = k.split(",").map(Number); place(x, y, genre, deux.has(k) ? .6 : 0); });
  }
  if (icones && cal.donjons) carteDuMonde(R.donjons || []).forEach(p => place(p.x, p.y, "donjon", deux.size && cal.quetes && s >= 5 && carteDuMonde(R.quetes || []).some(q => q.x === p.x && q.y === p.y && (cal.faites || !q.fait)) ? -.6 : 0));
  if (icones && cal.zaaps !== false) carteDuMonde(R.zaaps || []).forEach(p => {
    const autre = (cal.donjons && carteDuMonde(R.donjons || []).some(d => d.x === p.x && d.y === p.y)) || (cal.quetes && s >= 5 && carteDuMonde(R.quetes || []).some(q => q.x === p.x && q.y === p.y && (cal.faites || !q.fait)));
    place(p.x, p.y, "zaap", autre ? .6 : 0, Math.max(1, 15 / taille));      // toujours lisible, même de loin
  });
  if (icones && cal.objectif && R.objectif && R.objectif.wm === carteVue.monde) carteEpingle(g, X(R.objectif.x) + s / 2, Y(R.objectif.y) + sh / 2, T.accent, T.surf);
  g.globalAlpha = 1;
  carteDessinerPassages(g, X, Y, s, sh, w, h);                 // passages bloqués (49-passages.js)
  if (typeof carteDessinerCircuit === "function" && rec) carteDessinerCircuit(g, X, Y, s, sh);      // circuit de récolte choisi (48-circuits-recolte.js)
  if (e.trajet) carteDessinerTrajet(g, X, Y, s, sh);            // trajet d'une quête (60-solution-quete.js)
  if (e.marque) carteCible(g, X(e.marque[0]), Y(e.marque[1]), s, sh, T.ink);
  if (e.survol && !carteEdition.actif && D.pos.has(carteCle(...e.survol))) { g.lineWidth = 2; g.strokeStyle = T.ink; g.strokeRect(X(e.survol[0]) + 1, Y(e.survol[1]) + 1, s - 2, sh - 2); }
  if (e.choix) { g.lineWidth = 3; g.strokeStyle = T.accent; g.strokeRect(X(e.choix[0]) + 1.5, Y(e.choix[1]) + 1.5, s - 3, sh - 3); }
  if (sous) D.nomsSous.filter(z => z.t * s * sh > 500 || s >= 10).sort((a, b) => b.t - a.t).forEach(z => ecrire(z.n, X(z.c[0]), Y(z.c[1]), 12, false));
  else if (s >= 16) D.nomsSz.filter(z => z.t * s * sh > 1600).sort((a, b) => b.t - a.t).forEach(z => ecrire(z.n, X(z.c[0]), Y(z.c[1]), 12, false));
  else D.nomsAires.filter(a => a.t * s * sh > 1300).sort((a, b) => b.t - a.t).forEach(a => ecrire(a.n, X(a.c[0]), Y(a.c[1]), s >= 8 ? 13 : 11, true));
}
function carteContour(g, ids, couleur, epaisseur, X, Y) {
  const cases = carteCasesDe(ids), dans = (x, y) => cases.has(carteCle(x, y));
  g.beginPath();
  cases.forEach(k => { const [x, y] = k.split(",").map(Number); [[x, y]].forEach(([x, y]) => {
    if (!dans(x + 1, y)) { g.moveTo(X(x + 1), Y(y)); g.lineTo(X(x + 1), Y(y + 1)); }
    if (!dans(x - 1, y)) { g.moveTo(X(x), Y(y)); g.lineTo(X(x), Y(y + 1)); }
    if (!dans(x, y + 1)) { g.moveTo(X(x), Y(y + 1)); g.lineTo(X(x + 1), Y(y + 1)); }
    if (!dans(x, y - 1)) { g.moveTo(X(x), Y(y)); g.lineTo(X(x + 1), Y(y)); }
  }); });
  g.strokeStyle = couleur; g.lineWidth = epaisseur; g.lineCap = "round"; g.stroke(); g.lineCap = "butt";
}
/* icônes dessinées à la manière du jeu (rien n'est copié) : point d'exclamation vert pour une quête (bleu si elle est répétable), crâne sur écu pour un donjon */
function carteIcone(g, genre, cx, cy, t) {
  const officielle = carteJeuIcone(genre); if (officielle) {
    const l = t * (genre === "zaap" || genre === "donjon" ? 1.12 : 1.4); g.save(); g.imageSmoothingQuality = "high";
    if (genre === "faite") { g.filter = "grayscale(1)"; g.globalAlpha = .75; }
    g.drawImage(officielle, cx - l / 2, cy - l / 2, l, l); g.restore(); return;
  }
  g.save();
  if (genre === "quete" || genre === "repetable" || genre === "faite") {
    const fait = genre === "faite", trait = Math.max(1.2, t * .09);
    const haut = cy - t * .5, bas = cy + t * .14, l1 = t * .17, l2 = t * .09, rp = t * .13, yp = cy + t * .36;
    const forme = () => {
      g.beginPath();
      g.moveTo(cx - l1, haut + l1); g.arc(cx, haut + l1, l1, Math.PI, 0); g.lineTo(cx + l2, bas); g.arc(cx, bas, l2, 0, Math.PI); g.closePath();
      g.moveTo(cx + rp, yp); g.arc(cx, yp, rp, 0, Math.PI * 2);
    };
    const dg = g.createLinearGradient(0, haut, 0, yp + rp);
    if (fait) { dg.addColorStop(0, "#d5d8dd"); dg.addColorStop(1, "#8d939c"); } else if (genre === "repetable") { dg.addColorStop(0, "#b9f0ff"); dg.addColorStop(.45, "#3fc3ee"); dg.addColorStop(1, "#1583b8"); } else { dg.addColorStop(0, "#d6ff7a"); dg.addColorStop(.45, "#8fdc1e"); dg.addColorStop(1, "#4f9e08"); }
    g.globalAlpha = fait ? .75 : 1;
    forme(); g.lineJoin = "round"; g.lineWidth = trait * 2.2; g.strokeStyle = fait ? "#3c4048" : genre === "repetable" ? "#08283a" : "#12300a"; g.stroke();
    g.fillStyle = dg; g.fill();
    if (t >= 14) { g.beginPath(); g.moveTo(cx - l1 * .45, haut + l1 * .7); g.lineTo(cx - l2 * .3, bas - t * .05); g.lineWidth = Math.max(1, t * .05); g.lineCap = "round"; g.strokeStyle = "rgba(255,255,255,.65)"; g.stroke(); }
  } else if (genre === "zaap") {                              // portail : arche de pierre et tourbillon bleu
    const r = t * .46;
    g.fillStyle = "#5b5148"; g.strokeStyle = "#2a231d"; g.lineWidth = Math.max(1, t * .07);
    g.beginPath(); g.arc(cx, cy, r, 0, Math.PI * 2); g.fill(); g.stroke();
    const grad = g.createRadialGradient(cx, cy, r * .1, cx, cy, r * .72);
    grad.addColorStop(0, "#e9fbff"); grad.addColorStop(.45, "#5fd3f0"); grad.addColorStop(1, "#1f6fae");
    g.fillStyle = grad; g.beginPath(); g.arc(cx, cy, r * .72, 0, Math.PI * 2); g.fill();
    g.strokeStyle = "rgba(255,255,255,.85)"; g.lineWidth = Math.max(1, t * .07);
    g.beginPath(); g.arc(cx, cy, r * .42, Math.PI * .1, Math.PI * 1.35); g.stroke();
    g.beginPath(); g.arc(cx, cy, r * .2, Math.PI * 1.1, Math.PI * 2.3); g.stroke();
    g.fillStyle = "#d8b45a"; [0, 1, 2, 3].forEach(i => { const a = i * Math.PI / 2 + Math.PI / 4; g.beginPath(); g.arc(cx + Math.cos(a) * r * .86, cy + Math.sin(a) * r * .86, Math.max(1, t * .06), 0, Math.PI * 2); g.fill(); });
  } else if (genre === "souterrain") {                        // petit escalier qui descend
    const x0 = cx - t / 2, y0 = cy - t / 2;
    g.fillStyle = "rgba(30,22,16,.82)"; g.beginPath(); g.roundRect ? g.roundRect(x0, y0, t, t, t * .22) : g.rect(x0, y0, t, t); g.fill();
    g.beginPath(); g.moveTo(x0 + t * .18, y0 + t * .3); g.lineTo(x0 + t * .45, y0 + t * .3); g.lineTo(x0 + t * .45, y0 + t * .55); g.lineTo(x0 + t * .7, y0 + t * .55); g.lineTo(x0 + t * .7, y0 + t * .8);
    g.strokeStyle = "#f3e6c8"; g.lineWidth = Math.max(1, t * .12); g.lineJoin = "round"; g.stroke();
  } else if (genre === "donjon") {
    const r = t * .46;
    // écu
    g.beginPath();
    g.moveTo(cx - r, cy - r * .8); g.quadraticCurveTo(cx, cy - r * 1.15, cx + r, cy - r * .8);
    g.lineTo(cx + r, cy + r * .05); g.quadraticCurveTo(cx + r * .8, cy + r * .75, cx, cy + r * 1.08); g.quadraticCurveTo(cx - r * .8, cy + r * .75, cx - r, cy + r * .05); g.closePath();
    const dg = g.createLinearGradient(0, cy - r, 0, cy + r);
    dg.addColorStop(0, "#9b2d2d"); dg.addColorStop(1, "#4d0f12");
    g.fillStyle = dg; g.fill();
    g.lineWidth = Math.max(1.4, t * .09); g.strokeStyle = "#e2b04a"; g.stroke();
    g.lineWidth = Math.max(.8, t * .035); g.strokeStyle = "#2a0608"; g.stroke();
    // crâne
    const os = "#f3e6c8", ty = cy - r * .12;
    g.fillStyle = os;
    g.beginPath(); g.arc(cx, ty, r * .5, Math.PI * .85, Math.PI * .15); g.lineTo(cx + r * .3, ty + r * .55); g.lineTo(cx - r * .3, ty + r * .55); g.closePath(); g.fill();
    g.fillStyle = "#4d0f12";
    g.beginPath(); g.ellipse(cx - r * .2, ty + r * .02, r * .14, r * .16, 0, 0, Math.PI * 2); g.ellipse(cx + r * .2, ty + r * .02, r * .14, r * .16, 0, 0, Math.PI * 2); g.fill();
    g.beginPath(); g.moveTo(cx, ty + r * .2); g.lineTo(cx - r * .07, ty + r * .32); g.lineTo(cx + r * .07, ty + r * .32); g.closePath(); g.fill();
    if (t >= 14) { g.fillRect(cx - r * .12, ty + r * .42, r * .05, r * .13); g.fillRect(cx + r * .07, ty + r * .42, r * .05, r * .13); }
  }
  g.restore();
}
/* même icône en petite image, pour la légende et les calques */
function carteIconeImage(genre, taille) {
  const c = document.createElement("canvas"), dpr = window.devicePixelRatio || 1, t = taille || 18;
  c.width = c.height = Math.round(t * dpr); c.className = "cm-icone"; c.dataset.genre = genre; c.style.width = c.style.height = t + "px";
  const g = c.getContext("2d"); g.scale(dpr, dpr);
  carteIcone(g, genre, t / 2, t / 2 + (genre === "donjon" ? 0 : t * .04), t * .92);
  return c;
}
function carteEpingle(g, cx, cy, couleur, bord) {
  g.beginPath(); g.moveTo(cx, cy); g.bezierCurveTo(cx - 9, cy - 12, cx - 9, cy - 24, cx, cy - 24); g.bezierCurveTo(cx + 9, cy - 24, cx + 9, cy - 12, cx, cy);
  g.fillStyle = couleur; g.fill(); g.lineWidth = 2; g.strokeStyle = bord; g.stroke();
  g.beginPath(); g.arc(cx, cy - 16, 3.2, 0, Math.PI * 2); g.fillStyle = bord; g.fill();
}
function carteCible(g, x, y, s, sh, couleur) {
  const cx = x + s / 2, cy = y + sh / 2;
  g.lineWidth = 2; g.strokeStyle = couleur; g.setLineDash([4, 3]);
  g.beginPath(); g.ellipse(cx, cy, Math.max(10, s * .75), Math.max(8, sh * .75), 0, 0, Math.PI * 2); g.stroke(); g.setLineDash([]);
}
