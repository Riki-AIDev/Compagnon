/* Succès de monstres : fiche avec liste de contrôle des monstres (Encyclopédie › Succès et Assistant) */
const etatMonstres = () => progActive().monstresSucces;   // succès de monstres du personnage sélectionné
/* Monstre uniquement en donjon : toutes ses zones sont des zones de donjon (champ « dungeonId » de DofusDB) */
function monstresSeulementEnDonjon(s) {
  const res = [];
  s.monstres.forEach(m => {
    if (!enDonjonSeulement(m)) return;
    const donjons = m.donjons.map(z => (referentiel && referentiel.donjons.find(d => d.id === z.id)) || z);   // le donjon du référentiel (niveau minimum) s'il existe, sinon le nom de la zone
    res.push({ m, donjons });
  });
  return res;
}
function enDonjonSeulement(m) { return !!(m.donjons && m.donjons.length && !m.zonesLibres); }
/* Petite icône « uniquement en donjon » : celle des succès Spécial */
const imageEnDonjon = () => urlChallenge(977);
function iconeEnDonjon() {
  const b = el("span", "icone-en-donjon"), i = document.createElement("img");
  b.title = "Uniquement en donjon"; i.alt = "Uniquement en donjon";
  chargerImage(i, imageEnDonjon(), () => { b.replaceChildren("en donjon"); b.classList.add("texte"); });      // icône indisponible
  b.append(i);
  return b;
}
function alerteDonjon(s) {
  const l = monstresSeulementEnDonjon(s);
  if (!l.length) return null;
  const a = el("div", "alerte-donjon");
  a.appendChild(el("strong", "", "⚠ Attention : donjon obligatoire"));
  l.forEach(({ m, donjons }) => a.appendChild(el("p", "", m.nom + " ne se trouve que dans " + donjons.map(d => d.nom + (d.niveauMin ? " (niveau " + d.niveauMin + " minimum)" : "")).join(", ") + ".")));
  return a;
}
/* tous les monstres cochés (enregistré) ; le succès n'est validé que si le personnage a aussi le niveau du succès (demande de l'utilisateur, 2026-12-19) */
function monstresTousCoches(s) { return !!etatMonstres().faits[s.id]; }
const niveauSuccesAtteint = s => !(niveauRequis(s) > 0) || niveauReference() >= niveauRequis(s);      // niveau exigé par le jeu (PL>N), sinon le niveau affiché
function successMonstresFait(s) { return monstresTousCoches(s) && niveauSuccesAtteint(s); }
/* « Sans froid ni loi » : ses « monstres » sont en fait d'autres succès de monstres (mêmes numéros) */
const monstresSontSucces = s => s.monstres.length > 0 && s.monstres.every(m => /\/achievements\//.test(m.img || ""));
let monstresLies = null;                                     // { src, parId, globaux }
function indexMonstresLies() {
  const src = referentielQuetes && referentielQuetes.monstres;
  if (monstresLies && monstresLies.src === src) return monstresLies;
  const parId = new Map();
  (src || []).forEach(c => c.succes.forEach(s => parId.set(s.id, s)));
  return monstresLies = { src, parId, globaux: [...parId.values()].filter(monstresSontSucces) };
}
function poserSuccesMonstre(s, m) {
  const e = m || etatMonstres(), c = e.coches[s.id] || (e.coches[s.id] = {});
  e.faits[s.id] = true;
  s.monstres.forEach(x => { c[x.id] = true; });
}
/* Accorde les succès globaux de monstres et ceux qu'ils demandent, d'où que vienne la case cochée ou décochée (avant = état précédent) */
function lierMonstres(avant, apres) {
  const x = indexMonstresLies(), a = avant.monstresSucces || { faits: {}, coches: {} }, e = apres.monstresSucces;
  x.globaux.forEach(g => {
    const ac = a.coches[g.id] || {}, c = e.coches[g.id] || {};
    let retire = false;
    g.monstres.forEach(m => {
      const s = x.parId.get(m.id);
      if (!s) return;
      if (c[m.id] && !e.faits[m.id]) {
        if (!ac[m.id]) poserSuccesMonstre(s, e);             // coché dans le global : le succès demandé est validé
        else if (a.faits[m.id]) { delete c[m.id]; retire = true; }
      } else if (!c[m.id] && e.faits[m.id]) {
        if (ac[m.id] && a.faits[m.id]) { delete e.faits[m.id]; delete e.coches[m.id]; retire = true; }
        else c[m.id] = true;
      }
    });
    if (Object.keys(c).length) e.coches[g.id] = c;
    if (g.monstres.every(m => c[m.id])) e.faits[g.id] = true; else if (retire) delete e.faits[g.id];
  });
}
function cochesSucces(s) { const c = etatMonstres().coches; return c[s.id] || (c[s.id] = {}); }
function rafraichirMonstres() { afficherEncyVisible(); afficherConseiller(); majAccueilMonstres(); }
function basculerMonstreSucces(s, mid) {
  const c = cochesSucces(s);
  if (c[mid]) delete c[mid]; else c[mid] = true;
  etatMonstres().faits[s.id] = s.monstres.length > 0 && s.monstres.every(m => c[m.id]) ? true : false;   // tous cochés = succès validé
  if (!etatMonstres().faits[s.id]) delete etatMonstres().faits[s.id];
  sauverMaintenant(); rafraichirMonstres();
}
function validerSuccesMonstre(s) {
  const e = etatMonstres();
  if (e.faits[s.id]) { delete e.faits[s.id]; delete e.coches[s.id]; }
  else { e.faits[s.id] = true; const c = cochesSucces(s); s.monstres.forEach(m => { c[m.id] = true; }); }
  sauverMaintenant(); rafraichirMonstres();
}
function construireFicheMonstreSucces(s) {
  const fait = monstresTousCoches(s), c = cochesSucces(s), attend = fait && !niveauSuccesAtteint(s);
  const entete = el("div", "reco-entete entete-monstre"), titre = el("div", "reco-titre");
  const mini = niveauReference();
  titre.append(el("h2", "", s.nom),
    el("span", "badge " + (niveauRequis(s) && mini && mini < niveauRequis(s) ? "" : "termine"), niveauRequis(s) ? "Niveau " + niveauRequis(s) + " minimum" : "Aucun niveau requis"),
    el("p", "note", s.description || ""));
  if (attend) titre.append(el("p", "note monstre-attente", "Tous les monstres sont cochés : le succès sera validé quand " + ((persoReference() || {}).nom || "ce personnage") + " atteindra le niveau " + niveauRequis(s) + "."));
  const bouton = el("button", fait ? "bouton-petit" : "bouton", attend ? "Décocher tous les monstres" : fait ? "Annuler la validation" : "Valider le succès");
  bouton.type = "button";
  bouton.addEventListener("click", () => validerSuccesMonstre(s));
  const boutons = el("div", "ency-actions"), faire = boutonFaire("monstre:" + s.id);
  if (faire) boutons.append(faire);
  boutons.append(bouton);
  entete.append(iconeSucces(s, "grande"), titre, boutons);
  const nb = s.monstres.filter(m => c[m.id]).length;
  const liste = el("ul", "liste-monstres-succes");
  s.monstres.forEach(m => {
    const li = el("li", "");
    const label = el("label", "case");
    const coche = document.createElement("input");
    coche.type = "checkbox"; coche.checked = !!c[m.id];
    coche.addEventListener("change", () => basculerMonstreSucces(s, m.id));
    const texte = el("span", "monstre-succes-texte");
    const enDonjon = enDonjonSeulement(m);
    const nom = el("strong", "", m.nom + (m.qte > 1 ? " ×" + m.qte : ""));
    if (enDonjon) nom.append(iconeEnDonjon());
    texte.append(nom, el("small", "", m.zones.length ? m.zones.join(" · ") : "Zone inconnue"));
    label.append(coche, iconeMonstre(m.img, "petite", !!c[m.id]), texte);
    li.appendChild(label);
    liste.appendChild(li);
  });
  const alerte = alerteDonjon(s);
  return [entete, ...(alerte ? [alerte] : []), el("p", "note", s.monstres.length ? nb + " monstre(s) sur " + s.monstres.length + " battus" : "Aucun monstre listé pour ce succès."), liste];
}

afficherQuetes();

document.querySelectorAll(".sommaire-param a").forEach(a => a.addEventListener("click", ev => {
  ev.preventDefault();
  const cible = document.getElementById(a.getAttribute("href").slice(1));
  if (cible) cible.scrollIntoView({ behavior: "smooth", block: "start" });
}));
