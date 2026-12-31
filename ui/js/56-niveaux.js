/* ═══ Niveaux (page ouverte depuis les outils) : suivi de l'expérience et tableaux ═══
   Personnage (1 à 200), Oméga (après 200), métier, monture, familier, guilde, JcJ, objet vivant. Courbes et calculs : niveaux-moteur.js.
   Rien n'est lu dans le jeu : le joueur saisit son avancement. Le niveau d'un personnage est celui de « Mon groupe », dans les deux sens.
   État : etat.niveaux = { suivis: [{ id, type, nom, perso, niveau, xp (dans le niveau), vise, par, points: [[date, total]] }], tableau: { type, de, a } } (liste blanche : lireNiveaux). */
const NV_TYPES = {
  perso: { nom: "Personnage", ico: "⚔️", teinte: "#d9822b", par: "XP par combat", fois: "combats" },
  omega: { nom: "Oméga", ico: "✨", teinte: "#2fb5a5", par: "XP par combat", fois: "combats" },
  metier: { nom: "Métier", ico: "🔨", teinte: "#4caf50", par: "XP par craft ou récolte", fois: "fois" },
  monture: { nom: "Monture", ico: "🐎", teinte: "#b07a3c", par: "XP par heure d'enclos", fois: "heures" },
  familier: { nom: "Familier ou montilier", ico: "🦊", teinte: "#e05c8a", par: "XP par croquette", fois: "croquettes", defaut: 500 },
  guilde: { nom: "Guilde", ico: "🛡️", teinte: "#5c9be6", par: "XP par semaine (100 au plus)", fois: "semaines", defaut: 100 },
  jcj: { nom: "Grade JcJ", ico: "🎖️", teinte: "#e0583f", par: "Points par combat", fois: "combats" },
  objet: { nom: "Objet vivant", ico: "🔮", teinte: "#9b6ee0", par: "XP par repas", fois: "repas" }
};
const NV_METIERS = ["Alchimiste", "Bestiologue", "Bijoutier", "Bricoleur", "Bûcheron", "Chasseur", "Cordomage", "Cordonnier", "Costumage", "Éleveur", "Façomage", "Façonneur", "Forgemage", "Forgeron", "Joaillomage", "Mineur", "Parchomage", "Paysan", "Pêcheur", "Sculptemage", "Sculpteur", "Tailleur"];
let nvOnglet = "suivi", nvAjout = "perso", nvMessage = "", nvMesure = "total";

function lireNiveaux(brut) {
  const o = brut && typeof brut === "object" ? brut : {}, t = o.tableau && typeof o.tableau === "object" ? o.tableau : {}, nb = v => Number.isFinite(v) && v > 0 ? v : 0, type = NV_TYPES[t.type] ? t.type : "perso";
  return {
    suivis: (Array.isArray(o.suivis) ? o.suivis : []).filter(s => s && NV_TYPES[s.type]).slice(0, 60).map(s => {
      const niveau = Niveaux.borne(s.type, s.niveau), pas = Niveaux.palier(s.type, niveau);
      return { id: String(s.id || uid()).slice(0, 40), type: s.type, nom: String(s.nom || "").slice(0, 40), perso: String(s.perso || "").slice(0, 40), niveau, xp: Math.min(Math.round(nb(s.xp)), Math.max(0, pas - 1)),
        vise: Niveaux.borne(s.type, s.vise || Niveaux.max(s.type)), par: Math.round(nb(s.par)), points: (Array.isArray(s.points) ? s.points : []).filter(p => Array.isArray(p) && p[0] > 0 && Number.isFinite(p[1])).slice(-120).map(p => [p[0], p[1]]) };
    }),
    tableau: { type, de: Niveaux.borne(type, t.de), a: Niveaux.borne(type, t.a || nvFin(type)) }
  };
}
const nvFin = type => type === "omega" ? 100 : Niveaux.max(type);                          // tableau et courbe : jusqu'où aller au départ
const nvLie = type => type === "perso" || type === "omega";                               // niveau partagé avec « Mon groupe »
const nvEtat = () => etat.niveaux || (etat.niveaux = lireNiveaux(null));
const nvPerso = id => etat.groupe.find(p => p.id === id);
const nvNb = n => Math.round(n).toLocaleString("fr-FR");
const nvNiv = (type, n) => (type === "omega" ? "Oméga " : "") + n;
const nvNivPerso = (type, p) => type === "omega" ? Number(p.omega) || 0 : Math.min(200, Number(p.niveau) || 1);
const nvTotal = s => Niveaux.cumul(s.type, s.niveau) + s.xp;
const nvNom = s => { const p = nvPerso(s.perso); return nvLie(s.type) ? (p && p.nom) || s.nom || "Personnage" : s.nom || NV_TYPES[s.type].nom; };
const nvViseDefaut = (type, n) => type === "omega" ? Math.min(Niveaux.max(type), (Math.floor(n / 10) + 1) * 10) : Niveaux.max(type);

/* nouvel avancement : note le gain, prévient d'un niveau gagné, reporte le niveau du personnage dans « Mon groupe » */
function nvPoser(s, niveau, xp) {
  const avant = s.niveau, atteint = s.niveau >= s.vise;
  s.niveau = Niveaux.borne(s.type, niveau); s.xp = xp;
  s.points = Niveaux.noter(s.points, nvTotal(s), Date.now());
  const p = nvLie(s.type) && nvPerso(s.perso), ancien = p ? niveauPerso(p) : 0, voulu = s.type === "omega" ? 200 + s.niveau : s.niveau === 200 ? Math.max(200, ancien) : s.niveau;
  if (p && ancien !== voulu) {
    p.niveau = Math.min(200, voulu); p.omega = Math.max(0, voulu - 200);
    noterNiveauMonte(p, ancien);
    if (typeof afficherGroupe === "function") afficherGroupe();
  } else if (s.niveau > avant) { hcNoter("niveau", nvNom(s) + " : niveau " + nvNiv(s.type, s.niveau), { d: NV_TYPES[s.type].nom + " · avant : " + avant }); noterJournal("niveau", nvNom(s) + " (" + NV_TYPES[s.type].nom.toLowerCase() + ") passe niveau " + nvNiv(s.type, s.niveau)); }
  nvMessage = s.niveau >= s.vise && !atteint ? "🎉 " + nvNom(s) + " : objectif atteint, niveau " + nvNiv(s.type, s.niveau) + " !" : "";
  sauver(); afficherNiveaux();
}
/* le niveau d'un personnage a pu changer ailleurs (capture, fiche) ; un personnage retiré du groupe garde son suivi, sans lien */
function nvSynchro() {
  nvEtat().suivis.forEach(s => {
    const p = nvLie(s.type) && nvPerso(s.perso);
    if (!p || (s.type === "omega" && Number(p.niveau) < 200)) return;
    s.nom = p.nom || s.nom;
    const n = Niveaux.borne(s.type, nvNivPerso(s.type, p));
    if (n !== s.niveau) { s.niveau = n; s.xp = 0; s.points = Niveaux.noter(s.points, nvTotal(s), Date.now()); }
  });
}
function nvCreer(type, nom, perso, niveau) {
  const s = { id: uid(), type, nom, perso, niveau: Niveaux.borne(type, niveau), xp: 0, vise: 1, par: NV_TYPES[type].defaut || 0, points: [] };
  s.vise = nvViseDefaut(type, s.niveau); s.points = [[Date.now(), nvTotal(s)]];
  nvEtat().suivis.unshift(s);
}

/* niveau 200 atteint : le suivi continue en Oméga, avec l'XP qui dépassait */
function nvVersOmega(s, trop) {
  const p = nvPerso(s.perso), liste = nvEtat().suivis, deja = liste.find(x => x.type === "omega" && x.perso && x.perso === s.perso);
  if (!deja) nvCreer("omega", s.nom, s.perso, p ? nvNivPerso("omega", p) : 0);
  const o = deja || nvEtat().suivis[0];
  nvEtat().suivis = nvEtat().suivis.filter(x => x !== s);
  if (trop) { const x = Niveaux.place("omega", nvTotal(o) + trop); nvPoser(o, x.niveau, x.xp); } else { sauver(); afficherNiveaux(); }
}

/* ── petits éléments ── */
function nvBouton(t, f, classe, titre) { const b = el("button", classe || "bouton-petit", t); b.type = "button"; if (titre) b.title = titre; b.addEventListener("click", f); return b; }
function nvChamp(titre, valeur, quand, o = {}) {
  const l = el("label", "nv-champ"), i = document.createElement("input");
  i.type = o.texte ? "text" : "number"; if (!o.texte) { i.min = o.min || 0; i.max = o.max; }
  i.value = valeur; i.placeholder = o.exemple || ""; if (o.aide) l.title = o.aide;
  i.addEventListener("change", () => quand(i.value, i)); l.append(el("span", "", titre), i); return l;
}
function nvListe(options, valeur, quand, titre) {
  const s = document.createElement("select"); options.forEach(([v, t]) => s.append(new Option(t, v))); s.value = valeur; s.setAttribute("aria-label", titre);
  if (quand) s.addEventListener("change", () => quand(s.value)); return s;
}
function nvJauge(part, classe) { const j = el("div", "nv-jauge " + (classe || "")), b = el("span", ""); b.style.width = Math.max(0, Math.min(100, part * 100)) + "%"; j.append(b); return j; }

/* ── suivi ── */
function nvCarteAjout() {
  const c = el("article", "carte nv-ajout"), types = el("div", "nv-types"), ligne = el("div", "nv-ligne"), t = NV_TYPES[nvAjout], persos = etat.groupe.filter(p => p.nom);
  Object.entries(NV_TYPES).forEach(([k, x]) => { const b = nvBouton(x.ico + " " + x.nom, () => { nvAjout = k; afficherNiveaux(); }, "nv-type" + (k === nvAjout ? " actif" : "")); b.style.setProperty("--teinte", x.teinte); b.setAttribute("aria-pressed", String(k === nvAjout)); types.append(b); });
  c.append(el("h3", "", "Suivre un niveau"), types, ligne);
  if (nvLie(nvAjout)) {
    const possibles = persos.filter(p => (Number(p.niveau) >= 200) === (nvAjout === "omega")), libres = possibles.filter(p => !nvEtat().suivis.some(s => s.type === nvAjout && s.perso === p.id));
    if (!libres.length) { ligne.append(el("p", "note", possibles.length ? "Tous tes personnages concernés sont déjà suivis." : persos.length ? (nvAjout === "omega" ? "Les niveaux Oméga commencent après le niveau 200 : aucun de tes personnages n'y est encore." : "Tous tes personnages sont niveau 200 : suis-les en Oméga.") : "Ajoute d'abord un personnage dans « Mon groupe », sur l'accueil.")); return c; }
    const qui = nvListe([...(libres.length > 1 ? [["*", "Tous (" + libres.length + ")"]] : []), ...libres.map(p => [p.id, p.nom + " · " + (nvAjout === "omega" ? "" : "niv. ") + nvNiv(nvAjout, nvNivPerso(nvAjout, p))])], libres.length > 1 ? "*" : libres[0].id, null, "Personnage");
    ligne.append(qui, nvBouton("Suivre", () => { libres.filter(p => qui.value === "*" || p.id === qui.value).reverse().forEach(p => nvCreer(nvAjout, p.nom, p.id, nvNivPerso(nvAjout, p))); sauver(); afficherNiveaux(); }, "bouton"));
    return c;
  }
  const nom = nvAjout === "metier" ? nvListe(NV_METIERS.map(m => [m, m]), "Alchimiste", null, "Métier") : document.createElement("input");
  if (nvAjout !== "metier") { nom.type = "text"; nom.maxLength = 40; nom.placeholder = "Nom (facultatif)"; nom.setAttribute("aria-label", "Nom"); }
  const qui = nvAjout === "guilde" ? null : nvListe([["", "Aucun personnage"], ...persos.map(p => [p.id, "de " + p.nom])], "", null, "Personnage");
  const niveau = nvChamp("Niveau actuel", 1, () => {}, { max: Niveaux.max(nvAjout) });
  ligne.append(nom); if (qui) ligne.append(qui);
  ligne.append(niveau, nvBouton("Suivre", () => { nvCreer(nvAjout, nom.value.trim() || t.nom, qui ? qui.value : "", Number(niveau.querySelector("input").value)); sauver(); afficherNiveaux(); }, "bouton"));
  return c;
}
function nvCarte(s) {
  const t = NV_TYPES[s.type], c = el("article", "carte nv-carte"), pas = Niveaux.palier(s.type, s.niveau), total = nvTotal(s), but = Niveaux.cumul(s.type, s.vise), reste = Math.max(0, but - total), p = nvPerso(s.perso);
  c.style.setProperty("--teinte", t.teinte); c.dataset.suivi = s.id;
  const noms = el("div", "nv-noms"), tete = el("div", "nv-tete");
  noms.append(el("strong", "", nvNom(s)), el("small", "", t.nom + (!nvLie(s.type) && p ? " · " + p.nom : "")));
  tete.append(el("span", "nv-ico", t.ico), noms, nvBouton("✕", () => demanderConfirmation("Ne plus suivre « " + nvNom(s) + " » ? Ses gains notés seront effacés.", "Retirer").then(ok => { if (!ok) return; nvEtat().suivis = nvEtat().suivis.filter(x => x !== s); sauver(); afficherNiveaux(); }), "nv-x", "Ne plus suivre"));
  const niv = el("div", "nv-niveau"); niv.append(el("strong", "", nvNiv(s.type, s.niveau)), el("span", "", reste ? "→ " + nvNiv(s.type, s.vise) : "✓ objectif atteint"));
  c.append(tete, niv);
  if (s.type === "perso" && !pas) {
    const deja = nvEtat().suivis.some(x => x.type === "omega" && x.perso === s.perso && s.perso);
    if (!deja) c.append(nvBouton("✨ Continuer en Oméga", () => nvVersOmega(s, 0)));
  }
  if (pas) {
    const l = el("div", "nv-reste"); l.append(el("span", "", "Niveau " + nvNiv(s.type, s.niveau + 1)), el("strong", "", "encore " + nvNb(pas - s.xp) + " XP"));
    const j = nvJauge(s.xp / pas); j.title = nvNb(s.xp) + " / " + nvNb(pas) + " XP"; c.append(l, j);
  }
  if (reste && s.vise > s.niveau + 1) {
    const l = el("div", "nv-reste"); l.append(el("span", "", "Objectif " + nvNiv(s.type, s.vise)), el("strong", "", "encore " + nvNb(reste) + " XP"));
    const j = nvJauge(total / but, "fine"); j.title = nvNb(total) + " / " + nvNb(but) + " XP au total"; c.append(l, j);
  }
  const champs = el("div", "nv-champs"), refus = (i, m) => { i.classList.add("ko"); i.title = m; nvDire(m); };
  champs.append(
    nvChamp("Niveau", s.niveau, v => nvPoser(s, Number(v), 0), { max: Niveaux.max(s.type), min: Niveaux.min(s.type), aide: nvLie(s.type) ? "Le niveau est aussi reporté dans « Mon groupe »." : "" }),
    nvChamp("Avancement", s.xp ? nvNb(s.xp) : "", (v, i) => { const x = Niveaux.lireXp(s.type, s.niveau, v); if (x === null) refus(i, "Pas possible au niveau " + nvNiv(s.type, s.niveau) + " : indique un pourcentage (45 %) ou l'XP déjà gagnée dans ce niveau (moins de " + nvNb(pas) + ")."); else nvPoser(s, s.niveau, x); }, { texte: true, exemple: "45 % ou XP", aide: "Dans le niveau actuel : un pourcentage (45 %), l'XP gagnée (1 250 000 ou 1,5 M), ou ton XP totale" }),
    nvChamp("Objectif", s.vise, v => { s.vise = Niveaux.borne(s.type, Number(v)); sauver(); afficherNiveaux(); }, { max: Niveaux.max(s.type) }),
    nvChamp(t.par, s.par ? nvNb(s.par) : "", (v, i) => { const l = v.trim() ? Niveaux.lire(v) : { v: 0 }; if (!l || l.pourcent) refus(i, "Indique un nombre d'XP."); else { s.par = Math.round(l.v); sauver(); afficherNiveaux(); } }, { texte: true, exemple: "facultatif" }));
  c.append(champs);
  if (s.par && reste) c.append(el("p", "nv-fois", "≈ " + nvNb(Math.ceil(reste / s.par)) + " " + t.fois + " pour l'objectif" + (pas && s.vise > s.niveau + 1 ? ", " + nvNb(Math.ceil((pas - s.xp) / s.par)) + " pour le prochain niveau" : "")));
  if (pas) {
    const ajout = el("div", "nv-ligne"), i = document.createElement("input"); i.type = "text"; i.placeholder = "XP gagnée"; i.setAttribute("aria-label", "XP gagnée");
    const ajouter = () => { const l = Niveaux.lire(i.value); if (!l || l.pourcent || !l.v) { refus(i, "Indique l'XP que tu viens de gagner, par exemple 250 000 ou 1,5 M."); return; } const x = Niveaux.place(s.type, total + Math.round(l.v)), trop = total + Math.round(l.v) - Niveaux.cumul(s.type, Niveaux.max(s.type)); nvPoser(s, x.niveau, x.xp); if (s.type === "perso" && trop > 0) nvVersOmega(s, trop); };
    i.addEventListener("keydown", e => { if (e.key === "Enter") ajouter(); });
    ajout.append(i, nvBouton("+ Ajouter", ajouter), nvBouton("+1 niveau", () => nvPoser(s, s.niveau + 1, 0))); c.append(ajout);
  }
  const g = Niveaux.gains(s.points, Date.now());
  if (g.total) {
    const z = el("div", "nv-gains"); [["Aujourd'hui", g.jour], ["7 jours", g.semaine], ["Depuis le " + new Date(s.points[0][0]).toLocaleDateString("fr-FR", { day: "numeric", month: "short" }), g.total]].forEach(([n, v]) => { const d = el("div", ""); d.append(el("strong", "", "+" + nvNb(v)), el("small", "", n)); z.append(d); });
    c.append(z);
    if (s.points.length > 1) c.append(nvCourbe({ titre: "XP gagnée par " + nvNom(s), points: s.points.map(x => [x[0], x[1] - s.points[0][1]]), x: t => new Date(t).toLocaleDateString("fr-FR", { day: "numeric", month: "short" }), y: v => "+" + nvNb(v) + " XP", hauteur: 120 }));
    const bas = el("p", "nv-rythme", g.moyenne && reste ? "À ce rythme (" + nvNb(g.moyenne) + " XP par jour) : objectif dans environ " + nvNb(Math.ceil(reste / g.moyenne)) + " jour" + (reste / g.moyenne > 1 ? "s" : "") + ". " : "");
    bas.append(nvBouton("Remettre les gains à zéro", () => { s.points = [[Date.now(), total]]; sauver(); afficherNiveaux(); }, "nv-lien")); c.append(bas);
  }
  return c;
}
function nvDire(m) { nvMessage = m; const z = document.querySelector("#nv-contenu .nv-message"); if (z) { z.textContent = m; z.hidden = !m; } }

/* ── courbe : une seule série, de la couleur du type ; lecture au survol ou au clavier (flèches). marques = positions des suivis ── */
const nvCourt = n => n.toLocaleString("fr-FR", { notation: "compact", maximumFractionDigits: 1 });
const nvTailles = typeof ResizeObserver === "function" ? new ResizeObserver(l => l.forEach(e => { if (e.target.dessiner) e.target.dessiner(e.contentRect.width); })) : null;
function nvSvg(nom, attributs, texte) { const e = document.createElementNS("http://www.w3.org/2000/svg", nom); Object.entries(attributs).forEach(([k, v]) => e.setAttribute(k, v)); if (texte !== undefined) e.textContent = texte; return e; }
function nvPas(max) { const b = 10 ** Math.floor(Math.log10(max / 3 || 1)), r = max / 3 / b; return (r > 5 ? 10 : r > 2 ? 5 : r > 1 ? 2 : 1) * b; }
function nvCourbe({ titre, points, x, y, hauteur, marques = [] }) {
  const cadre = el("div", "nv-courbe"), bulle = el("div", "nv-bulle"); bulle.hidden = true; cadre.style.height = hauteur + "px";
  cadre.dessiner = largeur => {
    if (largeur < 60) return;
    const g = 52, d = 14, h = 16, b = 24, L = largeur - g - d, H = hauteur - h - b, x0 = points[0][0], x1 = points[points.length - 1][0], haut = Math.max(...points.map(p => p[1])) || 1, X = v => g + (x1 > x0 ? (v - x0) / (x1 - x0) : 0) * L, Y = v => h + H - v / haut * H;
    const svg = nvSvg("svg", { width: largeur, height: hauteur, role: "img", tabindex: 0, "aria-label": titre + " : de " + y(points[0][1]) + " à " + y(points[points.length - 1][1]) });
    for (let v = 0, pas = nvPas(haut); v <= haut * 1.001; v += pas) svg.append(nvSvg("line", { x1: g, x2: g + L, y1: Y(v), y2: Y(v), class: "nv-axe" }), nvSvg("text", { x: g - 7, y: Y(v) + 4, "text-anchor": "end" }, nvCourt(v)));
    const nb = Math.max(2, Math.min(6, Math.floor(L / 90), points.length)), vus = new Set();
    for (let i = 0; i < nb; i++) { const p = points[Math.round(i * (points.length - 1) / (nb - 1))], t = x(p[0]); if (vus.has(t)) continue; vus.add(t); svg.append(nvSvg("text", { x: X(p[0]), y: hauteur - 6, "text-anchor": i === 0 ? "start" : i === nb - 1 ? "end" : "middle" }, t)); }
    const trace = points.map((p, i) => (i ? "L" : "M") + X(p[0]).toFixed(1) + " " + Y(p[1]).toFixed(1)).join("");
    svg.append(nvSvg("path", { d: trace + "L" + X(x1) + " " + (h + H) + "L" + g + " " + (h + H) + "Z", class: "nv-aire" }), nvSvg("path", { d: trace, class: "nv-trait" }));
    let dernier = -99;
    marques.slice().sort((a, c) => a.x - c.x).forEach(m => { const p = points.find(q => q[0] === m.x); if (!p) return; svg.append(nvSvg("circle", { cx: X(p[0]), cy: Y(p[1]), r: 5, class: "nv-point" })); if (X(p[0]) - dernier < 90) return; dernier = X(p[0]); const fin = X(p[0]) > g + L - 90; svg.append(nvSvg("text", { x: X(p[0]) + (fin ? -9 : 0), y: Math.max(12, Y(p[1]) - 11), "text-anchor": fin ? "end" : X(p[0]) < g + 60 ? "start" : "middle", class: "nv-nom" }, m.nom)); });
    const fil = nvSvg("line", { y1: h, y2: h + H, class: "nv-fil" }), rond = nvSvg("circle", { r: 5, class: "nv-point" }); let i = points.length - 1;
    const montrer = k => { i = Math.max(0, Math.min(points.length - 1, k)); const p = points[i], px = X(p[0]), ici = marques.filter(m => m.x === p[0]).map(m => m.nom); fil.setAttribute("x1", px); fil.setAttribute("x2", px); rond.setAttribute("cx", px); rond.setAttribute("cy", Y(p[1])); svg.append(fil, rond);
      bulle.replaceChildren(el("strong", "", y(p[1])), el("small", "", x(p[0], true) + (ici.length ? " · " + ici.join(", ") : ""))); bulle.hidden = false; bulle.style.left = Math.max(0, Math.min(largeur - bulle.offsetWidth, px + (px > largeur / 2 ? -bulle.offsetWidth - 12 : 12))) + "px"; };
    const cacher = () => { bulle.hidden = true; fil.remove(); rond.remove(); };
    svg.addEventListener("pointermove", e => { const v = x0 + (e.clientX - svg.getBoundingClientRect().left - g) / L * (x1 - x0); montrer(points.reduce((m, p, k) => Math.abs(p[0] - v) < Math.abs(points[m][0] - v) ? k : m, 0)); });
    svg.addEventListener("pointerleave", cacher); svg.addEventListener("blur", cacher); svg.addEventListener("focus", () => montrer(i));
    svg.addEventListener("keydown", e => { const s = { ArrowLeft: -1, ArrowRight: 1, PageUp: 10, PageDown: -10 }[e.key]; if (s) { e.preventDefault(); montrer(i + s); } });
    cadre.replaceChildren(svg, bulle);
  };
  if (nvTailles) nvTailles.observe(cadre);
  return cadre;
}

/* ── tableaux ── */
function nvTableau() {
  const o = nvEtat().tableau, t = NV_TYPES[o.type], c = el("article", "carte nv-tableau"), types = el("div", "nv-types"), maxi = Niveaux.max(o.type), mini = Niveaux.min(o.type);
  c.style.setProperty("--teinte", t.teinte);
  Object.entries(NV_TYPES).forEach(([k, x]) => { const b = nvBouton(x.ico + " " + x.nom, () => { nvEtat().tableau = { type: k, de: Niveaux.min(k), a: nvFin(k) }; sauver(); afficherNiveaux(); }, "nv-type" + (k === o.type ? " actif" : "")); b.style.setProperty("--teinte", x.teinte); types.append(b); });
  const poser = (k, v) => { o[k] = Niveaux.borne(o.type, Number(v)); if (o.a < o.de) [o.de, o.a] = [o.a, o.de]; sauver(); afficherNiveaux(); };
  const ligne = el("div", "nv-ligne"), somme = Niveaux.cumul(o.type, o.a) - Niveaux.cumul(o.type, o.de), res = el("div", "nv-somme");
  if (o.type === "omega") res.append(el("strong", "", nvNb(Niveaux.cumul(o.type, o.a)) + " XP"), el("span", "", "au total pour " + nvNiv(o.type, o.a) + ", niveau 200 compris · dont " + nvNb(somme) + " depuis " + nvNiv(o.type, o.de)));
  else res.append(el("strong", "", nvNb(somme) + " XP"), el("span", "", "du niveau " + nvNiv(o.type, o.de) + " au niveau " + nvNiv(o.type, o.a) + (t.defaut ? " · " + nvNb(Math.ceil(somme / t.defaut)) + " " + t.fois : "")));
  ligne.append(nvChamp("Du niveau", o.de, v => poser("de", v), { min: mini, max: maxi }), nvChamp("au niveau", o.a, v => poser("a", v), { min: mini, max: maxi }), res);
  c.append(types, ligne);
  if (o.type === "omega") c.append(el("p", "note", "Les niveaux Oméga commencent après le niveau 200 (Oméga 0). Le premier demande 50 millions d'XP, puis 1 % de plus à chaque niveau. L'XP totale comprend celle du niveau 200."));
  if (o.type === "guilde") c.append(el("p", "note", "Depuis la 3.4, une guilde va du niveau 1 au niveau 20 et gagne 100 XP par semaine au plus."));
  if (o.a > o.de) {
    const mesures = el("div", "nv-types nv-mesures"), pas = nvMesure === "pas", points = [];
    [["total", "XP totale"], ["pas", "XP de chaque niveau"]].forEach(([k, t]) => { const b = nvBouton(t, () => { nvMesure = k; afficherNiveaux(); }, "nv-type" + (k === nvMesure ? " actif" : "")); b.setAttribute("aria-pressed", String(k === nvMesure)); mesures.append(b); });
    for (let n = pas ? Math.max(o.de, mini + 1) : o.de; n <= o.a; n++) points.push([n, pas ? Niveaux.palier(o.type, n - 1) : Niveaux.cumul(o.type, n)]);
    c.append(mesures, nvCourbe({ titre: t.nom + ", " + (pas ? "XP de chaque niveau" : "XP totale"), points, hauteur: 260, x: (n, long) => (long && o.type !== "omega" ? "Niveau " : "") + nvNiv(o.type, n), y: v => nvNb(v) + " XP",
      marques: nvEtat().suivis.filter(s => s.type === o.type && s.niveau >= o.de && s.niveau <= o.a).map(s => ({ x: s.niveau, nom: nvNom(s) })) }));
  }
  const cadre = el("div", "nv-cadre"), table = el("table", ""), ajouter = (balise, ...x) => { const tr = document.createElement("tr"); x.forEach(v => tr.append(el(balise, "", v))); table.append(tr); };
  ajouter("th", "Niveau", "XP pour l'atteindre", "XP totale", "Reste jusqu'à " + nvNiv(o.type, o.a));
  const fin = Math.min(o.a, o.de + 400);
  for (let n = o.de; n <= fin; n++) ajouter("td", nvNiv(o.type, n), n > mini ? nvNb(Niveaux.palier(o.type, n - 1)) : "—", nvNb(Niveaux.cumul(o.type, n)), nvNb(Niveaux.cumul(o.type, o.a) - Niveaux.cumul(o.type, n)));
  cadre.append(table); c.append(cadre);
  if (fin < o.a) c.append(el("p", "note", "Les 400 premiers niveaux sont affichés."));
  return c;
}

/* ── page ── */
function ouvrirNiveaux() { if (etatCharge) { nvSynchro(); nvMessage = ""; afficherNiveaux(); } }
function afficherNiveaux() {
  const zone = document.getElementById("nv-contenu");
  if (!zone || !document.getElementById("niveaux").classList.contains("visible")) return;
  const tete = el("header", "fm-tete nv-entete"), titre = el("div", "fm-titre"), logo = el("span", "fm-logo"), textes = el("div", ""), onglets = el("nav", "sous-onglets fm-onglets");
  logo.innerHTML = '<svg viewBox="' + ICONES.niveaux[0] + '">' + ICONES.niveaux[1] + "</svg>";
  textes.append(el("h2", "", "Niveaux"), el("p", "", "Combien d'XP te sépare de ton objectif, et ce que tu gagnes jour après jour.")); titre.append(logo, textes);
  [["suivi", "Mes suivis"], ["tableau", "Tableaux d'XP"]].forEach(([k, t]) => onglets.append(nvBouton(t, () => { nvOnglet = k; nvMessage = ""; afficherNiveaux(); }, nvOnglet === k ? "actif" : " ")));
  tete.append(titre, onglets);
  const message = el("p", "nv-message", nvMessage); message.hidden = !nvMessage; message.setAttribute("role", "status");
  if (nvTailles) nvTailles.disconnect();                              // les anciennes courbes disparaissent avec la page redessinée
  const suite = [];
  if (nvOnglet === "tableau") suite.push(nvTableau());
  else {
    const grille = el("div", "nv-grille"); nvEtat().suivis.forEach(s => grille.append(nvCarte(s)));
    suite.push(nvCarteAjout(), nvEtat().suivis.length ? grille : el("p", "note", "Rien de suivi pour l'instant : choisis un type ci-dessus."));
  }
  zone.replaceChildren(tete, message, ...suite, el("p", "note nv-sources", "Personnage et Oméga : données du jeu (3.8, via dofusdude). Monture, familier, guilde, JcJ et objet vivant : tableaux de DPLN, merci à eux. Guilde : une autre source annonce 1 890 XP au lieu de 1 870 pour le niveau 20."));
}
