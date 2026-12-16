/* Relais des annonces de Compagnon (Cloudflare Worker) : liste commune, et copie sur Discord.
   Il garde secrète l'adresse du salon et n'accepte que des annonces valides, dont il réécrit lui-même le texte : impossible de lui faire publier autre chose.
   Gardé 14 jours au plus : serveur, pseudo, archimonstres, date et empreinte de la clé du joueur. Ni adresse IP, ni autre donnée.
     POST /annonce   « code » puis « clé » sur la ligne suivante : ajoute ou remplace l'annonce de ce joueur
     POST /retirer   « clé » : retire son annonce
     GET  /annonces?serveur=…   les 200 plus récentes d'un serveur de jeu */
import ECHANGE from "../ui/js/echange-moteur.js";
const DUREE = 14 * 864e5, PAUSE_DISCORD = 30 * 60000, CLE = /^[0-9a-f]{32}$/;
const json = (status, corps) => new Response(JSON.stringify(corps), { status, headers: { "content-type": "application/json; charset=utf-8" } });
const reponse = (status, message) => json(status, { ok: status === 200, message });
const empreinte = async t => [...new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(t)))].map(o => o.toString(16).padStart(2, "0")).join("");
const base = async env => {
  await env.BASE.batch([
    env.BASE.prepare("CREATE TABLE IF NOT EXISTS annonces (jeton TEXT PRIMARY KEY, serveur TEXT NOT NULL, pseudo TEXT NOT NULL, code TEXT NOT NULL, maj INTEGER NOT NULL, discord INTEGER NOT NULL DEFAULT 0)"),
    env.BASE.prepare("CREATE INDEX IF NOT EXISTS par_serveur ON annonces (serveur, maj)"),
    env.BASE.prepare("CREATE INDEX IF NOT EXISTS par_date ON annonces (maj)")
  ]);
  return env.BASE;
};
const permis = async (limite, cle) => !!limite && (await limite.limit({ key: cle })).success;

/* L'annonce telle qu'elle s'affiche sur Discord : une carte, deux colonnes par liste, le code à copier en bas */
const SITE = "https://riki-aidev.github.io/Compagnon/";
function carte(a, t) {
  const total = ECHANGE.LISTE.length, vide = "\u200b";
  const liste = (titre, ids, max) => {
    if (!ids.length) return [];
    const noms = ids.slice(0, max).map(i => "• " + ECHANGE.NOMS.get(i)), reste = ids.length - noms.length, moitie = noms.length > 5 ? Math.ceil(noms.length / 2) : noms.length;
    const champs = [{ name: titre, value: noms.slice(0, moitie).join("\n"), inline: noms.length > moitie }];
    if (noms.length > moitie) champs.push({ name: vide, value: noms.slice(moitie).join("\n"), inline: true });
    if (reste) champs.push({ name: vide, value: "*… et " + reste + (reste > 1 ? " autres*" : " autre*"), inline: false });
    return champs;
  };
  const image = ECHANGE.LISTE.find(x => x[0] === a.propose[0]);
  return {
    color: 0xd4a84b, title: a.pseudo + " échange ses archimonstres", url: SITE,
    description: "🌍 Serveur **" + a.serveur + "**\n💬 En jeu : `/w " + a.pseudo + "`" + (a.cherche.length ? "\n📖 Il lui en manque **" + a.cherche.length + "** sur " + total : ""),
    thumbnail: { url: "https://api.dofusdb.fr/img/monsters/" + image[2] + ".png" },
    fields: [...liste("🎁 Propose (" + a.propose.length + ")", a.propose, 24), ...liste("🔎 Cherche (" + a.cherche.length + ")", a.cherche, 12),
      { name: "📋 À coller dans Compagnon", value: "```" + ECHANGE.coder(a) + "```", inline: false }],
    footer: { text: "Compagnon · Échanges d'archimonstres" }, timestamp: new Date(t).toISOString()
  };
}

async function lister(env, serveur) {
  const b = await base(env), r = await b.prepare("SELECT code FROM annonces WHERE serveur = ? AND maj > ? ORDER BY maj DESC LIMIT 200").bind(serveur, Date.now() - DUREE).all();
  return json(200, { ok: true, codes: r.results.map(x => x.code) });
}
async function publier(env, a, cle) {
  const t = Date.now(), jeton = await empreinte(cle);
  let liste = false, dernier = 0;
  try {
    const b = await base(env), avant = await b.prepare("SELECT discord FROM annonces WHERE jeton = ?").bind(jeton).first();
    dernier = avant ? Number(avant.discord) || 0 : 0;
    await b.batch([
      b.prepare("DELETE FROM annonces WHERE maj <= ?").bind(t - DUREE),
      b.prepare("INSERT OR REPLACE INTO annonces (jeton, serveur, pseudo, code, maj, discord) VALUES (?, ?, ?, ?, ?, ?)").bind(jeton, ECHANGE.cle(a.serveur), ECHANGE.cle(a.pseudo), ECHANGE.coder(a), t, dernier)
    ]);
    liste = true;
  } catch (e) { console.error("liste commune", String(e)); }
  if (liste && t - dernier < PAUSE_DISCORD) return reponse(200, "Annonce mise à jour dans la liste commune.");      // Discord n'est pas inondé à chaque retouche
  let discord = false;
  if (env.DISCORD_WEBHOOK) {
    try { discord = (await fetch(env.DISCORD_WEBHOOK, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ username: "Compagnon", avatar_url: SITE + "img/logo.png", embeds: [carte(a, t)], allowed_mentions: { parse: [] } }) })).ok; } catch (_) { /* Discord injoignable */ }
    if (discord && liste) try { await env.BASE.prepare("UPDATE annonces SET discord = ? WHERE jeton = ?").bind(t, jeton).run(); } catch (_) { /* sans gravité */ }
  }
  if (!liste && !discord) return reponse(502, "Publication impossible pour l'instant : réessaie plus tard.");
  return reponse(200, liste ? "Annonce publiée dans la liste commune" + (discord ? " et sur Discord." : ".") : "Annonce publiée sur Discord. La liste commune est indisponible pour l'instant.");
}
export default {
  async fetch(requete, env) {
    const u = new URL(requete.url), ip = requete.headers.get("cf-connecting-ip") || "inconnue", trop = () => reponse(429, "Trop de demandes : réessaie dans quelques minutes.");
    try {
      if (requete.method === "GET" && u.pathname === "/annonces") {
        const s = u.searchParams.get("serveur") || "";
        if (!/^[a-z0-9]{2,40}$/.test(s)) return reponse(400, "Serveur non reconnu.");
        return await permis(env.LECTURE, ip) ? await lister(env, s) : trop();
      }
      if (requete.method !== "POST" || !["/annonce", "/retirer"].includes(u.pathname)) return reponse(404, "Adresse inconnue.");
      if (Number(requete.headers.get("content-length") || 0) > 640) return reponse(413, "Annonce trop longue.");
      const corps = await requete.text();
      if (corps.length > 640) return reponse(413, "Annonce trop longue.");
      const lignes = corps.trim().split("\n"), cle = lignes.pop();
      if (u.pathname === "/retirer") {
        if (lignes.length || !CLE.test(cle)) return reponse(400, "Demande non reconnue.");
        if (!await permis(env.PAR_JOUEUR, ip)) return trop();
        await (await base(env)).prepare("DELETE FROM annonces WHERE jeton = ?").bind(await empreinte(cle)).run();
        return reponse(200, "Annonce retirée de la liste commune.");
      }
      const lues = lignes.length === 1 && CLE.test(cle) ? ECHANGE.lire(lignes[0]) : [], a = lues[0];
      if (lues.length !== 1 || !a.pseudo || !a.propose.length || ECHANGE.cle(a.serveur).length < 2 || Math.abs(ECHANGE.jourDe(Date.now()) - a.jour) > 1) return reponse(400, "Annonce non reconnue.");
      if (!await permis(env.PAR_JOUEUR, ip) || !await permis(env.AU_TOTAL, "tous")) return trop();
      return await publier(env, a, cle);
    } catch (e) { console.error(String(e)); return reponse(503, "Liste commune indisponible pour l'instant."); }
  }
};
