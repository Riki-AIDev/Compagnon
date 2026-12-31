/* ═══ Atelier partagé : plusieurs joueurs suivent ensemble les crafts d'une liste ═══
   Le créateur partage sa liste « À fabriquer » ; le relais (relais/relais.mjs, adresses /atelier) lui donne un code de 8 caractères.
   Ceux qui ont le code le rejoignent avec leur pseudo en jeu et cochent les crafts faits (intermédiaires et finaux) et les ressources rassemblées : tout le monde voit qui a fait quoi.
   Seuls des numéros d'objets, des quantités, des pseudos et des dates passent par le relais. La clé du créateur (etat.atelierPartage.cle) reste sur son PC :
   elle seule permet de remplacer la liste ou de supprimer l'atelier. Rafraîchi toutes les 10 s tant que l'Atelier est affiché.
   Messages : atelier-relais:<action> <donnée> → { type: "atelier-partage", action, ok, code, liste, coches, membres, maj | message }. */
const AP_INTERVALLE = 10000;
let apDonnees = null, apMinuteur = null, apAttente = false, apStatutTexte = "", apStatutKo = false, apRejoint = false;

const apEtat = () => etat.atelierPartage || (etat.atelierPartage = { code: "", cle: "", pseudo: "" });
const apCreateur = () => !!apEtat().cle;
function apPseudoParDefaut() {
  const e = apEtat();
  if (e.pseudo) return e.pseudo;
  const p = String(echanges().pseudo || "");
  return ECHANGE.pseudoValide(ECHANGE.nettoyer(p)) ? ECHANGE.nettoyer(p) : "";
}
const apPseudoValide = p => ECHANGE.pseudoValide(ECHANGE.nettoyer(p));
function apCleNeuve() { const o = new Uint8Array(16); crypto.getRandomValues(o); return [...o].map(x => x.toString(16).padStart(2, "0")).join(""); }
function apEnvoyer(action, donnee) {
  apAttente = true;
  envoyer("atelier-relais:" + action + " " + (typeof donnee === "string" ? donnee : JSON.stringify(donnee)));
}
function apStatut(t, ko) { apStatutTexte = t || ""; apStatutKo = !!ko; const s = document.getElementById("ap-statut"); if (s) { s.textContent = apStatutTexte; s.hidden = !apStatutTexte; s.classList.toggle("erreur", apStatutKo); } }

/* ── À faire : les ressources à rassembler, puis les crafts (objets de la liste et intermédiaires, comme dans l'Atelier, sans le stock) ──
   Ressources et crafts se cochent de la même façon (coches[id] = [pseudo, date]) : un objet est soit une ressource, soit un craft. */
function apEtapes(liste) {
  const bib = bibliothequeRecettes, fab = new Map(), brut = new Map(), manque = new Set();
  const besoin = (id, qte, prof) => {
    const r = bib.recettes[id];
    if (!r) { if (prof === 0) { if (!bib.sansRecette.includes(id)) manque.add(id); } else brut.set(id, (brut.get(id) || 0) + qte); return; }
    if (prof > 8) return;
    fab.set(id, (fab.get(id) || 0) + qte);
    r.ing.forEach(([i, q]) => besoin(i, q * qte, prof + 1));
  };
  liste.forEach(([id, q]) => besoin(id, q, 0));
  const finaux = new Set(liste.map(c => c[0]));
  const niv = id => (bib.recettes[id] || {}).niv || 0, nom = id => (bib.recettes[id] || {}).nom || "Objet " + id;
  const etapes = [...fab].map(([id, n]) => ({ id, n, final: finaux.has(id) }))
    .sort((a, b) => (a.final - b.final) || niv(a.id) - niv(b.id) || nom(a.id).localeCompare(nom(b.id), "fr"));
  const nomObj = id => (bib.objets[id] && bib.objets[id].nom) || "Objet " + id;
  const ressources = [...brut].map(([id, n]) => ({ id, n, ressource: true })).sort((a, b) => nomObj(a.id).localeCompare(nomObj(b.id), "fr"));
  return { etapes, ressources, manque: [...manque] };
}
function apIlYa(t) {
  const m = Math.max(0, Math.round((Date.now() - t) / 60000));
  if (m < 1) return "à l'instant";
  if (m < 60) return "il y a " + m + " min";
  const h = Math.round(m / 60);
  return h < 24 ? "il y a " + h + " h" : "il y a " + Math.round(h / 24) + " j";
}

/* ── Affichage ── */
function apCarte() {
  let c = document.getElementById("atelier-partage");
  if (c) return c;
  const avant = document.querySelector("#metiers > .mt-duo");
  if (!avant) return null;
  c = el("article", "carte ap-carte"); c.id = "atelier-partage";
  avant.before(c);
  return c;
}
function afficherAtelierPartage() {
  const c = apCarte();
  if (!c) return;
  const e = apEtat(), bouton = (t, f, classe, titre) => { const b = el("button", classe || "bouton-petit", t); b.type = "button"; if (titre) b.title = titre; b.addEventListener("click", f); return b; };
  const statut = el("p", "pres-etat ap-statut", apStatutTexte); statut.id = "ap-statut"; statut.hidden = !apStatutTexte; statut.classList.toggle("erreur", apStatutKo); statut.setAttribute("role", "status");
  const tete = el("div", "ap-tete");
  tete.append(el("h2", "", "Atelier partagé"));

  if (!e.code) {
    const pseudo = document.createElement("input"), code = document.createElement("input");
    pseudo.type = "text"; pseudo.maxLength = 25; pseudo.placeholder = "Ton pseudo en jeu"; pseudo.value = apPseudoParDefaut(); pseudo.setAttribute("aria-label", "Ton pseudo en jeu"); pseudo.className = "ap-champ";
    code.type = "text"; code.maxLength = 12; code.placeholder = "Code (8 caractères)"; code.setAttribute("aria-label", "Code d'un atelier partagé"); code.className = "ap-champ ap-code-champ";
    const verifier = () => {
      const p = ECHANGE.nettoyer(pseudo.value);
      if (!apPseudoValide(p)) { apStatut("Écris ton pseudo en jeu (lettres et tirets, 2 à 25 caractères).", true); pseudo.focus(); return ""; }
      e.pseudo = p; sauver(); return p;
    };
    const partager = bouton("Partager ma liste", () => {
      const p = verifier(); if (!p) return;
      const liste = metiersEtat().liste.filter(x => bibliothequeRecettes.recettes[x.id]).slice(0, 40).map(x => [x.id, x.qte]);
      if (!liste.length) { apStatut("Ta liste « À fabriquer » est vide : ajoute d'abord ce que vous voulez fabriquer ensemble.", true); return; }
      const cle = apCleNeuve();
      e.cle = cle; sauver();
      apStatut("Création de l'atelier…");
      apEnvoyer("creer", { cle, pseudo: p, liste });
    }, "bouton", "Envoie ta liste « À fabriquer » au relais de Compagnon et te donne un code à transmettre");
    const rejoindre = bouton("Rejoindre", () => {
      const p = verifier(); if (!p) return;
      const k = code.value.toUpperCase().replace(/[^A-Z0-9]/g, "");
      if (!/^[A-HJ-NP-Z2-9]{8}$/.test(k)) { apStatut("Ce code ne ressemble pas à un code d'atelier (8 caractères, sans O, I, 0 ni 1).", true); code.focus(); return; }
      e.code = k; e.cle = ""; sauver();
      apStatut("Connexion à l'atelier…");
      apEnvoyer("rejoindre", { code: k, pseudo: p }); apRejoint = true;
      afficherAtelierPartage();
    });
    code.addEventListener("keydown", ev => { if (ev.key === "Enter") rejoindre.click(); });
    const ligne1 = el("div", "ap-ligne"), ligne2 = el("div", "ap-ligne");
    ligne1.append(pseudo, partager);
    ligne2.append(code, rejoindre);
    c.replaceChildren(tete, el("p", "note", "Fabriquez à plusieurs : partage ta liste « À fabriquer », donne le code à tes amis, et chacun coche les ressources qu'il a rassemblées et les crafts qu'il a faits. Seuls les objets, les quantités et vos pseudos passent par le relais de Compagnon."), ligne1, ligne2, statut);
    return;
  }

  const code = el("button", "ap-code", e.code); code.type = "button"; code.title = "Copier le code pour le donner à tes amis";
  code.addEventListener("click", () => copierTexte(e.code).then(() => apStatut("Code copié : donne-le à ceux qui fabriquent avec toi.")));
  tete.append(code);
  const d = apDonnees && apDonnees.code === e.code ? apDonnees : null;
  if (!d) { c.replaceChildren(tete, el("p", "vide", apAttente ? "Chargement de l'atelier…" : "Atelier introuvable pour l'instant."), statut, apPied(bouton)); return; }

  const bib = bibliothequeRecettes, { etapes, ressources, manque } = apEtapes(d.liste), faites = etapes.filter(x => d.coches[x.id]).length, reunies = ressources.filter(x => d.coches[x.id]).length;
  const membres = el("div", "ap-membres");
  membres.append(el("span", "ap-membres-titre", "Participants :"), ...d.membres.map(([p, t]) => { const x = el("span", "ap-membre" + (ECHANGE.cle(p) === ECHANGE.cle(e.pseudo) ? " moi" : ""), p); x.title = "Vu " + apIlYa(t); return x; }));
  const jauge = el("div", "ap-avance");
  const avance = (texte, a, b) => { const barre = el("div", "ap-jauge"), plein = el("span", ""); plein.style.width = (b ? 100 * a / b : 0) + "%"; barre.append(plein); jauge.append(el("strong", "", texte), barre); };
  if (ressources.length) avance(reunies + " / " + ressources.length + " ressources rassemblées", reunies, ressources.length);
  avance(faites + " / " + etapes.length + " crafts faits", faites, etapes.length);
  const liste = el("div", "ap-etapes");
  if (!etapes.length) liste.append(el("p", "vide", manque.length ? "Les recettes de cet atelier ne sont pas encore sur ton ordinateur." : "Rien à fabriquer dans cet atelier."));
  const ligne = x => {
    const r = bib.recettes[x.id], o = bib.objets[x.id], nom = (r && r.nom) || (o && o.nom) || "Objet " + x.id, fait = d.coches[x.id];
    const l = el("label", "ap-etape" + (fait ? " fait" : "") + (x.ressource ? " ressource" : "")), cb = document.createElement("input");
    cb.type = "checkbox"; cb.checked = !!fait; cb.title = x.ressource ? "Coche quand cette ressource est rassemblée" : "Coche quand ce craft est fait";
    cb.addEventListener("change", () => apCocher(x.id, cb.checked));
    const texte = el("span", "ap-etape-texte");
    texte.append(el("strong", "", nom + " × " + x.n), el("small", "", r ? "niv. " + r.niv + (r.job ? " · " + r.job : "") : x.ressource ? "à rassembler" : ""));
    l.dataset.nom = nom;
    l.append(cb, iconeObjet((o && o.img) || (r && r.img)), texte, el("span", "ap-qui", fait ? "✓ " + fait[0] + " · " + apIlYa(fait[1]) : ""));
    return l;
  };
  const section = (titre, l) => { if (l.length) liste.append(el("div", "ap-section", titre), ...l.map(ligne)); };
  section("Ressources à rassembler", ressources);
  section("Étapes intermédiaires", etapes.filter(x => !x.final));
  section("Objets finaux", etapes.filter(x => x.final));
  const sorties = [tete, membres, jauge];
  if (manque.length) {
    sorties.push(el("p", "note", manque.length + " recette(s) de cet atelier ne sont pas sur ton ordinateur."), bouton("Charger les recettes", () => apChargerRecettes(d)));
  }
  sorties.push(liste, statut, apPied(bouton));
  c.replaceChildren(...sorties);
}
function apPied(bouton) {
  const e = apEtat(), pied = el("div", "barre-groupe ap-pied");
  if (apDonnees && apDonnees.code === e.code) pied.append(bouton("Copier dans mon Atelier", apCopierListe, "", "Ajoute les objets de cet atelier à ta liste « À fabriquer », pour voir les ressources à rassembler"));
  if (apCreateur()) {
    pied.append(bouton("Remplacer par ma liste", () => {
      const liste = metiersEtat().liste.filter(x => bibliothequeRecettes.recettes[x.id]).slice(0, 40).map(x => [x.id, x.qte]);
      if (!liste.length) { apStatut("Ta liste « À fabriquer » est vide.", true); return; }
      if (!confirm("Remplacer les objets de l'atelier par ta liste « À fabriquer » actuelle ? Les crafts déjà cochés restent cochés.")) return;
      apEnvoyer("liste", { code: e.code, cle: e.cle, liste });
    }), bouton("Supprimer l'atelier", () => {
      if (!confirm("Supprimer cet atelier partagé pour tout le monde ? Personne ne pourra plus le rouvrir.")) return;
      apEnvoyer("supprimer", { code: e.code, cle: e.cle });
    }));
  }
  pied.append(bouton(apCreateur() ? "Fermer ici" : "Quitter", () => {
    if (apCreateur() && !confirm("Fermer l'atelier sur ce PC ? Il reste en ligne pour les autres, mais tu ne pourras plus changer sa liste ni le supprimer (sauf si tu le rouvres avec son code, en simple participant).")) return;
    apOublier(""); afficherAtelierPartage();
  }));
  return pied;
}
function apOublier(message) {
  const e = apEtat();
  e.code = ""; e.cle = ""; apDonnees = null; apRejoint = false; sauver();
  apStatut(message || "");
}

/* ── Actions ── */
function apCocher(id, fait) {
  const e = apEtat(), d = apDonnees;
  if (!d) return;
  if (fait) d.coches[id] = [e.pseudo, Date.now()]; else delete d.coches[id];      // tout de suite à l'écran ; la réponse du relais fait foi
  const r = bibliothequeRecettes.recettes[id], k = "ap:" + e.code + ":" + id;      // les fabrications cochées par moi, pas les ressources
  if (r) { if (fait) hcNoter("craft", r.nom, { d: "Atelier partagé", k }); else hcCorriger(k, { x: 1 }); }
  afficherAtelierPartage();
  apEnvoyer("cocher", { code: e.code, pseudo: e.pseudo, id, fait });
}
function apChargerRecettes(d) {
  if (metiersOccupe()) { apStatut("Un autre téléchargement est en cours : réessaie dans un instant.", true); return; }
  apStatut("Téléchargement des recettes…");
  metiersCharger(d.liste.map(c => c[0]), () => { sauverBibliotheque(); apStatut(""); afficherAtelierPartage(); });
}
function apCopierListe() {
  const d = apDonnees, m = metiersEtat();
  if (!d) return;
  let n = 0;
  d.liste.forEach(([id, q]) => { if (!bibliothequeRecettes.recettes[id]) return; const c = m.liste.find(x => x.id === id); if (c) c.qte = Math.max(c.qte, q); else m.liste.push({ id, qte: q }); n++; });
  sauver(); afficherMetiers();
  apStatut(n ? n + " objet(s) dans ta liste « À fabriquer »." : "Charge d'abord les recettes de l'atelier.", !n);
}

/* ── Réponses du relais ── */
function recevoirAtelierPartage(msg) {
  apAttente = false;
  const e = apEtat();
  if (msg.ok && msg.action === "supprimer") { apOublier("Atelier supprimé."); afficherAtelierPartage(); return; }
  if (!msg.ok) {
    if (msg.action === "creer") e.cle = "";
    if (msg.statut === 404 && msg.action !== "creer") { apOublier(msg.message || "Cet atelier n'existe plus."); afficherAtelierPartage(); return; }
    if (msg.action === "rejoindre" && !apDonnees) { e.code = ""; sauver(); }
    if (msg.action !== "lire" || !msg.hors_ligne) apStatut(msg.message || "Le relais a refusé la demande.", true);
    else apStatut("Relais injoignable : l'atelier n'est plus à jour.", true);
    afficherAtelierPartage(); return;
  }
  if (msg.action === "creer") { e.code = msg.code; sauver(); apStatut("Atelier créé ! Donne le code " + msg.code + " à ceux qui fabriquent avec toi (clique dessus pour le copier)."); }
  else if (msg.action === "rejoindre" && apStatutTexte.startsWith("Connexion")) apStatut("");
  else if (msg.action === "liste") apStatut("Liste de l'atelier remplacée.");
  else if (msg.action === "lire" && apStatutKo && /injoignable/.test(apStatutTexte)) apStatut("");
  if (msg.code !== e.code) return;
  apDonnees = { code: msg.code, liste: msg.liste || [], coches: msg.coches || {}, membres: msg.membres || [], maj: msg.maj || 0 };
  const { manque } = apEtapes(apDonnees.liste);
  if (manque.length && !metiersOccupe()) apChargerRecettes(apDonnees);       // les recettes manquantes sont téléchargées une fois
  afficherAtelierPartage();
}

/* ── Rafraîchissement : seulement quand l'Atelier est affiché ── */
function apTic() {
  const e = apEtat(), page = document.getElementById("metiers");
  if (!e.code || !page || !page.classList.contains("visible") || document.hidden || apAttente) return;
  if (!apRejoint && e.pseudo) { apRejoint = true; apEnvoyer("rejoindre", { code: e.code, pseudo: e.pseudo }); return; }      // à l'ouverture : on se signale aux autres
  apEnvoyer("lire", e.code);
}
function ouvrirAtelierPartage() {
  afficherAtelierPartage();
  apTic();
  if (!apMinuteur) apMinuteur = setInterval(apTic, AP_INTERVALLE);
}
