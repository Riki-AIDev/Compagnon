/* Prix moyens des hôtels de vente : publiés par les éditeurs, lus par tous les joueurs.
   Gardé 90 jours au plus : serveur de jeu, numéro d'objet, prix, date du relevé, date d'arrivée et numéro de l'éditeur (jamais montré aux joueurs).
     POST /editeur/prix {code, serveur, prix: [[objet, prix, âge en ms], …]}   éditeurs seulement (editeurs.mjs vérifie le code)
     GET  /prix?serveur=…&depuis=…   ce qui est arrivé depuis cette date : { maj, prix: [[objet, prix, date], …] } */
const TABLE = "CREATE TABLE IF NOT EXISTS prix_hdv (serveur TEXT NOT NULL, objet INTEGER NOT NULL, prix INTEGER NOT NULL, t INTEGER NOT NULL, maj INTEGER NOT NULL, editeur TEXT NOT NULL, PRIMARY KEY (serveur, objet))";
const DUREE = 90 * 864e5, MAX_ENVOI = 500, AGE_MAX = 7 * 864e5;
export const SERVEUR = /^[a-z0-9]{2,40}$/;
const entre = (v, a, b) => Number.isSafeInteger(v) && v >= a && v <= b;

export async function enregistrerPrix(env, id, d, json) {
  const l = d.prix, t = Date.now(), b = env.BASE;
  if (!SERVEUR.test(String(d.serveur)) || !Array.isArray(l) || !l.length || l.length > MAX_ENVOI || !l.every(x => Array.isArray(x) && entre(x[0], 1, 1e8) && entre(x[1], 1, 1e12) && entre(x[2], 0, AGE_MAX))) return json(400, { ok: false, message: "Prix non reconnus." });
  await b.prepare(TABLE).run();
  await b.prepare("DELETE FROM prix_hdv WHERE t < ?").bind(t - DUREE).run();
  /* une seule écriture pour tout l'envoi ; un relevé plus ancien ne remplace pas un plus récent */
  await b.prepare("INSERT INTO prix_hdv (serveur, objet, prix, t, maj, editeur) SELECT ?, json_extract(value, '$[0]'), json_extract(value, '$[1]'), ? - json_extract(value, '$[2]'), ?, ? FROM json_each(?) WHERE true ON CONFLICT (serveur, objet) DO UPDATE SET prix = excluded.prix, t = excluded.t, maj = excluded.maj, editeur = excluded.editeur WHERE excluded.t > prix_hdv.t")
    .bind(d.serveur, t, t, id, JSON.stringify(l.map(x => x.slice(0, 3)))).run();
  return json(200, { ok: true, nombre: l.length });
}
export async function effacerPrix(env, id) {
  await env.BASE.prepare(TABLE).run();
  await env.BASE.prepare("DELETE FROM prix_hdv WHERE editeur = ?").bind(id).run();
}
export async function listerPrix(env, serveur, depuis, json) {
  const t = Date.now(), b = env.BASE;
  await b.prepare(TABLE).run();
  const r = await b.prepare("SELECT objet, prix, t FROM prix_hdv WHERE serveur = ? AND maj > ? AND t > ? ORDER BY maj LIMIT 40000").bind(serveur, depuis, t - DUREE).all();
  return json(200, { ok: true, maj: t - 5000, prix: r.results.map(x => [x.objet, x.prix, x.t]) });      // 5 s de marge : un envoi en cours n'est pas manqué
}
