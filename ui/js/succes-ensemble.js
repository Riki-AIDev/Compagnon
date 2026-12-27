/* Succès d'un donjon : lesquels se font dans le même combat ? Sans page ni réseau (utilisable dans node).
   D'après les données du jeu, tous les challenges d'un boss s'activent dès qu'il est dans le combat (critère « GM>0,<boss>,1&Gm=d ») : ce qui sépare deux succès,
   c'est donc leur règle. « non » = les deux règles se contredisent ; « dur » = possible, mais une seule action doit satisfaire les deux
   (pour les placements : couples que le jeu déclare incompatibles quand il tire lui-même les challenges). Rien n'a été essayé en jeu. */
import { SORTS_DONJONS } from "./donnees-sorts-donjons.js";

export const SuccesEnsemble = (() => {
  /* règle d'un succès, lue dans son critère */
  const REGLES = [[/^TM=1,0/, "zombie"], [/^TM=m/, "nomade"], [/^Tm<1/, "statue"], [/^TD<2,hc0,e1/, "hardi"], [/^TD>1,hc0,e1/, "prudent"], [/^TD<2,hc0,hc0/, "collant"], [/^TD>1,hc0,hc0/, "misanthrope"],
    [/^SW</, "blitz"], [/^Sd!0/, "propres"], [/^SF=1/, "focus"], [/^SO=/, "duel"], [/^Tc=0/, "mystique"], [/^CK#/, "premier"], [/^Ck#/, "dernier"]];
  function regle(s) {
    const c = s.defi; if (!c) return "base";
    const k = c.critere || "", t = c.description || "";
    if (/^ST</.test(k)) return /2 personnages maximum/.test(t) ? "duo" : /3 personnages maximum/.test(t) ? "trio" : "chrono";
    if (/4 personnages minimum/.test(t)) return "compagnon";
    if (c.nom === "Barbare") return "barbare";
    if (/^Tuer .*en dernier/.test(t)) return "dernier";
    const r = REGLES.find(x => x[0].test(k)); return r ? r[1] : "autre";
  }
  /* couples de règles : [a, b, contradictoire ?, pourquoi] */
  const PLACE = "une seule place doit remplir deux conditions";
  const COUPLES = [
    ["duo", "compagnon", 1, "2 personnages au plus d'un côté, 4 au moins de l'autre"], ["trio", "compagnon", 1, "3 personnages au plus d'un côté, 4 au moins de l'autre"],
    ["hardi", "prudent", 1, "finir au contact d'un ennemi, ou jamais"], ["collant", "misanthrope", 1, "finir au contact d'un allié, ou jamais"],
    ["premier", "dernier", 1, "le même ennemi ne peut pas tomber en premier et en dernier"],
    ["barbare", "propres", 1, "achever à l'arme, ou sans aucune attaque directe"], ["barbare", "mystique", 1, "achever à l'arme, ou ne frapper qu'aux sorts"],
    ["zombie", "nomade", 1, "un seul PM par tour, ou tous (sauf avec exactement 1 PM)"],
    ["zombie", "statue", 0, "dépenser 1 PM et finir sur sa case de départ : il faut être ramené par un échange, une poussée ou une téléportation"],
    ["statue", "nomade", 0, "dépenser tous ses PM et revenir sur sa case de départ"],
    ["statue", "hardi", 0, "la case est figée : c'est à l'ennemi d'être au contact"], ["statue", "prudent", 0, "la case est figée : c'est à l'ennemi d'être écarté"],
    ["statue", "collant", 0, "la case est figée : les alliés doivent déjà se toucher"], ["statue", "misanthrope", 0, "la case est figée : les alliés doivent déjà être séparés"],
    ["hardi", "collant", 0, PLACE], ["hardi", "misanthrope", 0, PLACE], ["prudent", "collant", 0, PLACE], ["prudent", "misanthrope", 0, PLACE],
    ["blitz", "duel", 0, "un seul personnage doit achever l'ennemi avant son tour"], ["blitz", "propres", 0, "achever avant le tour de l'ennemi, sans attaque directe"]
  ];
  /* succès « Spécial » dont la règle touche celle d'un autre succès : { succès: [[règle, contradictoire ?, pourquoi]] }, lus un par un */
  const SPECIAUX = {
    6156: [["collant", 1, "deux personnages au contact sont forcément en ligne"]],
    6159: [["premier", 1, "le Coffre des Forgerons doit être achevé en dernier"]],
    6160: [["premier", 1, "le Corailleur Magistral doit être achevé en dernier"]],
    6161: [["propres", 0, "les dommages de poussée, interdits ici, ne peuvent plus servir à achever"]],
    6170: [["collant", 0, "aucun allié à 3 cases ou moins en frappant, puis au contact en fin de tour"]],
    6175: [["hardi", 0, "aucun ennemi à 3 cases ou moins en frappant, puis au contact en fin de tour"]],
    6187: [["premier", 1, "le Rat Noir ne doit rien subir avant la mort des autres"]],
    6192: [["premier", 1, "Skeunk ne doit rien subir avant la mort des poupées"]],
    6195: [["duel", 0, "un seul personnage peut frapper le Blop Multicolore Royal, les autres attendent"], ["dernier", 1, "le Blop Multicolore Royal doit tomber en premier"]],
    689: [["duo", 0, "chaque action ne sert qu'une fois du combat : à deux, on en a vite épuisé"]],
    6212: [["statue", 0, "sans changer de case, c'est au glyphe et aux ennemis de venir à toi"]],
    6234: [["barbare", 0, "les Zombis s'achèvent à plus de 5 cases : il faut une arme à très longue portée"]],
    6257: [["dernier", 1, "Misère doit être achevée en premier"]],
    6272: [["premier", 0, "le Demi Papa Nowel doit aussi tomber sans toucher au Papa Nowel : ordre à vérifier en jeu"]],
    8840: [["collant", 0, "la case de l'ennemi achevé doit aussi toucher un allié"], ["hardi", 0, PLACE]]
  };
  const lien = (a, b) => {                                    // null, ou { non, dur, t }
    const x = regle(a), y = regle(b);
    const c = COUPLES.find(k => (k[0] === x && k[1] === y) || (k[0] === y && k[1] === x)); if (c) return { non: !!c[2], t: c[3] };
    const s = (SPECIAUX[a.id] || []).find(k => k[0] === y) || (SPECIAUX[b.id] || []).find(k => k[0] === x); return s ? { non: !!s[1], t: s[2] } : null;
  };
  /* le moins de combats possible ; un couple « dur » coûte « prix » combats */
  function partager(l, prix) {
    const L = l.map(a => l.map(b => lien(a, b))), R = l.map(regle); let mieux = null;
    (function placer(i, g, cout) {
      if (mieux && cout + g.length * 100 >= mieux.c) return;
      if (i === l.length) {                                   // à nombre égal, le combat à 2 ou 3 garde le moins de succès possible
        const plus = g.reduce((n, x) => n + (x.some(j => /^(duo|trio)$/.test(R[j])) ? x.length : 0), 0), c = cout + g.length * 100 + plus;
        if (!mieux || c < mieux.c) mieux = { c, g: g.map(x => x.slice()) }; return;
      }
      for (const x of g) {
        let c = 0; for (const j of x) { const k = L[i][j]; if (k) c += k.non ? Infinity : prix; }
        if (c < Infinity) { x.push(i); placer(i + 1, g, cout + c); x.pop(); }
      }
      g.push([i]); placer(i + 1, g, cout); g.pop();
    })(0, [], 0);
    return mieux.g.map(x => x.map(i => l[i]));
  }
  /* donjons à plusieurs boss : chaque boss a son combat */
  function parBoss(tous) {
    const g = []; let boss = null;
    for (const s of tous) {
      const c = s.defi && s.defi.cibleId;
      if (!g.length || (!s.defi && g[g.length - 1].defis)) { g.push({ l: [], defis: 0 }); boss = null; }
      else if (c && boss && c !== boss) { g.push({ l: [], defis: 0 }); }
      if (c) boss = c; if (s.defi) g[g.length - 1].defis++;
      g[g.length - 1].l.push(s);
    }
    return g.map(x => x.l);
  }
  /* ce que les sorts des monstres changent pour une règle */
  const cite = l => l.map(([m, s]) => m + " (" + s + ")").join(", ");
  function attention(id, regles) {
    const m = SORTS_DONJONS[id] || {}, o = [], a = (...r) => r.some(x => regles.has(x));
    if (m.pm && a("zombie")) o.push("Zombie : il te faut au moins 1 PM, et certains monstres en retirent : " + cite(m.pm) + ".");
    if (m.depl && a("statue")) o.push("Statue : être déplacé hors de ton tour ne compte pas, seule compte ta case de début de tour. Monstres qui déplacent : " + cite(m.depl) + ".");
    if (m.depl && a("hardi", "prudent", "collant", "misanthrope")) o.push("Garde des PM pour te replacer avant la fin de ton tour. Monstres qui déplacent : " + cite(m.depl) + ".");
    if (m.soin && a("blitz")) o.push("Blitzkrieg : un ennemi soigné tient plus longtemps. Soins possibles : " + cite(m.soin) + ".");
    if (m.inv && a("blitz", "focus")) o.push("Des invocations arrivent en cours de combat : " + cite(m.inv) + ".");
    if (m.inv && !a("blitz", "focus") && a("duo", "trio", "chrono")) o.push("Le nombre de tours est limité : ne te disperse pas sur les invocations de " + cite(m.inv) + ".");
    return o;
  }
  /* tous = succès du donjon ; reste = ceux à faire. Renvoie null si le calcul n'apporte rien (un seul succès, ou paliers sans challenge) */
  function calculer(id, tous, reste) {
    const voulu = new Set(reste.map(s => s.id)); if (!reste.some(s => s.defi) || reste.length < 2) return null;
    const combats = [], separes = []; let mini = 0;
    for (const boss of parBoss(tous)) {
      const l = boss.filter(s => voulu.has(s.id)); if (!l.length) continue;
      const defis = l.filter(s => s.defi), g = defis.length ? partager(defis, 150) : [[]];
      mini += defis.length ? partager(defis, 1).length : 1;
      g[0].unshift(...l.filter(s => !s.defi));                // « vaincre le boss » se valide avec n'importe lequel
      g.forEach(x => { const r = new Set(x.map(regle)); combats.push({ succes: x, equipe: r.has("duo") ? "2 personnages au plus" : r.has("trio") ? "3 personnages au plus" : r.has("compagnon") ? "4 personnages au moins, dont un compagnon" : "", petit: (r.has("duo") || r.has("trio")) && x.filter(s => s.defi).length > 1, notes: attention(id, r) }); });
      defis.forEach((a, i) => defis.slice(i + 1).forEach(b => { const k = lien(a, b); if (k) separes.push({ a, b, ...k }); }));
    }
    return { combats, separes, mini };
  }
  return { regle, lien, calculer, parBoss, COUPLES, SPECIAUX };
})();
