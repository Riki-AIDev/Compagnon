/* ═══ Fenêtre des paramètres ═══
   Les cartes de la page « parametres » (groupe, données, almanax…) y sont déplacées à l'affichage puis rangées à la fermeture : leurs boutons et leurs
   identifiants restent donc ceux de toujours. La visite du premier lancement (38-visite.js) les emprunte de la même façon. */
const presentation = { ouverte: false, etape: 0, demarree: false, deplaces: [] };
const presentationActive = () => presentation.ouverte || visite.ouverte;
const SECTIONS_PARAM = [
  { id: "sync", titre: "Synchronisation", cartes: ["param-donnees"] },
  { id: "apparence", titre: "Apparence", cartes: ["param-apparence"] },
  { id: "groupe", titre: "Mon groupe", cartes: ["param-groupe"] },
  { id: "jeu", titre: "Sur le jeu", cartes: ["param-jeu"] },
  { id: "avance", titre: "Avancé", cartes: ["param-fenetre", "param-notifs", "param-editeur", "param-credits", "param-assistant"] }
];
const indexSection = id => Math.max(0, SECTIONS_PARAM.findIndex(s => s.id === id));

function rendreCartesParametres() {              // les cartes retournent dans la page cachée
  const page = document.getElementById("parametres");
  presentation.deplaces.forEach(c => page.appendChild(c));
  presentation.deplaces = [];
}
function ouvrirPresentation(etape) {
  presentation.etape = Math.max(0, Math.min(SECTIONS_PARAM.length - 1, etape || 0));
  presentation.ouverte = true;
  afficherPresentation();
}
function ouvrirParametres(idSection) { ouvrirPresentation(idSection ? indexSection(idSection) : 0); }
function fermerPresentation() {
  if (!presentation.ouverte) return;
  rendreCartesParametres();
  presentation.ouverte = false;
  const fond = document.getElementById("presentation"); if (fond) fond.remove();
}
document.addEventListener("keydown", ev => { if (ev.key === "Escape" && presentation.ouverte) fermerPresentation(); });
/* Blocs ajoutés après les cartes de chaque section */
function blocsSection(id) {
  if (id === "sync") { rafraichirVerification(); return [carteImages()]; }
  return id === "avance" ? [carteSauvegardes()] : [];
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
  rendreCartesParametres();                       // les cartes de l'étape précédente repartent dans la page
  const n = presentation.etape, section = SECTIONS_PARAM[n];
  const blocs = blocsSection(section.id);
  const carte = el("div", "pg-fenetre"), droite = el("div", "pg-droite");
  const menu = el("nav", "pg-menu"); menu.setAttribute("aria-label", "Sections des paramètres");
  menu.appendChild(el("div", "pg-menu-titre", "Paramètres"));
  SECTIONS_PARAM.forEach((s, i) => {
    const b = el("button", "pg-menu-item" + (i === n ? " actif" : ""));
    b.type = "button";
    b.append(el("span", "pg-libelle", s.titre));          // pas de numéro : ce sont des réglages indépendants, pas des étapes
    if (i === n) b.setAttribute("aria-current", "page");
    b.addEventListener("click", () => { presentation.etape = i; afficherPresentation(); });
    menu.appendChild(b);
  });
  carte.appendChild(menu);

  const zone = el("div", "pg-contenu");
  section.cartes.forEach(id => {
    const art = document.getElementById(id); if (art) { zone.appendChild(art); presentation.deplaces.push(art); }
  });

  blocs.forEach(x => zone.appendChild(x));

  const pied = el("div", "pg-pied");
  const revoir = el("button", "as-lien", "Revoir la visite guidée"), fermer = el("button", "bouton", "Fermer");
  revoir.type = fermer.type = "button";
  revoir.addEventListener("click", ouvrirVisite); fermer.addEventListener("click", fermerPresentation);
  pied.append(revoir, fermer);
  droite.append(zone, pied);
  carte.appendChild(droite);
  fond.replaceChildren(carte);
}
