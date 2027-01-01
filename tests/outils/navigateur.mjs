// Ouvre la vraie interface dans un navigateur invisible (Edge ou Chrome), pour interface.test.mjs et fenetres.test.mjs.
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import http from "node:http";
import { spawn } from "node:child_process";
const ui = path.join(import.meta.dirname, "..", "..", "ui"), env = process.env;
export const navigateur = [env.NAVIGATEUR, ...[env["ProgramFiles(x86)"], env.ProgramFiles].filter(Boolean).flatMap(d => [d + "\\Microsoft\\Edge\\Application\\msedge.exe", d + "\\Google\\Chrome\\Application\\chrome.exe"]), "/usr/bin/google-chrome"].find(f => f && fs.existsSync(f));
// la page est servie avec la même politique de sécurité que dans l'application : tout ce qu'elle bloquerait fait échouer les tests
const CSP = Object.entries(JSON.parse(fs.readFileSync(path.join(import.meta.dirname, "..", "..", "src-tauri", "tauri.conf.json"), "utf8")).app.security.csp).map(([k, v]) => k + " " + v).join("; ");
export const VERSION_ICI = fs.readFileSync(path.join(ui, "js", "version.js"), "utf8").match(/VERSION = "([\d.]+)"/)[1];
const TYPES = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8", ".png": "image/png" };
// faux pont : retient les messages envoyés, et permet d'en recevoir comme de la part de Rust
const PONT = `window.ENV=[];const R=[];window.chrome=window.chrome||{};Object.defineProperty(window.chrome,"webview",{value:{postMessage:m=>ENV.push(m),addEventListener:(t,f)=>R.push(f)}});window.recevoir=m=>R.forEach(f=>f({data:JSON.stringify(m)}));window.confirm=()=>true;window.REFUS=[];document.addEventListener("securitypolicyviolation",e=>REFUS.push(e.violatedDirective+" : "+(e.blockedURI||e.sourceFile)));`;

export async function ouvrir() {
  const serveur = http.createServer((q, r) => {
    const f = path.join(ui, decodeURIComponent(new URL(q.url, "http://x").pathname));
    if (!f.startsWith(ui) || !fs.existsSync(f) || !fs.statSync(f).isFile()) { r.writeHead(404).end(); return; }
    r.writeHead(200, { "Content-Type": TYPES[path.extname(f)] || "application/octet-stream", "Content-Security-Policy": CSP }).end(fs.readFileSync(f));
  });
  await new Promise(r => serveur.listen(0, "127.0.0.1", r));
  const profil = fs.mkdtempSync(path.join(os.tmpdir(), "compagnon-test-"));
  // Edge peut se détacher du processus lancé (depuis la 159) : on lit son adresse dans le fichier qu'il écrit, sans se fier au processus
  spawn(navigateur, ["--headless=new", "--disable-gpu", "--no-first-run", "--remote-debugging-port=0", "--user-data-dir=" + profil, "--window-size=1560,960", "about:blank"], { stdio: "ignore", detached: true }).unref();
  const fichierPort = path.join(profil, "DevToolsActivePort");
  let page = null;
  for (let i = 0; i < 300 && !page; i++) {
    await new Promise(r => setTimeout(r, 100));
    try { const port = fs.readFileSync(fichierPort, "utf8").split("\n")[0].trim(); page = (await (await fetch("http://127.0.0.1:" + port + "/json")).json()).find(p => p.type === "page"); } catch { /* pas encore prêt */ }
  }
  if (!page) { serveur.close(); throw new Error("navigateur muet après 30 s"); }
  const ws = new WebSocket(page.webSocketDebuggerUrl);
  await new Promise(r => ws.addEventListener("open", r));
  let n = 0; const attente = new Map(), erreurs = [];
  ws.addEventListener("message", e => {
    const m = JSON.parse(e.data);
    if (m.method === "Runtime.exceptionThrown") { const d = m.params.exceptionDetails; erreurs.push((d.exception?.description || d.text) + " " + (d.url || "")); }
    if (attente.has(m.id)) { attente.get(m.id)(m); attente.delete(m.id); }
  });
  const cdp = (method, params = {}) => new Promise(r => { attente.set(++n, r); ws.send(JSON.stringify({ id: n, method, params })); });
  await cdp("Page.enable"); await cdp("Runtime.enable");
  // aucune requête ne sort du PC pendant les tests
  await cdp("Network.enable"); await cdp("Network.setBlockedURLs", { urls: ["*dofusdu.de*", "*assets.localhost*"] });
  await cdp("Page.addScriptToEvaluateOnNewDocument", { source: PONT });
  const base = "http://127.0.0.1:" + serveur.address().port + "/";
  // attend qu'une condition soit vraie dans la page : les machines de GitHub sont parfois très lentes
  const attendre = async (condition, quoi) => {
    for (let i = 0; i < 300; i++) { const m = await cdp("Runtime.evaluate", { expression: "!!(" + condition + ")", returnByValue: true }); if (m.result?.result?.value === true) return; await new Promise(r => setTimeout(r, 100)); }
    throw new Error("toujours pas prêt après 30 s : " + quoi);
  };
  return {
    erreurs, attendre,
    taille: async (width, height) => { await (width ? cdp("Emulation.setDeviceMetricsOverride", { width, height, deviceScaleFactor: 1, mobile: false }) : cdp("Emulation.clearDeviceMetricsOverride")); await new Promise(r => setTimeout(r, 200)); },
    aller: async p => { await cdp("Page.navigate", { url: base + p }); await attendre(`location.href.endsWith(${JSON.stringify(p)}) && document.readyState === "complete"`, p); await new Promise(r => setTimeout(r, 400)); },
    lire: async expression => { const m = await cdp("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true }), x = m.result; if (x.exceptionDetails) throw new Error(x.exceptionDetails.exception?.description || x.exceptionDetails.text); return x.result.value; },
    fermer: async () => { await Promise.race([cdp("Browser.close"), new Promise(r => setTimeout(r, 3000))]); ws.close(); serveur.close(); serveur.closeAllConnections(); await new Promise(r => setTimeout(r, 800)); try { fs.rmSync(profil, { recursive: true, force: true, maxRetries: 5, retryDelay: 300 }); } catch { /* le système le nettoiera */ } }
  };
}
export const DEPART = `(async()=>{const perso=(id,nom,niveau)=>({id,nom,niveau,classe:"cra"});
recevoir({type:"init",reglages:{raccourci:"Ctrl+Alt+C",tailleTexte:100},
 donjons:{versionApp:VERSION,exclus:[],donjons:[{id:1,nom:"Donjon d'essai",niveau:50,boss:[],succes:[{id:11,nom:"Duo",description:"À deux"},{id:12,nom:"Hardi",description:"Près"}]}]},
 quetes:{version:23,versionApp:VERSION,date:"2026-01-01",regions:[],avis:[],repetables:[],monstres:[]},
 recettes:{syncVersion:VERSION,recettes:{},objets:{},catalogue:{},sansRecette:[],panoplies:{},monstres:{},drops:{}},
 etat:{presentationFaite:true,referenceId:"a",groupe:[perso("a","Ana",50),perso("b","Bob",20),perso("c","Cleo",120)],objectifs:[{id:"o",texte:"Essai",type:"hebdo",fait:false}]}});
await new Promise(r=>setTimeout(r,800));return etatCharge})()`;
/* vérification commune : aucune erreur dans la page, le journal de l'appli ou la politique de sécurité */
export const sansErreur = p => async () => { assert.deepEqual(p.erreurs.splice(0), []);
    // l'appli attrape elle-même les erreurs de ses minuteurs et les écrit dans son journal
    assert.deepEqual(await p.lire('ENV.splice(0).filter(m => /^journal:(Erreur|Promesse)/.test(m))'), []);
    assert.deepEqual(await p.lire("REFUS.splice(0)"), [], "refusé par la politique de sécurité (tauri.conf.json)"); };
