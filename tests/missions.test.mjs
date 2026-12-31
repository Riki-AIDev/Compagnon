// Missions de guilde (données et code de partage) et signalements du relais.
import test from "node:test";
import assert from "node:assert/strict";
import { MISSIONS, MISSIONS_CATS, MISSIONS_RANGS } from "../ui/js/donnees-missions.js";
import { CodeMissions, LectureMissions } from "../ui/js/missions-moteur.js";
import relais from "../relais/relais.mjs";

test("missions : numéros uniques, catégories connues, textes complets", () => {
  assert.equal(new Set(MISSIONS.map(m => m[0])).size, MISSIONS.length);
  assert.ok(MISSIONS.length > 400);
  for (const [id, nom, cat, niv, pts, jetons, quoi, nb, , rang] of MISSIONS) {
    assert.ok(MISSIONS_CATS[cat] && nom && quoi && nb >= 1 && niv >= 0 && niv <= 200 && pts >= 0 && jetons >= 0, "mission " + id);
    assert.ok(MISSIONS_RANGS[rang], "rang de la mission " + id);          // le rang du jeu ne suit pas toujours le niveau conseillé
    assert.doesNotMatch(quoi + nom, /[{}]|undefined|null/, "mission " + id);
    if (nb > 1) assert.ok(quoi.includes(String(nb)), "la quantité est dans le texte de la mission " + id);
  }
});
test("code de guilde : aller-retour, semaine, erreurs", () => {
  const connues = new Set(MISSIONS.map(m => m[0])), ids = MISSIONS.slice(0, 12).map(m => m[0]), s = "2026-12-29", code = CodeMissions.coder(s, [...ids, ids[0]]);
  assert.deepEqual(CodeMissions.lire("Salut la guilde ! " + code + " à mardi", s, connues), { erreur: "", ids, ignorees: 0 });
  assert.equal(CodeMissions.lire(code, "2027-01-05", connues).erreur, "passee");
  assert.equal(CodeMissions.lire(code, "2026-12-22", connues).erreur, "future");
  assert.equal(CodeMissions.lire("bonjour", s, connues).erreur, "inconnu");
  assert.equal(CodeMissions.lire("COMPAGNON-GUILDE:1.20261229.zzzz", s, connues).erreur, "vide");
  assert.deepEqual(CodeMissions.lire("COMPAGNON-GUILDE:1.20261229.zzzz-" + ids[0].toString(36), s, connues), { erreur: "", ids: [ids[0]], ignorees: 1 });
  assert.ok(CodeMissions.coder(s, MISSIONS.map(m => m[0])).length < 256, "tient dans une ligne de chat");
});
test("missions lues sur deux captures : les 12, avec l'avancement, à toute taille d'interface", async () => {
  const r = JSON.parse(await (await import("node:fs/promises")).readFile(new URL("./missions-releves.json", import.meta.url), "utf8")), ids = new Set();
  const noms = { haut: ["Antre de Crocabulia", "Goulet du Rasboul", "Régulation des Arak-haï", "Régulation des Dragoeufs Protecteurs", "Régulation des Herboricoles", "Régulation des Muldos"], bas: ["Fabrique de foux d'artifice", "Plongée en Rêve I", "Régulation des Kozaru", "Régulation des Mulous", "Régulation des Porcos", "Régulation des Rats Bontariens"] };
  const nom = i => MISSIONS.find(m => m[0] === i)[1], mots = (k, e = 1, f = x => x) => r[k].map(([t, x, y, w, h]) => ({ t: f(t), x: 50 + x * e, y: y * e, w: w * e, h: h * e }));
  for (const k of ["haut", "bas"]) for (const e of [0.7, 1, 1.6]) {
    const l = LectureMissions.lireCapture(mots(k, e), MISSIONS);
    assert.deepEqual(l.map(x => nom(x.id)).sort(), noms[k], k + " × " + e); assert.ok(l.every(x => !x.autres.length)); l.forEach(x => ids.add(x.id));
    l.forEach(x => assert.equal(x.v, MISSIONS.find(m => m[0] === x.id)[7] === 50 ? 0 : null, nom(x.id)));
  }
  assert.equal(ids.size, 12); assert.ok(ids.has(166), "palier 3, pas palier 5");
  const avance = LectureMissions.lireCapture(mots("haut", 1, t => t === "0/50" ? "37/50" : t), MISSIONS).find(x => nom(x.id) === "Régulation des Muldos"); assert.equal(avance.v, 37);
  assert.deepEqual(LectureMissions.lireCapture([], MISSIONS), []);
  assert.deepEqual(LectureMissions.lireCapture(mots("haut", 1, t => /^RANG|\d/.test(t) ? t : "xyz"), MISSIONS), [], "texte illisible : rien d'inventé");
});
test("relais : signalements", async () => {
  const vrai = globalThis.fetch, envois = [], oui = { limit: async () => ({ success: true }) }; let salon = 204;
  globalThis.fetch = async (u, o) => { envois.push([u, JSON.parse(o.body)]); return new Response(null, { status: salon }); };
  const env = { DISCORD_SIGNALEMENTS: "https://exemple/prive", DISCORD_WEBHOOK: "https://exemple/public", PAR_JOUEUR: oui, AU_TOTAL: oui };
  const poster = async (d, e = env) => (await relais.fetch(new Request("https://r/signaler", { method: "POST", body: typeof d === "string" ? d : JSON.stringify(d) }), e)).status;
  const bon = { page: "quete", sujet: "Essai (n° 12)", version: "2.9.0.0", texte: "L'étape 3 est fausse @everyone **ici** https://mechant.example [clic](x)", pseudo: "Secret" };
  try {
    for (const d of ["{", {}, { ...bon, page: "toString" }, { ...bon, texte: "court" }, { ...bon, texte: "x".repeat(1001) }, { ...bon, version: "<b>" }]) assert.equal(await poster(d), 400);
    assert.equal(await poster("x".repeat(7000)), 413);
    assert.equal(await poster(bon, { ...env, DISCORD_SIGNALEMENTS: "" }), 503); assert.equal(envois.length, 0);
    assert.equal(await poster(bon, { ...env, PAR_JOUEUR: { limit: async () => ({ success: false }) } }), 429);
    assert.equal(await poster(bon), 200);
    const [u, m] = envois[0], t = JSON.stringify(m);
    assert.equal(u, "https://exemple/prive"); assert.deepEqual(m.allowed_mentions, { parse: [] });
    assert.doesNotMatch(t, /Secret|https:\/\/mechant|\*\*ici|\]\(x/); assert.ok(t.includes("2.9.0.0"));
    salon = 500; assert.equal(await poster(bon), 502);
  } finally { globalThis.fetch = vrai; }
});
