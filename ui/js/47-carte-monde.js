/* ═══ Carte du monde ═══
   Dessinée par Compagnon, sans aucune image : une case par position de carte (ency.monde, genre gmonde = /map-positions de DofusDB),
   colorée par zone et par sous-zone. Rien n'est copié du site DofusDB (choix de l'utilisateur, 2026-12-20 : pas de fond de carte).
   Repères : donjons (guideReperes().coords), départs de quêtes (q.depart), objectif de l'Assistant (guideChoisir), sous-zone suivie
   par l'Assistant, zones d'une ressource (encyZonesFarm). Un clic sur une case ouvre son détail ; les fiches s'ouvrent depuis ce panneau.
   Réglages (monde, calques) dans localStorage « compagnon-carte » : aucune donnée de progression n'est touchée. */
const CARTE_MONDES = { 1: "Monde des Douze", 2: "Incarnam" };
/* mondes connus (ceux qui ont des cartes) : [numéro, nom, nombre de positions], dans l'ordre du jeu */
function carteMondes() {
  const m = (ency && ency.monde) || {}, noms = (ency && ency.mondesNoms) || {};
  return Object.keys(m).filter(wm => Object.keys(m[wm]).length).sort((a, b) => a - b).map(wm => [wm, noms[wm] || CARTE_MONDES[wm] || "Monde " + wm, Object.keys(m[wm]).length]);
}
const CARTE_ZOOM_MIN = 3, CARTE_ZOOM_MAX = 64;
const CARTE_RATIO = .7;                    // hauteur ÷ largeur d'une case : les cartes du jeu sont plus larges que hautes
const carteH = () => carteEtat.s * CARTE_RATIO;
const carteVue = Object.assign({ monde: "1", etage: "surface", recoltes: [], calques: { zaaps: true, donjons: true, quetes: true, faites: false, objectif: true, assistant: true, caches: true } },
  (() => { try { return JSON.parse(localStorage.getItem("compagnon-carte") || "{}"); } catch (_) { return {}; } })());
if (!Array.isArray(carteVue.recoltes)) carteVue.recoltes = [];
if (carteVue.calques.caches === undefined) carteVue.calques.caches = true;
if (carteVue.calques.zaaps === undefined) carteVue.calques.zaaps = true;
if (carteVue.calques.passages === undefined) carteVue.calques.passages = true;
delete carteVue.recolte;                   // ancien réglage (une seule ressource)
let carteDom = null, carteCache = null, carteReperes = null, carteDl = null, carteDessinDemande = false;
const carteEtat = { s: 0, ox: 0, oy: 0, survol: null, choix: null, marque: null, ressource: null, zone: null, cible: null };

function carteGarder() {
  try { localStorage.setItem("compagnon-carte", JSON.stringify({ monde: carteVue.monde, etage: carteVue.etage, recoltes: carteVue.recoltes, calques: carteVue.calques, circuitLongueur: carteVue.circuitLongueur, circuitZaaps: carteVue.circuitZaaps, circuitRessource: carteVue.circuitRessource })); } catch (_) { /* rien */ }
}
const carteCle = (x, y) => x + "," + y;
const carteSous = () => carteVue.etage === "sous";


/* ── Données : positions du monde choisi, sous-zones, bords ── */
function carteSousZone(id) {
  const q = referentielQuetes && referentielQuetes.sousZones ? szIndex().parId.get(id) : null;
  if (q) return { id, n: q.n, a: q.a, aire: (referentielQuetes.aires || {})[q.a] || "", l: q.l || 0, d: q.d > 0 ? q.d : 0 };
  const z = ency && ency.zones[id];
  return z ? { id, n: z[0], a: z[2], aire: ency.aires[z[2]] || "", l: 0, d: z[1] || 0 } : { id, n: "Sous-zone " + id, a: 0, aire: "", l: 0, d: 0 };
}
function carteDonnees() {
  const m = ency && ency.monde && ency.monde[carteVue.monde];
  if (!m) return null;
  if (carteCache && carteCache.m === m && carteCache.q === referentielQuetes && carteCache.ms === ency.mondeSous) return carteCache;
  const pos = new Map(), parSz = new Map(), infos = new Map();
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  Object.entries(m).forEach(([k, sz]) => {
    const [x, y] = k.split(",").map(Number);
    pos.set(k, sz);
    if (!parSz.has(sz)) { parSz.set(sz, []); infos.set(sz, carteSousZone(sz)); }
    parSz.get(sz).push([x, y]);
    x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y);
  });
  // bords : entre deux sous-zones (fin) et entre deux zones ou au bord du monde (épais)
  const bordsSz = [], bordsAire = [];
  pos.forEach((sz, k) => {
    const [x, y] = k.split(",").map(Number), a = infos.get(sz).a;
    [[1, 0], [0, 1], [-1, 0], [0, -1]].forEach(([dx, dy]) => {
      const v = pos.get(carteCle(x + dx, y + dy));
      if (v === sz || (v !== undefined && (dx < 0 || dy < 0))) return;      // chaque bord intérieur n'est tracé qu'une fois
      const seg = dx === 1 ? [x + 1, y, x + 1, y + 1] : dx === -1 ? [x, y, x, y + 1] : dy === 1 ? [x, y + 1, x + 1, y + 1] : [x, y, x + 1, y];
      (v === undefined || infos.get(v).a !== a ? bordsAire : bordsSz).push(seg);
    });
  });
  // sous-zones cachées sous une position (souterrains, grottes…) : pas de couleur, mais survol, recherche et mise en avant
  const cachees = new Map(), parSzCache = new Map();
  Object.entries((ency.mondeSous || {})[carteVue.monde] || {}).forEach(([k, l]) => {
    if (!pos.has(k)) return;
    cachees.set(k, l);
    const [x, y] = k.split(",").map(Number);
    l.forEach(sz => { if (!infos.has(sz)) infos.set(sz, carteSousZone(sz)); if (!parSzCache.has(sz)) parSzCache.set(sz, []); parSzCache.get(sz).push([x, y]); });
  });
  // étage souterrain : la première sous-zone cachée de chaque position, ses bords et ses noms
  const bordsSous = [];
  cachees.forEach((l, k) => {
    const [x, y] = k.split(",").map(Number), sz = l[0];
    [[1, 0], [0, 1], [-1, 0], [0, -1]].forEach(([dx, dy]) => {
      const v = (cachees.get(carteCle(x + dx, y + dy)) || [])[0];
      if (v === sz || (v !== undefined && (dx < 0 || dy < 0))) return;
      bordsSous.push(dx === 1 ? [x + 1, y, x + 1, y + 1] : dx === -1 ? [x, y, x, y + 1] : dy === 1 ? [x, y + 1, x + 1, y + 1] : [x, y, x + 1, y]);
    });
  });
  // monde de chaque sous-zone (pour placer les repères connus seulement par leur carte)
  const szMonde = new Map();
  Object.keys(ency.monde).forEach(wm => Object.values(ency.monde[wm]).forEach(sz => { if (!szMonde.has(sz)) szMonde.set(sz, wm); }));
  Object.keys(ency.mondeSous || {}).forEach(wm => Object.values(ency.mondeSous[wm]).forEach(l => l.forEach(sz => { if (!szMonde.has(sz)) szMonde.set(sz, wm); })));
  // centre de chaque zone et sous-zone, pour leur nom
  const centre = l => { const c = l.reduce((s, p) => [s[0] + p[0], s[1] + p[1]], [0, 0]); return [c[0] / l.length + .5, c[1] / l.length + .5]; };
  const aires = new Map();
  parSz.forEach((l, sz) => { const a = infos.get(sz).a; if (!aires.has(a)) aires.set(a, []); aires.get(a).push(...l); });
  const nomsAires = [...aires.entries()].map(([a, l]) => ({ n: ((referentielQuetes && referentielQuetes.aires) || {})[a] || (ency.aires || {})[a] || "", c: centre(l), t: l.length })).filter(x => x.n);
  const nomsSz = [...parSz.entries()].map(([sz, l]) => ({ n: infos.get(sz).n, c: centre(l), t: l.length, sz }));
  const aireSz = new Map();
  parSz.forEach((l, sz) => { const a = infos.get(sz).a; if (!aireSz.has(a)) aireSz.set(a, []); aireSz.get(a).push(sz); });
  const nomsSous = [...parSzCache.entries()].map(([sz, l]) => ({ n: infos.get(sz).n, c: centre(l), t: l.length, sz }));
  return carteCache = { ms: ency.mondeSous, m, q: referentielQuetes, pos, parSz, cachees, parSzCache, bordsSous, nomsSous, infos, aireSz, monstres: new Map(), bordsSz, bordsAire, szMonde, nomsAires, nomsSz, bornes: [x0, y0, x1 + 1, y1 + 1], vue: carteBornesVue(pos) || [x0, y0, x1 + 1, y1 + 1] };
}
/* couleur de terrain de chaque zone, inspirée de son allure en jeu (prairies d'Amakna, champs de Cania, neige de Frigost, pierre rouge de Brâkmar…) ;
   choisie à la main, rien n'est relevé dans les images du jeu ; chaque sous-zone est un peu plus claire ou plus foncée */
const CARTE_TERRAINS = { 0: "#a6c24a", 1: "#9cc94e", 2: "#4f8f45", 5: "#d8c48a", 6: "#5f8f3a", 7: "#c9d3dc", 8: "#d2c44c", 11: "#8a3b33", 12: "#8c6a48", 15: "#9a6fb0",
  18: "#d6c88e", 26: "#8a6a4a", 28: "#9fae4e", 30: "#d6c08a", 42: "#e6eef5", 45: "#9ccc63", 46: "#7fb24e", 48: "#dbe7f0", 49: "#d0dfe8", 50: "#5c4a60", 51: "#d2c08e",
  53: "#c9a54a", 54: "#5a4a72", 55: "#6f86c0", 57: "#9a958c", 59: "#c07a9a", 60: "#c07a9a", 61: "#e6b552", 62: "#7ab6b0", 63: "#7a9aa8", 64: "#a99cc8", 65: "#4a4458",
  66: "#9a958c", 68: "#a99cc8", 69: "#a8b86a", 71: "#e0c0d0", 72: "#a99cc8", 74: "#a99cc8", 76: "#a99cc8", 78: "#c8803e", 79: "#6f9a4c", 81: "#a99cc8", 82: "#d9cfb4",
  84: "#7a5a50", 86: "#6b6a7a", 87: "#a99cc8", 88: "#6a3a48", 92: "#4d5e44", 93: "#78a8a0", 95: "#d2c08e", 96: "#9bb35a", 102: "#88b870", 103: "#4d7090", 104: "#7c8cc8" };
const carteTeinte = {};                    // hsl de chaque couleur de terrain, calculé une fois
function carteHsl(hex) {
  if (carteTeinte[hex]) return carteTeinte[hex];
  const [r, g, b] = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255), max = Math.max(r, g, b), min = Math.min(r, g, b), l = (max + min) / 2, d = max - min;
  let h = 0, s = 0;
  if (d) { s = d / (1 - Math.abs(2 * l - 1)); h = max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4; h = (h * 60 + 360) % 360; }
  return carteTeinte[hex] = [h, s * 100, l * 100];
}
/* sous-zones dont l'allure diffère de leur zone : Lac de Cania (plaine herbeuse), cité de Sufokia (pierre blanche), rivage sufokien (sable clair) */
const CARTE_TERRAINS_SZ = { 56: "#a9c24c", 32: "#ece3cf", 490: "#ecd9a2", 6: "#dcd8cc", 896: "#4a3238", 31: "#6d7445", 232: "#66703f", 233: "#5f6a3c", 9: "#423a4e", 69: "#3f6b2e", 59: "#b9b6a8", 61: "#6e5a66",
  600: "#e9e6dc", 601: "#ecebe4", 602: "#f3f4f1", 603: "#e8eae6", 604: "#eff1ee", 605: "#dfe2df", 606: "#d4e7f0", 608: "#4a5256", 609: "#4f3b2a",
  610: "#a39461", 611: "#7a3426", 615: "#f1f3f0", 834: "#eef2f4", 902: "#575e62", 650: "#e9e6dc", 651: "#f0f2ef", 652: "#5b6064" };
function carteCouleur(info, sombre) {
  const d = ((info.id * 2654435761) >>> 0) % 13 - 6, base = CARTE_TERRAINS_SZ[info.id] || CARTE_TERRAINS[info.a];
  if (!base) { const h = (info.a * 137.508) % 360; return "hsl(" + h.toFixed(0) + "," + (sombre ? 30 : 42) + "%," + ((sombre ? 34 : 72) + d) + "%)"; }
  const [h, s, l] = carteHsl(base);
  // thème sombre : même teinte, plus foncée et un peu moins vive, pour garder le contraste avec les noms et les icônes
  const sat = sombre ? s * .75 : s, lum = sombre ? 14 + l * .38 : l;
  return "hsl(" + h.toFixed(0) + "," + sat.toFixed(0) + "%," + Math.max(8, Math.min(94, lum + d * (sombre ? .6 : .8))).toFixed(0) + "%)";
}

/* ── Repères (recalculés à l'ouverture et quand les données changent, pas à chaque image) ── */
/* monde d'un repère : celui de la sous-zone de sa carte si on la connaît, sinon celui qui a une carte à cette position ;
   aucun (repère masqué) si la position n'existe dans aucun des deux (dimensions, salles de donjon…) */
function carteMondeDe(carteId, x, y) {
  const D = carteDonnees(), z = carteId && referentielQuetes && referentielQuetes.sousZones ? szIndex().carte.get(carteId) : 0, k = carteCle(x, y);
  const dans = wm => !!(ency.monde[wm] && ency.monde[wm][k] !== undefined);
  if (z && D.szMonde.has(z) && dans(D.szMonde.get(z))) return D.szMonde.get(z);
  return dans(1) ? "1" : dans(2) ? "2" : "";
}
function carteCalculerReperes() {
  const r = { monde: carteVue.monde, donjons: [], quetes: [], zaaps: [], objectif: null, assistant: null };
  if (!carteDonnees()) return carteReperes = r;
  (ency.zaaps || []).forEach(([wm, x, y, sz, carte, sert, sortie]) => r.zaaps.push({ x, y, wm: String(wm), sz, carte, sert, sortie: !!sortie, nom: carteSousZone(sz).n }));
  try {
    const R = guideReperes();
    ((referentiel && referentiel.donjons) || []).forEach(d => {
      const c = R.coords[d.id];
      if (c) r.donjons.push({ x: c[0], y: c[1], wm: carteMondeDe(d.entree, c[0], c[1]), nom: d.nom, id: d.id, niv: d.niveauMin || d.niveau || 0 });
    });
  } catch (e) { journaliser("Carte : donjons non placés (" + e.message + ")"); }
  if (referentielQuetes) {
    const faites = quetesFaites() || {}, vues = new Set();
    const prendre = (q, s) => {
      if (!q || vues.has(q.id) || !q.depart || !Number.isFinite(q.depart.x)) return;
      vues.add(q.id);
      r.quetes.push({ x: q.depart.x, y: q.depart.y, wm: carteMondeDe(q.depart.carteId, q.depart.x, q.depart.y), nom: q.nom, pnj: q.depart.pnj || "", q, s, fait: !!faites[q.id] });
    };
    (referentielQuetes.regions || []).forEach(g => g.succes.forEach(s => s.quetes.forEach(q => prendre(q, s))));
    (referentielQuetes.autres || []).forEach(q => prendre(q, null));
  }
  try {
    const g = typeof guideChoisir === "function" && etat.groupe.length ? guideChoisir() : null;
    if (g && g.objectif && g.etape && g.etape.coords) r.objectif = { x: g.etape.coords[0], y: g.etape.coords[1], wm: carteMondeDe(0, g.etape.coords[0], g.etape.coords[1]) || "1", nom: g.objectif.nom, etape: g.etape.titre, o: g.objectif };
    if (typeof szMode === "function" && szMode()) {
      const z = szCourante()[guidePerso()];
      if (z) r.assistant = { nom: szNom(z), ids: new Set(szEstAire(z) ? szSousZonesDe(szAireId(z)).map(x => x.id) : [z]) };
    }
  } catch (e) { journaliser("Carte : objectif de l'Assistant non placé (" + e.message + ")"); }
  // rangés par sous-zone du monde affiché : la bulle de survol les compte
  const D = carteDonnees(), parSz = r.parSz = new Map(), case_ = sz => parSz.get(sz) || (parSz.set(sz, { donjons: [], quetes: 0, faites: 0 }), parSz.get(sz));
  carteDuMonde(r.donjons).forEach(p => { const sz = D.pos.get(carteCle(p.x, p.y)); if (sz !== undefined) case_(sz).donjons.push(p.nom); });
  carteDuMonde(r.quetes).forEach(p => { const sz = D.pos.get(carteCle(p.x, p.y)); if (sz !== undefined) case_(sz)[p.fait ? "faites" : "quetes"]++; });
  carteDuMonde(r.zaaps).forEach(p => { const sz = D.pos.get(carteCle(p.x, p.y)); if (sz !== undefined) (case_(sz).zaaps || (case_(sz).zaaps = [])).push(p.nom + (p.sortie ? " (sortie seulement)" : "")); });
  return carteReperes = r;
}
const carteDuMonde = l => l.filter(p => p.wm === carteVue.monde);

/* ── Page ── */
function ouvrirCarte() {
  if (!encyDemande) { encyDemande = true; envoyer("encyclopedie-lire"); }
  if (!carteDom) carteConstruire();
  carteReperes = null;
  carteAfficher();
}
function carteConstruire() {
  const racine = document.getElementById("carte-contenu");
  const d = carteDom = { racine };
  const outils = el("div", "cm-outils");
  d.monde = carteMenuMondes();
  d.etage = el("div", "cm-mondes cm-etages");
  [["surface", "Surface"], ["sous", "⤵ Souterrains"]].forEach(([v, nom]) => {
    const b = el("button", "cm-monde", nom); b.type = "button"; b.dataset.etage = v;
    b.title = v === "sous" ? "Ne montrer que les sous-zones cachées sous la surface : souterrains, grottes, mines…" : "Carte de la surface";
    b.addEventListener("click", () => { carteVue.etage = v; carteGarder(); carteEtat.cible = null; carteAfficher(); });
    d.etage.append(b);
  });
  const rech = el("div", "cm-recherche");
  d.recherche = document.createElement("input");
  d.recherche.type = "search"; d.recherche.placeholder = "Coordonnées (ex. 4,-18), zone, donjon ou ressource…"; d.recherche.setAttribute("aria-label", "Chercher sur la carte");
  d.resultats = el("ul", "cm-resultats"); d.resultats.hidden = true;
  d.recherche.addEventListener("input", () => carteChercher(false));
  d.recherche.addEventListener("keydown", ev => {
    if (ev.key === "Enter") { ev.preventDefault(); carteChercher(true); }
    if (ev.key === "Escape") { d.resultats.hidden = true; }
  });
  d.recherche.addEventListener("blur", () => setTimeout(() => { d.resultats.hidden = true; }, 200));
  rech.append(d.recherche, d.resultats);
  d.calques = el("div", "cm-calques");
  [["zaaps", "Zaaps"], ["donjons", "Donjons"], ["quetes", "Départs de quêtes"], ["faites", "Quêtes déjà faites"], ["objectif", "Objectif de l'Assistant"], ["assistant", "Zone de l'Assistant"], ["caches", "Souterrains"], ["passages", "Passages bloqués"]].forEach(([k, nom]) => {
    const l = el("label", "cm-calque cm-calque-" + k), c = document.createElement("input");
    c.type = "checkbox"; c.checked = !!carteVue.calques[k];
    c.addEventListener("change", () => { carteVue.calques[k] = c.checked; carteGarder(); carteDessiner(); carteMajFiltres(); });
    const ic = { donjons: "donjon", quetes: "quete", faites: "faite", caches: "souterrain", zaaps: "zaap" }[k];
    l.append(c, ic ? carteIconeImage(ic, 16) : el("i", "cm-puce"), " " + nom); d.calques.append(l);
  });
  d.recolte = carteMenuRecoltes();
  d.filtres = el("div", "cm-filtres");
  const ed = carteBarreEdition();                 // mode « Modifier les passages » (49-passages.js)
  outils.append(d.monde, d.etage, rech, d.recolte, ed.bouton, d.calques, d.filtres);

  const corps = el("div", "cm-corps");
  d.cadre = el("div", "cm-cadre");
  d.canvas = document.createElement("canvas");
  d.canvas.setAttribute("aria-label", "Carte du monde : glisser pour déplacer, molette pour zoomer, clic pour le détail d'une case");
  d.bulle = el("div", "cm-bulle"); d.bulle.hidden = true;
  d.vide = el("div", "cm-vide"); d.vide.hidden = true;
  const zoom = el("div", "cm-zoom");
  [["+", "Zoomer", () => carteZoomer(1.4)], ["−", "Dézoomer", () => carteZoomer(1 / 1.4)], ["⌂", "Voir tout le monde", () => carteCadrer()]].forEach(([t, titre, f]) => {
    const b = el("button", "", t); b.type = "button"; b.title = titre; b.addEventListener("click", f); zoom.append(b);
  });
  d.toast = el("div", "cm-toast"); d.toast.hidden = true; d.toast.setAttribute("role", "status");
  d.cadre.append(d.canvas, d.bulle, zoom, ed.barre, d.vide);
  document.body.append(d.toast);
  d.panneau = el("aside", "cm-panneau");
  corps.append(d.cadre, d.panneau);
  racine.replaceChildren(outils, corps);
  carteSouris();
  new ResizeObserver(() => carteDessiner()).observe(d.cadre);
}
function carteChangerMonde(wm) {
  carteVue.monde = String(wm); carteGarder();
  carteEtat.s = 0; carteEtat.choix = null; carteEtat.marque = null; carteEtat.cible = null; carteEtat.zone = null; carteEtat.ressource = null;
  carteAfficher(); carteMajFiltres(); carteMajPanneau();
}
function carteAfficher() {
  if (!carteDom) return;
  if (ency && ency.monde && !ency.monde[carteVue.monde]) carteVue.monde = "1";
  const d = carteDom, D = carteDonnees();
  carteMajMenuMondes();
  d.etage.querySelectorAll("button").forEach(b => b.classList.toggle("actif", b.dataset.etage === carteVue.etage));
  if (D) d.etage.lastChild.textContent = "⤵ Souterrains (" + D.parSzCache.size + ")";
  d.etage.hidden = !D || !D.parSzCache.size;
  if (d.etage.hidden && carteSous()) { carteVue.etage = "surface"; carteGarder(); }
  d.cadre.classList.toggle("cm-souterrain", carteSous());
  d.vide.hidden = !!D;
  if (!D) carteVide();
  if (D && (!carteReperes || carteReperes.monde !== carteVue.monde)) carteCalculerReperes();
  if (D && !carteEtat.s) carteCadrer(true);
  carteMajRecoltes();
  carteMajFiltres();
  carteMajPanneau();
  carteMajEdition();
  carteDessiner();
}
function carteVide() {
  const v = carteDom.vide;
  if (!encyLu) { v.replaceChildren(el("p", "", "Lecture des données…")); return; }
  if (encyImport && !ency) { v.replaceChildren(el("p", "", encyStatutTexte || "Téléchargement des données…"), el("p", "note", "La carte du monde arrive à la fin, avec les positions des cartes.")); return; }
  if (encyImport) {
    v.replaceChildren(el("p", "", "Téléchargement de la carte du monde" + (carteDl > 0 ? " · " + Math.round(carteDl * 100) + " %" : "…")), el("p", "note", "Les positions des cartes viennent de l'API DofusDB, une seule fois (environ 8 800 cartes)."));
    return;
  }
  const b = el("button", "bouton", ency ? "Télécharger la carte du monde" : "Télécharger les données (environ une minute)"); b.type = "button";
  b.addEventListener("click", () => { carteDl = 0; if (ency) encyCompleter(); else encyLancerImport(); carteVide(); });
  v.replaceChildren(el("p", "", ency ? "La carte du monde n'est pas encore téléchargée." : "La carte utilise les données de l'Encyclopédie, pas encore téléchargées."),
    el("p", "note", "Les positions des cartes viennent de l'API DofusDB. Aucune image n'est utilisée : la carte est dessinée par Compagnon."), b);
}
function carteProgression(f) {
  carteDl = f < 0 ? null : f;
  if (f < 0) journaliser("Carte : positions des cartes non reçues");
  if (carteDom && !carteDonnees() && carteVisible()) carteVide();
}
function carteRafraichir() {
  carteCache = null; carteReperes = null; carteRecIndex = null; carteRecCache = null;
  if (carteDl === 1 || (ency && ency.monde)) carteDl = null;
  if (carteDom && carteVisible()) carteAfficher();
}
const carteVisible = () => document.getElementById("carte").classList.contains("visible");

/* ── Vue : cadrage, zoom, conversion écran ↔ monde ── */
function carteTaille() { const r = carteDom.cadre.getBoundingClientRect(); return [Math.max(1, r.width), Math.max(1, r.height)]; }
function carteCadrer(silencieux) {
  const D = carteDonnees();
  if (!D) return;
  const [w, h] = carteTaille(), [x0, y0, x1, y1] = D.vue;
  carteEtat.s = Math.max(CARTE_ZOOM_MIN, Math.min(CARTE_ZOOM_MAX, Math.min((w - 30) / (x1 - x0), (h - 30) / ((y1 - y0) * CARTE_RATIO))));
  carteEtat.ox = w / 2 - (x0 + x1) / 2 * carteEtat.s; carteEtat.oy = h / 2 - (y0 + y1) / 2 * carteH();
  if (!silencieux) carteDessiner();
}
/* zoom le plus petit : le monde affiché tient dans la fenêtre, avec un peu de marge, jamais plus petit */
function carteZoomMin() {
  const D = carteDonnees();
  if (!D || !D.vue) return CARTE_ZOOM_MIN;
  const [w, h] = carteTaille(), [x0, y0, x1, y1] = D.vue;
  return Math.min(CARTE_ZOOM_MAX, Math.max(CARTE_ZOOM_MIN, .85 * Math.min((w - 30) / Math.max(1, x1 - x0), (h - 30) / (Math.max(1, y1 - y0) * CARTE_RATIO))));
}
function carteCentrer(x, y, s) {
  const [w, h] = carteTaille();
  if (s) carteEtat.s = Math.max(carteZoomMin(), Math.min(CARTE_ZOOM_MAX, s));
  carteEtat.ox = w / 2 - (x + .5) * carteEtat.s; carteEtat.oy = h / 2 - (y + .5) * carteH();
  carteDessiner();
}
function carteZoomer(f, mx, my) {
  const [w, h] = carteTaille(), px = mx === undefined ? w / 2 : mx, py = my === undefined ? h / 2 : my, e = carteEtat;
  const s = Math.max(Math.min(carteZoomMin(), e.s), Math.min(CARTE_ZOOM_MAX, e.s * f));
  e.ox = px - (px - e.ox) * s / e.s; e.oy = py - (py - e.oy) * s / e.s; e.s = s;
  carteDessiner();
}
const carteCase = (mx, my) => [Math.floor((mx - carteEtat.ox) / carteEtat.s), Math.floor((my - carteEtat.oy) / carteH())];
/* cadrer un ensemble de sous-zones */
function carteCadrerSur(ids) {
  const l = [...ids].flatMap(z => carteCoordsSz(z));
  if (!l.length) return false;
  const xs = l.map(p => p[0]), ys = l.map(p => p[1]), [w, h] = carteTaille();
  const x0 = Math.min(...xs), x1 = Math.max(...xs) + 1, y0 = Math.min(...ys), y1 = Math.max(...ys) + 1;
  carteCentrer((x0 + x1) / 2 - .5, (y0 + y1) / 2 - .5, Math.min(40, (w - 80) / (x1 - x0), (h - 80) / ((y1 - y0) * CARTE_RATIO)));
  return true;
}

/* ── Souris : glisser, molette, survol, clic ── */
function carteSouris() {
  const c = carteDom.canvas;
  let appui = null;
  const local = ev => { const r = c.getBoundingClientRect(); return [ev.clientX - r.left, ev.clientY - r.top]; };
  // mode « Modifier les passages » : le bouton gauche trace, le droit (ou l'outil Déplacer) déplace la carte
  c.addEventListener("pointerdown", ev => { if (ev.button !== 0 && !carteEdition.actif) return; if (appui || carteEdition.trait) return; const [x, y] = local(ev);
    if (carteEdition.actif && ev.button === 0 && carteEdition.outil !== "bouger") { c.setPointerCapture(ev.pointerId); carteEditerDebut(x, y); return; }
    appui = { x, y, ox: carteEtat.ox, oy: carteEtat.oy, bouge: false }; c.setPointerCapture(ev.pointerId); });
  c.addEventListener("pointermove", ev => {
    const [x, y] = local(ev);
    if (carteEdition.trait) { carteEditerVers(x, y); return; }
    if (appui) {
      if (Math.abs(x - appui.x) + Math.abs(y - appui.y) > 4) appui.bouge = true;
      if (appui.bouge) { carteEtat.ox = appui.ox + x - appui.x; carteEtat.oy = appui.oy + y - appui.y; c.classList.add("glisse"); carteDom.bulle.hidden = true; carteDessiner(); return; }
    }
    if (carteEdition.actif) { carteEditerSurvol(x, y); return; }
    carteSurvoler(x, y);
  });
  c.addEventListener("contextmenu", ev => { if (carteEdition.actif) ev.preventDefault(); });
  c.addEventListener("pointercancel", () => { appui = null; c.classList.remove("glisse"); if (carteEdition.trait) carteEditerFin(); });
  c.addEventListener("pointerup", ev => {
    if (carteEdition.trait) { carteEditerFin(); return; }
    const a = appui; appui = null; c.classList.remove("glisse");
    if (a && !a.bouge && !carteEdition.actif) {
      const [x, y] = local(ev), [cx, cy] = carteCase(x, y);
      carteEtat.choix = [cx, cy]; carteMajPanneau(); carteDessiner();
      if (carteDonnees() && carteDonnees().pos.has(carteCle(cx, cy))) carteCopierTravel(cx, cy, x, y);
    }
  });
  c.addEventListener("pointerleave", () => { if (!appui && !carteEdition.trait) { carteEdition.cible = null; carteEtat.survol = null; carteEtat.cible = null; carteDom.bulle.hidden = true; carteDessiner(); } });
  c.addEventListener("wheel", ev => { ev.preventDefault(); const [x, y] = local(ev); carteZoomer(ev.deltaY < 0 ? 1.18 : 1 / 1.18, x, y); }, { passive: false });
  c.addEventListener("dblclick", ev => { if (carteEdition.actif) return; const [x, y] = local(ev); carteZoomer(1.8, x, y); });
}
function carteIci(x, y) {
  const R = carteReperes || {}, ici = p => p.x === x && p.y === y;
  return { donjons: carteDuMonde(R.donjons || []).filter(ici), quetes: carteDuMonde(R.quetes || []).filter(ici), zaaps: carteDuMonde(R.zaaps || []).filter(ici), objectif: R.objectif && R.objectif.wm === carteVue.monde && ici(R.objectif) ? R.objectif : null };
}
function carteSurvoler(mx, my) {
  const D = carteDonnees(), b = carteDom.bulle;
  if (!D) return;
  const [x, y] = carteCase(mx, my), k = carteCle(x, y), avant = carteEtat.survol, sous = carteSous();
  const sz = sous ? (D.cachees.get(k) || [])[0] : D.pos.get(k);
  // de loin, on survole une zone entière ; de près, une sous-zone ; sous terre, toujours la sous-zone cachée
  const cible = sz === undefined ? null : sous ? { sz } : carteEtat.s < 16 ? { aire: D.infos.get(sz).a } : { sz };
  const change = !avant || avant[0] !== x || avant[1] !== y || JSON.stringify(cible) !== JSON.stringify(carteEtat.cible);
  carteEtat.survol = [x, y]; carteEtat.cible = cible;
  if (change) carteDessiner();
  if (!change && !b.hidden) { carteBullePlacer(mx, my); return; }
  b.replaceChildren(...carteBulle(x, y));
  b.hidden = false;
  carteBullePlacer(mx, my);
}
function carteBullePlacer(mx, my) {
  const b = carteDom.bulle, [w, h] = carteTaille(), bw = b.offsetWidth, bh = b.offsetHeight;
  b.style.left = Math.min(mx + 16, w - bw - 8) + "px"; b.style.top = (my + 16 + bh > h - 8 ? Math.max(8, my - bh - 12) : my + 16) + "px";
}
/* contenu de la bulle : la position de la carte, puis ses ressources récoltables rangées par type
   (ressources choisies d'abord, puis types les plus abondants ; dans un type, du plus haut niveau au plus bas) */
function carteBulle(x, y) {
  const l = [el("span", "cm-b-titre", "[" + x + ", " + y + "]")], rc = carteRecoltesIci(x, y);
  if (!rc.length) return l;
  const choisies = new Set(carteVue.recoltes || []), groupes = new Map(), o = id => (ency && ency.objets[id]) || [];
  rc.forEach(([id, q]) => {
    const t = o(id)[1] || 0;
    if (!groupes.has(t)) groupes.set(t, { nom: ((ency && ency.types[t]) || [])[0] || "Autres", l: [], total: 0, choisi: false });
    const g = groupes.get(t); g.l.push([id, q]); g.total += q; if (choisies.has(id)) g.choisi = true;
  });
  [...groupes.values()].sort((a, b) => b.choisi - a.choisi || b.total - a.total || a.nom.localeCompare(b.nom, "fr")).forEach(g => {
    const bloc = el("span", "cm-b-groupe"), rang = el("span", "cm-b-recoltes");
    bloc.append(el("span", "cm-b-type", g.nom + " · " + g.total));
    g.l.sort((a, b) => choisies.has(b[0]) - choisies.has(a[0]) || (o(b[0])[2] || 0) - (o(a[0])[2] || 0)).forEach(([id, q]) => {
      const r = el("span", "cm-b-rec" + (choisies.has(id) ? " choisie" : ""));
      if (o(id)[3]) { const img = document.createElement("img"); img.alt = ""; chargerImage(img, iconeItem(o(id)[3]), () => { img.style.visibility = "hidden"; }); r.append(img); }
      r.append(el("b", "", "×" + q)); rang.append(r);
    });
    bloc.append(rang); l.push(bloc);
  });
  return l;
}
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
/* ambiance relevée sur les captures DofusDB de l'utilisateur (nord et sud du continent, îles de l'est et de l'ouest) : couleurs et décors choisis à la main */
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
  const T = carteCouleursTheme(), e = carteEtat, s = e.s, sh = s * CARTE_RATIO, X = x => e.ox + x * s, Y = y => e.oy + y * sh;
  const R = carteReperes || {}, cal = carteVue.calques;
  // sous-zones mises en avant (ressource, zone cherchée) : les autres sont estompées
  const avant = e.ressource ? e.ressource.ids : e.zone ? e.zone.ids : null, rec = carteRecolte(), avantCases = avant ? carteCasesDe(avant) : null;
  const visible = (x, y) => X(x + 1) >= 0 && X(x) <= w && Y(y + 1) >= 0 && Y(y) <= h;
  const sous = carteSous(), estompe = k => (avantCases && !avantCases.has(k)) || (rec && !rec.cases.has(k));
  carteFond(g, D, T, w, h, s, sh, X, Y, visible, sous);
  if (sous) {
    // étage souterrain : la surface en ombre grise pour se repérer, les sous-zones cachées en couleur
    g.fillStyle = T.inkA(T.sombre ? .07 : .09);
    D.pos.forEach((sz, k) => { const [x, y] = k.split(",").map(Number); if (visible(x, y)) g.fillRect(X(x), Y(y), s + .5, sh + .5); });
    D.cachees.forEach((l, k) => {
      const [x, y] = k.split(",").map(Number);
      if (!visible(x, y)) return;
      g.globalAlpha = estompe(k) ? .28 : 1; g.fillStyle = carteCouleur(D.infos.get(l[0]), T.sombre); g.fillRect(X(x), Y(y), s + .5, sh + .5);
    });
  } else D.parSz.forEach((l, sz) => {
    g.fillStyle = carteCouleur(D.infos.get(sz), T.sombre);
    l.forEach(([x, y]) => { if (!visible(x, y)) return; g.globalAlpha = estompe(carteCle(x, y)) ? .28 : 1; carteCaseRonde(g, D.pos, x, y, X(x), Y(y), s, sh); });
  });
  g.globalAlpha = 1;
  if (!sous) { carteTrousFond(g, D, s, sh, X, Y, visible); carteIles(g, D, s, sh, X, Y, visible); }
  if (!sous && !avantCases && !rec) { cartePeindre(g, D, T, s, sh, X, Y, visible); carteEaux(g, D, s, sh, X, Y, visible); carteCuvettes(g, D, s, sh, X, Y, visible); carteChamps(g, D, s, sh, X, Y, visible); carteMontagnes(g, D, T, s, sh, X, Y, visible); }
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
    g.strokeStyle = T.sombre ? "rgba(255,255,255," + (s >= 14 ? .1 : .06) + ")" : "rgba(255,255,255," + (s >= 14 ? .5 : .32) + ")"; g.lineWidth = 1; g.stroke();
  }
  if (!sous) { carteRemparts(g, s, sh, X, Y, visible); carteEnceintes(g, s, sh, X, Y, visible); carteEmblemes(g, D, s, sh, X, Y); }
  // zone ou sous-zone survolée : éclaircie et entourée
  const survolee = e.cible ? new Set(e.cible.aire !== undefined ? D.aireSz.get(e.cible.aire) || [] : [e.cible.sz]) : null;
  if (survolee) {
    g.fillStyle = T.sombre ? "rgba(255,255,255,.16)" : "rgba(255,255,255,.38)";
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
    carteDuMonde(R.quetes || []).forEach(p => { if (cal.faites || !p.fait) { const k = carteCle(p.x, p.y); parCase.set(k, parCase.get(k) === "quete" || !p.fait ? "quete" : "faite"); } });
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
  if (typeof carteDessinerCircuit === "function" && rec) carteDessinerCircuit(g, X, Y, s, sh, T);      // circuit de récolte choisi (48-circuits-recolte.js)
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
/* icônes dessinées à la manière du jeu (rien n'est copié) : point d'exclamation doré pour une quête, crâne sur écu pour un donjon */
function carteIcone(g, genre, cx, cy, t) {
  g.save();
  if (genre === "quete" || genre === "faite") {
    const fait = genre === "faite", trait = Math.max(1.2, t * .09);
    const haut = cy - t * .5, bas = cy + t * .14, l1 = t * .17, l2 = t * .09, rp = t * .13, yp = cy + t * .36;
    const forme = () => {
      g.beginPath();
      g.moveTo(cx - l1, haut + l1); g.arc(cx, haut + l1, l1, Math.PI, 0); g.lineTo(cx + l2, bas); g.arc(cx, bas, l2, 0, Math.PI); g.closePath();
      g.moveTo(cx + rp, yp); g.arc(cx, yp, rp, 0, Math.PI * 2);
    };
    const dg = g.createLinearGradient(0, haut, 0, yp + rp);
    if (fait) { dg.addColorStop(0, "#d5d8dd"); dg.addColorStop(1, "#8d939c"); } else { dg.addColorStop(0, "#fff3a0"); dg.addColorStop(.45, "#ffd23a"); dg.addColorStop(1, "#e08a00"); }
    g.globalAlpha = fait ? .75 : 1;
    forme(); g.lineJoin = "round"; g.lineWidth = trait * 2.2; g.strokeStyle = fait ? "#3c4048" : "#3a2100"; g.stroke();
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
  c.width = c.height = Math.round(t * dpr); c.className = "cm-icone"; c.style.width = c.style.height = t + "px";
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

/* ── Panneau de détail d'une case ── */
function carteMajPanneau() {
  const p = carteDom.panneau, D = carteDonnees(), e = carteEtat;
  const blocs = [];
  if (D && e.choix) {
    const [x, y] = e.choix, sz = D.pos.get(carteCle(x, y)), ici = carteIci(x, y), info = sz !== undefined ? D.infos.get(sz) : null;
    const tete = el("div", "cm-p-tete");
    const copier = carteBouton("📋 Copier /travel " + x + "," + y, () => carteCopierTravel(x, y), "bouton-petit cm-p-travel", "Copier la commande à coller dans le chat du jeu");
    tete.append(el("h3", "", "[" + x + ", " + y + "]"), copier);
    blocs.push(tete);
    if (info) {
      blocs.push(el("p", "cm-p-zone", info.n + (info.l ? " · niveau " + info.l : "")), el("p", "note", info.aire));
      const act = el("div", "cm-p-actions");
      act.append(carteBouton("Toute la zone en avant", () => carteMettreEnAvant("zone", info.aire, new Set([...D.infos.values()].filter(i => i.a === info.a).map(i => i.id)))));
      if (typeof szMode === "function" && szMode() && szIndex().parId.has(sz)) act.append(carteBouton("Suivre dans l'Assistant", () => { szAller(sz); carteReperes = null; carteCalculerReperes(); carteDessiner(); etatLiaison("L'Assistant suit maintenant : " + info.n); }));
      blocs.push(act);
    } else blocs.push(el("p", "note", "Aucune carte connue à cette position."));
    if (ici.zaaps.length) {
      const b = el("div", "cm-p-bloc cm-p-zaap"); b.append(el("h4", "", "🌀 Zaap : " + ici.zaaps.map(z => z.nom).join(", ")));
      if (ici.zaaps.some(z => z.sortie)) b.append(el("p", "note", "Zaap de sortie : il permet de quitter cette dimension vers les autres zaaps, mais on ne peut pas y venir par zaap."));
      const n = ici.zaaps.reduce((n, z) => n + z.sert.length, 0);
      if (n) b.append(el("p", "note", "Sert de zaap à " + n + " sous-zone" + (n > 1 ? "s" : "") + "."));
      blocs.push(b);
    } else if (info) {
      const z = carteZaapProche(x, y);
      if (z) { const b = el("div", "cm-p-bloc cm-p-zaap"); b.append(el("h4", "", "🌀 Zaap le plus proche"), carteBouton(z.nom + " [" + z.x + ", " + z.y + "] · " + z.d + " carte" + (z.d > 1 ? "s" : "") + (z.sortie ? " · sortie seulement" : ""), () => carteVoir(z.x, z.y, z.wm), "as-lien", "Aller au zaap sur la carte"), carteBouton("📋 /travel " + z.x + "," + z.y, () => carteCopierTravel(z.x, z.y), "bouton-petit")); blocs.push(b); }
    }
    if (ici.objectif) {
      const b = el("div", "cm-p-bloc"); b.append(el("h4", "", "🎯 Objectif de l'Assistant"), el("p", "", ici.objectif.nom), el("p", "note", ici.objectif.etape || ""), carteBouton("Ouvrir l'Assistant", () => aller("conseiller")));
      blocs.push(b);
    }
    if (ici.donjons.length) {
      const b = el("div", "cm-p-bloc"); b.append(el("h4", "", "🏰 Entrée de donjon"));
      ici.donjons.forEach(d => b.append(carteBouton(d.nom + (d.niv ? " · niv. " + d.niv : ""), () => ouvrirFicheEncy("donjons", d.id), "as-lien")));
      blocs.push(b);
    }
    if (ici.quetes.length) {
      const b = el("div", "cm-p-bloc"), ul = el("ul", "cm-p-quetes");
      b.append(el("h4", "", "❗ Quêtes qui commencent ici (" + ici.quetes.length + ")"));
      ici.quetes.sort((a, c) => (a.fait ? 1 : 0) - (c.fait ? 1 : 0) || a.nom.localeCompare(c.nom, "fr")).forEach(p => {
        const li = el("li", p.fait ? "fait" : "");
        li.append(carteBouton((p.fait ? "✓ " : "") + p.nom, () => ouvrirSolution(p.q, p.s, [p.q]), "as-lien", "Ouvrir la solution de la quête"));
        if (p.pnj) li.append(el("small", "", " auprès de " + p.pnj));
        ul.append(li);
      });
      b.append(ul); blocs.push(b);
    }
    carteCacheesIci(x, y).forEach(z => {
      const i = D.infos.get(z), b = el("div", "cm-p-bloc cm-p-cachee");
      b.append(el("h4", "", "⤵ Aussi à cette position : " + i.n), el("p", "note", [i.aire, i.l ? "niveau " + i.l : "", carteCoordsSz(z).length + " cartes"].filter(Boolean).join(" · ")));
      const act = el("div", "cm-p-actions");
      act.append(carteBouton("Voir toute la sous-zone", () => carteMettreEnAvant("zone", i.n, new Set([z]))));
      if (typeof szMode === "function" && szMode() && szIndex().parId.has(z)) act.append(carteBouton("Suivre dans l'Assistant", () => { szAller(z); carteReperes = null; carteCalculerReperes(); carteDessiner(); etatLiaison("L'Assistant suit maintenant : " + i.n); }));
      b.append(act);
      const mons = ency ? carteMonstresCache(z) : [];
      if (mons.length) { const ic = el("div", "cm-p-monstres"); mons.slice(0, 18).forEach(m => { const bt = boutonEncy("", () => ouvrirFicheEncy("bestiaire", m.id), "ency-farm-icone", m.n); bt.append(iconeBestiaire(m.id)); ic.append(bt); }); b.append(ic); }
      blocs.push(b);
    });
    const rc = carteRecoltesIci(x, y);
    if (rc.length) {
      const b = el("div", "cm-p-bloc"), ul = el("ul", "cm-p-recoltes");
      b.append(el("h4", "", "🌿 Ressources à récolter (" + rc.length + ")"));
      rc.forEach(([id, q, sous]) => {
        const li = el("li"), bt = carteBouton("", () => carteBasculerRecolte(id), "as-lien" + (carteVue.recoltes.includes(id) ? " cm-p-choisie" : ""), carteVue.recoltes.includes(id) ? "Ne plus montrer cette ressource" : "Montrer aussi cette ressource sur la carte"), o = ency.objets[id];
        const img = document.createElement("img"); img.alt = ""; img.className = "cm-p-icone";
        if (o && o[3]) chargerImage(img, iconeItem(o[3]), () => img.remove()); else img.remove();
        bt.append(img, carteNomObjet(id) + (o && o[2] ? " · niv. " + o[2] : ""));
        li.append(bt, el("small", "", " ×" + q + (sous ? " · souterrain" : "")));
        ul.append(li);
      });
      b.append(ul); blocs.push(b);
    }
    if (info && ency) {
      const mons = carteMonstres(sz);
      if (mons.length) {
        const b = el("div", "cm-p-bloc"), ic = el("div", "cm-p-monstres");
        b.append(el("h4", "", "Monstres de la sous-zone (" + mons.length + ")"));
        mons.slice(0, 24).forEach(m => { const bt = boutonEncy("", () => ouvrirFicheEncy("bestiaire", m.id), "ency-farm-icone", m.n); bt.append(iconeBestiaire(m.id)); ic.append(bt); });
        b.append(ic); blocs.push(b);
      }
    }
    if (e.ressource && sz !== undefined && e.ressource.ids.has(sz)) {
      const z = e.ressource.zones.find(z => z.ids.has(sz));
      if (z) { const b = el("div", "cm-p-bloc"); b.append(el("h4", "", "Ressource : " + e.ressource.nom), el("p", "", z.monstres.slice(0, 6).map(m => m.m.n + " " + texteTaux(m.taux, m.taux, m.cond)).join(", "))); blocs.push(b); }
    }
  } else {
    blocs.push(el("h3", "", "Carte du monde"),
      el("p", "note", "Glisse pour te déplacer, molette pour zoomer, clic sur une case pour voir ce qui s'y trouve."));
    const leg = el("ul", "cm-legende");
    [["donjon", "Entrée de donjon"], ["quete", "Départ de quête à faire"], ["faite", "Départ de quête déjà faite"], ["zaap", "Zaap"], ["souterrain", "Souterrain ou sous-zone cachée"], ["cm-l-objectif", "Objectif de l'Assistant"], ["cm-l-assistant", "Zone suivie par l'Assistant"]].forEach(([c, t]) => { const li = el("li"); li.append(c.startsWith("cm-") ? el("i", c) : carteIconeImage(c, 20), " " + t); leg.append(li); });
    blocs.push(leg);
    const R = carteReperes;
    if (R && R.objectif && carteVue.calques.objectif) blocs.push(carteBouton("🎯 Aller à l'objectif : " + R.objectif.nom, () => carteVoir(R.objectif.x, R.objectif.y, R.objectif.wm)));
    if (R && R.assistant && carteVue.calques.assistant) blocs.push(carteBouton("Voir la zone de l'Assistant : " + R.assistant.nom, () => carteCadrerSur(R.assistant.ids)));
    blocs.push(el("p", "note cm-source", "Positions des cartes : API DofusDB. Dessin : Compagnon, sans image du jeu."));
  }
  if (typeof carteBlocCircuits === "function" && carteRecolte()) blocs.splice(e.choix ? 0 : 1, 0, carteBlocCircuits());   // circuits de récolte (48-circuits-recolte.js)
  p.replaceChildren(...blocs);
}
function carteBouton(texte, f, classe, titre) { const b = el("button", classe || "bouton-petit", texte); b.type = "button"; if (titre) b.title = titre; b.addEventListener("click", f); return b; }
function carteMonstres(sz) {
  const l = [], vus = new Set();
  Object.entries(ency.monstres).forEach(([id, m]) => {
    if (!m.z.includes(sz) || vus.has(m.n) || (typeof encyAPart === "function" && encyAPart(m))) return;
    vus.add(m.n); l.push({ id: Number(id), n: m.n, niv: (m.g[0] || [0])[0] });
  });
  return l.sort((a, b) => a.niv - b.niv);
}

/* ── Mise en avant (ressource, zone) et pastilles de filtre ── */
function carteMettreEnAvant(genre, nom, ids, zones) {
  carteEtat.ressource = genre === "ressource" ? { nom, ids, zones } : null;
  carteEtat.zone = genre === "zone" ? { nom, ids } : null;
  const D = carteDonnees();
  // la ressource ou la zone peut être dans l'autre monde (Incarnam)
  if (D && ![...ids].some(z => D.parSz.has(z) || D.parSzCache.has(z))) {
    const autre = carteMondes().map(m => m[0]).find(wm => wm !== carteVue.monde && [...ids].some(z => D.szMonde.get(z) === wm));
    if (autre) { carteVue.monde = autre; carteGarder(); carteAfficher(); }
  }
  carteMajFiltres(); carteMajPanneau();
  if (!carteCadrerSur(ids)) carteDessiner();
}
function carteMajFiltres() {
  const f = carteDom.filtres, e = carteEtat, l = [];
  const pastille = (texte, retirer) => { const b = el("button", "cm-pastille", texte + " ✕"); b.type = "button"; b.title = "Retirer"; b.addEventListener("click", retirer); return b; };
  if (e.ressource) l.push(pastille("Ressource : " + e.ressource.nom + " (" + e.ressource.zones.length + " sous-zones)", () => { e.ressource = null; carteMajFiltres(); carteMajPanneau(); carteDessiner(); }));
  const rec = carteRecolte();
  if (rec) {
    rec.ids.size <= 6 ? [...rec.ids].forEach(id => l.push(pastille("🌿 " + carteNomObjet(id), () => carteBasculerRecolte(id))))
      : l.push(pastille("🌿 " + rec.ids.size + " ressources", () => carteChoisirRecoltes([])));
    if (rec.ids.size > 1 && rec.ids.size <= 6) l.push(pastille("Tout retirer", () => carteChoisirRecoltes([])));
    l.push(el("span", "cm-filtres-note", rec.cases.size + " cartes · autres icônes masquées"));
  }
  if (e.zone) l.push(pastille("Zone : " + e.zone.nom, () => { e.zone = null; carteMajFiltres(); carteDessiner(); }));
  if (e.marque) l.push(pastille("Position [" + e.marque.join(", ") + "]", () => { e.marque = null; carteMajFiltres(); carteDessiner(); }));
  f.replaceChildren(...l); f.hidden = !l.length;
}
/* sous-zones où trouver une ressource (mêmes règles que « Où la chercher » de l'Encyclopédie) */
function carteRessource(id) {
  if (!ency) return;
  const zones = encyZonesFarm(id), parNom = new Map();
  Object.entries(ency.zones).forEach(([z, v]) => { const k = v[0]; if (!parNom.has(k)) parNom.set(k, []); parNom.get(k).push(Number(z)); });
  const l = zones.map(z => ({ ...z, ids: new Set(parNom.get(z.nom) || []) })), ids = new Set(l.flatMap(z => [...z.ids]));
  const o = ency.objets[id];
  aller("carte");
  carteMettreEnAvant("ressource", o ? o[0] : "objet " + id, ids, l);
  if (!ids.size) etatLiaison("Aucune zone connue pour cette ressource");
}
function carteVoir(x, y, wm) {
  aller("carte");
  const D0 = ency && ency.monde;
  if (wm && D0 && D0[wm]) carteVue.monde = String(wm);
  else if (D0 && D0[1] && !D0[1][carteCle(x, y)] && D0[2] && D0[2][carteCle(x, y)]) carteVue.monde = "2";
  else carteVue.monde = "1";
  carteGarder();
  carteEtat.marque = [x, y]; carteEtat.choix = [x, y];
  carteAfficher();
  if (carteDonnees()) carteCentrer(x, y, Math.max(carteEtat.s, 26));
}

/* ── Recherche : coordonnées, sous-zones, zones, donjons, ressources ── */
function carteChercher(valider) {
  const d = carteDom, t = d.recherche.value.trim(), D = carteDonnees();
  const m = t.match(/^\[?\s*(-?\d+)\s*[,;\s]\s*(-?\d+)\s*\]?$/) || t.match(/\/travel\s+(-?\d+)\s*[,;\s]\s*(-?\d+)/i);
  if (m) { d.resultats.hidden = true; if (valider) carteVoir(Number(m[1]), Number(m[2])); return; }
  if (t.length < 2 || !D) { d.resultats.hidden = true; return; }
  const n = norm(t), res = [];
  const aires = new Map();
  Object.keys(ency.monde).forEach(wm => Object.values(ency.monde[wm]).forEach(sz => { const i = carteSousZone(sz); if (!aires.has(i.aire)) aires.set(i.aire, { a: i.a, ids: new Set() }); aires.get(i.aire).ids.add(sz); }));
  aires.forEach((v, nom) => { if (nom && norm(nom).includes(n)) res.push({ t: nom, g: "Zone", f: () => carteMettreEnAvant("zone", nom, v.ids) }); });
  const vus = new Set();
  Object.keys(ency.monde).forEach(wm => new Set([...Object.values(ency.monde[wm]), ...Object.values((ency.mondeSous || {})[wm] || {}).flat()]).forEach(sz => {
    const i = carteSousZone(sz);
    if (vus.has(i.n + i.aire) || !norm(i.n).includes(n)) return;
    vus.add(i.n + i.aire);
    res.push({ t: i.n, g: "Sous-zone · " + i.aire, f: () => carteMettreEnAvant("zone", i.n, new Set([sz])) });
  }));
  ((carteReperes && carteReperes.zaaps) || []).forEach(p => { if (norm(p.nom).includes(n) || "zaap".includes(n) || n.startsWith("zaap")) res.push({ t: "Zaap : " + p.nom + " [" + p.x + ", " + p.y + "]" + (p.sortie ? " · sortie seulement" : ""), g: "Zaap", f: () => carteVoir(p.x, p.y, p.wm) }); });
  ((carteReperes && carteReperes.donjons) || []).forEach(p => { if (norm(p.nom).includes(n)) res.push({ t: p.nom, g: "Donjon", f: () => carteVoir(p.x, p.y, p.wm) }); });
  const butin = encyRenvois().butin, objets = [];
  Object.keys(butin).forEach(id => { const o = ency.objets[id]; if (o && norm(o[0]).includes(n)) objets.push([Number(id), o[0]]); });
  objets.sort((a, b) => a[1].length - b[1].length).slice(0, 6).forEach(([id, nom]) => res.push({ t: nom, g: "Ressource", f: () => carteRessource(id) }));
  const recolte = carteIndexRecoltes();
  if (recolte) [...recolte.objets.keys()].filter(id => norm(carteNomObjet(id)).includes(n)).slice(0, 6).forEach(id => res.push({ t: carteNomObjet(id), g: "Récolte", f: () => carteBasculerRecolte(id, true) }));
  res.sort((a, b) => (norm(a.t).startsWith(n) ? 0 : 1) - (norm(b.t).startsWith(n) ? 0 : 1));
  if (valider && res.length) { res[0].f(); d.resultats.hidden = true; return; }
  d.resultats.replaceChildren(...(res.length ? res.slice(0, 10).map(r => {
    const li = el("li"), b = el("button", "", ""); b.type = "button";
    b.append(el("strong", "", r.t), el("small", "", r.g));
    b.addEventListener("mousedown", ev => { ev.preventDefault(); r.f(); d.resultats.hidden = true; });
    li.append(b); return li;
  }) : [el("li", "vide", "Rien trouvé")]));
  d.resultats.hidden = false;
}

/* bouton « voir sur la carte » placé à côté de chaque bouton de coordonnées (boutonCoord, commun.js) */
function carteBoutonCoord(b, x, y) {
  const groupe = el("span", "coord-groupe"), v = el("button", "coord-carte", "");
  v.type = "button"; v.title = "Voir [" + x + ", " + y + "] sur la carte du monde";
  v.append(icone("carte"));
  v.addEventListener("click", ev => { ev.preventDefault(); ev.stopPropagation(); carteVoir(x, y); });
  groupe.append(b, v);
  return groupe;
}

/* ── Ressources récoltables (ency.recoltes, genre grecoltes = /recoltable de DofusDB) ── */
let carteRecIndex = null, carteRecCache = null;
const carteMondeImages = new Map();
const carteNomObjet = id => (ency && ency.objets[id] ? ency.objets[id][0] : "Objet " + id);
// points de récolte que DofusDB donne mais qui n'existent pas en jeu (signalés par l'utilisateur) : { monde: ["x,y"] }
const CARTE_RECOLTES_FAUSSES = { 1: ["-1,-1", "-1,1", "0,0", "0,-1", "1,0"] };
const carteRecolteFausse = (wm, k) => (CARTE_RECOLTES_FAUSSES[wm] || []).includes(k);
const carteRecoltesIci = (x, y) => carteRecolteFausse(carteVue.monde, carteCle(x, y)) ? [] : ((ency && ency.recoltes && ency.recoltes[carteVue.monde]) || {})[carteCle(x, y)] || [];
/* ressources présentes dans le monde affiché, rangées par type d'objet (bois, céréale, minerai…) */
function carteIndexRecoltes() {
  const m = ency && ency.recoltes && ency.recoltes[carteVue.monde];
  if (!m) return null;
  if (carteRecIndex && carteRecIndex.m === m) return carteRecIndex;
  const objets = new Map(), types = new Map();
  const p = Object.fromEntries(Object.entries(m).filter(([k]) => !carteRecolteFausse(carteVue.monde, k)));     // sans les points faux
  Object.values(p).forEach(l => l.forEach(([id]) => objets.set(id, (objets.get(id) || 0) + 1)));
  objets.forEach((n, id) => {
    const o = ency.objets[id], t = o ? o[1] : 0;
    if (!types.has(t)) types.set(t, { nom: (ency.types[t] || [])[0] || "Autres", ids: [] });
    types.get(t).ids.push(id);
  });
  types.forEach(t => t.ids.sort((a, b) => ((ency.objets[a] || [])[2] || 0) - ((ency.objets[b] || [])[2] || 0) || carteNomObjet(a).localeCompare(carteNomObjet(b), "fr")));
  return carteRecIndex = { m, p, objets, types: [...types.entries()].sort((a, b) => a[1].nom.localeCompare(b[1].nom, "fr")) };
}
/* menu des ressources récoltables : cases à cocher par type (bois, minerai…) et par ressource, filtre par nom */
function carteMenuRecoltes() {
  const boite = el("div", "cm-rec"), bouton = el("button", "cm-rec-bouton", ""), menu = el("div", "cm-rec-menu");
  bouton.type = "button"; bouton.title = "Montrer où récolter une ou plusieurs ressources (bois, céréales, minerais, plantes, poissons…)";
  menu.hidden = true;
  const filtre = document.createElement("input");
  filtre.type = "search"; filtre.placeholder = "Filtrer les ressources…"; filtre.className = "cm-rec-filtre";
  const liste = el("div", "cm-rec-liste"), pied = el("div", "cm-rec-pied");
  pied.append(carteBouton("Tout décocher", () => carteChoisirRecoltes([]), "bouton-petit"), carteBouton("Fermer", () => { menu.hidden = true; }, "bouton-petit"));
  menu.append(filtre, liste, pied);
  boite.append(bouton, menu);
  bouton.addEventListener("click", () => { menu.hidden = !menu.hidden; if (!menu.hidden) { carteRemplirMenuRecoltes(); filtre.focus(); } });
  filtre.addEventListener("input", () => carteFiltrerMenuRecoltes());
  document.addEventListener("pointerdown", ev => { if (!menu.hidden && !boite.contains(ev.target)) menu.hidden = true; });
  menu.addEventListener("keydown", ev => { if (ev.key === "Escape") { menu.hidden = true; bouton.focus(); } });
  Object.assign(boite, { bouton, menu, filtre, liste });
  return boite;
}
function carteRemplirMenuRecoltes() {
  const m = carteDom.recolte, I = carteIndexRecoltes();
  if (!I) return;
  if (m.index !== I) {                                        // reconstruit seulement si les données ou le monde changent
    m.index = I;
    m.liste.replaceChildren(...I.types.map(([t, g]) => {
      const groupe = el("div", "cm-rec-groupe"), tete = el("label", "cm-rec-type"), c = document.createElement("input");
      c.type = "checkbox"; c.dataset.type = t;
      c.addEventListener("change", () => {
        const autres = carteVue.recoltes.filter(id => !g.ids.includes(id));
        carteChoisirRecoltes(c.checked ? autres.concat(g.ids) : autres);
      });
      tete.append(c, el("strong", "", g.nom), el("small", "", " " + g.ids.length));
      const items = el("div", "cm-rec-items");
      g.ids.forEach(id => {
        const l = el("label", "cm-rec-item"), ci = document.createElement("input"), o = ency.objets[id];
        ci.type = "checkbox"; ci.dataset.id = id;
        ci.addEventListener("change", () => carteBasculerRecolte(id, ci.checked));
        const img = document.createElement("img"); img.alt = ""; img.className = "cm-rec-icone"; img.loading = "lazy";
        if (o && o[3]) chargerImage(img, iconeItem(o[3]), () => { img.style.visibility = "hidden"; }); else img.style.visibility = "hidden";
        l.dataset.nom = norm(carteNomObjet(id));
        l.append(ci, img, el("span", "", carteNomObjet(id)), el("small", "", (o && o[2] ? "niv. " + o[2] + " · " : "") + I.objets.get(id) + " cartes"));
        items.append(l);
      });
      groupe.dataset.nom = norm(g.nom);
      groupe.append(tete, items);
      return groupe;
    }));
  }
  carteFiltrerMenuRecoltes();
  carteMajRecoltes();
}
function carteFiltrerMenuRecoltes() {
  const m = carteDom.recolte, n = norm(m.filtre.value.trim());
  m.liste.querySelectorAll(".cm-rec-groupe").forEach(g => {
    const typeOk = !n || g.dataset.nom.includes(n);
    let vus = 0;
    g.querySelectorAll(".cm-rec-item").forEach(l => { const ok = typeOk || l.dataset.nom.includes(n); l.hidden = !ok; if (ok) vus++; });
    g.hidden = !vus;
  });
}
/* état des cases et libellé du bouton */
function carteMajRecoltes() {
  const m = carteDom.recolte, I = carteIndexRecoltes(), choisies = new Set(carteVue.recoltes);
  m.hidden = !I;
  if (!I) return;
  const n = carteVue.recoltes.filter(id => I.objets.has(id)).length;
  m.bouton.replaceChildren(document.createTextNode("🌿 Ressources récoltables"), ...(n ? [el("span", "cm-rec-nb", String(n))] : []), document.createTextNode(" ▾"));
  m.bouton.classList.toggle("actif", n > 0);
  if (m.index !== I) { if (!m.menu.hidden) carteRemplirMenuRecoltes(); return; }
  m.liste.querySelectorAll("input[data-id]").forEach(c => { c.checked = choisies.has(Number(c.dataset.id)); });
  I.types.forEach(([t, g]) => {
    const c = m.liste.querySelector('input[data-type="' + t + '"]'), k = g.ids.filter(id => choisies.has(id)).length;
    if (c) { c.checked = k === g.ids.length; c.indeterminate = k > 0 && k < g.ids.length; }
  });
}
function carteChoisirRecoltes(ids) {
  carteVue.recoltes = [...new Set(ids.map(Number))]; carteGarder();
  if (carteDom) { carteMajRecoltes(); carteMajFiltres(); carteMajPanneau(); carteDessiner(); }
}
/* ajoute ou retire une ressource ; oui = true pour seulement l'ajouter */
function carteBasculerRecolte(id, oui) {
  id = Number(id);
  const deja = carteVue.recoltes.includes(id), garder = oui === undefined ? !deja : oui;
  carteChoisirRecoltes(garder ? carteVue.recoltes.concat(deja ? [] : [id]) : carteVue.recoltes.filter(x => x !== id));
}
/* cartes où se trouve au moins une des ressources choisies : les ressources choisies de chaque carte, la plus abondante d'abord */
function carteRecolte() {
  const I = carteIndexRecoltes(), cle = carteVue.recoltes.join(",");
  if (!I || !cle) return null;
  if (carteRecCache && carteRecCache.m === I.m && carteRecCache.cle === cle) return carteRecCache;
  const ids = new Set(carteVue.recoltes.filter(id => I.objets.has(id))), cases = new Map();
  if (!ids.size) return null;
  Object.entries(I.p).forEach(([k, l]) => {
    const la = l.filter(r => ids.has(r[0])).sort((a, b) => b[1] - a[1]);
    if (la.length) cases.set(k, la);
  });
  return carteRecCache = { m: I.m, cle, ids, cases };
}
function carteImageObjet(id) {
  const o = ency && ency.objets[id], u = o && o[3] ? iconeItem(o[3]) : "";
  if (!u) return null;
  let e = carteMondeImages.get(u);
  if (!e) {
    const img = new Image();             // sans crossOrigin : le canvas n est jamais relu, et une copie locale déjà en cache sans CORS échouerait
    e = { img, ok: false }; carteMondeImages.set(u, e);
    img.addEventListener("load", () => { e.ok = true; carteDessiner(); });
    chargerImage(img, u, () => { e.echec = true; });
  }
  return e.ok ? e.img : null;
}

/* clic sur une carte : la commande /travel est copiée, une notification le confirme en bas à droite */
let carteToastMinuteur = null;
function carteCopierTravel(x, y, mx, my) {
  const commande = "/travel " + x + "," + y, t = carteDom.toast;
  copierTexte(commande);
  t.replaceChildren(el("span", "cm-toast-ok", "✓"), el("div", "", ""));
  t.lastChild.append(el("strong", "", "Copié dans le presse-papiers"), el("span", "", commande + " · à coller dans le chat du jeu"));
  t.hidden = false; t.classList.remove("sort"); void t.offsetWidth; t.classList.add("entre");
  clearTimeout(carteToastMinuteur);
  carteToastMinuteur = setTimeout(() => { t.classList.add("sort"); carteToastMinuteur = setTimeout(() => { t.hidden = true; t.classList.remove("entre", "sort"); }, 250); }, 2200);
}

/* positions d'une sous-zone, visible ou cachée */
const carteCoordsSz = sz => { const D = carteDonnees(); return D ? D.parSz.get(sz) || D.parSzCache.get(sz) || [] : []; };
/* positions d'un ensemble de sous-zones, sous forme de clés « x,y » */
function carteCasesDe(ids) {
  const k = new Set();
  ids.forEach(sz => carteCoordsSz(sz).forEach(([x, y]) => k.add(carteCle(x, y))));
  return k;
}
/* sous-zones cachées sous une position */
const carteCacheesIci = (x, y) => { const D = carteDonnees(); return (D && D.cachees.get(carteCle(x, y))) || []; };

/* cadrage d'ouverture : sans les cartes isolées (petits mondes où une carte est rangée loin des autres) */
function carteBornesVue(pos) {
  const l = [...pos.keys()].map(k => k.split(",").map(Number)).filter(([x, y]) => [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1], [1, -1], [-1, 1]].some(([dx, dy]) => pos.has(carteCle(x + dx, y + dy))));
  if (l.length < 3 || l.length === pos.size) return null;
  const xs = l.map(p => p[0]), ys = l.map(p => p[1]);
  return [Math.min(...xs), Math.min(...ys), Math.max(...xs) + 1, Math.max(...ys) + 1];
}

/* choix du monde : un bouton au nom du monde affiché, qui ouvre la liste de toutes les cartes */
function carteMenuMondes() {
  const boite = el("div", "cm-mde"), bouton = el("button", "cm-mde-bouton"), retour = el("button", "cm-mde-retour", "↩ Monde des Douze"), menu = el("div", "cm-mde-menu");
  bouton.type = retour.type = "button"; bouton.title = "Changer de carte : Monde des Douze, Incarnam, Srambad, Xélorium…"; retour.title = "Revenir au Monde des Douze";
  bouton.setAttribute("aria-haspopup", "true"); menu.hidden = true;
  const filtre = document.createElement("input");
  filtre.type = "search"; filtre.placeholder = "Chercher une carte…"; filtre.className = "cm-rec-filtre";
  const liste = el("div", "cm-mde-liste");
  menu.append(filtre, liste);
  boite.append(bouton, retour, menu);
  const fermer = () => { menu.hidden = true; bouton.setAttribute("aria-expanded", "false"); };
  bouton.addEventListener("click", () => {
    menu.hidden = !menu.hidden; bouton.setAttribute("aria-expanded", String(!menu.hidden));
    if (!menu.hidden) { filtre.value = ""; carteFiltrerMondes(); filtre.focus(); const c = liste.querySelector(".cm-mde-item.actif"); if (c) c.scrollIntoView({ block: "nearest" }); }
  });
  retour.addEventListener("click", () => carteChangerMonde("1"));
  filtre.addEventListener("input", () => carteFiltrerMondes());
  filtre.addEventListener("keydown", ev => { if (ev.key === "Enter") { const b = liste.querySelector(".cm-mde-item:not([hidden])"); if (b) b.click(); } });
  document.addEventListener("pointerdown", ev => { if (!menu.hidden && !boite.contains(ev.target)) fermer(); });
  menu.addEventListener("keydown", ev => { if (ev.key === "Escape") { fermer(); bouton.focus(); } });
  Object.assign(boite, { bouton, retour, menu, filtre, liste, fermer });
  return boite;
}
function carteMajMenuMondes() {
  const m = carteDom.monde, mondes = carteMondes(), wm = carteVue.monde;
  const nom = (mondes.find(x => x[0] === wm) || [wm, CARTE_MONDES[wm] || "Carte"])[1];
  m.bouton.replaceChildren(el("span", "cm-mde-globe", wm === "1" ? "🌍" : wm === "2" ? "☁" : "🗺"), el("span", "cm-mde-nom", nom), el("span", "cm-mde-fleche", "▾"));
  m.retour.hidden = wm === "1" || !mondes.length;
  const cle = mondes.map(x => x[0]).join(",") + "|" + wm;
  if (m.liste.dataset.cle === cle) return;
  m.liste.dataset.cle = cle;
  const item = ([id, n, nb]) => {
    const b = el("button", "cm-mde-item" + (id === wm ? " actif" : ""));
    b.type = "button"; b.dataset.wm = id; b.dataset.nom = norm(n); b.title = n + " · " + nb + " carte" + (nb > 1 ? "s" : "");
    b.append(el("span", "", n), el("small", "", nb + " carte" + (nb > 1 ? "s" : "")));
    b.addEventListener("click", () => { m.fermer(); if (id !== carteVue.monde) carteChangerMonde(id); });
    return b;
  };
  const principales = mondes.filter(x => CARTE_MONDES[x[0]]), autres = mondes.filter(x => !CARTE_MONDES[x[0]]).sort((a, b) => a[1].localeCompare(b[1], "fr"));
  const groupe = (titre, l, classe) => { const g = el("div", "cm-mde-groupe " + classe); g.append(el("h5", "", titre), ...l.map(item)); return g; };
  m.liste.replaceChildren(groupe("Cartes principales", principales, "cm-mde-principales"), ...(autres.length ? [groupe("Autres cartes · " + autres.length, autres, "cm-mde-autres")] : []));
}
function carteFiltrerMondes() {
  const m = carteDom.monde, q = norm(m.filtre.value.trim());
  m.liste.querySelectorAll(".cm-mde-item").forEach(b => { b.hidden = !!q && !b.dataset.nom.includes(q); });
  m.liste.querySelectorAll(".cm-mde-groupe").forEach(g => { g.hidden = !g.querySelector(".cm-mde-item:not([hidden])"); });
}

/* zaap le plus proche d'une case, dans le monde affiché (distance en cartes, déplacements en ligne et en colonne) */
function carteZaapProche(x, y) {
  const l = carteDuMonde((carteReperes && carteReperes.zaaps) || []);
  let m = null;
  l.forEach(z => { const d = Math.abs(z.x - x) + Math.abs(z.y - y); if (!m || d < m.d) m = { ...z, d }; });
  return m;
}
