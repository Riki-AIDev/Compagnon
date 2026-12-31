/* ═══ Événements : Nowel, Halouine, Pwâk et Vulkania ne sont conseillés que pendant leur ouverture ═══ */
let evDates = EVENEMENTS_DATES, evEnLigne = false, evParNom = null;
const evEtat = id => Evenements.etat(id, evDates, (etat.evenements || {})[id], Date.now());
const evFerme = id => !!id && !evEtat(id).ouvert;
const evNom = id => (EVENEMENTS[id] || {}).nom || "";
/* événement d'une sous-zone, d'un donjon, d'un succès, d'une quête, d'un monstre : son nom court, ou "" */
function evDeSz(sz) {
  if (!sz) return "";
  const z = szIndex().parId.get(Number(sz)), aire = z ? z.a : ency && ency.zones && ency.zones[sz] ? ency.zones[sz][2] : -1;
  return Object.keys(EVENEMENTS).find(e => EVENEMENTS[e].sz.includes(Number(sz)) || EVENEMENTS[e].aires.includes(aire)) || "";
}
const evDuDonjon = d => evDeSz(d.sz);
const evDuSucces = id => { const s = ency && ency.succes && ency.succes[id]; return s ? Object.keys(EVENEMENTS).find(e => EVENEMENTS[e].succes.includes(s.c)) || "" : ""; };
const evDeQuete = q => evDeSz(szDeQuete(q));
/* les monstres ne gardent que le nom de leurs zones : un nom partagé avec une zone ouverte toute l'année ne compte pas */
function evDuMonstre(m) {
  if (!evParNom || evParNom.ref !== referentielQuetes) {
    const par = new Map();
    (referentielQuetes.sousZones || []).forEach(z => { const e = evDeSz(z.id); par.set(z.n, par.has(z.n) && par.get(z.n) !== e ? "" : e); });
    evParNom = { ref: referentielQuetes, par };
  }
  const l = m.zones || [];
  if (l.length) { const e = l.map(z => evParNom.par.get(z) || ""); return e.every(x => x && x === e[0]) ? e[0] : ""; }
  const d = (m.donjons || []).map(x => { const y = referentiel && referentiel.donjons.find(z => z.id === x.id); return y ? evDuDonjon(y) : ""; });
  return d.length && d.every(x => x && x === d[0]) ? d[0] : "";
}
/* événement dont dépend tout l'objectif */
function evDeObjectif(o) {
  if (o.genre === "donjon") return evDuDonjon(o.d);
  if (o.genre === "monstre") { const c = etatMonstres().coches[o.s.id] || {}, l = o.s.monstres.filter(m => !c[m.id]).map(evDuMonstre); return evDuSucces(o.s.id) || (l.length && l.every(x => x && x === l[0]) ? l[0] : ""); }
  if (o.genre === "quete") { const l = (o.quetes || []).map(evDeQuete); return (!o.hors && evDuSucces(o.s.id)) || (l.length && l.every(x => x && x === l[0]) ? l[0] : ""); }
  return o.genre === "parler" ? evDuSucces(o.s.id) : "";
}
const evDate = t => new Date(t).toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" });
function evTexte(id) {
  const e = evEtat(id);
  if (e.par === "joueur") return e.ouvert ? "Ouvert, d'après toi" : "Fermé, d'après toi";
  const jour = new Date(e.ouvert ? e.fin : e.prochain).toLocaleDateString("fr-FR", { day: "numeric", month: "long" });
  if (e.par === "saison") return e.ouvert ? "C'est la saison, jusque vers le " + jour : "Fermé, revient vers le " + jour;
  return e.ouvert ? "Ouvert jusqu'au " + evDate(e.fin) + (e.jours <= 7 ? " (" + (e.jours <= 1 ? "dernier jour" : "encore " + e.jours + " jours") + ")" : "") + " · source : " + e.source : "Fermé, ouvre le " + evDate(e.prochain);
}
function recevoirEvenements(msg) {
  const l = Evenements.lire(msg.data);
  if (l) { evDates = l; evEnLigne = true; }
  afficherEvenements();
  if (l && typeof afficherConseiller === "function") afficherConseiller();
}
/* choix du joueur : vaut trente jours, puis les dates connues reprennent la main */
function evChoisir(id, valeur) {
  if (valeur) etat.evenements[id] = { ouvert: valeur === "ouvert", jusqu: new Date(Date.now() + 30 * 86400000).toISOString().slice(0, 10) }; else delete etat.evenements[id];
  sauver(); afficherEvenements(); afficherConseiller();
}
function afficherEvenements() {
  const z = document.getElementById("evenements-liste");
  if (!z) return;
  z.replaceChildren(...Object.keys(EVENEMENTS).map(id => {
    const l = el("div", "ev-ligne"), t = el("div", ""), s = el("select"), c = etat.evenements[id];
    t.append(el("strong", evEtat(id).ouvert ? "ev-ouvert" : "", evNom(id)), el("small", "note", evTexte(id)));
    [["", "Selon les dates"], ["ouvert", "C'est ouvert"], ["ferme", "C'est fermé"]].forEach(([v, n]) => s.append(new Option(n, v)));
    s.value = c && evEtat(id).par === "joueur" ? (c.ouvert ? "ouvert" : "ferme") : ""; s.setAttribute("aria-label", evNom(id));
    s.addEventListener("change", () => evChoisir(id, s.value));
    l.append(t, s); return l;
  }));
  const n = document.getElementById("evenements-note"); if (n) n.textContent = "Chaque événement revient à la même saison tous les ans. Quand on connaît ses dates exactes, elles remplacent la saison.";
}
document.getElementById("btn-news-dofus").addEventListener("click", () => envoyer("lien-site:news:"));
