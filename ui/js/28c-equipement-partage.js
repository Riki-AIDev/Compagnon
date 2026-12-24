/* ═══ Équipement : partage par code et import depuis une capture ═══ */
/* ── Partage : code texte à copier-coller ── */
const PREFIXE_STUFF = "COMPAGNON-STUFF:";
function codeStuff(s) {
  const o = { v: 1, n: s.nom, l: s.niveau, j: s.jet, b: s.base, p: s.parcho, o: s.objets, c: s.classe, x: s.exos, f: s.fm, t: s.note };
  return PREFIXE_STUFF + btoa(unescape(encodeURIComponent(JSON.stringify(o))));
}
function importerCodeStuff(texte) {
  try {
    const brut = String(texte || "").trim().replace(/^COMPAGNON-STUFF:/i, "");
    const o = JSON.parse(decodeURIComponent(escape(atob(brut))));
    const [s] = normaliserStuffs([{ id: uid(), nom: o.n, niveau: o.l, jet: o.j, base: o.b, parcho: o.p, objets: o.o, classe: o.c, exos: o.x, fm: o.f, note: o.t }]);
    if (!s) throw new Error("vide");
    stuffsListe().push(s); etat.stuffActif = s.id; sauver(); afficherEquipement();
    const inconnus = Object.values(s.objets).filter(id => !eqObjet(id)).length;
    equipStatut("Stuff « " + s.nom + " » importé" + (inconnus ? " (" + inconnus + " objet(s) inconnu(s) des données : mets à jour les équipements)" : "") + ".");
  } catch (_) { equipStatut("Ce code n'est pas un stuff Compagnon valide."); }
}
function stuffVersAtelier(s) {
  const ids = [...new Set(Object.values(s.objets))];
  if (!ids.length) { equipStatut("Ce stuff est vide."); return; }
  if (typeof metiersOccupe === "function" && metiersOccupe()) { equipStatut("Un téléchargement est en cours : réessaie dans un instant."); return; }
  ids.forEach(id => metiersAjouter(id, 1));
  equipStatut(ids.length + " objet(s) ajouté(s) à la liste de l'Atelier (les objets sans recette y seront signalés).");
}
function equipDemanderTexte(titre, valeur, ok, long) {
  const fond = el("div", "presentation eq-modale");
  const boite = el("div", "carte eq-modale-boite");
  const champ = document.createElement(long ? "textarea" : "input");
  champ.value = valeur; champ.className = "eq-modale-champ";
  const valider = el("button", "bouton", "Valider"), annuler = el("button", "bouton-petit", "Annuler");
  valider.type = annuler.type = "button";
  const fermer = () => fond.remove();
  valider.addEventListener("click", () => { const v = champ.value.trim(); fermer(); if (v) ok(v); });
  annuler.addEventListener("click", fermer);
  champ.addEventListener("keydown", ev => { if (ev.key === "Enter" && !long) valider.click(); if (ev.key === "Escape") fermer(); });
  const actions = el("div", "eq-modale-actions"); actions.append(annuler, valider);
  boite.append(el("h2", "", titre), champ, actions);
  fond.appendChild(boite);
  document.body.appendChild(fond);
  champ.focus(); if (!long) champ.select();
}

/* ── Import d'un stuff depuis le jeu : une capture de la fiche d'équipement (collée, choisie ou prise par la pastille) ──
   La reconnaissance (repérage des cases, comparaison des icônes) est faite par Compagnon sur cette seule image. */
const EQ_CAT_RECO = { chapeau: "chapeau", cape: "cape", arme: "arme", bouclier: "bouclier", familier: "familier", amulette: "amulette", anneau: "anneau", ceinture: "ceinture", bottes: "bottes", dofus: "dofus" };
let eqImport = null;           // {fond, boite, statut, zone, canvas, coller}
function ouvrirImportJeu() {
  if (!bibliothequeEquip || eqImport) return;
  const fond = el("div", "presentation eq-modale"), boite = el("div", "carte eq-import");
  const fermer = boutonEq("✕", "Fermer", fermerImportJeu, "eq-import-fermer");
  const etapes = el("ol", "eq-import-etapes");
  [["Dans le jeu, ouvre ton ", "inventaire", " (ou l'onglet Équipement du profil d'un joueur)."],
   ["Fais une capture : ", "Win + Maj + S", " puis colle-la ici avec Ctrl + V, ou choisis une image, ou utilise la pastille."],
   ["Vérifie les objets reconnus, puis crée le stuff.", "", ""]].forEach(([a, b, c]) => { const li = el("li", ""); li.append(document.createTextNode(a)); if (b) li.appendChild(el("strong", "", b)); li.append(document.createTextNode(c)); etapes.appendChild(li); });
  const fichier = document.createElement("input"); fichier.type = "file"; fichier.accept = "image/*"; fichier.hidden = true;
  fichier.addEventListener("change", () => { if (fichier.files[0]) importerImageJeu(fichier.files[0]); fichier.value = ""; });
  const choisir = boutonEq("Choisir une image…", "Une capture d'écran enregistrée sur ton PC", () => fichier.click());
  const pastille = boutonEq(reglages.pastille ? "Capturer avec la pastille" : "Afficher la pastille et capturer", "Clique ensuite sur la pastille, au-dessus de la fenêtre du jeu", () => {
    if (!reglages.pastille) envoyer("pastille:1");
    envoyer("equip-capture-armer:1");
    statutImportJeu("Clique sur la fenêtre du jeu (fiche d'équipement ouverte), puis sur la pastille.");
  });
  const actions = el("div", "eq-import-actions"); actions.append(el("span", "eq-import-coller", "Ctrl + V pour coller une capture"), choisir, pastille, fichier);
  const statut = el("p", "note eq-import-statut"), zone = el("div", "eq-import-zone");
  boite.append(fermer, el("h2", "", "Importer un stuff depuis le jeu"), etapes, actions, statut, zone);
  fond.appendChild(boite);
  fond.addEventListener("mousedown", ev => { if (ev.target === fond) fermerImportJeu(); });
  document.body.appendChild(fond);
  const coller = ev => {
    const it = [...(ev.clipboardData ? ev.clipboardData.items : [])].find(i => i.type.startsWith("image/"));
    if (!it) { statutImportJeu("Le presse-papiers ne contient pas d'image : fais d'abord une capture (Win + Maj + S)."); return; }
    ev.preventDefault(); importerImageJeu(it.getAsFile());
  };
  const clavier = ev => { if (ev.key === "Escape") fermerImportJeu(); };
  document.addEventListener("paste", coller); document.addEventListener("keydown", clavier);
  eqImport = { fond, statut, zone, coller, clavier, canvas: null };
}
function fermerImportJeu() {
  if (!eqImport) return;
  envoyer("equip-capture-armer:0");
  document.removeEventListener("paste", eqImport.coller); document.removeEventListener("keydown", eqImport.clavier);
  eqImport.fond.remove(); eqImport = null;
}
function statutImportJeu(t, ko) { if (eqImport) { eqImport.statut.textContent = t; eqImport.statut.classList.toggle("ko", !!ko); } }
// toute image (collée, fichier, pastille) est redessinée en PNG : c'est ce format que lit la reconnaissance
function importerImageJeu(source) {
  if (!eqImport) return;
  statutImportJeu("Lecture de l'image…");
  const img = new Image();
  img.onload = () => {
    const c = document.createElement("canvas"); c.width = img.naturalWidth; c.height = img.naturalHeight;
    c.getContext("2d").drawImage(img, 0, 0);
    if (typeof source !== "string") URL.revokeObjectURL(img.src);
    eqImport.canvas = c;
    const png = c.toDataURL("image/png").split(",")[1];
    eqImport.zone.replaceChildren();
    statutImportJeu("Recherche de la fiche d'équipement sur l'image…");
    envoyer("equip-reconnaitre:" + JSON.stringify({ img: png, cand: candidatsReconnaissance() }));
  };
  img.onerror = () => statutImportJeu("Image illisible.", true);
  img.src = typeof source === "string" ? "data:image/png;base64," + source : URL.createObjectURL(source);
}
// icônes à comparer pour chaque catégorie d'emplacement : [chemin local de l'icône, adresse DofusDB, objets qui l'utilisent]
function candidatsReconnaissance() {
  const parCat = {};
  Object.entries(bibliothequeEquip.objets).forEach(([id, o]) => {
    const cat = eqCategorie(o); if (!cat || !o.img || !estImageMonstre(o.img)) return;
    const c = parCat[EQ_CAT_RECO[cat]] = parCat[EQ_CAT_RECO[cat]] || new Map();
    const rel = cheminImage(o.img);
    if (!c.has(rel)) c.set(rel, [rel, o.img, []]);
    c.get(rel)[2].push(Number(id));
  });
  const r = {}; Object.entries(parCat).forEach(([k, m]) => { r[k] = [...m.values()]; });
  return r;
}
function recevoirImageStuff(msg) {
  if (!eqImport) return;
  if (!msg.ok) { statutImportJeu(msg.message || "Capture impossible.", true); return; }
  importerImageJeu(msg.img);
}
function recevoirEtapeReco(msg) { statutImportJeu(msg.texte || ""); }
function recevoirReco(msg) {
  if (!eqImport) return;
  if (!msg.ok) { statutImportJeu(msg.message || "Reconnaissance impossible.", true); return; }
  const parSlot = {}; (msg.cases || []).forEach(c => { parSlot[c.slot] = c; });
  const reconnus = (msg.cases || []).filter(c => !c.vide && c.sur).length;
  statutImportJeu(reconnus + " objet" + (reconnus > 1 ? "s" : "") + " reconnu" + (reconnus > 1 ? "s" : "") + ". Vérifie chaque ligne : les cases incertaines sont laissées vides, choisis l'objet dans la liste si besoin.");
  const table = el("div", "eq-import-liste"), choix = {};
  EQ_EMPLACEMENTS.forEach(e => {
    const c = parSlot[e.id]; if (!c) return;
    const ligne = el("div", "eq-import-ligne" + (c.vide ? " vide" : c.sur ? " sur" : " incertain"));
    // aperçu de la case capturée
    const apercu = document.createElement("canvas"); apercu.width = apercu.height = 44; apercu.className = "eq-import-apercu";
    if (eqImport.canvas) apercu.getContext("2d").drawImage(eqImport.canvas, c.x, c.y, c.s, c.s, 0, 0, 44, 44);
    const sel = document.createElement("select"); sel.className = "eq-import-select";
    sel.appendChild(new Option("— Vide —", ""));
    const ids = []; (c.propositions || []).forEach(p => (p.ids || []).forEach(id => { if (eqObjet(id) && !ids.includes(id)) ids.push(id); }));
    ids.forEach(id => { const o = eqObjet(id); sel.appendChild(new Option(o.n + " · niv. " + o.l, id)); });
    if (!c.vide && c.sur && ids.length) {
      // plusieurs objets partagent parfois la même icône : le plus haut niveau d'abord
      const memeIcone = (c.propositions[0].ids || []).filter(eqObjet).sort((a, b) => eqObjet(b).l - eqObjet(a).l);
      sel.value = String(memeIcone[0] || ids[0]);
    }
    const etiquette = el("span", "eq-import-etat", c.vide ? "vide" : c.sur ? "reconnu" : "à vérifier");
    const icone = el("span", "eq-import-icone");
    const majIcone = () => { const o = eqObjet(Number(sel.value)); icone.replaceChildren(o ? iconeObjet(o.img) : el("span", "", "—")); choix[e.id] = Number(sel.value) || 0; };
    sel.addEventListener("change", majIcone); majIcone();
    ligne.append(el("span", "eq-import-nom", nomSlot(e.id)), apercu, el("span", "eq-import-fleche", "→"), icone, sel, etiquette);
    table.appendChild(ligne);
  });
  const creer = boutonEq("Créer le stuff", "Ajoute un nouveau stuff avec ces objets", () => {
    const objets = {}; Object.entries(choix).forEach(([slot, id]) => { if (id) objets[slot] = id; });
    const s = normaliserStuffs([{ nom: "Stuff importé du jeu", niveau: stuffActif().niveau, classe: stuffActif().classe, objets }])[0];
    stuffsListe().push(s); etat.stuffActif = s.id; sauver();
    fermerImportJeu(); afficherEquipement();
    equipStatut("Stuff importé : " + Object.keys(objets).length + " objet(s). Pense à régler le niveau, la classe et les caractéristiques de base.");
  }, "bouton");
  const bas = el("div", "eq-import-bas"); bas.appendChild(creer);
  eqImport.zone.replaceChildren(table, bas);
}
