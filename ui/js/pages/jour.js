/* Fenêtre « Ma journée » (toolbox) : les objectifs du jour de chaque personnage. Chaque clic est renvoyé à la fenêtre principale,
   qui enregistre et renvoie l'état (message « jour »). Rien n'est lu dans le jeu. */
(function () {
  "use strict";
  const pont = window.pontCompagnon || (window.chrome && window.chrome.webview);
  const envoyer = t => { if (pont) pont.postMessage(t); };
  appliquerThemePage(new URLSearchParams(location.search).get("theme") || "ardoise");
  const corps = document.getElementById("jr-corps"), statut = document.getElementById("jr-statut"), restants = document.getElementById("jr-restants");
  let S = null;
  restants.checked = localStorage.getItem("compagnon-jour-restants") === "1";
  restants.addEventListener("change", () => { localStorage.setItem("compagnon-jour-restants", restants.checked ? "1" : "0"); rendre(); });
  const agir = a => envoyer("outil-action:" + JSON.stringify(Object.assign({ outil: "jour" }, a)));
  function caseBouton(g, l) {
    const b = el("button", "obj-case" + (l.fait ? " fait" : "") + (l.cible > 1 ? " compteur" : "") + (l.reste ? " recharge" : ""));
    b.type = "button";
    b.textContent = l.reste ? "⏳ " + l.reste : l.cible > 1 ? l.v + "/" + l.cible : l.fait ? "✓" : "";
    b.title = l.cible > 1 ? "Clic : +1 · clic droit : −1" : l.fait ? "Fait" : "À faire";
    b.addEventListener("click", () => agir({ id: l.id, slot: g.id }));
    b.addEventListener("contextmenu", ev => { if (l.cible > 1) { ev.preventDefault(); agir({ id: l.id, slot: g.id, moins: true }); } });
    return b;
  }
  function rendre() {
    if (!S) return;
    const groupes = S.groupes || [];
    statut.textContent = groupes.length ? "" : "Rien de prévu aujourd'hui.";
    corps.replaceChildren(...groupes.map(g => {
      const faits = g.lignes.filter(l => l.fait).length;
      const bloc = el("div", "obj-jour-groupe" + (faits === g.lignes.length ? " fini" : "")), tete = el("div", "obj-jour-tete");
      tete.append(el("strong", "", g.nom), el("span", "note", faits + "/" + g.lignes.length));
      bloc.appendChild(tete);
      g.lignes.filter(l => !restants.checked || !l.fait).forEach(l => {
        const ligne = el("div", "obj-jour-ligne" + (l.fait ? " fait" : ""));
        ligne.append(caseBouton(g, l), el("span", "obj-jour-texte", l.texte));
        if (l.coord) { const [x, y] = l.coord.split(",").map(Number); ligne.appendChild(boutonCoord(x, y)); }
        bloc.appendChild(ligne);
      });
      if (restants.checked && faits === g.lignes.length) bloc.appendChild(el("p", "note", "Tout est fait ✓"));
      return bloc;
    }));
  }
  if (pont) pont.addEventListener("message", e => {
    let msg; try { msg = JSON.parse(e.data); } catch (_) { return; }
    if (msg.type !== "jour") return;
    if (msg.theme) appliquerThemePage(msg.theme);
    S = msg; rendre();
  });
  if (!pont) statut.textContent = "Cette page doit être ouverte depuis Compagnon.";
  else {
    statut.textContent = "En attente des données de Compagnon…";
    setTimeout(() => { if (!S) envoyer("outil-pret"); }, 2000);
  }
  envoyer("outil-pret");
})();
