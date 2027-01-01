/* Rapports des joueurs (erreur à corriger, ajout à proposer) : catégories, champs, contrôles et mise en forme.
   Utilisé par l'application, par les tests et par le relais (relais/relais.mjs), qui refait lui-même tous les contrôles. */
export const RAPPORT = (() => {
  /* catégorie : [nom, exemple d'erreur, exemple d'ajout] */
  const CATS = {
    chasse: ["Chasse au trésor", "Par exemple : Compagnon m'envoie en [4,-18], mais l'indice est deux cartes plus loin.", "Facultatif : une précision utile, par exemple où se trouve l'indice sur la carte."],
    quete: ["Quête", "Par exemple : l'étape 3 se fait maintenant en [4,-18], et il faut 2 bois de frêne.", "Par exemple : à l'étape 2, le PNJ est au premier étage de la taverne."],
    donjon: ["Donjon", "Par exemple : ce succès ne peut pas se faire avec l'autre.", "Par exemple : un conseil ou un sort du boss qui manque."],
    monstre: ["Monstre", "Par exemple : ce monstre n'apparaît plus dans cette zone.", "Par exemple : on le trouve aussi dans une autre zone."],
    objet: ["Objet ou ressource", "Par exemple : cette ressource ne tombe plus sur ce monstre.", "Par exemple : une autre façon de l'obtenir, ou ce que donne un cadeau."],
    equipement: ["Équipement ou panoplie", "Par exemple : le bonus à 3 pièces n'est pas le bon.", "Par exemple : une information qui manque sur la fiche."],
    succes: ["Succès ou titre", "Par exemple : la condition n'est pas la bonne.", "Par exemple : comment obtenir ce succès."],
    carte: ["Carte et récoltes", "Par exemple : il n'y a plus de frêne ici, ou ce passage est bloqué.", "Par exemple : un point de récolte ou un passage qui manque."],
    metier: ["Métiers, forgemagie et élevage", "Par exemple : cette recette a changé.", "Par exemple : un calcul ou une information qui manque."],
    assistant: ["Conseil de l'Assistant", "Par exemple : je ne peux pas encore faire cette quête.", "Par exemple : un conseil qu'il devrait donner."],
    appli: ["Problème de l'application", "Explique ce que tu as fait, ce qui s'est passé et ce que tu attendais.", "Décris l'idée et à quoi elle te servirait."],
    autre: ["Autre", "Explique ce qui est faux.", "Explique ce que tu proposes."]
  };
  const GENRES = { erreur: "Erreur à corriger", ajout: "Ajout proposé" };
  const MAX_TEXTE = 1000, MAX_CAPTURES = 3, MAX_IMAGE = 1.6e6, COTE = 4000;
  const POSITION = ["chasse", "quete", "carte"];                                // catégories où une position a un sens
  const indice = r => r.cat === "chasse" && r.genre === "ajout";                // un indice proposé : tout est exigé
  /* nom de chaque capture attendue ; les deux premières sont obligatoires pour un indice */
  const captures = r => indice(r) ? ["Panneau de chasse", "Jeu avec l'indice visible", "Autre capture"] : ["Capture 1", "Capture 2", "Capture 3"];
  const obligatoires = r => indice(r) ? 2 : 0;
  const entier = v => Number.isInteger(v) && Math.abs(v) <= 200;
  /* « -24,-36 », « [-24, -36] » ou « /travel -24,-36 » → [x, y] ; "" → null ; sinon undefined */
  function position(t) {
    if (!String(t || "").trim()) return null;
    const m = String(t).match(/^\s*(?:\/travel\s+)?\[?\s*(-?\d{1,3})\s*[,; ]\s*(-?\d{1,3})\s*\]?\s*$/i), p = m && [Number(m[1]), Number(m[2])];
    return p && p.every(entier) ? p : undefined;
  }
  /* ce qui empêche l'envoi, ou "" ; presentes[i] = la capture i est fournie */
  function probleme(r, presentes) {
    if (!r || !Object.hasOwn(GENRES, String(r.genre)) || !Object.hasOwn(CATS, String(r.cat))) return "Choisis une catégorie.";
    if (!/^\d+(\.\d+){1,3}$/.test(String(r.version))) return "Version non reconnue.";
    if (r.pos != null && !(Array.isArray(r.pos) && r.pos.length === 2 && r.pos.every(entier))) return "Écris la position comme ceci : -24,-36.";
    for (const c of ["texte", "sujet", "indice"]) if (r[c] != null && typeof r[c] !== "string") return "Message non reconnu.";
    const texte = (r.texte || "").trim();
    if (texte.length > MAX_TEXTE) return "Ton message est trop long.";
    if ((r.sujet || "").length > 160 || (r.indice || "").length > 80) return "Message non reconnu.";
    if (indice(r)) {
      if (!r.indice) return "Choisis le nom de l'indice dans la liste.";
      if (!r.pos) return "Écris la position où l'indice a été validé.";
      const manque = captures(r).findIndex((_, i) => i < 2 && !presentes[i]);
      return manque < 0 ? "" : "Il manque la capture « " + captures(r)[manque] + " ».";
    }
    return texte.length < 10 ? "Explique en quelques mots de quoi il s'agit." : "";
  }
  /* le texte exact du rapport, montré au joueur avant l'envoi puis posté tel quel */
  function texte(r, presentes) {
    const noms = captures(r).filter((_, i) => presentes[i]);
    return [
      "RAPPORT COMPAGNON · " + GENRES[r.genre], "Catégorie : " + CATS[r.cat][0],
      r.sujet ? "Sujet : " + r.sujet : "", r.indice ? "Indice : " + r.indice : "", r.pos ? "Position : [" + r.pos.join(",") + "]" : "",
      "Version : " + r.version, noms.length ? "Captures : " + noms.join(", ") : "", (r.texte || "").trim() ? "\n" + r.texte.trim() : ""
    ].filter(Boolean).join("\n");
  }
  /* vraie image PNG ou JPEG, de taille raisonnable : rend son extension, sinon "" */
  function image(o) {
    if (!o || o.length < 100 || o.length > MAX_IMAGE) return "";
    const u16 = i => o[i] * 256 + o[i + 1], bon = (l, h) => l >= 20 && h >= 20 && l <= COTE && h <= COTE;
    if ([137, 80, 78, 71, 13, 10, 26, 10].every((v, i) => o[i] === v)) return String.fromCharCode(...o.slice(12, 16)) === "IHDR" && !u16(16) && !u16(20) && bon(u16(18), u16(22)) ? "png" : "";
    if (o[0] !== 0xff || o[1] !== 0xd8) return "";
    for (let i = 2; i + 9 < o.length && o[i] === 0xff;) {
      const m = o[i + 1];
      if (m >= 0xc0 && m <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(m)) return bon(u16(i + 7), u16(i + 5)) ? "jpg" : "";
      i += 2 + u16(i + 2);
    }
    return "";
  }
  return { CATS, GENRES, MAX_TEXTE, MAX_CAPTURES, MAX_IMAGE, POSITION, indice, captures, obligatoires, position, probleme, texte, image };
})();
