/* ═══ Prix moyens : lus avec la touche des prix quand la liste d'un hôtel de vente est affichée (hdv.rs), notés ici et montrés sur la fiche des objets ═══
   Un prix ne vaut que pour un serveur : celui du personnage connecté au jeu (son nom est dans le titre de la fenêtre), indiqué dans « Mon groupe ».
   Sans serveur connu, rien n'est noté. Les fiches montrent les prix du serveur du personnage sélectionné. */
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
  const r = { lignes: msg.lignes, perso: String(msg.perso || ""), t: Date.now() };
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
function prixNoter(r) {
  const p = r.perso ? etat.groupe.find(x => ECHANGE.cle(x.nom) === ECHANGE.cle(r.perso)) : persoReference();
  if (!p) { prixDire((r.perso ? "« " + r.perso + " » n'est pas dans « Mon groupe » : ajoute-le" : "Ajoute ton personnage dans « Mon groupe »") + " avec son serveur (Paramètres), puis recommence."); return; }
  const serveur = prixServeur(p);
  if (!serveur) { prixDire("Indique le serveur de " + (p.nom || "ton personnage") + " (Paramètres, Mon groupe), puis recommence : les prix sont rangés par serveur."); return; }
  if (!prixIndex) prixIndex = HdvPrix.indexer(ency.objets, ency.types, encyTechnique);
  if (!etat.prixHdv) etat.prixHdv = {};
  const n = HdvPrix.releve(etat.prixHdv, ECHANGE.cle(serveur), r.lignes, prixIndex, r.t), total = r.lignes.length;
  if (n) { sauver(); afficherEncyVisible(); }
  prixDire(serveur + " : " + (n ? nbEncy(n) + (n > 1 ? " prix moyens notés" : " prix moyen noté") : "aucun prix noté") + (n < total ? " sur " + total + " lignes lues. Les lignes incertaines sont écartées." : "."));
}

/* « Prix moyen sur Salar : 7 626 kamas · relevé il y a 2 h » ; rien si l'objet n'a jamais été relevé sur ce serveur */
function prixLigne(id) {
  const serveur = prixServeur(persoReference()), l = serveur && ((etat.prixHdv || {})[ECHANGE.cle(serveur)] || {})[id];
  if (!l || !l.length) return null;
  const [prix, t] = l[l.length - 1], avant = l[l.length - 2], p = el("p", "ency-prix");
  p.append("Prix moyen sur " + serveur + " : ", el("strong", "", nbEncy(prix) + (prix > 1 ? " kamas" : " kama")),
    el("span", "note", " · relevé " + HdvPrix.age(t, Date.now()) + (Date.now() - t > PRIX_VIEUX ? ", peut-être dépassé" : "") + (avant ? " · avant : " + nbEncy(avant[0]) + " (" + new Date(avant[1]).toLocaleDateString("fr-FR") + ")" : "")));
  return p;
}
