/* Pastille de capture posée sur le jeu (pastille.html). */
(function () {
  "use strict";
  const pont = window.pontCompagnon || (window.chrome && window.chrome.webview);
  const envoyer = t => { if (pont) pont.postMessage(t); };
  const bouton = document.getElementById("capturer");
  document.getElementById("poignee").addEventListener("mousedown", e => { if (e.button === 0) envoyer("pastille-deplacer"); });
  bouton.addEventListener("click", () => {
    bouton.disabled = true;
    envoyer("pastille-capturer");
    setTimeout(() => { bouton.disabled = false; }, 2500);
  });
  document.getElementById("fermer").addEventListener("click", () => envoyer("pastille-fermer"));
})();
