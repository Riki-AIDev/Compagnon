let versionImagesMonstres = 1;
/* Cache d'images : toute image DofusDB (hors cartes des solutions de quêtes) est lue depuis assets\monstres ; téléchargée une seule fois, à la demande */
const estImageMonstre = u => typeof u === "string" && /^https:\/\/(renderer|api)\.dofusdb\.fr\//.test(u) && !/\/img\/maps\//.test(u);
let reseauHsDepuis = 0;                                       // date du dernier échec réseau constaté (0 = aucun)
const enLigne = () => navigator.onLine !== false && (!reseauHsDepuis || Date.now() - reseauHsDepuis > 5 * 60000);
function majEtatReseau() { document.body.classList.toggle("hors-ligne", !enLigne()); }
window.addEventListener("online", () => { reseauHsDepuis = 0; majEtatReseau(); demanderImagesAbsentes(); });
window.addEventListener("offline", majEtatReseau);
const imagesAttendues = [];                                   // {img, u, echec} : images absentes en local, en attente de téléchargement
const imagesTentees = new Set();                              // adresses déjà demandées pendant cette session : on ne redemande pas
let demandeImagesEnCours = null;                              // "demande" pendant un téléchargement silencieux
function chargerImage(img, u, echec) {
  // jamais d'adresse distante dans l'interface : copie locale, sinon téléchargement unique si une connexion existe, sinon image de remplacement
  if (!u) { echec(); return; }
  if (!estImageMonstre(u)) { if (enLigne()) { img.addEventListener("error", echec); img.src = u; } else echec(); return; }
  img.addEventListener("error", () => {
    const c = cheminImage(u), alt = [], plat = c.replace(/^([^/]+)\/[^/]+\/([^/]+)$/, "$1/$2");
    if (plat !== c) alt.push(RACINE_ASSETS + "images/" + plat + ".png");                // objet pas encore rangé dans le dossier de son type
    alt.push(RACINE_ASSETS + "monstres/" + empreinteImage(u) + ".png");                  // ancien rangement (images pas encore déplacées)
    const k = Number(img.dataset.ancien || 0);
    if (k < alt.length) { img.dataset.ancien = k + 1; img.src = alt[k]; return; }
    const absente = etat.imagesAbsentes[u] && donneesAJour(etat.imagesAbsentes[u]);   // déjà constatée absente du site : on ne la redemande pas à chaque lancement
    if (imagesTentees.has(u) || absente || !enLigne()) {
      if (imagesTentees.has(u) && !absente && Object.keys(etat.imagesAbsentes).length < 400) { etat.imagesAbsentes[u] = VERSION; sauver(); }
      echec(); return;
    }
    imagesAttendues.push({ img, u, echec });
    planifierDemandeImages();
  });
  img.src = imageLocale(u);
}
let minuteurDemande = null;
function planifierDemandeImages() { clearTimeout(minuteurDemande); minuteurDemande = setTimeout(demanderImagesAbsentes, 500); }
function demanderImagesAbsentes() {
  if (!imagesAttendues.length) return;
  if (!enLigne()) { imagesAttendues.splice(0).forEach(a => a.echec()); return; }
  if (demandeImagesEnCours || document.getElementById("btn-images-monstres").disabled) { minuteurDemande = setTimeout(demanderImagesAbsentes, 1500); return; }
  const urls = [...new Set(imagesAttendues.map(a => a.u))].slice(0, 80);
  urls.forEach(u => imagesTentees.add(u));
  demandeImagesEnCours = "demande";
  envoyer("images:" + urls.map(u => cheminImage(u) + "=" + u).join("|"));
}
function noterAbsentes(msg) {                                // images que le site n'a pas : mémorisées, elles ne comptent plus comme « à télécharger »
  const l = Array.isArray(msg.absentes) ? msg.absentes : [];
  l.forEach(u => { if (typeof u === "string" && Object.keys(etat.imagesAbsentes).length < 800) etat.imagesAbsentes[u] = VERSION; });
  if (l.length) sauver();
}
// Panne de connexion : beaucoup d'échecs réseau et rien de reçu. Les images que le site n'a pas (« reseau » exclut les 404) ne comptent pas.
const enPanne = msg => (typeof msg.reseau === "number" ? msg.reseau : msg.echecs) >= 10 && !msg.nouveaux;
const estAbsente = u => !!(etat.imagesAbsentes[u] && donneesAJour(etat.imagesAbsentes[u]));
function finDemandeImages(msg) {
  noterAbsentes(msg);
  const mode = demandeImagesEnCours;
  demandeImagesEnCours = null;
  reseauHsDepuis = enPanne(msg) ? Date.now() : 0;   // quelques images introuvables ne veulent pas dire « hors ligne »
  majEtatReseau();
  versionImagesMonstres++;
  const restantes = [];
  imagesAttendues.splice(0).forEach(a => {                    // on relit la copie locale : elle existe maintenant, sinon l'image de remplacement s'affiche
    if (!imagesTentees.has(a.u)) { restantes.push(a); return; }   // pas encore demandée (lot suivant)
    if (a.img.isConnected) a.img.src = imageLocale(a.u);
  });
  imagesAttendues.push(...restantes);
  if (mode === "outil") { syncOutil(); outilsLancerImages(); }
  if (imagesAttendues.length) planifierDemandeImages();
}
function empreinteImage(u) {
  let h = 2166136261;
  for (let i = 0; i < u.length; i++) { h ^= u.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; }
  return h.toString(16).padStart(8, "0");
}
/* Rangement des images : assets\images\<catégorie>\<nom>.png (monstres, objets, succes, quetes, challenges…). Le nom est celui de l'image sur DofusDB (son numéro), ce qui rend la recherche locale simple ;
   les images sans numéro (rendus de monstres) prennent une empreinte de leur adresse. Les sous-dossiers (types d'objets) viendront s'insérer entre la catégorie et le nom. */
const DOSSIERS_IMAGES = { monsters: "monstres", items: "objets", achievements: "succes", quests: "quetes", challenges: "challenges", jobs: "metiers", spells: "sorts", npcs: "pnj", mounts: "montures" };
const cheminsImages = new Map();
const sousParIcone = new Map();                               // numéro d'icône d'objet → dossier de son type (ex. « epee »)
function dossierImage(u) {
  const m = u.match(/^https:\/\/api\.dofusdb\.fr\/img\/([A-Za-z0-9_-]+)\//);
  if (m) return DOSSIERS_IMAGES[m[1].toLowerCase()] || m[1].toLowerCase().replace(/[^a-z0-9_-]/g, "") || "divers";
  return /^https:\/\/renderer\.dofusdb\.fr\//.test(u) ? "monstres" : "divers";
}
function cheminImage(u) {
  let c = cheminsImages.get(u);
  if (c) return c;
  const n = u.match(/^https:\/\/api\.dofusdb\.fr\/img\/[A-Za-z0-9_-]+\/([A-Za-z0-9_-]+)\.png(?:\?.*)?$/);
  const nom = n ? n[1] : (u.startsWith("https://renderer.") ? "rendu-" : "x-") + empreinteImage(u);
  const sous = n && dossierImage(u) === "objets" ? sousParIcone.get(Number(n[1])) : "";
  c = dossierImage(u) + "/" + (sous ? sous + "/" : "") + nom;
  cheminsImages.set(u, c);
  return c;
}
function imageLocale(u) { return estImageMonstre(u) ? RACINE_ASSETS + "images/" + cheminImage(u) + ".png?v=" + versionImagesMonstres : u; }
function adressesImagesMonstres() {
  const trouvees = new Set();
  const marche = o => {
    if (!o || typeof o !== "object") return;
    if (Array.isArray(o)) { o.forEach(marche); return; }
    Object.keys(o).forEach(k => {
      const v = o[k];
      if ((k === "img" || k === "imgs") && (typeof v === "string" || Array.isArray(v))) [].concat(v).forEach(u => { if (estImageMonstre(u)) trouvees.add(u); });
      else if (v && typeof v === "object") marche(v);
    });
  };
  marche(referentielQuetes && referentielQuetes.avis);
  marche(referentiel && referentiel.donjons);
  return [...trouvees];
}
/* Notification discrète en haut à droite pendant le téléchargement (en arrière-plan) */
let minuteurNotif = null;
function notifImages(texte, pct, dureeMs) {
  const n = document.getElementById("notif-images");
  clearTimeout(minuteurNotif);
  n.hidden = false;
  void n.offsetWidth; n.classList.add("visible");   // reflux forcé : la transition part bien de l'état caché
  document.getElementById("notif-texte").textContent = texte;
  document.getElementById("notif-remplissage").style.width = Math.round(pct) + "%";
  if (dureeMs) minuteurNotif = setTimeout(() => { n.classList.remove("visible"); setTimeout(() => { n.hidden = true; }, 500); }, dureeMs);
}
/* Propositions (notification avec deux boutons) : mises en file, une seule affichée à la fois, jamais pendant un téléchargement */
let propositionImagesFaite = false;
function planifierPropositionImages() { setTimeout(proposerImages, 2800); }
function proposerImages() {
  if (propositionImagesFaite || !referentielQuetes || majAutoEnCours || !enLigne()) return;
  if (document.getElementById("btn-images-monstres").disabled) return;           // téléchargement déjà en cours
  if (etat.imagesVersion && donneesAJour(etat.imagesVersion)) return;
  const nb = adressesImagesMonstres().filter(u => !estAbsente(u)).length;
  if (!nb) return;
  propositionImagesFaite = true;
  proposer("Télécharger ou mettre à jour les images (" + nb + ") ?", "Télécharger", () => lancerImagesMonstres(true));   // « Plus tard » : on redemandera au prochain démarrage
}
/* Groupe : si les niveaux n'ont pas changé depuis un moment, proposer une mise à jour depuis une capture de combat */
function recevoirImagesMonstres(msg) {
  if (demandeImagesEnCours) {                                  // téléchargement silencieux (images demandées à l'affichage) : pas de notification
    if (msg.fin) finDemandeImages(msg);
    return;
  }
  const statut = document.getElementById("import-quetes-statut"), b = document.getElementById("btn-images-monstres");
  if (msg.fin) {
    noterAbsentes(msg);
    b.disabled = false; versionImagesMonstres++;
    statut.textContent = msg.message;
    reseauHsDepuis = enPanne(msg) ? Date.now() : 0; majEtatReseau();
    demanderImagesAbsentes(); demanderEtatImages();
    // lot terminé, sauf coupure de connexion (beaucoup d'échecs et rien de reçu) : quelques images absentes du site ne font pas reproposer le téléchargement
    if (!msg.echecs || !reseauHsDepuis) { if (lotImages.cle === "quetes") etat.imagesVersion = VERSION; else etat.imagesFaites[lotImages.cle] = VERSION; sauver(); }
    const nom = lotImages.libelle.charAt(0).toUpperCase() + lotImages.libelle.slice(1);
    notifImages(msg.echecs ? nom + " : " + msg.echecs + " échec(s)" : nom + " à jour", 100, msg.echecs ? 6000 : 3000);
    afficherAvis();
    rafraichirCarteImages();
    return;
  }
  const pct = msg.total ? 100 * msg.fait / msg.total : 0;
  statut.textContent = "Téléchargement des " + lotImages.libelle + " : " + msg.fait + " sur " + msg.total + "…";
  notifImages(lotImages.libelle.charAt(0).toUpperCase() + lotImages.libelle.slice(1) + " · " + Math.round(pct) + " %", pct);
}
let lotImages = { cle: "quetes", libelle: "images de monstres" };   // téléchargement manuel en cours : quêtes et avis (par défaut) ou une catégorie de la carte « Images enregistrées sur l'ordinateur »
function lancerImagesMonstres(forcer, adresses, cle, libelle) {
  const toutes = adresses || adressesImagesMonstres(), urls = toutes.filter(u => !estAbsente(u));   // les images absentes du site DofusDB ne sont pas redemandées
  lotImages = { cle: cle || "quetes", libelle: libelle || "images de monstres" };
  const statut = document.getElementById("import-quetes-statut");
  if (!toutes.length) { if (!forcer) statut.textContent = "Aucune image à télécharger : importe d'abord les quêtes."; return; }
  if (!urls.length) { statut.textContent = "Toutes les images disponibles sont déjà téléchargées."; return; }
  if (!enLigne()) { statut.textContent = "Pas de connexion internet : Compagnon n'affiche que le contenu déjà présent sur ton ordinateur."; return; }
  if (demandeImagesEnCours) { statut.textContent = "Un téléchargement d'images est déjà en cours en arrière-plan, réessaie dans un instant."; return; }
  document.getElementById("btn-images-monstres").disabled = true;
  statut.textContent = "Téléchargement des " + lotImages.libelle + " : 0 sur " + urls.length + "…";
  notifImages(lotImages.libelle.charAt(0).toUpperCase() + lotImages.libelle.slice(1) + " · 0 %", 0);
  envoyer((forcer ? "images-force:" : "images:") + urls.map(u => cheminImage(u) + "=" + u).join("|"));
}
document.getElementById("btn-images-monstres").addEventListener("click", () => lancerImagesMonstres(false));

/* ── Catégories d'images (monstres, objets…) : proposition et carte de téléchargement ── */
const adressesUniques = l => [...new Set(l.filter(u => estImageMonstre(u)))];
const CATEGORIES_IMAGES = [
  { cle: "monstres", titre: "Monstres du bestiaire", libelle: "images de monstres", dossier: "images\\monstres", usage: "encyclopédie, avis de recherche, Atelier",
    adresses: () => adressesUniques(Object.values(bibliothequeRecettes.bestiaire).map(x => x.imgs && x.imgs[0])) },
  { cle: "objets", titre: "Objets des recettes", libelle: "images d'objets", dossier: "images\\objets", usage: "Atelier",
    adresses: () => adressesUniques([...Object.values(bibliothequeRecettes.objets).map(o => o.img), ...Object.values(bibliothequeRecettes.recettes).map(r => r.img)]) },
  { cle: "quetes", titre: "Quêtes, succès, avis de recherche et challenges", libelle: "images de monstres", dossier: "images\\quetes, succes…", usage: "quêtes, donjons, avis de recherche",
    adresses: () => adressesImagesMonstres() }
];
function lancerImagesCategorie(cle) {
  const c = CATEGORIES_IMAGES.find(x => x.cle === cle);
  if (!c) return;
  if (cle === "quetes") { chaineImages = "cat"; lancerIcones(); return; }   // d'abord les icônes des challenges, puis les images (même bouton)
  lancerImagesMonstres(false, c.adresses(), c.cle, c.libelle);
}
let propositionBestiaireFaite = false;
function proposerImagesBestiaire() {
  if (propositionBestiaireFaite || majAutoEnCours || !enLigne()) return;
  if (!CATEGORIES_IMAGES[0].adresses().length || (etat.imagesFaites.monstres && donneesAJour(etat.imagesFaites.monstres))) return;
  if (document.getElementById("btn-images-monstres").disabled) { setTimeout(proposerImagesBestiaire, 8000); return; }
  propositionBestiaireFaite = true;
  verifierManquantes("monstres", nb => {                        // seulement s'il manque vraiment des images (celles qui n'existent pas sur DofusDB ne comptent pas)
    if (!nb) { etat.imagesFaites.monstres = VERSION; sauver(); return; }
    proposer("Télécharger les images des monstres (" + nb + ") ? Elles servent à l'encyclopédie et à l'Atelier.", "Télécharger", () => lancerImagesCategorie("monstres"));
  });
}
function planifierPropositionBestiaire() { setTimeout(proposerImagesBestiaire, 6000); }
const etatImagesCats = {};                                    // catégorie → { total, manquantes } (compté par AutoHotkey sur les fichiers réels)
let minuteurEtatImages = null;
function demanderEtatImages() {
  clearTimeout(minuteurEtatImages);
  minuteurEtatImages = setTimeout(() => CATEGORIES_IMAGES.forEach(cat => {
    const u = cat.adresses();
    if (u.length) envoyer("images-etat:" + cat.cle + ":" + u.map(x => cheminImage(x) + "=" + x).join("|"));
  }), 400);
}
function recevoirEtatImages(msg) {
  const liste = Array.isArray(msg.liste) ? msg.liste : [];
  const absentes = liste.filter(u => etat.imagesAbsentes[u]).length;   // connues comme absentes du site, quelle que soit la version
  etatImagesCats[msg.cle] = { total: msg.total, manquantes: Math.max(0, msg.manquantes - absentes), absentes };   // les images connues pour être absentes du site ne comptent pas comme manquantes
  rafraichirCarteImages();
  const suite = suitesEtat[msg.cle];
  if (suite) {                                                // proposition : une image déjà constatée absente du site (quelle que soit la version) ne compte jamais
    delete suitesEtat[msg.cle];
    const connues = liste.filter(u => etat.imagesAbsentes[u]).length;
    suite(Math.max(0, msg.manquantes - connues));
  }
}
const suitesEtat = {};                                        // catégorie → fonction à appeler avec le nombre d'images réellement manquantes
function verifierManquantes(cle, suite) {
  const cat = CATEGORIES_IMAGES.find(x => x.cle === cle), u = cat ? cat.adresses() : [];
  if (!u.length) { suite(0); return; }
  suitesEtat[cle] = suite;
  envoyer("images-etat:" + cle + ":" + u.map(x => cheminImage(x) + "=" + x).join("|"));
}
function carteImages() {
  const c = el("div", "verif-carte");
  c.id = "carte-images";
  demanderEtatImages();
  remplirCarteImages(c);
  return c;
}
function rafraichirCarteImages() { const c = document.getElementById("carte-images"); if (c) remplirCarteImages(c); }
function remplirCarteImages(c) {
  const sorties = [el("h3", "sous-titre", "Images"),
    el("p", "note", "Les images sont enregistrées sur ton ordinateur pour que Compagnon fonctionne aussi sans connexion. Seules les images manquantes sont téléchargées.")];
  const liste = el("ul", "verif-liste");
  const occupe = document.getElementById("btn-images-monstres").disabled;
  CATEGORIES_IMAGES.forEach(cat => {
    const n = cat.adresses().length, fait = cat.cle === "quetes" ? etat.imagesVersion : etat.imagesFaites[cat.cle];
    const ei = etatImagesCats[cat.cle];
    const aJour = ei ? ei.manquantes === 0 && ei.total > 0 : !!(fait && donneesAJour(fait));
    const li = el("li", "verif-ligne");
    const b = el("button", "bouton-petit", aJour ? "Mettre à jour" : "Télécharger"); b.type = "button";
    b.disabled = !n || occupe;
    b.addEventListener("click", () => { lancerImagesCategorie(cat.cle); rafraichirCarteImages(); });
    li.append(el("span", "verif-pastille " + (aJour ? "ok" : "")), el("span", "verif-nom", cat.titre), el("span", "verif-detail", n ? n + (cat.cle === "quetes" ? " images + " + idsIconesChallenges().length + " icônes" : " images") + (ei ? (ei.manquantes ? " · " + ei.manquantes + " à télécharger" : " · tout est téléchargé") + (ei.absentes ? " (" + ei.absentes + " absente(s) du site DofusDB)" : "") : "") : "synchronise d'abord les données"), b);
    liste.appendChild(li);
  });
  sorties.push(liste);
  const msg = document.getElementById("import-quetes-statut").textContent;
  if (msg && /image/i.test(msg)) sorties.push(el("p", "note", msg));
  const msgIcones = document.getElementById("import-statut").textContent;
  if (msgIcones && /ic[ôo]ne/i.test(msgIcones)) sorties.push(el("p", "note", msgIcones));
  sorties.push(carteTypesObjets());
  c.replaceChildren(...sorties);
}

/* ── Rangement des anciennes images (assets\monstres → assets\images\<catégorie>) ──
   Les images déjà téléchargées sont déplacées, pas retéléchargées ; en attendant, l'ancien emplacement reste lu en secours. */
function toutesAdressesImages() {
  const trouvees = new Set();
  const vus = new Set();
  const marche = o => {
    if (!o || typeof o !== "object" || vus.has(o)) return;
    vus.add(o);
    if (Array.isArray(o)) { o.forEach(marche); return; }
    Object.keys(o).forEach(k => {
      const v = o[k];
      if ((k === "img" || k === "imgs") && (typeof v === "string" || Array.isArray(v))) [].concat(v).forEach(u => { if (estImageMonstre(u)) trouvees.add(u); });
      else if (v && typeof v === "object") marche(v);
    });
  };
  [referentiel, referentielQuetes, bibliothequeRecettes, etat].forEach(marche);
  return [...trouvees];
}
function rangerAnciennesImages() {
  if (etat.imagesRangees === "1") return;
  const paires = toutesAdressesImages().map(u => empreinteImage(u) + ">" + cheminImage(u));
  for (let i = 0; i < paires.length; i += 2000) envoyer("images-ranger:" + paires.slice(i, i + 2000).join("|"));
  etat.imagesRangees = "1"; sauver();
}
function planifierRangementImages() { setTimeout(rangerAnciennesImages, 5000); }

/* ── Objets et équipements rangés par type : assets\images\objets\<type>\<numéro>.png ──
   La liste des types et des icônes vient de DofusDB (« Lister les objets du jeu ») ; le téléchargement ne se fait que pour les types cochés. */
const OCTETS_PAR_ICONE = 5000;                                // estimation moyenne d'une icône d'objet (indicative)
let metiersIcones = {}, statutObjetsTexte = "", metiersLus = 0, metiersIgnores = 0;
const supOuverts = new Set();
const slugDossier = t => String(t || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
const slugsTypes = {};
function reconstruireSousDossiers() {
  sousParIcone.clear(); cheminsImages.clear();
  Object.keys(slugsTypes).forEach(k => delete slugsTypes[k]);
  const bib = bibliothequeRecettes, pris = new Map();
  Object.keys(bib.iconesObjets || {}).forEach(tid => {
    const t = bib.typesObjets[tid];
    let s = slugDossier(t && t.nom) || "type-" + tid;
    if (pris.has(s) && pris.get(s) !== tid) s += "-" + tid;
    pris.set(s, tid); slugsTypes[tid] = s;
    bib.iconesObjets[tid].forEach(i => { if (!sousParIcone.has(i)) sousParIcone.set(i, s); });
  });
}
const adresseIconeObjet = i => "https://api.dofusdb.fr/img/items/" + i + ".png";
function statutObjets(texte) { statutObjetsTexte = texte; const s = document.getElementById("images-objets-statut"); if (s) s.textContent = texte; }
function metiersProgressionImages(msg, debut, fin, quoi) {
  const pg = msg.page, f = pg && pg.total ? Math.min(1, ((pg.skip || 0) + (pg.data || []).length) / pg.total) : 0.5;
  statutObjets("Lecture des " + quoi + " du jeu : " + Math.round(100 * (debut + (fin - debut) * f)) + " %");
}
function listerObjetsJeu() {
  if (metiersOccupe()) { statutObjets("Un autre téléchargement est en cours : réessaie dans un instant."); return; }
  if (navigator.onLine === false) { statutObjets("Pas de connexion internet."); return; }
  metiersIcones = {}; metiersLus = 0; metiersIgnores = 0;
  statutObjets("Lecture de la liste des objets du jeu…");
  metiersLancer([["cotypes", "1"], ["cobjets", "1"]], finListeObjets);
}
function echecListeObjets(message) {
  metiersIcones = {};
  journaliser("Liste des objets : échec : " + message);
  statutObjets("Échec de la lecture des objets : " + message + " (la liste déjà enregistrée est conservée).");
}
function finListeObjets() {
  const bib = bibliothequeRecettes, ic = {};
  Object.keys(metiersIcones).forEach(t => { ic[t] = [...metiersIcones[t]].sort((a, b) => a - b); });
  metiersIcones = {};
  journaliser("Liste des objets : " + metiersLus + " objets lus, " + metiersIgnores + " ignorés, " + Object.keys(ic).length + " types");
  if (!Object.keys(ic).length) { statutObjets("Aucune icône exploitable (" + metiersLus + " objets lus, " + metiersIgnores + " ignorés) : la liste déjà enregistrée est conservée."); rafraichirCarteImages(); return; }
  bib.iconesObjets = ic;
  reconstruireSousDossiers();
  sauverBibliotheque(); sauver();
  rangerObjetsParType();
  const n = Object.values(ic).reduce((a, l) => a + l.length, 0);
  journaliser("Liste des objets : " + Object.keys(ic).length + " types, " + n + " icônes");
  statutObjets(Object.keys(ic).length + " types d'objets et " + n + " icônes répertoriés.");
  rafraichirCarteImages();
}
function rangerObjetsParType() {                              // déplace les images d'objets déjà téléchargées dans le dossier de leur type
  const paires = [];
  toutesAdressesImages().filter(u => /^https:\/\/api\.dofusdb\.fr\/img\/items\//.test(u)).forEach(u => {
    const c = cheminImage(u), plat = c.replace(/^([^/]+)\/[^/]+\/([^/]+)$/, "$1/$2");
    if (plat !== c) paires.push(plat + ">" + c);
  });
  for (let i = 0; i < paires.length; i += 2000) envoyer("images-sousrep:" + paires.slice(i, i + 2000).join("|"));
}
function adressesTypesCoches() {
  const bib = bibliothequeRecettes, urls = [];
  Object.keys(etat.imagesTypes).forEach(tid => { if (etat.imagesTypes[tid]) (bib.iconesObjets[tid] || []).forEach(i => urls.push(adresseIconeObjet(i))); });
  return urls;
}
const tailleLisible = o => o >= 1e9 ? (o / 1e9).toFixed(1).replace(".", ",") + " Go" : Math.max(1, Math.round(o / 1e6)) + " Mo";
function carteTypesObjets() {
  const bib = bibliothequeRecettes, bloc = el("details", "");
  bloc.open = supOuverts.has("*");
  bloc.addEventListener("toggle", () => { if (bloc.open) supOuverts.add("*"); else supOuverts.delete("*"); });
  bloc.append(el("summary", "", "Objets et équipements, par type (au choix)"));
  const st = el("p", "note", statutObjetsTexte); st.id = "images-objets-statut";
  const ids = Object.keys(bib.iconesObjets || {});
  const bLister = el("button", "bouton-petit", ids.length ? "Actualiser la liste des objets" : "Lister les objets du jeu"); bLister.type = "button";
  bLister.addEventListener("click", listerObjetsJeu);
  if (!ids.length) {
    bloc.append(el("p", "note", "Télécharge les icônes de tous les objets et équipements du jeu, rangées par type (Épée, Chapeau, Ressource…). Commence par lister les objets du jeu (une minute environ), puis coche les types voulus."), bLister, st);
    return bloc;
  }
  const groupes = {};
  ids.forEach(tid => { const t = bib.typesObjets[tid] || {}, g = t.sup || "Autres"; (groupes[g] = groupes[g] || []).push({ tid, nom: t.nom || "Type " + tid, n: bib.iconesObjets[tid].length }); });
  const total = el("span", "verif-detail"), bTel = el("button", "bouton-petit", "Télécharger la sélection"); bTel.type = "button";
  const majTotal = () => {
    const n = adressesTypesCoches().length;
    total.textContent = n ? n + " images · " + tailleLisible(n * OCTETS_PAR_ICONE) + " au plus (estimation)" : "aucun type coché";
    bTel.disabled = !n || document.getElementById("btn-images-monstres").disabled;
  };
  bTel.addEventListener("click", () => { const u = adressesTypesCoches(); lancerImagesMonstres(false, u, "objets-types", "images d'objets par type"); rafraichirCarteImages(); });
  const cases = [];
  const coche = (tid, v) => { if (v) etat.imagesTypes[tid] = 1; else delete etat.imagesTypes[tid]; };
  const liste = el("div", "");
  Object.keys(groupes).sort((a, b) => a.localeCompare(b, "fr")).forEach(g => {
    const d = el("details", ""); d.open = supOuverts.has(g);
    d.addEventListener("toggle", () => { if (d.open) supOuverts.add(g); else supOuverts.delete(g); });
    const lignes = groupes[g].sort((a, b) => a.nom.localeCompare(b.nom, "fr"));
    const cg = document.createElement("input"); cg.type = "checkbox";
    const nbG = lignes.reduce((a, x) => a + x.n, 0);
    const sm = el("summary", "", ""); sm.append(cg, document.createTextNode(" " + g + " · " + lignes.length + " type(s) · " + nbG + " images"));
    cg.addEventListener("click", e => e.stopPropagation());
    d.appendChild(sm);
    const cs = lignes.map(x => {
      const c = document.createElement("input"); c.type = "checkbox"; c.checked = !!etat.imagesTypes[x.tid];
      c.addEventListener("change", () => { coche(x.tid, c.checked); majGroupe(); majTotal(); sauver(); });
      const lab = el("label", "verif-ligne"); lab.style.display = "flex"; lab.style.gap = "8px"; lab.style.marginLeft = "18px";
      lab.append(c, el("span", "verif-nom", x.nom), el("span", "verif-detail", x.n + " images · " + (slugsTypes[x.tid] || "")));
      d.appendChild(lab);
      return { c, x };
    });
    const majGroupe = () => { const k = cs.filter(o => o.c.checked).length; cg.checked = k === cs.length; cg.indeterminate = k > 0 && k < cs.length; };
    cg.addEventListener("change", () => { cs.forEach(o => { o.c.checked = cg.checked; coche(o.x.tid, cg.checked); }); majGroupe(); majTotal(); sauver(); });
    majGroupe(); cases.push({ cg, cs });
    liste.appendChild(d);
  });
  const tout = el("button", "bouton-petit", "Tout cocher"), rien = el("button", "bouton-petit", "Tout décocher"); tout.type = rien.type = "button";
  const poser = v => { cases.forEach(o => { o.cs.forEach(p => { p.c.checked = v; coche(p.x.tid, v); }); o.cg.checked = v; o.cg.indeterminate = false; }); majTotal(); sauver(); };
  tout.addEventListener("click", () => poser(true)); rien.addEventListener("click", () => poser(false));
  const nTotal = ids.reduce((a, t) => a + bib.iconesObjets[t].length, 0);
  bloc.append(el("p", "note", ids.length + " types · " + nTotal + " images au total. Les images déjà présentes ne sont pas retéléchargées."), tout, rien, liste, total, bTel, bLister, st);
  majTotal();
  return bloc;
}

/* Diagnostic : une erreur dans un minuteur est journalisée avec sa trace (sans cela, le navigateur ne donne parfois que « Script error. ») */
(function () {
  const st = window.setTimeout;
  window.setTimeout = function (f, ...a) {
    if (typeof f !== "function") return st.call(window, f, ...a);
    return st.call(window, function () { try { return f.apply(this, arguments); } catch (err) { journaliser("Erreur (minuteur) : " + (err && err.stack ? err.stack : err)); } }, ...a);
  };
})();
