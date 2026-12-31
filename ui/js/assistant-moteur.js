/* Moteur de choix de l'Assistant, sans page ni réseau (utilisable dans node).
   Chaque objectif reçoit une valeur (ce qu'il rapporte et ce qu'il débloque) et un temps (faire + trajet) ; la note est la valeur par heure.
   Les temps, l'XP et les kamas sont des ESTIMATIONS : ils servent à comparer les objectifs entre eux, pas à annoncer un chiffre exact. */
export const AssistantMoteur = (() => {
  /* ce que chaque but recherche : poids de chaque apport */
  const BUTS = {
    equilibre: { nom: "Équilibré", xp: 1, kamas: 0.6, points: 0.8, dofus: 1.2, vise: 0, histoire: 1, ouvre: 1, atelier: 1, rare: 1, loin: 0.5 },
    dofus: { nom: "Obtenir un Dofus", xp: 0.3, kamas: 0.2, points: 0.2, dofus: 0.3, vise: 1, histoire: 0.2, ouvre: 0.3, atelier: 0.3, rare: 0.3, loin: 1 },
    niveau: { nom: "Monter de niveau", xp: 4, kamas: 0.2, points: 0.1, dofus: 0.3, vise: 0, histoire: 0.3, ouvre: 0.5, atelier: 0.2, rare: 0.2, loin: 0.3 },
    succes: { nom: "Points de succès", xp: 0.2, kamas: 0.2, points: 2, dofus: 0.3, vise: 0, histoire: 0.3, ouvre: 0.6, atelier: 0.3, rare: 0.6, loin: 1 },
    histoire: { nom: "Avancer l'histoire", xp: 0.4, kamas: 0.2, points: 0.2, dofus: 0.4, vise: 0, histoire: 6, ouvre: 0.5, atelier: 0.3, rare: 0.3, loin: 1 }
  };
  const borne = (x, a, b) => Math.max(a, Math.min(b, x));
  /* XP et kamas d'une récompense : formules de l'ancien client du jeu, non vérifiées dans Dofus Unity → comparaison seulement.
     Au-dessus du niveau conseillé, l'XP augmente encore un peu avec le niveau du personnage (jusqu'à 1,5 fois le niveau conseillé). */
  const brute = (n, ratio, duree) => ratio * duree * n * (100 + 2 * n) ** 2 / 20;
  function xp(perso, conseille, ratio, duree = 1) {
    if (!ratio || !conseille) return 0;
    return perso > conseille ? 0.3 * brute(conseille, ratio, duree) + 0.7 * brute(Math.min(perso, conseille * 1.5), ratio, duree) : brute(perso, ratio, duree);
  }
  const kamas = (n, ratio, duree = 1) => Math.max(0, (n * n + 20 * n - 20) * (ratio || 0) * duree);

  /* un contenu bien en dessous de ton niveau se fait plus vite ; au-dessus, il prend plus de temps */
  const allure = (perso, n) => n > perso ? 1 + (n - perso) / 40 : borne(1 - (perso - n) / 120, 0.35, 1);

  /* trajet en minutes entre deux lieux { sz, x, y, zaap (cartes depuis le zaap le plus proche), monde } */
  function trajet(de, vers) {
    if (!vers) return 5;                                      // lieu inconnu : trajet moyen
    if (de && de.sz && de.sz === vers.sz) return 0.5;
    const parZaap = 1 + 0.2 * (vers.zaap ?? 12);
    const aPied = de && de.monde === vers.monde && de.x !== undefined && vers.x !== undefined ? 0.2 * (Math.abs(de.x - vers.x) + Math.abs(de.y - vers.y)) : Infinity;
    return borne(Math.min(parZaap, aPied), 0.5, 8);
  }

  /* ce qu'un objectif apporte : liste { t: genre d'apport, v: valeur } */
  function apports(o, c) {
    const p = BUTS[c.but] || BUTS.equilibre, l = [], plus = (t, v) => { if (v > 0) l.push({ t, v }); };
    if (o.xp && c.besoinXp > 0) { const f = o.xp / c.besoinXp; plus("xp", p.xp * 60 * f / (f + 0.25)); }
    if (o.kamas) plus("kamas", p.kamas * 15 * o.kamas / (o.kamas + 60000));
    if (o.points) plus("points", p.points * o.points);
    // Dofus : chaque minute de travail utile compte, et d'autant plus qu'il en reste peu ; un même travail pour plusieurs Dofus compte un peu plus
    const poids = (o.dofus || []).map(d => ({ d, v: d.travail * (1 + 3 * Math.exp(-d.reste / 180)) })).sort((x, y) => y.v - x.v);
    if (p.vise) plus("vise", p.vise * poids.filter(x => x.d.id === c.vise).reduce((s, x) => s + 60 + 5 * x.v, 0));
    plus("dofus", p.dofus * poids.filter(x => !(p.vise && x.d.id === c.vise)).slice(0, 3).reduce((s, x, i) => s + x.v / 2 ** i, 0));
    if (o.histoire) plus("histoire", p.histoire * 15);
    if (o.ouvre) plus("ouvre", p.ouvre * Math.min(40, 8 * Math.log2(1 + o.ouvre)));
    if (o.atelier) plus("atelier", p.atelier * Math.min(25, 10 * o.atelier));
    if (o.rare) plus("rare", p.rare * Math.min(20, 8 * o.rare));
    if (o.fermeDans) plus("evenement", o.fermeDans <= 7 ? 45 : 20);      // événement ouvert : après, il faudra attendre un an
    if (o.recompense) plus("recompense", 200);                // il ne reste qu'à aller la chercher
    if (o.reste === 1 && o.fait) plus("finir", 8);
    return l;
  }

  /* refus récents { cle, genre, niveau, minutes, t, r } : combien de jours chaque raison compte ("" = pas aujourd'hui, puis un peu moins souvent) */
  const REFUS = { "": 7, long: 3, dur: 14, genre: 14 }, memeJour = (a, b) => new Date(a).toDateString() === new Date(b).toDateString();
  const refusActifs = (l, t) => (l || []).filter(x => t - x.t < (REFUS[x.r] || 7) * 86400000);
  function refusPoids(o, l, t) {
    let k = 1;
    refusActifs(l, t).forEach(x => {
      if (x.cle === o.cle) k = Math.min(k, memeJour(x.t, t) ? 0.001 : 0.5);      // refusé aujourd'hui : tout en bas de la liste
      else if (o.recompense) return;
      else if (x.r === "genre" && o.genre === x.genre) k = Math.min(k, 0.3);
      else if (x.r === "long" && (o.minutes || 10) >= 0.8 * x.minutes) k = Math.min(k, 0.3);
      else if (x.r === "dur" && o.genre === x.genre && o.niveau >= x.niveau) k = Math.min(k, 0.3);
    });
    return k;
  }

  /* taille de l'équipe (1 à 8, 0 = inconnue). Aucune règle du jeu ne donne ces chiffres : ce sont des ordres de grandeur, pour comparer.
     À peu nombreux, un combat demande de l'avance sur le niveau conseillé et prend plus de temps ; avec 60 niveaux d'avance, plus de différence. */
  const AVANCE = [0, 40, 25, 10, 0], LENT = [1, 1.6, 1.35, 1.15, 1];
  function equipe(o, c) {
    const n = c.taille || 0, d = c.niveau - o.niveau, r = { temps: 1, k: 1, dur: false, juste: 0, trop: 0, amis: o.amis || 0 };
    if (!n) return r;
    r.amis = Math.min(r.amis, n - 1);
    if (o.genre === "quete") r.temps = 1 + 0.06 * r.amis;     // chaque personnage parle aux PNJ de son côté
    if (o.genre !== "donjon" && o.genre !== "monstre") return r;
    const i = Math.min(n, 4), manque = AVANCE[i] - d;
    r.temps = 1 + (LENT[i] - 1) * borne(1 - d / 60, 0, 1);
    if (o.genre === "monstre") { if (n >= 4) r.temps = 0.85; return r; }
    if (n < 4 && manque > 0) { r.k = borne(1 - manque / 50, 0.15, 1); r.dur = manque >= 15; }
    const max = o.duo ? 2 : o.trio ? 3 : 0;                   // succès qui limitent le nombre de personnages
    if (max && n === max) { r.juste = max; r.k *= 1.3; }
    if (max && n > max && o.seulementPetit) { r.trop = o.trio ? 3 : 2; r.amis = Math.min(r.amis, r.trop - 1); }
    return r;
  }

  /* note d'un objectif : { note, valeur, minutes, trajet, apports } */
  function noter(o, c) {
    const p = BUTS[c.but] || BUTS.equilibre, a = apports(o, c), eq = equipe(o, c);
    let k = (1 + 0.12 * borne(eq.amis, 0, 7)) * eq.k;              // fait en même temps par d'autres personnages
    if (!o.recompense && !(o.dofus || []).some(d => d.id === c.vise)) k *= 1 - (1 - p.loin) * borne((c.niveau - o.niveau - 30) / 60, 0, 1);       // trop facile : peu d'intérêt, sauf pour les points
    k *= refusPoids(o, c.refus, c.maintenant || 0);
    if (o.douteux) k *= 0.6;                                       // rien de sûr à y faire : le joueur doit d'abord vérifier une condition
    if (o.niveau > c.niveau) k *= borne(1 - (o.niveau - c.niveau) / 40, 0.1, 1);
    const valeur = a.reduce((s, x) => s + x.v, 0) * k, t = trajet(c.ici, o.lieu), minutes = Math.max(1, (o.minutes || 10) * eq.temps);
    return { o, equipe: eq, valeur, minutes, trajet: t, apports: a.sort((x, y) => y.v - x.v), note: 60 * valeur / (minutes + t + 8) };      // 8 min : changer d'activité a un coût, sinon les miettes gagnent toujours
  }
  function classer(objectifs, c) { return objectifs.map(o => noter(o, c)).sort((a, b) => b.note - a.note || a.o.niveau - b.o.niveau || String(a.o.nom).localeCompare(b.o.nom, "fr")); }

  /* pourquoi lui : les raisons qui ont vraiment pesé, de la plus forte à la plus faible */
  const pluriel = (n, un, plusieurs) => n + " " + (n > 1 ? plusieurs : un);
  function raisons(x, c) {
    const o = x.o, total = x.apports.reduce((s, a) => s + a.v, 0) || 1, l = [];
    const noms = d => d.map(y => "« " + y.nom + " » (" + (y.etapes === y.noeuds ? "la dernière étape" : pluriel(y.noeuds, "étape restante", "étapes restantes")) + ")").join(" et ");
    x.apports.forEach(({ t, v }) => {
      if (v / total < 0.12) return;
      const d = (o.dofus || []).slice().sort((a, b) => a.reste - b.reste);
      if (t === "recompense") l.push("tout est fait, il ne reste qu'à récupérer la récompense");
      if (t === "evenement") l.push(o.fermeVers ? "c'est un événement de saison, il ne dure pas" : "l'événement ferme " + (o.fermeDans <= 1 ? "bientôt : c'est le dernier jour" : "dans " + o.fermeDans + " jours"));
      if (t === "vise") l.push("il te rapproche de ton but, " + noms(d.filter(y => y.id === c.vise)));
      if (t === "dofus") l.push("il fait avancer " + noms(d.filter(y => c.but !== "dofus" || y.id !== c.vise).slice(0, 2)));
      if (t === "xp") l.push("il rapporte de l'XP pour ton niveau");
      if (t === "kamas") l.push("il rapporte des kamas");
      if (t === "points") l.push(pluriel(o.points, "point", "points") + " de succès à prendre");
      if (t === "histoire") l.push("il fait avancer l'histoire principale");
      if (t === "ouvre") l.push("il débloque " + pluriel(o.ouvre, "autre quête", "autres quêtes"));
      if (t === "atelier") l.push("il donne de quoi avancer dans ton Atelier");
      if (t === "rare") l.push("il donne un titre, un ornement ou un objet");
      if (t === "finir") l.push("il ne reste qu'une chose à faire pour le terminer");
    });
    const eq = x.equipe;
    if (eq.juste) l.push("vous êtes " + eq.juste + " : le bon nombre pour son succès " + (eq.juste === 2 ? "Duo" : "Trio"));
    if (eq.trop) l.push("il se fait à " + eq.trop + " au plus : le reste du groupe doit rester dehors");
    if (eq.dur) l.push(c.taille === 1 ? "difficile en solo à ton niveau" : "difficile à " + c.taille + " à ton niveau");
    if (eq.amis) l.push(pluriel(eq.amis, "autre personnage en profite", "autres personnages en profitent") + " en même temps");
    if (x.trajet <= 0.5) l.push("tu es déjà sur place");
    return l;
  }
  /* pourquoi pas l'autre : ce qui le sépare du choix */
  function ecart(choix, autre) {
    const v = autre.valeur / Math.max(0.1, choix.valeur), t = (autre.minutes + autre.trajet) / (choix.minutes + choix.trajet);
    if (autre.trajet > choix.trajet + 2 && t > 1.1 && v > 0.8) return "plus loin";
    if (t > 1.4 && v < 1.4 * t) return v > 1.05 ? "rapporte plus, mais plus de travail" : "plus de travail";
    if (v < 0.9) return "rapporte moins";
    return "presque aussi bien";
  }
  return { BUTS, xp, kamas, allure, trajet, apports, noter, classer, raisons, ecart, refusActifs, memeJour, equipe };
})();
