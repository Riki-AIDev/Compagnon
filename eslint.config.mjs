// Règles de vérification du JavaScript (npm run lint). Le style d'écriture n'est pas contrôlé, seulement les erreurs et le code mort.
import fs from "node:fs";
import path from "node:path";
import js from "@eslint/js";
import globals from "globals";

const ui = path.join(import.meta.dirname, "ui");
// Les scripts classiques d'une page partagent leurs déclarations de premier niveau : on les relève pour que « no-undef » reste utile.
const partages = {};
for (const page of fs.readdirSync(ui).filter(f => f.endsWith(".html")))
  for (const [, balise, f] of fs.readFileSync(path.join(ui, page), "utf8").matchAll(/<script([^>]*?) src="([^"]+)"/g)) {
    if (balise.includes("module")) continue;
    const texte = fs.readFileSync(path.join(ui, f), "utf8");
    for (const [, nom] of texte.matchAll(/^(?:async )?function\s*\*?\s*([\w$]+)/gm)) partages[nom] = "writable";
    for (const [, suite] of texte.matchAll(/^(?:const|let|var)\s+(.+)/gm)) for (const [, nom] of suite.matchAll(/(?:^|,\s*)([\w$]+)\s*(?==[^=>]|,|;)/g)) partages[nom] = "writable";
    for (const [, nom] of texte.matchAll(/\b(?:window|racine)\.([\w$]+)\s*=[^=]/g)) partages[nom] = "writable";
  }

// un fichier qui importe ou exporte est un module : il ne voit que ce qu'il importe
const modules = ["ui/js", "ui/js/pages"].flatMap(d => fs.readdirSync(path.join(import.meta.dirname, d)).filter(f => f.endsWith(".js")).map(f => d + "/" + f))
  .filter(f => f.includes("/pages/") || /^(import|export) /m.test(fs.readFileSync(path.join(import.meta.dirname, f), "utf8")));
for (const [, noms] of fs.readFileSync(path.join(ui, "js", "globaux.js"), "utf8").matchAll(/Object\.assign\(window, \{([^}]+)\}/g)) noms.split(",").forEach(n => { partages[n.trim()] = "readonly"; });

const regles = {
  ...js.configs.recommended.rules,
  "no-unused-vars": ["error", { vars: "local", args: "after-used", argsIgnorePattern: "^_", caughtErrors: "none" }],
  "no-empty": ["error", { allowEmptyCatch: true }],
  "no-redeclare": "off",                 // un script déclare forcément un nom relevé ci-dessus
  "no-irregular-whitespace": "off",      // espaces insécables voulues dans les textes
  "no-var": "error"
};

export default [
  { ignores: ["src-tauri/**", "docs/**", "node_modules/**"] },
  { files: ["ui/js/**/*.js"], ignores: modules, languageOptions: { sourceType: "script", globals: { ...globals.browser, ...partages } }, rules: regles },
  { files: modules, languageOptions: { sourceType: "module", globals: { ...globals.browser, carteBoutonCoord: "readonly" } }, rules: { ...regles, "no-unused-vars": ["error", { args: "after-used", argsIgnorePattern: "^_", caughtErrors: "none" }] } },
  { files: ["relais/**/*.mjs"], languageOptions: { globals: { ...globals.worker } }, rules: regles },
  { files: ["relais/premier-admin.mjs"], languageOptions: { globals: { ...globals.node } }, rules: regles },
  { files: ["tests/**/*.mjs", "eslint.config.mjs"], languageOptions: { globals: { ...globals.node } }, rules: { ...regles, "no-var": "off" } }
];
