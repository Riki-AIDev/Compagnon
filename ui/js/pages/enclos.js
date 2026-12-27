/* Minuteurs d'enclos posés sur le jeu : l'état vient de la fenêtre principale (59-sur-le-jeu.js), chaque clic y retourne. Rien n'est lu dans le jeu. */
import { el, appliquerThemePage, chargerSources } from "../commun.js";
import { MONTURES } from "../donnees-montures.js";

const pont = window.pontCompagnon || (window.chrome && window.chrome.webview);
const envoyer = t => { if (pont) pont.postMessage(t); };
appliquerThemePage(new URLSearchParams(location.search).get("theme") || "ardoise");
const zone = document.getElementById("en"), choix = document.getElementById("en-choix"), corps = document.getElementById("en-corps");
let S = null, enclos = Math.min(5, Number(localStorage.getItem("compagnon-enclos")) || 0), duree = 3600, hauteur = 0;
const agir = (a, plus) => envoyer("enclos-action:" + JSON.stringify({ a, e: enclos, ...plus }));
const temps = s => { const m = Math.max(0, Math.ceil(s / 60)), h = Math.floor(m / 60), r = m % 60; return h ? h + " h" + (r ? " " + String(r).padStart(2, "0") : "") : r + " min"; };
const reste = m => { const s = Math.max(0, Math.ceil((m.fin - Date.now()) / 1000)); return s >= 3600 ? temps(s) : Math.floor(s / 60) + ":" + String(s % 60).padStart(2, "0"); };
function bouton(texte, f, classe, titre) { const b = el("button", classe || "", texte); b.type = "button"; if (titre) b.title = titre; b.addEventListener("click", f); return b; }
/* monture visée dans cet enclos : objectif, croisement du moment, captures ; refaite seulement si elle change, pour ne pas fermer la liste ouverte */
const vise = document.getElementById("en-vise"), FAMILLES = [["dragodinde", "Dragodindes"], ["muldo", "Muldos"], ["volkorne", "Volkornes"]];
let viseVue = "", fait = 0;                              // fait : croisement dont on demande le résultat
const image = src => { const i = document.createElement("img"); i.alt = ""; chargerSources(i, src, () => i.remove()); return i; };
function rendreVise() {
  const v = S.enclos[enclos].vise, cle = JSON.stringify([enclos, v, S.message, fait]); if (cle === viseVue) return;
  viseVue = cle; vise.hidden = !v; if (!v) return;
  const s = document.createElement("select"), tete = el("div", "en-v-tete"), t = el("div", ""), fam = el("div", "en-boutons"), out = [tete, fam];
  s.setAttribute("aria-label", "Monture visée");
  for (let g = 2; g <= 10; g++) { const o = document.createElement("optgroup"); o.label = "Génération " + g; MONTURES[v.f].filter(m => m[2] === g).sort((a, b) => a[1].localeCompare(b[1], "fr")).forEach(m => o.append(new Option(m[1], m[0]))); s.append(o); }
  s.value = String(v.id); s.addEventListener("change", () => agir("vise", { id: Number(s.value) }));
  const infos = el("small", "", "🎯 génération " + v.g + " · " + v.chance + " par naissance"); if (v.obtenue) infos.append(" · ", el("span", "ok", "déjà obtenue ✓"));
  t.append(s, infos); tete.append(image(v.img), t);
  FAMILLES.forEach(([k, n]) => { const b = bouton(n, () => agir("famille", { f: k }), k === v.f ? "actif" : "", "Famille élevée dans cet enclos"); b.setAttribute("aria-pressed", String(k === v.f)); fam.append(b); });
  const c = v.croix;
  if (c) {
    const l = el("div", "en-v-croix"), un = m => { const d = el("div", ""); d.append(image(m.img), m.nom); return d; };
    l.append(un(c.a), el("b", "", "+"), un(c.b), el("b", "", "→"), un(c.m));
    out.push(el("p", "en-v-titre" + (v.pret ? " pret" : ""), v.pret ? "Tu as le couple : à accoupler" : "Prochain croisement" + (v.reste > 1 ? " (" + v.reste + " en tout)" : "")), l);
    const a = el("div", "en-boutons"), noter = (quoi, plus) => () => { fait = 0; agir(quoi, { id: c.id, ...plus }); rendreVise(); mesurer(); }, demander = n => () => { fait = n; rendreVise(); mesurer(); envoyer("enclos-jeu"); };
    if (fait === c.id) {
      a.append(bouton("♂ né", noter("ne", { sexe: 0 }), "", "Naissance d'un mâle " + c.m.nom), bouton("♀ née", noter("ne", { sexe: 1 }), "", "Naissance d'une femelle " + c.m.nom));
      if (v.pret) a.append(bouton("Raté", noter("rate"), "", "Une autre couleur est née"));
      a.append(bouton("Retour", demander(0))); out.push(el("p", "en-v-titre", "Qu'as-tu obtenu ?"));
    } else a.append(bouton("✓ Fait", demander(c.id), "fort", "Ce croisement est fait : noter le résultat"));
    out.push(a);
  }
  if (v.captures.length) out.push(el("p", "", "À capturer, en moyenne : " + v.captures.map(m => m.n + " " + m.nom).join(", ")));
  if (S.message) { const m = el("div", "en-v-msg"); m.append(el("p", "", S.message), bouton("Annuler", () => agir("annuler"))); out.push(m); }
  vise.replaceChildren(...out);
}
/* renommer l'enclos choisi ; vide = nom du jeu */
const nom = document.getElementById("en-nom"), champNom = document.getElementById("en-nom-champ");
document.getElementById("en-renommer").addEventListener("click", () => { if (!S) return; nom.hidden = !nom.hidden; mesurer(); if (nom.hidden) return envoyer("enclos-jeu"); champNom.value = S.enclos[enclos].nom; champNom.focus(); champNom.select(); });
nom.addEventListener("submit", ev => { ev.preventDefault(); nom.hidden = true; agir("nom", { t: champNom.value }); mesurer(); });
/* transparence du fond : les textes restent pleins */
const opacite = document.getElementById("en-opacite"), CLE_OPACITE = "compagnon-enclos-transparence";
const poserOpacite = () => zone.style.setProperty("--plein", 100 - Number(opacite.value) + "%");
opacite.value = localStorage.getItem(CLE_OPACITE) || "35"; poserOpacite();
opacite.addEventListener("input", () => { poserOpacite(); localStorage.setItem(CLE_OPACITE, opacite.value); });
opacite.addEventListener("change", () => envoyer("enclos-jeu"));
function rendre() {
  if (!S) return;
  document.getElementById("en-touche").textContent = S.touche + " ou Échap pour fermer";
  choix.replaceChildren(...S.enclos.map((x, i) => {
    const fini = x.m && x.m.fin <= Date.now(), b = bouton("", () => { enclos = i; fait = 0; nom.hidden = true; localStorage.setItem("compagnon-enclos", i); rendre(); envoyer("enclos-jeu"); }, (i === enclos ? "actif" : "") + (fini ? " fini" : x.m ? " court" : ""));
    b.setAttribute("aria-pressed", String(i === enclos)); b.append(el("span", "", x.nom), el("small", "", x.m ? (fini ? "Terminé" : reste(x.m)) : "libre")); return b;
  }));
  const m = S.enclos[enclos].m, out = [];
  if (m) {
    const fini = m.fin <= Date.now(), j = el("div", "en-jauge"), p = el("i", ""), a = el("div", "en-boutons");
    p.style.width = Math.max(0, Math.min(100, 100 * (Date.now() - m.debut) / Math.max(1, m.fin - m.debut))) + "%"; j.append(p);
    out.push(el("p", "en-titre", m.titre + (m.etape ? " · étape " + m.etape : "")), el("strong", "en-reste", fini ? "Terminé ✓" : reste(m)), j);
    if (m.consigne) out.push(el("p", "en-consigne", m.consigne));
    if (m.bilan && m.bilan.length) { const b = el("div", "en-bilan"); m.bilan.forEach(t => b.append(el("p", "", "• " + t))); out.push(b); }
    if (m.vide) a.append(bouton("J'ai rempli la jauge vide", () => agir("plein"), "large"));
    a.append(bouton(m.suite ? "✓ Fait, étape suivante : " + m.suite : "✓ Fait", () => agir("fait"), "fort large", m.suite ? "Termine cette étape et lance la suivante" : "Termine et libère l'enclos"));
    if (m.xp) a.append(bouton(m.xp === 2 ? "− Expérience" : "+ Expérience", () => agir("xp"), "", "La jauge d'expérience est active aussi dans cet enclos"));
    if (fini) a.append(bouton("Dans 5 min", () => agir("tard")));
    if (m.sonne) a.append(bouton("🔕 Couper", () => agir("taire")));
    if (S.enclos[enclos].retour) a.append(bouton("↩ Étape d'avant", () => agir("retour"), "", "Annule le dernier « Fait »"));
    if (m.suite || !fini) a.append(bouton(fini ? "Retirer" : "Arrêter", () => agir("arreter"))); out.push(a);
  } else {
    if (S.enclos[enclos].retour) out.push(bouton("↩ Étape d'avant", () => agir("retour"), "", "Annule le dernier « Fait »"));
    const r = el("div", "en-duree"), moins = el("div", "en-boutons serre"), v = el("div", "en-boutons serre");
    r.append(bouton("−", () => { duree = Math.max(300, duree - (duree > 3600 ? 1800 : 300)); rendre(); }, "", "Moins"), el("strong", "", temps(duree)), bouton("+", () => { duree = Math.min(3 * 86400, duree + (duree >= 3600 ? 1800 : 300)); rendre(); }, "", "Plus"));
    [900, 1800, 3600, 7200, 14400, 28800].forEach(s => moins.append(bouton(temps(s), () => { duree = s; rendre(); }, s === duree ? "actif" : "")));
    out.push(r, moins, bouton("Lancer l'alarme de " + temps(duree), () => agir("lancer", { s: duree, t: "Alarme de " + temps(duree) }), "fort"));
    out.push(el("p", "en-titre", "Prévenir quand la jauge est vide, remplie à :"));
    S.jauges.forEach(([n, s]) => v.append(bouton(n.toLocaleString("fr-FR"), () => agir("lancer", { s, t: "Jauge de " + n.toLocaleString("fr-FR") }), "", "Vide dans " + temps(s)))); out.push(v);
    if (S.lot.ok) out.push(bouton("Programme du lot (" + S.lot.info + ") · " + S.lot.duree, () => agir("lot"), "", "Première étape : " + S.lot.premiere + ". Réglable dans Élevage → Calculateurs."));
  }
  corps.replaceChildren(...out); rendreVise(); mesurer();
}
function mesurer() { const h = zone.offsetHeight; if (h && h !== hauteur) { hauteur = h; envoyer("enclos-hauteur:" + h); } }
/* les boutons ne sont pas recréés à chaque seconde : un clic en cours serait perdu */
let phase = "";
setInterval(() => {
  if (!S) return;
  const p = S.enclos.map(x => x.m ? (x.m.fin <= Date.now() ? 2 : 1) : 0).join("");
  if (p !== phase) { phase = p; rendre(); return; }
  choix.querySelectorAll("small").forEach((s, i) => { const m = S.enclos[i].m; if (m && m.fin > Date.now()) s.textContent = reste(m); });
  const m = S.enclos[enclos].m, r = corps.querySelector(".en-reste"), i = corps.querySelector(".en-jauge i");
  if (m && r && m.fin > Date.now()) { r.textContent = reste(m); i.style.width = 100 * (Date.now() - m.debut) / Math.max(1, m.fin - m.debut) + "%"; }
}, 1000);
document.getElementById("en-fermer").addEventListener("click", () => envoyer("enclos-fermer"));
document.getElementById("en-poignee").addEventListener("mousedown", e => { if (e.button === 0) envoyer("enclos-deplacer"); });
if (pont) pont.addEventListener("message", ev => { const m = typeof ev.data === "string" ? JSON.parse(ev.data) : ev.data; if (m.type === "enclos") { S = m; appliquerThemePage(m.theme); rendre(); } });
envoyer("enclos-pret");
