// Vérifications sans navigateur : versions, syntaxe, calculs. Lancer avec « npm test ».
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { SalleTrous } from "../ui/js/trous-moteur.js";
import { AmeMoteur } from "../ui/js/ame-moteur.js";
import { ECHANGE } from "../ui/js/echange-moteur.js";
import { TRANSPORTS } from "../ui/js/donnees-transports.js";
import { OUTILS_DONNEES } from "../ui/js/donnees-outils.js";
import { GUIDES_QUETES } from "../ui/js/donnees-guides.js";
import { CircuitsRecolte } from "../ui/js/circuits-moteur.js";
import { EmeraudeMoteur } from "../ui/js/emeraude-moteur.js";
import * as Inviter from "../ui/js/inviter-moteur.js";
import { BarnabeMoteur } from "../ui/js/barnabe-moteur.js";
import { LecturePv } from "../ui/js/lecture-pv.js";
import { LectureChat } from "../ui/js/lecture-chat.js";
import { Classes } from "../ui/js/classes-moteur.js";
import { SuccesEnsemble } from "../ui/js/succes-ensemble.js";
import { LIGNEES } from "../ui/js/donnees-lignees.js";
import { CONSEILS_DONJONS } from "../ui/js/donnees-conseils-donjons.js";
import { CHEMINS_QUETES } from "../ui/js/donnees-chemins-quetes.js";
import { Niveaux } from "../ui/js/niveaux-moteur.js";
import { Elevage } from "../ui/js/elevage-moteur.js";
import { MONTURES, MONTURES_EFFETS, MONTURES_SUCCES } from "../ui/js/donnees-montures.js";
import { Passages } from "../ui/js/passages-moteur.js";
import { PASSAGES_LIVRES } from "../ui/js/donnees-passages.js";
const racine = path.join(import.meta.dirname, ".."), lire = f => fs.readFileSync(path.join(racine, f), "utf8");
const js = ["ui/js", "ui/js/pages"].flatMap(d => fs.readdirSync(path.join(racine, d)).filter(f => f.endsWith(".js")).map(f => d + "/" + f));

test("le numéro de version est le même partout, avec ses notes", () => {
  const { VERSION, VERSION_TECHNIQUE, HISTORIQUE, versionAffichee } = new Function(lire("ui/js/version.js") + ";return { VERSION, VERSION_TECHNIQUE, HISTORIQUE, versionAffichee };")();
  assert.match(VERSION, /^\d+\.\d+\.\d+\.\d+$/, "VERSION doit avoir quatre nombres");
  assert.equal(versionAffichee(VERSION_TECHNIQUE), VERSION);
  assert.equal(JSON.parse(lire("src-tauri/tauri.conf.json")).version, VERSION_TECHNIQUE);
  assert.equal(JSON.parse(lire("package.json")).version, VERSION_TECHNIQUE);
  assert.equal(lire("src-tauri/Cargo.toml").match(/^version = "(.+?)"/m)[1], VERSION_TECHNIQUE);
  assert.ok(HISTORIQUE.some(e => e[0] === VERSION), "notes de version manquantes pour " + VERSION);
});

const estModule = f => /^(import|export) /m.test(lire(f)) || f.includes("/pages/");
test("chaque script classique se lit sans erreur (les modules : npm run lint)", () => js.filter(f => !estModule(f)).forEach(f => new vm.Script(lire(f), { filename: f })));

test("chaque page appelle les modules comme des modules, les autres comme des scripts", () => {
  fs.readdirSync(path.join(racine, "ui")).filter(f => f.endsWith(".html")).forEach(p => {
    for (const [, attributs, f] of lire("ui/" + p).matchAll(/<script([^>]*?) src="([^"]+)"/g)) assert.equal(attributs.includes('type="module"'), estModule("ui/" + f), p + " → " + f);
  });
});

test("chaque fichier appelé par une page existe", () => {
  fs.readdirSync(path.join(racine, "ui")).filter(f => f.endsWith(".html")).forEach(p => {
    for (const [, f] of lire("ui/" + p).matchAll(/<(?:script[^>]*? src|link rel="stylesheet" href)="([^"]+)"/g)) assert.ok(fs.existsSync(path.join(racine, "ui", f)), p + " → " + f);
  });
  for (const [, f] of lire("ui/css/compagnon.css").matchAll(/url\("([^"]+)"\)/g)) assert.ok(fs.existsSync(path.join(racine, "ui/css", f)), f);
});

test("salles à trous : chemins continus, aucun trou traversé", () => {
  const M = SalleTrous;
  M.SALLES.forEach(s => (s.chemins || [["calculé", M.chercher(Object.assign({}, s, { depart: s.depart >= 0 ? s.depart : 496 }))]]).forEach(([nom, c]) => {
    assert.ok(!c.some(x => s.trous.includes(x)), s.id + " : trou sur « " + nom + " »");
    c.slice(1).forEach((x, i) => assert.ok(M.voisins(c[i]).some(v => v[0] === x), s.id + " : saut de " + c[i] + " à " + x));
  }));
});

test("salles à trous : vrai sol du jeu, départ libre, trous et portes", () => {
  const M = SalleTrous;
  M.SALLES.forEach(s => {
    assert.ok(s.sol.length > 60, s.id + " : sol"); assert.ok(s.trous.every(c => s.sol.includes(c)), s.id + " : trou hors du sol");
    (s.chemins || []).forEach(([nom, c]) => assert.deepEqual(c.filter(x => !s.sol.includes(x) || (s.doute || []).includes(x)), [], s.id + " : " + nom));
    if (!s.complet) return;
    if (s.porte >= 0) assert.ok(M.voisins(s.arrivee).some(([c]) => c === s.porte), s.id + " : porte à côté de l'arrivée");
    let ok = 0; s.sol.filter(c => !s.trous.includes(c)).forEach(depart => { const c = M.chercher(Object.assign({}, s, { depart })); if (!c) return; ok++; assert.ok(c.every(x => s.sol.includes(x) && !s.trous.includes(x)), s.id + " depuis " + depart); });
    assert.ok(ok > s.sol.length * .7, s.id + " : " + ok + " départs sur " + s.sol.length);
  });
});

test("validation en groupe : qui la reçoit, correction sans toucher à l'existant", () => {
  const c = vm.createContext({ window: { addEventListener() {} }, document: { getElementById: () => null }, setTimeout, clearTimeout, uid: () => "x", envoyer() {} });
  // l'historique et la question des Duo ont leurs propres tests (interface.test.mjs)
  vm.runInContext(lire("ui/js/02-etat.js") + `
    const partageable = () => true, equipeMax = () => 0, noterHistorique = () => {}, equipeDemander = () => {}, histo = () => [], hcVerifier = () => {};
    ;var persoReference = () => etat.groupe.find(p => p.id === etat.referenceId);
    etat.groupe = [{ id: "a", niveau: 80 }, { id: "b", niveau: 50 }, { id: "c", niveau: 200, omega: 10 }, { id: "d", niveau: 80 }];
    etat.referenceId = "a"; progressionDe("d").quetes[7] = true;
    const valider = id => { noterInstantaneProgression(); progressionDe("a").quetes[id] = true; propagerProgression(); return ["a", "b", "c", "d"].filter(p => progressionDe(p).quetes[id]).join(""); };
    var auto = valider(1); etat.presents = ["a", "b"]; var choisi = valider(2); etat.presents = ["b", "c"]; var seul = valider(3);
    var n = { chemin: ["quetes", "7"], valeur: true }, deja = appliquerNouveaute(progressionDe("d"), n), neuf = appliquerNouveaute(progressionDe("b"), n);
    retirerNouveaute(progressionDe("b"), n); var retire = !progressionDe("b").quetes[7];
    etat.presents = null; noterInstantaneProgression(); progressionDe("a").donjons = { 9: ["x"] }; propagerProgression(); var donjon = ["a", "b", "c", "d"].filter(p => (progressionDe(p).donjons || {})[9]).join("");`, c);
  assert.equal(c.auto, "abcd"); assert.equal(c.donjon, "acd"); assert.equal(c.choisi, "ab"); assert.equal(c.seul, "a");
  assert.equal(c.deja, false); assert.equal(c.neuf, true); assert.equal(c.retire, true);
});

test("une âme en peine : le moteur propose un coup dès le départ", () => {
  const A = AmeMoteur, r = A.conseiller(A.creerPlan(), A.depart(), "GSOSGSOS");
  assert.ok(r && !r.enferme && r.tours.length > 0);
});

test("Dofus Émeraude : plan, portées et conseil contre le Dark Vlad", () => {
  const M = EmeraudeMoteur, P = M.creerPlan(), e = M.depart(), C = M.C;
  assert.equal(P.sol.reduce((a, b) => a + b, 0), 174);
  assert.deepEqual([P.sol[C(0, 36)], P.bloc[C(0, 36)]], [0, 0], "trou vu dans le vrai combat, derrière le Dark Vlad au départ");
  assert.equal(M.atteignables(P, e.vlad, M.PM_VLAD, e.moi).get(C(1, 34)).length, 3, "premier déplacement du Dark Vlad vu en jeu");
  assert.equal(M.distance(e.moi, e.vlad), 10);
  assert.equal(M.atteignables(P, e.moi, M.PM, e.vlad).size - 1, 38, "zone verte de 4 PM vue dans la vidéo");
  assert.equal(M.ligneDeVue(P, C(0, 31), C(0, 34)), false, "la statue coupe la vue");
  assert.equal(M.ligneDeVue(P, C(-1, 30), C(-1, 36)), true);
  // Flammes Diagonales prête, rien d'autre : en diagonale à portée = touché ; protégé par Courage = rien
  const cpt = { fd: 0, ek: 9, vit: 9 };
  assert.equal(M.menace(P, C(-2, 30), C(1, 33 - 6), cpt, false), "fd");
  assert.equal(M.menace(P, C(-2, 30), C(1, 33 - 6), cpt, true), "");
  assert.equal(M.menace(P, C(1, 37), C(0, 28), { fd: 9, ek: 9, vit: 9 }, false), "");
  // le conseil évite les deux gros sorts quand c'est possible
  const r = M.conseiller(P, { ...e, compteurs: { fd: 1, ek: 1, vit: 5 } });
  assert.ok(r && !r.menace);
  // Courage échange les places
  const pres = { ...e, moi: C(0, 33 - 1), vlad: C(0, 35) }, c = M.coups(P, { ...pres, moi: C(-1, 34), vlad: C(-1, 36) }).find(x => x.sort === "courage");
  assert.ok(c && c.vlad === c.lance);
  assert.equal(M.appliquer(e, { clair: false, sort: "ardeur", avant: [], apres: [], moi: e.moi, vlad: e.vlad }).pvVlad, 15000 - 1800);
});

test("chat de combat : messages, nouveautés depuis la dernière lecture, dernier sort du Dark Vlad", () => {
  const L = LectureChat;
  const mots = (lignes, x0 = 30) => lignes.flatMap((l, n) => { let x = x0; return l.split(" ").map(t => { const m = { t, x, y: 600 + n * 16, w: t.length * 7, h: 12 }; x += m.w + 5; return m; }); });
  const lus = L.messages([...mots(["[16:13) Terminez votre tour avec le bouton", "Fin de tour.", "[16:14] Dark Vlad lance Flammes", "Diagonales."]), { t: "Statue", x: 700, y: 632, w: 40, h: 12 }, { t: "[12:00]", x: 1500, y: 20, w: 40, h: 12 }]);
  assert.deepEqual(lus, ["16:13 terminez votre tour avec le bouton fin de tour", "16:14 dark vlad lance flammes diagonales"]);
  assert.deepEqual(L.messages(mots(["rien ici", "du tout"])), []);
  const a = ["16:13 debut du combat", "16:14 dark vlad lance pression montante", "16:14 toi perd 300 pv"], b = ["16:14 toi lance ardeur", "16:14 dark vlad lance pression montante", "16:14 toi perd 300 pv"];
  assert.deepEqual(L.nouveaux(a, a), { liste: [], sur: true });
  assert.deepEqual(L.nouveaux(a, a.concat(b)), { liste: b, sur: true }, "mêmes lignes répétées dans la même minute");
  assert.deepEqual(L.nouveaux(a, ["16:14 toi perd 3oo pv"].concat(b)), { liste: b, sur: true }, "le chat a défilé, une lettre mal lue");
  assert.equal(L.nouveaux(a, ["17:00 autre chose"]).sur, false);
  const long = Array.from({ length: 40 }, (_, n) => "16:31 ligne " + String.fromCharCode(97 + n % 26).repeat(4 + n % 7) + " " + n * 37), cache = long.slice(5).map((t, n) => n < 15 ? "16:31" : t);
  assert.deepEqual(L.nouveaux(long, cache.concat(b)), { liste: b, sur: true }, "haut du chat caché par une fiche de personnage");
  const M = EmeraudeMoteur, dit = l => L.sortsDe(l, "Dark Vlad", M.CHAT, { clairvoyance: "Clairvoyance" });
  assert.deepEqual(dit(["16:31 dark vlad lance epee kibr01", "16:31 dark vlad 900 pv", "16:31 toi lance clairvoyance", "16:31 dark vlad lance diagonale"]), { sorts: [["vlad", "ek"], ["moi", "clairvoyance"], ["vlad", "diag"]], doute: false });
  assert.deepEqual(dit(["16:31 dar montante"]), { sorts: [], doute: true }, "ligne cachée par une infobulle");
});

test("Dark Vlad : les annonces du vrai combat donnent ses gros sorts et les PV exacts", () => {
  const M = EmeraudeMoteur;
  // relevé dans le chat, tour par tour : annonces et sort du Dark Vlad, puis sort du joueur
  const tours = [["cycle diag", ""], ["courte pm", "ardeur"], ["pm", ""], ["vit cycle pm", "ferocite"], ["vit diag pm", "courage"], ["courte pm", "vigueur"], ["cycle ek", "ardeur"], ["vit diag pm", "vivacite"], ["courte fd", ""], ["cycle pm", ""], ["vit diag pm", "ferocite"], ["courte fd", ""]];
  let e = { ...M.depart(), compteurs: M.AU_DEPART };
  const pvs = [], prets = [], vits = [];
  let suite = null;
  tours.forEach(([l, moi]) => {
    const s = l.split(" "), sort = s.find(k => ["pm", "fd", "ek"].includes(k)) || "rien", c = e.compteurs;
    prets.push((M.pret(c.fd) ? "F" : "") + (M.pret(c.ek) ? "K" : "") + (M.pret(c.vit) ? "+" : ""));
    if (sort === "fd" || sort === "ek") assert.ok(M.pret(c[sort]), "gros sort annoncé au tour d'avant");
    if (M.vitesseSure(suite)) vits.push(s.includes("vit"));
    suite = M.suivreSuite(suite, s);
    e = { ...M.tourSuivant(M.subir(e, sort)), compteurs: M.apresAnnonces(c, s, false, suite) };
    pvs.push(e.pvMoi);
    if (moi) e = M.appliquer(e, { clair: false, sort: moi, moi: e.moi, vlad: e.vlad });
  });
  assert.deepEqual(pvs, [10000, 9700, 9400, 9100, 8800, 8500, 7900, 7450, 4750, 4150, 3550, 0]);
  assert.deepEqual(prets, ["", "F", "K", "", "+", "F+", "K", "", "F+", "K", "", "F+"]);
  assert.deepEqual(vits, [true, true, true, true], "chaque Vitesse du combat était prévisible");
  const d = M.apresAnnonces(M.AU_DEPART, ["pm"], true);
  assert.deepEqual(d, { fd: null, ek: null, vit: null }, "ligne illisible : rien n'est écarté");
});

test("Dark Vlad : tours rejoués d'après le chat, même si un tour n'a pas été lu", () => {
  const M = EmeraudeMoteur, v = t => t.split(" ").map(s => ["vlad", s]), debut = { ...M.depart(), compteurs: M.AU_DEPART };
  // vrai combat du 1er janvier 2027 : premier tour sans attaque, puis cinq tours dont Courage
  const un = M.rejouer(debut, null, 1, v("cycle courte"), false);
  assert.deepEqual([un.tour, un.sort, un.e.pvMoi, un.e.compteurs.fd > 1, M.pret(un.e.compteurs.ek)], [2, "rien", 10000, true, true]);
  assert.equal(M.rejouer(un.e, un.suite, 2, [], false), null, "touche appuyée avant son tour");
  assert.equal(M.rejouer(un.e, un.suite, 2, v("vit diag"), false), null, "son tour n'est pas fini");
  assert.equal(M.rejouer(un.e, un.suite, 2, v("vit diag"), false, true).sort, "rien", "la main est revenue sans attaque");
  const r = M.rejouer(un.e, un.suite, 2, [...v("pm vit diag pm cycle diag pm"), ["moi", "courage"], ...v("pm"), ["moi", "vivacite"], ...v("vit courte pm")], false);
  assert.deepEqual([r.tour, r.e.pvMoi, r.e.pvVlad, r.e.malus], [7, 8500, 15000, 0]);
  const s = M.rejouer(r.e, r.suite, 7, [["moi", "clairvoyance"], ["moi", "courage"], ...v("cycle diag pm"), ["moi", "ardeur"], ...v("fd"), ["moi", "vivacite"], ...v("vit courte pm"), ["moi", "ferocite"]].slice(0, -1), false);
  assert.deepEqual([s.tour, s.e.pvMoi, s.e.pvVlad, s.e.malus, M.pret(s.e.compteurs.ek)], [10, 5950, 14100, 1, true]);
});

test("Dark Vlad : le coup qui termine le combat passe avant la sécurité", () => {
  // vrai combat du 1er janvier 2027, tour 21 : Ardeur prête, 1 500 PV restants, Épée Kibrûl annoncée ; l'aide conseillait de fuir
  const M = EmeraudeMoteur, plan = M.creerPlan(), jeu = n => { const v = Math.floor(n / 14), a = 2 * (n % 14) + v % 2 + 16, b = v + 10; return M.C((b - a) / 2, (a + b) / 2); };
  const e = { ...M.depart(), moi: jeu(260), vlad: jeu(289), pvMoi: 5650, pvVlad: 1500, malus: 1, clairvoyance: true, relances: { ardeur: 0, ferocite: 1, vivacite: 3, vigueur: 4, courage: 2 }, compteurs: { fd: 20, ek: 0, vit: 9 } };
  const r = M.conseiller(plan, e);
  assert.deepEqual([r.coup.sort, r.apres.pvVlad, r.menace], ["ardeur", 0, ""]);
  assert.notEqual(M.conseiller(plan, { ...e, pvVlad: 5000 }).apres.pvVlad, 0);
});

test("Dark Vlad : lignes de sorts gardées quand les lignes de dégâts, décalées, sont plus nombreuses", () => {
  const mots = [["lance Diagonale.", 0], ["lance Flammes Diagonales.", 0]].map(([t]) => "Dark Vlad " + t).concat(["-2700PV", "+1350 PV.", "-50% Résistance Feu", "-450PV"].map(t => "Toi : " + t))
    .flatMap((t, n) => { let x = n < 2 ? 30 : 44; return ("[17:37] " + t).split(" ").map(t => { const m = { t, x, y: 600 + n * 16, w: t.length * 7, h: 12 }; x += m.w + 5; return m; }); });
  const l = LectureChat.messages(mots);
  assert.equal(l.length, 6);
  assert.deepEqual(LectureChat.sortsDe(l, "Dark Vlad", EmeraudeMoteur.CHAT).sorts, [["vlad", "diag"], ["vlad", "fd"]]);
});

test("Dark Vlad : conseil qui prévoit ses prochains tours", () => {
  const M = EmeraudeMoteur, plan = M.creerPlan(), e = { ...M.depart(), moi: M.C(2, 28), vlad: M.C(3, 33), compteurs: { fd: 20, ek: 0, vit: 9 } }, suite = [["cycle", "courte"]];
  const r = M.prevoir(plan, e, suite), encore = M.prevoir(plan, e, suite);
  assert.deepEqual([r.coup, r.menace], [encore.coup, ""]);                     // même situation, même conseil ; sans danger quand c'est possible
  const pareil = (a, b) => assert.deepEqual([a.coup.sort, a.coup.moi, a.coup.vlad], [b.coup.sort, b.coup.moi, b.coup.vlad]);
  pareil(M.prevoir(plan, e, null), M.conseiller(plan, e));                     // annonces inconnues : conseil du tour seul
  assert.equal(M.prevoir(plan, { ...e, pvVlad: 1500 }, suite).apres.pvVlad, 0);
});

test("Dark Vlad : attaque au lieu de fuir vers le cul-de-sac", () => {
  // vrai combat perdu à l'usure (1er janvier 2027), début du tour 2 du joueur : l'aide partait dans le couloir de gauche, sans sortie
  const M = EmeraudeMoteur, e = { ...M.depart(), moi: M.C(1, 25), vlad: M.C(3, 33), pvMoi: 9700, compteurs: { fd: 20, ek: 0, vit: 9 } };
  const r = M.prevoir(M.creerPlan(), e, [["cycle", "diag"], ["courte"]]);
  assert.deepEqual([r.apres.pvVlad, r.menace], [13200, ""]);
});

test("chat de combat : mot pris par un texte du jeu, dégâts sans nombre, et suite déduite malgré une ligne perdue", () => {
  const M = EmeraudeMoteur, L = LectureChat, mot = (t, x, y, w, h) => ({ t, x, y, w, h });
  // hauteurs relevées en vrai combat : « 59s » est écrit loin à droite, un peu plus haut, et prenait « Vitesse » à sa ligne
  const ligne = (y, nom) => [mot("[18:08)", 31, y, 38, 11), mot("Dark", 74, y, 30, 10), mot("Vlad", 108, y, 30, 10), mot("lance", 143, y, 31, 10), mot(nom, 176, y - 1, 51, 11)];
  const lus = L.messages([...ligne(849, "Vitesse."), mot("59s", 1676, 838, 44, 20), mot("[18:08)", 45, 865, 38, 11), mot("Dark", 88, 865, 30, 10), mot("Vlad", 122, 865, 30, 10), mot(":", 156, 865, 3, 10), ...ligne(881, "Diagonale.")]);
  assert.deepEqual(L.sortsDe(lus, "Dark Vlad", M.CHAT), { sorts: [["vlad", "vit"], ["vlad", "diag"]], doute: false });
  // Vitesse non lue au début de la suite : Diagonale reste certaine, et le fil n'est pas perdu
  const s = M.suivreSuite([["cycle", "diag"], ["courte"], []], ["cycle", "diag", "pm"], true), c = M.apresAnnonces({ fd: 20, ek: 20, vit: 9 }, ["cycle", "diag", "pm"], true, s);
  assert.deepEqual([c.fd, c.ek, c.vit, s.length], [0, 20, null, 1]);
  assert.equal(M.suivreSuite(null, ["pm"], true), null);
  assert.ok(M.prevoir(M.creerPlan(), { ...M.depart(), moi: M.C(1, 25), vlad: M.C(3, 33), compteurs: c }, s).coup);
});

test("Dark Vlad : le soin est lancé dès qu'aucun autre sort n'est utile", () => {
  const M = EmeraudeMoteur, P = M.creerPlan(), e = { ...M.depart(), moi: M.C(-3, 30), vlad: M.C(0, 33), pvVlad: 6000, clairvoyance: true, relances: { ardeur: 1, ferocite: 2, vivacite: 4, vigueur: 0, courage: 3 }, compteurs: { fd: 20, ek: 0, vit: 9 } };
  const sort = (x, s) => (s ? M.prevoir(P, x, s) : M.conseiller(P, x)).coup.sort, suite = [["cycle", "diag"], ["courte"]];
  for (const pvMoi of [9900, 7900, 3000]) assert.deepEqual([sort({ ...e, pvMoi }), sort({ ...e, pvMoi }, suite)], ["vigueur", "vigueur"], pvMoi + " PV");
  assert.equal(sort({ ...e, pvMoi: M.PV_MOI }), "", "tous ses PV : rien à soigner");
  assert.equal(sort({ ...e, relances: { ...e.relances, vigueur: 2 }, pvMoi: 7900 }), "", "soin pas encore prêt");
});

test("échanges : annonces relues à l'identique, même serveur seulement, entrées douteuses refusées", () => {
  const E = ECHANGE, [a, b, c, d] = E.LISTE.map(x => x[0]), j = E.jourDe(Date.now());
  assert.equal(E.LISTE.length, 286); assert.equal(new Set(E.LISTE.map(x => x[0])).size, 286);
  const ann = (serveur, pseudo, propose, cherche, jour = j) => ({ serveur, pseudo, jour, propose, cherche });
  const moi = ann("Tal Kasha", "Ana", [a, b], [c, d]), zoe = ann("tal-kasha", "Zoé-Lia", [c], [a]), leo = ann("Tal Kasha", "Léo", [d], []), tom = ann("Autre", "Tom", [c, d], [a, b]);
  assert.deepEqual(E.lire("salut " + E.texte(zoe) + "\nbla " + E.texte(tom)), [zoe, tom]);
  const r = E.rapprocher(moi, [leo, tom, zoe, moi]);
  assert.deepEqual([r.ici, r.ailleurs, r.echanges.map(x => [x.a.pseudo, x.recois, x.donnes])], [2, 1, [["Zoé-Lia", [c], [a]], ["Léo", [d], []]]]);
  const tout = E.LISTE.map(x => x[0]); assert.ok(E.texte(ann("Un Serveur Au Nom Tres Lo", "Pseudonyme-Vraiment-Long", tout, tout)).length < 2000);
  assert.ok(E.messageJeu({ a: zoe, recois: tout, donnes: tout }).length < 256);
  for (const x of [ann("Tal Kasha", "@everyone", [a], []), ann("Tal Kasha", "a*b", [a], []), ann("http://x.fr", "Ana", [a], []), ann("Tal Kasha", "Ana", [], []), ann("Tal Kasha", "Ana", [a], [], j - 61), ann("Tal Kasha", "Ana", [a], [], j + 5)]) assert.equal(E.lire(E.coder(x)).length, 0);
  assert.equal(E.ranger([ann("S Un", "Ana", [a], [], j - 3), ann("S-Un", "ana", [b], [])]).length, 1);
});

test("guides des quêtes : adresses simples", () => {
  const G = GUIDES_QUETES, l = Object.values(G);
  assert.ok(l.length > 1300 && l.every(x => /^[A-Za-z0-9-]{1,120}$/.test(x))); assert.equal(G[375], "cliquetis-fou");
});

test("relais : liste commune et Discord, annonces valides seulement", async () => {
  const E = ECHANGE, { DatabaseSync } = await import("node:sqlite"), relais = (await import("../relais/relais.mjs")).default, vrai = globalThis.fetch, envois = []; let permis = true;
  const db = new DatabaseSync(":memory:");                       // même langage SQL que la base D1 de Cloudflare
  const prepare = (sql, v = []) => ({ bind: (...x) => prepare(sql, x), run: async () => db.prepare(sql).run(...v), all: async () => ({ results: db.prepare(sql).all(...v) }), first: async () => db.prepare(sql).get(...v) || null });
  const BASE = { prepare, batch: async l => { for (const x of l) await x.run(); } }, oui = { limit: async () => ({ success: true }) };
  globalThis.fetch = async (u, o) => { envois.push([u, JSON.parse(o.body)]); return new Response(null, { status: 204 }); };
  const env = { BASE, DISCORD_WEBHOOK: "https://exemple/salon", PAR_JOUEUR: { limit: async () => ({ success: permis }) }, AU_TOTAL: oui, LECTURE: oui };
  const poster = async (body, e = env, chemin = "annonce") => (await relais.fetch(new Request("https://r/" + chemin, { method: "POST", body }), e)).status;
  const liste = async (s, e = env) => { const r = await relais.fetch(new Request("https://r/annonces?serveur=" + s), e); return r.status === 200 ? (await r.json()).codes : r.status; };
  const k = "a".repeat(32), k2 = "b".repeat(32), a = { serveur: "Tal Kasha", pseudo: "Ana", jour: E.jourDe(Date.now()), propose: [E.LISTE[0][0]], cherche: [] }, code = E.coder(a), code2 = E.coder({ ...a, propose: [E.LISTE[1][0]] });
  try {
    for (const x of ["@everyone bonjour", code, code + "\nclé", E.coder({ ...a, pseudo: "" }) + "\n" + k, E.coder({ ...a, jour: a.jour - 9 }) + "\n" + k, code + " " + code + "\n" + k]) assert.equal(await poster(x), 400);
    assert.equal(await poster("x".repeat(700)), 413); assert.deepEqual(await liste("talkasha"), []); assert.equal(envois.length, 0);
    assert.equal(await poster("texte ajouté " + code + "\n" + k), 200); assert.deepEqual(await liste("talkasha"), [code]);
    const carte = envois[0][1].embeds[0]; assert.deepEqual(envois[0][1].allowed_mentions, { parse: [] });
    assert.deepEqual(E.lire(JSON.stringify(carte)), [a]); assert.ok(carte.fields[0].value.includes(a.propose.map(i => E.NOMS.get(i))[0]));      // le code reste lisible par l'appli
    const tous = E.LISTE.map(x => x[0]); await poster(E.coder({ ...a, pseudo: "Pseudonyme-Vraiment-Long", propose: tous, cherche: tous }) + "\n" + "c".repeat(32)); await poster("c".repeat(32), env, "retirer");
    const g = envois.pop()[1].embeds[0]; assert.ok(g.fields.every(f => f.value.length <= 1024 && f.name.length <= 256)); assert.ok(JSON.stringify(g).length < 6000);      // limites de Discord
    assert.equal(await poster(code2 + "\n" + k), 200); assert.deepEqual([await liste("talkasha"), envois.length], [[code2], 1]);       // remplacée, Discord n'est pas sollicité deux fois
    assert.deepEqual(await liste("tylezia"), []); assert.equal(await liste("a'--"), 400);
    assert.equal(await poster(k2, env, "retirer"), 200); assert.equal((await liste("talkasha")).length, 1);                             // la clé d'un autre ne retire rien
    assert.ok(!JSON.stringify(db.prepare("SELECT * FROM annonces").all()).includes(k));                                                 // seule son empreinte est gardée
    assert.equal(await poster(k, env, "retirer"), 200); assert.deepEqual(await liste("talkasha"), []);
    await poster(code + "\n" + k); db.exec("UPDATE annonces SET maj = maj - 15 * 86400000"); assert.deepEqual(await liste("talkasha"), []);
    await poster(code + "\n" + k2); assert.equal(db.prepare("SELECT COUNT(*) n FROM annonces").get().n, 1);                            // les anciennes sont effacées
    const panne = { ...env, BASE: undefined }; assert.equal(await liste("talkasha", panne), 503); assert.equal(await poster(code + "\n" + k, panne), 200); assert.equal(await poster(code + "\n" + k, { ...panne, DISCORD_WEBHOOK: "" }), 502);
    const n = envois.length; permis = false; assert.equal(await poster(code + "\n" + k), 429); assert.equal(envois.length, n);
  } finally { globalThis.fetch = vrai; }
});

test("Dopeuls : trajet avec zaaps et transports", () => {
  const T = TRANSPORTS;
  const temples = OUTILS_DONNEES.dopeuls.temples;
  const tous = Object.fromEntries(T.ZAAPS_AMAKNA.map(z => [z.k, true]));
  const sans = T.trajetDopeuls(temples, {}), avec = T.trajetDopeuls(temples, tous);
  assert.equal(avec.route.length, 20);
  assert.equal(new Set(avec.route.map(t => t.id)).size, 20, "chaque temple une seule fois");
  assert.ok(avec.total < sans.total, "les zaaps raccourcissent le tour");
  const ch = T.etapes(avec.route, tous), i = avec.route.findIndex(t => t.id === 226493185);
  assert.equal(ch[i].transport.nom, "le dirigeable"); assert.deepEqual(ch[i].cible, { x: 33, y: -84 }, "Forgelance : /travel vers le temple, le dirigeable est pris tout seul");
  const b = T.etapes([temples.find(t => t.id === 245104642)], { ...tous, source: true })[0];
  assert.equal(b.zaap.k, "source", "Bellaphone par le zaap de La Source s'il est débloqué");
  const b2 = T.etapes([temples.find(t => t.id === 245104642)], tous)[0];
  assert.equal(b2.transport.x, -2, "sinon par le portail");
});

test("Dopeuls : Steamer par le sous-marin", () => {
  const T = TRANSPORTS;
  const c = T.etapes([{ id: 96471552, x: 26, y: 22 }], { village: true })[0];
  assert.equal(c.transport.nom, "le sous-marin"); assert.deepEqual(c.cible, { x: 26, y: 22 }, "/travel vers le temple : le sous-marin est pris tout seul");
});

test("Dopeuls : Forgelance par son zaap s'il est débloqué", () => {
  const T = TRANSPORTS, t = { id: 226493185, x: 33, y: -84 };
  assert.equal(T.etapes([t], { village: true, forgelance: true })[0].zaap.k, "forgelance");
  assert.equal(T.etapes([t], { village: true })[0].transport.nom, "le dirigeable");
});

test("Carte : circuits de récolte en boucle, à pied, sans passer par la mer", () => {
  const C = CircuitsRecolte;
  // île de 10 × 10 avec un bras de mer (colonne 5 vide sauf en haut) ; ressources de part et d'autre
  const pos = new Set();
  for (let x = 0; x < 10; x++) for (let y = 0; y < 10; y++) if (x !== 5 || y === 0) pos.add(x + "," + y);
  const cases = new Map([["2,8", [[1, 3]]], ["8,8", [[1, 5]]], ["1,1", [[1, 1]]]]);
  const [r] = C.calculer({ pos, cases, zaaps: [{ x: 0, y: 9, nom: "Z" }], longueur: 60 });
  assert.equal(r.points, 9, "les trois cartes sont prises");
  assert.ok(r.longueur <= 60);
  assert.deepEqual(r.chemin[0], r.chemin[r.chemin.length - 1], "la boucle revient au zaap");
  assert.ok(r.chemin.every(p => pos.has(p.join(","))), "jamais dans la mer");
  assert.ok(r.chemin.every((p, i) => !i || Math.abs(p[0] - r.chemin[i - 1][0]) + Math.abs(p[1] - r.chemin[i - 1][1]) === 1), "de carte voisine en carte voisine");
  const [court] = C.calculer({ pos, cases, zaaps: [{ x: 0, y: 9, nom: "Z" }], longueur: 10 });
  assert.equal(court.points, 3, "une boucle courte ne prend que la ressource proche");
});

test("Carte : circuits avec zaaps en cours de route", () => {
  const C = CircuitsRecolte;
  // deux îlots reliés par une longue bande : à pied, la ressource lointaine est hors de portée ; par le zaap B, elle est prise
  const pos = new Set();
  for (let x = 0; x < 60; x++) pos.add(x + ",0");
  const cases = new Map([["2,0", [[1, 2]]], ["58,0", [[1, 9]]]]);
  const zaaps = [{ x: 0, y: 0, nom: "A" }, { x: 59, y: 0, nom: "B" }];
  const aPied = C.calculer({ pos, cases, zaaps: [zaaps[0]], longueur: 20 })[0];
  assert.equal(aPied.points, 2);
  const avec = C.calculer({ pos, cases, zaaps, longueur: 20, saut: 4 });
  const r = avec.find(c => c.zaap.nom === "A") || avec[0];
  assert.equal(r.points, 11, "le zaap B mène à la ressource lointaine");
  assert.ok(r.sauts >= 1 && r.longueur <= 20);
  assert.ok(r.troncons.every(t => t.pas.every((p, i) => !i || Math.abs(p[0] - t.pas[i - 1][0]) + Math.abs(p[1] - t.pas[i - 1][1]) === 1)), "à pied dans chaque tronçon");
});

test("Carte : passages bloqués, format, annulation, export et livraison", () => {
  const P = Passages, livres = { 1: { surface: ["0,0|1,0", "5,5"] } };
  assert.ok(Object.values(PASSAGES_LIVRES).every(m => Object.entries(m).every(([e, l]) => ["surface", "sous"].includes(e) && l.every(P.lireEntree))), "le fichier livré est lisible");
  assert.equal(P.lireEntree("0,0|2,0"), null, "cartes non voisines");
  assert.equal(P.lireEntree("<b>"), null);
  const p = P.creer(livres);
  assert.deepEqual(p.entrees("1", "surface"), ["0,0|1,0", "5,5"]);
  // débloquer un passage livré par erreur, bloquer une carte sous terre, un sens unique dans un autre monde
  p.poser("1", "surface", P.lireEntree("0,0|1,0"), false);
  p.poser("1", "sous", ["3,3"], true);
  p.poser("2", "surface", ["-1,4>-1,5"], true);
  assert.deepEqual(p.entrees("1", "surface"), ["5,5"]);
  assert.deepEqual(p.entrees("2", "sous"), []);
  assert.deepEqual(p.compter("2", "surface"), { murs: 0, sens: 1, cartes: 0 });
  // conservé après un redémarrage, et transmissible
  const sauve = JSON.parse(JSON.stringify(p.garder())), q = P.creer(livres, sauve), texte = p.exporter();
  assert.deepEqual(q.tout(), p.tout());
  assert.deepEqual(sauve, { bloque: { 1: { sous: ["3,3"] }, 2: { surface: ["-1,4>-1,5"] } }, ouvre: { 1: { surface: ["0,0|1,0"] } } });
  const r = P.creer(livres);
  assert.deepEqual(r.importer("  " + texte + "\n"), { ok: true, change: true, ignorees: 0 });
  assert.deepEqual(r.tout(), p.tout());
  assert.ok(r.annuler() && !r.peutAnnuler(), "un import s'annule d'un coup");
  assert.deepEqual(r.tout(), P.creer(livres).tout());
  assert.ok(r.retablir()); assert.deepEqual(r.tout(), p.tout());
  assert.equal(r.importer("n'importe quoi").ok, false);
  assert.equal(r.importer('COMPAGNON-PASSAGES:1\n{"bloque":{"1":{"surface":["0,0|9,9","x"],"ciel":["1,1"]}}}').ignorees, 3);
  // une fois livrées, les modifications identiques disparaissent
  assert.equal(P.creer(P.livrer(livres, texte), sauve).modifications(), 0);
  // plusieurs bords d'un même geste s'annulent ensemble
  p.debut(); p.poser("1", "surface", P.lireEntree("7,7|8,7"), true); p.poser("1", "surface", P.lireEntree("7,8|8,8"), true); p.fin();
  assert.equal(p.compter("1", "surface").murs, 2); p.annuler(); assert.equal(p.compter("1", "surface").murs, 0);
});

test("Carte : les circuits contournent les passages bloqués", () => {
  const C = CircuitsRecolte, P = Passages;
  const pos = new Set(); for (let x = 0; x < 6; x++) for (let y = 0; y < 3; y++) pos.add(x + "," + y);
  const cases = new Map([["5,0", [[1, 4]]]]), zaaps = [{ x: 0, y: 0, nom: "Z" }];
  const lancer = p => C.calculer({ pos, cases, zaaps, longueur: 40, murs: p.murs("1", "surface") })[0];
  const p = P.creer({}), mur = y => P.lireEntree("2," + y + "|3," + y);
  assert.equal(lancer(p).longueur, 10);
  p.poser("1", "surface", [...mur(0), ...mur(1)], true);
  const d = lancer(p);
  assert.equal(d.longueur, 18, "détour par la rangée du bas, à l'aller et au retour");
  assert.ok(d.chemin.every((c, i) => !i || !p.murs("1", "surface").has(d.chemin[i - 1].join() + ">" + c.join())), "aucun passage bloqué emprunté");
  p.poser("1", "surface", ["3,2"], true);
  assert.equal(lancer(p), undefined, "carte infranchissable : plus de chemin");
  p.poser("1", "surface", ["3,2"], false); p.poser("1", "surface", [...mur(0), ...mur(1)], false);
  assert.equal(lancer(p).longueur, 10, "tout débloqué");
  // sens unique : l'aller reste direct, le retour fait le détour
  p.poser("1", "surface", ["3,0>2,0", "3,1>2,1"], true);
  assert.equal(lancer(p).longueur, 14);
  p.poser("1", "surface", ["0,0"], true);
  assert.equal(lancer(p), undefined, "zaap sur une carte infranchissable");
});

test("relais : éditeurs de la carte, propositions, refus et rang retiré", async () => {
  const P = Passages, { DatabaseSync } = await import("node:sqlite"), relais = (await import("../relais/relais.mjs")).default, ed = await import("../relais/editeurs.mjs");
  const db = new DatabaseSync(":memory:");
  const prepare = (sql, v = []) => ({ bind: (...x) => prepare(sql, x), run: async () => ({ meta: { changes: Number(db.prepare(sql).run(...v).changes) } }), all: async () => ({ results: db.prepare(sql).all(...v) }), first: async () => db.prepare(sql).get(...v) || null });
  const env = { BASE: { prepare }, ATELIER: { limit: async () => ({ success: true }) } };
  const demander = async (action, d) => { const r = await relais.fetch(new Request("https://r/editeur/" + action, { method: "POST", body: typeof d === "string" ? d : JSON.stringify(d) }), env); return { statut: r.status, ...(await r.json()) }; };
  const chef = ed.codeNeuf();
  db.exec(ed.TABLE); db.prepare("INSERT INTO editeurs VALUES ('CHEF', ?, 'Chef', 'admin', 1, ?, ?, 0, 0)").run(await ed.empreinte(chef), ed.VIDE, ed.VIDE);
  // sans code valable, rien
  for (const d of ["x", "null"]) assert.equal((await demander("entrer", d)).statut, 400);
  for (const code of ["", ed.codeNeuf(), "' OR 1=1 --"]) assert.equal((await demander("entrer", { code })).statut, 403);
  // le responsable crée un éditeur ; un éditeur ne peut pas en créer
  assert.equal((await demander("ajouter", { code: chef, nom: "<b>" })).statut, 400);
  const max = (await demander("ajouter", { code: chef, nom: "Max" })).nouveau;
  assert.match(max, /^EDIT(-[A-Z2-9]{5}){4}$/);
  assert.equal((await demander("ajouter", { code: chef, nom: "max" })).statut, 400, "nom déjà pris");
  assert.equal((await demander("ajouter", { code: max, nom: "Ami" })).statut, 403);
  assert.equal((await demander("retirer", { code: max, id: "CHEF" })).statut, 403);
  assert.ok(!JSON.stringify(db.prepare("SELECT * FROM editeurs").all()).includes(max), "le code n'est jamais gardé");
  // Max envoie ; un second PC en retard est prévenu au lieu d'effacer
  const pMax = P.creer({}); pMax.poser("1", "surface", [...P.lireEntree("0,0|1,0"), ...P.lireEntree("5,5|5,6")], true);
  const e1 = await demander("envoyer", { code: max, base: 0, passages: pMax.garder() }); assert.equal(e1.statut, 200);
  const tard = await demander("envoyer", { code: max, base: 0, passages: { bloque: {}, ouvre: {} } });
  assert.equal(tard.statut, 409); assert.deepEqual(tard.passages, pMax.garder());
  assert.equal((await demander("envoyer", { code: max, base: e1.maj, passages: { bloque: { 1: { surface: ["<script>"] } } } })).statut, 400);
  assert.equal((await demander("envoyer", "x".repeat(600001))).statut, 413);
  // le responsable voit la proposition, en accepte une, refuse l'autre
  const vu = await demander("entrer", { code: chef }), pChef = P.creer({}), prop = pChef.propositions(vu.autres[0].passages, vu.refus);
  assert.equal(vu.autres[0].nom, "Max"); assert.equal(P.compte(prop), 2);
  pChef.poser("1", "surface", P.lireEntree("0,0|1,0"), true);
  const refus = pChef.propositions(vu.autres[0].passages, null);
  assert.deepEqual(refus.bloque, { 1: { surface: ["5,5|5,6"] } });
  assert.equal((await demander("envoyer", { code: chef, base: 0, passages: pChef.garder(), refus })).statut, 200);
  assert.equal((await demander("envoyer", { code: max, base: e1.maj, passages: pMax.garder(), refus: P.unir([]) })).statut, 200);
  const chezMax = await demander("entrer", { code: max });
  assert.deepEqual(chezMax.refus, refus, "un éditeur ne touche pas aux refus");
  assert.ok(!("id" in chezMax.autres[0]) && chezMax.autres[0].nom === "Chef");
  assert.ok(pMax.oublier(chezMax.refus)); assert.deepEqual(pMax.entrees("1", "surface"), ["0,0|1,0"]);
  assert.equal(P.compte(pChef.propositions(pMax.garder(), refus)), 0, "plus rien à valider");
  // rang retiré : le code ne marche plus, ses passages restent ; nouveau code, puis effacement
  const id = vu.autres[0].id;
  assert.equal((await demander("retirer", { code: chef, id })).autres[0].actif, false);
  assert.equal((await demander("envoyer", { code: max, base: 0, passages: {} })).statut, 403);
  const bis = (await demander("ajouter", { code: chef, id })).nouveau; assert.equal((await demander("entrer", { code: bis })).nom, "Max");
  assert.equal((await demander("entrer", { code: max })).statut, 403);
  assert.equal((await demander("retirer", { code: chef, id, effacer: true })).autres.length, 0);
  assert.equal((await demander("retirer", { code: chef, id: "CHEF", effacer: true })).statut, 404, "le responsable ne s'efface pas");
});

test("Élevage : sérénité, durées des jauges et chances", () => {
  const E = Elevage, h = s => (s / 3600).toFixed(2);
  assert.deepEqual([-2001, -2000, -1, 1, 2000, 2001].map(s => ["endurance", "maturite", "amour"].filter(j => E.peut(j, s)).join("+")), ["endurance", "endurance+maturite", "endurance+maturite", "maturite+amour", "maturite+amour", "amour"]);
  assert.deepEqual([0, 1, 2, 3].map(i => h(E.dureePalier(i))), ["22.22", "8.33", "3.70", "1.39"]);
  assert.deepEqual([E.chance(1, 1), E.chance(200, 1, true), E.chance(167, 167, true), E.chance(200, 200, true, true)], [30.3, 80.15, 100, 100]);
  assert.equal(E.genetons(9, 1), 502);
  // les conseils mènent toujours à une monture féconde, sans jamais trop s'éloigner de zéro
  for (let s = -5000; s <= 5000; s += 250) {
    let m = { serenite: s, endurance: 0, maturite: 0, amour: 0 }, n = 0;
    while (!E.feconde(m) && n++ < 10) m = E.avancer(m, E.conseil(m), 0, 1e6, true);
    assert.ok(E.feconde(m) && m.temps < 12 * 3600, "départ " + s);
  }
  // calculateurs
  assert.deepEqual(E.pourPoints(20000, 80000), { secondes: 20000, gagne: 20000, reste: 60000, atteint: true });
  assert.deepEqual(E.pourPoints(20000, 90000), { secondes: 15000, gagne: 20000, reste: 70000, atteint: true }, "10 000 points à +20, puis 10 000 à +10");
  assert.deepEqual(E.pourPoints(50000, 20000), { secondes: 20000, gagne: 20000, reste: 0, atteint: false });
  assert.equal(h(E.pourPoints(200000, 200000).secondes), "35.65");
  for (const s of [-5000, -1500, 0, 700, 5000]) for (const pal of [0, 1, 2, 3]) { const p = E.programme({ serenite: s, endurance: 0, maturite: 0, amour: 0 }, pal); assert.ok(E.feconde(p.fin) && p.etapes.every((e, i) => e.s > 0 && (!i || e.j.join() !== p.etapes[i - 1].j.join())) && p.etapes.reduce((a, e) => a + e.s, 0) === p.secondes, s + " palier " + pal); }
  assert.deepEqual(E.programme({ serenite: -4000, endurance: 0, maturite: 0, amour: 0 }, 0).etapes.map(e => [e.j.join("+"), e.a]), [["endurance+plus", -2000], ["endurance+maturite", -2000], ["plus+maturite", 10], ["amour+xp", 10]]);
  assert.deepEqual(E.programme({ serenite: 10, endurance: 20000, maturite: 20000, amour: 20000 }, 0).etapes, []);
  assert.deepEqual([E.niveauPour(100), E.niveauPour(100, true), E.niveauPour(100, true, true), E.niveauPour(60)], [234, 167, 100, 100]);
  assert.equal(E.auMoinsUn(.5, 2), .75);
  const vide = E.avancer({ serenite: 3000, endurance: 0, maturite: 0, amour: 0 }, ["endurance"], 3, 600);
  assert.deepEqual([vide.endurance, vide.carburant], [0, 0], "une jauge inutile ne se vide pas");
});
test("Élevage : programme d'un lot", () => {
  const E = Elevage, cibles = { fond: -5000, bas: -500, haut: 500 }, lot = (basse, haute, methode, palier = 0) => E.programmeLot({ basse, haute, methode, ...cibles }, palier), h = r => r.secondes;
  assert.deepEqual(lot(-5000, 5000, "pas").etapes.map(e => [e.j.join("+"), e.a, e.s]), [["moins", -5000, 10000], ["plus+endurance", -500, 4500], ["endurance+maturite", -500, 20000], ["plus", 500, 1000], ["amour", 500, 20000]]);
  assert.deepEqual([h(lot(-5000, 5000, "rapide")), h(lot(-5000, -1, "rapide")), h(lot(1, 5000, "rapide"))], [46010, 41000, 41000], "séparer négatives et positives évite le trajet perdu");
  assert.deepEqual([lot(1, 5000, "rapide").cote, lot(-3000, -2000, "rapide").egalise, lot(-3000, 0, "rapide").egalise], ["haut", false, true]);
  // chaque monture du lot finit féconde, et la méthode rapide n'est jamais plus lente
  for (let basse = -5000; basse <= 5000; basse += 500) for (let haute = basse; haute <= 5000; haute += 500) for (const palier of [0, 3]) {
    const r = lot(basse, haute, "rapide", palier), pas = lot(basse, haute, "pas", palier);
    assert.ok(r.reussi && pas.reussi && r.secondes <= pas.secondes, basse + " à " + haute);
    for (let s = basse; s <= haute; s += 500) { let m = { serenite: s, endurance: 0, maturite: 0, amour: 0 }; for (const e of r.etapes) m = E.avancer(m, e.j, palier, e.s, false); assert.ok(E.feconde(m), "monture " + s + " du lot " + basse + " à " + haute); }
  }
});
test("Élevage : enclos laissé seul", () => {
  const E = Elevage, m = (serenite, plus) => ({ serenite, endurance: 0, maturite: 0, amour: 0, ...plus }), r = v => Object.fromEntries(["moins", "plus", "endurance", "maturite", "amour", "xp"].map(j => [j, v]));
  // l'endurance s'arrête à 20 000 et garde le reste ; l'expérience descend jusqu'à zéro
  const a = E.ecouler({ m: [m(-500)], r: r(80000) }, ["endurance", "xp"], 100000);
  assert.deepEqual([a.r.endurance, a.etats.endurance, a.r.xp, a.etats.xp, a.m[0].endurance, a.m[0].xp], [60000, { e: "reserve", depuis: 20000 }, 0, { e: "vide", depuis: 80000 }, 20000, 80000]);
  assert.equal(E.ecouler({ m: [m(-500)], r: r(80000) }, ["endurance", "xp"], 79990).r.xp, 10);
  // sérénité : s'arrête au bord ; l'endurance est bloquée dès que la sérénité passe au-dessus de zéro ; une jauge à 200 000 ralentit de palier en palier
  const b = E.ecouler({ m: [m(-500)], r: r(80000) }, ["plus", "endurance"], 90000);
  assert.deepEqual([b.m[0].serenite, b.etats.plus.e, b.r.plus, b.etats.endurance.e, b.m[0].endurance], [5000, "reserve", 74500, "bloquee", 500]);
  assert.ok(Math.abs(E.ecouler({ m: [m(0)], r: r(200000) }, ["xp"], 1e6).etats.xp.depuis - E.dureeVidage(200000)) < 20);
  // quel que soit le moment du retour, la suite recalculée mène bien tout le lot à « féconde »
  const c = { fond: -5000, bas: -500, haut: 500 };
  for (const methode of ["rapide", "pas"]) for (let basse = -5000; basse <= 5000; basse += 1000) for (let haute = basse; haute <= 5000; haute += 1000) {
    let l = [m(basse), m(haute)];
    for (const e of E.programmeLot({ basse, haute, methode, ...c }, 0).etapes) {
      const fin = E.ecouler({ m: l, r: r(80000) }, e.j, e.s).m;
      for (const tard of [600, 7200, 90000]) { const o = E.ecouler({ m: l, r: r(80000) }, e.j, e.s + tard).m, p = E.programmeLot({ methode: "rapide", ...c, depart: o }, 0); assert.ok(p.reussi, [methode, basse, haute, e.j.join("+"), tard].join(" ")); }
      l = fin;
    }
    assert.ok(l.every(E.feconde), "plan suivi à l'heure " + basse + " " + haute);
  }
});
test("Mon élevage : données des montures et plan de croisements", () => {
  const E = Elevage;
  assert.deepEqual(Object.values(MONTURES).map(l => l.length), [66, 120, 120]);
  for (const [f, l] of Object.entries(MONTURES)) {
    const m = new Map(l.map(x => [x[0], { g: x[2], croix: x[5] }])), id = n => l.find(x => x[1] === n)[0];
    for (const x of l) {
      assert.ok(x[3] > 0 && x[4].split(",").every(b => MONTURES_EFFETS[b.split("|")[1]]) && (x[2] === 1) === !x[5].length, f + " " + x[1]);
      assert.ok(x[5].every(p => p[0] !== p[1] && Math.max(m.get(p[0]).g, m.get(p[1]).g) === x[2] - 1), "parents de " + x[1]);
      const r = E.planifier({ montures: m, cible: x[0], p: .5, clones: true, stock: {} }); assert.ok(r.total > 0 && Number.isFinite(r.couples), x[1]);
    }
    assert.equal(Object.keys(MONTURES_SUCCES[f]).length, 10);
    if (f !== "dragodinde") continue;
    const plan = o => { const r = E.planifier({ montures: m, cible: id("Ébène"), p: 1, clones: false, stock: {}, ...o }); return [r.total, r.couples]; };
    assert.deepEqual([plan({}), plan({ p: .5 }), plan({ p: .5, clones: true })], [[4, 3], [16, 10], [12, 10]]);
    assert.deepEqual(plan({ stock: { [id("Amande et Dorée")]: [1, 0, 0], [id("Dorée")]: [0, 1, 0] } }), [1, 2], "ce qu'on a déjà est déduit");
    assert.deepEqual([plan({ stock: { [id("Dorée")]: [0, 0, 4] } }), plan({ clones: true, stock: { [id("Dorée")]: [0, 0, 4] } })], [[4, 3], [2, 3]], "les stériles ne comptent que clonées");
  }
});

test("Barnabé : plan, sorts, tours et conseil", () => {
  const M = BarnabeMoteur, P = M.creerPlan(), C = M.C, e = M.depart();
  const poser = (actif, places) => { const x = M.copier(e); x.actif = actif; x.pa = M.TYPES[actif].pa; x.pm = M.TYPES[actif].pm; Object.entries(places).forEach(([k, c]) => { if (!x.u[k]) x.u[k] = M.unite(k, c); x.u[k].c = c; }); return x; };
  Object.values(e.u).forEach(x => assert.ok(P.sol[x.c], "chacun part du sol"));
  // dégâts moyens : Bleuph 31 à 36, 800 de caractéristique, 9 % de vulnérabilité moyenne eau / air de Soissanth
  assert.equal(M.degats(poser("eca", { eca: C(0, 0) }), "eca", "soissanth", M.SORTS.bleuph), 329);
  const t = M.copier(e); t.u.trantroa.pv = 900;
  assert.ok(M.degats(t, "trantroa", "barnabe", M.SORTS.haleine) - M.degats(e, "trantroa", "barnabe", M.SORTS.haleine) === 990, "Trantroa blessé frappe plus fort");
  // vue coupée par un bloc et par un combattant, pas par un fossé
  const bloc = [...P.bloc.keys()].find(c => P.bloc[c] && P.sol[c - 1] && P.sol[c + 1]);
  assert.equal(M.vue(P, bloc - 1, bloc + 1), false);
  assert.equal(M.vue(P, C(-6, 0), C(-6, 4), new Set([C(-6, 2)])), false);
  assert.equal(M.vue(P, C(-6, 0), C(-6, 4)), true);
  // Trait de Recul pousse de 4 cases, arrêté par un combattant ; Morve attire au contact
  const r = poser("cra", { cra: C(-6, -2), seith: C(-6, 0), vindeux: C(-6, 3) });
  assert.equal(M.lancer(P, r, "recul", C(-6, 0)).u.seith.c, C(-6, 2));
  const m = poser("barnabe", { barnabe: C(-6, -2), seith: C(-6, 3) });
  assert.equal(M.lancer(P, m, "morve", C(-6, 3)).u.seith.c, C(-6, -1));
  // ordre de jeu : les gladiateurs jouent après l'Entraîneur, le dernier invoqué en premier
  const un = M.conseiller(P, e);
  assert.deepEqual(un.etapes.map(x => x.k), ["cra", "feca", "eca"]);
  assert.deepEqual(un.apres.ordre.slice(0, 5), ["moi", "eca", "feca", "cra", "trantroa"]);
  let s = M.suivant(un.apres); assert.equal(s.actif, "eca");
  // une case d'arrivée choisie est respectée, l'absence de choix aussi
  const but = [...M.atteignables(P, s.u.eca.c, 3, M.occupees(s, "eca")).keys()].at(-1);
  assert.equal(M.conseiller(P, s, { arrivee: but }).apres.u.eca.c, but);
  assert.ok(M.conseiller(P, s, null));
  // un démon presque mort et à portée est achevé
  const f = poser("eca", { eca: C(-6, 0), seith: C(-6, 2) }); f.u.seith.pv = 200;
  assert.equal(M.conseiller(P, f).apres.u.seith.pv, 0);
  const g = M.copier(e); M.DEMONS.forEach(k => { g.u[k].pv = 0; }); assert.equal(M.issue(g), "gagne");
  g.u.barnabe.pv = 0; assert.equal(M.issue(g), "perdu");
});

test("Barnabé : un trou arrête la marche et les poussées, jamais la vue", () => {
  const M = BarnabeMoteur, P = M.creerPlan(), C = M.C, sol = (i, j) => M.existe(i, j) && P.sol[C(i, j)], vide = (i, j) => M.existe(i, j) && !P.sol[C(i, j)] && !P.bloc[C(i, j)];
  let n = 0;
  for (let c = 0; c < M.NC; c++) for (const [a, b] of [[1, 0], [0, 1]]) {
    const i = M.I(c), j = M.J(c);
    if (!vide(i, j) || !sol(i - a, j - b) || !sol(i + a, j + b)) continue;          // un trou large d'une case, sol des deux côtés
    const de = C(i - a, j - b), vers = C(i + a, j + b); n++;
    assert.equal(M.vue(P, de, vers), true, `on voit par-dessus le trou ${i},${j}`);
    assert.ok(!M.atteignables(P, de, 2).has(vers) && !M.atteignables(P, de, 9).has(c), "on ne marche pas dessus");
    if (sol(i - 2 * a, j - 2 * b)) {
      const e = M.depart(); e.actif = "cra"; e.pa = 10; e.u.cra = M.unite("cra", C(i - 2 * a, j - 2 * b)); Object.keys(e.u).forEach(k => { if (k !== "cra" && k !== "seith") e.u[k].pv = k === "barnabe" ? 5100 : 0; }); e.u.seith.c = de;
      assert.equal(M.lancer(P, e, "recul", de).u.seith.c, de, "la poussée s'arrête au bord du trou");
    }
  }
  assert.ok(n >= 6, n + " traversées de trou vérifiées");
  console.log("traversées vérifiées :", n);
});

test("Barnabé : dans des combats entiers, personne ne traverse un trou ni un bloc", () => {
  const M = BarnabeMoteur, P = M.creerPlan(); let pas = 0, poussees = 0;
  for (let g = 0; g < 4; g++) {
    let e = M.depart();
    for (let n = 0; n < 90 && !M.issue(e); n++) {
      const k = e.actif;
      if (M.TYPES[k].camp === 2) { const l = [...M.atteignables(P, e.u[k].c, e.pm, M.occupees(e, k)).keys()], b = e.u.barnabe.c; l.sort((x, y) => M.distance(x, b) - M.distance(y, b)); e = M.demonJoue(e, l[g % Math.min(4, l.length)], []); }
      else {
        const r = M.conseiller(P, e); let ici = e.u[k].c;
        r.etapes.forEach(t => {
          if (t.t === "va") t.chemin.forEach(c => { assert.ok(P.sol[c] && M.distance(ici, c) === 1); ici = c; pas++; });
          (t.deplaces || []).forEach(([, a, b]) => { const di = Math.sign(M.I(b) - M.I(a)), dj = Math.sign(M.J(b) - M.J(a)); assert.ok(!di || !dj); for (let c = a; c !== b;) { c = M.C(M.I(c) + di, M.J(c) + dj); assert.ok(P.sol[c], "poussé sur un trou"); } poussees++; });
        });
        e = r.apres;
      }
      Object.keys(e.u).forEach(q => assert.ok(P.sol[e.u[q].c]));
      e = M.suivant(e);
    }
  }
  assert.ok(pas > 100 && poussees > 5, pas + " pas, " + poussees + " poussées");
});

test("Barnabé : tours de 5 actions et deux déplacements au plus, l'Ecaflip fait avancer l'Entraîneur", () => {
  const M = BarnabeMoteur, plan = M.creerPlan();
  let e = M.depart(), vus = 0;
  for (let n = 0; n < 60 && !M.issue(e); n++) {
    if (M.TYPES[e.actif].camp !== 2) {
      const r = M.conseiller(plan, e, M.COURTS);
      if (e.actif !== "moi") { vus++; const l = r.etapes.filter(t => t.s !== "saut"); assert.ok(l.length <= 6 && l.filter(t => t.t === "va").length <= 2, e.actif + " : " + r.etapes.length); }
      e = r.apres;
    }
    if (!M.issue(e)) e = M.suivant(e);
  }
  assert.ok(vus > 10);
  let f = M.depart(); f = M.suivant(M.conseiller(plan, f, M.COURTS).apres);
  const r = M.conseiller(plan, f, M.COURTS);
  assert.equal(r.etapes.filter(t => t.s === "saut" && t.c === f.u.moi.c).length, 3);
  assert.equal(r.apres.u.moi.plusPm, 3);
});

test("lecture des PV sous la souris : nom, nombre, pièges", () => {
  const { lire, voter } = LecturePv, persos = [["seith", "Seith", 3900], ["trantroa", "Trantroa", 3900], ["soissanth", "Soissanth", 3900], ["cra", "Crâ", 2100]];
  const m = (...l) => l.flatMap(([y, t, x = 0]) => { let d = x; return t.split(" ").map(s => { const w = s.length * 9, r = { t: s, x: d, y, w, h: 14 }; d += w + 6; return r; }); });
  assert.deepEqual(lire(m([0, "Seith"], [20, "2 450 / 3 900 PV"]), persos, ""), { cle: "seith", pv: 2450 });
  assert.deepEqual(lire(m([0, "Trantr0a (Niv. 200)"], [20, "3900"]), persos, "trantroa"), { cle: "trantroa", pv: 3900 });
  assert.deepEqual(lire(m([0, "Soissanlh"], [20, "712"], [40, "12 PA 5 PM"]), persos, ""), { cle: "soissanth", pv: 712 });
  assert.deepEqual(lire(m([0, "Seith (1875)"], [20, "20 % Terre"]), persos, ""), { cle: "seith", pv: 1875 });
  assert.deepEqual(lire(m([-40, "1980"]), persos, "cra"), { cle: "cra", pv: 1980 });
  assert.ok(lire(m([-40, "1980"]), persos, "").erreur);                         // ni nom ni case : rien n'est deviné
  assert.ok(lire(m([0, "Seith"], [20, "9999"]), persos, "").erreur);            // au-dessus du maximum
  assert.ok(lire([], persos, "seith").erreur);
  const a = m([0, "Seith"], [20, "245"]), b = m([0, "Seith"], [20, "2 450"]);
  assert.deepEqual(voter([[], a, b, b], persos, ""), { cle: "seith", pv: 2450 });
  assert.ok(voter([[], []], persos, "").erreur && voter([], persos, "").erreur);
});

test("classes : éléments, familles, textes et précisions des sorts", () => {
  const b = { sous: { 9: { 1: [[96, 5, 9, 0, 0, 0, 0, "A", "I", "P", 1, 1, 5, 9]] } }, noms: {}, sorts: {}, etats: { 7: "Pesanteur" }, monstres: {}, effets: { 99: "#1{{~1~2 à }}#2 dommages Feu", 5: "Repousse de #1 case{{~ps}}{{~zs}}" } };
  const feu = [99, 10, 14, 0, 0, 0, 0, "A,E7", "I", "C", 2, 1, 12, 16], pousse = [5, 2, 0, 0, 0, 0, 0, "a,A,ICH{11,12}", "I", "P", 1, 1, 2, 0], piege = [400, 9, 1, 0, 0, 0, 0, "A", "I", "P", 1, 1, 9, 1], g = { l: 1, e: [feu, pousse, piege] };
  assert.deepEqual(Classes.elements(b, g), [2, 3]);
  assert.deepEqual(Classes.familles(b, g).sort(), ["degats", "placement", "pose"]);
  assert.equal(Classes.texteEffet(b, feu), "10 à 14 dommages Feu");
  assert.deepEqual(Classes.precisions(b, feu), ["ennemis", "si la cible a l'état Pesanteur", "cercle de 2"]);
  assert.ok(Classes.precisions(b, pousse).includes("dans la Bellaura"));
  assert.equal(Classes.grade({ g: [{ l: 1 }, { l: 60 }, { l: 120 }] }, 100).l, 60);
});

test("lignées du Bellaphone et conseils de donjon : données complètes", () => {
  assert.equal(LIGNEES.length, 6); assert.deepEqual(LIGNEES.map(l => l.aura).sort(), [11, 12, 13, 14, 15, 16]);
  assert.ok(LIGNEES.every(l => l.allies && l.ennemis && l.ultime.nom && l.ultime.effets.length === 3));
  for (const [id, c] of Object.entries(CONSEILS_DONJONS)) { assert.ok(c.bref && c.eviter.length && c.faire.length && Array.isArray(c.doute), id); assert.ok(c.ordre.every(([m, t]) => Number.isInteger(m) && t), id); assert.ok(c.eviter.length <= 6 && c.faire.length <= 5 && c.ordre.length <= 4, id); }
  assert.ok(Object.keys(CONSEILS_DONJONS).length >= 138);
});

test("chemins des quêtes : passages lisibles, dans l'ordre", () => {
  const l = Object.values(CHEMINS_QUETES);
  assert.ok(l.length > 600);
  for (const c of l) for (const p of c) { assert.ok(p.length === 5 || (p.length === 6 && Array.isArray(p[5]))); assert.ok(p.slice(0, 4).every(Number.isInteger) && p[3] >= 0 && p[3] < 560); assert.match(p[4], /^[pb][nseo]?$/); }
});

test("niveaux : courbes croissantes, repères connus, saisies et gains", () => {
  for (const [k, c] of Object.entries(Niveaux.COURBES)) { assert.equal(c[0], k === "omega" ? 5555424000 : 0, k); for (let i = 1; i < c.length; i++) assert.ok(c[i] > c[i - 1], k + " " + (i + 1)); }
  assert.deepEqual([["perso", 100], ["perso", 200], ["omega", 0], ["omega", 1], ["omega", 100], ["metier", 200], ["monture", 100], ["monture", 200], ["familier", 100], ["guilde", 20]].map(x => Niveaux.cumul(...x)), [95886000, 5555424000, 5555424000, 5605424000, 14079493147, 398000, 172668, 867582, 179592, 1870]);
  assert.deepEqual([Niveaux.place("metier", 899), Niveaux.place("metier", 900), Niveaux.place("guilde", 5000), Niveaux.place("omega", 5615424000)], [{ niveau: 9, xp: 179 }, { niveau: 10, xp: 0 }, { niveau: 20, xp: 0 }, { niveau: 1, xp: 10000000 }]);
  assert.deepEqual(["50 %", "1,5 M", "95 886 500", "100 %", "abc", ""].map(t => Niveaux.lireXp("perso", 100, t)), [1968500, 1500000, 500, null, null, 0]);
  const j = 86400000, t = new Date(2026, 5, 15, 12).getTime(); let p = Niveaux.noter([], 100, t - 2 * j);
  p = Niveaux.noter(p, 150, t - 2 * j); p = Niveaux.noter(p, 180, t - 2 * j + 1000); p = Niveaux.noter(p, 300, t); assert.equal(p.length, 3);
  assert.deepEqual(Niveaux.gains(p, t), { jour: 120, semaine: 200, total: 200, moyenne: 100 }); assert.equal(Niveaux.noter(p, 10, t).length, 1);
});

test("succès de donjon : ensemble ou séparés", () => {
  const s = (id, critere, description, cibleId = 9) => ({ id, nom: "S" + id, defi: critere === null ? null : { nom: "x", critere, description: description || "", cibleId } });
  const base = s(1, null), duo = s(2, "ST<20", "avec 2 personnages maximum"), hardi = s(3, "TD<2,hc0,e1"), prudent = s(4, "TD>1,hc0,e1"), compagnon = s(5, "Ma=0", "avec 4 personnages minimum"), statue = s(6, "Tm<1,0"), zombie = s(7, "TM=1,0"), premier = s(8, "CK#9,1");
  const lots = l => SuccesEnsemble.calculer(0, l, l).combats.map(c => c.succes.map(x => x.id));
  assert.deepEqual(lots([base, duo, hardi, premier]), [[1, 2, 3, 8]]);
  assert.deepEqual(lots([base, hardi, prudent]), [[1, 3], [4]]);
  // le combat à 4, de toute façon nécessaire, prend le plus de succès possible
  assert.deepEqual(lots([base, duo, hardi, compagnon]), [[1, 2], [3, 5]]);
  const r = SuccesEnsemble.calculer(0, [statue, zombie], [statue, zombie]);
  assert.deepEqual([r.combats.length, r.mini, r.separes[0].non], [2, 1, false]);   // difficile, mais possible
  // un combat par boss quand le donjon en a plusieurs ; rien à calculer pour un seul succès
  assert.deepEqual(lots([base, duo, s(11, null), s(12, "TD<2,hc0,e1", "", 10)]), [[1, 2], [11, 12]]);
  assert.equal(SuccesEnsemble.calculer(0, [base, duo], [duo]), null);
  // aucune contradiction laissée dans un même combat, quelles que soient les règles
  const tous = [duo, hardi, prudent, compagnon, statue, zombie, premier, s(9, "TM=m,0"), s(10, "Ck#9,1")];
  for (const c of SuccesEnsemble.calculer(0, tous, tous).combats) for (const a of c.succes) for (const b of c.succes) if (a !== b) { const k = SuccesEnsemble.lien(a, b); assert.ok(!k || !k.non); }
});

test("passages : ceux du jeu servent de fond, les corrections du joueur restent", () => {
  const P = Passages.creer({ 1: { surface: ["9,9"] } }, { bloque: { 1: { surface: ["0,0|1,0", "3,3|4,3"] } }, ouvre: {} });
  P.poser("1", "surface", ["7,7>8,7"], true);
  const v = P.version(); P.fonder({ 1: ["0,0|1,0", "5,5|6,5"] });
  assert.ok(P.version() > v);
  assert.deepEqual(P.entrees("1", "surface"), ["0,0|1,0", "3,3|4,3", "5,5|6,5", "7,7>8,7", "9,9"]);
  P.poser("1", "surface", ["5,5>6,5", "6,5>5,5"], false);
  P.fonder({ 1: ["0,0|1,0", "5,5|6,5"] });
  assert.ok(!P.murs("1", "surface").has("5,5>6,5"), "débloqué par le joueur : le reste après une mise à jour des données");
  assert.deepEqual(P.garder().bloque, { 1: { surface: ["3,3|4,3", "7,7>8,7"] } });
});

test("guide des Dofus : 30 Dofus et la Réunification, étapes et renvois valides", () => {
  const l = vm.runInNewContext(lire("ui/js/donnees-dofus.js") + ";JSON.stringify(DOFUS_JEU)"), G = JSON.parse(l), ids = new Set(G.map(g => g.id));
  assert.equal(G.filter(g => g.objets.length).length, 30); assert.equal(G.filter(g => g.primordial).length, 6);
  G.forEach(g => {
    assert.ok(g.min <= g.max && g.etapes.length, g.nom);
    [...g.avant, ...g.etapes].forEach(([genre, id, nom]) => assert.ok([1, 2, 3, 4].includes(genre) && id > 0 && (genre === 4 ? ids.has(id) : genre === 1 || nom), g.nom + " : " + id));
  });
});

// tour 8 d'un vrai combat perdu (2027-01-01) : gros sort certain au prochain tour, avec 6 PM ; l'ancien calcul gâchait Courage ou restait dans un coin
test("Dark Vlad : fuir assez loin sans gâcher Courage", () => {
  const M = EmeraudeMoteur, e = { moi: 214, vlad: 189, relances: { ardeur: 1, ferocite: 3, vivacite: 2, vigueur: 4, courage: 0 }, clairvoyance: true, compteurs: { fd: 20, ek: 0, vit: 0 }, courageux: false, pvMoi: 7750, pvVlad: 10500, malus: 1 };
  const r = M.prevoir(M.creerPlan(), e, [["vit", "cycle", "courte"]]);
  assert.equal(r.menace, ""); assert.equal(r.coup.sort, "");
});

test("inviter le groupe : qui est proposé, réglages abîmés, noms", () => {
  const R = Inviter.lireReglages({ sans: ["BBB", 3], amis: ["Zed", "x y"], equipes: [null, { n: "Duo", noms: ["Loin"] }], equipe: "?" });
  assert.equal(R.equipe, ""); assert.equal(Inviter.lireReglages("x").equipes.length, 0);
  const e = { connectes: ["Aaa", "Bbb", "Ccc"], devant: "Aaa", groupe: ["Ccc", "Ddd"] }, vu = () => Inviter.lignes(R, e).map(l => l.nom + (l.coche ? "+" : "-")).join(" ");
  assert.equal(vu(), "Bbb- Ccc+ Ddd- Zed-");
  Inviter.cocher(R, Inviter.lignes(R, e)[0], true); Inviter.cocher(R, Inviter.lignes(R, e)[2], true); assert.equal(vu(), "Bbb+ Ccc+ Ddd+ Zed-");
  assert.equal(Inviter.suivant(Inviter.lignes(R, e), new Set(["bbb", "ccc"])).nom, "Ddd");
  R.equipe = "Duo"; assert.equal(vu(), "Bbb- Ccc- Ddd- Zed- Loin+");
  assert.deepEqual(Inviter.lignes(Inviter.lireReglages(null), { connectes: ["Ile-Ici"], devant: null, groupe: ["lle-lcl", "Ile-Ici"] }).map(l => l.nom), ["Ile-Ici"], "I lu comme un l dans Mon groupe : pas de doublon");
  assert.ok(Inviter.nomValide("Éléa-Essai") && !Inviter.nomValide("a b") && !Inviter.nomValide("-ab"));
});
