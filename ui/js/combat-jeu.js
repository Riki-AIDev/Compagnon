/* Aide au combat posée sur le jeu, commune à Barnabé, au Dark Vlad et au Minogolem : un seul geste à la fois, dessiné par la fenêtre transparente (hud.html).
   Rien n'est envoyé au jeu ni lu dedans. Une case (i, j) d'un plan devient la case (u, v) d'une carte Dofus : u = j − i + du, v = i + j + dv. */
import { el, RACINE_ASSETS } from "./commun.js";

export function aideSurJeu(o) {
  const { M, qui, envoyer } = o, CLE = "compagnon-touches-combat";
  const TOUCHES = [...Array.from({ length: 11 }, (_, i) => "F" + (i + 1)), "Insert", "End", "PageUp", "PageDown"], NOMS = { Insert: "Inser", End: "Fin", PageUp: "Page préc.", PageDown: "Page suiv." };
  const nomTouche = t => NOMS[t] || t, icone = n => RACINE_ASSETS + "images/sorts/sort_" + n + ".png";
  let { du, dv } = o;
  let etat = "", dernier = "", erreur = "", visible = true, touches = { suivant: "F8", precedent: "F7", lire: "F9" };
  try {
    const t = JSON.parse(localStorage.getItem(CLE) || "null") || JSON.parse(localStorage.getItem("compagnon-barnabe") || "{}").touches;
    if (t && t.suivant !== t.precedent && TOUCHES.includes(t.suivant) && TOUCHES.includes(t.precedent)) touches = { suivant: t.suivant, precedent: t.precedent, lire: [t.lire, "F9", "F10", "F11"].find(x => TOUCHES.includes(x) && x !== t.suivant && x !== t.precedent) };
  } catch (_) { /* touches par défaut */ }

  const versJeu = c => { const u = M.J(c) - M.I(c) + du, v = M.I(c) + M.J(c) + dv; return v * 14 + (u - v % 2) / 2; };
  const duJeu = n => { const v = Math.floor(n / 14), u = 2 * (n % 14) + v % 2, a = u - du, b = v - dv, i = (b - a) / 2, j = (a + b) / 2; return M.existe(i, j) ? M.C(i, j) : -1; };
  const x = c => (M.J(c) - M.I(c) + du + 1) * 30, y = c => (M.I(c) + M.J(c) + dv + 1) * 15;
  /* outils de dessin ; f = formes envoyées à la fenêtre transparente */
  function crayon() {
    const f = [], texte = (px, py, t, classe) => f.push(["text", { x: px, y: py, class: classe }, t]);
    const poly = (c, k, classe, plus) => f.push(["polygon", { points: `${x(c)},${y(c) - 15 * k} ${x(c) + 30 * k},${y(c)} ${x(c)},${y(c) + 15 * k} ${x(c) - 30 * k},${y(c)}`, class: classe, ...plus }]);
    const chemin = l => { if (l.length > 1) f.push(["polyline", { points: l.map(c => x(c) + "," + y(c)).join(" "), class: "h-chemin" }]); };
    const image = (px, py, t, n) => f.push(["rect", { x: px - 2, y: py - 2, width: t + 4, height: t + 4, rx: 5, class: "h-cadre" }], ["image", { x: px, y: py, width: t, height: t, href: icone(n) }]);
    return {
      f, texte, poly, chemin, x, y,
      nom: (c, t, classe) => texte(x(c), y(c) + 13, t, "h-qui" + (classe ? " " + classe : "")),
      brute: (n, classe) => { const v = Math.floor(n / 14), px = (2 * (n % 14) + v % 2 + 1) * 30, py = (v + 1) * 15; f.push(["polygon", { points: `${px},${py - 14} ${px + 28},${py} ${px},${py + 14} ${px - 28},${py}`, class: classe, case: n }]); },   // case du jeu, avant calage
      cliquable: (c, k, classe) => poly(c, k, classe, { case: versJeu(c) }),
      bouton(px, py, l, t, action, oui, n) {
        f.push(["rect", { x: px, y: py, width: l, height: 28, rx: 7, class: "h-bouton" + (oui ? " h-oui" : ""), action }]);
        if (n) f.push(["image", { x: px + 3, y: py + 3, width: 22, height: 22, href: icone(n) }]);
        texte(px + l / 2 + (n ? 12 : 0), py + 18.5, t, "h-texte");
      },
      /* un geste : { de, va: { c, chemin }, sort: { c, img, nom, fois }, appel: { c, nom } } */
      geste(g) {
        const pastille = (c, n, bleu) => { f.push(["circle", { cx: x(c) - 24, cy: y(c) - 11, r: 10, class: "h-pastille" + (bleu ? " h-bleu" : "") }]); texte(x(c) - 24, y(c) - 6.5, String(n), "h-num"); };
        if (g.va) { chemin([g.de].concat(g.va.chemin)); poly(g.va.c, .92, "h-va"); }
        if (g.appel) { poly(g.appel.c, .92, "h-va"); texte(x(g.appel.c), y(g.appel.c) + 5, g.appel.nom, "h-nom"); }
        if (g.sort) {
          const c = g.sort.c, haut = Math.max(4, y(c) - 84);
          if (g.va && g.va.c === c) poly(c, .7, "h-vise"); else poly(c, .95, "h-vise");
          image(x(c) - 20, haut, 40, g.sort.img);
          if (g.sort.fois > 1) texte(x(c) + 38, haut + 29, "×" + g.sort.fois, "h-nom h-gros");
        }
        if (g.va && g.sort) { pastille(g.va.c, 1, true); if (g.sort.c !== g.va.c) pastille(g.sort.c, 2); }
      },
      /* geste suivant : un simple contour, pour y préparer la souris */
      apres(g) { if (g) poly((g.va || g.sort || g.appel).c, .8, "h-apres"); }
    };
  }
  const lignesGeste = g => [g.va ? ["Case bleue (" + g.va.chemin.length + ")"] : null, g.appel ? ["Invoque " + g.appel.nom] : null, g.sort ? [g.sort.nom + (g.sort.fois > 1 ? " ×" + g.sort.fois : "") + (g.sort.sur ? " → " + g.sort.sur : ""), icone(g.sort.img)] : null].filter(Boolean);
  const resume = g => lignesGeste(g).map(l => l[0]).join(", puis ");

  function maj() {
    if (!etat) return;
    const D = crayon();
    if (etat === "placer") for (let c = 0; c < M.NI * M.NJ; c++) if (o.plan().sol[c]) D.poly(c, 1, "h-grille");
    const { saisie, survol, ...bandeau } = o.dessin(D, nomTouche(touches.suivant), nomTouche(touches.precedent), nomTouche(touches.lire));
    if (erreur) bandeau.alerte = erreur;                                       // sinon l'aide resterait bloquée sans rien dire
    const m = JSON.stringify({ type: "hud", pour: qui, mode: etat === "placer" ? "placer" : survol ? "survol" : saisie ? "saisie" : "jeu", formes: D.f, bandeau, images: o.images.map(icone) });
    if (m !== dernier) { dernier = m; envoyer("hud-etat:" + m); }
  }
  const declarer = () => envoyer("hud-touches:" + touches.suivant + "|" + touches.precedent + (o.lire ? "|" + touches.lire : ""));
  function basculer() {
    etat = etat ? "" : "jeu"; dernier = ""; erreur = "";
    if (etat) { maj(); declarer(); } else envoyer("hud-cacher");
    o.afficher();
  }
  function bloc() {
    const z = el("section", "cj-jeu"), l = el("div", "cj-ligne"), bouton = (t, f, c) => { const b = el("button", c, t); b.type = "button"; b.addEventListener("click", f); return b; };
    l.append(bouton(etat ? "Retirer du jeu" : "Afficher sur le jeu", basculer, "cj-bouton" + (etat ? "" : " cj-principal")));
    if (etat) l.append(bouton(etat === "placer" ? "Terminer le réglage" : "Ajuster la position", () => { etat = etat === "placer" ? "jeu" : "placer"; o.afficher(); }, "cj-bouton"));
    [["suivant", "Suite"], ["precedent", "Retour"], ...(o.lire ? [["lire", "Lire les PV"]] : [])].forEach(([cle, nom]) => {
      const lab = el("label", "", nom + " "), s = document.createElement("select");
      TOUCHES.forEach(t => { const p = el("option", "", nomTouche(t)); p.value = t; p.selected = t === touches[cle]; p.disabled = t !== touches[cle] && Object.values(touches).includes(t); s.append(p); });
      s.addEventListener("change", () => { touches = { ...touches, [cle]: s.value }; erreur = ""; try { localStorage.setItem(CLE, JSON.stringify(touches)); } catch (_) { /* rien */ } if (etat) declarer(); o.afficher(); });
      lab.append(s); l.append(lab);
    });
    z.append(l);
    if (erreur) z.append(el("p", "cj-alerte", erreur));
    if (etat && !visible) z.append(el("p", "", "La fenêtre de Dofus n'est pas visible : l'aide revient dès qu'elle est au premier plan."));
    z.append(el("p", "", etat ? "Garde cette fenêtre ouverte (elle peut être derrière le jeu). " + o.note : "Dessine un geste à la fois sur les cases de Dofus. Ces touches servent à l'aide et ne sont pas transmises au jeu ; elles sont rendues dès que tu retires l'aide."));
    return z;
  }
  function recevoir(m) {
    if (m.type === "combat-touche") { if (etat) { if (m.sens === "suivant") o.suivant(m.chat, k => ((m.reperes || {})[k] || []).map(([n, note]) => [duJeu(n), note]).filter(x => x[0] >= 0)); else o.precedent(); }; }
    else if (m.type === "hud-clic") { if (!etat || (o.brut && o.brut(Number(m.c)))) return; const c = duJeu(Number(m.c)); if (c >= 0) o.clic(c); }
    else if (m.type === "hud-action") { if (etat) o.action(...String(m.a).split(":")); }
    else if (m.type === "pv-lus") { if (etat && o.lire) o.lire(m, m.souris ? [m.souris[0] * 870, m.souris[1] * 615] : null); }
    else if (m.type === "hud-fini") { if (etat) { etat = "jeu"; o.afficher(); } }
    else if (m.type === "hud-ferme") { etat = ""; dernier = ""; o.afficher(); }
    else if (m.type === "hud-jeu") { visible = !!m.visible; o.afficher(); }
    else if (m.type === "combat-touches") { erreur = m.erreur || ""; if (etat) o.afficher(); }
  }
  /* combattant dont la case est sous la souris : l = [[clé, case]] */
  const sous = (souris, l) => { const p = souris && l.map(([k, c]) => { const dx = souris[0] - x(c), dy = souris[1] - y(c); return { k, ok: Math.abs(dx) < 30 && dy > -75 && dy < 16, d: Math.hypot(dx, dy + 20) }; }).filter(q => q.ok).sort((a, b) => a.d - b.d)[0]; return p ? p.k : ""; };
  const caler = (a, b) => { du = a; dv = b; };
  return { sous, caler, actif: () => !!etat, maj, bloc, recevoir, resume, lignesGeste };
}
