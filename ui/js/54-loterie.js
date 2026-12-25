/* ═══ Encyclopédie → Objets : contenu et chances des objets « loterie » ═══
   Sous la description : ce que l'objet donne, d'après des ouvertures relevées en jeu (donnees-loterie.js). Familles dépliables, objets reliés à leur fiche. */
const loterieOuvertes = new Set();             // familles dépliées, gardées tant que l'appli est ouverte
const estLoterie = o => !!o && o[1] === Loterie.TYPE;
const loteriePct = x => (100 * x).toLocaleString("fr-FR", { minimumFractionDigits: 1, maximumFractionDigits: 1 });

function blocLoterie(id) {
  if (!ency || !estLoterie(ency.objets[id])) return null;
  const r = LOTERIE[id];
  if (!r) return blocEncy("Contenu et chances", el("p", "note", "Pas encore de relevé pour cet objet."));
  const s = Loterie.resumer(r), maxi = s.familles[0].chance, bloc = blocEncy("Contenu et chances");
  bloc.classList.add("lot-bloc");
  const tuiles = el("div", "lot-tuiles");
  [[s.ouverts, "ouverts"], [s.recus, "objets reçus"], [s.sortes, "objets différents"]].forEach(([n, t]) => { const c = el("div", "lot-tuile"); c.append(el("strong", "", nbEncy(n)), el("span", "", t)); tuiles.appendChild(c); });

  const table = el("table", "ency-table lot-table"), tete = el("tr"), th = el("thead"), corps = [];
  [["Objet", ""], ["Quantité", "Nombre d'exemplaires donnés d'un coup"], ["Reçus", "Total reçu pendant les ouvertures"], ["Chance", "Chance d'obtenir cet objet en ouvrant un exemplaire"], ["Marge", "La vraie chance est très probablement entre ces deux valeurs (95 %)"]]
    .forEach(([t, aide], i) => { const h = el("th", ["lot-nom", "", "lot-recus", "lot-chance", "lot-marge"][i], t); h.scope = "col"; if (aide) h.title = aide; tete.appendChild(h); });
  th.appendChild(tete);
  const ligne = (x, lot, classe, nom) => {
    const tr = el("tr", classe), c = el("td", "lot-nom"), chance = el("td", "lot-chance"), jauge = el("span", "lot-jauge"), plein = el("span");
    c.appendChild(nom);
    plein.style.width = Math.max(1, 100 * x.chance / maxi) + "%"; jauge.appendChild(plein);
    chance.append(jauge, el("strong", "", loteriePct(x.chance) + " %"));
    chance.title = "Environ 1 sur " + nbEncy(Math.round(1 / x.chance));
    tr.append(c, el("td", "", "× " + lot), el("td", "lot-recus", nbEncy(x.recus)), chance, el("td", "lot-marge", loteriePct(x.bas) + " à " + loteriePct(x.haut) + " %"));
    return tr;
  };
  const versFiche = (o, classe) => {
    const b = boutonEncy("", () => ouvrirObjetEncy(o.id), "lot-lien " + (classe || ""), "Ouvrir la fiche : " + o.nom);
    b.append(iconeOb(iconeItem(o.icone)), el("span", "lot-texte", o.nom));
    return b;
  };
  const bascules = [];
  s.familles.forEach(f => {
    const tb = el("tbody");
    corps.push(tb);
    if (f.objets.length === 1) { tb.appendChild(ligne(f, f.lot, "lot-famille", versFiche(f.objets[0], "lot-seul"))); return; }
    const cle = id + "|" + f.nom, fleche = el("span", "lot-fleche", "▸"), texte = el("span", "lot-texte", f.nom), enfants = f.objets.map(o => ligne(o, f.lot, "lot-objet", versFiche(o)));
    fleche.setAttribute("aria-hidden", "true");
    texte.appendChild(el("small", "", f.objets.length + " objets"));
    const poser = ouvert => { loterieOuvertes[ouvert ? "add" : "delete"](cle); b.setAttribute("aria-expanded", String(ouvert)); enfants.forEach(tr => { tr.hidden = !ouvert; }); };
    const b = boutonEncy("", () => { poser(!loterieOuvertes.has(cle)); majTout(); }, "lot-lien");
    b.append(fleche, iconeOb(iconeItem(f.objets[0].icone)), texte);
    tb.append(ligne(f, f.lot, "lot-famille", b), ...enfants);
    poser(loterieOuvertes.has(cle));
    bascules.push({ cle, poser });
  });
  const toutOuvert = () => bascules.every(x => loterieOuvertes.has(x.cle));
  const tout = boutonEncy("", () => { const o = !toutOuvert(); bascules.forEach(x => x.poser(o)); majTout(); });
  function majTout() { tout.textContent = toutOuvert() ? "Tout replier" : "Tout déplier"; }
  majTout();
  table.append(th, ...corps);
  const haut = el("div", "lot-haut"), cadre = el("div", "ency-defile");
  haut.append(tuiles, tout); cadre.appendChild(table);
  bloc.append(haut, cadre, el("p", "note", "Chaque exemplaire ouvert donne un seul type d'objet. Chances calculées sur " + nbEncy(s.ouverts) + " ouvertures relevées en jeu, au " + new Date(r.maj + "T12:00").toLocaleDateString("fr-FR")
    + " : ce sont des estimations, pas des chiffres officiels. Moins un objet a été reçu, plus sa marge est large."));
  return bloc;
}
