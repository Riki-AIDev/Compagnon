/* Montée de métier : combien de crafts (ou de récoltes) pour passer d'un niveau à un autre.
   Les formules viennent de sources communautaires, elles n'ont pas été vérifiées en jeu : le champ « Multiplicateur » sert à les caler sur ce que tu observes.
   - XP pour passer du niveau L au niveau L+1 : 20 × L (cumul jusqu'au niveau N : 10 × N × (N − 1))
   - XP d'un craft : 20 × niveauRecette / ((niveauMétier − niveauRecette)^1,1 / 10 + 1) × coefficient / 100 ; nul au-delà de 100 niveaux d'écart.
     Le coefficient est un pourcentage donné par DofusDB (potion 5, clef 60…). Formule recoupée sur 17 relevés en jeu (Alchimiste 157, Bricoleur 147) : exacte à l'XP près.
     Recettes sans coefficient (la plupart des équipements) : valeur par défaut réglable, à confirmer en jeu. */
const MONTEE = { type: "craft", metier: "", niveau: 1, cible: 200, mode: "crafts", mult: 1, defaut: 100, cond: false, prot: true };

const xpCumule = n => 10 * n * (n - 1);
function xpCoefficient(r) {
  if (r && r.cx === 0) return 0;                 // ratio nul chez DofusDB : aucune expérience
  const c = Number(r && r.cx);
  return (c > 0 ? c : MONTEE.defaut) / 100;
}
function xpCraft(r, niveauMetier) {
  const ecart = Math.max(0, niveauMetier - r.niv);
  if (ecart > 100 || r.niv < 1) return 0;
  return Math.floor(20 * r.niv / (Math.pow(ecart, 1.1) / 10 + 1) * xpCoefficient(r) + 1e-6);   // le jeu arrondit à l'entier inférieur
}
function idsProtecteurs() {
  const t = bibliothequeRecettes.protecteursRace, ids = [];
  Object.values(t || {}).forEach(m => (m.drops || []).forEach(i => ids.push(i)));
  return ids;
}
function metiersDisponibles() {
  const t = {};
  Object.values(bibliothequeRecettes.recettes || {}).forEach(r => { if (r && r.job) t[r.job] = (t[r.job] || 0) + 1; });
  delete t["Base"];                                   // « Base » n'est pas un métier (recettes communes)
  return Object.keys(t).sort((a, b) => a.localeCompare(b, "fr"));
}
/* Simulation : on cherche le découpage en paliers qui coûte le moins (crafts, ou ressources), chaque palier se faisant avec UNE recette répétée.
   Chaque changement de recette a un coût fixe (PENALITE_PALIER, en crafts) : cela évite les suites de crafts uniques, difficiles à préparer, au profit de recettes à faire en série. */
const PENALITE_PALIER = 25;
/* nombre de ressources « brutes » (non fabriquées) pour un craft : les ingrédients qui ont eux-mêmes une recette sont décomposés */
function ressourcesBrutes(id, memo, pile) {
  if (memo.has(id)) return memo.get(id);
  const r = bibliothequeRecettes.recettes[id];
  if (!r || pile.has(id)) return 1;
  pile.add(id);
  const n = (r.ing || []).reduce((s, x) => s + x[1] * (bibliothequeRecettes.recettes[x[0]] ? ressourcesBrutes(String(x[0]), memo, pile) : 1), 0) || 1;
  pile.delete(id); memo.set(id, n);
  return n;
}
function simulerMontee(p) {
  const bib = bibliothequeRecettes, memoBrut = new Map();
  const recettes = Object.entries(bib.recettes || {}).filter(([, r]) => r && r.job === p.metier && r.niv >= 1 && (p.cond || !r.cd) && !(r.ing || []).some(x => p.exclus && p.exclus.has(Number(x[0])))).map(([id, r]) => ({ id, r, poids: p.mode === "crafts" ? 1 : ressourcesBrutes(id, memoBrut, new Set()) }));
  const debut = p.niveau, fin = p.cible, n = fin - debut;
  const INF = Infinity;
  // pour chaque recette : cumul du nombre (fractionnaire) de crafts nécessaires, et nombre de niveaux où elle est inutilisable
  const cumul = recettes.map(c => {
    const P = new Float64Array(n + 1), B = new Int32Array(n + 1);
    for (let i = 0; i < n; i++) {
      const niveau = debut + i, g = c.r.niv > niveau ? 0 : xpCraft(c.r, niveau) * p.mult;
      P[i + 1] = P[i] + (g > 0 ? 20 * niveau / g : 0);
      B[i + 1] = B[i] + (g > 0 ? 0 : 1);
    }
    return { P, B };
  });
  const meilleur = new Float64Array(n + 1).fill(INF), avant = new Int32Array(n + 1).fill(-1), choix = new Int32Array(n + 1).fill(-1);
  meilleur[0] = 0;
  for (let b = 1; b <= n; b++) {
    for (let a = 0; a < b; a++) {
      if (meilleur[a] === INF) continue;
      for (let k = 0; k < recettes.length; k++) {
        const cu = cumul[k];
        if (cu.B[b] - cu.B[a] > 0) continue;
        const cout = meilleur[a] + recettes[k].poids * (cu.P[b] - cu.P[a]) + PENALITE_PALIER;
        if (cout < meilleur[b]) { meilleur[b] = cout; avant[b] = a; choix[b] = k; }
      }
    }
  }
  let atteint = n;
  while (atteint > 0 && meilleur[atteint] === INF) atteint--;
  const alerte = atteint < n ? "Aucune recette utile au niveau " + (debut + atteint) + " : le calcul s'arrête là." : "";
  // plan : recette retenue pour chaque niveau
  const plan = new Array(n).fill(-1);
  for (let b = atteint; b > 0; b = avant[b]) for (let i = avant[b]; i < b; i++) plan[i] = choix[b];
  // calcul exact (en entiers) avec l'expérience en trop reportée d'un niveau au suivant
  const segments = [], total = {};
  let xp = xpCumule(debut), crafts = 0, bruts = 0;
  for (let i = 0; i < atteint; i++) {
    const niveau = debut + i, c = recettes[plan[i]], gain = xpCraft(c.r, niveau) * p.mult;
    const reste = xpCumule(niveau + 1) - xp;
    const nb = reste <= 0 ? 0 : Math.min(1e7, Math.ceil(reste / gain - 1e-9));
    xp += nb * gain; crafts += nb; bruts += nb * ressourcesBrutes(c.id, memoBrut, new Set());
    const d = segments[segments.length - 1];
    if (d && d.id === c.id) { d.n += nb; d.a = niveau + 1; } else segments.push({ id: c.id, r: c.r, de: niveau, a: niveau + 1, n: nb, gain });
    c.r.ing.forEach(x => { total[x[0]] = (total[x[0]] || 0) + x[1] * nb; });
  }
  return { segments, total, crafts, bruts, alerte, xpTotal: xpCumule(fin) - xpCumule(debut) };
}

/* Récolte : relevé en jeu, une ressource donne 10 XP + 1 XP par tranche de 5 niveaux de la ressource (niv. 1 → 10, niv. 100 → 30, niv. 200 → 50), à chaque récolte. */
const xpRecolte = niveauRessource => 10 + Math.floor(niveauRessource / 5);
function metiersRecolte() { return Object.keys(bibliothequeRecettes.recoltes || {}).filter(m => m !== "Base").sort((a, b) => a.localeCompare(b, "fr")); }
function simulerRecolte(p) {
  const liste = bibliothequeRecettes.recoltes[p.metier] || [], segments = [];
  let niveau = p.niveau, total = 0, alerte = "";
  while (niveau < p.cible) {
    const dispo = liste.filter(x => x[0] <= niveau);
    if (!dispo.length) { alerte = "Aucune ressource récoltable au niveau " + niveau + "."; break; }
    const niv = dispo[dispo.length - 1][0], objets = dispo.filter(x => x[0] === niv).filter((x, k, t) => t.findIndex(y => y[1] === x[1]) === k), noms = objets.map(x => x[1]), gain = xpRecolte(niv) * p.mult;
    const n = Math.ceil(20 * niveau / gain - 1e-9);
    total += n;
    const d = segments[segments.length - 1];
    if (d && d.niv === niv) { d.n += n; d.a = niveau + 1; } else segments.push({ niv, noms, objets, gain, de: niveau, a: niveau + 1, n });
    niveau++;
  }
  return { segments, total, alerte, xpTotal: xpCumule(p.cible) - xpCumule(p.niveau) };
}
const fmtN = n => Math.round(n).toLocaleString("fr-FR");

/* ── Interface ── */
function segmente(options, valeur, surChoix, libelle) {
  const g = el("div", "montee-segment"); g.setAttribute("role", "group"); g.setAttribute("aria-label", libelle);
  const boutons = options.map(([v, t, aide]) => {
    const b = el("button", "", t); b.type = "button"; if (aide) b.title = aide;
    b.addEventListener("click", () => { boutons.forEach(x => x.b.setAttribute("aria-pressed", String(x.v === v))); surChoix(v); });
    b.setAttribute("aria-pressed", String(v === valeur)); g.append(b);
    return { v, b };
  });
  return g;
}
function ajouterMonteeAtelier(segments) {
  const m = metiersEtat(), bib = bibliothequeRecettes;
  let n = 0;
  segments.forEach(sg => {
    const id = Number(sg.id);
    if (!(sg.n > 0) || !bib.recettes[sg.id]) return;
    const c = m.liste.find(x => x.id === id);
    if (c) c.qte += sg.n; else m.liste.push({ id, qte: sg.n });
    n++;
  });
  if (n) { sauver(); try { afficherMetiers(); } catch (_) { /* l'Atelier se met à jour à l'ouverture */ } }
  return n;
}

function ouvrirMontee() {
  if (document.getElementById("montee-fond")) return;
  const fond = el("div", "presentation", ""); fond.id = "montee-fond";
  const fen = el("div", "montee-fenetre"); fen.setAttribute("role", "dialog"); fen.setAttribute("aria-label", "Montée de métier");
  const fermer = () => { fond.remove(); document.removeEventListener("keydown", surTouche); };
  const surTouche = e => { if (e.key === "Escape") fermer(); };
  document.addEventListener("keydown", surTouche);
  fond.addEventListener("mousedown", e => { if (e.target === fond) fermer(); });

  // en-tête
  const tete = el("div", "montee-tete");
  const titres = el("div"); titres.append(el("h2", "", "Montée de métier"), el("p", "montee-sous", "Combien de crafts ou de récoltes pour passer d'un niveau à un autre."));
  const x = el("button", "montee-fermer", "✕"); x.type = "button"; x.title = "Fermer (Échap)"; x.setAttribute("aria-label", "Fermer"); x.addEventListener("click", fermer);
  tete.append(titres, x);

  // réglages principaux
  const champ = (libelle, ctrl, classe) => { const l = el("label", "montee-champ" + (classe ? " " + classe : "")); l.append(el("span", "", libelle), ctrl); return l; };
  const num = (v, mini, maxi, pas) => { const i = el("input"); i.type = "number"; i.min = mini; i.max = maxi; if (pas) i.step = pas; i.value = v; return i; };
  const sel = el("select");
  const niv = num(MONTEE.niveau, 1, 199), cib = num(MONTEE.cible, 2, 200);
  let calculer = () => {};
  const type = segmente([["craft", "Craft"], ["recolte", "Récolte"]], MONTEE.type, v => { MONTEE.type = v; calculer(); }, "Activité");
  const mode = segmente([["crafts", "Moins de crafts", "Le moins de crafts possible"], ["ressources", "Moins de ressources", "Le moins de ressources brutes possible (ingrédients fabriqués décomposés)"]], MONTEE.mode, v => { MONTEE.mode = v; calculer(); }, "Priorité");
  const champMode = el("div", "montee-champ"); champMode.append(el("span", "", "Priorité"), mode);
  const champType = el("div", "montee-champ"); champType.append(el("span", "", "Activité"), type);
  const grille = el("div", "montee-grille montee-ligne");
  grille.append(champType, champ("Métier", sel), champ("Niveau actuel", niv), champ("Niveau visé", cib), champMode);

  // options avancées
  const mult = num(MONTEE.mult, 0.01, 100, "any"), defaut = num(MONTEE.defaut, 0, 1000, "any");
  mult.title = "1 = formule telle quelle. 2 = XP doublée (bonus), 0,5 = moitié moins.";
  defaut.title = "Coefficient (en %) des recettes pour lesquelles DofusDB n'en donne pas, surtout les équipements. 100 = XP pleine.";
  const cond = el("input"); cond.type = "checkbox"; cond.checked = MONTEE.cond;
  const prot = el("input"); prot.type = "checkbox"; prot.checked = MONTEE.prot;
  const caseA = (c, texte, aide) => { const l = el("label", "montee-case"); l.append(c, el("span", "", texte)); if (aide) l.title = aide; return l; };
  const protInfo = el("p", "montee-note");
  const majProtInfo = () => {
    const t = bibliothequeRecettes.protecteursRace, noms = Object.values(t || {}).map(m => m.nom);
    protInfo.textContent = t === null ? "Recherche des protecteurs de ressources…" : noms.length ? noms.length + " protecteurs reconnus (races 62 à 66 : " + [...new Set(noms)].slice(0, 6).join(", ") + (noms.length > 6 ? "…" : "") + "), " + new Set(idsProtecteurs()).size + " objets concernés." : "Aucun monstre trouvé pour les races 62 à 66 : si cela se répète, signale-le.";
  };
  const exclusZone = el("div", "montee-exclus");
  const bibl = bibliothequeRecettes, nomObj = id => (bibl.objets[id] && bibl.objets[id].nom) || "Objet " + id;
  const listeExclus = () => etat.monteeExclus || (etat.monteeExclus = []);
  const dessinerExclus = () => {
    exclusZone.textContent = "";
    exclusZone.append(el("span", "montee-exclus-titre", "Ressources à éviter"));
    const puces = el("div", "montee-puces");
    listeExclus().forEach(id => {
      const b = el("button", "montee-puce", nomObj(id) + " ✕"); b.type = "button"; b.title = "Retirer de la liste";
      b.addEventListener("click", () => { etat.monteeExclus = listeExclus().filter(v => v !== id); sauver(); dessinerExclus(); calculer(); });
      puces.append(b);
    });
    const saisie = el("input"); saisie.type = "search"; saisie.placeholder = "Ajouter une ressource…"; saisie.setAttribute("aria-label", "Ajouter une ressource à éviter");
    const propositions = el("div", "montee-puces");
    saisie.addEventListener("input", () => {
      propositions.textContent = "";
      const t = norm(saisie.value.trim());
      if (t.length < 2) return;
      const ids = new Set();
      Object.values(bibl.recettes).forEach(r => { if (r && r.job === MONTEE.metier) (r.ing || []).forEach(v => ids.add(Number(v[0]))); });
      [...ids].filter(id => !listeExclus().includes(id) && norm(nomObj(id)).includes(t)).slice(0, 8).forEach(id => {
        const b = el("button", "montee-puce montee-puce-ajout", "+ " + nomObj(id)); b.type = "button";
        b.addEventListener("click", () => { listeExclus().push(id); sauver(); dessinerExclus(); calculer(); });
        propositions.append(b);
      });
    });
    exclusZone.append(puces, saisie, propositions);
  };
  const avance = el("details", "montee-avance");
  avance.append(el("summary", "", "Options avancées"));
  const corpsAvance = el("div", "montee-avance-corps");
  const ligneNombres = el("div", "montee-grille");
  const champDefaut = champ("Coef. des recettes sans valeur (%)", defaut);
  ligneNombres.append(champ("Multiplicateur d'XP", mult), champDefaut);
  const cases = el("div", "montee-cases");
  const caseCond = caseA(cond, "Inclure les recettes conditionnées (objets de quête, peu d'XP)");
  cases.append(caseCond, caseA(prot, "Ignorer les recettes demandant des ressources de protecteurs de ressources"));
  corpsAvance.append(ligneNombres, cases, protInfo, exclusZone);
  avance.append(corpsAvance);

  const sortie = el("div", "montee-sortie");
  const toast = el("div", "montee-toast"); toast.hidden = true; toast.setAttribute("role", "status");
  fen.append(tete, grille, avance, sortie, toast);

  const message = (texte, avecAtelier) => {
    toast.textContent = ""; toast.hidden = false;
    toast.append(el("span", "", texte));
    if (avecAtelier) { const b = el("button", "montee-lien", "Ouvrir l'Atelier"); b.type = "button"; b.addEventListener("click", () => { fermer(); aller("metiers"); }); toast.append(b); }
  };
  const ajouter = segments => {
    const n = ajouterMonteeAtelier(segments);
    message(n ? n + " recette" + (n > 1 ? "s" : "") + " ajoutée" + (n > 1 ? "s" : "") + " à la liste de l'Atelier (avec le nombre de crafts calculé)." : "Rien à ajouter : aucune recette utilisable.", n > 0);
  };

  const remplirMetiers = () => {
    const metiers = MONTEE.type === "craft" ? metiersDisponibles() : metiersRecolte();
    sel.textContent = "";
    metiers.forEach(m => { const o = el("option", "", m); o.value = m; sel.append(o); });
    if (!metiers.includes(MONTEE.metier)) MONTEE.metier = metiers[0] || "";
    sel.value = MONTEE.metier;
    champMode.hidden = champDefaut.hidden = caseCond.hidden = MONTEE.type !== "craft";
    return metiers.length;
  };
  const nombre = (c, d, f) => Math.max(d, Math.min(f, Math.floor(Number(c.value)) || d));
  let dernierType = MONTEE.type, dernierMetier = null;
  const niveauxSauves = () => etat.monteeNiveaux || (etat.monteeNiveaux = {});
  calculer = () => {
    toast.hidden = true;
    type.querySelectorAll("button").forEach((b, k) => b.setAttribute("aria-pressed", String(["craft", "recolte"][k] === MONTEE.type)));
    if (dernierType !== MONTEE.type) { dernierType = MONTEE.type; MONTEE.metier = ""; } else if (sel.value) MONTEE.metier = sel.value;
    const n = remplirMetiers();
    if (!n) {
      sortie.textContent = "";
      sortie.append(el("p", "montee-note", MONTEE.type === "craft" ? "Les recettes ne sont pas encore chargées : lance la synchronisation (Paramètres, « Tout mettre à jour maintenant ») puis rouvre cet outil." : "Les récoltes ne sont pas encore chargées : lance la synchronisation (Paramètres, « Tout mettre à jour maintenant ») puis rouvre cet outil."));
      return;
    }
    MONTEE.metier = sel.value || MONTEE.metier;
    if (MONTEE.metier !== dernierMetier) {                      // autre métier : on reprend le niveau mémorisé pour lui
      dernierMetier = MONTEE.metier;
      const sv = niveauxSauves()[MONTEE.metier];
      if (sv) { niv.value = sv.niveau; cib.value = Math.max(sv.cible, sv.niveau + 1); }
    }
    MONTEE.niveau = nombre(niv, 1, 199); MONTEE.cible = nombre(cib, MONTEE.niveau + 1, 200);
    MONTEE.mult = Number(mult.value) > 0 ? Number(mult.value) : 1;
    MONTEE.prot = prot.checked; MONTEE.cond = cond.checked; MONTEE.exclus = new Set(listeExclus().concat(MONTEE.prot ? idsProtecteurs() : []));
    MONTEE.defaut = Number(defaut.value) >= 0 && defaut.value !== "" ? Number(defaut.value) : 100;
    niv.value = MONTEE.niveau; cib.value = MONTEE.cible;
    const sv0 = niveauxSauves()[MONTEE.metier];
    if (!sv0 || sv0.niveau !== MONTEE.niveau || sv0.cible !== MONTEE.cible) { niveauxSauves()[MONTEE.metier] = { niveau: MONTEE.niveau, cible: MONTEE.cible }; sauver(); }
    if (MONTEE.type === "craft") afficherMontee(sortie, simulerMontee(MONTEE), ajouter);
    else afficherRecolte(sortie, simulerRecolte(MONTEE));
  };
  [sel, niv, cib, mult, defaut, cond, prot].forEach(c => c.addEventListener("change", calculer));
  fond.append(fen); document.body.append(fond);
  dessinerExclus(); majProtInfo();
  if (bibliothequeRecettes.protecteursRace === null || bibliothequeRecettes.protecteursSrc !== RACES_PROTECTEURS) chargerProtecteurs(() => { majProtInfo(); if (document.getElementById("montee-fond")) calculer(); });
  calculer();
}

function tuileStat(valeur, libelle) {
  const t = el("div", "montee-stat"); t.append(el("strong", "", valeur), el("span", "", libelle));
  return t;
}
function afficherRecolte(zone, res) {
  zone.textContent = "";
  const stats = el("div", "montee-stats");
  stats.append(tuileStat(fmtN(res.xpTotal), "XP à gagner"), tuileStat(fmtN(res.total), "récoltes"));
  zone.append(stats);
  if (res.alerte) zone.append(el("p", "montee-alerte", res.alerte));
  if (res.segments.length) {
    const tab = el("table", "montee-tab"), th = el("tr");
    ["Niveaux", "Ressource à récolter", "Récoltes", "XP / récolte"].forEach(t => th.append(el("th", "", t)));
    tab.append(th);
    res.segments.forEach(s => {
      const tr = el("tr");
      const c1 = el("td"); c1.append(el("span", "montee-niv", s.de + " → " + s.a));
      const c2 = el("td"), cell = el("div", "montee-recette");
      (s.objets || []).slice(0, 3).forEach(o => { if (o[2]) cell.append(iconeObjet(o[2])); });
      const nom = el("div"); nom.append(el("strong", "", s.noms.join(" ou ")), el("span", "montee-sub", "niv. " + s.niv));
      cell.append(nom); c2.append(cell);
      tr.append(c1, c2, el("td", "montee-num", fmtN(s.n)), el("td", "montee-num", fmtN(s.gain)));
      tab.append(tr);
    });
    zone.append(tab);
  }
  zone.append(el("p", "montee-note", "Chaque ressource donne une expérience fixe, qui ne dépend que de son niveau (10 XP au niveau 1, +1 XP tous les 5 niveaux, relevé en jeu). À chaque palier, on récolte la ressource accessible la plus avancée. Le nombre de ressources obtenues par récolte n'est pas pris en compte."));
}

function afficherMontee(zone, res, ajouter) {
  zone.textContent = "";
  const bib = bibliothequeRecettes;
  const estimes = res.segments.filter(s => !(s.r.cx > 0)).length;
  const stats = el("div", "montee-stats");
  stats.append(tuileStat(fmtN(res.xpTotal), "XP à gagner"), tuileStat(fmtN(res.crafts), "crafts"), tuileStat(fmtN(res.bruts), "ressources brutes"));
  zone.append(stats);
  if (res.alerte) zone.append(el("p", "montee-alerte", res.alerte));
  if (!res.segments.length) return;
  const barre = el("div", "montee-barre");
  barre.append(el("h3", "", "Parcours conseillé"));
  const tout = el("button", "montee-primaire", "Ajouter tout à l'Atelier"); tout.type = "button";
  tout.title = "Ajoute chaque recette à la liste de l'Atelier, avec son nombre de crafts";
  tout.addEventListener("click", () => ajouter(res.segments));
  barre.append(tout);
  zone.append(barre);
  const tab = el("table", "montee-tab"), th = el("tr");
  ["Niveaux", "Recette à crafter", "Crafts", "XP / craft", ""].forEach(t => th.append(el("th", "", t)));
  tab.append(th);
  res.segments.forEach(s => {
    const tr = el("tr");
    const c1 = el("td"); c1.append(el("span", "montee-niv", s.de + " → " + s.a));
    const c2 = el("td"), cell = el("div", "montee-recette");
    if (s.r.img) cell.append(iconeObjet(s.r.img));
    const nom = el("div"); nom.append(el("strong", "", s.r.nom), el("span", "montee-sub", "niv. " + s.r.niv));
    cell.append(nom); c2.append(cell);
    const c5 = el("td", "montee-action");
    const b = el("button", "montee-petit", "+ Atelier"); b.type = "button"; b.title = "Ajouter cette recette à la liste de l'Atelier";
    b.addEventListener("click", () => ajouter([s]));
    c5.append(b);
    tr.append(c1, c2, el("td", "montee-num", fmtN(s.n)), el("td", "montee-num", fmtN(s.gain)), c5);
    tab.append(tr);
  });
  zone.append(tab);
  if (estimes) zone.append(el("p", "montee-note", "Pour " + estimes + " recette(s), DofusDB ne donne pas de coefficient : la valeur du champ « Coef. des recettes sans valeur » (" + MONTEE.defaut + " %) est utilisée."));
}
