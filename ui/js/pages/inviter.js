/* Invitations en groupe (inviter.html, src-tauri/src/inviter.rs) : un appui sur la touche copie « /invite Nom » du suivant. Le joueur colle et envoie
   lui-même ; rien n'est envoyé au jeu. Réglages gardés ici (localStorage), la liste des connectés vient du titre des fenêtres ouvertes. */
import { el, appliquerThemePage, chargerSources } from "../commun.js";
import { MAX_GROUPE, cleNom, nomValide, lireReglages, lignes, cocher, suivant } from "../inviter-moteur.js";

const pont = window.pontCompagnon || (window.chrome && window.chrome.webview);
const envoyer = t => { if (pont) pont.postMessage(t); };
appliquerThemePage(new URLSearchParams(location.search).get("theme") || "ardoise");
const CLE = "compagnon-inviter", main = document.getElementById("iv"), corps = document.getElementById("iv-corps");
const lire = () => { try { return JSON.parse(localStorage.getItem(CLE)); } catch (_) { return null; } };
const R = lireReglages(lire()), faits = new Set();
let E = { connectes: [], devant: null, groupe: [], touche: "F5", active: true }, dernier = "", erreur = "", fini = false, saisie = "", hauteur = 0;
const garder = () => localStorage.setItem(CLE, JSON.stringify(R));
const recommencer = () => { faits.clear(); dernier = erreur = ""; fini = false; };
function bouton(texte, f, classe, titre) { const b = el("button", classe || "bouton-petit", texte); b.type = "button"; if (titre) { b.title = titre; b.setAttribute("aria-label", titre); } b.addEventListener("click", f); return b; }
const sansAccent = t => String(t || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
/* classe d'un personnage : titre de sa fenêtre, sinon fiche de « Mon groupe » */
const classeDe = nom => (E.portraits || {})[sansAccent((E.titres || {})[nom] || (E.classes || {})[nom])] || null;
const trouvees = new Map();                       // classe → image qui a répondu : pas de nouvel essai à chaque affichage
function portrait(nom, plus) {
  const c = classeDe(nom), d = el("span", "iv-portrait" + (plus ? " " + plus : "")), initiale = () => { d.textContent = nom.slice(0, 1).toUpperCase(); };
  d.setAttribute("aria-hidden", "true"); if (!c) { initiale(); return d; }
  d.style.setProperty("--classe", c.c);
  const i = document.createElement("img"); i.alt = ""; d.append(i); i.addEventListener("load", () => trouvees.set(c.nom, i.src)); chargerSources(i, trouvees.get(c.nom) || c.img, initiale); return d;
}
const copier = nom => envoyer("inviter-copier:" + nom);

function copierSuivant() {
  const L = lignes(R, E);
  if (fini) recommencer();                       // un appui de plus après le dernier : on repart du premier
  const s = suivant(L, faits);
  if (s) copier(s.nom);
  else { fini = L.some(l => l.coche); rendre(); }
}
function choisirEquipe(n) { R.equipe = n; recommencer(); garder(); rendre(); }

/* ── Saisie d'un nom : équipe à enregistrer ou joueur à ajouter ── */
function champ(L) {
  const f = document.createElement("form"), i = document.createElement("input"), eq = saisie === "equipe"; f.className = "iv-saisie";
  i.type = "text"; i.maxLength = eq ? 24 : 30; i.placeholder = eq ? "Nom de l'équipe" : "Nom exact du joueur"; i.setAttribute("aria-label", i.placeholder); i.autocomplete = "off"; i.spellcheck = false;
  const ok = el("button", "bouton-petit", eq ? "Enregistrer" : "Ajouter"); ok.type = "submit";
  f.append(i, ok, bouton("✕", () => { saisie = erreur = ""; rendre(); envoyer("inviter-jeu"); }, "iv-croix", "Annuler"));
  f.addEventListener("submit", e => {
    e.preventDefault(); const v = i.value.trim(); if (!v) return;
    if (eq) { const noms = L.filter(l => l.coche).map(l => l.nom), x = R.equipes.find(t => cleNom(t.n) === cleNom(v)); if (x) x.noms = noms; else R.equipes.push({ n: v, noms }); R.equipe = x ? x.n : v; }
    else {
      if (!nomValide(v)) { erreur = "Un nom de personnage n'a que des lettres et des tirets."; rendre(); return; }
      if (!R.amis.some(a => cleNom(a) === cleNom(v))) R.amis.push(v);
      const l = lignes(R, E).find(x => cleNom(x.nom) === cleNom(v)); if (l) cocher(R, l, true);
    }
    saisie = erreur = ""; fini = false; garder(); rendre(); envoyer("inviter-jeu");
  });
  setTimeout(() => i.focus());
  return f;
}
/* un personnage : un clic copie son invitation, l'interrupteur le garde ou l'écarte */
function ligne(l, s, rang) {
  const fait = faits.has(cleNom(l.nom)), prochain = s && s.nom === l.nom, c = classeDe(l.nom);
  const d = el("div", "iv-ligne" + (prochain ? " suivant" : "") + (fait ? " fait" : "") + (l.coche ? "" : " ecarte"));
  const b = bouton("", () => copier(l.nom), "iv-perso", "Copier /invite " + l.nom), t = el("span", "iv-noms"); b.disabled = !l.valide;
  t.append(el("strong", "", l.nom), el("small", "", !l.valide ? "nom à corriger dans Mon groupe" : fait ? "invitation copiée" : c ? c.nom : l.ami ? "joueur ajouté" : ""));
  b.append(portrait(l.nom), t); if (l.coche || fait) b.append(el("span", "iv-rang", fait ? "✓" : String(rang)));
  const i = document.createElement("input"); i.type = "checkbox"; i.className = "iv-inter"; i.checked = l.coche; i.disabled = !l.valide; i.title = l.coche ? "Ne pas inviter " + l.nom : "Inviter " + l.nom; i.setAttribute("aria-label", "Inviter " + l.nom);
  i.addEventListener("change", () => { cocher(R, l, i.checked); fini = false; garder(); rendre(); envoyer("inviter-jeu"); });
  d.append(b);
  if (l.ami) d.append(bouton("✕", () => { cocher(R, l, false); R.amis = R.amis.filter(a => cleNom(a) !== cleNom(l.nom)); garder(); rendre(); envoyer("inviter-jeu"); }, "iv-croix", "Retirer " + l.nom + " de la liste"));
  d.append(i); return d;
}
/* celui qui invite, et où en est la tournée */
function entete(n, total) {
  const d = el("div", "iv-chef"), t = el("span", "iv-noms"), c = E.devant && classeDe(E.devant);
  if (c) d.style.setProperty("--classe", c.c);
  t.append(el("small", "", E.devant ? "Invite les autres" : "Personne n'invite"), el("strong", "", E.devant || "Mets une fenêtre de Dofus devant"));
  d.append(portrait(E.devant || "?", "grand"), t);
  if (total) { const r = el("span", "iv-anneau", n + "/" + total); r.style.setProperty("--part", 100 * n / total + "%"); r.title = n + " invitation" + (n > 1 ? "s" : "") + " copiée" + (n > 1 ? "s" : "") + " sur " + total; d.append(r); }
  return d;
}
function rendre() {
  const L = lignes(R, E), s = suivant(L, faits), coches = L.filter(l => l.coche), n = coches.filter(l => faits.has(cleNom(l.nom))).length, out = [entete(n, coches.length)];
  const termine = !s && n > 0, b = bouton("", copierSuivant, "iv-suivant" + (termine ? " termine" : ""), termine ? "Recommencer depuis le début" : s ? "Copier /invite " + s.nom : "Personne à inviter"), tx = el("span", "iv-noms");
  tx.append(el("small", "", termine ? "Tout est copié" : s ? n ? "Suivant" : "Commencer par" : ""), el("strong", "", fini ? "↺ Recommencer" : termine ? "✓ Groupe invité" : s ? s.nom : "Personne à inviter"));
  if (s) b.append(portrait(s.nom)); b.append(tx); if (E.active) b.append(el("kbd", "", E.touche)); b.disabled = !s && !n; out.push(b);
  const etat = el("p", "iv-etat", erreur || (dernier && !termine ? "Copié ! Colle avec Ctrl+V dans le chat, puis Entrée." : dernier ? "Colle la dernière invitation : Ctrl+V, puis Entrée." : coches.length ? "Un appui copie l'invitation, tu la colles dans le chat." : "Active au moins un personnage."));
  etat.classList.toggle("alerte", !!erreur); etat.classList.toggle("bon", !erreur && !!dernier); etat.setAttribute("role", "status"); out.push(etat);
  if (coches.length > MAX_GROUPE - 1) out.push(el("p", "iv-etat alerte", "Un groupe compte " + MAX_GROUPE + " personnages : gardes-en " + (MAX_GROUPE - 1) + " au plus."));
  const ch = el("div", "iv-equipe"), sel = document.createElement("select"); sel.setAttribute("aria-label", "Équipe à inviter");
  sel.append(new Option("Tous les connectés", ""), ...R.equipes.map(x => new Option(x.n, x.n))); sel.value = R.equipe;
  sel.addEventListener("change", () => { choisirEquipe(sel.value); envoyer("inviter-jeu"); });
  ch.append(sel, R.equipe ? bouton("✕", () => { R.equipes = R.equipes.filter(x => x.n !== R.equipe); choisirEquipe(""); envoyer("inviter-jeu"); }, "iv-croix", "Supprimer l'équipe " + R.equipe) : bouton("+ Équipe", () => { saisie = "equipe"; rendre(); }, "iv-discret", "Enregistrer les personnages gardés comme équipe"));
  out.push(ch); if (saisie === "equipe") out.push(champ(L));
  const la = L.filter(l => l.connecte), pas = L.filter(l => !l.connecte), une = l => ligne(l, s, coches.indexOf(l) + 1), liste = el("div", "iv-liste");
  if (!la.length) liste.append(el("p", "iv-etat", E.devant ? "Aucun autre personnage connecté sur ce PC." : "Aucun personnage connecté trouvé sur ce PC."));
  liste.append(...la.map(une)); if (pas.length) liste.append(el("p", "iv-groupe", "Sans fenêtre ouverte sur ce PC"), ...pas.map(une)); out.push(liste);
  if (saisie === "ami") out.push(champ(L));
  const pied = el("div", "iv-pied"), t = document.createElement("select"), et = el("label", "", "Touche ");
  ["aucune", ...Array.from({ length: 12 }, (_, i) => "F" + (i + 1))].forEach(x => t.append(new Option(x, x))); t.value = E.touche;
  t.addEventListener("change", () => { envoyer("inviter-touche:" + t.value); envoyer("inviter-jeu"); }); et.append(t);
  pied.append(bouton("+ Joueur", () => { saisie = "ami"; rendre(); }, "iv-discret", "Ajouter un joueur qui n'est pas dans la liste"), et); out.push(pied);
  if (!E.active && E.touche !== "aucune") out.push(el("p", "iv-etat alerte", E.touche + " est déjà prise par un autre logiciel : choisis-en une autre."));
  const y = main.scrollTop; corps.replaceChildren(...out); main.scrollTop = y;
  const h = Math.ceil(document.querySelector(".iv-tete").offsetHeight + corps.scrollHeight + 2);
  if (h !== hauteur) { hauteur = h; envoyer("inviter-hauteur:" + h); }
}
function recevoir(m) {
  if (m.type === "inviter") {
    if (m.devant && E.devant && m.devant !== E.devant) recommencer();      // un autre personnage invite : nouvelle tournée
    const g = m.groupe || {};
    E = { ...m, connectes: m.connectes.map(p => p[0]).sort((a, b) => a.localeCompare(b, "fr")), titres: Object.fromEntries(m.connectes), groupe: g.noms || [], classes: g.classes, portraits: g.portraits, devant: m.devant || E.devant };
    if (m.appuyee) copierSuivant(); else rendre();
  } else if (m.type === "inviter-copie") {
    if (m.ok) { faits.add(cleNom(m.nom)); dernier = m.nom; erreur = ""; } else erreur = "La copie a échoué : réessaie.";
    rendre();
  }
}
document.getElementById("iv-actualiser").addEventListener("click", () => { recommencer(); envoyer("inviter-actualiser"); });
document.getElementById("iv-fermer").addEventListener("click", () => { recommencer(); envoyer("inviter-fermer"); });
document.getElementById("iv-poignee").addEventListener("mousedown", e => { if (e.button === 0) envoyer("inviter-deplacer"); });
if (pont) pont.addEventListener("message", ev => recevoir(typeof ev.data === "string" ? JSON.parse(ev.data) : ev.data));
window.recevoir = recevoir;
rendre();
envoyer("inviter-pret");
