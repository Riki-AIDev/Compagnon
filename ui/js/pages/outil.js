/* Fenêtre détachée « Outils » : chasse aux Dopeuls (trajet entre les temples) et guide de l'Éternelle moisson.
   Les données de quêtes viennent de donnees-outils.js ; l'état (cases cochées, noms) arrive de la fenêtre principale
   via AutoHotkey, et chaque action lui est renvoyée. Rien n'est lu dans le jeu. */
(function () {
  "use strict";
  const pont = window.pontCompagnon || (window.chrome && window.chrome.webview);
  const envoyer = t => { if (pont) pont.postMessage(t); };
  appliquerThemePage(new URLSearchParams(location.search).get("theme") || "ardoise");
  const D = window.OUTILS_DONNEES;
  window.addEventListener("error", ev => { const c = document.getElementById("ou-corps"); if (c) c.textContent = "Erreur dans la fenêtre : " + ev.message; });
  if (!D) { document.getElementById("ou-corps").textContent = "Fichier donnees-outils.js introuvable : décompresse bien tout le dossier ui."; return; }
  const agir = a => envoyer("outil-action:" + JSON.stringify(a));

  const OUTIL = new URLSearchParams(location.search).get("outil") === "moisson" ? "moisson" : "dopeuls";   // une fenêtre par outil
  document.body.dataset.outil = OUTIL;
  let S = { onglet: OUTIL, sens: false, imgv: 0, persos: [], perso: "", noms: { m: {}, p: {}, o: {} }, moisson: {}, dop: {}, manuel: {}, statut: "" };
  const ouvert = {};            // étapes de l'Éternelle moisson dépliées ou repliées à la main : { id: true/false }
  let saute = [];               // temples passés avec « Passer » (pour cette séance seulement)
  let filtre = "";
  let recu = false;             // données de Compagnon reçues ?

  const PERSO_UNIQUE = OUTIL === "dopeuls";   // chasse aux Dopeuls : une seule liste, sans choix du personnage
  if (PERSO_UNIQUE) { const c = document.querySelector(".ou-perso"); if (c) c.hidden = true; }
  const faitsM = () => S.moisson[S.perso] || (S.moisson[S.perso] = {});
  const faitsD = () => S.dop[S.perso] || (S.dop[S.perso] = {});
  const nomMonstre = id => (S.noms.m[id] && S.noms.m[id].nom) || ("Monstre n°" + id);
  // images de monstres : uniquement la copie locale (dossier assets\monstres), téléchargée une fois par Compagnon
  function empreinte(u) {
    let h = 2166136261;
    for (let i = 0; i < u.length; i++) { h ^= u.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; }
    return h.toString(16).padStart(8, "0");
  }
  const srcLocale = m => (m && m.img) ? RACINE_ASSETS + "monstres/" + empreinte(m.img) + ".png?v=" + (S.imgv || 0) : "";

  function vignette(m) {
    const v = el("span", "ou-vignette");
    if (m && m.img) {
      const img = document.createElement("img");
      img.alt = ""; img.loading = "lazy";
      img.addEventListener("error", () => { img.remove(); });
      img.src = srcLocale(m);
      v.appendChild(img);
    }
    return v;
  }
  function caseAvecTexte(coche, onChange) {
    const c = document.createElement("input");
    c.type = "checkbox"; c.checked = !!coche;
    c.addEventListener("change", () => onChange(c.checked));
    return c;
  }

  /* ───────────── Chasse aux Dopeuls ───────────── */
  const dist = (a, b) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
  function trajet() {
    const tous = D.dopeuls.temples.map(t => {
      const m = S.manuel[t.id];
      return (t.x === null || t.x === undefined) && m ? Object.assign({}, t, { x: m.x, y: m.y, manuel: true }) : t;
    });
    const zaap = tous.filter(t => t.zaap);                                                // atteints par téléportation : faits en premier
    let route = tous.filter(t => !t.zaap && t.x !== null && t.x !== undefined && !t.manuel);   // tour à pied, ordre calculé d'avance (parcours le plus court)
    if (S.sens) route.reverse();
    // un temple dont la position a été saisie à la main est inséré là où il rallonge le moins le trajet
    tous.filter(t => t.manuel && !t.zaap).forEach(t => {
      let meilleur = 0, cout = Infinity;
      for (let i = 0; i <= route.length; i++) {
        const c = i === 0 ? dist(t, route[0]) : i === route.length ? dist(route[i - 1], t) : dist(route[i - 1], t) + dist(t, route[i]) - dist(route[i - 1], route[i]);
        if (c < cout) { cout = c; meilleur = i; }
      }
      route.splice(meilleur, 0, t);
    });
    return { route: zaap.concat(route), sans: tous.filter(t => (t.x === null || t.x === undefined) && !t.manuel) };
  }
  const nomTemple = t => t.nom || ("Temple du Dopeul n°" + t.monstre);

  function rendreDopeuls(corps) {
    const f = faitsD();
    const { route } = trajet();
    const total = route.length, faits = route.filter(t => f[t.id]).length;
    const reste = route.filter(t => !f[t.id]);
    let suivant = reste.find(t => !saute.includes(t.id));
    if (!suivant && reste.length) { saute = []; suivant = reste[0]; }

    const carte = el("section", "ou-carte ou-carte-dopeul");
    if (!suivant) {
      carte.appendChild(el("h2", "", "Tous les Dopeuls sont faits aujourd'hui ✓"));
      carte.appendChild(el("p", "note", "La suite se remet à zéro à l'heure de réinitialisation quotidienne réglée dans Compagnon."));
    } else {
      // icône du Dopeul à affronter, dans le coin en haut à droite
      const dop = S.noms.m[suivant.monstre];
      const icone = el("span", "ou-icone-dopeul");
      icone.title = (dop && dop.nom) || "Dopeul à affronter";
      if (dop && dop.img) {
        const img = document.createElement("img");
        img.alt = ""; img.addEventListener("error", () => { img.remove(); });
        img.src = srcLocale(dop);
        icone.appendChild(img);
      }
      carte.appendChild(icone);
      carte.appendChild(el("small", "ou-sur", "Temple suivant · " + (faits + 1) + " sur " + total));
      const t = el("h2", "ou-grand");
      t.appendChild(el("span", "ou-temple", nomTemple(suivant)));
      t.appendChild(boutonCoord(suivant.x, suivant.y));
      carte.appendChild(t);
      const rangee = el("div", "ou-actions");
      const ok = el("button", "sol-bouton sol-valider", "✓ Fait, temple suivant"); ok.type = "button";
      ok.addEventListener("click", () => {
        f[suivant.id] = true;
        agir({ t: "d", perso: S.perso, id: suivant.id, fait: true });
        // le /travel du temple suivant est copié automatiquement : il ne reste qu'à le coller dans le jeu
        const prochain = reste.find(x => x.id !== suivant.id);
        if (prochain) copierTexte("/travel " + prochain.x + "," + prochain.y);
        rendre();
      });
      rangee.appendChild(ok);
      carte.appendChild(rangee);
    }
    corps.appendChild(carte);

    // outils discrets : revenir d'un temple en arrière, changer le sens du tour, tout recommencer
    const bas = el("div", "ou-ligne-titre ou-bas");
    const deniers = route.filter(t => f[t.id]);
    const annuler = el("button", "ou-petit", "‹ Temple précédent"); annuler.type = "button"; annuler.title = "Décoche le dernier temple fait";
    annuler.disabled = !deniers.length;
    annuler.addEventListener("click", () => { const d = deniers[deniers.length - 1]; delete f[d.id]; saute = []; agir({ t: "d", perso: S.perso, id: d.id, fait: false }); rendre(); });
    bas.append(annuler);
    corps.appendChild(bas);
  }

  /* ───────────── Éternelle moisson ───────────── */
  function rendreMoisson(corps) {
    const M = D.moisson, f = faitsM();
    const nomPnj = (S.noms.p[M.pnj]) || "le PNJ de la quête";
    const nomPnjFin = (S.noms.p[M.pnjFin]) || "le PNJ final";
    const nomObjet = (S.noms.o[M.objetFin] && S.noms.o[M.objetFin].nom) || ("objet n°" + M.objetFin);
    const totalAmes = M.etapes.reduce((t, e) => t + e.mon.length, 0);
    const faitesAmes = M.etapes.reduce((t, e) => t + e.mon.filter(id => f[id]).length, 0);
    const etapeCourante = M.etapes.findIndex(e => e.mon.some(id => !f[id]));

    const carte = el("section", "ou-carte");
    carte.appendChild(el("small", "ou-sur", "L'éternelle moisson · quête 439"));
    const barre = el("div", "ou-barre"); const rem = el("div", "ou-barre-rem"); rem.style.width = (100 * faitesAmes / totalAmes) + "%"; barre.appendChild(rem);
    carte.appendChild(barre);
    carte.appendChild(el("h2", "", faitesAmes + " âmes sur " + totalAmes + " rapportées"));
    const p = el("p", "note");
    p.append("Capture chaque monstre de la liste (sort Capture d'âmes), puis rapporte les âmes à " + nomPnj + " en ");
    p.appendChild(boutonCoord(M.x, M.y));
    p.append(". Les étapes se suivent dans l'ordre de la quête ; le niveau indiqué est le niveau conseillé de l'étape.");
    carte.appendChild(p);
    const rech = document.createElement("input");
    rech.type = "search"; rech.className = "ou-recherche"; rech.placeholder = "Chercher un monstre…"; rech.value = filtre;
    rech.addEventListener("input", () => { filtre = rech.value; const pos = rech.selectionStart; rendre(); const r = document.querySelector(".ou-recherche"); if (r) { r.focus(); try { r.setSelectionRange(pos, pos); } catch (_) { /* rien */ } } });
    carte.appendChild(rech);
    corps.appendChild(carte);

    const q = norm(filtre).trim();
    M.etapes.forEach((e, i) => {
      const liste = q ? e.mon.filter(id => norm(nomMonstre(id)).includes(q)) : e.mon;
      if (q && !liste.length) return;
      const faites = e.mon.filter(id => f[id]).length, complete = faites === e.mon.length;
      const d = document.createElement("details");
      d.className = "ou-etape" + (complete ? " fait" : "") + (i === etapeCourante ? " courante" : "");
      d.open = q ? true : (ouvert[e.id] !== undefined ? ouvert[e.id] : i === etapeCourante);
      d.addEventListener("toggle", () => { ouvert[e.id] = d.open; });
      const s = document.createElement("summary");
      s.appendChild(el("span", "ou-etape-nom", "Étape " + (i + 1) + (e.niveau ? " · niveau " + e.niveau : "")));
      s.appendChild(el("span", "ou-etape-etat", (complete ? "✓ " : "") + faites + " / " + e.mon.length + (i === etapeCourante ? " · en cours" : "")));
      d.appendChild(s);
      const tout = el("button", "ou-petit", complete ? "Tout décocher" : "Tout cocher"); tout.type = "button";
      tout.addEventListener("click", ev => { ev.preventDefault(); e.mon.forEach(id => { if (complete) delete f[id]; else f[id] = true; }); agir({ t: "m-etape", perso: S.perso, etape: e.id, fait: !complete }); rendre(); });
      d.appendChild(tout);
      const ul = el("ul", "ou-monstres");
      liste.forEach(id => {
        const li = el("li", "ou-ligne" + (f[id] ? " fait" : ""));
        const lab = el("label", "ou-case");
        lab.appendChild(caseAvecTexte(f[id], v => { if (v) f[id] = true; else delete f[id]; agir({ t: "m", perso: S.perso, k: id, fait: v }); rendre(); }));
        lab.appendChild(vignette(S.noms.m[id]));
        lab.appendChild(el("span", "ou-nom", nomMonstre(id)));
        li.appendChild(lab);
        ul.appendChild(li);
      });
      d.appendChild(ul);
      corps.appendChild(d);
    });

    // dernière étape : retour au PNJ avec l'objet demandé
    if (!q) {
      const d = document.createElement("details");
      const finie = !!(f.fin1 && f.fin2);
      d.className = "ou-etape" + (finie ? " fait" : "") + (etapeCourante === -1 && !finie ? " courante" : "");
      d.open = ouvert.fin !== undefined ? ouvert.fin : (etapeCourante === -1 && !finie);
      d.addEventListener("toggle", () => { ouvert.fin = d.open; });
      const s = document.createElement("summary");
      s.appendChild(el("span", "ou-etape-nom", "Dernière étape · L'ultime épreuve"));
      s.appendChild(el("span", "ou-etape-etat", (finie ? "✓ " : "") + ((f.fin1 ? 1 : 0) + (f.fin2 ? 1 : 0)) + " / 2"));
      d.appendChild(s);
      const ul = el("ul", "ou-monstres");
      [["fin1", "Aller voir " + nomPnjFin], ["fin2", "Ramener à " + nomPnjFin + " : " + nomObjet + " ×1"]].forEach(([cle, texte]) => {
        const li = el("li", "ou-ligne" + (f[cle] ? " fait" : ""));
        const lab = el("label", "ou-case");
        lab.appendChild(caseAvecTexte(f[cle], v => { if (v) f[cle] = true; else delete f[cle]; agir({ t: "m", perso: S.perso, k: cle, fait: v }); rendre(); }));
        lab.appendChild(el("span", "ou-nom", texte));
        li.appendChild(lab);
        ul.appendChild(li);
      });
      d.appendChild(ul);
      d.appendChild(el("p", "note", "Le PNJ et l'objet à rapporter viennent de la quête DofusDB ; le lieu exact n'y est pas indiqué."));
      corps.appendChild(d);
    }
  }

  /* ───────────── Affichage général ───────────── */
  function rendre() {
    const corps = document.getElementById("ou-corps");
    const haut = corps.scrollTop;
    document.getElementById("ou-titre").textContent = S.onglet === "moisson" ? "Éternelle moisson" : "Chasse aux Dopeuls";
    document.title = "Compagnon – " + document.getElementById("ou-titre").textContent;
    const sel = document.getElementById("ou-perso");
    if (sel.dataset.sig !== JSON.stringify([S.persos, S.perso])) {
      sel.replaceChildren(...S.persos.map(p => new Option(p.nom, p.id)));
      sel.value = S.perso; sel.dataset.sig = JSON.stringify([S.persos, S.perso]);
    }
    sel.disabled = !S.persos.length;
    if (PERSO_UNIQUE) S.perso = "tous";
    document.getElementById("ou-statut").textContent = S.statut || "";
    const nouveau = document.createDocumentFragment();
    const conteneur = document.createElement("div");
    if (!S.persos.length && !PERSO_UNIQUE) conteneur.appendChild(el("p", "note", "Ajoute d'abord tes personnages dans Compagnon (Paramètres, Mon groupe) pour suivre leur avancement."));
    else if (S.onglet === "moisson") rendreMoisson(conteneur); else rendreDopeuls(conteneur);
    nouveau.appendChild(conteneur);
    corps.replaceChildren(nouveau);
    corps.scrollTop = haut;
  }

  document.getElementById("ou-perso").addEventListener("change", ev => { S.perso = ev.target.value; saute = []; agir({ t: "perso", perso: S.perso }); rendre(); });

  if (pont) pont.addEventListener("message", e => {
    let msg; try { msg = JSON.parse(e.data); } catch (_) { return; }
    if (msg.type !== "outil-etat") return;
    if (!recu) { recu = true; agir({ t: "pret", onglet: OUTIL }); }      // la fenêtre est prête : Compagnon peut alors télécharger les noms
    if (msg.theme) appliquerThemePage(msg.theme);
    ["persos", "perso", "noms", "moisson", "dop", "manuel", "statut", "sens", "imgv"].forEach(k => { if (msg[k] !== undefined) S[k] = msg[k]; });
    if (PERSO_UNIQUE) S.perso = "tous";
    rendre();
  });
  rendre();
  if (!pont) document.getElementById("ou-statut").textContent = "Cette page doit être ouverte depuis Compagnon (liaison AutoHotkey absente).";
  else {
    document.getElementById("ou-statut").textContent = "En attente des données de Compagnon…";
    // sans réponse au bout de 2 s, on redemande une fois, puis on l'écrit clairement dans la fenêtre
    setTimeout(() => { if (!recu) envoyer("outil-pret"); }, 2000);
    setTimeout(() => { if (!recu) document.getElementById("ou-statut").textContent = "Aucune donnée reçue de Compagnon : ferme cette fenêtre et clique de nouveau sur le bouton dans Compagnon."; }, 5000);
  }
  envoyer("outil-pret");
})();
