/* ═══ Équipement : affichage ═══ */
/* ── Affichage ── */
// pictogrammes (caractères colorés, pas d'images du jeu) : [symbole, couleur]
const EQ_ICO = {
  pv: ["♥", "#e5485f"], 1: ["★", "#46a8ff"], 23: ["◆", "#56c86f"], 19: ["◉", "#2cc6b6"], 26: ["✪", "#e0913c"],
  25: ["ϟ", "#f2c230"], 18: ["❢", "#e5484d"], 44: ["➹", "#b874e0"], 48: ["⌕", "#58a4e6"], 40: ["⚖", "#c9c9c9"], 49: ["✚", "#e5484d"],
  78: ["➜", "#7fd05c"], 27: ["⛨", "#46a8ff"], 28: ["⛨", "#56c86f"], 79: ["✋", "#d8b84a"], 82: ["★", "#2f86d9"], 83: ["◆", "#3fa556"],
  124: ["⛨", "#e05656"], 141: ["⛨", "#f2c94a"], 142: ["⛨", "#94b6e6"], 69: ["✧", "#d0a050"], 70: ["✧", "#cfcfcf"], 121: ["⛨", "#e0a656"], 87: ["⛨", "#e5484d"], 85: ["⛨", "#e0913c"],
  86: ["✸", "#e8603a"], 84: ["➔", "#f0923a"], 123: ["✦", "#f2c94a"], 122: ["⚔", "#94b6e6"], 125: ["✊", "#e05656"], 120: ["➶", "#e0a656"],
  16: ["✸", "#cfcfcf"], 92: ["●", "#bdbdbd"], 88: ["▲", "#b5803e"], 89: ["✹", "#ee6a2e"], 90: ["●", "#43a1ea"], 91: ["☁", "#55c674"],
  37: ["●", "#bdbdbd"], 33: ["▲", "#b5803e"], 34: ["✹", "#ee6a2e"], 35: ["●", "#43a1ea"], 36: ["☁", "#55c674"],
  58: ["●", "#bdbdbd"], 54: ["▲", "#b5803e"], 55: ["✹", "#ee6a2e"], 56: ["●", "#43a1ea"], 57: ["☁", "#55c674"], 50: ["↺", "#cfcfcf"],
  11: ["♥", "#e5485f"], 12: ["☾", "#a77ae6"], 10: ["▲", "#b5803e"], 15: ["✹", "#ee6a2e"], 13: ["●", "#43a1ea"], 14: ["☁", "#55c674"]
};
// colonnes du panneau de caractéristiques (gauche, droite), par groupes
const EQ_GROUPES = [        // [catégorie, statistiques, celles du résumé quand elle est repliée]
  ["Principales", [["pv", "Points de vie"], [1, "PA"], [23, "PM"], [19, "Portée"], [26, "Invocations"], [25, "Puissance"], [18, "% Critique"], [44, "Initiative"], [48, "Prospection"], [40, "Pods"], [49, "Soins"]], ["pv", 1, 23, 19]],
  ["Entrave et placement", [[78, "Fuite"], [79, "Tacle"], [27, "Esquive PA"], [82, "Retrait PA"], [28, "Esquive PM"], [83, "Retrait PM"]], [78, 79]],
  ["Dommages", [[16, "Dommages"], [86, "Do critiques"], [92, "Do neutre"], [84, "Do poussée"], [88, "Do terre"], [123, "% Do sorts"], [89, "Do feu"], [122, "% Do armes"], [90, "Do eau"], [125, "% Do mêlée"], [91, "Do air"], [120, "% Do distance"]], [88, 89, 90, 91]],
  ["Résistances", [[87, "Rés. critiques"], [124, "% Rés. mêlée"], [85, "Rés. poussée"], [121, "% Rés. distance"], [141, "% Rés. sorts"], [142, "% Rés. armes"]], []]
];
const EQ_RES = [["Neutre", 37, 58, 92], ["Terre", 33, 54, 88], ["Feu", 34, 55, 89], ["Eau", 35, 56, 90], ["Air", 36, 57, 91]];
const EQ_DEJA_AFFICHEES = new Set(["pv", ...EQ_GROUPES.flatMap(g => g[1].map(x => x[0])), ...EQ_RES.flatMap(r => [r[1], r[2]]), ...EQ_BASE.map(b => b[0])]);
const EQ_SLOTS_GAUCHE = ["chapeau", "cape", "arme", "bouclier", "familier"], EQ_SLOTS_DROITE = ["amulette", "anneau1", "anneau2", "ceinture", "bottes"];
const EQ_EXOS = [[1, "+1 PA"], [23, "+1 PM"], [19, "+1 Portée"]];
const icoCarac = c => { const i = EQ_ICO[c] || ["•", "var(--muted)"]; const s = el("span", "eq-ico", i[0]); s.style.color = i[1]; return s; };

/* Points de caractéristiques : 5 par niveau gagné jusqu'au niveau 200 (995 au niveau 200), et la conversion n'est pas 1 pour 1 :
   - Vitalité : 1 point = 1 Vitalité (Sacrieur : 1 point = 2 Vitalité) ;
   - Sagesse : 3 points = 1 Sagesse ;
   - Force, Intelligence, Chance, Agilité : 1 point par unité jusqu'à 100, 2 jusqu'à 200, 3 jusqu'à 300, 4 au-delà (Sacrieur : 3 points dès le départ). */
const EQ_ELEMENTS = [10, 15, 13, 14];
function eqCoutTotal(c, n, classe) {
  if (c === 11) return classe === "sacrieur" ? Math.ceil(n / 2) : n;
  if (c === 12 || (classe === "sacrieur" && EQ_ELEMENTS.includes(c))) return 3 * n;
  let t = 0; for (let v = 0; v < n; v++) t += v < 100 ? 1 : v < 200 ? 2 : v < 300 ? 3 : 4;
  return t;
}
// valeur la plus haute qu'on obtient avec « pts » points investis dans la caractéristique (le reste n'est pas dépensé)
function eqValeurPourPoints(c, pts, classe) {
  let n = 0;
  while (n < 5000 && eqCoutTotal(c, n + 1, classe) <= pts) n++;
  return n;
}
const eqCoutSuivant = (c, v, classe) => eqCoutTotal(c, v + 1, classe) - eqCoutTotal(c, v, classe);
const eqPointsTotaux = s => 5 * (Math.min(200, s.niveau) - 1);
const eqPointsRestants = s => eqPointsTotaux(s) - EQ_BASE.reduce((n, [c]) => n + eqCoutTotal(c, s.base[c] || 0, s.classe), 0);
function eqRegleCout(c, classe) {
  if (c === 11) return classe === "sacrieur" ? "1 point = 2 Vitalité (Sacrieur)" : "1 point = 1 Vitalité";
  if (c === 12) return "3 points = 1 Sagesse";
  if (classe === "sacrieur") return "3 points = 1 (Sacrieur)";
  return "1 point par unité jusqu'à 100, 2 jusqu'à 200, 3 jusqu'à 300, 4 au-delà";
}

function eqPersoLie(s) { return s.perso ? (etat.groupe || []).find(p => p.id === s.perso) || null : null; }
function eqSuivrePerso(s) {             // un stuff lié à un personnage du groupe reprend sa classe et son niveau
  const p = eqPersoLie(s);
  if (!p) { s.perso = ""; return; }
  if (p.classe) s.classe = p.classe;
  s.niveau = Math.max(1, Math.min(200, Number(p.niveau) || 1));
}

function afficherEquipement() {
  const fm = document.getElementById("forgemagie");                    // la forgemagie lit les mêmes données : à rafraîchir quand elles arrivent
  if (fm && fm.classList.contains("visible") && typeof afficherForgemagie === "function") afficherForgemagie();
  const zone = document.getElementById("eq-contenu");
  if (!zone) return;
  masquerBulle();
  if (!bibliothequeEquip) {
    const carte = el("div", "carte eq-vide");
    carte.append(el("h2", "", "Équipement"), el("p", "note", equipImport ? "Téléchargement en cours…" : equipDemande ? "Les données d'équipement ne sont pas encore sur cet ordinateur. Elles viennent de la base communautaire DofusDB (environ une minute à télécharger, une seule fois)." : "Chargement…"));
    if (equipDemande && !equipImport) {
      const b = el("button", "bouton", "Télécharger les équipements");
      b.type = "button"; b.addEventListener("click", equipLancerImport);
      carte.appendChild(b);
    }
    const st = el("p", "note eq-statut"); st.id = "eq-statut"; st.hidden = true; carte.appendChild(st);
    zone.replaceChildren(carte);
    return;
  }
  const s = stuffActif();
  eqSuivrePerso(s);
  const page = document.querySelector(".parchemin"), haut = page ? page.scrollTop : 0;
  const defil = [".eq-gauche", ".eq-centre"].map(c => { const n = zone.querySelector(c); return n ? n.scrollTop : 0; });
  const statut = el("p", "note eq-statut"); statut.id = "eq-statut"; statut.hidden = true;
  const grille = el("div", "eq-grille");
  if (eqListe) eqListe.remplir(true); else eqListe = listeObjets();      // la liste reste la même carte : recherche et défilement conservés
  grille.append(colonneGauche(s), panneauBuild(s), eqListe.carte);
  zone.replaceChildren(barreStuffs(s), statut, grille);
  majStats(s);
  if (page) page.scrollTop = haut;
  [".eq-gauche", ".eq-centre"].forEach((c, i) => { zone.querySelector(c).scrollTop = defil[i]; });
}
function boutonEq(txt, titre, f, classe) { const b = el("button", classe || "bouton-petit", txt); b.type = "button"; if (titre) b.title = titre; b.addEventListener("click", f); return b; }
function barreStuffs(s) {
  const barre = el("div", "eq-barre");
  const sel = document.createElement("select"); sel.className = "eq-select"; sel.setAttribute("aria-label", "Stuff affiché");
  stuffsListe().forEach(x => { const c = classeDe(x.classe); sel.appendChild(new Option(x.nom + (c ? " · " + c.nom : "") + " · niv. " + x.niveau, x.id)); });
  sel.value = s.id;
  sel.addEventListener("change", () => { etat.stuffActif = sel.value; eqSlotCible = ""; sauver(); afficherEquipement(); });
  const jet = document.createElement("select"); jet.className = "eq-jet"; jet.title = "Valeur retenue pour les objets dont les effets varient";
  [["max", "Jets maximum"], ["moy", "Jets moyens"], ["min", "Jets minimum"]].forEach(([v, t]) => jet.appendChild(new Option(t, v)));
  jet.value = s.jet; jet.addEventListener("change", () => { s.jet = jet.value; sauver(); afficherEquipement(); });
  barre.append(el("span", "eq-lbl", "Mes stuffs"), sel,
    boutonEq("Nouveau", "Créer un stuff vide", () => { const n = normaliserStuffs([{ nom: "Nouveau stuff", niveau: s.niveau, classe: s.classe }])[0]; stuffsListe().push(n); etat.stuffActif = n.id; sauver(); afficherEquipement(); }),
    boutonEq("Dupliquer", "Créer une copie de ce stuff", () => { const n = JSON.parse(JSON.stringify(s)); n.id = uid(); n.nom = (s.nom + " (copie)").slice(0, 60); stuffsListe().push(n); etat.stuffActif = n.id; sauver(); afficherEquipement(); }),
    boutonEq("Supprimer", "Supprimer ce stuff", () => demanderConfirmation("Supprimer le stuff « " + s.nom + " » ?", "Supprimer").then(ok => { if (!ok) return; etat.stuffs = stuffsListe().filter(x => x !== s); etat.stuffActif = ""; sauver(); afficherEquipement(); })),
    el("span", "eq-sep"), jet,
    boutonEq("Exporter", "Copier un code à partager (Discord, amis…)", () => { copierTexte(codeStuff(s)); equipStatut("Code du stuff copié : colle-le où tu veux pour le partager."); }),
    boutonEq("Importer", "Coller le code d'un stuff partagé", () => equipDemanderTexte("Colle le code du stuff", "", v => importerCodeStuff(v), true)),
    boutonEq("Depuis le jeu", "Créer un stuff à partir d'une capture de ta fiche d'équipement (ou du profil d'un joueur)", ouvrirImportJeu),
    boutonEq("Vers l'Atelier", "Ajouter les objets fabricables de ce stuff à la liste de l'Atelier", () => stuffVersAtelier(s)));
  barre.querySelectorAll("button")[6].after(boutonEq("Mettre à jour", "Télécharger à nouveau les objets depuis DofusDB", () => equipLancerImport()));
  return barre;
}

/* Caractéristiques de base : points et parchemins */
function panneauCaracs(s) {
  const carte = el("article", "carte eq-caracs");
  const t = eqTotaux(s), restants = eqPointsRestants(s);
  const tete = el("div", "eq-base-grille");
  const cellule = (classe, enfant) => { const d = el("div", classe); if (enfant) d.append(...[].concat(enfant)); return d; };
  // ligne 1 : pictogrammes, ligne 2 : totaux, ligne 3 : apport des objets
  tete.appendChild(cellule("eq-bg-lbl"));
  EQ_BASE.forEach(([c, nom]) => { const d = cellule("eq-bg-ico", icoCarac(c)); d.title = nom; tete.appendChild(d); });
  tete.appendChild(cellule("eq-bg-lbl"));
  EQ_BASE.forEach(([c]) => { const d = cellule("eq-bg-total"); d.dataset.c = c; d.textContent = t[c] || 0; tete.appendChild(d); });
  tete.appendChild(cellule("eq-bg-lbl", el("small", "", "objets")));
  EQ_BASE.forEach(([c]) => tete.appendChild(cellule("eq-bg-objets", el("span", "", String((t[c] || 0) - (s.base[c] || 0) - (s.parcho[c] || 0))))));
  // ligne 4 : boutons − / +, ligne 5 : points investis, ligne 6 : parchemins
  tete.appendChild(cellule("eq-bg-lbl"));
  EQ_BASE.forEach(([c, nom]) => {
    const d = cellule("eq-bg-pas");
    const changer = (sens, ev) => {
      let n = ev && ev.shiftKey ? 10 : 1, v = s.base[c] || 0;
      while (n-- > 0) {
        if (sens < 0) { if (v <= 0) break; v--; }
        else { if (eqPointsRestants(Object.assign({}, s, { base: Object.assign({}, s.base, { [c]: v }) })) < eqCoutSuivant(c, v, s.classe)) break; v++; }
      }
      if (v) s.base[c] = v; else delete s.base[c];
      sauver(); afficherEquipement();
    };
    const moins = boutonEq("−", "Retirer un point en " + nom + " (Maj : 10)", ev => changer(-1, ev), "eq-pas");
    const plus = boutonEq("+", "Ajouter 1 en " + nom + " : coûte " + eqCoutSuivant(c, s.base[c] || 0, s.classe) + " point(s) · " + eqRegleCout(c, s.classe) + " (Maj : 10 d'un coup)", ev => changer(1, ev), "eq-pas");
    d.append(moins, plus); tete.appendChild(d);
  });
  // coût du prochain point dans chaque caractéristique
  tete.appendChild(cellule("eq-bg-lbl", el("small", "", "coût")));
  EQ_BASE.forEach(([c, nom]) => { const k = eqCoutSuivant(c, s.base[c] || 0, s.classe), d = cellule("eq-bg-cout", el("span", "", k ? k + " pt" + (k > 1 ? "s" : "") : "offert")); d.title = nom + " : " + eqRegleCout(c, s.classe) + " (investi : " + eqCoutTotal(c, s.base[c] || 0, s.classe) + " points)"; tete.appendChild(d); });
  // points investis : on saisit des points, la caractéristique obtenue est calculée palier par palier, le surplus reste à répartir
  const pts = cellule("eq-bg-lbl eq-bg-pts" + (restants < 0 ? " ko" : ""), [el("strong", "", String(restants)), el("small", "", " pts")]);
  pts.title = (restants < 0 ? "Trop de points répartis pour ce niveau. " : "Points restant à répartir : saisis à droite les points à investir dans chaque caractéristique. ") + "5 points par niveau gagné : " + eqPointsTotaux(s) + " au niveau " + s.niveau + ". PA : 6, +1 au niveau 100.";
  tete.appendChild(pts);
  EQ_BASE.forEach(([c, nom]) => {
    const investi = eqCoutTotal(c, s.base[c] || 0, s.classe);
    const x = document.createElement("input"); x.type = "number"; x.min = 0; x.value = investi; x.className = "eq-bg-champ eq-bg-investi";
    x.title = nom + " : points de caractéristiques à investir. La valeur obtenue est calculée automatiquement (" + eqRegleCout(c, s.classe) + ") ; ce qui ne suffit pas pour une unité de plus reste à répartir ailleurs.";
    x.addEventListener("change", () => {
      const dispo = eqPointsRestants(s) + investi;
      const voulu = Math.max(0, Math.floor(Number(x.value) || 0)), pts = Math.min(voulu, Math.max(0, dispo));
      const v = eqValeurPourPoints(c, pts, s.classe);
      if (v) s.base[c] = v; else delete s.base[c];
      sauver(); afficherEquipement();
      const utilise = eqCoutTotal(c, v, s.classe);
      equipStatut(nom + " : " + v + " pour " + utilise + " point" + (utilise > 1 ? "s" : "") + (voulu > pts ? " (seulement " + pts + " disponibles)" : "") +
        (pts > utilise ? " · " + (pts - utilise) + " point" + (pts - utilise > 1 ? "s" : "") + " de surplus laissé" + (pts - utilise > 1 ? "s" : "") + " à répartir" : "") + " · " + eqPointsRestants(s) + " restant" + (eqPointsRestants(s) > 1 ? "s" : "") + ".");
    });
    tete.appendChild(cellule("", x));
  });
  const champ = (o, c, plafond, titre) => {
    const x = document.createElement("input"); x.type = "number"; x.min = 0; x.max = plafond; x.value = o[c] || 0; x.className = "eq-bg-champ"; x.title = titre;
    x.addEventListener("change", () => { const n = Math.max(0, Math.min(plafond, Math.floor(Number(x.value) || 0))); if (n) o[c] = n; else delete o[c]; sauver(); afficherEquipement(); });
    return x;
  };
  const base = cellule("eq-bg-lbl", el("small", "", "base")); base.title = "Valeur de base obtenue (modifiable directement)";
  tete.appendChild(base);
  EQ_BASE.forEach(([c, nom]) => tete.appendChild(cellule("", champ(s.base, c, 2000, nom + " : valeur investie avec les points de caractéristiques"))));
  const parcho = cellule("eq-bg-lbl", el("span", "eq-ico eq-parcho", "📜")); parcho.title = "Parchemins de caractéristiques (100 au maximum)";
  tete.appendChild(parcho);
  EQ_BASE.forEach(([c, nom]) => tete.appendChild(cellule("", champ(s.parcho, c, 100, nom + " : parchemins"))));
  const raccourcis = el("div", "eq-bg-raccourcis");
  raccourcis.append(
    boutonEq("Parchotter tout (100)", "Met 100 en parchemins dans les six caractéristiques", () => { EQ_BASE.forEach(([c]) => { s.parcho[c] = 100; }); sauver(); afficherEquipement(); }, "eq-lien"),
    boutonEq("Remettre les points à zéro", "Efface la répartition des points de caractéristiques", () => { s.base = {}; sauver(); afficherEquipement(); }, "eq-lien"));
  carte.append(tete, raccourcis);
  return carte;
}
/* Lignes cliquables « nom à gauche, résumé à droite » : le détail s'ouvre juste en dessous, une seule à la fois : la colonne garde sa hauteur */
let eqOuverte = "";
function ligneDepliante(carte, cle, nom, resume, detail) {
  const bloc = el("div", "eq-pli"), ouvert = eqOuverte === carte + cle;
  const tete = boutonEq("", "", () => {
    const ouvrir = eqOuverte !== carte + cle;
    eqOuverte = ouvrir ? carte + cle : "";
    document.querySelectorAll(".eq-pli").forEach(b => { const o = ouvrir && b === bloc; b.classList.toggle("ouvert", o); b.firstElementChild.setAttribute("aria-expanded", String(o)); });
    if (ouvrir) bloc.scrollIntoView({ block: "nearest" });
  }, "eq-pli-tete");
  tete.setAttribute("aria-expanded", String(ouvert));
  bloc.classList.toggle("ouvert", ouvert);
  const droite = el("span", "eq-pli-resume"); droite.append(...resume);
  tete.append(el("span", "eq-pli-nom", nom), droite, el("span", "eq-pli-signe"));
  const corps = el("div", "eq-pli-corps"); corps.append(...detail);
  bloc.append(tete, corps);
  return bloc;
}
/* Colonne de gauche : caractéristiques, statistiques par catégories, puis panoplies */
function colonneGauche(s) {
  const col = el("div", "eq-gauche");
  const stats = el("article", "carte eq-stats"), corps = el("div", ""); corps.id = "eq-stats-corps";
  stats.append(el("h3", "", "Statistiques"), corps);
  const panos = el("article", "carte eq-panos"), actives = eqPanoplies(s).filter(p => p.nb >= 2);
  panos.appendChild(el("h3", "", "Bonus de panoplie"));
  if (!actives.length) panos.appendChild(el("p", "note", "Aucune panoplie active : il faut au moins 2 objets de la même."));
  const liste = el("div", "");
  actives.forEach(p => {
    const ul = el("ul", "eq-effets");
    p.bonus.forEach(f => { const li = el("li", ""); li.append(icoCarac(f[3]), document.createTextNode(" " + texteEffet(f, "max"))); ul.appendChild(li); });
    liste.appendChild(ligneDepliante("panos", String(p.id), p.nom, [p.nb + " objets"], [p.bonus.length ? ul : el("p", "note", "Pas de bonus à ce nombre d'objets.")]));
  });
  panos.appendChild(liste);
  col.append(panneauCaracs(s), stats, panos);
  return col;
}
function majStats(s) {
  const corps = document.getElementById("eq-stats-corps");
  if (!corps) return;
  const t = eqTotaux(s);
  let comp = null;
  if (equipSurvol) {
    const o = eqObjet(equipSurvol);
    if (o && !Object.values(s.objets).includes(equipSurvol)) { const essai = Object.assign({}, s.objets), slot = emplacementLibre(s, eqCategorie(o)); if (slot) { essai[slot] = equipSurvol; comp = eqTotaux(s, essai); } }
  }
  const val = (x, c) => c === "pv" ? x.pv : x[c] || 0;
  const delta = c => { const d = comp ? val(comp, c) - val(t, c) : 0; return d ? el("span", "eq-delta " + (d > 0 ? "plus" : "moins"), (d > 0 ? "+" : "") + d) : el("span", "eq-delta"); };
  const ligne = (c, nom) => { const li = el("li", val(t, c) ? "" : "zero"); li.append(icoCarac(c), el("span", "eq-stat-nom", nom), el("span", "eq-stat-val", String(val(t, c))), delta(c)); return li; };
  const change = cs => { const d = comp ? cs.map(c => val(comp, c) - val(t, c)) : []; return [[d.filter(x => x > 0).length, "plus", "▲"], [d.filter(x => x < 0).length, "moins", "▼"]].filter(x => x[0]).map(([n, k, f]) => el("span", "eq-delta " + k, f + n)); };
  const liste = l => { const ul = el("ul", "eq-stat-liste"); l.forEach(([c, n]) => ul.appendChild(ligne(c, n))); return ul; };
  const resume = (cs, tous) => [...change(tous), ...cs.map(c => { const x = el("span", "eq-mini"); x.append(icoCarac(c), String(val(t, c))); return x; })];
  // résistances par élément : % puis fixe
  const res = el("div", "eq-res");
  EQ_RES.forEach(([nom, pc, fixe, ico]) => {
    const d = el("div", "eq-res-col"); d.title = "Résistances " + nom.toLowerCase();
    const p = el("strong", "", val(t, pc) + " %"), f = el("span", "", String(val(t, fixe)));
    d.append(icoCarac(ico), p, f);
    if (comp) { const dp = val(comp, pc) - val(t, pc), df = val(comp, fixe) - val(t, fixe); d.appendChild(el("span", "eq-delta " + (dp + df > 0 ? "plus" : "moins"), [dp ? (dp > 0 ? "+" : "") + dp + " %" : "", df ? (df > 0 ? "+" : "") + df : ""].filter(Boolean).join(" · "))); }
    res.appendChild(d);
  });
  const autres = [...new Set(Object.keys(t).concat(comp ? Object.keys(comp) : []))].map(k => isNaN(k) ? k : Number(k))
    .filter(k => !EQ_DEJA_AFFICHEES.has(k) && (val(t, k) || (comp && val(comp, k))));
  const blocs = EQ_GROUPES.map(([nom, l, cs]) => {
    const tous = l.map(x => x[0]);
    if (nom !== "Résistances") return ligneDepliante("stats", nom, nom, resume(cs, tous), [liste(l)]);
    const mini = EQ_RES.map(([n, pc, , ico]) => { const x = el("span", "eq-mini"); x.title = n; x.append(icoCarac(ico), String(val(t, pc))); return x; });
    return ligneDepliante("stats", nom, nom, [...change(tous.concat(EQ_RES.flatMap(x => [x[1], x[2]]))), ...mini], [res, liste(l)]);
  });
  blocs.push(ligneDepliante("stats", "Autres", "Autres", [...change(autres), String(autres.length)], [autres.length ? liste(autres.map(c => [c, eqNomCarac(c)])) : el("p", "note", "Aucune autre statistique sur ce stuff.")]));
  const alertes = [];
  if (t[1] > 12) alertes.push("Plus de 12 PA : le jeu plafonne les PA à 12.");
  if (t[23] > 6) alertes.push("Plus de 6 PM : le jeu plafonne les PM à 6.");
  corps.replaceChildren(...blocs, ...alertes.map(a => el("p", "eq-alerte-texte", a)));
  document.querySelectorAll(".eq-bg-total").forEach(d => {
    const c = Number(d.dataset.c), dd = comp ? val(comp, c) - val(t, c) : 0;
    d.replaceChildren(document.createTextNode(String(val(t, c))));
    if (dd) d.appendChild(el("span", "eq-delta " + (dd > 0 ? "plus" : "moins"), (dd > 0 ? "+" : "") + dd));
  });
}

/* Colonne centrale : infos du build (nom, classe, personnage lié, niveau, forgemagie) et emplacements */
function panneauBuild(s) {
  const col = el("div", "eq-centre");
  const infos = el("article", "carte eq-infos");
  const l1 = el("div", "eq-infos-ligne");
  const med = medaillonGarde("eq-medaillon", s.classe);
  const nom = document.createElement("input"); nom.className = "eq-nom-build"; nom.value = s.nom; nom.placeholder = "Nom du build"; nom.maxLength = 60;
  nom.addEventListener("change", () => { s.nom = nom.value.trim().slice(0, 60) || "Stuff"; sauver(); afficherEquipement(); });
  const lie = eqPersoLie(s);
  const niv = document.createElement("input"); niv.type = "number"; niv.min = 1; niv.max = 200; niv.value = s.niveau; niv.className = "eq-niveau";
  niv.disabled = !!lie; niv.title = lie ? "Niveau repris du personnage lié" : "Niveau du personnage pour ce stuff";
  niv.addEventListener("change", () => { s.niveau = Math.max(1, Math.min(200, Math.floor(Number(niv.value) || 200))); sauver(); afficherEquipement(); });
  l1.append(med, nom, el("span", "eq-lbl", "Niv."), niv);
  const l2 = el("div", "eq-infos-ligne");
  const cls = document.createElement("select"); cls.className = "eq-classe"; cls.disabled = !!(lie && lie.classe);
  cls.title = cls.disabled ? "Classe reprise du personnage lié" : "Classe de ce stuff";
  cls.appendChild(new Option("Classe : aucune", ""));
  CLASSES.forEach(c => cls.appendChild(new Option(c.nom, c.id)));
  cls.value = classeDe(s.classe) ? s.classe : "";
  cls.addEventListener("change", () => { s.classe = cls.value; sauver(); afficherEquipement(); });
  const perso = document.createElement("select"); perso.className = "eq-perso-lie"; perso.title = "Lier ce stuff à un personnage de ton groupe : sa classe et son niveau seront suivis";
  perso.appendChild(new Option("Personnage lié : aucun", ""));
  (etat.groupe || []).forEach(p => { const c = classeDe(p.classe); perso.appendChild(new Option(p.nom + (c ? " · " + c.nom : "") + " · niv. " + (p.niveau || 1), p.id)); });
  perso.value = lie ? lie.id : "";
  perso.addEventListener("change", () => { s.perso = perso.value; eqSuivrePerso(s); sauver(); afficherEquipement(); });
  l2.append(cls, perso);
  // forgemagie globale : exos PA / PM / PO et bonus libres
  const fm = el("div", "eq-fm");
  EQ_EXOS.forEach(([c, txt]) => {
    const b = boutonEq("", "Exo " + txt + " (forgemagie) sur un des objets", () => { s.exos[c] = s.exos[c] ? 0 : 1; if (!s.exos[c]) delete s.exos[c]; sauver(); afficherEquipement(); }, "eq-exo" + (s.exos[c] ? " actif" : ""));
    b.append(document.createTextNode(txt + " "), icoCarac(c)); fm.appendChild(b);
  });
  const fmCarac = document.createElement("select"); fmCarac.className = "eq-fm-carac";
  const choix = Object.keys(bibliothequeEquip.carac).map(Number).filter(c => EQ_ICO[c] && c !== 0).map(c => [c, eqNomCarac(c)]).sort((a, b) => a[1].localeCompare(b[1], "fr"));
  choix.forEach(([c, n]) => fmCarac.appendChild(new Option(n, c)));
  fmCarac.value = "11";
  const fmVal = document.createElement("input"); fmVal.type = "number"; fmVal.value = 1; fmVal.className = "eq-fm-val";
  const fmAjout = boutonEq("Ajouter", "Ajouter ce bonus de forgemagie au stuff", () => { const v = Math.floor(Number(fmVal.value) || 0); if (!v) return; s.fm.push([Number(fmCarac.value), v]); sauver(); afficherEquipement(); }, "bouton-petit");
  const fmLigne = el("div", "eq-fm-ligne"); fmLigne.append(fmCarac, fmVal, fmAjout);
  const puces = el("div", "eq-fm-puces");
  s.fm.forEach(([c, v], i) => { const p = boutonEq("", "Retirer ce bonus", () => { s.fm.splice(i, 1); sauver(); afficherEquipement(); }, "eq-puce"); p.append(icoCarac(c), document.createTextNode((v > 0 ? "+" : "") + v + " " + eqNomCarac(c) + " ✕")); puces.appendChild(p); });
  const fmBloc = el("div", "eq-fm-bloc"), fmRang = el("div", "eq-fm-rang"); fmRang.append(el("span", "eq-lbl", "Forgemagie"), fm, fmLigne); fmBloc.append(fmRang, puces);
  const ligneHaut = el("div", "eq-infos-haut"); ligneHaut.append(l1, l2);
  infos.append(ligneHaut, fmBloc);

  // poupée : 5 emplacements à gauche, l'illustration de la classe au centre, 5 à droite, les Dofus en dessous
  const { pb } = eqProblemes(s);
  const poupee = el("article", "carte eq-poupee");
  const gauche = el("div", "eq-col-slots"), droite = el("div", "eq-col-slots"), centre = el("div", "eq-scene");
  EQ_SLOTS_GAUCHE.forEach(id => gauche.appendChild(caseSlot(s, id, pb)));
  EQ_SLOTS_DROITE.forEach(id => droite.appendChild(caseSlot(s, id, pb)));
  const c = classeDe(s.classe);
  const grand = medaillonGarde("eq-grand-medaillon", s.classe);
  centre.append(grand, el("strong", "eq-scene-nom", c ? c.nom : "Aucune classe"), el("span", "eq-scene-sous", lie ? "lié à " + lie.nom : "niveau " + s.niveau));
  const haut = el("div", "eq-poupee-haut"); haut.append(gauche, centre, droite);
  const dofus = el("div", "eq-dofus");
  EQ_EMPLACEMENTS.filter(e => e.cat === "dofus").forEach(e => dofus.appendChild(caseSlot(s, e.id, pb)));
  poupee.append(haut, dofus);

  // conditions et note
  const suite = el("article", "carte eq-suite");
  const textes = Object.entries(pb).flatMap(([slot, l]) => l.map(x => (eqObjet(s.objets[slot]) || {}).n + " : " + x));
  if (textes.length) { const ul = el("ul", "eq-problemes"); textes.forEach(x => ul.appendChild(el("li", "", x))); suite.appendChild(ul); }
  else if (Object.keys(s.objets).length) suite.appendChild(el("p", "note eq-ok", "✓ Conditions d'équipement remplies"));
  const note = document.createElement("textarea"); note.className = "eq-note"; note.value = s.note; note.maxLength = 1000; note.placeholder = "Idées, sorts joués, objets à viser…";
  note.addEventListener("change", () => { s.note = note.value.slice(0, 1000); sauver(); });
  suite.appendChild(note);
  col.append(infos, poupee, suite);
  return col;
}
function caseSlot(s, slotId, pb) {
  const e = EQ_EMPLACEMENTS.find(x => x.id === slotId), id = s.objets[slotId], o = id && eqObjet(id), c = EQ_CATEGORIES[e.cat];
  const b = el("div", "eq-slot eq-cat-" + e.cat + (o ? " plein" : "") + (pb[slotId] ? " probleme" : "") + (eqSlotCible === slotId ? " cible" : ""));
  b.tabIndex = 0; b.dataset.slot = slotId;
  b.title = (o && pb[slotId] ? "⚠ " + pb[slotId].join("\n⚠ ") + "\n" : "") + (o ? "Clic : choisir un autre objet · clic droit : retirer · glisser : déplacer" : c.nom + " : clique pour choisir un objet, ou glisse-en un ici");
  if (o) b.appendChild(iconeSlot(slotId, o.img));
  else b.appendChild(el("span", "eq-slot-vide", c.nom.split(" /")[0]));
  if (pb[slotId]) b.appendChild(el("span", "eq-alerte", "!"));
  b.addEventListener("mouseenter", () => { if (o && !eqDrag) montrerBulle(s, id, b, false); });
  b.addEventListener("mouseleave", masquerBulle);
  b.addEventListener("mousedown", ev => { if (o) eqDebutGlisser(ev, { type: "slot", slot: slotId }, o.img, e.cat); });
  b.addEventListener("click", () => { if (Date.now() - eqFinGlisser < 250) return; choisirSlot(slotId); });
  b.addEventListener("keydown", ev => { if (ev.key === "Enter") choisirSlot(slotId); if (ev.key === "Delete" && o) retirerSlot(slotId); });
  b.addEventListener("contextmenu", ev => { ev.preventDefault(); if (o) retirerSlot(slotId); });
  return b;
}
// icônes des emplacements gardées d'un affichage à l'autre : pas de rechargement ni de clignotement
const eqIconesSlots = new Map();
function iconeSlot(slotId, url) {
  const cle = slotId + "|" + url;
  let img = eqIconesSlots.get(cle);
  if (!img) { img = iconeObjet(url); img.draggable = false; eqIconesSlots.set(cle, img); }
  return img;
}
const eqMedaillons = new Map();
function medaillonGarde(variante, classe) {
  const cle = variante + "|" + (classe || "");
  let n = eqMedaillons.get(cle);
  if (!n) { n = el("div", "medaillon " + variante); remplirMedaillon(n, classe); eqMedaillons.set(cle, n); }
  return n;
}
function retirerSlot(slotId) { const s = stuffActif(); delete s.objets[slotId]; sauver(); afficherEquipement(); }
// emplacement choisi : la liste se limite à sa catégorie et un double-clic sur un objet l'y place
function choisirSlot(slotId) {
  eqSlotCible = eqSlotCible === slotId ? "" : slotId;
  const e = EQ_EMPLACEMENTS.find(x => x.id === slotId);
  equipFiltreCat = eqSlotCible ? e.cat : "";
  document.querySelectorAll(".eq-slot").forEach(b => b.classList.toggle("cible", b.dataset.slot === eqSlotCible));
  if (eqListe) eqListe.remplir(true);
}
function nomSlot(slotId) {
  const e = EQ_EMPLACEMENTS.find(x => x.id === slotId), memes = EQ_EMPLACEMENTS.filter(x => x.cat === e.cat);
  return EQ_CATEGORIES[e.cat].nom.split(" /")[0] + (memes.length > 1 ? " " + (memes.indexOf(e) + 1) : "");
}

/* Glisser-déposer à la souris (le glisser du navigateur est intercepté par la fenêtre Tauri sous Windows) */
let eqDrag = null, eqFinGlisser = 0;
function eqDebutGlisser(ev, source, img, cat) {
  if (ev.button !== 0) return;
  ev.preventDefault();                      // pas de sélection de texte ni de glisser d'image du navigateur
  eqDrag = { source, img, cat, x: ev.clientX, y: ev.clientY, actif: false };
}
function eqSousCurseur(ev) {
  const n = document.elementFromPoint(ev.clientX, ev.clientY);
  return { slot: n && n.closest(".eq-slot"), liste: n && n.closest(".eq-liste") };
}
document.addEventListener("mousemove", ev => {
  const d = eqDrag;
  if (!d) return;
  if (!d.actif) {
    if (Math.hypot(ev.clientX - d.x, ev.clientY - d.y) < 6) return;
    d.actif = true;
    masquerBulle();
    d.fantome = el("div", "eq-fantome");
    if (d.img) { const i = iconeObjet(d.img); i.draggable = false; d.fantome.appendChild(i); }
    document.body.appendChild(d.fantome);
    document.body.classList.add("eq-glisse-" + d.cat);
    if (d.source.type === "slot") document.body.classList.add("eq-retrait-possible");
  }
  d.fantome.style.left = ev.clientX + "px"; d.fantome.style.top = ev.clientY + "px";
  const { slot } = eqSousCurseur(ev);
  document.querySelectorAll(".eq-slot.survol").forEach(b => { if (b !== slot) b.classList.remove("survol"); });
  if (slot) slot.classList.add("survol");
});
function eqArreterGlisser() {
  const d = eqDrag; eqDrag = null;
  if (!d || !d.actif) return d;
  if (d.fantome) d.fantome.remove();
  document.body.classList.remove("eq-glisse-" + d.cat, "eq-retrait-possible");
  document.querySelectorAll(".eq-slot.survol").forEach(b => b.classList.remove("survol"));
  eqFinGlisser = Date.now();
  return d;
}
document.addEventListener("mouseup", ev => {
  const d = eqArreterGlisser();
  if (!d || !d.actif) return;
  const { slot, liste } = eqSousCurseur(ev), s = stuffActif(), vers = slot && slot.dataset.slot;
  if (d.source.type === "objet") { if (vers) equiper(s, d.source.id, vers); return; }
  const depuis = d.source.slot;
  if (vers && vers !== depuis) {
    const de = EQ_EMPLACEMENTS.find(x => x.id === depuis), a = EQ_EMPLACEMENTS.find(x => x.id === vers);
    if (de.cat !== a.cat) { equipStatut("Cet objet ne va pas dans cet emplacement (" + EQ_CATEGORIES[a.cat].nom + ")."); return; }
    const tmp = s.objets[vers]; s.objets[vers] = s.objets[depuis]; if (tmp) s.objets[depuis] = tmp; else delete s.objets[depuis];
    sauver(); afficherEquipement();
  } else if (!vers && liste) retirerSlot(depuis);       // déposé sur la liste : retiré du stuff
});
window.addEventListener("blur", eqArreterGlisser);
document.addEventListener("keydown", ev => { if (ev.key === "Escape" && eqDrag) eqArreterGlisser(); });

/* Colonne de droite : liste des objets (recherche par nom, filtre par emplacement et par caractéristiques, glisser-déposer)
   La carte est gardée d'un affichage à l'autre : la recherche, les filtres et la position dans la liste restent en place. */
const EQ_FILTRE_GROUPES = [
  ["Caractéristiques primaires", [[1, "PA"], [23, "PM"], [19, "Portée"], [26, "Invocations"], [11, "Vitalité"], [10, "Force"], [15, "Intelligence"], [13, "Chance"], [14, "Agilité"], [12, "Sagesse"], [25, "Puissance"], [18, "Critique"]]],
  ["Caractéristiques secondaires", [[79, "Tacle"], [78, "Fuite"], [82, "Retrait PA"], [27, "Esquive PA"], [83, "Retrait PM"], [28, "Esquive PM"], [44, "Initiative"], [49, "Soins"], [48, "Prospection"], [40, "Pods"]]],
  ["Dommages", [[16, "Dommages"], [92, "Neutre"], [88, "Terre"], [89, "Feu"], [90, "Eau"], [91, "Air"], [86, "Critiques"], [84, "Poussée"], [50, "Renvoi"], [70, "Dommages pièges"], [69, "Puissance pièges"], [123, "Sorts (%)"], [122, "Armes (%)"], [125, "Mêlée (%)"], [120, "Distance (%)"]]],
  ["Résistances", [[58, "Neutre (fixe)"], [37, "Neutre (%)"], [54, "Terre (fixe)"], [33, "Terre (%)"], [55, "Feu (fixe)"], [34, "Feu (%)"], [56, "Eau (fixe)"], [35, "Eau (%)"], [57, "Air (fixe)"], [36, "Air (%)"], [87, "Critiques (fixe)"], [85, "Poussée (fixe)"], [141, "Sorts (%)"], [142, "Armes (%)"], [124, "Mêlée (%)"], [121, "Distance (%)"]]]
];
const eqFiltres = { texte: "", caracs: [], min: 1, max: 200, equipables: true, replies: {} };
let eqListe = null, eqSlotCible = "";
function nomFiltreCarac(c) {
  for (const [titre, l] of EQ_FILTRE_GROUPES) { const x = l.find(y => y[0] === c); if (x) return (titre === "Résistances" ? "Rés. " : titre === "Dommages" && c !== 16 ? "Do " : "") + x[1]; }
  return eqNomCarac(c);
}
function listeObjets() {
  const carte = el("article", "carte eq-liste");
  carte.appendChild(el("h3", "", "Objets"));
  const champ = document.createElement("input"); champ.type = "search"; champ.placeholder = "Rechercher par nom"; champ.className = "eq-recherche";
  const cat = document.createElement("select"); cat.appendChild(new Option("Tous les emplacements", ""));
  Object.entries(EQ_CATEGORIES).forEach(([k, c]) => cat.appendChild(new Option(c.nom, k)));
  // caractéristiques à mettre en avant : cases à cocher par groupes repliables
  const choixCar = el("div", "eq-car");
  const bouton = boutonEq("", "Afficher seulement les objets qui ont ces caractéristiques, triés par leur valeur", () => { panneau.hidden = !panneau.hidden; }, "eq-car-bouton");
  const panneau = el("div", "eq-car-panneau"); panneau.hidden = true;
  const presentes = new Set(); Object.values(bibliothequeEquip.objets).forEach(o => o.e.forEach(f => { if (f[4] !== 2 && f[3] >= 0) presentes.add(f[3]); }));
  const dejaGroupees = new Set(EQ_FILTRE_GROUPES.flatMap(g => g[1].map(x => x[0])));
  const groupes = EQ_FILTRE_GROUPES.map(([t, l]) => [t, l.filter(x => presentes.has(x[0]))]);
  const autres = [...presentes].filter(c => !dejaGroupees.has(c)).map(c => [c, eqNomCarac(c)]).sort((a, b) => a[1].localeCompare(b[1], "fr"));
  if (autres.length) groupes.push(["Autres", autres]);
  const cases = [];
  groupes.forEach(([titre, l]) => {
    const g = el("div", "eq-car-groupe" + (eqFiltres.replies[titre] ? " replie" : ""));
    const tete = boutonEq("", "Replier ou déplier", () => { eqFiltres.replies[titre] = !eqFiltres.replies[titre]; g.classList.toggle("replie"); }, "eq-car-titre");
    tete.append(el("span", "", titre), el("span", "eq-car-signe"));
    const ul = el("ul", "");
    l.forEach(([c, nom]) => {
      const li = el("li", ""), lbl = el("label", ""), x = document.createElement("input");
      x.type = "checkbox"; x.value = c; x.checked = eqFiltres.caracs.includes(c);
      x.addEventListener("change", () => { eqFiltres.caracs = cases.filter(k => k.checked).map(k => Number(k.value)); remplir(); });
      cases.push(x);
      lbl.append(x, icoCarac(c), el("span", "", nom)); li.appendChild(lbl); ul.appendChild(li);
    });
    g.append(tete, ul); panneau.appendChild(g);
  });
  const vider = boutonEq("Tout décocher", "", () => { cases.forEach(k => { k.checked = false; }); eqFiltres.caracs = []; remplir(); }, "eq-lien");
  panneau.appendChild(vider);
  choixCar.append(bouton, panneau);
  document.addEventListener("mousedown", ev => { if (!panneau.hidden && !choixCar.contains(ev.target)) panneau.hidden = true; });
  const min = document.createElement("input"), max = document.createElement("input");
  [min, max].forEach((x, i) => { x.type = "number"; x.min = 1; x.max = 200; x.value = i ? eqFiltres.max : eqFiltres.min; x.className = "eq-borne"; x.title = i ? "Niveau maximum" : "Niveau minimum"; });
  const eqp = document.createElement("input"); eqp.type = "checkbox"; eqp.checked = eqFiltres.equipables;
  const lblEq = el("label", "eq-case"); lblEq.append(eqp, document.createTextNode(" Jusqu'au niveau du stuff"));
  const ligne2 = el("div", "eq-filtres"); ligne2.append(el("span", "eq-lbl", "Niveau"), min, el("span", "eq-lbl", "à"), max, lblEq);
  const cible = el("div", "eq-cible"); cible.hidden = true;
  const ul = el("ul", "eq-resultats"), compte = el("p", "note eq-compte");
  const remplir = garderPosition => {
    const s = stuffActif();
    cat.value = equipFiltreCat;
    eqFiltres.texte = champ.value; eqFiltres.equipables = eqp.checked;
    eqFiltres.min = Math.max(1, Number(min.value) || 1); eqFiltres.max = Math.min(200, Number(max.value) || 200);
    const n = eqFiltres.caracs.length;
    bouton.replaceChildren(document.createTextNode(n ? "Caractéristiques : " + eqFiltres.caracs.map(nomFiltreCarac).join(", ") : "Toutes les caractéristiques"), el("span", "eq-car-fleche", "▾"));
    if (eqSlotCible) {
      cible.hidden = false;
      const x = boutonEq("✕", "Ne plus cibler cet emplacement", () => choisirSlot(eqSlotCible), "eq-cible-x");
      cible.replaceChildren(el("span", "", "Emplacement choisi : " + nomSlot(eqSlotCible) + ". Double-clique sur un objet pour l'y mettre."), x);
    } else cible.hidden = true;
    const t = norm(champ.value.trim()), types = equipFiltreCat ? EQ_CATEGORIES[equipFiltreCat].types : null;
    const plafond = eqp.checked ? Math.min(eqFiltres.max, s.niveau) : eqFiltres.max;
    let res = Object.entries(bibliothequeEquip.objets).filter(([, o]) => (!types || types.includes(o.t)) && o.l >= eqFiltres.min && o.l <= plafond && (!t || norm(o.n).includes(t)));
    const valeur = (o, c) => o.e.reduce((v, f) => f[3] === c && f[4] !== 2 ? v + eqValeur(f, s.jet) : v, 0);
    if (n) {
      res = res.map(([id, o]) => [id, o, eqFiltres.caracs.map(c => [c, valeur(o, c)])]).filter(r => r[2].every(v => v[1] > 0));
      res.sort((a, b) => b[2].reduce((v, x) => v + x[1], 0) - a[2].reduce((v, x) => v + x[1], 0) || b[1].l - a[1].l);
    } else res.sort((a, b) => b[1].l - a[1].l || a[1].n.localeCompare(b[1].n, "fr"));
    compte.textContent = res.length + " objet" + (res.length > 1 ? "s" : "") + (res.length > 150 ? " (150 premiers affichés)" : "") + " · glisse-les sur un emplacement ou double-clique";
    const pos = ul.scrollTop;
    ul.replaceChildren(...res.slice(0, 150).map(([id, o, v]) => ligneObjet(Number(id), o, s, v || null)));
    ul.scrollTop = garderPosition ? pos : 0;
  };
  champ.addEventListener("input", () => remplir());
  [min, max].forEach(x => x.addEventListener("input", () => remplir()));
  eqp.addEventListener("change", () => remplir());
  cat.addEventListener("change", () => { equipFiltreCat = cat.value; if (eqSlotCible && EQ_EMPLACEMENTS.find(e => e.id === eqSlotCible).cat !== cat.value) { eqSlotCible = ""; document.querySelectorAll(".eq-slot.cible").forEach(b => b.classList.remove("cible")); } remplir(); });
  const ligne = el("div", "eq-filtres"); ligne.append(cat);
  carte.append(champ, ligne, choixCar, ligne2, cible, compte, ul);
  remplir();
  return { carte, remplir };
}
function ligneObjet(id, o, s, valeurs) {
  const li = el("li", "eq-objet");
  li.tabIndex = 0;
  const nom = el("span", "eq-nom"); nom.append(el("strong", "", o.n), el("small", "", (EQ_CATEGORIES[eqCategorie(o)] || {}).nom + " · niv. " + o.l + (o.l > s.niveau ? " · trop haut" : "")));
  const ico = iconeObjet(o.img); ico.draggable = false;
  li.append(ico, nom);
  if (valeurs) { const v = el("span", "eq-vals"); valeurs.forEach(([c, x]) => { const p = el("span", "eq-val"); p.append(icoCarac(c), document.createTextNode((x > 0 ? "+" : "") + x)); v.appendChild(p); }); li.appendChild(v); }
  if (o.l > s.niveau) li.classList.add("trop-haut");
  li.addEventListener("mousedown", ev => eqDebutGlisser(ev, { type: "objet", id }, o.img, eqCategorie(o)));
  li.addEventListener("dblclick", () => equiper(stuffActif(), id));
  li.addEventListener("keydown", ev => { if (ev.key === "Enter") equiper(stuffActif(), id); });
  li.addEventListener("mouseenter", () => { if (!eqDrag) montrerBulle(stuffActif(), id, li, true); });
  li.addEventListener("mouseleave", masquerBulle);
  return li;
}
function emplacementLibre(s, cat) {
  const places = EQ_EMPLACEMENTS.filter(e => e.cat === cat);
  return (places.find(e => !s.objets[e.id]) || places[0] || {}).id;
}
function equiper(s, id, slot) {
  const o = eqObjet(id); if (!o) return;
  const cat = eqCategorie(o);
  if (!slot && eqSlotCible && EQ_EMPLACEMENTS.find(e => e.id === eqSlotCible).cat === cat) slot = eqSlotCible;   // emplacement choisi d'un clic
  if (slot) { const e = EQ_EMPLACEMENTS.find(x => x.id === slot); if (!e || e.cat !== cat) { equipStatut("Cet objet ne va pas dans cet emplacement (" + EQ_CATEGORIES[e ? e.cat : cat].nom + ")."); return; } }
  slot = slot || emplacementLibre(s, cat);
  if (!slot) return;
  s.objets[slot] = id;
  if (cat === "arme" && o.a && o.a.deux) delete s.objets.bouclier;
  equipSurvol = null;
  sauver(); afficherEquipement();
}

/* Bulle d'objet (au survol de la liste ou d'un emplacement) ; depuis la liste, les statistiques montrent aussi la différence */
function eqListeEffets(effets, arme) {
  const ul = el("ul", "eq-effets");
  if (arme) ul.appendChild(el("li", "eq-arme", arme.pa + " PA · portée " + arme.po[0] + "–" + arme.po[1] + (arme.cc ? " · critique " + arme.cc + " % (+" + arme.bcc + ")" : "") + (arme.deux ? " · deux mains" : "")));
  effets.forEach(f => { const li = el("li", f[4] === 2 ? "eq-degats" : eqValeur(f, "max") < 0 ? "negatif" : ""); if (f[4] !== 2) li.appendChild(icoCarac(f[3])); li.appendChild(document.createTextNode(" " + texteEffet(f))); ul.appendChild(li); });
  return ul;
}
function montrerBulle(s, id, ancre, comparer) {
  const o = eqObjet(id);
  if (!o) return;
  let bulle = document.getElementById("eq-bulle");
  if (!bulle) { bulle = el("div", "eq-bulle"); bulle.id = "eq-bulle"; document.body.appendChild(bulle); }
  const tete = el("div", "eq-fiche-tete"), titre = el("div", "");
  titre.append(el("strong", "", o.n), el("small", "", (EQ_CATEGORIES[eqCategorie(o)] || {}).nom + " · niveau " + o.l + (o.s && bibliothequeEquip.panos[o.s] ? " · " + bibliothequeEquip.panos[o.s].n : "")));
  tete.append(iconeObjet(o.img), titre);
  bulle.replaceChildren(tete, eqListeEffets(o.e, o.a));
  if (o.c) { const r = eqEvaluer(eqAnalyserCritere(o.c), s, eqTotaux(s)); bulle.appendChild(el("p", "eq-condition" + (r.ok === false ? " ko" : ""), "Condition : " + r.texte)); }
  if (comparer) bulle.appendChild(el("p", "eq-bulle-aide", "Double-clic ou glisser pour l'équiper · différence affichée dans les caractéristiques"));
  bulle.hidden = false;
  const r = ancre.getBoundingClientRect(), l = 330;
  bulle.style.left = (r.left - l - 12 > 8 ? r.left - l - 12 : r.right + 12) + "px";
  bulle.style.top = Math.max(8, Math.min(window.innerHeight - bulle.offsetHeight - 8, r.top - 10)) + "px";
  if (comparer) { equipSurvol = id; majStats(s); }
}
function masquerBulle() {
  const bulle = document.getElementById("eq-bulle");
  if (bulle) bulle.hidden = true;
  if (equipSurvol) { equipSurvol = null; const s = bibliothequeEquip && stuffActif(); if (s) majStats(s); }
}
