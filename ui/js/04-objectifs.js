/* ═══ Objectifs : affichage, cochage, édition ═══ */
function departObjectif(o) {
  if (!o.queteId || !referentielQuetes || !referentielQuetes.repetables) return null;
  const ref = referentielQuetes.repetables.find(r => r.id === o.queteId);
  if (!ref) return null;
  if (ref.depart) return ref.depart;
  for (const e of ((ref.quete && ref.quete.etapes) || []))
    for (const ob of e.objectifs || []) if (ob.x !== null && ob.x !== undefined) return { x: ob.x, y: ob.y };
  return null;
}
function afficherListe(type) {
  const carte = document.querySelector(`[data-liste="${type}"]`);
  const ul = carte.querySelector("ul");
  const edition = carte.classList.contains("edition");
  const liste = etat.objectifs.filter(o => o.type === type);
  ul.replaceChildren();

  if (!liste.length && !edition) {
    const li = document.createElement("li");
    li.className = "vide";
    li.textContent = "Aucun objectif. Clique sur « Modifier la liste » pour en ajouter.";
    ul.appendChild(li);
  }

  liste.forEach(o => {
    const li = document.createElement("li");
    if (edition) {
      li.className = "ligne-edition";
      const champ = document.createElement("input");
      champ.type = "text"; champ.className = "saisie"; champ.value = o.texte;
      champ.setAttribute("aria-label", "Texte de l'objectif");
      champ.addEventListener("input", () => { o.texte = champ.value; sauver(); });
      const sup = document.createElement("button");
      sup.className = "suppr"; sup.textContent = "Supprimer";
      sup.addEventListener("click", () => {
        etat.objectifs = etat.objectifs.filter(x => x.id !== o.id);
        afficherListe(type); sauver();
      });
      li.appendChild(champ);
      if (type === "quotidien" || type === "hebdo") {
        const r = o.rappel || {};
        const maj = () => {
          if (!heure.value) delete o.rappel;
          else o.rappel = { heure: heure.value, jour: jour ? Number(jour.value) : undefined };
          sauver();
        };
        let jour = null;
        if (type === "hebdo") {
          jour = document.createElement("select"); jour.className = "saisie rappel-jour";
          jour.setAttribute("aria-label", "Jour du rappel");
          [1, 2, 3, 4, 5, 6, 0].forEach(j => jour.appendChild(new Option(JOURS_SEMAINE[j], String(j))));
          jour.value = String(r.jour !== undefined ? r.jour : 1);
          jour.addEventListener("change", maj);
          li.appendChild(jour);
        }
        const heure = document.createElement("input");
        heure.type = "time"; heure.className = "saisie rappel-heure"; heure.value = r.heure || "";
        heure.title = "Heure du rappel (vide = pas de rappel)";
        heure.setAttribute("aria-label", "Heure du rappel");
        heure.addEventListener("input", maj);
        li.append(el("span", "note", "🔔"), heure);
        const trav = document.createElement("input");
        trav.type = "text"; trav.className = "saisie rappel-travel"; trav.placeholder = "/travel x,y";
        trav.value = o.travel ? "/travel " + o.travel : "";
        trav.title = "Commande travel à copier dans le jeu (par exemple : /travel -25,-36 ou simplement -25,-36)";
        trav.setAttribute("aria-label", "Commande travel de l'objectif");
        trav.addEventListener("change", () => {
          const m = trav.value.replace(/\/travel/i, "").match(/(-?\d+)\s*[,;\s]\s*(-?\d+)/);
          if (m) o.travel = m[1] + "," + m[2]; else delete o.travel;
          trav.value = o.travel ? "/travel " + o.travel : "";
          sauver(); afficherListe(type);
        });
        li.appendChild(trav);
      }
      li.appendChild(sup);
    } else {
      const etiquette = document.createElement("label");
      etiquette.className = "case" + (o.fait ? " fait" : "");
      const coche = document.createElement("input");
      coche.type = "checkbox"; coche.checked = o.fait;
      const texte = document.createElement("span");
      texte.textContent = o.texte;
      coche.addEventListener("change", () => {
        o.fait = coche.checked;
        if (o.fait && typeof journalObjectif === "function") journalObjectif(o);
        o.faitLe = o.fait ? new Date().toISOString() : "";
        etiquette.classList.toggle("fait", o.fait);
        majJauge(type); sauver();
      });
      etiquette.append(coche, texte);
      if (o.rappel && o.rappel.heure) etiquette.appendChild(el("small", "badge-rappel", "🔔 " + (type === "hebdo" ? JOURS_COURTS[o.rappel.jour] + " " : "") + o.rappel.heure));
      const manuel = o.travel ? o.travel.split(",").map(Number) : null;
      const depart = manuel ? { x: manuel[0], y: manuel[1] } : departObjectif(o);
      if (depart) etiquette.appendChild(boutonCoord(depart.x, depart.y));
      li.appendChild(etiquette);
    }
    ul.appendChild(li);
  });

  if (edition) {
    const li = document.createElement("li");
    li.className = "ligne-edition";
    const champ = document.createElement("input");
    champ.type = "text"; champ.className = "saisie"; champ.placeholder = "Nouvel objectif";
    champ.setAttribute("aria-label", "Nouvel objectif");
    const ajout = document.createElement("button");
    ajout.className = "bouton-petit"; ajout.textContent = "Ajouter";
    const valider = () => {
      const texte = champ.value.trim();
      if (!texte) return;
      etat.objectifs.push({ id: uid(), texte, type, fait: false });
      afficherListe(type); sauver();
      carte.querySelector(".saisie[placeholder]")?.focus();
    };
    ajout.addEventListener("click", valider);
    champ.addEventListener("keydown", e => { if (e.key === "Enter") valider(); });
    li.append(champ, ajout);
    ul.appendChild(li);
    ul.appendChild(choixQuetesRepetables(type));
  }
  majJauge(type);
}
/* Choix d'un objectif dans la liste des quêtes répétables (quotidiennes : type 1, hebdomadaires : type 2) */
const rechercheRepet = {};
const toutRepet = {};
function choixQuetesRepetables(type) {
  const li = document.createElement("li");
  li.className = "choix-quete";
  const liste = (referentielQuetes && referentielQuetes.repetables) || [];
  if (!liste.length) {
    li.appendChild(el("p", "note", "Pour choisir une quête dans la liste, importe d'abord les quêtes (Paramètres, depuis l'accueil)."));
    return li;
  }
  const champ = document.createElement("input");
  champ.type = "search"; champ.className = "saisie"; champ.placeholder = "Chercher une quête dans la liste…";
  champ.value = rechercheRepet[type] || "";
  const tout = document.createElement("label");
  tout.className = "case petit";
  const coche = document.createElement("input");
  coche.type = "checkbox"; coche.checked = !!toutRepet[type];
  tout.append(coche, " Afficher toutes les quêtes répétables");
  const resultats = document.createElement("ul");
  resultats.className = "resultats-quetes";
  const typeVoulu = type === "quotidien" ? 1 : type === "hebdo" ? 2 : 0;
  const maj = () => {
    resultats.replaceChildren();
    const terme = norm(champ.value);
    const deja = new Set(etat.objectifs.filter(o => o.type === type).map(o => o.texte));
    let n = 0, total = 0;
    liste.forEach(q => {
      if (!toutRepet[type]) {
        if (q.evt) return;
        if (typeVoulu && q.type !== typeVoulu) return;
      }
      if (terme && !norm(q.nom).includes(terme)) return;
      if (deja.has(q.nom)) return;
      total++;
      if (n >= 12) return;
      n++;
      const r = document.createElement("li");
      const b = document.createElement("button");
      b.type = "button"; b.className = "resultat-quete";
      const genre = q.type === 1 ? "quotidienne" : q.type === 2 ? "hebdomadaire" : "répétable";
      b.append(el("span", "", q.nom), el("small", "", genre + (q.niveau ? " · niv. " + q.niveau : "") + (q.evt ? " · événement" : "")));
      b.addEventListener("click", () => {
        etat.objectifs.push({ id: uid(), texte: q.nom, queteId: q.id, type, fait: false });
        afficherListe(type); sauver();
      });
      r.appendChild(b);
      resultats.appendChild(r);
    });
    if (!n) resultats.appendChild(el("li", "note", "Aucune quête ne correspond."));
    else if (total > n) resultats.appendChild(el("li", "note", "… et " + (total - n) + " autres : précise ta recherche."));
  };
  champ.addEventListener("input", () => { rechercheRepet[type] = champ.value; maj(); });
  coche.addEventListener("change", () => { toutRepet[type] = coche.checked; maj(); });
  maj();
  li.append(champ, tout, resultats);
  return li;
}
/* Onglets de l'écran Objectifs : un seul type de liste visible à la fois, avec son avancement */
let ongletObjectifs = "quotidien";
function majOngletsObjectifs() {
  document.querySelectorAll("#obj-onglets button").forEach(b => {
    const type = b.dataset.obj;
    const liste = etat.objectifs.filter(o => o.type === type), faits = liste.filter(o => o.fait).length;
    b.classList.toggle("actif", type === ongletObjectifs);
    b.classList.toggle("complet", liste.length > 0 && faits === liste.length);
    b.querySelector(".obj-compte").textContent = faits + "/" + liste.length;
    b.querySelector(".obj-barre i").style.width = liste.length ? (100 * faits / liste.length) + "%" : "0%";
  });
  document.querySelectorAll(".obj-carte").forEach(c => { c.hidden = c.dataset.liste !== ongletObjectifs; });
}
document.querySelectorAll("#obj-onglets button").forEach(b => b.addEventListener("click", () => { ongletObjectifs = b.dataset.obj; majOngletsObjectifs(); }));
function majJauge(type) {
  setTimeout(majAccueilObjectifs, 0);
  majOngletsObjectifs();
  const carte = document.querySelector(`[data-liste="${type}"]`);
  const barre = carte.querySelector(".jauge span");
  if (!barre) { return; }
  const liste = etat.objectifs.filter(o => o.type === type);
  const faits = liste.filter(o => o.fait).length;
  barre.style.width = liste.length ? (100 * faits / liste.length) + "%" : "0%";
  carte.querySelector(".compteur").textContent = faits + " sur " + liste.length + " réalisés";
}
document.querySelectorAll(".liste [data-modifier]").forEach(bouton => {
  bouton.addEventListener("click", () => {
    const carte = bouton.closest(".liste");
    const edition = carte.classList.toggle("edition");
    bouton.textContent = edition ? "Terminer" : "Modifier la liste";
    afficherListe(carte.dataset.liste);
  });
});
