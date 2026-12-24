/* ═══ Carte du monde : ressources récoltables, /travel et choix du monde ═══ */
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
function carteCopierTravel(x, y) {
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
