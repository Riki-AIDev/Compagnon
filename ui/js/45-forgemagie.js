/* ═══ Guide de forgemagie (page ouverte depuis les outils) : leçon, forge suivie à la main, table des runes ═══
   Rien n'est lu dans le jeu : l'utilisateur saisit ses jets et ce que chaque rune a donné.
   Données : bibliothequeEquip (28-equipement.js, version 2) : objets (jets min/max), effets (w = poids d'un point, effectPowerRate du jeu), runes (ce qu'elles ajoutent).
   Aucun pourcentage de réussite : les données du jeu ne les donnent pas. Le « poids parti » est une estimation (le jeu affiche le vrai reliquat dans son journal).
   État : etat.forge = { objet, jets: { effet: valeur }, exos: [effet], journal: [{ t, rune, prise, avant, apres }], base } (liste blanche dans 02-etat.js). */
let fmOnglet = "tuto", fmRecherche = "", fmFiltreRunes = "", fmRune = "", fmPrise = true;

const fmEtat = () => etat.forge || (etat.forge = { objet: 0, jets: {}, exos: [], journal: [], base: null });
const fmPret = () => !!(bibliothequeEquip && bibliothequeEquip.runes && bibliothequeEquip.effets);
const fmEffet = id => (bibliothequeEquip && bibliothequeEquip.effets[id]) || null;
const fmPoidsPoint = id => { const e = fmEffet(id); return e ? Math.abs(Number(e.w) || 0) : 0; };
const fmSigne = id => { const e = fmEffet(id); return e && e.op === "-" ? -1 : 1; };
function fmNom(id) {
  const e = fmEffet(id);
  if (!e) return "Effet " + id;
  return String(e.d || "").replace(/#1\{\{~1~2 à \}\}#2\s*/, "").replace(/\{\{[^}]*\}\}/g, "").replace(/#\d/g, "").replace(/^[-+]\s*/, "").trim() || "Effet " + id;
}
const fmArrondi = n => Math.round(n * 100) / 100;
const fmNombre = n => fmArrondi(n).toLocaleString("fr-FR");
/* poids d'une rune = valeur ajoutée × poids d'un point de cet effet */
const fmPoidsRune = r => r.e.reduce((s, [id, v]) => s + v * fmPoidsPoint(id), 0);
function fmRunesDe(effet) {
  return Object.entries(bibliothequeEquip.runes).filter(([, r]) => r.e.some(f => f[0] === effet)).map(([id, r]) => ({ id: Number(id), ...r, poids: fmPoidsRune(r) })).sort((a, b) => a.poids - b.poids);
}
/* caractéristiques travaillables d'un objet : effets de caractéristiques (catégorie 0) dont le jeu donne un poids */
function fmLignes(o) {
  const vues = new Set(), out = [];
  (o.e || []).forEach(f => {
    if (f[4] !== 0 || !fmPoidsPoint(f[0]) || vues.has(f[0])) return;
    vues.add(f[0]);
    const a = Number(f[1]) || 0, b = Number(f[2]) || 0;
    out.push({ id: f[0], min: Math.min(a, b || a), max: Math.max(a, b) });
  });
  fmEtat().exos.forEach(id => { if (!vues.has(id) && fmPoidsPoint(id)) { vues.add(id); out.push({ id, min: 0, max: 0, exo: true }); } });
  return out;
}
const fmValeur = (l) => { const v = fmEtat().jets[l.id]; return v === undefined || v === "" ? l.max : Number(v) || 0; };
const fmPoidsObjet = lignes => lignes.reduce((s, l) => s + fmSigne(l.id) * fmValeur(l) * fmPoidsPoint(l.id), 0);

/* ── Couleurs et icônes : une teinte par caractéristique (éléments du jeu), l'icône du jeu (28b-equipement-affichage.js) ── */
const FM_TEINTES = { 118: "#b07a3c", 126: "#e0583f", 123: "#3f8fe0", 119: "#4caf50", 125: "#e8b730", 124: "#9b6ee0", 111: "#f0c419", 128: "#2fb5a5", 117: "#5c9be6", 115: "#e05c8a", 138: "#d9822b", 174: "#c9a227", 158: "#8d8d8d", 176: "#d4af37", 178: "#e05ccf", 182: "#a37bd6" };
function fmTeinte(id) {
  if (FM_TEINTES[id]) return FM_TEINTES[id];
  const n = norm(fmNom(id));
  return /terre/.test(n) ? "#b07a3c" : /feu/.test(n) ? "#e0583f" : /eau/.test(n) ? "#3f8fe0" : /air/.test(n) ? "#4caf50" : /neutre/.test(n) ? "#9a9a9a" : /critique/.test(n) ? "#e05c8a" : /dommage|pousse/.test(n) ? "#e07a3c" : /resistance|reduc/.test(n) ? "#5c8fb0" : /soin/.test(n) ? "#e05ccf" : "#8f7fd1";
}
function fmIconeCarac(id) {                                   // icône du jeu, sinon la plus petite rune qui la donne
  const e = fmEffet(id);
  if (e && imageCarac(e.c)) { const s = icoCarac(e.c); s.classList.add("fm-ico"); return s; }
  const r = bibliothequeEquip && bibliothequeEquip.runes ? fmRunesDe(id)[0] : null;
  const i = r ? iconeObjet(r.img) : el("span", "fm-ico-vide", "•");
  i.classList.add("fm-ico");
  return i;
}
/* rang d'une rune d'après son nom : Ba (simple), Pa, Ra */
const fmRang = n => /^Rune (Ra|Pa)\b/.test(n) ? n.split(" ")[1] : "Ba";
function fmPuceRune(r, effet) {
  const c = el("span", "fm-puce rang-" + fmRang(r.n).toLowerCase());
  c.style.setProperty("--teinte", fmTeinte(effet));
  const i = iconeObjet(r.img); i.classList.add("fm-ico-mini");
  const v = r.e.find(x => x[0] === effet);
  c.append(i, document.createTextNode(r.n.replace(/^Rune\s+/, "") + (v ? " +" + v[1] : "")));
  c.title = r.n + " : poids " + fmNombre(r.poids !== undefined ? r.poids : fmPoidsRune(r));
  return c;
}

/* ── Page ── */
function ouvrirForgemagie() {
  if (!bibliothequeEquip && !equipDemande) { equipDemande = true; envoyer("equipements-lire"); }
  afficherForgemagie();
}
function afficherForgemagie() {
  const zone = document.getElementById("fm-contenu");
  if (!zone) return;
  const onglets = el("nav", "sous-onglets fm-onglets");
  [["tuto", "Tutoriel"], ["forge", "À toi de jouer"], ["runes", "Table des runes"]].forEach(([k, t]) => {
    const b = el("button", fmOnglet === k ? "actif" : "", t); b.type = "button";
    b.addEventListener("click", () => { fmOnglet = k; afficherForgemagie(); });
    onglets.append(b);
  });
  const tete = el("header", "fm-tete");
  const titre = el("div", "fm-titre"), logo = el("span", "fm-logo");
  logo.innerHTML = '<svg viewBox="' + ICONES.marteau[0] + '">' + ICONES.marteau[1] + "</svg>";
  const textes = el("div", "");
  textes.append(el("h2", "", "Forgemagie"), el("p", "", "Apprends pas à pas, puis suis ta propre forge rune par rune."));
  titre.append(logo, textes);
  tete.append(titre, onglets);
  if (fmOnglet === "tuto" || fmOnglet === "lecon") { zone.replaceChildren(tete, ...fmTutoriel()); return; }
  if (!fmPret()) {
    const c = el("article", "carte fm-attente");
    const enCours = !!equipImport;
    c.append(el("p", "", enCours ? "Téléchargement des objets, des poids et des runes…" : bibliothequeEquip === null && equipLu
      ? "Il faut d'abord télécharger les objets, les poids des caractéristiques et les runes (une seule fois, environ une minute)."
      : "Lecture des données d'équipement…"));
    if (!enCours && equipLu) { const b = el("button", "bouton", "Télécharger"); b.type = "button"; b.addEventListener("click", () => { equipLancerImport(); afficherForgemagie(); }); c.append(b); }
    zone.replaceChildren(tete, c);
    return;
  }
  zone.replaceChildren(tete, ...(fmOnglet === "forge" ? fmForge() : fmTable()));
}

/* ── Ma forge ── */
function fmForge() {
  const f = fmEtat(), o = f.objet && bibliothequeEquip.objets[f.objet];
  const choix = el("article", "carte fm-choix");
  const champ = document.createElement("input");
  champ.type = "search"; champ.placeholder = "Nom de l'objet à forgemager"; champ.value = fmRecherche; champ.className = "fm-champ"; champ.setAttribute("aria-label", "Objet à forgemager");
  const res = el("div", "fm-resultats");
  const chercher = () => {
    fmRecherche = champ.value;
    const t = norm(champ.value.trim());
    res.replaceChildren();
    if (t.length < 2) return;
    Object.entries(bibliothequeEquip.objets).filter(([, x]) => norm(x.n).includes(t) && fmLignes({ e: x.e }).length).sort((a, b) => a[1].l - b[1].l).slice(0, 12).forEach(([id, x]) => {
      const b = el("button", "fm-resultat"); b.type = "button";
      const im = iconeObjet(x.img); im.classList.add("fm-res-img");
      b.append(im, el("span", "", x.n), el("small", "", "niv. " + x.l));
      b.addEventListener("click", () => { etat.forge = Object.assign(fmEtat(), { objet: Number(id), jets: {}, exos: [], journal: [], base: null }); fmRecherche = ""; sauver(); afficherForgemagie(); });
      res.append(b);
    });
  };
  champ.addEventListener("input", chercher);
  choix.append(el("h3", "", o ? "Changer d'objet" : "Choisis l'objet que tu forgemages"), champ, res);
  if (fmRecherche) setTimeout(chercher);
  if (!o) return [choix, el("p", "note", "Ensuite, saisis ses jets actuels : Compagnon calcule les poids et ce qu'il manque jusqu'aux jets maximum.")];

  const lignes = fmLignes(o), poids = fmPoidsObjet(lignes), poidsMax = lignes.reduce((s, l) => s + fmSigne(l.id) * l.max * fmPoidsPoint(l.id), 0);
  const objet = el("article", "carte fm-objet");
  const titre = el("div", "fm-objet-tete");
  const grande = iconeObjet(o.img); grande.classList.add("fm-objet-img");
  const nomObj = el("div", ""); nomObj.append(el("h3", "", o.n), el("span", "fm-niveau", "Niveau " + o.l));
  titre.append(grande, nomObj);
  const bilan = el("div", "fm-bilan");
  const tuile = (t, v, info, teinte) => { const x = el("div", "fm-tuile"); x.style.setProperty("--teinte", teinte); x.append(el("strong", "", v), el("span", "", t)); if (info) x.title = info; return x; };
  const parti = f.journal.reduce((t, j) => t + Math.max(0, fmParti(j)), 0);
  bilan.append(tuile("poids actuel", fmNombre(poids), "", "#e0a43f"), tuile("poids aux jets max", fmNombre(poidsMax), "", "#4caf50"),
    tuile("poids parti (estimation)", fmNombre(parti), "Somme, pour chaque rune notée, du poids qu'elle a apporté moins ce que l'objet a gagné. Le reliquat exact est celui que le jeu indique.", "#9b6ee0"),
    tuile("runes notées", String(f.journal.length), "", "#3f8fe0"));
  const table = el("table", "fm-table");
  const th = document.createElement("tr");
  ["Caractéristique", "Jet", "Actuel", "Poids", "Jusqu'au max", "Runes"].forEach(t => th.append(el("th", "", t)));
  table.append(th);
  lignes.forEach(l => {
    const tr = document.createElement("tr"), v = fmValeur(l), w = fmPoidsPoint(l.id), manque = Math.max(0, l.max - v);
    const entree = document.createElement("input");
    entree.type = "number"; entree.step = "1"; entree.value = v; entree.className = "fm-jet"; entree.setAttribute("aria-label", fmNom(l.id) + " actuel");
    entree.addEventListener("change", () => { f.jets[l.id] = Math.round(Number(entree.value) || 0); sauver(); afficherForgemagie(); });
    const runes = el("div", "fm-runes");
    fmRunesDe(l.id).forEach(r => runes.append(fmPuceRune(r, l.id)));
    tr.style.setProperty("--teinte", fmTeinte(l.id));
    const nom = el("td", "fm-nom");
    const libelle = el("span", "fm-nom-texte", fmNom(l.id) + (fmSigne(l.id) < 0 ? " (malus)" : ""));
    nom.append(fmIconeCarac(l.id), libelle);
    if (l.exo) { nom.append(el("span", "fm-badge exo", "exo")); }
    if (!l.exo && v > l.max) nom.append(el("span", "fm-badge over", "over"));
    /* jauge : position du jet actuel entre le minimum et le maximum */
    const jauge = el("div", "fm-jauge"), plein = el("span", "");
    const part = l.exo ? (v > 0 ? 1 : 0) : l.max > l.min ? (v - l.min) / (l.max - l.min) : v >= l.max ? 1 : 0;
    plein.style.width = Math.round(100 * Math.max(0, Math.min(1, part))) + "%";
    jauge.append(plein);
    nom.append(jauge);
    tr.append(nom, el("td", "", l.exo ? "—" : l.min === l.max ? String(l.max) : l.min + " à " + l.max), (() => { const td = document.createElement("td"); td.append(entree); return td; })(),
      el("td", "", fmNombre(fmSigne(l.id) * v * w)), el("td", manque ? "fm-manque" : "fm-ok", l.exo ? "—" : manque ? manque + " pt" + (manque > 1 ? "s" : "") + " · poids " + fmNombre(manque * w) : "✓ au max"),
      (() => { const td = document.createElement("td"); td.append(runes); return td; })());
    table.append(tr);
  });
  /* exo : une caractéristique que l'objet n'a pas */
  const exo = document.createElement("select");
  exo.className = "fm-champ";
  const dejaLa = new Set(lignes.map(l => l.id));
  const possibles = [...new Set(Object.values(bibliothequeEquip.runes).flatMap(r => r.e.map(x => x[0])))].filter(id => !dejaLa.has(id) && fmPoidsPoint(id)).sort((a, b) => fmNom(a).localeCompare(fmNom(b), "fr"));
  exo.append(new Option("Ajouter une caractéristique absente (exo)…", ""), ...possibles.map(id => new Option(fmNom(id), id)));
  exo.addEventListener("change", () => { if (!exo.value) return; f.exos.push(Number(exo.value)); f.jets[exo.value] = 0; sauver(); afficherForgemagie(); });
  objet.append(titre, bilan, table, exo);

  /* journal : une ligne par rune passée */
  const journal = el("article", "carte fm-journal");
  if (f.base === null || f.base === undefined) {
    const partir = el("button", "bouton", "Mes jets actuels sont saisis"); partir.type = "button";
    partir.addEventListener("click", () => { f.base = poids; sauver(); afficherForgemagie(); });
    journal.append(el("h3", "", "Avant la première rune"), el("p", "note", "Saisis dans le tableau les jets actuels de ton objet (tels que le jeu les affiche), puis valide : ce sera le point de départ."), partir);
    return [choix, objet, journal];
  }
  journal.append(el("h3", "", "Noter une rune"), el("p", "note", "Passe la rune en jeu, corrige les jets ci-dessus d'après le journal de l'atelier, puis note-la ici. Poids de départ de ce passage : " + fmNombre(f.base) + "."));
  const rune = document.createElement("select");
  rune.className = "fm-champ";
  const utiles = lignes.flatMap(l => fmRunesDe(l.id));
  const vus = new Set();
  rune.append(new Option("Rune passée…", ""), ...utiles.filter(r => !vus.has(r.id) && vus.add(r.id)).map(r => new Option(r.n + " (poids " + fmNombre(r.poids) + ")", r.id)));
  rune.value = fmRune;
  rune.addEventListener("change", () => { fmRune = rune.value; });
  const prise = el("div", "fm-prise");
  [[true, "Elle a pris"], [false, "Elle n'a pas pris"]].forEach(([v, t]) => {
    const l = el("label", "fm-radio"), r = document.createElement("input");
    r.type = "radio"; r.name = "fm-prise"; r.checked = fmPrise === v; r.addEventListener("change", () => { fmPrise = v; });
    l.append(r, document.createTextNode(" " + t)); prise.append(l);
  });
  const noter = el("button", "bouton", "Noter"); noter.type = "button";
  noter.addEventListener("click", () => {
    if (!fmRune) { rune.focus(); return; }
    f.journal.unshift({ t: Date.now(), rune: Number(fmRune), prise: fmPrise, avant: fmArrondi(f.base), apres: fmArrondi(poids) });
    f.journal = f.journal.slice(0, 200);
    f.base = poids; sauver(); afficherForgemagie();
  });
  const ligne = el("div", "fm-ligne"); ligne.append(rune, prise, noter);
  journal.append(ligne);
  if (f.journal.length) {
    const liste = el("ol", "fm-histo");
    f.journal.slice(0, 30).forEach(j => {
      const r = bibliothequeEquip.runes[j.rune], gain = j.apres - j.avant, p = fmParti(j);
      const li = el("li", "fm-entree" + (p < 0 ? " fm-douteux" : ""));
      if (r) { const im = iconeObjet(r.img); im.classList.add("fm-ico"); li.append(im); }
      li.append(el("strong", "", r ? r.n : "Rune " + j.rune), el("span", "fm-badge " + (j.prise ? "pris" : "rate"), j.prise ? "a pris" : "n'a pas pris"),
        el("span", "fm-gain " + (gain >= 0 ? "plus" : "moins"), "objet " + (gain >= 0 ? "+" : "") + fmNombre(gain)),
        el("span", "fm-parti", p < 0 ? "l'objet a gagné plus que la rune : vérifie les jets saisis" : "poids parti " + fmNombre(p)));
      liste.append(li);
    });
    const annuler = el("button", "bouton-petit", "Retirer la dernière note"); annuler.type = "button";
    annuler.addEventListener("click", () => { const j = f.journal.shift(); if (j) f.base = j.avant; sauver(); afficherForgemagie(); });
    journal.append(liste, annuler);
  }
  const fin = el("button", "bouton-petit", "Recommencer avec cet objet"); fin.type = "button";
  fin.addEventListener("click", () => { if (!confirm("Effacer les jets saisis et le journal de cet objet ?")) return; Object.assign(f, { jets: {}, exos: [], journal: [], base: null }); sauver(); afficherForgemagie(); });
  journal.append(fin);
  return [choix, objet, journal];
}
/* poids parti lors d'un passage : ce que la rune a apporté (si elle a pris) moins ce que l'objet a gagné */
function fmParti(j) {
  const r = bibliothequeEquip.runes[j.rune];
  return fmArrondi((j.prise && r ? fmPoidsRune(r) : 0) - (j.apres - j.avant));
}

/* ── Table des runes ── */
function fmTable() {
  const c = el("article", "carte fm-tableau");
  const champ = document.createElement("input");
  champ.type = "search"; champ.className = "fm-champ"; champ.placeholder = "Filtrer (ex. Fo, Vitalité, PA)"; champ.value = fmFiltreRunes; champ.setAttribute("aria-label", "Filtrer les runes");
  const table = el("table", "fm-table");
  const remplir = () => {
    fmFiltreRunes = champ.value;
    const t = norm(champ.value.trim());
    const th = document.createElement("tr");
    ["Rune", "Niveau", "Ajoute", "Poids"].forEach(x => th.append(el("th", "", x)));
    const lignes = Object.entries(bibliothequeEquip.runes).map(([id, r]) => ({ id, ...r, poids: fmPoidsRune(r) }))
      .filter(r => !t || norm(r.n).includes(t) || r.e.some(([i]) => norm(fmNom(i)).includes(t)))
      .sort((a, b) => fmNom(a.e[0][0]).localeCompare(fmNom(b.e[0][0]), "fr") || a.poids - b.poids);
    table.replaceChildren(th, ...lignes.map(r => {
      const tr = document.createElement("tr"), nom = document.createElement("td");
      const im = iconeObjet(r.img); im.classList.add("fm-ico");
      nom.className = "fm-rune"; nom.append(im, el("span", "", r.n), el("span", "fm-badge rang-" + fmRang(r.n).toLowerCase(), fmRang(r.n)));
      const ajoute = el("td", "");
      r.e.forEach(([i, v]) => { const c = el("span", "fm-carac", "+" + v + " " + fmNom(i)); c.style.setProperty("--teinte", fmTeinte(i)); ajoute.append(c); });
      tr.style.setProperty("--teinte", fmTeinte(r.e[0][0]));
      tr.append(nom, el("td", "fm-centre", String(r.l)), ajoute, el("td", "fm-poids", fmNombre(r.poids)));
      return tr;
    }));
  };
  champ.addEventListener("input", remplir);
  remplir();
  c.append(el("p", "note", "Poids d'une rune = valeur ajoutée × poids d'un point de la caractéristique (donné par le jeu). Le nombre de runes obtenues en brisant un objet n'est pas affiché : la règle n'est pas dans les données."), champ, table);
  return [c];
}
