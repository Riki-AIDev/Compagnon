/* ═══ Passages bloqués de la carte du monde ═══
   Fond : passages tirés des données du jeu (ency.passages, posés par fonder()) et passages livrés (donnees-passages.js) ; le joueur corrige
   lui-même ce qui ne colle pas (mode « Modifier les passages »).
   Moteur seul (Passages), utilisable dans node et par le relais ; le mode d'édition est dans 49-passages.js.
   En interne, un blocage est un « atome » : "x,y>X,Y" (on ne va pas de la première carte à la seconde) ou "x,y" (carte
   infranchissable). Les modifications locales sont gardées à part des passages livrés (donnees-passages.js) : true = bloqué
   en plus, false = débloqué ; ce qui est devenu identique aux passages livrés disparaît tout seul. */
export const Passages = (() => {
  const ETAGES = ["surface", "sous"], ENTETE = "COMPAGNON-PASSAGES:1";
  const CASE = /^-?\d{1,4},-?\d{1,4}$/;
  const propre = k => k.split(",").map(n => String(Number(n) || 0)).join(",");
  /* une entrée écrite → ses atomes ; null si elle ne veut rien dire (cartes non voisines, texte quelconque) */
  function lireEntree(t) {
    if (typeof t !== "string") return null;
    if (CASE.test(t)) return [propre(t)];
    const m = /^([^|>]+)([|>])([^|>]+)$/.exec(t);
    if (!m || !CASE.test(m[1]) || !CASE.test(m[3])) return null;
    const a = propre(m[1]), b = propre(m[3]), [x, y] = a.split(",").map(Number), [X, Y] = b.split(",").map(Number);
    if (Math.abs(x - X) + Math.abs(y - Y) !== 1) return null;
    return m[2] === "|" ? [a + ">" + b, b + ">" + a] : [a + ">" + b];
  }
  /* des atomes → les entrées les plus courtes, rangées */
  function ecrireEntrees(atomes) {
    const s = new Set(atomes), l = [];
    s.forEach(t => {
      const [a, b] = t.split(">");
      if (!b) l.push(t);
      else if (!s.has(b + ">" + a)) l.push(t);
      else if (a < b) l.push(a + "|" + b);
    });
    const n = t => t.split(/[,|>]/).map(Number);
    return l.sort((p, q) => { const a = n(p), b = n(q); return a[1] - b[1] || a[0] - b[0] || p.length - q.length || (p < q ? -1 : 1); });
  }
  /* { monde: { étage: liste } } → rappelle f(clé « monde|étage », atome) ; renvoie le nombre d'entrées ignorées */
  function parcourir(objet, f) {
    let ignorees = 0;
    Object.entries(objet && typeof objet === "object" ? objet : {}).forEach(([m, etages]) => {
      Object.entries(etages && typeof etages === "object" ? etages : {}).forEach(([e, liste]) => {
        (Array.isArray(liste) ? liste : [liste]).forEach(t => {
          const a = /^\d{1,6}$/.test(m) && ETAGES.includes(e) ? lireEntree(t) : null;
          if (a) a.forEach(x => f(m + "|" + e, x)); else ignorees++;
        });
      });
    });
    return ignorees;
  }
  function ranger(parCle) {                 // Map « monde|étage » → atomes, en objet { monde: { étage: entrées } }
    const o = {};
    [...parCle.keys()].sort((a, b) => parseInt(a, 10) - parseInt(b, 10) || (a < b ? -1 : 1)).forEach(k => {
      const l = ecrireEntrees(parCle.get(k)), [m, e] = k.split("|");
      if (l.length) (o[m] = o[m] || {})[e] = l;
    });
    return o;
  }

  const taille = o => Object.values(o || {}).reduce((n, m) => n + Object.values(m).reduce((p, l) => p + l.length, 0), 0);
  const compte = o => taille(o.bloque) + taille(o.ouvre);
  /* réunit des { bloque, ouvre } en un seul, réécrit proprement ; null si une entrée est illisible ou s'il y en a plus de max */
  function unir(liste, max = Infinity) {
    const r = {}; let mauvaises = 0;
    ["bloque", "ouvre"].forEach(g => {
      const M = new Map();
      liste.forEach(o => { mauvaises += parcourir(o && o[g], (k, a) => { if (!M.has(k)) M.set(k, new Set()); M.get(k).add(a); }); });
      r[g] = ranger(M);
    });
    return mauvaises || compte(r) > max ? null : r;
  }

  function creer(livres, sauve) {
    const base = new Map(), local = new Map(), cache = new Map();
    const dans = (M, k, vide) => { if (!M.has(k)) M.set(k, vide()); return M.get(k); };
    const livre = (k, a) => base.has(k) && base.get(k).has(a);
    let version = 0, groupe = null, passe = [], futur = [];
    parcourir(livres, (k, a) => dans(base, k, () => new Set()).add(a));
    const ecrire = (k, a, v) => {           // v : true, false, ou undefined = comme livré
      const L = dans(local, k, () => new Map());
      if (v === undefined || v === livre(k, a)) L.delete(a); else L.set(a, v);
      cache.delete(k); version++;
    };
    const lireDans = o => {
      let n = parcourir(o && o.bloque, (k, a) => ecrire(k, a, true));
      n += parcourir(o && o.ouvre, (k, a) => ecrire(k, a, false));
      return n;
    };
    if (sauve) lireDans(sauve);
    /* { monde: [entrées] } venu des données du jeu : devient le fond, sous les corrections du joueur ; une correction identique au fond disparaît */
    const fonder = donnees => {
      base.clear(); cache.clear(); version++;
      const poserFond = (k, a) => dans(base, k, () => new Set()).add(a);
      parcourir(livres, poserFond);
      parcourir(Object.fromEntries(Object.entries(donnees || {}).map(([m, l]) => [m, { surface: l }])), poserFond);
      local.forEach((L, k) => L.forEach((v, a) => { if (v === livre(k, a)) L.delete(a); }));
    };

    const murs = (m, e) => {                // blocages en vigueur : livrés + modifications
      const k = m + "|" + e;
      if (!cache.has(k)) {
        const s = new Set(base.get(k) || []);
        (local.get(k) || new Map()).forEach((v, a) => { if (v) s.add(a); else s.delete(a); });
        cache.set(k, s);
      }
      return cache.get(k);
    };
    /* bloquer ou débloquer des atomes ; tout ce qui est fait entre debut() et fin() s'annule d'un coup */
    const poser = (m, e, atomes, bloque) => {
      const k = m + "|" + e, seul = !groupe;
      if (seul) debut();
      atomes.forEach(a => {
        if (murs(m, e).has(a) === bloque) return;
        const L = local.get(k), avant = L ? L.get(a) : undefined;
        ecrire(k, a, bloque);
        groupe.push([k, a, avant, bloque]);
      });
      return seul ? fin() : false;
    };
    function debut() { if (!groupe) groupe = []; }
    function fin() {
      const g = groupe; groupe = null;
      if (!g || !g.length) return false;
      passe.push(g); if (passe.length > 200) passe.shift();
      futur = [];
      return true;
    }
    const ajouter = o => {
      fin(); debut();
      const un = v => (k, a) => { const [m, e] = k.split("|"); poser(m, e, [a], v); };
      const ignorees = parcourir(o.bloque, un(true)) + parcourir(o.ouvre, un(false));
      return { ok: true, change: fin(), ignorees };
    };
    const annuler = () => { fin(); const g = passe.pop(); if (!g) return false; [...g].reverse().forEach(([k, a, v]) => ecrire(k, a, v)); futur.push(g); return true; };
    const retablir = () => { fin(); const g = futur.pop(); if (!g) return false; g.forEach(([k, a, , v]) => ecrire(k, a, v)); passe.push(g); return true; };

    const garder = () => {                  // modifications locales seulement
      const plus = new Map(), moins = new Map();
      local.forEach((L, k) => { plus.set(k, [...L].filter(x => x[1]).map(x => x[0])); moins.set(k, [...L].filter(x => !x[1]).map(x => x[0])); });
      return { bloque: ranger(plus), ouvre: ranger(moins) };
    };
    return {
      fonder, murs, poser, debut, fin, annuler, retablir, garder,
      version: () => version,
      peutAnnuler: () => passe.length > 0, peutRetablir: () => futur.length > 0,
      entrees: (m, e) => ecrireEntrees(murs(m, e)),
      ouverts: (m, e) => ecrireEntrees([...(local.get(m + "|" + e) || [])].filter(x => !x[1]).map(x => x[0])),   // livrés puis débloqués ici
      compter: (m, e) => {
        const c = { murs: 0, sens: 0, cartes: 0 };
        ecrireEntrees(murs(m, e)).forEach(t => { c[t.includes("|") ? "murs" : t.includes(">") ? "sens" : "cartes"]++; });
        return c;
      },
      modifications: () => { const g = garder(); return taille(g.bloque) + taille(g.ouvre); },
      exporter: () => ENTETE + "\n" + JSON.stringify(garder()),
      /* ajoute un export à mes modifications, en une seule action annulable */
      importer: texte => { const o = lireExport(texte); return o ? ajouter(o) : { ok: false }; },
      ajouter,
      /* ce que « o » changerait ici, hors de ce qui est refusé : { bloque, ouvre } */
      propositions: (o, refus) => {
        const non = { bloque: new Set(), ouvre: new Set() }, plus = { bloque: new Map(), ouvre: new Map() };
        ["bloque", "ouvre"].forEach(g => {
          parcourir(refus && refus[g], (k, a) => non[g].add(k + "|" + a));
          parcourir(o && o[g], (k, a) => { if (murs(...k.split("|")).has(a) !== (g === "bloque") && !non[g].has(k + "|" + a)) dans(plus[g], k, () => []).push(a); });
        });
        return { bloque: ranger(plus.bloque), ouvre: ranger(plus.ouvre) };
      },
      /* oublie celles de mes modifications qui ont été refusées ; renvoie true si quelque chose a changé */
      oublier: refus => {
        fin(); debut();
        ["bloque", "ouvre"].forEach(g => parcourir(refus && refus[g], (k, a) => {
          const L = local.get(k); if (L && L.get(a) === (g === "bloque")) { const [m, e] = k.split("|"); poser(m, e, [a], g !== "bloque"); }
        }));
        return fin();
      },
      tout: () => { const M = new Map(); new Set([...base.keys(), ...local.keys()]).forEach(k => M.set(k, murs(...k.split("|")))); return ranger(M); }
    };
  }
  function lireExport(texte) {
    const t = String(texte || "").trim();
    if (!t.startsWith(ENTETE)) return null;
    try { const o = JSON.parse(t.slice(ENTETE.length)); return o && typeof o === "object" && !Array.isArray(o) ? o : null; } catch (_) { return null; }
  }
  /* passages livrés + un export validé = nouvel objet à écrire dans donnees-passages.js */
  function livrer(livres, texte) { const p = creer(livres); if (!p.importer(texte).ok) throw new Error("Export illisible"); return p.tout(); }

  return { creer, livrer, lireEntree, unir, compte };
})();
