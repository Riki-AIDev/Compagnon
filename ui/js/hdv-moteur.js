/* Prix moyens lus dans la liste d'un hôtel de vente : reconnaître l'objet d'après son nom, garder ses derniers prix.
   Au moindre doute (prix, nom, type ou niveau qui ne collent pas), la ligne est écartée : mieux vaut un prix absent qu'un prix faux.
   Rangement : { serveur: { objet: [[prix, date], …] } }, le plus récent en dernier. Les serveurs ne sont jamais mélangés. */
export const HdvPrix = (() => {
  const GARDES = 4;                        // relevés gardés par objet, un par jour au plus
  /* lettres que la lecture confond ramenées à une seule : « l », « I », « 1 » et « | », « O » et « 0 » */
  const cle = t => String(t || "").toLowerCase().replace(/œ/g, "oe").replace(/æ/g, "ae").normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[l1|]/g, "i").replace(/0/g, "o").replace(/[^a-z0-9]/g, "");

  /* objets : { id: [nom, type, niveau, …] }, types : { id: [nom, …] } (données de l'Encyclopédie) */
  function indexer(objets, types, ecarter) {
    const m = new Map();
    for (const [id, o] of Object.entries(objets)) {
      const c = cle(o[0]);
      if (!c || (ecarter && ecarter(o))) continue;
      const x = { id: Number(id), type: cle((types[o[1]] || [])[0]), niv: Number(o[2]) || 0 };
      if (m.has(c)) m.get(c).push(x); else m.set(c, [x]);
    }
    return m;
  }
  /* un texte trop long est coupé par le jeu (« Âme de gardien de donj… ») : son début suffit s'il est assez long */
  const coupe = t => /(…|\.\.+)\s*$/.test(String(t || ""));
  const colle = (lu, vrai) => (coupe(lu) ? cle(lu).length >= 8 && vrai.startsWith(cle(lu)) : cle(lu) === vrai);
  function chercher(index, nom) {
    if (!coupe(nom)) return index.get(cle(nom)) || [];
    return cle(nom).length < 8 ? [] : [...index].filter(([c]) => c.startsWith(cle(nom))).flatMap(x => x[1]);
  }
  /* une lecture : [lignes de texte, niveau] ; la dernière ligne est le type, sauf s'il n'a pas été lu */
  function candidats(index, [lignes, niv]) {
    const bonNiveau = x => !niv || !x.niv || x.niv === niv, type = lignes[lignes.length - 1];
    const avec = lignes.length > 1 ? chercher(index, lignes.slice(0, -1).join(" ")).filter(x => bonNiveau(x) && colle(type, x.type)) : [];
    return avec.length ? avec : chercher(index, lignes.join(" ")).filter(x => niv && x.niv === niv);
  }
  /* l'objet, si toutes les lectures qui en reconnaissent un donnent le même ; sinon 0 */
  function reconnaitre(index, lus) {
    const ids = new Set(lus.flatMap(l => candidats(index, l).map(x => x.id)));
    return ids.size === 1 ? [...ids][0] : 0;
  }
  const memeJour = (a, b) => new Date(a).toDateString() === new Date(b).toDateString();
  function noter(prix, serveur, id, valeur, t) {
    const s = prix[serveur] || (prix[serveur] = {}), l = s[id] || (s[id] = []);
    if (l.length && memeJour(l[l.length - 1][1], t)) l.pop();
    l.push([valeur, t]);
    if (l.length > GARDES) l.splice(0, l.length - GARDES);
  }
  /* objets reconnus et leur prix : [[objet, prix], …] */
  function reconnus(lignes, index) {
    const vus = new Map();
    for (const l of lignes) {
      const id = l.sur ? reconnaitre(index, l.lus) : 0;
      if (id) vus.set(id, vus.has(id) && vus.get(id) !== l.prix ? 0 : l.prix);       // deux lignes pour un même objet : seulement si elles sont d'accord
    }
    return [...vus].filter(x => x[1]);
  }
  /* rend le nombre d'objets notés */
  function releve(prix, serveur, lignes, index, t) {
    const l = reconnus(lignes, index);
    l.forEach(([id, p]) => noter(prix, serveur, id, p, t));
    return l.length;
  }
  /* lecture en continu : un même objet est vu sur plusieurs images. Son prix est celui lu le plus souvent ; à égalité entre deux prix, il est écarté. */
  function ajouter(vus, paires) {
    paires.forEach(([id, p]) => { if (!vus.has(id)) vus.set(id, new Map()); const m = vus.get(id); m.set(p, (m.get(p) || 0) + 1); });
  }
  function conclure(vus) {
    return [...vus].flatMap(([id, m]) => { const l = [...m].sort((a, b) => b[1] - a[1]); return l.length > 1 && l[0][1] === l[1][1] ? [] : [[id, l[0][0]]]; });
  }
  function nettoyer(d) {
    const out = {}, objet = x => (x && typeof x === "object" && !Array.isArray(x) ? x : {});
    for (const [s, objets] of Object.entries(objet(d))) {
      if (!/^[a-z0-9]{1,30}$/.test(s)) continue;
      const o = {};
      for (const [id, l] of Object.entries(objet(objets))) {
        const bons = (Array.isArray(l) ? l : []).filter(x => Array.isArray(x) && Number.isSafeInteger(x[0]) && x[0] > 0 && x[1] > 0).map(x => [x[0], Number(x[1])]).slice(-GARDES);
        if (/^\d{1,8}$/.test(id) && bons.length) o[id] = bons;
      }
      out[s] = o;
    }
    return out;
  }
  function age(t, maintenant) {
    const m = Math.max(0, Math.floor((maintenant - t) / 60000)), h = Math.floor(m / 60), j = Math.floor(h / 24);
    return m < 1 ? "à l'instant" : m < 60 ? "il y a " + m + " min" : h < 24 ? "il y a " + h + " h" : "il y a " + j + (j > 1 ? " jours" : " jour");
  }
  return { indexer, reconnaitre, reconnus, noter, releve, ajouter, conclure, nettoyer, age };
})();
