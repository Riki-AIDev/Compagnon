/* ═══ Lecteur de musique de l'accueil (nouvelle interface) ═══
   Case « Lecteur de musique » dans Paramètres → Apparence (#opt-musique), désactivée par défaut ; enregistrée dans reglages.ini `[perso] musique` (reglages.musique).
   Pilote le lecteur en cours sur le PC (Spotify ou autre) par les contrôles multimédias de Windows (musique.rs).
   Carte à part, sous « Mon groupe » de l'accueil : pochette, titre, artiste, progression et durée, précédent / lecture-pause / suivant. */
const MUSIQUE_INTERVALLE = 3000;
/* logo du lecteur, affiché sur la pochette d'après l'application source donnée par Windows (SourceAppUserModelId).
   Dessins simples aux couleurs de chaque service (aucun fichier copié). Une musique jouée dans un navigateur ne donne que le navigateur. */
const MUSIQUE_SVG = (fond, dessin) => '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="12" fill="' + fond + '"/>' + dessin + "</svg>";
const MUSIQUE_NOTE = c => '<path d="M10 16.2V7.6l7-1.6v8.4" stroke="' + c + '" stroke-width="1.6" fill="none" stroke-linejoin="round"/><circle cx="8.4" cy="16.4" r="1.9" fill="' + c + '"/><circle cx="15.4" cy="14.6" r="1.9" fill="' + c + '"/>';
const MUSIQUE_LECTEURS = [
  [/spotify/i, "Spotify", "#1DB954", MUSIQUE_SVG("#1DB954", '<path d="M6.3 9.1c3.9-1.15 8.3-.85 11.5 1.05M6.9 12.3c3.3-.95 6.9-.65 9.6.95M7.5 15.3c2.7-.75 5.5-.5 7.6.75" stroke="#121212" stroke-width="1.8" fill="none" stroke-linecap="round"/>')],
  [/deezer/i, "Deezer", "#A238FF", MUSIQUE_SVG("#A238FF", '<g fill="#fff"><rect x="5.5" y="12" width="2.2" height="5" rx=".6"/><rect x="8.8" y="9" width="2.2" height="8" rx=".6"/><rect x="12.1" y="6.5" width="2.2" height="10.5" rx=".6"/><rect x="15.4" y="10" width="2.2" height="7" rx=".6"/></g>')],
  [/applemusic|apple\s*music|itunes/i, "Apple Music", "#FA2D48", MUSIQUE_SVG("#FA2D48", MUSIQUE_NOTE("#fff"))],
  [/tidal/i, "Tidal", "#ffffff", MUSIQUE_SVG("#000", '<g fill="#fff"><path d="M6 9.5l2-2 2 2-2 2zM10 9.5l2-2 2 2-2 2zM14 9.5l2-2 2 2-2 2zM10 13.5l2-2 2 2-2 2z"/></g>')],
  [/amazon/i, "Amazon Music", "#25D1DA", MUSIQUE_SVG("#232F3E", MUSIQUE_NOTE("#25D1DA"))],
  [/cinhimbnkkaeohfgghhklpknlkffjgod/i, "YouTube Music", "#FF0000", MUSIQUE_SVG("#FF0000", '<circle cx="12" cy="12" r="6" stroke="#fff" stroke-width="1.4" fill="none"/><path d="M10.6 9.6v4.8l4-2.4z" fill="#fff"/>')],
  [/agimnkijcamfeangaknmldooml/i, "YouTube", "#FF0000", MUSIQUE_SVG("#fff", '<rect x="4.5" y="7.5" width="15" height="9" rx="2.6" fill="#FF0000"/><path d="M10.6 9.8v4.4l3.8-2.2z" fill="#fff"/>')],
  [/youtube/i, "YouTube Music", "#FF0000", MUSIQUE_SVG("#FF0000", '<circle cx="12" cy="12" r="6" stroke="#fff" stroke-width="1.4" fill="none"/><path d="M10.6 9.6v4.8l4-2.4z" fill="#fff"/>')],
  [/zunemusic|mediaplayer|wmplayer/i, "Lecteur multimédia", "#F7630C", MUSIQUE_SVG("#F7630C", '<path d="M9.5 7.5v9l7.5-4.5z" fill="#fff"/>')],
  [/vlc/i, "VLC", "#FF8800", MUSIQUE_SVG("#fff", '<path d="M9.6 6h4.8l3.4 11H6.2z" fill="#FF8800"/><path d="M8.3 10.5h7.4M7.4 13.6h9.2" stroke="#fff" stroke-width="1.3"/><rect x="5" y="17" width="14" height="2" rx=".8" fill="#FF8800"/>')],
  [/msedge|chrome|firefox|308046B0AF4A39CB|opera|brave|vivaldi/i, "Navigateur", "", MUSIQUE_SVG("#5f6b7a", '<g stroke="#fff" stroke-width="1.2" fill="none"><circle cx="12" cy="12" r="6"/><path d="M6 12h12M12 6c-2.2 2.2-2.2 9.8 0 12M12 6c2.2 2.2 2.2 9.8 0 12"/></g>')]
];
const musiqueLecteur = source => MUSIQUE_LECTEURS.find(([re]) => re.test(source || "")) || null;
/* petites icônes des réglages (aléatoire, répétition, haut-parleur) */
const MUSIQUE_ICONES = {
  aleatoire: '<path d="M3 7h3.5c2 0 3 1 4.2 3l1.6 2.6C13.5 14.6 14.5 16 16.5 16H21M3 16h3.5c1.3 0 2.1-.5 2.9-1.4M13.6 8.4c.8-.9 1.6-1.4 2.9-1.4H21M18.5 4.5 21 7l-2.5 2.5M18.5 13.5 21 16l-2.5 2.5"/>',
  repetition: '<path d="M4 11V9.5A2.5 2.5 0 0 1 6.5 7H19M16.5 4.5 19 7l-2.5 2.5M20 13v1.5a2.5 2.5 0 0 1-2.5 2.5H5M7.5 19.5 5 17l2.5-2.5"/>',
  son: '<path d="M4 9.5h3.2L11.5 6v12l-4.3-3.5H4z"/><path d="M15 9.2a4 4 0 0 1 0 5.6M17.6 6.8a7.4 7.4 0 0 1 0 10.4"/>',
  muet: '<path d="M4 9.5h3.2L11.5 6v12l-4.3-3.5H4z"/><path d="M15.5 9.5l5 5M20.5 9.5l-5 5"/>'
};
const musiqueIcone = n => '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">' + MUSIQUE_ICONES[n] + "</svg>";
let musiqueVolumeTouche = 0, musiqueVolumeMinuteur = null;
let musiqueCle = "", musiqueMinuteur = null, musiqueAttente = false, musiqueTemps = null, musiqueTic = null;
function musiqueBloc() {
  let carte = document.getElementById("acc-musique-carte");
  if (carte) return carte;
  const groupe = document.getElementById("acc-groupe-carte");
  if (!groupe) return null;
  carte = el("article", "carte acc-musique-carte"); carte.id = "acc-musique-carte"; carte.hidden = true; carte.setAttribute("aria-label", "Musique en cours");
  const b = el("div", "acc-musique"), img = document.createElement("img"), texte = el("div", "acc-musique-texte"), boutons = el("div", "acc-musique-boutons");
  img.className = "acc-musique-pochette"; img.alt = "";
  texte.append(el("strong", "", ""), el("small", "", ""));
  [["prec", "⏮", "Morceau précédent"], ["lecture", "⏯", "Lecture / pause"], ["suiv", "⏭", "Morceau suivant"]].forEach(([c, t, n]) => {
    const x = el("button", "", t); x.type = "button"; x.title = n; x.setAttribute("aria-label", n); x.dataset.cmd = c;
    x.addEventListener("click", () => { envoyer("musique-commande:" + c); });
    boutons.append(x);
  });
  const temps = el("div", "acc-musique-temps"), jauge = el("div", "acc-musique-jauge");
  jauge.append(el("span", "", ""));
  temps.append(el("span", "acc-musique-pos", "0:00"), jauge, el("span", "acc-musique-duree", "0:00"));
  const cadre = el("div", "acc-musique-image"), logo = el("span", "acc-musique-logo");
    cadre.append(img, logo);
  /* rangée de réglages : aléatoire, répétition, muet et volume de l'appli de musique seule */
  const reglagesM = el("div", "acc-musique-reglages");
  const bouton = (cmd, nom) => { const x = el("button", "acc-musique-petit"); x.type = "button"; x.dataset.cmd = cmd; x.title = nom; x.setAttribute("aria-label", nom); x.addEventListener("click", () => envoyer("musique-commande:" + cmd)); return x; };
  const aleatoire = bouton("aleatoire", "Lecture aléatoire"); aleatoire.innerHTML = musiqueIcone("aleatoire");
  const repetition = bouton("repetition", "Répétition"); repetition.innerHTML = musiqueIcone("repetition") + '<span class="acc-musique-un">1</span>';
  const muet = bouton("muet", "Couper le son de la musique"); muet.innerHTML = musiqueIcone("son");
  const volume = document.createElement("input"); volume.type = "range"; volume.min = "0"; volume.max = "100"; volume.step = "1"; volume.className = "acc-musique-volume"; volume.setAttribute("aria-label", "Volume de la musique");
  volume.addEventListener("input", () => {
    musiqueVolumeTouche = Date.now(); volume.title = volume.value + " %"; volume.style.setProperty("--niveau", volume.value + "%");
    clearTimeout(musiqueVolumeMinuteur);
    musiqueVolumeMinuteur = setTimeout(() => envoyer("musique-commande:volume:" + volume.value), 90);
  });
  const vol = el("div", "acc-musique-vol"); vol.append(muet, volume);
  reglagesM.append(aleatoire, repetition, vol);
  b.append(cadre, texte, boutons, temps, reglagesM);
  carte.append(b);
  groupe.after(carte);
  return carte;
}
const musiqueDuree = ms => { const s = Math.max(0, Math.floor(ms / 1000)); return Math.floor(s / 60) + ":" + String(s % 60).padStart(2, "0"); };
/* position du morceau maintenant : relevé du lecteur + temps écoulé depuis (si la lecture continue) */
function musiqueAvancer() {
  const carte = document.getElementById("acc-musique-carte"), t = musiqueTemps;
  if (!carte) return;
  const temps = carte.querySelector(".acc-musique-temps");
  temps.hidden = !t;
  if (!t) return;
  const pos = Math.min(t.duree, t.position + (t.lecture ? Date.now() - t.depart : 0));
  carte.querySelector(".acc-musique-pos").textContent = musiqueDuree(pos);
  carte.querySelector(".acc-musique-duree").textContent = musiqueDuree(t.duree);
  carte.querySelector(".acc-musique-jauge span").style.width = (100 * pos / t.duree).toFixed(2) + "%";
}
function recevoirMusique(m) {
  musiqueAttente = false;
  const carte = musiqueBloc();
  if (!carte) return;
  carte.hidden = !m.actif;
  if (!m.actif) { musiqueTemps = null; return; }
  carte.querySelector("strong").textContent = m.titre; carte.querySelector("strong").title = m.titre;
  carte.querySelector("small").textContent = m.artiste || "";
  /* aléatoire / répétition : grisés si l'appli ne les gère pas ; répétition : 0 aucune, 2 liste, 1 morceau */
  const al = carte.querySelector('[data-cmd="aleatoire"]'), rep = carte.querySelector('[data-cmd="repetition"]');
  al.disabled = !m.aleatoirePossible; al.classList.toggle("actif", !!m.aleatoire);
  rep.disabled = !m.repetitionPossible; rep.classList.toggle("actif", m.repetition > 0); rep.classList.toggle("morceau", m.repetition === 1);
  al.title = m.aleatoirePossible ? (m.aleatoire ? "Lecture aléatoire : activée" : "Lecture aléatoire : désactivée") : "Cette appli ne permet pas de changer la lecture aléatoire";
  rep.title = m.repetitionPossible ? ["Répétition : désactivée", "Répétition : ce morceau", "Répétition : toute la liste"][m.repetition] || "Répétition" : "Cette appli ne permet pas de changer la répétition";
  const vol = carte.querySelector(".acc-musique-vol"), curseur = carte.querySelector(".acc-musique-volume"), muet = carte.querySelector('[data-cmd="muet"]');
  vol.hidden = m.volume === undefined;
  if (m.volume !== undefined) {
    if (Date.now() - musiqueVolumeTouche > 1500) { curseur.value = m.volume; curseur.style.setProperty("--niveau", m.volume + "%"); curseur.title = m.volume + " %"; }
    muet.innerHTML = musiqueIcone(m.muet ? "muet" : "son"); muet.classList.toggle("actif", !!m.muet);
    muet.title = m.muet ? "Remettre le son de la musique" : "Couper le son de la musique";
    vol.classList.toggle("coupe", !!m.muet);
  }
  const lecteur = musiqueLecteur(m.source), logo = carte.querySelector(".acc-musique-logo");
  logo.hidden = !lecteur;
  if (lecteur && logo.dataset.nom !== lecteur[1]) { logo.innerHTML = lecteur[3]; logo.dataset.nom = lecteur[1]; }
  logo.title = lecteur ? lecteur[1] + (lecteur[1] === "Navigateur" ? " (" + m.source + ")" : "") + (/_crx_|msedge|chrome|firefox|308046B0AF4A39CB|opera|brave|vivaldi/i.test(m.source || "") ? " · le volume règle tout le navigateur" : "") : "";
  if (lecteur && lecteur[2]) carte.style.setProperty("--musique-teinte", lecteur[2]); else carte.style.removeProperty("--musique-teinte");
  const lecture = carte.querySelector('[data-cmd="lecture"]');
  lecture.textContent = m.lecture ? "⏸" : "▶"; lecture.title = m.lecture ? "Pause" : "Lecture";
  if (m.image !== undefined) { const i = carte.querySelector("img"); i.hidden = !m.image; if (m.image) i.src = m.image; musiqueCle = m.cle; }
  // le relevé du lecteur date de « releve » (horloge de Rust : « maintenant ») ; on le ramène à l'horloge de la page
  musiqueTemps = m.duree > 0 ? { duree: m.duree, position: m.position + (m.lecture && m.releve ? Math.max(0, m.maintenant - m.releve) : 0), depart: Date.now(), lecture: !!m.lecture } : null;
  musiqueAvancer();
  clearInterval(musiqueTic);
  if (musiqueTemps && musiqueTemps.lecture) musiqueTic = setInterval(musiqueAvancer, 1000);
}
function musiqueSonder() {
  clearTimeout(musiqueMinuteur);
  const opt = document.getElementById("opt-musique");
  if (opt) opt.checked = !!reglages.musique;
  if (!reglages.musique) return;
  musiqueMinuteur = setTimeout(musiqueSonder, MUSIQUE_INTERVALLE);
  const accueil = document.getElementById("accueil");
  if (musiqueAttente || document.hidden || !accueil || !accueil.classList.contains("visible")) return;
  musiqueAttente = true;
  setTimeout(() => { musiqueAttente = false; }, 10000);     // une réponse perdue ne bloque pas la suite
  envoyer("musique-etat:" + musiqueCle);
}
document.addEventListener("visibilitychange", () => { if (!document.hidden && reglages.musique) musiqueSonder(); });

/* case des Paramètres : active ou coupe le lecteur (rien n'est interrogé tant qu'elle est décochée) */
document.getElementById("opt-musique")?.addEventListener("change", ev => {
  reglages.musique = ev.target.checked;
  envoyer("musique-activer:" + (reglages.musique ? "oui" : "non"));
  if (reglages.musique) { musiqueAttente = false; musiqueSonder(); return; }
  clearTimeout(musiqueMinuteur); clearInterval(musiqueTic); musiqueTemps = null;
  const carte = document.getElementById("acc-musique-carte");
  if (carte) carte.hidden = true;
});
