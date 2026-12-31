/* ═══ État de l'application (tout ce qui est sauvegardé) ═══ */
let reglages = { quotidien: "07:00", hebdoJour: 2, hebdoHeure: "10:00", almanaxHeure: "00:00", langue: "fr" };
let etat = etatParDefaut();

function etatParDefaut() {
  return {
    version: 1,
    groupe: [{ id: uid(), nom: "Personnage 1", niveau: 1 }],       // un seul, à remplir pendant la visite ; les autres s'ajoutent
    objectifs: [],              // objectifs par personnage (04-objectifs.js) : la page propose des modèles
    objVue: { filtre: "jour", masquer: false, cal: false, cats: [], replies: {} },
    objJours: {},
    almanax: { fait: "", cache: {}, icones: {} },
    resets: { quotidien: "", hebdo: "" },
    progression: {},            // progression de chaque personnage (donjons, quêtes, monstres, avis), par identifiant
    referenceId: "",
    presents: null,
    historique: [],
    theme: "ardoise",
    conseiller: { categorie: "", actif: {} },
    evenements: {},
    presentationFaite: false,
    notifications: { actif: true, recapHebdo: { actif: false, jour: 1, heure: "18:00" }, envoyes: {} }
  };
}

let minuteurSauvegarde = null;
function sauver() {
  clearTimeout(minuteurSauvegarde);
  minuteurSauvegarde = setTimeout(sauverMaintenant, 300);
  if (typeof majAccueil === "function") majAccueil();          // l'accueil résume tout le reste
  if (typeof suiviSync === "function") suiviSync();               // suivi posé sur le jeu (69-suivi-jeu.js)
  if (typeof objSurSauvegarde === "function") objSurSauvegarde();   // page Objectifs et petite fenêtre « Ma journée » (offrande, trousseau…)
}
let etatCharge = false;                  // rien n'est enregistré tant que la progression n'a pas été lue : un démarrage raté n'écrase jamais le journal
function sauverMaintenant() {
  clearTimeout(minuteurSauvegarde);
  if (!etatCharge) return;
  if (typeof noterGroupe === "function") noterGroupe();
  propagerProgression(); hcSurveiller();
  envoyer("sauver:" + JSON.stringify(etat));
}
window.addEventListener("beforeunload", sauverMaintenant);

/* ═══ Progression par personnage ═══
   Chaque personnage a sa propre progression (donjons, quêtes, succès de monstres, avis de recherche).
   On joue avec le personnage sélectionné (Assistant › personnage de référence, par défaut le niveau le plus bas) :
   ce qu'il valide est aussi validé pour les personnages présents qui ne l'avaient pas encore fait : ceux de niveau égal ou supérieur,
   ou ceux choisis dans « Qui joue avec toi ? » (etat.presents, voir 34-groupe-present.js). Une annulation ne concerne que lui. Au niveau 200, le niveau Oméga départage. Les objectifs restent communs à tout le groupe. */
const MAX_PERSOS = 8;
const objetSimple = x => x && typeof x === "object" && !Array.isArray(x) ? x : {};
function nettoyerProgression(p) {
  const o = objetSimple(p), m = objetSimple(o.monstresSucces);
  return { donjons: objetSimple(o.donjons), quetes: objetSimple(o.quetes), monstresSucces: { faits: objetSimple(m.faits), coches: objetSimple(m.coches) }, fragmentsFaits: objetSimple(o.fragmentsFaits), succes: objetSimple(o.succes) };
}
function lireProgression(charge) {
  const res = {};
  if (charge.progression && typeof charge.progression === "object") {
    Object.keys(charge.progression).forEach(id => { res[id] = nettoyerProgression(charge.progression[id]); });
    return res;
  }
  // avant la 2.1.0, une seule progression pour tout le groupe : elle est recopiée pour chaque personnage
  const commune = JSON.stringify(nettoyerProgression(charge));
  etat.groupe.forEach(p => { res[p.id] = JSON.parse(commune); });
  return res;
}
function progressionDe(id) {
  if (!etat.progression || typeof etat.progression !== "object") etat.progression = {};
  if (!etat.progression[id]) etat.progression[id] = nettoyerProgression(null);
  return etat.progression[id];
}
const ID_SANS_GROUPE = "sans-personnage";
function progActive() { const r = persoReference(); return progressionDe(r ? r.id : ID_SANS_GROUPE); }
const niveauPerso = p => p ? (Number(p.niveau) || 0) + (Number(p.niveau) >= 200 ? Number(p.omega) || 0 : 0) : 0;   // Oméga au-delà de 200
function niveauReference() { const r = persoReference(); return r ? Number(r.niveau) || 0 : 0; }
// Report des validations : on compare la progression du personnage actif à son état lors du dernier enregistrement
// et on ajoute ce qui est nouveau aux personnages présents (sans rien retirer).
let instantaneProgression = { id: "", json: "" };
function nouveautesProgression(avant, apres, chemin, out) {
  if (Array.isArray(apres)) {
    const vus = new Set(Array.isArray(avant) ? avant : []);
    apres.forEach(x => { if (!vus.has(x)) out.push({ chemin, element: x }); });
  } else if (apres && typeof apres === "object") {
    const a = objetSimple(avant);
    Object.keys(apres).forEach(k => nouveautesProgression(a[k], apres[k], chemin.concat(k), out));
  } else if (apres && !avant) out.push({ chemin, valeur: apres });
  return out;
}
/* Le groupe choisi ne vaut que si le personnage qui valide en fait partie : sinon il joue seul */
function recoitValidation(source, p) {
  if (!source || p.id === source.id) return false;
  return etat.presents ? etat.presents.includes(source.id) && etat.presents.includes(p.id) : niveauPerso(p) >= niveauPerso(source);
}
/* Renvoie vrai si le personnage ne l'avait pas déjà */
function appliquerNouveaute(cible, n) {
  let o = cible;
  n.chemin.slice(0, -1).forEach(k => { if (!o[k] || typeof o[k] !== "object" || Array.isArray(o[k])) o[k] = {}; o = o[k]; });
  const k = n.chemin[n.chemin.length - 1];
  if ("element" in n) { if (!Array.isArray(o[k])) o[k] = []; if (o[k].includes(n.element)) return false; o[k].push(n.element); return true; }
  if (o[k]) return false;
  o[k] = n.valeur;
  return true;
}
function retirerNouveaute(cible, n) {
  let o = cible;
  for (const k of n.chemin.slice(0, -1)) { o = o && o[k]; }
  const k = n.chemin[n.chemin.length - 1];
  if (!o) return;
  if ("element" in n) { if (Array.isArray(o[k])) o[k] = o[k].filter(x => x !== n.element); } else delete o[k];
}
function propagerProgression() {
  if (!etat.progression || typeof etat.progression !== "object") etat.progression = {};
  const ids = new Set(etat.groupe.map(p => p.id));
  Object.keys(etat.progression).forEach(id => { if (!ids.has(id) && id !== ID_SANS_GROUPE) delete etat.progression[id]; });   // personnage supprimé
  const source = instantaneProgression.id;
  if (source && etat.progression[source] && typeof lierMonstres === "function") lierMonstres(JSON.parse(instantaneProgression.json || "{}"), etat.progression[source]);
  if (source && ids.has(source) && etat.progression[source]) {
    const json = JSON.stringify(etat.progression[source]);
    if (json !== instantaneProgression.json) {
      const ajouts = nouveautesProgression(JSON.parse(instantaneProgression.json || "{}"), etat.progression[source], [], []);
      const perso = etat.groupe.find(p => p.id === source), poses = {};
      if (ajouts.length) {
        const partages = ajouts.filter(n => partageable(n) && !equipeMax(n));      // Duo et Trio : on demande avec qui (62-equipe-duo.js)
        // réglage automatique : les quêtes vont à tout le groupe, quel que soit le niveau ; le reste aux niveaux égaux ou supérieurs
        etat.groupe.filter(p => p.id !== source).forEach(p => {
          const recoit = recoitValidation(perso, p), quetes = !etat.presents;
          const l = partages.filter(n => recoit || (quetes && n.chemin[0] === "quetes"));
          if (l.length) poses[p.id] = l.filter(n => appliquerNouveaute(progressionDe(p.id), n));
        });
        [0, 1, 2].map(k => ajouts.filter(n => equipeMax(n) === k)).filter(l => l.length).forEach(l => { noterHistorique(source, l, poses); equipeDemander(histo()[0]); });
      }
      hcVerifier();
    }
  }
  noterInstantaneProgression();
}
function noterInstantaneProgression() {
  if (typeof oublierPoints === "function") oublierPoints();
  const r = typeof persoReference === "function" ? persoReference() : null;
  if (r && typeof lierMonstres === "function") lierMonstres(progressionDe(r.id), progressionDe(r.id));      // reprise de ce qui était déjà validé
  instantaneProgression = r ? { id: r.id, json: JSON.stringify(progressionDe(r.id)) } : { id: "", json: "" };
}

let initRecu = false;
function demarrer(msg) {
  initRecu = true;
  etatLiaison(msg.etat ? "Progression chargée" : "Première utilisation : aucune progression enregistrée");
  reglages = Object.assign(reglages, msg.reglages || {});
  if (typeof musiqueSonder === "function") setTimeout(musiqueSonder, 500);     // télécommande de musique (option cachée)
  const caseZone = document.getElementById("opt-zone");
  if (caseZone) caseZone.checked = !!reglages.reduireZone;
  const casePastille = document.getElementById("opt-pastille");
  if (casePastille) casePastille.checked = !!reglages.pastille;
  const caseDemarrage = document.getElementById("opt-demarrage");
  if (caseDemarrage) caseDemarrage.checked = !!reglages.lancerDemarrage;
  afficherReglagesBarre();
  const charge = msg.etat || {};
  const base = etatParDefaut();
  etat = {
    version: 1,
    groupe: Array.isArray(charge.groupe) ? charge.groupe : base.groupe,   // un groupe vide (données effacées) reste vide
    objectifs: (Array.isArray(charge.objectifs) ? charge.objectifs : base.objectifs).slice(0, OBJ_MAX).map(objNormaliser),   // objectifs par personnage (04-objectifs.js)
    objVue: objNormaliserVue(charge.objVue),          // page Objectifs : filtre, catégories (ordre, repliées), calendrier
    objJours: objNormaliserJours(charge.objJours),    // suivi : [faits, à faire] des objectifs du jour, par jour de jeu
    almanax: Object.assign(base.almanax, charge.almanax || {}),
    resets: Object.assign(base.resets, charge.resets || {}),
    referenceId: charge.referenceId || "",
    historique: typeof histoNormaliser === "function" ? histoNormaliser(charge.historique) : [],   // validations récentes, à annuler ou à corriger (37-historique.js)
    presents: Array.isArray(charge.presents) ? charge.presents.map(String).slice(0, 40) : null,   // personnages qui jouent ensemble ; null = selon le niveau
    theme: typeof charge.theme === "string" ? charge.theme : "ardoise",
    conseiller: (() => {      // Assistant : objectif retenu, région et avancement des quêtes par personnage, objectifs passés dans la journée
      const c = charge.conseiller && typeof charge.conseiller === "object" ? charge.conseiller : {};
      if (c.ordre !== 4) {                                  // nouvel ordre : l'objectif retenu avec l'ancien est oublié, sauf s'il a été demandé
        const o = objetSimple(c.objectifs), f = objetSimple(c.force);
        c.objectifs = Object.fromEntries(Object.entries(o).filter(([id, cle]) => f[id] === cle));
      }
      return { ordre: 4, envie: ["donjon", "monstre", "quete"].includes(c.envie) ? c.envie : "", objectifs: objetSimple(c.objectifs), zones: objetSimple(c.zones), pas: objetSimple(c.pas), niveaux: objetSimple(c.niveaux), force: objetSimple(c.force), exclus: objetSimple(c.exclus), mode: c.ordre === 4 && c.mode === "zone" ? "zone" : "conseil",
        buts: Object.fromEntries(Object.entries(objetSimple(c.buts)).filter(([, v]) => v && AssistantMoteur.BUTS[v.but]).map(([id, v]) => [id, { but: v.but, vise: Number(v.vise) || 0 }])),      // ce que cherche chaque personnage
        refus: Object.fromEntries(Object.entries(objetSimple(c.refus)).filter(([, l]) => Array.isArray(l)).map(([id, l]) => [id, AssistantMoteur.refusActifs(l.filter(x => x && x.cle && Number(x.t)), Date.now()).slice(-40)])),
        verifs: Object.fromEntries(Object.entries(objetSimple(c.verifs)).map(([id, l]) => [id, Object.fromEntries(Object.entries(objetSimple(l)).filter(([, v]) => v && typeof v === "object").map(([q, v]) => [q, { ok: !!v.ok, t: Number(v.t) || 0 }]))])),      // conditions de quêtes confirmées ou non par le joueur
        taille: Number.isInteger(c.taille) && c.taille >= 1 && c.taille <= 8 ? c.taille : 0,      // à combien on joue ; 0 = d'après les personnages présents
        ici: objetSimple(c.ici), sz: objetSimple(c.sz), passes: c.passes && c.passes.liste ? c.passes : null };
    })(),
    evenements: Object.fromEntries(Object.entries(objetSimple(charge.evenements)).filter(([id, v]) => EVENEMENTS[id] && v && typeof v === "object").map(([id, v]) => [id, { ouvert: !!v.ouvert, jusqu: /^\d{4}-\d\d-\d\d$/.test(v.jusqu) ? v.jusqu : "2000-01-01" }])),   // événements dits ouverts ou fermés par le joueur
    outils: charge.outils && typeof charge.outils === "object" ? charge.outils : {},   // outils (Dopeuls, Éternelle moisson) : cases cochées, noms téléchargés
    rapportImport: charge.rapportImport && typeof charge.rapportImport === "object" ? charge.rapportImport : {},   // ce que chaque import a reçu ou raté (écran « Vérification des données »)
    metiers: charge.metiers && typeof charge.metiers === "object" ? charge.metiers : {},   // liste de courses de craft : cibles, stock saisi, recettes téléchargées
    groupeSuivi: charge.groupeSuivi && typeof charge.groupeSuivi === "object" ? charge.groupeSuivi : { signature: "", date: "", rappel: "" },   // dernier changement de niveau du groupe
    monteeNiveaux: (() => {      // niveau actuel et niveau visé retenus pour chaque métier (outil Montée de métier)
      const o = {}, src = charge.monteeNiveaux && typeof charge.monteeNiveaux === "object" ? charge.monteeNiveaux : {};
      Object.keys(src).slice(0, 60).forEach(k => {
        const v = src[k], n = Math.floor(Number(v && v.niveau)), c = Math.floor(Number(v && v.cible));
        if (n >= 1 && n <= 200 && c >= 1 && c <= 200) o[String(k).slice(0, 60)] = { niveau: n, cible: c };
      });
      return o;
    })(),
    stuffs: typeof normaliserStuffs === "function" ? normaliserStuffs(charge.stuffs) : [],   // stuffs de l'onglet Équipement (sans lien avec un personnage)
    stuffActif: String(charge.stuffActif || "").slice(0, 40),
    monteeExclus: Array.isArray(charge.monteeExclus) ? charge.monteeExclus.filter(Number.isInteger).slice(0, 300) : [],   // ressources écartées du calcul de montée de métier
    imagesAbsentes: charge.imagesAbsentes && typeof charge.imagesAbsentes === "object" ? charge.imagesAbsentes : {},   // images constatées absentes du site (non redemandées avant la prochaine version)
    imagesRangees: String(charge.imagesRangees || ""),                                                       // anciennes images déjà déplacées dans assets\images
    imagesMode: ["ligne", "fil", "tout"].includes(charge.imagesMode) ? charge.imagesMode : charge.imagesTout ? "tout" : "fil",   // d'où viennent les images (32-images-completes.js)
    imagesTout: String(charge.imagesTout || "").slice(0, 20),   // mode « tout » : "encours" ou version pour laquelle tout est téléchargé
    carteJeu: charge.carteJeu === true,                   // le joueur accepte les images de carte de son jeu (47f-carte-jeu.js)
    presentationFaite: !!charge.presentationFaite,        // présentation de l'Assistant d'Otomaï déjà vue
    notifications: (() => { const n = charge.notifications && typeof charge.notifications === "object" ? charge.notifications : {};
      return { actif: n.actif !== false, recapHebdo: Object.assign({ actif: false, jour: 1, heure: "18:00" }, n.recapHebdo || {}), envoyes: n.envoyes && typeof n.envoyes === "object" ? n.envoyes : {} }; })(),
    echanges: typeof lireEchanges === "function" ? lireEchanges(charge.echanges) : objetSimple(charge.echanges),   // échanges d'archimonstres (39-echanges.js)
    carteId: (() => { const c = objetSimple(charge.carteId), v = objetSimple(c.voir);       // carte d'identité (43-carte-identite.js)
      return { perso: String(c.perso || "").slice(0, 40), serveur: String(c.serveur || "").slice(0, 30), fond: ["classe", "nuit", "theme"].includes(c.fond) ? c.fond : "classe",
        voir: { compteurs: v.compteurs !== false, succes: v.succes !== false, categories: v.categories !== false, dofus: v.dofus !== false } }; })(),
    forge: (() => { const f = objetSimple(charge.forge), nb = v => Number.isFinite(Number(v)) ? Number(v) : 0;       // forgemagie (45-forgemagie.js)
      const jets = {}; Object.entries(objetSimple(f.jets)).slice(0, 60).forEach(([k, v]) => { if (/^\d+$/.test(k)) jets[k] = Math.round(nb(v)); });
      return { objet: nb(f.objet), jets, exos: (Array.isArray(f.exos) ? f.exos : []).map(Number).filter(Number.isFinite).slice(0, 20),
        journal: (Array.isArray(f.journal) ? f.journal : []).filter(j => j && typeof j === "object").slice(0, 200).map(j => ({ t: nb(j.t), rune: nb(j.rune), prise: !!j.prise, avant: nb(j.avant), apres: nb(j.apres) })),
        base: f.base === null || f.base === undefined ? null : nb(f.base),
        lus: (Array.isArray(f.lus) ? f.lus : []).map(String).filter(x => /^[a-z]{2,20}$/.test(x)).slice(0, 20), chap: Math.max(0, Math.min(30, Math.round(nb(f.chap)))), exemple: nb(f.exemple) }; })(),
    elevage: (() => { const e = objetSimple(charge.elevage);       // tutoriel d'élevage (51-elevage.js)
      return { lus: (Array.isArray(e.lus) ? e.lus : []).map(String).filter(x => /^[a-z]{2,20}$/.test(x)).slice(0, 20), chap: Math.max(0, Math.min(30, Math.round(Number(e.chap) || 0))),
        famille: ["dragodinde", "muldo", "volkorne"].includes(e.famille) ? e.famille : "dragodinde",       // Mon élevage (53-mon-elevage.js)
        stock: Object.fromEntries(Object.entries(objetSimple(e.stock)).filter(([k, v]) => /^\d{4,6}$/.test(k) && Array.isArray(v)).slice(0, 320).map(([k, v]) => [k, [0, 1, 2].map(i => Math.max(0, Math.min(999, Math.round(Number(v[i]) || 0))))])),
        nees: (Array.isArray(e.nees) ? e.nees : []).map(Number).filter(Number.isInteger).slice(0, 400),
        cibles: Object.fromEntries(Object.entries(objetSimple(e.cibles)).filter(([k, v]) => ["dragodinde", "muldo", "volkorne"].includes(k) && Number.isInteger(v))),
        noms: Object.fromEntries(Object.entries(objetSimple(e.noms)).filter(([k, v]) => /^[0-5]$/.test(k) && String(v || "").trim()).map(([k, v]) => [k, String(v).trim().slice(0, 20)])),       // enclos renommés (elNomEnclos)
        viser: Object.fromEntries(Object.entries(objetSimple(e.viser)).filter(([k, v]) => /^[0-5]$/.test(k) && ["dragodinde", "muldo", "volkorne"].includes(v))),       // famille élevée dans chaque enclos (59-sur-le-jeu.js)
        choix: Object.fromEntries(Object.entries(objetSimple(e.choix)).filter(([k, v]) => /^\d{4,6}$/.test(k) && Number.isInteger(v)).slice(0, 60)),
        chance: ["a", "b", "c", "d"].includes(e.chance) ? e.chance : "b", clones: e.clones !== false,
        lot: (() => { const l = objetSimple(e.lot), n = (v, d, a, b) => Number.isFinite(v) ? Math.max(a, Math.min(b, Math.round(v))) : d;       // programme d'un lot (52-elevage-calculs.js)
          return { basse: n(l.basse, -5000, -5000, 5000), haute: n(l.haute, 5000, -5000, 5000), methode: l.methode === "pas" ? "pas" : "rapide", fond: n(l.fond, -5000, -5000, -2000), bas: n(l.bas, -500, -2000, -100), haut: n(l.haut, 500, 100, 2000), palier: n(l.palier, 0, 0, 3) }; })(),
        son: (() => { const s = objetSimple(e.son); return { actif: s.actif !== false, type: /^[a-z]{2,20}$/.test(s.type) ? s.type : "clochette", volume: Number.isFinite(s.volume) ? Math.max(0, Math.min(100, Math.round(s.volume))) : 60, repete: s.repete !== false, avance: [0, 1, 2, 5, 10].includes(s.avance) ? s.avance : 2 }; })(),
        minuteurs: (Array.isArray(e.minuteurs) ? e.minuteurs : []).filter(m => m && [0, 1, 2, 3, 4, 5].includes(m.enclos) && m.debut > 0 && m.fin > 0).slice(0, 6).map(m => ({ enclos: m.enclos, debut: Number(m.debut), fin: Number(m.fin), titre: String(m.titre || "").slice(0, 120), dit: !!m.dit, av: !!m.av, rappel: Number(m.rappel) || 0, n: Math.max(0, Math.round(Number(m.n) || 0)),
          t0: Number(m.t0) || Number(m.debut), p: [0, 1, 2, 3].includes(m.p) ? m.p : 0, xp: !!m.xp, vide: !!m.vide, j: (Array.isArray(m.j) ? m.j : []).filter(j => ["moins", "plus", "endurance", "maturite", "amour", "xp"].includes(j)).slice(0, 2),       // état de départ (61-elevage-absence.js)
          ...(Array.isArray(m.m) && m.m.length && m.r && typeof m.r === "object" ? { m: m.m.slice(0, 2).map(y => { const v = objetSimple(y), k = (c, a, b) => Math.max(a, Math.min(b, Number(v[c]) || 0)); return { serenite: k("serenite", -5000, 5000), endurance: k("endurance", 0, 20000), maturite: k("maturite", 0, 20000), amour: k("amour", 0, 20000), xp: k("xp", 0, 1e9) }; }),
            r: Object.fromEntries(["moins", "plus", "endurance", "maturite", "amour", "xp"].map(j => [j, Math.max(0, Math.min(200000, Number(m.r[j]) || 0))])) } : { m: null, r: null }),
          plan: (Array.isArray(m.plan) ? m.plan : []).filter(x => x && x.s > 0 && Array.isArray(x.j)).slice(0, 30).map(x => ({ s: Number(x.s), a: Number.isFinite(x.a) ? x.a : null, h: !!x.h, j: x.j.filter(j => ["moins", "plus", "endurance", "maturite", "amour", "xp"].includes(j)).slice(0, 2) })) })) }; })(),
    suivi: suiviNormaliser(charge.suivi),       // objectif ou quête suivi sur le jeu (69-suivi-jeu.js)
    missionsSans: objetSimple(charge.missionsSans),           // rangs et catégories de missions de guilde décochés (68-missions-guilde.js)
    historiqueRepris: charge.historiqueRepris === true,       // validations d'avant l'historique complet déjà recopiées (70-historique-complet.js)
    niveaux: lireNiveaux(charge.niveaux),       // suivi des niveaux (56-niveaux.js)
    atelierPartage: (() => { const a = objetSimple(charge.atelierPartage);       // atelier partagé (44-atelier-partage.js) ; la clé n'existe que chez son créateur
      return { code: /^[A-HJ-NP-Z2-9]{8}$/.test(a.code) ? a.code : "", cle: /^[0-9a-f]{32}$/.test(a.cle) ? a.cle : "", pseudo: String(a.pseudo || "").slice(0, 25) }; })(),
    route: charge.route && typeof charge.route === "object" ? { filtre: String(charge.route.filtre || "tout"), masquer: !!charge.route.masquer } : { filtre: "tout", masquer: false },   // feuille de route des quêtes
    donneesQuetes: charge.donneesQuetes && Array.isArray(charge.donneesQuetes.regions) ? charge.donneesQuetes : null
  };
  etat.groupe.forEach(p => { if (!p.id) p.id = uid(); });
  if (etat.groupe.length > MAX_PERSOS) etat.groupe = etat.groupe.slice(0, MAX_PERSOS);
  etat.progression = lireProgression(charge);
  noterInstantaneProgression();
  etatCharge = true; hcSurveiller(true);
  referentiel = msg.donjons && Array.isArray(msg.donjons.donjons) ? msg.donjons : null;
  if (referentiel) {
    referentiel.donjons.forEach(d => d.succes.forEach(s => { s.facultatif = ESTBONUS.test(s.nom || ""); }));
    const exp = referentiel.donjons.filter(estExpedition);
    referentiel.donjons = referentiel.donjons.filter(d => !estExpedition(d));
    referentiel.exclus = (referentiel.exclus || []).concat(exp.map(d => ({ nom: d.nom, raison: "expédition" })));
  }
  // liste des quêtes : fichier quetes.json, sinon copie gardée dans la sauvegarde principale
  referentielQuetes = msg.quetes && Array.isArray(msg.quetes.regions) ? msg.quetes : etat.donneesQuetes;
  if (referentielQuetes === msg.quetes) etat.donneesQuetes = null;      // copie de secours inutile (3 Mo réécrits à chaque validation) quand quetes.json est lisible
  if (referentielQuetes && typeof ordonnerQuetesSucces === "function") referentielQuetes.regions.forEach(r => (r.succes || []).forEach(s => ordonnerQuetesSucces(s.quetes)));   // données importées avant la 2.7.0.1 : ordre par niveau seul
  if (typeof chargerBibliothequeRecettes === "function") chargerBibliothequeRecettes(msg.recettes);   // recettes de l'Atelier (data\recettes.json)
  if (!etat.almanax.cache) etat.almanax.cache = {};
  appliquerTheme();
  afficherGroupe();
  afficherReglagesRappels();
  appliquerResets();
  objMaj();
  afficherAlmanax();
  afficherBibliotheque();
  majQuetesAuDemarrage();
  if (typeof afficherMetiers === "function") afficherMetiers();
  demanderAlmanax(); envoyer("evenements-lire"); afficherEvenements();
  // l'appli s'ouvre tout de suite ; une mise à jour automatique des données se fait en arrière-plan (progression dans la notification)
  etapeSplash(100, "Prêt"); fermerSplash(); majEtatReseau();
  setTimeout(hcReprendre, 2500);
  lancerPresentationSiBesoin();                              // la visite n'attend pas le téléchargement des données
  if (!majAutoEnCours) { planifierRangementImages(); setTimeout(verifierGroupe, 3200); }
  else notifImages("Mise à jour des données du jeu pour la version " + VERSION + "…", 0);
}

/* Quêtes : affichage et état après chargement des données au démarrage */
function majQuetesAuDemarrage() {
  afficherQuetes();
  statutQuetes(referentielQuetes
    ? "Quêtes chargées : " + bilanQuetes().nbSucces + " succès, " + bilanQuetes().nbQuetes + " quêtes (import du " + new Date(referentielQuetes.date).toLocaleDateString("fr-FR") + ")."
    : "Aucune donnée de quêtes enregistrée pour le moment.", false);
  miseAJourAuto();
}
/* Réimport automatique des données du jeu quand la version de Compagnon change (majeur ou mineur, pas correctif) */
let quetesApresDonjons = false;
/* Pendant une mise à jour automatique, l'appli reste utilisable : la progression s'affiche dans la notification (et non sur l'écran de blocage des imports manuels) */
let majAutoEnCours = false, phaseMaj = "", phasesMaj = [], minuteurMaj = null;
const POIDS_PHASES = { donjons: 15, quetes: 55, recettes: 30 };
let recettesApres = false;                 // la synchronisation des recettes de l'Atelier suit la phase en cours
/* Mise à jour automatique au démarrage : les phases (donjons → quêtes → recettes) s'enchaînent uniquement quand la précédente se déclare terminée
   (etapeMajSuivante), jamais en devinant d'après les messages d'état. */
function suiviMajAuto(texte, occupe) {
  if (!occupe) return;                                    // message d'information isolé : ne change ni la barre ni le déroulé
  clearTimeout(minuteurMaj);
  const total = phasesMaj.reduce((n, p) => n + POIDS_PHASES[p], 0) || 1;
  const avant = phasesMaj.slice(0, Math.max(0, phasesMaj.indexOf(phaseMaj))).reduce((n, p) => n + POIDS_PHASES[p], 0);
  const pct = 100 * (avant + (POIDS_PHASES[phaseMaj] || 0) * Math.min(1, fractionBlocage)) / total;
  if (!majAppliEnCours) notifImages("Mise à jour des données du jeu · " + Math.round(pct) + " %", pct);
  minuteurMaj = setTimeout(() => { journaliser("Mise à jour automatique : plus d'activité depuis 90 s pendant « " + phaseMaj + " », arrêt du suivi"); finMajAuto(); }, 90000);
}
function lancerPhaseMaj(phase) {
  phaseMaj = phase; fractionBlocage = 0;
  journaliser("Mise à jour automatique : phase « " + phase + " »");
  if (phase === "donjons") { statutImport("Mise à jour des données pour la version " + VERSION + "…", true); setTimeout(lancerImportDonjons, 500); }
  else if (phase === "quetes") setTimeout(lancerImportQuetes, 500);
  else setTimeout(lancerSyncRecettes, 500);
}
function etapeMajSuivante(finie) {                         // appelée à la fin de chaque phase, réussie ou non ; sans effet si ce n'est pas la phase en cours
  if (!majAutoEnCours || finie !== phaseMaj) return;
  clearTimeout(minuteurMaj);
  rafraichirProgression();                                 // la page ouverte (Assistant, accueil…) se remplit dès que ses données sont là
  const suivante = phasesMaj[phasesMaj.indexOf(finie) + 1];
  if (suivante) {
    minuteurMaj = setTimeout(finMajAuto, 90000);
    setTimeout(() => lancerPhaseMaj(suivante), 600);
  } else finMajAuto();
}
function finMajAuto() {
  clearTimeout(minuteurMaj);
  majAutoEnCours = false; quetesApresDonjons = false; recettesApres = false;
  fermerSplash();
  if (!majAppliEnCours) notifImages("Données du jeu à jour", 100, 3000);
  planifierRangementImages(); setTimeout(verifierGroupe, 3200);
}
function miseAJourAuto() {
  if (majAutoEnCours) { journaliser("Mise à jour automatique : appel ignoré (déjà en cours)"); return; }   // jamais deux lancements en parallèle
  const donjonsPerimes = !referentiel || !donneesAJour(referentiel.versionApp);        // absentes (première utilisation) ou d'une autre version
  const quetesPerimees = !referentielQuetes || !donneesAJour(referentielQuetes.versionApp);
  const recettesPerimeesAuto = typeof recettesPerimees === "function" && recettesPerimees();
  journaliser("Mise à jour automatique (version " + VERSION + ") : donjons " + (donjonsPerimes ? "à faire" : "à jour") + ", quêtes " + (quetesPerimees ? "à faire" : "à jour") + ", recettes " + (recettesPerimeesAuto ? "à faire" : "à jour"));
  if (donjonsPerimes || quetesPerimees || recettesPerimeesAuto) {
    majAutoEnCours = true;
    phasesMaj = [donjonsPerimes ? "donjons" : null, quetesPerimees ? "quetes" : null, recettesPerimeesAuto ? "recettes" : null].filter(Boolean);
    phaseMaj = phasesMaj[0];
  }
  // la mise à jour ne démarre qu'une fois l'animation d'ouverture (logo, titre) entièrement terminée
  if (majAutoEnCours) {
    const attente = Math.max(400, DUREE_INTRO - (Date.now() - DEBUT_SPLASH));
    setTimeout(() => lancerPhaseMaj(phasesMaj[0]), attente);
  }
}
