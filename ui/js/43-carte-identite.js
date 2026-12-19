/* ═══ Carte d'identité d'un personnage (page du menu) ═══
   Une image à montrer aux autres (Discord, forum…) : classe, niveau, serveur, points et avancement des succès, Dofus obtenus, compteurs.
   Elle est dessinée sur un canvas : l'aperçu est l'image elle-même. « Copier l'image » la met dans le presse-papiers,
   « Enregistrer » l'envoie à Rust (carte-enregistrer:<nom>|<png en base64>), qui ouvre la boîte d'enregistrement.
   Rien n'est envoyé ailleurs. Réglages : etat.carteId = { perso, serveur, fond, voir: { compteurs, succes, categories, dofus } }. */
const CID_L = 1200, CID_H = 675;
const CID_PARTIES = [["compteurs", "Donjons, quêtes et monstres"], ["succes", "Points de succès"], ["categories", "Succès par catégorie"], ["dofus", "Dofus obtenus"]];
const CID_FONDS = [["classe", "Couleur de la classe"], ["nuit", "Nuit"], ["theme", "Thème de l'appli"]];
const CID_POLICE = '"Segoe UI", system-ui, sans-serif';
let cidDom = null, cidTirage = 0;
const cidImages = new Map();             // adresse → Promise<Image | null>, gardées pendant la séance

const cidReglages = () => etat.carteId || (etat.carteId = { perso: "", serveur: "", fond: "classe", voir: { compteurs: true, succes: true, categories: true, dofus: true } });
function cidPerso() {
  const r = cidReglages();
  return etat.groupe.find(p => p.id === r.perso) || persoReference() || null;
}

/* ── Les chiffres, calculés pour le personnage choisi (le personnage de référence est prêté le temps du calcul) ── */
function cidAvec(id, f) {
  const avant = etat.referenceId;
  etat.referenceId = id;
  if (typeof oublierPoints === "function") oublierPoints();
  try { return f(); } finally { etat.referenceId = avant; if (typeof oublierPoints === "function") oublierPoints(); }
}
function cidStats(p) {
  return cidAvec(p.id, () => {
    const s = {};
    try {
      if (referentiel && referentiel.donjons.length) { const d = referentiel.donjons; s.donjons = [d.filter(x => progressionDonjon(x).completTotal).length, d.length]; }
    } catch (e) { /* données des donjons incomplètes */ }
    try {
      if (referentielQuetes) {
        const b = bilanQuetes(); if (b.nbSucces) s.quetes = [b.succesFinis, b.nbSucces];
        const tous = (referentielQuetes.monstres || []).flatMap(c => c.succes);
        if (tous.length) s.monstres = [tous.filter(successMonstresFait).length, tous.length];
      }
    } catch (e) { /* données des quêtes incomplètes */ }
    try {
      if (ency && ency.succes) {
        const g = encyGroupesSucces().filter(x => !succesAPart({ groupe: x.nom }) && x.total);
        s.categories = g.map(x => ({ nom: x.nom, faits: x.faits, total: x.total }));
        s.succes = [g.reduce((n, x) => n + x.faits, 0), g.reduce((n, x) => n + x.total, 0)];
        s.points = pointsSucces();
        if (referentielQuetes) s.dofus = routeCalculer().ordre.filter(n => n.genre === "dofus").map(n => ({ nom: n.d.nom, img: n.d.img, fait: routeFait(n) }));
      }
    } catch (e) { /* Encyclopédie incomplète */ }
    return s;
  });
}

/* ── Images (dossier local d'abord, puis DofusDB ; les deux autorisent le dessin dans un canvas) ── */
function cidImage(sources) {
  const l = sources.filter(Boolean), cle = l.join("|");
  if (!cle) return Promise.resolve(null);
  if (!cidImages.has(cle)) cidImages.set(cle, new Promise(ok => {
    const essai = () => {
      if (!l.length) { ok(null); return; }
      const im = new Image();
      im.crossOrigin = "anonymous";
      im.onload = () => ok(im);
      im.onerror = essai;
      im.src = l.shift();
    };
    essai();
  }));
  return cidImages.get(cle);
}
const cidImageClasse = c => c ? cidImage(["img/classes/" + c.id + ".png", RACINE_ASSETS + "classes/" + c.id + ".png"]) : Promise.resolve(null);
const cidImageObjet = u => cidImage(typeof sourcesImage === "function" ? sourcesImage(u) : [u]);

/* ── Couleurs ── */
function cidMelange(a, b, t) {
  const h = x => { const m = String(x).trim().match(/^#?([\da-f]{6})$/i); const n = m ? parseInt(m[1], 16) : 0x8a7a5a; return [n >> 16, (n >> 8) & 255, n & 255]; };
  const x = h(a), y = h(b);
  return "rgb(" + x.map((v, i) => Math.round(v + (y[i] - v) * t)).join(",") + ")";
}
function cidPalette(fond, c) {
  const couleur = (c && c.couleur) || "#8a7a5a";
  if (fond === "theme") {
    const st = getComputedStyle(document.body), v = (n, d) => (st.getPropertyValue(n) || "").trim() || d;
    return { fond1: v("--surf", "#f4ead5"), fond2: v("--field", "#efe2c6"), panneau: "rgba(127,127,127,.10)", ink: v("--ink", "#2b2216"), muted: v("--muted", "#7a6a52"), accent: v("--accent", "#a0522d"), ligne: v("--line2", "#cdbb97"), vide: "rgba(127,127,127,.22)" };
  }
  if (fond === "nuit") return { fond1: "#1b1f2a", fond2: "#10131a", panneau: "rgba(255,255,255,.06)", ink: "#eef1f7", muted: "#9aa3b5", accent: cidMelange(couleur, "#ffffff", .35), ligne: "rgba(255,255,255,.12)", vide: "rgba(255,255,255,.10)" };
  return { fond1: cidMelange(couleur, "#000000", .35), fond2: cidMelange(couleur, "#000000", .78), panneau: "rgba(0,0,0,.22)", ink: "#fbf6ec", muted: "rgba(251,246,236,.72)", accent: cidMelange(couleur, "#ffe9b0", .55), ligne: "rgba(255,255,255,.16)", vide: "rgba(255,255,255,.14)" };
}

/* ── Dessin ── */
function cidRect(g, x, y, l, h, r) {
  g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + l, y, x + l, y + h, r); g.arcTo(x + l, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + l, y, r); g.closePath();
}
function cidTexte(g, t, x, y, taille, poids, couleur, largeurMax, aligne) {
  let n = taille;
  g.font = poids + " " + n + "px " + CID_POLICE;
  while (largeurMax && n > 10 && g.measureText(t).width > largeurMax) { n -= 1; g.font = poids + " " + n + "px " + CID_POLICE; }
  g.fillStyle = couleur; g.textAlign = aligne || "left"; g.textBaseline = "alphabetic";
  g.fillText(t, x, y);
}
function cidJauge(g, x, y, l, h, part, P) {
  cidRect(g, x, y, l, h, h / 2); g.fillStyle = P.vide; g.fill();
  if (part > 0) { cidRect(g, x, y, Math.max(h, l * Math.min(1, part)), h, h / 2); g.fillStyle = P.accent; g.fill(); }
}
const cidNombre = n => Number(n || 0).toLocaleString("fr-FR").replace(/\s/g, " ");
const cidPct = (a, b) => b ? Math.floor(a * 100 / b) : 0;

async function cidDessiner(canvas, p, s, r) {
  const c = classeDe(p.classe), P = cidPalette(r.fond, c), g = canvas.getContext("2d"), v = r.voir;
  const [imClasse, ...imDofus] = await Promise.all([cidImageClasse(c), ...((v.dofus && s.dofus) || []).map(d => cidImageObjet(d.img))]);
  canvas.width = CID_L; canvas.height = CID_H;
  g.clearRect(0, 0, CID_L, CID_H);

  /* fond et cadre */
  const deg = g.createLinearGradient(0, 0, CID_L, CID_H);
  deg.addColorStop(0, P.fond1); deg.addColorStop(1, P.fond2);
  cidRect(g, 0, 0, CID_L, CID_H, 36); g.fillStyle = deg; g.fill();
  g.save(); cidRect(g, 0, 0, CID_L, CID_H, 36); g.clip();
  g.globalAlpha = .05; g.fillStyle = P.ink;                               // grand cercle décoratif derrière le médaillon
  g.beginPath(); g.arc(150, 130, 330, 0, Math.PI * 2); g.fill(); g.globalAlpha = 1; g.restore();
  cidRect(g, 14, 14, CID_L - 28, CID_H - 28, 26); g.strokeStyle = P.ligne; g.lineWidth = 2; g.stroke();

  /* médaillon de la classe */
  const mx = 140, my = 138, mr = 86;
  g.save(); g.beginPath(); g.arc(mx, my, mr, 0, Math.PI * 2); g.fillStyle = (c && c.couleur) || "#8a7a5a"; g.fill(); g.clip();
  if (imClasse) { const k = Math.max(2 * mr / imClasse.width, 2 * mr / imClasse.height), l = imClasse.width * k, h = imClasse.height * k; g.drawImage(imClasse, mx - l / 2, my - h / 2, l, h); }
  else { g.font = "80px " + CID_POLICE; g.textAlign = "center"; g.textBaseline = "middle"; g.fillStyle = "#fff"; g.fillText(c ? c.symbole : "?", mx, my + 4); }
  g.restore();
  g.beginPath(); g.arc(mx, my, mr + 3, 0, Math.PI * 2); g.strokeStyle = P.accent; g.lineWidth = 6; g.stroke();

  /* nom, classe, niveau, serveur */
  const droiteTete = v.succes && s.points !== undefined ? 820 : CID_L - 60;
  cidTexte(g, p.nom || "Sans nom", 262, 112, 60, "800", P.ink, droiteTete - 282);
  const niv = Number(p.niveau) || 1, omega = niv >= 200 && Number(p.omega) ? " · Oméga " + Number(p.omega) : "";
  cidTexte(g, (c ? c.nom + " · " : "") + "Niveau " + niv + omega, 264, 158, 30, "600", P.accent, droiteTete - 284);
  const serveur = String(r.serveur || "").trim();
  if (serveur) cidTexte(g, "Serveur " + serveur, 264, 198, 24, "500", P.muted, droiteTete - 284);

  /* points de succès, en haut à droite */
  if (v.succes && s.points !== undefined) {
    cidRect(g, 850, 52, 300, 168, 22); g.fillStyle = P.panneau; g.fill();
    cidTexte(g, cidNombre(s.points), 1000, 128, 58, "800", P.ink, 270, "center");
    cidTexte(g, "points de succès", 1000, 160, 22, "600", P.muted, 270, "center");
    if (s.succes) {
      cidJauge(g, 880, 180, 240, 10, s.succes[1] ? s.succes[0] / s.succes[1] : 0, P);
      cidTexte(g, cidNombre(s.succes[0]) + " / " + cidNombre(s.succes[1]) + " succès (" + cidPct(s.succes[0], s.succes[1]) + " %)", 1000, 211, 17, "500", P.muted, 270, "center");
    }
  }

  /* compteurs */
  let y = 250;
  const compteurs = v.compteurs ? [["Donjons", s.donjons], ["Succès de quêtes", s.quetes], ["Succès de monstres", s.monstres]].filter(x => x[1]) : [];
  if (compteurs.length) {
    const esp = 20, l = (CID_L - 100 - esp * (compteurs.length - 1)) / compteurs.length;
    compteurs.forEach(([nom, [a, b]], i) => {
      const x = 50 + i * (l + esp);
      cidRect(g, x, y, l, 84, 18); g.fillStyle = P.panneau; g.fill();
      cidTexte(g, nom, x + 22, y + 31, 20, "600", P.muted, l - 150);
      cidTexte(g, cidPct(a, b) + " %", x + l - 22, y + 31, 20, "700", P.accent, 120, "right");
      cidTexte(g, cidNombre(a) + " / " + cidNombre(b), x + 22, y + 66, 30, "800", P.ink, l / 2);
      cidJauge(g, x + l / 2 + 10, y + 55, l / 2 - 32, 10, b ? a / b : 0, P);
    });
    y += 84 + 20;
  }

  /* bas : catégories de succès et Dofus, côte à côte (ou seuls sur toute la largeur) */
  const blocs = [v.categories && s.categories && s.categories.length ? "categories" : "", v.dofus && s.dofus && s.dofus.length ? "dofus" : ""].filter(Boolean);
  const bas = CID_H - 62, hauteur = bas - y;
  let x = 50;
  blocs.forEach((b, i) => {
    const l = blocs.length === 1 ? CID_L - 100 : b === "categories" ? 580 : CID_L - 100 - 580 - 24;
    cidRect(g, x, y, l, hauteur, 18); g.fillStyle = P.panneau; g.fill();
    if (b === "categories") cidCategories(g, s.categories, x + 22, y + 18, l - 44, hauteur - 32, P);
    else cidDofus(g, s.dofus, imDofus, x + 22, y + 18, l - 44, hauteur - 30, P);
    x += l + 24;
  });
  if (!blocs.length && !compteurs.length && !(v.succes && s.points !== undefined)) cidTexte(g, "Coche au moins une partie à afficher.", CID_L / 2, 420, 24, "500", P.muted, 0, "center");

  /* pied */
  const date = new Date().toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" });
  cidTexte(g, "Compagnon · Dofus · " + date, CID_L - 50, CID_H - 28, 16, "500", P.muted, 0, "right");
}
function cidCategories(g, liste, x, y, l, h, P) {
  cidTexte(g, "Succès par catégorie", x, y + 20, 20, "700", P.ink, l);
  /* une ligne par catégorie : nom, jauge, pourcentage ; sur deux colonnes s'il y en a beaucoup */
  const deux = liste.length > 9, col = deux ? (l - 28) / 2 : l, lignes = Math.ceil(liste.length / (deux ? 2 : 1));
  const pas = Math.min(40, (h - 38) / Math.max(1, lignes)), taille = Math.max(11, Math.min(17, pas * .62));
  const nomL = col * (deux ? .5 : .42), pctL = taille * 3;
  liste.forEach((c, i) => {
    const cx = x + (deux && i >= lignes ? col + 28 : 0), cy = y + 40 + (i % lignes) * pas + pas / 2;
    cidTexte(g, c.nom.length > 22 ? c.nom.replace(/ : .*/, "") : c.nom, cx, cy + taille * .36, taille, "600", P.ink, nomL - 10);
    cidJauge(g, cx + nomL, cy - 4, col - nomL - pctL, 8, c.total ? c.faits / c.total : 0, P);
    cidTexte(g, cidPct(c.faits, c.total) + " %", cx + col, cy + taille * .36, taille, "700", P.accent, pctL - 6, "right");
  });
}
function cidDofus(g, liste, images, x, y, l, h, P) {
  const faits = liste.filter(d => d.fait).length;
  cidTexte(g, "Dofus", x, y + 20, 20, "700", P.ink, l / 2);
  cidTexte(g, faits + " / " + liste.length + " obtenus", x + l, y + 20, 18, "600", P.accent, l / 2, "right");
  /* plus grande taille d'icône qui fait tout tenir */
  const zh = h - 34, esp = 10;
  let t = 80;
  while (t > 24) { const parLigne = Math.floor((l + esp) / (t + esp)); if (parLigne && Math.ceil(liste.length / parLigne) * (t + esp) - esp <= zh) break; t -= 2; }
  const parLigne = Math.max(1, Math.floor((l + esp) / (t + esp))), lignes = Math.ceil(liste.length / parLigne);
  const y0 = y + 34 + Math.max(0, (zh - (lignes * (t + esp) - esp)) / 2);
  liste.forEach((d, i) => {
    const ligne = Math.floor(i / parLigne), dans = Math.min(parLigne, liste.length - ligne * parLigne);
    const x0 = x + (l - (dans * (t + esp) - esp)) / 2, cx = x0 + (i % parLigne) * (t + esp), cy = y0 + ligne * (t + esp);
    cidRect(g, cx, cy, t, t, t * .22); g.fillStyle = d.fait ? P.vide : "rgba(0,0,0,.12)"; g.fill();
    const im = images[i];
    g.save();
    if (!d.fait) { g.globalAlpha = .28; g.filter = "grayscale(1)"; }
    if (im) g.drawImage(im, cx + t * .08, cy + t * .08, t * .84, t * .84);
    else { g.beginPath(); g.ellipse(cx + t / 2, cy + t / 2, t * .26, t * .34, 0, 0, Math.PI * 2); g.fillStyle = P.muted; g.fill(); }
    g.restore();
  });
}

/* ── Page ── */
function cidStatut(t, ok) { if (cidDom) { cidDom.statut.textContent = t || ""; cidDom.statut.classList.toggle("erreur", ok === false); } }
function construireCarteId() {
  const zone = document.getElementById("cid-contenu");
  if (!zone) return null;
  const reglages = el("article", "carte cid-reglages"), apercu = el("div", "cid-apercu");
  reglages.append(el("h2", "", "Carte d'identité"), el("p", "cid-intro", "Une image de ton personnage à montrer aux autres. Elle reste sur ton PC tant que tu ne la colles pas quelque part."));
  const champ = (texte, n) => { const l = el("label", "cid-champ"); l.append(el("span", "", texte), n); return l; };
  const perso = document.createElement("select"), serveur = document.createElement("input"), fond = document.createElement("select");
  serveur.type = "text"; serveur.maxLength = 30; serveur.placeholder = "Facultatif"; serveur.setAttribute("list", "cid-serveurs");
  const liste = document.createElement("datalist"); liste.id = "cid-serveurs";
  (typeof ECHANGE_SERVEURS !== "undefined" ? ECHANGE_SERVEURS : []).forEach(n => liste.appendChild(new Option(n)));
  CID_FONDS.forEach(([v, t]) => fond.appendChild(new Option(t, v)));
  perso.addEventListener("change", () => { cidReglages().perso = perso.value; sauver(); afficherCarteId(); });
  serveur.addEventListener("input", () => { cidReglages().serveur = serveur.value.slice(0, 30); sauver(); afficherCarteId(); });
  fond.addEventListener("change", () => { cidReglages().fond = fond.value; sauver(); afficherCarteId(); });
  const parties = el("fieldset", "cid-parties");
  parties.append(el("legend", "", "À afficher"));
  const cases = {};
  CID_PARTIES.forEach(([k, t]) => {
    const l = el("label", "case"), c = document.createElement("input");
    c.type = "checkbox"; c.addEventListener("change", () => { cidReglages().voir[k] = c.checked; sauver(); afficherCarteId(); });
    cases[k] = c; l.append(c, document.createTextNode(" " + t)); parties.append(l);
  });
  const boutons = el("div", "cid-boutons"), copier = el("button", "bouton", "Copier l'image"), garder = el("button", "bouton-petit", "Enregistrer en PNG");
  copier.type = garder.type = "button";
  copier.addEventListener("click", copierCarteId);
  garder.addEventListener("click", enregistrerCarteId);
  boutons.append(copier, garder);
  const statut = el("p", "cid-statut", ""), manque = el("p", "cid-manque", "");
  statut.setAttribute("role", "status");
  reglages.append(champ("Personnage", perso), champ("Serveur", serveur), liste, champ("Fond", fond), parties, boutons, statut, manque);
  const canvas = document.createElement("canvas");
  canvas.width = CID_L; canvas.height = CID_H; canvas.className = "cid-canvas";
  canvas.setAttribute("role", "img");
  apercu.append(canvas);
  zone.replaceChildren(reglages, apercu);
  return cidDom = { perso, serveur, fond, cases, canvas, statut, manque, copier, garder };
}
function ouvrirCarteId() { afficherCarteId(); }
async function afficherCarteId() {
  const d = cidDom || construireCarteId();
  if (!d) return;
  const r = cidReglages(), p = cidPerso();
  d.perso.replaceChildren(...etat.groupe.map(x => new Option((x.nom || "Sans nom") + (classeDe(x.classe) ? " · " + classeDe(x.classe).nom : "") + " · niv. " + x.niveau, x.id)));
  if (p) d.perso.value = p.id;
  if (!r.serveur && typeof echanges === "function" && echanges().serveur) r.serveur = String(echanges().serveur).slice(0, 30);
  if (document.activeElement !== d.serveur) d.serveur.value = r.serveur;
  d.fond.value = r.fond;
  CID_PARTIES.forEach(([k]) => { d.cases[k].checked = r.voir[k] !== false; });
  d.copier.disabled = d.garder.disabled = !p;
  if (!p) { d.manque.textContent = "Ajoute d'abord un personnage dans les Paramètres."; d.canvas.getContext("2d").clearRect(0, 0, CID_L, CID_H); return; }
  const s = cidStats(p), manque = [];
  if (!s.succes) manque.push("les succès et les Dofus demandent l'Encyclopédie (Encyclopédie → Succès pour la télécharger)");
  if (!s.donjons && !s.quetes) manque.push("les compteurs demandent les données des donjons et des quêtes");
  d.manque.textContent = manque.length ? "À savoir : " + manque.join(" ; ") + "." : "";
  d.canvas.setAttribute("aria-label", "Carte d'identité de " + (p.nom || "ce personnage"));
  const tirage = ++cidTirage, brouillon = document.createElement("canvas");
  await cidDessiner(brouillon, p, s, r);
  if (tirage !== cidTirage) return;                  // un réglage a changé pendant le chargement des images
  const g = d.canvas.getContext("2d");
  g.clearRect(0, 0, CID_L, CID_H); g.drawImage(brouillon, 0, 0);
}
const cidNomFichier = () => "Carte-" + String((cidPerso() || {}).nom || "personnage").replace(/[^\p{L}\p{N}_-]+/gu, "-").slice(0, 40) + ".png";
function copierCarteId() {
  const d = cidDom;
  if (!d) return;
  if (!navigator.clipboard || typeof ClipboardItem === "undefined") { cidStatut("Copie impossible ici : utilise « Enregistrer en PNG ».", false); return; }
  const blob = new Promise((ok, ko) => d.canvas.toBlob(b => b ? ok(b) : ko(new Error("image vide")), "image/png"));
  navigator.clipboard.write([new ClipboardItem({ "image/png": blob })])
    .then(() => cidStatut("Image copiée : colle-la (Ctrl + V) sur Discord ou ailleurs."), e => cidStatut("Copie impossible (" + (e && e.message || e) + ") : utilise « Enregistrer en PNG ».", false));
}
function enregistrerCarteId() {
  const d = cidDom;
  if (!d) return;
  let png = "";
  try { png = d.canvas.toDataURL("image/png").split(",")[1] || ""; } catch (e) { cidStatut("Image impossible à créer : " + e.message, false); return; }
  cidStatut("Choisis où enregistrer l'image…");
  envoyer("carte-enregistrer:" + cidNomFichier() + "|" + png);
}
function recevoirCarteId(msg) {
  if (msg.annule) { cidStatut(""); return; }
  cidStatut(msg.texte || (msg.ok ? "Image enregistrée." : "Enregistrement impossible."), !!msg.ok);
}
