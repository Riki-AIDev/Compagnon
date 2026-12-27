/* ═══ Objets « loterie » : chances calculées à partir des ouvertures relevées (donnees-loterie.js) ═══ */
export const Loterie = {
  TYPE: 89,                                    // type « Cadeau » des données du jeu
  /* Marge à 95 % d'une proportion : `fois` tirages sur `total` (intervalle de Wilson), entre 0 et 1 */
  marge(fois, total) {
    const z = 1.96 ** 2, p = fois / total, d = 1 + z / total, c = p + z / (2 * total), e = Math.sqrt(z * (p * (1 - p) / total + z / (4 * total ** 2)));
    return [Math.max(0, (c - e) / d), Math.min(1, (c + e) / d)];
  },
  /* { ouverts, recus, sortes, familles } : familles et objets du plus au moins fréquent, avec { recus, fois, chance, bas, haut } */
  resumer(r) {
    const chiffres = (recus, lot) => { const fois = recus / lot, [bas, haut] = Loterie.marge(fois, r.ouverts); return { recus, fois, chance: fois / r.ouverts, bas, haut }; };
    const ordre = (a, b) => b.chance - a.chance || a.nom.localeCompare(b.nom, "fr");
    const familles = r.familles.map(f => {
      const objets = f.objets.map(([id, nom, icone, n]) => ({ id, nom, icone, ...chiffres(n, f.lot) })).sort(ordre);
      return { nom: f.nom, lot: f.lot, objets, ...chiffres(objets.reduce((s, o) => s + o.recus, 0), f.lot) };
    }).sort(ordre);
    return { ouverts: r.ouverts, recus: familles.reduce((s, f) => s + f.recus, 0), sortes: familles.reduce((s, f) => s + f.objets.length, 0), familles };
  }
};
