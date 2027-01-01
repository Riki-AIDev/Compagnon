/* ═══ Équipement : « Trouver un équipement » ═══
   Le joueur dit ce qu'il veut ; recherche-equipement-moteur.js compose des stuffs avec les objets du jeu. Rien ne change dans le stuff affiché :
   « Créer ce stuff » en ajoute un nouveau. Les choix et les objets écartés (« je ne l'ai pas ») sont retenus sur ce PC. */
const RE_CLE = "compagnon-equipement-trouver", RE_ELEMENTS = [[10, "Terre"], [15, "Feu"], [13, "Eau"], [14, "Air"]];
const RE_MINIMUMS = [["pv", "Points de vie"], [18, "% Critique"], [44, "Initiative"], [48, "Prospection"], [12, "Sagesse"], [26, "Invocations"], [49, "Soins"], [78, "Fuite"], [79, "Tacle"], [27, "Esquive PA"], [28, "Esquive PM"], [82, "Retrait PA"], [83, "Retrait PM"]];
let eqTrouver = null;              // fenêtre ouverte : { fond, essai (numéro de la recherche en cours), graine, … }

const reEntier = (v, max) => { const n = Math.floor(Number(v)); return n > 0 ? Math.min(n, max) : 0; };
/* choix retenus, toujours remis en forme : le stockage du navigateur peut contenir n'importe quoi */
function reChoix(niveau) {
  let c = null; try { c = JSON.parse(localStorage.getItem(RE_CLE)); } catch (_) {}
  c = c && typeof c === "object" ? c : {};
  const elements = Array.isArray(c.elements) ? RE_ELEMENTS.map(e => e[0]).filter(e => c.elements.includes(e)) : [];
  const m = c.mini && typeof c.mini === "object" ? c.mini : { 1: niveau >= 180 ? 11 : niveau >= 100 ? 9 : 7, 23: niveau >= 100 ? 5 : 4 }, mini = {};
  [[1], [23], [19], ...RE_MINIMUMS].forEach(([k]) => { const v = reEntier(m[k], k === 1 ? 12 : k === 23 || k === 19 ? 6 : 20000); if (v) mini[k] = v; });
  return { elements: elements.length ? elements : [10], but: Object.hasOwn(RechercheEquipement.BUTS, c.but) ? c.but : "degats", mini, exos: EQ_EXOS_IDS.filter(e => Array.isArray(c.exos) && c.exos.includes(e)),
    garder: !!c.garder, points: !!c.points, verifier: !!c.verifier, ecartes: Array.isArray(c.ecartes) ? [...new Set(c.ecartes.map(x => reEntier(x, 1e9)).filter(Boolean))].slice(0, 500) : [] };
}
const reRetenir = c => localStorage.setItem(RE_CLE, JSON.stringify(c));

/* le stuff à remplir : niveau, parchemins et points du stuff affiché, avec les objets gardés (et leur forgemagie) et les exos prévus */
function reModele(s, c) {
  const n = normaliserStuffs([JSON.parse(JSON.stringify(s))])[0];
  if (!c.garder) { n.objets = {}; n.forge = {}; n.exos = {}; n.fm = []; }
  if (c.points) n.base = {};
  c.exos.forEach(e => { if (![n, ...Object.values(n.forge)].some(x => x.exos[e])) n.exos[e] = 1; });
  n.base = RechercheEquipement.repartir(n, c.elements, c.but);
  return n;
}
function reDemande(s, c) {
  const n = reModele(s, c), plus = eqBruts(n), sans = Equipement.avecObjets(bibliothequeEquip, n, n.objets), ecart = {};
  Object.keys(plus).forEach(k => { const d = plus[k] - (sans[k] || 0); if (d) ecart[k] = d; });       // ce que la forgemagie et les dracorunes ajoutent aux objets gardés
  return { modele: n, demande: { b: bibliothequeEquip, s: n, plus: ecart, fixes: n.objets, exclus: c.ecartes, elements: c.elements, but: c.but, mini: c.mini, verifier: c.verifier } };
}

function ouvrirRechercheEquip() {
  if (!bibliothequeEquip || eqTrouver) return;
  const s = stuffActif(), c = reChoix(s.niveau), fond = el("div", "presentation eq-modale"), boite = el("div", "carte eq-import trv-boite");
  boite.setAttribute("role", "dialog"); boite.setAttribute("aria-modal", "true"); boite.setAttribute("aria-label", "Trouver un équipement");
  const form = el("div", "trv-form"), resultats = el("div", "trv-resultats"), statut = el("p", "note trv-statut"); statut.setAttribute("role", "status");
  const garder = () => reRetenir(c), groupe = (titre, ...n) => { const g = el("div", "trv-groupe"); g.append(el("h3", "", titre), ...n); form.append(g); return g; };
  const puces = (liste, actif, clic) => { const z = el("div", "trv-puces"); liste.forEach(([k, nom, ico]) => { const p = boutonEq("", "", () => { clic(k); garder(); z.querySelectorAll("button").forEach((b, i) => { const a = actif(liste[i][0]); b.classList.toggle("actif", a); b.setAttribute("aria-pressed", String(a)); }); }, "eq-puce trv-puce" + (actif(k) ? " actif" : "")); p.setAttribute("aria-pressed", String(actif(k))); if (ico) p.append(icoCarac(ico), " "); p.append(nom); z.append(p); }); return z; };
  const nombre = (k, nom, max) => { const l = el("label", "trv-nombre"), i = document.createElement("input"); i.type = "number"; i.min = 0; i.max = max; i.value = c.mini[k] || ""; i.placeholder = "0"; i.className = "eq-modale-champ"; i.addEventListener("input", () => { const v = reEntier(i.value, max); if (v) c.mini[k] = v; else delete c.mini[k]; garder(); }); l.append(icoCarac(k), el("span", "", nom), i); return l; };
  const coche = (k, texte, aide) => { const l = el("label", "trv-coche"), i = document.createElement("input"); i.type = "checkbox"; i.checked = c[k]; i.addEventListener("change", () => { c[k] = i.checked; garder(); }); l.title = aide; l.append(i, el("span", "", texte)); return l; };

  groupe("Éléments", puces(RE_ELEMENTS.map(([k, n]) => [k, n, k]), k => c.elements.includes(k), k => { const l = c.elements.includes(k) ? c.elements.filter(x => x !== k) : [...c.elements, k]; if (l.length) c.elements = RE_ELEMENTS.map(e => e[0]).filter(e => l.includes(e)); }));
  groupe("Priorité", puces(Object.entries(RechercheEquipement.BUTS).map(([k, b]) => [k, b.nom]), k => c.but === k, k => { c.but = k; }));
  const mini = el("div", "trv-nombres"); mini.append(nombre(1, "PA", 12), nombre(23, "PM", 6), nombre(19, "Portée", 6));
  const ajout = document.createElement("select"); ajout.className = "eq-modale-champ trv-ajout"; ajout.setAttribute("aria-label", "Ajouter un minimum");
  const options = () => { ajout.replaceChildren(new Option("+ Autre minimum…", "")); RE_MINIMUMS.filter(([k]) => !mini.querySelector('[data-carac="' + k + '"]')).forEach(([k, n]) => ajout.append(new Option(n, k))); };
  const autre = k => { const l = nombre(k, RE_MINIMUMS.find(x => String(x[0]) === String(k))[1], 20000); l.dataset.carac = k; mini.append(l); return l; };
  RE_MINIMUMS.filter(([k]) => c.mini[k]).forEach(([k]) => autre(k)); options();
  ajout.addEventListener("change", () => { if (!ajout.value) return; const l = autre(ajout.value); options(); l.querySelector("input").focus(); });
  groupe("Au moins", mini, ajout);
  groupe("Exos que tu feras", puces(EQ_EXOS.map(([k, n]) => [k, n, k]), k => c.exos.includes(k), k => { c.exos = c.exos.includes(k) ? c.exos.filter(x => x !== k) : [...c.exos, k]; }));
  groupe("Options",
    coche("garder", "Garder les objets déjà équipés", "Compagnon ne remplit que les emplacements vides du stuff affiché"),
    coche("points", "Répartir à nouveau mes points", "Sinon, les points déjà répartis restent et seuls les points libres sont placés"),
    coche("verifier", "Accepter les objets à condition particulière", "Objets liés à un métier, une classe, une quête ou un alignement : Compagnon ne peut pas vérifier que tu les remplis"));
  const ecartes = el("div", "trv-ecartes");
  const majEcartes = () => { ecartes.replaceChildren(); if (c.ecartes.length) ecartes.append(el("span", "note", c.ecartes.length + (c.ecartes.length > 1 ? " objets écartés" : " objet écarté")), boutonEq("Tout remettre", "Ces objets pourront à nouveau être proposés", () => { c.ecartes = []; garder(); majEcartes(); })); };
  const lancer = el("button", "bouton trv-lancer", "Chercher"); lancer.type = "button";
  const arreter = () => { if (eqTrouver) eqTrouver.essai++; lancer.textContent = "Chercher"; lancer.classList.remove("occupe"); };

  async function chercher() {
    const moi = ++eqTrouver.essai, actuel = stuffActif(), { modele, demande } = reDemande(actuel, c);
    lancer.textContent = "Arrêter"; lancer.classList.add("occupe"); resultats.replaceChildren(); statut.textContent = "Recherche…";
    let l;
    try { l = await RechercheEquipement.chercher(demande, { graine: eqTrouver.graine, departs: 8, progres: p => { if (!eqTrouver || eqTrouver.essai !== moi) return false; statut.textContent = "Recherche… " + Math.round(100 * p) + " %"; return true; } }); }
    catch (e) { if (eqTrouver && eqTrouver.essai === moi) { arreter(); statut.textContent = "La recherche a échoué : réessaie."; } throw e; }
    if (!eqTrouver || eqTrouver.essai !== moi || !l) return;
    lancer.textContent = "Chercher"; lancer.classList.remove("occupe");
    const plein = l.filter(r => Object.keys(r.objets).length);
    statut.textContent = plein.length ? plein.length + (plein.length > 1 ? " propositions, de la mieux notée à la moins bien notée." : " proposition.") : "Aucun objet ne convient : baisse les minimums ou remets les objets écartés.";
    plein.forEach((r, i) => resultats.append(carteResultat(r, i, actuel, modele)));
    if (plein.length) resultats.append(boutonEq("D'autres propositions", "Relancer la recherche à partir d'autres équipements de départ", () => { eqTrouver.graine++; chercher(); }));
  }
  function carteResultat(r, i, actuel, modele) {
    const carte = el("article", "trv-carte"), tete = el("div", "trv-tete"), chiffres = el("div", "trv-chiffres"), liste = el("ul", "trv-objets"), t = r.totaux;
    [[1, t[1]], [23, t[23]], [19, t[19]], ["pv", t.pv]].forEach(([k, v]) => { const x = el("span", "trv-chiffre"); x.title = k === "pv" ? "Points de vie" : EQ_NOMS_SECOURS[k]; x.append(icoCarac(k), String(v)); chiffres.append(x); });
    if (Object.keys(actuel.objets).length) {                       // comparé au stuff affiché, avec la même mesure et ses points libres placés de la même façon
      const a = eqTotaux({ ...actuel, base: RechercheEquipement.repartir(actuel, c.elements, c.but) }), pc = (n, v) => { const e = Math.round(100 * (n / v - 1)); return (e >= 0 ? "+" : "−") + Math.abs(e) + " %"; };
      [["dégâts", pc(r.frappe, RechercheEquipement.frappe(a, c.elements, actuel.niveau))], ["résistance", pc(r.tenue, RechercheEquipement.tenue(a, actuel.niveau))]].forEach(([n, v]) => { const x = el("span", "trv-ecart " + (v[0] === "+" ? "gain" : "perte"), v + " " + n); x.title = "Estimation, comparée au stuff affiché (points libres placés)"; chiffres.append(x); });
    }
    tete.append(el("strong", "", "Proposition " + (i + 1)), chiffres, boutonEq("Créer ce stuff", "Ajouter ce stuff à ta liste, sans toucher au stuff affiché", () => {
      const n = normaliserStuffs([{ ...modele, id: uid(), nom: "Stuff " + c.elements.map(e => RE_ELEMENTS.find(x => x[0] === e)[1]).join(" ") + " " + actuel.niveau, objets: r.objets, note: "" }])[0];
      stuffsListe().push(n); etat.stuffActif = n.id; eqSlotCible = ""; sauver(); fermerRechercheEquip(); afficherEquipement();
      equipStatut("Stuff « " + n.nom + " » créé. Ton ancien stuff est toujours dans la liste.");
    }, "bouton trv-creer"));
    carte.append(tete);
    const avis = [...r.manques.map(m => { const nom = m.c === "pv" ? "Points de vie" : EQ_NOMS_SECOURS[m.c] || eqNomCarac(m.c); return nom + " : " + m.obtenu + " au lieu de " + m.voulu; }), ...r.refus.map(k => "Condition non remplie : " + eqObjet(r.objets[k]).n)];
    if (avis.length) carte.append(el("p", "trv-avis", avis.join(" · ")));
    EQ_EMPLACEMENTS.filter(e => r.objets[e.id]).forEach(e => {
      const id = r.objets[e.id], o = eqObjet(id), li = el("li", "trv-objet"), nom = el("span", "eq-nom"), garde = modele.objets[e.id] === id;
      nom.append(el("strong", "", o.n), el("small", "", "niv. " + o.l + (garde ? " · gardé" : "") + (r.douteux.includes(e.id) ? " · condition à vérifier" : "")));
      li.append(iconeObjet(o.img), nom);
      if (!garde) { const x = boutonEq("✕", "Je ne l'ai pas : chercher sans « " + o.n + " »", () => { c.ecartes.push(Number(id)); garder(); majEcartes(); masquerBulle(); chercher(); }, "trv-sans"); x.setAttribute("aria-label", x.title); li.append(x); }
      li.addEventListener("mouseenter", () => montrerBulle({ ...modele, objets: r.objets }, id, li, false)); li.addEventListener("mouseleave", masquerBulle);
      liste.append(li);
    });
    carte.append(liste); return carte;
  }

  lancer.addEventListener("click", () => { if (lancer.classList.contains("occupe")) { arreter(); statut.textContent = "Recherche arrêtée."; } else chercher(); });
  form.append(ecartes, lancer); majEcartes();
  const aide = el("details", "trv-aide"); aide.append(el("summary", "", "Comment c'est calculé"), el("p", "note", "Compagnon essaie des centaines de milliers de combinaisons et garde les mieux notées : c'est un très bon équipement, pas forcément le meilleur possible. Dégâts et résistance sont des estimations pour comparer, sur un sort de référence. Les effets écrits en toutes lettres (ceux de beaucoup de Dofus) ne sont pas comptés, ni la forgemagie en dehors des exos choisis. Les objets sont comptés avec le jet choisi en haut de la page."));
  const droite = el("div", "trv-droite"); droite.append(statut, resultats, aide);
  const corps = el("div", "trv-corps"); corps.append(form, droite);
  boite.append(boutonEq("✕", "Fermer", fermerRechercheEquip, "eq-import-fermer"), el("h2", "", "Trouver un équipement"), el("p", "note trv-sous", "Pour le niveau " + s.niveau + ", avec les parchemins du stuff « " + s.nom + " »."), corps);
  fond.append(boite); document.body.append(fond);
  statut.textContent = "Choisis ce que tu veux, puis « Chercher ».";
  const clavier = ev => { if (ev.key === "Escape") fermerRechercheEquip(); };
  document.addEventListener("keydown", clavier); fond.addEventListener("mousedown", ev => { if (ev.target === fond) fermerRechercheEquip(); });
  eqTrouver = { fond, clavier, essai: 0, graine: 1 };
  lancer.focus();
}
function fermerRechercheEquip() {
  if (!eqTrouver) return;
  document.removeEventListener("keydown", eqTrouver.clavier); eqTrouver.fond.remove(); eqTrouver = null; masquerBulle();
}
