/* ═══ Succès Duo et Trio : avec qui ? ═══
   Ces succès ne sont jamais partagés d'office avec le groupe (propagerProgression) : ils ont leur propre ligne d'historique,
   et on demande à chaque fois qui était là. La question s'affiche là où l'on vient de valider : fenêtre principale ou petite fenêtre de l'Assistant.
   Sans réponse, seul le personnage qui a validé garde le succès. */
const EQUIPE_MAX = { duo: 1, trio: 2 };                      // coéquipiers possibles, en plus de celui qui valide
let equipeQuestions = [], equipeDepuisGuide = false, equipeFond = null;      // questions : { t: ligne d'historique, max, guide }

function equipeMax(n) {
  if (n.chemin[0] !== "donjons" || n.chemin[2] !== "succes") return 0;
  const d = ((referentiel && referentiel.donjons) || []).find(x => x.id === Number(n.chemin[1])), s = d && d.succes.find(x => x.id === n.element);
  const m = s && String(s.nom || "").match(/\((duo|trio)\)/i);
  return m ? EQUIPE_MAX[m[1].toLowerCase()] : 0;
}
const equipeMaxLigne = e => e.a.length && e.a.every(equipeMax) ? Math.max(...e.a.map(equipeMax)) : 0;      // 0 : validation ordinaire
/* coéquipiers déjà donnés à une ligne Duo ou Trio */
const equipeDeja = e => new Set(e.a.flatMap(n => n.p)).size;

function equipeDemander(e) {
  const max = e ? equipeMaxLigne(e) : 0;
  if (!max || etat.groupe.length < 2) return;
  equipeQuestions.push({ t: e.t, max, guide: equipeDepuisGuide });
  if (!equipeDepuisGuide) setTimeout(equipeOuvrir, 0);
}
/* la question en attente, si sa validation existe toujours */
function equipeQuestion(guide) {
  equipeQuestions = equipeQuestions.filter(q => { const e = histo().find(x => x.t === q.t); return e && !e.x && histoReste(e).length; });
  const q = equipeQuestions.find(x => x.guide === guide);
  if (!q) return null;
  const e = histo().find(x => x.t === q.t), l = histoReste(e), noms = [...new Set(l.map(n => (decrireNouveaute(n) || {}).nom).filter(Boolean))];
  return { t: q.t, max: q.max, type: q.max === 1 ? "Duo" : "Trio", source: nomPerso(e.s), noms: noms.slice(0, 3).join(", ") + (noms.length > 3 ? " et " + (noms.length - 3) + " de plus" : ""),
    persos: etat.groupe.map((p, i) => ({ i, id: p.id, nom: p.nom || "Sans nom", classe: p.classe, niveau: p.niveau, deja: l.every(n => aNouveaute(p.id, n)) })).filter(p => p.id !== e.s) };
}
function equipeRepondre(t, ids) {
  const q = equipeQuestions.find(x => x.t === t);
  equipeQuestions = equipeQuestions.filter(x => x.t !== t);
  if (!q) return;
  if (!ids.length) { afficherConseiller(); return; }
  const annulable = guidePeutAnnuler();
  histoModifier(t, e => { if (!e.x) histoReste(e).forEach(n => ids.slice(0, q.max).forEach(id => { if (id !== e.s && appliquerNouveaute(progressionDe(id), n)) n.p.push(id); })); });
  if (annulable) { guideAnnulation.apres = JSON.stringify(etat.progression); afficherConseiller(); }      // « Annuler » retire aussi ce que les coéquipiers viennent de recevoir
}
/* réponse de la petite fenêtre : « <ligne>:<rangs dans le groupe> », rien après les deux points = seul */
function equipeReponseGuide(a) {
  const [t, l] = a.split(":");
  equipeRepondre(Number(t), (l || "").split(",").filter(Boolean).map(i => (etat.groupe[Number(i)] || {}).id).filter(Boolean));
}
/* pour la petite fenêtre : { t, max, type, source, noms, persos: [{ i, nom, sous, img, deja }] } */
function equipeDonneesGuide() {
  const q = equipeQuestion(true);
  return q && { ...q, persos: q.persos.map(p => { const c = classeDe(p.classe); return { i: p.i, nom: p.nom, deja: p.deja, img: c ? [RACINE_ASSETS + "classes/" + c.id + ".png", ...sourcesImage(iconeClasse(c))] : [] }; }) };
}

function equipeOuvrir() {
  if (equipeFond) return;
  const q = equipeQuestion(false);
  if (!q) return;
  const fond = equipeFond = el("div", "presentation"), boite = el("div", "presents equipe"), liste = el("div", "presents-liste"), choisis = new Set(), avant = document.activeElement;
  const repondre = ids => { if (equipeFond !== fond) return; fond.remove(); equipeFond = null; equipeRepondre(q.t, ids); if (avant && avant.isConnected) avant.focus(); equipeOuvrir(); };
  fond.setAttribute("role", "dialog"); fond.setAttribute("aria-modal", "true"); fond.setAttribute("aria-label", "Avec qui as-tu fait ce " + q.type + " ?");
  boite.append(el("h2", "", "Avec qui as-tu fait ce " + q.type + " ?"), el("p", "note", q.noms + ", validé pour " + q.source + "." + (q.max > 1 ? " Choisis un ou deux coéquipiers." : "")));
  const seul = el("button", "bouton-petit", "Seul"), ok = el("button", "bouton", "Valider"), pied = el("div", "pres-nav");
  seul.type = ok.type = "button"; ok.disabled = true;
  q.persos.forEach(p => {
    const b = el("button", "presents-perso"), m = el("span", "medaillon"), t = el("span", "presents-nom");
    b.type = "button"; remplirMedaillon(m, p.classe);
    t.append(el("strong", "", p.nom), el("small", "", "niveau " + p.niveau + (p.deja ? " · l'a déjà" : ""))); b.append(m, t);
    if (q.max > 1) b.setAttribute("aria-pressed", "false");
    b.addEventListener("click", () => {
      if (q.max === 1) { repondre([p.id]); return; }
      if (choisis.has(p.id)) choisis.delete(p.id); else if (choisis.size < q.max) choisis.add(p.id);
      b.setAttribute("aria-pressed", String(choisis.has(p.id))); ok.disabled = !choisis.size;
      liste.querySelectorAll("button").forEach(x => { x.disabled = choisis.size >= q.max && x.getAttribute("aria-pressed") !== "true"; });
    });
    liste.append(b);
  });
  seul.addEventListener("click", () => repondre([])); ok.addEventListener("click", () => repondre([...choisis]));
  fond.addEventListener("keydown", ev => { if (ev.key === "Escape") { ev.stopPropagation(); repondre([]); } });
  pied.append(seul); if (q.max > 1) pied.append(ok);
  boite.append(liste, pied); fond.append(boite); document.body.append(fond);
  seul.focus();
}
