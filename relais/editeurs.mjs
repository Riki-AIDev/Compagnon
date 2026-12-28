/* Éditeurs de la carte : les personnes choisies par le responsable saisissent les passages bloqués, chacun de son côté, et voient ceux des autres.
   Gardé : un nom choisi par le responsable, l'empreinte de son code (jamais le code), ses passages et deux dates. Ni adresse IP, ni autre donnée.
   Le responsable (rang « admin ») crée et retire les codes ; ses propres passages font foi, ceux des autres sont des propositions, et lui seul tient la liste des refus.
     POST /editeur/entrer  {code}                          mon rang, mes passages, ceux des autres, les refus
     POST /editeur/envoyer {code, base, passages, refus?}  remplace mes passages ; 409 s'ils ont changé depuis « base » (autre PC)
     POST /editeur/ajouter {code, nom} ou {code, id}       responsable : nouvel éditeur, ou nouveau code pour un éditeur connu
     POST /editeur/retirer {code, id, effacer?}            responsable : le code ne marche plus ; effacer : ses passages et ses prix aussi
     POST /editeur/prix    {code, serveur, prix}           publier des prix d'hôtel de vente (prix.mjs)
   Premier responsable : node relais/premier-admin.mjs <nom> */
import { Passages as PASSAGES } from "../ui/js/passages-moteur.js";
import { enregistrerPrix, effacerPrix } from "./prix.mjs";
export const TABLE = "CREATE TABLE IF NOT EXISTS editeurs (id TEXT PRIMARY KEY, jeton TEXT NOT NULL UNIQUE, nom TEXT NOT NULL, rang TEXT NOT NULL, actif INTEGER NOT NULL, passages TEXT NOT NULL, refus TEXT NOT NULL, maj INTEGER NOT NULL, vu INTEGER NOT NULL)";
export const VIDE = '{"bloque":{},"ouvre":{}}', MAX_CORPS = 600000;
const MAX_ENTREES = 15000, MAX_EDITEURS = 30, LETTRES = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789", CODE = /^EDIT(-[A-HJ-NP-Z2-9]{5}){4}$/, NOM = /^[\p{L}\p{N}][\p{L}\p{N} _-]{0,19}$/u;
const lettres = n => [...crypto.getRandomValues(new Uint8Array(n))].map(o => LETTRES[o % 32]).join("");
export const codeNeuf = () => "EDIT-" + lettres(20).match(/.{5}/g).join("-");
export const idNeuf = () => lettres(8);
export const empreinte = async t => [...new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(t)))].map(o => o.toString(16).padStart(2, "0")).join("");

export async function editeur(env, chemin, corps, json) {
  const non = (status, message) => json(status, { ok: false, message }), t = Date.now(), b = env.BASE;
  let d = null;
  try { d = JSON.parse(corps); } catch (_) { /* testé juste après */ }
  if (!d || typeof d !== "object") return non(400, "Demande non reconnue.");
  if (!CODE.test(String(d.code))) return non(403, "Code d'éditeur non reconnu.");
  await b.prepare(TABLE).run();
  const moi = await b.prepare("SELECT * FROM editeurs WHERE jeton = ? AND actif = 1").bind(await empreinte(d.code)).first();
  if (!moi) return non(403, "Code d'éditeur non reconnu, ou rang retiré.");
  const admin = moi.rang === "admin";

  const etat = async plus => {
    const l = (await b.prepare("SELECT * FROM editeurs ORDER BY nom").all()).results, chef = l.filter(x => x.rang === "admin" && x.actif);
    return json(200, {
      ok: true, nom: moi.nom, rang: moi.rang, maj: moi.maj, passages: JSON.parse(moi.passages), refus: PASSAGES.unir(chef.map(x => JSON.parse(x.refus))),
      autres: l.filter(x => x.id !== moi.id && (admin || x.actif || x.passages !== VIDE)).map(x => ({ nom: x.nom, passages: JSON.parse(x.passages), maj: x.maj, ...(admin ? { id: x.id, rang: x.rang, actif: !!x.actif, vu: x.vu } : {}) })),
      ...plus
    });
  };
  if (chemin === "/editeur/entrer") {
    await b.prepare("UPDATE editeurs SET vu = ? WHERE id = ?").bind(t, moi.id).run();
    return etat();
  }
  if (chemin === "/editeur/envoyer") {
    const passages = PASSAGES.unir([d.passages], MAX_ENTREES), refus = admin && d.refus ? PASSAGES.unir([d.refus], MAX_ENTREES) : JSON.parse(moi.refus);
    if (!passages || !refus) return non(400, "Passages non reconnus, ou trop nombreux.");
    const maj = Math.max(t, moi.maj + 1);
    /* la condition est dans la base elle-même : deux PC avec le même code ne s'effacent pas */
    const r = await b.prepare("UPDATE editeurs SET passages = ?, refus = ?, maj = ?, vu = ? WHERE id = ? AND actif = 1 AND maj = ?").bind(JSON.stringify(passages), JSON.stringify(refus), maj, t, moi.id, Number(d.base) || 0).run();
    if (r.meta.changes) return json(200, { ok: true, maj });
    const x = await b.prepare("SELECT passages, refus, maj FROM editeurs WHERE id = ?").bind(moi.id).first();
    return json(409, { ok: false, message: "Passages modifiés depuis un autre PC.", passages: JSON.parse(x.passages), refus: JSON.parse(x.refus), maj: x.maj });
  }
  if (chemin === "/editeur/prix") return enregistrerPrix(env, moi.id, d, json);
  if (!["/editeur/ajouter", "/editeur/retirer"].includes(chemin)) return non(404, "Adresse inconnue.");
  if (!admin) return non(403, "Réservé au responsable de la carte.");
  if (chemin === "/editeur/ajouter") {
    const code = codeNeuf(), jeton = await empreinte(code);
    if (d.id) {
      const r = await b.prepare("UPDATE editeurs SET jeton = ?, actif = 1 WHERE id = ? AND rang = 'editeur'").bind(jeton, String(d.id)).run();
      if (!r.meta.changes) return non(404, "Éditeur inconnu.");
      return etat({ nouveau: code, pour: ((await b.prepare("SELECT nom FROM editeurs WHERE id = ?").bind(String(d.id)).first()) || {}).nom });
    }
    const nom = String(d.nom || "").trim();
    if (!NOM.test(nom)) return non(400, "Nom non reconnu : 20 lettres ou chiffres au plus.");
    const l = (await b.prepare("SELECT nom FROM editeurs").all()).results;
    if (l.some(x => x.nom.toLowerCase() === nom.toLowerCase())) return non(400, "Ce nom existe déjà.");
    if (l.length >= MAX_EDITEURS) return non(400, "Trop d'éditeurs (" + MAX_EDITEURS + " au plus).");
    await b.prepare("INSERT INTO editeurs (id, jeton, nom, rang, actif, passages, refus, maj, vu) VALUES (?, ?, ?, 'editeur', 1, ?, ?, 0, 0)").bind(idNeuf(), jeton, nom, VIDE, VIDE).run();
    return etat({ nouveau: code, pour: nom });
  }
  const id = String(d.id || "");
  const r = d.effacer ? await b.prepare("DELETE FROM editeurs WHERE id = ? AND rang = 'editeur'").bind(id).run()
    : await b.prepare("UPDATE editeurs SET actif = 0, jeton = ? WHERE id = ? AND rang = 'editeur'").bind("retire-" + id, id).run();
  if (d.effacer && r.meta.changes) await effacerPrix(env, id);
  return r.meta.changes ? etat() : non(404, "Éditeur inconnu.");
}
