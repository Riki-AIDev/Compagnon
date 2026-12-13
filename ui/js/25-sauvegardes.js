/* ═══ Solidité : vérification des imports, sauvegardes, journal d'erreurs ═══
   - noterEnvoi / noterImport suivent chaque import (ce qui est arrivé, ce qui a échoué, quand) dans etat.rapportImport ;
   - la carte « Vérification des données » (Paramètres › Synchronisation) l'affiche ;
   - la carte « Sauvegardes et diagnostic » (Paramètres › Avancé) pilote les sauvegardes de data\sauvegardes,
     l'export / l'import d'un fichier de sauvegarde et le journal d'erreurs (data\journal-erreurs.log).
   Rien ici ne touche au jeu : ce sont uniquement des fichiers de Compagnon. */

/* ── Rapport d'import ── */
const GROUPES_VERIF = [
  { titre: "Donjons et succès de donjons", genres: ["donjons", "succes", "defis", "monstres"], debut: "donjons" },
  { titre: "Quêtes et succès de quêtes", genres: ["repetables", "categories", "qsucces", "quetes"], debut: "repetables" },
  { titre: "Noms des monstres, PNJ et objets", genres: ["qmonstres", "qpnj", "qobjets"] },
  { titre: "Avis de recherche", genres: ["avismap", "avisbounty", "avisslug", "avisnom", "avisfrag", "avisdrop", "avismon", "avisss"] },
  { titre: "Succès de monstres", genres: ["msucces", "mzones"] },
  { titre: "Recettes, panoplies et bestiaire", genres: ["crtout", "cpanotout", "cbesti"] }
];
const GENRES_QUETES = GROUPES_VERIF.slice(1, 5).flatMap(g => g.genres);
let genreImportCourant = "";

function rapportImport() {
  if (!etat.rapportImport || typeof etat.rapportImport !== "object") etat.rapportImport = {};
  return etat.rapportImport;
}
function importDesNomsOutils() { return (typeof outilsImport !== "undefined" && !!outilsImport) || (typeof metiersImport !== "undefined" && !!metiersImport); }   // téléchargements annexes (noms des outils, recettes) : hors rapport

/* appelée par envoyer() : on repère les demandes d'import */
function noterEnvoi(texte) {
  if (typeof texte !== "string" || !texte.startsWith("importer:") || importDesNomsOutils()) return;
  const m = texte.match(/^importer:([a-z]+)/);
  if (!m) return;
  const genre = m[1], r = rapportImport();
  genreImportCourant = genre;
  if (genre === "donjons") GROUPES_VERIF[0].genres.forEach(g => delete r[g]);          // nouvelle synchronisation : on repart d'un rapport vierge
  if (genre === "repetables") GENRES_QUETES.forEach(g => delete r[g]);
  if (!r[genre]) r[genre] = { n: 0 };
  r[genre].etat = "cours";
  r[genre].date = new Date().toISOString();
}
/* appelée à la réception d'une page (import), de la fin (import-fin) ou d'un échec (import-erreur) */
function noterImport(msg) {
  try {
    if (importDesNomsOutils()) { if (msg.type === "import-erreur") journaliser("Téléchargement des noms (outils) en échec : " + msg.message); return; }
    const r = rapportImport(), maintenant = new Date().toISOString();
    if (msg.type === "import") {
      const e = r[msg.genre] || (r[msg.genre] = { n: 0 });
      e.n += ((msg.page && msg.page.data) || []).length; e.etat = "cours"; e.date = maintenant;
    } else if (msg.type === "import-fin") {
      if (!msg.genre) return;
      const e = r[msg.genre] || (r[msg.genre] = { n: 0 });
      e.etat = "ok"; e.date = maintenant; delete e.erreur;
      sauver();
    } else if (msg.type === "import-erreur") {
      const g = genreImportCourant || "inconnu";
      const e = r[g] || (r[g] = { n: 0 });
      e.etat = "echec"; e.date = maintenant; e.erreur = String(msg.message || "").slice(0, 200);
      journaliser("Import « " + g + " » en échec : " + msg.message);
      sauver();
    }
    rafraichirVerification();
  } catch (_) { /* le suivi ne doit jamais gêner l'import */ }
}

function resumeGroupeVerif(g) {
  const r = rapportImport();
  const lignes = g.genres.map(k => ({ k, e: r[k] })).filter(x => x.e);
  if (!lignes.length) return { etat: "vide", texte: "Pas encore importé" };
  const echecs = lignes.filter(x => x.e.etat === "echec");
  const n = lignes.reduce((s, x) => s + (x.e.n || 0), 0);
  const date = lignes.map(x => x.e.date).filter(Boolean).sort().pop();
  const quand = date ? new Date(date).toLocaleDateString("fr-FR") + " " + new Date(date).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" }) : "";
  if (echecs.length) return { etat: "ko", texte: "Échec (" + echecs.map(x => x.k).join(", ") + ") : " + echecs[0].e.erreur, echecs };
  if (lignes.some(x => x.e.etat === "cours")) return { etat: "cours", texte: "En cours… " + n + " éléments reçus" };
  return { etat: "ok", texte: n + " éléments reçus · " + quand };
}
/* Carte « Données du jeu » des paramètres : trois lignes lisibles et un seul bouton */
const LIGNES_DONNEES = [
  { titre: "Donjons et succès", groupes: [0] },
  { titre: "Quêtes, avis de recherche et succès de monstres", groupes: [1, 2, 3, 4] },
  { titre: "Recettes, panoplies et bestiaire (Atelier)", groupes: [5] }
];
const dateCourte = iso => iso ? new Date(iso).toLocaleDateString("fr-FR") : "";
function resumeLigneDonnees(l) {
  const rs = l.groupes.map(i => resumeGroupeVerif(GROUPES_VERIF[i]));
  if (rs.some(r => r.etat === "ko")) return { etat: "ko", texte: "échec, données précédentes conservées" };
  if (rs.some(r => r.etat === "cours")) return { etat: "cours", texte: "Mise à jour en cours…" };
  const i0 = LIGNES_DONNEES.indexOf(l);
  const presente = i0 === 0 ? referentiel : i0 === 1 ? referentielQuetes : (typeof bibliothequeRecettes !== "undefined" && bibliothequeRecettes.syncVersion ? bibliothequeRecettes : null);
  if (rs.some(r => r.etat === "vide")) {                  // pas de rapport (données d'une ancienne version) : on se fie aux données présentes
    if (!presente) return { etat: "", texte: "Pas encore téléchargé" };
    const d = presente.date || presente.syncDate;
    return { etat: "ok", texte: "À jour" + (d ? " · " + dateCourte(d) : "") };
  }
  const dates = l.groupes.flatMap(i => GROUPES_VERIF[i].genres.map(g => (rapportImport()[g] || {}).date)).filter(Boolean).sort();
  return { etat: "ok", texte: "À jour" + (dates.length ? " · " + dateCourte(dates[dates.length - 1]) : "") };
}
function detailLigneDonnees(i) {
  if (i === 0) return referentiel ? referentiel.donjons.length + " donjons" : "";
  if (i === 1) { if (!referentielQuetes) return ""; const b = bilanQuetes(); return b.nbQuetes + " quêtes"; }
  const b = typeof bibliothequeRecettes !== "undefined" ? bibliothequeRecettes : null;
  return b && b.syncVersion ? Object.keys(b.recettes).length + " recettes" : "";
}
function carteVerification() {                    // (nom conservé : appelée par les mêmes endroits qu'avant)
  const c = document.getElementById("donnees-contenu");
  if (c) remplirVerification(c);
  return el("span", "");
}
function rafraichirVerification() {
  const c = document.getElementById("donnees-contenu");
  if (c) remplirVerification(c);
}
function remplirVerification(c) {
  const liste = el("ul", "verif-liste");
  let ko = false;
  LIGNES_DONNEES.forEach((l, i) => {
    const r = resumeLigneDonnees(l);
    if (r.etat === "ko") ko = true;
    const li = el("li", "verif-ligne");
    const d = detailLigneDonnees(i);
    li.append(el("span", "verif-pastille " + r.etat), el("span", "verif-nom", l.titre), el("span", "verif-detail", (d ? d + " · " : "") + r.texte));
    liste.appendChild(li);
  });
  const occupe = typeof metiersOccupe === "function" && (metiersOccupe() || importQuetesEnCours);
  const b = el("button", "bouton", "Tout mettre à jour maintenant"); b.type = "button"; b.disabled = occupe;
  b.addEventListener("click", () => { fermerPresentation(); quetesApresDonjons = true; recettesApres = true; lancerImportDonjons(); });
  const sorties = [liste];
  if (ko) sorties.push(el("p", "pres-etat ko", "Une mise à jour n'a pas abouti. Réessaie avec le bouton ci-dessous ; si cela se répète, le détail est dans le journal d'erreurs (section Avancé)."));
  else if (referentielQuetes && referentielQuetes.date) {
    const jours = Math.floor((Date.now() - new Date(referentielQuetes.date).getTime()) / 86400000);
    if (jours > 45) sorties.push(el("p", "pres-etat", "Les quêtes ont été importées il y a " + jours + " jours : une mise à jour permet de récupérer les nouveautés du jeu."));
  }
  sorties.push(el("div", "barre-groupe", "")); sorties[sorties.length - 1].appendChild(b);
  c.replaceChildren(...sorties);
}

/* ── Sauvegardes et journal ── */
let listeSauvegardes = [], tailleJournal = 0, restaurationEnAttente = null;
function statutSauvegarde(texte, ko) {
  const s = document.getElementById("sauvegarde-statut");
  if (!s) return;
  s.textContent = texte || ""; s.className = "pres-etat" + (ko ? " ko" : texte ? " ok" : ""); s.hidden = !texte;
}
function libelleSauvegarde(s) {
  const j = s.nom.match(/^journal-(\d{4})-(\d{2})-(\d{2})\.json$/);
  if (j) return "Copie automatique du " + j[3] + "/" + j[2] + "/" + j[1];
  if (/^avant-restauration-/.test(s.nom)) return "Copie de sécurité avant une restauration (" + s.date + ")";
  return s.nom;
}
function afficherSauvegardes() {
  const ul = document.getElementById("liste-sauvegardes");
  if (!ul) return;
  const triees = listeSauvegardes.slice().sort((a, b) => (b.date || "").localeCompare(a.date || ""));
  ul.replaceChildren(...(triees.length ? triees.map(s => {
    const li = el("li", "verif-ligne");
    const b = el("button", "bouton-petit", "Restaurer"); b.type = "button";
    b.addEventListener("click", () => { statutSauvegarde("Lecture de la sauvegarde…"); envoyer("sauvegarde-restaurer:" + s.nom); });
    li.append(el("span", "verif-nom", libelleSauvegarde(s)), el("span", "verif-detail", Math.max(1, Math.round(s.octets / 1024)) + " Ko"), b);
    return li;
  }) : [el("li", "vide", "Aucune copie automatique pour l'instant : la première est faite au prochain lancement de Compagnon.")]));
  const j = document.getElementById("journal-taille");
  if (j) j.textContent = tailleJournal > 0 ? "Journal d'erreurs : " + Math.max(1, Math.round(tailleJournal / 1024)) + " Ko." : "Journal d'erreurs : vide (aucun problème noté).";
}
function carteSauvegardes() {
  const c = el("div", "verif-carte");
  c.id = "carte-sauvegardes";
  const bouton = (t, f) => { const b = el("button", "bouton-petit", t); b.type = "button"; b.addEventListener("click", f); return b; };
  const barre1 = el("div", "barre-groupe");
  barre1.append(
    bouton("Exporter mes données…", () => { sauverMaintenant(); statutSauvegarde(""); envoyer("export-donnees"); }),
    bouton("Importer une sauvegarde…", () => { statutSauvegarde(""); envoyer("import-donnees"); }),
    bouton("Ouvrir le dossier data", () => envoyer("ouvrir-data"))
  );
  const barre2 = el("div", "barre-groupe");
  barre2.append(
    bouton("Voir le journal d'erreurs", () => envoyer("ouvrir-journal")),
    bouton("Copier le journal", () => envoyer("copier-journal"))
  );
  const confirm = el("div", "effacer-confirm"); confirm.id = "restauration-confirm"; confirm.hidden = true;
  const statut = el("p", "pres-etat"); statut.id = "sauvegarde-statut"; statut.hidden = true;
  const liste = el("ul", "verif-liste"); liste.id = "liste-sauvegardes";
  const taille = el("p", "note"); taille.id = "journal-taille";
  c.append(
    el("h3", "sous-titre", "Sauvegardes et diagnostic"),
    el("p", "note", "Compagnon garde une copie de ta progression au premier lancement de chaque jour (14 jours conservés) dans le dossier data\\sauvegardes. Tu peux aussi exporter ta progression dans un fichier, par exemple avant de changer d'ordinateur. Avant toute restauration, l'état actuel est lui-même mis de côté."),
    barre1, confirm, statut, liste,
    el("p", "note", "Le journal d'erreurs liste les problèmes rencontrés par Compagnon (dossier data). En cas de bug, ouvre-le ou copie-le pour le transmettre."),
    barre2, taille
  );
  envoyer("sauvegardes-liste");
  afficherSauvegardes();
  return c;
}
function recevoirListeSauvegardes(msg) {
  listeSauvegardes = Array.isArray(msg.liste) ? msg.liste : [];
  tailleJournal = Number(msg.journal) || 0;
  afficherSauvegardes();
}
function etatValide(o) { return !!o && typeof o === "object" && !Array.isArray(o) && Array.isArray(o.groupe) && Array.isArray(o.objectifs); }
function recevoirRestauration(msg) {
  if (msg.annule) { statutSauvegarde(""); return; }
  let obj = null;
  try { obj = JSON.parse(msg.contenu); } catch (_) { /* testé juste après */ }
  if (!etatValide(obj)) { statutSauvegarde("Ce fichier n'est pas une sauvegarde de Compagnon exploitable : rien n'a été modifié.", true); return; }
  restaurationEnAttente = obj;
  statutSauvegarde("");
  const zone = document.getElementById("restauration-confirm");
  if (!zone) { appliquerRestauration(); return; }
  const noms = obj.groupe.map(p => p.nom).filter(Boolean).slice(0, 8).join(", ");
  const quetes = Object.keys(obj.quetes || {}).length;
  zone.replaceChildren(
    el("p", "", "Remplacer ta progression actuelle par « " + (msg.nom || "cette sauvegarde") + " » ? Elle contient " + obj.groupe.length + " personnage(s)" + (noms ? " (" + noms + ")" : "") + ", " + obj.objectifs.length + " objectif(s) et " + quetes + " quête(s) suivie(s). Ta progression actuelle sera mise de côté dans data\\sauvegardes avant le remplacement."),
    (() => {
      const barre = el("div", "barre-groupe");
      const oui = el("button", "bouton", "Oui, restaurer"); oui.type = "button"; oui.addEventListener("click", appliquerRestauration);
      const non = el("button", "bouton-petit", "Annuler"); non.type = "button"; non.addEventListener("click", () => { restaurationEnAttente = null; zone.hidden = true; });
      barre.append(oui, non); return barre;
    })()
  );
  zone.hidden = false;
}
function appliquerRestauration() {
  const obj = restaurationEnAttente;
  if (!etatValide(obj)) return;
  restaurationEnAttente = null;
  envoyer("copie-securite");                       // l'état actuel est mis de côté avant d'être remplacé
  etat = obj;
  envoyer("sauver:" + JSON.stringify(obj));
  statutSauvegarde("Restauration faite : rechargement de Compagnon…");
  setTimeout(() => location.reload(), 800);        // au rechargement, la sauvegarde passe par le chargement habituel
}

/* ── Journal d'erreurs côté interface ── */
let nbJournalises = 0;
function journaliser(texte) {
  if (nbJournalises++ >= 40) return;               // pas de déluge si la même erreur se répète
  envoyer("journal:" + String(texte).replace(/[\r\n]+/g, " ").slice(0, 600));
}
window.addEventListener("error", ev => {
  if (!ev || !ev.message) return;                  // les images introuvables ne sont pas des erreurs de script
  journaliser("Erreur : " + ev.message + " (" + String(ev.filename || "").split("/").pop() + ":" + ev.lineno + ")" + (ev.error && ev.error.stack ? " " + ev.error.stack : ""));
});
window.addEventListener("unhandledrejection", ev => journaliser("Promesse rejetée : " + ((ev.reason && ev.reason.message) || ev.reason)));
