/* ═══ Classes (page ouverte depuis les outils) : sorts de chaque classe et leurs effets ═══
   Données : classes.json, téléchargées à la première ouverture (genres kclasses, ksorts, kniveaux, ksous…, rangées par Classes.ranger).
   Réglages (classe, niveau) : localStorage « compagnon-classes ». */
let classesDonnees = null, classesDemande = false, classesLu = false, classesImport = null, classesStatutTexte = "";
const CL = (() => {
  let g = {}; try { g = JSON.parse(localStorage.getItem("compagnon-classes")) || {}; } catch { /* réglages illisibles : valeurs de départ */ }
  const n = (v, d, a, b) => Number.isFinite(v) ? Math.max(a, Math.min(b, Math.round(v))) : d;
  return { classe: n(g.classe, 0, 0, 99), niveau: n(g.niveau, 200, 1, 200), lignee: LIGNEES.some(x => x.id === g.lignee) ? g.lignee : "", element: -1, famille: "", texte: "" };
})();
const CL_FAMILLES = { degats: ["⚔️", "Dommages"], soins: ["💚", "Soins"], protection: ["🛡️", "Protection"], entrave: ["⛓️", "Entrave"], placement: ["↔️", "Placement"], bonus: ["✨", "Bonus"], invocation: ["🐲", "Invocations"], pose: ["🪤", "Pièges et glyphes"] };
const CL_ETAPES = [["kclasses", "classes"], ["kroles", "rôles"], ["ksorts", "sorts"], ["keffets", "effets"], ["kniveaux", "détails des sorts"], ["ksous", "pièges et glyphes"], ["knoms", "effets nommés"], ["kmonstres", "invocations"], ["ketats", "états"]];
const clGarder = () => localStorage.setItem("compagnon-classes", JSON.stringify({ classe: CL.classe, niveau: CL.niveau, lignee: CL.lignee }));

/* ── Données ── */
function classesLire() { if (!classesDemande) { classesDemande = true; envoyer("classes-lire"); } }
function recevoirClasses(msg) {
  const d = msg.data;
  classesLu = true; classesDonnees = d && d.version === Classes.VERSION && d.classes ? d : null;
  if (!classesDonnees && clVisible()) classesLancerImport();
  afficherClasses();
}
function classesStatut(t) { classesStatutTexte = t; document.querySelectorAll(".cl-statut").forEach(x => { x.textContent = t; }); }
function classesLancerImport() {
  if (classesImport) return;
  if (metiersOccupe() || majAutoEnCours) { classesStatut("Un autre téléchargement est en cours : nouvel essai dans quelques secondes…"); setTimeout(() => { if (clVisible()) classesLancerImport(); }, 4000); return; }
  classesImport = { etape: 0, genre: "", recu: Object.fromEntries(CL_ETAPES.map(e => [e[0], []])) };
  classesEtape(); afficherClasses();
}
function classesEtape() {
  const t = classesImport, e = CL_ETAPES[t.etape], r = t.recu;
  if (!e) { const b = Classes.ranger(r); classesImport = null; classesStatutTexte = ""; classesDonnees = b; envoyer("classes-ref:" + JSON.stringify(b)); notifImages("Classes et sorts : prêts", 100, 3000); afficherClasses(); return; }
  if (e[0] === "ksous") t.cites = Classes.demandes(r.kniveaux);
  const ids = { kniveaux: () => r.ksorts.flatMap(p => p.spells.flatMap(s => s.spellLevels || [])), ksous: () => t.cites.sous, knoms: () => t.cites.noms, kmonstres: () => t.cites.monstres, ketats: () => t.cites.etats }[e[0]];
  t.genre = e[0]; t.attendus = ids ? ids().length : 0;
  classesStatut("Téléchargement : " + e[1] + "…");
  notifImages("Classes : " + e[1] + "…", 100 * t.etape / CL_ETAPES.length);
  envoyer("importer:" + e[0] + ":" + (ids ? ids().join(",") : ""));
}
function recevoirImportClasses(msg) {
  const t = classesImport, l = (msg.page && msg.page.data) || [], total = t.attendus || (msg.page && msg.page.total) || 0;
  t.recu[t.genre].push(...l);
  const f = total ? Math.min(1, t.recu[t.genre].length / total) : 0, texte = "Classes : " + CL_ETAPES[t.etape][1] + " · " + Math.round(100 * f) + " %";
  classesStatut(texte); notifImages(texte, 100 * (t.etape + f) / CL_ETAPES.length);
}
function finImportClasses() { classesImport.etape++; setTimeout(classesEtape, 200); }
function erreurImportClasses(message) { classesImport = null; classesStatut("Échec du téléchargement : " + message); notifImages("Classes : échec du téléchargement", 100, 6000); afficherClasses(); }

/* ── Petites briques ── */
const clVisible = () => document.getElementById("classes").classList.contains("visible");
const clElement = e => e === "m" ? ["Meilleur élément", "#c9a227"] : Classes.ELEMENTS[e];
function clImage(s, classe) { const b = el("span", "cl-sort-img " + (classe || "")), i = document.createElement("img"); i.alt = ""; i.loading = "lazy"; b.append(i); chargerImage(i, s.i, () => b.replaceChildren(el("span", "", "✦"))); return b; }
function clBouton(texte, f, classe, actif) { const b = el("button", classe || "bouton-petit", texte); b.type = "button"; if (actif !== undefined) { b.classList.toggle("actif", actif); b.setAttribute("aria-pressed", String(actif)); } b.addEventListener("click", f); return b; }
function clChamp(nom, min, max, cle) {
  const l = el("label", "cl-champ"), i = document.createElement("input"); i.type = "number"; i.min = min; i.max = max; i.value = CL[cle];
  i.addEventListener("change", () => { CL[cle] = Math.max(min, Math.min(max, Math.round(Number(i.value) || 0))); i.value = CL[cle]; clGarder(); afficherClasses(); });
  l.append(el("span", "", nom), i); return l;
}

/* icônes des éléments : celles du jeu, ou un dessin de Compagnon en attendant ; au survol des filtres, la caractéristique qui les renforce */
const CL_CARACS = ["", "Terre : Force", "Feu : Intelligence", "Eau : Chance", "Air : Agilité"];
const CL_TRACES = ["M12 4a8 8 0 1 0 0 16 8 8 0 0 0 0-16zm0 4a4 4 0 1 1 0 8 4 4 0 0 1 0-8z", "M2 20 9 6l4 7 2.500-4L22 20z", "M12.500 2c1 4 6 6 6 12a6.500 6.500 0 0 1-13 0c0-3 1.500-4.500 2.500-6 .5 1.500 1 2 2 2.500C10 7 11 4.500 12.500 2z", "M12 2.500c3.500 5 6.500 8 6.500 12a6.500 6.500 0 0 1-13 0c0-4 3-7 6.500-12z", "M20.500 3.500C11 3.500 5 7.500 5 14c0 1 .2 1.900.5 2.700L3 20l1.600 1.200 2.500-3.200c1 .6 2.300 1 3.900 1 7 0 9.500-7 9.500-15.500zM8 15.500c2-3.500 5-6 8.500-7.500-3 2.500-5 5-6.500 8.500z", "M12 2.500l2.800 6 6.700.8-5 4.500 1.300 6.600L12 17.100l-5.800 3.300 1.300-6.600-5-4.500 6.700-.8z"];
function clIconeElement(e) { const i = el("i", "cl-ico"), [nom, c] = clElement(e); i.style.color = c; i.title = nom; i.innerHTML = '<svg viewBox="0 0 24 24" fill="currentColor" focusable="false" aria-hidden="true"><path d="' + CL_TRACES[e === "m" ? 5 : e] + '"/></svg>';
  const u = e === "m" ? "dofus:stats/12" : imageCarac(CARAC_ELEMENTS[e]), img = document.createElement("img"); img.alt = "";
  img.addEventListener("load", () => i.replaceChildren(img)); chargerImage(img, u, () => {});
  return i; }

/* ── Sorts ── */
function clRappel(g) {                                       // « 4 PA · portée 1 à 8 · … »
  const l = [g.pa + " PA", g.po[1] ? "portée " + (g.po[0] === g.po[1] ? g.po[1] : g.po[0] + " à " + g.po[1]) + (g.m ? " (modifiable)" : "") : "sur soi"];
  if (g.li) l.push("en ligne"); if (g.di) l.push("en diagonale"); if (!g.v && g.po[1]) l.push("sans ligne de vue");
  if (g.k) l.push("critique " + g.k + " %");
  if (g.r) l.push("relance " + g.r + " tour" + (g.r > 1 ? "s" : "")); else { if (g.t) l.push(g.t + " / tour"); if (g.c) l.push(g.c + " / cible"); }
  if (g.i) l.push("dès le tour " + (g.i + 1));
  return l;
}
function clLigneEffet(e, sousPose, id) {
  const b = classesDonnees, li = el("li", sousPose ? "cl-pose" : ""), t = Classes.texteEffet(b, e); if (!t) return null;
  const lignee = !sousPose && id === CL_OVATION ? clLigneeAura(e) : null; if (lignee) { li.classList.add("cl-degat"); li.style.setProperty("--teinte", lignee.couleur); }
  const el0 = Classes.elements(b, { e: [e] })[0]; if (el0 !== undefined) { li.classList.add("cl-degat"); li.style.setProperty("--teinte", clElement(el0)[1]); }
  li.append(el("span", "", t)); const p = Classes.precisions(b, e); if (lignee) p.unshift("lignée " + lignee.nom); if (p.length) li.append(el("small", "", p.join(" · ")));
  return li;
}
/* une case par sort : icône, nom, PA ; tout le reste dans la bulle (survol, clavier, ou clic pour la garder ouverte) */
function clCarteSort(id) {
  const b = classesDonnees, s = b.sorts[id], g = Classes.grade(s, CL.niveau) || s.g[0], verrou = s.g[0].l > CL.niveau, c = el("button", "cl-sort" + (verrou ? " verrou" : "")), els = el("span", "cl-puces");
  c.type = "button"; c.dataset.sort = id;
  Classes.elements(b, g).forEach(e => els.append(clIconeElement(e)));
  c.append(clImage(s), el("strong", "", s.n), els, el("b", "cl-pa", verrou ? "niv. " + s.g[0].l : g.pa + " PA"));
  clBulleSur(c, "sort:" + id, () => clDetail(id));
  return c;
}
function clEffets(id, g) {
  const b = classesDonnees, ul = el("ul", "cl-effets");
  g.e.filter(e => e[11] && clEffetLignee(id, e)).forEach(e => { const li = clLigneEffet(e, false, id); if (li) ul.append(li); Classes.poses(b, { e: [e] }).forEach(p => { const x = clLigneEffet(p.x, true, id); if (x) ul.append(x); }); });
  return ul;
}
/* ce qui change d'un rang à l'autre, le rang du niveau choisi en évidence */
function clRangs(s, actuel) {
  const b = classesDonnees, z = el("section", "cl-rangs");
  const lignes = s.g.map(g => [...new Set([...g.e.filter(e => e[11]).map(e => Classes.texteEffet(b, e)), ...Classes.poses(b, g).map(p => Classes.texteEffet(b, p.x)), ...clRappel(g)])].filter(Boolean));
  const change = x => !lignes.every(l => l.includes(x));
  z.append(el("h4", "", "Niveaux d'amélioration"));
  s.g.forEach((g, i) => { const l = el("div", g === actuel ? "actif" : ""); l.append(el("b", "", "Niv. " + g.l), el("span", "", lignes[i].filter(change).join(" · ") || "mêmes effets")); z.append(l); });
  return z;
}
function clDetail(id) {
  const s = classesDonnees.sorts[id], g = Classes.grade(s, CL.niveau) || s.g[0], d = document.createDocumentFragment(), h = el("header", ""), r = el("div", "cl-rappel");
  h.append(clImage(s), el("h3", "", s.n));
  clRappel(g).forEach(x => r.append(el("span", "", x)));
  d.append(h, r, clEffets(id, g), el("p", "cl-desc", Classes.propre(s.d)));
  if (s.g.length > 1) d.append(clRangs(s, g));
  return d;
}

/* ── Bulle ── survol ou clavier : elle suit la case ; clic : elle reste (Échap, ✕ ou clic ailleurs pour fermer) */
let clFixe = "", clMinuteur = 0;
const clBulle = el("div", "cl-bulle"); clBulle.id = "cl-bulle"; clBulle.hidden = true; clBulle.setAttribute("role", "tooltip"); document.body.append(clBulle);   // hors de la page : son animation d'ouverture décalerait une bulle placée dedans
function clFermerBulle() { clearTimeout(clMinuteur); clFixe = ""; clBulle.hidden = true; clBulle.classList.remove("fixe"); document.querySelectorAll("#classes .cl-survol").forEach(x => { x.classList.remove("cl-survol"); x.removeAttribute("aria-describedby"); }); }
function clMontrerBulle(c, contenu, cle) {
  clFermerBulle();
  clBulle.replaceChildren(contenu()); clBulle.hidden = false; c.classList.add("cl-survol"); c.setAttribute("aria-describedby", "cl-bulle");
  if (cle) { clFixe = cle; clBulle.classList.add("fixe"); const x = clBouton("✕", clFermerBulle, "cl-fermer"); x.setAttribute("aria-label", "Fermer"); clBulle.prepend(x); }
  clBulle.classList.remove("large"); if (clBulle.scrollHeight > innerHeight - 16) clBulle.classList.add("large");
  const p = c.getBoundingClientRect(), l = clBulle.offsetWidth, h = clBulle.offsetHeight, L = document.documentElement.clientWidth, H = innerHeight;
  const droite = p.right + 8 + l <= L - 8, gauche = p.left - 8 - l;
  clBulle.style.left = Math.max(8, droite ? p.right + 8 : gauche >= 8 ? gauche : Math.min(p.left, L - l - 8)) + "px";
  clBulle.style.top = Math.max(8, Math.min(droite || gauche >= 8 ? p.top : p.bottom + 8, H - h - 8)) + "px";
}
function clBulleSur(c, cle, contenu, clic) {
  c.addEventListener("mouseenter", () => { if (clFixe) return; clearTimeout(clMinuteur); clMinuteur = setTimeout(() => { if (c.isConnected && !clFixe) clMontrerBulle(c, contenu); }, 90); });
  c.addEventListener("mouseleave", () => { if (!clFixe) clFermerBulle(); });
  c.addEventListener("focus", () => { if (!clFixe && c.matches(":focus-visible")) clMontrerBulle(c, contenu); });
  c.addEventListener("blur", () => { if (!clFixe) clFermerBulle(); });
  c.addEventListener("click", clic || (() => { if (clFixe === cle) clFermerBulle(); else clMontrerBulle(c, contenu, cle); }));
}
document.addEventListener("click", ev => { if (clFixe && !ev.target.closest("#cl-bulle, #classes [data-sort]")) clFermerBulle(); });
document.addEventListener("keydown", ev => { if (ev.key === "Escape" && !clBulle.hidden) clFermerBulle(); });
document.getElementById("classes").parentElement.addEventListener("scroll", () => { if (!clBulle.hidden) clFermerBulle(); }, { passive: true });
window.addEventListener("scroll", () => { if (!clBulle.hidden) clFermerBulle(); }, { passive: true });

function clSorts() {
  const b = classesDonnees, zone = el("div", "cl-paires"), filtres = el("div", "cl-filtres"), t = () => norm(CL.texte);
  const garde = id => { const s = b.sorts[id], g = Classes.grade(s, CL.niveau) || s.g[0]; return (CL.element < 0 || Classes.elements(b, g).some(e => e === CL.element || e === "m")) && (!CL.famille || Classes.familles(b, g).includes(CL.famille)) && (!t() || norm(s.n + " " + Classes.propre(s.d)).includes(t())); };
  Classes.ELEMENTS.forEach(([n, c], i) => { const x = clBouton("", () => { CL.element = CL.element === i ? -1 : i; afficherClasses(); }, "cl-filtre", CL.element === i); x.append(clIconeElement(i), el("span", "", n)); if (CL_CARACS[i]) x.title = CL_CARACS[i]; x.style.setProperty("--teinte", c); filtres.append(x); });
  filtres.append(el("i", "cl-sep"));
  Object.entries(CL_FAMILLES).forEach(([k, [ico, n]]) => { const x = clBouton(ico, () => { CL.famille = CL.famille === k ? "" : k; afficherClasses(); }, "cl-filtre", CL.famille === k); x.title = n; x.setAttribute("aria-label", n); filtres.append(x); });
  const ch = document.createElement("input"); ch.type = "search"; ch.placeholder = "Chercher un sort"; ch.value = CL.texte; ch.setAttribute("aria-label", "Chercher un sort"); ch.id = "cl-cherche";
  ch.addEventListener("input", () => { CL.texte = ch.value; clRemplirPaires(zone, garde); }); filtres.append(ch, clChamp("Niveau", 1, 200, "niveau"));
  clRemplirPaires(zone, garde);
  return [filtres, zone, el("p", "note", "Deux sorts réunis = une paire de variantes, on n'en équipe qu'un. Survole un sort pour ses effets, clique pour garder la bulle ouverte.")];
}
function clRemplirPaires(zone, garde) {
  const b = classesDonnees; clFermerBulle();
  const l = b.paires.filter(([br, ids]) => br === CL.classe && ids.some(garde)).sort((x, y) => b.sorts[x[1][0]].g[0].l - b.sorts[y[1][0]].g[0].l).map(([, ids]) => {
    const p = el("div", "cl-paire"); ids.forEach(id => { const c = clCarteSort(id); if (!garde(id)) c.classList.add("estompe"); p.append(c); }); return p;
  });
  zone.replaceChildren(...(l.length ? l : [el("p", "vide", "Aucun sort ne correspond.")]));
}

/* ── Lignées du Bellaphone ── choisir une lignée n'affiche qu'elle, et Ovation ne montre plus que son effet */
const CL_BELLAPHONE = 21, CL_OVATION = 33238;
const clLigneeAura = e => { const m = /HCH\{(\d+)\}/.exec(e[7]); return m ? LIGNEES.find(x => x.aura === Number(m[1])) : null; };
const clEffetLignee = (id, e) => { const l = id === CL_OVATION && CL.lignee ? clLigneeAura(e) : null; return !l || l.id === CL.lignee; };
function clDetailLignee(l) {
  const d = document.createDocumentFragment(), h = el("header", ""), u = el("header", "cl-ultime"), ul = el("ul", "cl-effets"), ligne = (nom, texte) => { const p = el("p", ""); p.append(el("strong", "", nom + " : "), texte); return p; };
  h.append(clImage({ i: l.img }), el("h3", "", "Bellaura " + l.nom)); u.append(clImage({ i: l.ultime.img }), el("strong", "", l.ultime.nom), el("small", "", "sort ultime"));
  l.ultime.effets.forEach(x => ul.append(el("li", "", x)));
  d.append(h, ligne("Alliés et toi", l.allies), ligne("Ennemis", l.ennemis), u, ul, el("p", "cl-desc", "Dans un cercle de 2 autour du Bellaphone (de 1 à 3 selon les sorts). Le coût du sort ultime et la façon de faire évoluer la lignée ne sont pas dans les données."));
  return d;
}
function clLignees() {
  const z = el("div", "cl-filtres cl-lignees"); z.append(el("span", "note", "Lignée"));
  LIGNEES.forEach(l => {
    const b = el("button", "cl-filtre" + (CL.lignee === l.id ? " actif" : "")); b.type = "button"; b.setAttribute("aria-pressed", String(CL.lignee === l.id)); b.style.setProperty("--teinte", l.couleur);
    b.append(clImage({ i: l.img }, "petite"), el("span", "", l.nom));
    clBulleSur(b, "lignee:" + l.id, () => clDetailLignee(l), () => { CL.lignee = CL.lignee === l.id ? "" : l.id; clGarder(); afficherClasses(); }); z.append(b);
  });
  return z;
}

/* ── Page ── */
function clPresentation() {
  const b = classesDonnees, c = b.classes[CL.classe], k = CLASSES.find(x => x.breed === CL.classe), a = el("article", "carte cl-presentation"), t = el("div", "cl-textes"), roles = el("div", "cl-roles");
  if (k) a.style.setProperty("--teinte", k.couleur);
  const max = Math.max(1, ...c.r.map(r => r[1]));
  c.r.forEach(([id, v, d]) => { const r = el("div", "cl-role"), j = el("span", "cl-jauge"), p = el("i", ""); p.style.width = 100 * v / max + "%"; j.append(p); r.append(el("span", "", b.roles[id] || "Rôle"), j); r.title = Classes.propre(d); roles.append(r); });
  t.append(el("h2", "", c.n), el("p", "", Classes.propre(c.j || c.d)));
  if (c.c) t.append(el("small", "note", "Difficulté de prise en main : " + "★".repeat(Math.min(5, c.c)) + "☆".repeat(Math.max(0, Math.max(...Object.values(b.classes).map(x => x.c || 0)) - c.c))));
  a.append(t, roles);
  if (k) { const i = poserIllustration(a, k); i.title = "Voir l'illustration en grand"; i.addEventListener("click", () => agrandirIllustration(k)); }
  return a;
}
function afficherClasses() {
  const z = document.getElementById("cl-contenu"); if (!z || !clVisible()) return;
  clFermerBulle();
  const garde = document.activeElement && document.activeElement.dataset ? document.activeElement.dataset.sort : "";
  if (!classesDonnees) {
    const c = el("article", "carte"), s = el("p", "cl-statut", classesStatutTexte || (classesLu ? "" : "Lecture…"));
    c.append(el("h2", "", "Classes et sorts"), el("p", "", "Les sorts de toutes les classes sont téléchargés une seule fois (quelques secondes)."), s);
    if (classesLu && !classesImport) c.append(clBouton("Télécharger les classes", classesLancerImport, "bouton"));
    z.replaceChildren(c); return;
  }
  if (!classesDonnees.classes[CL.classe]) { const p = persoReference(), k = p && classeDe(p.classe); CL.classe = k && classesDonnees.classes[k.breed] ? k.breed : 8; }
  const choix = el("nav", "cl-choix"); choix.setAttribute("aria-label", "Classes");
  CLASSES.filter(k => classesDonnees.classes[k.breed]).forEach(k => { const x = clBouton("", () => { CL.classe = k.breed; clGarder(); afficherClasses(); }, "cl-classe", CL.classe === k.breed); x.textContent = k.nom; choix.append(x); });
  z.replaceChildren(choix, clPresentation(), ...(CL.classe === CL_BELLAPHONE ? [clLignees()] : []), ...clSorts());
  if (garde) { const x = z.querySelector('[data-sort="' + garde + '"]'); if (x) x.focus(); }
}
function ouvrirClasses() {
  classesLire();
  if (classesLu && !classesDonnees && !classesImport) classesLancerImport();
  afficherClasses();
}
function clOuvrirSort(id) { const s = classesDonnees && classesDonnees.sorts[id]; if (!s) return; if (s.b !== Classes.COMMUNS) CL.classe = s.b; CL.element = -1; CL.famille = CL.texte = ""; aller("classes"); const v = document.querySelector('#classes [data-sort="' + id + '"]'); if (v) { v.scrollIntoView({ block: "center" }); setTimeout(() => clMontrerBulle(v, () => clDetail(id), "sort:" + id), 150); } }
