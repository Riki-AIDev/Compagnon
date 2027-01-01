/* Relais des annonces de Compagnon (Cloudflare Worker) : liste commune, et copie sur Discord.
   Il garde secrète l'adresse du salon et n'accepte que des annonces valides, dont il réécrit lui-même le texte : impossible de lui faire publier autre chose.
   Gardé 14 jours au plus : serveur, pseudo, archimonstres, date et empreinte de la clé du joueur. Ni adresse IP, ni autre donnée.
     POST /annonce   « code » puis « clé » sur la ligne suivante : ajoute ou remplace l'annonce de ce joueur
     POST /retirer   « clé » : retire son annonce
     GET  /annonces?serveur=…   les 200 plus récentes d'un serveur de jeu
   Ateliers partagés (plusieurs joueurs suivent ensemble des crafts) : seulement des numéros d'objets, des quantités, des pseudos et des dates.
   Effacés 30 jours après la dernière activité. Le code de l'atelier suffit pour le voir et cocher ; la clé de son créateur pour changer la liste ou le supprimer.
     POST /atelier/creer {cle, pseudo, liste}   GET /atelier?code=…   POST /atelier/rejoindre {code, pseudo}
   Signalements d'erreurs : postés dans un salon privé (secret DISCORD_SIGNALEMENTS), jamais gardés ici.
     POST /signaler {page, sujet, version, texte} (jusqu'à la 2.9.0.1), ou formulaire : rapport (JSON) + capture1 à capture3 (images)
     POST /atelier/cocher {code, pseudo, id, fait}   POST /atelier/liste {code, cle, liste}   POST /atelier/supprimer {code, cle} */
import { ECHANGE } from "../ui/js/echange-moteur.js";
import { RAPPORT } from "../ui/js/rapport-moteur.js";
import { editeur, MAX_CORPS } from "./editeurs.mjs";      // éditeurs de la carte du monde : adresses /editeur/…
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
  return {
    color: 0xd4a84b, title: a.pseudo + " échange ses archimonstres", url: SITE,
    description: "🌍 Serveur **" + a.serveur + "**\n💬 En jeu : `/w " + a.pseudo + "`" + (a.cherche.length ? "\n📖 Il lui en manque **" + a.cherche.length + "** sur " + total : ""),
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
/* ── Ateliers partagés ── */
const ATELIER_DUREE = 30 * 864e5, CODE_ATELIER = /^[A-HJ-NP-Z2-9]{8}$/, LETTRES = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const baseAtelier = async env => {
  await env.BASE.prepare("CREATE TABLE IF NOT EXISTS ateliers (code TEXT PRIMARY KEY, jeton TEXT NOT NULL, liste TEXT NOT NULL, coches TEXT NOT NULL, membres TEXT NOT NULL, maj INTEGER NOT NULL)").run();
  return env.BASE;
};
const entier = (v, max) => { v = Number(v); return Number.isInteger(v) && v > 0 && v <= max ? v : 0; };
const pseudoAtelier = p => { p = ECHANGE.nettoyer(p); return ECHANGE.pseudoValide(p) ? p : ""; };
function listeAtelier(l) {
  if (!Array.isArray(l) || !l.length || l.length > 40) return null;
  const vus = new Set(), out = [];
  for (const c of l) {
    const id = Array.isArray(c) ? entier(c[0], 1e8) : 0, q = Array.isArray(c) ? entier(c[1], 10000) : 0;
    if (!id || !q || vus.has(id)) return null;
    vus.add(id); out.push([id, q]);
  }
  return out;
}
const ligneAtelier = x => ({ liste: JSON.parse(x.liste), coches: JSON.parse(x.coches), membres: JSON.parse(x.membres), maj: x.maj });
function membre(membres, pseudo, t) {          // au plus 20 participants, le plus ancien sorti
  const m = membres.filter(x => ECHANGE.cle(x[0]) !== ECHANGE.cle(pseudo));
  m.push([pseudo, t]);
  return m.sort((a, b) => b[1] - a[1]).slice(0, 20);
}
async function atelier(env, chemin, u, corps) {
  const b = await baseAtelier(env), t = Date.now();
  if (chemin === "/atelier") {
    const code = u.searchParams.get("code") || "";
    if (!CODE_ATELIER.test(code)) return reponse(400, "Code d'atelier non reconnu.");
    const x = await b.prepare("SELECT * FROM ateliers WHERE code = ? AND maj > ?").bind(code, t - ATELIER_DUREE).first();
    return x ? json(200, { ok: true, code, ...ligneAtelier(x) }) : reponse(404, "Cet atelier n'existe plus (ou le code est faux).");
  }
  let d = null;
  try { d = JSON.parse(corps); } catch (_) { /* testé juste après */ }
  if (!d || typeof d !== "object") return reponse(400, "Demande non reconnue.");
  if (chemin === "/atelier/creer") {
    const pseudo = pseudoAtelier(d.pseudo), liste = listeAtelier(d.liste);
    if (!CLE.test(String(d.cle)) || !pseudo || !liste) return reponse(400, "Atelier non reconnu.");
    await b.prepare("DELETE FROM ateliers WHERE maj <= ?").bind(t - ATELIER_DUREE).run();
    for (let essai = 0; essai < 5; essai++) {
      const code = [...crypto.getRandomValues(new Uint8Array(8))].map(o => LETTRES[o % 32]).join("");
      const r = await b.prepare("INSERT OR IGNORE INTO ateliers (code, jeton, liste, coches, membres, maj) VALUES (?, ?, ?, '{}', ?, ?)").bind(code, await empreinte(d.cle), JSON.stringify(liste), JSON.stringify([[pseudo, t]]), t).run();
      if (r.meta.changes) return json(200, { ok: true, code, liste, coches: {}, membres: [[pseudo, t]], maj: t });
    }
    return reponse(503, "Création impossible pour l'instant : réessaie.");
  }
  const code = String(d.code || "");
  if (!CODE_ATELIER.test(code)) return reponse(400, "Code d'atelier non reconnu.");
  const x = await b.prepare("SELECT * FROM ateliers WHERE code = ? AND maj > ?").bind(code, t - ATELIER_DUREE).first();
  if (!x) return reponse(404, "Cet atelier n'existe plus (ou le code est faux).");
  const a = ligneAtelier(x);
  if (chemin === "/atelier/liste" || chemin === "/atelier/supprimer") {
    if (!CLE.test(String(d.cle)) || await empreinte(d.cle) !== x.jeton) return reponse(403, "Seul le créateur de l'atelier peut faire ça.");
    if (chemin === "/atelier/supprimer") { await b.prepare("DELETE FROM ateliers WHERE code = ?").bind(code).run(); return reponse(200, "Atelier supprimé."); }
    const liste = listeAtelier(d.liste);
    if (!liste) return reponse(400, "Liste non reconnue.");
    await b.prepare("UPDATE ateliers SET liste = ?, maj = ? WHERE code = ?").bind(JSON.stringify(liste), t, code).run();      // les étapes cochées restent (celles qui ne servent plus sont ignorées)
    return json(200, { ok: true, code, ...a, liste, maj: t });
  }
  const pseudo = pseudoAtelier(d.pseudo);
  if (!pseudo) return reponse(400, "Pseudo non reconnu.");
  a.membres = membre(a.membres, pseudo, t);
  const ecrire = [b.prepare("UPDATE ateliers SET membres = ?, maj = ? WHERE code = ?").bind(JSON.stringify(a.membres), t, code)];
  if (chemin === "/atelier/cocher") {
    const id = entier(d.id, 1e8);
    if (!id) return reponse(400, "Étape non reconnue.");
    if (d.fait && Object.keys(a.coches).length >= 400) return reponse(400, "Trop d'étapes cochées.");
    /* modifié dans la base elle-même : deux joueurs qui cochent en même temps ne s'effacent pas */
    ecrire.push(d.fait ? b.prepare("UPDATE ateliers SET coches = json_set(coches, ?, json(?)) WHERE code = ?").bind('$."' + id + '"', JSON.stringify([pseudo, t]), code)
      : b.prepare("UPDATE ateliers SET coches = json_remove(coches, ?) WHERE code = ?").bind('$."' + id + '"', code));
  } else if (chemin !== "/atelier/rejoindre") return reponse(404, "Adresse inconnue.");
  await b.batch(ecrire);
  const apres = await b.prepare("SELECT * FROM ateliers WHERE code = ?").bind(code).first();
  return json(200, { ok: true, code, ...ligneAtelier(apres) });
}

/* ── Signalements d'erreurs ── */
const SIGNALER_PAGES = { assistant: "Conseil de l'Assistant", quete: "Solution de quête", donjon: "Donjon", carte: "Carte du monde", general: "Compagnon en général" };
/* texte du joueur : ni mise en forme, ni lien cliquable, ni mention */
const neutre = (t, max) => [...String(t || "")].filter(c => c === "\n" || c >= " ").join("").trim().slice(0, max).replace(/([\\*_~`|>#[\]()@])/g, "\\$1").replace(/:\/\//g, ":\u200b//");
async function signaler(env, corps) {
  let d = null;
  try { d = JSON.parse(corps); } catch (_) { /* testé juste après */ }
  const texte = d && typeof d.texte === "string" ? d.texte.trim() : "";
  if (!d || !Object.hasOwn(SIGNALER_PAGES, String(d.page)) || texte.length < 10 || texte.length > 1000 || !/^\d+(\.\d+){1,3}$/.test(String(d.version))) return reponse(400, "Message non reconnu.");
  if (!env.DISCORD_SIGNALEMENTS) return reponse(503, "Les signalements ne sont pas encore ouverts.");
  const embed = { color: 0xe07a5f, title: SIGNALER_PAGES[d.page] + (d.sujet ? " : " + String(d.sujet).slice(0, 160) : ""), description: neutre(texte, 1000), footer: { text: "Compagnon " + d.version }, timestamp: new Date().toISOString() };
  let ok = false;
  try { ok = (await fetch(env.DISCORD_SIGNALEMENTS, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ username: "Signalements", embeds: [embed], allowed_mentions: { parse: [] } }) })).ok; } catch (_) { /* Discord injoignable */ }
  return ok ? reponse(200, "Merci, c'est envoyé !") : reponse(502, "Envoi impossible pour l'instant : réessaie plus tard.");
}

/* rapport avec captures (rapport-moteur.js) : tout est recontrôlé ici, rien n'est gardé ; le texte part dans un bloc de code, sans lien ni mention possible */
const MAX_RAPPORT = RAPPORT.MAX_CAPTURES * RAPPORT.MAX_IMAGE + 20000;
async function rapport(env, formulaire) {
  let r = null;
  try { r = JSON.parse(String(formulaire.get("rapport"))); } catch (_) { /* testé juste après */ }
  const images = [], presentes = [];
  for (let i = 0; i < RAPPORT.MAX_CAPTURES; i++) {
    const f = formulaire.get("capture" + (i + 1));
    presentes[i] = !!f; if (!f) continue;
    if (typeof f === "string" || f.size > RAPPORT.MAX_IMAGE) return reponse(400, "Capture trop lourde ou illisible.");
    const o = new Uint8Array(await f.arrayBuffer()), genre = RAPPORT.image(o);
    if (!genre) return reponse(400, "Une capture n'est pas une image reconnue.");
    images.push([o, "capture-" + (i + 1) + "." + genre, genre === "png" ? "image/png" : "image/jpeg"]);
  }
  const souci = RAPPORT.probleme(r, presentes);
  if (souci) return reponse(400, souci);
  if (!env.DISCORD_SIGNALEMENTS) return reponse(503, "Les signalements ne sont pas encore ouverts.");
  const texte = [...RAPPORT.texte(r, presentes)].filter(c => c === "\n" || c >= " ").join("").replace(/`/g, "'");
  const corps = new FormData();
  corps.append("payload_json", JSON.stringify({ username: "Rapports", allowed_mentions: { parse: [] },
    embeds: [{ color: r.genre === "ajout" ? 0x4f9d69 : 0xe07a5f, title: RAPPORT.GENRES[r.genre] + " · " + RAPPORT.CATS[r.cat][0], description: "```\n" + texte + "\n```", timestamp: new Date().toISOString() }] }));
  images.forEach(([o, nom, type], i) => corps.append("files[" + i + "]", new Blob([o], { type }), nom));
  let ok = false;
  try { ok = (await fetch(env.DISCORD_SIGNALEMENTS, { method: "POST", body: corps })).ok; } catch (_) { /* Discord injoignable */ }
  return ok ? reponse(200, "Merci, c'est envoyé !") : reponse(502, "Envoi impossible pour l'instant : réessaie plus tard.");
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
      if (u.pathname === "/atelier" || u.pathname.startsWith("/atelier/")) {
        if (requete.method !== (u.pathname === "/atelier" ? "GET" : "POST")) return reponse(404, "Adresse inconnue.");
        if (!await permis(env.ATELIER, ip)) return trop();
        const corps = requete.method === "POST" ? await requete.text() : "";
        if (corps.length > 4000) return reponse(413, "Demande trop longue.");
        return await atelier(env, u.pathname, u, corps);
      }
      if (u.pathname.startsWith("/editeur/")) {
        if (requete.method !== "POST") return reponse(404, "Adresse inconnue.");
        if (!await permis(env.ATELIER, ip)) return trop();
        if (Number(requete.headers.get("content-length") || 0) > MAX_CORPS) return reponse(413, "Trop de passages.");
        const corps = await requete.text();
        if (corps.length > MAX_CORPS) return reponse(413, "Trop de passages.");
        return await editeur(env, u.pathname, corps, json);
      }
      if (u.pathname === "/signaler") {
        if (requete.method !== "POST") return reponse(404, "Adresse inconnue.");
        if (!await permis(env.PAR_JOUEUR, "s:" + ip) || !await permis(env.AU_TOTAL, "signalements")) return trop();
        if ((requete.headers.get("content-type") || "").startsWith("multipart/form-data")) {
          const taille = Number(requete.headers.get("content-length") || 0);
          if (!taille || taille > MAX_RAPPORT) return reponse(413, "Captures trop lourdes.");
          let f = null; try { f = await requete.formData(); } catch (_) { return reponse(400, "Message non reconnu."); }
          return await rapport(env, f);
        }
        const corps = await requete.text();
        return corps.length > 6000 ? reponse(413, "Message trop long.") : await signaler(env, corps);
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
    } catch (e) { console.error(String(e)); return reponse(503, u.pathname.startsWith("/atelier") ? "Atelier partagé indisponible pour l'instant." : u.pathname.startsWith("/editeur") ? "Travail à plusieurs indisponible pour l'instant." : "Liste commune indisponible pour l'instant."); }
  }
};
