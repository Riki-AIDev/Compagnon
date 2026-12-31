/* ═══ Historique complet (page « Historique ») ═══
   Tout ce qui est noté dans Compagnon, gardé dans son propre fichier (historique.jsonl) : une ligne par activité, on ne fait qu'ajouter.
     { t: date, g: genre, n: titre, d?: détail, i?: personnage, q?: son nom, r?: [[personnage, nom] qui l'ont reçue], k?: clé }
   Une ligne sans genre corrige la dernière activité qui porte la même clé : { t, k, x: 1 } (annulée), { t, k, x: 0 } (rétablie), { t, k, r } (reçue par).
   L'historique de l'Assistant (37-historique.js) reste la page où l'on annule et corrige ; ici, on consulte. */
const HC_GENRES = { quete: ["Quêtes", "📜"], donjon: ["Donjons", "🏰"], succes: ["Succès", "🏆"], monstre: ["Monstres", "🐾"], avis: ["Avis de recherche", "🔎"], objectif: ["Objectifs", "🎯"], guilde: ["Missions de guilde", "🛡️"], almanax: ["Almanax", "📅"], niveau: ["Niveaux", "⬆️"], craft: ["Fabrications", "🔨"], elevage: ["Élevage", "🐴"], chasse: ["Chasses au trésor", "🗺️"], dopeul: ["Dopeuls", "🥊"], archi: ["Archimonstres", "👾"] };
const HC_PAGE = 200;
const hc = { lignes: null, demande: false, vus: HC_PAGE, genre: "", perso: "", jours: 0, terme: "" };
let hcPhoto = null;                       // dernier état connu : niveaux, alignement, offrande, archimonstres, Dopeuls
const hcAttente = new Map();              // niveaux en cours de saisie : notés une fois stables

/* ── Écrire ── */
function hcEcrire(l) {
  if (!etatCharge) return;
  envoyer("historique-ajouter:" + JSON.stringify(l));
  if (hc.lignes) { hcRanger(hc.lignes, l); hcRafraichir(); }
}
function hcNoter(g, n, plus = {}) {
  const l = { t: plus.t || Date.now(), g, n: String(n).slice(0, 160) }, p = plus.i && etat.groupe.find(x => x.id === plus.i);
  if (plus.d) l.d = String(plus.d).slice(0, 600);
  if (p) { l.i = p.id; l.q = p.nom || "Sans nom"; }
  if (plus.r && plus.r.length) l.r = plus.r;
  if (plus.k) l.k = plus.k;
  hcEcrire(l);
}
const hcCorriger = (k, x) => hcEcrire({ t: Date.now(), k, ...x });
/* une ligne lue ou ajoutée ; l.x = annulée */
function hcRanger(liste, l) {
  if (HC_GENRES[l.g]) { liste.push({ ...l }); return; }
  if (!l.k) return;
  for (let i = liste.length - 1; i >= 0; i--) if (liste[i].k === l.k) { if ("x" in l) liste[i].x = l.x; if (l.r) liste[i].r = l.r; return; }
}

/* ── Validations (quêtes, donjons, succès, monstres, avis) : appelé par 37-historique.js ── */
const hcRecus = e => [...new Set(e.a.flatMap(n => n.p))].map(id => [id, nomPerso(id)]);
function hcGenre(e) {
  const a = e.a.map(n => n.chemin), a1 = f => a.some(f);
  return a1(c => c[0] === "donjons") ? "donjon" : a1(c => c[0] === "succes" || (c[0] === "monstresSucces" && c[1] === "faits")) ? "succes" : a1(c => c[0] === "quetes") ? "quete" : a1(c => c[0] === "monstresSucces") ? "monstre" : "avis";
}
function hcValidation(e, d) {
  const detail = [d.sous && d.sous !== "Quête" ? d.sous : "", d.detail && d.detail !== d.nom ? d.detail : ""].filter(Boolean).join(" · ");
  hcNoter(hcGenre(e), d.nom, { t: e.t, i: e.s, d: detail, r: hcRecus(e), k: "v:" + e.t });
}
const hcSuivreValidation = e => hcCorriger("v:" + e.t, { x: e.x ? 1 : 0, r: hcRecus(e) });
/* une validation entièrement décochée ailleurs (feuille de route, fiche…) n'a pas eu lieu */
function hcVerifier() { histo().forEach(e => { if (!e.x && !e.h && !histoReste(e).length) { e.h = true; hcCorriger("v:" + e.t, { x: 1 }); } }); }
/* première fois : les dernières validations déjà connues ouvrent l'historique */
const HC_DEBUT = Date.now();
function hcReprendre(essai = 0) {
  if (etat.historiqueRepris) return;
  if ((!ency || !referentiel || !referentielQuetes) && essai < 30) { setTimeout(hcReprendre, 4000, essai + 1); return; }      // les noms viennent de ces données
  if (!ency) return;                                                             // prochain démarrage
  etat.historiqueRepris = true;
  histo().filter(e => e.t < HC_DEBUT).reverse().forEach(e => { const d = !e.x && decrireHistorique(e); if (d) hcValidation(e, d); });
  sauver();
}

/* ── Ce qui change sans passer par une validation : comparé à chaque enregistrement, d'où que vienne le changement ── */
function hcPhotographier() {
  const o = objetSimple(etat.outils), par = t => Object.fromEntries(Object.entries(objetSimple(t)).map(([p, l]) => [p, Object.keys(objetSimple(l)).filter(k => l[k])]));
  return { niv: Object.fromEntries(etat.groupe.map(p => [p.id, [niveauPerso(p), Number(p.niveauAlignement) || 0]])), alm: etat.almanax.fait || "", moi: par(o.moisson), dop: par(o.dop), jour: o.jour || "" };
}
function hcSurveiller(depart) {
  const avant = hcPhoto, m = hcPhoto = hcPhotographier();
  if (depart || !avant || !etat.presentationFaite) return;
  Object.entries(m.niv).forEach(([id, l]) => l.forEach((v, i) => { if (avant.niv[id] && v !== avant.niv[id][i]) hcNiveau(id, i, avant.niv[id][i]); }));
  if (m.alm !== avant.alm) {
    if (m.alm) { const info = almanaxLocal(m.alm); hcNoter("almanax", "Offrande de l'Almanax déposée", { d: info && info.nom ? info.quantite + " × " + info.nom : "", k: "alm:" + m.alm }); }
    else hcCorriger("alm:" + avant.alm, { x: 1 });
  }
  hcCoches("archi", avant.moi, m.moi, "", i => ECHANGE.NOMS.get(Number(i)) || "Archimonstre " + i, ["archimonstre capturé", "archimonstres capturés"]);
  if (m.jour === avant.jour) hcCoches("dopeul", avant.dop, m.dop, m.jour, i => (OUTILS_DONNEES.dopeuls.temples.find(t => String(t.id) === i) || { nom: "Dopeul" }).nom.replace(/^Temple /, "Dopeul "), ["Dopeul affronté", "Dopeuls affrontés"]);
}
function hcCoches(g, avant, apres, jour, nom, mots) {
  Object.keys(apres).forEach(p => {
    const a = new Set(avant[p] || []), b = new Set(apres[p]), plus = [...b].filter(k => !a.has(k)), cle = k => g + ":" + p + ":" + jour + k;
    if (plus.length > 5) hcNoter(g, plus.length + " " + mots[1], { i: p, d: plus.map(nom).join(", ") });
    else plus.forEach(k => hcNoter(g, nom(k), { i: p, d: mots[0], k: cle(k) }));
    if (a.size - b.size < 6) a.forEach(k => { if (!b.has(k)) hcCorriger(cle(k), { x: 1 }); });
  });
}
function hcNiveau(id, i, de) {
  const c = id + "|" + i, a = hcAttente.get(c) || { id, i, de };
  clearTimeout(a.minuteur); a.minuteur = setTimeout(() => hcPoserNiveau(c), 15000); hcAttente.set(c, a);
}
function hcPoserNiveau(c) {
  const a = hcAttente.get(c), p = a && etat.groupe.find(x => x.id === a.id);
  if (a) clearTimeout(a.minuteur);
  hcAttente.delete(c);
  const v = p ? (a.i ? Number(p.niveauAlignement) || 0 : niveauPerso(p)) : 0;
  if (v <= a.de) return;
  const texte = n => a.i ? String(n) : n > 200 ? "200, Oméga " + (n - 200) : String(n);
  hcNoter(a.i ? "quete" : "niveau", (a.i ? "Alignement " : "Niveau ") + texte(v), { i: p.id, d: "avant : " + texte(a.de) });
}
window.addEventListener("beforeunload", () => [...hcAttente.keys()].forEach(hcPoserNiveau));

/* ── Page ── */
function hcRecevoir(msg) {
  const l = [];
  String(msg.texte || "").split("\n").forEach(x => { if (!x) return; try { hcRanger(l, JSON.parse(x)); } catch (_) { /* ligne abîmée : les autres restent lisibles */ } });
  hc.lignes = l.sort((a, b) => a.t - b.t);
  afficherHistoriqueComplet();
}
function ouvrirHistorique() {
  if (!hc.demande && pont) { hc.demande = true; envoyer("historique-lire"); }
  hc.vus = HC_PAGE; afficherHistoriqueComplet();
}
let hcMinuteur = null;
function hcRafraichir() { clearTimeout(hcMinuteur); hcMinuteur = setTimeout(() => { if (document.getElementById("historique").classList.contains("visible")) hcListe(); }, 200); }
function hcFiltre() {
  const t = norm(hc.terme), depuis = hc.jours ? Date.now() - hc.jours * 864e5 : 0;
  const de = l => !hc.perso || (hc.perso === "compte" ? !l.i : l.i === hc.perso || (l.r || []).some(r => r[0] === hc.perso));
  return (hc.lignes || []).filter(l => !l.x && l.t >= depuis && de(l) && (!t || norm([l.n, l.d, l.q, ...(l.r || []).map(r => r[1])].join(" ")).includes(t)));
}
const hcLundi = t => { const d = new Date(t); d.setHours(12, 0, 0, 0); d.setDate(d.getDate() - (d.getDay() + 6) % 7); return ymd(d); };
const hcNom = (id, nom) => (etat.groupe.find(p => p.id === id) || {}).nom || nom;
/* « 5 quêtes, 2 donjons… » */
function hcCompte(l) {
  const n = {}; l.forEach(x => { n[x.g] = (n[x.g] || 0) + 1; });
  const z = el("span", "hc-compte"); Object.keys(HC_GENRES).filter(g => n[g]).forEach(g => { const s = el("span", "", HC_GENRES[g][1] + " " + n[g]); s.title = HC_GENRES[g][0] + " : " + n[g]; z.append(s); });
  return z;
}
function afficherHistoriqueComplet() {
  const page = document.getElementById("historique");
  if (!page.classList.contains("visible") || !etatCharge) return;
  const carte = el("article", "carte hc-carte"), filtres = el("div", "hc-filtres"), cherche = document.createElement("input"), perso = document.createElement("select"), duree = document.createElement("select");
  cherche.type = "search"; cherche.className = perso.className = duree.className = "saisie"; cherche.placeholder = "Chercher dans l'historique…"; cherche.setAttribute("aria-label", "Chercher dans l'historique"); cherche.value = hc.terme;
  perso.setAttribute("aria-label", "Personnage"); perso.append(new Option("Tous les personnages", ""), ...etat.groupe.map(p => new Option(p.nom || "Sans nom", p.id)), new Option("Tout le compte", "compte")); perso.value = hc.perso;
  if (perso.selectedIndex < 0) perso.value = hc.perso = "";
  duree.setAttribute("aria-label", "Période"); [[0, "Depuis le début"], [1, "Dernières 24 heures"], [7, "7 derniers jours"], [30, "30 derniers jours"], [365, "12 derniers mois"]].forEach(([v, n]) => duree.append(new Option(n, v))); duree.value = String(hc.jours);
  const regler = f => () => { f(); hc.vus = HC_PAGE; hcListe(); };
  cherche.addEventListener("input", regler(() => { hc.terme = cherche.value; })); perso.addEventListener("change", regler(() => { hc.perso = perso.value; })); duree.addEventListener("change", regler(() => { hc.jours = Number(duree.value); }));
  filtres.append(cherche, perso, duree);
  const genres = el("div", "hc-genres"), corps = el("div", "hc-corps"); genres.id = "hc-genres"; corps.id = "hc-corps";
  carte.append(el("h2", "", "Historique"), el("p", "note", "Tout ce que tu notes dans Compagnon, depuis l'arrivée de cette page. Pour annuler une validation, passe par l'historique de l'Assistant."), filtres, genres, corps);
  page.replaceChildren(carte); hcListe();
}
function hcListe() {
  const genres = document.getElementById("hc-genres"), corps = document.getElementById("hc-corps"); if (!genres) return;
  if (!hc.lignes) { corps.replaceChildren(el("p", "vide", pont ? "Lecture de l'historique…" : "L'historique ne s'affiche que dans Compagnon.")); return; }
  const tous = hcFiltre(), l = tous.filter(x => !hc.genre || x.g === hc.genre).reverse(), n = {};
  tous.forEach(x => { n[x.g] = (n[x.g] || 0) + 1; });
  const puce = (g, nom, nb) => { const b = boutonEncy(nom + " " + nb, () => { hc.genre = hc.genre === g ? "" : g; hc.vus = HC_PAGE; hcListe(); }, "hc-puce" + (hc.genre === g ? " actif" : "")); b.setAttribute("aria-pressed", String(hc.genre === g)); return b; };
  genres.replaceChildren(puce("", "Tout", tous.length), ...Object.keys(HC_GENRES).filter(g => n[g] || hc.genre === g).map(g => puce(g, HC_GENRES[g][1] + " " + HC_GENRES[g][0], n[g] || 0)));
  if (!l.length) { corps.replaceChildren(el("p", "vide", hc.lignes.some(x => !x.x) ? "Rien ne correspond à ces filtres." : "Rien pour l'instant : ce que tu fais apparaîtra ici au fur et à mesure.")); return; }
  const parSemaine = new Map(); l.forEach(x => { const s = hcLundi(x.t); (parSemaine.get(s) || parSemaine.set(s, []).get(s)).push(x); });
  const out = []; let semaine = "", jour = "", ul = null;
  l.slice(0, hc.vus).forEach(x => {
    const s = hcLundi(x.t), q = histoQuand(x.t);
    if (s !== semaine) {
      semaine = s; jour = ""; const t = el("div", "hc-semaine"), d = new Date(s + "T12:00:00"), an = d.getFullYear() !== new Date().getFullYear();
      t.append(el("h3", "", s === hcLundi(Date.now()) ? "Cette semaine" : "Semaine du " + d.toLocaleDateString("fr-FR", { day: "numeric", month: "long", ...an ? { year: "numeric" } : {} })), hcCompte(parSemaine.get(s))); out.push(t);
    }
    if (q.jour !== jour) { jour = q.jour; ul = el("ul", "hc-liste"); out.push(el("h4", "", jour), ul); }
    const li = el("li", ""), t = el("div", "hc-texte"), avec = (x.r || []).filter(r => r[0] !== x.i).map(r => hcNom(...r)), qui = x.i ? hcNom(x.i, x.q) + (avec.length > 1 ? " + " + avec.length + " autres" : avec.length ? " + " + avec[0] : "") : "", zq = el("span", "hc-qui", qui), ic = el("span", "hc-ico", HC_GENRES[x.g][1]);
    ic.title = HC_GENRES[x.g][0]; if (avec.length > 1) zq.title = "Reçu aussi par " + avec.join(", ");
    t.append(el("strong", "", x.n)); if (x.d) { const d = el("small", "", x.d); d.title = x.d; t.append(d); }
    li.append(ic, t, zq, el("time", "", q.heure)); ul.append(li);
  });
  if (l.length > hc.vus) out.push(boutonEncy("Voir plus (" + (l.length - hc.vus) + ")", () => { hc.vus += HC_PAGE; hcListe(); }, "bouton-petit"));
  corps.replaceChildren(...out);
}
function hcEffacer() { envoyer("historique-effacer"); hc.lignes = hc.demande ? [] : null; hcSurveiller(true); }
