/* ═══ Lecture d'une capture du résultat de combat ═══ */
let captureEnCours = false, minuteurCapture = null;
function arreterCapture() {
  clearTimeout(minuteurCapture);
  captureEnCours = false;
  document.getElementById("btn-capture").disabled = false;
}
document.getElementById("btn-capture").addEventListener("click", () => {
  if (captureEnCours) return;
  captureEnCours = true;
  document.getElementById("btn-capture").disabled = true;
  document.getElementById("capture-resultat").hidden = true;
  statutSynchro("Choisis l'image dans la fenêtre qui s'ouvre…");
  envoyer("capture");
  minuteurCapture = setTimeout(() => {
    if (!captureEnCours) return;
    statutSynchro("La lecture de la capture n'a pas répondu : relance Compagnon puis réessaie.");
    arreterCapture();
  }, 120000);
});

document.getElementById("btn-manuel").addEventListener("click", () => recevoirCapture([], "Saisie manuelle : modifie les niveaux voulus puis clique sur Appliquer."));
const motsNom = s => norm(s).replace(/[^a-z0-9]/g, "");

// Lit l'écran « Combat terminé ».
// D'abord les lignes repérées par Compagnon d'après la structure du tableau (barres d'expérience de la colonne Niveau) :
// nom et niveau lus ligne par ligne, agrandis. Sinon (tableau non repéré), lecture du texte de toute l'image :
// on ne garde que le bloc GAGNANTS (jusqu'à PERDANTS), on regroupe les mots par ligne, puis on lit le nom (à gauche) et le niveau (colonne « Niveau »).
function analyserCapture(mots, px, lignesTableau) {
  const parTableau = Array.isArray(lignesTableau) && lignesTableau.length > 0;
  const m = mots.map(w => ({ ...w, cx: w.x + w.w / 2, cy: w.y + w.h / 2 }));
  const trouver = nom => m.find(w => motsNom(w.t).startsWith(nom));
  const gagnants = trouver("gagnant"), perdants = trouver("perdant");
  const entete = m.find(w => motsNom(w.t) === "niveau" && (!gagnants || Math.abs(w.cy - gagnants.cy) < 120));
  const haut = gagnants ? gagnants.cy + gagnants.h : -Infinity;
  const bas = perdants && perdants.cy > haut ? perdants.cy - perdants.h / 2 : Infinity;
  const entetes = new Set(["nom", "de", "personnage", "niveau", "experience", "gagnee", "kamas", "butin", "xp", "gagnants", "perdants"]);
  const bloc = m.filter(w => w.cy > haut && w.cy < bas && w !== entete && !entetes.has(motsNom(w.t)));
  const triees = [...bloc].sort((a, b) => a.cy - b.cy);
  let lignes = [];
  triees.forEach(w => {
    const l = lignes[lignes.length - 1];
    if (l && Math.abs(w.cy - l.cy) <= Math.max(w.h, l.h) * 0.6) { l.mots.push(w); l.cy = (l.cy * (l.mots.length - 1) + w.cy) / l.mots.length; l.h = Math.max(l.h, w.h); }
    else lignes.push({ mots: [w], cy: w.cy, h: w.h });
  });
  // Une classe à deux barres d'expérience (Bellaphone) occupe deux lignes de texte dans la colonne Niveau, autour du nom :
  // les lignes sans nom sont rattachées à la ligne de nom la plus proche, et c'est le nombre du HAUT (première barre) qui compte.
  const aUnNom = l => l.mots.some(w => /[A-Za-zÀ-ÿ]{2,}/.test(w.t) && !/^xp$/i.test(w.t.trim()));
  const nommees = lignes.filter(aUnNom);
  lignes = lignes.filter(l => {
    if (aUnNom(l)) return true;
    const proche = nommees.filter(n => Math.abs(n.cy - l.cy) <= Math.max(n.h, l.h) * 2.6).sort((a, b) => Math.abs(a.cy - l.cy) - Math.abs(b.cy - l.cy))[0];
    if (!proche) return true;
    proche.mots.push(...l.mots);
    return false;
  });
  // Pour chaque ligne : nom lu, niveau lu
  const lus = [];
  if (parTableau) lignesTableau.forEach(l => {
    const nom = String(l.nom || "").replace(/[^A-Za-zÀ-ÿ'\-]/g, "");
    lus.push({ nom, cle: motsNom(nom), lu: Number(l.niveau) || null, omega: !!l.omega, douteux: !!l.douteux, tousMots: motsNom(l.nom || "") });
  });
  else lignes.forEach(l => {
    l.mots.sort((a, b) => a.x - b.x);
    const estNombre = w => /^\d{1,3}$/.test(w.t.trim()) && Number(w.t) >= 1 && Number(w.t) <= 200;
    let niveauMot = null;
    if (entete) {
      const portee = Math.max(entete.w * 0.9, 25);
      const colonne = l.mots.filter(w => estNombre(w) && Math.abs(w.cx - entete.cx) <= portee);
      const haut = Math.min(...colonne.map(w => w.cy));
      niveauMot = colonne.filter(w => w.cy - haut < 3).sort((a, b) => Math.abs(a.cx - entete.cx) - Math.abs(b.cx - entete.cx))[0] || null;   // le plus haut de la colonne (première barre)
    }
    if (!niveauMot) niveauMot = l.mots.find(w => estNombre(w)) || null;
    const avant = niveauMot ? l.mots.filter(w => w.x < niveauMot.x) : l.mots.filter(w => /[a-zA-Z]{2,}/.test(w.t));
    const texte = avant.map(w => w.t.trim()).join("").replace(/[^A-Za-zÀ-ÿ'\-]/g, "");
    lus.push({ nom: texte, cle: motsNom(texte), lu: niveauMot ? Number(niveauMot.t) : null, omega: niveauMot ? cadreDore(px, niveauMot) : false, tousMots: l.mots.map(w => motsNom(w.t)).join("") });
  });
  // Comparaison tolérante : l'OCR confond souvent i / l / 1 / I, o / 0, etc.
  const flou = t => motsNom(t).replace(/[il1|!]/g, "i").replace(/[o0]/g, "o").replace(/[s5]/g, "s");
  const distance = (a, b) => {
    const d = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]);
    for (let j = 1; j <= b.length; j++) d[0][j] = j;
    for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++)
      d[i][j] = Math.min(d[i-1][j] + 1, d[i][j-1] + 1, d[i-1][j-1] + (a[i-1] === b[j-1] ? 0 : 1));
    return d[a.length][b.length];
  };
  const proche = (lu, cible) => {
    if (!lu || !cible) return false;
    if (lu.includes(cible) || (cible.includes(lu) && lu.length >= 4)) return true;
    return distance(lu, cible) <= Math.max(1, Math.floor(cible.length * 0.25));
  };
  const resultats = [], utilises = new Set();
  etat.groupe.filter(p => p.nom && p.nom.trim()).forEach(perso => {
    const cible = flou(perso.nom);
    if (cible.length < 2) return;
    const candidates = lus.filter(r => !utilises.has(r) && (proche(flou(r.nom), cible) || r.tousMots.length && flou(r.tousMots).includes(cible)));
    const ligne = candidates.sort((a, b) => distance(flou(a.nom), cible) - distance(flou(b.nom), cible))[0];
    if (!ligne) return;
    utilises.add(ligne);
    resultats.push({ perso, lu: ligne.lu, omega: ligne.omega, douteux: !!ligne.douteux });
  });
  // 2e passage : personnages restants et lignes restantes (nom mal lu sur une petite capture), du rapprochement le plus sûr au moins sûr
  const restants = etat.groupe.filter(p => p.nom && p.nom.trim() && flou(p.nom).length >= 2 && !resultats.some(r => r.perso === p));
  const paires = [];
  restants.forEach(perso => lus.forEach(l => {
    if (utilises.has(l) || !l.lu || flou(l.nom).length < 3) return;
    const c = flou(perso.nom), d = distance(flou(l.nom), c) / Math.max(c.length, flou(l.nom).length);
    if (d <= 0.45) paires.push({ perso, l, d });
  }));
  paires.sort((a, b) => a.d - b.d).forEach(({ perso, l }) => {
    if (utilises.has(l) || resultats.some(r => r.perso === perso)) return;
    utilises.add(l);
    resultats.push({ perso, lu: l.lu, omega: l.omega, douteux: !!l.douteux });
  });
  const nouveaux = lus.filter(r => !utilises.has(r) && r.lu && !r.douteux && r.cle.length >= 3).map(r => ({ nom: r.nom, lu: r.lu, omega: r.omega }));
  const trouves = new Set(resultats.map(r => r.perso.id));
  return { resultats, nouveaux, absents: etat.groupe.filter(p => p.nom && p.nom.trim() && !trouves.has(p.id)).map(p => p.nom), entete: !!entete || parTableau, bloc: !!gagnants || parTableau };
}

// Cadre jaune/doré autour du nombre : c'est un niveau oméga. L'image choisie est lue ici, dans l'interface, pixel par pixel.
function chargerImageCapture(msg) {
  return new Promise(ok => {
    if (!msg.img) return ok(null);
    const im = new Image();
    im.onload = () => {
      try {
        const c = document.createElement("canvas"); c.width = im.naturalWidth; c.height = im.naturalHeight;
        const g = c.getContext("2d", { willReadFrequently: true }); g.drawImage(im, 0, 0);
        const d = g.getImageData(0, 0, c.width, c.height);
        // l'OCR peut renvoyer ses coordonnées à l'échelle 2 : si les mots dépassent l'image, on divise par 2
        const mots = msg.mots || [];
        const mx = Math.max(0, ...mots.map(w => w.x + w.w)), my = Math.max(0, ...mots.map(w => w.y + w.h));
        ok({ d, echelle: (mx > c.width * 1.02 || my > c.height * 1.02) ? 2 : 1 });
      } catch (e) { ok(null); }
    };
    im.onerror = () => ok(null);
    im.src = "data:" + (msg.mime || "image/png") + ";base64," + msg.img;
  });
}
function cadreDore(px, mot) {
  if (!px) return false;
  const { d, echelle } = px, s = echelle;
  const x = mot.x / s, y = mot.y / s, w = mot.w / s, h = mot.h / s;
  const pad = Math.max(h * 1.0, 8);
  const x0 = Math.max(0, Math.floor(x - pad)), x1 = Math.min(d.width, Math.ceil(x + w + pad));
  const y0 = Math.max(0, Math.floor(y - pad)), y1 = Math.min(d.height, Math.ceil(y + h + pad));
  let dore = 0, total = 0;
  for (let j = y0; j < y1; j++) for (let i = x0; i < x1; i++) {
    if (i >= x && i < x + w && j >= y && j < y + h) continue;            // on ne regarde que le pourtour du nombre
    const k = (j * d.width + i) * 4, r = d.data[k], gr = d.data[k + 1], b = d.data[k + 2];
    total++;
    if (r > 170 && gr > 120 && b < 120 && r - b > 90 && gr - b > 40 && r >= gr) dore++;
  }
  return total > 0 && dore / total > 0.05;
}

// Un personnage déjà niveau 200 / oméga : le nombre lu plus petit que 200 est son niveau oméga
function appliquerNiveauLu(perso, lu) {
  const avant = niveauPerso(perso);
  setTimeout(() => { if (niveauPerso(perso) > avant && typeof noterJournal === "function") noterJournal("niveau", (perso.nom || "Un personnage") + " passe niveau " + (Number(perso.omega) > 0 ? "Oméga " + perso.omega : perso.niveau) + " (fin de combat)"); });
  if ((perso.omega > 0 || Number(perso.niveau) >= 200) && lu < 200) { perso.niveau = 200; perso.omega = lu; }
  else { perso.niveau = lu; if (lu < 200) perso.omega = 0; }
}

/* Capture envoyée par la pastille : les niveaux lus sont comparés au groupe, puis une fenêtre de confirmation (gérée par Rust, hors de l'application)
   demande si on les applique. Rien n'est modifié sans réponse « Appliquer ».
   Garde-fou : un niveau lu plus bas que l'actuel est ignoré (un niveau ne baisse pas : c'est une erreur de lecture). Les personnages inconnus ne sont pas ajoutés. */
let captureEnAttente = null;
function appliquerCaptureAuto(mots, px, lignesTableau) {
  const { resultats, nouveaux = [] } = analyserCapture(mots, px, lignesTableau);
  if (!resultats.length && !nouveaux.length) { notifier("Capture envoyée", "Aucun résultat de combat reconnu : aucune modification n'a été effectuée.", true); return; }
  const modifs = [], ignores = [];
  const douteux = [];
  resultats.forEach(r => {
    if (r.douteux) { douteux.push(r.perso.nom || "personnage"); return; }      // lecture serrée : on ne modifie rien sans vérification
    const p = r.perso, avant = { niveau: Number(p.niveau) || 0, omega: Number(p.omega) || 0 };
    const copie = { niveau: p.niveau, omega: p.omega };
    if (r.omega) { copie.niveau = 200; copie.omega = r.lu; } else appliquerNiveauLu(copie, r.lu);
    const apres = { niveau: Math.min(200, Math.max(1, Math.round(copie.niveau) || 1)), omega: 0 };
    apres.omega = apres.niveau >= 200 ? Math.max(0, Math.round(copie.omega) || 0) : 0;
    const valeur = o => o.niveau >= 200 ? 200 + o.omega / 1000 : o.niveau;   // pour comparer « plus haut / plus bas »
    if (valeur(apres) === valeur(avant)) return;
    if (valeur(apres) < valeur(avant)) { ignores.push(p.nom || "personnage"); return; }
    const texte = o => o.niveau >= 200 && o.omega > 0 ? "Ω " + o.omega : String(o.niveau);
    modifs.push({ id: p.id, niveau: apres.niveau, omega: apres.omega, ligne: (p.nom || "Personnage") + " : " + texte(avant) + " → " + texte(apres) });
  });
  const infos = [];
  if (ignores.length) infos.push("Lecture incohérente ignorée : " + ignores.join(", ") + ".");
  if (douteux.length) infos.push("Niveau peu lisible, non modifié : " + douteux.join(", ") + ".");
  if (nouveaux.length) infos.push("Non ajouté (absent du groupe) : " + nouveaux.map(n => n.nom).join(", ") + ".");
  if (!modifs.length) {
    captureEnAttente = null;
    notifier("Capture envoyée", "Aucune modification n'a été effectuée." + infos.map(x => "\n" + x).join(""), true);
    return;
  }
  captureEnAttente = modifs;
  const nette = t => String(t).replace(/[|§]/g, "/");
  envoyer("confirmer:" + modifs.map(m => nette(m.ligne)).join("|") + "§" + infos.map(nette).join("|"));
}
function reponseCapture(ok) {
  const modifs = captureEnAttente; captureEnAttente = null;
  if (!modifs) return;
  if (!ok) { notifier("Capture annulée", "Aucune modification n'a été effectuée.", true); return; }
  modifs.forEach(m => { const p = etat.groupe.find(x => x.id === m.id); if (p) { p.niveau = m.niveau; p.omega = m.omega; } });
  afficherGroupe(); sauver();
  notifier("Groupe mis à jour", modifs.map(m => m.ligne).join("\n"), true);
}
function recevoirCapture(mots, avertissement, px, lignesTableau) {
  arreterCapture();
  const zone = document.getElementById("capture-resultat");
  const { resultats, absents, nouveaux = [], bloc } = analyserCapture(mots, px, lignesTableau);
  const lus = new Map(resultats.map(r => [r.perso.id, { lu: r.lu, omega: r.omega, douteux: r.douteux }]));
  zone.replaceChildren();
  zone.appendChild(el("h3", "", "Résultat de combat : vérifie et corrige avant d'enregistrer"));
  if (mots.length && !bloc) zone.appendChild(el("p", "note", "Le bloc « Gagnants » n'a pas été repéré : toute l'image a été lue, vérifie bien les lignes."));
  if (avertissement) zone.appendChild(el("p", "note", avertissement));
  else if (absents.length) zone.appendChild(el("p", "note", "Non reconnus sur l'image (à saisir à la main) : " + absents.join(", ") + "."));
  const lignes = etat.groupe.map(p => {
    const info = lus.has(p.id) ? lus.get(p.id) : null, lu = info ? info.lu : null;
    const copie = { niveau: p.niveau, omega: p.omega };
    if (lu && info.omega) { copie.niveau = 200; copie.omega = lu; }               // cadre doré : le nombre est le niveau oméga
    else if (lu) appliquerNiveauLu(copie, lu);
    return { perso: p, niveau: Number(copie.niveau) || 1, omega: Number(copie.omega) || 0, lu, estOmega: !!(info && info.omega), douteux: !!(info && info.douteux) };
  });
  const table = document.createElement("table");
  table.innerHTML = "<thead><tr><th>Personnage</th><th>Actuel</th><th>Lu sur la capture</th><th>Niveau</th><th>Oméga</th></tr></thead>";
  const corps = document.createElement("tbody");
  lignes.forEach(r => {
    const tr = document.createElement("tr");
    const actuel = r.perso.omega > 0 ? "200 (oméga " + r.perso.omega + ")" : String(r.perso.niveau);
    tr.append(el("td", "", r.perso.nom || "(sans nom)"), el("td", "", actuel), el("td", r.douteux ? "capture-douteux" : "", r.lu ? (r.estOmega ? "Ω " : "") + r.lu + (r.douteux ? " (à vérifier)" : "") : "—"));
    const champ = (cle, max, etiquette) => {
      const td = document.createElement("td");
      const c = document.createElement("input");
      c.type = "number"; c.min = "0"; c.max = String(max); c.value = r[cle];
      c.setAttribute("aria-label", etiquette + " de " + r.perso.nom);
      c.addEventListener("input", () => { r[cle] = c.value === "" ? 0 : Number(c.value); });
      td.appendChild(c);
      return td;
    };
    tr.append(champ("niveau", 200, "Niveau"), champ("omega", 999, "Oméga"));
    corps.appendChild(tr);
  });
  table.appendChild(corps);
  zone.appendChild(table);
  zone.appendChild(el("p", "note", "L'oméga ne compte que pour un personnage niveau 200 : laisse 0 sinon."));
  const ajouts = nouveaux.map(n => ({ ...n, ajouter: true, classe: "" }));
  if (ajouts.length) {
    zone.appendChild(el("p", "note", "Gagnants lus mais absents de ton groupe : coche ceux à ajouter (choisis leur classe ici ou plus tard dans la fiche)."));
    const liste = el("div", "capture-nouveaux");
    ajouts.forEach(n => {
      const lab = document.createElement("label");
      lab.className = "ligne-case";
      const c = document.createElement("input");
      c.type = "checkbox"; c.checked = true;
      c.addEventListener("change", () => { n.ajouter = c.checked; });
      const sel = document.createElement("select");
      sel.setAttribute("aria-label", "Classe de " + n.nom);
      sel.appendChild(new Option("Classe : à choisir", ""));
      CLASSES.forEach(k => sel.appendChild(new Option(k.nom, k.id)));
      sel.addEventListener("change", () => { n.classe = sel.value; });
      lab.append(c, document.createTextNode(" " + n.nom + (n.omega ? " · niveau 200, oméga " : " · niveau ") + n.lu + " · "), sel);
      liste.appendChild(lab);
    });
    zone.appendChild(liste);
  }
  const actions = el("div", "actions");
  const ok = el("button", "bouton", "Appliquer");
  ok.addEventListener("click", () => {
    lignes.forEach(r => {
      const niveau = Math.min(200, Math.max(1, Math.round(r.niveau) || 1));
      const avant = niveauPerso(r.perso);
      r.perso.niveau = niveau;
      setTimeout(() => { if (niveauPerso(r.perso) > avant && typeof noterJournal === "function") noterJournal("niveau", (r.perso.nom || "Un personnage") + " passe niveau " + (Number(r.perso.omega) > 0 ? "Oméga " + r.perso.omega : r.perso.niveau) + " (capture)"); });
      r.perso.omega = niveau >= 200 ? Math.max(0, Math.round(r.omega) || 0) : 0;
    });
    ajouts.filter(n => n.ajouter).slice(0, Math.max(0, MAX_PERSOS - etat.groupe.length)).forEach(n => etat.groupe.push({ id: uid(), nom: n.nom, niveau: n.omega ? 200 : Math.min(200, Math.max(1, n.lu)), omega: n.omega ? n.lu : 0, classe: n.classe || "" }));
    zone.hidden = true;
    afficherGroupe(); sauver();
    statutSynchro("Niveaux enregistrés.");
  });
  const non = el("button", "bouton", "Annuler");
  non.addEventListener("click", () => { zone.hidden = true; statutSynchro(""); });
  actions.append(ok, non);
  zone.appendChild(actions);
  zone.hidden = false;
  statutSynchro("");
}
