/* Missions de guilde : code à copier entre membres d'une guilde. Aucun serveur, aucun pseudo : seulement la semaine et les numéros des missions.
   COMPAGNON-GUILDE:1.<début de semaine AAAAMMJJ>.<numéros en base 36, séparés par des tirets> */
const PREFIXE = "COMPAGNON-GUILDE:1.", MAX = 60;
function coder(semaine, ids) {
  return PREFIXE + semaine.replace(/-/g, "") + "." + [...new Set(ids)].slice(0, MAX).map(i => i.toString(36)).join("-");
}
/* « erreur » : inconnu (pas un code), passee ou future (une autre semaine), vide (missions inconnues de cette version) */
function lire(texte, semaine, connues) {
  const m = /COMPAGNON-GUILDE:1\.(\d{4})(\d\d)(\d\d)\.([0-9a-z]+(?:-[0-9a-z]+)*)/i.exec(String(texte || ""));
  if (!m) return { erreur: "inconnu", ids: [] };
  const s = m[1] + "-" + m[2] + "-" + m[3];
  if (s !== semaine) return { erreur: s < semaine ? "passee" : "future", ids: [] };
  const lus = [...new Set(m[4].toLowerCase().split("-").slice(0, MAX).map(x => parseInt(x, 36)))], ids = lus.filter(i => connues.has(i));
  return { erreur: ids.length ? "" : "vide", ids, ignorees: lus.length - ids.length };
}
export const CodeMissions = { coder, lire, MAX };

/* ── Lecture d'une capture de Guilde → Missions ──
   mots : [{ t, x, y, w, h }] lus par Windows. Chaque vignette porte « RANG n » sous son titre : c'est le repère. Les distances sont des parts de l'écart
   entre deux colonnes (relevées sur deux captures), donc la taille de l'interface du jeu ne compte pas.
   Rendu : [{ id, v, autres }] ; v = progression lue (null si absente ou illisible), autres = missions impossibles à distinguer à l'écran. */
const net = t => String(t).normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
const paires = t => { const s = net(t).replace(/ /g, ""), m = new Map(); for (let i = 0; i < s.length - 1; i++) { const p = s.slice(i, i + 2); m.set(p, (m.get(p) || 0) + 1); } return m; };
function ressemble(a, b) { let n = 0, na = 0, nb = 0; a.forEach((v, k) => { na += v; n += Math.min(v, b.get(k) || 0); }); b.forEach(v => { nb += v; }); return na + nb ? 2 * n / (na + nb) : 0; }
const centre = m => ({ x: m.x + m.w / 2, y: m.y + m.h / 2 });
const chiffres = t => /^[\dOoIl|]+$/.test(t) ? Number(t.replace(/[Oo]/g, "0").replace(/[Il|]/g, "1")) : NaN;
/* vignettes : { titre, texte, niv, pts, jetons, v, max } */
const nombres = t => (net(t).match(/\b\d+\b/g) || []).join();
function vignettes(mots) {
  const reperes = mots.filter(m => /^RANG/i.test(m.t) && m.t === m.t.toUpperCase()).map(m => ({ x: m.x, y: centre(m).y, h: m.h }));
  const ecarts = reperes.flatMap(a => reperes.filter(b => Math.abs(a.y - b.y) < a.h && b.x - a.x > a.h * 10).map(b => b.x - a.x)).sort((a, b) => a - b);
  if (!ecarts.length) return [];
  const d = ecarts[0];
  return reperes.map(r => {
    const zone = (x0, x1, y0, y1) => mots.filter(m => { const c = centre(m), dx = (c.x - r.x) / d, dy = (c.y - r.y) / d; return dx >= x0 && dx < x1 && dy >= y0 && dy < y1; });
    const phrase = l => { const lignes = []; [...l].sort((a, b) => centre(a).y - centre(b).y).forEach(m => { const k = lignes.find(z => Math.abs(z.y - centre(m).y) < d * 0.018); if (k) k.m.push(m); else lignes.push({ y: centre(m).y, m: [m] }); }); return lignes.map(z => z.m.sort((a, b) => a.x - b.x).map(m => m.t).join(" ")).join(" "); };
    const bas = zone(-0.4, 0.3, 0.32, 0.4).sort((a, b) => a.x - b.x).filter(m => !isNaN(chiffres(m.t))), prix = (a, b) => { const m = bas.find(m => (m.x - r.x) / d >= a && (m.x - r.x) / d < b); return m ? chiffres(m.t) : NaN; };
    const p = /([\dOoIl|]+) ?\/ ?([\dOoIl|]+)/.exec(phrase(zone(-0.05, 0.6, 0.205, 0.29)).replace(/^.*?:/, "")), niv = zone(0.12, 0.35, -0.025, 0.025).map(m => chiffres(m.t)).filter(n => n >= 10);
    return { titre: phrase(zone(-0.26, 0.6, -0.13, -0.06)), texte: phrase(zone(-0.03, 0.6, 0.035, 0.2)), niv: niv[0] || 0, pts: prix(-0.38, -0.25), jetons: prix(-0.16, -0.05), v: p ? chiffres(p[1]) : null, max: p ? chiffres(p[2]) : 0 };
  });
}
let index = null;
function lireCapture(mots, missions) {
  if (!index || index.de !== missions) index = { de: missions, l: missions.map(m => ({ id: m[0], cat: m[2], niv: m[3], pts: m[4], jetons: m[5], nb: m[7], titre: net(m[1]), pt: paires(m[1]), px: paires(m[6]), nx: nombres(m[6]) })) };
  const lues = [];
  vignettes(mots).forEach(c => {
    const coupe = /(\.{2,}|…)\s*$/.test(c.titre), titre = net(c.titre), pt = paires(titre), px = paires(c.texte), nx = nombres(c.texte);
    const notes = index.l.map(m => ({ m, n: 0.5 * ressemble(pt, coupe ? paires(m.titre.slice(0, titre.length)) : m.pt) + 0.3 * ressemble(px, m.px) + 0.12 * (c.niv === m.niv) + 0.04 * (c.pts === m.pts) + 0.04 * (c.jetons === m.jetons) + 0.04 * (titre === m.titre) + (nx === m.nx ? 0.04 : nx && m.nx ? -0.06 : 0) })).sort((a, b) => b.n - a.n);
    const { m, n } = notes[0], proches = notes.filter(x => x.n > n - 0.03).map(x => x.m);
    if (n < 0.6 || (!titre && proches.length > 1)) return;                  // trop peu sûr : rien plutôt qu'une mission fausse
    lues.push({ m, n, proches, v: c.v !== null && c.max === m.nb && c.v <= m.nb ? c.v : null });
  });
  // « Classiques » et « Spéciales » ne s'affichent jamais ensemble : les missions sûres disent de quel côté on est
  const sures = lues.filter(l => l.proches.length === 1), speciales = sures.length > 0 && sures.every(l => l.m.cat === 6), vus = new Set(), out = [];
  lues.forEach(l => {
    const bon = l.proches.filter(m => (m.cat === 6) === speciales), m = bon[0] || l.m;
    if (vus.has(m.id)) return; vus.add(m.id);
    out.push({ id: m.id, v: l.v, autres: bon.filter(x => x !== m).map(x => x.id) });
  });
  return out;
}
export const LectureMissions = { lireCapture, vignettes };
