/* ═══ Carte du monde : images du jeu installé sur ce PC (option, Paramètres → Apparence) ═══
   Rien n'est fourni avec Compagnon : jeu.rs lit les carreaux dans le dossier du jeu et les garde dans assets/jeu/cartes/, un par un, quand ils
   s'affichent. etat.carteJeu = true si le joueur l'a accepté. Jeu introuvable ou carreau manquant : la carte dessinée reste affichée. */
/* calage des images, lu dans les données du jeu (WorldMaps) : [x, y du coin de la carte 0,0 ; largeur, hauteur d'une carte ; taille totale], en pixels au zoom 1 */
const CARTE_JEU = {
  1: [6480, 4944, 69.5, 49.7, 10000, 9664], 2: [1800, 1940, 380, 260, 4750, 3904], 3: [362, 3383, 222, 158, 2980, 3558], 4: [9130, 2980, 210, 150, 2463, 1820],
  5: [900, -4330, 211, 150, 3200, 2000], 6: [3770, 9900, 210, 150, 2100, 2100], 7: [17214, 11845, 210, 150, 1800, 1400], 8: [9860, 11200, 260, 184, 2840, 2162],
  9: [7454, -5652, 257, 182, 2840, 2162], 10: [12855, -1225, 209, 150, 3559, 2804], 11: [0, 0, 207, 148, 2120, 1530], 12: [7240, 6440, 91, 65, 3274, 2498],
  13: [2678, 1925, 204, 147, 4089, 2589], 14: [1050, 1440, 204, 147, 4750, 3904], 15: [1248, 1543, 204, 147, 4171, 3576], 16: [3200, 4200, 203, 146, 5069, 5584],
  17: [-1810, -2950, 150, 122, 3333, 1719], 18: [-3000, 17820, 415, 225, 3529, 2357], 19: [0, 0, 91.5, 65.5, 2500, 1904], 20: [8385, 10700, 150, 122, 3333, 1719],
  21: [2268, 2565, 286, 205, 3560, 2802], 22: [14604, 2635, 164, 114, 2016, 1719], 24: [790, 1165, 289, 195, 2840, 2170], 25: [775, 718, 260, 182, 2840, 2162],
  26: [770, 717, 258, 185, 2840, 2170], 27: [775, 1266, 257, 183, 2840, 2162], 28: [1960, 1390, 352, 251.7, 4000, 2900], 29: [422, 880, 210, 150, 1800, 1400],
  30: [773, 532, 257, 183, 2840, 2162], 31: [-6953, 13663, 257.5, 185, 2840, 2881], 32: [4432, -5250, 279, 199, 2840, 2162], 33: [-5028, -1932, 280, 198, 2649, 5396],
  34: [1284, 1532, 148, 106, 6350, 5898], 35: [320, 185, 508, 369, 3461, 4096], 36: [1568, -2665, 183, 130, 1842, 1585], 37: [-2, 83, 355, 257, 5013, 4832],
  38: [9908, 9402, 510, 366, 4085, 2861], 39: [962, 760, 650, 480, 2482, 1516], 40: [-2537, -1155, 355, 258, 7226, 5023], 41: [-395, -555, 910, 660, 3763, 2263],
  42: [1550, 1450, 92, 65, 3274, 2126], 43: [1055, 350, 404, 287, 2659, 3149]
};
const carteJeu = { etat: "", raison: "", images: new Map(), file: [], enCours: 0 };      // etat : "" (pas demandé), "attente", "pret", "absent"
const carteJeuZooms = wm => String(wm) === "1" ? [.2, .4, .6, .8, 1] : [.25, .5, .75, 1];
function carteJeuCalage() { return etat.carteJeu && carteJeu.etat === "pret" ? CARTE_JEU[carteVue.monde] : null; }
/* hauteur ÷ largeur d'une carte : celle des images du jeu quand elles sont affichées */
function carteRatio() { const c = carteJeuCalage(); return c ? c[3] / c[2] : CARTE_RATIO; }

function carteJeuOuvrir() { if (etat.carteJeu && !carteJeu.etat) { carteJeu.etat = "attente"; envoyer("carte-jeu:ouvrir"); } }
function carteJeuImage(cle) {
  let i = carteJeu.images.get(cle);
  if (!i) {
    i = { img: new Image(), pret: false, perdu: false, demande: false }; carteJeu.images.set(cle, i);
    const u = RACINE_ASSETS + "jeu/cartes/" + cle.replaceAll("/", "-") + (cle.startsWith("icone/") ? ".png" : ".jpg");
    i.img.onload = () => { i.pret = true; if (cle.startsWith("icone/")) carteJeuLegende(); carteDessiner(); };
    i.img.onerror = () => { if (i.demande) { i.perdu = true; carteDessiner(); return; } i.demande = true; carteJeu.file.push(cle); carteJeuSuivant(); };      // pas encore copié du jeu
    i.charger = () => { i.img.src = u + "?1"; };
    i.img.src = u;
    if (carteJeu.images.size > 260) for (const [k, v] of carteJeu.images) { if (carteJeu.images.size <= 200) break; if (v.pret && !k.startsWith("icone/")) carteJeu.images.delete(k); }      // mémoire : les plus anciens d'abord
  }
  return i;
}
function carteJeuSuivant() {                                  // trois carreaux à la fois, les derniers demandés d'abord : c'est là que regarde le joueur
  while (carteJeu.enCours < 3 && carteJeu.file.length) { carteJeu.enCours++; envoyer("carte-jeu:" + carteJeu.file.pop()); }
}
/* les cartes n'ont plus la même hauteur : on revient sur ce que le joueur regardait */
function carteRecentrer() { const e = carteEtat; if (e.trajet) sqAllerArret(e.trajet.vu || null); else if (e.marque && carteDonnees()) carteCentrer(e.marque[0], e.marque[1], 26); }
function recevoirCarteJeu(msg) {
  if (msg.cle === "ouvrir") {
    carteJeu.etat = msg.ok ? "pret" : "absent"; carteJeu.raison = msg.raison || "";
    carteJeuStatut(); if (carteDom && carteVisible()) { carteEtat.s = 0; carteAfficher(); carteRecentrer(); }
    return;
  }
  carteJeu.enCours = Math.max(0, carteJeu.enCours - 1);
  const i = carteJeu.images.get(msg.cle);
  if (i) { if (msg.ok) i.charger(); else { i.perdu = true; carteDessiner(); } }
  carteJeuSuivant();
}
/* icônes officielles des zaaps, des donjons et des quêtes ; null tant qu'elles ne sont pas là : celles de Compagnon les remplacent */
const CARTE_JEU_ICONES = { zaap: "icone/410", donjon: "icone/422", quete: "icone/quest", faite: "icone/quest", repetable: "icone/questRepeatable" };
function carteJeuIcone(genre) {
  if (!etat.carteJeu || carteJeu.etat !== "pret" || !CARTE_JEU_ICONES[genre]) return null;
  const i = carteJeuImage(CARTE_JEU_ICONES[genre]); return i.pret ? i.img : null;
}
function carteJeuLegende() { document.querySelectorAll("#carte .cm-icone[data-genre]").forEach(c => { if (CARTE_JEU_ICONES[c.dataset.genre]) c.replaceWith(carteIconeImage(c.dataset.genre, parseFloat(c.style.width))); }); }
/* dessine les images ; renvoie false tant qu'elles ne couvrent pas la vue (la carte dessinée prend alors le relais) */
function carteJeuDessiner(g, w, h, s, sh, X, Y) {
  const c = carteSous() ? null : carteJeuCalage(); if (!c) return false;
  const [ox, oy, mw, mh, tw, th] = c, zooms = carteJeuZooms(carteVue.monde), voulu = s * (window.devicePixelRatio || 1) / mw;
  const vers = zooms.find(z => z >= voulu * .85) || 1, sx = s / mw, sy = sh / mh, gx = X(-ox / mw), gy = Y(-oy / mh);
  const etage = z => {                                        // dessine un niveau de zoom ; vrai si toute la partie visible est là
    const pas = 1024 / z, cols = Math.ceil(tw * z / 1024), lignes = Math.ceil(th * z / 1024); let complet = true;
    for (let l = Math.max(0, Math.floor(-gy / sy / pas)); l < lignes && gy + l * pas * sy < h; l++) for (let k = Math.max(0, Math.floor(-gx / sx / pas)); k < cols && gx + k * pas * sx < w; k++) {
      const i = carteJeuImage(carteVue.monde + "/" + z + "/" + (l * cols + k + 1));
      if (!i.pret) { complet = complet && i.perdu; continue; }
      const x0 = Math.floor(gx + k * pas * sx), y0 = Math.floor(gy + l * pas * sy);
      g.drawImage(i.img, x0, y0, Math.ceil(gx + (k * 1024 + i.img.naturalWidth) / z * sx) - x0, Math.ceil(gy + (l * 1024 + i.img.naturalHeight) / z * sy) - y0);
    }
    return complet;
  };
  g.fillStyle = "#141b22"; g.fillRect(0, 0, w, h);
  g.imageSmoothingQuality = "high";
  const fond = etage(zooms[0]); if (vers !== zooms[0]) etage(vers);
  return fond;
}
/* ressource ou zone choisie : le reste de la carte est assombri */
function carteJeuVoile(g, D, estompe, visible, X, Y, s, sh) {
  g.fillStyle = "rgba(12,16,20,.52)";
  D.pos.forEach((sz, k) => { if (!estompe(k)) return; const [x, y] = k.split(",").map(Number); if (visible(x, y)) g.fillRect(X(x), Y(y), s + .5, sh + .5); });
}

/* ── Option (carte « Apparence » des Paramètres) ── */
function carteJeuStatut() {
  const c = document.getElementById("opt-carte-jeu"), t = document.getElementById("carte-jeu-statut");
  c.checked = !!etat.carteJeu; carteJeuOuvrir();
  t.textContent = !etat.carteJeu ? "" : carteJeu.etat === "pret" ? "Cartes du jeu trouvées : ouvre la Carte du monde pour les voir." : carteJeu.etat === "absent" ? "Impossible pour l'instant (" + carteJeu.raison + ") : la carte dessinée par Compagnon reste affichée." : "Recherche du jeu…";
}
document.getElementById("opt-carte-jeu").addEventListener("change", e => {
  etat.carteJeu = e.target.checked; carteJeu.etat = ""; carteJeu.file = [];
  if (etat.carteJeu) carteJeuOuvrir(); else { carteJeu.images.clear(); carteJeu.enCours = 0; envoyer("carte-jeu:effacer"); }
  carteEtat.s = 0; sauver(); carteJeuStatut(); carteJeuLegende();
  if (carteDom && carteVisible()) carteAfficher();   // la carte peut être ouverte derrière les Paramètres
});
