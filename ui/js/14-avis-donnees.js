/* ═══ Encyclopédie : bestiaire des avis de recherche ═══
   Un monstre recherché = une entrée. Elle regroupe sa quête, le succès (et ses parents) et la trésor légendaire dont les fragments se droppent sur d'autres monstres. */
let avisSelectionne = null;          // nom normalisé du monstre sélectionné
function avisIndex() { const m = new Map(); ((referentielQuetes && referentielQuetes.avis) || []).forEach(n => m.set(n.id, n)); return m; }
function avisFait(n, idx, vus) {
  vus = vus || new Set();
  if (vus.has(n.id)) return false;
  const suite = new Set(vus); suite.add(n.id);
  if (n.enfants && n.enfants.length) {
    const cs = n.enfants.map(id => idx.get(id)).filter(Boolean);
    return cs.length > 0 && cs.every(c => avisFait(c, idx, suite));
  }
  return n.quetes && n.quetes.length ? progressionSuccesQuetes(n).termine : false;
}
function fragmentsFaits() { if (!etat.fragmentsFaits) etat.fragmentsFaits = {}; return etat.fragmentsFaits; }
// construit le bestiaire à partir des succès d'avis importés
function bestiaireAvis() {
  const idx = avisIndex();
  const parents = new Map();
  idx.forEach(n => (n.enfants || []).forEach(c => { if (!parents.has(c)) parents.set(c, n.id); }));
  const map = new Map();
  idx.forEach(n => {
    if (n.enfants && n.enfants.length) return;
    (n.quetes || []).forEach(q => {
      const liste = (q.chasses && q.chasses.length) ? q.chasses : [{ nom: sansArticle(q.nom.replace(/^on recherche\s+/i, "")), chasse: null }];
      liste.forEach(c => {
        const cle = norm(c.nom);
        let e = map.get(cle);
        if (!e) { e = { cle, nom: c.nom, niveau: q.niveau || 0, chasse: c.chasse, img: c.img || "", imgs: c.imgs || [], zones: c.zones || [], quetes: [], succes: n }; map.set(cle, e); }
        if (!e.chasse && c.chasse) e.chasse = c.chasse;
        if (!e.img && c.img) e.img = c.img;
        if (!(e.zones && e.zones.length) && c.zones && c.zones.length) e.zones = c.zones;
        if (!(e.imgs && e.imgs.length) && c.imgs && c.imgs.length) e.imgs = c.imgs;
        if (!e.quetes.some(x => x.id === q.id)) e.quetes.push(q);
        if (q.niveau > e.niveau) e.niveau = q.niveau;
      });
    });
  });
  const lignee = n => { const l = []; let id = parents.get(n.id), garde = 0; while (id && garde++ < 10) { const p = idx.get(id); if (!p) break; l.push(p); id = parents.get(p.id); } return l; };
  return { entrees: [...map.values()].sort((x, y) => (x.niveau - y.niveau) || x.nom.localeCompare(y.nom, "fr")), idx, lignee };
}
function entreeFaite(e) { const f = quetesFaites(); return e.quetes.length > 0 && e.quetes.every(q => f[q.id]); }
/* Images des monstres : copie locale dans assets\monstres (nom = empreinte de l'adresse), adresse en ligne en secours */
