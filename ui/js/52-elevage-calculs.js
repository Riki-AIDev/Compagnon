/* ═══ Élevage, onglet « Calculateurs » : minuteurs d'enclos avec rappel, programme d'une monture, durée d'une jauge, chances de naissance ═══
   Règles : elevage-moteur.js. Tout est saisi par le joueur, rien n'est lu dans le jeu.
   Minuteurs : etat.elevage.minuteurs = [{ enclos: 0-5, debut, fin (ms), titre, dit: rappel donné, plan: [{ j: [jauges], s: secondes }], n: étape en cours }], un par enclos.
   Rappel : elRappels(), appelé toutes les 30 s par 11-apparence-rappels.js (Compagnon doit rester ouvert ; sinon le rappel arrive au lancement suivant). */
const EC = { enclos: 0, palier: 0, m: { serenite: -1500, endurance: 0, maturite: 0, amour: 0 }, points: 20000, reserve: 80000, chances: { a: 1, b: 1, o: false, t: false } };
const elMinuteurs = () => elEtat().minuteurs || (elEtat().minuteurs = []);
const elNomJauges = l => l.map(j => EL_JAUGES[j].nom).join(" + ");
const elHeure = t => { const d = new Date(t), h = d.toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" }); return cleJour(d) === cleJour(new Date()) ? "à " + h : JOURS_SEMAINE[d.getDay()].toLowerCase() + " à " + h; };
/* durée exacte, sans l'arrondi en jours du tutoriel */
function elTemps(s) { const m = Math.max(0, Math.ceil(s / 60)), j = Math.floor(m / 1440), h = Math.floor(m % 1440 / 60), r = m % 60; return j ? j + " j " + h + " h" : h ? h + " h " + String(r).padStart(2, "0") : r + " min"; }

function elLancer(enclos, secondes, titre, plan, n) {
  const t = Date.now(), e = elEtat();
  e.minuteurs = elMinuteurs().filter(x => x.enclos !== enclos);
  e.minuteurs.push({ enclos, debut: t, fin: t + Math.round(secondes) * 1000, titre: String(titre).slice(0, 120), dit: false, plan: plan || [], n: n || 0 });
  e.minuteurs.sort((a, b) => a.enclos - b.enclos);
  sauver(); afficherElevage();
}
function elArreter(enclos) { elEtat().minuteurs = elMinuteurs().filter(x => x.enclos !== enclos); sauver(); afficherElevage(); }
/* lancement avec garde : un minuteur en cours dans cet enclos n'est pas remplacé sans prévenir */
function elLancerChoisi(secondes, titre, plan) {
  const deja = elMinuteurs().find(x => x.enclos === EC.enclos && x.fin > Date.now());
  if (deja && !confirm("Un minuteur tourne déjà dans l'enclos " + Elevage.ENCLOS[EC.enclos][0] + " (" + deja.titre + "). Le remplacer ?")) return;
  elLancer(EC.enclos, secondes, titre, plan, 0);
}
function elRappels() {
  if (!etatCharge) return;
  const finis = elMinuteurs().filter(x => !x.dit && x.fin <= Date.now());
  if (!finis.length) return;
  finis.forEach(x => {
    x.dit = true;
    const suite = x.plan[x.n + 1], retard = (Date.now() - x.fin) / 1000;
    notifier("Élevage : enclos " + Elevage.ENCLOS[x.enclos][0], x.titre + " : c'est fini" + (retard > 300 ? " depuis " + elTemps(retard) : "") + "."
      + (suite ? "\nEnsuite, active : " + elNomJauges(suite.j) + "." : x.plan.length ? "\nTa monture doit être féconde." : "\nPasse voir tes montures."));
  });
  sauver();
  if (elVisible()) afficherElevage();
}
const elVisible = () => elOnglet === "calcul" && document.getElementById("elevage").classList.contains("visible");

/* ── Petites briques ── */
function elNombre(nom, min, max, valeur, quand, pas) {
  const l = el("label", "ec-champ"), i = document.createElement("input");
  i.type = "number"; i.className = "fm-champ"; i.min = min; i.max = max; i.step = pas || 100; i.value = valeur;
  i.addEventListener("input", () => { const v = Number(i.value); if (i.value !== "" && Number.isFinite(v)) quand(Math.max(min, Math.min(max, Math.round(v)))); });
  i.addEventListener("change", () => { const v = Math.max(min, Math.min(max, Math.round(Number(i.value) || 0))); i.value = v; quand(v); });
  l.append(el("span", "fm-lab", nom), i); return l;
}
const elInfo = (nom, valeur, teinte) => elTeinte(fmBloc("el-info", el("span", "fm-lab", nom), el("strong", "", valeur)), teinte || "#4caf50");
function elChoixEnclos() {
  const l = el("label", "ec-champ"), s = document.createElement("select"); s.className = "fm-champ ec-enclos";
  Elevage.ENCLOS.forEach(([n], i) => s.add(new Option(n + (elMinuteurs().some(x => x.enclos === i && x.fin > Date.now()) ? " (occupé)" : ""), String(i))));
  s.value = String(EC.enclos);
  s.addEventListener("change", () => { EC.enclos = Number(s.value); document.querySelectorAll("#elevage .ec-enclos").forEach(x => { x.value = s.value; }); });
  l.append(el("span", "fm-lab", "Enclos"), s); return l;
}
function elCarte(titre, sous, teinte, ...x) { return elTeinte(fmBloc("carte ec-carte", el("h3", "", titre), el("p", "note", sous), ...x), teinte); }

/* ── Mes minuteurs ── */
let elTic = null;
function elCarteMinuteurs() {
  const l = elMinuteurs(), zone = el("div", "ec-minuteurs"), majs = [];
  l.forEach(x => {
    const c = elTeinte(el("div", "ec-minuteur"), "#4caf50"), reste = el("strong", "ec-reste"), quand = el("small", ""), jauge = el("div", "ec-jauge"), b = el("span", ""), boutons = el("div", "fm-reponses");
    jauge.append(b);
    const suite = x.plan[x.n + 1];
    const maj = () => { const r = (x.fin - Date.now()) / 1000, fini = r <= 0; c.classList.toggle("fini", fini);
      reste.textContent = fini ? "Terminé ✓" : r < 60 ? "moins d'une minute" : elTemps(r); quand.textContent = fini ? "depuis " + elTemps(-r) : "fini " + elHeure(x.fin);
      b.style.width = Math.max(0, Math.min(100, 100 * (Date.now() - x.debut) / Math.max(1, x.fin - x.debut))) + "%"; };
    if (suite) boutons.append(elBouton("Étape suivante : " + elNomJauges(suite.j) + " (" + elTemps(suite.s) + ")", () => elLancer(x.enclos, suite.s, elNomJauges(suite.j), x.plan, x.n + 1)));
    boutons.append(elBouton(x.fin <= Date.now() ? "Retirer" : "Arrêter", () => elArreter(x.enclos)));
    c.append(fmBloc("ec-min-tete", el("strong", "", "Enclos " + Elevage.ENCLOS[x.enclos][0]), el("small", "", x.titre + (x.plan.length > 1 ? " · étape " + (x.n + 1) + " / " + x.plan.length : ""))), reste, quand, jauge, boutons);
    maj(); majs.push(maj); zone.append(c);
  });
  if (!l.length) zone.append(el("p", "note", "Aucun minuteur. Prépare un programme ou une durée ci-dessous, puis clique sur « Lancer »."));
  clearInterval(elTic); elTic = l.length ? setInterval(() => { if (elVisible()) majs.forEach(f => f()); else { clearInterval(elTic); elTic = null; } }, 1000) : null;
  const c = elCarte("Mes minuteurs", "Un par enclos. Compagnon te prévient à la fin, même réduit, tant qu'il reste ouvert.", "#4caf50", zone);
  if (!etat.notifications.actif) c.append(el("p", "ec-alerte", "Les rappels sont coupés dans les Paramètres : le minuteur tournera, mais sans notification."));
  return c;
}

/* ── Programme d'une monture jusqu'à « féconde » ── */
function elCarteProgramme() {
  const res = el("div", "ec-resultat"), humeur = el("div", "ec-humeur");
  const maj = () => {
    const z = Elevage.zone(EC.m.serenite), p = Elevage.programme(EC.m, EC.palier);
    humeur.replaceChildren(elVisage(z), el("span", "", EL_HUMEURS[z].nom));
    if (!p.etapes.length) { res.replaceChildren(el("p", "fm-resultat-calc", "Cette monture est déjà féconde : elle peut s'accoupler.")); return; }
    const ol = el("ol", "ec-etapes");
    p.etapes.forEach((e, i) => { const li = el("li", ""), t = el("span", "ec-etape-jauges"); e.j.forEach(j => t.append(elPuceJauge(j)));
      li.append(el("span", "fm-num", String(i + 1)), t, el("small", "", "sérénité " + elNb(e.de) + (e.a === e.de ? "" : " → " + elNb(e.a))), el("strong", "", elTemps(e.s))); ol.append(li); });
    const carbu = Object.entries(p.carburant).filter(([, v]) => v).map(([j, v]) => EL_JAUGES[j].nom + " " + elNb(v)).join(" · ");
    const lancer = elBouton("Lancer l'étape 1", () => elLancerChoisi(p.etapes[0].s, elNomJauges(p.etapes[0].j), p.etapes.map(e => ({ j: e.j, s: e.s }))), "bouton");
    res.replaceChildren(fmBloc("el-infos", elInfo("Féconde dans", elTemps(p.secondes), "#e0583f"), elInfo("Changements à faire", String(p.etapes.length - 1), "#e0583f"), elInfo("Carburant en tout", elNb(p.total) + " points", "#e0583f")),
      ol, el("p", "el-detail", "Carburant par jauge : " + carbu + ". C'est le même total pour 1 ou 10 montures semblables. L'expérience est facultative : elle profite seulement de la place libre."), fmBloc("fm-ligne", elChoixEnclos(), lancer));
  };
  const champ = (n, k, min, max) => elNombre(n, min, max, EC.m[k], v => { EC.m[k] = v; maj(); });
  const c = elCarte("Rendre une monture féconde", "Recopie ses jauges : tu obtiens l'ordre des jauges à activer et le temps de chaque étape.", "#e0583f",
    fmBloc("ec-champs", champ("Sérénité", "serenite", -5000, 5000), champ("Endurance", "endurance", 0, 20000), champ("Maturité", "maturite", 0, 20000), champ("Amour", "amour", 0, 20000)), humeur,
    fmBloc("fm-ligne", el("span", "fm-lab", "Palier des jauges"), elChoix(Elevage.PALIERS.map((p, i) => [i, p.nom + " (+" + p.par + ")"]), EC.palier, v => { EC.palier = v; maj(); })), res,
    el("p", "note", "Le calcul suppose que tu gardes les jauges dans ce palier et que la monture n'a pas de capacité. Pour un groupe, entre la monture la moins avancée, avec des sérénités proches."));
  maj(); return c;
}

/* ── Durée d'une jauge, paliers traversés compris ── */
function elCarteJauge() {
  const res = el("div", "ec-resultat"), champs = el("div", "ec-champs");
  const maj = () => {
    const d = Elevage.pourPoints(EC.points, EC.reserve), i = [];
    i.push(elInfo(d.atteint ? "Points gagnés dans" : "Jauge vide dans", elTemps(d.secondes), "#3f8fe0"), elInfo("Il restera dans la jauge", elNb(d.reste), "#3f8fe0"));
    if (!d.atteint) i.push(elInfo("Il manquera", elNb(EC.points - d.gagne) + " points", "#e0583f"));
    const l = elBouton("Lancer le minuteur", () => elLancerChoisi(d.secondes, d.atteint ? elNb(d.gagne) + " points à gagner" : "Jauge à recharger"), "bouton"); l.disabled = !d.secondes;
    res.replaceChildren(fmBloc("el-infos", ...i), fmBloc("fm-ligne", elChoixEnclos(), l));
  };
  const poser = () => champs.replaceChildren(elNombre("Points à gagner par monture", 0, 900000, EC.points, v => { EC.points = v; maj(); }), elNombre("Jauge de l'enclos remplie à", 0, 200000, EC.reserve, v => { EC.reserve = v; maj(); }));
  const vite = fmBloc("fm-reponses", ...[["Une jauge entière", 20000], ["Niveau 1 à 100", Elevage.XP[100]], ["Niveau 1 à 200", Elevage.XP[200]]].map(([t, v]) => elBouton(t, () => { EC.points = v; poser(); maj(); })));
  poser(); maj();
  return elCarte("Combien de temps pour une jauge ?", "La jauge ralentit en passant sous 180 000, 140 000 puis 80 000 : c'est compté.", "#3f8fe0", champs, vite, res);
}

/* ── Chances de naissance ── */
function elCarteChances() {
  const x = EC.chances, roue = el("div", "el-roue"), res = el("div", "ec-resultat");
  const maj = () => {
    const c = Elevage.chance(x.a, x.b, x.o, x.t), p = c / 100, pc = v => (v > 99.9 && v < 100 ? "> 99,9" : v.toLocaleString("fr-FR", { maximumFractionDigits: 1 })) + " %";
    roue.style.setProperty("--p", c); roue.replaceChildren(el("strong", "", c.toLocaleString("fr-FR") + " %"), el("small", "", "génération cible"));
    const n = Elevage.niveauPour(100, x.o, x.t), t = el("table", "fm-table ec-essais"), h = el("tr", ""), l = el("tr", "");
    h.append(el("th", "", "Couples")); l.append(el("th", "", "Au moins un réussi"));
    [1, 2, 3, 5, 10].forEach(k => { h.append(el("td", "", String(k))); l.append(el("td", "", pc(100 * Elevage.auMoinsUn(p, k)))); });
    t.append(h, l);
    res.replaceChildren(el("p", "fm-resultat-calc", ""), t, el("p", "el-detail", n <= 200 ? "100 % dès deux parents de niveau " + n + "." : "Même avec deux parents de niveau 200, tu plafonnes à " + pc(Elevage.chance(200, 200, x.o, x.t)) + ". " + (x.o ? "" : "Une Optimakina permet d'atteindre 100 %.")));
    res.firstChild.append("Il faut en moyenne ", el("strong", "", (1 / p).toLocaleString("fr-FR", { maximumFractionDigits: 1 })), " couple" + (1 / p >= 2 ? "s" : "") + " pour une réussite.");
  };
  const niveau = (t, k) => { const v = el("strong", "el-val", String(x[k])), l = elCurseur(t, 1, 200, 1, x[k], n => { x[k] = n; v.textContent = String(n); maj(); }); l.append(v); return l; };
  const coche = (t, k) => { const l = el("label", "fm-radio"), i = document.createElement("input"); i.type = "checkbox"; i.checked = x[k]; i.addEventListener("change", () => { x[k] = i.checked; maj(); }); l.append(i, t); return l; };
  const c = elCarte("Chances de naissance", "La chance d'obtenir la génération cible, et le nombre de couples à prévoir.", "#2fb8a6",
    fmBloc("el-chances", roue, fmBloc("el-chances-reglages", niveau("Niveau du mâle", "a"), niveau("Niveau de la femelle", "b"), coche("Avec une Optimakina", "o"), coche("Jour d'Almanax « génération cible »", "t"))), res,
    el("p", "note", "Si plusieurs montures sont possibles dans la génération cible, cette chance est partagée entre elles : le jeu affiche le détail avant de valider."));
  maj(); return c;
}
const elCalculateurs = () => [elCarteMinuteurs(), fmBloc("ec-grille", elCarteProgramme(), fmBloc("ec-colonne", elCarteJauge(), elCarteChances()))];
