/* ═══ Prix moyens : lus avec la touche des prix quand la liste d'un hôtel de vente est affichée (hdv.rs), notés ici et montrés sur la fiche des objets ═══
   Un prix ne vaut que pour un serveur : celui du personnage connecté au jeu (son nom est dans le titre de la fenêtre), indiqué dans « Mon groupe ».
   Sans serveur connu, rien n'est noté. Les fiches montrent les prix du serveur du personnage sélectionné.
   Éditeurs (code vérifié par le relais, 50-editeurs.js) : la même touche lit en continu pendant qu'ils font défiler la liste, et leurs prix sont publiés
   (relais/prix.mjs). Les autres joueurs gardent la lecture d'une image et reçoivent les prix publiés : le plus récent des deux est montré. */
const PRIX_VIEUX = 7 * 864e5;
let prixIndex = null, prixAttente = [];          // relevés reçus avant que l'Encyclopédie soit lue
const prixDire = t => envoyer("hdv-resultat:" + t);

/* ── Serveur d'un personnage (perso.serveur) ── */
const prixServeur = p => { const s = ECHANGE.nettoyer(p && p.serveur); return ECHANGE.serveurValide(s) ? s : ""; };
function prixChoixServeur(perso, choix, autre) {
  const AUTRE = "*", connu = ECHANGE_SERVEURS.flatMap(g => g[1]).find(s => ECHANGE.cle(s) === ECHANGE.cle(perso.serveur));
  choix.append(new Option("Serveur : non indiqué", ""));
  ECHANGE_SERVEURS.forEach(([titre, noms]) => { const g = document.createElement("optgroup"); g.label = titre; noms.forEach(s => g.append(new Option(s, s))); choix.append(g); });
  choix.append(new Option("Autre serveur…", AUTRE));
  choix.value = connu || (perso.serveur ? AUTRE : "");
  autre.value = connu ? "" : perso.serveur || ""; autre.hidden = choix.value !== AUTRE;
  const noter = v => { perso.serveur = v; sauver(); afficherEncyVisible(); };
  choix.addEventListener("change", () => { const a = choix.value === AUTRE; autre.hidden = !a; autre.value = ""; noter(a ? "" : choix.value); if (a) autre.focus(); });
  autre.addEventListener("input", () => { const v = ECHANGE.nettoyer(autre.value); autre.setAttribute("aria-invalid", String(!!v && !ECHANGE.serveurValide(v))); noter(v); });
}

/* ── Relevés ── */
function prixRecevoir(msg) {
  if (!Array.isArray(msg.lignes) || !msg.lignes.length) return;
  prixTraiter({ lignes: msg.lignes, perso: String(msg.perso || ""), continu: !!msg.continu, t: Date.now() });
}
const prixFin = () => prixTraiter({ fin: true, t: Date.now() });
function prixTraiter(r) {
  if (etatCharge && ency) { prixNoter(r); return; }
  if (encyLu && !ency) { prixSansDonnees(); return; }
  prixAttente.push(r);
  if (!encyDemande) { encyDemande = true; envoyer("encyclopedie-lire"); }
}
const prixSansDonnees = () => prixDire("Ouvre d'abord l'Encyclopédie dans Compagnon : elle sert à reconnaître les objets.");
/* l'Encyclopédie vient d'être lue (ou refaite) */
function prixReprendre() {
  prixIndex = null;
  const l = prixAttente; prixAttente = [];
  if (ency) l.forEach(prixNoter); else if (l.length) prixSansDonnees();
}
let prixSession = null;                          // lecture en continu : { serveur, vus }
function prixNoter(r) {
  if (r.fin) { prixConclure(r.t); return; }
  const p = r.perso ? etat.groupe.find(x => ECHANGE.cle(x.nom) === ECHANGE.cle(r.perso)) : persoReference();
  if (!p) { prixDire((r.perso ? "« " + r.perso + " » n'est pas dans « Mon groupe » : ajoute-le" : "Ajoute ton personnage dans « Mon groupe »") + " avec son serveur (Paramètres), puis recommence."); if (r.continu) envoyer("hdv-arreter"); return; }
  const serveur = prixServeur(p);
  if (!serveur) { prixDire("Indique le serveur de " + (p.nom || "ton personnage") + " (Paramètres, Mon groupe), puis recommence : les prix sont rangés par serveur."); if (r.continu) envoyer("hdv-arreter"); return; }
  if (!prixIndex) prixIndex = HdvPrix.indexer(ency.objets, ency.types, encyTechnique);
  const paires = HdvPrix.reconnus(r.lignes, prixIndex), n = paires.length, total = r.lignes.length;
  if (r.continu) {
    if (!prixSession || prixSession.serveur !== serveur) prixSession = { serveur, vus: new Map() };
    HdvPrix.ajouter(prixSession.vus, paires);
    prixDire("● " + serveur + " : " + pluriel(prixSession.vus.size, "objet") + ". Fais défiler la liste ; appuie de nouveau pour arrêter.");
    return;
  }
  prixGarder(serveur, paires, r.t);
  prixDire(serveur + " : " + (n ? nbEncy(n) + (n > 1 ? " prix moyens notés" : " prix moyen noté") : "aucun prix noté") + (n < total ? " sur " + total + " lignes lues. Les lignes incertaines sont écartées." : "."));
}

function prixGarder(serveur, paires, t) {
  if (!paires.length) return;
  if (!etat.prixHdv) etat.prixHdv = {};
  paires.forEach(([id, p]) => HdvPrix.noter(etat.prixHdv, ECHANGE.cle(serveur), id, p, t));
  sauver(); afficherEncyVisible(); prixPublier(ECHANGE.cle(serveur), paires, t);
}
function prixConclure(t) {
  const s = prixSession; prixSession = null;
  if (!s) return;
  const paires = HdvPrix.conclure(s.vus);
  prixGarder(s.serveur, paires, t);
  prixDire(s.serveur + " : " + (paires.length ? nbEncy(paires.length) + " prix notés, envoi en cours…" : "aucun prix noté."));
}

/* ── Éditeurs : publication ── file gardée dans localStorage tant que le relais ne l'a pas reçue */
const PRIX_FILE = "compagnon-prix-file", PRIX_LOT = 500, PRIX_AGE = 6 * 864e5;
const prixStock = (cle, defaut) => { try { return JSON.parse(localStorage.getItem(cle)) || defaut; } catch (_) { return defaut; } };
const prixRanger = (cle, v) => { try { localStorage.setItem(cle, JSON.stringify(v)); } catch (_) { /* place insuffisante : redemandé plus tard */ } };
const prixEnvoi = { file: prixStock(PRIX_FILE, []), parti: 0, publies: 0, minuteur: 0 };       // file : [[serveur, objet, prix, date], …]
let prixRang = "";
/* appelé à chaque changement du rang (50-editeurs.js) */
function prixRangChange() {
  const v = edActif() ? "1" : "0"; if (v === prixRang) return;
  prixRang = v; envoyer("hdv-editeur:" + v); if (v === "1") prixEnvoyer();
}
function prixPublier(serveur, paires, t) {
  if (!edActif()) return;
  const neufs = new Set(paires.map(x => x[0])), attente = prixEnvoi.file.slice(prixEnvoi.parti);
  prixEnvoi.file = prixEnvoi.file.slice(0, prixEnvoi.parti).concat(attente.filter(x => x[0] !== serveur || !neufs.has(x[1])), paires.map(([id, p]) => [serveur, id, p, t])).slice(-20000);
  prixRanger(PRIX_FILE, prixEnvoi.file); prixEnvoyer();
}
function prixEnvoyer() {
  clearTimeout(prixEnvoi.minuteur);
  if (prixEnvoi.parti || !edActif()) return;
  prixEnvoi.file = prixEnvoi.file.filter(x => Date.now() - x[3] < PRIX_AGE);
  if (!prixEnvoi.file.length) return;
  const s = prixEnvoi.file[0][0]; let n = 0;
  while (n < PRIX_LOT && prixEnvoi.file[n] && prixEnvoi.file[n][0] === s) n++;
  prixEnvoi.parti = n;
  envoyer("editeur-relais:prix " + JSON.stringify({ code: EDS.code, serveur: s, prix: prixEnvoi.file.slice(0, n).map(x => [x[1], x[2], Math.max(0, Date.now() - x[3])]) }));
}
function prixEnvoye(msg) {
  const n = prixEnvoi.parti; prixEnvoi.parti = 0;
  if (msg.ok || msg.statut === 400) { prixEnvoi.file = prixEnvoi.file.slice(n); prixRanger(PRIX_FILE, prixEnvoi.file); }       // un envoi refusé pour son contenu le serait toujours
  if (msg.ok) {
    prixEnvoi.publies += n;
    if (prixEnvoi.file.length) { prixEnvoyer(); return; }
    prixDire(nbEncy(prixEnvoi.publies) + " prix publiés pour tous les joueurs."); prixEnvoi.publies = 0;
    return;
  }
  prixEnvoi.publies = 0;
  prixDire("Prix gardés ici, pas encore publiés : " + (msg.statut === 404 ? "le relais n'est pas à jour." : msg.message || "relais indisponible."));
  prixEnvoi.minuteur = setTimeout(prixEnvoyer, 5 * 60000);
}

/* ── Prix publiés : demandés au plus toutes les 30 minutes, seulement ce qui a changé ── */
const PRIX_COMMUNS = "compagnon-prix-communs";
let prixCommuns = null, prixDemande = { serveur: "", t: 0 };                // { serveur, maj, prix: { objet: [prix, date] } }
function prixPublies(cle) {
  if (!prixCommuns) prixCommuns = prixStock(PRIX_COMMUNS, {});
  if (prixCommuns.serveur !== cle || !prixCommuns.prix) prixCommuns = { serveur: cle, maj: 0, prix: {} };
  if (reglages.relais && (prixDemande.serveur !== cle || Date.now() - prixDemande.t > 30 * 60000)) {
    prixDemande = { serveur: cle, t: Date.now() };
    envoyer("prix-liste:" + cle + " " + prixCommuns.maj);
  }
  return prixCommuns.prix;
}
function prixRecevoirCommuns(msg) {
  if (!msg.ok || !prixCommuns || msg.serveur !== prixCommuns.serveur) return;
  prixCommuns.maj = Number(msg.maj) || 0;
  msg.prix.forEach(x => { if (Array.isArray(x) && Number.isSafeInteger(x[0]) && x[1] > 0 && x[2] > 0) prixCommuns.prix[x[0]] = [Number(x[1]), Number(x[2])]; });
  prixRanger(PRIX_COMMUNS, prixCommuns);
  if (msg.prix.length) afficherEncyVisible();
}

/* « Prix moyen sur Salar : 7 626 kamas · relevé il y a 2 h » ; rien si l'objet n'a jamais été relevé sur ce serveur */
function prixLigne(id) {
  const serveur = prixServeur(persoReference()); if (!serveur) return null;
  const cle = ECHANGE.cle(serveur), l = ((etat.prixHdv || {})[cle] || {})[id] || [], publie = prixPublies(cle)[id], mien = l[l.length - 1];
  if (!mien && !publie) return null;
  const commun = !mien || (publie && publie[1] > mien[1] + 60000), [prix, t] = commun ? publie : mien, avant = commun ? mien : l[l.length - 2], p = el("p", "ency-prix");
  p.append("Prix moyen sur " + serveur + " : ", el("strong", "", nbEncy(prix) + (prix > 1 ? " kamas" : " kama")),
    el("span", "note", " · relevé " + HdvPrix.age(t, Date.now()) + (commun ? " par l'équipe" : "") + (Date.now() - t > PRIX_VIEUX ? ", peut-être dépassé" : "") + (avant ? " · avant : " + nbEncy(avant[0]) + " (" + new Date(avant[1]).toLocaleDateString("fr-FR") + ")" : "")));
  return p;
}
