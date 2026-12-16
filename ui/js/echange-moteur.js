/* Échanges d'archimonstres : annonces (écriture, lecture) et rapprochement. Utilisé par l'application, par les tests et par le relais Discord (relais/).
   Une annonce = serveur, pseudo en jeu, jour, archimonstres proposés, archimonstres cherchés. Aucun texte libre : rien à modérer. */
const ECHANGE = (() => {
  const LISTE = typeof ARCHIMONSTRES !== "undefined" ? ARCHIMONSTRES : require("./donnees-archimonstres.js");
  const PLACE = new Map(LISTE.map(([id], i) => [id, i])), OCTETS = Math.ceil(LISTE.length / 8);
  const NOMS = new Map(LISTE.map(([id, nom]) => [id, nom]));
  const PREFIXE = "COMPAGNON-ECHANGE:1.";
  const jourDe = t => Math.floor(t / 864e5);
  const nettoyer = t => String(t || "").normalize("NFC").replace(/\s+/g, " ").trim();
  const serveurValide = t => /^\p{L}[\p{L}0-9' -]{1,24}$/u.test(t);
  const pseudoValide = t => /^\p{L}[\p{L}-]{1,24}$/u.test(t);
  const cle = t => nettoyer(t).normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().replace(/[^a-z0-9]/g, "");      // « Tal Kasha » = « tal-kasha »
  const versBase = ids => {
    const o = new Uint8Array(OCTETS);
    ids.forEach(id => { const i = PLACE.get(Number(id)); if (i !== undefined) o[i >> 3] |= 1 << (i & 7); });
    return btoa(String.fromCharCode(...o)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  };
  const deBase = t => {
    const s = atob(t.replace(/-/g, "+").replace(/_/g, "/"));
    if (s.length !== OCTETS) throw new Error("longueur");
    return LISTE.filter((_, i) => s.charCodeAt(i >> 3) >> (i & 7) & 1).map(([id]) => id);
  };
  const enCode = t => encodeURIComponent(nettoyer(t).replace(/ /g, "_"));
  const coder = a => PREFIXE + [enCode(a.serveur), enCode(a.pseudo), a.jour, versBase(a.propose), versBase(a.cherche)].join(".");
  /* Toutes les annonces valides d'un texte collé (une discussion Discord entière convient) */
  function lire(texte, maintenant) {
    const res = [], auj = jourDe(maintenant || Date.now());
    for (const m of String(texte || "").matchAll(/COMPAGNON-ECHANGE:1\.([^\s.`]{1,160})\.([^\s.`]{0,160})\.(\d{5})\.([\w-]{40,60})\.([\w-]{40,60})/g)) {
      try {
        const a = { serveur: nettoyer(decodeURIComponent(m[1]).replace(/_/g, " ")), pseudo: nettoyer(decodeURIComponent(m[2])), jour: Number(m[3]), propose: deBase(m[4]), cherche: deBase(m[5]) };
        if (serveurValide(a.serveur) && (!a.pseudo || pseudoValide(a.pseudo)) && a.jour <= auj + 1 && auj - a.jour <= 60 && (a.propose.length || a.cherche.length)) res.push(a);
      } catch (_) { /* code abîmé : ignoré */ }
      if (res.length >= 200) break;
    }
    return res;
  }
  function enumerer(ids, place) {
    const noms = []; let reste = place;
    for (const id of ids) { const n = NOMS.get(id); if (n.length + 2 > reste) break; noms.push(n); reste -= n.length + 2; }
    const plus = ids.length - noms.length;
    return noms.join(", ") + (plus ? (noms.length ? " et " : "") + plus + (plus > 1 ? " autres" : " autre") : "");
  }
  /* Message lisible par tous, code compris : moins de 2 000 caractères, la limite de Discord */
  function texte(a) {
    const bloc = (titre, ids) => "**" + titre + " (" + ids.length + ")** : " + (ids.length ? enumerer(ids, 600) : "rien");
    return ["**Échange d'archimonstres · serveur " + a.serveur + "**" + (a.pseudo ? "\nEn jeu : **" + a.pseudo + "**" : ""), bloc("Propose", a.propose), bloc("Cherche", a.cherche), "`" + coder(a) + "`"].join("\n");
  }
  /* Échanges possibles entre mon annonce et celles des autres, sur mon serveur seulement ; les échanges dans les deux sens d'abord */
  function rapprocher(moi, annonces) {
    const s = cle(moi.serveur), p = cle(moi.pseudo), donne = new Set(moi.propose), veut = new Set(moi.cherche);
    const ici = annonces.filter(a => cle(a.serveur) === s && !(p && cle(a.pseudo) === p)), sens = x => Math.min(x.recois.length, x.donnes.length);
    return { ailleurs: annonces.filter(a => cle(a.serveur) !== s).length, ici: ici.length,
      echanges: ici.map(a => ({ a, recois: a.propose.filter(i => veut.has(i)), donnes: a.cherche.filter(i => donne.has(i)) })).filter(x => x.recois.length || x.donnes.length)
        .sort((x, y) => sens(y) - sens(x) || y.recois.length - x.recois.length || y.donnes.length - x.donnes.length || y.a.jour - x.a.jour) };
  }
  /* Message privé à coller dans le chat du jeu, assez court pour y tenir */
  function messageJeu(x) {
    const l = ids => enumerer(ids, 60);
    const quoi = x.recois.length && x.donnes.length ? "je t'échange " + l(x.donnes) + " contre " + l(x.recois) : x.recois.length ? "je cherche " + l(x.recois) + " que tu proposes" : "je peux te donner " + l(x.donnes) + " que tu cherches";
    return "/w " + x.a.pseudo + " Salut ! Pour tes archimonstres : " + quoi + ". Ça t'intéresse ?";
  }
  /* Une seule annonce par joueur et par serveur : la plus récente. Au-delà de 60 jours, elles sont oubliées. */
  function ranger(annonces, maintenant) {
    const t = new Map(), auj = jourDe(maintenant || Date.now());
    annonces.forEach(a => {
      if (auj - a.jour > 60) return;
      const k = cle(a.serveur) + "/" + (cle(a.pseudo) || coder(a)), v = t.get(k);
      if (!v || a.jour >= v.jour) t.set(k, a);
    });
    return [...t.values()].sort((a, b) => b.jour - a.jour).slice(0, 200);
  }
  return { LISTE, NOMS, jourDe, nettoyer, cle, serveurValide, pseudoValide, coder, lire, texte, rapprocher, messageJeu, ranger };
})();
if (typeof module !== "undefined") module.exports = ECHANGE;
