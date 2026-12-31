/* ═══ Élevage, onglet « Mon élevage » : montures saisies à la main, plan de croisements jusqu'à une couleur, couleurs nées et succès ═══
   Données : donnees-montures.js ; calcul du plan : Elevage.planifier (elevage-moteur.js). Rien n'est lu dans le jeu.
   État (commun au compte, comme les enclos) : etat.elevage.{ famille, stock: { objet: [mâles, femelles, stériles] }, nees: [objets], cibles: { famille: objet }, choix: { objet: croisement }, chance, clones }.
   Les succès validés vont, eux, au personnage choisi (validerGlobal, 36-succes-lies.js). */
const ME_PAR_ID = new Map(Object.entries(MONTURES).flatMap(([f, l]) => l.map(([id, nom, g, img, b, croix]) => [id, { id, f, nom, g, img, croix, bonus: b.split(",").filter(Boolean).map(x => { const [v, e] = x.split("|"), n = MONTURES_EFFETS[e] || ""; return elNb(Number(v)) + (n.startsWith("%") ? " " : " ") + n; }) }])));
const ME_CHANCES = { a: ["Niveau 1", 1, false], b: ["Niveau 1 + Optimakina", 1, true], c: ["Niveau 100 + Optimakina", 100, true], d: ["Niveau 167 + Optimakina", 167, true] };
const meListe = f => MONTURES[f].map(x => ME_PAR_ID.get(x[0]));
function meEtat() {
  const e = elEtat();
  if (!e.famille) e.famille = "dragodinde";
  ["stock", "cibles", "choix"].forEach(k => { if (!e[k]) e[k] = {}; });
  if (!e.nees) e.nees = [];
  if (!e.chance) e.chance = "b";
  if (e.clones === undefined) e.clones = true;
  return e;
}
const meStock = id => meEtat().stock[id] || [0, 0, 0];
function meChanger(id, i, d) { const e = meEtat(), s = [...meStock(id)]; s[i] = Math.max(0, Math.min(999, s[i] + d)); if (s.some(Boolean)) e.stock[id] = s; else delete e.stock[id]; }
function meNee(id, oui) { const e = meEtat(), i = e.nees.indexOf(id); if (oui && i < 0) e.nees.push(id); else if (!oui && i >= 0) e.nees.splice(i, 1); }
let meMessage = null, meRecherche = "", meGens = new Set();                 // message annulable { texte, avant }, recherche, générations dépliées
/* toute modification passe ici : enregistrée, et annulable d'un clic tant qu'on n'en fait pas une autre */
function meFaire(texte, f) {
  const e = meEtat(), avant = JSON.stringify([e.stock, e.nees]);
  f(); meMessage = { texte, avant }; sauver(); afficherElevage();
}
function meAnnuler() { const e = meEtat(); if (meMessage.k) hcCorriger(meMessage.k, { x: 1 }); [e.stock, e.nees] = JSON.parse(meMessage.avant); meMessage = null; sauver(); afficherElevage(); }
/* un accouplement : les parents deviennent stériles ; le mâle est pris chez l'un, la femelle chez l'autre */
function meCouple(a, b) {
  const A = meStock(a), B = meStock(b), seul = a === b;
  if (A[0] && B[1]) return [a, b];
  if (!seul && B[0] && A[1]) return [b, a];
  return null;
}
function meAccoupler(etape, bebe, sexe) {
  const c = meCouple(etape.a, etape.b), m = ME_PAR_ID.get(etape.id);
  meFaire(bebe ? m.nom + (sexe ? " femelle" : " mâle") + " : naissance notée" + (c ? ", les parents sont stériles." : ".") : "Raté noté : les parents sont stériles. Ajoute le bébé obtenu dans « Mes montures ».", () => {
    if (c) { meChanger(c[0], 0, -1); meChanger(c[0], 2, 1); meChanger(c[1], 1, -1); meChanger(c[1], 2, 1); }
    if (bebe) { meChanger(etape.id, sexe, 1); meNee(etape.id, true); }
  });
  const k = "me:" + Date.now(); if (meMessage) meMessage.k = k;
  hcNoter("elevage", bebe ? "Naissance : " + m.nom + (sexe ? " femelle" : " mâle") : "Accouplement raté", { d: ME_PAR_ID.get(etape.a).nom + " + " + ME_PAR_ID.get(etape.b).nom + (bebe ? "" : ", visé : " + m.nom), k });
}
function meMonture(m, sous) { const d = fmBloc("me-monture", elImage(m.img), fmBloc("", el("strong", "", m.nom), el("small", "", sous || "génération " + m.g))); d.title = m.bonus.join(" · ") + " (niveau 200)"; return d; }
function mePetit(texte, titre, quand, non) { const b = el("button", "me-petit", texte); b.type = "button"; b.title = titre; b.setAttribute("aria-label", titre); b.disabled = !!non; b.addEventListener("click", quand); return b; }

/* ── Mes montures ── */
function meCarteStock(f) {
  const liste = meListe(f), l = liste.filter(m => meStock(m.id).some(Boolean)).sort((a, b) => b.g - a.g || a.nom.localeCompare(b.nom, "fr")), res = el("div", "me-resultats");
  const champ = document.createElement("input"); champ.type = "search"; champ.className = "fm-champ"; champ.placeholder = "Ajouter une couleur (ex. : dorée)"; champ.value = meRecherche; champ.setAttribute("aria-label", "Couleur à ajouter");
  const chercher = () => {
    meRecherche = champ.value; const t = norm(champ.value.trim()).split(/\s+/).filter(Boolean);
    const r = liste.filter(m => t.length ? t.every(x => norm(m.nom).includes(x)) : m.g === 1).slice(0, 8);
    res.replaceChildren(...r.map(m => fmBloc("me-ligne", meMonture(m), fmBloc("me-actions", mePetit("+ ♂", "Ajouter un mâle " + m.nom, () => meFaire("1 mâle " + m.nom + " ajouté.", () => { meChanger(m.id, 0, 1); if (m.g === 1) meNee(m.id, true); })), mePetit("+ ♀", "Ajouter une femelle " + m.nom, () => meFaire("1 femelle " + m.nom + " ajoutée.", () => { meChanger(m.id, 1, 1); if (m.g === 1) meNee(m.id, true); }))))));
    if (!r.length) res.append(el("p", "note", "Aucune couleur de ce nom chez les " + EL_FAMILLES[f].pl + "."));
  };
  champ.addEventListener("input", chercher); chercher();
  const compte = (m, i, nom) => fmBloc("me-compte", el("small", "", nom), fmBloc("me-actions", mePetit("−", "Retirer : " + nom + " " + m.nom, () => meFaire(m.nom + " : une de moins.", () => meChanger(m.id, i, -1)), !meStock(m.id)[i]), el("strong", "", String(meStock(m.id)[i])), mePetit("+", "Ajouter : " + nom + " " + m.nom, () => meFaire(m.nom + " : une de plus.", () => meChanger(m.id, i, 1)))));
  const zone = el("div", "me-stock");
  l.forEach(m => { const s = meStock(m.id), r = fmBloc("me-ligne", meMonture(m), compte(m, 0, "♂"), compte(m, 1, "♀"), compte(m, 2, "stériles"));
    if (s[2] >= 2) { const cloner = x => meFaire("Clonage : 2 stériles contre 1 " + m.nom + (x ? " femelle" : " mâle") + ".", () => { meChanger(m.id, 2, -2); meChanger(m.id, x, 1); }); r.append(fmBloc("me-cloner", el("small", "", "Cloner, j'ai eu :"), mePetit("♂", "Clonage : mâle obtenu", () => cloner(0)), mePetit("♀", "Clonage : femelle obtenue", () => cloner(1)))); }
    zone.append(r); });
  if (!l.length) zone.append(el("p", "note", "Aucune monture notée. Ajoute celles de ton étable avec « + ♂ » et « + ♀ »."));
  const n = i => l.reduce((t, m) => t + meStock(m.id)[i], 0);
  return elCarte("Mes montures", l.length ? n(0) + " mâles, " + n(1) + " femelles, " + n(2) + " stériles." : "À remplir à la main, une fois.", "#4caf50", champ, res, zone);
}

/* ── Objectif et plan ── */
const meCible = f => ME_PAR_ID.get(meEtat().cibles[f]) || meListe(f).find(m => m.g === 3);
function mePlan(f) {
  const e = meEtat(), cible = meCible(f), ch = ME_CHANCES[e.chance], p = Elevage.chance(ch[1], ch[1], ch[2]) / 100, montures = new Map(meListe(f).map(m => [m.id, m]));
  return { cible, p, plan: x => Elevage.planifier({ montures, cible: cible.id, stock: e.stock, p: x, clones: e.clones, choix: e.choix }) };
}
function meCartePlan(f) {
  const e = meEtat(), liste = meListe(f), { cible, p, plan } = mePlan(f), r = plan(p), min = plan(1), s = document.createElement("select"); s.className = "fm-champ"; s.setAttribute("aria-label", "Monture visée");
  for (let g = 2; g <= 10; g++) { const o = document.createElement("optgroup"); o.label = "Génération " + g; liste.filter(m => m.g === g).sort((a, b) => a.nom.localeCompare(b.nom, "fr")).forEach(m => o.append(new Option(m.nom, String(m.id)))); s.append(o); }
  s.value = String(cible.id); s.addEventListener("change", () => { e.cibles[f] = Number(s.value); sauver(); afficherElevage(); });
  const clones = el("label", "fm-radio"), i = document.createElement("input"); i.type = "checkbox"; i.checked = e.clones; i.addEventListener("change", () => { e.clones = i.checked; sauver(); afficherElevage(); }); clones.append(i, "Je clone mes stériles");
  const etapes = el("div", "me-plan");
  const lot = (l, titre) => l.length ? [fmBloc("me-etape", el("strong", "me-etape-titre", titre), fmBloc("me-lot", ...l.map(x => meMonture(ME_PAR_ID.get(x.id), "× " + elNb(x.n)))))] : [];
  etapes.append(...lot(r.pris, "Tu as déjà"), ...lot(r.captures, "À capturer"));
  r.etapes.forEach(x => {
    const m = ME_PAR_ID.get(x.id), A = ME_PAR_ID.get(x.a), B = ME_PAR_ID.get(x.b), pret = !!meCouple(x.a, x.b), d = fmBloc("me-etape" + (pret ? " pret" : ""), fmBloc("me-croise", meMonture(A), elFleche("+"), meMonture(B), elFleche(), meMonture(m)));
    d.append(el("p", "", (x.couples > 1 ? "Prévois " + elNb(x.couples) + " couples" : "Un couple") + " pour " + (x.naissances > 1 ? elNb(x.naissances) + " naissances réussies" : "une naissance réussie") + "."));
    if (m.croix.length > 1) { const c = document.createElement("select"); c.className = "fm-champ me-choix"; c.setAttribute("aria-label", "Croisement pour " + m.nom);
      c.add(new Option("Croisement le plus simple pour toi", "auto")); m.croix.forEach(([a, b], k) => c.add(new Option(ME_PAR_ID.get(a).nom + " + " + ME_PAR_ID.get(b).nom, String(k))));
      c.value = m.croix[e.choix[m.id]] ? String(e.choix[m.id]) : "auto"; c.addEventListener("change", () => { if (c.value === "auto") delete e.choix[m.id]; else e.choix[m.id] = Number(c.value); sauver(); afficherElevage(); });
      const lab = el("label", "ec-champ"); lab.append(el("span", "fm-lab", m.croix.length + " croisements possibles"), c); d.append(lab); }
    if (pret) d.append(fmBloc("me-actions", el("small", "me-pret", "Tu as le couple. Une fois féconds, résultat :"), mePetit("♂ né", "Naissance d'un mâle " + m.nom, () => meAccoupler(x, true, 0)), mePetit("♀ née", "Naissance d'une femelle " + m.nom, () => meAccoupler(x, true, 1)), mePetit("Raté", "Une autre couleur est née", () => meAccoupler(x, false, 0))));
    etapes.append(d);
  });
  return elCarte("Mon objectif", "Choisis une couleur : tu vois les captures et les croisements qui y mènent, en comptant ce que tu as.", "#d9822b",
    fmBloc("me-cible", elImage(cible.img, "grande"), fmBloc("me-cible-texte", s, el("small", "", cible.bonus.join(" · ") + " au niveau 200"))),
    fmBloc("fm-ligne", el("span", "fm-lab", "Mes accouplements"), elChoix(Object.entries(ME_CHANCES).map(([k, v]) => [k, v[0]]), e.chance, v => { e.chance = v; sauver(); afficherElevage(); }), clones),
    fmBloc("el-infos", elInfo("Chance par naissance", (p * 100).toLocaleString("fr-FR", { maximumFractionDigits: 1 }) + " %", "#d9822b"), elInfo("À capturer, en moyenne", elNb(r.total), "#d9822b"), elInfo("Couples à prévoir", elNb(r.couples), "#d9822b"), elInfo("Si tout réussit", elNb(min.total) + " capture" + (min.total > 1 ? "s" : "") + ", " + elNb(min.couples) + " couple" + (min.couples > 1 ? "s" : ""), "#4caf50")),
    etapes, el("p", "note", "Estimation prudente : les bébés ratés ne sont pas comptés, alors qu'ils resservent souvent. Il faut un mâle et une femelle par couple. Une bonne généalogie peut raccourcir le chemin : regarde la génération cible affichée par le jeu."));
}

/* ── Couleurs nées et succès ── */
function meCarteSucces(f) {
  const e = meEtat(), zone = el("div", "me-gens"), liste = meListe(f), nees = new Set(e.nees), r = typeof ency !== "undefined" && ency && typeof encyRenvois === "function" ? encyRenvois() : null, pers = persoReference();
  for (let g = 1; g <= 10; g++) {
    const l = liste.filter(m => m.g === g), n = l.filter(m => nees.has(m.id)).length, plein = n === l.length, s = r && r.succes.get(MONTURES_SUCCES[f][g]), fait = !!s && succesFait(s);
    const d = document.createElement("details"), sm = document.createElement("summary"), barre = el("span", "ec-jauge"), b = el("span", ""); d.className = "me-gen" + (plein ? " plein" : ""); d.open = meGens.has(f + g);
    d.addEventListener("toggle", () => { if (d.open) meGens.add(f + g); else meGens.delete(f + g); });
    b.style.width = 100 * n / l.length + "%"; barre.append(b);
    sm.append(el("strong", "", "Génération " + g), barre, el("span", "", n + " / " + l.length), el("small", fait ? "me-pret" : "", fait ? "succès validé ✓" : plein ? "succès à valider" : "")); d.append(sm);
    const c = el("div", "me-cases");
    l.forEach(m => { const x = elBouton("", () => { meNee(m.id, !nees.has(m.id)); sauver(); afficherElevage(); }, "me-case" + (nees.has(m.id) ? " oui" : "")); x.setAttribute("aria-pressed", String(nees.has(m.id))); x.title = m.bonus.join(" · "); x.append(elImage(m.img), el("span", "", m.nom)); c.append(x); });
    const act = el("div", "me-actions");
    if (!plein) act.append(elBouton("Tout cocher", () => meFaire("Génération " + g + " cochée.", () => l.forEach(m => meNee(m.id, true)))));
    if (plein && s && !fait) act.append(elBouton("Valider le succès" + (pers ? " pour " + pers.nom : ""), () => { validerGlobal(s.id); afficherElevage(); }, "bouton"));
    d.append(c, act); zone.append(d);
  }
  const t = liste.filter(m => nees.has(m.id)).length;
  return elCarte("Mes couleurs obtenues", t + " sur " + liste.length + ". Une génération complète donne un succès : capture pour la première, naissance pour les autres.", "#9b6ee0", zone);
}
function monElevage() {
  const e = meEtat(), f = e.famille, haut = fmBloc("me-haut", elTeinte(elChoix(Object.entries(EL_FAMILLES).map(([k, x]) => [k, x.pl]), f, v => { e.famille = v; meRecherche = ""; meMessage = null; sauver(); afficherElevage(); }), EL_FAMILLES[f].teinte));
  if (meMessage) { const m = fmBloc("me-message", el("span", "", meMessage.texte), elBouton("Annuler", meAnnuler)); m.setAttribute("role", "status"); haut.append(m); }
  return [haut, fmBloc("ec-grille", fmBloc("ec-colonne", meCarteStock(f), meCarteSucces(f)), meCartePlan(f))];
}
