/* ═══ Élevage (page ouverte depuis les outils) : tutoriel pas à pas des bases de l'élevage ═══
   Règles et calculs : elevage-moteur.js (Dofus 3.5 à 3.8). Affichage des chapitres commun avec la forgemagie : tutoAfficher (46-forgemagie-tutoriel.js).
   Schémas dessinés ici ; icônes d'objets et de montures : images de DofusDB (iconeObjet). Aucune image ni texte de guide n'est repris.
   Progression : etat.elevage = { lus: [chapitres], chap, minuteurs } (liste blanche dans 02-etat.js). Calculateurs : 52-elevage-calculs.js. */
const EL_SOURCES = [
  ["Dofus pour les Noobs : Guide de l'éleveur", "https://www.dofuspourlesnoobs.com/guide-de-l-eleveur.html"],
  ["DofusElevage : Guide de la refonte", "https://dofuselevage.fr/guide"],
  ["Dafous : Guide de l'éleveur", "https://dafous.app/guides/guide-eleveur.html"],
  ["DofusElevage : généalogie des trois familles", "https://dofuselevage.fr/tools/reproduction"],
  ["JeuxOnline : Les Dragodindes", "https://dofus.jeuxonline.info/article/13334/dragodindes"],
  ["SigilOS : Élevage de montures", "https://beta.sigilos.fr/guides/guide-elevage-enclos-guilde-dofus"]
];
const EL_IMG = n => "https://api.dofusdb.fr/img/items/" + n + ".png";
/* familles : montures à une couleur par génération impaire [nom, image], nombre de montures par génération (succès du jeu, DofusDB) */
const EL_FAMILLES = {
  dragodinde: { nom: "Dragodinde", pl: "Dragodindes", teinte: "#d9822b", img: 97010, bonus: "Vitalité", detail: "300 au niveau 100, 400 au niveau 200", lieu: "Territoire des dragodindes sauvages", ou: "Montagne des Koalaks", coord: [-14, 6], ressource: "Neurone",
    gens: { 1: [["Amande", 97020], ["Dorée", 97018], ["Rousse", 97010]], 3: [["Ébène", 97004], ["Indigo", 97017]], 5: [["Pourpre", 97019], ["Orchidée", 97022]], 7: [["Ivoire", 97016], ["Turquoise", 97015]], 9: [["Émeraude", 97021], ["Prune", 97023]] }, doubles: { 2: 3, 4: 7, 6: 11, 8: 15, 10: 19 } },
  muldo: { nom: "Muldo", pl: "Muldos", teinte: "#3f8fe0", img: 97094, bonus: "1 PM", detail: "dès le niveau 100", lieu: "Bassin des Muldos", ou: "Au nord de Sufokia", coord: [19, 20], ressource: "Ambre",
    gens: { 1: [["Doré", 97094], ["Ébène", 97091], ["Indigo", 97092], ["Orchidée", 97090], ["Pourpre", 97093]], 3: [["Roux", 97095], ["Amande", 97096]], 5: [["Ivoire", 97097], ["Turquoise", 97098]], 7: [["Prune", 97099], ["Émeraude", 97100]], 9: [["Ambre", 97297], ["Corail", 97298], ["Azur", 97299], ["Aigue-marine", 97300]] }, doubles: { 2: 10, 4: 11, 6: 15, 8: 19, 10: 50 } },
  volkorne: { nom: "Volkorne", pl: "Volkornes", teinte: "#9b6ee0", img: 97178, bonus: "1 PA", detail: "dès le niveau 100", lieu: "Haras de Brâkmar", ou: "Au sud de Brâkmar", coord: [-31, 41], ressource: "Corne",
    gens: { 1: [["Ébène", 97177], ["Indigo", 97176], ["Orchidée", 97179], ["Pourpre", 97178]], 3: [["Roux", 97180], ["Amande", 97181], ["Ivoire", 97182], ["Turquoise", 97183]], 5: [["Prune", 97184], ["Émeraude", 97185]], 7: [["Doré", 97186]], 9: [["Jade", 97187], ["Rubis", 97188], ["Saphir", 97189], ["Améthyste", 97190]] }, doubles: { 2: 6, 4: 22, 6: 17, 8: 10, 10: 50 } }
};
const EL_JAUGES = {
  moins: { nom: "Sérénité −", ancien: "Baffeur", teinte: "#8a63d2", ico: "", img: 93198 }, plus: { nom: "Sérénité +", ancien: "Caresseur", teinte: "#b07ae8", ico: "", img: 93199 },
  endurance: { nom: "Endurance", ancien: "Foudroyeur", teinte: "#e8b730", ico: "⚡", img: 93201 }, maturite: { nom: "Maturité", ancien: "Abreuvoir", teinte: "#3f9be0", ico: "💧", img: 93197 },
  amour: { nom: "Amour", ancien: "Dragofesse", teinte: "#e0506a", ico: "❤", img: 93200 }, xp: { nom: "Expérience", ancien: "Mangeoire", teinte: "#c9a57a", ico: "★", img: 93202 }
};
const EL_HUMEURS = {
  rouge: { nom: "Négative", teinte: "#e0583f", gagne: ["endurance"], bouche: "M20 45 Q32 30 44 45" }, bleu: { nom: "Un peu négative", teinte: "#3f8fe0", gagne: ["endurance", "maturite"], bouche: "M22 43 Q32 36 42 43" },
  zero: { nom: "Pile à zéro", teinte: "#8d8d8d", gagne: ["maturite"], bouche: "M22 41 H42" }, violet: { nom: "Un peu positive", teinte: "#9b6ee0", gagne: ["amour", "maturite"], bouche: "M22 39 Q32 46 42 39" },
  vert: { nom: "Positive", teinte: "#4caf50", gagne: ["amour"], bouche: "M19 37 Q32 54 45 37 Z" }
};

const elEtat = () => etat.elevage || (etat.elevage = { lus: [], chap: 0, minuteurs: [] });
const elNb = n => Math.round(n).toLocaleString("fr-FR").replace("-", "−");
function elDuree(s) { const m = Math.round(s / 60), j = Math.floor(m / 1440), h = Math.floor(m / 60); return j >= 3 ? "environ " + Math.round(m / 1440) + " jours" : h ? h + " h" + (m % 60 ? " " + String(m % 60).padStart(2, "0") : "") : m + " min"; }
function elImage(n, classe) { const i = iconeObjet(EL_IMG(n)); i.classList.add("el-img"); if (classe) i.classList.add(classe); return i; }
function elTeinte(noeud, t) { noeud.style.setProperty("--teinte", t); return noeud; }
function elMonture(nom, img, sous) { return fmBloc("el-monture", elImage(img), el("strong", "", nom), ...(sous ? [el("small", "", sous)] : [])); }
function elBouton(t, quand, classe) { const b = el("button", classe || "fm-reponse", t); b.type = "button"; b.addEventListener("click", quand); return b; }
/* boutons au choix unique : [[valeur, texte]] ; quand(valeur) */
function elChoix(liste, valeur, quand) {
  const d = el("div", "fm-reponses el-choix"); d.setAttribute("role", "group");
  const poser = v => [...d.children].forEach((b, i) => { b.classList.toggle("actif", liste[i][0] === v); b.setAttribute("aria-pressed", String(liste[i][0] === v)); });
  liste.forEach(([v, t]) => d.append(elBouton(t, () => { poser(v); quand(v); })));
  poser(valeur); return d;
}
function elCurseur(nom, min, max, pas, valeur, quand) {
  const l = el("label", "el-curseur"), i = document.createElement("input");
  i.type = "range"; i.min = min; i.max = max; i.step = pas; i.value = valeur;
  i.addEventListener("input", () => quand(Number(i.value)));
  l.append(el("span", "fm-lab", nom), i); l.champ = i; return l;
}
function elVisage(z) {
  const h = EL_HUMEURS[z], s = el("span", "el-visage");
  s.innerHTML = '<svg viewBox="0 0 64 64" aria-hidden="true"><circle cx="32" cy="32" r="29" fill="' + h.teinte + '"/><circle cx="32" cy="32" r="29" fill="none" stroke="rgba(0,0,0,.25)" stroke-width="3"/><circle cx="22" cy="26" r="4" fill="#fff"/><circle cx="42" cy="26" r="4" fill="#fff"/><path d="' + h.bouche + '" fill="' + (z === "vert" ? "#fff" : "none") + '" stroke="#fff" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  return s;
}
function elPuceJauge(j) { const g = EL_JAUGES[j]; return elTeinte(el("span", "el-puce", g.ico + " " + g.nom), g.teinte); }
function elBarre(j, v, max) { const d = elTeinte(el("div", "el-barre" + (v >= max ? " pleine" : "")), EL_JAUGES[j].teinte), b = el("span", ""); b.style.width = Math.min(100, 100 * v / max) + "%"; d.append(b, el("em", "", EL_JAUGES[j].ico + " " + EL_JAUGES[j].nom), el("strong", "", v >= max ? "pleine ✓" : elNb(v) + " / " + elNb(max))); return d; }
const elEtapes = (...l) => { const o = el("ol", "fm-methode"); l.forEach(([t, d], i) => { const li = el("li", ""), b = el("div", ""); b.append(el("strong", "", t), el("p", "", d)); li.append(el("span", "fm-num", String(i + 1)), b); o.append(li); }); return o; };
const elFleche = t => el("span", "fm-fleche", t || "→");

/* ── Schémas et petits outils ── */
function elFamilles() {
  const g = el("div", "el-familles");
  Object.values(EL_FAMILLES).forEach(f => g.append(elTeinte(fmBloc("el-famille", elImage(f.img, "grande"), el("h5", "", f.pl), el("strong", "el-bonus", f.bonus), el("small", "", f.detail)), f.teinte)));
  return g;
}
/* plan du village : six enclos, éclairés selon le niveau d'éleveur */
function elPlanVillage() {
  const d = el("div", "fm-outil el-plan"), svg = el("div", "el-plan-carte"), txt = el("p", "fm-resultat-calc");
  const X = x => 20 + (x + 20) * 110, Y = y => 14 + y * 84;
  const dessiner = niv => {
    let s = '<svg viewBox="0 0 580 266" role="img" aria-label="Plan du Village des Éleveurs"><rect width="580" height="266" rx="14" fill="#7fa65a"/><path d="M0 130H580" stroke="#d8c08a" stroke-width="30"/><path d="M72 40V226M182 40V226M292 40V226" stroke="#d8c08a" stroke-width="16"/>';
    [["Atelier", -20], ["Vente", -19], ["PNJ, potion", -18]].forEach(([n, x]) => { s += '<g transform="translate(' + X(x) + " " + Y(1) + ')"><rect x="4" y="10" width="96" height="48" rx="8" fill="#f4ead2" stroke="#8a6a3a" stroke-width="2"/><text x="52" y="31">' + n + '</text><text class="c" x="52" y="48">[' + x + ",1]</text></g>"; });
    Elevage.ENCLOS.forEach(([n, l, x, y]) => { const ok = niv >= l;
      s += '<g transform="translate(' + X(x) + " " + Y(y) + ')"><rect width="104" height="68" rx="10" fill="' + (ok ? "#5fae46" : "#a9aa9c") + '" stroke="' + (ok ? "#7a5426" : "#77776c") + '" stroke-width="4"' + (ok ? "" : ' stroke-dasharray="9 5"') + '/><text x="52" y="25">' + (ok ? "" : "🔒 ") + n + '</text><text x="52" y="43">niveau ' + l + '</text><text class="c" x="52" y="59">[' + x + "," + y + "]</text></g>"; });
    s += '<g transform="translate(' + X(-16) + " " + Y(1) + ')"><circle cx="52" cy="32" r="27" fill="#3f8fe0" stroke="#fff" stroke-width="4"/><text x="52" y="30" fill="#fff" style="fill:#fff">Zaap</text><text class="c" x="52" y="45" style="fill:#fff">[-16,1]</text></g></svg>';
    svg.innerHTML = s;
    const n = Elevage.ENCLOS.filter(e => niv >= e[1]).length;
    txt.replaceChildren("Éleveur niveau " + niv + " : ", el("strong", "", n + " enclos"), ", soit " + n * 10 + " montures en même temps.");
  };
  dessiner(1);
  d.append(svg, elCurseur("Fais varier ton niveau d'éleveur", 1, 200, 1, 1, dessiner), txt); return d;
}
/* filets de capture : ce que chacun attrape sur une grille de combat */
function elFilets() {
  const L = [["Universel", 1, 99004, 0, 1], ["Multiplicateur", 100, 99010, 0, 2], ["Renforcé", 150, 99007, 3, 1], ["Multiplicateur renforcé", 200, 99013, 3, 2]];
  const betes = [[4, 3], [5, 2], [3, 5], [6, 4], [8, 1]], d = el("div", "fm-outil"), zone = el("div", "el-filet"), txt = el("p", "fm-resultat-calc"), choix = el("div", "el-filets");
  const dessiner = k => {
    const [nom, niv, , r, x] = L[k]; let s = '<svg viewBox="24 20 372 200" role="img" aria-label="Zone du filet ' + nom + '">';
    const P = (i, j) => [200 + (i - j) * 20 - 10, 26 + (i + j) * 10 + 10];
    for (let i = 0; i < 10; i++) for (let j = 0; j < 8; j++) { const [a, b] = P(i, j), dans = Math.abs(i - 4) + Math.abs(j - 3) <= r; s += '<path d="M' + a + " " + (b - 10) + "l20 10-20 10-20-10z\" fill=\"" + (dans ? "#f0b54a" : (i + j) % 2 ? "#86a865" : "#92b572") + '" stroke="rgba(0,0,0,.14)"/>'; }
    let pris = 0;
    betes.slice().sort((a, b) => a[0] + a[1] - b[0] - b[1]).forEach(([i, j]) => { const [a, b] = P(i, j), ok = Math.abs(i - 4) + Math.abs(j - 3) <= r; if (ok) pris++;
      s += '<g transform="translate(' + a + " " + b + ')"><ellipse cy="1" rx="13" ry="6" fill="rgba(0,0,0,.3)"/><path d="M-9 -2Q-13 -17 0 -17L5 -27Q13 -30 13 -21L9 -17Q12 -3 5 -1z" fill="#d9822b" stroke="#6b3a10" stroke-width="1.5"/><path d="M13 -24l6 2-6 2z" fill="#f4d04a"/><circle cx="9" cy="-23" r="1.6" fill="#222"/>' + (ok ? '<circle cy="-39" r="8" fill="#4caf50"/><path d="M-4 -39l3 3 5-6" fill="none" stroke="#fff" stroke-width="2.4"/>' + (x > 1 ? '<text x="22" y="-34">×2</text>' : "") : "") + "</g>"; });
    zone.innerHTML = s + "</svg>";
    [...choix.children].forEach((b, i) => { b.classList.toggle("actif", i === k); b.setAttribute("aria-pressed", String(i === k)); });
    txt.replaceChildren("Dans cet exemple : ", el("strong", "", pris * x + (pris * x > 1 ? " montures" : " monture")), " en un combat.");
  };
  L.forEach(([n, niv, img], k) => { const b = elBouton("", () => dessiner(k), "el-filet-choix"); b.append(elImage(img), fmBloc("", el("strong", "", n), el("small", "", "éleveur niveau " + niv))); choix.append(b); });
  d.append(el("strong", "", "Choisis un filet et regarde ce qu'il attrape"), choix, zone, txt); dessiner(0); return d;
}
/* réglette de sérénité */
function elReglette() {
  const d = el("div", "fm-outil el-reglette"), haut = el("div", "el-humeur"), lignes = el("div", "el-lignes");
  const bandes = el("div", "el-bandes");
  [["endurance", 0, 50], ["maturite", 30, 40], ["amour", 50, 50]].forEach(([j, x, l]) => { const b = elTeinte(el("div", "el-bande"), EL_JAUGES[j].teinte), s = el("span", "", EL_JAUGES[j].ico + " " + EL_JAUGES[j].nom); s.style.marginLeft = x + "%"; s.style.width = l + "%"; b.append(s); b.dataset.j = j; bandes.append(b); });
  const cur = elCurseur("", -5000, 5000, 50, -2300, v => maj(v)); cur.champ.setAttribute("aria-label", "Sérénité");
  const maj = v => {
    const z = Elevage.zone(v), h = EL_HUMEURS[z];
    haut.replaceChildren(elVisage(z), fmBloc("", el("strong", "", "Sérénité " + (v > 0 ? "+" : "") + elNb(v) + " : " + h.nom.toLowerCase()), (() => { const p = el("p", "el-gagne", "Peut monter : "); h.gagne.forEach(j => p.append(elPuceJauge(j))); return p; })()));
    [...bandes.children].forEach(b => b.classList.toggle("allumee", h.gagne.includes(b.dataset.j)));
  };
  const rep = el("div", "el-reperes"); [["−5 000", 0], ["−2 000", 30], ["0", 50], ["+2 000", 70], ["+5 000", 100]].forEach(([t, x]) => { const s = el("span", "", t); s.style.left = x + "%"; rep.append(s); });
  lignes.append(bandes, cur, rep); d.append(el("strong", "", "Déplace la sérénité et regarde ce qui peut monter"), haut, lignes); maj(-2300); return d;
}
/* enclos : une jauge remplie plus ou moins, 1 à 10 montures */
function elEnclos() {
  const d = el("div", "fm-outil"), corps = el("div", "el-enclos-corps"), tube = el("div", "el-tube"), pre = el("div", "el-pre"), infos = el("div", "el-infos");
  let v = 60000, n = 3;
  Elevage.PALIERS.forEach((p, i) => { const s = el("span", "p" + i, "Palier " + (i + 1)); s.style.bottom = p.min / 2000 + "%"; s.style.height = (p.max - p.min) / 2000 + "%"; tube.append(s); });
  const eau = el("div", "el-eau"); tube.append(eau);
  const maj = () => {
    const i = Elevage.palierDe(v), p = Elevage.PALIERS[i];
    eau.style.height = v / 2000 + "%";
    pre.replaceChildren(); for (let k = 0; k < 10; k++) { const c = el("span", "el-place"); if (k < n) c.append(elImage([97020, 97018, 97010][k % 3], "bouge")); pre.append(c); }
    const l = (t, x) => fmBloc("el-info", el("small", "", t), el("strong", "", x));
    infos.replaceChildren(l("Palier " + (i + 1) + ", carburant", p.nom), l("Chaque monture gagne", "+" + p.par + " toutes les 10 s"), l("Remplir 20 000 points", v ? elDuree(20000 / p.par * 10) : "jamais"), l("Jauge vide dans", elDuree(Elevage.dureeVidage(v))), l("Carburant par monture", elNb(20000 / n) + " pour 20 000 points"));
  };
  const a = elCurseur("Remplissage de la jauge", 2000, 200000, 2000, v, x => { v = x; maj(); }), b = elCurseur("Montures dans l'enclos", 1, 10, 1, n, x => { n = x; maj(); });
  corps.append(tube, pre); d.append(el("strong", "", "Remplis la jauge, puis ajoute des montures"), corps, a, b, infos,
    el("p", "note", "La durée « Remplir 20 000 points » suppose que tu gardes la jauge dans ce palier.")); maj(); return d;
}
/* simulateur : rendre une dragodinde féconde en activant les bonnes jauges */
function elSimulateur() {
  const d = el("div", "fm-outil el-simu"), depart = () => ({ serenite: -2300, endurance: 0, maturite: 0, amour: 0, temps: 0, carburant: 0 });
  let m = depart(), act = [], palier = 0, dit = "";
  const cote = el("div", "el-simu-monture"), jauges = el("div", "el-simu-jauges"), msg = el("p", "el-simu-msg"), actions = el("div", "fm-reponses");
  msg.setAttribute("aria-live", "polite");
  const nom = l => l.map(j => EL_JAUGES[j].nom).join(" + ");
  function avancer(s, auto) {
    if (!act.length) { dit = "Active d'abord une ou deux jauges de l'enclos."; return maj(); }
    if (!act.some(j => Elevage.utile(m, j))) { dit = "Rien ne bouge : avec cette sérénité, " + nom(act) + " ne sert à rien. Le carburant n'est pas consommé."; return maj(); }
    const z = Elevage.zone(m.serenite); m = Elevage.avancer(m, act, palier, s, auto);
    const zz = Elevage.zone(m.serenite), inutiles = act.filter(j => !Elevage.utile(m, j));
    dit = Elevage.feconde(m) ? "🎉 Les trois jauges sont pleines : ta monture est féconde ! Il t'a fallu " + elDuree(m.temps) + " d'enclos."
      : inutiles.length ? nom(inutiles) + (inutiles.length > 1 ? " ne servent plus" : " ne sert plus") + " : il est temps de changer de jauge." : zz !== z ? "La sérénité a changé de zone : regarde ce qui peut monter maintenant." : "Ça monte ! Continue, ou change de jauge.";
    maj();
  }
  function maj() {
    const z = Elevage.zone(m.serenite), h = EL_HUMEURS[z], fini = Elevage.feconde(m), curseur = el("div", "el-mini-reglette"), p = el("span", ""); p.style.left = (m.serenite + 5000) / 100 + "%"; curseur.append(p);
    cote.replaceChildren(fmBloc("el-simu-tete", elImage(97020, fini ? "feconde" : ""), elVisage(z)), el("strong", "", fini ? "Féconde ✓" : "Fertile, pas encore prête"), el("small", "", "Sérénité " + (m.serenite > 0 ? "+" : "") + elNb(m.serenite) + " · " + h.nom.toLowerCase()), curseur,
      elBarre("endurance", m.endurance, Elevage.JAUGE), elBarre("maturite", m.maturite, Elevage.JAUGE), elBarre("amour", m.amour, Elevage.JAUGE), el("small", "", "Temps passé : " + elDuree(m.temps)));
    jauges.replaceChildren(...Object.keys(EL_JAUGES).map(j => { const g = EL_JAUGES[j], on = act.includes(j), sert = Elevage.utile(m, j);
      const b = elTeinte(elBouton("", () => {
        if (on) act = act.filter(x => x !== j);
        else { act = act.filter(x => !(j === "plus" && x === "moins") && !(j === "moins" && x === "plus")); if (act.length >= 2) act.shift(); act.push(j); }
        dit = ""; maj();
      }, "el-jauge" + (on ? " active" : "") + (sert ? "" : " inutile")), g.teinte);
      b.setAttribute("aria-pressed", String(on)); b.append(elImage(g.img), el("strong", "", g.nom), el("small", "", on ? (sert ? "active" : "active, sans effet") : sert ? "utile" : "sans effet")); return b; }));
    msg.textContent = dit || "Deux jauges au plus en même temps. Objectif : remplir les trois barres.";
    [...actions.children].slice(0, 3).forEach(b => { b.disabled = fini; });
  }
  actions.append(elBouton("Avancer de 30 min", () => avancer(1800)), elBouton("Jusqu'au prochain changement", () => avancer(1e6, true)), elBouton("💡 Montre-moi", () => { act = Elevage.conseil(m).slice(0, 2); dit = "Je mets " + nom(act) + ". Avance jusqu'au prochain changement !"; maj(); }), elBouton("Recommencer", () => { m = depart(); act = []; dit = ""; maj(); }));
  const vit = fmBloc("fm-ligne", el("span", "fm-lab", "Palier de carburant"), elChoix(Elevage.PALIERS.map((p, i) => [i, p.nom]), 0, v => { palier = v; }));
  d.append(el("strong", "", "À toi : rends cette Dragodinde féconde"), fmBloc("el-simu-corps", cote, fmBloc("el-simu-droite", jauges, vit, msg, actions))); maj(); return d;
}
/* génération cible : chances selon les niveaux */
function elChances() {
  const d = el("div", "fm-outil"), roue = el("div", "el-roue"), det = el("p", "el-detail"), x = { a: 1, b: 1, o: false, t: false };
  const maj = () => { const c = Elevage.chance(x.a, x.b, x.o, x.t); roue.style.setProperty("--p", c); roue.replaceChildren(el("strong", "", c.toLocaleString("fr-FR") + " %"), el("small", "", "génération cible"));
    det.textContent = "30 % de base + " + (0.15 * (x.a + x.b)).toLocaleString("fr-FR", { maximumFractionDigits: 2 }) + " % (niveaux " + x.a + " et " + x.b + ")" + (x.o ? " + 20 % (Optimakina)" : "") + (x.t ? " + 20 % (Almanax)" : ""); };
  const coche = (t, k) => { const l = el("label", "fm-radio"), i = document.createElement("input"); i.type = "checkbox"; i.addEventListener("change", () => { x[k] = i.checked; maj(); }); l.append(i, t); return l; };
  d.append(el("strong", "", "Calcule tes chances"), fmBloc("el-chances", roue, fmBloc("el-chances-reglages", elCurseur("Niveau du mâle", 1, 200, 1, 1, v => { x.a = v; maj(); }), elCurseur("Niveau de la femelle", 1, 200, 1, 1, v => { x.b = v; maj(); }), coche("Avec une Optimakina", "o"), coche("Jour d'Almanax « génération cible »", "t"), det))); maj(); return d;
}
function elEchelle() {
  const d = el("div", "fm-outil"), zone = el("div", "el-echelle");
  const maj = k => { const f = EL_FAMILLES[k]; zone.replaceChildren(...Array.from({ length: 10 }, (_, i) => i + 1).map(g => {
    const l = elTeinte(el("div", "el-gen" + (g % 2 ? "" : " double")), f.teinte), c = el("div", "el-gen-liste"); l.append(el("span", "fm-num", String(g)), c);
    if (g % 2) f.gens[g].forEach(([n, i]) => c.append(elMonture(n, i))); else c.append(el("span", "note", f.doubles[g] + " montures à deux couleurs, nées en croisant celles d'au-dessus"));
    return l; })); };
  d.append(el("strong", "", "Les 10 générations"), elChoix(Object.entries(EL_FAMILLES).map(([k, f]) => [k, f.pl]), "dragodinde", maj), zone); maj("dragodinde"); return d;
}
function elArbre() {
  const m = (n, i, s) => elMonture(n, i, s), a = el("div", "el-arbre");
  a.append(fmBloc("el-rang", m("Dorée", 97018, "grand-parent"), m("Rousse", 97010, "grand-parent"), m("Amande", 97020, "grand-parent"), m("Dorée", 97018, "grand-parent")), el("div", "el-lien"),
    fmBloc("el-rang deux", m("Dorée et Rousse", 97046, "parent"), m("Amande et Dorée", 97033, "parent")), el("div", "el-lien simple"), fmBloc("el-rang deux", elMonture("Le bébé ?", 97004, "génération cible : 3")));
  return a;
}
function elExtraction() {
  const d = el("div", "fm-outil"), r = el("p", "fm-resultat-calc"), x = { a: 1, b: 2 };
  const maj = () => { const g = Elevage.genetons(x.a, x.b); r.replaceChildren("Si le bébé dépasse toute sa famille : ", el("strong", "", g + " génétons")); };
  const i = iconeObjet(EL_IMG(148038)); i.classList.add("el-img");
  d.append(fmBloc("fm-ligne", i, el("strong", "", "Combien de génétons ?")), elCurseurVal("Génération du premier parent", 1, v => { x.a = v; maj(); }), elCurseurVal("Génération du second parent", 2, v => { x.b = v; maj(); }), r); maj(); return d;
}
function elCurseurVal(nom, v, quand) { const s = el("strong", "el-val", String(v)), l = elCurseur(nom, 1, 9, 1, v, x => { s.textContent = String(x); quand(x); }); l.append(s); return l; }
function elExemple() {
  const d = el("div", "fm-outil"), r = el("p", "fm-resultat-calc"), cas = { a: [1, false], b: [1, true], c: [100, true] };
  const maj = k => { const c = Elevage.chance(cas[k][0], cas[k][0], cas[k][1]) / 100, t = c ** 3 * 100;
    r.replaceChildren("Chaque naissance : ", el("strong", "", (c * 100).toLocaleString("fr-FR", { maximumFractionDigits: 1 }) + " %"), ". Les trois du premier coup : ", el("strong", "", t.toLocaleString("fr-FR", { maximumFractionDigits: 0 }) + " %"), "."); };
  d.append(el("strong", "", "Réussir les trois naissances d'affilée ?"), elChoix([["a", "Parents niveau 1"], ["b", "Niveau 1 + Optimakina"], ["c", "Niveau 100 + Optimakina"]], "a", maj), r); maj("a"); return d;
}

/* ── Les chapitres ── */
const EL_CHAPITRES = [
  { id: "bases", titre: "C'est quoi l'élevage ?", sous: "À quoi sert une monture",
    corps: () => [
      el("p", "fm-intro", "Une monture s'équipe à la place d'un familier et donne de gros bonus. L'élevage consiste à capturer des montures sauvages, à les accoupler et à faire naître des couleurs de plus en plus rares."),
      elFamilles(),
      el("p", "", "Chaque famille a son bonus commun, puis chaque couleur ajoute le sien (Force, résistances, critique…). Une monture va du niveau 1 au niveau 200, et les trois familles s'élèvent exactement de la même façon."),
      el("h4", "", "La boucle de l'éleveur"),
      fmBloc("fm-schema", el("div", "fm-etape-schema", "🪢 Capturer"), elFleche(), el("div", "fm-etape-schema", "🏡 Mettre en enclos"), elFleche(), el("div", "fm-etape-schema", "❤ Accoupler"), elFleche(), el("div", "fm-etape-schema", "🐣 Un bébé"), elFleche("↻")),
      fmAttention("L'élevage a été entièrement refait en mars 2026 (mise à jour 3.5), puis retouché en 3.7. Fatigue, énergie, gestation, enclos privés et certificats n'existent plus : méfie-toi des anciens guides. Les montures d'avant la 3.5 sont « séniles » : elles s'équipent et gagnent des niveaux, mais ne se reproduisent plus."),
      fmRetenir("Dragodinde = Vitalité, Muldo = PM, Volkorne = PA.", "Une monture capturée ou achetée s'équipe tout de suite.", "On capture, on élève, on accouple, et on recommence.")
    ],
    quiz: [{ q: "Quelle famille donne 1 PM dès le niveau 100 ?", r: ["Les Dragodindes", "Les Muldos", "Les Volkornes"], bonne: 1, pourquoi: "Muldo = PM, Volkorne = PA, Dragodinde = Vitalité." },
      { q: "Tu retrouves une vieille Dragodinde d'avant la 3.5. Que peut-elle encore faire ?", r: ["Avoir des bébés", "S'équiper et gagner des niveaux", "Rien du tout"], bonne: 1, pourquoi: "Elle est sénile : plus d'accouplement ni de clonage, mais elle reste utilisable." }] },

  { id: "metier", titre: "Le métier d'éleveur", sous: "Les six enclos et comment progresser",
    corps: () => [
      el("p", "fm-intro", "L'élevage est un métier. Plus ton niveau monte, plus tu as d'enclos, et plus tes filets et tes carburants sont puissants."),
      elPlanVillage(),
      el("p", "", "Tous les enclos sont au Village des Éleveurs, dans la Montagne des Koalaks. Chacun accueille 10 montures, et ils sont identiques : le dernier n'est pas meilleur que le premier. Ils sont liés au compte, changer de personnage n'ajoute pas de place."),
      el("h4", "", "Gagner de l'expérience d'éleveur"),
      fmBloc("fm-issues", elTeinte(fmBloc("fm-issue sc", el("strong", "", "🪢 Capturer"), el("p", "", "30 XP par monture capturée.")), "#4caf50"), fmBloc("fm-issue sn", el("strong", "", "❤ Accoupler"), el("p", "", "30 XP × génération, pour chaque parent. Deux parents de génération 5 : 300 XP.")), fmBloc("fm-issue sc", el("strong", "", "🔨 Fabriquer"), el("p", "", "Filets, carburants et makinas. Comme pour les autres métiers, vise des recettes proches de ton niveau."))),
      fmAstuce("L'interface d'élevage s'ouvre de partout (touche D par défaut) : tu peux y recharger les jauges ou accoupler. Mais pour mettre une monture dans un enclos ou l'en sortir, il faut être sur une carte d'enclos."),
      fmRetenir("Le premier enclos est ouvert dès le niveau 1.", "Un enclos de plus tous les 40 niveaux, 6 au maximum.", "10 montures par enclos.")
    ],
    quiz: [{ q: "Combien de montures peux-tu élever en même temps au niveau 80 ?", r: ["10", "30", "60"], bonne: 1, pourquoi: "Trois enclos (niveaux 1, 40 et 80) de 10 places." },
      { q: "Que ne peux-tu PAS faire loin du village ?", r: ["Recharger une jauge", "Accoupler deux montures", "Sortir une monture d'un enclos"], bonne: 2, pourquoi: "Entrer ou sortir une monture demande d'être sur une carte d'enclos." }] },

  { id: "capture", titre: "Capturer des montures", sous: "Où aller et avec quel filet",
    corps: () => [
      el("p", "fm-intro", "Tout commence par la capture. Les montures sauvages sont des monstres de niveau 60, et celles que tu captures sont de génération 1."),
      (() => { const g = el("div", "el-familles"); Object.values(EL_FAMILLES).forEach(f => { const c = elTeinte(fmBloc("el-famille lieu", fmBloc("el-trio", ...f.gens[1].map(x => elImage(x[1]))), el("h5", "", f.lieu), el("small", "", f.ou), el("small", "", f.gens[1].map(x => x[0]).join(", "))), f.teinte); c.append(boutonCoord(f.coord[0], f.coord[1])); g.append(c); }); return g; })(),
      elFilets(),
      el("h4", "", "Le déroulé d'un combat"),
      elEtapes(["Équipe un filet", "Dans tes consommables de combat. Il te donne le sort « Apprivoisement de monture »."], ["Lance le combat contre un groupe de montures", "Tu peux y aller avec des amis : chacun capture les siennes."], ["Lance le sort", "1 PA, jusqu'à 7 cases, sans ligne de vue, une seule fois par combat. Avec un filet renforcé, vise l'endroit où il y a le plus de montures."], ["Gagne le combat", "L'état « capturé » reste jusqu'à la fin : prends ton temps. En cas de défaite, le filet est perdu."]),
      fmRetenir("Pas de chance à tenter : la monture touchée est capturée si tu gagnes.", "Le filet universel marche sur les trois familles ; les autres existent un par famille.", "Capture en quantité : un élevage ne se nourrit pas tout seul.")
    ],
    quiz: [{ q: "Tu veux des Volkornes. Où vas-tu ?", r: ["Au Haras de Brâkmar", "Au nord de Sufokia", "Dans la Montagne des Koalaks"], bonne: 0, pourquoi: "Sufokia pour les Muldos, les Koalaks pour les Dragodindes." },
      { q: "Combien de fois peux-tu lancer le sort de capture dans un combat ?", r: ["Une seule", "Une par tour", "Autant que tu as de PA"], bonne: 0, pourquoi: "Une seule fois : vise bien, surtout avec un filet de zone." }] },

  { id: "serenite", titre: "La sérénité : la notion clé", sous: "Elle décide de ce qui peut monter",
    corps: () => [
      el("p", "fm-intro", "Pour se reproduire, une monture doit remplir trois jauges : endurance, maturité et amour. Mais son humeur, la sérénité, décide lesquelles peuvent monter."),
      elReglette(),
      el("p", "", "Négative, elle gagne de l'endurance. Positive, elle gagne de l'amour. Autour de zéro, entre −2 000 et +2 000, elle gagne aussi de la maturité."),
      fmAstuce("La zone entre −2 000 et +2 000 est la meilleure : tu y montes deux jauges à la fois. Garde tes montures le plus près possible de zéro."),
      el("p", "", "La sérénité ne bouge plus toute seule quand les autres jauges montent. Seules les jauges d'enclos « Sérénité + » et « Sérénité − » la changent."),
      fmDesaccord("À zéro tout rond, l'un dit que l'amour monte, les autres qu'il faut au moins +1. Vise un peu au-dessus de zéro et la question ne se pose pas."),
      fmRetenir("Négatif : endurance.", "Entre −2 000 et +2 000 : maturité, en plus du reste.", "Positif : amour.")
    ],
    quiz: [{ q: "Ta monture est à −1 200 de sérénité. Que peut-elle gagner ?", r: ["Endurance et maturité", "Amour et maturité", "Endurance seulement"], bonne: 0, pourquoi: "Négative, donc endurance ; et entre −2 000 et +2 000, donc maturité aussi." },
      { q: "Elle est à +4 000. Que faire pour monter sa maturité ?", r: ["Attendre", "Baisser sa sérénité", "Monter sa sérénité"], bonne: 1, pourquoi: "Il faut la ramener sous +2 000 avec la jauge « Sérénité − »." }] },

  { id: "jauges", titre: "Les jauges d'enclos", sous: "Carburants, paliers et vitesse",
    corps: () => [
      el("p", "fm-intro", "Un enclos a six jauges. Tu les remplis de carburant, tu en actives deux au plus, et toutes les montures présentes en profitent."),
      (() => { const g = el("div", "el-six"); Object.values(EL_JAUGES).forEach(j => g.append(elTeinte(fmBloc("el-six-carte", elImage(j.img), el("strong", "", (j.ico + " " + j.nom).trim()), el("small", "", "Jauge « " + j.ancien + " »")), j.teinte))); return g; })(),
      el("p", "", "Plus la jauge est remplie, plus tout va vite : les montures gagnent plus, et la jauge se vide d'autant."),
      elEnclos(),
      el("h4", "", "Quel carburant pour quel palier ?"),
      (() => { const t = el("table", "fm-mini large"), h = document.createElement("tr"); ["Carburant", "Remplit jusqu'à", "Vitesse", "Dès le niveau"].forEach(x => h.append(el("th", "", x))); t.append(h); Elevage.PALIERS.forEach(p => { const r = document.createElement("tr"); r.append(el("td", "fm-mini-nom", p.nom), el("td", "", elNb(p.max)), el("td", "", "+" + p.par + " / 10 s"), el("td", "", String(p.niveau))); t.append(r); }); return t; })(),
      el("p", "", "Chaque carburant existe en cinq tailles, de Minuscule (2 000 points) à Gigantesque (10 000 points). Un Extrait ne dépasse jamais 80 000, mais un Élixir peut aussi remplir les premiers paliers."),
      fmAstuce("La jauge se vide à la même vitesse avec 1 ou 10 montures. Un enclos plein coûte donc dix fois moins cher par monture !"),
      fmRetenir("Deux jauges actives au maximum, et jamais Sérénité + et − ensemble.", "Une jauge qui ne sert à aucune monture ne se vide pas.", "Remplis toujours tes 10 places.")
    ],
    quiz: [{ q: "Ta jauge est à 60 000. Tu ajoutes 9 montures à la première. La jauge se vide…", r: ["Dix fois plus vite", "À la même vitesse", "Un peu plus vite"], bonne: 1, pourquoi: "Le nombre de montures ne change rien : profite des 10 places." },
      { q: "Pourquoi ne pas toujours rester au palier 4 ?", r: ["C'est interdit aux débutants", "Il faut recharger souvent, avec des carburants plus chers", "Les montures se fatiguent"], bonne: 1, pourquoi: "Le palier 4 se vide en 1 h 23 ; il n'y a plus de fatigue. Au passage, tu peux acheter des carburants au-dessus de ton niveau." }] },

  { id: "feconde", titre: "Rendre une monture féconde", sous: "Pas à pas, avec un vrai exemple",
    corps: () => [
      el("p", "fm-intro", "Objectif : 20 000 points d'endurance, de maturité et d'amour. Quand les trois jauges sont pleines, la monture passe de « fertile » à « féconde »."),
      elSimulateur(),
      el("h4", "", "La méthode la plus rapide"),
      elEtapes(["Regarde l'humeur de départ", "Elle est tirée au hasard à la capture. Regroupe dans un même enclos des montures de sérénité proche."], ["Ramène la sérénité vers zéro", "Sans perdre de temps : pendant ce trajet, active aussi l'endurance (si elle est négative) ou l'amour (si elle est positive)."], ["Monte deux jauges à la fois", "Sous zéro : endurance et maturité ensemble. Au-dessus : amour et maturité."], ["Passe de l'autre côté de zéro", "Un petit coup de Sérénité + ou −, puis monte la dernière jauge avec l'expérience en même temps."]),
      fmAttention("Ne laisse pas une jauge de sérénité active sans surveiller : au palier 1, la sérénité bouge de 3 600 points par heure, et quatre fois plus vite au palier 4. Tes montures finiraient à l'extrême."),
      fmRetenir("Trois jauges à 20 000 = féconde.", "Au palier 1, compte environ 11 à 12 heures d'enclos en tout.", "Quand il ne reste qu'une jauge à monter, active aussi l'expérience.")
    ],
    quiz: [{ q: "Ta monture est à −500 : quelles jauges activer en premier ?", r: ["Amour + maturité", "Endurance + maturité", "Endurance + amour"], bonne: 1, pourquoi: "Négative et proche de zéro : endurance et maturité montent ensemble." },
      { q: "Endurance et maturité sont pleines, sérénité à −500. Et maintenant ?", r: ["Sérénité + jusqu'à passer au-dessus de zéro, puis amour", "Amour tout de suite", "Sérénité −"], bonne: 0, pourquoi: "L'amour ne monte qu'avec une sérénité positive." }] },

  { id: "accoupler", titre: "Accoupler et viser haut", sous: "Génération cible et chances",
    corps: () => [
      el("p", "fm-intro", "Il faut un mâle et une femelle, féconds tous les deux, de la même famille, et rangés dans l'étable. Le bébé naît aussitôt."),
      fmBloc("fm-schema", elMonture("Amande ♂", 97020, "génération 1"), elFleche("+"), elMonture("Rousse ♀", 97010, "génération 1"), elFleche(), elMonture("Amande et Rousse", 97038, "génération 2")),
      fmAttention("Un couple = un seul bébé. Juste après, les deux parents deviennent stériles. C'est pour cela qu'il faut capturer sans cesse."),
      elEchelle(),
      el("h4", "", "La génération cible"),
      el("p", "", "C'est la plus haute génération que ce couple peut donner, en comptant les parents et les grands-parents. Le jeu l'affiche avant de valider, avec la chance de chaque bébé possible."),
      elArbre(),
      elChances(),
      el("p", "", "Si la génération cible compte plusieurs montures possibles, cette chance est partagée entre elles. Le reste va aux couleurs de la famille : les parents pèsent plus lourd que les grands-parents."),
      fmAstuce("Deux parents de niveau 167 et une Optimakina suffisent pour arriver à 100 %. Inutile de pousser jusqu'au niveau 200."),
      fmRetenir("30 % de base, + 0,15 % par niveau de chaque parent.", "Les parents deviennent stériles : un seul accouplement chacun.", "Le bouton « Génétique » du jeu montre tous les croisements.")
    ],
    quiz: [{ q: "Tes deux parents sont niveau 100, sans makina. Quelle chance d'avoir la génération cible ?", r: ["30 %", "60 %", "90 %"], bonne: 1, pourquoi: "30 + 0,15 × 200 = 60 %." },
      { q: "Que deviennent les parents après la naissance ?", r: ["Stériles", "Féconds à nouveau le lendemain", "Ils disparaissent"], bonne: 0, pourquoi: "Un seul accouplement chacun. Le chapitre 9 montre quoi en faire." }] },

  { id: "makinas", titre: "Makinas et capacités", sous: "Donner un coup de pouce au bébé",
    corps: () => [
      el("p", "fm-intro", "Une makina est un objet que tu ajoutes pendant l'accouplement. Une seule à la fois, et c'est facultatif."),
      fmBloc("el-familles", elTeinte(fmBloc("el-famille", elImage(93278, "grande"), el("h5", "", "Optimakina"), el("small", "", "+20 % de chance d'obtenir la génération cible")), "#e0a43f"), elTeinte(fmBloc("el-famille", elImage(93104, "grande"), el("h5", "", "Animakina"), el("small", "", "Tu choisis le sexe du bébé")), "#e05c8a"), elTeinte(fmBloc("el-famille", elImage(93251, "grande"), el("h5", "", "Kromakina"), el("small", "", "Le bébé devient caméléon : il prend tes couleurs")), "#2fb5a5")),
      el("p", "", "Il y en a une par famille et par palier de génération. Une makina sert pour sa génération et toutes celles d'avant : celle de génération 8 marche pour une cible 5, mais pas l'inverse."),
      el("h4", "", "Les capacités, tirées à la naissance"),
      (() => { const t = el("table", "fm-mini large"), h = document.createElement("tr"); ["Capacité", "Effet", "Chance"].forEach(x => h.append(el("th", "", x))); t.append(h); [["Amoureuse", "gagne l'amour deux fois plus vite", "8 %"], ["Endurante", "gagne l'endurance deux fois plus vite", "8 %"], ["Sage", "gagne l'expérience deux fois plus vite", "6 %"], ["Reproductrice", "donne un bébé de plus, même si c'est le mâle", "3 %"], ["Caméléone", "prend les couleurs de ton personnage", "Kromakina"]].forEach(l => { const r = document.createElement("tr"); l.forEach((x, i) => r.append(el("td", i ? "" : "fm-mini-nom", x))); t.append(r); }); return t; })(),
      el("p", "note", "Chances relevées par Dofus pour les Noobs. Une capacité ne s'hérite pas des parents."),
      fmDesaccord("Certains guides citent une capacité « Précoce » (maturité deux fois plus vite), d'autres ne la comptent plus. Même doute pour le bonus Almanax du 10 novembre : lis l'offrande du jour avant de prévoir tes naissances."),
      fmAstuce("Le 10 de chaque mois, l'Almanax aide les éleveurs : jauge doublée, capacité offerte ou recettes moins chères. Garde tes montures fécondes prêtes pour ce jour-là."),
      fmRetenir("Optimakina pour monter en génération.", "Animakina quand il te manque un mâle ou une femelle.", "Une seule Reproductrice suffit par couple : deux ne donnent pas plus de bébés.")
    ],
    quiz: [{ q: "Il te manque une femelle pour ton prochain croisement. Quelle makina ?", r: ["Optimakina", "Animakina", "Kromakina"], bonne: 1, pourquoi: "L'Animakina laisse choisir le sexe du bébé." },
      { q: "Ta génération cible est la 6. Quelle makina marche ?", r: ["Une de génération 4", "Une de génération 8", "Aucune des deux"], bonne: 1, pourquoi: "Il faut une makina de la même génération ou au-dessus." }] },

  { id: "steriles", titre: "Que faire des stériles ?", sous: "Cloner, extraire, vendre ou équiper",
    corps: () => [
      el("p", "fm-intro", "Après chaque naissance, il te reste deux montures stériles. Ne les jette pas : elles peuvent encore servir."),
      el("h4", "", "Cloner : deux stériles contre une fertile"),
      fmBloc("fm-schema", elMonture("Amande", 97020, "stérile"), elFleche("+"), elMonture("Rousse", 97010, "stérile"), elFleche(), fmBloc("el-ou", elMonture("Amande", 97020, "fertile"), el("em", "", "ou"), elMonture("Rousse", 97010, "fertile"))),
      el("p", "", "Il faut deux montures de même famille et de même génération. Les deux disparaissent et tu récupères l'une d'elles, au hasard. Elle garde son sexe, sa généalogie et sa sérénité, mais ses trois jauges repartent de zéro et elle perd sa capacité."),
      fmAstuce("Clone deux montures de la même couleur : comme ça, pas de mauvaise surprise."),
      el("h4", "", "Extraire : détruire pour des ressources"),
      fmBloc("el-familles", ...Object.values(EL_FAMILLES).map(f => elTeinte(fmBloc("el-famille lieu", elImage(f.img), el("h5", "", f.ressource + " de " + f.nom), el("small", "", "autant que sa génération")), f.teinte))),
      el("p", "", "Une génération 5 donne 5 ressources, utiles pour fabriquer des équipements. Une génération 1 ne peut pas être extraite."),
      el("h4", "", "Vendre ou équiper"),
      el("p", "", "Stérile ne veut pas dire inutile : la monture garde ses bonus et gagne toujours des niveaux en enclos. Beaucoup de joueurs cherchent une monture de haut niveau sans vouloir l'élever."),
      el("h4", "", "Les génétons, la récompense des bons croisements"),
      el("p", "", "Quand un bébé dépasse la génération de tous ses parents et grands-parents, tu gagnes des génétons. Échange-les auprès d'Eugène Éton en [-18,1], par exemple contre des parchemins de caractéristiques."),
      elExtraction(),
      fmRetenir("Clonage : même famille, même génération.", "Extraction : seulement ce dont tu n'as plus besoin, c'est définitif.", "Génétons : seulement si le bébé dépasse toute sa famille.")
    ],
    quiz: [{ q: "Quelles montures peux-tu cloner ensemble ?", r: ["Un Muldo et un Volkorne de génération 3", "Deux Muldos de génération 3", "Un Muldo de génération 3 et un de génération 5"], bonne: 1, pourquoi: "Même famille et même génération." },
      { q: "Combien de ressources donne une Dragodinde stérile de génération 6 ?", r: ["1", "3", "6"], bonne: 2, pourquoi: "Une ressource par génération (sauf la génération 1, qui ne donne rien)." }] },

  { id: "exemple", titre: "Ton premier objectif", sous: "Une Dragodinde Ébène, et les erreurs à éviter",
    corps: () => [
      el("p", "fm-intro", "On met tout bout à bout avec un premier but à ta portée : la Dragodinde Ébène, de génération 3."),
      fmBloc("el-plan-ebene",
        fmBloc("el-rangee", el("span", "fm-num", "1"), el("strong", "", "Capture ces 4 montures"), fmBloc("el-serie", elMonture("Amande", 97020), elMonture("Dorée", 97018), elMonture("Dorée", 97018), elMonture("Rousse", 97010))),
        fmBloc("el-rangee", el("span", "fm-num", "2"), el("strong", "", "Rends-les fécondes, puis accouple"), fmBloc("el-serie", elMonture("Amande et Dorée", 97033, "Amande + Dorée"), elMonture("Dorée et Rousse", 97046, "Dorée + Rousse"))),
        fmBloc("el-rangee", el("span", "fm-num", "3"), el("strong", "", "Élève les deux bébés et recommence"), fmBloc("el-serie", elMonture("Ébène", 97004, "génération 3")))),
      el("p", "", "Pense aux sexes : il faut un mâle et une femelle à chaque fois, y compris pour les deux bébés. Capture donc large, une dizaine de montures remplit justement un enclos."),
      elExemple(),
      el("p", "", "Un raté n'est pas perdu : clone les parents stériles et retente. Faire monter les montures en niveau pendant qu'elles sont en enclos change vraiment tes chances."),
      el("h4", "", "Les erreurs à éviter"),
      (() => { const g = el("div", "fm-erreurs"); [["Un enclos à moitié vide", "Tu paies le même carburant pour moins de montures."], ["Oublier une jauge de sérénité", "Tes montures partent à l'extrême et il faut tout ramener."], ["Accoupler sans regarder la cible", "Lis les chances affichées avant de valider : les parents ne serviront qu'une fois."], ["Extraire une fertile", "C'est définitif. Garde l'extraction pour les stériles."], ["Mélanger les sérénités dans un enclos", "Une même jauge ne conviendra qu'à la moitié de tes montures."], ["Suivre un vieux guide", "Avant mars 2026, presque tout était différent."]].forEach(([t, x]) => g.append(fmBloc("fm-erreur", el("strong", "", "✗ " + t), el("p", "", x)))); return g; })(),
      el("p", "note", "Tous les croisements sont dans l'onglet « Mon élevage », et dans le jeu avec le bouton « Génétique »."),
      el("p", "fm-intro", "Tu connais les bases : à toi le filet !")
    ],
    quiz: [{ q: "Pourquoi capturer plus de 4 montures pour ce projet ?", r: ["Pour avoir les bons sexes, remplir l'enclos et pouvoir retenter", "Parce que le jeu l'impose", "Pour gagner des kamas tout de suite"], bonne: 0, pourquoi: "Une naissance peut rater, et un enclos plein ne coûte pas plus cher." }] }
];

/* ── Page ── */
let elOnglet = "tuto";
function ouvrirElevage() { afficherElevage(); }
function afficherElevage() {
  const zone = document.getElementById("el-contenu");
  if (!zone) return;
  const tete = el("header", "fm-tete el-tete"), titre = el("div", "fm-titre"), logo = el("span", "fm-logo");
  logo.innerHTML = '<svg viewBox="' + ICONES.fer[0] + '">' + ICONES.fer[1] + "</svg>";
  titre.append(logo, fmBloc("", el("h2", "", "Élevage"), el("p", "", "Apprends l'élevage actuel pas à pas, calcule tes durées et tes chances, puis suis tes propres montures.")));
  const onglets = el("nav", "sous-onglets fm-onglets");
  [["tuto", "Tutoriel"], ["calcul", "Calculateurs"], ["moi", "Mon élevage"]].forEach(([k, t]) => { const b = el("button", elOnglet === k ? "actif" : "", t); b.type = "button"; b.addEventListener("click", () => { elOnglet = k; afficherElevage(); }); onglets.append(b); });
  tete.append(titre, onglets);
  if (elOnglet === "calcul") { zone.replaceChildren(tete, ...elCalculateurs()); return; }
  if (elOnglet === "moi") { zone.replaceChildren(tete, ...monElevage()); return; }
  zone.replaceChildren(tete, ...tutoAfficher({ chapitres: EL_CHAPITRES, etat: elEtat(), rafraichir: afficherElevage, page: "elevage", sources: EL_SOURCES,
    note: "Montures, générations, carburants et makinas : données du jeu via DofusDB. Règles de Dofus 3.5 à 3.8, recoupées le 23 décembre 2026 dans ces guides publics (reformulées, merci à leurs auteurs). Si le jeu change, fie-toi au jeu." }));
}
