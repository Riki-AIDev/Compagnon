/* Fenêtre transparente sur le jeu : dessine le chemin reçu de la fenêtre « Salles à trous ».
   Modes : jeu (les clics traversent), placer (déplacer et agrandir), modifier (cliquer les cases). */
(function () {
  "use strict";
  const pont = window.pontCompagnon, envoyer = t => { if (pont) pont.postMessage(t); };
  const plan = document.getElementById("plan"), cadre = document.getElementById("cadre"), poignee = document.getElementById("poignee"), coin = document.getElementById("coin"), fini = document.getElementById("fini");
  let mode = "jeu";
  function montrer(e) {
    mode = e.mode;
    plan.replaceChildren(SalleTrous.dessiner(Object.assign({}, e, { grille: mode !== "jeu" }), mode === "modifier" ? c => envoyer("hud-clic:" + c) : null));
    cadre.hidden = mode === "jeu"; coin.hidden = mode !== "placer";
    poignee.textContent = mode === "placer" ? "⠿ Glisse pour placer la grille sur les cases du jeu" : "Clique sur les cases · les clics ne vont pas au jeu";
    poignee.style.cursor = mode === "placer" ? "move" : "default";
  }
  poignee.addEventListener("mousedown", e => { if (mode === "placer" && e.button === 0) { e.preventDefault(); envoyer("hud-deplacer"); } });
  fini.addEventListener("click", () => envoyer("hud-fini"));
  coin.addEventListener("pointerdown", e => {
    const x0 = e.screenX, l0 = innerWidth; let dernier = 0;
    coin.setPointerCapture(e.pointerId);
    const bouge = ev => { const t = Date.now(); if (t - dernier < 30) return; dernier = t; envoyer("hud-taille:" + Math.round((l0 + ev.screenX - x0) * devicePixelRatio)); };
    coin.addEventListener("pointermove", bouge);
    coin.addEventListener("pointerup", ev => { coin.removeEventListener("pointermove", bouge); dernier = 0; bouge(ev); }, { once: true });
  });
  if (pont) pont.addEventListener("message", e => { let m; try { m = JSON.parse(e.data); } catch (_) { return; } if (m.type === "hud") montrer(m); });
  envoyer("hud-pret");
})();
