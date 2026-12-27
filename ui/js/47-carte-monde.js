/* ═══ Carte du monde ═══
   Dessinée par Compagnon, sans aucune image : une case par position de carte (ency.monde, genre gmonde),
   colorée par zone et par sous-zone. Aucune image de carte n'est reprise (choix de l'utilisateur, 2026-12-20 : pas de fond de carte).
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
const carteH = () => carteEtat.s * carteRatio();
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
    const g = etat.groupe.length ? guideChoisir() : null;
    if (g && g.objectif && g.etape && g.etape.coords) r.objectif = { x: g.etape.coords[0], y: g.etape.coords[1], wm: carteMondeDe(0, g.etape.coords[0], g.etape.coords[1]) || "1", nom: g.objectif.nom, etape: g.etape.titre, o: g.objectif };
    if (szMode()) {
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
  carteReperes = null; carteJeuOuvrir();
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
  if (ency && ency.monde) delete ency.monde[MONDE_INTERNE];      // données d'avant la 2.8.2
  if (ency && ency.monde && !ency.monde[carteVue.monde]) carteVue.monde = "1";
  const d = carteDom, D = carteDonnees();
  cartePassagesDuJeu();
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
    v.replaceChildren(el("p", "", "Téléchargement de la carte du monde" + (carteDl > 0 ? " · " + Math.round(carteDl * 100) + " %" : "…")), el("p", "note", "Les positions des cartes viennent des données du jeu, une seule fois (environ 8 800 cartes)."));
    return;
  }
  const b = el("button", "bouton", ency ? "Télécharger la carte du monde" : "Télécharger les données (environ une minute)"); b.type = "button";
  b.addEventListener("click", () => { carteDl = 0; if (ency) encyCompleter(); else encyLancerImport(); carteVide(); });
  v.replaceChildren(el("p", "", ency ? "La carte du monde n'est pas encore téléchargée." : "La carte utilise les données de l'Encyclopédie, pas encore téléchargées."),
    el("p", "note", "Les positions des cartes viennent des données du jeu. Aucune image n'est utilisée : la carte est dessinée par Compagnon."), b);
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
  carteEtat.s = Math.max(CARTE_ZOOM_MIN, Math.min(CARTE_ZOOM_MAX, Math.min((w - 30) / (x1 - x0), (h - 30) / ((y1 - y0) * carteRatio()))));
  carteEtat.ox = w / 2 - (x0 + x1) / 2 * carteEtat.s; carteEtat.oy = h / 2 - (y0 + y1) / 2 * carteH();
  if (!silencieux) carteDessiner();
}
/* zoom le plus petit : le monde affiché tient dans la fenêtre, avec un peu de marge, jamais plus petit */
function carteZoomMin() {
  const D = carteDonnees();
  if (!D || !D.vue) return CARTE_ZOOM_MIN;
  const [w, h] = carteTaille(), [x0, y0, x1, y1] = D.vue;
  return Math.min(CARTE_ZOOM_MAX, Math.max(CARTE_ZOOM_MIN, .85 * Math.min((w - 30) / Math.max(1, x1 - x0), (h - 30) / (Math.max(1, y1 - y0) * carteRatio()))));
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
  carteCentrer((x0 + x1) / 2 - .5, (y0 + y1) / 2 - .5, Math.min(40, (w - 80) / (x1 - x0), (h - 80) / ((y1 - y0) * carteRatio())));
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
      if (carteDonnees() && carteDonnees().pos.has(carteCle(cx, cy))) carteCopierTravel(cx, cy);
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
  rc.forEach(([id, q, , doute]) => {
    const t = o(id)[1] || 0;
    if (!groupes.has(t)) groupes.set(t, { nom: ((ency && ency.types[t]) || [])[0] || "Autres", l: [], choisi: false });
    const g = groupes.get(t); g.l.push([id, q, 0, doute]); if (choisies.has(id)) g.choisi = true;
  });
  groupes.forEach(g => { g.total = carteNbRecoltes(g.l); });
  [...groupes.values()].sort((a, b) => b.choisi - a.choisi || b.total - a.total || a.nom.localeCompare(b.nom, "fr")).forEach(g => {
    const bloc = el("span", "cm-b-groupe"), rang = el("span", "cm-b-recoltes");
    bloc.append(el("span", "cm-b-type", g.nom + " · " + g.total));
    g.l.sort((a, b) => choisies.has(b[0]) - choisies.has(a[0]) || (o(b[0])[2] || 0) - (o(a[0])[2] || 0)).forEach(([id, q, , doute]) => {
      const r = el("span", "cm-b-rec" + (choisies.has(id) ? " choisie" : ""));
      if (o(id)[3]) { const img = document.createElement("img"); img.alt = ""; chargerImage(img, iconeItem(o(id)[3]), () => { img.style.visibility = "hidden"; }); r.append(img); }
      r.append(el("b", "", doute ? "≤" + q : "×" + q)); rang.append(r);
    });
    bloc.append(rang); l.push(bloc);
  });
  return l;
}
