/* ═══ Aides affichées avec une touche, par-dessus le jeu : minuteurs d'enclos (enclos.html, enclos.rs) et prix en HDV (hdv.html, hdv.rs) ═══
   Les minuteurs restent ceux de l'élevage (52-elevage-calculs.js) : le HUD les montre et renvoie les clics. */
const JEU_TOUCHES = { enclos: [..."ABCDEFGHIJKLMNOPQRSTUVWXYZ"].concat(Array.from({ length: 12 }, (_, i) => "F" + (i + 1))), hdv: Array.from({ length: 12 }, (_, i) => "F" + (i + 1)) };
const jeuReglages = { enclos: { actif: false, touche: "D" }, hdv: { actif: false, touche: "F7" } };
let enclosDernier = "";

function jeuReglage(msg) {
  const quoi = msg.type.split("-")[0], r = jeuReglages[quoi];
  r.actif = !!msg.actif; r.touche = msg.touche;
  document.getElementById("opt-" + quoi).checked = r.actif;
  document.getElementById("opt-" + quoi + "-touche").value = r.touche;
  if (msg.erreur) etatLiaison(msg.erreur);
  if (quoi === "hdv") hdvReleves(msg);
  if (quoi === "enclos") { enclosDernier = ""; enclosSync(); }
}
Object.keys(JEU_TOUCHES).forEach(quoi => {
  const c = document.getElementById("opt-" + quoi), s = document.getElementById("opt-" + quoi + "-touche");
  JEU_TOUCHES[quoi].forEach(t => s.add(new Option(t, t))); s.value = jeuReglages[quoi].touche;
  c.addEventListener("change", () => envoyer(quoi + "-regler:" + (c.checked ? "oui" : "non")));
  s.addEventListener("change", () => envoyer(quoi + "-regler:touche:" + s.value));
});
document.getElementById("btn-hdv").addEventListener("click", () => { if (!pont) { etatLiaison("Cette fenêtre ne s'ouvre que depuis Compagnon lancé normalement"); return; } envoyer("hdv-ouvrir"); });

/* ── Relevés de prix (releves.rs) : le programme les garde, la page ne fait que les régler ── */
const hdvCase = document.getElementById("opt-hdv-releves"), hdvServeur = document.getElementById("opt-hdv-serveur");
function hdvStatut(texte, erreur) { const p = document.getElementById("hdv-releves-statut"); p.textContent = texte; p.classList.toggle("erreur", !!erreur); }
function hdvReleves(msg) {
  const manque = msg.releves && !msg.serveur;
  hdvCase.checked = !!msg.releves; hdvServeur.value = msg.serveur || ""; document.getElementById("hdv-fichier").textContent = msg.fichier || "";
  hdvStatut(manque ? "Indique ton serveur : sans lui, aucun prix n'est gardé." : "", manque);
}
ECHANGE_SERVEURS.forEach(([, noms]) => noms.forEach(s => document.getElementById("hdv-serveurs").append(new Option(s, s))));
hdvCase.addEventListener("change", () => envoyer("hdv-regler:releves:" + (hdvCase.checked ? "oui" : "non")));
hdvServeur.addEventListener("change", () => envoyer("hdv-regler:serveur:" + hdvServeur.value.trim()));
document.getElementById("hdv-exporter").addEventListener("click", () => envoyer("hdv-exporter"));

/* ── Minuteurs d'enclos ── */
const enclosAvant = new Map();                            // enclos → minuteur d'avant « Fait », pour revenir en arrière (jusqu'au lancement suivant)
function enclosDonnees() {
  const l = elLot(), p = Elevage.programmeLot(l, l.palier);
  return { type: "enclos", theme: document.body.dataset.theme || "ardoise", touche: jeuReglages.enclos.touche,
    enclos: Elevage.ENCLOS.map((_, i) => { const nom = elNomEnclos(i); const x = elMinuteurs().find(m => m.enclos === i), plan = x ? elPlan(x) : [], s = plan[x ? x.n + 1 : 0]; return { nom, m: x ? { debut: x.debut, fin: x.fin, titre: x.titre, etape: plan.length > 1 ? (x.n + 1) + " / " + plan.length : "", bilan: elBilan(x, Date.now(), 1000), vide: elVides(x, Date.now()).length > 0, xp: elPlaceLibre(x) ? (x.xp ? 2 : 1) : 0, suite: s ? elNomJauges(s.j) + " (" + elTemps(s.s) + ")" : "", consigne: (x.m && Date.now() > x.fin + 60000 ? "" : elSereniteVisee(x)) + elConsigne(x), sonne: elSonne.has(i) } : null, retour: enclosAvant.has(i), vise: enclosVise(enclosFamille(i)) }; }), message: meMessage ? meMessage.texte : "",
    lot: { info: elNb(Math.min(l.basse, l.haute)) + " à " + elNb(Math.max(l.basse, l.haute)), duree: elTemps(p.secondes), etapes: p.etapes.length, premiere: p.etapes.length ? elNomJauges(p.etapes[0].j) + ", " + elTemps(p.etapes[0].s) : "", ok: p.reussi && p.etapes.length > 0 },
    jauges: Elevage.PALIERS.map(x => [x.max, Elevage.dureeVidage(x.max)]) };
}
/* monture visée : celle de « Mon objectif » (53-mon-elevage.js) pour la famille élevée dans cet enclos */
const enclosFamille = i => (elEtat().viser || {})[i] || meEtat().famille;
const enclosMonture = (id, n) => { const m = ME_PAR_ID.get(id); return { nom: m.nom, img: sourcesImage(EL_IMG(m.img)), n: n || 0 }; };
let enclosPlans = { cle: "", par: {} };                     // refait seulement si l'élevage a changé
function enclosVise(f) {
  const e = meEtat(), cle = JSON.stringify([e.stock, e.nees, e.cibles, e.choix, e.chance, e.clones]);
  if (enclosPlans.cle !== cle) enclosPlans = { cle, par: {} };
  if (enclosPlans.par[f]) return enclosPlans.par[f];
  const { cible, p, plan } = mePlan(f), r = plan(p), pret = r.etapes.find(x => meCouple(x.a, x.b)), x = pret || r.etapes[0], s = meStock(cible.id);
  return enclosPlans.par[f] = { f, id: cible.id, g: cible.g, img: sourcesImage(EL_IMG(cible.img)), obtenue: s.some(Boolean) || e.nees.includes(cible.id), chance: (p * 100).toLocaleString("fr-FR", { maximumFractionDigits: 1 }) + " %",
    pret: !!pret, croix: x ? { id: x.id, a: enclosMonture(x.a), b: enclosMonture(x.b), m: enclosMonture(x.id), couples: x.couples } : null, reste: r.etapes.length, captures: r.captures.map(c => enclosMonture(c.id, c.n)) };
}
/* envoyé seulement si quelque chose a changé ; le HUD compte lui-même les secondes */
function enclosSync() {
  if (!etatCharge || !jeuReglages.enclos.actif) return;
  const t = JSON.stringify(enclosDonnees()); if (t === enclosDernier) return;
  enclosDernier = t; envoyer("enclos-sync:" + t);
}
setInterval(enclosSync, 1000);
function enclosAction(a) {
  const e = Number(a.e), x = elMinuteurs().find(m => m.enclos === e);
  if (!etatCharge || !Elevage.ENCLOS[e]) return;
  if (["lancer", "lot", "arreter"].includes(a.a)) enclosAvant.delete(e);
  const libre = !x || x.fin <= Date.now();                  // un minuteur en cours s'arrête d'abord : aucun clic ne le remplace
  if (a.a === "lancer" && libre && a.s >= 60 && a.s <= 14 * 86400) elLancer(e, a.s, String(a.t || "Minuteur").slice(0, 60), [], 0);
  else if (a.a === "lot" && libre) { const l = elLot(), p = Elevage.programmeLot(l, l.palier), groupe = !p.egalise && l.methode !== "pas" && l.basse !== l.haute; if (p.etapes.length) elLancer(e, p.etapes[0].s, elNomJauges(p.etapes[0].j), p.etapes.map(y => ({ j: y.j, s: y.s, a: y.a, h: groupe })), 0, elDepartLot(l, elPlein(l.palier))); }
  else if (a.a === "famille" && MONTURES[a.f]) { elEtat().viser = { ...elEtat().viser, [e]: a.f }; sauver(); }
  else if (a.a === "vise" && ME_PAR_ID.has(a.id) && ME_PAR_ID.get(a.id).g > 1) { meEtat().cibles[ME_PAR_ID.get(a.id).f] = a.id; sauver(); afficherElevage(); }
  else if (a.a === "ne" || a.a === "rate") { const { p, plan } = mePlan(enclosFamille(e)), y = plan(p).etapes.find(z => z.id === a.id && (a.a === "ne" || meCouple(z.a, z.b))); if (y) meAccoupler(y, a.a === "ne", a.sexe ? 1 : 0); }
  else if (a.a === "nom") elRenommer(e, a.t);
  else if (a.a === "annuler" && meMessage) meAnnuler();
  else if (a.a === "fait" && x) {                           // étape finie, même avant la fin du minuteur
    const copie = { ...x };
    if (!elPasser(x)) elArreter(e);
    enclosAvant.set(e, copie);
  } else if (a.a === "retour" && enclosAvant.has(e)) {
    elTaire(e); elEtat().minuteurs = elMinuteurs().filter(m => m.enclos !== e).concat(enclosAvant.get(e)).sort((m, n) => m.enclos - n.enclos); enclosAvant.delete(e); sauver(); afficherElevage();
  }
  else if (a.a === "plein" && x) elRemplir(x);
  else if (a.a === "xp" && x) elAjouterXp(x);
  else if (a.a === "arreter" && x) elArreter(e);
  else if (a.a === "taire" && x) { elTaire(e); afficherElevage(); }
  else if (a.a === "tard" && x) elActionNotif("elevage-tard:" + e + ":" + x.fin);
  enclosSync();
}
