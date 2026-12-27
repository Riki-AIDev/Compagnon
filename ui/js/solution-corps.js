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
/* Case d'une carte (0 à 559, 14 par rangée) : sa place dans la fenêtre de jeu, en %, et en toutes lettres */
const surImage = c => ({ x: ((c % 14 + (Math.floor(c / 14) % 2 ? 1 : 0.5)) * 86 + 244.5) / 17.36, y: (Math.floor(c / 14) + 1) * 21.5 / 8.815 });
const ouSurCarte = p => { const v = p.y < 34 ? "en haut" : p.y > 66 ? "en bas" : "", h = p.x < 34 ? "à gauche" : p.x > 66 ? "à droite" : ""; return v || h ? [v, h].filter(Boolean).join(" ") : "au centre"; };
const COTES = { n: "vers le nord", s: "vers le sud", e: "vers l'est", o: "vers l'ouest" };
/* Chemin jusqu'à une carte cachée : une phrase par passage, et un petit schéma de la fenêtre de jeu où un rond marque le passage */
function blocChemin(l) {
  const d = el("details", "sol-chemin"), ol = el("ol", ""), n = l.length;
  d.append(el("summary", "", "🧭 Comment y aller : " + (n > 1 ? n + " passages" : "un passage") + " depuis [" + l[0].x + ", " + l[0].y + "]"));
  l.forEach((p, i) => {
    const li = el("li", ""), t = el("div", "sol-pas"), cadre = el("div", "sol-schema"), rond = el("span", "sol-rond"), ou = surImage(p.c);
    t.append(i ? "Puis en " : "En ", boutonCoord(p.x, p.y), p.g[0] === "p" ? ", clique sur l'entrée " + ouSurCarte(ou) : ", sors " + (COTES[p.g[1]] || "par le passage " + ouSurCarte(ou)));
    if (p.si) t.append(el("span", "sol-si", p.si.length ? "🔒 lié à la quête : " + p.si.join(" ou ") : "🔒 passage à condition"));
    cadre.title = "Emplacement du passage dans la fenêtre de jeu : " + ouSurCarte(ou);
    rond.style.left = Math.min(98, Math.max(2, ou.x)) + "%"; rond.style.top = Math.min(97, Math.max(3, ou.y)) + "%";
    cadre.append(rond); li.append(t, cadre); ol.append(li);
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
    if (o.ramasser) { const s = el("small", "", "🤲 À ramasser " + (o.ramasser.grotte ? "dans une grotte " : "") + "en "); s.append(boutonCoord(o.ramasser.x, o.ramasser.y)); t.append(s); }
    else if (!o.recette && !o.zones.length) t.append(el("small", "", o.inconnu ? "Sans doute un objet de quête, obtenu en la faisant" : "Ni recette ni monstre connus : récolte, marchand ou autre quête"));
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

/* Lieu que le jeu ne donne pas, retrouvé en recoupant ses données (donnees/lieux.mjs) : toujours avec sa raison */
const RAISONS = { quete: "Au même endroit avant et après dans cette quête", pnj: "Toujours vu là dans les autres quêtes", pnj1: "À vérifier, vu une fois à cet endroit", cite: "À vérifier, position habituelle du PNJ cité", guide: "DPLN", suppose: "À vérifier, d'après ce que dit la quête", bouge: "Ce PNJ change de place, il a été vu en", carte: "Lieu cité dans l'objectif", zone: "Zone citée dans l'objectif", monstre: "Où vit ce monstre", dialogue: "Zone citée dans le dialogue", voisin: "Sans doute au même endroit que le reste de l'étape" };
function blocDeduit(d) {
  const z = el("div", "sol-deduit" + (["pnj1", "cite", "bouge", "suppose"].includes(d.par) ? " doute" : ""), (["pnj1", "cite", "bouge", "suppose"].includes(d.par) ? "❔ " : "🔎 ") + (RAISONS[d.par] || "Lieu déduit") + " : ");
  d.l.forEach((p, i) => { if (i) z.append(d.par === "bouge" ? ", " : " ou "); z.append(p.carte || ""); if (Number.isFinite(p.x)) z.append(" ", boutonCoord(p.x, p.y)); });
  return z;
}
/* objet à lui apporter, et où le ramasser */
function blocRamasser(r) { const z = el("div", "sol-deduit", "🤲 Apporte-lui : " + r.nom + ", à ramasser " + (r.grotte ? "dans une grotte " : "") + "en "); z.append(boutonCoord(r.x, r.y)); return z; }
function blocParoles(p) {
  const d = el("details", "sol-livre"), ul = el("ul", "sol-paroles"), rep = p.suite.filter(x => !x.p);
  p.suite.filter(x => x.p).forEach(x => ul.append(el("li", "sol-pnj", x.t)));
  if (rep.length) { ul.append(el("li", "sol-paroles-titre", "Tes réponses")); rep.forEach(x => ul.append(el("li", "sol-reponse", "→ " + x.t))); }
  d.append(el("summary", "", "💬 Ce que dit " + p.pnj + ", et tes réponses"), ul, el("p", "note", "Rangé comme dans les données du jeu : l'ordre réel de la conversation peut être différent."));
  return d;
}
function blocLivre(l) { const d = el("details", "sol-livre"); d.append(el("summary", "", "📖 " + l.titre), el("p", "", l.texte)); return d; }
function rang(icone, titre, contenu) { const r = el("div", "sol-rang"), c = el("div", "sol-rang-corps"); c.append(...contenu); r.append(el("span", "sol-rang-titre", icone + " " + titre), c); return r; }
/* l'essentiel avant de partir : départ, combats, donjons, trajet, objets */
function blocResume(q, depart, options) {
  const b = el("section", "sol-resume"), r = q.resume || { combats: [], donjons: [], arrets: [] };
  if (depart) {
    const ligne = el("span", "");
    ligne.append(depart.pnj ? depart.pnj + (depart.carte ? ", " : " ") : "", depart.carte ? depart.carte + " " : "", boutonCoord(depart.x, depart.y));
    b.append(rang("📍", "Départ", [ligne]));
    if (depart.chemin) b.append(blocChemin(depart.chemin));
  }
  if (r.combats.length) b.append(rang("⚔️", "Combats", r.combats.map(c => el("span", "sol-puce", (c.qte > 1 ? c.qte + " × " : "") + c.nom))));
  if (r.donjons.length) b.append(rang("🏰", "Donjon" + (r.donjons.length > 1 ? "s" : ""), r.donjons.map(d => el("span", "sol-puce", d.nom + (d.niveau ? " · niv. " + d.niveau : "")))));
  if (r.arrets.length > 1) {
    const l = r.arrets.slice(0, 14).map(a => { const s = el("span", "sol-arret" + (a.deduit ? " deduit" : "")); s.title = (a.objet ? "Ramasser : " + a.objet + ". " : "") + (a.carte || "") + (a.deduit ? " (lieu déduit)" : ""); s.append(el("b", "", String(a.n)), boutonCoord(a.x, a.y)); return s; });
    if (r.arrets.length > 14) l.push(el("small", "sol-vu", "et " + (r.arrets.length - 14) + " autres"));
    b.append(rang("🧭", "Trajet", l));
  }
  if (r.arrets.length && options.carte) { const c = el("button", "sol-atelier sol-trajet", "🗺️ Voir le trajet sur la carte"); c.type = "button"; c.addEventListener("click", () => options.carte(0)); b.append(c); }
  if (q.preparer && q.preparer.length) b.append(blocPreparer(q.preparer, options.atelier));
  return b;
}
/* coches, étapes finies et jauge, sans redessiner : ce qui est déplié le reste */
export function marquerPas(corps, pas, fait) {
  const l = [...corps.querySelectorAll(".sol-obj")], n = fait ? l.length : Math.min(pas, l.length);
  l.forEach((x, k) => { x.classList.toggle("fait", k < n); x.classList.toggle("actuel", k === n); x.querySelector("input").checked = k < n; });
  corps.querySelectorAll(".solution-etape").forEach(e => { const o = [...e.querySelectorAll(".sol-obj")]; e.classList.toggle("finie", o.length > 0 && o.every(x => x.classList.contains("fait"))); });
  const j = corps.querySelector(".sol-jauge"); if (j) { j.querySelector("i").style.width = (l.length ? n / l.length * 100 : 0) + "%"; j.querySelector("small").textContent = n + " sur " + l.length; }
}
/* contenu d'une quête : résumé, puis étapes dont les objectifs se cochent un par un.
   options : atelier(id) = ajout à la liste de craft ; cocher(n) = n objectifs faits ; carte(n) = arrêt n sur la carte du monde (0 : tout le trajet) */
export function corpsQuete(q, options) {
  const corps = el("div", "solution-corps");
  const etapes = q.etapes || [];
  if (!etapes.length) { corps.appendChild(el("p", "note", "Aucune solution détaillée n'est disponible pour cette quête.")); return corps; }
  // le PNJ qui donne la quête (point de départ donné par le jeu) ; à défaut, la carte du premier objectif
  let depart = q.depart || null;
  if (!depart) for (const e of etapes) { depart = (e.objectifs || []).find(o => o.x !== null && o.x !== undefined); if (depart) break; }
  corps.append(blocResume(q, depart, options));
  const jauge = el("div", "sol-jauge"), barre = el("span", ""); barre.append(el("i", "")); jauge.append(el("strong", "", "Objectifs"), barre, el("small", "")); corps.append(jauge);
  const dits = dialogues.get(q.id) || {}, vus = new Set([depart && depart.chemin ? depart.carteId : 0]);
  let k = 0;
  etapes.forEach((e, i) => {
    const etape = el("div", "solution-etape");
    const titre = el("div", "etape-titre");
    titre.appendChild(el("strong", "", etapes.length > 1 ? "Étape " + (i + 1) + (e.nom ? " - " + e.nom : "") : e.nom || "À faire"));
    const r = e.recompenses;
    if (r && r.objets && r.objets.length) {
      const rec = el("span", "vignettes recompenses");
      r.objets.forEach(o => rec.appendChild(vignetteObjet(o)));
      titre.appendChild(rec);
    }
    etape.appendChild(titre);
    if (e.description) etape.appendChild(el("p", "note", e.description));
    if (dits.etapes && dits.etapes[i]) etape.append(blocDialogue(dits.etapes[i]));
    const ul = el("ul", "sol-objectifs");
    (e.objectifs || []).forEach((o, j) => {
      const li = el("li", "sol-obj"), n = k++, ligne = el("div", "objectif-ligne"), coche = document.createElement("input"), corpsObj = el("div", "sol-obj-corps");
      coche.type = "checkbox"; coche.setAttribute("aria-label", "Objectif " + (n + 1) + " fait");
      coche.title = "Coche aussi les objectifs d'avant";
      coche.addEventListener("change", () => options.cocher(coche.checked ? n + 1 : n));
      const texte = el("span", "sol-obj-texte"); texteGras(texte, o.texte); ligne.append(texte);
      const aPosition = o.x !== null && o.x !== undefined;
      if (o.carte && !String(o.texte || "").includes(o.carte)) ligne.append(el("small", "sol-lieu", " " + o.carte));
      if (aPosition) ligne.append(" ", boutonCoord(o.x, o.y));
      if (o.arret && options.carte) { const b = el("button", "sol-voir", "🗺️ " + o.arret); b.type = "button"; b.title = "Voir l'arrêt " + o.arret + " du trajet sur la carte du monde"; b.addEventListener("click", () => options.carte(o.arret)); ligne.append(" ", b); }
      corpsObj.append(ligne);
      if (!aPosition) corpsObj.append(o.deduit ? blocDeduit(o.deduit) : el("small", "sol-vu", "Lieu absent des données du jeu"));
      const cle = i + "." + j, dit = dits.objectifs && dits.objectifs[cle], livre = dits.livres && dits.livres[cle];
      if (o.ramasser) corpsObj.append(blocRamasser(o.ramasser));
      const parole = dits.paroles && dits.paroles[cle];
      if (dit) corpsObj.append(el("p", "sol-dit sol-precis", "💬 « " + dit + " »"));
      if (parole) corpsObj.append(blocParoles(parole));
      if (livre) corpsObj.append(blocLivre(livre));
      if (o.chemin && !(o.carteId && vus.has(o.carteId))) corpsObj.append(blocChemin(o.chemin));
      if (o.carteId) vus.add(o.carteId);
      li.append(coche, corpsObj); ul.appendChild(li);
    });
    etape.appendChild(ul);
    corps.appendChild(etape);
  });
  marquerPas(corps, q.pas || 0, !!q.fait);
  return corps;
}
