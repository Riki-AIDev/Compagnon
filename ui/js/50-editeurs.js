/* ═══ Éditeurs de la carte : plusieurs personnes choisies saisissent les passages bloqués ═══
   Le responsable crée un code par éditeur (« Équipe… ») ; la personne le colle dans Paramètres → À propos → Rang éditeur et l'outil de la carte apparaît.
   Chacun garde ses passages sur son PC ; le relais (relais/editeurs.mjs) en tient une copie, visible des autres éditeurs, en violet.
   Ceux du responsable font foi : il accepte (les propositions passent dans les siens) ou refuse. Rien ne va aux joueurs sans donnees-passages.js.
   Gardé dans localStorage « compagnon-editeur » : { code, nom, rang, maj, refus, retire }. Le code ne part que vers le relais.
   Messages : editeur-relais:<action> <json> → { type: "editeur", action, ok, … | message, statut, hors_ligne }. */
const ED_CLE = "compagnon-editeur", ED_INTERVALLE = 60000, ED_ENVOI = 4000;
const EDS = Object.assign({ code: "", nom: "", rang: "", maj: 0, refus: null, retire: false },
  (() => { try { return JSON.parse(localStorage.getItem(ED_CLE) || "{}"); } catch (_) { return {}; } })());
const EDV = { autres: [], refus: null, serie: 0, enCours: "", statut: "", ko: false, nouveau: null, minuteur: 0, tic: 0, essai: "", dernier: 0 };

const edActif = () => !!EDS.code && !EDS.retire;
const edAdmin = () => edActif() && EDS.rang === "admin";
/* l'outil n'apparaît qu'aux éditeurs (et à qui a déjà saisi des passages avant l'arrivée des rangs) */
const edAcces = () => edActif() || (!EDS.retire && cartePassages.modifications() > 0);
function edGarder() { try { localStorage.setItem(ED_CLE, JSON.stringify(EDS)); } catch (_) { /* rien */ } }
const edTexte = o => JSON.stringify(Passages.unir([o]) || {});
function edDire(texte, ko) { EDV.statut = texte || ""; EDV.ko = !!ko; edAfficher(); }

function edDemander(action, donnee) {
  if (EDV.enCours) return false;
  EDV.enCours = action;
  envoyer("editeur-relais:" + action + " " + JSON.stringify({ code: EDV.essai || EDS.code, ...donnee }));
  return true;
}
const edEntrer = () => edDemander("entrer", {});
function edEnvoyer() {
  clearTimeout(EDV.minuteur);
  if (!edActif()) return;
  if (carteEdition.trait || !edDemander("envoyer", { base: EDS.maj, passages: cartePassages.garder(), ...(edAdmin() ? { refus: edRefusUtiles() } : {}) })) { edPlanifier(); return; }
  EDV.parti = edEmpreinteLocale();
}
function edPlanifier() { clearTimeout(EDV.minuteur); if (edActif()) EDV.minuteur = setTimeout(edEnvoyer, ED_ENVOI); }
/* ce que le relais doit connaître de moi : mes passages, et les refus si je suis responsable */
const edEmpreinteLocale = () => edTexte(cartePassages.garder()) + (edAdmin() ? edTexte(edRefusUtiles()) : "");
/* un passage refusé puis accepté n'est plus un refus */
const edRefusUtiles = () => cartePassages.propositions(EDS.refus || {}, null);
function edRefuser(o) { EDS.refus = Passages.unir([EDS.refus, o]); EDV.refus = EDS.refus; EDV.serie++; edGarder(); edPlanifier(); edAfficher(); carteDessiner(); }

/* appelé après chaque modification de mes passages (49-passages.js) */
function edChange() { EDV.serie++; if (edActif()) { edPlanifier(); edAfficher(); } }

/* propositions des autres : ce qui changerait la carte telle que je la vois, hors refus */
let edCache = { cle: "" };
function edPropositions() {
  const cle = EDV.serie + "|" + cartePassages.version();
  if (edCache.cle !== cle) edCache = { cle, l: edActif() ? EDV.autres.map(a => ({ a, p: cartePassages.propositions(a.passages, EDV.refus) })) : [] };
  return edCache.l;
}
/* entrées proposées sur la carte affichée : [{ nom, t, ouvre }] */
function edIci() {
  const [m, e] = [carteVue.monde, carteVue.etage], l = [];
  edPropositions().forEach(({ a, p }) => ["bloque", "ouvre"].forEach(g => (((p[g] || {})[m] || {})[e] || []).forEach(t => l.push({ nom: a.nom, t, ouvre: g === "ouvre" }))));
  return l;
}
function edSous(atomes) { return edIci().filter(x => Passages.lireEntree(x.t).some(a => atomes.includes(a))); }
function edRefuserAtomes(atomes) {
  const l = edSous(atomes); if (!l.length) return;
  const m = carteVue.monde, e = carteVue.etage, liste = o => ({ [m]: { [e]: l.filter(x => x.ouvre === o).map(x => x.t) } });
  edRefuser({ bloque: liste(false), ouvre: liste(true) });
}

function recevoirEditeur(msg) {
  if (msg.action === "prix") { prixEnvoye(msg); return; }     // 65-prix-hdv.js
  if (carteEdition.trait) { setTimeout(() => recevoirEditeur(msg), 400); return; }       // pas au milieu d'un tracé
  EDV.enCours = "";
  const essai = EDV.essai; EDV.essai = "";
  if (msg.action === "entrer" && essai && msg.ok) Object.assign(EDS, { code: essai, retire: false, maj: 0, refus: null }), EDV.saisi = "";
  else if (essai && !msg.ok) { edDire(msg.message || "Activation impossible.", true); return; }
  if (!edActif()) return;
  if (!msg.ok && msg.statut === 409) {                     // le même code a servi sur un autre PC : réunir, puis renvoyer
    EDS.maj = msg.maj; edReunir(msg); edEnvoyer(); return;
  }
  if (!msg.ok) {
    if (msg.statut === 403 && (msg.action === "entrer" || msg.action === "envoyer")) {
      EDS.retire = true; edGarder(); EDV.autres = []; EDV.serie++;
      if (carteDom && carteEdition.actif) carteEditer(false);
      edDire("Ton rang d'éditeur a été retiré. Tes passages restent sur ce PC.", true); if (carteDom) carteMajEdition(); return;
    }
    edDire((msg.message || "Relais indisponible.") + (msg.action === "entrer" || msg.action === "envoyer" ? " Tes passages sont gardés ici et partiront plus tard." : ""), true);
    return;
  }
  if (msg.action === "envoyer") {
    EDS.maj = msg.maj; edGarder();
    if (EDV.parti !== edEmpreinteLocale()) edPlanifier();   // d'autres passages saisis pendant l'envoi
    edDire("Envoyé à l'équipe à " + new Date().toLocaleTimeString("fr", { hour: "2-digit", minute: "2-digit" }) + "."); return;
  }
  EDS.nom = msg.nom; EDS.rang = msg.rang; EDV.autres = msg.autres || []; EDV.refus = msg.refus; EDV.serie++; EDV.dernier = Date.now();
  if (msg.nouveau) EDV.nouveau = { code: msg.nouveau, pour: msg.pour };
  if (msg.maj !== EDS.maj || essai) { EDS.maj = msg.maj; edReunir(msg); }
  else if (edAdmin()) EDV.refus = Passages.unir([EDS.refus, msg.refus]) || msg.refus;
  let retires = false;
  if (!edAdmin()) { retires = cartePassages.oublier(msg.refus); if (retires) cartePassagesChange(); }
  edGarder();
  if (edEmpreinteLocale() !== edTexte(msg.passages) + (edAdmin() ? edTexte(cartePassages.propositions(msg.refus, null)) : "")) edPlanifier();
  edDire(retires ? "Des passages que tu avais saisis ont été refusés par le responsable : ils sont retirés." : essai ? "Bienvenue " + EDS.nom + " : l'outil est sur la page Carte." : "Équipe à jour.");
  if (carteDom) { carteMajEdition(); carteDessiner(); }
}
/* reprendre ce que le relais connaît de moi, sans rien perdre d'ici */
function edReunir(msg) {
  if (edAdmin()) { EDS.refus = Passages.unir([EDS.refus, msg.refus]); EDV.refus = EDS.refus; }
  edGarder();
  if (cartePassages.ajouter(msg.passages || {}).change) cartePassagesChange();
}

/* ── Rafraîchissement : à l'ouverture de l'édition, puis chaque minute tant qu'elle est affichée ── */
function edSurveiller(oui) {
  clearInterval(EDV.tic); EDV.tic = 0;
  if (!oui || !edActif()) return;
  edEntrer();
  EDV.tic = setInterval(() => { if (carteDom && carteVisible() && carteEdition.actif) edEntrer(); }, ED_INTERVALLE);
}

/* ── Carte des Paramètres ── */
function edCarteParametres() {
  const c = document.getElementById("param-editeur"); if (!c) return;
  const l = [el("h2", "", "Rang éditeur")];
  if (edActif()) {
    l.push(el("p", "note", "Tu es " + (edAdmin() ? "responsable" : "éditeur") + " de la carte (" + EDS.nom + "). Carte → « Modifier les passages » : tes passages partent à l'équipe tout seuls."),
      el("p", "note", "Prix en hôtel de vente : affiche la liste (sans objet ouvert), appuie sur la touche des prix, fais défiler, puis appuie de nouveau. Pendant ce temps, Compagnon relit en continu la partie de l'écran où se trouve la liste, deux minutes au plus. Les prix sont ensuite publiés pour tous les joueurs de ton serveur, sans ton nom."));
    const g = el("div", "barre-groupe");
    g.append(carteBouton("Ouvrir la carte", () => aller("carte")), carteBouton("Retirer le code de ce PC", () => demanderConfirmation("Retirer ton code d'éditeur de ce PC ? Tes passages restent ici et chez l'équipe. Il faudra le code pour revenir.", "Retirer").then(ok => {
      if (!ok) return;
      clearTimeout(EDV.minuteur); edSurveiller(false);
      Object.assign(EDS, { code: "", nom: "", rang: "", maj: 0, refus: null, retire: false }); EDV.autres = []; EDV.refus = null; EDV.nouveau = null; EDV.serie++; edGarder(); edDire("");
      if (carteDom) carteMajEdition();
    })));
    l.push(g);
  } else {
    l.push(el("p", "note", "Pour aider à indiquer les passages bloqués sur la carte du monde et à relever les prix en hôtel de vente. Le code est donné par le responsable de Compagnon ; sans lui, tu n'as rien à faire ici. Les autres éditeurs voient ton nom d'éditeur et les passages que tu saisis."));
    const g = el("div", "barre-groupe"), i = document.createElement("input");
    i.type = "text"; i.className = "saisie ed-code"; i.placeholder = "EDIT-…"; i.maxLength = 40; i.autocomplete = "off"; i.spellcheck = false; i.setAttribute("aria-label", "Code d'éditeur"); i.value = EDV.saisi || "";
    const f = () => { const v = i.value.trim().toUpperCase(); if (!v) return; if (EDV.enCours) return; EDV.essai = EDV.saisi = v; edDire("Vérification du code…"); edEntrer(); };
    i.addEventListener("keydown", ev => { if (ev.key === "Enter") f(); });
    g.append(i, carteBouton("Activer", f)); l.push(g);
  }
  if (EDV.statut) { const s = el("p", "note ed-statut" + (EDV.ko ? " erreur" : ""), EDV.statut); s.setAttribute("role", "status"); l.push(s); }
  c.replaceChildren(...l);
}

/* ── Panneau « Équipe » de la barre d'édition ── */
function edPanneau() {
  const z = carteEdition.dom && carteEdition.dom.equipe; if (!z || z.hidden) return;
  const garde = z.querySelector(".ed-nom"), saisi = garde ? garde.value : "", focus = garde && document.activeElement === garde, l = [];
  const s = n => (n > 1 ? "s" : ""), props = edPropositions();
  if (!props.length) l.push(el("p", "note", edAdmin() ? "Aucun éditeur pour l'instant : crée un code pour chaque personne." : "Personne d'autre n'a encore envoyé de passages."));
  props.forEach(({ a, p }) => {
    const n = Passages.compte(p), r = el("div", "ed-ligne"), nom = el("span", "ed-qui");
    nom.append(el("strong", "", a.nom), el("small", "", (a.rang === "admin" ? "responsable · " : "") + (a.actif === false ? "rang retiré · " : "") + (n ? n + (edAdmin() ? " à valider" : " passage" + s(n) + " que tu n'as pas") : "rien de nouveau") + (a.maj ? " · " + apIlYa(a.maj) : "")));
    r.append(nom);
    if (n) r.append(carteBouton("👁 Voir", () => edVoir(p), "bouton-petit", "Aller au premier de ces passages"));
    if (edAdmin()) {
      if (n) r.append(
        carteBouton("✓ Tout accepter", () => { if (cartePassages.ajouter(p).change) cartePassagesChange(); }, "bouton-petit", "Ajouter ces passages aux tiens (annulable avec ↶)"),
        carteBouton("✕ Tout refuser", () => demanderConfirmation("Refuser " + n + " passage" + s(n) + " de " + a.nom + " ? Ils seront retirés chez cette personne.", "Refuser").then(ok => { if (ok) edRefuser(p); }), "bouton-petit"));
      if (a.rang !== "admin") {
        r.append(carteBouton("Nouveau code", () => demanderConfirmation("Donner un nouveau code à " + a.nom + " ? L'ancien ne marchera plus.", "Nouveau code").then(ok => { if (ok) edGestion("ajouter", { id: a.id }); }), "bouton-petit"));
        r.append(a.actif === false
          ? carteBouton("Effacer", () => demanderConfirmation("Effacer " + a.nom + " avec ses passages et ses prix du relais ? Les passages que tu as acceptés restent.", "Effacer").then(ok => { if (ok) edGestion("retirer", { id: a.id, effacer: true }); }), "bouton-petit")
          : carteBouton("Retirer le rang", () => demanderConfirmation("Retirer le rang d'éditeur de " + a.nom + " ? Ses passages déjà envoyés restent à valider.", "Retirer").then(ok => { if (ok) edGestion("retirer", { id: a.id }); }), "bouton-petit"));
      }
    }
    l.push(r);
  });
  if (edAdmin()) {
    const g = el("div", "ed-ligne"), i = document.createElement("input");
    i.type = "text"; i.className = "ed-nom"; i.maxLength = 20; i.placeholder = "Nom du nouvel éditeur"; i.value = saisi; i.setAttribute("aria-label", "Nom du nouvel éditeur");
    const f = () => { if (i.value.trim() && edGestion("ajouter", { nom: i.value.trim() })) i.value = ""; };
    i.addEventListener("keydown", ev => { if (ev.key === "Enter") f(); });
    g.append(i, carteBouton("Créer son code", f)); l.push(g);
    if (EDV.nouveau) {
      const c = el("div", "ed-ligne ed-nouveau"), code = EDV.nouveau.code;
      c.append(el("span", "", "Code de " + EDV.nouveau.pour + " (affiché une seule fois) :"), el("code", "", code), carteBouton("📋 Copier", () => { copierTexte(code); edDire("Code copié : envoie-le en privé."); }), carteBouton("C'est noté", () => { EDV.nouveau = null; edAfficher(); }));
      l.push(c);
    }
    setTimeout(() => { if (focus) i.focus(); }, 0);
  }
  if (EDV.statut) l.push(el("p", "note ed-statut" + (EDV.ko ? " erreur" : ""), EDV.statut));
  z.replaceChildren(...l);
}
function edGestion(action, donnee) { if (edDemander(action, donnee)) return true; edDire("Un échange avec le relais est en cours : réessaie dans un instant.", true); return false; }
function edVoir(p) {
  for (const g of ["bloque", "ouvre"]) for (const [m, etages] of Object.entries(p[g] || {})) for (const [e, l] of Object.entries(etages)) {
    if (!l.length || !ency || !ency.monde || !ency.monde[m]) continue;
    if (carteVue.monde !== m) carteChangerMonde(m);
    carteVue.etage = e; carteGarder(); carteAfficher();
    carteCentrer(...l[0].split(/[|>]/)[0].split(",").map(Number), 30); return;
  }
}
function edAfficher() { prixRangChange(); edCarteParametres(); edPanneau(); if (carteEdition.dom) carteMajEdition(); }
edCarteParametres(); prixRangChange();
