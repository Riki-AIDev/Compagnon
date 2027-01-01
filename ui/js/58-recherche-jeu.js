/* ═══ Recherche sur le jeu : la barre (barre.html) envoie le texte, cette page cherche et prépare ce qui s'affiche sous le champ (recherche.js) ═══
   Les petites fenêtres n'affichent que ce qu'elles reçoivent : liste { groupes: [{ t, l: [{ k, nom, info, img, ico }] }], i } ou fiche { fiche: {…} }.
   Une clé « k » (« bestiaire:123 », « outil:chasse », « action:voir »…) revient ici au clic ou avec Entrée. */
const RECH = { texte: "", liste: [], i: 0, pile: [], epingle: false, ouverte: false };
const RECH_OUTILS = [["guide", "💡", "Assistant", "l'étape en cours", "guide"], ["chasse", "🗺️", "Chasse au trésor", "indices et trajet", "tresor indice"], ["dopeuls", "🐉", "Dopeuls", "trajet entre les temples", ""], ["moisson", "🔄", "Éternelle moisson", "archimonstres à capturer", "archimonstre ocre"], ["trous", "🕳️", "Salles à trous", "le bon chemin sur le jeu", ""], ["jour", "🎯", "Ma journée", "les objectifs du jour", "objectif almanax"], ["suivi", "📌", "Suivi d'objectif", "l'avancement en transparence", "mission guilde quete hud"], ["missions", "🛡️", "Lire les missions de guilde", "deux captures, haut et bas", "guilde mission capture"], ["inviter", "👥", "Inviter le groupe", "copier les /invite un par un", "groupe invitation multicompte"], ["hdv", "🏷️", "Prix en HDV", "copier le prix moins 1 kama", "vente undercut"], ["capturer", "📷", "Lire les niveaux", "écran « Combat terminé »", "capture"], ["compagnon", "🏠", "Ouvrir Compagnon", "la fenêtre principale", ""]];
const rechImgs = u => [].concat(u || []).filter(Boolean).flatMap(x => sourcesImage(x));

/* ── Ce qui se cherche ── */
function rechImage(page, id) {
  if (page === "bestiaire") return rechImgs(imagesMonstreEncy(id));
  if (page === "equipements" || page === "objets") { const o = encyObjet(id); return rechImgs(o && o.img); }
  if (page === "panoplies") { const p = (encyRenvois().pieces[id] || [])[0]; return rechImgs(p && bibliothequeEquip.objets[p].img); }
  if (page === "donjons") { const d = referentiel.donjons.find(x => x.id === id); return rechImgs(d && imageDonjon(d)); }
  if (page === "succes") { const s = encyRenvois().succes.get(id); return rechImgs(s && s.img); }
  if (page === "titres") return rechImgs(ency.titres[id].i);
  if (page === "defis") return rechImgs(ency.defis[id].i && "dofus:challenges/" + ency.defis[id].i);
  if (page === "classe") { const c = CLASSES.find(x => x.breed === id); return c ? portraitsClasse(c) : []; }
  if (page === "sort") return rechImgs(classesDonnees.sorts[id].i);
  return [];
}
const RECH_ICO = { bestiaire: "👹", donjons: "🏰", equipements: "🗡️", panoplies: "👗", objets: "▫️", succes: "🏆", titres: "🏷️", defis: "🎯", quetes: "📜", zone: "🧭", zaap: "🌀", sort: "✦", classe: "👤" };
const rechLigne = (page, id, nom, info) => ({ k: page + ":" + id, nom, info: info || "", img: rechImage(page, id), ico: RECH_ICO[page] });
function rechGroupes(texte) {
  const t = norm(texte).trim(), mots = t.split(/\s+/).filter(Boolean), va = n => mots.every(m => norm(n).includes(m));
  const outils = RECH_OUTILS.filter(o => !t || t.length > 1 && va(o[2] + " " + o[4])).map(([k, ico, nom, info]) => ({ k: "outil:" + k, nom, info, ico, img: [] }));
  const out = outils.length ? [{ t: "Outils", l: outils }] : [];
  if (t.length < 2) return out;
  encyChercherPartout(texte).forEach(g => out.push({ t: g.titre, plus: Math.max(0, g.liste.length - 4), l: g.liste.slice(0, 4).map(x => rechLigne(g.page, x.id, x.nom, x.info)) }));
  const tri = l => l.sort((a, b) => (norm(a[1]).startsWith(t) ? 0 : 1) - (norm(b[1]).startsWith(t) ? 0 : 1) || a[1].length - b[1].length).slice(0, 4);
  if (classesDonnees) {
    const c = tri(Object.entries(classesDonnees.classes).filter(([, x]) => va(x.n)).map(([id, x]) => [id, x.n])), s = tri(Object.entries(classesDonnees.sorts).filter(([, x]) => va(x.n)).map(([id, x]) => [id, x.n, (classesDonnees.classes[x.b] || { n: "Sort commun" }).n]));
    if (c.length) out.push({ t: "Classes", l: c.map(([id, n]) => rechLigne("classe", Number(id), n, "sorts et enchaînements")) });
    if (s.length) out.push({ t: "Sorts", l: s.map(([id, n, i]) => rechLigne("sort", id, n, i)) });
  }
  if (ency) {
    const vus = new Set(), z = tri(Object.entries(ency.zones).filter(([, x]) => x[0] && va(x[0]) && !vus.has(x[0]) && vus.add(x[0])).map(([id, x]) => [id, x[0], ency.aires[x[2]] || ""]));
    if (z.length) out.push({ t: "Zones", l: z.map(([id, n, i]) => rechLigne("zone", id, n, i === n ? "" : i)) });
    const za = tri((ency.zaaps || []).map((x, i) => [i, "Zaap " + ((ency.zones[x[3]] || [])[0] || ""), x[1] + "," + x[2] + (x[6] ? " · sortie seulement" : ""), x]).filter(x => va(x[1])));
    if (za.length) out.push({ t: "Zaaps", l: za.map(([id, n, i, x]) => ({ ...rechLigne("zaap", id, n, i), coord: [x[1], x[2]] })) });
  }
  /* un nom exact passe devant : « iop » montre d'abord la classe */
  const exact = g => outils.length && g === out[0] ? 0 : g.l.some(x => norm(x.nom) === t) ? 1 : 2;
  return out.sort((a, b) => exact(a) - exact(b));
}

/* ── Fiches courtes ── */
const rechActions = (...a) => a.filter(Boolean).map(([k, t]) => ({ k: "action:" + k, t }));
const rechRecette = r => r ? [{ t: "Recette" + (r.job ? " · " + r.job + " niv. " + r.niv : ""), l: r.ing.map(([i, q]) => { const o = encyObjet(i); return { ...rechLigne(estEquipement(i) ? "equipements" : "objets", i, o ? o.nom : "Objet", ""), v: "× " + q }; }) }] : [];
const rechQuete = id => { for (const r of referentielQuetes.regions) for (const s of r.succes) { const q = s.quetes.find(x => x.id === id); if (q) return { q, s }; } const q = (referentielQuetes.autres || []).find(x => x.id === id); return q ? { q, s: null } : null; };
const RECH_FICHES = {
  bestiaire(id) {
    const m = ency.monstres[id], g = m.g[Math.floor((m.g.length - 1) / 2)], zones = new Map(), blocs = [];
    m.z.forEach(z => { const x = ency.zones[z]; if (x && x[0] && !zones.has(x[0])) zones.set(x[0], z); });
    if (g) {
      const res = ENCY_ELEMENTS.map((n, i) => [n, g[4 + i]]), min = Math.min(...res.map(r => r[1])), max = Math.max(...res.map(r => r[1]));
      blocs.push({ t: "Niveau " + g[0] + (m.g.length > 1 && niveauxMonstre(m)[0] !== niveauxMonstre(m)[1] ? " (de " + texteNiveaux(niveauxMonstre(m)).slice(5) + ")" : ""), p: [["Vie", nbEncy(g[1]), 0], ["PA", g[2], 1], ["PM", g[3], 23]].map(([n, v, c]) => ({ n, v, i: sourcesImage(imageCarac(c)) })) });
      blocs.push({ t: "Résistances", p: res.map(([n, v], x) => ({ n, v: v + " %", i: sourcesImage(imageCarac(CARAC_ELEMENTS[x])), ton: min < max ? (v === min ? "bon" : v === max ? "mauvais" : "") : "" })) });
    }
    if (zones.size) blocs.push({ t: "Où le trouver", l: [...zones].slice(0, 6).map(([n, z]) => rechLigne("zone", z, n, "")) });
    if (m.d.length) blocs.push({ t: "Butin", l: m.d.slice().sort((a, b) => !!a[3] - !!b[3] || b[2] - a[2]).slice(0, 8).map(([o, , b, c]) => { const x = encyObjet(o); return x && { ...rechLigne(estEquipement(o) ? "equipements" : "objets", o, x.nom, ""), v: texteTaux(b, b, c) }; }).filter(Boolean) });
    return { nom: m.n, sous: [m.b === 2 ? "Boss" : m.b === 1 ? "Mini-boss" : "", ency.races[m.r] || ""].filter(Boolean).join(" · "), blocs };
  },
  objets(id) {
    const o = encyObjet(id), r = bibliothequeRecettes.recettes[id], farm = ency ? encyZonesFarm(id).slice(0, 5) : [], blocs = [];
    if (o.equip) { const e = o.equip, p = e.s && bibliothequeEquip.panos[e.s]; blocs.push({ t: "Effets", x: [...eqListeEffets(e.e, e.a).querySelectorAll("li")].map(x => x.textContent.trim()).slice(0, 24) }); if (p) blocs.push({ t: "Panoplie", l: [rechLigne("panoplies", e.s, p.n, "niv. " + p.l)] }); }
    if (farm.length) blocs.push({ t: "Où la chercher", l: farm.map(z => ({ k: "zone:" + (Object.keys(ency.zones).find(i => ency.zones[i][0] === z.nom) || 0), nom: z.nom, info: z.monstres.slice(0, 3).map(x => x.m.n + " " + texteTaux(x.taux, x.taux, x.cond)).join(", "), ico: "🧭", img: [] })) });
    blocs.push(...rechRecette(r));
    if (!blocs.length) blocs.push({ t: "Où la chercher", x: ["Ni recette ni butin connus : quête, récolte, marchand ou événement."] });
    return { nom: o.nom, sous: [o.type, o.niv ? "niveau " + o.niv : ""].filter(Boolean).join(" · "), blocs, actions: rechActions(r && ["atelier", "+ Atelier"]) };
  },
  panoplies(id) {
    const p = bibliothequeEquip.panos[id], pieces = encyRenvois().pieces[id] || [], n = p.b.map((l, i) => l.length ? i + 1 : 0).filter(Boolean).pop();
    return { nom: p.n, sous: "Niveau " + p.l + " · " + pluriel(pieces.length, "pièce"), blocs: [{ t: "Pièces", l: pieces.map(i => rechLigne("equipements", i, bibliothequeEquip.objets[i].n, "niv. " + bibliothequeEquip.objets[i].l)) }, ...(n ? [{ t: "Bonus à " + n + " pièces", x: [...eqListeEffets(p.b[n - 1]).querySelectorAll("li")].map(x => x.textContent.trim()) }] : [])] };
  },
  donjons(id) {
    const d = referentiel.donjons.find(x => x.id === id), c = guideReperes().coords[id], p = progressionDonjon(d), voulus = d.succes.filter(s => !s.facultatif), reste = voulus.filter(s => !p.coches.has(s.id)), blocs = [];
    encyBoss(id).forEach(b => blocs.push({ t: b.nom, x: [conseilBoss(b)], p: b.res.map(([n, v]) => ({ n, v: v + " %", ton: b.faible.includes(n) ? "bon" : b.fort.includes(n) ? "mauvais" : "" })), l: [rechLigne("bestiaire", b.id, "Fiche du boss", "")] }));
    const cs = conseilsDonjon(id);
    if (cs) { blocs.push({ t: "Conseils", x: [cs.bref] }, ...cs.blocs.map(([t, l]) => ({ t, x: l.map(x => "• " + x) }))); if (cs.ordre.length) blocs.splice(blocs.length - (cs.blocs.length > 2 ? 1 : 0), 0, { t: "🎯 Par qui commencer", l: cs.ordre.map(m => rechLigne("bestiaire", m.id, m.nom, m.t)) }); blocs.push({ t: "", x: [CONSEILS_NOTE] }); }
    if (d.succes.length) {
      const tuile = s => ({ nom: s.nom, detail: [descriptionSucces(s), toursDefi(s)].filter(Boolean).join("\n"), img: rechImgs(succesBossSeul(s) ? imageDonjon(d) : imageSucces(s) || s.img) });
      const titre = "Succès manquants (" + reste.length + " sur " + voulus.length + ")", en = reste.length ? ensembleDonjon(d, reste) : null;
      if (en) blocs.unshift({ t: titre, x: [en.resume + "."] }, ...en.combats.map(c => ({ t: "⚔️ " + c.t, s: c.succes.map(tuile), x: c.notes })), ...(en.pourquoi.length ? [{ t: "Pourquoi les séparer", x: en.pourquoi }] : []));
      else blocs.unshift(reste.length ? { t: titre, s: reste.map(tuile) } : { t: "Succès", x: ["Tous faits ✓"] });
    }
    return { nom: d.nom, sous: "Donjon niveau " + (d.niveauOptimal || d.niveauMin || d.niveau || "?"), coord: c, blocs };
  },
  succes(id) {
    const s = encyRenvois().succes.get(id), suivi = s.quete || s.avis, qs = suivi ? quetesDuSucces(suivi) : [], f = quetesFaites(), blocs = [];
    if (s.desc) blocs.push({ t: "À faire", x: [s.desc] });
    if (s.monstre && !monstresSontSucces(s.monstre)) blocs.push({ t: "Monstres", l: s.monstre.monstres.filter(m => ency && ency.monstres[m.id]).slice(0, 20).map(m => rechLigne("bestiaire", m.id, m.nom || ency.monstres[m.id].n, "")) });
    if (qs.length) blocs.push({ t: "Quêtes (" + qs.filter(q => f[q.id]).length + " sur " + qs.length + ")", l: qs.map(q => ({ ...rechLigne("quetes", q.id, q.nom, ""), v: f[q.id] ? "✓" : "" })) });
    if (s.donjons) blocs.push({ t: "Donjon", l: s.donjons.map(([d]) => rechLigne("donjons", d.id, d.nom, "")) });
    return { nom: s.nom, sous: [s.sous, s.niv ? "niveau " + s.niv : "", succesFait(s) ? "validé ✓" : ""].filter(Boolean).join(" · "), blocs };
  },
  quetes(id) {
    const x = rechQuete(id), q = x.q, d = q.depart, blocs = [], fait = !!quetesFaites()[id];
    if (x.s) blocs.push({ t: "Succès", l: [rechLigne("succes", x.s.id, x.s.nom, "")] });
    return { nom: q.nom, sous: ["Quête", q.niveau ? "niveau " + q.niveau : "", d && d.pnj ? "départ : " + d.pnj : "", fait ? "faite ✓" : ""].filter(Boolean).join(" · "), coord: d && Number.isFinite(d.x) ? [d.x, d.y] : null, blocs, solution: { id, ...sqAvecImages(solutionDetaillee(q)), fait, guide: GUIDES_QUETES[id] || "" }, actions: rechActions(["solution", "Ouvrir à part"], ["quete", fait ? "Annuler la quête" : "Quête faite"]) };
  },
  zone(id) {
    const z = ency.zones[id], l = Object.entries(ency.monstres).filter(([, m]) => m.z.some(i => (ency.zones[i] || [])[0] === z[0]) && !encyAPart(m)), dj = z[1] && referentiel.donjons.find(d => d.id === z[1]), nz = (ency.zaaps || []).find(x => x[3] === Number(id) && !x[6]), blocs = [];
    if (dj) blocs.push({ t: "Donjon", l: [rechLigne("donjons", dj.id, dj.nom, "")] });
    const vus = new Set(), m = l.filter(([, x]) => !vus.has(x.n) && vus.add(x.n));
    if (m.length) blocs.push({ t: "Monstres (" + m.length + ")", l: m.sort((a, b) => niveauxMonstre(a[1])[0] - niveauxMonstre(b[1])[0]).slice(0, 14).map(([i, x]) => rechLigne("bestiaire", i, x.n, texteNiveaux(niveauxMonstre(x)))) });
    return { nom: z[0], sous: ["Zone", ency.aires[z[2]] !== z[0] ? ency.aires[z[2]] : ""].filter(Boolean).join(" · "), coord: nz ? [nz[1], nz[2]] : null, coordNom: "Zaap", blocs };
  },
  titres(id) {
    const t = ency.titres[id], r = encyRenvois(), s = (t.s || []).filter(i => r.succes.has(i)), blocs = [];
    if (s.length) blocs.push({ t: "Donné par le succès", l: s.map(i => rechLigne("succes", i, r.succes.get(i).nom, "")) });
    if (t.o) blocs.push({ t: "Donné par un objet", l: t.o.filter(i => encyObjet(i)).slice(0, 14).map(i => rechLigne(estEquipement(i) ? "equipements" : "objets", i, encyObjet(i).nom, "")) });
    return { nom: t.n, sous: (t.g === "titre" ? "Titre" : "Ornement") + (titreObtenu(t) ? " · obtenu" : ""), blocs };
  },
  defis(id) { const d = ency.defis[id]; return { nom: d.n, sous: "Challenge de combat", blocs: [{ t: "", x: [d.d] }, { t: "Jamais en même temps que", x: [d.x.filter(i => ency.defis[i]).map(i => ency.defis[i].n).join(", ") || "Aucune incompatibilité notée."] }] }; },
  zaap(i) { const x = ency.zaaps[i], f = RECH_FICHES.zone(x[3]); return { ...f, nom: "Zaap " + f.nom, coord: [x[1], x[2]] }; },
  sort(id) {
    const b = classesDonnees, s = b.sorts[id], g = Classes.grade(s, CL.niveau) || s.g[0];
    return { nom: s.n, sous: (b.classes[s.b] || { n: "Sort commun" }).n + " · niveau " + s.g[0].l, blocs: [{ t: "", x: [Classes.propre(s.d)] }, { t: "Lancer", x: [clRappel(g).join(" · ")] }, { t: "Effets", x: g.e.filter(e => e[11]).map(e => [Classes.texteEffet(b, e), ...Classes.precisions(b, e)].filter(Boolean).join(" · ")).filter(Boolean) }] };
  },
  classe(id) { const c = classesDonnees.classes[id]; return { nom: c.n, sous: "Classe", blocs: [{ t: "", x: [Classes.propre(c.j || c.d)] }, ...(Number(id) === CL_BELLAPHONE ? [{ t: "Lignées draconiques", x: LIGNEES.map(l => l.nom + " · alliés : " + l.allies + " · ennemis : " + l.ennemis + " · ultime : " + l.ultime.nom) }] : []), { t: "Rôles", p: c.r.map(([r, v]) => ({ n: classesDonnees.roles[r] || "", v })) }, { t: "Sorts", l: classesDonnees.paires.filter(p => p[0] === Number(id)).flatMap(p => p[1]).map(i => rechLigne("sort", i, classesDonnees.sorts[i].n, "")) }] }; }
};
RECH_FICHES.equipements = RECH_FICHES.objets;

/* ── Échanges avec les petites fenêtres ── */
function rechEnvoyer(charge) { RECH.ouverte = true; envoyer("recherche-sync:" + JSON.stringify({ type: "recherche", theme: document.body.dataset.theme || "ardoise", epingle: RECH.epingle, ...charge })); }
function rechMontrerListe() {
  const g = rechGroupes(RECH.texte); let n = 0;
  RECH.pile = []; RECH.liste = g.flatMap(x => x.l); g.forEach(x => x.l.forEach(y => { y.n = n++; }));
  RECH.i = Math.max(0, Math.min(RECH.i, RECH.liste.length - 1));
  rechEnvoyer({ groupes: g, i: RECH.texte.trim() ? RECH.i : -1, vide: g.length ? "" : (!ency && !encyLu ? "Lecture des données…" : "Rien ne correspond à « " + RECH.texte.trim() + " »."), note: !ency && encyLu ? "Monstres et objets : ouvre une fois l'Encyclopédie dans Compagnon pour les télécharger." : "", reste: RECH.epingle });
}
function rechMontrerFiche() {
  const k = RECH.pile[RECH.pile.length - 1], i = k.indexOf(":"), page = k.slice(0, i), id = Number(k.slice(i + 1));
  let f; try { f = RECH_FICHES[page](id); } catch (e) { journaliser("Recherche sur le jeu, fiche " + k + " : " + e.message); f = { nom: "Fiche indisponible", sous: "", blocs: [{ t: "", x: ["Ouvre-la dans Compagnon."] }] }; }
  RECH.liste = f.blocs.flatMap(b => b.l || []);
  rechEnvoyer({ fiche: { ...f, img: page === "zaap" ? [] : rechImage(page, id), ico: RECH_ICO[page], actions: [...(f.actions || []), { k: "action:voir", t: "Voir dans Compagnon" }] }, reste: true });
}
function rechOuvrir(k) {
  const [page, id] = k.split(":");
  if (page === "outil") { rechFermer(); if (id === "hdv") envoyer("hdv-ouvrir"); else if (id === "suivi") suiviOuvrir(); else if (id === "inviter") ouvrirInviter(); else if (id === "missions") gmLireDebut(); else envoyer("recherche-lancer:" + (id === "capturer" || id === "compagnon" ? "barre-" + id : "barre-outil:" + id)); return; }
  if (!RECH_FICHES[page] || !/^\d+$/.test(id)) return;
  RECH.pile.push(k); rechMontrerFiche();
}
function rechFermer() { RECH.ouverte = RECH.epingle = false; RECH.pile = []; RECH.i = 0; RECH.texte = ""; envoyer("recherche-fermer"); }
function rechRetour() { RECH.pile.pop(); if (RECH.pile.length) rechMontrerFiche(); else rechMontrerListe(); }
function rechAgir(a) {
  if (a === "retour") return rechRetour();
  if (a === "fermer") return rechFermer();
  if (a === "epingler") { RECH.epingle = !RECH.epingle; return RECH.pile.length ? rechMontrerFiche() : rechMontrerListe(); }
  const k = RECH.pile[RECH.pile.length - 1]; if (!k) return;
  const [page, brut] = k.split(":"), id = Number(brut);
  if (a === "atelier") { metiersAjouter(id, 1); return; }
  if (page === "quetes" && /^atelier-\d+$/.test(a)) return solutionAtelier(Number(a.slice(8)), [rechQuete(id).q]);
  if (page === "quetes" && /^pas-\d+$/.test(a)) return sqPoserPas(id, Number(a.slice(4)));
  if (page === "quetes" && /^reprendre-\d+$/.test(a)) { basculerQuete(id, false, null); sqPoserPas(id, Number(a.slice(10))); return rechMontrerFiche(); }
  if (page === "quetes" && /^trajet-\d+$/.test(a)) return sqVoirTrajet(rechQuete(id).q, Number(a.slice(7)));
  if (a === "quete" || a === "solution") {
    const x = rechQuete(id), l = x.s ? quetesDuSucces(x.s) : [x.q];
    if (a === "solution") return ouvrirSolution(x.q, x.s, l);
    basculerQuete(id, !quetesFaites()[id], null); return rechMontrerFiche();
  }
  if (a !== "voir") return;
  if (page === "sort") clOuvrirSort(id);
  else if (page === "classe") { CL.classe = id; aller("classes"); }
  else if (page === "quetes") { const x = rechQuete(id); if (x.s) ouvrirFicheEncy("succes", x.s.id); else return ouvrirSolution(x.q, null, [x.q]); }
  else if (page === "zone" || page === "zaap") { const z = page === "zaap" ? ency.zaaps[id] : (ency.zaaps || []).find(y => y[3] === id && !y[6]); if (z) carteVoir(z[1], z[2], z[0]); else aller("carte"); }
  else ouvrirFicheEncy(page, id);
  envoyer("recherche-lancer:barre-compagnon");
}
function rechRecevoir(m) {
  if (!etatCharge) return;
  if (m.a === "texte") {
    if (!encyDemande) { encyDemande = true; envoyer("encyclopedie-lire"); setTimeout(rechPret, 400); }
    if (!bibliothequeEquip && !equipDemande) { equipDemande = true; envoyer("equipements-lire"); }
    classesLire();
    if (m.v !== RECH.texte) RECH.i = 0;
    RECH.texte = m.v; rechMontrerListe();
  } else if (m.a === "action") { const v = String(m.v); if (v.startsWith("action:")) rechAgir(v.slice(7)); else rechOuvrir(v); }
  else if (m.v === "haut" || m.v === "bas") {
    if (!RECH.liste.length || RECH.pile.length) return;
    RECH.i = (RECH.i + (m.v === "bas" ? 1 : RECH.liste.length - 1)) % RECH.liste.length;
    envoyer("recherche-sync:" + JSON.stringify({ type: "recherche-choix", i: RECH.i, reste: RECH.epingle }));
  } else if (m.v === "entree") { const x = RECH.liste[RECH.i]; if (x && !RECH.pile.length) rechOuvrir(x.k); }
  else if (m.v === "echap") { if (RECH.pile.length) rechRetour(); else rechFermer(); }
}
/* les données arrivent après la première frappe : la liste se complète toute seule */
function rechPret() { if (RECH.ouverte && !RECH.pile.length) { if (ency || encyLu) rechMontrerListe(); else setTimeout(rechPret, 400); } }
