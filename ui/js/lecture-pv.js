/* PV d'un personnage survolé : cherche son nom et son nombre dans les mots lus par Windows autour de la souris. Utilisable dans node.
   mots = [{ t, x, y, w, h }], x et y mesurés depuis la souris ; persos = [[clé, nom, PV max]] ; pres = clé du personnage dont la case est sous la souris. */
const LecturePv = (function () {
  "use strict";
  const simple = s => String(s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  function ecart(a, b) {                                                       // nombre de lettres à changer pour passer de a à b
    let l = Array.from({ length: b.length + 1 }, (_, i) => i);
    for (let i = 1; i <= a.length; i++) { const n = [i]; for (let j = 1; j <= b.length; j++) n[j] = Math.min(l[j] + 1, n[j - 1] + 1, l[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); l = n; }
    return l[b.length];
  }
  const memeNom = (mot, nom) => { const a = simple(mot).replace(/[^a-z]/g, ""), b = simple(nom); return a === b || (b.length >= 5 && Math.abs(a.length - b.length) <= 1 && ecart(a, b) <= (b.length >= 7 ? 2 : 1)); };
  function lignes(mots) {
    const l = [];
    mots.slice().sort((a, b) => a.y + a.h / 2 - b.y - b.h / 2).forEach(m => {
      const c = m.y + m.h / 2, d = l.find(x => Math.abs(x.c - c) < Math.max(x.h, m.h) * .55 && x.mots.some(w => m.x < w.x + w.w + 60 && m.x + m.w > w.x - 60));
      if (d) { d.mots.push(m); d.h = Math.max(d.h, m.h); } else l.push({ c, h: m.h, mots: [m] });
    });
    l.forEach(x => { x.mots.sort((a, b) => a.x - b.x); x.texte = x.mots.map(m => m.t).join(" "); x.x0 = x.mots[0].x; x.x1 = Math.max(...x.mots.map(m => m.x + m.w)); });
    return l;
  }
  /* nombres d'une ligne : « 3 900 », « 3900/3900 », « 3900 PV » ; ni niveau, ni pourcentage, ni PA ou PM, ni gain ou perte */
  function nombres(texte, max) {
    const t = texte.replace(/(\d)[oO](?=[\doO\s/)]|$)/g, "$10"), l = [];
    for (const m of t.matchAll(/(\d{1,2}[ .,\u00a0\u202f]\d{3}(?!\d)|\d+)/g)) {
      const n = Number(m[1].replace(/\D/g, "")), avant = simple(t.slice(0, m.index)), apres = simple(t.slice(m.index + m[1].length));
      if (n > max || /(niv\w*\.?|lvl|nv)\s*$/.test(avant) || /[-+−]\s*$/.test(avant) || /^\s*(%|pa\b|pm\b|po\b)/.test(apres)) continue;
      if (/[/|]\s*$/.test(avant)) continue;                                    // le second de « 1 200 / 3 900 » est le maximum
      const total = apres.match(/^\s*[/|]\s*(\d[\d .,\u00a0\u202f]*)/), sur = total && Number(total[1].replace(/\D/g, "")) === max;
      l.push({ n, poids: (sur ? 0 : total ? 1 : /^\s*(pv|points? de vie)/.test(apres) ? 1 : 2) + (n < 10 ? 2 : 0) });
    }
    return l;
  }
  function lire(mots, persos, pres) {
    const l = lignes(mots || []), vers = x => Math.hypot(Math.max(0, x.x0, -x.x1), x.c);
    let nomme = null;
    l.forEach(x => persos.forEach(([cle, nom, max]) => { if (x.mots.some(m => String(m.t).split(/[^\p{L}]+/u).some(b => b && memeNom(b, nom)))) { const d = vers(x) + (cle === pres ? 0 : 60); if (!nomme || d < nomme.d) nomme = { cle, nom, max, x, d }; } }));
    const p = nomme || persos.filter(x => x[0] === pres).map(([cle, nom, max]) => ({ cle, nom, max, x: null }))[0];
    if (!p) return { erreur: "Aucun personnage reconnu : garde la souris sur lui et réessaie." };
    const choix = [];
    l.forEach(x => {
      const loin = p.x ? (x === p.x ? 0 : x.c > p.x.c && x.c - p.x.c < p.x.h * 5 && x.x0 < p.x.x1 + 60 && x.x1 > p.x.x0 - 60 ? (x.c - p.x.c) / p.x.h : 99) : vers(x) < 130 ? vers(x) / 40 : 99;
      if (loin < 99) nombres(x.texte, p.max).forEach(n => choix.push({ pv: n.n, note: n.poids * 3 + loin }));
    });
    if (!choix.length) return { erreur: p.nom + " : PV non lus. Réessaie, ou écris-les." };
    choix.sort((a, b) => a.note - b.note || b.pv - a.pv);
    return { cle: p.cle, pv: choix[0].pv };
  }
  /* même capture lue plusieurs fois : le résultat le plus fréquent (à égalité, la première lecture) */
  function voter(lectures, persos, pres) {
    const l = (lectures || []).map(m => lire(m, persos, pres)), bons = l.filter(r => !r.erreur), voix = r => bons.filter(b => b.cle === r.cle && b.pv === r.pv).length;
    if (!bons.length) return l.find(r => /non lus/.test(r.erreur)) || l[0] || { erreur: "Rien n'a été lu : réessaie." };
    return bons.reduce((a, b) => (voix(b) > voix(a) ? b : a));
  }
  return { lire, voter };
})();
if (typeof module !== "undefined") module.exports = LecturePv;
