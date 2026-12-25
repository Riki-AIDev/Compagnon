/* Crée le code du responsable de la carte. À lancer une fois, par le responsable lui-même :
     node relais/premier-admin.mjs <nom>            base en ligne
     node relais/premier-admin.mjs <nom> --local    base d'essai (« --persist-to <dossier> » accepté)
   Le code ne s'affiche qu'ici : seule son empreinte part dans la base. Relancer avec le même nom donne un nouveau code (l'ancien ne marche plus). */
import { spawnSync } from "node:child_process";
import { TABLE, VIDE, codeNeuf, idNeuf, empreinte } from "./editeurs.mjs";
const [nom, ...options] = process.argv.slice(2);
if (!nom || !/^[\p{L}\p{N}][\p{L}\p{N}_-]{0,19}$/u.test(nom)) { console.error("Usage : node relais/premier-admin.mjs <nom> (lettres et chiffres, 20 au plus)"); process.exit(1); }
const code = codeNeuf(), jeton = await empreinte(code), local = options.includes("--local");
const sql = `${TABLE}; UPDATE editeurs SET jeton = '${jeton}', actif = 1 WHERE nom = '${nom}' AND rang = 'admin'; INSERT INTO editeurs (id, jeton, nom, rang, actif, passages, refus, maj, vu) SELECT '${idNeuf()}', '${jeton}', '${nom}', 'admin', 1, '${VIDE.replaceAll('"', '\\"')}', '${VIDE.replaceAll('"', '\\"')}', 0, 0 WHERE NOT EXISTS (SELECT 1 FROM editeurs WHERE nom = '${nom}');`;
const r = spawnSync(`npx wrangler d1 execute compagnon-annonces ${local ? options.map(o => o.startsWith("--") ? o : `"${o}"`).join(" ") : "--remote"} -y --command "${sql}"`, { cwd: import.meta.dirname, shell: true, encoding: "utf8" });
if (r.status !== 0) { console.error((r.stderr || r.stdout || "").trim()); console.error("\nCode non créé."); process.exit(1); }
console.log(`\nCode du responsable « ${nom} » (garde-le pour toi, il ne sera plus affiché) :\n\n   ${code}\n\nÀ coller dans Compagnon : Paramètres → Avancé → Rang éditeur.`);
