/* ═══ Assistant par sous-zone ═══
   L'Assistant te place dans une sous-zone et t'aide à la vider : ses séries de quêtes, ses quêtes hors succès, son donjon, ses succès de monstres.
   Il réutilise les objectifs de 08b-guide.js (étapes, cases, validation annulable, petite fenêtre) : seul le choix change.
   Règles (choix de l'utilisateur, 2026-12-19, vérifiées sur une liste d'essai) :
   - une quête appartient à la sous-zone où se passent la plupart de ses objectifs (pas à son point de départ : Balade en Ecaflipus commence à Astrub) ;
   - une série (succès de quêtes) reste groupée dans la sous-zone de la majorité de ses quêtes, une ligne avec la prochaine quête ;
   - un donjon : sous-zone de sa carte d'entrée ; entrée par un portail dans une autre zone (Miausolée depuis Astrub) : rangé dans la zone de ses salles ;
   - un succès de monstres : dans chaque sous-zone où vit un de ses monstres restants ;
   - les quêtes « Dévotion à … » : une seule ligne ;
   - rien ne bloque : « vider » = finir ce qui est faisable maintenant ; trop haut ou bloqué = « Plus tard », avec la raison. */
const SZ_DEVOTION = /^Dévotion (?:à|au|aux) /;
let szIndexCache = null, szContenuCache = null;
const szPossible = () => !!(referentielQuetes && referentielQuetes.sousZones && referentielQuetes.sousZones.length);
const szMode = () => etat.conseiller.mode === "zone" && szPossible();
function szIndex() {
  if (szIndexCache && szIndexCache.ref === referentielQuetes) return szIndexCache;
  const parId = new Map(), carte = new Map(), quete = new Map();
  (referentielQuetes.sousZones || []).forEach(z => { parId.set(z.id, z); (z.c || []).forEach(m => carte.set(m, z.id)); });
  return szIndexCache = { ref: referentielQuetes, parId, carte, quete, aires: referentielQuetes.aires || {} };
}
/* une zone entière peut aussi être choisie : clé "a<numéro de zone>" à la place d'un numéro de sous-zone */
const szEstAire = z => typeof z === "string" && /^a\d+$/.test(z), szAireId = z => Number(String(z).slice(1));
const szSousZonesDe = a => (referentielQuetes.sousZones || []).filter(z => z.a === a);
const szNom = id => { if (szEstAire(id)) return szIndex().aires[szAireId(id)] || ""; const z = szIndex().parId.get(id); return z ? z.n : ""; };
const szAire = id => { if (szEstAire(id)) return "Zone entière"; const z = szIndex().parId.get(id); return z ? szIndex().aires[z.a] || "" : ""; };
/* lignes d'une sous-zone, ou de toute une zone (sans doublon : un succès de monstres peut être dans plusieurs sous-zones) */
function szLignes(z) {
  const C = szContenu();
  if (!szEstAire(z)) return C.get(z) || [];
  const vues = new Map();
  szSousZonesDe(szAireId(z)).forEach(sz => (C.get(sz.id) || []).forEach(x => {
    const deja = vues.get(x.cle);
    if (!deja || (deja.fait && !x.fait)) vues.set(x.cle, { ...x, ou: sz.n });
  }));
  return [...vues.values()].sort((a, b) => (a.fait ? 1 : 0) - (b.fait ? 1 : 0) || (a.niveau || 0) - (b.niveau || 0) || a.nom.localeCompare(b.nom, "fr"));
}
const szExiste = z => szEstAire(z) ? szSousZonesDe(szAireId(z)).some(x => szContenu().has(x.id)) : szContenu().has(z);
/* sous-zone principale d'une quête : celle de la plupart de ses objectifs ; le départ ne fait que départager */
function szDeQuete(q) {
  const I = szIndex();
  if (I.quete.has(q.id)) return I.quete.get(q.id);
  const n = new Map(), plus = (z, v) => { if (z) n.set(z, (n.get(z) || 0) + v); };
  (q.etapes || []).forEach(e => (e.objectifs || []).forEach(o => plus(I.carte.get(o.carteId), 1)));
  if (q.depart) plus(I.carte.get(q.depart.carteId), 0.1);
  const z = [...n.entries()].sort((a, b) => b[1] - a[1])[0];
  I.quete.set(q.id, z ? z[0] : 0);
  return z ? z[0] : 0;
}
const szMajoritaire = ids => { const n = new Map(); ids.forEach(z => { if (z) n.set(z, (n.get(z) || 0) + 1); }); const m = [...n.entries()].sort((a, b) => b[1] - a[1])[0]; return m ? m[0] : 0; };
/* sous-zone d'un donjon : carte d'entrée ; portail vers une autre zone : la sous-zone extérieure de la zone de ses salles la plus proche de son niveau */
function szDeDonjon(d) {
  const I = szIndex(), salles = I.parId.get(d.sz);
  let entree = I.carte.get(d.entree);
  if (entree && (I.parId.get(entree) || {}).d > 0) entree = 0;      // carte d'entrée = première salle (24 donjons) : on prend le dehors ci-dessous
  if (entree && (!salles || I.parId.get(entree).a === salles.a)) return entree;
  if (salles) {
    const dehors = (referentielQuetes.sousZones || []).filter(z => z.a === salles.a && z.d < 0 && z.v).sort((a, b) => Math.abs(a.l - d.niveauMin) - Math.abs(b.l - d.niveauMin))[0];
    if (dehors) return dehors.id;
  }
  return entree || 0;
}
/* objectif « quête hors succès » (ou groupe de quêtes de dévotion), même forme que les séries de 08b-guide.js */
function szObjectifHors(cle, nom, quetes, perso, faites) {
  const s = { id: cle, nom, quetes, hors: true }, p = progressionSuccesQuetes(s);
  if (p.termine) return { fait: true, s, p };
  const lot = lotDeQuetes(p.restantes, perso, faites, false), essai = lot || lotDeQuetes(p.restantes, perso, faites, true);
  const aire = szAire(szDeQuete(quetes[0]));
  const o = lot ? { cle, genre: "quete", nom, niveau: lot.niveau, adaptatif: lot.adaptatif, suite: lot.suite, suiteNiveau: lot.suiteNiveau, total: p.total, fait: p.nb, unite: "quête", regions: aire ? [aire] : [], s, hors: true, quetes: lot.quetes, avant: lot.avant, douteux: lot.douteux,
    etapes: () => etapesQuetes(lot.quetes, aire, q => { faites[q.id] = true; }) } : null;
  return { o, s, p, essai };
}
/* Tout le contenu de chaque sous-zone pour le personnage sélectionné : Map(sz → [lignes]) ; recalculé au plus une fois par seconde */
function szContenu() {
  const perso = persoReference();
  if (!perso) return new Map();
  const faites = quetesFaites(), cle = perso.id + "|" + Object.keys(faites).length + "|" + JSON.stringify(progActive().donjons).length + "|" + JSON.stringify(etatMonstres()).length + "|" + JSON.stringify(guidePas()).length;
  if (szContenuCache && szContenuCache.cle === cle && Date.now() - szContenuCache.t < 1000) return szContenuCache.res;
  const niveau = Number(perso.niveau) || 0, res = new Map(), ajoute = (z, x) => { if (!z) return; const ev = x.fait ? "" : evDeSz(z); if (evFerme(ev)) Object.assign(x, { o: null, etat: x.etat === "ecarte" ? "ecarte" : "plustard", raison: "événement fermé (" + evNom(ev) + ")" }); if (!res.has(z)) res.set(z, []); res.get(z).push(x); };
  const objectifs = new Map(guideObjectifs().map(o => [o.cle, o])), exclus = guideExclus();
  // pas proposée : un prérequis à finir, une condition non remplie (alignement, métier…) ou un niveau trop haut
  const condition = essai => essai && !(essai.avant && essai.avant.length) && essai.niveau <= niveau;
  const etatLot = (essai, o) => o ? (o.adaptatif ? "adapte" : "afaire") : essai && essai.avant && essai.avant.length || condition(essai) ? "bloque" : "plustard";
  const raison = essai => essai && essai.avant && essai.avant.length ? "d'abord « " + (nomQueteGuide(essai.avant[0]) || "une autre quête") + " »" : condition(essai) ? essai.manque && essai.manque.length ? essai.manque.slice(0, 2).join(", ") : "condition non remplie" : essai ? "niveau " + essai.niveau : "";
  const g = classesDuGroupe(), dansSucces = new Set();
  // séries de quêtes
  (referentielQuetes.regions || []).forEach(r => r.succes.forEach(s => {
    const qs = s.quetes.filter(q => quetePertinente(q, g));
    s.quetes.forEach(q => dansSucces.add(q.id));
    if (!qs.length) return;
    const z = szMajoritaire(qs.map(szDeQuete)), p = progressionSuccesQuetes(s), c = "quete:" + s.id;
    if (p.termine) { ajoute(z, { cle: c, genre: "quete", nom: s.nom, fait: true }); return; }
    const o = objectifs.get(c) || null, essai = o ? null : lotDeQuetes(p.restantes, perso, faites, true);
    const prochaine = (o ? null : essai && essai.quetes[0]) || p.restantes[0];
    ajoute(z, { cle: c, genre: "quete", nom: s.nom, detail: "« " + prochaine.nom + " » · " + p.nb + "/" + p.total, o, etat: exclus.includes(c) ? "ecarte" : etatLot(essai, o), niveau: o ? o.niveau : essai ? essai.niveau : prochaine.niveau, raison: o ? "" : raison(essai), s, av: [p.nb, p.total] });
  }));
  // quêtes hors succès ; les « Dévotion à … » d'une même sous-zone en une seule ligne
  const devotions = new Map();
  ((referentielQuetes.autres) || []).forEach(q => {
    if (dansSucces.has(q.id) || !quetePertinente(q, g)) return;
    const z = szDeQuete(q);
    if (SZ_DEVOTION.test(q.nom)) { if (!devotions.has(z)) devotions.set(z, []); devotions.get(z).push(q); return; }
    const x = szObjectifHors("hq:" + q.id, q.nom, [q], perso, faites);
    ajoute(z, x.fait ? { cle: "hq:" + q.id, genre: "quete", nom: q.nom, fait: true } : { cle: "hq:" + q.id, genre: "quete", nom: q.nom, detail: "Quête hors succès", o: x.o, etat: exclus.includes("hq:" + q.id) ? "ecarte" : etatLot(x.essai, x.o), niveau: x.o ? x.o.niveau : x.essai ? x.essai.niveau : q.niveau, raison: x.o ? "" : raison(x.essai), s: x.s, av: [x.p.nb, x.p.total] });
  });
  devotions.forEach((l, z) => {
    const c = "hg:" + z, x = szObjectifHors(c, "Quêtes de dévotion", l, perso, faites);
    ajoute(z, x.fait ? { cle: c, genre: "quete", nom: "Quêtes de dévotion", fait: true } : { cle: c, genre: "quete", nom: "Quêtes de dévotion", detail: x.p.nb + "/" + x.p.total + " quêtes", o: x.o, etat: exclus.includes(c) ? "ecarte" : etatLot(x.essai, x.o), niveau: x.o ? x.o.niveau : x.essai ? x.essai.niveau : l[0].niveau, raison: x.o ? "" : raison(x.essai), s: x.s, av: [x.p.nb, x.p.total] });
  });
  // donjons
  ((referentiel && referentiel.donjons) || []).forEach(d => {
    const z = szDeDonjon(d), p = progressionDonjon(d), c = "donjon:" + d.id;
    if (!z || !p.total) return;
    if (p.termine || p.tousCoches) { ajoute(z, { cle: c, genre: "donjon", nom: d.nom, fait: true }); return; }
    const o = objectifs.get(c) || null;
    ajoute(z, { cle: c, genre: "donjon", nom: d.nom, detail: p.nb + "/" + p.total + " succès", o, etat: exclus.includes(c) ? "ecarte" : o ? "afaire" : "plustard", niveau: d.niveauMin, raison: o ? "" : p.semaine ? "fait cette semaine" : "niveau " + d.niveauMin, d, av: [p.nb, p.total] });
  });
  // succès de monstres : dans chaque sous-zone où vit un monstre de la liste (encore à battre)
  const ouVit = new Map();
  (referentielQuetes.sousZones || []).forEach(z => { if (z.d < 0) (z.m || []).forEach(m => (ouVit.get(m) || ouVit.set(m, []).get(m)).push(z.id)); });
  ((referentielQuetes.monstres) || []).forEach(cat => cat.succes.forEach(s => {
    if (monstresSontSucces(s) || !s.monstres.length) return;
    const c = "monstre:" + s.id, fini = monstresTousCoches(s), coches = etatMonstres().coches[s.id] || {}, zones = new Map();
    s.monstres.forEach(m => (ouVit.get(m.id) || []).forEach(z => { if (!zones.has(z)) zones.set(z, []); zones.get(z).push(m); }));
    const o = objectifs.get(c) || null;
    zones.forEach((ms, z) => {
      const reste = ms.filter(m => !coches[m.id]);
      if (fini || !reste.length) { ajoute(z, { cle: c, genre: "monstre", nom: s.nom, fait: true }); return; }
      ajoute(z, { cle: c, genre: "monstre", nom: s.nom, detail: reste.map(m => m.nom).slice(0, 4).join(", ") + (reste.length > 4 ? "…" : ""), o, etat: exclus.includes(c) ? "ecarte" : o ? "afaire" : "plustard", niveau: s.niveau || 0, raison: o ? "" : "niveau " + (s.niveau || 0), s, av: [ms.length - reste.length, ms.length] });
    });
  }));
  res.forEach(l => l.sort((a, b) => (a.fait ? 1 : 0) - (b.fait ? 1 : 0) || (a.niveau || 0) - (b.niveau || 0) || a.nom.localeCompare(b.nom, "fr")));
  szContenuCache = { cle, t: Date.now(), res };
  return res;
}
const szDispo = l => l.filter(x => !x.fait && x.o && (x.etat === "afaire" || x.etat === "adapte"));
function szAvancement(z) {
  const l = szLignes(z), faits = l.filter(x => x.fait).length;
  return { faits, total: l.length, dispo: szDispo(l).length, reste: l.filter(x => !x.fait && x.etat !== "ecarte").length };
}
/* sous-zone conseillée ensuite : il reste quelque chose de faisable ; la même zone d'abord (au départ : la région de la dernière validation),
   puis la plus facile (ordre choisi par l'utilisateur : du plus facile au plus dur) */
function szSuggestion(sauf, genre) {
  const dispo = l => szDispo(l).filter(x => !genre || x.genre === genre);
  const I = szIndex(), C = szContenu(), region = norm(guideEtat().zones[guidePerso()] || "");
  const aire = szEstAire(sauf) ? szAireId(sauf) : null, ici = aire !== null ? { a: aire } : I.parId.get(sauf), memeZone = x => ici ? x.a === ici.a : !!region && norm(I.aires[x.a] || "") === region;
  const l = [...C.keys()].filter(z => z !== sauf && dispo(C.get(z)).length && !(aire !== null && (I.parId.get(z) || {}).a === aire)).filter(z => dispo(C.get(z)).length).map(z => ({ z, x: I.parId.get(z) })).filter(y => y.x);
  l.sort((a, b) => memeZone(b.x) - memeZone(a.x) || a.x.l - b.x.l || dispo(C.get(b.z)).length - dispo(C.get(a.z)).length);
  return l.length ? l[0].z : 0;
}
const szCourante = () => { const c = etat.conseiller; if (!c.sz || typeof c.sz !== "object") c.sz = {}; return c.sz; };
function szAller(z) {
  szCourante()[guidePerso()] = z; etat.conseiller.mode = "zone";      // demandé depuis la carte : l'Assistant passe « Par zone »
  const id = guidePerso();
  delete guideEtat().objectifs[id];
  sauver(); afficherConseiller();
  if (typeof majAccueil === "function") majAccueil();
}
/* Remplace guideChoisir en mode sous-zone (même forme de résultat) */
function szChoisir() {
  const c = guideEtat(), id = guidePerso(), envie = c.envie || "", duGenre = x => !envie || x.genre === envie;
  let z = szCourante()[id];
  if (!z || !szExiste(z)) { z = szSuggestion(0, envie); if (z) { szCourante()[id] = z; sauver(); } }
  // un genre choisi dans le menu et rien de ce genre ici : la sous-zone la plus proche qui en a
  if (envie && z && !szDispo(szLignes(z)).some(duGenre)) { const z2 = szSuggestion(z, envie); if (z2) { z = z2; szCourante()[id] = z; sauver(); } }
  // récompenses à aller chercher (« Parler à … » une fois tout le reste fait) : proposées où que tu sois, en premier
  const exclus = guideExclus(), parler = envie ? [] : guideObjectifs().filter(o => o.genre === "parler" && !exclus.includes(o.cle));
  const recompenses = parler.map(o => ({ cle: o.cle, genre: "parler", nom: o.nom, detail: o.qui + (o.recompense.length ? " · " + o.recompense.join(", ") : ""), o, etat: "afaire", niveau: 0, s: o.s }));
  const lignes = szLignes(z), liste = [...parler, ...szDispo(lignes).filter(duGenre).map(x => x.o)], tous = liste;
  let o = liste.find(x => x.cle === c.objectifs[id]) || null;
  // « Faire maintenant » depuis une autre page : l'objectif demandé, même hors de la sous-zone
  if (!o && c.force[id] && c.force[id] === c.objectifs[id]) o = guideObjectifs().find(x => x.cle === c.force[id]) || null;
  if (!o && liste.length) { o = guideOrdreReporte(liste)[0]; c.objectifs[id] = o.cle; sauver(); }
  let suivante = szSuggestion(z, envie);
  if (suivante && szEstAire(z)) suivante = "a" + szIndex().parId.get(suivante).a;
  const zone = { id: z, nom: szNom(z), aire: szAire(z), ...szAvancement(z), lignes, suivante, recompenses };
  // champs que la page attend
  liste.forEach(x => { x.lieu = szNom(z); x.memeRegion = false; x.autour = liste.length - 1; if (!x.atelier) x.atelier = []; });
  if (o) { if (!o.atelier || !o.atelier.length) o.atelier = guideAtelier(o, guideBesoins()); if (!o.lieu) o.lieu = ""; }
  if (!o) return { objectif: null, tous, liste, niveauFini: false, zone };
  if (guideCle !== id + o.cle) { guideCle = id + o.cle; guideVue = 0; }
  const etapes = o.etapes();
  guideVue = Math.max(0, Math.min(guideVue, etapes.length - 1));
  return { objectif: o, etapes, etape: etapes[guideVue] || null, tous, liste, niveauFini: false, zone };
}

/* ── Affichage (page de l'Assistant) ── */
const SZ_ETATS = { afaire: "À faire", adapte: "S'adapte", plustard: "Plus tard", bloque: "Bloqué", ecarte: "Écarté" };
const szIcone = x => x.genre === "donjon" && x.d ? iconeDonjon(x.d, "petite") : x.s ? iconeSucces(x.s, "petite") : el("span", "icone-donjon petite");
function szPastille(x) {
  const t = x.etat === "plustard" && x.niveau ? "Niv. " + x.niveau : SZ_ETATS[x.etat] || "";
  const p = el("span", "sz-pastille sz-p-" + x.etat, t);
  if (x.raison) p.title = x.raison;
  return p;
}
function szLigne(x, g) {
  const li = el("li", "sz-ligne sz-" + x.etat), t = el("div", "sz-ligne-texte"), actif = x.o && g.objectif && x.cle === g.objectif.cle;
  const infos = [GUIDE_GENRES[x.genre], x.ou ? "📍 " + x.ou : "", x.detail, x.etat === "afaire" && x.niveau ? "niveau " + x.niveau : "", x.raison && x.etat !== "afaire" && !(x.etat === "plustard" && /^niveau/.test(x.raison)) ? x.raison : ""].filter(Boolean);
  t.append(el("strong", "", x.nom), el("small", "", infos.join(" · ")));
  if (x.av && x.av[1] > 1) { const j = el("span", "sz-mini-jauge"), r = document.createElement("i"); r.style.width = (100 * x.av[0] / x.av[1]) + "%"; j.append(r); t.append(j); }
  const droite = el("div", "sz-ligne-droite");
  droite.append(actif ? el("span", "sz-pastille sz-p-encours", "En cours") : szPastille(x));
  if (x.o && !actif && x.etat !== "ecarte") droite.append(boutonEncy("Faire", () => guidePrendre(x.cle), "bouton-petit sz-faire", "En faire l'objectif en cours"));
  li.append(szIcone(x), t, droite);
  if (actif) li.classList.add("actif");
  return li;
}
function szBandeau(g) {
  const zn = g.zone, b = el("section", "sz-bandeau");
  b.append(conseilOnglets());
  if (!zn || !zn.id) { b.append(el("p", "note", "Aucune sous-zone avec quelque chose à faire pour l'instant.")); return b; }
  const envie = guideEtat().envie || "", duGenre = x => !envie || x.genre === envie;
  const ouverts = zn.lignes.filter(x => !x.fait && duGenre(x)), dispo = ouverts.filter(x => x.o && (x.etat === "afaire" || x.etat === "adapte")), autres = ouverts.filter(x => !dispo.includes(x));
  const nivs = szEstAire(zn.id) ? szSousZonesDe(szAireId(zn.id)).map(x => x.l) : [(szIndex().parId.get(zn.id) || {}).l || 0];
  const niveauZone = Math.min(...nivs) === Math.max(...nivs) ? nivs[0] : Math.min(...nivs) + " à " + Math.max(...nivs), pc = zn.total ? Math.round(100 * zn.faits / zn.total) : 0;
  const tete = el("div", "sz-tete"), titre = el("div", "sz-titre"), puces = el("div", "sz-puces");
  titre.append(el("span", "sz-sur", szEstAire(zn.id) ? "🗺️ Zone entière en cours" : "📍 Sous-zone en cours" + (zn.aire ? " · " + zn.aire : "")), el("span", "sz-nom", zn.nom));
  puces.append(el("span", "sz-puce", "niv. " + niveauZone), el("span", "sz-puce sz-puce-ok", dispo.length + " à faire"));
  if (autres.length) puces.append(el("span", "sz-puce", autres.length + " plus tard"));
  if (envie) {                                             // menu « Tous les contenus » : rappel du filtre, un clic l'enlève
    const f = boutonEncy("Seulement : " + ({ donjon: "Donjons", monstre: "Succès de monstres", quete: "Quêtes" }[envie] || envie) + " ✕", () => { guideEtat().envie = ""; sauver(); afficherConseiller(); }, "sz-puce sz-puce-filtre", "Revenir à tous les contenus de la sous-zone");
    puces.append(f);
  }
  titre.append(puces);
  tete.append(titre, boutonEncy(szListeOuverte ? "Fermer la liste" : "Changer de zone", () => { szListeOuverte = !szListeOuverte; afficherConseiller(); }, "bouton-petit sz-changer", "Choisir une autre sous-zone"));
  const jauge = el("div", "sz-jauge"), rempli = document.createElement("i");
  rempli.style.width = pc + "%"; jauge.append(rempli);
  const avance = el("div", "sz-avance"); avance.append(jauge, el("span", "", zn.faits + " / " + zn.total + " · " + pc + " %"));
  b.append(tete, avance);
  if (szListeOuverte) b.append(szListe(zn.id));
  if ((zn.recompenses || []).length) {
    const r = el("div", "sz-recompenses"), ul = el("ul", "sz-lignes");
    zn.recompenses.forEach(x => ul.append(szLigne(x, g)));
    r.append(el("h4", "", "🎁 Récompense" + (zn.recompenses.length > 1 ? "s" : "") + " à récupérer"), ul);
    b.append(r);
  }
  if (dispo.length) { const ul = el("ul", "sz-lignes"); dispo.forEach(x => ul.append(szLigne(x, g))); b.append(ul); }
  if (autres.length) {
    const det = el("details", "sz-plustard"), ul = el("ul", "sz-lignes");
    det.open = szPlusTardOuvert; det.addEventListener("toggle", () => { szPlusTardOuvert = det.open; });
    autres.forEach(x => ul.append(szLigne(x, g)));
    det.append(el("summary", "", "Plus tard ou bloqué (" + autres.length + ")"), ul);
    b.append(det);
  }
  if (!dispo.length) b.append(el("p", "sz-fin", envie ? "Plus rien de ce type à faire ici pour l'instant." : "🎉 Tout ce qui est faisable ici est fait : la suite est proposée à droite."));
  return b;
}
let szListeOuverte = false, szPlusTardOuvert = false, szFiltre = "";
/* « Changer de zone » : les zones en cartes dépliables, leurs sous-zones avec niveau, avancement et ce qui reste à faire */
function szJauge(faits, total, classe) {
  const j = el("span", "sz-j " + (classe || "")), r = document.createElement("i");
  r.style.width = (total ? 100 * faits / total : 0) + "%"; j.append(r);
  return j;
}
function szListe(courante) {
  const C = szContenu(), I = szIndex(), boite = el("div", "sz-liste"), haut = el("div", "sz-liste-haut"), champ = document.createElement("input");
  champ.type = "search"; champ.placeholder = "🔎 Chercher une zone ou une sous-zone…"; champ.value = szFiltre; champ.setAttribute("aria-label", "Chercher une zone");
  const seulement = el("label", "sz-seul"), caseSeul = document.createElement("input");
  caseSeul.type = "checkbox"; caseSeul.checked = szSeulementAFaire;
  seulement.append(caseSeul, " Avec quelque chose à faire");
  haut.append(champ, seulement);
  const corps = el("div", "sz-liste-corps");
  const peindre = () => {
    const f = norm(szFiltre.trim()), parAire = new Map();
    [...C.keys()].map(z => I.parId.get(z)).filter(Boolean).forEach(z => { const a = I.aires[z.a] || "Autres"; if (!parAire.has(a)) parAire.set(a, []); parAire.get(a).push(z); });
    const aires = [...parAire.entries()].map(([a, zs]) => {
      const vues = zs.filter(z => (!f || norm(a).includes(f) || norm(z.n).includes(f)) && (!szSeulementAFaire || szAvancement(z.id).dispo || z.id === courante)).sort((x, y) => x.l - y.l || x.n.localeCompare(y.n, "fr"));
      return { a, zs, vues, mini: Math.min(...zs.map(z => z.l)), maxi: Math.max(...zs.map(z => z.l)) };
    }).filter(x => x.vues.length).sort((x, y) => x.mini - y.mini || x.a.localeCompare(y.a, "fr"));
    if (!aires.length) { corps.replaceChildren(el("p", "note", "Aucune sous-zone ne correspond.")); return; }
    corps.replaceChildren(...aires.map(({ a, zs, vues, mini, maxi }) => {
      const av = zs.map(z => szAvancement(z.id)), faits = av.reduce((n, x) => n + x.faits, 0), total = av.reduce((n, x) => n + x.total, 0), dispo = av.reduce((n, x) => n + x.dispo, 0);
      const idAire = zs[0].a, cleAire = "a" + idAire, aireIci = courante === cleAire;
      const det = el("details", "sz-aire" + (aireIci || zs.some(z => z.id === courante) ? " ici" : "") + (total && faits === total ? " finie" : "")), sum = el("summary", ""), nom = el("span", "sz-aire-nom");
      det.open = !!f || zs.some(z => z.id === courante);
      nom.append(el("strong", "", a), el("small", "", "niv. " + (mini === maxi ? mini : mini + " à " + maxi) + " · " + zs.length + " sous-zone" + (zs.length > 1 ? "s" : "")));
      const droite = el("span", "sz-aire-droite");
      const toute = boutonEncy(aireIci ? "Zone en cours" : "Toute la zone", ev => { ev.preventDefault(); ev.stopPropagation(); if (!aireIci) { szListeOuverte = false; szAller(cleAire); } }, "sz-toute" + (aireIci ? " actif" : ""), "Suivre toute la zone « " + a + " » d'un coup");
      droite.append(toute, szJauge(faits, total), el("span", "sz-compte", faits + "/" + total));
      droite.append(dispo ? el("span", "sz-pastille sz-p-afaire", dispo + " à faire") : el("span", "sz-pastille sz-p-fini", total && faits === total ? "✓ Terminée" : "Plus tard"));
      sum.append(nom, droite);
      det.append(sum);
      const ul = el("ul", "sz-sous");
      vues.forEach(z => {
        const x = szAvancement(z.id), ici = z.id === courante, fini = x.total && x.faits === x.total;
        const li = el("li", (ici ? "actif " : "") + (fini ? "finie" : "")), b = boutonEncy("", () => { szListeOuverte = false; szAller(z.id); }, "sz-choix", ici ? "Sous-zone en cours" : "Aller dans cette sous-zone");
        b.append(el("span", "sz-niv", String(z.l)), el("span", "sz-choix-nom", (fini ? "✓ " : "") + z.n), szJauge(x.faits, x.total), el("span", "sz-compte", x.faits + "/" + x.total),
          ici ? el("span", "sz-pastille sz-p-encours", "Ici") : x.dispo ? el("span", "sz-pastille sz-p-afaire", x.dispo + " à faire") : el("span", "sz-pastille", fini ? "Fini" : "Plus tard"));
        li.append(b); ul.append(li);
      });
      det.append(ul);
      return det;
    }));
  };
  champ.addEventListener("input", () => { szFiltre = champ.value; peindre(); });
  caseSeul.addEventListener("change", () => { szSeulementAFaire = caseSeul.checked; peindre(); });
  boite.append(haut, corps);
  peindre();
  setTimeout(() => { const a = corps.querySelector("li.actif"); if (a) corps.scrollTop = a.offsetTop - corps.clientHeight / 3; }, 0);   // la liste seule défile, la recherche reste visible
  return boite;
}
let szSeulementAFaire = false;
/* page en deux colonnes qui tiennent dans la fenêtre : la sous-zone à gauche, l'objectif en cours (puis l'historique) à droite, chacune défile seule */
let szPose = "";
function szPoser(reco, g, contenu, pied) {
  const droite = el("div", "sz-droite");
  if (contenu.length) droite.append(...contenu);
  else droite.append(szCarteSuite(g));
  droite.append(...[blocEcartes()].filter(Boolean), blocHistorique());
  reco.className = "sz-grille";
  const gauche = g.conseil ? conseilColonne(g) : szBandeau(g), avant = [...reco.children].map(x => x.scrollTop);
  reco.replaceChildren(gauche, droite, pied);
  if (szPose === guideCle) { gauche.scrollTop = avant[0] || 0; droite.scrollTop = avant[1] || 0; }      // même objectif : la page ne remonte pas
  szPose = guideCle;
}
/* zone vidée : l'Assistant propose la suivante */
function szCarteSuite(g) {
  const zn = g.zone, carte = el("section", "sz-suite");
  if (!zn || !zn.id) { carte.append(el("h3", "", "Plus rien à ta portée pour l'instant"), el("p", "note", "Bravo ! Reviens quand tu auras pris des niveaux.")); return carte; }
  const envie = guideEtat().envie || "";
  carte.append(el("span", "sz-suite-icone", "🎉"), el("h3", "", (szEstAire(zn.id) ? "Zone « " : "Sous-zone « ") + zn.nom + " » terminée !"),
    el("p", "note", envie ? "Plus rien de ce type à faire ici pour l'instant." : "Tout ce qui est faisable maintenant est fait." + (zn.reste ? " Il reste " + zn.reste + " objectif" + (zn.reste > 1 ? "s" : "") + " pour plus tard (niveau ou prérequis)." : "")));
  if (zn.suivante) {
    const x = szAvancement(zn.suivante), prop = el("div", "sz-suite-prop");
    prop.append(el("small", "", "Je te propose ensuite"), el("strong", "", szNom(zn.suivante)), el("small", "", [szAire(zn.suivante), x.dispo + " à faire", x.faits + "/" + x.total + " fait" + (x.faits > 1 ? "s" : "")].filter(Boolean).join(" · ")));
    const actions = el("div", "sz-suite-actions");
    actions.append(boutonEncy("Y aller", () => szAller(zn.suivante), "bouton", "Passer à cette zone"));
    const sz = szEstAire(zn.suivante) ? null : szIndex().parId.get(zn.suivante);
    if (sz) actions.append(boutonEncy("Toute la zone « " + (szIndex().aires[sz.a] || "") + " »", () => szAller("a" + sz.a), "bouton-petit", "Suivre toute la zone d'un coup"));
    actions.append(boutonEncy("Choisir moi-même", () => { szListeOuverte = true; afficherConseiller(); }, "bouton-petit", "Ouvrir la liste des zones"));
    carte.append(prop, actions);
  } else carte.append(el("p", "", "Plus aucune autre zone n'a quelque chose à ta portée : bravo !"));
  return carte;
}
/* petite fenêtre : la sous-zone en cours et la suivante */
function szDonneesGuide(g) {
  const zn = g.zone;
  if (!zn || !zn.id) return null;
  return { nom: zn.nom, aire: zn.aire, faits: zn.faits, total: zn.total, suivante: zn.suivante ? szNom(zn.suivante) : "" };
}
