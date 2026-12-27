/* ═══ Almanax de l'année, titres et ornements, challenges ═══
   Données : tables « almanax », « titres » et « defis » (donnees/convertir.mjs), rangées dans encyclopedie.json :
   ency.almanax = { "AAAA-MM-JJ": [receveur, objet, quantité, type de bonus, bonus, fête] }
   ency.titres = { id: { n: nom, f: au féminin, g: "titre" | "ornement", i: image, s: succès, q: quêtes, o: objets, p: panoplies } }
   ency.defis = { id: { n, d: description, i: icône, x: challenges incompatibles } }
   « Offrande prête » : etat.almanax.prets = [dates]. */
const ALM_JOURS = [[7, "7 jours"], [14, "14 jours"], [30, "30 jours"], [90, "3 mois"], [400, "Toute l'année"]];
const ALM = { duree: 30, texte: "", type: "", dom: null };
const almDate = d => new Date(d + "T12:00:00");
const almFiche = date => { const x = ency && ency.almanax && ency.almanax[date]; return x && { date, receveur: x[0], objet: x[1], quantite: x[2], type: x[3], bonus: x[4], fete: x[5] }; };
/* même forme que la réponse en ligne une fois lue : l'offrande du jour s'affiche sans connexion */
function almanaxLocal(date) {
  const f = almFiche(date), o = f && ency.objets[f.objet];
  return o ? { nom: o[0], quantite: f.quantite, image: iconeItem(o[3]), idObjet: f.objet, bonus: f.bonus } : null;
}
const almPrets = () => new Set(Array.isArray(etat.almanax.prets) ? etat.almanax.prets : []);
function almPreparer(dates, oui) {
  const s = almPrets(); dates.forEach(d => { if (oui) s.add(d); else s.delete(d); });
  etat.almanax.prets = [...s].filter(d => d >= dateAlmanax(0)).sort(); sauver(); almRemplir();
}
function almJours() {                                         // journées à venir, selon la durée choisie
  const debut = dateAlmanax(0), fin = dateAlmanax(ALM.duree - 1);
  return Object.keys(ency.almanax).filter(d => d >= debut && d <= fin).sort().map(almFiche);
}
function ouvrirAlmanax() {
  ouvrirEncyclopedie("almanax");
  const z = document.getElementById("almanax-annee");
  if (!ency || !ency.almanax) {
    ALM.dom = null;
    z.replaceChildren(ency ? el("p", "vide", "Le calendrier se télécharge : quelques secondes…") : carteSansDonnees("bestiaire")); return;
  }
  if (!ALM.dom) almConstruire(z);
  almRemplir();
}
function almConstruire(z) {
  const d = ALM.dom = {}, tete = el("div", "alm-tete"), titre = el("h2", "ency-titre-page", "Almanax de l'année"), outils = el("div", "alm-outils");
  d.champ = el("input", "alm-champ"); d.champ.type = "search"; d.champ.placeholder = "Chercher un bonus, une offrande, une zone…"; d.champ.setAttribute("aria-label", d.champ.placeholder); d.champ.value = ALM.texte;
  d.champ.addEventListener("input", () => { ALM.texte = d.champ.value; almRemplir(); });
  d.type = el("select"); d.type.title = "Filtrer par bonus"; d.type.setAttribute("aria-label", "Filtrer par bonus");
  d.type.append(new Option("Tous les bonus", ""), ...[...new Set(Object.values(ency.almanax).map(x => x[3]))].sort((a, b) => a.localeCompare(b, "fr")).map(t => new Option(t, t))); d.type.value = ALM.type;
  d.type.addEventListener("change", () => { ALM.type = d.type.value; almRemplir(); });
  d.duree = el("select"); d.duree.title = "Période"; d.duree.setAttribute("aria-label", "Période");
  d.duree.append(...ALM_JOURS.map(([n, t]) => new Option(t, n))); d.duree.value = ALM.duree;
  d.duree.addEventListener("change", () => { ALM.duree = Number(d.duree.value); almRemplir(); });
  outils.append(d.champ, d.type, d.duree); tete.append(titre, outils);
  d.jours = el("article", "carte alm-jours"); d.prep = el("article", "carte alm-prep");
  const g = el("div", "alm-grille"); g.append(d.jours, d.prep);
  z.replaceChildren(tete, g);
}
function almObjet(id) { const o = ency.objets[id]; return o ? { nom: o[0], img: iconeItem(o[3]) } : { nom: "Objet " + id, img: "" }; }
function almRemplir() {
  const d = ALM.dom; if (!d || !ency || !ency.almanax) return;
  const mots = norm(ALM.texte).split(/\s+/).filter(Boolean), prets = almPrets(), jour = dateAlmanax(0), periode = almJours();
  const l = periode.filter(f => (!ALM.type || f.type === ALM.type) && mots.every(m => norm([f.type, f.bonus, f.fete, f.receveur, almObjet(f.objet).nom].join(" ")).includes(m)));
  let mois = "";
  d.jours.replaceChildren(el("p", "ency-compte", pluriel(l.length, "jour")), ...l.flatMap(f => {
    const D = almDate(f.date), m = D.toLocaleDateString("fr-FR", { month: "long", year: "numeric" }), tete = m !== mois ? [el("h3", "alm-mois", mois = m)] : [];
    const li = el("div", "alm-jour" + (f.date === jour ? " auj" : "") + (prets.has(f.date) ? " pret" : "")), date = el("div", "alm-date"), t = el("div", "alm-texte"), o = almObjet(f.objet);
    date.append(el("strong", "", String(D.getDate())), el("span", "", f.date === jour ? "auj." : D.toLocaleDateString("fr-FR", { weekday: "short" })));
    const type = el("strong", "", f.type); if (f.fete) type.append(el("em", "alm-fete", f.fete));
    t.append(type, el("p", "", f.bonus));
    const off = boutonEncy("", () => ouvrirObjetEncy(f.objet), "alm-offrande", "Voir la fiche · à donner à " + f.receveur); off.append(iconeOb(o.img, "petite"), el("span", "", f.quantite + " × " + o.nom));
    const c = el("label", "alm-pret"), i = document.createElement("input"); i.type = "checkbox"; i.checked = prets.has(f.date); i.addEventListener("change", () => almPreparer([f.date], i.checked)); c.append(i, " prête"); c.title = "L'offrande est déjà dans ton inventaire ou ta banque";
    li.append(date, t, off, c); return [...tete, li];
  }));
  if (!l.length) d.jours.append(el("p", "vide", "Aucun jour ne correspond sur cette période."));
  /* offrandes à préparer : tout ce qui est affiché et pas encore prêt, un même objet n'apparaît qu'une fois */
  const total = new Map(); l.filter(f => !prets.has(f.date)).forEach(f => { const x = total.get(f.objet) || total.set(f.objet, { n: 0, dates: [] }).get(f.objet); x.n += f.quantite; x.dates.push(f.date); });
  const liste = [...total].map(([id, x]) => ({ id, ...x, ...almObjet(id) }));
  d.prep.replaceChildren(el("h3", "", "À préparer (" + liste.length + ")"), el("p", "note", "Les offrandes des jours affichés. Coche celles que tu as déjà."),
    ...liste.map(x => {
      const li = el("div", "alm-prep-ligne"), i = document.createElement("input"), b = boutonEncy("", () => ouvrirObjetEncy(x.id), "alm-offrande", "Voir la fiche : où le trouver, comment le fabriquer");
      i.type = "checkbox"; i.setAttribute("aria-label", x.nom + " : prêt"); i.addEventListener("change", () => almPreparer(x.dates, true));
      b.append(iconeOb(x.img, "petite"), el("span", "", x.n + " × " + x.nom)); li.append(i, b, el("small", "", almDate(x.dates[0]).toLocaleDateString("fr-FR", { day: "numeric", month: "short" }) + (x.dates.length > 1 ? " +" + (x.dates.length - 1) : "")));
      if (bibliothequeRecettes.recettes[x.id]) li.append(boutonEncy("+ Atelier", () => { metiersAjouter(x.id, x.n); notifier("Almanax", x.n + " × " + x.nom + " ajouté à l'Atelier", true); }, "bouton-petit", "Ajouter à l'Atelier"));
      return li;
    }));
  if (!liste.length) d.prep.append(el("p", "vide", l.length ? "Tout est prêt, bravo !" : "Rien à préparer."));
}

/* données arrivées ou complétées : offrande du jour, page ouverte et recherche */
function almRafraichir() {
  ALM.dom = null; if (ency && ency.almanax) afficherAlmanax();
  if (document.getElementById("almanax-annee").classList.contains("visible")) ouvrirAlmanax();
  afficherEncyVisible();
}

/* ── Rangement à l'import ── */
function almRanger(b, genre, x) {
  if (genre === "galmanax") (b.almanax || (b.almanax = {}))[x.date] = [x.receveur, x.objet, x.quantite, x.type, x.bonus, x.fete || ""];
  else if (genre === "gtitres") {
    const t = { n: frM(x.name), g: x.genre };
    if (x.nameFemale && frM(x.nameFemale) !== t.n) t.f = frM(x.nameFemale); if (x.img) t.i = x.img;
    [["s", x.succes], ["q", x.quetes], ["o", x.objets], ["p", x.panoplies]].forEach(([k, l]) => { if (l && l.length) t[k] = l; });
    if (x.visible || t.s || t.q || t.o || t.p) (b.titres || (b.titres = {}))[x.id] = t;
  } else if (genre === "gdefis" && frM(x.name)) (b.defis || (b.defis = {}))[x.id] = { n: frM(x.name), d: frM(x.description).replace(/en moins de \{1\} tours?/, "en un nombre de tours limité"), i: Number(x.iconId) || 0, x: x.incompatibleChallenges || [] };
}

/* ── Encyclopédie : titres et ornements ── */
const titreObtenu = t => (t.s || []).some(i => { const s = encyRenvois().succes.get(i); return s && succesFait(s); }) || (t.q || []).some(i => quetesFaites()[i]);
const TITRE_SOURCES = [["s", "Succès"], ["q", "Quête"], ["o", "Objet"], ["p", "Panoplie"]];
const iconeTitre = (t, taille) => t.i ? iconeOb(t.i, taille) : el("span", "ency-ico-quete", t.g === "titre" ? "🏷️" : "🎖️");
function ficheTitreEncy(id) {
  const t = ency.titres[id], tete = el("div", "ency-titre-tete"), c = el("div", ""), out = [];
  c.append(el("h2", "", t.n), el("p", "note", (t.g === "titre" ? "Titre" : "Ornement") + (t.f ? " · au féminin : " + t.f : "") + (titreObtenu(t) ? " · obtenu par " + ((persoReference() || {}).nom || "ton personnage") : "")));
  tete.append(iconeTitre(t), c); out.push(tete);
  const r = encyRenvois(), succes = (t.s || []).filter(i => r.succes.has(i)), autres = (t.s || []).filter(i => !r.succes.has(i) && ency.succes[i]);
  if (succes.length) out.push(blocEncy("Donné par le succès", listeLiensSucces(succes)));
  if (autres.length) out.push(blocEncy("Donné par le succès", el("p", "", autres.map(i => ency.succes[i].n).join(", "))));
  if (t.q) out.push(blocEncy("Donné par la quête", ...t.q.map(i => { const q = titreQueteDe(i); return q ? boutonEncy(q.nom, () => ouvrirSolution(q, null, [q]), "bouton-petit", "Voir la solution") : el("p", "", "Quête " + i); })));
  if (t.o) { const g = el("div", "mt-grille"); g.append(...t.o.map(i => tuileObjet(i))); out.push(blocEncy("Donné par un objet", g)); }
  if (t.p) out.push(blocEncy("Donné par une panoplie", ...t.p.map(i => { const p = bibliothequeEquip && bibliothequeEquip.panos[i]; return p ? boutonEncy(p.n, () => ouvrirFicheEncy("panoplies", i), "bouton-petit") : el("p", "", "Panoplie " + i); })));
  if (out.length === 1) out.push(el("p", "note", "Les données du jeu ne disent pas d'où il vient : événement, boutique, classement ou ancienne récompense."));
  return out;
}
function titreQueteDe(id) {
  const R = referentielQuetes; if (!R) return null;
  for (const r of R.regions || []) for (const s of r.succes) { const q = s.quetes.find(x => x.id === id); if (q) return q; }
  return (R.autres || []).find(q => q.id === id) || null;
}
/* ── Encyclopédie : challenges de combat ── */
const iconeDefi = d => { const i = iconeOb(d.i ? "dofus:challenges/" + d.i : ""); i.classList.add("ico-defi"); return i; };
function ficheDefiEncy(id) {
  const d = ency.defis[id], tete = el("div", "ency-titre-tete"), c = el("div", "");
  c.append(el("h2", "", d.n), el("p", "note", "Challenge de combat")); tete.append(iconeDefi(d), c);
  const non = d.x.filter(i => ency.defis[i]).sort((a, b) => ency.defis[a].n.localeCompare(ency.defis[b].n, "fr")), ul = el("div", "ency-defis");
  ul.append(...non.map(i => { const b = boutonEncy("", () => ouvrirFicheEncy("defis", i), "alm-offrande", ency.defis[i].d); b.append(iconeDefi(ency.defis[i]), el("span", "", ency.defis[i].n)); return b; }));
  return [tete, el("p", "ency-desc", d.d), blocEncy("Jamais proposé en même temps que (" + non.length + ")", non.length ? ul : el("p", "note", "Aucune incompatibilité notée dans les données du jeu."))];
}
ENCY_PAGES.titres = {
  chercher: "Rechercher un titre ou un ornement", mot: "résultat", pret: () => !!(ency && ency.titres),
  filtres: [{ cle: "g", titre: "Filtrer par genre", options: () => [["", "Titres et ornements"], ["titre", "Titres"], ["ornement", "Ornements"]] },
    { cle: "source", titre: "Filtrer par origine", options: () => [["", "Toutes les origines"], ...TITRE_SOURCES, ["?", "Origine inconnue"]] },
    { cle: "etat", titre: "Filtrer par avancement", options: () => [["", "Obtenus ou non"], ["afaire", "À obtenir"], ["fait", "Obtenus"]] }],
  lister: f => Object.entries(ency.titres).filter(([, t]) => (!f.g || t.g === f.g) && (!f.source || (f.source === "?" ? !TITRE_SOURCES.some(([k]) => t[k]) : t[f.source])))
    .map(([id, t]) => ({ t, id: Number(id), ok: titreObtenu(t) })).filter(x => !f.etat || x.ok === (f.etat === "fait"))
    .map(({ t, id, ok }) => ({ id, t, nom: t.n, cherche: t.f, niv: 1, max: 1, badge: ok ? ["Obtenu", "termine"] : null, sous: (t.g === "titre" ? "Titre" : "Ornement") + " · " + (TITRE_SOURCES.filter(([k]) => t[k]).map(x => x[1]).join(", ") || "origine inconnue") })),
  icone: l => iconeTitre(l.t), fiche: ficheTitreEncy, sansNiveau: true
};
ENCY_PAGES.defis = {
  chercher: "Rechercher un challenge", mot: "challenge", pret: () => !!(ency && ency.defis), filtres: [], sansNiveau: true,
  lister: () => Object.entries(ency.defis).map(([id, d]) => ({ id: Number(id), d, nom: d.n, cherche: d.d, niv: 1, max: 1, sous: d.d })),
  icone: l => iconeDefi(l.d), fiche: ficheDefiEncy
};
