/* ═══ Missions de guilde lues sur une capture (src-tauri/src/missions.rs, LectureMissions dans missions-moteur.js) ═══
   La guilde a 12 missions et le jeu en montre 6 à la fois : deux lectures, le haut puis le bas de la liste. Une petite fenêtre sur le jeu guide le joueur ;
   chaque clic sur « Lire » fait une seule copie de l'écran. On peut aussi coller des captures dans la fenêtre des missions. Rien n'est ajouté sans vérification. */
const GM_TOTAL = 12;
let gmLec = null;             // lecture en cours sur le jeu : { lus: Map(id → { id, v, autres }), n: captures réussies, texte, occupe, avant }
const gmPluriel = n => n + " mission" + (n > 1 ? "s" : "") + " sur " + GM_TOTAL;
/* ajoute ce qui vient d'être lu ; rend le nombre de missions nouvelles */
function gmCumuler(lus, mots) {
  const avant = lus.size;
  LectureMissions.lireCapture(mots, MISSIONS).forEach(x => { const d = lus.get(x.id); lus.set(x.id, d && x.v === null ? d : x); });
  return lus.size - avant;
}
function gmLireDebut() {
  if (!pont) { etatLiaison("La lecture ne marche que depuis Compagnon lancé normalement"); return; }
  gmLec = { lus: new Map(), n: 0, occupe: false, avant: suiviOuvert, texte: "Dans le jeu, ouvre Guilde → Missions et reste tout en haut de la liste." };
  objFermerModale(); envoyer("missions-debut");
  suiviOuvert = true; suiviDernier = JSON.stringify(gmLireDonnees()); envoyer("suivi-ouvrir:" + suiviDernier);
}
function gmLireDonnees() {
  const n = gmLec.lus.size;
  return { type: "suivi", theme: document.body.dataset.theme || "ardoise", titre: "Lire les missions", faits: n, total: GM_TOTAL, voisins: 0,
    lecture: { texte: gmLec.texte, occupe: gmLec.occupe, bouton: gmLec.occupe ? "Lecture…" : !gmLec.n ? "📷 Lire (1 / 2)" : gmLec.n === 1 ? "📷 Lire (2 / 2)" : "📷 Relire", finir: n > 0 } };
}
function gmLireAction(a) {
  if (a.a === "ferme" || a.a === "finir") return gmLireFin();
  if (a.a !== "lire" || gmLec.occupe) return;
  gmLec.occupe = true; suiviSync(); envoyer("missions-lire");
}
function gmLireFin() {
  const { lus, avant } = gmLec; gmLec = null;
  if (avant && etat.suivi.length) suiviSync(); else { suiviOuvert = false; envoyer("suivi-fermer"); }
  envoyer("missions-fin"); aller("agenda"); gmFenetre(lus);
}
function gmRecevoirLecture(msg) {
  if (msg.source === "image") return gmImageLue(msg);
  if (!gmLec) return;
  gmLec.occupe = false;
  if (!msg.ok) { gmLec.texte = msg.message; suiviSync(); return; }
  const plus = gmCumuler(gmLec.lus, msg.mots), n = gmLec.lus.size;
  if (n >= GM_TOTAL) return gmLireFin();
  if (!n) gmLec.texte = "Aucune mission reconnue. Ouvre Guilde → Missions, sans rien devant la liste.";
  else if (!plus) gmLec.texte = "Ce sont les mêmes missions. Fais défiler jusqu'en bas de la liste, puis relis.";
  else {
    gmLec.n++;
    gmLec.texte = gmLec.n === 1 ? gmPluriel(n) + ". Fais défiler jusqu'en bas de la liste, puis lis la suite." : gmPluriel(n) + ". Relis la partie qui manque, ou termine. Si tu en as déjà fini, décoche « Masquer les missions terminées » dans le jeu pour les voir toutes.";
  }
  suiviSync();
}

/* ── Captures collées dans la fenêtre des missions ── */
let gmColler = null;          // { lus, dire, peindre } de la fenêtre ouverte
function gmImage(fichier) {
  if (!pont) { gmColler.dire("La lecture ne marche que depuis Compagnon."); return; }
  const r = new FileReader();
  r.onload = () => { envoyer("missions-image:" + String(r.result).split(",")[1]); };
  gmColler.dire("Lecture de la capture…"); r.readAsDataURL(fichier);
}
function gmImageLue(msg) {
  const c = gmColler; if (!c) return;
  if (!msg.ok) { c.dire(msg.message); return; }
  const plus = gmCumuler(c.lus, msg.mots), n = c.lus.size;
  c.peindre();
  c.dire(!n ? "Aucune mission reconnue sur cette capture." : gmPluriel(n) + (n >= GM_TOTAL ? ", la liste est complète." : plus ? ". Colle maintenant la capture de l'autre moitié de la liste." : ". Cette capture ne montre rien de nouveau."));
}
document.addEventListener("paste", ev => {
  if (!gmColler || !gmColler.boite.isConnected) { gmColler = null; return; }
  const i = [...(ev.clipboardData ? ev.clipboardData.items : [])].find(x => x.type.startsWith("image/"));
  if (i) { ev.preventDefault(); gmImage(i.getAsFile()); }
});
