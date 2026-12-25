/* Fenêtre détachée « Solution de quête » : affiche la solution complète d'une quête, permet de passer à la quête suivante
   du succès et de la valider. Les données arrivent de la fenêtre principale (via Rust) ; rien n'est lu dans le jeu. */
(function () {
  "use strict";
  const pont = window.pontCompagnon || (window.chrome && window.chrome.webview);
  const envoyer = t => { if (pont) pont.postMessage(t); };
  appliquerThemePage(new URLSearchParams(location.search).get("theme") || "ardoise");

  let donnees = null;        // { succes, quetes: [...], index, faits: { id: true } }

  function vignetteObjet(o) {
    const v = el("span", "vignette-objet");
    v.title = o.nom || "";
    if (o.img) {
      const img = document.createElement("img");
      img.alt = o.nom || ""; img.loading = "lazy";
      chargerSources(img, o.src || o.img, () => { img.replaceWith(el("span", "secours", "🎁")); });
      v.appendChild(img);
    } else v.appendChild(el("span", "secours", "🎁"));
    if (o.qte && o.qte > 1) v.appendChild(el("span", "qte", String(o.qte)));
    return v;
  }
  const urlCarte = id => id ? "https://api.dofusdb.fr/img/maps/0.5/" + id + ".jpg" : "";

  // contenu d'une quête : point de départ, objets à apporter, étapes avec images des cartes
  function corpsQuete(q) {
    const corps = el("div", "solution-corps");
    const etapes = q.etapes || [];
    if (!etapes.length) { corps.appendChild(el("p", "note", "Aucune solution détaillée n'est disponible pour cette quête.")); return corps; }
    // le PNJ qui donne la quête (DofusDB « startPosition ») ; à défaut, la carte du premier objectif
    let depart = q.depart || null;
    if (!depart) for (const e of etapes) { depart = (e.objectifs || []).find(o => o.x !== null && o.x !== undefined); if (depart) break; }
    if (depart) {
      const ligne = el("div", "point-depart");
      ligne.append(el("strong", "", "Point de départ : "), depart.pnj ? depart.pnj + (depart.carte ? ", " : " ") : "", depart.carte ? depart.carte + " " : "", boutonCoord(depart.x, depart.y));
      corps.appendChild(ligne);
    }
    if (q.besoin && q.besoin.length) {
      const bloc = el("div", "solution-besoin");
      bloc.appendChild(el("h4", "", "Vous aurez besoin de"));
      const ligne = el("div", "vignettes");
      q.besoin.forEach(o => ligne.appendChild(vignetteObjet(o)));
      bloc.appendChild(ligne);
      corps.appendChild(bloc);
    }
    etapes.forEach((e, i) => {
      const etape = el("div", "solution-etape");
      const titre = el("div", "etape-titre");
      titre.appendChild(el("strong", "", "Étape " + (i + 1) + (e.nom ? " - " + e.nom : "")));
      const r = e.recompenses;
      if (r && r.objets && r.objets.length) {
        const rec = el("span", "vignettes recompenses");
        r.objets.forEach(o => rec.appendChild(vignetteObjet(o)));
        titre.appendChild(rec);
      }
      etape.appendChild(titre);
      if (e.description) etape.appendChild(el("p", "note", e.description));
      const ul = document.createElement("ul");
      (e.objectifs || []).forEach(o => {
        const li = document.createElement("li");
        const ligne = el("div", "objectif-ligne");
        texteGras(ligne, o.texte);
        const aPosition = o.x !== null && o.x !== undefined;
        if (aPosition) ligne.append(" ", boutonCoord(o.x, o.y));
        li.appendChild(ligne);
        if (o.carteId) {
          const carte = el("div", "carte-objectif");
          const img = document.createElement("img");
          img.alt = o.carte || "Carte"; img.loading = "lazy";
          img.addEventListener("error", () => { carte.replaceChildren(el("p", "note", "Image de la carte indisponible.")); });
          img.src = urlCarte(o.carteId);
          carte.appendChild(img);
          if (aPosition) { const pastille = boutonCoord(o.x, o.y); pastille.classList.add("sur-image"); carte.appendChild(pastille); }
          if (o.carte) carte.appendChild(el("span", "nom-carte", o.carte));
          li.appendChild(carte);
        }
        ul.appendChild(li);
      });
      etape.appendChild(ul);
      corps.appendChild(etape);
    });
    return corps;
  }

  function afficher() {
    if (!donnees || !donnees.quetes.length) return;
    const q = donnees.quetes[donnees.index];
    const fait = !!donnees.faits[q.id];
    document.getElementById("sol-succes").textContent = donnees.succes || "";
    document.getElementById("sol-nom").textContent = q.nom;
    const infos = ["Quête " + (donnees.index + 1) + " sur " + donnees.quetes.length];
    if (q.niveau) infos.push("Niveau " + q.niveau);
    infos.push(fait ? "Validée ✓" : "À faire");
    document.getElementById("sol-infos").textContent = infos.join(" · ");
    document.title = "Solution – " + q.nom;
    envoyer("solution-titre:" + q.nom);   // Rust l'ajoute au titre de la fenêtre
    const liens = document.getElementById("sol-liens");
    liens.replaceChildren(liensQuete(q.id, q.guide, envoyer, true));
    if (q.outil) {                                                           // outil propre à la quête : aide au combat, suivi…
      const b = document.createElement("button"); b.type = "button"; b.className = "sol-outil"; b.textContent = q.outil;
      b.addEventListener("click", () => envoyer("outil-action:" + JSON.stringify({ outil: "quete", id: q.id }))); liens.append(b);
    }
    const corps = document.getElementById("sol-corps");
    corps.replaceChildren(corpsQuete(q));
    corps.scrollTop = 0;
    document.getElementById("sol-prec").disabled = donnees.index <= 0;
    document.getElementById("sol-suiv").disabled = donnees.index >= donnees.quetes.length - 1;
    const bv = document.getElementById("sol-valider");
    bv.textContent = fait ? "Quête validée ✓ (annuler)" : "Valider la quête";
    bv.classList.toggle("fait", fait);
  }

  document.getElementById("sol-prec").addEventListener("click", () => { if (donnees && donnees.index > 0) { donnees.index--; afficher(); } });
  document.getElementById("sol-suiv").addEventListener("click", () => { if (donnees && donnees.index < donnees.quetes.length - 1) { donnees.index++; afficher(); } });
  document.getElementById("sol-valider").addEventListener("click", () => {
    if (!donnees) return;
    const q = donnees.quetes[donnees.index];
    const fait = !donnees.faits[q.id];
    // cocher une quête coche aussi celles qui la précèdent (comme dans la fenêtre principale)
    if (fait) donnees.quetes.slice(0, donnees.index + 1).forEach(x => { donnees.faits[x.id] = true; }); else delete donnees.faits[q.id];
    afficher();
    envoyer("solution-valider:" + q.id + ":" + (fait ? "1" : "0"));
  });

  if (pont) pont.addEventListener("message", e => {
    let msg; try { msg = JSON.parse(e.data); } catch (_) { return; }
    if (msg.type === "faits" && donnees) { donnees.faits = msg.faits || {}; afficher(); return; }
    if (msg.type === "theme") { appliquerThemePage(msg.id); return; }
    if (Array.isArray(msg.quetes)) {                       // nouvelle quête à afficher
      if (msg.theme) appliquerThemePage(msg.theme);
      donnees = { succes: msg.succes || "", quetes: msg.quetes, index: Math.min(Math.max(0, msg.index | 0), msg.quetes.length - 1), faits: msg.faits || {} };
      afficher();
    }
  });
  envoyer("solution-pret");
})();
