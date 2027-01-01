/* Chat de combat de Dofus : retrouve les messages (« [16:13] Dark Vlad lance … ») dans les mots lus par Windows sur une seule capture, puis ceux
   arrivés depuis la capture précédente et les sorts qu'un combattant y lance. Utilisable dans node. mots = [{ t, x, y, w, h }]. */
export const LectureChat = (function () {
  const simple = s => String(s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
  const HEURE = /^[[({|lI]?(\d{1,2})[:.](\d{2})[\])}|1lI]?$/;
  function ecart(a, b) {                                                       // nombre de lettres à changer pour passer de a à b
    let l = Array.from({ length: b.length + 1 }, (_, i) => i);
    for (let i = 1; i <= a.length; i++) { const n = [i]; for (let j = 1; j <= b.length; j++) n[j] = Math.min(l[j] + 1, n[j - 1] + 1, l[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); l = n; }
    return l[b.length];
  }
  /* Messages du haut vers le bas : « 16:13 texte simplifié ». Le chat est la colonne où s'alignent le plus d'heures ; une ligne sans heure continue le message. */
  function messages(mots) {
    const l = (mots || []).filter(m => m && m.t), heures = l.filter(m => HEURE.test(m.t));
    const aligne = h => heures.filter(x => Math.abs(x.x - h.x) < 10), tete = heures.slice().sort((a, b) => aligne(b).length - aligne(a).length)[0];
    if (!tete) return [];
    // les lignes de dégâts (« [16:13] Untel : -300 PV ») sont décalées vers la droite : la colonne part du bord gauche, même si elles sont les plus nombreuses
    const colonne = heures.filter(x => Math.abs(x.x - tete.x) < tete.h * 2.5), x0 = Math.min(...colonne.map(m => m.x)), haut = Math.max(...colonne.map(m => m.h)), milieu = m => m.y + m.h / 2;
    const lignes = [];
    // une ligne = un mot au bord gauche du chat, puis les mots à sa hauteur ; un texte du jeu écrit plus loin à droite ne peut donc pas lui prendre un mot
    const bord = m => m.x >= x0 - 6 && m.x <= x0 + 24;
    l.filter(bord).sort((a, b) => milieu(a) - milieu(b)).forEach(m => { const d = lignes[lignes.length - 1]; if (d && Math.abs(d.c - milieu(m)) < haut * .5) d.mots.push(m); else lignes.push({ c: milieu(m), mots: [m] }); });
    l.filter(m => m.x > x0 + 24).forEach(m => { const d = lignes.reduce((a, b) => (Math.abs(b.c - milieu(m)) < Math.abs(a.c - milieu(m)) ? b : a)); if (Math.abs(d.c - milieu(m)) < haut * .6) d.mots.push(m); });
    const res = [];
    let bas = null;
    for (const g of lignes) {
      g.mots.sort((a, b) => a.x - b.x);
      const suite = [g.mots[0]];
      for (const m of g.mots.slice(1)) { const p = suite[suite.length - 1]; if (m.x - p.x - p.w > haut * 2.5) break; suite.push(m); }
      const h = HEURE.exec(suite[0].t);
      if (h) {
        const t = simple(suite.slice(1).map(m => m.t).join(" "));              // ligne décalée = effet d'un sort : dit même quand son nombre n'est pas lu
        res.push(h[1].padStart(2, "0") + ":" + h[2] + " " + t + (suite[0].x > x0 + haut * .7 && !/\d/.test(t) ? " pv" : ""));
      }
      else if (res.length && g.c - bas < haut * 2) res[res.length - 1] += " " + simple(suite.map(m => m.t).join(" "));
      else continue;
      bas = g.c;
    }
    return res.map(t => t.trim());
  }
  const pareil = (a, b) => a === b || (a.slice(0, 5) === b.slice(0, 5) && Math.abs(a.length - b.length) <= 4 && ecart(a, b) <= Math.max(1, Math.floor(a.length * .12)));
  /* Messages arrivés depuis la capture précédente : la fin de « avant » est cherchée dans « apres », sur 20 lignes au plus (une
     partie peut être mal lue, ou cachée par une fiche ouverte devant le chat). sur = false si rien ne correspond : le chat a trop défilé ou n'est pas le même. */
  function nouveaux(avant, apres) {
    if (!avant.length) return { liste: apres, sur: true };
    let mieux = 0, fin = -1;
    for (let p = 1; p <= apres.length; p++) {
      const n = Math.min(p, avant.length, 20);
      let k = 0;
      for (let d = 0; d < n; d++) if (pareil(avant[avant.length - 1 - d], apres[p - 1 - d])) k++;
      if (k >= n * (n < 12 ? .75 : .6) && k > mieux) { mieux = k; fin = p; }
    }
    return fin < 0 ? { liste: [], sur: false } : { liste: apres.slice(fin), sur: true };
  }
  /* Sorts lancés, dans l'ordre : [["vlad" ou "moi", clé]] ; siens = { clé: nom } pour « lanceur », miens = { clé: nom } pour l'autre combattant.
     doute = true si une ligne de « lanceur » n'a pas pu être lue. */
  function sortsDe(liste, lanceur, siens, miens) {
    const res = [], qui = simple(lanceur).replace(/ /g, ""), colle = t => t.replace(/ /g, "");
    let doute = false;
    liste.forEach(m => {
      const t = m.slice(6), k = t.search(/\blance\b/), a = colle(k < 0 ? t : t.slice(0, k)), debut = a.slice(0, qui.length);
      const lui = ecart(debut, qui) <= 2 || (debut.length >= 2 && qui.startsWith(debut.slice(0, 3))), sorts = lui ? siens : miens || {};
      if (!lui && k < 0) return;
      if (k < 0) { if (!/\d|\bpv\b/.test(t)) doute = true; return; }                   // « Dark Vlad : -300 PV » n'est pas un sort
      const nom = colle(t.slice(k + 5));
      const cle = Object.keys(sorts).find(c => { const n = colle(simple(sorts[c])); return [-1, 0, 1].some(d => ecart(nom.slice(0, n.length + d), n) <= (n.length < 10 ? 1 : 2)); });
      if (cle) res.push([lui ? "vlad" : "moi", cle]); else if (lui) doute = true;
    });
    return { sorts: res, doute };
  }
  return { messages, nouveaux, sortsDe };
})();
