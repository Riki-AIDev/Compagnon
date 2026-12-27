/* ═══ Élevage, onglet « Calculateurs » : minuteurs d'enclos avec rappel, programme d'une monture, durée d'une jauge, chances de naissance ═══
   Règles : elevage-moteur.js. Tout est saisi par le joueur, rien n'est lu dans le jeu.
   Minuteurs : etat.elevage.minuteurs = [{ enclos: 0-5, debut, fin (ms), titre, dit: rappel donné, av: alerte en avance donnée, rappel: « plus tard » (ms),
     plan: [{ j: [jauges], s: secondes, a: sérénité à la fin, h: a est celle de la monture la plus haute du lot }], n: étape en cours, et l'état de départ (61-elevage-absence.js) }], un par enclos.
   Rappel : elRappels(), toutes les 2 s, avec sonnerie (etat.elevage.son, 55-sonneries.js) et boutons dans la notification (Compagnon doit rester ouvert ; sinon le rappel arrive au lancement suivant). */
const EC = { vue: "lot", sonOuvert: false, noms: false, cibles: false, enclos: 0, palier: 0, m: { serenite: -1500, endurance: 0, maturite: 0, amour: 0 }, points: 20000, reserve: 80000, plein: 0, quelle: "endurance", chances: { a: 1, b: 1, o: false, t: false } };
const elMinuteurs = () => elEtat().minuteurs || (elEtat().minuteurs = []);
/* nom donné par le joueur, sinon celui du jeu */
const elNomEnclos = i => (elEtat().noms || {})[i] || Elevage.ENCLOS[i][0];
function elRenommer(i, nom) { const n = { ...elEtat().noms }, t = String(nom || "").trim().slice(0, 20); if (t && t !== Elevage.ENCLOS[i][0]) n[i] = t; else delete n[i]; elEtat().noms = n; sauver(); afficherElevage(); }
const elNomJauges = l => l.map(j => EL_JAUGES[j].nom).join(" et ");
const elHeure = t => { const d = new Date(t), h = d.toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" }); return cleJour(d) === cleJour(new Date()) ? "à " + h : JOURS_SEMAINE[d.getDay()].toLowerCase() + " à " + h; };
/* durée exacte, sans l'arrondi en jours du tutoriel */
function elTemps(s) { const m = Math.max(0, Math.ceil(s / 60)), j = Math.floor(m / 1440), h = Math.floor(m % 1440 / 60), r = m % 60; return j ? j + " j " + h + " h" : h ? h + " h " + String(r).padStart(2, "0") : r + " min"; }

function elLancer(enclos, secondes, titre, plan, n, d) {
  const t = Date.now(), e = elEtat(); elTaire(enclos);
  e.minuteurs = elMinuteurs().filter(x => x.enclos !== enclos);
  e.minuteurs.push({ enclos, debut: t, fin: t + Math.round(secondes) * 1000, titre: String(titre).slice(0, 120), dit: false, plan: plan || [], n: n || 0, t0: t, m: null, r: null, p: 0, xp: false, j: [], vide: false, ...d });
  e.minuteurs.sort((a, b) => a.enclos - b.enclos);
  sauver(); afficherElevage();
}
function elArreter(enclos) { elTaire(enclos); elEtat().minuteurs = elMinuteurs().filter(x => x.enclos !== enclos); sauver(); afficherElevage(); }
/* lancement avec garde : un minuteur en cours dans cet enclos n'est pas remplacé sans prévenir */
function elLancerChoisi(secondes, titre, plan, d) {
  const deja = elMinuteurs().find(x => x.enclos === EC.enclos && x.fin > Date.now());
  if (deja && !confirm("Un minuteur tourne déjà dans l'enclos " + elNomEnclos(EC.enclos) + " (" + deja.titre + "). Le remplacer ?")) return;
  elLancer(EC.enclos, secondes, titre, plan, 0, d);
}
/* ── Sonnerie : etat.elevage.son = { actif, type, volume, repete, avance (minutes) } ── */
const elSon = () => elEtat().son || (elEtat().son = { actif: true, type: "clochette", volume: 60, repete: true, avance: 2 });
const elLot = () => elEtat().lot || (elEtat().lot = { basse: -5000, haute: 5000, methode: "rapide", fond: -5000, bas: -500, haut: 500, palier: 0 });
const EL_REPETE = 20, EL_REPETE_MAX = 300;          // en secondes : une sonnerie toutes les 20 s, 5 minutes au plus
const elSonne = new Map();                          // enclos → { jusqu, prochaine } : sonneries en attente d'une réponse
function elSonner(enclos, repete) {
  const s = elSon(); if (!s.actif) return;
  jouerSonnerie(s.type, s.volume);
  if (repete && s.repete) elSonne.set(enclos, { jusqu: Date.now() + EL_REPETE_MAX * 1000, prochaine: Date.now() + EL_REPETE * 1000 });
}
/* une réponse a été donnée : plus de sonnerie ni de notification pour cet enclos */
function elTaire(enclos) { if (elSonne.delete(enclos)) couperSonnerie(); retirerNotif("elevage" + enclos); }
function elRepeter() {
  const t = Date.now();
  let sonne = false;
  elSonne.forEach((x, enclos) => { if (t >= x.jusqu || !elSon().actif) elSonne.delete(enclos); else if (t >= x.prochaine) { x.prochaine = t + EL_REPETE * 1000; sonne = true; } });
  if (sonne) jouerSonnerie(elSon().type, elSon().volume);
}
/* ce qu'il faut faire dans le jeu entre deux étapes */
function elConsigne(x) {
  const ici = x.plan[x.n], suite = elPlan(x)[x.n + 1];
  if (!suite && x.plan.length && x.plan[x.n].j.includes("xp")) return "La monture doit être féconde. L'expérience, elle, continue tant que sa jauge n'est pas vide.";
  if (!suite) return x.plan.length ? "Coupe les jauges : la monture doit être féconde." : "Passe voir tes montures.";
  const coupe = ici.j.filter(j => !suite.j.includes(j));
  return (coupe.length ? "Coupe : " + elNomJauges(coupe) + ".\n" : "") + "Ensuite, active : " + elNomJauges(suite.j) + ".";
}
const elSereniteVisee = x => { const i = x.plan[x.n]; return i && Number.isFinite(i.a) && i.j.some(j => j === "plus" || j === "moins") ? "Sérénité visée" + (i.h ? " (la plus haute du lot)" : "") + " : " + (i.a > 0 ? "+" : "") + elNb(i.a) + ".\n" : ""; };
/* action = « elevage-<suite|tard|vu>:<enclos>:<fin du minuteur> » ; un minuteur remplacé entre-temps n'est pas touché */
function elActionNotif(action) {
  const [, quoi, enclos, fin] = /^elevage-(suite|tard|vu|plein):([0-5]):(\d+)$/.exec(action) || [];
  const x = quoi && elMinuteurs().find(m => m.enclos === Number(enclos) && m.fin === Number(fin));
  if (!x) return;
  if (quoi === "suite") return elSuivante(x);
  if (quoi === "plein") return elRemplir(x);
  elTaire(x.enclos);
  if (quoi === "tard") { x.dit = false; x.rappel = Date.now() + 5 * 60000; sauver(); if (elVisible()) afficherElevage(); }
}
function elSuivante(x) { if (x.fin <= Date.now()) elPasser(x); }
function elRappels() {
  if (!etatCharge) return;
  elRepeter();
  elReprise(Date.now()); elAlerteVide(Date.now());
  const t = Date.now(), avance = elSon().avance * 60000, nom = x => "Élevage : enclos " + elNomEnclos(x.enclos), cle = (x, a) => "elevage-" + a + ":" + x.enclos + ":" + x.fin;
  /* pas d'alerte en avance pour une étape trop courte */
  const bientot = avance ? elMinuteurs().filter(x => !x.av && !x.dit && x.fin > t && x.fin - t <= avance && x.fin - x.debut > 2 * avance) : [];
  const finis = elMinuteurs().filter(x => !x.dit && Math.max(x.fin, x.rappel || 0) <= t);
  if (!finis.length && !bientot.length) return;
  bientot.forEach(x => {
    x.av = true;
    notifierBoutons({ cle: "elevage" + x.enclos, titre: nom(x), texte: "Encore " + elTemps((x.fin - t) / 1000) + " : prépare-toi.\n" + elSereniteVisee(x) + elConsigne(x), duree: 20, clic: cle(x, "vu"), boutons: [] });
    elSonner(x.enclos, false);
  });
  finis.forEach(x => {
    x.dit = x.vide = true;
    const suite = elPlan(x)[x.n + 1], bilan = elBilan(x, t), retard = (t - x.fin) / 1000;
    notifierBoutons({ cle: "elevage" + x.enclos, titre: nom(x), texte: x.titre + " : c'est fini" + (retard > 60 ? " depuis " + elTemps(retard) : "") + ".\n" + (retard > 60 && bilan.length ? bilan.join("\n") + "\n" : elSereniteVisee(x)) + elConsigne(x),
      duree: EL_REPETE_MAX, clic: cle(x, "vu"), boutons: [...(suite ? [[cle(x, "suite"), "C'est fait, étape suivante"]] : []), [cle(x, "tard"), "Rappelle-moi dans 5 min"]] });
    elSonner(x.enclos, true);
  });
  sauver();
  if (elVisible()) afficherElevage();
}
setInterval(elRappels, 2000);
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
  Elevage.ENCLOS.forEach((_, i) => s.add(new Option(elNomEnclos(i) + (elMinuteurs().some(x => x.enclos === i && x.fin > Date.now()) ? " (occupé)" : ""), String(i))));
  s.value = String(EC.enclos);
  s.addEventListener("change", () => { EC.enclos = Number(s.value); document.querySelectorAll("#elevage .ec-enclos").forEach(x => { x.value = s.value; }); });
  l.append(el("span", "fm-lab", "Enclos"), s); return l;
}
function elCarte(titre, sous, teinte, ...x) { return elTeinte(fmBloc("carte ec-carte", el("h3", "", titre), el("p", "note", sous), ...x), teinte); }

/* noms des six enclos ; vide = nom du jeu */
function elNomsEnclos() {
  const d = document.createElement("details"), sm = document.createElement("summary"), g = el("div", "ec-noms"); sm.textContent = "✎ Renommer mes enclos"; d.className = "ec-noms-bloc"; d.open = EC.noms; d.addEventListener("toggle", () => { EC.noms = d.open; });
  Elevage.ENCLOS.forEach(([n], i) => { const l = el("label", "ec-champ"), c = document.createElement("input"); c.type = "text"; c.className = "fm-champ"; c.maxLength = 20; c.placeholder = n; c.value = (elEtat().noms || {})[i] || ""; c.addEventListener("change", () => elRenommer(i, c.value)); l.append(el("span", "fm-lab", n), c); g.append(l); });
  d.append(sm, g); return d;
}

/* ── Mes minuteurs ── */
let elTic = null;
function elCarteMinuteurs() {
  const l = elMinuteurs(), zone = el("div", "ec-minuteurs"), majs = [];
  l.forEach(x => {
    const c = elTeinte(el("div", "ec-minuteur"), "#4caf50"), reste = el("strong", "ec-reste"), quand = el("small", ""), jauge = el("div", "ec-jauge"), b = el("span", ""), boutons = el("div", "fm-reponses");
    jauge.append(b);
    const plan = elPlan(x), suite = plan[x.n + 1], bloc = x.m ? elBlocEtat(x) : null;
    const maj = () => { if (bloc) bloc.maj(); const r = (x.fin - Date.now()) / 1000, fini = r <= 0; c.classList.toggle("fini", fini);
      reste.textContent = fini ? "Terminé ✓" : r < 60 ? "moins d'une minute" : elTemps(r); quand.textContent = fini ? "depuis " + elTemps(-r) : "fini " + elHeure(x.fin); if (fini && x.rappel > Date.now()) quand.textContent += " · nouveau rappel " + elHeure(x.rappel);
      b.style.width = Math.max(0, Math.min(100, 100 * (Date.now() - x.debut) / Math.max(1, x.fin - x.debut))) + "%"; };
    if (suite) boutons.append(elBouton("Étape suivante : " + elNomJauges(suite.j) + " (" + elTemps(suite.s) + ")", () => elPasser(x)));
    if (x.m && elVides(x, Date.now()).length) boutons.append(elBouton("J'ai rempli la jauge vide", () => elRemplir(x)));
    if (elPlaceLibre(x)) boutons.append(elBouton(x.xp ? "− Expérience" : "+ Expérience active aussi", () => elAjouterXp(x)));
    if (elSonne.has(x.enclos)) boutons.append(elBouton("🔕 Couper la sonnerie", () => { elTaire(x.enclos); afficherElevage(); }));
    boutons.append(elBouton(x.fin <= Date.now() ? "Retirer" : "Arrêter", () => elArreter(x.enclos)));
    c.append(fmBloc("ec-min-tete", el("strong", "", "Enclos " + elNomEnclos(x.enclos)), el("small", "", x.titre + (plan.length > 1 ? " · étape " + (x.n + 1) + " / " + plan.length : ""))), reste, quand, jauge, ...(bloc ? [bloc.noeud] : []), boutons);
    maj(); majs.push(maj); zone.append(c);
  });
  if (!l.length) zone.append(el("p", "note", "Aucun minuteur en cours. Choisis un calcul ci-dessous, puis lance-le."));
  clearInterval(elTic); elTic = l.length ? setInterval(() => { if (elVisible()) majs.forEach(f => f()); else { clearInterval(elTic); elTic = null; } }, 1000) : null;
  const c = elCarte("Mes minuteurs", "Un par enclos. Compagnon te prévient à la fin, même réduit, tant qu'il reste ouvert.", "#4caf50", zone, elReglageSon(), elNomsEnclos());
  if (!etat.notifications.actif) c.append(el("p", "ec-alerte", "Les rappels sont coupés dans les Paramètres : le minuteur tournera et sonnera, mais sans notification."));
  return c;
}

/* liste numérotée des étapes d'un programme, avec le bouton de lancement */
function elListeEtapes(p) {
  const ol = el("ol", "ec-etapes");
  p.etapes.forEach((e, i) => { const li = el("li", ""), t = el("span", "ec-etape-jauges"); e.j.forEach(j => t.append(elPuceJauge(j)));
    li.append(el("span", "fm-num", String(i + 1)), t, el("small", "", "sérénité " + elNb(e.de) + (e.a === e.de ? "" : " → " + elNb(e.a))), el("strong", "", elTemps(e.s))); ol.append(li); });
  return ol;
}
const elLancerProgramme = (p, haute, d) => elLancerChoisi(p.etapes[0].s, elNomJauges(p.etapes[0].j), p.etapes.map(e => ({ j: e.j, s: e.s, a: e.a, h: !!haute })), d);
/* niveau des jauges au lancement, dans le palier du carburant choisi */
const elChampPlein = p => elNombre("Jauges remplies à", Elevage.PALIERS[p].min + 1000, Elevage.PALIERS[p].max, elPlein(p), v => { EC.plein = v; }, 1000);
/* carte en deux colonnes : ce qu'on règle, ce qu'on obtient */
const elDuo = (reglages, res) => fmBloc("ec-duo", fmBloc("ec-reglages", ...reglages), res);
const elPaliers = (palier, quand) => fmBloc("ec-palier", el("span", "fm-lab", "Carburant"), elChoix(Elevage.PALIERS.map((p, i) => [i, p.nom + " +" + p.par]), palier, quand));
const elCarburant = p => Object.entries(p.carburant).filter(([, v]) => v).map(([j, v]) => EL_JAUGES[j].nom + " " + elNb(v)).join(" · ");
function elCoche(texte, oui, quand) { const l = el("label", "fm-radio"), i = document.createElement("input"); i.type = "checkbox"; i.checked = oui; i.addEventListener("change", () => quand(i.checked)); l.append(i, texte); return l; }

/* ── Programme d'un lot de montures neuves ── */
function elCarteLot() {
  const l = elLot(), res = el("div", "ec-resultat"), cibles = el("details", "ec-details"), champs = el("div", "ec-champs"), methode = el("p", "note", "");
  const maj = () => {
    const p = Elevage.programmeLot(l, l.palier), t = "#8a63d2", basse = Math.min(l.basse, l.haute), haute = Math.max(l.basse, l.haute), groupe = !p.egalise && l.methode !== "pas" && basse !== haute;
    methode.textContent = l.methode === "pas" ? "Tout descendre, remonter en endurance, remplir endurance et maturité, passer au-dessus de zéro, puis l'amour."
      : "L'endurance ou l'amour monte toujours, même pendant les trajets ; la maturité remplit les places libres.";
    champs.replaceChildren(...(l.methode === "pas" ? [champ("Descendre à", "fond", -5000, -2000)] : []), champ("Côté négatif", "bas", -2000, -100), champ("Côté positif", "haut", 100, 2000));
    res.replaceChildren(fmBloc("el-infos", elInfo("Prêtes dans", elTemps(p.secondes), t), elInfo("Changements", String(p.etapes.length - 1), t), elInfo("Carburant", elNb(p.total), t)), elListeEtapes(p));
    /* un lot à cheval sur zéro perd le temps du trajet : deux enclos séparés vont plus vite */
    const cheval = Math.min(Math.max(haute, 0), Math.max(-basse, 0));
    if (l.methode !== "pas" && cheval >= 1000) {
      const e = Math.max(...[[basse, -1], [1, haute]].map(([a, b]) => Elevage.programmeLot({ ...l, basse: a, haute: b }, l.palier).secondes));
      if (e < p.secondes) res.append(el("p", "ec-conseil", "💡 Sépare les négatives et les positives dans deux enclos : chacun sera prêt en " + elTemps(e) + " au plus, au lieu de " + elTemps(p.secondes) + "."));
    }
    if (l.methode === "pas" && l.fond > -5000 && basse !== haute) res.append(el("p", "ec-alerte", "Seul −5 000 remet toutes les montures au même point."));
    if (!p.reussi) res.append(el("p", "ec-alerte", "Avec ces valeurs, une partie du lot ne sera pas féconde : descends plus bas."));
    if (groupe) res.append(el("p", "note", "Sérénités indiquées : celles de la monture la plus haute du lot."));
    res.append(el("p", "el-detail", "Carburant par jauge : " + elCarburant(p) + "."), fmBloc("fm-ligne ec-lancer", elChoixEnclos(), elChampPlein(l.palier), elBouton("Lancer le lot", () => elLancerProgramme(p, groupe, elDepartLot(l, elPlein(l.palier))), "bouton")));
  };
  const change = (k, v) => { l[k] = v; sauver(); maj(); };
  /* les champs des cibles gardent la frappe en cours : ils ne sont recréés que si la méthode change */
  const champ = (n, k, a, b) => champ[k] || (champ[k] = elNombre(n, a, b, l[k], v => change(k, v)));
  cibles.open = EC.cibles; cibles.addEventListener("toggle", () => { EC.cibles = cibles.open; });
  cibles.append(el("summary", "", "Régler les sérénités visées"), champs);
  maj();
  return elCarte("Un lot de montures", "Pour des montures aux trois jauges vides. Lis leur sérénité dans l'enclos : il suffit de la plus basse et de la plus haute.", "#8a63d2", elDuo([
    fmBloc("ec-champs", champ("Sérénité la plus basse", "basse", -5000, 5000), champ("Sérénité la plus haute", "haute", -5000, 5000)),
    elPaliers(l.palier, v => change("palier", v)),
    fmBloc("ec-palier", el("span", "fm-lab", "Méthode"), elChoix([["rapide", "La plus rapide"], ["pas", "Une jauge après l'autre"]], l.methode, v => change("methode", v)), methode), cibles,
    el("p", "note", "Change les jauges dans le jeu, puis clique sur « étape suivante » : le temps part de ce clic.")], res));
}

/* ── Réglage de la sonnerie, replié sous les minuteurs ── */
function elReglageSon() {
  const s = elSon(), d = el("details", "ec-details ec-son"), resume = el("summary", "");
  const dire = () => { resume.textContent = "🔔 Sonnerie : " + (s.actif ? (SONNERIES[s.type] || SONNERIES.clochette).nom + " à " + s.volume + " %" + (s.avance ? ", alerte " + s.avance + " min avant" : "") : "coupée"); };
  const change = (k, v) => { s[k] = v; sauver(); dire(); }, essai = () => jouerSonnerie(s.type, s.volume);
  const liste = (nom, options, valeur, quand) => { const l = el("label", "ec-champ"), c = document.createElement("select"); c.className = "fm-champ"; options.forEach(([v, t]) => c.add(new Option(t, String(v)))); c.value = String(valeur); c.addEventListener("change", () => quand(c.value)); l.append(el("span", "fm-lab", nom), c); return l; };
  const v = el("strong", "el-val", s.volume + " %"), volume = elCurseur("Volume", 0, 100, 5, s.volume, n => { change("volume", n); v.textContent = n + " %"; }); volume.append(v);
  volume.querySelector("input").addEventListener("change", essai);
  d.open = EC.sonOuvert; d.addEventListener("toggle", () => { EC.sonOuvert = d.open; });
  d.append(resume, fmBloc("ec-son-corps",
    fmBloc("ec-champs", liste("Son", Object.entries(SONNERIES).map(([k, x]) => [k, x.nom]), SONNERIES[s.type] ? s.type : "clochette", x => { change("type", x); essai(); }),
      liste("Alerte en avance", [[0, "Aucune"], [1, "1 minute"], [2, "2 minutes"], [5, "5 minutes"], [10, "10 minutes"]], s.avance, x => change("avance", Number(x)))), volume,
    elCoche("Jouer un son", s.actif, x => { change("actif", x); if (!x) { elSonne.clear(); couperSonnerie(); } }),
    elCoche("Répéter jusqu'à ma réponse (toutes les 20 s, 5 min au plus)", s.repete, x => { change("repete", x); if (!x) elSonne.clear(); }),
    fmBloc("fm-reponses", elBouton("▶ Écouter", essai))));
  dire(); return d;
}

/* ── Programme d'une monture jusqu'à « féconde » ── */
function elCarteProgramme() {
  const res = el("div", "ec-resultat"), humeur = el("div", "ec-humeur");
  const maj = () => {
    const z = Elevage.zone(EC.m.serenite), p = Elevage.programme(EC.m, EC.palier);
    humeur.replaceChildren(elVisage(z), el("span", "", EL_HUMEURS[z].nom));
    if (!p.etapes.length) { res.replaceChildren(el("p", "fm-resultat-calc", "Cette monture est déjà féconde : elle peut s'accoupler.")); return; }
    const lancer = elBouton("Lancer l'étape 1", () => elLancerProgramme(p, false, elDepart([EC.m], EC.palier, elPlein(EC.palier))), "bouton");
    res.replaceChildren(fmBloc("el-infos", elInfo("Féconde dans", elTemps(p.secondes), "#e0583f"), elInfo("Changements à faire", String(p.etapes.length - 1), "#e0583f"), elInfo("Carburant en tout", elNb(p.total) + " points", "#e0583f")),
      elListeEtapes(p), el("p", "el-detail", "Carburant par jauge : " + elCarburant(p) + ". L'expérience est facultative : elle profite seulement de la place libre."), fmBloc("fm-ligne ec-lancer", elChoixEnclos(), elChampPlein(EC.palier), lancer));
  };
  const champ = (n, k, min, max) => elNombre(n, min, max, EC.m[k], v => { EC.m[k] = v; maj(); });
  const c = elCarte("Une monture déjà commencée", "Recopie ses jauges : tu obtiens l'ordre des jauges à activer et le temps de chaque étape.", "#e0583f", elDuo([
    fmBloc("ec-champs", champ("Sérénité", "serenite", -5000, 5000), champ("Endurance", "endurance", 0, 20000), champ("Maturité", "maturite", 0, 20000), champ("Amour", "amour", 0, 20000)), humeur,
    elPaliers(EC.palier, v => { EC.palier = v; maj(); }),
    el("p", "note", "Le calcul suppose que les jauges restent dans ce palier et que la monture n'a pas de capacité.")], res));
  maj(); return c;
}

/* monture type pour suivre une seule jauge : il lui manque les points demandés */
function elDepartJauge() {
  const j = EC.quelle, n = EC.points, m = { serenite: { endurance: -1, amour: 1, plus: Math.max(-5000, 5000 - n), moins: Math.min(5000, n - 5000) }[j] || 0, endurance: 0, maturite: 0, amour: 0 };
  if (j in m && j !== "serenite") m[j] = Math.max(0, Elevage.JAUGE - n);
  return { ...elDepart([m], Math.max(0, Elevage.palierDe(EC.reserve)), EC.reserve), j: [j] };
}
/* ── Durée d'une jauge, paliers traversés compris ── */
function elCarteJauge() {
  const res = el("div", "ec-resultat"), champs = el("div", "ec-champs");
  const maj = () => {
    const d = Elevage.pourPoints(EC.points, EC.reserve), i = [];
    i.push(elInfo(d.atteint ? "Points gagnés dans" : "Jauge vide dans", elTemps(d.secondes), "#3f8fe0"), elInfo("Il restera dans la jauge", elNb(d.reste), "#3f8fe0"));
    if (!d.atteint) i.push(elInfo("Il manquera", elNb(EC.points - d.gagne) + " points", "#e0583f"));
    const l = elBouton("Lancer le minuteur", () => elLancerChoisi(d.secondes, d.atteint ? elNb(d.gagne) + " points à gagner" : "Jauge à recharger", [], elDepartJauge()), "bouton"); l.disabled = !d.secondes;
    res.replaceChildren(fmBloc("el-infos", ...i), fmBloc("fm-ligne", elChoixEnclos(), l));
  };
  const quelle = el("label", "ec-champ"), sq = document.createElement("select"); sq.className = "fm-champ"; Object.entries(EL_JAUGES).forEach(([k, x]) => sq.add(new Option(x.nom, k))); sq.value = EC.quelle; sq.addEventListener("change", () => { EC.quelle = sq.value; maj(); }); quelle.append(el("span", "fm-lab", "Jauge"), sq);
  const poser = () => champs.replaceChildren(quelle, elNombre("Points à gagner par monture", 0, 900000, EC.points, v => { EC.points = v; maj(); }), elNombre("Jauge de l'enclos remplie à", 0, 200000, EC.reserve, v => { EC.reserve = v; maj(); }));
  const vite = fmBloc("fm-reponses", ...[["Une jauge entière", 20000], ["Niveau 1 à 100", Elevage.XP[100]], ["Niveau 1 à 200", Elevage.XP[200]]].map(([t, v]) => elBouton(t, () => { EC.points = v; poser(); maj(); })));
  poser(); maj();
  return elCarte("Combien de temps pour une jauge ?", "La jauge ralentit en passant sous 180 000, 140 000 puis 80 000 : c'est compté.", "#3f8fe0", elDuo([champs, vite], res));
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
/* un calcul à la fois, choisi par onglet */
const EC_VUES = { lot: ["🐎", "Un lot", "#8a63d2", elCarteLot], monture: ["❤", "Une monture", "#e0583f", elCarteProgramme], jauge: ["⏱", "Une jauge", "#3f8fe0", elCarteJauge], chances: ["🥚", "Chances de naissance", "#2fb8a6", elCarteChances] };
function elCalculateurs() {
  const nav = el("div", "ec-vues");
  Object.entries(EC_VUES).forEach(([k, [ico, nom, teinte]]) => { const b = elTeinte(elBouton(ico + " " + nom, () => { EC.vue = k; afficherElevage(); }, "ec-vue"), teinte); b.setAttribute("aria-pressed", String(EC.vue === k)); nav.append(b); });
  return [elCarteMinuteurs(), nav, EC_VUES[EC.vue][3]()];
}
