/* Chasse au trésor : lit le panneau du jeu (mots donnés par l'OCR de Windows, flèches reconnues à leur forme) et trouve la carte de l'indice en cours.
   Utilisable dans node. Règles vérifiées sur 7 chasses (décembre 2026) : la bonne carte est la plus proche qui porte l'indice, à 10 cartes au plus. */
import { NOMS_INDICES } from "./donnees-indices.js";

export const ChasseMoteur = (function () {
  const DIRS = { "→": 0, "↓": 2, "←": 4, "↑": 6 }, PAS = { "→": [1, 0], "↓": [0, 1], "←": [-1, 0], "↑": [0, -1] };
  const simple = s => String(s || "").toLowerCase().replace(/œ/g, "oe").normalize("NFD").replace(/[^a-z]/g, "");
  function ecart(a, b) {                                                       // nombre de lettres à changer pour passer de a à b
    let l = Array.from({ length: b.length + 1 }, (_, i) => i);
    for (let i = 1; i <= a.length; i++) { const n = [i]; for (let j = 1; j <= b.length; j++) n[j] = Math.min(l[j] + 1, n[j - 1] + 1, l[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); l = n; }
    return l[b.length];
  }
  const estPhorreur = nom => /^phor/.test(simple(nom));
  /* Nom du jeu le plus proche du texte lu. ecart : part de lettres fausses ; marge : avance sur le deuxième nom */
  function reconnaitre(texte) {
    const t = simple(texte);
    if (estPhorreur(t)) return { nom: texte.trim(), ecart: 0, marge: 1 };
    const l = NOMS_INDICES.map(nom => { const n = simple(nom); return { nom, ecart: ecart(t, n) / Math.max(t.length, n.length, 1) }; }).sort((a, b) => a.ecart - b.ecart);
    return { nom: l[0].nom, ecart: l[0].ecart, marge: l[1].ecart - l[0].ecart };
  }

  /* ── Image : { l, h, px } avec px en RGBA ── */
  const couleur = (im, x, y) => { const k = 4 * (y * im.l + x); return [im.px[k], im.px[k + 1], im.px[k + 2]]; };
  const blanc = ([r, v, b]) => Math.min(r, v, b) > 165;
  const orange = ([r, v, b]) => r > 200 && v > 130 && v < 200 && b < 110;
  const ardoise = ([r, , b]) => b >= r - 2 && r < 110;                          // fond du panneau
  function taches(im, x0, y0, x1, y1, test) {
    [x0, y0] = [x0, y0].map(v => Math.max(0, Math.round(v))); x1 = Math.min(im.l, Math.round(x1)); y1 = Math.min(im.h, Math.round(y1));
    const vu = new Set(), liste = [];
    for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) {
      if (vu.has(y * im.l + x) || !test(couleur(im, x, y))) continue;
      const pile = [[x, y]], c = []; vu.add(y * im.l + x);
      let g = x, d = x, h = y, b = y;
      while (pile.length) {
        const [a, o] = pile.pop(); c.push([a, o]);
        g = Math.min(g, a); d = Math.max(d, a); h = Math.min(h, o); b = Math.max(b, o);
        for (const [u, v] of [[a + 1, o], [a - 1, o], [a, o + 1], [a, o - 1]]) {
          const k = v * im.l + u;
          if (u < x0 || v < y0 || u >= x1 || v >= y1 || vu.has(k) || !test(couleur(im, u, v))) continue;
          vu.add(k); pile.push([u, v]);
        }
      }
      liste.push({ x: g, y: h, l: d - g + 1, h: b - h + 1, c });
    }
    return liste;
  }
  /* Une flèche est symétrique selon son axe, et sa tête (la partie large) est du côté de la pointe. sur : écart entre les deux symétries */
  function sensFleche(t) {
    const p = new Set(t.c.map(([x, y]) => (y - t.y) * t.l + x - t.x)), part = f => t.c.filter(([x, y]) => p.has(f(x - t.x, y - t.y))).length / t.c.length;
    const haut = part((x, y) => (t.h - 1 - y) * t.l + x), cote = part((x, y) => y * t.l + t.l - 1 - x), couchee = haut > cote, n = couchee ? t.l : t.h, larg = Array(n).fill(0);
    t.c.forEach(([x, y]) => { larg[couchee ? x - t.x : y - t.y]++; });
    const maxi = Math.max(...larg), tete = larg.flatMap((v, i) => v > maxi * .6 ? [i] : []), fin = tete.reduce((a, b) => a + b, 0) / tete.length > (n - 1) / 2;
    return { dir: couchee ? (fin ? "→" : "←") : (fin ? "↓" : "↑"), sur: Math.abs(haut - cote) };
  }

  function lignes(mots) {
    const l = [];
    mots.forEach(m => {
      const d = l[l.length - 1], p = d && d[d.length - 1];
      if (p && Math.abs(m.y + m.h / 2 - p.y - p.h / 2) < Math.max(m.h, p.h) * .6 && m.x > p.x) d.push(m); else l.push([m]);
    });
    return l.map(w => ({ mots: w, t: w.map(m => m.t).join(" "), x: w[0].x, y: Math.min(...w.map(m => m.y)), b: Math.max(...w.map(m => m.y + m.h)) }));
  }
  /* « Départ [-26,371 » : l'OCR lit le crochet fermant comme un 1, et certains chiffres comme des lettres (« -S11 » pour « -51] ») : sans cela, toute l'étape est perdue */
  const CHIFFRES = { S: 5, s: 5, O: 0, o: 0, Q: 0, D: 0, l: 1, I: 1, i: 1, "|": 1, "!": 1, Z: 2, z: 2, B: 8, g: 9, q: 9, G: 6, b: 6 };
  function lireDepart(texte) {
    const c = (texte.split(/part/i)[1] || "").replace(/\s/g, "").replace(/[–—−]/g, "-").replace(/[SsOoQDlIi|!ZzBgqGb]/g, l => CHIFFRES[l]), m = c.match(/(-?\d+)[,.](-?\d+)(\]?)/);
    if (!m) return null;
    const y = m[3] || m[2].replace("-", "").length < 2 ? m[2] : m[2].replace(/1$/, "");
    return Math.abs(m[1]) > 150 || Math.abs(y) > 150 ? null : [Number(m[1]), Number(y)];
  }
  /* Une lecture du panneau : { depart, indices: [{ dir, nom, marque, doute }] }, ou null si le départ est illisible */
  function lireUne(im, mots) {
    const L = lignes(mots), dep = L.find(l => /D.?part/i.test(l.t)), md = dep && dep.mots.find(m => /D.?part/i.test(m.t)), depart = dep && lireDepart(dep.t);
    if (!depart) return null;
    const u = md.h / 13, gauche = md.x;                                          // u : taille de l'interface (1 = Dofus à sa taille normale)
    const pied = L.find(l => /essais|restant/i.test(l.t) && l.y > md.y), bas = pied ? pied.y - 4 * u : im.h, etape = L.map(l => l.t.match(/TAPE.*?(\d)\s*\/\s*(\d)/i)).find(Boolean);
    const enCours = (m, i, w) => /^EN$/.test(m.t) && /COURS/.test(w[i + 1]?.t || "") || /^COURS$/.test(m.t);
    const badges = L.flatMap(l => l.mots.filter(m => /^COURS$/.test(m.t)).map(m => ({ x: m.x + m.w, y: m.y + m.h / 2 })));
    const indices = taches(im, gauche - 26 * u, md.y + 20 * u, gauche - 2, bas, blanc)
      .filter(t => t.l >= 6.5 * u && t.h >= 6.5 * u && t.l <= 20 * u && t.h <= 20 * u && [t.y - 3, t.y + t.h + 2].every(y => y > 0 && y < im.h && ardoise(couleur(im, t.x, y))))
      .map(t => ({ y: t.y + t.h / 2, ...sensFleche(t), textes: [] }));
    L.filter(l => l.y < bas && l.x < gauche + 20 * u).forEach(l => {
      let w = l.mots.filter(m => !enCours(m, l.mots.indexOf(m), l.mots));
      if (w.length > 1 && w[w.length - 1].x > gauche + 130 * u && /^[Q9]$/.test(w[w.length - 1].t)) w = w.slice(0, -1);   // le repère, pris pour une lettre
      const y = (l.y + l.b) / 2, i = indices.slice().sort((a, b) => Math.abs(a.y - y) - Math.abs(b.y - y))[0];
      if (w.length && i && Math.abs(i.y - y) < 14 * u) i.textes.push({ y, t: w.map(m => m.t).join(" ") });
    });
    return { depart, etape: etape ? [Number(etape[1]), Number(etape[2])] : null, indices: indices.map(i => {
      const r = reconnaitre(i.textes.sort((a, b) => a.y - b.y).map(t => t.t).join(" ")), b = badges.slice().sort((a, c) => Math.abs(a.y - i.y) - Math.abs(c.y - i.y))[0];
      const x = b ? b.x + 2 * u : gauche + 190 * u;
      return { dir: i.dir, nom: r.nom, ecart: r.ecart, doute: r.ecart > .3 || r.marge < .05 || i.sur < .1,
        marque: taches(im, x, i.y - 9 * u, x + 22 * u, i.y + 9 * u, orange).reduce((s, t) => s + t.c.length, 0) > 15 * u * u };
    }) };
  }
  /* Plusieurs lectures de la même image (l'OCR voit mieux selon l'agrandissement) : pour chaque indice, la meilleure ; un départ lu différemment est un doute */
  function lire(im, lectures) {
    const l = lectures.map(m => lireUne(im, m)).filter(Boolean);
    if (!l.length) return null;
    const voix = {}; l.forEach(x => { voix[x.depart] = (voix[x.depart] || 0) + 1; });
    const depart = l.slice().sort((a, b) => voix[b.depart] - voix[a.depart])[0].depart, n = Math.max(...l.map(x => x.indices.length)), pleines = l.filter(x => x.indices.length === n);
    return { depart, doute: l.length > 1 && voix[depart] * 2 <= l.length, etape: (l.find(x => x.etape) || {}).etape || null,
      indices: Array.from({ length: n }, (_, i) => pleines.map(x => x.indices[i]).sort((a, b) => a.doute - b.doute || a.ecart - b.ecart)[0]) };
  }

  /* ── Trajet ── chercher(x, y, direction) → [{ x, y, d, noms }] (cartes à indices dans cette direction) */
  const cle = (nom, x, y) => simple(nom) + "@" + x + "," + y;
  const plusProche = (cartes, nom, vus = []) => { const n = simple(nom); return cartes.filter(c => c.noms.some(z => simple(z) === n) && !vus.includes(cle(nom, c.x, c.y))).sort((a, b) => a.d - b.d)[0]; };
  /* Carte de l'indice en cours (le dernier de la liste). connus[i] = carte où l'indice i a vraiment été trouvé, donnée par le joueur.
     Un indice ne se trouve pas deux fois sur la même carte dans une étape (vus : indices déjà trouvés et leur carte).
     Un Phorreur n'est pas dans les données : les cartes possibles sont essayées, et seules restent celles d'où la suite existe.
     Même chose pour un indice déjà trouvé par le joueur mais absent des données (« deduit » : son rang). */
  async function suivre(depart, indices, chercher, connus = {}) {
    let pistes = [{ p: depart, phorreur: null, rang: -1, vus: [] }];
    let rate = null;                                                           // premier indice absent des données
    const surs = [];                                                           // cartes données par le joueur
    for (let i = 0; i < indices.length; i++) {
      const { dir, nom } = indices[i], dernier = i === indices.length - 1;
      if (connus[i] && !dernier) { surs.push(cle(nom, ...connus[i])); pistes = [{ p: connus[i], phorreur: null, rang: -1, vus: surs.slice() }]; continue; }
      const essayer = async () => {
        const suite = [];
        for (const { p, vus } of pistes) {
          const [dx, dy] = PAS[dir], possibles = new Map((await chercher(p[0], p[1], DIRS[dir])).map(c => [c.x + "," + c.y, [c.x, c.y]]));
          for (let k = 1; k <= 10; k++) { const c = [p[0] + dx * k, p[1] + dy * k]; possibles.set(c.join(), c); }
          possibles.forEach(c => suite.push({ p: c, phorreur: c, rang: i, vus }));
        }
        return suite;
      };
      if (estPhorreur(nom)) {
        if (dernier) return { type: "phorreur", depuis: pistes[0].p, sur: pistes.length === 1, dir };
        pistes = await essayer(); continue;
      }
      const avant = pistes;
      pistes = (await Promise.all(pistes.map(async x => { const c = plusProche(await chercher(x.p[0], x.p[1], DIRS[dir]), nom, x.vus); return c ? { ...x, p: [c.x, c.y], d: c.d, de: x.p, vus: [...x.vus, cle(nom, c.x, c.y)] } : null; }))).filter(Boolean);
      if (pistes.length) continue;
      if (rate || dernier || avant.length > 1) return rate || { type: "introuvable", rang: i, depuis: avant.length === 1 ? avant[0].p : null };
      rate = { type: "introuvable", rang: i, depuis: avant[0].p };
      pistes = avant; pistes = await essayer();
    }
    const buts = [...new Set(pistes.map(x => x.p.join()))];
    if (!pistes.length || !indices.length) return { type: "vide" };
    if (buts.length === 1) return { type: "ok", x: pistes[0].p[0], y: pistes[0].p[1], d: pistes.length === 1 ? pistes[0].d : null, depuis: pistes.length === 1 ? pistes[0].de : null, ...(rate ? { deduit: rate.rang } : {}) };
    return { type: "choix", rang: pistes[0].rang, options: pistes.map(x => ({ phorreur: x.phorreur, x: x.p[0], y: x.p[1] })) };
  }
  return { DIRS, simple, estPhorreur, reconnaitre, lireDepart, lire, suivre, plusProche };
})();
