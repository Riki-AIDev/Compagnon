/* Page de Compagnon : le bouton télécharge toujours la dernière version publiée. Sans réponse de GitHub, il garde le lien écrit dans la page. */
(async () => {
  let v;
  try { const r = await fetch("https://api.github.com/repos/Riki-AIDev/Compagnon/releases/latest"); if (!r.ok) return; v = await r.json(); } catch { return; }
  const fichier = (v.assets || []).find(a => /setup\.exe$/.test(a.name)), numero = String(v.tag_name || "").replace(/^v/, "");
  if (fichier) {
    document.querySelectorAll("[data-telecharger]").forEach(a => { a.href = fichier.browser_download_url; });
    document.querySelector("[data-version]").textContent = "Version " + numero;
  }
  // notes de version : une ligne par nouveauté, « Sujet : … » mis en valeur (même découpage que dans l'application)
  const lignes = String(v.body || "").replace(/\r/g, "").split(/\n+/).flatMap((l, i, t) => t.length > 1 ? [l] : l.split(/(?<=[.!?…]) (?=[A-ZÀ-Ý][^.:;()«»]{1,38} : )/)).map(l => l.replace(/^[-•*]\s*/, "").trim()).filter(Boolean);
  if (!lignes.length) return;
  document.querySelector("[data-notes]").replaceChildren(...lignes.map(l => {
    const p = document.createElement("p"), x = l.match(/^([A-ZÀ-Ý][^.:;()«»]{1,38}) : (.+)$/s);
    if (x) { const s = document.createElement("strong"); s.textContent = x[1]; p.append(s, x[2].charAt(0).toUpperCase() + x[2].slice(1)); } else p.textContent = l;
    return p;
  }));
  document.querySelector("[data-numero]").textContent = numero;
  document.querySelector("[data-date]").textContent = "Publiée le " + new Date(v.published_at).toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" });
  document.getElementById("nouveautes").hidden = false;
})();
