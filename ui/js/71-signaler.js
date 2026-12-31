/* ═══ « Signaler une erreur » ═══
   Le joueur écrit ce qui est faux, voit exactement ce qui part (page, sujet, version, son texte), puis envoie. Ni pseudo, ni personnage, ni progression.
   Le relais (relais/relais.mjs, POST /signaler) le poste dans un salon privé de l'auteur. */
const SG_MAX = 1000, SG_PAGES = { assistant: "Conseil de l'Assistant", quete: "Solution de quête", donjon: "Donjon", carte: "Carte du monde", general: "Compagnon en général" };
let sgEnvoi = null;
/* de quoi on parle : seulement des noms du jeu */
function sgSujet(page, x) {
  if (page === "quete") { const r = suiviChercheQuete(x); return (r ? r.q.nom : "Quête") + " (n° " + x + ")"; }
  if (page === "donjon") { const d = referentiel && referentiel.donjons.find(y => y.id === x); return (d ? d.nom : "Donjon") + " (n° " + x + ")"; }
  return String(x || "").slice(0, 160);
}
function sgOuvrir(page, x) {
  const sujet = sgSujet(page, x), boite = objModale("Signaler une erreur"), corps = el("div", "obj-form"), texte = document.createElement("textarea"), apercu = el("pre", "sg-apercu"), statut = el("p", "note obj-erreur"), pied = el("div", "obj-modale-pied");
  if (pont && page === "quete") envoyer("recherche-lancer:barre-compagnon");      // demandé depuis la fenêtre Solution : la fenêtre principale passe devant
  statut.setAttribute("role", "status");
  texte.className = "saisie"; texte.rows = 5; texte.maxLength = SG_MAX; texte.placeholder = "Par exemple : l'étape 3 se fait maintenant en [4, -18], et il faut 2 bois de frêne.";
  const message = () => ({ page, sujet, version: VERSION, texte: texte.value.trim() });
  const montrer = () => { const m = message(); apercu.textContent = [SG_PAGES[m.page] + (m.sujet ? " : " + m.sujet : ""), "Compagnon " + m.version, "", m.texte || "(ton message)"].join("\n"); };
  const partir = boutonEncy("Envoyer", () => {
    if (texte.value.trim().length < 10) { statut.textContent = "Explique en quelques mots ce qui est faux."; texte.focus(); return; }
    if (!pont) { statut.textContent = "L'envoi ne marche que depuis Compagnon."; return; }
    partir.disabled = true; statut.textContent = "Envoi…"; sgEnvoi = { statut, partir }; envoyer("signaler:" + JSON.stringify(message()));
  }, "bouton");
  texte.addEventListener("input", montrer); montrer();
  corps.append(objChamp("Qu'est-ce qui est faux ou incomplet ?", texte), objChamp("Ce qui sera envoyé", apercu, "Rien d'autre ne part : ni ton pseudo, ni tes personnages, ni ta progression. N'écris rien de personnel."));
  pied.append(boutonEncy("Copier", () => copierTexte(apercu.textContent).then(() => { statut.textContent = "Message copié."; }), "bouton-petit", "Pour l'envoyer toi-même, par exemple sur le Discord"), el("span", "obj-espace"), boutonEncy("Annuler", objFermerModale, "bouton-petit"), partir);
  boite.append(corps, statut, pied); setTimeout(() => texte.focus(), 30);
}
function sgRecevoir(msg) {
  const e = sgEnvoi; sgEnvoi = null; if (!e) return;
  e.statut.textContent = msg.message || (msg.ok ? "Merci, c'est envoyé !" : "Envoi impossible pour l'instant.");
  e.partir.disabled = !!msg.ok;
}
const sgBouton = (page, x, classe) => boutonEncy("⚑ Signaler une erreur", () => sgOuvrir(page, typeof x === "function" ? x() : x), classe || "as-lien sg-bouton", "Prévenir l'auteur de Compagnon qu'une information est fausse ou incomplète");
