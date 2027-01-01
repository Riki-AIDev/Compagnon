/* Fenêtre détachée « Solution de quête » : affiche la solution complète d'une quête, permet de passer à la quête suivante
   du succès et de la valider. Les données arrivent de la fenêtre principale (via Rust) ; rien n'est lu dans le jeu. */
import { appliquerThemePage, liensQuete } from "../commun.js";
import { corpsQuete, marquerPas, dialogues, demanderDialogues } from "../solution-corps.js";

const pont = window.pontCompagnon || (window.chrome && window.chrome.webview);
const envoyer = t => { if (pont) pont.postMessage(t); };
appliquerThemePage(new URLSearchParams(location.search).get("theme") || "ardoise");

let donnees = null;        // { succes, quetes: [...], index, faits: { id: true } }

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
  liens.replaceChildren(liensQuete(q.guide, envoyer, true));
  [["suivre", "⧉ Suivre sur le jeu", "L'avancement de cette quête dans une petite fenêtre transparente"], ["signaler", "⚑ Signaler ou proposer", "Prévenir l'auteur de Compagnon que cette solution est fausse ou incomplète, avec des captures si tu veux"]].filter(x => x[0] !== "suivre" || q.suivi).forEach(([outil, texte, titre]) => {
    const b = document.createElement("button"); b.type = "button"; b.className = "sol-outil"; b.textContent = texte; b.title = titre;
    b.addEventListener("click", () => envoyer("outil-action:" + JSON.stringify({ outil, id: q.id }))); liens.append(b);
  });
  if (q.outil) {                                                           // outil propre à la quête : aide au combat, suivi…
    const b = document.createElement("button"); b.type = "button"; b.className = "sol-outil"; b.textContent = q.outil;
    b.addEventListener("click", () => envoyer("outil-action:" + JSON.stringify({ outil: "quete", id: q.id }))); liens.append(b);
  }
  demanderDialogues(q.id, envoyer);
  const corps = document.getElementById("sol-corps");
  corps.replaceChildren(corpsQuete({ ...q, fait }, { atelier: id => envoyer("outil-action:" + JSON.stringify({ outil: "solution", id })), cocher: n => cocher(q, n), carte: n => envoyer("outil-action:" + JSON.stringify({ outil: "trajet", id: q.id, n })) }));
  corps.scrollTop = 0;
  piedDePage();
}
function piedDePage() {
  const q = donnees.quetes[donnees.index], fait = !!donnees.faits[q.id];
  document.getElementById("sol-prec").disabled = donnees.index <= 0;
  document.getElementById("sol-suiv").disabled = donnees.index >= donnees.quetes.length - 1;
  const bv = document.getElementById("sol-valider");
  bv.textContent = fait ? "Quête validée ✓ (annuler)" : "Valider la quête";
  bv.classList.toggle("fait", fait);
}

/* n objectifs faits : le dernier valide la quête ; en décocher un dans une quête validée la rouvre */
function cocher(q, n) {
  const total = q.etapes.reduce((s, e) => s + (e.objectifs || []).length, 0), fait = !!donnees.faits[q.id];
  if (n >= total) { if (!fait) document.getElementById("sol-valider").click(); return; }
  q.pas = n;
  if (fait) { delete donnees.faits[q.id]; envoyer("solution-valider:" + q.id + ":0"); }
  envoyer("outil-action:" + JSON.stringify({ outil: "pas", id: q.id, n }));
  majCoches();
}
function majCoches() {                                         // sans redessiner ni bouger la page
  const q = donnees.quetes[donnees.index], fait = !!donnees.faits[q.id];
  marquerPas(document.getElementById("sol-corps"), q.pas || 0, fait); piedDePage();
  document.getElementById("sol-infos").textContent = document.getElementById("sol-infos").textContent.replace(/(?:Validée ✓|À faire)$/, fait ? "Validée ✓" : "À faire");
}
document.getElementById("sol-prec").addEventListener("click", () => { if (donnees && donnees.index > 0) { donnees.index--; afficher(); } });
document.getElementById("sol-suiv").addEventListener("click", () => { if (donnees && donnees.index < donnees.quetes.length - 1) { donnees.index++; afficher(); } });
document.getElementById("sol-valider").addEventListener("click", () => {
  if (!donnees) return;
  const q = donnees.quetes[donnees.index];
  const fait = !donnees.faits[q.id];
  // cocher une quête coche aussi celles qui la précèdent (comme dans la fenêtre principale)
  if (fait) donnees.quetes.slice(0, donnees.index + 1).forEach(x => { donnees.faits[x.id] = true; }); else delete donnees.faits[q.id];
  q.pas = 0;
  majCoches();
  envoyer("solution-valider:" + q.id + ":" + (fait ? "1" : "0"));
});

if (pont) pont.addEventListener("message", e => {
  let msg; try { msg = JSON.parse(e.data); } catch (_) { return; }
  if (msg.type === "faits" && donnees) { donnees.faits = msg.faits || {}; donnees.quetes.forEach(q => { q.pas = (msg.pas || {})[q.id] || 0; }); majCoches(); return; }
  if (msg.type === "quete-dialogues") {
    if (msg.erreur) dialogues.delete(msg.id); else dialogues.set(msg.id, msg);
    if (donnees && donnees.quetes[donnees.index].id === msg.id && !msg.erreur) { const c = document.getElementById("sol-corps"), y = c.scrollTop; afficher(); c.scrollTop = y; }
    return;
  }
  if (msg.type === "theme") { appliquerThemePage(msg.id); return; }
  if (Array.isArray(msg.quetes)) {                       // nouvelle quête à afficher
    if (msg.theme) appliquerThemePage(msg.theme);
    donnees = { succes: msg.succes || "", quetes: msg.quetes, index: Math.min(Math.max(0, msg.index | 0), msg.quetes.length - 1), faits: msg.faits || {} };
    afficher();
  }
});
envoyer("solution-pret");
