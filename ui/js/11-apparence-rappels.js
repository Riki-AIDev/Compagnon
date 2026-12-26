/* ═══ Apparence ═══ */
/* Thèmes : l'Ocre (ardoise et or) et les cinq autres Dofus primordiaux */
const THEMES = [
  ["ardoise", "Ocre", ["#14181f", "#d4a64a", "#4aa3a0"]],
  ["emeraude", "Émeraude", ["#0c1511", "#3dd68c", "#d4a64a"]],
  ["turquoise", "Turquoise", ["#0b1620", "#2cc3d8", "#e0b04a"]],
  ["pourpre", "Pourpre", ["#1a0e11", "#e5485a", "#4ac0b0"]],
  ["ivoire", "Ivoire", ["#ece8de", "#7b6c4f", "#4f8a86"]],
  ["ebene", "Ébène", ["#0a0a0c", "#c7ccd8", "#8ab4d6"]]
];
function appliquerTheme() {
  let id = etat && typeof etat.theme === "string" ? etat.theme : "ardoise";
  if (!THEMES.some(t => t[0] === id)) { id = "ardoise"; if (etat) etat.theme = id; }   // ancien thème supprimé : retour à l'Ocre
  document.body.dataset.theme = id;
  document.querySelectorAll("#choix-theme button").forEach(b => b.classList.toggle("actif", b.dataset.theme === id));
  envoyer("theme:" + id);                 // retenu par Rust : notifications, confirmation du groupe, fond de la fenêtre au lancement
  if (reglages.barre) envoyer("barre-theme:" + id);
}
(function construireChoixTheme() {
  const zone = document.getElementById("choix-theme");
  if (!zone) return;
  THEMES.forEach(([id, nom, couleurs]) => {
    const b = el("button", "theme-tuile");
    b.type = "button"; b.dataset.theme = id;
    const pastilles = el("span", "theme-pastilles");
    couleurs.forEach(c => { const p = el("span"); p.style.background = c; pastilles.appendChild(p); });
    b.append(pastilles, el("span", "theme-nom", nom));
    b.addEventListener("click", () => { etat.theme = id; appliquerTheme(); sauver(); });
    zone.appendChild(b);
  });
})();


/* ═══ Notifications et rappels ═══
   Un rappel s'affiche dans l'application et, via Rust, comme notification Windows (visible même quand la fenêtre est réduite). */
const JOURS_SEMAINE = ["Dimanche", "Lundi", "Mardi", "Mercredi", "Jeudi", "Vendredi", "Samedi"];
const JOURS_COURTS = ["Dim", "Lun", "Mar", "Mer", "Jeu", "Ven", "Sam"];
function notifier(titre, texte, forcer) {
  if (!forcer && !etat.notifications.actif) return false;
  const t = String(titre).replace(/\|/g, "/").slice(0, 60), y = String(texte).replace(/\|/g, "/").trim(), x = y.length > 600 ? y.slice(0, 599) + "…" : y;      // les sauts de ligne sont gardés
  envoyer("notif:" + t + "|" + x);          // Rust affiche la notification dans sa propre petite fenêtre, hors de l'application
  return true;
}
/* notification avec des boutons : n = { cle, titre, texte, duree (s), clic: action d'un clic ailleurs, boutons: [[action, texte]] }.
   L'action choisie revient par « notif-action » (01-base.js). Une seule notification à la fois par clé ; retirerNotif(cle) la ferme. */
function notifierBoutons(n, forcer) {
  if (!forcer && !etat.notifications.actif) return false;
  envoyer("notif-boutons:" + JSON.stringify(n)); return true;
}
const retirerNotif = cle => envoyer("notif-retirer:" + cle);
const cleJour = d => d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
function verifierRappels() {
  const n = etat.notifications;
  if (!n.actif) return;
  const maintenant = new Date(), aujourdhui = cleJour(maintenant);
  let modifie = false;
  // un rappel manqué (appli fermée à l'heure dite) n'est encore donné que dans les 3 heures qui suivent
  const echu = hhmm => { const [h, m] = heureMin(hhmm), t = new Date(maintenant); t.setHours(h, m, 0, 0); const d = maintenant - t; return d >= 0 && d < 3 * 3600000; };
  const une = (cle, titre, texte) => { if (n.envoyes[cle]) return; n.envoyes[cle] = maintenant.toISOString(); modifie = true; notifier(titre, texte); };
  objRappels(maintenant, aujourdhui, echu, une);          // rappels des objectifs (04-objectifs.js)
  const r = n.recapHebdo;
  if (r.actif && Number(r.jour) === maintenant.getDay() && echu(r.heure)) {
    const restants = objRecapHebdo();
    if (restants.length) une("recap|" + aujourdhui, "Objectifs hebdomadaires restants (" + restants.length + ")", restants.join("\n"));
  }
  // on oublie les rappels de plus de 10 jours
  Object.keys(n.envoyes).forEach(k => { if (maintenant - new Date(n.envoyes[k]) > 10 * 864e5) { delete n.envoyes[k]; modifie = true; } });
  if (modifie) sauver();
}
function afficherReglagesRappels() {
  const n = etat.notifications;
  const q = id => document.getElementById(id);
  q("notif-actif").checked = n.actif;
  q("recap-actif").checked = n.recapHebdo.actif;
  q("recap-jour").value = String(n.recapHebdo.jour);
  q("recap-heure").value = n.recapHebdo.heure;
}
(() => {
  const q = id => document.getElementById(id);
  const jour = q("recap-jour");
  [1, 2, 3, 4, 5, 6, 0].forEach(j => jour.appendChild(new Option(JOURS_SEMAINE[j], String(j))));
  q("notif-actif").addEventListener("change", e => { etat.notifications.actif = e.target.checked; sauver(); });
  q("recap-actif").addEventListener("change", e => { etat.notifications.recapHebdo.actif = e.target.checked; sauver(); });
  jour.addEventListener("change", e => { etat.notifications.recapHebdo.jour = Number(e.target.value); sauver(); });
  q("recap-heure").addEventListener("input", e => { if (e.target.value) { etat.notifications.recapHebdo.heure = e.target.value; sauver(); } });
  q("notif-test").addEventListener("click", () => {
    const etait = etat.notifications.actif; etat.notifications.actif = true;
    notifier("Compagnon", "Voici à quoi ressemblera un rappel.\nUn clic dessus le ferme.");
    etat.notifications.actif = etait;
  });
})();

/* ═══ Démarrage ═══ */
// Vérifie régulièrement les resets et le changement de jour de l'Almanax
setInterval(() => {
  appliquerResets();
  verifierRappels();
  if (dateAlmanax(0) !== dateJourAffichee) demanderAlmanax();
}, 30000);
window.addEventListener("focus", appliquerResets);

afficherGroupe();
afficherReglagesRappels();
objMaj();
afficherBibliotheque();
etatLiaison(pont ? "Chargement de ta progression…" : "Ouvre Compagnon depuis son raccourci : cette page seule ne peut rien enregistrer");
setTimeout(() => {
  if (!initRecu) etatLiaison(pont ? "Compagnon ne répond pas : relance-le si rien ne s'affiche" : "Ouvre Compagnon depuis son raccourci : cette page seule ne peut rien enregistrer");
}, 3000);
envoyer("charger");
