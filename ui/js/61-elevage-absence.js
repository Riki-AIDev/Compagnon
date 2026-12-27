/* ═══ Élevage : où en est un enclos, même si Compagnon était fermé ═══
   Un minuteur lancé depuis un calcul retient l'état de départ : t0 (ms), m (une monture, ou la plus basse et la plus haute du lot), r (niveau des jauges), p (carburant),
   xp (expérience ajoutée dans une place libre), j (jauges d'un minuteur sans programme). Tout le reste se recalcule avec l'heure (Elevage.ecouler) :
   une jauge dont l'objectif est atteint garde son contenu, l'expérience descend jusqu'à être vide. Rien n'est lu dans le jeu. */
const elActives = x => { const j = x.j && x.j.length ? x.j : (x.plan[x.n] || { j: [] }).j; return x.xp && j.length < 2 && !j.includes("xp") ? [...j, "xp"] : j; };
/* état de départ : montures, et toutes les jauges au même niveau */
const elDepart = (m, p, plein) => ({ m: m.map(x => ({ serenite: x.serenite, endurance: x.endurance, maturite: x.maturite, amour: x.amour, xp: 0 })), p, r: Object.fromEntries(Object.keys(EL_JAUGES).map(j => [j, plein])) });
const elNeuve = serenite => ({ serenite, endurance: 0, maturite: 0, amour: 0 });
const elDepartLot = (l, plein) => elDepart([elNeuve(Math.min(l.basse, l.haute)), elNeuve(Math.max(l.basse, l.haute))], l.palier, plein);
const elPlein = p => { const q = Elevage.PALIERS[p]; return EC.plein > q.min && EC.plein <= q.max ? EC.plein : q.max; };

const elOuCache = new Map(), elPlanCache = new Map();
function elOu(x, t) {
  if (!x.m || !x.r) return null;
  const pas = Math.max(0, Math.floor((t - x.t0) / 10000)), a = elActives(x), cle = [x.enclos, x.t0, x.n, a.join(), pas].join("|");
  if (!elOuCache.has(cle)) { if (elOuCache.size > 40) elOuCache.clear(); elOuCache.set(cle, Elevage.ecouler({ m: x.m, r: x.r }, a, pas * 10)); }
  return elOuCache.get(cle);
}
const elMemes = (a, b) => a.m.every((m, i) => ["serenite", "endurance", "maturite", "amour"].every(k => m[k] === b.m[i][k]));
/* programme à suivre : si les montures ont continué de changer après la fin de l'étape, la suite est refaite depuis leur état réel */
function elPlan(x) {
  const t = Date.now();
  if (!x.m || !x.plan.length || t < x.fin + 60000) return x.plan;
  const cle = [x.enclos, x.t0, x.n, x.fin, elActives(x).join(), Math.floor((t - x.t0) / 60000)].join("|");
  if (elPlanCache.has(cle)) return elPlanCache.get(cle);
  const o = elOu(x, t); let plan = x.plan;
  if (!elMemes(o, elOu(x, x.fin))) {
    const lot = o.m.length > 1, p = lot ? Elevage.programmeLot({ ...elLot(), methode: "rapide", depart: o.m }, x.p) : Elevage.programme(o.m[0], x.p);
    if (lot ? p.reussi : Elevage.feconde(p.fin)) plan = x.plan.slice(0, x.n + 1).concat(p.etapes.map(e => ({ j: e.j, s: e.s, a: e.a, h: lot && !p.egalise && o.m[0].serenite !== o.m[1].serenite })));
  }
  if (elPlanCache.size > 40) elPlanCache.clear();
  elPlanCache.set(cle, plan); return plan;
}
/* étape suivante ; avant la fin du minuteur, on fait confiance au joueur : l'étape est comptée comme finie */
function elPasser(x) {
  const plan = elPlan(x), s = plan[x.n + 1]; if (!s) return false;
  const o = elOu(x, Math.max(Date.now(), x.fin));
  elLancer(x.enclos, s.s, elNomJauges(s.j), plan, x.n + 1, o && { m: o.m, r: o.r, p: x.p, xp: x.xp }); return true;
}
/* l'état calculé devient le nouveau départ, avant de changer quelque chose */
function elRebaser(x) { const t = Date.now(), plan = elPlan(x), o = elOu(x, t); x.plan = plan; x.t0 = t; x.m = o.m; x.r = { ...o.r }; }
const elVides = (x, t) => { const o = elOu(x, t); return o ? elActives(x).filter(j => o.etats[j].e === "vide") : []; };
/* niveaux corrigés par le joueur ; le temps passé avec une jauge vide est rajouté au minuteur */
function elRecharger(x, niveaux) {
  const t = Date.now(), o = elOu(x, t); if (!o) return;
  let retard = 0;
  elVides(x, t).forEach(j => { const depuis = x.t0 + o.etats[j].depuis * 1000; if (niveaux[j] > 0 && (j !== "xp" || (x.j || []).includes("xp")) && depuis < x.fin - 10000) retard = Math.max(retard, t - depuis); });
  elRebaser(x); Object.assign(x.r, niveaux); x.vide = false;
  if (retard) { x.fin += retard; x.dit = x.av = false; x.rappel = 0; }
  elTaire(x.enclos); sauver(); afficherElevage();
}
const elRemplir = x => elRecharger(x, Object.fromEntries(elVides(x, Date.now()).map(j => [j, Elevage.PALIERS[x.p].max])));
function elAjouterXp(x) { if (!elOu(x, Date.now())) return; elRebaser(x); x.xp = !x.xp; sauver(); afficherElevage(); }
const elPlaceLibre = x => !!x.m && !!x.plan.length && x.plan[x.n].j.length < 2 && !x.plan[x.n].j.includes("xp");

/* phrases « où tu en es » : jauges, puis montures ; grain = arrondi des points, pour ne pas changer à chaque passage */
function elBilan(x, t, grain) {
  const o = elOu(x, t); if (!o) return [];
  const pts = v => elNb(grain ? Math.round(v / grain) * grain : v), l = elActives(x).map(j => {
    const { e, depuis } = o.etats[j], d = Math.max(0, (t - x.t0) / 1000 - depuis), dep = d >= 60 ? " depuis " + elTemps(d) : "", nom = EL_JAUGES[j].nom + " : ";
    if (e === "vide") return nom + "jauge vide" + dep;
    if (e === "reserve") return nom + "objectif atteint" + dep + ", " + pts(o.r[j]) + " en réserve";
    if (e === "bloquee") return nom + "à l'arrêt" + dep + ", sérénité hors zone, " + pts(o.r[j]) + " en réserve";
    return nom + "encore " + pts(o.r[j]) + " dans la jauge" + (j === "xp" ? ", vide dans " + elTemps(Elevage.dureeVidage(o.r[j])) : "");
  });
  if (x.plan.length) {
    const s = o.m.map(m => m.serenite), bas = Math.min(...s), haut = Math.max(...s), pc = k => EL_JAUGES[k].nom + " " + Math.floor(Math.min(...o.m.map(m => m[k])) / Elevage.JAUGE * 100) + " %";
    l.push("Montures : sérénité " + pts(bas) + (haut !== bas ? " à " + pts(haut) : "") + " · " + ["endurance", "maturite", "amour"].map(pc).join(" · "));
    if (elPlan(x) !== x.plan) l.push("Les montures ont continué de changer pendant l'attente : la suite est recalculée.");
  }
  return l;
}
/* au lancement de Compagnon : où en sont les enclos encore en cours (les étapes finies ont leur propre rappel) */
let elRepris = false;
function elReprise(t) {
  if (elRepris) return;
  elRepris = true;
  const l = elMinuteurs().filter(x => x.fin > t); if (!l.length) return;
  notifierBoutons({ cle: "elevagereprise", titre: "Élevage : où en sont tes enclos", duree: 25, clic: "elevage-reprise", boutons: [],
    texte: l.map(x => { const v = elVides(x, t); if (v.length) x.vide = true; return elNomEnclos(x.enclos) + " : " + x.titre + ", encore " + elTemps((x.fin - t) / 1000) + (v.length ? ". Jauge vide : " + elNomJauges(v) : ""); }).join("\n") });
}
/* une jauge s'est vidée avant la fin de l'étape */
function elAlerteVide(t) {
  let dit = false;
  elMinuteurs().filter(x => x.m && !x.vide && x.fin > t).forEach(x => {
    const v = elVides(x, t); if (!v.length) return;
    x.vide = dit = true;
    notifierBoutons({ cle: "elevage" + x.enclos, titre: "Élevage : enclos " + elNomEnclos(x.enclos), texte: "Jauge vide : " + elNomJauges(v) + ".\n" + elBilan(x, t).join("\n"), duree: 60, clic: "elevage-vu:" + x.enclos + ":" + x.fin, boutons: [["elevage-plein:" + x.enclos + ":" + x.fin, "Je l'ai remplie"]] });
    elSonner(x.enclos, false);
  });
  if (dit) { sauver(); if (elVisible()) afficherElevage(); }
}
/* bloc de la carte du minuteur : { noeud, maj } */
function elBlocEtat(x) {
  const ul = el("ul", "ec-etat"), d = el("details", "ec-details"), champs = el("div", "ec-champs"), n = fmBloc("ec-ou", ul); let vu = "";
  const maj = () => { const l = elBilan(x, Date.now()), c = l.join("|"); if (c === vu) return; vu = c; ul.replaceChildren(...l.map(t => el("li", /vide( depuis|$)|hors zone|recalculée/.test(t) ? "alerte" : "", t))); };
  const o = elOu(x, Date.now());
  elActives(x).forEach(j => { const c = elNombre(EL_JAUGES[j].nom, 0, 200000, Math.round(o.r[j]), () => {}); c.querySelector("input").addEventListener("change", ev => elRecharger(x, { [j]: Number(ev.target.value) })); champs.append(c); });
  d.append(el("summary", "", "Corriger le niveau des jauges"), champs); n.append(d); maj(); return { noeud: n, maj };
}
