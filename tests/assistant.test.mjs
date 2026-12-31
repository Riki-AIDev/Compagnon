// Moteur de choix de l'Assistant : ce qui doit rester vrai quand on change ses réglages.
import test from "node:test";
import assert from "node:assert/strict";
import { AssistantMoteur as M } from "../ui/js/assistant-moteur.js";

const lieu = (sz, x, zaap = 2) => ({ sz, monde: 1, x, y: 0, zaap });
const o = x => ({ cle: x.nom, genre: "quete", niveau: 150, fait: 0, reste: 3, xp: 0, kamas: 0, points: 0, rare: 0, ouvre: 0, minutes: 20, lieu: lieu(1, 0), dofus: [], amis: 0, ...x });
const c = (x = {}) => ({ niveau: 150, but: "equilibre", vise: 0, besoinXp: 16e6, ici: lieu(1, 0), ...x });
const premier = (l, ctx) => M.classer(l, ctx)[0].o.nom;

test("à valeur égale, le plus court et le plus proche passent devant", () => {
  assert.equal(premier([o({ nom: "long", points: 30, minutes: 90 }), o({ nom: "court", points: 30 })], c()), "court");
  assert.equal(premier([o({ nom: "loin", points: 30, lieu: lieu(9, 80, 20) }), o({ nom: "ici", points: 30 })], c()), "ici");
});
test("un donjon trop facile ne passe plus devant un contenu de son niveau, sauf pour les points de succès", () => {
  const l = [o({ nom: "facile", genre: "donjon", niveau: 40, points: 20, minutes: 9 }), o({ nom: "adapté", genre: "donjon", niveau: 190, points: 30, minutes: 22, xp: 2e6 })];
  assert.equal(premier(l, c({ niveau: 199, besoinXp: 5e7 })), "adapté");
  assert.equal(premier(l, c({ niveau: 199, besoinXp: 5e7, but: "succes" })), "facile");
});
test("le Dofus visé commande le choix", () => {
  const d = (id, reste, travail) => ({ id, nom: "Dofus " + id, reste, travail, noeuds: 9, etapes: 1 });
  const l = [o({ nom: "autre", points: 50, dofus: [d(1, 30, 20)] }), o({ nom: "visé", minutes: 60, dofus: [d(2, 900, 60)] })];
  assert.equal(premier(l, c({ but: "dofus", vise: 2 })), "visé");
  assert.equal(premier(l, c()), "autre");
});
test("une récompense à récupérer passe en premier", () => assert.equal(premier([o({ nom: "gros", points: 60, ouvre: 40 }), o({ nom: "recompense", recompense: true, minutes: 3 })], c()), "recompense"));
test("profiter à plusieurs personnages compte", () => assert.equal(premier([o({ nom: "seul", points: 30 }), o({ nom: "groupe", points: 30, amis: 5 })], c()), "groupe"));
test("les raisons ne citent que ce qui a pesé", () => {
  const ctx = c(), x = M.noter(o({ nom: "a", points: 60, kamas: 100 }), ctx), r = M.raisons(x, ctx);
  assert.ok(r.some(t => /60 points/.test(t))); assert.ok(!r.some(t => /kamas/.test(t)));
});
test("aucune note absurde, même sans données", () => {
  for (const but of Object.keys(M.BUTS)) for (const n of [1, 60, 200]) {
    const x = M.noter({ cle: "x", nom: "x", genre: "quete", niveau: 1 }, c({ niveau: n, but, ici: null, besoinXp: 0 }));
    assert.ok(Number.isFinite(x.note) && x.note >= 0);
  }
});

test("refus : au fond le jour même, puis selon la raison, puis oubliés", () => {
  const J = 86400000, T = new Date("2026-12-30T12:00").getTime(), o = (cle, genre, niveau, minutes) => ({ cle, genre, nom: cle, niveau, minutes, points: 40, reste: 2, fait: 0 });
  const note = (x, refus, t = T) => M.noter(x, { but: "succes", niveau: 100, refus, maintenant: t }).note, r = (raison, t = T) => [{ cle: "a", genre: "donjon", niveau: 80, minutes: 60, t, r: raison }];
  const a = o("a", "donjon", 80, 60), dur = o("b", "donjon", 90, 30), facile = o("c", "donjon", 60, 30), long = o("d", "quete", 60, 90);
  assert.ok(note(a, r("")) < note(a, []) / 100);
  assert.ok(note(a, r(""), T + 2 * J) < note(a, []) && note(a, r(""), T + 8 * J) === note(a, []));
  assert.equal(note(facile, r("")), note(facile, []));
  assert.ok(note(facile, r("genre")) < note(facile, [])); assert.equal(note(long, r("genre")), note(long, []));
  assert.ok(note(long, r("long")) < note(long, [])); assert.equal(note(facile, r("long")), note(facile, []));
  assert.ok(note(dur, r("dur")) < note(dur, [])); assert.equal(note(facile, r("dur")), note(facile, []));
  assert.equal(M.refusActifs(r("genre", T - 15 * J), T).length, 0);
});

test("taille du groupe : solo prudent, Duo et Trio au bon nombre", () => {
  const o = (niveau, plus) => ({ cle: "a", genre: "donjon", nom: "a", niveau, minutes: 40, points: 40, reste: 2, fait: 0, amis: 7, ...plus }), n = (x, taille) => M.noter(x, { but: "succes", niveau: 100, taille });
  assert.ok(n(o(95), 1).note < n(o(95), 2).note && n(o(95), 2).note < n(o(95), 4).note, "près de son niveau, plus on est, mieux c'est");
  assert.equal(n(o(40), 1).equipe.k, 1); assert.equal(n(o(40), 1).equipe.temps, 1);
  assert.equal(n(o(95), 1).equipe.dur, true); assert.equal(n(o(95), 8).equipe.dur, false);
  assert.equal(n(o(50), 1).equipe.amis, 0); assert.equal(n(o(50), 3).equipe.amis, 2);
  const duo = o(50, { duo: 1, seulementPetit: true });
  assert.equal(n(duo, 2).equipe.juste, 2); assert.equal(n(duo, 1).equipe.trop, 0);
  assert.deepEqual([n(duo, 8).equipe.trop, n(duo, 8).equipe.amis], [2, 1]);
  assert.equal(n(o(50, { duo: 1, seulementPetit: false }), 8).equipe.trop, 0);
  assert.ok(M.raisons(n(duo, 8), { but: "succes", niveau: 100, taille: 8 }).some(x => /dehors/.test(x)));
  assert.equal(n({ ...o(50), genre: "quete" }, 0).minutes, 40);
});
