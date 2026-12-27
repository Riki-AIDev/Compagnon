/* ═══ Qui joue avec toi ? ═══
   Une validation vaut pour le personnage sélectionné et pour ceux qui étaient là. Deux réglages (etat.presents) :
   null = automatique (personnages de niveau égal ou supérieur), sinon la liste des personnages qui jouent ensemble.
   Pour corriger après coup : l'historique de l'Assistant (37-historique.js). */
let panneauGroupe = null;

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

/* ── Copier la progression d'un personnage vers un autre : ajoute seulement, ne retire rien ── */
function copierProgression(deId, versId) {
  const ajouts = nouveautesProgression({}, progressionDe(deId), [], []).filter(partageable);
  const poses = ajouts.filter(n => appliquerNouveaute(progressionDe(versId), n));
  if (poses.length && typeof noterHistorique === "function") { histoTitre = "Copie de la progression de " + nomPerso(deId); noterHistorique(deId, poses, { [versId]: poses }); }
  return poses.length;
}
function blocCopieProgression(source, fermer) {
  const bloc = el("details", "presents-copie"), corps = el("div", "presents-copie-corps");
  bloc.appendChild(el("summary", "", "Copier la progression d'un personnage"));
  const choix = () => { const s = document.createElement("select"); etat.groupe.forEach(p => s.appendChild(new Option((p.nom || "Sans nom") + " (niveau " + p.niveau + ")", p.id))); return s; };
  const de = choix(), vers = choix(), b = el("button", "bouton-petit", "Copier");
  de.value = source.id; const autre = etat.groupe.find(p => p.id !== source.id); if (autre) vers.value = autre.id;
  b.type = "button";
  b.addEventListener("click", () => {
    if (de.value === vers.value) return;
    if (!confirm("Ajouter à " + nomPerso(vers.value) + " tout ce que " + nomPerso(de.value) + " a validé (quêtes, donjons, succès) ? Rien ne lui sera retiré.")) return;
    propagerProgression();                                  // la validation en cours d'abord
    const n = copierProgression(de.value, vers.value);
    noterInstantaneProgression(); sauver(); rafraichirProgression();
    alert(n ? n + " validation" + (n > 1 ? "s" : "") + " ajoutée" + (n > 1 ? "s" : "") + " à " + nomPerso(vers.value) + ". Pour annuler : Assistant, Historique." : nomPerso(vers.value) + " avait déjà tout.");
    fermer();
  });
  corps.append(el("span", "", "De"), de, el("span", "", "vers"), vers, b);
  bloc.append(corps, el("p", "note", "Ajoute seulement ce qui manque, sans rien retirer. Les succès personnels (niveau, alignement, métiers) ne sont pas copiés."));
  return bloc;
}

/* ── Panneau (bouton du bandeau) ── */
function fermerPresents() { if (panneauGroupe) { panneauGroupe.remove(); panneauGroupe = null; } }
function ouvrirPresents() {
  fermerPresents();
  const source = persoReference();
  if (!source) return;
  const autres = etat.groupe.filter(p => p.id !== source.id), coches = new Map();
  let auto = !etat.presents;
  const fond = el("div", "presentation"), boite = el("div", "presents");
  fond.setAttribute("role", "dialog"); fond.setAttribute("aria-modal", "true"); fond.setAttribute("aria-label", "Qui joue avec toi ?");
  boite.append(el("h2", "", "Qui joue avec " + (source.nom || "ce personnage") + " ?"),
    el("p", "note", "Ce que tu valides compte aussi pour les personnages choisis ici. Pour les succès Duo et Trio, je te demande à chaque fois avec qui. Pour corriger une validation déjà faite : Assistant, Historique."));
  const liste = el("div", "presents-liste");
  const peindre = () => {
    liste.classList.toggle("inactive", auto);
    coches.forEach((c, id) => { if (auto) c.checked = niveauPerso(etat.groupe.find(p => p.id === id)) >= niveauPerso(source); });
  };
  {
    const choix = el("div", "presents-choix");
    [[true, "Automatique", "les quêtes pour tout le groupe, le reste pour les personnages de niveau égal ou supérieur"], [false, "Je choisis", "les personnages cochés, quel que soit leur niveau"]].forEach(([v, nom, aide]) => {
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
    c.checked = recoitValidation(source, p);
    c.addEventListener("change", () => { if (auto) { auto = false; boite.querySelectorAll("[name=presents-mode]")[1].checked = true; peindre(); } });
    coches.set(p.id, c);
    const t = el("span", "presents-nom"); t.append(el("strong", "", p.nom || "Sans nom"), el("small", "", "niveau " + p.niveau));
    l.append(c, m, t); liste.appendChild(l);
  });
  peindre();
  const tout = el("div", "presents-tout");
  [["Tous", true], ["Aucun", false]].forEach(([t, v]) => { const b = el("button", "as-lien", t); b.type = "button"; b.addEventListener("click", () => { coches.forEach(c => { c.checked = v; c.dispatchEvent(new Event("change")); c.checked = v; }); }); tout.appendChild(b); });
  boite.append(tout, liste);
  const pied = el("div", "pres-nav"), annuler = el("button", "bouton-petit", "Annuler"), ok = el("button", "bouton", "Enregistrer");
  annuler.type = ok.type = "button";
  const fermer = fermerPresents;
  annuler.addEventListener("click", fermer);
  ok.addEventListener("click", () => {
    const l = autres.filter(p => coches.get(p.id).checked).map(p => p.id);
    etat.presents = auto ? null : [source.id, ...l]; sauver(); majPresents();
    fermer();
  });
  boite.appendChild(blocCopieProgression(source, fermer));
  pied.append(annuler, ok); boite.appendChild(pied);
  fond.appendChild(boite);
  fond.addEventListener("mousedown", ev => { if (ev.target === fond) fermer(); });
  fond.addEventListener("keydown", ev => { if (ev.key === "Escape") { ev.stopPropagation(); fermer(); } });
  document.body.appendChild(fond);
  panneauGroupe = fond;
  ok.focus();
}
document.getElementById("btn-presents").addEventListener("click", () => ouvrirPresents());
