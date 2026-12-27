let versionImagesMonstres = 1;
/* Images du jeu : « dofus:<genre>/<nom> » (publiées par dofusdude, voir src-tauri/src/paquets.rs), lues dans assets\images ; téléchargées une seule fois, à la demande.
   Les données des anciennes versions gardent une adresse complète (« https://…/img/<genre>/<nom>.png ») : elle désigne la même image, lue ici, jamais en ligne. */
const estImageMonstre = u => typeof u === "string" && !!cleImage(u);
const cleImage = u => { const m = u.match(/^(?:dofus:|https:\/\/[^/]+\/img\/)([A-Za-z0-9_-]+)\/([A-Za-z0-9_-]+)(?:\.png(?:\?.*)?)?$/); return m ? [m[1], m[2]] : null; };
/* seules les icônes d'objets existent une par une en ligne ; les autres images arrivent par archives entières (les objets aussi avec « Tout sur le PC ») */
const imageDirecte = u => { const c = cleImage(u); return c && c[0] === "items" ? "https://api.dofusdu.de/dofus3/v1/img/item/" + c[1] + "-128.png" : ""; };
let reseauHsDepuis = 0;                                       // date du dernier échec réseau constaté (0 = aucun)
const enLigne = () => navigator.onLine !== false && (!reseauHsDepuis || Date.now() - reseauHsDepuis > 5 * 60000);
function majEtatReseau() { document.body.classList.toggle("hors-ligne", !enLigne()); }
window.addEventListener("online", () => { reseauHsDepuis = 0; majEtatReseau(); demanderImagesAbsentes(); });
window.addEventListener("offline", majEtatReseau);
const imagesAttendues = [];                                   // {img, u, echec} : images absentes en local, en attente de téléchargement
const imagesTentees = new Set();                              // adresses déjà demandées pendant cette session : on ne redemande pas
let demandeImagesEnCours = null;                              // "demande" pendant un téléchargement silencieux
function chargerImage(img, u, echec) {
  // copie locale d'abord ; si elle manque : lue en ligne sans la garder (objets) (mode « En ligne ») ou téléchargée une seule fois (autres modes), sinon image de remplacement
  if (!u) { echec(); return; }
  if (!estImageMonstre(u)) { if (enLigne()) { img.addEventListener("error", echec); img.src = u; } else echec(); return; }
  img.addEventListener("error", () => {
    const c = cheminImage(u), alt = [], plat = c.replace(/^([^/]+)\/[^/]+\/([^/]+)$/, "$1/$2");
    if (plat !== c) alt.push(RACINE_ASSETS + "images/" + plat + ".png");                // objet pas encore rangé dans le dossier de son type
    alt.push(RACINE_ASSETS + "monstres/" + empreinteImage(u) + ".png");                  // ancien rangement (images pas encore déplacées)
    const k = Number(img.dataset.ancien || 0);
    if (k < alt.length) { img.dataset.ancien = k + 1; img.src = alt[k]; return; }
    const directe = etat.imagesMode === "ligne" && imageDirecte(u);
    if (directe) {
      if (img.dataset.distant || !enLigne()) { echec(); return; }
      img.dataset.distant = "1"; img.src = directe; return;
    }
    const absente = etat.imagesAbsentes[u] && donneesAJour(etat.imagesAbsentes[u]);   // déjà constatée absente du site : on ne la redemande pas à chaque lancement
    if (imagesTentees.has(u) || absente || !enLigne()) { echec(); return; }      // une panne ou un refus temporaire ne la compte pas comme absente : noterAbsentes s'en charge (404)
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
  if (demandeImagesEnCours) { minuteurDemande = setTimeout(demanderImagesAbsentes, 1500); return; }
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
    delete a.img.dataset.ancien;
    if (a.img.isConnected) a.img.src = imageLocale(a.u);
  });
  imagesAttendues.push(...restantes);
  if (mode === "outil") { syncOutil(); outilsLancerImages(); }
  if (mode === "tout") imgToutLotFini(msg); else if (imgTout) setTimeout(imgToutSuite, 50);
  if (imagesAttendues.length) planifierDemandeImages();
}
function empreinteImage(u) {
  let h = 2166136261;
  for (let i = 0; i < u.length; i++) { h ^= u.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; }
  return h.toString(16).padStart(8, "0");
}
/* Rangement des images : assets\images\<catégorie>\<nom>.png (monstres, objets, succes, quetes, challenges…). Le nom est celui de l'image dans le jeu (son numéro), ce qui rend la recherche locale simple ;
   les images sans numéro (rendus de monstres) prennent une empreinte de leur adresse. Les sous-dossiers (types d'objets) viendront s'insérer entre la catégorie et le nom. */
const DOSSIERS_IMAGES = { monsters: "monstres", items: "objets", achievements: "succes", quests: "quetes", challenges: "challenges", jobs: "metiers", spells: "sorts", npcs: "pnj", mounts: "montures", breeds: "classes", ornaments: "ornements", stats: "stats", carac: "carac" };
const cheminsImages = new Map();
const sousParIcone = new Map();                               // numéro d'icône d'objet → dossier de son type (ex. « epee »)
function dossierImage(u) {
  const m = cleImage(u);
  if (m) return DOSSIERS_IMAGES[m[0].toLowerCase()] || m[0].toLowerCase();
  return "divers";
}
function cheminImage(u) {
  let c = cheminsImages.get(u);
  if (c) return c;
  const n = cleImage(u);
  const nom = n ? n[1] : "x-" + empreinteImage(u);
  const sous = n && dossierImage(u) === "objets" ? sousParIcone.get(Number(n[1])) : "";
  c = dossierImage(u) + "/" + (sous ? sous + "/" : "") + nom;
  cheminsImages.set(u, c);
  return c;
}
function imageLocale(u) { return estImageMonstre(u) ? RACINE_ASSETS + "images/" + cheminImage(u) + ".png?v=" + versionImagesMonstres : u; }
/* pour les fenêtres annexes : copie locale d'abord, puis l'original en ligne (objets) ; pour les autres genres, l'archive est installée si elle manque, une demande par genre et par session */
const paquetsDemandes = new Set();
function sourcesImage(u) {
  if (!u) return [];
  if (!estImageMonstre(u)) return [u];
  const c = cleImage(u), directe = imageDirecte(u);
  if (c && !directe && !paquetsDemandes.has(c[0])) { paquetsDemandes.add(c[0]); envoyer("images-paquets:" + c[0]); }
  return [imageLocale(u), directe && RACINE_ASSETS + "images/objets/" + c[1] + ".png", directe].filter((x, i, l) => x && l.findIndex(y => y && y.split("?")[0] === x.split("?")[0]) === i);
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
/* Retour d'un lot demandé par l'affichage, par un outil ou par « Tout sur le PC » : c'est l'appelant qui montre la progression */
function recevoirImagesMonstres(msg) { if (demandeImagesEnCours && msg.fin) finDemandeImages(msg); }

/* ── Rangement des anciennes images (assets\monstres → assets\images\<catégorie>) ──
   Les images déjà téléchargées sont déplacées, pas retéléchargées ; en attendant, l'ancien emplacement reste lu en secours. */
const toutesAdressesImages = () => imagesDans([referentiel, referentielQuetes, bibliothequeRecettes, etat]);
function imagesDans(objets) {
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
  objets.forEach(marche);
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
   Pour les bibliothèques qui connaissent déjà le type de chaque icône (versions jusqu'à la 2.2.1) ; sinon, assets\images\objets\<numéro>.png. */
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

/* Diagnostic : une erreur dans un minuteur est journalisée avec sa trace (sans cela, le navigateur ne donne parfois que « Script error. ») */
(function () {
  const st = window.setTimeout;
  window.setTimeout = function (f, ...a) {
    if (typeof f !== "function") return st.call(window, f, ...a);
    return st.call(window, function () { try { return f.apply(this, arguments); } catch (err) { journaliser("Erreur (minuteur) : " + (err && err.stack ? err.stack : err)); } }, ...a);
  };
})();
