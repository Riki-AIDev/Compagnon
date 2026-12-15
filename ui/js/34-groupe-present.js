/* ═══ Qui joue avec toi ? ═══
   Une validation vaut pour le personnage sélectionné et pour ceux qui étaient là. Deux réglages (etat.presents) :
   null = automatique (personnages de niveau égal ou supérieur), sinon la liste des personnages qui jouent ensemble.
   Juste après une validation, un rappel dit qui l'a reçue et permet de corriger, sans toucher à ce qui était déjà fait avant. */
const RAPPORT_DUREE = 9000;
let rapportGroupe = null;          // { source, ajouts: [nouveauté], poses: { idPerso: [nouveauté vraiment ajoutée] } }
let rapportMinuteur = null, panneauGroupe = null;

const nomsPersos = l => { const n = l.map(p => p.nom || "Sans nom"); return n.length < 3 ? n.join(" et ") : n.slice(0, 2).join(", ") + " et " + (n.length - 2) + " autre" + (n.length > 3 ? "s" : ""); };
function resumePresents() {
  const r = persoReference(), autres = etat.groupe.filter(p => r && p.id !== r.id);
  if (!etat.presents) return "Auto";
  const n = autres.filter(p => recoitValidation(r, p)).length;
  return !n ? "Seul" : n === autres.length ? "Tout le groupe" : "+ " + n + " perso" + (n > 1 ? "s" : "");
}
function majPresents() {
  const b = document.getElementById("btn-presents");
  if (!b) return;
  b.hidden = etat.groupe.length < 2;
  b.querySelector("strong").textContent = resumePresents();
}

/* ── Rappel après une validation (appelé par propagerProgression) ── */
function noterRapport(source, ajouts, poses) {
  if (etat.groupe.length < 2) return;
  const r = rapportGroupe && rapportGroupe.source === source ? rapportGroupe : { source, ajouts: [], poses: {} };
  r.ajouts.push(...ajouts);
  Object.keys(poses).forEach(id => { (r.poses[id] = r.poses[id] || []).push(...poses[id]); });
  rapportGroupe = r;
  if (!panneauGroupe) afficherRapport();
}
const rapportRecu = () => etat.groupe.filter(p => rapportGroupe && rapportGroupe.poses[p.id] && rapportGroupe.poses[p.id].length);
function texteRapport() {
  if (!rapportGroupe) return "";
  const l = rapportRecu();
  return l.length ? "Validé aussi pour " + nomsPersos(l) : "Validé pour " + ((etat.groupe.find(p => p.id === rapportGroupe.source) || {}).nom || "ce personnage") + " seulement";
}
function afficherRapport() {
  let z = document.getElementById("rapport-groupe");
  if (!z) { z = el("div", "rapport-groupe"); z.id = "rapport-groupe"; z.setAttribute("role", "status"); document.body.appendChild(z); }
  const corriger = el("button", "bouton-petit", "Qui était là ?"), fermer = el("button", "rapport-fermer", "×");
  corriger.type = fermer.type = "button"; fermer.setAttribute("aria-label", "Fermer");
  corriger.addEventListener("click", () => ouvrirPresents(true));
  fermer.addEventListener("click", fermerRapport);
  z.title = rapportRecu().map(p => p.nom).join(", ");
  z.replaceChildren(el("span", "", "✓ " + texteRapport()), corriger, fermer);
  clearTimeout(rapportMinuteur);
  rapportMinuteur = setTimeout(fermerRapport, RAPPORT_DUREE);
  z.onmouseenter = () => clearTimeout(rapportMinuteur);
  z.onmouseleave = () => { clearTimeout(rapportMinuteur); rapportMinuteur = setTimeout(fermerRapport, RAPPORT_DUREE); };
}
function fermerRapport() {
  clearTimeout(rapportMinuteur);
  rapportGroupe = null;
  const z = document.getElementById("rapport-groupe");
  if (z) z.remove();
  if (guideOuvert) afficherConseiller();                  // la petite fenêtre retire sa ligne
}
/* Applique la correction : ajoute à ceux qui étaient là, retire aux autres seulement ce que cette validation leur avait donné */
function corrigerRapport(presents) {
  const r = rapportGroupe;
  if (!r) return;
  const avant = JSON.stringify(etat.progression);
  etat.groupe.forEach(p => {
    if (p.id === r.source) return;
    const cible = progressionDe(p.id), recu = r.poses[p.id] || [];
    if (presents.includes(p.id)) r.poses[p.id] = recu.concat(r.ajouts.filter(n => appliquerNouveaute(cible, n)));
    else { recu.forEach(n => retirerNouveaute(cible, n)); r.poses[p.id] = []; }
  });
  // « Annuler » reste possible après une correction
  [guideAnnulation, routeAnnulation].forEach(a => { if (a && a.apres === avant) a.apres = JSON.stringify(etat.progression); });
  sauver(); rafraichirProgression();
}

/* ── Panneau : réglage permanent (bouton du bandeau) ou correction de la dernière validation ── */
function fermerPresents() { if (panneauGroupe) { panneauGroupe.remove(); panneauGroupe = null; } }
function ouvrirPresents(correction) {
  fermerPresents();
  if (correction && !rapportGroupe) return;
  clearTimeout(rapportMinuteur);
  const source = correction ? etat.groupe.find(p => p.id === rapportGroupe.source) : persoReference();
  if (!source) return;
  const autres = etat.groupe.filter(p => p.id !== source.id), coches = new Map();
  let auto = !correction && !etat.presents;
  const fond = el("div", "presentation"), boite = el("div", "presents");
  fond.setAttribute("role", "dialog"); fond.setAttribute("aria-modal", "true"); fond.setAttribute("aria-label", correction ? "Qui était là ?" : "Qui joue avec toi ?");
  boite.append(el("h2", "", correction ? "Qui était là ?" : "Qui joue avec " + (source.nom || "ce personnage") + " ?"),
    el("p", "note", correction ? "La validation est donnée aux personnages cochés. Ce qu'ils avaient déjà fait avant n'est jamais retiré." : "Ce que tu valides compte aussi pour les personnages choisis ici."));
  const liste = el("div", "presents-liste");
  const peindre = () => {
    liste.classList.toggle("inactive", auto);
    coches.forEach((c, id) => { if (auto) c.checked = niveauPerso(etat.groupe.find(p => p.id === id)) >= niveauPerso(source); });
  };
  if (!correction) {
    const choix = el("div", "presents-choix");
    [[true, "Automatique", "les personnages de niveau égal ou supérieur"], [false, "Je choisis", "les personnages cochés, quel que soit leur niveau"]].forEach(([v, nom, aide]) => {
      const l = el("label", "case"), r = document.createElement("input"), t = el("span");
      r.type = "radio"; r.name = "presents-mode"; r.checked = v === auto;
      r.addEventListener("change", () => { auto = v; peindre(); });
      t.append(el("strong", "", nom), " : " + aide); l.append(r, t); choix.appendChild(l);
    });
    boite.appendChild(choix);
  }
  autres.forEach(p => {
    const l = el("label", "presents-perso"), c = document.createElement("input"), m = el("span", "medaillon");
    remplirMedaillon(m, p.classe);
    c.type = "checkbox";
    c.checked = correction ? !!(rapportGroupe.poses[p.id] && rapportGroupe.poses[p.id].length) : recoitValidation(source, p);
    c.addEventListener("change", () => { if (auto) { auto = false; boite.querySelectorAll("[name=presents-mode]")[1].checked = true; peindre(); } });
    coches.set(p.id, c);
    const t = el("span", "presents-nom"); t.append(el("strong", "", p.nom || "Sans nom"), el("small", "", "niveau " + p.niveau));
    l.append(c, m, t); liste.appendChild(l);
  });
  peindre();
  const tout = el("div", "presents-tout");
  [["Tous", true], ["Aucun", false]].forEach(([t, v]) => { const b = el("button", "as-lien", t); b.type = "button"; b.addEventListener("click", () => { coches.forEach(c => { c.checked = v; c.dispatchEvent(new Event("change")); c.checked = v; }); }); tout.appendChild(b); });
  boite.append(tout, liste);
  let garder = null;
  if (correction) {
    const l = el("label", "case presents-garder"); garder = document.createElement("input"); garder.type = "checkbox";
    l.append(garder, el("span", "", "Garder ce groupe pour les prochaines validations")); boite.appendChild(l);
  }
  const pied = el("div", "pres-nav"), annuler = el("button", "bouton-petit", "Annuler"), ok = el("button", "bouton", correction ? "Corriger" : "Enregistrer");
  annuler.type = ok.type = "button";
  const fermer = () => { fermerPresents(); if (correction) fermerRapport(); };
  annuler.addEventListener("click", fermer);
  ok.addEventListener("click", () => {
    const l = autres.filter(p => coches.get(p.id).checked).map(p => p.id);
    if (correction) corrigerRapport(l);
    if (!correction || garder.checked) { etat.presents = !correction && auto ? null : [source.id, ...l]; sauver(); majPresents(); }
    fermer();
  });
  pied.append(annuler, ok); boite.appendChild(pied);
  fond.appendChild(boite);
  fond.addEventListener("mousedown", ev => { if (ev.target === fond) fermer(); });
  fond.addEventListener("keydown", ev => { if (ev.key === "Escape") { ev.stopPropagation(); fermer(); } });
  document.body.appendChild(fond);
  panneauGroupe = fond;
  ok.focus();
}
document.getElementById("btn-presents").addEventListener("click", () => ouvrirPresents(false));
