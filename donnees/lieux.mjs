/* ═══ Lieux déduits : quand le jeu ne donne pas la carte d'un objectif, ce que le reste de ses données permet d'en dire ═══
   Le client du jeu ne contient pas la position des PNJ (le serveur l'envoie en jeu) ; les objets cliquables sont dans les cartes, mais sans leur nom (voir complements.mjs) : tout ce qui sort d'ici est une déduction,
   affichée comme telle, avec sa raison (« par »). Rien n'est placé au hasard : sans indice, l'objectif reste sans lieu. */
const PARLER = [1, 2, 3, 9], COMBATTRE = [6, 14, 16], MAX = 3;
const NOMME = /\b(?:donjon|temple|ch[âa]teau|cimeti[èe]re|antre|grotte|caverne|[îi]le|village|for[êe]t)\b/i;
const sansArticle = n => n.replace(/^(?:Les?|La|L['’]|Une?|Des) ?(?=\S)/, "");
const echappe = t => t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
/* noms cités dans un texte, majuscules comprises, du plus long au plus court ; un nom contenu dans un autre déjà trouvé ne compte pas */
export function lecteur(noms, min) {
  const m = new Map();
  noms.forEach(([n, v]) => { const k = sansArticle(n.replace(/’/g, "'").trim()); if (k.length >= min && /^\p{Lu}/u.test(k)) (m.get(k) || m.set(k, []).get(k)).push(v); });
  const l = [...m.keys()].sort((a, b) => b.length - a.length), re = new Map();
  return texte => {
    let t = String(texte).replace(/’/g, "'"); const r = [];
    for (const k of l) {
      if (!t.includes(k)) continue;
      const e = re.get(k) || re.set(k, new RegExp("(?<![\\p{L}\\p{N}-])" + echappe(k) + "(?![\\p{L}\\p{N}-])", "u")).get(k);
      if (e.test(t)) { r.push({ nom: k, v: m.get(k) }); t = t.replace(e, " "); }
    }
    return r;
  };
}
export function lieuxDeduits({ T, C, Z, N, M, donjons, aires, quetes, etapes, objectifs, dialogue }) {
  const nom = (m, i) => T((m.get(i) || {}).nameId).fr, place = m => { const c = C.get(m); return { x: c.posX, y: c.posY, carte: nom(C, m) || nom(Z, c.subAreaId), carteId: m }; };
  const connue = o => o.mapId > 0 && C.has(o.mapId), uniques = l => { const v = new Map(); l.forEach(p => { const k = p.x + "," + p.y + "," + (p.x === undefined ? p.carte : ""); if (!v.has(k)) v.set(k, p); }); return [...v.values()]; };
  /* 0,0 = position par défaut des salles sans place sur la carte : écartée, le nom reste */
  const bon = (par, brut) => { const vrais = brut.filter(p => p.x || p.y || p.x === undefined), l = vrais.length ? vrais : uniques(brut.map(({ x, y, ...p }) => p)); return l.length && l.length <= MAX ? { par, l } : null; };
  /* PNJ : là où d'autres objectifs ou départs de quête le situent ({ q: quête, k: rang de l'objectif, m: carte }).
     Attention, ils bougent : 397 sur 2 484 ont plusieurs positions, parfois dans la même quête. Justesse mesurée en cachant les positions connues (2026-12-27) :
     même endroit avant et après dans la quête 99 %, même endroit dans deux autres quêtes ou plus 96 %, une seule autre quête 77 %, même nom mais autre fiche 22 % (écarté). */
  const pnj = new Map(), parNom = new Map(), voit = (n, q, k, m) => { if (!N.has(n) || !C.has(m)) return; (pnj.get(n) || pnj.set(n, []).get(n)).push({ q, k, m }); const c = nom(N, n); if (c) (parNom.get(c) || parNom.set(c, new Set()).get(c)).add(m); };
  quetes.forEach(q => {
    q.startPosition.forEach(d => voit(d.npcId, q.id, -1, d.mapId));
    q.stepIds.map(i => etapes.get(i)).filter(Boolean).flatMap(e => e.objectiveIds.map(i => objectifs.get(i)).filter(Boolean)).forEach((o, k) => { if (PARLER.includes(o.typeId) && connue(o)) voit(o.parameters.parameter0, q.id, k, o.mapId); });
  });
  const pos = v => C.get(v.m).posX + "," + C.get(v.m).posY, seul = l => l.length > 0 && l.every(v => pos(v) === pos(l[0]));
  const situer = (n, q, k) => {
    const l = pnj.get(n) || []; if (!l.length) return null;
    const ici = l.filter(v => v.q === q), avant = ici.filter(v => v.k < k).pop(), apres = ici.find(v => v.k > k);
    if (avant && apres && pos(avant) === pos(apres)) return { par: "quete", l: [place(avant.m)] };
    if (seul(l)) return { par: new Set(l.map(v => v.q)).size > 1 ? "pnj" : "pnj1", l: [place(l[0].m)] };
    const lieux = p => uniques(p.map(v => place(v.m)));         // il se déplace : ses positions dans cette quête d'abord
    return bon("bouge", lieux([avant, apres].filter(Boolean).concat(l))) || bon("bouge", lieux(ici));
  };
  const lirePnj = lecteur([...parNom].map(([k, l]) => [k, [...l]]), 5);
  /* cartes nommées (boutiques, maisons, salles…), zones, donjons, monstres */
  const cartesNom = []; C.forEach(c => { const n = nom(C, c.id); if (n) cartesNom.push([n, c.id]); });
  const lireCarte = lecteur(cartesNom, 8);
  const donjon = d => ({ ...(C.has(d.entranceMapId) ? place(d.entranceMapId) : {}), carte: T(d.nameId).fr, donjon: d.id }), D = new Map(donjons.map(d => [d.id, d]));
  const zone = z => { const d = D.get(z.dungeonId); return d ? donjon(d) : { carte: T(z.nameId).fr, sz: z.id }; };
  const lireZone = lecteur([...[...Z.values()].map(z => [T(z.nameId).fr, zone(z)]), ...donjons.map(d => [T(d.nameId).fr, donjon(d)])], 6);
  const lireAire = lecteur(aires.map(a => [T(a.nameId).fr, { carte: T(a.nameId).fr }]), 6);
  const lireMonstre = lecteur([...M.values()].filter(m => m.subareas.length).map(m => [T(m.nameId).fr, m.id]), 5);
  const lieuxMonstre = i => uniques(((M.get(i) || {}).subareas || []).filter(z => Z.has(z)).map(z => zone(Z.get(z))));
  const parTexte = (t, monstre) => {
    for (const x of lirePnj(t)) { const r = bon("cite", uniques(x.v.flat().map(place))); if (r) return r; }
    for (const x of lireCarte(t)) { const r = bon("carte", uniques(x.v.map(place))); if (r) return r; }
    for (const x of lireZone(t)) { const r = bon("zone", uniques(x.v)); if (r) return r; }
    if (monstre) for (const x of lireMonstre(t)) { const r = bon("monstre", uniques(x.v.flatMap(lieuxMonstre))); if (r) return r; }
    return null;
  };
  const res = new Map();
  quetes.forEach(q => {
    const tous = q.stepIds.map(i => etapes.get(i)).filter(Boolean).flatMap(e => e.objectiveIds.map(i => objectifs.get(i)).filter(Boolean).map(o => ({ o, e })));
    tous.forEach(({ o, e }, k) => {
      if (connue(o)) return;
      const p = o.parameters, texte = [0, 4].includes(o.typeId) ? T(p.parameter0).fr : "";
      let r = PARLER.includes(o.typeId) ? situer(p.parameter0, q.id, k) : COMBATTRE.includes(o.typeId) ? bon("monstre", lieuxMonstre(p.parameter0)) : texte ? parTexte(texte, o.typeId === 0) : null;
      if (!r && dialogue(o)) { const x = lireZone(dialogue(o)); r = x.length === 1 ? bon("dialogue", uniques(x[0].v)) : null; }
      /* même sous-zone juste avant et juste après, dans la même étape, si le texte ne nomme pas lui-même un autre lieu */
      if (!r && !NOMME.test(texte)) { const avant = tous.slice(0, k).reverse().find(x => connue(x.o)), apres = tous.slice(k + 1).find(x => connue(x.o)), sz = x => x && x.e === e && C.get(x.o.mapId).subAreaId; if (sz(avant) && sz(avant) === sz(apres) && Z.has(sz(avant))) r = { par: "voisin", l: [zone(Z.get(sz(avant)))] }; }
      if (!r && texte) { const x = lireAire(texte)[0]; if (x) r = { par: "zone", l: [x.v[0]] }; }
      if (r) res.set(o.id, r);
    });
  });
  return res;
}
