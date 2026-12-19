/* ═══ Télécommande de musique (option personnelle, cachée) ═══
   Active seulement avec `[perso] musique = oui` dans reglages.ini (reglages.musique) : rien dans les Paramètres.
   Pilote le lecteur en cours sur le PC (Spotify ou autre) par les contrôles multimédias de Windows (musique.rs).
   Carte à part, sous « Mon groupe » de l'accueil : pochette, titre, artiste, progression et durée, précédent / lecture-pause / suivant. */
const MUSIQUE_INTERVALLE = 3000;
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
  b.append(img, texte, boutons, temps);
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
  if (!reglages.musique) return;
  musiqueMinuteur = setTimeout(musiqueSonder, MUSIQUE_INTERVALLE);
  const accueil = document.getElementById("accueil");
  if (musiqueAttente || document.hidden || !accueil || !accueil.classList.contains("visible")) return;
  musiqueAttente = true;
  setTimeout(() => { musiqueAttente = false; }, 10000);     // une réponse perdue ne bloque pas la suite
  envoyer("musique-etat:" + musiqueCle);
}
document.addEventListener("visibilitychange", () => { if (!document.hidden && reglages.musique) musiqueSonder(); });
