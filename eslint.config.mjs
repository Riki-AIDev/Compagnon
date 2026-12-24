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
  { files: ["ui/js/**/*.js"], languageOptions: { sourceType: "script", globals: { ...globals.browser, ...partages, module: "readonly", require: "readonly" } }, rules: regles },
  { files: ["relais/**/*.mjs"], languageOptions: { globals: { ...globals.worker } }, rules: regles },
  { files: ["tests/**/*.mjs", "eslint.config.mjs"], languageOptions: { globals: { ...globals.node } }, rules: { ...regles, "no-var": "off" } }
];
