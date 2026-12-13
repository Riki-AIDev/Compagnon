/* Chasse au trésor : outil autonome, utilisé dans l'Encyclopédie ET dans la fenêtre détachée (chasse.html) */
(function () {
  "use strict";
  const pont = window.pontCompagnon || (window.chrome && window.chrome.webview);
  const envoyer = t => { if (pont) pont.postMessage(t); };
  const detachee = document.body.dataset.fenetre === "chasse";
  const coord = boutonCoord;
  if (detachee) appliquerThemePage(new URLSearchParams(location.search).get("theme") || "ardoise");

  let chasseDonnees = null;
  let chasseOccupee = false;
  function statutChasse(texte, occupe) {
    document.getElementById("chasse-statut").textContent = texte;
    chasseOccupee = !!occupe;
    document.getElementById("chasse-boussole").classList.toggle("occupee", chasseOccupee);
  }
  // un clic sur une direction lance la recherche depuis la position saisie
  const lancerDirection = b => {
    if (chasseOccupee) return;
    const x = parseInt(document.getElementById("chasse-x").value, 10);
    const y = parseInt(document.getElementById("chasse-y").value, 10);
    const boussole = document.getElementById("chasse-boussole");
    if (!Number.isFinite(x) || !Number.isFinite(y)) { statutChasse("Saisis d'abord la position de départ (X et Y), puis clique sur la direction.", false); return; }
    if (!pont) { statutChasse("Liaison AutoHotkey absente : la recherche passe par AutoHotkey.", false); return; }
    boussole.classList.remove("en-attente");
    boussole.querySelectorAll("[data-dir]").forEach(o => o.classList.toggle("actif", o === b));
    statutChasse("Recherche en cours…", true);
    envoyer("chasse:" + x + "," + y + "," + b.dataset.dir);
  };
  document.querySelectorAll("#chasse-boussole [data-dir]").forEach(b => {
    b.addEventListener("click", () => lancerDirection(b));
    b.addEventListener("keydown", ev => { if (ev.key === "Enter" || ev.key === " ") { ev.preventDefault(); lancerDirection(b); } });
  });
  // quand une coordonnée est choisie : elle devient la nouvelle position de départ et on attend la direction suivante
  function choisirPositionChasse(x, y) {
    document.getElementById("chasse-x").value = x;
    document.getElementById("chasse-y").value = y;
    document.getElementById("chasse-indice").value = "";
    chasseDonnees = null;
    document.getElementById("chasse-resultats").replaceChildren();
    const boussole = document.getElementById("chasse-boussole");
    boussole.classList.add("en-attente");
    boussole.querySelectorAll("[data-dir]").forEach(o => o.classList.remove("actif"));
    statutChasse("Commande /travel " + x + "," + y + " copiée ; position prise comme départ. Clique sur la direction de l'indice suivant.", false);
  }
  function recevoirChasse(msg) {
    const cartes = ((msg.page && msg.page.data) || []).map(m => ({
      x: m.posX, y: m.posY, distance: m.distance || 0,
      indices: (m.pois || []).map(p => ({ id: p.id, nom: (p.name && (p.name.fr || p.name.en)) || ("Indice " + p.id) }))
    })).sort((a, b) => a.distance - b.distance);
    chasseDonnees = { x: msg.x, y: msg.y, dir: msg.dir, cartes };
    const noms = [...new Set(cartes.flatMap(c => c.indices.map(i => i.nom)))].sort((a, b) => a.localeCompare(b, "fr"));
    const dl = document.getElementById("chasse-indices");
    dl.replaceChildren(...noms.map(n => { const o = document.createElement("option"); o.value = n; return o; }));
    statutChasse(cartes.length ? cartes.length + " carte(s) trouvée(s) depuis [" + msg.x + ", " + msg.y + "]." : "Aucune carte connue dans cette direction (données communautaires).", false);
    afficherChasse();
  }
  function afficherChasse() {
    const zone = document.getElementById("chasse-resultats");
    zone.replaceChildren();
    if (!chasseDonnees) return;
    const terme = norm(document.getElementById("chasse-indice").value.trim());
    const cartes = chasseDonnees.cartes;
    const correspond = c => terme && c.indices.some(i => norm(i.nom).includes(terme));
    const toutes = terme ? cartes.filter(correspond) : cartes;
    // avec un indice choisi, seule la carte la plus proche compte (c'est la bonne dans le jeu) ; les suivantes sont masquées
    const trouvees = terme ? toutes.slice(0, 1) : toutes;
    if (terme && !trouvees.length) { zone.appendChild(el("p", "vide", "Aucune carte avec cet indice dans cette direction. Vérifie l'indice et la direction ; les données communautaires peuvent être incomplètes.")); return; }
    const ul = el("ul", "liste-chasse");
    trouvees.forEach((c, i) => {
      const commande = "/travel " + c.x + "," + c.y;
      // toute la case est cliquable : elle copie la commande travel et devient la nouvelle position de départ
      const li = el("li", "carte-chasse cliquable" + (terme && i === 0 ? " plus-proche" : ""));
      li.tabIndex = 0; li.setAttribute("role", "button");
      li.title = "Cliquer pour copier : " + commande;
      const tete = el("div", "chasse-tete");
      const pastille = el("span", "coord", "[" + c.x + ", " + c.y + "]");
      tete.appendChild(pastille);
      tete.appendChild(el("span", "note", "à " + c.distance + " carte" + (c.distance > 1 ? "s" : "") + (terme && i === 0 ? " · la plus proche" : "")));
      li.appendChild(tete);
      const puces = el("div", "chasse-puces");
      c.indices.forEach(ind => puces.appendChild(el("span", "puce-indice" + (terme && norm(ind.nom).includes(terme) ? " cible" : ""), ind.nom)));
      li.appendChild(puces);
      const choisir = () => { copierTexte(commande); choisirPositionChasse(c.x, c.y); };
      li.addEventListener("click", choisir);
      li.addEventListener("keydown", ev => { if (ev.key === "Enter" || ev.key === " ") { ev.preventDefault(); choisir(); } });
      ul.appendChild(li);
    });
    zone.appendChild(ul);
  }
  document.getElementById("chasse-indice").addEventListener("input", afficherChasse);

  // messages d'AutoHotkey
  if (pont) pont.addEventListener("message", e => {
    let msg; try { msg = JSON.parse(e.data); } catch (_) { return; }
    if (msg.type === "chasse") recevoirChasse(msg);
    else if (msg.type === "chasse-erreur") statutChasse("Recherche impossible : " + msg.message, false);
    else if (msg.type === "theme" && detachee) appliquerThemePage(msg.id);
  });

  // détacher (fenêtre principale) / garder au premier plan (fenêtre détachée)
  const btnDetacher = document.getElementById("chasse-detacher");
  if (btnDetacher) {
    if (detachee) btnDetacher.hidden = true;
    else btnDetacher.addEventListener("click", () => {
      const theme = document.body.dataset.theme || "ardoise";
      envoyer("detacher-chasse:" + theme);
    });
  }
})();
