/* Solution d'une quête mise en page : commune à la fenêtre « Solution » (pages/solution.js) et à la recherche sur le jeu (pages/recherche.js).
   Les données viennent de la fenêtre principale (60-solution-quete.js), les dialogues de dialogues.rs. */
import { el, chargerSources, boutonCoord, texteGras } from "./commun.js";

function vignetteObjet(o) {
  const v = el("span", "vignette-objet");
  v.title = o.nom || "";
  if (o.img) {
    const img = document.createElement("img");
    img.alt = o.nom || ""; img.loading = "lazy";
    chargerSources(img, o.src || o.img, () => { img.replaceWith(el("span", "secours", "🎁")); });
    v.appendChild(img);
  } else v.appendChild(el("span", "secours", "🎁"));
  if (o.qte && o.qte > 1) v.appendChild(el("span", "qte", String(o.qte)));
  return v;
}
/* Case d'une carte (0 à 559, 14 par rangée) placée sur son image, en % : l'image déborde de la grille à gauche et à droite */
const surImage = c => ({ x: ((c % 14 + (Math.floor(c / 14) % 2 ? 1 : 0.5)) * 86 + 244.5) / 17.36, y: (Math.floor(c / 14) + 1) * 21.5 / 8.815 });
const COTES = { n: "vers le nord", s: "vers le sud", e: "vers l'est", o: "vers l'ouest" };
/* Chemin jusqu'à une carte cachée : une phrase par passage, et la carte avec le passage entouré */
function blocChemin(l) {
  const d = el("details", "sol-chemin"), ol = el("ol", ""), n = l.length;
  d.append(el("summary", "", "🧭 Comment y aller : " + (n > 1 ? n + " passages" : "un passage") + " depuis [" + l[0].x + ", " + l[0].y + "]"));
  l.forEach((p, i) => {
    const li = el("li", ""), t = el("div", "sol-pas"), cadre = el("div", "carte-objectif"), img = document.createElement("img"), rond = el("span", "sol-rond"), ou = surImage(p.c);
    t.append(i ? "Puis en " : "En ", boutonCoord(p.x, p.y), p.g[0] === "p" ? ", clique sur l'entrée entourée" : ", sors " + (COTES[p.g[1]] || "par le passage entouré"));
    if (p.si) t.append(el("span", "sol-si", p.si.length ? "🔒 lié à la quête : " + p.si.join(" ou ") : "🔒 passage à condition"));
    img.alt = "Carte du passage"; img.loading = "lazy"; img.src = urlCarte(p.m);
    img.addEventListener("error", () => cadre.remove());
    rond.style.left = Math.min(98, Math.max(2, ou.x)) + "%"; rond.style.top = Math.min(97, Math.max(3, ou.y)) + "%";
    cadre.append(img, rond); li.append(t, cadre); ol.append(li);
  });
  d.append(ol);
  return d;
}
/* Objets à préparer : recette ou monstres quand l'objet est connu */
function blocPreparer(l, atelier) {
  const bloc = el("div", "solution-besoin"), ul = el("ul", "sol-prep");
  bloc.append(el("h4", "", "À préparer ou à trouver"));
  l.forEach(o => {
    const li = el("li", ""), t = el("div", "sol-prep-texte");
    t.append(el("strong", "", (o.qte > 1 ? o.qte + " × " : "") + o.nom));
    if (o.recette) t.append(el("small", "", "🔨 " + (o.fab ? "à fabriquer" : "se fabrique") + " : " + o.recette.map(r => r.qte + " " + r.nom).join(", ")));
    o.zones.forEach(z => t.append(el("small", "", "⚔️ " + z)));
    if (!o.recette && !o.zones.length) t.append(el("small", "", o.inconnu ? "Sans doute un objet de quête, obtenu en la faisant" : "Ni recette ni monstre connus : récolte, marchand ou autre quête"));
    li.append(vignetteObjet({ ...o, qte: 0 }), t);
    if (o.recette) {
      const b = el("button", "sol-atelier", "+ Atelier"); b.type = "button"; b.title = "Ajouter à la liste de craft de l'Atelier";
      b.addEventListener("click", () => { atelier(o.id); b.textContent = "Ajouté ✓"; b.disabled = true; });
      li.append(b);
    }
    ul.append(li);
  });
  bloc.append(ul);
  return bloc;
}
/* Dialogues : demandés à l'ouverture de la quête, gardés tant que l'appli tourne */
export const dialogues = new Map();
export function demanderDialogues(id, envoyer) { if (!dialogues.has(id)) { dialogues.set(id, null); envoyer("quete-dialogues:" + id); } }
function blocDialogue(d) {
  const z = el("div", "sol-dialogue");
  z.append(el("p", "sol-dit", (d.pnj ? "💬 " + d.pnj + " : " : "💬 ") + "« " + d.texte.trim() + " »"));
  if (d.suite.length) {
    const s = el("details", ""), ul = el("ul", "");
    s.append(el("summary", "", "Répliques et réponses proches"));
    d.suite.forEach(x => ul.append(el("li", x.p ? "sol-pnj" : "sol-reponse", x.p ? x.t : "→ " + x.t)));
    s.append(ul, el("p", "note", "Regroupées d'après leur ordre dans les textes du jeu : la bonne réponse n'est pas indiquée, et certaines peuvent venir d'une autre quête."));
    z.append(s);
  }
  return z;
}
const urlCarte = id => id ? "https://api.dofusdb.fr/img/maps/0.5/" + id + ".jpg" : "";

/* contenu d'une quête : point de départ, objets à préparer, étapes avec images des cartes.
   options : atelier(id) = ajout à la liste de craft ; replie = cartes à déplier (petite fenêtre de la recherche) */
export function corpsQuete(q, options) {
  const corps = el("div", "solution-corps");
  const etapes = q.etapes || [];
  if (!etapes.length) { corps.appendChild(el("p", "note", "Aucune solution détaillée n'est disponible pour cette quête.")); return corps; }
  // le PNJ qui donne la quête (DofusDB « startPosition ») ; à défaut, la carte du premier objectif
  let depart = q.depart || null;
  if (!depart) for (const e of etapes) { depart = (e.objectifs || []).find(o => o.x !== null && o.x !== undefined); if (depart) break; }
  if (depart) {
    const ligne = el("div", "point-depart");
    ligne.append(el("strong", "", "Point de départ : "), depart.pnj ? depart.pnj + (depart.carte ? ", " : " ") : "", depart.carte ? depart.carte + " " : "", boutonCoord(depart.x, depart.y));
    corps.appendChild(ligne);
  }
  if (depart && depart.chemin) corps.append(blocChemin(depart.chemin));
  if (q.preparer && q.preparer.length) corps.append(blocPreparer(q.preparer, options.atelier));
  const dits = dialogues.get(q.id), vus = new Set([depart && depart.chemin ? depart.carteId : 0]);
  etapes.forEach((e, i) => {
    const etape = el("div", "solution-etape");
    const titre = el("div", "etape-titre");
    titre.appendChild(el("strong", "", "Étape " + (i + 1) + (e.nom ? " - " + e.nom : "")));
    const r = e.recompenses;
    if (r && r.objets && r.objets.length) {
      const rec = el("span", "vignettes recompenses");
      r.objets.forEach(o => rec.appendChild(vignetteObjet(o)));
      titre.appendChild(rec);
    }
    etape.appendChild(titre);
    if (e.description) etape.appendChild(el("p", "note", e.description));
    if (dits && dits.etapes && dits.etapes[i]) etape.append(blocDialogue(dits.etapes[i]));
    const ul = document.createElement("ul");
    (e.objectifs || []).forEach(o => {
      const li = document.createElement("li");
      const ligne = el("div", "objectif-ligne");
      texteGras(ligne, o.texte);
      const aPosition = o.x !== null && o.x !== undefined;
      if (aPosition) ligne.append(" ", boutonCoord(o.x, o.y));
      if (o.vu) ligne.append(el("small", "sol-vu", " position tirée d'une autre quête"));
      if (!aPosition) ligne.append(el("small", "sol-vu", " lieu absent des données"));
      li.appendChild(ligne);
      const memeCarte = o.carteId && vus.has(o.carteId);
      if (o.chemin && !memeCarte) li.append(blocChemin(o.chemin));
      if (o.carteId) vus.add(o.carteId);
      if (o.carteId && !memeCarte) {
        const carte = el("div", "carte-objectif");
        const img = document.createElement("img");
        img.alt = o.carte || "Carte"; img.loading = "lazy";
        img.addEventListener("error", () => { carte.replaceChildren(el("p", "note", "Image de la carte indisponible.")); });
        img.src = urlCarte(o.carteId);
        carte.appendChild(img);
        if (aPosition) { const pastille = boutonCoord(o.x, o.y); pastille.classList.add("sur-image"); carte.appendChild(pastille); }
        if (o.carte) carte.appendChild(el("span", "nom-carte", o.carte));
        if (options.replie) { const d = el("details", "sol-chemin"); d.append(el("summary", "", "🗺️ Voir la carte"), carte); li.append(d); } else li.appendChild(carte);
      }
      ul.appendChild(li);
    });
    etape.appendChild(ul);
    corps.appendChild(etape);
  });
  return corps;
}
