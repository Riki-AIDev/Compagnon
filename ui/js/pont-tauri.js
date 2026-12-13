"use strict";

/* ═══ Pont avec la version Tauri ═══
   Dans la version Tauri, ce fichier fournit window.pontCompagnon, qui imite window.chrome.webview
   (postMessage / addEventListener("message")) : l'interface parle à Rust exactement comme elle parlait à AutoHotkey.
   Dans la version AutoHotkey, window.__TAURI__ n'existe pas et ce fichier ne fait rien. */
(function () {
  const T = window.__TAURI__;
  if (!T || !T.core) return;

  const ecouteurs = [];
  let file = Promise.resolve();      // les messages partent un par un, dans l'ordre (une sauvegarde ne doit jamais en doubler une autre)
  const canal = new T.core.Channel();
  canal.onmessage = texte => {
    const e = { data: texte };
    ecouteurs.slice().forEach(f => { try { f(e); } catch (err) { console.error(err); } });
  };
  const connexion = T.core.invoke("connecter", { canal });

  function envoyer(texte) {
    file = file
      .then(() => connexion)
      .then(() => T.core.invoke("message", { msg: String(texte) }))
      .catch(err => console.error("Compagnon : message non transmis", err));
  }

  window.pontCompagnon = {
    postMessage: envoyer,
    addEventListener(type, f) { if (type === "message") ecouteurs.push(f); },
    removeEventListener(type, f) { const i = ecouteurs.indexOf(f); if (i >= 0) ecouteurs.splice(i, 1); }
  };
})();

/* Images gardées sur le PC (dossier assets de Compagnon), servies par Rust */
if (window.__TAURI__) window.RACINE_ASSETS = "http://assets.localhost/";
