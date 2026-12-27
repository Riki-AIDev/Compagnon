/* ───────────── Mode « Modifier les passages » de la page Carte (fenêtre principale seulement) ───────────── */
{
  const CLE = "compagnon-passages";
  window.cartePassages = (() => {
    let brut = null;
    try {
      brut = localStorage.getItem(CLE);
      return Passages.creer(PASSAGES_LIVRES, brut ? JSON.parse(brut) : null);
    } catch (err) {
      console.error(err);
      try { if (brut) localStorage.setItem(CLE + "-illisible", brut); } catch (_) { /* rien */ }     // saisie longue : ne jamais la perdre en silence
      return Passages.creer(PASSAGES_LIVRES, null);
    }
  })();
  /* passages bloqués des données du jeu : posés une fois par version des données */
  let fond = null;
  window.cartePassagesDuJeu = () => { const l = ency && ency.passages; if (l && l !== fond) { fond = l; cartePassages.fonder(l); } };
  window.carteEdition = { actif: false, outil: "mur", trait: null, cible: null, dom: null };
  const E = carteEdition, P = () => cartePassages, ici = () => [carteVue.monde, carteVue.etage];
  const OUTILS = [
    ["mur", "🧱 Passage", "Clique ou glisse sur le bord entre deux cartes : bloque ou débloque le passage, dans les deux sens"],
    ["sens", "➜ Sens unique", "Clique près du bord, dans la carte d'où l'on ne peut pas passer : seul ce sens est bloqué"],
    ["carte", "⛔ Carte entière", "Clique ou glisse sur des cartes infranchissables"],
    ["refuser", "🚫 Refuser", "Clique ou glisse sur les passages proposés (en violet) que tu refuses. Pour en accepter un : outil « Passage » ou « Carte entière »"],
    ["bouger", "✋ Déplacer", "Déplacer la carte (le clic droit maintenu le fait aussi avec les autres outils)"]
  ];
  const existe = k => { const D = carteDonnees(); return !!D && (carteSous() ? D.cachees.has(k) : D.pos.has(k)); };

  /* ce que vise la souris : { atomes, a, b } ou null. En glissant, les coins et le milieu des cartes sont ignorés. */
  function viser(mx, my, glisse) {
    const s = carteEtat.s, sh = carteH(), fx = (mx - carteEtat.ox) / s, fy = (my - carteEtat.oy) / sh, x = Math.floor(fx), y = Math.floor(fy), a = carteCle(x, y);
    if (E.outil === "carte" || (E.outil === "refuser" && edSous([a]).length)) return existe(a) ? { atomes: [a], a } : null;
    const u = fx - x, v = fy - y;
    const [h, vert] = [[u * s, -1, 0], [(1 - u) * s, 1, 0], [v * sh, 0, -1], [(1 - v) * sh, 0, 1]].reduce((r, c) => { const i = c[1] ? 0 : 1; if (!r[i] || c[0] < r[i][0]) r[i] = c; return r; }, []);
    if (glisse && Math.max(h[0], vert[0]) < .3 * sh) return null;
    const m = h[0] < vert[0] ? h : vert;
    if (m[0] > .38 * sh) return null;
    const b = carteCle(x + m[1], y + m[2]);
    if (!existe(a) || !existe(b)) return null;
    return { atomes: E.outil === "sens" ? [a + ">" + b] : [a + ">" + b, b + ">" + a], a, b };
  }
  const poser = (c, bloque) => { if (E.outil === "refuser") edRefuserAtomes(c.atomes); else P().poser(...ici(), c.atomes, bloque); };
  const bloquee = c => { const m = P().murs(...ici()); return c.atomes.every(a => m.has(a)); };
  const garder = () => {
    try { localStorage.setItem(CLE, JSON.stringify(P().garder())); return true; }
    catch (_) { dire("Enregistrement impossible : copie tes passages avec « Transmettre » avant de fermer.", true); return false; }
  };
  /* après toute modification : enregistrer, redessiner, recalculer le circuit affiché */
  function change() {
    garder(); majBarre(); carteDessiner();
    if (typeof carteCircuitsPerimes === "function") carteCircuitsPerimes();
    edChange();                                             // éditeurs : envoyer à l'équipe (50-editeurs.js)
  }
  window.cartePassagesChange = change;
  function dire(texte, erreur) { if (E.dom) { E.dom.etat.textContent = texte; E.dom.etat.classList.toggle("erreur", !!erreur); } }

  window.carteEditerDebut = function (x, y) {
    if (carteEtat.s < 9) { dire("Zoome un peu plus pour viser un bord."); return; }
    const c = viser(x, y, false);
    P().debut();
    E.trait = { x, y, bloque: c ? !bloquee(c) : null };
    if (c) poser(c, E.trait.bloque);
    carteEditerSurvol(x, y);
  };
  window.carteEditerVers = function (x, y) {
    const t = E.trait, dx = x - t.x, dy = y - t.y, n = Math.max(1, Math.ceil(Math.hypot(dx, dy) / (carteH() / 6)));
    if (Math.hypot(dx, dy) < 4) return;                       // un clic qui tremble ne vise pas un deuxième bord
    for (let i = 1; i <= n; i++) {
      const c = viser(t.x + dx * i / n, t.y + dy * i / n, true);
      if (!c) continue;
      if (t.bloque === null) t.bloque = !bloquee(c);          // le premier bord touché décide : bloquer ou débloquer
      poser(c, t.bloque);
    }
    t.x = x; t.y = y;
    carteEditerSurvol(x, y);
  };
  window.carteEditerFin = function () { E.trait = null; if (P().fin()) change(); else carteDessiner(); };
  window.carteEditerSurvol = function (x, y) {
    const c = E.outil === "bouger" || carteEtat.s < 9 ? null : viser(x, y, false), k = carteCase(x, y).join(", ");
    E.cible = c;
    const nom = p => "[" + p.replace(",", ", ") + "]";
    const qui = c ? [...new Set(edSous(c.atomes).map(p => p.nom))] : [];
    dire((!c ? "[" + k + "]" : c.b ? nom(c.a) + (E.outil === "sens" ? " → " : " ↔ ") + nom(c.b) + " : " + (bloquee(c) ? "bloqué" : "ouvert") : nom(c.a) + " : " + (bloquee(c) ? "infranchissable" : "ouverte")) + (qui.length ? " · proposé par " + qui.join(", ") : ""));
    carteDessiner();
  };
  window.carteEditer = function (oui) {
    if (E.trait) carteEditerFin();
    E.actif = !!oui; E.cible = null;
    carteDom.bulle.hidden = true;
    carteDom.canvas.classList.toggle("edition", E.actif);
    if (E.actif) { if (carteEtat.s && carteEtat.s < 18) carteZoomer(24 / carteEtat.s); }
    else if (E.dom) { E.dom.transmettre.hidden = true; E.dom.equipe.hidden = true; }
    edSurveiller(E.actif);
    majBarre(); carteDessiner();
  };

  /* barre d'édition, au-dessus de la carte */
  window.carteBarreEdition = function () {
    const d = E.dom = { barre: el("div", "cm-ed") };
    d.outils = el("div", "cm-ed-outils");
    OUTILS.forEach(([id, nom, titre]) => { const b = carteBouton(nom, () => { E.outil = id; E.cible = null; majBarre(); carteDessiner(); }, "cm-ed-outil", titre); b.dataset.outil = id; d.outils.append(b); });
    d.annuler = carteBouton("↶", () => { if (P().annuler()) change(); }, "bouton-petit", "Annuler (Ctrl+Z)");
    d.retablir = carteBouton("↷", () => { if (P().retablir()) change(); }, "bouton-petit", "Rétablir (Ctrl+Y)");
    [d.annuler, d.retablir].forEach((b, i) => b.setAttribute("aria-label", i ? "Rétablir" : "Annuler"));
    d.compte = el("span", "cm-ed-compte");
    d.etat = el("span", "cm-ed-etat"); d.etat.setAttribute("role", "status");
    d.transmettre = el("div", "cm-ed-transmettre"); d.transmettre.hidden = true;
    d.texte = document.createElement("textarea"); d.texte.rows = 3; d.texte.spellcheck = false;
    d.texte.placeholder = "Colle ici des passages reçus (COMPAGNON-PASSAGES:1 …)"; d.texte.setAttribute("aria-label", "Passages à copier ou à importer");
    const boutons = el("div", "cm-ed-outils");
    boutons.append(
      carteBouton("📋 Copier mes modifications", () => { d.texte.value = P().exporter(); copierTexte(d.texte.value); const n = P().modifications(); dire(n + " modification" + (n > 1 ? "s" : "") + " copiée" + (n > 1 ? "s" : "") + ", tous mondes confondus."); }),
      carteBouton("💾 Enregistrer dans un fichier", () => {
        if (!P().modifications()) { dire("Aucune modification à enregistrer."); return; }
        const j = new Date(), n2 = n => String(n).padStart(2, "0");
        dire("Choisis où enregistrer le fichier…");
        envoyer("passages-enregistrer:" + j.getFullYear() + "-" + n2(j.getMonth() + 1) + "-" + n2(j.getDate()) + "|" + P().exporter());
      }),
      carteBouton("Importer le texte collé", () => {
        const r = P().importer(d.texte.value);
        if (r.ok && r.change) change();
        dire(!r.ok ? "Texte non reconnu : il doit commencer par COMPAGNON-PASSAGES:1." : (r.change ? "Passages ajoutés aux tiens (annulable)." : "Rien de nouveau dans ce texte.") + (r.ignorees ? " " + r.ignorees + " entrée(s) illisible(s) ignorée(s)." : ""), !r.ok);
      }));
    d.transmettre.append(d.texte, boutons);
    d.equipe = el("div", "cm-ed-equipe"); d.equipe.hidden = true;
    d.btnEquipe = carteBouton("👥 Équipe", () => { d.equipe.hidden = !d.equipe.hidden; edPanneau(); }, "bouton-petit", "Les autres éditeurs et leurs passages");
    const l1 = el("div", "cm-ed-ligne"), l2 = el("div", "cm-ed-ligne");
    l1.append(d.outils, d.annuler, d.retablir, d.btnEquipe, carteBouton("Transmettre…", () => { d.transmettre.hidden = !d.transmettre.hidden; }, "bouton-petit", "Copier mes passages ou en importer"), carteBouton("Terminer", () => carteEditer(false), "bouton-petit cm-ed-fin"));
    l2.append(d.compte, d.etat);
    d.barre.append(l1, l2, d.equipe, d.transmettre);
    d.bouton = carteBouton("🚧 Modifier les passages", () => carteEditer(!E.actif), "bouton-petit cm-ed-bouton", "Indiquer les passages bloqués entre deux cartes : les circuits de récolte les évitent");
    document.addEventListener("keydown", ev => {
      if (!E.actif || !carteVisible() || !(ev.ctrlKey || ev.metaKey) || /^(INPUT|TEXTAREA|SELECT)$/.test((ev.target || {}).tagName || "")) return;
      const k = ev.key.toLowerCase(), refaire = k === "y" || (k === "z" && ev.shiftKey);
      if (k !== "z" && k !== "y") return;
      ev.preventDefault();
      if (refaire ? P().retablir() : P().annuler()) change();
    });
    majBarre();
    return d;
  };
  function majBarre() {
    const d = E.dom; if (!d) return;
    d.barre.hidden = !E.actif;
    d.bouton.hidden = !edAcces() && !E.actif;
    const n0 = edActif() ? edPropositions().reduce((n, x) => n + Passages.compte(x.p), 0) : 0;
    d.btnEquipe.hidden = !edActif(); d.btnEquipe.textContent = "👥 Équipe" + (n0 ? " (" + n0 + ")" : "");
    if (E.outil === "refuser" && !edAdmin()) E.outil = "mur";
    d.outils.querySelector("[data-outil=refuser]").hidden = !edAdmin();
    d.bouton.classList.toggle("actif", E.actif); d.bouton.setAttribute("aria-pressed", String(E.actif));
    d.outils.querySelectorAll("button").forEach(b => { b.classList.toggle("actif", b.dataset.outil === E.outil); b.setAttribute("aria-pressed", String(b.dataset.outil === E.outil)); });
    d.annuler.disabled = !P().peutAnnuler(); d.retablir.disabled = !P().peutRetablir();
    const c = P().compter(...ici()), s = n => (n > 1 ? "s" : ""), n = P().modifications();
    d.compte.textContent = c.murs + " passage" + s(c.murs) + " bloqué" + s(c.murs) + " · " + c.sens + " sens unique" + (c.sens > 1 ? "s" : "") + " · " + c.cartes + " carte" + s(c.cartes) + " infranchissable" + s(c.cartes);
    d.compte.title = (carteSous() ? "Étage souterrain" : "Surface") + " du monde affiché. " + n + " modification" + s(n) + " de ta part, tous mondes confondus.";
  }
  window.carteMajEdition = majBarre;
  window.cartePassagesEnregistres = m => dire(m.annule ? "Enregistrement annulé." : m.texte, !m.annule && !m.ok);

  /* murs : trait rouge épais ; sens unique : trait orange et flèche du sens encore permis ; carte infranchissable : hachures ;
     en mode édition, passage livré puis débloqué : pointillés verts ; proposé par un autre éditeur : violet */
  let dessin = { cle: "" };
  window.carteDessinerPassages = function (g, X, Y, s, sh, w, h) {
    if (!E.actif && (carteVue.calques.passages === false || s < 9)) return;       // plus de mille murs : illisibles de loin
    const cle = ici().join("|") + "|" + P().version();
    if (dessin.cle !== cle) {
      const lire = t => ({ t, sens: t.includes(">"), p: t.split(/[|>]/).map(k => k.split(",").map(Number)) });
      dessin = { cle, murs: P().entrees(...ici()).map(lire), ouverts: P().ouverts(...ici()).map(lire) };
    }
    const vu = p => X(p[0] + 2) >= 0 && X(p[0] - 1) <= w && Y(p[1] + 2) >= 0 && Y(p[1] - 1) <= h;
    const bord = ([a, b]) => { const x = Math.max(a[0], b[0]), y = Math.max(a[1], b[1]); return a[0] !== b[0] ? [X(x), Y(a[1]), X(x), Y(a[1] + 1)] : [X(a[0]), Y(y), X(a[0] + 1), Y(y)]; };
    const trait = (l, couleur, ep, halo) => {
      if (halo) { g.lineWidth = ep + 3; g.strokeStyle = "rgba(255,255,255,.9)"; g.beginPath(); g.moveTo(l[0], l[1]); g.lineTo(l[2], l[3]); g.stroke(); }
      g.lineWidth = ep; g.strokeStyle = couleur; g.beginPath(); g.moveTo(l[0], l[1]); g.lineTo(l[2], l[3]); g.stroke();
    };
    const ep = Math.max(2, Math.min(7, s * .16)), carte = ([p], couleur, fond) => {
      const x = X(p[0]), y = Y(p[1]);
      g.save(); g.beginPath(); g.rect(x, y, s, sh); g.clip();
      g.fillStyle = fond; g.fillRect(x, y, s, sh);
      g.lineWidth = Math.max(1.5, s * .07); g.strokeStyle = couleur; g.beginPath();
      const pas = Math.max(5, s * .28);
      for (let i = -sh; i < s; i += pas) { g.moveTo(x + i, y + sh); g.lineTo(x + i + sh, y); }
      g.stroke(); g.lineWidth = 3; g.strokeRect(x + 1, y + 1, s - 2, sh - 2); g.restore();
    };
    g.save(); g.lineCap = "round"; g.setLineDash([]);
    const L = dessin.murs.filter(m => vu(m.p[0]));
    L.filter(m => m.p.length === 1).forEach(m => carte(m.p, "#c1121f", "rgba(190,20,30,.35)"));
    const murs = L.filter(m => m.p.length === 2);
    murs.forEach(m => trait(bord(m.p), m.sens ? "#e8750a" : "#c1121f", ep, true));
    murs.filter(m => !m.sens).forEach(m => trait(bord(m.p), "#c1121f", ep, false));          // les halos ne coupent pas les murs voisins
    if (s >= 9) murs.filter(m => m.sens).forEach(({ p: [a, b] }) => {
      const l = bord([a, b]), cx = (l[0] + l[2]) / 2, cy = (l[1] + l[3]) / 2, dx = a[0] - b[0], dy = a[1] - b[1], r = Math.max(4, Math.min(9, sh * .3));
      g.beginPath(); g.moveTo(cx + dx * r * 1.3, cy + dy * r * 1.3); g.lineTo(cx - dx * r * .7 + dy * r, cy - dy * r * .7 + dx * r); g.lineTo(cx - dx * r * .7 - dy * r, cy - dy * r * .7 - dx * r); g.closePath();
      g.fillStyle = "#e8750a"; g.fill(); g.lineWidth = 1.5; g.strokeStyle = "#fff"; g.stroke();
    });
    if (E.actif) {
      // propositions des autres éditeurs : violet (pointillés = débloquer un passage livré)
      const cp = cle + "|" + EDV.serie;
      if (dessin.cp !== cp) { dessin.cp = cp; dessin.props = edIci().map(x => ({ ouvre: x.ouvre, p: x.t.split(/[|>]/).map(k => k.split(",").map(Number)) })); }
      dessin.props.filter(m => vu(m.p[0])).forEach(m => {
        g.setLineDash(m.ouvre ? [4, 5] : []);
        if (m.p.length === 2) trait(bord(m.p), "#7048e8", ep, true);
        else carte(m.p, "#7048e8", "rgba(150,120,255,.45)");
      });
      g.setLineDash([4, 5]);
      dessin.ouverts.filter(m => vu(m.p[0])).forEach(m => { if (m.p.length === 2) trait(bord(m.p), "#2b8a3e", ep, false); else { g.lineWidth = 3; g.strokeStyle = "#2b8a3e"; g.strokeRect(X(m.p[0][0]) + 2, Y(m.p[0][1]) + 2, s - 4, sh - 4); } });
      g.setLineDash([]);
      if (E.cible) {
        const c = E.cible, a = c.a.split(",").map(Number);
        g.globalAlpha = .85;
        if (c.b) trait(bord([a, c.b.split(",").map(Number)]), "#1971c2", ep + 2, true);
        else { g.lineWidth = 3; g.strokeStyle = "#1971c2"; g.strokeRect(X(a[0]) + 1.5, Y(a[1]) + 1.5, s - 3, sh - 3); }
      }
    }
    g.restore();
  };
}
