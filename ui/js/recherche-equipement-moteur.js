/* ═══ Recherche d'un équipement : compose des stuffs complets pour un niveau, des éléments et des minimums voulus ═══
   Sans page ni réseau (utilisable dans node). Les combinaisons sont trop nombreuses pour être toutes essayées : la recherche part de plusieurs équipements,
   change un objet ou pose plusieurs pièces d'une panoplie, garde ce qui améliore (recuit simulé), puis essaie tous les objets un emplacement après l'autre.
   Le résultat est donc un très bon équipement, sans garantie que ce soit LE meilleur. Même graine et mêmes demandes = même résultat.

   La note compare les équipements entre eux, ce n'est pas un chiffre du jeu :
   - frappe : dégâts moyens d'un sort de référence dans les éléments choisis (caractéristique, Puissance, dommages fixes, critiques, % aux sorts et à l'arme de trait ou de mêlée) ;
   - tenue : points de vie divisés par la part de dégâts reçue (résistances en % limitées à 50, puis fixes) ;
   - PA, PM et portée comptent jusqu'aux limites du jeu (12, 6 et 6).
   Les effets spéciaux écrits en toutes lettres (ceux de beaucoup de Dofus) ne sont pas comptés : aucune donnée ne les chiffre.
   Forgemagie : rien n'est supposé, sauf ce que l'appelant ajoute dans « plus ». */
import { Equipement } from "./equipement-moteur.js";

export const RechercheEquipement = (() => {
  const E = Equipement, SLOTS = E.EMPLACEMENTS, N = SLOTS.length, TAILLE = 200, PRYSMARADITE = 217;
  const BUTS = { degats: { nom: "Dégâts", frappe: .8, tenue: .2 }, equilibre: { nom: "Équilibré", frappe: .55, tenue: .45 }, resistance: { nom: "Résistance", frappe: .25, tenue: .75 } };
  const LIMITES = { 1: 12, 23: 6, 19: 6 };                         // PA, PM, portée : au-delà, le jeu n'en tient pas compte
  const DOMMAGES = { 10: 88, 15: 89, 13: 90, 14: 91 }, RESISTANCES = [[37, 58], [33, 54], [34, 55], [35, 56], [36, 57]];
  const MENUS = [[18, .0005], [27, .0003], [28, .0003], [78, .0003], [79, .0003], [44, .000005], [48, .00005]];      // départage deux équipements presque égaux
  const hasard = graine => { let a = graine >>> 0; return () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; };

  /* dégâts moyens du sort de référence */
  function frappe(t, elements, niveau) {
    const base = 10 + .15 * niveau, p = Math.max(0, Math.min(100, 10 + (t[18] || 0))) / 100;
    let somme = 0;
    for (const c of elements) {
      const k = 1 + Math.max(0, (t[c] || 0) + (t[25] || 0)) / 100, fixe = (t[16] || 0) + (t[DOMMAGES[c]] || 0);
      somme += Math.max(1, (1 - p) * (base * k + fixe) + p * (1.2 * base * k + fixe + (t[86] || 0)));
    }
    return somme / elements.length * Math.max(.1, 1 + ((t[123] || 0) + ((t[120] || 0) + (t[125] || 0)) / 2) / 100);
  }
  /* dégâts qu'il faut subir pour tomber, à parts égales dans les cinq éléments */
  function tenue(t, niveau) {
    const coup = 10 + 1.2 * niveau; let recu = 0;
    for (const [pc, fixe] of RESISTANCES) recu += Math.max(1, coup - (t[fixe] || 0)) * (1 - Math.min(50, t[pc] || 0) / 100);
    return Math.max(50, t.pv) * coup * RESISTANCES.length / recu;
  }

  /* ce qu'une condition permet avant toute recherche : false = impossible à ce niveau, null = Compagnon ne peut pas vérifier (quête, métier, classe…), true = ne dépend que du stuff */
  function possible(n, niveau) {
    if (!n) return true;
    if (n.op) { const g = possible(n.g, niveau), d = possible(n.d, niveau); return n.op === "&" ? (g === false || d === false ? false : g && d ? true : null) : (g === true || d === true ? true : g === false && d === false ? false : null); }
    if (n.code === "PL") return E.comparer(niveau, n.cmp, Number(n.val));
    return n.code === "pk" || n.code[0] === "C" && !!E.CRITERES[n.code[1].toUpperCase()] ? true : null;
  }
  /* condition remplie ? Les minimums se vérifient sans l'objet lui-même ; les maximums (« PA < 12 »), sans lui et avec lui */
  function remplie(n, x, sans, plein, bonus) {
    if (n.op) return n.op === "&" ? remplie(n.g, x, sans, plein, bonus) && remplie(n.d, x, sans, plein, bonus) : remplie(n.g, x, sans, plein, bonus) || remplie(n.d, x, sans, plein, bonus);
    const v = Number(n.val);
    if (n.code === "PL") return E.comparer(x.niveau, n.cmp, v);
    if (n.code === "pk") return E.comparer(bonus, n.cmp, v);
    const crit = n.code[0] === "C" && E.CRITERES[n.code[1].toUpperCase()];
    if (!crit) return true;                                        // à vérifier par le joueur : signalé dans le résultat
    if (n.code[1] === n.code[1].toLowerCase()) return E.comparer((x.base[crit[0]] || 0) + (x.parcho[crit[0]] || 0), n.cmp, v);
    return E.comparer(sans[crit[0]], n.cmp, v) && (n.cmp !== "<" || E.comparer(plein[crit[0]], n.cmp, v));
  }

  /* points de caractéristiques pas encore répartis : dans les éléments choisis, ou en Vitalité pour un stuff résistant */
  function repartir(s, elements, but) {
    const base = { ...s.base }, cibles = but === "resistance" ? [11] : elements;
    let reste = Math.max(0, E.pointsRestants(s));
    cibles.forEach((c, i) => {
      const part = Math.floor(reste / (cibles.length - i)), deja = E.coutTotal(c, base[c] || 0, s.classe), v = E.valeurPourPoints(c, deja + part, s.classe);
      reste -= E.coutTotal(c, v, s.classe) - deja;
      if (v) base[c] = v;
    });
    return base;
  }

  /* demande → tout ce que la recherche relit des centaines de milliers de fois, sous forme de tableaux */
  function preparer(d) {
    const { b, s } = d, x = { ...d, niveau: s.niveau, base: s.base, parcho: s.parcho, but: BUTS[d.but] || BUTS.equilibre, elements: d.elements && d.elements.length ? d.elements : E.ELEMENTS };
    const lignes = (effets, jet) => { const t = {}; E.ajouterEffets(b, t, effets, jet); return Object.entries(t).map(([c, v]) => [Number(c), v]).filter(([c, v]) => c > 0 && c < TAILLE && v); };
    x.depart = new Float64Array(TAILLE);
    [E.depart(s), d.plus || {}].forEach(l => Object.entries(l).forEach(([c, v]) => { if (c > 0 && c < TAILLE) x.depart[c] += v; }));
    x.mini = Object.entries(d.mini || {}).map(([c, v]) => [c === "pv" ? c : Number(c), Number(v)]).filter(m => m[1] > 0);
    const exclus = new Set((d.exclus || []).map(Number)), fixes = d.fixes || {}, gardes = new Set(Object.values(fixes).map(Number));
    x.objets = []; x.rang = new Map(); x.parCat = {}; x.panos = new Map();
    Object.entries(b.objets).forEach(([cle, o]) => {
      const id = Number(cle), cat = E.categorie(o); if (!cat) return;
      const critere = o.c ? E.analyserCritere(o.c) : null, p = possible(critere, s.niveau);
      if (!gardes.has(id) && (exclus.has(id) || o.l > s.niveau || p === false || p === null && !d.verifier)) return;
      const y = { id, cat, critere, douteux: p === null, pano: o.s || 0, deux: !!(o.a && o.a.deux), prysma: o.t === PRYSMARADITE, l: lignes(o.e, s.jet), garde: gardes.has(id) };
      x.rang.set(id, x.objets.length); (x.parCat[cat] = x.parCat[cat] || []).push(x.objets.length); x.objets.push(y);
    });
    x.objets.forEach((o, i) => { if (!o.pano || !b.panos[o.pano]) return; if (!x.panos.has(o.pano)) x.panos.set(o.pano, { l: [], bonus: b.panos[o.pano].b.map(l => lignes(l || [], "max")) }); x.panos.get(o.pano).l.push(i); });
    x.fixe = SLOTS.map(e => fixes[e.id] && x.rang.has(Number(fixes[e.id])) ? x.rang.get(Number(fixes[e.id])) : -1);
    x.libres = SLOTS.map((_, i) => i).filter(i => x.fixe[i] < 0);
    x.plein = new Float64Array(TAILLE); x.sans = new Float64Array(TAILLE);
    return x;
  }
  /* totaux de l'équipement l (rangs d'objets par emplacement, -1 = vide), sans l'emplacement « saut » ; renvoie le nombre de bonus de panoplie */
  function totaliser(x, l, t, saut) {
    t.set(x.depart);
    const pan = []; let bonus = 0;
    for (let i = 0; i < N; i++) {
      if (l[i] < 0 || i === saut) continue;
      const o = x.objets[l[i]];
      for (const [c, v] of o.l) t[c] += v;
      if (!o.pano) continue;
      let double = false; for (let j = 0; j < i; j++) if (l[j] === l[i] && j !== saut) double = true;
      if (double) continue;
      const p = pan.find(y => y[0] === o.pano); if (p) p[1]++; else pan.push([o.pano, 1]);
    }
    for (const [id, nb] of pan) if (nb > 1) { bonus += nb - 1; const p = x.panos.get(id), e = p && p.bonus[nb - 1]; if (e) for (const [c, v] of e) t[c] += v; }
    return bonus;
  }
  function valeur(x, t) {
    let v = x.but.frappe * Math.log(frappe(t, x.elements, x.niveau)) + x.but.tenue * Math.log(tenue(t, x.niveau));
    v += .08 * Math.min(LIMITES[1], t[1]) + .06 * Math.min(LIMITES[23], t[23]) + .015 * Math.min(LIMITES[19], t[19]);
    for (const [c, k] of MENUS) v += k * t[c];
    for (const [c, m] of x.mini) { const manque = m - t[c]; if (manque > 0) v -= LIMITES[c] ? .5 * manque : .1 + 2 * manque / m; }
    return v;
  }
  /* { note, refus } : refus = emplacements dont la condition n'est pas remplie */
  function juger(x, l) {
    const bonus = totaliser(x, l, x.plein, -1), refus = [];
    E.deriver(x.plein, x.niveau);
    for (let i = 0; i < N; i++) {
      if (l[i] < 0 || !x.objets[l[i]].critere) continue;
      totaliser(x, l, x.sans, i);
      if (!remplie(x.objets[l[i]].critere, x, x.sans, x.plein, bonus)) refus.push(i);
    }
    const note = valeur(x, x.plein);
    return { note, refus, cout: note - .4 * refus.length };
  }
  /* l'objet k peut-il aller en i ? Un Dofus ou trophée une seule fois, une seule Prysmaradite, pas deux anneaux identiques d'une panoplie, pas de bouclier avec une arme à deux mains */
  function permis(x, l, i, k) {
    const o = x.objets[k];
    for (let j = 0; j < N; j++) {
      if (j === i || l[j] < 0) continue;
      const y = x.objets[l[j]];
      if (l[j] === k && (o.cat === "dofus" || o.pano)) return false;
      if (o.prysma && y.prysma) return false;
      if (o.cat === "arme" && o.deux && y.cat === "bouclier" || o.cat === "bouclier" && y.cat === "arme" && y.deux) return false;
    }
    return true;
  }

  /* objets à essayer d'abord : les plus utiles seuls, et les meilleurs pour chaque minimum voulu */
  function choixUtiles(x) {
    const t = Float64Array.from(x.depart), ajout = { 11: 8, 25: 1, 16: .15, 18: .15 };
    x.elements.forEach(c => { ajout[c] = 3 / Math.sqrt(x.elements.length); });
    Object.entries(ajout).forEach(([c, k]) => { t[c] += k * x.niveau; });
    const essai = new Float64Array(TAILLE), r = {};
    const seul = o => { essai.set(t); for (const [c, v] of o.l) essai[c] += v; E.deriver(essai, x.niveau); return valeur({ ...x, mini: [] }, essai); };
    Object.entries(x.parCat).forEach(([cat, l]) => {
      const note = new Map(l.map(k => [k, seul(x.objets[k])])), utiles = new Set([...l].sort((p, q) => note.get(q) - note.get(p)).slice(0, 45));
      [...x.mini.map(m => m[0] === "pv" ? 11 : m[0]), 1, 23].forEach(c => {
        const de = k => (x.objets[k].l.find(f => f[0] === c) || [0, 0])[1];
        l.filter(k => de(k) > 0).sort((p, q) => de(q) - de(p) || note.get(q) - note.get(p)).slice(0, 12).forEach(k => utiles.add(k));
      });
      r[cat] = [...utiles];
    });
    return r;
  }

  /* demande : { b, s: { niveau, jet, base, parcho, classe }, plus: { caractéristique: valeur }, fixes: { emplacement: objet }, exclus: [objets], elements, but, mini: { caractéristique | "pv": valeur }, verifier }
     options : { graine, departs, essais, progres(part) → false pour arrêter, pause }. Renvoie jusqu'à trois équipements nettement différents, le meilleur d'abord ; null si arrêté. */
  async function chercher(demande, { graine = 1, departs = 6, essais = 30000, progres = () => true, pause = () => new Promise(r => setTimeout(r, 0)) } = {}) {
    const x = preparer(demande), alea = hasard(graine), au = l => l[Math.floor(alea() * l.length)], trouves = [];
    const utiles = choixUtiles(x), slotsDe = {}; x.libres.forEach(i => { (slotsDe[SLOTS[i].cat] = slotsDe[SLOTS[i].cat] || []).push(i); });
    const libres = x.libres.filter(i => (utiles[SLOTS[i].cat] || []).length), panos = [...x.panos.values()].filter(p => p.l.filter(k => slotsDe[x.objets[k].cat]).length > 1);
    let horloge = Date.now();
    const souffler = async part => { if (Date.now() - horloge < 25) return true; if (progres(part) === false) return false; await pause(); horloge = Date.now(); return true; };
    const mieux = (p, q) => p.refus.length !== q.refus.length ? p.refus.length < q.refus.length : p.note > q.note + 1e-9;
    for (let n = 0; n < departs && libres.length; n++) {
      let l = Int32Array.from(x.fixe), j = juger(x, l), top = { l: l.slice(), j };
      for (let k = 0; k < essais; k++) {
        if (k % 250 === 0 && !await souffler((n + k / essais) / departs)) return null;
        const chaleur = .12 * (.0015 / .12) ** (k / essais), m = l.slice();
        if (panos.length && alea() < .2) {                          // plusieurs pièces d'une même panoplie d'un coup
          const p = au(panos), voulu = 2 + Math.floor(alea() * (p.l.length - 1)), pieces = p.l.slice();
          for (let q = 0; q < voulu && pieces.length; q++) {
            const piece = pieces.splice(Math.floor(alea() * pieces.length), 1)[0], places = slotsDe[x.objets[piece].cat]; if (!places || m.includes(piece)) continue;
            const i = au(places); if (permis(x, m, i, piece)) m[i] = piece;
          }
        } else {
          const i = au(libres), piece = alea() < .03 ? -1 : au(utiles[SLOTS[i].cat]);
          if (piece === m[i]) continue;
          if (piece >= 0 && x.objets[piece].deux) { const bo = SLOTS.findIndex(e => e.id === "bouclier"); if (x.fixe[bo] < 0) m[bo] = -1; }
          if (piece >= 0 && SLOTS[i].cat === "bouclier") { const ar = SLOTS.findIndex(e => e.id === "arme"); if (x.fixe[ar] < 0 && m[ar] >= 0 && x.objets[m[ar]].deux) m[ar] = -1; }
          if (piece >= 0 && !permis(x, m, i, piece)) continue;
          m[i] = piece;
        }
        const jm = juger(x, m);
        if (jm.cout >= j.cout || alea() < Math.exp((jm.cout - j.cout) / chaleur)) { l = m; j = jm; if (mieux(j, top.j)) top = { l: l.slice(), j }; }
      }
      for (let change = true; change;) {                            // finition : tous les objets possibles, un emplacement après l'autre
        change = false;
        for (const i of libres) {
          if (!await souffler((n + 1) / departs)) return null;
          for (const piece of x.parCat[SLOTS[i].cat]) {
            if (piece === top.l[i] || !permis(x, top.l, i, piece)) continue;
            const m = top.l.slice(); m[i] = piece; const jm = juger(x, m);
            if (mieux(jm, top.j)) { top = { l: m, j: jm }; change = true; }
          }
        }
      }
      trouves.push(top);
    }
    if (!trouves.length) trouves.push({ l: Int32Array.from(x.fixe), j: juger(x, x.fixe) });
    trouves.sort((p, q) => p.j.refus.length - q.j.refus.length || q.j.note - p.j.note);
    const gardes = [], ecart = (p, q) => { const r = [...q.l]; return p.l.reduce((s, k) => { const i = r.indexOf(k); if (i < 0) return s + 1; r.splice(i, 1); return s; }, 0); };
    trouves.forEach(f => { if (gardes.length < 3 && gardes.every(g => ecart(f, g) >= 3)) gardes.push(f); });
    return gardes.map(f => rendre(x, f));
  }
  function rendre(x, { l }) {
    const j = juger(x, l), t = { ...x.plein, pv: x.plein.pv }, objets = {};
    SLOTS.forEach((e, i) => { if (l[i] >= 0) objets[e.id] = x.objets[l[i]].id; });
    return { objets, note: j.note, frappe: frappe(t, x.elements, x.niveau), tenue: tenue(t, x.niveau), totaux: t,
      manques: x.mini.filter(([c, m]) => t[c] < m).map(([c, m]) => ({ c, voulu: m, obtenu: t[c] })),
      refus: j.refus.map(i => SLOTS[i].id), douteux: SLOTS.filter((_, i) => l[i] >= 0 && x.objets[l[i]].douteux).map(e => e.id) };
  }
  return { BUTS, LIMITES, chercher, repartir, frappe, tenue, possible };
})();
