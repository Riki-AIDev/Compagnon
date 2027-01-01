/* ═══ Fenêtre détachée « Outils » : chasse aux Dopeuls et Éternelle moisson (outil.html, gérée par Rust) ═══
   L'état (cases cochées par personnage, noms téléchargés) est gardé ici ; la fenêtre affiche et renvoie chaque action. */
let outilsImport = null;            // téléchargement des noms en cours : { file: [[genre, ids]], genre }
let outilsStatutTexte = "";
const outilsImagesVoulues = new Set();     // fenêtres ouvertes dont les images de monstres doivent exister en local
const outilsImagesFaites = new Set();      // adresses déjà demandées à Rust pendant cette session
const outilsOuverts = {};          // fenêtres ouvertes : { dopeuls: true, moisson: true }
function outilsEtat() {
  if (!etat.outils) etat.outils = {};
  const o = etat.outils;
  if (!o.noms) o.noms = { m: {}, p: {}, o: {} };
  ["m", "p", "o"].forEach(k => { if (!o.noms[k]) o.noms[k] = {}; });
  if (!o.moisson) o.moisson = {};
  if (!o.dop) o.dop = {};
  if (!o.manuel) o.manuel = {};
  if (!o.zaaps) o.zaaps = {};                // zaaps débloqués, pour le trajet des Dopeuls
  if (!o.perso) o.perso = "";
  if (!o.jour) o.jour = "";
  return o;
}
// « jour de jeu » : change à l'heure de réinitialisation quotidienne (7 h par défaut), comme les objectifs du jour
function jourDeJeu() {
  const d = new Date(), [h, m] = heureMin(reglages.quotidien || "07:00"), seuil = new Date(d);
  seuil.setHours(h, m, 0, 0);
  if (d < seuil) d.setDate(d.getDate() - 1);
  return ymd(d);
}
function outilsVerifierJour() {
  const o = outilsEtat(), j = jourDeJeu();
  if (o.jour === j) return false;
  o.jour = j; o.dop = {};          // les Dopeuls se refont chaque jour
  return true;
}
function outilsCharge(onglet) {
  const o = outilsEtat();
  const persos = etat.groupe.filter(p => p.nom && p.nom.trim()).map(p => ({ id: p.id, nom: p.nom.trim() }));
  const perso = persos.some(p => p.id === o.perso) ? o.perso : (persos[0] ? persos[0].id : "");
  const charge = { type: "outil-etat", theme: document.body.dataset.theme || "ardoise", persos, perso, noms: { ...o.noms, m: Object.fromEntries(Object.entries(o.noms.m).map(([i, x]) => [i, { ...x, src: sourcesImage(x.img) }])) }, moisson: o.moisson, dop: o.dop, manuel: o.manuel, zaaps: o.zaaps, zaapsVus: !!o.zaapsVus, sens: !!o.sens, imgv: versionImagesMonstres, statut: outilsStatutTexte };
  if (onglet) charge.onglet = onglet;
  return charge;
}
function ouvrirOutil(onglet) {
  if (!pont) { etatLiaison("Cette fenêtre ne s'ouvre que depuis Compagnon lancé normalement"); return; }
  if (outilsVerifierJour()) sauver();
  outilsOuverts[onglet] = true;
  envoyer(onglet + "-ouvrir:" + JSON.stringify(outilsCharge(onglet)));
  // les noms ne sont téléchargés qu'une fois la fenêtre affichée (message « pret » de la fenêtre) :
  // un téléchargement lancé tout de suite bloquerait la création de la fenêtre
}
/* Outil propre à une quête : bouton proposé à côté de « Solution » et dans l'Assistant */
const OUTILS_QUETES = { 439: ["moisson", "Ouvrir le suivi"], 1528: ["ame", "Aide au combat"], 1471: ["emeraude", "Aide au combat"], 839: ["trous", "Chemin des salles à trous"] };
/* Icônes des sorts des aides au combat : elles viennent d'un paquet d'images, que ces fenêtres ne peuvent pas demander elles-mêmes */
function imagesSorts() { if (!paquetsDemandes.has("spells")) { paquetsDemandes.add("spells"); envoyer("images-paquets:spells"); } }
function ouvrirAme() {              // combat tactique « Une âme en peine » : la fenêtre calcule et retient tout elle-même
  if (!pont) { etatLiaison("Cette fenêtre ne s'ouvre que depuis Compagnon lancé normalement"); return; }
  imagesSorts();
  envoyer("ame-ouvrir:" + JSON.stringify({ type: "ame-etat", theme: document.body.dataset.theme || "ardoise" }));
}
function ouvrirEmeraude() {         // combat tactique contre le Dark Vlad (Dofus Émeraude) : la fenêtre retient tout elle-même
  if (!pont) { etatLiaison("Cette fenêtre ne s'ouvre que depuis Compagnon lancé normalement"); return; }
  imagesSorts();
  envoyer("emeraude-ouvrir:" + JSON.stringify({ type: "emeraude-etat", theme: document.body.dataset.theme || "ardoise" }));
}
/* Barnabé (quête 657) n'est pas proposé aux joueurs (choix de l'utilisateur, 2026-12-25) : pour le remettre, ajouter 657: ["barnabe", "Aide au combat"] à OUTILS_QUETES. */
function ouvrirBarnabe() {          // combat tactique « Barnabé dans l'espace » : la fenêtre retient tout elle-même
  if (!pont) { etatLiaison("Cette fenêtre ne s'ouvre que depuis Compagnon lancé normalement"); return; }
  imagesSorts();
  envoyer("barnabe-ouvrir:" + JSON.stringify({ type: "barnabe-etat", theme: document.body.dataset.theme || "ardoise" }));
}
function ouvrirTrous(salle) {       // chemin posé sur le jeu dans les salles où l'on peut tomber
  if (!pont) { etatLiaison("Cette fenêtre ne s'ouvre que depuis Compagnon lancé normalement"); return; }
  envoyer("trous-ouvrir:" + JSON.stringify({ type: "trous-etat", theme: document.body.dataset.theme || "ardoise", salle: salle || "" }));
}
const liensDeQuete = id => liensQuete(GUIDES_QUETES[id], envoyer);      // Dofus pour les Noobs
document.getElementById("btn-credits-guides").addEventListener("click", () => envoyer("lien-site:dpln:"));
function boutonOutilQuete(id, classe) {
  const o = OUTILS_QUETES[id];
  if (!o) return null;
  const b = el("button", classe || "bouton-solution", o[1]);
  b.type = "button";
  b.addEventListener("click", () => ouvrirOutilQuete(id));
  return b;
}
function ouvrirOutilQuete(id) {     // aussi demandé par la fenêtre Solution
  const o = OUTILS_QUETES[id];
  if (o) o[0] === "ame" ? ouvrirAme() : o[0] === "emeraude" ? ouvrirEmeraude() : o[0] === "barnabe" ? ouvrirBarnabe() : o[0] === "trous" ? ouvrirTrous("wabbit-1") : ouvrirOutil(o[0]);
}
function syncOutil() {
  if (!pont) return;
  const charge = JSON.stringify(outilsCharge(null));
  Object.keys(outilsOuverts).forEach(nom => envoyer(nom + "-sync:" + charge));
}
function actionOutil(a) {
  const o = outilsEtat(), D = window.OUTILS_DONNEES;
  outilsVerifierJour();
  const regler = (table, perso, cle, fait) => {
    if (!perso) return;
    const t = table[perso] || (table[perso] = {});
    if (fait) t[cle] = true; else delete t[cle];
  };
  if (a.t === "perso") o.perso = String(a.perso || "");
  else if (a.t === "m") regler(o.moisson, String(a.perso || ""), a.k, !!a.fait);
  else if (a.t === "m-etape") {
    const e = D.moisson.etapes.find(x => x.id === Number(a.etape));
    if (e) e.mon.forEach(id => regler(o.moisson, String(a.perso || ""), id, !!a.fait));
  }
  else if (a.t === "d") regler(o.dop, String(a.perso || ""), a.id, !!a.fait);
  else if (a.t === "d-reinit") { if (a.perso) o.dop[String(a.perso)] = {}; }
  else if (a.t === "manuel") {
    if (a.x === null || a.y === null || !Number.isFinite(Number(a.x)) || !Number.isFinite(Number(a.y))) delete o.manuel[a.id];
    else o.manuel[a.id] = { x: Number(a.x), y: Number(a.y) };
  }
  else if (a.t === "sens") o.sens = !!a.sens;
  else if (a.t === "zaap") { if (a.fait) o.zaaps[String(a.k)] = true; else delete o.zaaps[String(a.k)]; }
  else if (a.t === "zaaps-vus") o.zaapsVus = !!a.vu;
  else if (a.t === "noms") lancerNomsOutils(true);
  else if (a.t === "pret") { outilsImagesVoulues.add(a.onglet === "moisson" ? "moisson" : "dopeuls"); setTimeout(() => { lancerNomsOutils(false); outilsLancerImages(); }, 500); }
  sauver();
  syncOutil();
}
// noms (monstres, PNJ, objet) : téléchargés une seule fois avec les mêmes requêtes que l'import des quêtes
function lancerNomsOutils(forcer) {
  if (outilsImport || importQuetesEnCours || metiersImport) return;
  const D = window.OUTILS_DONNEES, o = outilsEtat();
  // seulement les noms utiles aux fenêtres ouvertes (les 20 Dopeuls sont rapides, l'Éternelle moisson en demande 337)
  const dop = outilsImagesVoulues.has("dopeuls"), moi = outilsImagesVoulues.has("moisson");
  const idsM = [...new Set((dop ? D.dopeuls.temples.map(t => t.monstre) : []).concat(moi ? D.moisson.etapes.flatMap(e => e.mon) : []))];
  const manque = (type, ids) => ids.filter(i => forcer || !o.noms[type][i]);
  const file = [["qmonstres", manque("m", idsM)], ["qpnj", manque("p", moi ? [D.moisson.pnj, D.moisson.pnjFin] : [])], ["qobjets", manque("o", moi ? [D.moisson.objetFin] : [])]].filter(([, l]) => l.length);
  if (!file.length) return;
  outilsImport = { file, genre: "" };
  outilsSuivant();
}
function outilsSuivant() {
  const prochain = outilsImport && outilsImport.file.shift();
  if (!prochain) {
    outilsImport = null; outilsStatutTexte = "";
    sauver(); syncOutil();
    outilsLancerImages();
    return;
  }
  outilsImport.genre = prochain[0];
  outilsStatutTexte = "Téléchargement des noms…";
  syncOutil();
  envoyer("importer:" + prochain[0] + ":" + prochain[1].join(","));
}
function recevoirImportOutils(msg) {
  const o = outilsEtat(), fr = x => (x && (x.fr || x.en)) || "";
  ((msg.page && msg.page.data) || []).forEach(x => {
    if (msg.genre === "qmonstres") o.noms.m[x.id] = { nom: fr(x.name), img: imageMonstreApi(x) };
    else if (msg.genre === "qpnj") o.noms.p[x.id] = fr(x.name);
    else o.noms.o[x.id] = { nom: fr(x.name), img: x.img || "" };
  });
}

// images des monstres des fenêtres ouvertes : téléchargées une seule fois dans assets\images (comme celles des quêtes)
function outilsLancerImages() {
  if (outilsImport || !outilsImagesVoulues.size) return;      // noms en cours de téléchargement : on reviendra à la fin
  const o = outilsEtat(), D = window.OUTILS_DONNEES;
  const ids = [];
  if (outilsImagesVoulues.has("dopeuls")) D.dopeuls.temples.forEach(t => ids.push(t.monstre));
  if (outilsImagesVoulues.has("moisson")) D.moisson.etapes.forEach(e => e.mon.forEach(id => ids.push(id)));
  const urls = [...new Set(ids.map(id => o.noms.m[id] && o.noms.m[id].img).filter(u => u && estImageMonstre(u) && !outilsImagesFaites.has(u)))];
  if (!urls.length) return;
  if (!enLigne() || etat.imagesMode === "ligne") return;
  if (demandeImagesEnCours) { setTimeout(outilsLancerImages, 2000); return; }
  const lot = urls.slice(0, 80);
  lot.forEach(u => outilsImagesFaites.add(u));
  demandeImagesEnCours = "outil";
  envoyer("images:" + lot.map(u => cheminImage(u) + "=" + u).join("|"));
}
