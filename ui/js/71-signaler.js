/* ═══ Rapports : signaler une erreur ou proposer un ajout, avec des captures ═══
   Une seule fenêtre pour tout Compagnon : bouton du menu (catégorie de la page ouverte), fiches, outils, fenêtre de chasse, bouton posé sur le jeu.
   Catégories, contrôles et texte envoyé : rapport-moteur.js, partagé avec le relais (POST /signaler), qui le poste dans le salon privé de l'auteur.
   Le joueur voit exactement ce qui part ; ni pseudo, ni personnage, ni progression. Il peut recadrer une capture ou y masquer une zone avant l'envoi. */
const SG_PAGES = { conseiller: "assistant", quetes: "quete", avis: "quete", donjons: "donjon", bestiaire: "monstre", defis: "donjon", objets: "objet", equipements: "equipement", panoplies: "equipement", equipement: "equipement", succes: "succes", titres: "succes", carte: "carte", metiers: "metier", forgemagie: "metier", elevage: "metier", general: "appli" };
const SG_COTE = 2560;         // plus grand côté d'une capture envoyée, en pixels
let sg = null;                // rapport en cours, gardé si la fenêtre est fermée par erreur : { r, caps: [toile | null], boite, dire, … }
let sgEnvoi = null;
/* de quoi on parle : seulement des noms du jeu */
function sgSujet(cat, x) {
  if (cat === "quete" && Number.isInteger(x)) { const r = suiviChercheQuete(x); return (r ? r.q.nom : "Quête") + " (n° " + x + ")"; }
  if (cat === "donjon" && Number.isInteger(x)) { const d = referentiel && referentiel.donjons.find(y => y.id === x); return (d ? d.nom : "Donjon") + " (n° " + x + ")"; }
  return String(x || "").slice(0, 160);
}
function sgPage() {
  const p = document.querySelector(".page.visible"), s = p && p.id === "encyclopedie" ? document.querySelector(".sous-page.visible") : p;
  return s ? SG_PAGES[s.id] || "" : "";
}
/* cat : une catégorie, ou le nom d'une page ; plus : { genre, indice, pos } */
function sgOuvrir(cat, x, plus) {
  cat = cat ? SG_PAGES[cat] || cat : sgPage();
  const sujet = sgSujet(cat, x), neuf = !sg || sujet || plus || (cat && cat !== sg.r.cat);
  if (neuf) sg = { r: { genre: "erreur", cat, sujet, indice: "", pos: null, texte: "", version: VERSION, ...plus }, posTexte: plus && plus.pos ? plus.pos.join(",") : "", caps: [null, null, null] };
  sgFormulaire();
}
/* demandé depuis une autre fenêtre (« rapport ») : la fenêtre principale passe devant */
function sgDepuisFenetre(a) {
  envoyer("recherche-lancer:barre-compagnon");
  if (!Object.hasOwn(RAPPORT.CATS, String(a.cat))) return;
  const ajout = a.genre === "ajout", indice = NOMS_INDICES.includes(a.indice) ? a.indice : "";
  sgOuvrir(a.cat, String(a.sujet || ""), { genre: ajout ? "ajout" : "erreur", indice });
}
const sgPresentes = () => sg.caps.map(c => !!c);

function sgFormulaire() {
  const { r } = sg, boite = objModale("Signaler ou proposer"), corps = el("div", "obj-form sg-form"), statut = el("p", "note obj-erreur"), pied = el("div", "obj-modale-pied");
  const genres = el("div", "sg-genres"), cat = document.createElement("select"), details = el("div", "sg-details"), texte = document.createElement("textarea"), caps = el("div", "sg-caps"), apercu = el("pre", "sg-apercu"), vu = document.createElement("details");
  statut.setAttribute("role", "status"); sg.boite = boite;
  sg.dire = t => { statut.textContent = t; };
  const montrer = () => { apercu.textContent = r.cat ? RAPPORT.texte(r, sgPresentes()) : "Choisis une catégorie pour voir le message."; };
  const champ = (nom, valeur, place, change, aide) => { const i = el("input", "saisie"); i.value = valeur; i.placeholder = place; i.autocomplete = "off"; i.addEventListener("input", () => { change(i.value); sg.dire(""); montrer(); }); return [objChamp(nom, i, aide), i]; };
  Object.entries({ erreur: "⚑ Quelque chose est faux", ajout: "＋ Je propose un ajout" }).forEach(([id, nom]) => {
    const b = boutonEncy(nom, () => { r.genre = id; adapter(); }, "sg-genre"); b.dataset.genre = id; genres.append(b);
  });
  genres.setAttribute("role", "group"); genres.setAttribute("aria-label", "Genre de rapport");
  cat.className = "saisie"; cat.append(new Option("Choisis une catégorie…", ""), ...Object.entries(RAPPORT.CATS).map(([id, c]) => new Option(c[0], id))); cat.value = r.cat;
  cat.addEventListener("change", () => { r.cat = cat.value; r.sujet = ""; adapter(); });
  texte.className = "saisie"; texte.rows = 3; texte.maxLength = RAPPORT.MAX_TEXTE; texte.value = r.texte;
  texte.addEventListener("input", () => { r.texte = texte.value; sg.dire(""); montrer(); });
  const champTexte = objChamp("Explications", texte);
  /* les questions suivent la catégorie et le genre */
  function adapter() {
    const indice = RAPPORT.indice(r), c = RAPPORT.CATS[r.cat];
    genres.querySelectorAll("button").forEach(b => { b.classList.toggle("actif", b.dataset.genre === r.genre); b.setAttribute("aria-pressed", b.dataset.genre === r.genre); });
    details.replaceChildren();
    if (r.cat === "chasse") {
      const [l, i] = champ("Nom de l'indice" + (indice ? "" : " (facultatif)"), r.indice, "Commence à écrire, puis choisis dans la liste", v => { r.indice = NOMS_INDICES.find(n => norm(n) === norm(v.trim())) || ""; i.classList.toggle("sg-faux", !!v.trim() && !r.indice); });
      const dl = document.createElement("datalist"); dl.id = "sg-indices"; dl.append(...NOMS_INDICES.map(n => new Option(n, n))); i.setAttribute("list", "sg-indices"); l.append(dl); details.append(l);
    } else r.indice = "";
    if (RAPPORT.POSITION.includes(r.cat)) {
      const [l, i] = champ(indice ? "Position où l'indice a été validé" : "Position (facultatif)", sg.posTexte, "-24,-36", v => { sg.posTexte = v; const p = RAPPORT.position(v); r.pos = p === undefined ? null : p; i.classList.toggle("sg-faux", p === undefined); }, indice ? "La carte où le jeu a accepté l'indice, affichée en haut à gauche du jeu." : "");
      details.append(l);
    } else { r.pos = null; sg.posTexte = ""; }
    if (r.cat && !["chasse", "appli", "autre"].includes(r.cat)) details.append(champ("De quoi s'agit-il ?", r.sujet, "Nom exact dans le jeu", v => { r.sujet = v.trim().slice(0, 160); })[0]);
    texte.placeholder = c ? c[r.genre === "ajout" ? 2 : 1] : "";
    champTexte.querySelector(".obj-champ-nom").textContent = indice ? "Précisions (facultatif)" : r.genre === "ajout" ? "Qu'est-ce que tu proposes ?" : "Qu'est-ce qui est faux ou incomplet ?";
    sg.dire(""); sg.peindre();
  }
  sg.peindre = () => { caps.replaceChildren(...sgCases()); montrer(); };
  const partir = boutonEncy("Envoyer", () => {
    const faux = corps.querySelector(".sg-faux"), souci = faux ? faux.getAttribute("list") ? "Choisis le nom de l'indice dans la liste." : "Écris la position comme ceci : -24,-36." : RAPPORT.probleme(r, sgPresentes());
    if (souci) { sg.dire(souci); if (faux) faux.focus(); return; }
    if (!pont) { sg.dire("L'envoi ne marche que depuis Compagnon."); return; }
    partir.disabled = true; sg.dire("Envoi…");
    const envoi = sgEnvoi = { dire: sg.dire, partir, sg };
    Promise.all(sg.caps.map(c => c ? sgEncoder(c) : null)).then(captures => envoyer("signaler:" + JSON.stringify({ ...r, captures }))).catch(() => { if (sgEnvoi === envoi) sgRecevoir({ ok: false, message: "Une capture n'a pas pu être préparée : retire-la, puis remets-la." }); });
  }, "bouton");
  vu.append(el("summary", "", "Voir exactement ce qui sera envoyé"), apercu);
  corps.append(genres, objChamp("Catégorie", cat), details, champTexte, el("div", "sg-zone-caps"), vu,
    el("p", "note", "Seuls ce message et tes captures partent, vers un salon privé lu par l'auteur de Compagnon : ni ton pseudo, ni tes personnages, ni ta progression. Masque les pseudos et le chat visibles sur tes captures."));
  corps.querySelector(".sg-zone-caps").append(el("span", "obj-champ-nom", "Captures"), caps, el("p", "note", "Dans le jeu, Windows + Maj + S copie une partie de l'écran ; ici, colle avec Ctrl + V. * = obligatoire."));
  pied.append(boutonEncy("Copier le texte", () => copierTexte(apercu.textContent).then(() => sg.dire("Texte copié.")), "bouton-petit", "Pour l'envoyer toi-même, par exemple sur le Discord"), el("span", "obj-espace"), boutonEncy("Annuler", () => { sg = null; objFermerModale(); }, "bouton-petit"), partir);
  const bas = el("div", "sg-bas"); bas.append(statut, pied); boite.append(corps, bas); adapter();
  setTimeout(() => { if (boite.isConnected) (r.cat ? texte : cat).focus(); }, 30);
}
function sgRecevoir(msg) {
  const e = sgEnvoi; sgEnvoi = null; if (!e) return;
  e.dire(msg.message || (msg.ok ? "Merci, c'est envoyé !" : "Envoi impossible pour l'instant."));
  e.partir.disabled = !!msg.ok;
  if (msg.ok && sg === e.sg) sg = null;
}

/* ── Captures : collées ou choisies, puis recadrées ou masquées ── */
function sgCases() {
  const noms = RAPPORT.captures(sg.r), exigees = RAPPORT.obligatoires(sg.r), prochaine = sg.caps.indexOf(null);
  return sg.caps.map((c, i) => {
    if (!c && i >= exigees && i !== prochaine) return null;              // une place libre à la fois, sauf celles exigées
    const d = el("div", "sg-cap"), nom = el("span", "sg-cap-nom", noms[i] + (i < exigees ? " *" : ""));
    if (c) {
      const img = document.createElement("img"); img.src = c.toDataURL("image/jpeg", .7); img.alt = noms[i];
      const b = el("div", "sg-cap-actions");
      b.append(boutonEncy("Recadrer / masquer", () => sgRetoucher(i), "bouton-petit"), boutonEncy("Retirer", () => { sg.caps[i] = null; sg.peindre(); }, "bouton-petit"));
      d.append(nom, img, b);
    } else {
      const f = document.createElement("input"); f.type = "file"; f.accept = "image/png,image/jpeg,image/webp,image/bmp"; f.hidden = true;
      f.addEventListener("change", () => { if (f.files[0]) sgAjouter(f.files[0], i); });
      d.classList.add("libre"); d.append(nom, boutonEncy("Choisir une image", () => f.click(), "bouton-petit"), el("small", "note", i === prochaine ? "ou Ctrl + V" : ""), f);
    }
    return d;
  }).filter(Boolean);
}
async function sgAjouter(fichier, i) {
  const s = sg; if (i < 0) { s.dire("Trois captures au plus : retires-en une d'abord."); return; }
  try {
    const b = await createImageBitmap(fichier), k = Math.min(1, SG_COTE / Math.max(b.width, b.height));
    if (Math.min(b.width, b.height) * k < 20) { s.dire("Cette image est trop petite."); return; }
    s.caps[i] = sgToile(b, 0, 0, b.width, b.height, k); s.dire("");
  } catch (_) { s.dire("Cette image n'a pas pu être lue."); return; }
  if (sg === s) s.peindre();
}
function sgToile(source, x, y, l, h, k = 1) {
  const t = document.createElement("canvas"); t.width = Math.round(l * k); t.height = Math.round(h * k);
  const c = t.getContext("2d"); c.fillStyle = "#fff"; c.fillRect(0, 0, t.width, t.height); c.drawImage(source, x, y, l, h, 0, 0, t.width, t.height); return t;
}
/* PNG si c'est léger (dessins nets), sinon JPEG de moins en moins lourd */
async function sgEncoder(toile) {
  for (const [type, q, k] of [["image/png"], ["image/jpeg", .92], ["image/jpeg", .8], ["image/jpeg", .75, .7], ["image/jpeg", .6, .5]]) {
    const t = k ? sgToile(toile, 0, 0, toile.width, toile.height, k) : toile, b = await new Promise(ok => t.toBlob(ok, type, q));
    if (b && b.size <= RAPPORT.MAX_IMAGE) return new Promise((ok, non) => { const f = new FileReader(); f.onload = () => ok(String(f.result).split(",")[1]); f.onerror = non; f.readAsDataURL(b); });
  }
  throw new Error("trop lourde");
}
document.addEventListener("paste", ev => {
  if (!sg || !sg.boite.isConnected || sg.retouche) return;
  const i = [...(ev.clipboardData ? ev.clipboardData.items : [])].find(x => x.type.startsWith("image/"));
  if (i) { ev.preventDefault(); sgAjouter(i.getAsFile(), sg.caps.indexOf(null)); }
});
/* retouche par-dessus le formulaire : on trace un rectangle, puis on garde seulement cette zone ou on la couvre */
function sgRetoucher(i) {
  const s = sg, voile = el("div", "sg-retouche"), cadre = el("div", "sg-toile"), zone = el("div", "sg-zone"), aide = el("p", "note", "Trace un rectangle sur l'image, puis choisis quoi en faire."), pied = el("div", "obj-modale-pied");
  let toile = s.caps[i], sel = null, depart = null;
  s.retouche = true;
  const place = () => {
    cadre.replaceChildren(toile, zone); zone.hidden = !sel; garder.disabled = couvrir.disabled = !sel;
    if (sel) Object.assign(zone.style, { left: sel[0] * 100 + "%", top: sel[1] * 100 + "%", width: (sel[2] - sel[0]) * 100 + "%", height: (sel[3] - sel[1]) * 100 + "%" });
  };
  const ici = ev => { const r = toile.getBoundingClientRect(), b = v => Math.min(1, Math.max(0, v)); return [b((ev.clientX - r.left) / r.width), b((ev.clientY - r.top) / r.height)]; };
  const px = () => { const x = Math.round(sel[0] * toile.width), y = Math.round(sel[1] * toile.height); return [x, y, Math.round(sel[2] * toile.width) - x, Math.round(sel[3] * toile.height) - y]; };
  const garder = boutonEncy("Garder cette zone", () => { const p = px(); if (p[2] < 20 || p[3] < 20) { aide.textContent = "Cette zone est trop petite."; return; } toile = sgToile(toile, ...p); sel = null; place(); }, "bouton-petit");
  const couvrir = boutonEncy("Masquer cette zone", () => { toile = sgToile(toile, 0, 0, toile.width, toile.height); const c = toile.getContext("2d"); c.fillStyle = "#222"; c.fillRect(...px()); sel = null; place(); }, "bouton-petit");
  const fermer = garde => { if (garde) s.caps[i] = toile; s.retouche = false; voile.remove(); if (garde) s.peindre(); };
  cadre.addEventListener("pointerdown", ev => { if (ev.button) return; ev.preventDefault(); cadre.setPointerCapture(ev.pointerId); depart = ici(ev); sel = null; place(); });
  cadre.addEventListener("pointermove", ev => { if (!depart) return; const p = ici(ev); sel = [Math.min(depart[0], p[0]), Math.min(depart[1], p[1]), Math.max(depart[0], p[0]), Math.max(depart[1], p[1])]; if (sel[2] - sel[0] < .005 || sel[3] - sel[1] < .005) sel = null; place(); });
  ["pointerup", "pointercancel"].forEach(t => cadre.addEventListener(t, () => { depart = null; }));
  voile.addEventListener("keydown", ev => { if (ev.key === "Escape") { ev.stopPropagation(); fermer(false); } });
  const depuis = s.caps[i];
  pied.append(garder, couvrir, boutonEncy("Recommencer", () => { toile = depuis; sel = null; place(); }, "bouton-petit"), el("span", "obj-espace"), boutonEncy("Annuler", () => fermer(false), "bouton-petit"), boutonEncy("Garder l'image", () => fermer(true), "bouton"));
  voile.append(aide, cadre, pied); s.boite.parentElement.append(voile); place(); pied.lastChild.focus();
}

const sgBouton = (cat, x, classe) => boutonEncy("⚑ Signaler ou proposer", () => sgOuvrir(cat, typeof x === "function" ? x() : x), classe || "as-lien sg-bouton", "Prévenir l'auteur de Compagnon qu'une information est fausse, ou proposer un ajout");
document.getElementById("btn-rapport").addEventListener("click", () => sgOuvrir());
