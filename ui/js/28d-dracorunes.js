/* ═══ Équipement : runes draconiques (Dracorunes, Dofus 3.8) ═══
   Règles de l'aide du jeu (guide « Rune draconique », lu le 2026-12-27) :
   - Ocre, Pourpre, Turquoise, Émeraude : la caractéristique et les Dommages d'un élément au choix passent en Terre, Feu, Eau ou Air ;
   - Ébène : toutes les caractéristiques élémentaires deviennent de la Puissance, tous les Dommages élémentaires des Dommages : la plus haute valeur, moins 30 % ;
   - Ivoire : les résistances (% et fixes) d'un élément au choix passent dans un autre ;
   - refusée si une des caractéristiques à modifier existe déjà sur l'objet dans l'élément d'arrivée ; plus aucune rune ensuite.
   Guidactik et U4N (articles sur la 3.8) : possible sur un objet en over ou exo, malus laissés par l'Ébène, panoplies Boréale, Nocturlabe et Volkorne exclues.
   Non précisé, donc choisi ici et affiché : arrondi vers le bas, élément Neutre laissé de côté, Ébène refusée si l'objet a déjà la Puissance ou les Dommages visés.
   État : s.forge[emplacement].drac = [rune, élément de départ, élément d'arrivée] ; rien d'autre n'est enregistré, l'objet est recalculé à chaque affichage. */
const DRAC_ELEMENTS = [{ n: "Terre", att: [10, 88], res: [33, 54] }, { n: "Feu", att: [15, 89], res: [34, 55] }, { n: "Eau", att: [13, 90], res: [35, 56] }, { n: "Air", att: [14, 91], res: [36, 57] }];
const DRACORUNES = {
  ocre: { n: "Ocre", img: "dofus:items/26034", vers: 0 }, pourpre: { n: "Pourpre", img: "dofus:items/26032", vers: 1 }, turquoise: { n: "Turquoise", img: "dofus:items/26033", vers: 2 },
  emeraude: { n: "Émeraude", img: "dofus:items/26031", vers: 3 }, ivoire: { n: "Ivoire", img: "dofus:items/26035" }, ebene: { n: "Ébène", img: "dofus:items/26036" }
};
const DRAC_EXCLUES = [210, 277, 460];                         // panoplies de Boréale, du Nocturlabe et Volkorne

function dracLire(d) {
  if (!Array.isArray(d) || !Object.hasOwn(DRACORUNES, d[0])) return null;
  const [r, de, vers] = d, el4 = x => Number.isInteger(x) && x >= 0 && x < 4;
  if (r === "ebene") return ["ebene", 0, 0];
  const v = r === "ivoire" ? vers : DRACORUNES[r].vers;
  return el4(de) && el4(v) && de !== v ? [r, de, v] : null;
}
/* lignes { caractéristique: valeur } d'un objet forgé, avant la dracorune */
function dracLignes(s, slot, objets) {
  const o = eqObjet((objets || s.objets)[slot]), l = {}, x = eqForge(s, slot, objets);
  if (o) eqAjouterEffets(l, o.e, s.jet);
  if (x) x.fm.forEach(([c, v]) => { l[c] = (l[c] || 0) + v; });
  return l;
}
/* effet d'une dracorune : { ok, delta: { caractéristique: écart } } ou { ok: false, raison } */
function dracCalculer(lignes, [r, de, vers], pano) {
  const non = (raison, vide) => ({ ok: false, raison, vide: !!vide, delta: {} }), delta = {};
  if (DRAC_EXCLUES.includes(pano)) return non("les objets de cette panoplie ne peuvent pas recevoir de Dracorune (Guidactik)");
  if (r === "ebene") {
    for (const [rang, cible] of [[0, 25], [1, 16]]) {
      const src = DRAC_ELEMENTS.map(e => e.att[rang]).filter(c => lignes[c] > 0);
      if (!src.length) continue;
      if (lignes[cible]) return non("l'objet a déjà une ligne « " + eqNomCarac(cible) + " » ; le jeu ne dit pas ce que fait l'Ébène dans ce cas");
      delta[cible] = Math.floor(Math.max(...src.map(c => lignes[c])) * 0.7 + 1e-6);
      src.forEach(c => { delta[c] = -lignes[c]; });
    }
    return Object.keys(delta).length ? { ok: true, delta } : non("aucune caractéristique élémentaire à transformer", true);
  }
  const k = r === "ivoire" ? "res" : "att", A = DRAC_ELEMENTS[de], B = DRAC_ELEMENTS[vers], rangs = [0, 1].filter(i => lignes[A[k][i]]);
  if (!rangs.length) return non("aucune ligne " + A.n + " à transformer", true);
  const pris = rangs.find(i => lignes[B[k][i]]);
  if (pris !== undefined) return non(A.n + " → " + B.n + " : l'objet a déjà " + dracNom(B[k][pris]));
  rangs.forEach(i => { delta[A[k][i]] = -lignes[A[k][i]]; delta[B[k][i]] = lignes[A[k][i]]; });
  return { ok: true, delta };
}
const dracNom = c => { const e = DRAC_ELEMENTS.find(x => x.att[1] === c || x.res.includes(c)); return !e ? EQ_NOMS_SECOURS[c] || eqNomCarac(c) : e.att[1] === c ? "Dommages " + e.n : (e.res[0] === c ? "% " : "") + "Résistance " + e.n; };
const dracTexte = (c, v) => { const n = dracNom(c); return (v > 0 ? "+" : "−") + Math.abs(v) + (n[0] === "%" ? "" : " ") + n; };
const dracEssai = (s, slot, d, objets) => dracCalculer(dracLignes(s, slot, objets), d, (eqObjet((objets || s.objets)[slot]) || {}).s);
/* dracorune posée sur un emplacement (null s'il n'y en a pas) */
function dracPose(s, slot, objets) {
  const x = eqForge(s, slot, objets);
  return x && x.drac ? { rune: x.drac, ...dracEssai(s, slot, x.drac, objets) } : null;
}
/* tout ce qu'une rune peut faire sur cet objet, et sinon pourquoi elle est refusée */
function dracChoix(s, slot, r) {
  const essais = r === "ebene" ? [["ebene", 0, 0]] : [0, 1, 2, 3].flatMap(de => (r === "ivoire" ? [0, 1, 2, 3] : [DRACORUNES[r].vers]).filter(v => v !== de).map(v => [r, de, v]));
  const vus = essais.map(d => ({ d, ...dracEssai(s, slot, d) }));
  return { possibles: vus.filter(x => x.ok).map(x => x.d), raison: (vus.find(x => !x.ok && !x.vide) || vus.find(x => !x.ok) || {}).raison || "" };
}
const dracTitre = d => "Dracorune " + DRACORUNES[d[0]].n + (d[0] === "ebene" ? "" : " : " + DRAC_ELEMENTS[d[1]].n + " → " + DRAC_ELEMENTS[d[2]].n);
function dracIcone(r) { const i = iconeObjet(DRACORUNES[r].img); i.classList.add("eq-drac-ico"); return i; }
/* écarts d'une dracorune, gains d'abord : lignes « icône +70 Puissance » */
function dracEcarts(delta, balise) {
  return Object.entries(delta).map(([c, v]) => [Number(c), v]).sort((a, b) => Math.sign(b[1]) - Math.sign(a[1])).map(([c, v]) => { const x = el(balise, v > 0 ? "gain" : "perte"); x.append(icoCarac(c), " " + dracTexte(c, v)); return x; });
}

/* bloc « Dracorune » du panneau de forgemagie d'un objet */
function blocDracorune(s, slot, refaire) {
  const zone = el("div", "eq-drac"), rangee = el("div", "eq-fm eq-drac-runes"), pose = dracPose(s, slot);
  const poser = d => { const x = eqForgeAEcrire(s, slot); if (d) x.drac = d; else delete x.drac; refaire(); };
  zone.append(el("small", "eq-lbl", "Dracorune (en dernier : plus aucune rune ensuite)"));
  Object.keys(DRACORUNES).forEach(r => {
    const { possibles, raison } = dracChoix(s, slot, r), ici = !!pose && pose.rune[0] === r;
    const b = boutonEq("", ici ? "Retirer la Dracorune " + DRACORUNES[r].n : possibles.length ? "Poser la Dracorune " + DRACORUNES[r].n : "Impossible : " + raison, () => poser(ici ? null : possibles[0]), "eq-exo" + (ici ? " actif" : ""));
    b.disabled = !ici && !possibles.length; b.setAttribute("aria-pressed", String(ici)); b.append(dracIcone(r), DRACORUNES[r].n); rangee.append(b);
  });
  zone.append(rangee);
  if (!pose) return zone;
  const { possibles } = dracChoix(s, slot, pose.rune[0]), cle = d => d.join("|");
  if (possibles.length > 1 || (!pose.ok && possibles.length)) {
    const c = document.createElement("select"); c.setAttribute("aria-label", "Élément à changer");
    if (!pose.ok) c.append(new Option("Choisir…", ""));
    possibles.forEach(d => c.append(new Option(DRAC_ELEMENTS[d[1]].n + " → " + DRAC_ELEMENTS[d[2]].n, cle(d)))); c.value = pose.ok ? cle(pose.rune) : "";
    c.addEventListener("change", () => { const d = possibles.find(x => cle(x) === c.value); if (d) poser(d); }); zone.append(c);
  }
  if (!pose.ok) zone.append(el("p", "eq-alerte-texte", "Impossible : " + pose.raison + "."));
  else { const l = el("div", "eq-drac-ecarts"); l.append(...dracEcarts(pose.delta, "span")); zone.append(l); if (pose.rune[0] === "ebene") zone.append(el("small", "eq-lbl", "Plus haute valeur − 30 %, arrondie vers le bas (arrondi non précisé par le jeu).")); }
  return zone;
}
