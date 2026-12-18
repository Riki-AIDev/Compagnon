/* Petite fenêtre de l'Assistant, par-dessus le jeu : l'étape en cours, où aller, et un bouton quand c'est fait.
   Tout vient de la fenêtre principale et chaque clic lui est renvoyé ; rien n'est lu dans le jeu. */
(function () {
  "use strict";
  const pont = window.pontCompagnon || (window.chrome && window.chrome.webview);
  const envoyer = t => { if (pont) pont.postMessage(t); };
  const $ = id => document.getElementById(id);
  appliquerThemePage(new URLSearchParams(location.search).get("theme") || "ardoise");
  let occupe = null;

  function liberer() { clearTimeout(occupe); occupe = null; $("gd-pied").classList.remove("occupe"); }
  function agir(a) {
    if (occupe) return;                                    // un double clic ne valide pas deux étapes
    $("gd-pied").classList.add("occupe");
    occupe = setTimeout(liberer, 1500);
    envoyer("guide-action:" + a);
  }
  // « uniquement en donjon » : toute petite icône dans un coin de l'image du monstre
  function coinDonjon(src) {
    const b = el("span", "icone-en-donjon gd-coin"), i = document.createElement("img");
    b.title = i.alt = "Uniquement en donjon"; chargerSources(i, src, () => b.remove());
    b.append(i);
    return b;
  }
  // dernières validations : annuler une erreur sans quitter le jeu
  function peindreHistorique(l) {
    $("gd-histo").replaceChildren(...(l.length ? l.map(x => {
      const r = el("div", "gd-ligne" + (x.annulee ? " annulee" : "")), t = el("div", ""), b = el("button", "", x.annulee ? "Rétablir" : "Annuler");
      t.append(el("strong", "", x.nom), el("small", "", x.sous)); t.title = x.detail || "";
      b.type = "button"; b.setAttribute("aria-label", b.textContent + " : " + x.nom);
      b.addEventListener("click", () => { b.disabled = true; envoyer("guide-action:histo:" + x.id); });
      r.append(t, b);
      return r;
    }) : [el("p", "gd-texte", "Rien de validé pour l'instant.")]));
  }
  function afficher(d) {
    liberer();
    if (d.theme) appliquerThemePage(d.theme);
    const corps = $("gd-corps");
    $("gd-pied").hidden = false;
    $("gd-annuler").hidden = !d.annuler;
    peindreHistorique(d.historique || []);
    $("gd-niveau").hidden = !d.niveau;
    $("gd-niveau").firstElementChild.textContent = "Contenu de niveau " + d.niveau + " presque fini. As-tu progressé ?";
    ["gd-fait", "gd-prec", "gd-suiv", "gd-autre"].forEach(i => { $(i).hidden = !!d.vide; });
    $("gd-objectif").textContent = d.vide ? "Assistant" : d.objectif;
    $("gd-objectif").title = d.vide ? "" : d.genre + " : " + d.objectif;
    $("gd-compte").textContent = d.vide ? "" : d.fait + " / " + d.total;
    if (d.vide) { $("gd-cases").hidden = $("gd-passage").hidden = true; $("gd-pied").hidden = !d.annuler; corps.replaceChildren(el("p", "gd-texte", d.vide)); ajuster(); return; }
    const texte = el("div", "gd-etape"), titre = el("strong", "", d.titre);
    if (d.sous) titre.append(" ", el("small", "", d.sous));
    texte.append(titre);
    if (d.texte) { const p = el("p", "gd-texte"); texteGras(p, d.texte); p.title = d.texte.split("**").join(""); texte.append(p); }
    if (d.conseil) texte.append(el("p", "gd-conseil", d.conseil));
    if (d.besoin) { const p = el("p", "gd-besoin", "À prévoir : " + d.besoin); p.title = d.besoin; texte.append(p); }
    if (d.lieu || d.coords) { const p = el("p", "gd-lieu", d.lieu ? d.lieu + " " : ""); if (d.coords) p.append(boutonCoord(d.coords[0], d.coords[1])); texte.append(p); }
    if (d.quete) texte.append(liensQuete(d.quete.id, d.quete.page, envoyer));      // guides de la quête, dans le navigateur
    corps.replaceChildren();
    if (d.img && d.img.length) {
      const cadre = el("span", "gd-image"), i = document.createElement("img");
      i.alt = ""; chargerSources(i, d.img, () => { cadre.remove(); ajuster(); });
      cadre.append(i);
      if (d.enDonjon) cadre.append(coinDonjon(d.enDonjon));
      corps.append(cadre);
    }
    corps.append(texte);
    const tuiles = (liste, commande) => liste.map(x => {
      const b = el("button", "gd-case" + (x.fait ? " fait" : "")), secours = () => b.replaceChildren(el("span", "", x.nom.slice(0, 2)));
      b.type = "button"; b.title = x.nom + (x.detail ? " : " + x.detail : "") + (x.fait ? " (fait)" : ""); b.setAttribute("aria-label", b.title); b.setAttribute("aria-pressed", String(!!x.fait));
      if (x.img && x.img.length) { const i = document.createElement("img"); i.alt = ""; chargerSources(i, x.img, secours); if (/\/challenges\//.test(x.img[0])) b.classList.add("defi"); b.append(i); } else secours();
      if (x.enDonjon) { b.append(coinDonjon(x.enDonjon)); b.title += " (uniquement en donjon)"; }
      b.addEventListener("click", () => { b.classList.toggle("fait"); envoyer("guide-action:" + commande + x.id); });      // la case réagit sans attendre ; plusieurs clics rapides comptent tous
      return b;
    });
    const cases = $("gd-cases"), passage = $("gd-passage");
    cases.replaceChildren(...tuiles(d.cases || [], "coche:"));
    cases.hidden = !cases.children.length;
    passage.replaceChildren(el("span", "gd-passage-titre", "Ici aussi"), ...tuiles(d.passage || [], "passage:"));
    passage.hidden = passage.children.length < 2;
    $("gd-prec").disabled = d.index <= 0;
    $("gd-suiv").disabled = d.index >= d.nombre - 1;
    ajuster();
  }
  // la fenêtre prend la hauteur de son contenu
  // elle ne rétrécit qu'en changeant d'objectif : sinon elle changerait de taille à chaque étape
  let derniere = 0, objectifMesure = "";
  function ajuster() {
    requestAnimationFrame(() => {
      const nom = $("gd-objectif").textContent;
      $("gd-corps").style.flex = "none";                  // hauteur réelle du contenu, sans l'étirement qui remplit la fenêtre
      let h = Math.ceil([...$("gd").children].reduce((n, e) => n + e.getBoundingClientRect().height, 2));
      $("gd-corps").style.flex = "";
      if (nom === objectifMesure) h = Math.max(h, derniere);
      objectifMesure = nom;
      if (h && h !== derniere) { derniere = h; envoyer("guide-hauteur:" + h); }
    });
  }

  $("gd-tete").addEventListener("mousedown", e => { if (e.button === 0 && !e.target.closest("button")) envoyer("guide-deplacer"); });
  $("gd-bascule").addEventListener("click", () => {
    const ouvert = $("gd").classList.toggle("histo");
    $("gd-histo").hidden = !ouvert;
    $("gd-bascule").textContent = ouvert ? "Retour" : "Historique";
    $("gd-bascule").setAttribute("aria-pressed", String(ouvert));
    objectifMesure = "";                                   // la hauteur repart du contenu affiché
    ajuster();
  });
  $("gd-niveau").querySelector("button").addEventListener("click", () => agir("niveau"));
  $("gd-fermer").addEventListener("click", () => envoyer("guide-fermer"));
  [["gd-fait", "fait"], ["gd-prec", "prec"], ["gd-suiv", "suiv"], ["gd-autre", "autre"], ["gd-annuler", "annuler"]].forEach(([id, a]) => $(id).addEventListener("click", () => agir(a)));
  if (pont) pont.addEventListener("message", e => {
    let m; try { m = JSON.parse(e.data); } catch (_) { return; }
    if (m && (m.vide || m.objectif)) afficher(m);
  });
  envoyer("guide-pret");
})();
