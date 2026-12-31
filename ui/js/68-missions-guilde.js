/* ═══ Missions de guilde (page Objectifs) ═══
   Une mission est un objectif hebdomadaire ordinaire (04-objectifs.js), pour tout le compte, avec « guilde: { m: numéro, s: début de la semaine } ».
   Elle disparaît d'elle-même à la remise à zéro du mardi 7 h (heure affichée par le jeu dans « Gérer les missions »). Données : donnees-missions.js (fichiers du jeu) ; partage : missions-moteur.js. */
const GM_CAT = "Missions de guilde", GM_PAR_ID = new Map(MISSIONS.map(([id, nom, cat, niv, pts, jetons, quoi, nb, zone, rang]) => [id, { id, nom, cat, niv, pts, jetons, quoi, nb, zone, rang }])), GM_HEURE = "07:00";
const gmSemaine = (d = new Date()) => ymd(dernierResetHebdo(d, 2, GM_HEURE));
const gmListe = () => etat.objectifs.filter(o => o.guilde);
const gmBase = m => [MISSIONS_CATS[m.cat], "rang " + m.rang, m.niv ? "niv. " + m.niv + (m.rang === 5 ? "+" : "") : "", m.pts ? m.pts + " points" : "", m.jetons ? m.jetons + " jetons" : ""].filter(Boolean).join(" · ");
function gmObjectif(id) {
  const m = GM_PAR_ID.get(id);
  return objNormaliser({ id: uid(), texte: m.nom, cat: GM_CAT, pour: "compte", r: { t: "semaine", jour: 2, heure: GM_HEURE }, cible: m.nb, guilde: { m: id, s: gmSemaine() } });
}
function gmAjouter(ids) {
  const deja = new Set(gmListe().map(o => o.guilde.m)), l = ids.filter(i => GM_PAR_ID.has(i) && !deja.has(i)).slice(0, Math.max(0, OBJ_MAX - etat.objectifs.length));
  etat.objectifs.push(...l.map(gmObjectif));
  if (l.length) { sauver(); objMaj(); }
  return l.length;
}
function gmRetirer(ids) { const s = new Set(ids); etat.objectifs = etat.objectifs.filter(o => !o.guilde || !s.has(o.guilde.m)); sauver(); objMaj(); }
/* missions d'une semaine passée : retirées (appelé chaque minute et au démarrage) */
function gmNettoyer() {
  const s = gmSemaine(), n = etat.objectifs.length;
  etat.objectifs = etat.objectifs.filter(o => !o.guilde || o.guilde.s === s);
  if (etat.objectifs.length === n) return;
  sauver(); objMaj();
}

/* ── Fenêtre : mes missions, code de la guilde, recherche ── */
const gmVue = { terme: "", recu: null, statut: "" };
const GM_ERREURS = { inconnu: "Ce n'est pas un code de missions Compagnon.", passee: "Ce code date d'une semaine passée : demande celui de cette semaine.", future: "Ce code est pour une autre semaine : vérifie la date de ton PC.", vide: "Ces missions ne sont pas connues de ta version de Compagnon." };
/* rangs et catégories décochés, retenus d'une fois sur l'autre */
const gmSans = () => { const s = objetSimple(etat.missionsSans), l = (x, noms) => (Array.isArray(x) ? x : []).filter(v => noms[v]); return { rangs: l(s.rangs, MISSIONS_RANGS), cats: l(s.cats, MISSIONS_CATS) }; };
function gmFenetre(lus) {
  const boite = objModale(GM_CAT); boite.classList.add("gm-modale");
  const mes = el("section", "gm-mes"), recu = el("section", "gm-recu"), liste = el("ul", "gm-liste"), compte = el("p", "note");
  const deja = () => new Set(gmListe().map(o => o.guilde.m));
  gmColler = { boite, lus: lus || new Map(), dire: t => dire(t), peindre: () => { gmVue.recu = { ids: [...gmColler.lus.values()].flatMap(x => [x.id, ...x.autres]), lus: gmColler.lus }; peindreRecu(); } };
  const dire = t => { gmVue.statut = t; peindreMes(); };
  function peindreMes() {
    const l = gmListe(), act = el("div", "barre-groupe");
    const copier = boutonEncy("Copier le code pour la guilde", () => copierTexte(CodeMissions.coder(gmSemaine(), l.map(o => o.guilde.m))).then(() => dire("Code copié : colle-le dans le chat de ta guilde.")), "bouton", "Les autres membres le collent ici, dans leur Compagnon");
    copier.disabled = !l.length;
    const lire = boutonEncy("📷 Lire mes missions dans le jeu", gmLireDebut, "bouton-petit", "Deux lectures de l'écran, quand tu cliques : le haut puis le bas de la liste");
    act.append(copier, lire);
    if (l.length) act.append(boutonEncy("Tout retirer", () => { if (confirm("Retirer les " + l.length + " missions de cette semaine ?")) { gmRetirer(l.map(o => o.guilde.m)); dire(""); peindreListe(); } }, "bouton-petit"));
    mes.replaceChildren(el("h3", "", "Cette semaine : " + (l.length ? l.length + " mission" + (l.length > 1 ? "s" : "") : "aucune mission")),
      el("p", "note", "Elles disparaissent seules mardi à 7 h. Chacun coche de son côté : le code ne transmet que la liste."), act);
    const s = el("p", "note gm-statut", gmVue.statut); s.setAttribute("role", "status"); mes.append(s);
  }
  function peindreRecu() {
    const champ = document.createElement("input"), d = deja();
    champ.type = "text"; champ.className = "saisie"; champ.placeholder = "Colle ici le code reçu de ta guilde, ou des captures de la liste (Ctrl + V)"; champ.setAttribute("aria-label", "Code reçu de ta guilde");
    champ.addEventListener("input", () => {
      if (!champ.value.trim()) return;
      const r = CodeMissions.lire(champ.value, gmSemaine(), GM_PAR_ID);
      gmVue.recu = r.erreur ? null : r; peindreRecu(); dire(r.erreur ? GM_ERREURS[r.erreur] : "");
    });
    recu.replaceChildren(champ);
    if (!gmVue.recu) return;
    const r = gmVue.recu, lu = i => r.lus && r.lus.get(i), autre = i => r.lus && !r.lus.has(i),
      objDe = i => gmListe().find(o => o.guilde.m === i), plus = i => lu(i) && d.has(i) && lu(i).v !== null && lu(i).v !== objValeur(objDe(i), "compte"),
      choix = new Set(r.ids.filter(i => (!d.has(i) && !autre(i)) || plus(i))), ul = el("ul", "gm-liste"), ok = boutonEncy("", () => {
        const n = gmAjouter([...choix]); let maj = 0;
        choix.forEach(i => { const o = objDe(i), v = lu(i) && lu(i).v; if (o && v !== null && v !== undefined && v !== objValeur(o, "compte")) { objRegler(o, "compte", v); if (d.has(i)) maj++; } });
        gmVue.recu = null; if (r.lus) gmColler.lus = new Map(); peindreRecu(); peindreListe(); dire([n || !maj ? n + " mission" + (n > 1 ? "s ajoutées" : " ajoutée") : "", maj ? maj + " mise" + (maj > 1 ? "s" : "") + " à jour" : ""].filter(Boolean).join(", ") + "."); }, "bouton");
    const maj = () => { ok.textContent = (r.lus && [...choix].some(plus) ? "Mettre à jour " : "Ajouter ") + choix.size + " mission" + (choix.size > 1 ? "s" : ""); ok.disabled = !choix.size; };
    r.ids.forEach(i => {
      const m = GM_PAR_ID.get(i), li = el("li", "gm-ligne"), lab = el("label", "case"), c = document.createElement("input");
      c.type = "checkbox"; c.checked = choix.has(i); c.disabled = d.has(i) && !plus(i);
      c.addEventListener("change", () => { if (c.checked) choix.add(i); else choix.delete(i); maj(); });
      lab.append(c, gmTexte(m, plus(i) ? "avancement : " + objValeur(objDe(i), "compte") + " → " + lu(i).v + " / " + m.nb : d.has(i) ? "déjà dans ta liste" : autre(i) ? "même texte à l'écran qu'une autre mission lue : choisis la bonne" : lu(i) && lu(i).v ? "avancement : " + lu(i).v + " / " + m.nb : "")); li.append(lab); ul.append(li);
    });
    maj();
    const act = el("div", "barre-groupe"); act.append(ok, boutonEncy("Ignorer", () => { gmVue.recu = null; gmColler.lus = new Map(); peindreRecu(); dire(""); }, "bouton-petit"));
    recu.append(el("p", "note", (r.lus ? gmPluriel(r.lus.size) + " lues" : "Missions reçues") + " : décoche celles que tu ne veux pas suivre." + (r.ignorees ? " (" + r.ignorees + " inconnue" + (r.ignorees > 1 ? "s" : "") + " de ta version)" : "")), ul, act);
  }
  function peindreListe() {
    const t = norm(gmVue.terme), d = deja(), sans = gmSans();
    const l = MISSIONS.map(x => GM_PAR_ID.get(x[0])).filter(m => !sans.rangs.includes(m.rang) && !sans.cats.includes(m.cat) && (!t || norm(m.nom + " " + m.quoi + " " + m.zone).includes(t))).sort((a, b) => a.rang - b.rang || a.cat - b.cat || a.niv - b.niv);
    compte.textContent = l.length + " mission" + (l.length > 1 ? "s" : "") + (l.length < MISSIONS.length ? " sur " + MISSIONS.length : "");
    liste.replaceChildren(...l.map(m => {
      const li = el("li", "gm-ligne"), a = d.has(m.id), b = boutonEncy(a ? "✓ Suivie" : "+ Suivre", () => { if (a) gmRetirer([m.id]); else gmAjouter([m.id]); const y = liste.scrollTop; peindreMes(); peindreListe(); liste.scrollTop = y; }, "bouton-petit" + (a ? " actif" : ""), a ? "Retirer cette mission" : "Ajouter à tes objectifs de la semaine");
      b.setAttribute("aria-pressed", String(a)); li.append(gmTexte(m), b); return li;
    }));
  }
  const cherche = document.createElement("input"), filtres = el("div", "gm-filtres");
  cherche.type = "search"; cherche.className = "saisie"; cherche.placeholder = "Mission, boss, monstre, zone…"; cherche.value = gmVue.terme; cherche.setAttribute("aria-label", "Chercher une mission");
  cherche.addEventListener("input", () => { gmVue.terme = cherche.value; peindreListe(); });
  // comme « Gérer les missions » dans le jeu : on décoche les rangs et les catégories qu'on ne veut pas voir
  [["Rangs", "rangs", MISSIONS_RANGS, (k, n) => "Rang " + k + " : " + n], ["Catégories", "cats", MISSIONS_CATS, (k, n) => n]].forEach(([titre, cle, noms, texte]) => {
    const f = el("fieldset", "gm-choix"); f.append(el("legend", "", titre));
    Object.entries(noms).forEach(([k, n]) => {
      const lab = el("label", "case"), c = document.createElement("input"), v = Number(k);
      c.type = "checkbox"; c.checked = !gmSans()[cle].includes(v);
      c.addEventListener("change", () => { const s = gmSans(); s[cle] = c.checked ? s[cle].filter(x => x !== v) : [...s[cle], v]; etat.missionsSans = s; sauver(); peindreListe(); });
      lab.append(c, el("span", "", texte(k, n))); f.append(lab);
    });
    filtres.append(f);
  });
  boite.append(mes, recu, el("h3", "", "Toutes les missions"), filtres, cherche, compte, liste);
  gmVue.statut = ""; gmVue.recu = null;
  peindreMes(); if (lus && lus.size) gmColler.peindre(); else peindreRecu(); peindreListe();
}
function gmTexte(m, plus) {
  const t = el("span", "gm-texte");
  t.append(el("strong", "", m.nom), el("span", "", m.quoi + (m.zone && !norm(m.quoi).includes(norm(m.zone)) && m.zone !== "Songes Infinis" ? " · " + m.zone : "")), el("small", "", gmBase(m) + (plus ? " · " + plus : "")));
  return t;
}
