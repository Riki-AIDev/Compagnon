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
  M.SALLES.forEach(s => s.chemins.forEach(([nom, c]) => {
    assert.ok(!c.some(x => s.trous.includes(x)), s.id + " : trou sur « " + nom + " »");
    c.slice(1).forEach((x, i) => assert.ok(M.voisins(c[i]).some(v => v[0] === x), s.id + " : saut de " + c[i] + " à " + x));
  }));
});

test("validation en groupe : qui la reçoit, correction sans toucher à l'existant", () => {
  const c = vm.createContext({ window: { addEventListener() {} }, document: { getElementById: () => null }, setTimeout, clearTimeout, uid: () => "x", envoyer() {} });
  vm.runInContext(lire("ui/js/02-etat.js") + `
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
