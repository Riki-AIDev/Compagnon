/* ═══ Optimiser le multicompte (page ouverte depuis les outils) ═══
   Un guide, rien de plus : Compagnon ne lit ni ne modifie les fichiers ou les réglages du jeu.
   Le joueur applique lui-même les réglages dans les options de Dofus, compte par compte, et coche ici ce qui est fait.
   Les noms des options sont indicatifs : ils peuvent changer d'une version du jeu à l'autre.
   État : etat.multicompte = { regles: { idPerso: "AAAA-MM-JJ" }, windows: [id] } (liste blanche dans 02-etat.js). */
const MC_REGLAGES = [
  ["Qualité graphique (préréglage)", "Basse", "La plus basse", "Le préréglage baisse d'un coup la plupart des options ci-dessous."],
  ["Images par seconde (limite)", "30 à 60", "La plus basse proposée", "C'est le réglage qui soulage le plus la carte graphique et le processeur."],
  ["Images par seconde quand la fenêtre n'est pas active", "Basse", "La plus basse", "Si l'option existe : les comptes en arrière-plan n'ont pas besoin d'être fluides."],
  ["Ombres", "Désactivées", "Désactivées", ""],
  ["Effets, particules et animations du décor", "Réduits", "Désactivés", "Les effets de sorts restent lisibles sur le compte principal."],
  ["Anticrénelage (lissage des bords)", "Désactivé", "Désactivé", ""],
  ["Taille de la fenêtre", "Comme tu veux", "Petite fenêtre", "Une fenêtre plus petite demande moins de calcul. Le mode fenêtré aide aussi à passer d'un compte à l'autre."],
  ["Musique et sons", "Comme tu veux", "Coupés", "Un seul compte avec le son suffit, et c'est plus reposant."]
];
const MC_WINDOWS = [
  ["alim", "Mode d'alimentation sur « Performances optimales »", "Paramètres de Windows, Système, Alimentation. Sur un PC portable, branche-le sur secteur."],
  ["gpu", "Dofus sur la carte graphique la plus puissante", "Paramètres de Windows, Système, Écran, Graphiques : ajoute Dofus et choisis « Hautes performances » (utile sur les PC portables à deux cartes)."],
  ["overlay", "Superpositions coupées pour Dofus", "Superposition de Discord, enregistrement en arrière-plan de la Xbox Game Bar : chacune ajoute du travail à chaque fenêtre de jeu."],
  ["fond", "Peu de programmes lourds en même temps", "Vidéos dans le navigateur, téléchargements, autres jeux : ferme ce qui ne sert pas pendant les sessions à plusieurs comptes."],
  ["maj", "Pilotes de la carte graphique à jour", "Depuis le site du fabricant de ta carte (NVIDIA, AMD ou Intel) ou son application."]
];

const mcEtat = () => etat.multicompte || (etat.multicompte = { regles: {}, windows: [] });
const mcAujourdhui = () => { const d = new Date(); return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"); };
const mcDate = iso => { const [a, m, j] = String(iso).split("-"); return a && m && j ? j + "/" + m + "/" + a : ""; };

function ouvrirMulticompte() { afficherMulticompte(); }
function afficherMulticompte() {
  const zone = document.getElementById("mc-contenu");
  if (!zone) return;
  const m = mcEtat();

  const tete = el("header", "mc-tete");
  const logo = el("span", "mc-logo");
  logo.append(icone("gear"));
  const textes = el("div", "");
  textes.append(el("h2", "", "Optimiser le multicompte"), el("p", "", "Les réglages à baisser dans Dofus et dans Windows pour faire tourner plusieurs comptes sans ralentir le PC."));
  tete.append(logo, textes);

  const regle = el("p", "note mc-regle", "Compagnon ne touche pas au jeu : il ne modifie ni ses fichiers ni ses réglages. Applique ces réglages toi-même dans les options de Dofus, une fois par compte, puis coche le personnage ci-dessous. Les noms des options peuvent changer d'une version du jeu à l'autre.");

  /* réglages du jeu */
  const jeu = el("article", "carte mc-carte");
  jeu.append(el("h3", "", "Dans les options de Dofus"));
  const table = el("table", "mc-table");
  const th = document.createElement("tr");
  ["Réglage", "Compte principal", "Autres comptes"].forEach(t => th.append(el("th", "", t)));
  table.append(th);
  MC_REGLAGES.forEach(([nom, principal, autres, info]) => {
    const tr = document.createElement("tr");
    const td = el("td", "mc-nom");
    td.append(el("strong", "", nom));
    if (info) td.append(el("small", "", info));
    tr.append(td, el("td", "mc-val", principal), el("td", "mc-val mc-autres", autres));
    table.append(tr);
  });
  jeu.append(table, el("p", "note", "Après une mise à jour du jeu, vérifie que les réglages sont restés en place : utilise alors « Tout décocher » ci-dessous pour refaire le tour."));

  /* personnages réglés */
  const persos = el("article", "carte mc-carte");
  const groupe = etat.groupe || [];
  const faits = groupe.filter(p => m.regles[p.id]).length;
  const entete = el("div", "mc-entete");
  entete.append(el("h3", "", "Comptes déjà réglés"), el("span", "mc-compte" + (groupe.length && faits === groupe.length ? " fini" : ""), faits + " / " + groupe.length));
  persos.append(entete);
  if (!groupe.length) persos.append(el("p", "note", "Aucun personnage pour le moment. Ajoute-les dans Paramètres, section « Mon groupe »."));
  const liste = el("div", "mc-liste");
  groupe.forEach(p => {
    const l = el("label", "mc-perso" + (m.regles[p.id] ? " fait" : ""));
    const c = document.createElement("input");
    c.type = "checkbox"; c.checked = !!m.regles[p.id];
    c.addEventListener("change", () => { if (c.checked) m.regles[p.id] = mcAujourdhui(); else delete m.regles[p.id]; sauver(); afficherMulticompte(); });
    const t = el("span", "mc-perso-nom");
    t.append(el("strong", "", p.nom || "Personnage"), el("small", "", m.regles[p.id] ? "réglé le " + mcDate(m.regles[p.id]) : "niveau " + (p.niveau || 1)));
    l.append(c, t);
    liste.append(l);
  });
  persos.append(liste);
  if (faits) {
    const raz = el("button", "bouton-petit", "Tout décocher"); raz.type = "button";
    raz.addEventListener("click", () => { m.regles = {}; sauver(); afficherMulticompte(); });
    const barre = el("div", "barre-groupe"); barre.append(raz);
    persos.append(barre);
  }

  /* Windows */
  const win = el("article", "carte mc-carte");
  win.append(el("h3", "", "Dans Windows"), el("p", "note", "À faire une seule fois pour tout le PC."));
  const lw = el("div", "mc-liste mc-windows");
  MC_WINDOWS.forEach(([id, titre, aide]) => {
    const fait = m.windows.includes(id);
    const l = el("label", "mc-perso mc-astuce" + (fait ? " fait" : ""));
    const c = document.createElement("input");
    c.type = "checkbox"; c.checked = fait;
    c.addEventListener("change", () => { m.windows = m.windows.filter(x => x !== id); if (c.checked) m.windows.push(id); sauver(); afficherMulticompte(); });
    const t = el("span", "mc-perso-nom");
    t.append(el("strong", "", titre), el("small", "", aide));
    l.append(c, t);
    lw.append(l);
  });
  win.append(lw);

  zone.replaceChildren(tete, regle, jeu, persos, win);
}
