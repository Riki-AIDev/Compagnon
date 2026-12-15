// Ouvre la vraie interface dans un navigateur invisible (Edge ou Chrome), visite chaque page et échoue à la moindre erreur.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import http from "node:http";
import { spawn } from "node:child_process";
const ui = path.join(import.meta.dirname, "..", "ui"), env = process.env;
const navigateur = [env.NAVIGATEUR, ...[env["ProgramFiles(x86)"], env.ProgramFiles].filter(Boolean).flatMap(d => [d + "\\Microsoft\\Edge\\Application\\msedge.exe", d + "\\Google\\Chrome\\Application\\chrome.exe"]), "/usr/bin/google-chrome"].find(f => f && fs.existsSync(f));
const TYPES = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8", ".png": "image/png" };
// faux pont : retient les messages envoyés, et permet d'en recevoir comme de la part de Rust
const PONT = `window.ENV=[];const R=[];window.chrome=window.chrome||{};Object.defineProperty(window.chrome,"webview",{value:{postMessage:m=>ENV.push(m),addEventListener:(t,f)=>R.push(f)}});window.recevoir=m=>R.forEach(f=>f({data:JSON.stringify(m)}));window.confirm=()=>true;`;

async function ouvrir() {
  const serveur = http.createServer((q, r) => {
    const f = path.join(ui, decodeURIComponent(new URL(q.url, "http://x").pathname));
    if (!f.startsWith(ui) || !fs.existsSync(f) || !fs.statSync(f).isFile()) { r.writeHead(404).end(); return; }
    r.writeHead(200, { "Content-Type": TYPES[path.extname(f)] || "application/octet-stream" }).end(fs.readFileSync(f));
  });
  await new Promise(r => serveur.listen(0, "127.0.0.1", r));
  const profil = fs.mkdtempSync(path.join(os.tmpdir(), "compagnon-test-"));
  const nav = spawn(navigateur, ["--headless=new", "--disable-gpu", "--no-first-run", "--remote-debugging-port=0", "--user-data-dir=" + profil, "--window-size=1560,960", "about:blank"], { stdio: ["ignore", "ignore", "pipe"] });
  const adresse = await new Promise((ok, ko) => { let t = ""; nav.stderr.on("data", d => { t += d; const m = t.match(/ws:\/\/[^\s]+/); if (m) ok(m[0]); }); nav.on("exit", () => ko(new Error("navigateur fermé : " + t))); setTimeout(() => ko(new Error("navigateur muet")), 30000).unref(); });
  const pages = await (await fetch("http://" + new URL(adresse).host + "/json")).json(), ws = new WebSocket(pages.find(p => p.type === "page").webSocketDebuggerUrl);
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
  await cdp("Network.enable"); await cdp("Network.setBlockedURLs", { urls: ["*dofusdb*", "*assets.localhost*"] });
  await cdp("Page.addScriptToEvaluateOnNewDocument", { source: PONT });
  const base = "http://127.0.0.1:" + serveur.address().port + "/";
  // attend qu'une condition soit vraie dans la page : les machines de GitHub sont parfois très lentes
  const attendre = async (condition, quoi) => {
    for (let i = 0; i < 300; i++) { const m = await cdp("Runtime.evaluate", { expression: "!!(" + condition + ")", returnByValue: true }); if (m.result?.result?.value === true) return; await new Promise(r => setTimeout(r, 100)); }
    throw new Error("toujours pas prêt après 30 s : " + quoi);
  };
  return {
    erreurs, attendre,
    aller: async p => { await cdp("Page.navigate", { url: base + p }); await attendre(`location.href.endsWith(${JSON.stringify(p)}) && document.readyState === "complete"`, p); await new Promise(r => setTimeout(r, 400)); },
    lire: async expression => { const m = await cdp("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true }), x = m.result; if (x.exceptionDetails) throw new Error(x.exceptionDetails.exception?.description || x.exceptionDetails.text); return x.result.value; },
    fermer: async () => { await cdp("Browser.close"); ws.close(); serveur.close(); await new Promise(r => nav.exitCode !== null ? r() : nav.once("exit", r)); try { fs.rmSync(profil, { recursive: true, force: true, maxRetries: 5, retryDelay: 300 }); } catch { /* le système le nettoiera */ } }
  };
}
const DEPART = `(async()=>{const perso=(id,nom,niveau)=>({id,nom,niveau,classe:"cra"});
recevoir({type:"init",reglages:{raccourci:"Ctrl+Alt+C",tailleTexte:100},
 donjons:{versionApp:VERSION,exclus:[],donjons:[{id:1,nom:"Donjon d'essai",niveau:50,boss:[],succes:[{id:11,nom:"Duo",description:"À deux"},{id:12,nom:"Hardi",description:"Près"}]}]},
 quetes:{version:23,versionApp:VERSION,date:"2026-01-01",regions:[],avis:[],repetables:[],monstres:[]},
 recettes:{syncVersion:VERSION,recettes:{},objets:{},catalogue:{},sansRecette:[],panoplies:{},monstres:{},drops:{}},
 etat:{presentationFaite:true,referenceId:"a",groupe:[perso("a","Ana",50),perso("b","Bob",20),perso("c","Cleo",120)],objectifs:[{id:"o",texte:"Essai",type:"hebdo",fait:false}]}});
await new Promise(r=>setTimeout(r,800));return etatCharge})()`;

test("interface", { skip: navigateur ? false : "aucun navigateur trouvé", timeout: 300000 }, async t => {
  const p = await ouvrir();
  const erreurs = async () => { assert.deepEqual(p.erreurs.splice(0), []);
    // l'appli attrape elle-même les erreurs de ses minuteurs et les écrit dans son journal
    assert.deepEqual(await p.lire('ENV.splice(0).filter(m => /^journal:(Erreur|Promesse)/.test(m))'), []); };
  try {
    await p.aller("index.html");
    await t.test("démarre avec une progression", async () => { assert.equal(await p.lire(DEPART), true); await erreurs(); });
    for (const page of ["accueil", "conseiller", "agenda", "bestiaire", "donjons", "equipements", "panoplies", "objets", "succes", "quetes", "avis", "metiers", "equipement"])
      await t.test("page " + page, async () => { await p.lire(`(async()=>{aller("${page}");await new Promise(r=>setTimeout(r,250))})()`); await p.attendre(`document.getElementById("${page}").offsetHeight>0`, "page " + page); await erreurs(); });
    for (const section of ["sync", "apparence", "groupe", "avance"])
      await t.test("paramètres " + section, async () => { await p.lire(`(ouvrirParametres("${section}"),fermerPresentation())`); await erreurs(); });
    await t.test("valider pour le groupe puis corriger", async () => {
      const r = await p.lire(`(()=>{const a=id=>progressionDe(id).donjons[1]?.succes?.includes(11)||false,etats=()=>["a","b","c"].map(a).join();
        progEcriture(1).succes.push(11);propagerProgression();const auto=etats();ouvrirPresents(true);
        const c=[...document.querySelectorAll(".presents-perso input")];c[0].click();c[1].click();[...document.querySelectorAll(".presents .bouton")].at(-1).click();
        return [auto,etats(),!!document.querySelector(".presents")]})()`);
      assert.deepEqual(r, ["true,false,true", "true,true,false", false]); await erreurs();
    });
    await t.test("les succès liés se valident ensemble", async () => {
      const r = await p.lire(`(()=>{etat.presents=null;const ach=i=>"https://exemple/img/achievements/"+i+".png",mo=(id,ms)=>({id,nom:"M"+id,description:"",niveau:1,points:1,ordre:1,img:"",monstres:ms});
        referentielQuetes.monstres=[{id:9,nom:"Essai",succes:[mo(50,[{id:51,nom:"M51",img:ach(51),zones:[],qte:1},{id:52,nom:"M52",img:ach(52),zones:[],qte:1}]),mo(51,[{id:700,nom:"x",img:"",zones:[],qte:1}]),mo(52,[{id:701,nom:"y",img:"",zones:[],qte:1}])]}];
        const s=(n,k)=>({n,d:"",c:1,l:1,p:1,o:1,i:"",k});
        recevoir({type:"encyclopedie",donnees:null});ency={version:ENCY_VERSION,versionApp:VERSION,conditions:true,entrees:{1:[0,0]},types:{},objets:{},monstres:{},races:{},zones:{},aires:{},cats:{1:["Exploration",0,1]},
          succes:{40:s("Global",[["(OA=41)","A"],["(OA=42)","B"],["(OA=12)","Hardi"]]),41:s("A"),42:s("B"),43:s("Plus haut",[["OA=40","Global"]]),50:s("Monstres",[["OA=51",""],["OA=52",""]])}};encyIndex=null;
        const x=i=>encyRenvois().succes.get(i),f=(...l)=>l.map(i=>+succesFait(x(i))).join(""),o=[];
        basculerSucces(x(41));o.push(f(40,41,42,12,43));
        basculerSucces(x(43));o.push(f(40,41,42,12,43),progressionDe("c").succes[42]===true);
        basculerSucces(x(43));o.push(f(40,41,42,12,43),!!progressionDe("c").succes[42]);
        basculerSucces(x(42));basculerSucces(x(12));o.push(f(40,43));
        basculerSucces(x(42));o.push(f(40,43));
        basculerMonstreSucces(x(51).monstre,700);o.push(f(50,51,52),!!cochesSucces(x(50).monstre)[51]);
        validerSuccesMonstre(x(52).monstre);o.push(f(50,51,52));
        validerSuccesMonstre(x(52).monstre);o.push(f(50,51,52));
        basculerSucces(x(50));o.push(f(50,51,52));basculerSucces(x(50));o.push(f(50,51,52));
        return o})()`);
      assert.deepEqual(r, ["01000", "11111", true, "01000", false, "11", "00", "010", true, "111", "010", "111", "010"]); await erreurs();
    });
    await t.test("les succès de niveaux se déduisent et s'entraînent", async () => {
      const r = await p.lire(`(()=>{const s=(n,d)=>({n,d,c:1,l:1,p:1,o:1,i:""});
        Object.assign(ency.succes,{61:s("N50","Atteindre le niveau 50."),62:s("N60","Atteindre le niveau 60."),63:s("M10","Atteindre le niveau 10 dans un métier."),64:s("M200","Atteindre le niveau 200 dans un métier."),65:s("M200x2","Atteindre le niveau 200 dans 2 métiers."),66:s("A10","Atteindre le niveau 10 d'un alignement."),67:s("A40","Atteindre le niveau 40 d'un alignement."),68:s("Classe","Atteindre le niveau 50 avec la classe Crâ.")});encyIndex=null;
        const x=i=>encyRenvois().succes.get(i),f=(...l)=>l.map(i=>+succesFait(x(i))).join(""),o=[f(61,62,68)];
        basculerSucces(x(64));o.push(f(63,64,65),!!progressionDe("c").succes[64]);
        basculerSucces(x(65));o.push(f(63,64,65));basculerSucces(x(65));o.push(f(63,64,65));
        const p=persoReference();p.alignement="bontarien";p.niveauAlignement=20;o.push(f(66,67));
        // points : 41 et 42 rapportent 100 chacun, les autres 0
        Object.values(ency.succes).forEach(s=>{s.p=0});ency.succes[41].p=ency.succes[42].p=100;
        Object.assign(ency.succes,{71:s("P100","Obtenir 100 points de Succès."),72:s("P200","Obtenir 200 points de Succès."),73:s("P1000","Obtenir 1 000 points de Succès.")});[71,72,73].forEach(i=>{ency.succes[i].p=0});encyIndex=null;referentielQuetes.monstres=[];
        [41,42].forEach(i=>{if(succesFait(x(i)))basculerSucces(x(i))});o.push(f(71,72,73));
        basculerSucces(x(41));o.push(f(71,72,73));basculerSucces(x(42));o.push(f(71,72,73));basculerSucces(x(42));o.push(f(71,72,73));
        basculerSucces(x(73));o.push(f(71,72,73),!!progressionDe("c").succes[73]);
        return o})()`);
      assert.deepEqual(r, ["101", "110", false, "111", "110", "10", "000", "100", "110", "100", "111", false]); await erreurs();
    });
    await t.test("l'enregistrement garde tous les réglages", async () => {
      const r = await p.lire(`(()=>{etat.presents=["a","b"];sauverMaintenant();const s=JSON.parse(ENV.filter(m=>m.startsWith("sauver:")).at(-1).slice(7));return [s.presents,s.groupe.length,Object.keys(s.progression).length]})()`);
      assert.deepEqual(r, [["a", "b"], 3, 3]);
    });
    for (const f of ["chasse.html", "solution.html", "outil.html?outil=dopeuls", "outil.html?outil=moisson", "ame.html", "trous.html", "guide.html", "hud.html", "barre.html", "pastille.html"])
      await t.test("fenêtre " + f, async () => { await p.aller(f); await erreurs(); });
  } finally { await p.fermer(); }
});
