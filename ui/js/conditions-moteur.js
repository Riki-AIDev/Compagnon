/* ═══ Conditions pour lancer une quête (texte du jeu : « PL>49&(Qf=12|PO=737) ») ═══
   Utilisable dans node. `lire(critere, ctx)` rend :
     ok       faux = impossible maintenant pour ce personnage, et `manque` dit pourquoi
     camp     faux = réservé à un autre alignement
     avant    groupes de quêtes à finir avant (une par groupe suffit)
     verifier ce que Compagnon ne peut pas savoir (objet possédé, métier, saison…) : à demander au joueur, jamais deviné
   ctx = { niveau, align, camp (0 neutre, 1 Bonta, 2 Brâkmar), breed (0 = classe inconnue), faites, commencee(id), etape(id) → quête, quete(id) → nom,
           classe(breed) → nom, succes(id) → { nom, fait } | null, objet(id) → { nom, eu: vrai | faux | null } }
   Laissés de côté, car ils ne disent rien d'une vraie condition : Pm (être sur la carte), PZ (abonné), BT et Sc (contenu ouvert sur le serveur : des quêtes finies par
   les joueurs les portent), Qa! et Qc (autre quête en cours), DD, DH, DM et PO! (délai avant de la refaire), Qo inconnu (étape d'une autre quête). */
export const ConditionsQuete = (() => {
  const SAISONS = { 228: "Naissance", 252: "Naissance", 229: "Chasse", 254: "Chasse", 230: "Repos", 255: "Repos" }, METIERS = { 41: "Chasseur" };      // Osavane (Osavora)
  const CAMPS = { 1: "bontarien", 2: "brâkmarien" };
  // découpe au premier niveau de parenthèses ; « (a|(b&c)) » est lu jusqu'au bout
  const couper = (s, sep) => { const l = []; let prof = 0, cur = ""; for (const ch of s) { if (ch === "(") prof++; if (ch === ")") prof--; if (ch === sep && !prof) { l.push(cur); cur = ""; } else cur += ch; } l.push(cur); return l; };
  const nu = s => { s = s.trim(); for (;;) { if (s[0] !== "(") return s; let prof = 0, i = 0; for (; i < s.length; i++) { if (s[i] === "(") prof++; else if (s[i] === ")" && !--prof) break; } if (i !== s.length - 1) return s; s = s.slice(1, -1).trim(); } };
  const compare = (v, op, n) => op === ">" ? v > n : op === "<" ? v < n : op === "!" ? v !== n : v === n;
  const rien = () => ({ ok: true, camp: true, avant: [], verifier: [], manque: [] });
  const non = (manque, camp) => ({ ...rien(), ok: false, camp: camp !== false, manque: manque ? [manque] : [] });
  const doute = t => ({ ...rien(), verifier: [t] });
  const technique = nom => !nom || /^Quête \d+ objet|^Marqueur/i.test(nom);

  function simple(x, c) {
    const m = x.match(/^([A-Za-z]{2})([=!<>E])(.+)$/);
    if (!m) return rien();
    const [, k, op, v] = m, n = parseInt(v, 10), p = v.split(",").map(Number);
    if (k === "Qf" && op === "!") return c.faites[n] ? non("impossible une fois « " + (c.quete(n) || "une autre quête") + " » terminée") : rien();
    if ((k === "Qf" || k === "Qa") && op === "=" || k === "QF" && op === ">") return k === "Qa" && c.commencee(n) ? rien() : { ...rien(), avant: [[n]] };
    if (k === "Qo" && op !== "!") { const id = c.etape(n); return id ? { ...rien(), avant: [[id]] } : rien(); }
    if (k === "PL") return compare(c.niveau, op, n) ? rien() : non(op === "<" ? "niveau " + (n - 1) + " au plus" : "niveau " + (op === ">" ? n + 1 : n));
    if (k === "Pa") return compare(c.align, op, n) ? rien() : non("alignement niveau " + (op === ">" ? n + 1 : n));
    if (k === "Ps") return compare(c.camp, op, n) ? rien() : non(op === "!" ? "ne pas être " + (CAMPS[n] || "aligné") : "être " + (CAMPS[n] || "aligné"), false);
    if (k === "PG") return !c.breed || compare(c.breed, op, n) ? rien() : non("réservée à la classe " + c.classe(n));
    if (k === "OA") { const s = c.succes(n); return !s ? doute("avoir le succès n° " + n) : s.fait ? rien() : non("il faut le succès « " + s.nom + " »"); }
    if (k === "PO" && (op === "=" || op === ">")) {
      const o = c.objet(n), qte = op === ">" ? (p[1] || 0) + 1 : 1;
      if (o.eu && qte === 1) return rien();
      if (technique(o.nom)) return doute("avoir obtenu un objet au cours d'une autre quête");
      return o.eu === false ? non("il faut posséder « " + o.nom + " »") : doute("avoir " + (qte > 1 ? qte + " × " : "") + "« " + o.nom + " »" + (qte > 1 ? "" : " sur toi"));
    }
    if (k === "PO" && op === "E") { const o = c.objet(n); return doute(technique(o.nom) ? "porter un objet précis" : "porter « " + o.nom + " »"); }
    if ((k === "PJ" || k === "Pj") && op === ">") return doute((v[0] === "a" ? "un métier" : "le métier " + (METIERS[p[0]] || "n° " + p[0])) + " au niveau " + (p[1] + 1));
    if (k === "WE" && op === "=") return doute(SAISONS[n] ? "saison en cours dans l'Osavane : " + SAISONS[n] : "un événement du jeu en cours");
    if (k === "SH") return doute("elle ne se lance qu'à certaines heures du jeu");
    if (k === "HA") return doute("une condition du jeu que Compagnon ne sait pas lire");
    return rien();
  }
  const unir = l => ({ ok: l.every(r => r.ok), camp: l.every(r => r.camp), avant: l.flatMap(r => r.avant), verifier: [...new Set(l.flatMap(r => r.verifier))], manque: [...new Set(l.flatMap(r => r.manque))] });
  function choix(l, c) {
    const bons = l.filter(r => r.ok);
    if (!bons.length) return { ...non([...new Set(l.flatMap(r => r.manque.slice(0, 1)))].join(" ou ")), camp: l.some(r => r.camp) };
    const reste = r => r.avant.filter(g => !g.some(id => c.faites[id])), pret = bons.filter(r => !reste(r).length);
    if (pret.some(r => !r.verifier.length)) return rien();
    if (pret.length) return doute([...new Set(pret.map(r => r.verifier.join(" et ")))].join(" ou "));
    return { ...rien(), avant: [bons.flatMap(r => reste(r)[0])], verifier: bons.length === 1 ? bons[0].verifier : [] };
  }
  function lireUn(s, c) {
    s = nu(s); if (!s) return rien();
    const et = couper(s, "&"); if (et.length > 1) return unir(et.map(x => lireUn(x, c)));
    const ou = couper(s, "|"); if (ou.length > 1) return choix(ou.map(x => lireUn(x, c)), c);
    return simple(s, c);
  }
  return { lire: (critere, c) => lireUn(String(critere || ""), c) };
})();
