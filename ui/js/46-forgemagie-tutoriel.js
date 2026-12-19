/* ═══ Tutoriel de forgemagie (onglet « Tutoriel » de la page Forgemagie, 45-forgemagie.js) ═══
   Chapitres pas à pas, chacun avec un exemple ou un petit outil calculé sur les données du jeu (poids et runes de DofusDB), puis un mini-quiz.
   Règles : recoupées le 2026-12-19 dans plusieurs guides publics (crédités en bas de page) ; quand ils ne sont pas d'accord, le texte le dit.
   Aucun pourcentage de réussite inventé : seul le « environ 1 % » des exos PA / PM est repris (cité par tous les guides lus).
   Progression : etat.forge.lus (chapitres lus), etat.forge.chap (chapitre ouvert). */
const FM_SOURCES = [
  ["Gamosaurus : Forgemagie, le guide complet", "https://www.gamosaurus.com/jeux/dofus/forgemagie-le-guide-complet-dofus"],
  ["Huzounet : La forgemagie", "https://huzounet.fr/guides/forgemagie"],
  ["Tofus : La forgemagie, comment ça marche", "https://www.tofus.fr/fiches/forge"],
  ["Helleria : Overmax et exotique", "https://helleria.wordpress.com/about/forgemagie/overmax-et-exotique/"]
];
const FM_CARACS_EXEMPLE = [118, 126, 123, 119, 125, 124, 174, 138, 115, 111, 128];

function fmBloc(classe, ...enfants) { const d = el("div", classe); enfants.forEach(x => d.append(typeof x === "string" ? el("p", "", x) : x)); return d; }
const fmAstuce = t => fmBloc("fm-encart astuce", el("strong", "", "💡 Astuce"), el("p", "", t));
const fmAttention = t => fmBloc("fm-encart attention", el("strong", "", "⚠️ Attention"), el("p", "", t));
const fmDesaccord = t => fmBloc("fm-encart desaccord", el("strong", "", "🔎 Les guides ne sont pas d'accord"), el("p", "", t));
const fmRetenir = (...l) => { const u = el("ul", ""); l.forEach(t => u.append(el("li", "", t))); return fmBloc("fm-encart retenir", el("strong", "", "📌 À retenir"), u); };
function fmBesoinDonnees() {
  const b = fmBloc("fm-encart donnees", el("p", "", equipImport ? "Téléchargement des poids et des runes depuis DofusDB…" : "Cet exemple utilise les vrais poids du jeu : il faut télécharger les données d'équipement (une fois, environ une minute)."));
  if (!equipImport && equipLu) { const x = el("button", "bouton-petit", "Télécharger"); x.type = "button"; x.addEventListener("click", () => { equipLancerImport(); afficherForgemagie(); }); b.append(x); }
  return b;
}
/* liste des caractéristiques qui ont des runes (pour les petits outils) */
function fmCaracsAvecRunes() {
  const ids = [...new Set(Object.values(bibliothequeEquip.runes).flatMap(r => r.e.map(x => x[0])))].filter(id => fmPoidsPoint(id));
  return ids.sort((a, b) => (FM_CARACS_EXEMPLE.indexOf(a) + 1 || 99) - (FM_CARACS_EXEMPLE.indexOf(b) + 1 || 99) || fmNom(a).localeCompare(fmNom(b), "fr"));
}
function fmChoixCarac(valeur, quand) {
  const s = document.createElement("select"); s.className = "fm-champ";
  fmCaracsAvecRunes().forEach(id => s.append(new Option(fmNom(id), id)));
  s.value = String(valeur); s.addEventListener("change", () => quand(Number(s.value)));
  return s;
}
function fmNombreChamp(v, quand, min) {
  const i = document.createElement("input"); i.type = "number"; i.className = "fm-jet"; i.value = v; i.min = String(min || 0);
  i.addEventListener("input", () => quand(Number(i.value) || 0));
  return i;
}
/* pastilles de runes Ba / Pa / Ra d'une caractéristique, avec leur poids */
function fmLigneRunes(id) {
  const d = el("div", "fm-runes-tuto");
  fmRunesDe(id).forEach(r => {
    const v = r.e.find(x => x[0] === id)[1], c = el("div", "fm-rune-carte rang-" + fmRang(r.n).toLowerCase());
    c.style.setProperty("--teinte", fmTeinte(id));
    const i = iconeObjet(r.img); i.classList.add("fm-ico");
    c.append(i, el("strong", "", r.n), el("span", "", "+" + v + " " + fmNom(id)), el("span", "fm-poids-mini", "poids " + fmNombre(r.poids)));
    d.append(c);
  });
  return d;
}

/* ── Les chapitres : { id, titre, sous, corps: () => [nœuds], quiz: [{ q, r: [réponses], bonne, pourquoi }] } ── */
const FM_CHAPITRES = [
  { id: "bases", titre: "C'est quoi la forgemagie ?", sous: "Le principe et où ça se passe",
    corps: () => [
      el("p", "fm-intro", "La forgemagie, c'est améliorer un équipement qui existe déjà : on lui applique des runes pour ajouter de la Force, de la Vitalité, un PA… ou pour remonter une caractéristique tombée bas."),
      fmBloc("fm-schema", el("div", "fm-etape-schema", "🗡️ Ton objet"), el("span", "fm-fleche", "+"), el("div", "fm-etape-schema", "💠 Une rune"), el("span", "fm-fleche", "→"), el("div", "fm-etape-schema", "✨ Une caractéristique en plus… ou en moins ailleurs")),
      el("h4", "", "Qui forgemage quoi ?"),
      (() => { const t = el("table", "fm-mini large"); [["Joaillomage", "amulettes, anneaux"], ["Cordomage", "bottes, ceintures"], ["Costumage", "capes, coiffes, sacs"], ["Forgemage", "dagues, épées, haches, marteaux, pelles, faux…"], ["Sculptemage", "arcs, baguettes, bâtons"], ["Façomage", "boucliers"]].forEach(([m, o]) => { const tr = document.createElement("tr"); tr.append(el("td", "", m), el("td", "", o)); t.append(tr); }); return t; })(),
      el("p", "", "On forgemage dans l'atelier du métier correspondant. Le même atelier sert aussi à briser des objets pour obtenir des runes (chapitre 9)."),
      el("p", "", "Le journal de l'atelier affiche le résultat de chaque rune : c'est ta meilleure source d'information, garde-le sous les yeux."),
      fmRetenir("On améliore un objet existant avec des runes.", "Chaque type d'objet a son métier de forgemagie.", "Le journal de l'atelier dit exactement ce qui s'est passé.")
    ],
    quiz: [{ q: "Quel métier forgemage un anneau ?", r: ["Cordomage", "Joaillomage", "Costumage"], bonne: 1, pourquoi: "Joaillomage : amulettes et anneaux." },
      { q: "Où lire ce qu'une rune a vraiment fait ?", r: ["Dans le journal de l'atelier", "Nulle part, il faut deviner", "Dans le chat"], bonne: 0, pourquoi: "Le journal de l'atelier indique ce qui a été ajouté et ce qui a été perdu." }] },

  { id: "poids", titre: "Le poids : la notion clé", sous: "Tout se compte en poids",
    corps: () => {
      const out = [el("p", "fm-intro", "Chaque point de caractéristique a un poids, fixé par le jeu. Un PA pèse beaucoup plus lourd qu'un point de Force. Toute la forgemagie se raisonne en poids : ce que la rune ajoute, ce que l'objet perd, ce qui est mis de côté.")];
      out.push(fmBloc("fm-formule", el("span", "", "Poids d'une ligne"), el("b", "", "="), el("span", "", "valeur"), el("b", "", "×"), el("span", "", "poids d'un point")));
      if (!fmPret()) { out.push(fmBesoinDonnees()); }
      else {
        const t = el("table", "fm-mini large");
        FM_CARACS_EXEMPLE.filter(id => fmEffet(id)).forEach(id => { const tr = document.createElement("tr"), td = el("td", "fm-mini-nom"); td.style.setProperty("--teinte", fmTeinte(id)); td.append(fmIconeCarac(id), document.createTextNode(fmNom(id))); tr.append(td, el("td", "", fmNombre(fmPoidsPoint(id)))); t.append(tr); });
        out.push(el("h4", "", "Le poids d'un point, selon le jeu"), t);
        let carac = 125, valeur = 100;
        const res = el("div", "fm-resultat-calc"), maj = () => { const w = fmPoidsPoint(carac); res.replaceChildren(el("span", "", valeur + " " + fmNom(carac) + " = " + valeur + " × " + fmNombre(w) + " = "), el("strong", "", "poids " + fmNombre(valeur * w))); res.style.setProperty("--teinte", fmTeinte(carac)); };
        const outil = fmBloc("fm-outil", el("strong", "", "🧮 Essaie : combien pèse…"), fmBloc("fm-ligne", fmNombreChamp(valeur, v => { valeur = v; maj(); }), fmChoixCarac(carac, c => { carac = c; maj(); })), res);
        maj(); out.push(outil);
      }
      out.push(el("p", "", "Le poids d'un objet est la somme du poids de toutes ses lignes. Plus il est proche du poids qu'il aurait avec tous ses jets au maximum, plus les runes ont du mal à passer."),
        fmAstuce("Retiens quelques repères : un point de Force, d'Intelligence, de Chance ou d'Agilité pèse 1. Un PA pèse 100. C'est pour ça qu'un PA en plus est si difficile à obtenir."),
        fmRetenir("Poids d'une ligne = valeur × poids d'un point.", "Le poids de l'objet est la somme de ses lignes.", "Plus l'objet est proche de son maximum, plus c'est dur."));
      return out;
    },
    quiz: [{ q: "Un point de Force pèse 1. Combien pèsent 30 Force ?", r: ["3", "30", "100"], bonne: 1, pourquoi: "30 × 1 = 30." },
      { q: "Pourquoi un PA est-il si dur à ajouter ?", r: ["Parce qu'il pèse très lourd (100)", "Parce qu'il n'existe pas de rune PA", "Parce qu'il faut être niveau 200"], bonne: 0, pourquoi: "Un PA pèse 100 : c'est une rune très lourde." }] },

  { id: "runes", titre: "Les runes", sous: "Simples, Pa et Ra",
    corps: () => {
      const out = [el("p", "fm-intro", "Chaque caractéristique a ses runes. La plupart existent en trois tailles : la rune simple, la rune « Pa » (environ trois fois plus forte) et la rune « Ra » (environ dix fois plus forte)."),
        fmBloc("fm-schema", el("div", "fm-etape-schema", "3 × rune simple"), el("span", "fm-fleche", "→"), el("div", "fm-etape-schema", "1 × rune Pa"), el("span", "fm-fleche", "·"), el("div", "fm-etape-schema", "3 × rune Pa"), el("span", "fm-fleche", "→"), el("div", "fm-etape-schema", "1 × rune Ra")),
        el("p", "", "Les runes se fusionnent ainsi dans le concasseur de l'atelier (Gamosaurus, Huzounet).")];
      if (!fmPret()) out.push(fmBesoinDonnees());
      else {
        let carac = 118;
        const zone = el("div", ""), maj = () => zone.replaceChildren(fmLigneRunes(carac));
        out.push(fmBloc("fm-outil", el("strong", "", "🔍 Les runes d'une caractéristique, d'après le jeu"), fmChoixCarac(carac, c => { carac = c; maj(); }), zone));
        maj();
      }
      out.push(el("p", "", "Le poids d'une rune = ce qu'elle ajoute × le poids d'un point. Une rune Ra pèse donc dix fois plus qu'une rune simple, et passe plus difficilement sur un objet déjà bien rempli."),
        fmAstuce("Grosse rune quand l'objet est loin de son maximum, petite rune quand il s'en approche : tu dépasses moins et tu risques moins de pertes."),
        fmRetenir("Simple, Pa (×3), Ra (×10).", "3 runes d'une taille se fusionnent en 1 de la taille au-dessus.", "Plus la rune est grosse, plus elle pèse."));
      return out;
    },
    quiz: [{ q: "Combien de runes Pa faut-il fusionner pour une rune Ra ?", r: ["2", "3", "10"], bonne: 1, pourquoi: "3 runes d'une taille donnent 1 rune de la taille au-dessus." },
      { q: "Ton objet est presque au maximum : quelle rune choisir ?", r: ["Une rune Ra", "Une petite rune", "Peu importe"], bonne: 1, pourquoi: "Près du maximum, une petite rune pèse peu : moins de pertes et pas de dépassement inutile." }] },

  { id: "resultats", titre: "Ce qui peut arriver", sous: "Les trois résultats d'une rune",
    corps: () => [
      el("p", "fm-intro", "Quand tu passes une rune, il n'y a que trois issues possibles (tous les guides lus s'accordent sur ces trois-là) :"),
      fmBloc("fm-issues",
        fmBloc("fm-issue sc", el("strong", "", "✅ Succès critique"), el("p", "", "La rune passe et rien d'autre ne bouge."), el("p", "fm-ex", "Exemple : Force 40 → 41. Le reste est intact.")),
        fmBloc("fm-issue sn", el("strong", "", "🟡 Succès neutre"), el("p", "", "La rune passe, mais l'objet perd environ le même poids ailleurs (dans une autre ligne, ou dans le reliquat)."), el("p", "fm-ex", "Exemple : Force 40 → 41, mais Sagesse 10 → 9.")),
        fmBloc("fm-issue ec", el("strong", "", "❌ Échec"), el("p", "", "La rune ne passe pas, et l'objet perd quand même du poids."), el("p", "fm-ex", "Exemple : Force reste à 40, et Vitalité 200 → 195."))),
      el("p", "", "Quand l'objet n'a pas de ligne au poids équivalent, la perte peut dépasser le poids de la rune : c'est comme ça que le reliquat se remplit (chapitre suivant)."),
      el("p", "", "Personne ne connaît les vrais pourcentages : ils dépendent du poids de la rune, du niveau de l'objet et de la distance à ses jets maximum. Ce qui est sûr : plus l'objet est proche de son maximum, plus les succès critiques se font rares."),
      fmAttention("Ce qui est retiré en premier lors d'un succès neutre ou d'un échec : une ligne en over ou en exo, avant le reste (Gamosaurus, Tofus, Helleria). Retiens-le pour le chapitre 6."),
      fmRetenir("Succès critique : ça passe, rien ne bouge.", "Succès neutre : ça passe, mais ça coûte ailleurs.", "Échec : ça ne passe pas et ça coûte quand même.")
    ],
    quiz: [{ q: "La rune passe mais la Sagesse baisse : c'est…", r: ["Un succès critique", "Un succès neutre", "Un échec"], bonne: 1, pourquoi: "Ça passe, mais l'objet perd du poids ailleurs : succès neutre." },
      { q: "Un échec, c'est…", r: ["La rune ne passe pas, sans rien perdre", "La rune ne passe pas et l'objet perd du poids", "L'objet est détruit"], bonne: 1, pourquoi: "La rune ne passe pas et retire quand même du poids à l'objet." }] },

  { id: "reliquat", titre: "Le reliquat (le « puits »)", sous: "Le poids mis de côté, ton meilleur allié",
    corps: () => {
      const out = [el("p", "fm-intro", "Quand l'objet perd plus de poids que la rune n'en vaut, la différence n'est pas perdue : elle va dans un réservoir invisible, propre à l'objet. C'est le reliquat, qu'on appelle aussi « puits »."),
        fmBloc("fm-formule", el("span", "", "Reliquat gagné"), el("b", "", "="), el("span", "", "poids perdu"), el("b", "", "−"), el("span", "", "poids de la rune"))];
      let perdu = 30, rune = 10;
      const res = el("div", "fm-resultat-calc"), maj = () => { const r = Math.max(0, perdu - rune); res.replaceChildren(el("span", "", "Reliquat gagné : " + fmNombre(perdu) + " − " + fmNombre(rune) + " = "), el("strong", "", fmNombre(r))); };
      out.push(fmBloc("fm-outil", el("strong", "", "🧮 Essaie"), fmBloc("fm-ligne", el("label", "fm-lab", "Poids perdu par l'objet"), fmNombreChamp(perdu, v => { perdu = v; maj(); }), el("label", "fm-lab", "Poids de la rune"), fmNombreChamp(rune, v => { rune = v; maj(); })), res));
      maj();
      out.push(el("h4", "", "Comment il sert"),
        el("p", "", "Tant que le reliquat couvre le poids d'une rune, cette rune peut passer sans rien retirer aux autres lignes : le jeu puise dans le reliquat à la place. C'est ce qui permet de remonter une caractéristique perdue, ou de tenter un over, sans abîmer le reste."),
        fmBloc("fm-frise", el("div", "", "1. Une rune Ra rate : l'objet perd 30, la rune pesait 10"), el("span", "fm-fleche", "→"), el("div", "", "2. Reliquat : 20"), el("span", "fm-fleche", "→"), el("div", "", "3. Deux runes de poids 10 passent en puisant dans le reliquat"), el("span", "fm-fleche", "→"), el("div", "", "4. Reliquat : 0")),
        el("p", "", "Le reliquat est commun à tout l'objet (pas une réserve par caractéristique). Il garde les décimales (Tofus). Le jeu l'affiche dans l'atelier de forgemagie (Huzounet)."),
        fmAttention("Le reliquat disparaît si l'objet est échangé ou mis en vente (Gamosaurus). Tofus ajoute : s'il est équipé. Il ne bouge pas si tu te déconnectes ou vas acheter des runes. Par sécurité : n'équipe pas et ne déplace pas l'objet en pleine forge."),
        fmDesaccord("Gamosaurus dit qu'il faut d'abord refaire passer la caractéristique perdue pour profiter du reliquat ; Tofus et Huzounet disent que n'importe quelle rune peut l'utiliser."),
        fmRetenir("Reliquat = poids perdu − poids de la rune.", "Il protège tes lignes lors des runes suivantes.", "Il se perd si l'objet change de main (et peut-être s'il est équipé)."));
      return out;
    },
    quiz: [{ q: "L'objet perd 25 de poids avec une rune de poids 5. Reliquat gagné ?", r: ["5", "20", "30"], bonne: 1, pourquoi: "25 − 5 = 20." },
      { q: "Que faire pour garder le reliquat ?", r: ["Échanger l'objet à un ami", "Ne pas déplacer ni équiper l'objet pendant la forge", "Se déconnecter"], bonne: 1, pourquoi: "Échange et vente le font disparaître ; certains guides citent aussi l'équipement. La déconnexion ne change rien." }] },

  { id: "over", titre: "Over et exo", sous: "Dépasser le maximum, ajouter une ligne",
    corps: () => {
      const out = [el("p", "fm-intro", "Un « over », c'est dépasser le jet maximal d'une ligne. Un « exo » (exotique), c'est ajouter une caractéristique que l'objet n'a pas du tout. Les deux se font avec les mêmes runes, mais c'est beaucoup plus difficile."),
        el("h4", "", "La limite de 101"),
        el("p", "", "Une ligne en over ne peut pas dépasser 101 de poids. Si son jet maximal pèse déjà plus de 101, aucun over n'est possible sur elle (Gamosaurus, Tofus, Huzounet, Helleria)."),
        fmBloc("fm-formule", el("span", "", "Valeur maximale d'une ligne en over"), el("b", "", "≈"), el("span", "", "101"), el("b", "", "÷"), el("span", "", "poids d'un point"))];
      if (!fmPret()) out.push(fmBesoinDonnees());
      else {
        const t = el("table", "fm-mini large"), th = document.createElement("tr");
        th.append(el("th", "", "Caractéristique"), el("th", "", "Poids d'un point"), el("th", "", "Valeur maximale de la ligne"));
        t.append(th);
        FM_CARACS_EXEMPLE.filter(id => fmEffet(id)).forEach(id => {
          const w = fmPoidsPoint(id), tr = document.createElement("tr"), td = el("td", "fm-mini-nom");
          td.style.setProperty("--teinte", fmTeinte(id)); td.append(fmIconeCarac(id), document.createTextNode(fmNom(id)));
          tr.append(td, el("td", "", fmNombre(w)), el("td", "", String(Math.floor(101 / w + 1e-6))));
          t.append(tr);
        });
        out.push(t, el("p", "note", "Calculé avec les poids du jeu : par exemple 101 ÷ 0,2 = 505 Vitalité, comme dans l'exemple de Gamosaurus. Pour le PA (poids 100), la ligne ne peut donc pas dépasser 1 PA : un objet qui a déjà 1 PA ne peut pas en avoir un 2e, et un objet sans PA peut en recevoir un seul en exo."));
      }
      out.push(fmDesaccord("Tofus (et une partie des guides) ajoute que l'over et l'exo d'un même objet ne peuvent pas dépasser 101 à eux tous ; Huzounet parle d'une limite par caractéristique. Dans le doute, vise un seul over ou exo par objet."),
        el("h4", "", "Les exos PA, PM, PO"),
        el("p", "", "Un exo PA ou PM réussit en succès critique environ une fois sur cent : c'est le seul chiffre que tous les guides donnent. Il faut prévoir beaucoup de runes (et de reliquat)."),
        el("p", "", "Un personnage ne profite que d'un exo PA, d'un exo PM et d'un exo PO à la fois, même s'il en porte plusieurs (Gamosaurus, guide officiel de DOFUS Touch)."),
        fmAttention("En cas de succès neutre ou d'échec, une ligne en over ou en exo est retirée avant les autres. Passe donc toujours la rune d'over ou d'exo en DERNIER, quand tout le reste est comme tu le veux."),
        el("h4", "", "Rune de transcendance"),
        el("p", "", "Elle ajoute une dernière caractéristique à coup sûr, mais bloque ensuite toute forgemagie sur l'objet, et ne se pose pas sur un objet déjà en over ou en exo (Gamosaurus)."),
        fmRetenir("Over : dépasser le max. Exo : ajouter une ligne absente.", "Une ligne en over ne dépasse pas 101 de poids.", "Exo PA / PM : environ 1 %.", "La rune d'over ou d'exo se passe en dernier."));
      return out;
    },
    quiz: [{ q: "Le poids d'un point de Force est 1. Jusqu'où une ligne de Force peut-elle monter en over ?", r: ["Environ 50", "Environ 101", "Sans limite"], bonne: 1, pourquoi: "101 ÷ 1 = 101." },
      { q: "Quand passer la rune qui fait l'over ou l'exo ?", r: ["En premier", "En dernier", "Au milieu"], bonne: 1, pourquoi: "C'est la première ligne retirée en cas de succès neutre ou d'échec : on la place quand tout le reste est fini." }] },

  { id: "methode", titre: "La méthode pas à pas", sous: "Ce qu'il faut faire, dans l'ordre",
    corps: () => [
      el("p", "fm-intro", "Voici une méthode simple, tirée des conseils des guides, pour améliorer un objet sans t'y perdre :"),
      (() => { const o = el("ol", "fm-methode"); [
        ["Choisis ton objectif", "Note les jets que tu veux (ex. : Force au maximum, Vitalité au maximum). Décide ce qui compte peu (ex. : Prospection) : ce sera ta ligne « tampon »."],
        ["Garde une ligne tampon", "Une petite caractéristique de faible poids que tu acceptes de perdre : en cas de succès neutre, c'est souvent elle qui encaisse (Tofus)."],
        ["Remonte d'abord les lignes lourdes", "Commence par les caractéristiques qui pèsent le plus, quand l'objet est encore loin de son maximum (Tofus)."],
        ["Grosses runes, puis petites", "Ra ou Pa tant que la ligne est loin de son maximum, petites runes à l'approche."],
        ["Surveille le journal", "Après chaque rune : qu'est-ce qui a bougé ? Le reliquat a-t-il monté ? Note-le (l'onglet « À toi de jouer » t'aide à compter)."],
        ["Profite du reliquat", "Quand un échec a rempli le reliquat, c'est le moment de remonter ce qui a baissé."],
        ["Over ou exo en dernier", "Seulement quand tout le reste est terminé, et de préférence avec du reliquat."],
        ["Ne touche pas à l'objet entre-temps", "Ne l'équipe pas, ne l'échange pas, ne le mets pas en vente avant d'avoir fini."]
      ].forEach(([t, d], i) => { const li = el("li", ""); li.append(el("span", "fm-num", String(i + 1)), fmBloc("", el("strong", "", t), el("p", "", d))); o.append(li); }); return o; })(),
      fmAstuce("Entraîne-toi d'abord sur un objet bon marché de bas niveau : les runes coûtent peu et tu comprendras vite comment le reliquat se remplit."),
      fmRetenir("Objectif clair et ligne tampon.", "Lourd d'abord, grosses puis petites runes.", "Over ou exo à la fin.")
    ],
    quiz: [{ q: "À quoi sert la ligne « tampon » ?", r: ["À encaisser les pertes à la place des lignes importantes", "À ajouter un PA", "À rien"], bonne: 0, pourquoi: "C'est une petite ligne qu'on accepte de perdre." },
      { q: "Par quoi commencer ?", r: ["L'exo PA", "Les caractéristiques les plus lourdes", "La ligne tampon"], bonne: 1, pourquoi: "On remonte d'abord ce qui pèse le plus, l'over ou l'exo à la fin." }] },

  { id: "exemple", titre: "Exemple sur un vrai objet", sous: "Ce qu'il te faut pour le monter au maximum",
    corps: () => {
      const out = [el("p", "fm-intro", "Choisis un objet : Compagnon te montre, ligne par ligne, son jet maximal, le poids que ça représente, jusqu'où l'over est possible, et les runes à prévoir au minimum (si toutes passaient du premier coup).")];
      if (!fmPret()) { out.push(fmBesoinDonnees()); return out; }
      const f = fmEtat();
      let id = f.exemple || 0;
      const champ = document.createElement("input"); champ.type = "search"; champ.className = "fm-champ"; champ.placeholder = "Nom d'un objet (ex. : Coiffe du Bouftou)";
      const res = el("div", "fm-resultats"), zone = el("div", "");
      const montrer = () => {
        const o = id && bibliothequeEquip.objets[id];
        if (!o) { zone.replaceChildren(); return; }
        const lignes = fmLignes({ e: o.e }).filter(l => !l.exo), t = el("table", "fm-table"), th = document.createElement("tr");
        ["Caractéristique", "Jet", "Poids au max", "Over possible jusqu'à", "Runes à prévoir depuis le minimum"].forEach(x => th.append(el("th", "", x)));
        t.append(th);
        lignes.forEach(l => {
          const w = fmPoidsPoint(l.id), tr = document.createElement("tr"), nom = el("td", "fm-nom");
          tr.style.setProperty("--teinte", fmTeinte(l.id));
          nom.append(fmIconeCarac(l.id), el("span", "fm-nom-texte", fmNom(l.id)));
          const maxOver = Math.floor(101 / w + 1e-6), over = l.max * w >= 101 ? "pas d'over (déjà au-delà de 101)" : maxOver + " (soit +" + (maxOver - l.max) + ")";
          /* runes au minimum pour aller du jet minimal au jet maximal : les plus grosses d'abord, sans dépasser */
          let reste = l.max - l.min; const besoin = [];
          fmRunesDe(l.id).slice().sort((a, b) => b.poids - a.poids).forEach(r => { const v = r.e.find(x => x[0] === l.id)[1]; const n = Math.floor(reste / v); if (n > 0) { besoin.push([r, n]); reste -= n * v; } });
          const runes = el("div", "fm-runes");
          besoin.forEach(([r, n]) => { const p = fmPuceRune(r, l.id); p.prepend(document.createTextNode(n + " × ")); runes.append(p); });
          if (!besoin.length) runes.append(el("span", "note", l.max === l.min ? "jet fixe" : "—"));
          const tdR = document.createElement("td"); tdR.append(runes);
          tr.append(nom, el("td", "", l.min === l.max ? String(l.max) : l.min + " à " + l.max), el("td", "", fmNombre(l.max * w)), el("td", "", over), tdR);
          t.append(tr);
        });
        const total = lignes.reduce((s, l) => s + l.max * fmPoidsPoint(l.id), 0);
        const tete = el("div", "fm-objet-tete"), img = iconeObjet(o.img); img.classList.add("fm-objet-img");
        const n = el("div", ""); n.append(el("h3", "", o.n), el("span", "fm-niveau", "Niveau " + o.l + " · poids maximal " + fmNombre(total)));
        tete.append(img, n);
        const vers = el("button", "bouton", "Forger cet objet dans « À toi de jouer »"); vers.type = "button";
        vers.addEventListener("click", () => { etat.forge = Object.assign(fmEtat(), { objet: Number(id), jets: {}, exos: [], journal: [], base: null }); sauver(); fmOnglet = "forge"; afficherForgemagie(); });
        zone.replaceChildren(tete, t, el("p", "note", "« Runes à prévoir » est un minimum théorique : en vrai, il en faudra plus, à cause des succès neutres et des échecs."), vers);
      };
      champ.addEventListener("input", () => {
        const q = norm(champ.value.trim()); res.replaceChildren();
        if (q.length < 2) return;
        Object.entries(bibliothequeEquip.objets).filter(([, x]) => norm(x.n).includes(q) && fmLignes({ e: x.e }).length).sort((a, b) => a[1].l - b[1].l).slice(0, 10).forEach(([k, x]) => {
          const b = el("button", "fm-resultat"); b.type = "button";
          const im = iconeObjet(x.img); im.classList.add("fm-res-img");
          b.append(im, el("span", "", x.n), el("small", "", "niv. " + x.l));
          b.addEventListener("click", () => { id = Number(k); fmEtat().exemple = id; sauver(); res.replaceChildren(); champ.value = ""; montrer(); });
          res.append(b);
        });
      });
      if (!id) { const k = Object.keys(bibliothequeEquip.objets).find(k => bibliothequeEquip.objets[k].n === "Coiffe du Bouftou"); if (k) id = Number(k); }
      out.push(fmBloc("fm-outil", champ, res), zone);
      montrer();
      return out;
    },
    quiz: [{ q: "Les « runes à prévoir » affichées, c'est…", r: ["Le nombre exact qu'il faudra", "Un minimum, si tout passait du premier coup", "Un maximum"], bonne: 1, pourquoi: "Les succès neutres et les échecs demandent des runes en plus." }] },

  { id: "brisage", titre: "Obtenir des runes : le brisage", sous: "Transformer des objets en runes",
    corps: () => [
      el("p", "fm-intro", "Les runes s'achètent à l'hôtel des ventes, ou s'obtiennent en brisant des objets dans le concasseur d'un atelier de forgemagie."),
      el("h4", "", "Ce qui compte"),
      el("p", "", "Le nombre de runes dépend des caractéristiques de l'objet brisé, de son niveau et d'un taux propre à l'objet. Ce taux baisse quand beaucoup de joueurs brisent le même objet et remonte quand il est délaissé (Gamosaurus, Huzounet). Il n'y a pas de formule publique fiable du nombre exact."),
      el("h4", "", "Le focus"),
      el("p", "", "Sans focus, tu obtiens des runes de toutes les caractéristiques de l'objet. Avec un focus sur une caractéristique, tu n'obtiens que les siennes, mais davantage (Gamosaurus, Huzounet)."),
      fmAstuce("Huzounet conseille le focus quand une caractéristique vaut nettement plus cher que les autres (au moins deux fois plus cher par point de poids)."),
      fmRetenir("Brisage = objets transformés en runes.", "La quantité varie selon l'objet et son taux du moment.", "Focus = une seule caractéristique, en plus grande quantité.")
    ],
    quiz: [{ q: "Le focus sert à…", r: ["Obtenir uniquement les runes d'une caractéristique, en plus grand nombre", "Réparer l'objet", "Doubler le reliquat"], bonne: 0, pourquoi: "On choisit une caractéristique et on n'obtient que ses runes, mais davantage." }] },

  { id: "erreurs", titre: "Les erreurs à éviter", sous: "Ce qui coûte cher aux débutants",
    corps: () => [
      (() => { const g = el("div", "fm-erreurs"); [
        ["Passer l'exo en premier", "Il saute au premier succès neutre ou échec. Toujours à la fin."],
        ["Équiper ou échanger l'objet en pleine forge", "Le reliquat peut disparaître."],
        ["Utiliser une rune Ra près du maximum", "Elle pèse lourd : risque de pertes et de dépassement inutile."],
        ["Ne pas lire le journal", "Tu ne sais plus où est parti le poids, ni ce que vaut ton reliquat."],
        ["Vouloir tout au maximum", "Accepte une ligne tampon : c'est elle qui protège les autres."],
        ["Se lancer sur un objet cher", "Entraîne-toi sur des objets de bas niveau d'abord."],
        ["Mal cliquer en mode avancé", "Gamosaurus conseille la prudence : une rune passée par erreur ne se rattrape pas."]
      ].forEach(([t, d]) => g.append(fmBloc("fm-erreur", el("strong", "", "✗ " + t), el("p", "", d)))); return g; })(),
      el("p", "fm-intro", "Tu as fini le tutoriel ! Passe à « À toi de jouer » pour suivre ta prochaine forge rune par rune.")
    ],
    quiz: [{ q: "Tu viens de rater une Ra et ton reliquat a monté. Que fais-tu ?", r: ["J'équipe l'objet pour voir", "Je remonte ce qui a baissé tant que le reliquat le couvre", "Je vends l'objet"], bonne: 1, pourquoi: "C'est le bon moment pour profiter du reliquat, sans déplacer l'objet." }] }
];

/* ── Affichage du tutoriel ── */
function fmTutoriel() {
  const f = fmEtat(), lus = new Set(f.lus || []);
  let n = Math.max(0, Math.min(FM_CHAPITRES.length - 1, Number(f.chap) || 0));
  const ch = FM_CHAPITRES[n];
  const grille = el("div", "fm-tuto");
  /* sommaire */
  const som = el("nav", "carte fm-sommaire");
  const fait = FM_CHAPITRES.filter(c => lus.has(c.id)).length;
  const barre = el("div", "fm-progression"), plein = el("span", ""); plein.style.width = Math.round(100 * fait / FM_CHAPITRES.length) + "%"; barre.append(plein);
  som.append(el("strong", "fm-som-titre", "Tutoriel"), el("span", "note", fait + " / " + FM_CHAPITRES.length + " chapitres terminés"), barre);
  FM_CHAPITRES.forEach((c, i) => {
    const b = el("button", "fm-som-ligne" + (i === n ? " actif" : "") + (lus.has(c.id) ? " lu" : "")); b.type = "button";
    b.append(el("span", "fm-num", lus.has(c.id) ? "✓" : String(i + 1)), fmBloc("", el("strong", "", c.titre), el("small", "", c.sous)));
    b.addEventListener("click", () => { f.chap = i; sauver(); afficherForgemagie(); });
    som.append(b);
  });
  const jouer = el("button", "fm-som-ligne jouer"); jouer.type = "button";
  jouer.append(el("span", "fm-num", "▶"), fmBloc("", el("strong", "", "À toi de jouer"), el("small", "", "Suis ta forge rune par rune")));
  jouer.addEventListener("click", () => { fmOnglet = "forge"; afficherForgemagie(); });
  som.append(jouer);
  /* chapitre */
  const art = el("article", "carte fm-chapitre");
  art.style.setProperty("--teinte", ["#e0a43f", "#3f8fe0", "#4caf50", "#e05c8a", "#9b6ee0", "#e0583f", "#2fb5a5", "#d9822b", "#5c9be6", "#c9a227"][n % 10]);
  const tete = el("header", "fm-chap-tete");
  tete.append(el("span", "fm-chap-num", "Chapitre " + (n + 1) + " / " + FM_CHAPITRES.length), el("h3", "", ch.titre), el("p", "", ch.sous));
  art.append(tete, ...ch.corps());
  /* quiz */
  const quiz = fmBloc("fm-quiz", el("strong", "fm-quiz-titre", "🎯 Petit quiz"));
  let bonnes = 0;
  const verdict = el("p", "fm-quiz-verdict");
  ch.quiz.forEach((x, qi) => {
    const bloc = fmBloc("fm-question", el("p", "fm-q", (qi + 1) + ". " + x.q)), rep = el("div", "fm-reponses"), expl = el("p", "fm-pourquoi");
    let repondu = false;
    x.r.forEach((t, ri) => {
      const b = el("button", "fm-reponse", t); b.type = "button";
      b.addEventListener("click", () => {
        if (repondu) return; repondu = true;
        const ok = ri === x.bonne; if (ok) bonnes++;
        b.classList.add(ok ? "bonne" : "mauvaise");
        if (!ok) rep.children[x.bonne].classList.add("bonne");
        expl.textContent = (ok ? "Bravo ! " : "Pas tout à fait. ") + x.pourquoi;
        if ([...quiz.querySelectorAll(".fm-reponses")].every(r => r.querySelector(".bonne"))) {
          verdict.textContent = bonnes === ch.quiz.length ? "Parfait, chapitre terminé ✓" : bonnes + " / " + ch.quiz.length + " : chapitre terminé quand même, relis si besoin.";
          if (!lus.has(ch.id)) { f.lus = [...lus, ch.id]; sauver(); setTimeout(afficherForgemagie, 1600); }
        }
      });
      rep.append(b);
    });
    bloc.append(rep, expl); quiz.append(bloc);
  });
  quiz.append(verdict);
  art.append(quiz);
  /* navigation */
  const nav = el("div", "fm-chap-nav");
  const prec = el("button", "bouton-petit", "← Précédent"); prec.type = "button"; prec.disabled = n === 0;
  prec.addEventListener("click", () => { f.chap = n - 1; sauver(); afficherForgemagie(); document.getElementById("forgemagie").scrollTop = 0; });
  const suiv = el("button", "bouton", n === FM_CHAPITRES.length - 1 ? "À toi de jouer →" : "Suivant →"); suiv.type = "button";
  suiv.addEventListener("click", () => {
    if (!lus.has(ch.id)) { f.lus = [...lus, ch.id]; }
    if (n === FM_CHAPITRES.length - 1) fmOnglet = "forge"; else f.chap = n + 1;
    sauver(); afficherForgemagie();
  });
  nav.append(prec, suiv);
  art.append(nav);
  /* sources */
  const src = el("details", "fm-sources"), sum = document.createElement("summary");
  sum.textContent = "Sources et crédits";
  src.append(sum, el("p", "note", "Poids et runes : données du jeu via DofusDB. Règles : recoupées dans ces guides publics (reformulées, merci à leurs auteurs). Elles datent pour la plupart de Dofus 2 : vérifie en jeu si quelque chose a changé."));
  const ul = el("ul", "");
  FM_SOURCES.forEach(([t, u]) => { const li = el("li", ""), a = el("a", "", t); a.href = "#"; a.title = u; a.addEventListener("click", ev => { ev.preventDefault(); copierTexte(u).then(() => { a.textContent = t + " (adresse copiée)"; }); }); li.append(a); ul.append(li); });
  src.append(ul);
  art.append(src);
  grille.append(som, art);
  return [grille];
}
