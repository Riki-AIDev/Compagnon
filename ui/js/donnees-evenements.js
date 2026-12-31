/* Événements du jeu ouverts une partie de l'année : ce qui leur appartient, et leurs dates connues.
   Règle (choix de l'utilisateur) : chaque événement revient à la même saison tous les ans (« saison » : mois-jour de début et de fin, d'après les éditions 2026).
   Une date exacte connue pour l'édition en cours passe devant, et le choix du joueur passe devant tout.
   DATES est la copie livrée avec l'application de donnees/evenements.json, relu en ligne à chaque démarrage. */
export const EVENEMENTS = {
  nowel: { nom: "Île de Nowel", aires: [42], sz: [], succes: [23], saison: ["12-01", "01-06"] },
  halouine: { nom: "Halouine", aires: [], sz: [784, 1017], succes: [68], saison: ["10-28", "11-12"] },
  pwak: { nom: "Île de Pwâk", aires: [71], sz: [], succes: [89], saison: ["04-01", "04-28"] },
  vulkania: { nom: "Archipel de Vulkania", aires: [50], sz: [], succes: [60], saison: ["07-01", "09-01"] }
};
export const EVENEMENTS_DATES = [
  { id: "pwak", du: "2026-03-31T09:00", au: "2026-04-28T09:00", source: "DPLN" },
  { id: "vulkania", du: "2026-07-01T09:00", au: "2026-09-01T09:00", source: "DPLN" },
  { id: "halouine", du: "2026-10-28T09:00", au: "2026-11-12T09:00", source: "annonce DOFUS du 28 octobre 2026" },
  { id: "nowel", du: "2026-12-01T09:00", au: "2027-01-06T09:00", source: "guides de la communauté" }
];
export const Evenements = (() => {
  const MOMENT = /^\d{4}-\d\d-\d\dT\d\d:\d\d$/, JOUR = 86400000;
  /* contenu du fichier en ligne → liste sûre ; null s'il est inutilisable */
  function lire(v) {
    if (!v || !Array.isArray(v.dates)) return null;
    const l = v.dates.filter(d => d && EVENEMENTS[d.id] && MOMENT.test(d.du) && MOMENT.test(d.au) && d.du < d.au).slice(0, 200)
      .map(d => ({ id: d.id, du: d.du, au: d.au, source: String(d.source || "").slice(0, 120) }));
    return l.length ? l : null;
  }
  /* éditions voisines de t d'après la saison : [début, fin] de l'année d'avant, de cette année et de la suivante */
  function saisons(id, t) {
    const [a, b] = EVENEMENTS[id].saison, an = new Date(t).getFullYear(), m = (y, md) => new Date(y + "-" + md + "T09:00").getTime();
    return [an - 1, an, an + 1].map(y => ({ d: m(y, a), f: m(b < a ? y + 1 : y, b) }));
  }
  /* { ouvert, fin (ms ou 0), jours (avant la fermeture), par: "joueur" | "dates" | "saison", prochain } ; choix = { ouvert, jusqu } donné par le joueur */
  function etat(id, dates, choix, t) {
    if (choix && (!choix.jusqu || new Date(choix.jusqu).getTime() > t)) return { ouvert: !!choix.ouvert, fin: 0, jours: null, par: "joueur" };
    const l = dates.filter(d => d.id === id).map(d => ({ d: new Date(d.du).getTime(), f: new Date(d.au).getTime(), source: d.source })), x = l.find(y => y.d <= t && t < y.f);
    if (x) return { ouvert: true, fin: x.f, jours: Math.ceil((x.f - t) / JOUR), par: "dates", source: x.source };
    // édition dont on connaît les dates exactes : la saison ne compte plus pour elle
    const libres = saisons(id, t).filter(s => !l.some(y => y.d < s.f + 45 * JOUR && s.d - 45 * JOUR < y.f)), s = libres.find(y => y.d <= t && t < y.f);
    if (s) return { ouvert: true, fin: s.f, jours: Math.ceil((s.f - t) / JOUR), par: "saison" };
    const p = [...l.map(y => ({ d: y.d, par: "dates" })), ...libres.map(y => ({ d: y.d, par: "saison" }))].filter(y => y.d > t).sort((a, b) => a.d - b.d)[0];
    return { ouvert: false, fin: 0, jours: null, par: p.par, prochain: p.d };
  }
  return { lire, etat };
})();
