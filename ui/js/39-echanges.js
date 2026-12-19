/* ═══ Échanges d'archimonstres ═══
   Ce qui manque vient du suivi de l'Éternelle moisson ; le joueur indique ses doubles. Les annonces publiées vont dans une liste commune (relais/, gardées 14 jours)
   et sur Discord ; on peut aussi en coller. Les joueurs se parlent en jeu ou sur Discord, jamais dans Compagnon. */
/* Serveurs de jeu (liste de DofusDB, décembre 2026) ; « Autre serveur » permet d'en saisir un nouveau */
const ECHANGE_SERVEURS = [["Multicompte", ["Brial", "Hell Mina", "Imagiro", "Orukam", "Rafal", "Salar", "Tal Kasha", "Tylezia"]], ["Monocompte", ["Dakal", "Draconiros", "Kourial", "Mikhal"]], ["Épique", ["Ombre"]]];
function lireEchanges(x) {
  const o = objetSimple(x), ids = t => Object.fromEntries(Object.keys(objetSimple(t)).filter(i => ECHANGE.NOMS.has(Number(i))).map(i => [i, true]));
  const annonces = (Array.isArray(o.annonces) ? o.annonces : []).filter(c => typeof c === "string").slice(0, 200).flatMap(c => ECHANGE.lire(c));
  return { serveur: String(o.serveur || "").slice(0, 25), pseudo: String(o.pseudo || "").slice(0, 25), perso: String(o.perso || "").slice(0, 40), doubles: ids(o.doubles),
    eus: Object.fromEntries(Object.entries(objetSimple(o.eus)).slice(0, 40).map(([p, t]) => [p, ids(t)])), annonces: ECHANGE.ranger(annonces).map(ECHANGE.coder), envoi: Number(o.envoi) || 0, cle: /^[0-9a-f]{32}$/.test(o.cle) ? o.cle : "",
    publiee: ECHANGE.lire(o.publiee).map(ECHANGE.coder)[0] || "" };      // mon annonce telle qu'elle est en ligne
}
const echanges = () => etat.echanges || (etat.echanges = lireEchanges(null));
function echangePerso() { const e = echanges(); return etat.groupe.find(p => p.id === e.perso) || persoReference() || null; }
const echangeRapporte = id => { const p = echangePerso(); return !!(p && objetSimple(outilsEtat().moisson[p.id])[id]); };
/* « cherche » (défaut), « ai » (rapporté pour la quête, ou gardé pour soi), « double » (à échanger) */
function echangeStatut(id) {
  const e = echanges(), p = echangePerso();
  if (e.doubles[id]) return "double";
  return echangeRapporte(id) || objetSimple(e.eus[p ? p.id : ""])[id] ? "ai" : "cherche";
}
function echangeRegler(id, statut) {
  const e = echanges(), p = echangePerso(), k = p ? p.id : "";
  if (statut === "double") e.doubles[id] = true; else delete e.doubles[id];
  if (!e.eus[k]) e.eus[k] = {};
  if (statut === "ai" && !echangeRapporte(id)) e.eus[k][id] = true; else delete e.eus[k][id];
  sauver();
}
function echangeAnnonce() {
  const e = echanges(), ids = ECHANGE.LISTE.map(x => x[0]);
  return { serveur: ECHANGE.nettoyer(e.serveur), pseudo: ECHANGE.nettoyer(e.pseudo), jour: ECHANGE.jourDe(Date.now()), propose: ids.filter(i => echangeStatut(i) === "double"), cherche: ids.filter(i => echangeStatut(i) === "cherche") };
}
const echangeAnnonces = () => echanges().annonces.flatMap(c => ECHANGE.lire(c));
function echangeAjouter(texte) {
  const lues = ECHANGE.lire(texte);
  echanges().annonces = ECHANGE.ranger(echangeAnnonces().concat(lues)).map(ECHANGE.coder);
  sauver();
  return lues.length;
}
let echangeFenetre = null;         // { fermer, dire, rendre }
const ECHANGE_DUREE = 14 * 864e5;   // une annonce publiée reste 14 jours dans la liste commune
let echangeCommunes = { serveur: "", t: 0, attente: false, erreur: false, annonces: [] };      // jamais enregistrées : toujours relues
/* Clé secrète du joueur : elle seule permet de remplacer ou de retirer son annonce */
function echangeCle() {
  const e = echanges();
  if (!e.cle) { e.cle = [...crypto.getRandomValues(new Uint8Array(16))].map(o => o.toString(16).padStart(2, "0")).join(""); sauver(); }
  return e.cle;
}
const echangeServeur = () => { const s = ECHANGE.nettoyer(echanges().serveur); return ECHANGE.serveurValide(s) ? ECHANGE.cle(s) : ""; };
const echangePubliee = () => { const t = echanges().envoi; return t > 0 && Date.now() - t < ECHANGE_DUREE; };
let echangeEnvoyee = "";         // annonce en cours d'envoi
const echangeMienne = () => (echangePubliee() && ECHANGE.lire(echanges().publiee)[0]) || null;
/* Annonces connues, sauf la mienne, même si j'ai changé de pseudo depuis : celles collées, puis la liste commune (la plus récente de chaque joueur est gardée) */
const echangeToutes = () => {
  const m = echangeMienne(), autre = a => !m || ECHANGE.cle(a.serveur) !== ECHANGE.cle(m.serveur) || ECHANGE.cle(a.pseudo) !== ECHANGE.cle(m.pseudo);
  return ECHANGE.ranger(echangeAnnonces().concat(echangeCommunes.serveur === echangeServeur() ? echangeCommunes.annonces : [])).filter(autre);
};
/* Au plus une lecture toutes les 5 minutes, sauf demande ou changement de serveur */
function echangeActualiser(demande) {
  const s = echangeServeur(), c = echangeCommunes;
  if (!reglages.relais || s.length < 2 || (c.serveur === s && (c.attente || Date.now() - c.t < (demande ? 15000 : 300000)))) return false;
  echangeCommunes = { serveur: s, t: Date.now(), attente: true, erreur: false, annonces: c.serveur === s ? c.annonces : [] };
  envoyer("echange-liste:" + s);
  return true;
}
function recevoirListeEchanges(msg) {
  const c = echangeCommunes;
  if (msg.serveur !== c.serveur) return;
  c.attente = false; c.erreur = !msg.ok;
  if (msg.ok) c.annonces = ECHANGE.lire((Array.isArray(msg.codes) ? msg.codes : []).join("\n")).filter(a => ECHANGE.cle(a.serveur) === c.serveur);
  if (echangeFenetre) echangeFenetre.recu();
}

/* Page en chantier (demande de l'utilisateur, 2.3.6) : tout le travail reste ici, prêt à revenir ; passer à false pour rouvrir la page. */
const ECHANGES_CHANTIER = false;           // rouverte en « stands » (après la 2.5.1)
const echangeOuvert = {};                  // étapes dépliées ou repliées à la main pendant la séance
function ouvrirEchanges(enPage) {
  if (enPage && ECHANGES_CHANTIER) return;
  if (enPage) { document.getElementById("echanges-page").hidden = false; document.getElementById("echanges-chantier").hidden = true; }
  // enPage : dans la page « Échanges » du menu ; sinon fenêtre par-dessus
  if (echangeFenetre && echangeFenetre.page && enPage) { echangeFenetre.rendre(); return; }
  if (echangeFenetre) echangeFenetre.fermer();
  const e = echanges(), fond = el("div", "presentation"), fen = el("div", "montee-fenetre ech-fenetre");
  fen.setAttribute("role", "dialog"); fen.setAttribute("aria-label", "Échanges d'archimonstres");
  const fermer = () => { fond.remove(); fen.remove(); document.removeEventListener("keydown", touche); echangeFenetre = null; };
  const touche = ev => { if (ev.key === "Escape" && !document.querySelector(".eq-modale")) fermer(); };
  if (!enPage) document.addEventListener("keydown", touche);
  fond.addEventListener("mousedown", ev => { if (ev.target === fond) fermer(); });
  const bouton = (texte, classe, action, titre) => { const b = el("button", classe, texte); b.type = "button"; if (titre) b.title = titre; b.addEventListener("click", action); return b; };

  const tete = el("div", "montee-tete"), titres = el("div");
  titres.append(el("h2", "", "Échanges d'archimonstres"), el("p", "montee-sous", "Indique tes doubles, publie ton annonce et vois avec qui échanger sur ton serveur."));
  const croix = bouton("✕", "montee-fermer", fermer, "Fermer (Échap)"); croix.setAttribute("aria-label", "Fermer");
  tete.append(titres, croix);

  const champ = (libelle, ctrl) => { const l = el("label", "montee-champ"); l.append(el("span", "", libelle), ctrl); return l; };
  const saisie = (cle, exemple, valide) => {
    const i = el("input"); i.type = "text"; i.maxLength = 25; i.placeholder = exemple; i.value = e[cle]; i.spellcheck = false;
    i.addEventListener("input", () => { echanges()[cle] = i.value; i.setAttribute("aria-invalid", String(!!i.value.trim() && !valide(ECHANGE.nettoyer(i.value)))); sauver(); rendrePied(); compter(); if (vue === "echanges") rendreEchanges(); });
    i.addEventListener("change", () => { if (echangeActualiser() && vue === "echanges") rendreEchanges(); });
    return i;
  };
  const serveur = saisie("serveur", "Nom du serveur", ECHANGE.serveurValide), pseudo = saisie("pseudo", "Pour te contacter", ECHANGE.pseudoValide), perso = el("select");
  const choixServeur = el("select"), AUTRE = "*", connu = ECHANGE_SERVEURS.flatMap(g => g[1]).find(s => e.serveur && ECHANGE.cle(s) === ECHANGE.cle(e.serveur));
  choixServeur.append(new Option("Choisir…", ""));
  ECHANGE_SERVEURS.forEach(([titre, noms]) => { const g = document.createElement("optgroup"); g.label = titre; noms.forEach(s => g.append(new Option(s, s))); choixServeur.append(g); });
  choixServeur.append(new Option("Autre serveur…", AUTRE));
  if (connu) e.serveur = connu;
  choixServeur.value = connu || (e.serveur ? AUTRE : "");
  const champAutre = champ("Nom du serveur", serveur); champAutre.hidden = choixServeur.value !== AUTRE;
  choixServeur.addEventListener("change", () => {
    const autre = choixServeur.value === AUTRE;
    champAutre.hidden = !autre; echanges().serveur = serveur.value = autre ? "" : choixServeur.value;
    sauver(); echangeActualiser(); rendre();
    if (autre) serveur.focus();
  });
  etat.groupe.forEach(p => perso.append(new Option(p.nom || "Personnage", p.id)));
  if (echangePerso()) perso.value = echangePerso().id;
  perso.addEventListener("change", () => { e.perso = perso.value; sauver(); rendre(); });
  const ligne = el("div", "montee-grille montee-ligne ech-identite");
  ligne.append(champ("Serveur", choixServeur), champAutre, champ("Pseudo en jeu", pseudo));
  if (etat.groupe.length > 1) ligne.append(champ("Quête suivie pour", perso));

  let vue = enPage && e.serveur ? "echanges" : "liste", filtre = "tous", recherche = "", standsFiltre = "tous", standsRecherche = "";
  const onglets = segmente([["liste", "Mes archimonstres"], ["echanges", "Les stands"]], vue, v => { vue = v; echangeActualiser(); rendre(); }, "Affichage");
  const corps = el("div", "ech-corps"), pied = el("div", "ech-pied"), statut = el("p", "note ech-statut"); statut.setAttribute("role", "status");
  const enLigne = el("p", "ech-en-ligne");
  const dire = (t, erreur) => { statut.textContent = t; statut.classList.toggle("erreur", !!erreur); };

  function compter() {
    const n = ECHANGE.rapprocher(echangeAnnonce(), echangeToutes()).echanges.length;
    onglets.lastChild.textContent = "Les stands" + (n ? " · " + n + (n > 1 ? " échanges possibles" : " échange possible") : "");
  }
  function rendreListe() {
    const outils = el("div", "ech-outils"), champRecherche = el("input"), compte = el("span", "note");
    champRecherche.type = "search"; champRecherche.placeholder = "Chercher un archimonstre…"; champRecherche.value = recherche; champRecherche.className = "ech-recherche";
    const grille = el("div", "ech-etapes");
    const noter = () => { const a = echangeAnnonce(); compte.textContent = a.propose.length + " en double · " + a.cherche.length + (a.cherche.length > 1 ? " recherchés" : " recherché"); };
    const remplir = () => {
      const q = norm(recherche).trim();
      const l = ECHANGE.LISTE.filter(([id, nom]) => (filtre === "tous" || echangeStatut(id) === filtre) && (!q || norm(nom).includes(q)));
      const ligneArchi = ([id, nom, gfx]) => {
        const c = el("div", "ech-ligne"), v = el("span", "ech-image"), img = document.createElement("img"), s = echangeStatut(id), rapporte = echangeRapporte(id);
        c.dataset.statut = s; img.alt = ""; img.loading = "lazy"; chargerImage(img, "https://api.dofusdb.fr/img/monsters/" + gfx + ".png", () => img.remove()); v.append(img);
        const choix = segmente([["cherche", "Cherche", rapporte ? "Déjà rapporté dans l'Éternelle moisson" : "Il te manque"], ["ai", "Je l'ai", "Tu l'as et tu le gardes"], ["double", "En double", "Tu peux l'échanger"]], s, x => { echangeRegler(id, x); c.dataset.statut = x; noter(); compter(); rendrePied(); }, nom);
        if (rapporte) choix.firstChild.disabled = true;
        c.append(v, el("span", "ech-nom", nom), choix);
        return c;
      };
      /* rangés par étape de l'Éternelle moisson (même numérotation que l'outil de la quête) */
      const etapes = ((window.OUTILS_DONNEES || {}).moisson || {}).etapes || [], vus = new Set(), parId = new Map(l.map(x => [x[0], x]));
      let premiere = true;            // sans choix de l'utilisateur, seule la première étape incomplète est dépliée
      const bloc = (cle, titre, liste) => {
        const s = document.createElement("details"), t = document.createElement("summary"), faits = liste.filter(x => echangeStatut(x[0]) !== "cherche").length;
        const incomplete = faits < liste.length;
        s.className = "ech-etape" + (incomplete ? "" : " complete"); t.className = "ech-etape-titre";
        s.open = q || filtre !== "tous" ? true : echangeOuvert[cle] !== undefined ? echangeOuvert[cle] : incomplete && premiere;
        if (incomplete) premiere = false;
        t.append(el("span", "", titre), el("span", "note", (incomplete ? "" : "✓ ") + faits + " / " + liste.length + " possédés"));
        const g = el("div", "ech-grille");
        const garnir = () => { if (!g.childElementCount) g.append(...liste.map(ligneArchi)); };
        if (s.open) garnir();
        s.addEventListener("toggle", () => { if (s.open) garnir(); if (!q && filtre === "tous") echangeOuvert[cle] = s.open; });
        s.append(t, g); return s;
      };
      grille.replaceChildren();
      etapes.forEach((et, i) => {
        const liste = et.mon.filter(id => parId.has(id)).map(id => (vus.add(id), parId.get(id)));
        if (liste.length) grille.append(bloc(et.id, "Étape " + (i + 1), liste));
      });
      const reste = l.filter(x => !vus.has(x[0]));
      if (reste.length) grille.append(bloc("autres", etapes.length ? "Autres archimonstres" : "Archimonstres", reste));
      if (!l.length) grille.append(el("p", "vide", filtre === "double" && !q ? "Aucun double pour l'instant : passe sur « Tous » et marque ceux que tu peux échanger." : "Aucun archimonstre trouvé."));
    };
    champRecherche.addEventListener("input", () => { recherche = champRecherche.value; remplir(); });
    outils.append(champRecherche, segmente([["tous", "Tous"], ["cherche", "Recherchés"], ["double", "En double"]], filtre, x => { filtre = x; remplir(); }, "Filtrer"), compte);
    noter(); remplir();
    corps.replaceChildren(outils, grille);
  }
  /* Les stands : un stand par joueur de mon serveur (annonces publiées ou collées), ceux avec qui un échange est possible d'abord.
     Dans chaque stand, ce qu'il propose et ce qu'il cherche, en images ; ce qui me concerne est mis en avant. */
  function rendreEchanges() {
    const moi = echangeAnnonce(), toutes = echangeToutes(), commune = echangeCommunes, r = ECHANGE.rapprocher(moi, toutes), auj = ECHANGE.jourDe(Date.now());
    const outils = el("div", "ech-outils");
    if (reglages.relais) {
      const b = bouton(commune.attente ? "Recherche…" : "Actualiser", "bouton", () => { if (echangeActualiser(true)) rendre(); else dire("La liste vient d'être mise à jour."); }, "Relire les annonces publiées sur ton serveur");
      b.disabled = commune.attente || !echangeServeur(); outils.append(b);
    }
    outils.append(bouton("Coller des annonces", reglages.relais ? "bouton-petit" : "bouton", () => equipDemanderTexte("Colle une ou plusieurs annonces", "", t => {
      const n = echangeAjouter(t); rendre();
      dire(n ? n + (n > 1 ? " annonces lues." : " annonce lue.") : "Aucune annonce reconnue : copie le message entier, code compris.", !n);
    }, true), "Copie des messages du salon Discord, même plusieurs d'un coup"));
    if (e.annonces.length) outils.append(bouton("Oublier les annonces collées", "bouton-petit", () => { e.annonces = []; sauver(); rendre(); dire("Annonces collées oubliées."); }));
    const ici = toutes.filter(a => ECHANGE.cle(a.serveur) === ECHANGE.cle(moi.serveur) && !(moi.pseudo && ECHANGE.cle(a.pseudo) === ECHANGE.cle(moi.pseudo)));
    const parPseudo = new Map(r.echanges.map(x => [x.a, x]));
    let stands = r.echanges.concat(ici.filter(a => !parPseudo.has(a)).map(a => ({ a, recois: [], donnes: [] })));
    if (ici.length) {
      const champ = el("input"); champ.type = "search"; champ.className = "ech-recherche"; champ.placeholder = "Chercher un joueur ou un archimonstre…"; champ.value = standsRecherche;
      champ.addEventListener("input", () => { standsRecherche = champ.value; remplir(); });
      outils.append(champ, segmente([["tous", "Tous les stands"], ["utiles", "Échange possible"]], standsFiltre, x => { standsFiltre = x; remplir(); }, "Stands"),
        el("span", "note", ici.length + (ici.length > 1 ? " stands" : " stand") + " sur ton serveur" + (r.ailleurs ? " · " + r.ailleurs + " ailleurs" : "")));
    }
    const l = el("div", "ech-cartes ech-stands");
    const gfx = new Map(ECHANGE.LISTE.map(x => [x[0], x[2]]));
    const vignette = (id, classe, titre) => {
      const v = el("span", "ech-vignette " + classe), img = document.createElement("img");
      img.alt = ""; img.loading = "lazy"; chargerImage(img, "https://api.dofusdb.fr/img/monsters/" + gfx.get(id) + ".png", () => { img.remove(); v.textContent = (ECHANGE.NOMS.get(id) || "?").slice(0, 2); });
      v.title = ECHANGE.NOMS.get(id) + (titre ? " · " + titre : ""); v.append(img); return v;
    };
    const rayon = (titre, ids, utiles, classe, quoi) => {
      const b = el("div", "ech-rayon"), t = el("div", "ech-rayon-titre"), g = el("div", "ech-vignettes"), u = new Set(utiles);
      t.append(el("strong", "", titre), el("span", "note", ids.length ? ids.length + (u.size ? " · " + u.size + " pour toi" : "") : "rien"));
      const tries = ids.slice().sort((a, c) => (u.has(c) - u.has(a)));
      tries.slice(0, 36).forEach(id => g.append(vignette(id, u.has(id) ? classe : "", u.has(id) ? quoi : "")));
      if (tries.length > 36) g.append(el("span", "ech-plus", "+" + (tries.length - 36)));
      b.append(t, g); return b;
    };
    const teinte = t => { let h = 0; for (const c of ECHANGE.cle(t) || "x") h = (h * 31 + c.charCodeAt(0)) % 360; return h; };
    function remplir() {
      const q = norm(standsRecherche).trim();
      const vus = stands.filter(x => (standsFiltre === "tous" || x.recois.length || x.donnes.length)
        && (!q || norm(x.a.pseudo).includes(q) || x.a.propose.concat(x.a.cherche).some(i => norm(ECHANGE.NOMS.get(i)).includes(q))));
      l.replaceChildren();
      if (!ECHANGE.serveurValide(moi.serveur)) { l.append(el("p", "vide", "Choisis d'abord ton serveur : on n'échange qu'entre joueurs du même serveur.")); return; }
      if (!ici.length) { l.append(el("p", "vide", commune.attente ? "Je cherche les stands de ton serveur…" : commune.erreur ? "La liste commune est indisponible pour l'instant. Tu peux réessayer, ou coller des annonces du salon Discord." : reglages.relais ? "Aucun stand sur ton serveur pour l'instant : publie ton annonce, tu ouvriras le premier." : "Copie les annonces du salon Discord, puis colle-les ici : chaque joueur aura son stand.")); return; }
      if (!vus.length) { l.append(el("p", "vide", standsFiltre === "utiles" && !q ? "Aucun échange possible pour l'instant : passe sur « Tous les stands » pour voir ce que chacun propose." : "Aucun stand ne correspond.")); return; }
      vus.forEach(x => {
        const utile = x.recois.length || x.donnes.length, age = auj - x.a.jour;
        const c = el("article", "ech-carte ech-stand" + (utile ? " utile" : ""));
        c.style.setProperty("--teinte", teinte(x.a.pseudo || x.a.serveur));
        const auvent = el("div", "ech-auvent"), h = el("div", "ech-carte-tete"), nom = el("div", "ech-stand-nom");
        const initiale = el("span", "ech-avatar", (x.a.pseudo || "?").slice(0, 1).toUpperCase());
        nom.append(el("h3", "", x.a.pseudo || "Joueur sans pseudo"), el("span", "note" + (age > 14 ? " ech-vieux" : ""), (age <= 0 ? "ouvert aujourd'hui" : age === 1 ? "ouvert hier" : "ouvert il y a " + age + " jours") + (age > 14 ? ", peut-être plus à jour" : "")));
        h.append(initiale, nom);
        if (utile) h.append(el("span", "ech-badge", (x.recois.length && x.donnes.length ? "Échange possible" : x.recois.length ? "Il a ce qu'il te faut" : "Tu as ce qu'il cherche")));
        const resume = el("p", "ech-resume");
        resume.append(el("span", "recois", "Tu peux recevoir (" + x.recois.length + ")"), " · ", el("span", "donnes", "Tu peux donner (" + x.donnes.length + ")"));
        const actions = el("div", "ech-stand-actions");
        if (x.a.pseudo && utile) actions.append(bouton("Copier le message", "bouton-petit", () => copierTexte(ECHANGE.messageJeu(x)).then(() => dire("Message pour " + x.a.pseudo + " copié : colle-le dans le chat du jeu.")), "Message privé à coller dans le chat de Dofus"));
        if (x.a.pseudo) actions.append(bouton("Copier le pseudo", "bouton-petit", () => copierTexte(x.a.pseudo).then(() => dire("Pseudo « " + x.a.pseudo + " » copié."))));
        c.append(auvent, h, resume, rayon("Propose", x.a.propose, x.recois, "pour-moi", "il le propose et tu le cherches"), rayon("Cherche", x.a.cherche, x.donnes, "je-donne", "tu l'as en double"), actions);
        l.append(c);
      });
    }
    remplir();
    corps.replaceChildren(outils, l);
  }
  /* Mon annonce est-elle en ligne, jusqu'à quand, et toujours d'actualité ? */
  function rendreEnLigne() {
    const ok = reglages.relais && echangePubliee(), m = echangeMienne(), a = echangeAnnonce();
    enLigne.hidden = !ok;
    if (!ok) return;
    const fin = new Date(echanges().envoi + ECHANGE_DUREE).toLocaleDateString("fr-FR", { day: "numeric", month: "long" });
    const change = m && ECHANGE.coder({ ...a, jour: m.jour }) !== ECHANGE.coder(m), s = (n, t) => n + " " + t + (n > 1 ? "s" : "");
    enLigne.replaceChildren(el("strong", "", "✓ Ton annonce est en ligne jusqu'au " + fin), m ? " : " + m.pseudo + ", " + m.serveur + ", " + s(m.propose.length, "proposé") + ", " + s(m.cherche.length, "recherché") + "." : ".",
      ...(change ? [" ", el("span", "ech-change", "Tu as fait des changements depuis : mets-la à jour pour que les autres les voient.")] : []));
  }
  function rendrePied() {
    rendreEnLigne();
    const a = echangeAnnonce(), okServeur = ECHANGE.serveurValide(a.serveur), okPseudo = ECHANGE.pseudoValide(a.pseudo);
    const copier = bouton("Copier mon annonce", reglages.relais ? "bouton-petit" : "bouton", () => copierTexte(ECHANGE.texte(echangeAnnonce())).then(() => dire("Annonce copiée : colle-la dans le salon Discord.")));
    copier.disabled = !okServeur || !(a.propose.length || a.cherche.length) || !!(a.pseudo && !okPseudo);
    const boutons = [copier];
    if (reglages.relais) {
      const publiee = echangePubliee(), envoi = bouton(publiee ? "Mettre à jour mon annonce" : "Publier mon annonce", "bouton", () => {
        const x = echangeAnnonce();
        if (!publiee && !confirm("Publier ton annonce ?\n\nTous les utilisateurs de Compagnon et le salon Discord verront ton pseudo (" + x.pseudo + "), ton serveur (" + x.serveur + ") et tes listes.\n\nElle reste 14 jours dans la liste commune, et tu peux l'en retirer quand tu veux. Le message Discord, lui, reste dans le salon.")) return;
        envoi.disabled = true; dire("Envoi en cours…"); echangeEnvoyee = ECHANGE.coder(x); envoyer("echange-envoyer:" + echangeCle() + " " + echangeEnvoyee);
      });
      envoi.disabled = !okServeur || !okPseudo || !a.propose.length;
      if (envoi.disabled) envoi.title = "Il faut un serveur, un pseudo et au moins un double";
      if (publiee) boutons.push(bouton("Retirer mon annonce", "bouton-petit", ev => { ev.target.disabled = true; dire("Retrait en cours…"); envoyer("echange-envoyer:" + echangeCle()); }, "L'enlever de la liste commune (le message Discord reste dans le salon)"));
      boutons.push(envoi);
    }
    const manque = !okServeur ? "Choisis ton serveur pour préparer ton annonce." : a.pseudo && !okPseudo ? "Un pseudo ne contient que des lettres et des tirets." : !a.pseudo ? "Sans pseudo, les autres devront te répondre sur Discord." : "";
    pied.replaceChildren(el("span", "note", manque), ...boutons);
  }
  function rendre() {
    if (vue === "liste") rendreListe(); else rendreEchanges();
    rendrePied(); compter();
  }
  const recu = () => { if (vue === "echanges") rendreEchanges(); compter(); };      // la liste commune vient d'arriver : ne touche pas à une saisie en cours
  echangeFenetre = { fermer, dire, rendre, recu, page: !!enPage };
  echangeActualiser();
  fen.append(tete, ligne, onglets, corps, statut, enLigne, pied);
  if (enPage) { fen.classList.add("ech-page"); croix.hidden = true; document.getElementById("echanges-page").replaceChildren(fen); }
  else { fond.append(fen); document.body.append(fond); }
  rendre();
  if (!enPage) (e.serveur ? croix : choixServeur).focus();
  else if (!e.serveur) choixServeur.focus();
}
function recevoirEnvoiEchange(msg) {
  if (msg.ok) { echanges().envoi = msg.retrait ? 0 : Date.now(); echanges().publiee = msg.retrait ? "" : echangeEnvoyee; sauver(); }
  if (echangeFenetre) { echangeFenetre.rendre(); echangeFenetre.dire(msg.message, !msg.ok); }
}
document.getElementById("btn-echanges").addEventListener("click", () => aller("echanges"));
