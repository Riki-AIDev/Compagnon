/* ═══ Fenêtre des paramètres ═══
   Les cartes de la page « parametres » (groupe, données, almanax…) y sont déplacées à l'affichage puis rangées à la fermeture : leurs boutons et leurs
   identifiants restent donc ceux de toujours. La visite du premier lancement (38-visite.js) les emprunte de la même façon. */
const presentation = { ouverte: false, etape: 0, demarree: false, deplaces: [] };
const presentationActive = () => presentation.ouverte || visite.ouverte;
/* Une rubrique par sujet ; « mots » : ce que la recherche ne trouve pas dans le texte de ses cartes (blocs faits en JS, synonymes) */
const SECTIONS_PARAM = [
  { id: "groupe", titre: "Mon groupe", icone: "id-card", cartes: ["param-groupe"], mots: "personnage niveau classe serveur alignement capture" },
  { id: "apparence", titre: "Apparence", icone: "lightbulb", cartes: ["param-apparence"], mots: "couleur ambiance sombre clair police zoom spotify" },
  { id: "fenetre", titre: "Fenêtre", icone: "layer-group", cartes: ["param-fenetre"], mots: "plein écran résolution windows quitter réduire" },
  { id: "jeu", titre: "Sur le jeu", icone: "outils", cartes: ["param-jeu"], mots: "overlay raccourci clavier touche hdv élevage" },
  { id: "notifs", titre: "Notifications", icone: "almanax", cartes: ["param-notifs"], mots: "alerte rappel heure" },
  { id: "sync", titre: "Données et images", icone: "arrows-rotate", cartes: ["param-donnees", "param-evenements"], mots: "événements nowel halouine pwâk vulkania news dates synchronisation mise à jour téléchargement hors ligne icônes" },
  { id: "sauvegardes", titre: "Sauvegardes", icone: "shield", cartes: ["param-assistant"], mots: "exporter importer restaurer journal d'erreurs bug dossier data remise à zéro" },
  { id: "apropos", titre: "À propos", icone: "book", cartes: ["param-credits", "param-editeur"], mots: "version crédits remerciements visite guidée éditeur nouveautés" }
];
const indexSection = id => Math.max(0, SECTIONS_PARAM.findIndex(s => s.id === (id === "avance" ? "fenetre" : id)));

function rendreCartesParametres() {              // les cartes retournent dans la page cachée
  const page = document.getElementById("parametres");
  presentation.deplaces.forEach(c => page.appendChild(c));
  presentation.deplaces = [];
}
function ouvrirPresentation(etape) {
  presentation.etape = Math.max(0, Math.min(SECTIONS_PARAM.length - 1, etape || 0));
  presentation.ouverte = true;
  afficherPresentation(); carteJeuStatut();
}
function ouvrirParametres(idSection) { presentation.cherche = ""; ouvrirPresentation(idSection ? indexSection(idSection) : presentation.etape); }     // sans rubrique : la dernière vue
function fermerPresentation() {
  if (!presentation.ouverte) return;
  rendreCartesParametres();
  presentation.ouverte = false;
  const fond = document.getElementById("presentation"); if (fond) fond.remove();
}
document.addEventListener("keydown", ev => { if (ev.key !== "Escape" || !presentation.ouverte) return;
  if (presentation.cherche) { presentation.cherche = ""; afficherPresentation(); document.getElementById("pg-cherche").focus(); } else fermerPresentation();
});
/* Blocs faits en JS : avant ou après les cartes de la rubrique */
function blocsSection(id) {
  if (id === "sync") { rafraichirVerification(); return { apres: [carteImages()] }; }
  if (id === "sauvegardes") return { avant: [carteSauvegardes()] };
  if (id !== "apropos") return {};
  const c = el("article", "carte"), b = el("div", "pg-bloc"), g = el("div", "barre-groupe"), revoir = el("button", "bouton-petit", "Revoir la visite guidée");
  revoir.type = "button"; revoir.addEventListener("click", ouvrirVisite); g.append(revoir, sgBouton("general", "", "bouton-petit"));
  b.append(el("p", "", "Compagnon " + VERSION), g); c.append(el("h2", "", "À propos"), b);
  return { avant: [c] };
}

/* ── Recherche d'un réglage : titres, cases, libellés et boutons des cartes, plus les mots de la rubrique ── */
function chercherReglages(texte) {
  const mots = norm(texte).split(/\s+/).filter(Boolean), l = [];
  if (!mots.length) return l;
  const va = t => { const n = norm(t); return mots.every(m => n.includes(m)); };
  SECTIONS_PARAM.forEach((s, i) => {
    let vu = false;
    s.cartes.map(id => document.getElementById(id)).filter(Boolean).forEach(c => {
      const blocs = [...c.querySelectorAll(".pg-bloc")];
      blocs.forEach(b => {
        const t = b.querySelector("h3, .case, .bouton");
        if (t && va(b.textContent)) { l.push({ i, titre: t.textContent.trim(), sous: s.titre, bloc: b }); vu = true; }
      });
      if (!blocs.length && va(c.textContent)) { l.push({ i, titre: c.querySelector("h2") ? c.querySelector("h2").textContent.trim() : s.titre, sous: s.titre, bloc: c }); vu = true; }
    });
    if (!vu && va(s.titre + " " + s.mots)) l.push({ i, titre: s.titre, sous: "Rubrique", bloc: null });
  });
  return l;
}
function resultatsReglages() {
  const l = chercherReglages(presentation.cherche), z = el("div", "pg-resultats");
  z.append(el("h2", "", l.length ? l.length + " réglage" + (l.length > 1 ? "s" : "") + " trouvé" + (l.length > 1 ? "s" : "") : "Aucun réglage trouvé"));
  if (!l.length) z.append(el("p", "note", "Essaie un autre mot : thème, raccourci, sauvegarde, plein écran…"));
  l.forEach(r => {
    const b = el("button", "pg-resultat"); b.type = "button"; b.append(el("strong", "", r.titre), el("small", "", r.sous));
    b.addEventListener("click", () => {
      presentation.etape = r.i; presentation.cherche = ""; afficherPresentation();
      if (r.bloc) { r.bloc.scrollIntoView({ block: "center" }); r.bloc.classList.add("pg-vu"); setTimeout(() => r.bloc.classList.remove("pg-vu"), 1800); }
    });
    z.append(b);
  });
  return z;
}

function afficherPresentation() {
  let fond = document.getElementById("presentation");
  if (!fond) {
    fond = el("div", "presentation");
    fond.id = "presentation";
    fond.setAttribute("role", "dialog"); fond.setAttribute("aria-modal", "true"); fond.setAttribute("aria-label", "Paramètres");
    fond.addEventListener("mousedown", ev => { if (ev.target === fond) fermerPresentation(); });
    document.body.appendChild(fond);
  }
  const auMenu = !!(document.activeElement && document.activeElement.closest(".pg-menu-item"));
  const carte = el("div", "pg-fenetre"), droite = el("div", "pg-droite"), menu = el("nav", "pg-menu"), zone = el("div", "pg-contenu");
  menu.setAttribute("aria-label", "Rubriques des paramètres");
  const champ = document.createElement("input");
  champ.type = "search"; champ.id = "pg-cherche"; champ.placeholder = "Chercher un réglage"; champ.autocomplete = "off"; champ.setAttribute("aria-label", "Chercher un réglage"); champ.value = presentation.cherche || "";
  const boutons = SECTIONS_PARAM.map((s, i) => {
    const b = el("button", "pg-menu-item"); b.type = "button";
    b.append(icone(s.icone), el("span", "pg-libelle", s.titre));
    b.addEventListener("click", () => { presentation.etape = i; presentation.cherche = ""; afficherPresentation(); });
    return b;
  });
  menu.append(el("div", "pg-menu-titre", "Paramètres"), champ, ...boutons);
  const remplir = () => {                         // seul le contenu change pendant la frappe : le champ garde le curseur
    rendreCartesParametres();                     // les cartes de la rubrique précédente repartent dans la page
    const cherche = !!(presentation.cherche || "").trim(), n = presentation.etape, section = SECTIONS_PARAM[n];
    boutons.forEach((b, i) => { b.classList.toggle("actif", !cherche && i === n); if (!cherche && i === n) b.setAttribute("aria-current", "page"); else b.removeAttribute("aria-current"); });
    if (cherche) { zone.replaceChildren(resultatsReglages()); return; }
    const blocs = blocsSection(section.id), cartes = section.cartes.map(id => document.getElementById(id)).filter(Boolean);
    presentation.deplaces.push(...cartes);
    zone.replaceChildren(...(blocs.avant || []), ...cartes, ...(blocs.apres || []));
  };
  champ.addEventListener("input", () => { presentation.cherche = champ.value; remplir(); zone.scrollTop = 0; });
  champ.addEventListener("keydown", ev => { if (ev.key === "Enter") { const r = zone.querySelector(".pg-resultat"); if (r) r.click(); } });
  const pied = el("div", "pg-pied"), fermer = el("button", "bouton", "Fermer");
  fermer.type = "button"; fermer.addEventListener("click", fermerPresentation);
  pied.append(el("span", "note", "Chaque réglage est enregistré tout de suite."), fermer);
  droite.append(zone, pied); carte.append(menu, droite);
  remplir();
  fond.replaceChildren(carte);
  if (auMenu) boutons[presentation.etape].focus();
}
