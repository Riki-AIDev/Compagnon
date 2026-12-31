/* ═══ Historique des validations (Assistant et sa petite fenêtre) ═══
   Chaque validation, d'où qu'elle vienne, est notée par propagerProgression avec ce qu'elle a ajouté et à qui.
   On peut l'annuler, la rétablir, ou changer les personnages concernés : seul ce que CETTE validation a donné est touché.
   etat.historique = [{ t: date, s: personnage, n: titre, x: annulée, a: [{ chemin, element | valeur, p: [personnages qui l'ont reçue] }] }], la plus récente d'abord */
const HISTO_MAX = 80, HISTO_PAGE = 5;
let histoVus = HISTO_PAGE, histoTitre = "";
const histo = () => Array.isArray(etat.historique) ? etat.historique : (etat.historique = []);
const nomPerso = id => (etat.groupe.find(p => p.id === id) || {}).nom || "Sans nom";
const cleNouveaute = n => n.chemin.join("/") + ("element" in n ? "#" + n.element : "");
function histoNormaliser(l) {
  return (Array.isArray(l) ? l : []).slice(0, HISTO_MAX).filter(e => e && typeof e === "object" && Array.isArray(e.a)).map(e => ({
    t: Number(e.t) || 0, s: String(e.s || ""), n: String(e.n || "").slice(0, 120), x: !!e.x, h: !!e.h,
    a: e.a.filter(n => n && Array.isArray(n.chemin) && n.chemin.length > 1 && ["donjons", "quetes", "monstresSucces", "fragmentsFaits", "succes"].includes(n.chemin[0]))
      .map(n => ({ chemin: n.chemin.map(String), ..."element" in n ? { element: n.element } : { valeur: n.valeur }, p: (Array.isArray(n.p) ? n.p : []).map(String) }))
  })).filter(e => e.t && e.a.length);
}
/* Appelé par propagerProgression : ajouts = ce que le personnage vient de valider, poses = ce que chacun des autres a vraiment reçu */
function noterHistorique(source, ajouts, poses) {
  const titre = histoTitre, l = histo(), cles = new Set(ajouts.map(cleNouveaute));
  histoTitre = "";
  l.forEach(e => { if (e.s === source) e.a = e.a.filter(n => !cles.has(cleNouveaute(n))); });       // revalidé : seule la nouvelle ligne compte
  const a = ajouts.map(n => ({ ...n, p: Object.keys(poses).filter(id => poses[id].includes(n)) }));
  l.unshift({ t: Math.max(Date.now(), (l[0] ? l[0].t : 0) + 1), s: source, n: titre, x: false, a });
  etat.historique = l.filter(e => e.a.length).slice(0, HISTO_MAX);
  const d = l[0].a.length && decrireHistorique(l[0]);
  if (d) hcValidation(l[0], d);
  if (d) noterJournal(l[0].a.every(n => n.chemin[0] === "quetes") ? "quete" : "succes", nomPerso(source) + " : " + d.nom + (d.sous && d.sous !== "Quête" ? " · " + d.sous : ""));
}
function aNouveaute(id, n) {
  let o = etat.progression[id];
  for (const k of n.chemin.slice(0, -1)) o = o && o[k];
  const v = o && o[n.chemin[n.chemin.length - 1]];
  return "element" in n ? Array.isArray(v) && v.includes(n.element) : !!v;
}
/* Ce qu'il reste à montrer d'une validation : ce qui a été décoché depuis à la main n'y figure plus */
const histoReste = e => e.x ? e.a.filter(n => !aNouveaute(e.s, n)) : e.a.filter(n => aNouveaute(e.s, n));
const partageable = n => !(n.chemin[0] === "succes" && succesPersonnel(n.chemin[1]));

/* ── Noms ── */
function decrireNouveaute(n) {
  const [genre, b, c, d] = n.chemin, x = encyRenvois();
  if (genre === "donjons") {
    const dj = ((referentiel && referentiel.donjons) || []).find(y => y.id === Number(b));
    if (!dj) return null;
    if (c === "succes") { const s = dj.succes.find(y => y.id === n.element); return { rang: 1, nom: s ? s.nom : "Succès de donjon", sous: dj.nom, icone: () => iconeDonjon(dj, "petite") }; }
    return c === "semaine" ? { rang: 1, nom: "Fait cette semaine", sous: dj.nom, icone: () => iconeDonjon(dj, "petite") } : null;
  }
  if (genre === "quetes") {
    const r = (nomQueteGuide(Number(b)) || "Quête").match(/^(.*?)(?: \((.*)\))?$/);
    return { rang: 2, nom: r[1], sous: r[2] ? "Quête de « " + r[2] + " »" : "Quête", icone: null };
  }
  if (genre === "fragmentsFaits") return { rang: 3, nom: "Fragment", sous: "", icone: null };
  const s = x.succes.get(Number(genre === "succes" ? b : c));
  if (!s) return null;
  if (b === "coches") { const m = s.monstre && s.monstre.monstres.find(y => y.id === Number(d)); return m ? { rang: 3, nom: m.nom, sous: s.nom, parent: s.id, icone: () => iconeMonstre(m.img, "petite") } : null; }
  return { rang: 0, nom: s.nom, sous: "Succès" + (s.groupe ? " · " + s.groupe : ""), id: s.id, icone: () => iconeSucces(s, "petite") };
}
function decrireHistorique(e) {
  let l = histoReste(e).map(decrireNouveaute).filter(Boolean);
  const valides = new Set(l.filter(y => y.id).map(y => y.id));
  l = l.filter(y => !y.parent || !valides.has(y.parent)).sort((a, b) => a.rang - b.rang);            // un succès validé résume ses monstres
  if (!l.length) return null;
  const noms = [...new Set(l.map(y => y.nom))], suite = noms.length - 1;
  return { nom: e.n || l[0].nom + (suite ? " et " + suite + " autre" + (suite > 1 ? "s" : "") : ""), sous: e.n && l.length > 1 ? noms.length + " validations" : l[0].sous, icone: l[0].icone, detail: noms.slice(0, 30).join(", ") + (noms.length > 30 ? "…" : "") };
}
/* Les validations du personnage sélectionné, et celles qu'il a reçues d'un autre */
function histoDe(id) {
  return histo().filter(e => e.s === id || (!e.x && e.a.some(n => n.p.includes(id) && aNouveaute(id, n)))).map(e => ({ e, d: decrireHistorique(e) })).filter(y => y.d);
}

/* ── Gérer ── */
function histoModifier(t, action) {
  propagerProgression();                                     // ce qui vient d'être coché est d'abord noté
  const e = histo().find(y => y.t === t);
  if (!e) return;
  action(e); hcSuivreValidation(e);
  noterInstantaneProgression();
  sauver(); rafraichirProgression(); afficherConseiller();
}
function histoAnnuler(t) {
  histoModifier(t, e => {
    const moi = guidePerso();
    e.a = histoReste(e);
    if (e.s !== moi) { histoRetirer(e, moi); return; }       // reçue d'un autre : elle n'est retirée qu'à ce personnage
    e.a.forEach(n => {
      [e.s, ...n.p].forEach(id => { if (etat.progression[id]) retirerNouveaute(etat.progression[id], n); });
      if (n.chemin[0] === "succes") oublierGlobaux(Number(n.chemin[1]));
    });
    e.x = true;
  });
}
function histoRetablir(t) {
  histoModifier(t, e => {
    e.a = histoReste(e);
    e.a.forEach(n => { appliquerNouveaute(progressionDe(e.s), n); n.p = n.p.filter(id => etat.groupe.some(p => p.id === id) && appliquerNouveaute(progressionDe(id), n)); });
    e.x = false;
  });
}
function histoRetirer(e, id) { e.a.forEach(n => { if (n.p.includes(id)) { retirerNouveaute(progressionDe(id), n); n.p = n.p.filter(i => i !== id); } }); }
function histoBasculer(t, id) {
  histoModifier(t, e => {
    const l = histoReste(e);
    if (l.some(n => n.p.includes(id))) histoRetirer(e, id);
    else if (equipeMaxLigne(e) && equipeDeja(e) >= equipeMaxLigne(e)) return;                  // Duo et Trio : pas plus de coéquipiers que le succès n'en permet
    else l.filter(partageable).forEach(n => { if (appliquerNouveaute(progressionDe(id), n)) n.p.push(id); });
  });
}

/* ── Affichage ── */
const memeJour = (a, b) => a.toDateString() === b.toDateString();
function histoQuand(t, court) {
  const d = new Date(t), hier = new Date(), h = d.toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" });
  hier.setDate(hier.getDate() - 1);
  const jour = memeJour(d, new Date()) ? "Aujourd'hui" : memeJour(d, hier) ? "Hier" : d.toLocaleDateString("fr-FR", court ? { day: "numeric", month: "short" } : { weekday: "long", day: "numeric", month: "long" });
  return { jour, heure: h, court: jour === "Aujourd'hui" ? h : jour };
}
function histoPersos(e) {                                    // un médaillon par autre personnage : clic pour donner ou retirer
  const z = el("div", "histo-persos"), l = histoReste(e).filter(partageable);
  if (!l.length) return z;
  const max = equipeMaxLigne(e), complet = max > 0 && equipeDeja(e) >= max;
  etat.groupe.filter(p => p.id !== e.s).forEach(p => {
    const recu = l.some(n => n.p.includes(p.id)), deja = !recu && l.every(n => aNouveaute(p.id, n)), b = el("button", "histo-perso" + (recu || deja ? " oui" : "")), m = el("span", "medaillon");
    b.type = "button"; b.disabled = deja || (complet && !recu); b.setAttribute("aria-pressed", String(recu || deja));
    b.title = (p.nom || "Sans nom") + (deja ? " : l'avait déjà" : recu ? " : l'a reçue, cliquer pour la lui retirer" : complet ? " : " + (max === 1 ? "Duo" : "Trio") + " déjà complet, retire d'abord un coéquipier" : " : ne l'a pas, cliquer pour la lui donner");
    b.setAttribute("aria-label", b.title);
    remplirMedaillon(m, p.classe);
    b.append(m); b.addEventListener("click", () => histoBasculer(e.t, p.id));
    z.append(b);
  });
  return z;
}
function blocHistorique() {
  const moi = guidePerso(), l = histoDe(moi), bloc = el("section", "as-passage as-histo");
  bloc.append(el("h3", "", "Historique de " + nomPerso(moi)));
  if (!l.length) { bloc.append(el("p", "note", "Ce que tu valides apparaîtra ici : tu pourras l'annuler ou choisir pour quels personnages cela compte.")); return bloc; }
  bloc.append(el("p", "note", etat.groupe.length > 1 ? "Clique sur un personnage pour lui donner ou lui retirer une validation." : "Annule une validation faite par erreur."));
  let jour = "", ul = null;
  l.slice(0, histoVus).forEach(({ e, d }) => {
    const q = histoQuand(e.t), recue = e.s !== moi;
    if (q.jour !== jour) { jour = q.jour; ul = el("ul", "histo-liste"); bloc.append(el("h4", "", jour), ul); }
    const li = el("li", e.x ? "annulee" : ""), t = el("div", "histo-texte"), ic = d.icone ? d.icone() : el("span", "icone-donjon petite histo-quete");
    if (!d.icone) ic.append(icone("scroll"));
    t.append(el("strong", "", d.nom), el("small", "", [q.heure, d.sous, recue ? "validé avec " + nomPerso(e.s) : ""].filter(Boolean).join(" · ")));
    t.title = d.detail;
    li.append(ic, t);
    if (!e.x && !recue && etat.groupe.length > 1) li.append(histoPersos(e));
    li.append(e.x ? boutonEncy("Rétablir", () => histoRetablir(e.t), "bouton-petit", "Remettre cette validation, pour les mêmes personnages")
      : boutonEncy(recue ? "Retirer" : "Annuler", () => histoAnnuler(e.t), "bouton-petit", recue ? "La retirer à " + nomPerso(moi) + " seulement" : "Retirer cette validation à tous ceux qui l'ont reçue"));
    ul.append(li);
  });
  if (l.length > histoVus) bloc.append(boutonEncy("Voir plus (" + (l.length - histoVus) + ")", () => { histoVus += 15; afficherConseiller(); }, "as-lien"));
  return bloc;
}
/* version courte pour la petite fenêtre */
function donneesHistorique() {
  const moi = guidePerso();
  return histoDe(moi).slice(0, 6).map(({ e, d }) => ({ id: e.t, nom: d.nom, detail: d.detail, sous: histoQuand(e.t, true).court + (d.sous ? " · " + d.sous : ""), annulee: e.x }));
}
function actionHistorique(t) { const e = histo().find(y => y.t === t); if (e) { if (e.x) histoRetablir(t); else histoAnnuler(t); } }
