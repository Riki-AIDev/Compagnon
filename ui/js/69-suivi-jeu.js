/* ═══ Suivi d'objectifs sur le jeu (suivi.html, src-tauri/src/suivi.rs) ═══
   Une petite fenêtre transparente suit un ou plusieurs éléments : missions de guilde, objectifs personnels, quêtes. Rien n'est lu dans le jeu : l'avancement
   change seulement quand on clique, ici ou dans Compagnon. etat.suivi = [{ g: "obj" | "quete", id }], dans l'ordre d'affichage (rouvert par Outils → Suivi). */
const SUIVI_MAX = 12;
let suiviOuvert = false, suiviDernier = "", suiviTimer = null;
const suiviCle = s => s.g + ":" + s.id;
function suiviNormaliser(l) {
  const vus = new Set(), un = s => s && typeof s === "object" && s.g === "obj" && s.id ? { g: "obj", id: String(s.id).slice(0, 20) } : s && s.g === "quete" && Number.isInteger(s.id) ? { g: "quete", id: s.id } : null;
  return (Array.isArray(l) ? l : [l]).map(un).filter(s => s && !vus.has(suiviCle(s)) && vus.add(suiviCle(s))).slice(0, SUIVI_MAX);
}
const suivi = s => etat.suivi.some(x => suiviCle(x) === suiviCle(s));
/* objectifs proposés dans « Choisir » : faisables et pas encore finis, plus ceux qu'on suit */
const suiviListe = () => etat.objectifs.filter(o => objCases(o).length && (suivi({ g: "obj", id: o.id }) || (objActif(o) && !objExpire(o) && !objToutFait(o))));
const suiviObjectifs = q => (q.etapes || []).flatMap(e => e.objectifs || []);
function suiviLieu(o) {
  const u = o.deduit && o.deduit.l.length === 1 ? o.deduit.l[0] : null;
  if (Number.isFinite(o.x) && (o.x || o.y || o.carteId)) return { nom: o.carte || "", x: o.x, y: o.y };
  return u && Number.isFinite(u.x) ? { nom: u.carte || "", x: u.x, y: u.y, doute: SQ_DOUTE.has(o.deduit.par) } : null;
}
/* un élément suivi ; null s'il n'existe plus */
function suiviBloc(s) {
  if (s.g === "obj") {
    const o = etat.objectifs.find(x => x.id === s.id); if (!o) return null;
    const cases = objCases(o), m = o.guilde && GM_PAR_ID.get(o.guilde.m), d = objDepart(o), v = cases.map(c => objValeur(o, c));
    return { k: suiviCle(s), titre: o.texte || "Objectif", sous: m ? m.quoi + (m.zone ? " · " + m.zone : "") : o.note || objRythmeTexte(o), coord: d ? { nom: "", x: d.x, y: d.y } : null,
      lignes: cases.map((c, i) => ({ s: c, nom: c === "compte" ? "" : objNomCase(c), v: v[i], max: o.cible, fait: v[i] >= o.cible, reste: objRechargeRestante(o, c) ? objDuree(objRechargeRestante(o, c)) : "" })),
      faits: v.reduce((a, b) => a + b, 0), total: o.cible * cases.length, fini: cases.length > 0 && objToutFait(o) };
  }
  const r = suiviChercheQuete(s.id); if (!r) return referentielQuetes ? null : { k: suiviCle(s), titre: "Quête", sous: "Lecture des quêtes…", faits: 0, total: 1, fini: false };
  const obs = suiviObjectifs(r.q), fini = suiviQueteFinie(s.id), n = fini ? obs.length : Math.min(sqPas(s.id), obs.length - 1), o = obs[n], suite = obs[n + 1];
  return { k: suiviCle(s), titre: r.q.nom, sous: r.s ? r.s.nom : "", faits: n, total: Math.max(1, obs.length), fini,
    quete: { texte: o ? o.texte : "", lieu: o ? suiviLieu(o) : null, suite: suite ? suite.texte : "" } };
}
function suiviDonnees() {
  if (gmLec) return gmLireDonnees();                         // lecture des missions en cours (68b)
  const blocs = etat.suivi.map(s => [s, suiviBloc(s)]);
  if (blocs.some(x => !x[1])) etat.suivi = blocs.filter(x => x[1]).map(x => x[0]);      // objectif supprimé ou mission de la semaine passée
  return { type: "suivi", theme: document.body.dataset.theme || "ardoise", max: SUIVI_MAX, blocs: blocs.map(x => x[1]).filter(Boolean),
    choix: [...suiviListe().map(o => ({ k: "obj:" + o.id, nom: o.texte || "Objectif", groupe: o.cat, actif: suivi({ g: "obj", id: o.id }) })),
      ...etat.suivi.filter(s => s.g === "quete").map(s => ({ k: suiviCle(s), nom: (suiviBloc(s) || {}).titre || "Quête", groupe: "Quêtes", actif: true }))] };
}
const suiviQueteFinie = id => !!quetesFaites()[id];
const suiviChercheQuete = id => referentielQuetes ? rechQuete(id) : null;
/* sans argument : rouvre la fenêtre ; avec un élément : l'ajoute à ce qui est déjà suivi */
function suiviOuvrir(s) {
  gmLec = null;
  if (s && !suivi(s)) {
    if (etat.suivi.length >= SUIVI_MAX) { etatLiaison("Tu suis déjà " + SUIVI_MAX + " éléments : retires-en un d'abord."); return; }
    etat.suivi = [...etat.suivi, s]; sauver();
  }
  const d = suiviDonnees();
  if (!d.blocs.length && !d.choix.length) { aller("agenda"); etatLiaison("Rien à suivre pour l'instant : ajoute un objectif, ou « Suivre sur le jeu » depuis une quête."); return; }
  if (!pont) { etatLiaison("Cette fenêtre ne s'ouvre que depuis Compagnon lancé normalement"); return; }
  suiviOuvert = true; suiviDernier = JSON.stringify(d); envoyer("suivi-ouvrir:" + suiviDernier);
}
function suiviRetirer(k) { etat.suivi = etat.suivi.filter(s => suiviCle(s) !== k); sauver(); }
/* bouton ⧉ : ajoute au suivi, ou retire si la fenêtre le montre déjà */
function suiviBasculer(s) { if (suiviOuvert && suivi(s)) { suiviRetirer(suiviCle(s)); suiviSync(); } else suiviOuvrir(s); }
const suiviObjectif = o => { suiviBasculer({ g: "obj", id: o.id }); objMaj(); };
const suiviQuete = id => suiviBasculer({ g: "quete", id });
/* bouton des listes de quêtes ; rien pour une quête sans objectifs connus */
function boutonSuiviQuete(id, classe) { const r = suiviChercheQuete(id); return r && suiviObjectifs(r.q).length ? boutonEncy("⧉", () => suiviQuete(id), classe || "bouton-solution", "Suivre cette quête sur le jeu, dans une petite fenêtre transparente") : ""; }
/* appelé après chaque enregistrement et chaque minute (recharges) ; envoyé seulement si quelque chose a changé */
function suiviSync() {
  clearTimeout(suiviTimer);
  if (!suiviOuvert) return;
  suiviTimer = setTimeout(() => {
    const d = suiviDonnees();
    if (d.blocs && !d.blocs.length && !d.choix.length) { suiviOuvert = false; envoyer("suivi-fermer"); return; }      // plus rien à suivre
    const t = JSON.stringify(d); if (t !== suiviDernier) { suiviDernier = t; envoyer("suivi-sync:" + t); }
  }, 40);
}
setInterval(suiviSync, 60000);
function suiviAction(a) {
  if (gmLec) return gmLireAction(a);
  if (a.a === "ferme") { suiviOuvert = false; return; }
  if (!etatCharge) return;
  const s = etat.suivi.find(x => suiviCle(x) === a.k);
  if (a.a === "choisir") {
    const m = /^obj:(.+)$/.exec(a.k || "");
    if (s) suiviRetirer(a.k);
    else if (m && etat.objectifs.some(o => o.id === m[1]) && etat.suivi.length < SUIVI_MAX) { etat.suivi = [...etat.suivi, { g: "obj", id: m[1] }]; sauver(); }
  } else if (!s) return;
  else if (s.g === "obj" && a.a === "plus") {
    const o = etat.objectifs.find(x => x.id === s.id), n = Math.round(Number(a.n)) || 0;
    if (o && objCases(o).includes(a.s)) objRegler(o, a.s, objValeur(o, a.s) + n);
  } else if (s.g === "quete") {
    const r = suiviChercheQuete(s.id), obs = r ? suiviObjectifs(r.q) : [], n = sqPas(s.id);
    if (!r) return;
    if (a.a === "solution") ouvrirSolution(r.q, r.s, [r.q]);
    else if (a.a === "fait" && !suiviQueteFinie(s.id)) { if (n + 1 >= obs.length) basculerQuete(s.id, true); else sqPoserPas(s.id, n + 1); }
    else if (a.a === "retour") { if (suiviQueteFinie(s.id)) { basculerQuete(s.id, false); sqPoserPas(s.id, obs.length - 1); } else sqPoserPas(s.id, n - 1); }
  }
  suiviSync();
}
document.getElementById("btn-suivi").addEventListener("click", () => suiviOuvrir());
