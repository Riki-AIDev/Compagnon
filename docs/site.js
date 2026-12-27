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
})();

/* Tour de l'appli : un onglet par page ; sans JavaScript, toutes les pages se suivent */
(() => {
  const onglets = [...document.querySelectorAll('.visite-menu [role="tab"]')];
  if (!onglets.length) return;
  document.documentElement.classList.add("js");
  const choisir = (o, focus) => {
    onglets.forEach(x => { const oui = x === o; x.setAttribute("aria-selected", String(oui)); x.tabIndex = oui ? 0 : -1; document.getElementById(x.getAttribute("aria-controls")).hidden = !oui; });
    if (focus) o.focus();
  };
  onglets.forEach((o, i) => {
    o.addEventListener("click", () => choisir(o));
    o.addEventListener("keydown", e => {
      const n = { ArrowDown: i + 1, ArrowRight: i + 1, ArrowUp: i - 1, ArrowLeft: i - 1, Home: 0, End: onglets.length - 1 }[e.key];
      if (n === undefined) return;
      e.preventDefault(); choisir(onglets[(n + onglets.length) % onglets.length], true);
    });
  });
  choisir(onglets[0]);
})();
