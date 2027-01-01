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
// la page est servie avec la même politique de sécurité que dans l'application : tout ce qu'elle bloquerait fait échouer les tests
const CSP = Object.entries(JSON.parse(fs.readFileSync(path.join(import.meta.dirname, "..", "src-tauri", "tauri.conf.json"), "utf8")).app.security.csp).map(([k, v]) => k + " " + v).join("; ");
const VERSION_ICI = fs.readFileSync(path.join(ui, "js", "version.js"), "utf8").match(/VERSION = "([\d.]+)"/)[1];
const TYPES = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8", ".png": "image/png" };
// faux pont : retient les messages envoyés, et permet d'en recevoir comme de la part de Rust
const PONT = `window.ENV=[];const R=[];window.chrome=window.chrome||{};Object.defineProperty(window.chrome,"webview",{value:{postMessage:m=>ENV.push(m),addEventListener:(t,f)=>R.push(f)}});window.recevoir=m=>R.forEach(f=>f({data:JSON.stringify(m)}));window.confirm=()=>true;window.REFUS=[];document.addEventListener("securitypolicyviolation",e=>REFUS.push(e.violatedDirective+" : "+(e.blockedURI||e.sourceFile)));`;

async function ouvrir() {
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
    assert.deepEqual(await p.lire('ENV.splice(0).filter(m => /^journal:(Erreur|Promesse)/.test(m))'), []);
    assert.deepEqual(await p.lire("REFUS.splice(0)"), [], "refusé par la politique de sécurité (tauri.conf.json)"); };
  try {
    await p.aller("index.html");
    await t.test("démarre avec une progression", async () => { assert.equal(await p.lire(DEPART), true); await erreurs(); });
    for (const page of ["accueil", "conseiller", "agenda", "bestiaire", "donjons", "equipements", "panoplies", "objets", "succes", "quetes", "avis", "metiers", "equipement", "carte", "niveaux", "classes", "forgemagie", "elevage", "titres", "defis", "almanax-annee", "historique"])
      await t.test("page " + page, async () => { await p.lire(`(async()=>{aller("${page}");await new Promise(r=>setTimeout(r,250))})()`); await p.attendre(`document.getElementById("${page}").offsetHeight>0`, "page " + page); await erreurs(); });
    await t.test("illustration de classe : posée si le jeu est là, rien sinon", async () => {
      assert.deepEqual(await p.lire(`(async()=>{
        const sans = document.createElement("div"), avec = document.createElement("div"), a = CLASSES[0], b = CLASSES[1], dit = recevoir;
        poserIllustration(sans, a); poserIllustration(avec, b); poserIllustration(avec, b);
        const demandes = ENV.filter(m => m.startsWith("image-jeu:")).length;
        dit({ type: "image-jeu", nom: "LevelUp" + a.breed, ok: false }); dit({ type: "image-jeu", nom: "LevelUp" + b.breed, ok: true });
        await new Promise(r => setTimeout(r, 0)); const o = [demandes, sans.children.length, avec.querySelectorAll(".ill-classe").length]; imagesJeu.clear(); return o; })()`), [2, 0, 2]);
      await erreurs();
    });
    await t.test("carte réaliste : seulement si acceptée, effacée sinon", async () => {
      assert.deepEqual(await p.lire(`(()=>{
        ENV.splice(0); const c = document.getElementById("opt-carte-jeu"), dits = () => ENV.splice(0).filter(m => m.startsWith("carte-jeu:")), o = [];
        ouvrirParametres("apparence"); o.push(c.checked, dits());
        c.click(); o.push(dits()); recevoir({ type: "carte-jeu", cle: "ouvrir", ok: true }); o.push(carteRatio() > .71);
        carteJeu.file.push("1/1/1", "1/1/2", "1/1/3", "1/1/4"); carteJeuSuivant(); o.push(dits()); recevoir({ type: "carte-jeu", cle: "1/1/4", ok: false, raison: "x" }); o.push(dits());
        carteJeu.etat = ""; carteJeuOuvrir(); recevoir({ type: "carte-jeu", cle: "ouvrir", ok: false, raison: "jeu introuvable sur ce PC" }); o.push(/introuvable/.test(document.getElementById("carte-jeu-statut").textContent), carteRatio());
        aller("carte"); const s = carteAfficher, vus = []; carteAfficher = () => vus.push(1); dits(); c.click(); carteAfficher = s; o.push(dits(), etat.carteJeu, vus.length); fermerPresentation(); return o; })()`),
      [false, [], ["carte-jeu:ouvrir"], true, ["carte-jeu:1/1/4", "carte-jeu:1/1/3", "carte-jeu:1/1/2"], ["carte-jeu:1/1/1"], true, .7, ["carte-jeu:effacer"], false, 1]);
      await erreurs();
    });
    await t.test("Almanax de l'année, titres et challenges", async () => {
      assert.deepEqual(await p.lire(`(()=>{
        const avant = ency, lu = encyLu, alm = JSON.stringify(etat.almanax), jour = dateAlmanax(0), demain = dateAlmanax(1), o = {};
        ency = { version: ENCY_VERSION, types: {}, objets: { 7: ["Pain", 1, 1, 5, ""] }, monstres: {}, races: {}, zones: {}, aires: {}, cats: {}, succes: {}, conditions: true, entrees: {}, alignement: {}, pnj: {} }; encyLu = true; ALM.dom = null;
        [[jour, 2, "Butin"], [demain, 3, "Récolte abondante"]].forEach(([d, n, t]) => almRanger(ency, "galmanax", { date: d, receveur: "Korri", objet: 7, quantite: n, type: t, bonus: "Bonus " + t, fete: "" }));
        almRanger(ency, "gtitres", { id: 1, genre: "titre", name: { fr: "Vampyre" }, nameFemale: { fr: "Vampyre" }, visible: 0, objets: [7] });
        almRanger(ency, "gtitres", { id: 2, genre: "titre", name: { fr: "Caché" }, visible: 0 });
        almRanger(ency, "gdefis", { id: 1, name: { fr: "Zombie" }, description: { fr: "Un PM par tour" }, iconId: 1, incompatibleChallenges: [2] });
        almRanger(ency, "gdefis", { id: 2, name: { fr: "Nomade" }, description: { fr: "Tous ses PM" }, iconId: 2, incompatibleChallenges: [1] });
        etat.almanax.cache = {}; afficherAlmanax(); o.horsLigne = document.getElementById("almanax-jour").textContent; o.icones = ["dofus:items/63420", "https://exemple.fr/img/item/63420-128.png", "https://exemple.fr/img/items/63420.png", ""].map(image => iconeAlmanax({ image }).tagName).join();
        aller("almanax-annee"); const prep = () => [...document.querySelectorAll(".alm-prep-ligne span")].map(x => x.textContent).filter(Boolean).join();
        o.avant = prep(); almPreparer([jour], true); o.apres = prep(); ALM.type = "Butin"; almRemplir(); o.filtre = document.querySelectorAll(".alm-jour").length; ALM.type = "";
        ouvrirFicheEncy("titres", 1); o.titre = document.querySelector("#titres .ency-fiche h2").textContent; o.titres = Object.keys(ency.titres).length;
        ouvrirFicheEncy("defis", 1); o.non = document.querySelector("#defis .ency-defis").textContent;
        etat.almanax = JSON.parse(alm); ency = avant; encyLu = lu; ALM.dom = null; aller("accueil"); return o; })()`),
      { horsLigne: "PainQuantité : 2Bonus Butin", icones: "IMG,IMG,IMG,DIV", avant: "5 × Pain", apres: "3 × Pain", filtre: 1, titre: "Vampyre", titres: 1, non: "Nomade" });
      await erreurs();
    });
    await t.test("menu latéral : chaque groupe déplié tient à toutes les tailles", async () => {
      for (const [l, h] of [[1560, 960], [1280, 800], [1100, 720], [880, 576]]) {      // la dernière : fenêtre minimale, texte à 125 %
        await p.taille(l, h);
        for (const g of ["progression", "encyclopedie", "personnage", "metiers", "outils"]) {
          assert.deepEqual(await p.lire(`(()=>{if(!document.querySelector(".mn-groupe.ouvert[data-groupe=${g}]"))document.querySelector("[data-groupe=${g}] .mn-titre").click();const o=document.querySelectorAll(".mn-groupe.ouvert").length,m=document.getElementById("menu");
            return [o,m.scrollHeight-m.clientHeight>1,[...document.querySelectorAll("#menu button,#select-perso-actif,.bouton-rapport,.bouton-param")].filter(b=>!b.closest("[hidden]")).filter(b=>{const r=b.getBoundingClientRect();return !r.height||r.bottom>innerHeight+1||b.scrollWidth>b.clientWidth+1||parseFloat(getComputedStyle(b).fontSize)<11}).map(b=>b.id||b.textContent.trim())]})()`), [1, false, []], g + " en " + l + " × " + h);
        }
        // une page ouvre son groupe et s'y repère ; les pages de l'Encyclopédie ont leur titre
        assert.equal(await p.lire('(aller("elevage"),document.querySelector(".mn-groupe.ouvert").dataset.groupe+" "+document.querySelector("#menu .actif").textContent.trim()+" "+document.querySelector(".page.visible").id)'), "metiers Élevage elevage");
        assert.equal(await p.lire('(document.querySelector("#menu [data-page=objets]").click(),document.querySelector(".mn-groupe.ouvert").dataset.groupe+" "+document.getElementById("ency-titre").textContent.trim()+" "+document.querySelector(".sous-page.visible").id)'), "encyclopedie Objets objets");
      }
      await p.taille(); await erreurs();
    });
    for (const section of ["groupe", "apparence", "fenetre", "jeu", "notifs", "sync", "sauvegardes", "apropos", "avance"])
      await t.test("paramètres " + section, async () => {
        assert.deepEqual(await p.lire(`(()=>{ouvrirParametres("${section}");const z=document.querySelector(".pg-contenu"),o=[document.querySelectorAll(".pg-menu-item.actif").length,z.children.length>0,z.scrollWidth<=z.clientWidth+1];fermerPresentation();return o})()`), [1, true, true]); await erreurs();
      });
    await t.test("paramètres : recherche, ouverture du réglage, dernière rubrique retenue", async () => {
      assert.deepEqual(await p.lire(`(()=>{ouvrirParametres("groupe");const c=document.getElementById("pg-cherche"),dire=v=>{c.value=v;c.dispatchEvent(new Event("input"));return[...document.querySelectorAll(".pg-resultat")].map(x=>x.innerText.replace(/\\s+/g," "))},o=[dire("plein ecran").length>0,dire("exporter"),dire("zzz").length];
        dire("pastille");document.querySelector(".pg-resultat").click();o.push(presentation.etape===indexSection("jeu"),!!document.querySelector(".pg-contenu .pg-vu #opt-pastille"));
        document.getElementById("pg-cherche").value="";fermerPresentation();ouvrirParametres();o.push(presentation.etape===indexSection("jeu"));fermerPresentation();
        o.push(document.querySelectorAll("#parametres > .carte").length);return o})()`), [true, ["Sauvegardes Rubrique"], 0, true, true, true, 10]); await erreurs();
    });
    const OBJECTIFS_CHANTIER_TEST = await p.lire("OBJECTIFS_CHANTIER");   // page Objectifs en chantier : son étape de visite est retirée
    for (const vide of [false, true]) await t.test("visite guidée " + (vide ? "sans personnage" : "avec un groupe"), async () => {
      const r = await p.lire(`(async()=>{const g=etat.groupe;if(${vide}){etat.groupe=[];majSelectReference()}
        etat.presentationFaite=false;presentation.demarree=false;lancerPresentationSiBesoin();await new Promise(r=>setTimeout(r,1100));
        const vus=[],soucis=[];for(let n=0;n<30&&visite.ouverte;n++){placerVisite();const e=ETAPES_VISITE[visite.etape],b=document.querySelector(".vi-bulle").getBoundingClientRect();vus.push(e.id);
          if(b.top<0||b.left<0||b.bottom>innerHeight+1||b.right>innerWidth+1)soucis.push(e.id+" : bulle hors de l'écran");
          const c=[...document.querySelectorAll(".vi-voile g path")].pop();if(c){const z=c.getBoundingClientRect();if(b.left<z.right&&z.left<b.right&&b.top<z.bottom-1&&z.top<b.bottom-1)soucis.push(e.id+" : cible cachée")}
          visiteAller(1);await new Promise(r=>setTimeout(r,60))}
        const o=[vus.length,vus.includes("perso"),soucis,etat.presentationFaite,document.querySelector(".cadre").inert,presentation.ouverte,document.querySelectorAll("#parametres > #param-groupe, #parametres > #param-apparence").length];
        fermerPresentation();etat.groupe=g;delete etat.progression[ID_SANS_GROUPE];noterInstantaneProgression();majSelectReference();return o})()`);
      assert.deepEqual(r, [(vide ? 24 : 25) - (OBJECTIFS_CHANTIER_TEST ? 1 : 0), !vide, [], true, false, vide, vide ? 1 : 2]); await erreurs();
    });
    await t.test("notes de mise à jour ligne par ligne", async () => {
      const r = await p.lire(`(()=>{const o=[lignesNotes("Assistant : ordre revu. Les régions suivent. Historique : tout s'annule.")];
        recevoirMajDispo({version:"9.9.9001",notes:HISTORIQUE[0][1]});const n=document.getElementById("notif-images");o.push(document.getElementById("notif-texte").textContent,n.querySelectorAll(".notif-notes p").length===HISTORIQUE[0][1].split("\\n").length,n.classList.contains("detail"),n.getBoundingClientRect().top>0);
        masquerProposition(true);o.push(n.classList.contains("detail"));return o})()`);
      assert.deepEqual(await p.lire(`lignesNotes("Visite : une page. Pour la revoir : bouton en bas.\\nSuccès : un pourcentage.").map(l => l[0])`), ["Visite", "Succès"]);
      assert.deepEqual(r, [[["Assistant", "Ordre revu. Les régions suivent."], ["Historique", "Tout s'annule."]], "Compagnon 9.9.9.1 est disponible", true, true, true, false]); await erreurs();
    });
    await t.test("objectifs : reprise, rythmes, cases par personnage, compteurs et suivi", async () => {
      const r = await p.lire(`(async()=>{const o=[],garde=JSON.stringify({obj:etat.objectifs,j:etat.objJours,a:etat.almanax.fait});
        // reprise d'un ancien objectif coché : « tout le compte », coché pour la semaine en cours
        const ancien=objNormaliser({id:"v",texte:"Vieux",type:"hebdo",fait:true,faitLe:"2026-01-01"});o.push(ancien.pour,ancien.r.t,objFait(ancien,"compte"));
        // une case par personnage, compteur, jours choisis, recharge, date de fin dépassée
        const tous=objNormaliser({id:"t",texte:"Tous",pour:"tous",r:{t:"jour"}}),cpt=objNormaliser({id:"c",texte:"Cpt",pour:["a","c"],r:{t:"jour"},cible:3});
        const auj=objJourJeu().getDay(),jours=objNormaliser({id:"j",texte:"Jours",pour:"compte",r:{t:"jours",jours:[(auj+1)%7]}});
        const rech=objNormaliser({id:"r",texte:"Rech",pour:"compte",r:{t:"recharge",h:5}}),fin=objNormaliser({id:"f",texte:"Fin",pour:"compte",r:{t:"unique",fin:"2020-01-01"}});
        etat.objectifs=[tous,cpt,jours,rech,fin];
        o.push(objCases(tous).join(),objCases(cpt).join(),objActif(jours),objExpire(fin));
        objRegler(tous,"a",1);objRegler(cpt,"a",2);o.push(objFait(tous,"a"),objFait(tous,"b"),objValeur(cpt,"a"),objFait(cpt,"a"));
        objRegler(cpt,"a",5);o.push(objValeur(cpt,"a"));
        objRegler(rech,"compte",1);o.push(objFait(rech,"compte"),Math.round(objRechargeRestante(rech,"compte")/36e5));
        rech.av.compte.le=new Date(Date.now()-6*36e5).toISOString();o.push(objFait(rech,"compte"));
        // une valeur posée pendant une autre période ne compte plus (remise à zéro)
        tous.av.b={v:1,p:"d2000-01-01",le:""};o.push(objFait(tous,"b"));
        // suivi du jour, série, « tout fini » dans la session
        o.push(objResume().jour.join("/"));
        ["b","c"].forEach(s=>objRegler(tous,s,1));objRegler(cpt,"c",3);
        o.push(objResume().jour.join("/"),objSerie(),journalSession.some(x=>x.texte==="Tous les objectifs du jour sont faits pour Cleo"));
        // page : tableau, colonnes des personnages, modèles, fenêtre de création
        aller("agenda");await new Promise(r=>setTimeout(r,120));
        o.push(document.querySelectorAll(".obj-table .obj-col-perso").length,document.querySelectorAll(".obj-ligne").length,document.querySelectorAll(".obj-ligne:not(.inactif) .obj-case").length);
        objModeles();o.push(document.querySelectorAll(".obj-modele").length);objFermerModale();
        objEditeur(null);o.push(!!document.querySelector(".obj-modale input.saisie"));objFermerModale();
        const g=JSON.parse(garde);etat.objectifs=g.obj;etat.objJours=g.j;etat.almanax.fait=g.a;aller("accueil");return o})()`);
      assert.deepEqual(r, ["compte", "semaine", true, "a,b,c", "a,c", false, true, true, false, 2, false, 3, true, 5, false, false, "2/5", "5/5", 1, true, 3, 3, 6, 2, true]); await erreurs();
    });
    await t.test("missions de guilde : ajout, code, semaine finie, suivi sur le jeu", async () => {
      const r = await p.lire(`(async()=>{const o=[],garde=JSON.stringify(etat.objectifs),d=t=>new Promise(r=>setTimeout(r,t)),suivi=()=>JSON.parse(ENV.filter(m=>/^suivi-(ouvrir|sync):/.test(m)).at(-1).replace(/^[^:]*:/,""));
        etat.objectifs=[];aller("agenda");const cent=MISSIONS.find(m=>m[7]===50)[0],un=MISSIONS.find(m=>m[2]===1)[0];
        gmFenetre();const f=document.querySelector(".gm-modale"),c=f.querySelector("input[type=search]");o.push(f.querySelectorAll(".gm-liste .gm-ligne").length);
        // rangs et catégories comme dans le jeu, retenus à la réouverture
        const coche=t=>[...document.querySelectorAll(".gm-choix label")].find(x=>x.textContent===t).firstChild;["Rang 1 : Niv. 30 à 80","Rang 4 : Niv. 181 à 200","Rang 5 : Niv. 200+","Anomalie","Événements"].forEach(t=>coche(t).click());
        const vus=()=>document.querySelectorAll(".gm-modale > .gm-liste .gm-ligne").length;o.push(vus()===MISSIONS.filter(m=>[2,3].includes(m[9])&&![3,6].includes(m[2])).length);etat.missionsSans=objetSimple(JSON.parse(JSON.stringify(etat.missionsSans)));o.push(!coche("Anomalie").checked&&coche("Donjon").checked);etat.missionsSans={};[...document.querySelectorAll(".gm-choix input:not(:checked)")].forEach(x=>x.click());
        c.value="tofus";c.dispatchEvent(new Event("input"));o.push([...f.querySelectorAll(".gm-ligne strong")].every(x=>/tofu/i.test(x.closest("li").textContent)));
        f.querySelector(".gm-ligne button").click();o.push(gmListe().length,f.querySelector(".gm-ligne button").textContent);
        // code reçu : seulement ce qui manque, au choix
        const champ=f.querySelector(".gm-recu input");champ.value=CodeMissions.coder(gmSemaine(),[gmListe()[0].guilde.m,cent,un]);champ.dispatchEvent(new Event("input"));
        o.push([...f.querySelectorAll(".gm-recu input[type=checkbox]")].map(x=>x.checked+"/"+x.disabled).join());[...f.querySelectorAll(".gm-recu button")][0].click();o.push(gmListe().length);
        const vieux=f.querySelector(".gm-recu input");vieux.value=CodeMissions.coder("2026-01-06",[un]);vieux.dispatchEvent(new Event("input"));o.push(/semaine passée/.test(f.querySelector(".gm-statut").textContent));objFermerModale();
        // relue après enregistrement, suivie sur le jeu, comptée
        etat.objectifs=etat.objectifs.map(x=>objNormaliser(JSON.parse(JSON.stringify(x))));const m=gmListe().find(x=>x.guilde.m===cent);ENV.splice(0);etat.suivi=[];suiviObjectif(m);const k="obj:"+m.id;o.push(suivi().blocs[0].lignes[0].max,suivi().choix.length);
        suiviAction({a:"plus",k,s:"compte",n:8});suiviAction({a:"plus",k,s:"compte",n:-1});await d(120);o.push(suivi().blocs[0].lignes[0].v);
        suiviAction({a:"plus",k,s:"compte",n:99});await d(120);o.push(suivi().blocs[0].fini,ENV.some(x=>x.startsWith("historique-ajouter:")&&JSON.parse(x.slice(19)).g==="guilde"));
        // un deuxième objectif s'ajoute, chacun avance de son côté, puis le premier est retiré
        const m2=gmListe().find(x=>x.id!==m.id),k2="obj:"+m2.id;suiviAction({a:"choisir",k:k2});suiviAction({a:"plus",k:k2,s:"compte",n:1});await d(120);o.push(suivi().blocs.map(b=>b.faits).join()==="50,1");
        suiviAction({a:"choisir",k});await d(120);o.push(suivi().blocs.map(b=>b.k).join()===k2,suiviNormaliser({g:"obj",id:"x"}).length,suiviNormaliser([{g:"quete",id:3},{g:"quete",id:3},{g:"?"}]).length);suiviObjectif(m);suiviObjectif(m);o.push(etat.suivi.length);
        // semaine suivante : tout disparaît, le suivi se ferme
        etat.objectifs.forEach(x=>{x.guilde.s="2026-01-06"});gmNettoyer();await d(500);o.push(etat.objectifs.length,ENV.includes("suivi-fermer"),etat.suivi.length);
        etat.objectifs=JSON.parse(garde);aller("accueil");return o})()`);
      assert.deepEqual(r, [474, true, true, true, 1, "✓ Suivie", "false/true,true/false,true/false", 3, true, 50, 3, 7, true, true, true, true, 1, 1, 1, 0, true, 0]); await erreurs();
    });
    await t.test("missions de guilde lues en deux captures", async () => {
      const R = fs.readFileSync(new URL("./missions-releves.json", import.meta.url), "utf8");
      const r = await p.lire(`(async()=>{const o=[],R=${R},d=t=>new Promise(r=>setTimeout(r,t)),m=k=>R[k].map(([t,x,y,w,h])=>({t,x,y,w,h})),vu=()=>JSON.parse(ENV.filter(x=>/^suivi-(ouvrir|sync):/.test(x)).at(-1).replace(/^[^:]*:/,"")),garde=JSON.stringify(etat.objectifs);etat.objectifs=[];ENV.splice(0);
        gmLireDebut();o.push(ENV[0],vu().lecture.bouton);suiviAction({a:"lire"});suiviAction({a:"lire"});await d(120);o.push(vu().lecture.occupe,ENV.filter(x=>x==="missions-lire").length);
        const recu=k=>recevoir({type:"missions-lues",source:"jeu",ok:true,mots:k?m(k):[]});recu();await d(100);o.push(/Aucune/.test(vu().lecture.texte));
        recu("haut");await d(100);o.push(vu().faits,vu().lecture.bouton);recu("haut");await d(100);o.push(/mêmes/.test(vu().lecture.texte));
        recu("bas");await d(100);o.push(gmLec,ENV.includes("suivi-fermer"),ENV.includes("missions-fin"));const f=document.querySelector(".gm-modale"),ok=()=>f.querySelector(".gm-recu .bouton");o.push(f.querySelectorAll(".gm-recu input:checked").length,ok().textContent);ok().click();o.push(gmListe().length);
        // relecture par capture collée : seulement l'avancement qui a changé
        recevoir({type:"missions-lues",source:"image",ok:true,mots:m("haut").map(x=>x.t==="0/50"?{...x,t:"37/50"}:x)});o.push(f.querySelectorAll(".gm-recu input:checked").length,ok().textContent);ok().click();o.push(gmListe().map(x=>objValeur(x,"compte")).filter(Boolean).join(),gmListe().length);
        objFermerModale();etat.objectifs=JSON.parse(garde);aller("accueil");return o})()`);
      assert.deepEqual(r, ["missions-debut", "📷 Lire (1 / 2)", true, 1, true, 6, "📷 Lire (2 / 2)", true, null, true, true, 12, "Ajouter 12 missions", 12, 1, "Mettre à jour 1 mission", "37", 12]); await erreurs();
    });
    await t.test("suivi d'une quête : objectif par objectif, dernier, retour", async () => {
      const r = await p.lire(`(async()=>{const o=[],d=t=>new Promise(r=>setTimeout(r,t)),vu=()=>{const x=JSON.parse(ENV.filter(m=>/^suivi-(ouvrir|sync):/.test(m)).at(-1).replace(/^[^:]*:/,"")).blocs[0];return [x.faits,x.total,x.fini,x.quete.texte].join("|")},garde=referentielQuetes.autres;
        referentielQuetes.autres=[{id:9901,nom:"Quête d'essai",niveau:1,etapes:[{objectifs:[{texte:"Un",x:1,y:2,carteId:0},{texte:"Deux",x:null,y:null,carteId:0}]}]}];
        etat.suivi=[];suiviQuete(9901);o.push(vu());for(const a of ["fait","fait","retour","retour"]){suiviAction({a,k:"quete:9901"});await d(150);o.push(vu())}
        o.push(!!quetesFaites()[9901]);etat.suivi=[];suiviOuvert=false;referentielQuetes.autres=garde;return o})()`);
      assert.deepEqual(r, ["0|2|false|Un", "1|2|false|Deux", "2|2|true|", "1|2|false|Deux", "0|2|false|Un", false]); await erreurs();
    });
    await t.test("Assistant : condition à vérifier, « C'est bon » et « Pas encore »", async () => {
      const r = await p.lire(`(()=>{const q={id:9902,nom:"Essai",critere:"PJ>41,169",niveau:1,besoin:[],etapes:[]},moi=persoReference(),c=()=>{const x=conditionsPerso(q,moi,{});return x.ok+"|"+x.verifier.length+"|"+x.manque.length},o=[c()];
        guideRepondreVerif(9902,true);o.push(c());guideRepondreVerif(9902,false);o.push(c());guideVerifs(moi.id)[9902].t-=8*864e5;o.push(c());o.push(etapesQuetes([q],"",()=>{})[0].verifier.length);delete guideVerifs(moi.id)[9902];return o})()`);
      assert.deepEqual(r, ["true|1|0", "true|0|0", "false|0|1", "true|1|0", 1]); await erreurs();
    });
    await t.test("historique complet : niveaux, almanax, annulation, filtres, reprise du fichier", async () => {
      const r = await p.lire(`(async()=>{const o=[],d=t=>new Promise(r=>setTimeout(r,t)),lus=()=>ENV.filter(m=>m.startsWith("historique-ajouter:")).map(m=>JSON.parse(m.slice(19)));sauverMaintenant();ENV.splice(0);
        const alm=etat.almanax.fait,niv=etat.groupe[1].niveau;etat.almanax.fait="2026-01-02";sauverMaintenant();etat.almanax.fait="";sauverMaintenant();o.push(lus().map(l=>l.g||"x"+l.x).join());
        etat.groupe[1].niveau=2;sauverMaintenant();etat.groupe[1].niveau=25;sauverMaintenant();[...hcAttente.keys()].forEach(hcPoserNiveau);o.push(lus().at(-1).n+" / "+lus().at(-1).d+" / "+lus().at(-1).q);
        ENV.splice(0);etat.groupe[1].niveau=niv;sauverMaintenant();[...hcAttente.keys()].forEach(hcPoserNiveau);o.push(lus().length);
        const t=Date.now(),L=[{t:t-9e8,g:"quete",n:"Vieille quête",i:"a",q:"Ana",k:"v:1"},{t:t-3000,g:"donjon",n:"Donjon",i:"a",q:"Ana",r:[["b","Bob"]],k:"v:2"},{t:t-2000,g:"quete",n:"Erreur",i:"a",q:"Ana",k:"v:3"},{t:t-1000,k:"v:3",x:1},{t:t-900,g:"craft",n:"Anneau"}];
        aller("historique");recevoir({type:"historique-complet",texte:L.map(x=>JSON.stringify(x)).join("\\n")+"\\n{abîmée"});const noms=()=>[...document.querySelectorAll(".hc-liste strong")].map(x=>x.textContent).join();o.push(noms());
        hc.perso="b";afficherHistoriqueComplet();o.push(noms());hc.perso="compte";afficherHistoriqueComplet();o.push(noms());hc.perso="";hc.jours=7;hc.genre="quete";afficherHistoriqueComplet();o.push(noms());hc.jours=0;hc.genre="";
        hcNoter("chasse","Chasse finie");await d(300);o.push(noms());etat.almanax.fait=alm;aller("accueil");return o})()`);
      assert.deepEqual(r, ["almanax,x1", "Niveau 25 / avant : 20 / Bob", 0, "Anneau,Donjon,Vieille quête", "Donjon", "Anneau", "", "Chasse finie,Anneau,Donjon,Vieille quête"]); await erreurs();
    });
    await t.test("rapport : catégorie de la page, texte exigé, message exact, réponse", async () => {
      const r = await p.lire(`(async()=>{const o=[],d=n=>new Promise(r=>setTimeout(r,n));ENV.splice(0);aller("carte");document.getElementById("btn-rapport").click();o.push(document.querySelector(".obj-modale select").value);sg=null;aller("accueil");document.getElementById("btn-rapport").click();o.push(document.querySelector(".obj-modale select").value);
        sgOuvrir("donjon",1);const f=document.querySelector(".obj-modale"),t=f.querySelector("textarea"),b=[...f.querySelectorAll("button")].find(x=>x.textContent==="Envoyer");b.click();await d(50);o.push(ENV.some(m=>m.startsWith("signaler:")));
        t.value="Le boss a changé de salle";t.dispatchEvent(new Event("input"));o.push(f.querySelector("pre").textContent);b.click();for(let i=0;i<300&&!ENV.some(m=>m.startsWith("signaler:"));i++)await d(50);const m=JSON.parse(ENV.find(m=>m.startsWith("signaler:")).slice(9));o.push(Object.keys(m).sort().join(),m.texte);
        recevoir({type:"signalement",ok:true,message:"Merci, c'est envoyé !"});o.push(f.querySelector(".obj-erreur").textContent,b.disabled,sg===null);objFermerModale();return o})()`);
      assert.deepEqual(r, ["carte", "", false, "RAPPORT COMPAGNON · Erreur à corriger\nCatégorie : Donjon\nSujet : Donjon d'essai (n° 1)\nVersion : " + VERSION_ICI + "\n\nLe boss a changé de salle", "captures,cat,genre,indice,pos,sujet,texte,version", "Le boss a changé de salle", "Merci, c'est envoyé !", true, true]); await erreurs();
    });
    await t.test("rapport : indice de chasse, captures collées, recadrées et masquées", async () => {
      const r = await p.lire(`(async()=>{const o=[],d=n=>new Promise(r=>setTimeout(r,n)),quand=async f=>{for(let i=0;i<300&&!f();i++)await d(50)},q=s=>document.querySelector(s),clic=(z,n)=>[...z.querySelectorAll("button")].find(x=>x.textContent===n).click();ENV.splice(0);
        const coller=async(l,h)=>{const c=document.createElement("canvas");c.width=l;c.height=h;const x=c.getContext("2d");x.fillStyle="#08f";x.fillRect(0,0,l,h);const b=await new Promise(r=>c.toBlob(r)),t=new DataTransfer();t.items.add(new File([b],"a.png",{type:"image/png"}));const n=sg.caps.filter(Boolean).length;document.dispatchEvent(new ClipboardEvent("paste",{clipboardData:t}));await quand(()=>sg.caps.filter(Boolean).length>n);await d(60)};
        recevoir({type:"outil-action",a:{outil:"rapport",cat:"chasse",genre:"ajout",indice:"Anneau d'or"}});await d(60);const f=q(".obj-modale"),[nom,pos]=f.querySelectorAll(".sg-details input"),dire=()=>{clic(f,"Envoyer");return f.querySelector(".obj-erreur").textContent},ecrire=(i,v)=>{i.value=v;i.dispatchEvent(new Event("input"))};
        o.push(nom.value,f.querySelectorAll(".sg-cap").length,dire());ecrire(pos,"par là");o.push(dire());ecrire(pos,"/travel -24,-36");o.push(dire());await coller(400,200);o.push(dire());await coller(3000,1500);o.push(f.querySelectorAll(".sg-cap img").length);
        clic(f.querySelector(".sg-cap"),"Recadrer / masquer");const v=q(".sg-retouche"),z=v.querySelector(".sg-toile"),c=()=>v.querySelector("canvas").getBoundingClientRect(),trace=(a,b)=>{const r=c(),e=(t,p)=>{const x=new PointerEvent(t,{bubbles:true,pointerId:1,clientX:r.left+r.width*p,clientY:r.top+r.height*p});z.setPointerCapture=()=>{};z.dispatchEvent(x)};e("pointerdown",a);e("pointermove",b);e("pointerup",b)};
        trace(0,.5);clic(v,"Garder cette zone");trace(.5,1);clic(v,"Masquer cette zone");clic(v,"Garder l'image");const t=sg.caps[0],px=(x,y)=>[...t.getContext("2d").getImageData(x,y,1,1).data].slice(0,3).join();o.push([t.width,t.height].join("x"),px(10,10),px(190,90),!!q(".sg-retouche"),sg.caps[1].width);
        ecrire(nom,"Anneau dor inconnu");o.push(dire());ecrire(nom,"anneau d'or");o.push(f.scrollWidth<=f.clientWidth+1);dire();await quand(()=>ENV.some(m=>m.startsWith("signaler:")));const m=JSON.parse(ENV.find(m=>m.startsWith("signaler:")).slice(9));o.push(m.indice,m.pos.join(),m.captures.map(x=>x?atob(x).slice(1,4):x).join());
        recevoir({type:"signalement",ok:false,message:"Trop de demandes"});o.push(sg!==null);sg=null;objFermerModale();return o})()`);
      assert.deepEqual(r, ["Anneau d'or", 2, "Écris la position où l'indice a été validé.", "Écris la position comme ceci : -24,-36.", "Il manque la capture « Panneau de chasse ».", "Il manque la capture « Jeu avec l'indice visible ».", 2, "200x100", "0,136,255", "34,34,34", false, 2560, "Choisis le nom de l'indice dans la liste.", true, "Anneau d'or", "-24,-36", "PNG,PNG,", true]); await erreurs();
    });
    await t.test("Atelier : « Fabriqué » retire l'objet, déduit les ressources et le note", async () => {
      const r = await p.lire(`(()=>{const b=bibliothequeRecettes,g=[b.recettes,b.objets,JSON.stringify(etat.metiers)];b.recettes={1:{nom:"Anneau",niv:5,job:"Bijoutier",ing:[[2,3]]},4:{nom:"Coiffe",niv:5,ing:[[2,2]]}};b.objets={2:{nom:"Bois"}};const m=metiersEtat();m.liste=[{id:1,qte:2},{id:4,qte:1}];m.stock={2:7};
        ENV.splice(0);metiersBoutonFait(m.liste[0]).click();const l=JSON.parse(ENV.find(x=>x.startsWith("historique-ajouter:")).slice(19)),o=[m.liste.length,m.stock[2],l.g,l.n];b.recettes=g[0];b.objets=g[1];etat.metiers=JSON.parse(g[2]);return o})()`);
      assert.deepEqual(r, [1, 1, "craft", "Anneau × 2"]); await erreurs();
    });
    await t.test("échanges d'archimonstres", async () => {
      const r = await p.lire(`(()=>{const [x,y,z]=ECHANGE.LISTE.map(v=>v[0]),o=[],vrai=window.confirm;window.confirm=()=>true;etat.echanges=lireEchanges({serveur:"Tylezia",pseudo:"Ana",perso:"a"});outilsEtat().moisson.a={[z]:true};ouvrirEchanges();
        o.push(document.querySelectorAll(".ech-etape").length+"/"+document.querySelectorAll(".ech-etape[open]").length+"/"+document.querySelectorAll(".ech-ligne").length);document.querySelector(".ech-ligne").querySelectorAll("button")[2].click();
        const m=echangeAnnonce();o.push(m.propose.join()===String(x),m.cherche.length);
        const l=s=>ECHANGE.texte({serveur:s,pseudo:"Zoé",jour:ECHANGE.jourDe(Date.now()),propose:[y,z],cherche:[x]});o.push(echangeAjouter(l("tylezia")+l("Ailleurs")));
        document.querySelectorAll(".ech-fenetre > .montee-segment button")[1].click();o.push(document.querySelectorAll(".ech-carte").length,document.querySelector(".ech-carte").textContent.includes("Tu peux recevoir (1)"));
        etat.echanges=lireEchanges(JSON.parse(JSON.stringify(etat.echanges)));o.push(etat.echanges.annonces.length,document.querySelectorAll(".ech-pied button").length);
        reglages.relais=true;echangeFenetre.rendre();document.querySelectorAll(".ech-pied button")[1].click();o.push(ENV.some(v=>/^echange-envoyer:[0-9a-f]{32} COMPAGNON-ECHANGE:1\\.Tylezia\\.Ana\\./.test(v)));
        [...document.querySelectorAll(".ech-fenetre .ech-outils button")][0].click();o.push(ENV.includes("echange-liste:tylezia"));
        recevoir({type:"echange-liste",serveur:"tylezia",ok:true,codes:[ECHANGE.coder({serveur:"Tylezia",pseudo:"Max",jour:ECHANGE.jourDe(Date.now()),propose:[y],cherche:[x]}),"<b>faux</b>"]});o.push([...document.querySelectorAll(".ech-carte h3")].map(h=>h.textContent).sort().join(),echanges().annonces.length);
        recevoir({type:"echange-envoi",ok:true,message:"Publiée"});o.push(document.querySelector(".ech-statut").textContent,etat.echanges.envoi>0,[...document.querySelectorAll(".ech-pied button")].map(b=>b.textContent).join());
        const li=document.querySelector(".ech-en-ligne"),moi=echangeAnnonce();o.push(/en ligne jusqu'au .* : Ana, Tylezia, 1 proposé, 284 recherchés\\.$/.test(li.textContent));
        etat.echanges=lireEchanges(JSON.parse(JSON.stringify(etat.echanges)));etat.echanges.pseudo="Bea";recevoir({type:"echange-liste",serveur:"tylezia",ok:true,codes:[ECHANGE.coder(moi)]});echangeFenetre.rendre();o.push(li.textContent.includes("mets-la à jour"),echangeToutes().some(a=>a.pseudo==="Ana"));
        recevoir({type:"echange-envoi",ok:true,retrait:true,message:"Retirée"});o.push(li.hidden);o.push(etat.echanges.envoi,document.querySelectorAll(".ech-pied button").length);reglages.relais=false;
        const sv=document.querySelector(".ech-identite select"),autre=document.querySelector(".ech-identite input");o.push(sv.value,autre.parentElement.hidden);sv.value="*";sv.dispatchEvent(new Event("change"));o.push(echanges().serveur,autre.parentElement.hidden);sv.value="Salar";sv.dispatchEvent(new Event("change"));o.push(echanges().serveur);echangeFenetre.fermer();delete outilsEtat().moisson.a;window.confirm=vrai;return o})()`);
      assert.deepEqual(r, ["15/1/20", true, 284, 2, 1, true, 2, 1, true, true, "Max,Zoé", 2, "Publiée", true, "Copier mon annonce,Retirer mon annonce,Mettre à jour mon annonce", true, true, false, true, 0, 2, "Tylezia", true, "", false, "Salar"]); await erreurs();
    });
    await t.test("alignement : étapes, grade, annulation, ordre et solution", async () => {
      const r = await p.lire(`(async () => {
        const a = ms => new Promise(f => setTimeout(f, ms)), q = (id, nom, k, need) => ({ id, name: { fr: nom }, startCriterion: k, levelMin: 30, need: need || { items: [], quantities: [] }, steps: [{ id, name: { fr: nom }, description: { fr: "" }, rewards: [], objectives: [{ id, text: { fr: "Aller voir {npc,5} sur la carte {map,12}" }, need: { generated: { dungeons: [] } } }] }] });
        const avant = { ency, groupe: JSON.stringify(etat.groupe), filtre: etat.route.filtre };
        ency = { version: ENCY_VERSION, conditions: true, entrees: {}, types: {}, objets: { 7: ["Pain", 1, 1, 0, ""], 8: ["Sabine", 32, 1, 0, ""] }, monstres: {}, races: {}, zones: {}, aires: {}, cats: {}, succes: {}, pnj: { 5: "Ned" }, alignement: {} };
        for (let n = 0; n < 100; n++) encyRanger(ency, "galign", q(9000 + n, "Étape " + (n + 1), "Ps=1&Pa=" + n + "&PL>29" + (n ? "&Qf=" + (8999 + n) : ""), n === 20 ? { items: [7, 8], quantities: [3, 1] } : null));
        [["Apprentissage : Disciple de Jiva", "Ps=1&Pr=1&Pa>19"], ["Deux", "Pr=7&Qf=9200&Pa>39"]].forEach(([n, k], i) => encyRanger(ency, "galign", q(9200 + i, n, k)));
        const p = persoReference(), o = {}; p.alignement = "bontarien"; p.niveauAlignement = 19; p.niveau = 200;
        aller("quetes"); etat.route.filtre = "alignement"; afficherRoute(); await a(100);
        const z = document.getElementById("volet-route"), bouton = t => [...z.querySelectorAll("button")].find(b => b.textContent.includes(t));
        o.texte = z.querySelector(".al-objectifs li").textContent;
        bouton("C'est fait").click(); o.fait = [p.niveauAlignement, gradeAlignement(p.niveauAlignement)]; o.besoin = alignCamp("bontarien").etapes[20].besoin.map(b => b.id + "x" + b.qte).join(); o.ajout = alignCamp("bontarien").etapes[0].besoin.map(b => b.id + "x" + b.qte).join(); o.garde = alignSomme(alignCamp("bontarien").etapes).besoins.filter(b => b.note === "à garder").every(b => b.qte === 1); o.suiveur = z.textContent.includes("Sabine");
        bouton("Annuler").click(); o.annule = p.niveauAlignement;
        basculerQuete(9030, true, []); o.saut = p.niveauAlignement; basculerQuete(9010, false, []); o.retour = p.niveauAlignement;
        o.place = [alignPlace(9009).fait, alignPlace(9010).fait, alignPlace(123456)];
        o.liens = z.querySelector(".rt-pied .liens-quete").children.length;
      liensDeQuete(375).querySelectorAll("button").forEach(b => b.click()); o.envois = ENV.filter(v => v.startsWith("lien-site:")).join();
      o.ordreCache = !bouton("Ordre de Jiva"); p.niveauAlignement = 20; afficherRoute(); bouton("Ordre de Jiva").click(); basculerQuete(9201, true, []); o.ordre = [p.ordre, p.rangOrdre];
        p.alignement = ""; afficherRoute(); o.camps = !!bouton("Bonta") && !!bouton("Brâkmar");
        ency = avant.ency; etat.groupe = JSON.parse(avant.groupe); etat.route.filtre = avant.filtre; alignAnnulation = null; aller("accueil");
        return o;
      })()`);
      assert.deepEqual(r, { texte: "Aller voir Ned", fait: [20, 1], besoin: "7x3", ajout: "44x10", garde: true, suiveur: false, annule: 19, saut: 31, retour: 10, place: [true, false, null], liens: 0, envois: "lien-site:dpln:cliquetis-fou", ordreCache: true, ordre: [9200, 2], camps: true }); await erreurs();
    });
    await t.test("carte du monde : positions, recherche, détail, coordonnées", async () => {
      const r = await p.lire(`(async () => {
        const a = ms => new Promise(f => setTimeout(f, ms)), o = {}, avant = ency, lu = encyLu;
        const b = { entrees: {} };
        // une position porte plusieurs cartes : celle du dessus (priorité, puis extérieur) l'emporte
        [[1, 0, 0, 10, 1, false, false], [2, 0, 0, 11, 1, true, false], [3, 1, 0, 10, 1, false, false], [4, 0, 1, 12, 1, true, true], [5, 3, 3, 20, 2, true, false], [6, 9, 9, 10, 7, true, true]]
          .forEach(([id, x, y, sz, wm, outdoor, prio]) => encyRanger(b, "gmonde", { id, posX: x, posY: y, subAreaId: sz, worldMap: wm, outdoor, hasPriorityOnWorldmap: prio }));
        o.rangees = JSON.stringify(b._monde);
        const monde = { 1: {}, 2: { "30,30": 20 }, 13: { "2,2": 40, "3,2": 40 } };
        for (let x = -5; x < 15; x++) for (let y = -5; y < 10; y++) monde[1][x + "," + y] = x < 5 ? 10 : y < 3 ? 11 : 12;
        ency = { ...(avant || { version: ENCY_VERSION, types: {}, objets: {}, monstres: {}, races: {}, cats: {}, succes: {}, conditions: true, entrees: {}, alignement: {}, pnj: {} }),
          mondeSous: { 1: { "7,1": [30] }, 2: {} }, zaaps: [[1, 2, 2, 10, 555, [10, 11], 0]], zaapsV: 2, mondesNoms: { 1: "Monde des Douze", 2: "Incarnam", 13: "Mine d'Essai" }, zones: { 40: ["Galerie d'Essai", 0, 2], 30: ["Souterrain d'Essai", 0, 0], 10: ["Plaine des Tests", 0, 1], 11: ["Bois d'Essai", 0, 1], 12: ["Mine Factice", 0, 2], 20: ["Ciel d'Essai", 0, 3] }, aires: { 1: "Amaknessai", 2: "Montagne Fictive", 3: "Incarnessai" }, monde,
          recoltes: { 1: { "7,1": [[9101, 3, 0], [9102, 1, 1]], "8,1": [[9101, 1, 0]] }, 2: {} } };
        ency.objets = { ...ency.objets, 9101: ["Frêne d'essai", 38, 1, 0, ""], 9102: ["Fer d'essai", 39, 1, 0, ""] };
        ency.types = { ...ency.types, 38: ["Bois", "Ressources"], 39: ["Minerai", "Ressources"] };
        // récoltes reçues : rangées par position, souterrain si la carte n'est pas du Monde des Douze
        const br = { monde: { 1: { "0,0": 5 }, 2: {} } };
        encyRanger(br, "grecoltes", { id: 1, pos: { posX: 0, posY: 0, worldMap: 1 }, quantities: [{ item: 9101, quantity: 2 }] });
        encyRanger(br, "grecoltes", { id: 2, pos: { posX: 0, posY: 0, worldMap: -1 }, quantities: [{ item: 9102, quantity: 4 }] });
        encyRanger(br, "grecoltes", { id: 3, pos: { posX: 50, posY: 50, worldMap: -1 }, quantities: [{ item: 9102, quantity: 4 }] });
        o.recuesBrutes = br._recoltes.length;
        const mine = { monde: { 1: { "1,-5": 5 }, 2: { "1,-5": 6 } } };                                    // la mine d'Incarnam reste à Incarnam, « Mappemondes » n'est pas gardée
        encyRanger(mine, "grecoltes", { id: 4, pos: { posX: 1, posY: -5, worldMap: -1, surface: 2 }, quantities: [{ item: 9102, quantity: 9 }] });
        encyRanger(mine, "gmonde", { id: 5, posX: 3, posY: 3, worldMap: 19, subAreaId: 922 });
        o.mine = JSON.stringify(mine._recoltes) + !!mine._monde;
        encyLu = true; carteRafraichir(); aller("carte"); await a(150);
        const c = document.querySelector("#carte .cm-cadre canvas");
        o.canvas = c.width > 100 && c.height > 100;
        o.vide = document.querySelector(".cm-vide").hidden;
        o.sz = carteDonnees().parSz.size;
        carteVoir(7, 1); await a(60);
        o.panneau = document.querySelector(".cm-p-tete h3").textContent + " · " + document.querySelector(".cm-p-zone").textContent;
        o.recoltesIci = document.querySelectorAll(".cm-p-recoltes li").length;
        o.zaapProche = document.querySelector(".cm-p-zaap").textContent.includes("Plaine des Tests [2, 2] · 6 cartes");
        carteDom.recherche.value = "zaap"; carteChercher(); o.zaapCherche = [...document.querySelectorAll("#carte .cm-resultats button, #carte .cm-recherche button")].some(b => b.textContent.includes("Zaap : Plaine des Tests"));
        o.cachee = document.querySelector(".cm-p-cachee h4").textContent;
        carteVue.etage = "sous"; carteAfficher(); { const e = carteEtat; carteSurvoler(e.ox + 7.5 * e.s, e.oy + 1.5 * e.s * CARTE_RATIO); }
        carteDom.monde.bouton.click();
        o.autres = [...carteDom.monde.liste.querySelectorAll(".cm-mde-item")].map(x => x.textContent).join("|");
        carteDom.monde.filtre.value = "mine"; carteFiltrerMondes();
        carteDom.monde.liste.querySelector(".cm-mde-item:not([hidden])").click();
        o.autreMonde = [carteVue.monde, carteDonnees().pos.size, carteDom.monde.bouton.textContent, carteDom.monde.menu.hidden, carteDom.monde.retour.hidden].join(" ");
        carteDom.monde.retour.click();
        o.etage = carteDom.bulle.textContent.startsWith("[7, 1]") && carteDom.bulle.querySelectorAll(".cm-b-groupe").length >= 1 && carteDom.bulle.querySelectorAll(".cm-b-rec").length === 2;
        carteVue.etage = "surface"; carteGarder(); carteAfficher();
        carteDom.recherche.value = "souterrain"; carteChercher(true); o.cacheeCherchee = carteEtat.zone && [carteEtat.zone.nom, carteCasesDe(carteEtat.zone.ids).size].join(" ");
        carteEtat.zone = null;
        carteDom.recolte.bouton.click(); await a(30);
        o.menu = [...carteDom.recolte.querySelectorAll(".cm-rec-groupe")].map(g => g.querySelector("strong").textContent + ":" + g.querySelectorAll(".cm-rec-item").length).join(",");
        const coche = sel => { const c = carteDom.recolte.querySelector(sel); c.checked = !c.checked; c.dispatchEvent(new Event("change")); };
        coche('input[data-id="9101"]'); await a(30);
        o.recolte = carteRecolte().cases.size + " " + document.querySelector(".cm-filtres").textContent.includes("Frêne d'essai");
        coche('input[data-type="39"]'); await a(30);
        o.plusieurs = [carteVue.recoltes.join(","), carteRecolte().cases.get("7,1").map(r => r[0]).join(","), carteDom.recolte.bouton.textContent.includes("2")];
        carteCopierTravel(7, 1); o.copie = !carteDom.toast.hidden && carteDom.toast.textContent.includes("/travel 7,1");
        carteChoisirRecoltes([]); carteDom.recolte.menu.hidden = true;
        carteDom.recherche.value = "fictive"; carteChercher(false);
        o.resultats = [...document.querySelectorAll(".cm-resultats strong")].map(x => x.textContent);
        carteChercher(true); o.zone = carteEtat.zone && carteEtat.zone.nom;
        carteDom.recherche.value = "30,30"; carteChercher(true); await a(60);
        o.incarnam = carteVue.monde;
        carteVue.monde = "1"; carteEtat.zone = null; carteEtat.marque = null; carteEtat.choix = null; carteGarder();
        aller("accueil");
        const bouton = boutonCoord(2, -3);
        o.coord = bouton.classList.contains("coord-groupe") && !!bouton.querySelector(".coord-carte");
        ency = avant; encyLu = lu; carteRafraichir();
        return o;
      })()`);
      assert.deepEqual(r, { rangees: '{"1":{"0,0":[11,1,[10]],"1,0":[10,0,[]],"0,1":[12,3,[]]},"2":{"3,3":[20,1,[]]},"7":{"9,9":[10,3,[]]}}', canvas: true, vide: true, sz: 3,
        panneau: "[7, 1] · Bois d'Essai", resultats: ["Montagne Fictive"], zone: "Montagne Fictive", incarnam: "2", coord: true, recuesBrutes: 3, mine: "[[-1,1,-5,9102,9,0,2]]false", recoltesIci: 2, zaapProche: true, zaapCherche: true, cachee: "⤵ Aussi à cette position : Souterrain d'Essai", cacheeCherchee: "Souterrain d'Essai 1", etage: true, autres: "Monde des Douze300 cartes|Incarnam1 carte|Mine d'Essai2 cartes", autreMonde: "13 2 🗺Mine d'Essai▾ true false", menu: "Bois:1,Minerai:1", recolte: "2 true", plusieurs: ["9101,9102", "9101,9102", true], copie: true }); await erreurs();
    });
    await t.test("carte du monde : modifier les passages bloqués", async () => {
      const r = await p.lire(`(async () => {
        const a = ms => new Promise(f => setTimeout(f, ms)), o = {}, avant = ency, lu = encyLu, monde = { 1: {}, 2: {} };
        for (let x = 0; x < 6; x++) for (let y = 0; y < 3; y++) monde[1][x + "," + y] = 10;
        ency = { ...(avant || { version: ENCY_VERSION, monstres: {}, races: {}, cats: {}, succes: {}, conditions: true, entrees: {}, alignement: {}, pnj: {} }), monde, mondeSous: { 1: {}, 2: {} }, zaaps: [[1, 0, 0, 10, 555, [10], 0]], zaapsV: 2, mondesNoms: { 1: "Monde des Douze" },
          zones: { 10: ["Plaine des Tests", 0, 1] }, aires: { 1: "Amaknessai" }, objets: { 9101: ["Frêne d'essai", 38, 1, 0, ""] }, types: { 38: ["Bois", "Ressources"] }, recoltes: { 1: { "5,0": [[9101, 4, 0]] }, 2: {} } };
        encyLu = true; carteRafraichir(); aller("carte"); carteEtat.s = 0; carteAfficher(); await a(100);
        const c = carteDom.canvas, capture = c.setPointerCapture; c.setPointerCapture = () => {};
        carteCentrer(2.5, 1, 60);
        const ev = (t, x, y, b = 0) => { const r = c.getBoundingClientRect(), e = carteEtat; c.dispatchEvent(new PointerEvent(t, { bubbles: true, button: b, clientX: r.left + e.ox + x * e.s, clientY: r.top + e.oy + y * e.s * CARTE_RATIO })); };
        const clic = (x, y) => { ev("pointerdown", x, y); ev("pointerup", x, y); }, etatP = () => cartePassages.entrees("1", "surface").join(" ");
        carteChoisirRecoltes([9101]); carteCalculerCircuits(); await a(120);
        o.direct = carteCircuitActif().longueur;
        o.cache = document.querySelector(".cm-ed-bouton").hidden;                 // simple joueur : pas d'outil
        document.querySelector(".cm-ed-bouton").click(); carteCentrer(2.5, 1, 60);
        carteDom.toast.hidden = true; carteEtat.choix = null;
        // glisser le long du bord vertical entre les colonnes 2 et 3, sur deux cartes
        ev("pointerdown", 3.02, .5); ev("pointermove", 2.98, 1); ev("pointermove", 3.01, 1.6); ev("pointerup", 3.01, 1.6);
        o.glisse = etatP();
        o.compte = document.querySelector(".cm-ed-compte").textContent;
        o.sansCopie = carteDom.toast.hidden && carteEtat.choix === null;
        await a(1000); o.detour = carteCircuitActif().longueur;
        o.averti = document.querySelector(".cm-circ-avert").textContent.includes("2 passages bloqués évités");
        o.stocke = localStorage.getItem("compagnon-passages");
        clic(3.02, .5); o.debloque = etatP();
        document.querySelector(".cm-ed [aria-label=Annuler]").click(); o.annule = etatP();
        document.querySelector(".cm-ed [aria-label=Rétablir]").click(); o.retabli = etatP();
        carteEdition.outil = "carte"; clic(4.5, 1.5); carteEdition.outil = "sens"; clic(.95, 2.5); o.outils = etatP();
        clic(.5, 2.5); clic(8.01, 1.5); o.vide = etatP() === o.outils;
        const x0 = carteEtat.ox; ev("pointerdown", 1, 1, 2); ev("pointermove", 2, 1); ev("pointerup", 2, 1, 2); o.deplace = carteEtat.ox !== x0 && etatP() === o.outils;
        const texte = cartePassages.exporter(); while (cartePassages.annuler());
        const z = document.querySelector(".cm-ed-transmettre"); z.querySelector("textarea").value = texte; [...z.querySelectorAll("button")].find(b => b.textContent.startsWith("Importer")).click(); o.importe = etatP() === o.outils;
        [...z.querySelectorAll("button")].find(b => b.textContent.includes("fichier")).click();
        const envoi = ENV.filter(m => String(m).startsWith("passages-enregistrer:")).pop() || "";
        o.fichier = /^passages-enregistrer:\\d{4}-\\d\\d-\\d\\d\\|COMPAGNON-PASSAGES:1\\n/.test(envoi) && envoi.endsWith(texte);
        recevoir({ type: "passages-enregistres", ok: true, texte: "Passages enregistrés : essai.txt" }); o.confirme = document.querySelector(".cm-ed-etat").textContent;
        while (cartePassages.annuler());
        document.querySelector(".cm-ed-fin").click(); o.fini = document.querySelector(".cm-ed").hidden && !carteEdition.actif;
        localStorage.removeItem("compagnon-passages"); c.setPointerCapture = capture;
        carteChoisirRecoltes([]); carteEtat.s = 0; aller("accueil"); ency = avant; encyLu = lu; carteRafraichir();
        return o;
      })()`);
      assert.deepEqual(r, { direct: 10, cache: true, glisse: "2,0|3,0 2,1|3,1", compte: "2 passages bloqués · 0 sens unique · 0 carte infranchissable", sansCopie: true, detour: 18, averti: true,
        stocke: '{"bloque":{"1":{"surface":["2,0|3,0","2,1|3,1"]}},"ouvre":{}}', debloque: "2,1|3,1", annule: "2,0|3,0 2,1|3,1", retabli: "2,1|3,1", outils: "2,1|3,1 4,1 0,2>1,2", vide: true, deplace: true, importe: true, fichier: true, confirme: "Passages enregistrés : essai.txt", fini: true });
      await erreurs();
    });
    await t.test("carte du monde : éditeurs, propositions, refus, rang retiré", async () => {
      const r = await p.lire(`(async () => {
        const a = ms => new Promise(f => setTimeout(f, ms)), o = {}, avant = ency, lu = encyLu, monde = { 1: {}, 2: {} }, vide = { bloque: {}, ouvre: {} };
        for (let x = 0; x < 6; x++) for (let y = 0; y < 3; y++) monde[1][x + "," + y] = 10;
        ency = { ...(avant || { version: ENCY_VERSION, monstres: {}, races: {}, cats: {}, succes: {}, conditions: true, entrees: {}, alignement: {}, pnj: {}, objets: {}, types: {}, recoltes: {} }), monde, mondeSous: { 1: {}, 2: {} }, zaaps: [], zaapsV: 2, mondesNoms: { 1: "Monde des Douze" }, zones: { 10: ["Plaine des Tests", 0, 1] }, aires: { 1: "Amaknessai" } };
        encyLu = true; carteRafraichir(); aller("carte"); carteEtat.s = 0; carteAfficher(); await a(80);
        const envoi = act => { const m = ENV.filter(m => String(m).startsWith("editeur-relais:" + act + " ")).pop(); return m && JSON.parse(m.slice(m.indexOf("{"))); };
        const entre = plus => recevoir({ type: "editeur", action: "entrer", ok: true, nom: "Chef", rang: "admin", maj: EDS.maj, passages: vide, refus: vide, autres: [], ...plus });
        const bt = (z, t) => [...document.querySelectorAll(z + " button")].find(b => b.textContent.includes(t)), etatP = () => cartePassages.entrees("1", "surface").join(" ");
        // code refusé, puis accepté
        const champ = () => document.querySelector("#param-editeur input"); champ().value = "edit-aaaaa"; bt("#param-editeur", "Activer").click();
        o.demande = envoi("entrer").code; recevoir({ type: "editeur", action: "entrer", ok: false, statut: 403, message: "Code d'éditeur non reconnu." });
        o.refuse = [edActif(), document.querySelector("#param-editeur .erreur").textContent, champ().value];
        bt("#param-editeur", "Activer").click(); entre({}); o.admin = [edAdmin(), document.querySelector(".cm-ed-bouton").hidden];
        // proposition de Max : trois passages et une carte
        document.querySelector(".cm-ed-bouton").click();
        const max = { id: "M", nom: "Max", rang: "editeur", actif: true, maj: Date.now(), vu: 0, passages: { bloque: { 1: { surface: ["0,0|1,0", "2,0|3,0", "2,1|3,1", "5,2"] } }, ouvre: {} } };
        entre({ autres: [max] }); carteCentrer(2.5, 1, 60); await a(50);
        const eq = document.querySelectorAll(".cm-ed-ligne > button")[2]; o.compteur = eq.textContent; eq.click();
        o.panneau = document.querySelector(".ed-qui small").textContent.startsWith("4 à valider");
        const pt = (x, y) => [carteEtat.ox + x * carteEtat.s, carteEtat.oy + y * carteEtat.s * CARTE_RATIO], clic = (x, y) => { carteEditerDebut(...pt(x, y)); carteEditerFin(); };
        carteEdition.outil = "mur"; clic(1, .5); o.accepte = [etatP(), eq.textContent];
        carteEditerSurvol(...pt(3, .5)); o.qui = document.querySelector(".cm-ed-etat").textContent;
        carteEdition.outil = "refuser"; clic(3, .5); clic(5.5, 2.5); o.refus = [JSON.stringify(EDS.refus.bloque), eq.textContent, etatP()];
        bt(".cm-ed-equipe", "Tout accepter").click(); o.tout = [etatP(), eq.textContent];
        edEnvoyer(); const e = envoi("envoyer"); o.envoye = [JSON.stringify(e.passages.bloque), JSON.stringify(e.refus.bloque)];
        // modifié ailleurs : réuni puis renvoyé
        recevoir({ type: "editeur", action: "envoyer", ok: false, statut: 409, maj: 7, passages: { bloque: { 1: { surface: ["4,0|4,1"] } }, ouvre: {} }, refus: vide });
        o.reuni = [etatP().includes("4,0|4,1"), envoi("envoyer").base]; recevoir({ type: "editeur", action: "envoyer", ok: true, maj: 8 }); o.maj = EDS.maj;
        document.querySelector(".ed-nom").value = "Zoé"; bt(".cm-ed-equipe", "Créer son code").click(); o.cree = envoi("ajouter").nom;
        recevoir({ type: "editeur", action: "ajouter", ok: true, nom: "Chef", rang: "admin", maj: 8, passages: cartePassages.garder(), refus: EDS.refus, autres: [max], nouveau: "EDIT-CODE", pour: "Zoé" }); o.nouveau = document.querySelector(".ed-nouveau code").textContent;
        // simple éditeur : un passage refusé disparaît de chez lui, pas d'outil de refus
        recevoir({ type: "editeur", action: "entrer", ok: true, nom: "Max", rang: "editeur", maj: 8, passages: cartePassages.garder(), refus: { bloque: { 1: { surface: ["4,0|4,1"] } }, ouvre: {} }, autres: [] });
        o.oublie = [etatP().includes("4,0|4,1"), document.querySelector("[data-outil=refuser]").hidden, !document.querySelector(".ed-nom")];
        // rang retiré : l'outil disparaît, les passages restent
        recevoir({ type: "editeur", action: "envoyer", ok: false, statut: 403, message: "x" }); o.retire = [edActif(), document.querySelector(".cm-ed-bouton").hidden, etatP().length > 0, carteEdition.actif];
        clearTimeout(EDV.minuteur); clearInterval(EDV.tic); Object.assign(EDS, { code: "", nom: "", rang: "", maj: 0, refus: null, retire: false }); EDV.autres = []; EDV.nouveau = null; EDV.enCours = ""; EDV.serie++;
        while (cartePassages.annuler()); localStorage.removeItem("compagnon-passages"); localStorage.removeItem("compagnon-editeur"); edDire("");
        carteEtat.s = 0; aller("accueil"); ency = avant; encyLu = lu; carteRafraichir();
        return o;
      })()`);
      assert.deepEqual(r, { demande: "EDIT-AAAAA", refuse: [false, "Code d'éditeur non reconnu.", "EDIT-AAAAA"], admin: [true, false], compteur: "👥 Équipe (4)", panneau: true, accepte: ["0,0|1,0", "👥 Équipe (3)"],
        qui: "[3, 0] ↔ [2, 0] : ouvert · proposé par Max", refus: ['{"1":{"surface":["2,0|3,0","5,2"]}}', "👥 Équipe (1)", "0,0|1,0"], tout: ["0,0|1,0 2,1|3,1", "👥 Équipe"],
        envoye: ['{"1":{"surface":["0,0|1,0","2,1|3,1"]}}', '{"1":{"surface":["2,0|3,0","5,2"]}}'], reuni: [true, 7], maj: 8, cree: "Zoé", nouveau: "EDIT-CODE", oublie: [false, true, true], retire: [false, true, true, false] });
      await erreurs();
    });
    await t.test("carte du monde : circuit de récolte", async () => {
      const r = await p.lire(`(async () => {
        const a = ms => new Promise(f => setTimeout(f, ms)), o = {}, avant = ency, lu = encyLu, monde = { 1: {}, 2: {} };
        for (let x = 0; x < 6; x++) for (let y = 0; y < 3; y++) monde[1][x + "," + y] = 10;
        ency = { ...(avant || { version: ENCY_VERSION, monstres: {}, races: {}, cats: {}, succes: {}, conditions: true, entrees: {}, alignement: {}, pnj: {} }), monde, mondeSous: { 1: {}, 2: {} }, zaaps: [[1, 1, 1, 10, 555, [10], 0]], zaapsV: 2, mondesNoms: { 1: "Monde des Douze" },
          zones: { 10: ["Plaine des Tests", 0, 1] }, aires: { 1: "Amaknessai" }, objets: { 9101: ["Frêne d'essai", 38, 1, 0, ""], 9102: ["Fer d'essai", 39, 1, 0, ""] }, types: { 38: ["Bois", "Ressources"], 39: ["Minerai", "Ressources"] }, recoltes: { 1: { "5,1": [[9101, 4, 0], [9102, 9, 0]], "0,0": [[9101, 9, 0]] }, 2: {} } };
        encyLu = true; carteRafraichir(); aller("carte"); carteEtat.s = 0; carteAfficher(); await a(100);
        carteChoisirRecoltes([9101, 9102]); [...document.querySelectorAll(".cm-circuits button")].find(b => b.textContent === "Calculer").click(); await a(150);
        const c = carteCircuitActif(); o.circuit = [c.zaap.nom, c.longueur, c.points]; o.etapes = document.querySelectorAll(".cm-circ-pas").length;
        o.averti = document.querySelector(".cm-circ-avert").textContent.includes("À titre indicatif");
        o.banc = carteNbRecoltes([[1, 3, 0, 1018], [2, 3, 0, 1018], [3, 1, 0]]);      // un banc commun à deux poissons ne compte qu'une fois
        carteChoisirRecoltes([]); carteEtat.s = 0; aller("accueil"); ency = avant; encyLu = lu; carteRafraichir();
        return o;
      })()`);
      assert.deepEqual(r, { circuit: ["Plaine des Tests", 12, 13], etapes: 2, averti: true, banc: 4 }); await erreurs();
    });
    await t.test("élevage : chapitres, quiz et monture féconde", async () => {
      const r = await p.lire(`(async () => {
        const o = { vides: [] }, a = ms => new Promise(f => setTimeout(f, ms)), bouton = t => [...document.querySelectorAll("#elevage button")].find(b => b.textContent.startsWith(t));
        aller("elevage");
        for (let i = 0; i < EL_CHAPITRES.length; i++) {
          etat.elevage.chap = i; afficherElevage(); await a(30);
          if (document.querySelector("#elevage .fm-chapitre").textContent.length < 400 || document.querySelector("#elevage .fm-chapitre").textContent.includes("undefined")) o.vides.push(i);
          if (document.querySelector("#elevage .fm-chapitre").scrollWidth > document.querySelector("#elevage .fm-chapitre").clientWidth + 1) o.vides.push("déborde " + i);
          if (EL_CHAPITRES[i].quiz.some(q => !q.r[q.bonne])) o.vides.push("quiz " + i);
        }
        etat.elevage = { lus: [], chap: 5 }; afficherElevage(); let n = 0;
        while (!document.querySelector("#elevage .el-simu-msg").textContent.includes("féconde !") && n++ < 12) { bouton("💡").click(); bouton("Jusqu'au").click(); }
        o.msg = document.querySelector("#elevage .el-simu-msg").textContent;
        EL_CHAPITRES[5].quiz.forEach((q, i) => document.querySelectorAll("#elevage .fm-question")[i].querySelectorAll("button")[q.bonne].click());
        const z = document.querySelector(".parchemin"); z.scrollTop = 300; o.defile = z.scrollTop > 0; o.lus = etat.elevage.lus.slice(); bouton("Suivant").click(); o.haut = z.scrollTop; o.chap = etat.elevage.chap; etat.elevage = { lus: [], chap: 0 }; await a(1700); aller("accueil"); return o;
      })()`);
      assert.deepEqual(r, { vides: [], msg: "🎉 Les trois jauges sont pleines : ta monture est féconde ! Il t'a fallu 11 h 40 d'enclos.", defile: true, lus: ["feconde"], haut: 0, chap: 6 }); await erreurs();
    });
    await t.test("élevage : calculateurs, minuteur et rappel", async () => {
      const r = await p.lire(`(async () => {
        const o = {}, bouton = t => [...document.querySelectorAll("#elevage button")].find(b => b.textContent.startsWith(t));
        aller("elevage"); bouton("Calculateurs").click(); bouton("❤ Une monture").click();
        const carte = t => [...document.querySelectorAll("#elevage .ec-carte")].find(c => c.querySelector("h3").textContent === t), c = carte("Une monture déjà commencée").querySelector(".ec-champs input"); c.value = "-4000"; c.dispatchEvent(new Event("input"));
        o.etapes = carte("Une monture déjà commencée").querySelectorAll(".ec-etapes li").length > 2; bouton("Lancer l'étape 1").click();
        const m = () => etat.elevage.minuteurs; o.lance = m().length === 1 && m()[0].fin > Date.now() && !m()[0].dit;
        const notifs = () => ENV.filter(x => x.startsWith("notif-boutons:")).length, avant = notifs();
        elRappels(); o.tot = notifs() - avant; m()[0].fin = Date.now() - 1000; elRappels(); elRappels(); o.fini = notifs() - avant;
        o.texte = ENV.filter(x => x.startsWith("notif-boutons:")).pop().includes("Ensuite, active"); bouton("Étape suivante").click(); o.n = m()[0].n; 
        o.deborde = document.querySelector("#el-contenu").scrollWidth > document.querySelector("#el-contenu").clientWidth + 1; o.vide = document.querySelector("#el-contenu").textContent.match(/undefined|NaN/);
        bouton("Arrêter").click(); o.reste = m().length; EC.vue = "lot"; bouton("Tutoriel").click(); await new Promise(f => setTimeout(f, 1700)); aller("accueil"); return o;
      })()`);
      assert.deepEqual(r, { etapes: true, lance: true, tot: 0, fini: 1, texte: true, n: 1, deborde: false, vide: null, reste: 0 }); await erreurs();
    });
    await t.test("niveaux : suivi, gains, passage de niveau reporté au groupe, tableaux", async () => {
      const r = await p.lire(`(async () => {
        const o = {}, avant = [JSON.stringify(etat.niveaux), JSON.stringify(etat.groupe)], b = t => [...document.querySelectorAll("#niveaux button")].find(x => x.textContent.trim().endsWith(t)), z = document.querySelector("#niveaux"), s = () => etat.niveaux.suivis[0];
        etat.groupe = [{ id: "a", nom: "Essai", niveau: 199, omega: 0 }]; etat.niveaux = lireNiveaux(null); aller("niveaux");
        b("Suivre").click(); o.cree = [s().niveau, s().vise, /encore 1.851.808.000 XP/.test(z.textContent)];
        const champ = i => document.querySelectorAll("#niveaux .nv-carte .nv-champs input")[i], ecrire = (e, v) => { e.value = v; e.dispatchEvent(new Event("change")); };
        ecrire(champ(1), "50 %"); o.moitie = s().xp; ecrire(champ(1), "120 %"); o.refus = [s().xp, !z.querySelector(".nv-message").hidden];
        const i = z.querySelector('[aria-label="XP gagnée"]'); i.value = "1 Md"; b("+ Ajouter").click(); o.reporte = [s().type, s().niveau, s().xp, etat.groupe[0].omega]; o.gain = z.querySelector(".nv-gains strong").textContent.replace(/\\D/g, "");
        etat.groupe[0] = { id: "a", nom: "Essai", niveau: 199, omega: 0 }; etat.niveaux = lireNiveaux(null); afficherNiveaux(); b("Suivre").click(); b("+1 niveau").click(); o.deux = [s().niveau, etat.groupe[0].niveau, etat.groupe[0].omega];
        b("Continuer en Oméga").click(); o.passe = [etat.niveaux.suivis.length, s().type, s().niveau, s().vise];
        const j = z.querySelector('[aria-label="XP gagnée"]'); j.value = "60 M"; b("+ Ajouter").click(); o.omega = [s().niveau, s().xp, etat.groupe[0].niveau, etat.groupe[0].omega];
        etat.groupe[0].omega = 5; aller("accueil"); aller("niveaux"); o.synchro = s().niveau;
        b("Guilde").click(); b("Suivre").click(); o.guilde = [s().vise, z.querySelector(".nv-fois").textContent.replace(/\\s/g, " ")];
        o.relu = JSON.stringify(lireNiveaux(JSON.parse(JSON.stringify(etat.niveaux)))) === JSON.stringify(etat.niveaux);
        b("Tableaux d'XP").click(); o.lignes = {}; for (const t of ["Personnage", "Oméga", "Métier", "Monture", "Familier ou montilier", "Guilde", "Grade JcJ", "Objet vivant"]) { b(t).click(); o.lignes[t] = z.querySelectorAll("tr").length - 1; }
        b("Oméga").click(); o.total = /14.079.493.147 XP/.test(z.querySelector(".nv-somme strong").textContent); await new Promise(f => setTimeout(f, 200)); const svg = z.querySelector(".nv-courbe svg"); svg.focus(); svg.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowLeft" }));
        o.courbe = [svg.querySelectorAll(".nv-trait").length, svg.querySelector(".nv-nom").textContent, z.querySelector(".nv-bulle small").textContent, !/NaN|undefined/.test(svg.outerHTML)];
        o.net = !/undefined|NaN/.test(z.textContent) && z.scrollWidth <= z.clientWidth + 1;
        nvOnglet = "suivi"; etat.niveaux = JSON.parse(avant[0]); etat.groupe = JSON.parse(avant[1]); aller("accueil"); return o;
      })()`);
      assert.deepEqual(r, { cree: [199, 200, true], moitie: 925904000, refus: [925904000, true], reporte: ["omega", 1, 24096000, 1], deux: [200, 200, 0], gain: "74096000", passe: [1, "omega", 0, 10], omega: [1, 10000000, 200, 1], synchro: 5, total: true, courbe: [1, "Essai", "Oméga 99", true], guilde: [20, "≈ 19 semaines pour l'objectif, 1 pour le prochain niveau"], relu: true,
        lignes: { "Personnage": 200, "Oméga": 101, "Métier": 200, "Monture": 200, "Familier ou montilier": 100, "Guilde": 20, "Grade JcJ": 10, "Objet vivant": 20 }, net: true }); await erreurs();
    });
    await t.test("panoplies : bonus + statistiques des pièces choisies à droite, les deux se suivent", async () => {
      const r = await p.lire(`(() => {
        const avant = bibliothequeEquip, ob = (n, t, e) => ({ n, t, l: 50, img: "", s: 9, c: "", e }), z = document.createElement("div"), b = t => [...z.querySelectorAll("button")].find(x => x.textContent === t);
        const vu = () => [z.querySelectorAll(".ency-pano-piece.actif").length, (z.querySelector(".ency-paliers .actif") || {}).textContent || "", ...[...z.querySelectorAll(".ency-pano-stats li")].map(l => l.querySelector("strong").textContent + "|" + l.title)];
        bibliothequeEquip = { version: 2, objets: { 1: ob("Coiffe", 16, [[1, 10, 20, 11, 0]]), 2: ob("Cape", 17, [[1, 5, 0, 11, 0], [2, 3, 0, 1, 0]]), 3: ob("Épée A", 6, [[1, 100, 0, 11, 0]]), 4: ob("Épée B", 6, [[1, 200, 0, 11, 0]]) }, runes: {}, carac: { 11: { n: "Vitalité" }, 1: { n: "PA" } }, effets: { 1: { d: "", c: 11, op: "+" }, 2: { d: "", c: 1, op: "-" } }, panos: { 9: { n: "Essai", l: 50, b: [[], [[1, 7, 0, 11, 0]], [[1, 30, 0, 11, 0]]] } } };
        z.append(blocBonusPanoplie(9, ["1", "2", "3", "4"])); const o = { tout: vu() };
        b("Épée B").click(); o.arme = [vu()[2], b("Épée A").classList.contains("actif")]; b("2 pièces").click(); o.deux = vu(); b("3 pièces").click(); o.trois = vu()[2]; o.groupes = [...z.querySelectorAll(".ency-pano-groupe")].map(x => x.textContent + x.nextSibling.children.length); b("Aucune").click(); o.vide = vu(); b("Coiffe").click(); o.une = vu(); bibliothequeEquip = avant; return o;
      })()`);
      assert.deepEqual(r, { tout: [3, "3 pièces", "+145 à 155|Dont +30 de panoplie", "-3|"], arme: ["+245 à 255|Dont +30 de panoplie", false], deux: [2, "2 pièces", "+22 à 32|Dont +7 de panoplie", "-3|"], trois: "+145 à 155|Dont +30 de panoplie", groupes: ["Principales2"], vide: [0, ""], une: [1, "", "+10 à 20|"] }); await erreurs();
    });
    await t.test("équipement : forgemagie par objet, un seul exo de chaque, objets cachés, partage", async () => {
      const r = await p.lire(`(async () => {
        const o = {}, avant = [bibliothequeEquip, etat.stuffs, etat.stuffActif, eqListe], b = t => [...document.querySelectorAll("#equipement button")].find(x => x.textContent.includes(t)), total = c => eqTotaux(stuffActif())[c] || 0;
        const ob = (n, t, e) => ({ n, t, l: 200, img: "", s: 0, c: "", e });
        bibliothequeEquip = { version: 2, objets: { 1: ob("Coiffe", 16, [[125, 200, 300, 11, 0]]), 2: ob("Cape", 17, []), 3: ob("Anneau PA", 9, [[111, 1, 0, 1, 0]]), 4: ob("Dofus", 23, []), 5: ob("Autre coiffe", 16, []) }, panos: {}, runes: {}, carac: { 11: { n: "Vitalité" }, 1: { n: "PA" } },
          effets: { 111: { d: "", c: 1, op: "+", w: 100 }, 128: { d: "", c: 23, op: "+", w: 90 }, 125: { d: "", c: 11, op: "+", w: .2 } } }; eqListe = null;
        etat.stuffs = normaliserStuffs([{ id: "essai", nom: "Essai", niveau: 200, objets: { chapeau: 1, cape: 2, anneau1: 3, dofus1: 4 }, exos: { 23: 1 } }]); etat.stuffActif = "essai"; localStorage.removeItem("compagnon-equipement-objets");
        aller("equipement"); o.depart = [total(1), total(23)];
        choisirSlot("chapeau"); b("+1 PA").click(); o.coiffe = [total(1), !!stuffActif().forge.chapeau.exos[1], !!document.querySelector('[data-slot="chapeau"] .eq-forge-marques')];
        choisirSlot("cape"); b("+1 PA").click(); o.deplace = [total(1), Object.keys(stuffActif().forge.chapeau.exos).length, stuffActif().forge.cape.exos[1]];
        o.deuxExos = document.querySelectorAll("#equipement .eq-forge .eq-puce.libre").length; choisirSlot("chapeau"); [...document.querySelectorAll("#equipement .eq-forge .eq-puce.libre")][0].click(); o.place = [total(23), Object.keys(stuffActif().exos).length, stuffActif().forge.chapeau.exos[23]];
        choisirSlot("anneau1"); o.impossible = b("+1 PA").disabled; choisirSlot("dofus1"); o.dofus = !!document.querySelector("#equipement .eq-forge"); choisirSlot("dofus1");
        const s = normaliserStuffs(JSON.parse(JSON.stringify(etat.stuffs)))[0]; o.garde = [s.forge.cape.exos, s.forge.chapeau.exos]; o.limite = [55, 56].map(v => eqForgePossible(s, "chapeau", 11, v)); s.forge = {}; o.limite.push(...[205, 206].map(v => eqForgePossible(s, "chapeau", 11, v)));
        importerCodeStuff(codeStuff(stuffActif())); o.partage = [etat.stuffs.length, stuffActif().forge.cape.exos[1]];
        equiper(stuffActif(), 5, "chapeau"); stuffActif().objets.cape = 5; o.remplace = total(1); stuffActif().objets.cape = 2; afficherEquipement();
        b("Cacher les objets").click(); o.cache = getComputedStyle(document.querySelector("#equipement .eq-liste")).display; b("Montrer les objets").click(); o.montre = getComputedStyle(document.querySelector("#equipement .eq-liste")).display;
        const z = document.querySelector("#eq-contenu"); o.net = !/undefined|NaN/.test(z.textContent) && z.scrollWidth <= z.clientWidth + 1;
        [bibliothequeEquip, etat.stuffs, etat.stuffActif, eqListe] = avant; eqSlotCible = ""; equipFiltreCat = ""; aller("accueil"); return o;
      })()`);
      assert.deepEqual(r, { depart: [8, 4], coiffe: [9, true, true], deplace: [9, 0, 1], place: [4, 0, 1], impossible: true, dofus: false, deuxExos: 0, garde: [{ 1: 1 }, { 23: 1 }], limite: [true, false, true, false], partage: [2, 1], remplace: 8, cache: "none", montre: "flex", net: true }); await erreurs();
    });
    await t.test("équipement : dracorunes, éléments changés, refus et partage", async () => {
      const r = await p.lire(`(() => {
        const o = {}, avant = [bibliothequeEquip, etat.stuffs, etat.stuffActif, eqListe], b = t => [...document.querySelectorAll("#equipement .eq-drac button")].find(x => x.textContent === t), T = (...c) => c.map(x => eqTotaux(stuffActif())[x] || 0);
        const ob = (n, t, e, s) => ({ n, t, l: 200, img: "", s: s || 0, c: "", e: e.map(([c, v]) => [c, v, 0, c, 0]) }), caracs = [10, 13, 14, 15, 16, 25, 33, 34, 54, 55, 88, 90, 91], effets = {}, carac = {}; caracs.forEach(c => { effets[c] = { d: "", c, op: "+", w: 1 }; carac[c] = { n: "C" + c }; });
        bibliothequeEquip = { version: 3, objets: { 1: ob("Coiffe", 16, [[10, 100], [13, 50], [88, 10], [90, 5], [33, 8], [54, 12]]), 2: ob("Cape", 17, [[10, 40], [14, 30], [91, 4]]), 3: ob("Amulette", 1, [[10, 40], [25, 20]]), 4: ob("Ceinture", 10, [[10, 40]], 460), 5: ob("Bottes", 11, [[10, 40], [91, 6]]) }, panos: { 460: { n: "V", l: 200, b: [] } }, runes: {}, carac, effets }; eqListe = null;
        etat.stuffs = normaliserStuffs([{ id: "d", nom: "D", niveau: 200, objets: { chapeau: 1 } }]); etat.stuffActif = "d"; aller("equipement"); choisirSlot("chapeau");
        o.refus = ["Ocre", "Pourpre", "Turquoise", "Émeraude", "Ivoire", "Ébène"].map(x => b(x).disabled); b("Émeraude").click(); o.air = T(10, 14, 88, 91, 13);
        const c = document.querySelector("#equipement .eq-drac select"); o.choix = [...c.options].map(x => x.textContent); c.value = "emeraude|2|3"; c.dispatchEvent(new Event("change")); o.eau = T(10, 13, 14, 90, 91);
        b("Ébène").click(); o.ebene = T(10, 13, 25, 88, 90, 16); eqForgeAEcrire(stuffActif(), "chapeau").fm.push([10, 1]); o.arrondi = T(25); stuffActif().forge.chapeau.fm = []; b("Ivoire").click(); o.ivoire = T(33, 34, 54, 55, 10);
        const s = normaliserStuffs(JSON.parse(JSON.stringify(etat.stuffs)))[0]; o.garde = s.forge.chapeau.drac; importerCodeStuff(codeStuff(stuffActif())); o.partage = stuffActif().forge.chapeau.drac; o.faux = [["rubis", 0, 1], ["ivoire", 1, 1], ["ocre", 0, 0], "ocre", ["constructor", 0, 1]].map(dracLire);
        const x = stuffActif(); Object.assign(x.objets, { cape: 2, amulette: 3, ceinture: 4, bottes: 5 }); o.autres = [["cape", ["emeraude", 0, 3]], ["amulette", ["ebene", 0, 0]], ["ceinture", ["pourpre", 0, 1]], ["bottes", ["emeraude", 0, 3]]].map(([k, d]) => dracEssai(x, k, d).ok);
        x.forge.cape = { o: 2, exos: {}, fm: [], drac: ["emeraude", 0, 3] }; o.probleme = eqProblemes(x).pb.cape.length; o.sansEffet = T(14); afficherEquipement(); montrerBulle(x, 1, document.querySelector('[data-slot="chapeau"]'), false, x.forge.chapeau); o.bulle = document.querySelectorAll("#eq-bulle .eq-drac-bulle li").length; masquerBulle();
        const z = document.querySelector("#eq-contenu"); o.net = !/undefined|NaN/.test(z.textContent) && z.scrollWidth <= z.clientWidth + 1; [bibliothequeEquip, etat.stuffs, etat.stuffActif, eqListe] = avant; eqSlotCible = ""; equipFiltreCat = ""; aller("accueil"); return o;
      })()`);
      assert.deepEqual(r, { refus: [true, false, true, false, false, false], air: [0, 100, 0, 10, 50], choix: ["Terre → Air", "Eau → Air"], eau: [100, 0, 50, 0, 5], ebene: [0, 0, 70, 0, 0, 7], arrondi: [70], ivoire: [0, 8, 0, 12, 100], garde: ["ivoire", 0, 1], partage: ["ivoire", 0, 1], faux: [null, null, null, null, null], autres: [false, false, false, true], probleme: 1, sansEffet: [30], bulle: 4, net: true }); await erreurs();
    });
    await t.test("élevage : lot de montures, alerte en avance, sonnerie et boutons de la notification", async () => {
      const r = await p.lire(`(async () => {
        const o = {}, carte = t => [...document.querySelectorAll("#elevage .ec-carte")].find(c => c.querySelector("h3").textContent === t), bouton = t => [...document.querySelectorAll("#elevage button")].find(b => b.textContent.startsWith(t));
        const m = () => etat.elevage.minuteurs[0], notif = () => JSON.parse(ENV.filter(x => x.startsWith("notif-boutons:")).pop().slice(14)), dire = a => recevoir({ type: "notif-action", a });
        aller("elevage"); bouton("Calculateurs").click(); o.etapes = carte("Un lot de montures").querySelectorAll(".ec-etapes li").length; o.conseil = document.querySelector("#elevage .ec-conseil")?.textContent.includes("11 h 24");
        o.vues = Object.keys(EC_VUES).map(k => { EC.vue = k; afficherElevage(); const z = document.querySelector("#el-contenu"); return z.querySelectorAll(".ec-duo, .el-chances").length === 1 && z.scrollWidth <= z.clientWidth + 1 && !/undefined|NaN/.test(z.textContent); }); EC.vue = "lot"; afficherElevage();
        bouton("Lancer le lot").click(); o.visee = m().plan[1].a;
        m().debut = Date.now() - 900000; m().fin = Date.now() + 100000; elRappels(); o.avance = [notif().texte.startsWith("Encore 2 min"), notif().boutons.length, m().av, m().dit, elSonne.size]; const n = ENV.length; elRappels(); o.uneFois = ENV.length === n;
        m().fin = Date.now() - 1000; elRappels(); o.fini = [notif().texte.includes("Coupe : Sérénité −"), /Sérénité visée : [-−]5/.test(notif().texte), notif().boutons.length, elSonne.size, !!bouton("🔕")];
        const [suite, tard] = notif().boutons.map(b => b[0]);
        dire(tard); o.tard = [m().dit, m().rappel > Date.now() + 290000, elSonne.size]; m().rappel = Date.now() - 1; elRappels(); o.encore = [m().dit, elSonne.size];
        dire(suite); o.suite = [m().n, m().dit, elSonne.size, m().fin > Date.now()]; dire(suite); o.double = m().n;
        const s = document.querySelector("#elevage .ec-son"); s.querySelector("input[type=checkbox]").click(); m().fin = Date.now() - 1000; elRappels(); o.muet = elSonne.size; o.son = lireEtatEssai();
        function lireEtatEssai() { return etat.elevage.son.actif; }
        bouton("Arrêter")?.click(); bouton("Retirer")?.click(); etat.elevage = { lus: [], chap: 0, minuteurs: [] }; bouton("Tutoriel").click(); await new Promise(f => setTimeout(f, 1700)); aller("accueil"); return o;
      })()`);
      assert.deepEqual(r, { etapes: 5, conseil: true, vues: [true, true, true, true], visee: -500, avance: [true, 0, true, false, 0], uneFois: true, fini: [true, true, 2, 1, true], tard: [false, true, 0], encore: [true, 1], suite: [1, false, 0, true], double: 1, muet: 0, son: false }); await erreurs();
    });
    await t.test("forgemagie : chaque chapitre s'ouvre, estimations signalées", async () => {
      const r = await p.lire(`(() => {
        const o = { vides: [], sansSource: 0, estimations: 0 }, z = document.querySelector("#forgemagie"); aller("forgemagie"); fmOnglet = "tuto";
        FM_CHAPITRES.forEach((c, i) => { fmEtat().chap = i; afficherForgemagie(); const a = z.querySelector(".fm-chapitre"); if (!a || a.textContent.length < 300 || /undefined|NaN/.test(a.textContent)) o.vides.push(c.id); const e = [...a.querySelectorAll(".estime")]; o.estimations += e.length; o.sansSource += e.filter(x => !/DoFocus/.test(x.textContent) || !/pas une règle officielle/.test(x.textContent)).length; });
        fmEtat().chap = 0; aller("accueil"); return o;
      })()`);
      assert.deepEqual(r, { vides: [], sansSource: 0, estimations: 5 }); await erreurs();
    });
    await t.test("mon élevage : montures, naissance, annulation et couleurs", async () => {
      const r = await p.lire(`(async () => {
        const o = {}, z = document.querySelector("#el-contenu"), b = t => [...z.querySelectorAll("button")].find(x => x.textContent.startsWith(t)), a = t => z.querySelector('[aria-label="' + t + '"]');
        aller("elevage"); b("Mon élevage").click(); const id = n => MONTURES.dragodinde.find(x => x[1] === n)[0], st = n => (etat.elevage.stock[id(n)] || []).join();
        a("Ajouter un mâle Amande").click(); a("Ajouter une femelle Dorée").click(); o.stock = [st("Amande"), st("Dorée")];
        a("Naissance d'une femelle Amande et Dorée").click(); o.ne = [st("Amande"), st("Dorée"), st("Amande et Dorée")]; o.nees = etat.elevage.nees.length;
        b("Annuler").click(); o.annule = [st("Amande"), st("Amande et Dorée")];
        const s = z.querySelector('select[aria-label="Monture visée"]'), cibles = {};
        for (const f of ["Muldos", "Volkornes", "Dragodindes"]) { b(f).click(); const c = z.querySelector('select[aria-label="Monture visée"]'); c.value = c.options[c.options.length - 1].value; c.dispatchEvent(new Event("change")); if (/undefined|NaN|Infinity/.test(z.textContent)) cibles[f] = 1; if (z.scrollWidth > z.clientWidth + 1) cibles["déborde " + f] = 1; }
        o.cibles = cibles; z.querySelectorAll(".me-gen")[1].open = true; b("Tout cocher"); [...z.querySelectorAll(".me-gen")[1].querySelectorAll("button")].find(x => x.textContent === "Tout cocher").click(); o.plein = z.querySelectorAll(".me-gen.plein").length;
        etat.elevage = { lus: [], chap: 0 }; elOnglet = "tuto"; afficherElevage(); await new Promise(f => setTimeout(f, 1700)); aller("accueil"); return o;
      })()`);
      assert.deepEqual(r, { stock: ["1,0,0", "0,1,0"], ne: ["0,0,1", "0,0,1", "0,1,0"], nees: 3, annule: ["1,0,0", ""], cibles: {}, plein: 1 }); await erreurs();
    });
    await t.test("élevage : retour après une absence, jauges et suite recalculées", async () => {
      const r = await p.lire(`(()=>{const o={},reculer=(x,h)=>{["t0","debut","fin"].forEach(k=>x[k]-=h*3600000);return x},x=()=>elMinuteurs()[0];etat.elevage={lus:[],chap:0,minuteurs:[]};
        const l=elLot(),p=Elevage.programmeLot(l,0),plan=p.etapes.map(e=>({j:e.j,s:e.s,a:e.a,h:false}));elLancer(0,plan[0].s,"Lot",plan,0,elDepartLot(l,80000));
        reculer(x(),plan[0].s/3600+10);o.bilan=elBilan(x(),Date.now()).join(" / ");
        elLancer(0,plan[1].s,"Lot",plan,1,elDepartLot({...l,basse:-5000,haute:-5000},80000));reculer(x(),plan[1].s/3600+10);o.derive=elOu(x(),Date.now()).m[0].serenite;o.refait=elPlan(x())!==x().plan;elPasser(x());o.suite=[x().n,x().m.length,x().fin>Date.now()];
        elLancer(1,3600*9,"Seule",[{j:["amour"],s:32400,a:100}],0,elDepart([{serenite:100,endurance:0,maturite:0,amour:0}],0,20000));const y=()=>elMinuteurs().find(m=>m.enclos===1);y().r.amour=10000;reculer(y(),5);const f=y().fin;o.vide=elVides(y(),Date.now());
        elRepris=false;ENV.splice(0);elRappels();o.reprise=ENV.filter(m=>m.startsWith("notif-boutons:")).map(m=>JSON.parse(m.slice(14)).texte).join("|");elRemplir(y());o.decale=Math.round((y().fin-f)/60000);o.plein=y().r.amour;elAjouterXp(y());o.xp=elActives(y());
        o.fiche=/undefined|NaN/.test(elCarteMinuteurs().textContent);elArreter(0);elArreter(1);return o})()`);
      assert.match(r.bilan, /Sérénité − : objectif atteint depuis 1\d h.*en réserve/); assert.match(r.reprise, /encore 4 h 00\. Jauge vide : Amour/);
      assert.deepEqual([r.derive, r.refait, r.suite[0], r.suite[2], r.vide, r.decale, r.plein, r.xp, r.fiche], [5000, true, 2, true, ["amour"], 133, 80000, ["amour", "xp"], false]); await erreurs();
    });
    let donneesVise = null;
    await t.test("monture visée : données envoyées au panneau d'enclos", async () => {
      donneesVise = await p.lire(`(()=>{const e=meEtat();Object.assign(e,{stock:{},nees:[],cibles:{},choix:{},viser:{},famille:"dragodinde"});const c=meListe("dragodinde").find(m=>m.g===2),[a,b]=c.croix[0];enclosAction({a:"vise",e:0,id:c.id});const v0=enclosDonnees().enclos[0].vise;
        meChanger(a,0,1);meChanger(b,1,1);const D=enclosDonnees(),v=D.enclos[0].vise;enclosAction({a:"ne",e:0,id:c.id,sexe:1});const ne=[meStock(a)[2],meStock(b)[2],meStock(c.id)[1],enclosDonnees().enclos[0].vise.obtenue];enclosAction({a:"annuler",e:0});ne.push(meStock(c.id)[1]);
        enclosAction({a:"famille",e:1,f:"muldo"});elLancer(3,3600,"Un",[{j:["amour"],s:3600},{j:["maturite"],s:60}],0);const mi=()=>{const m=enclosDonnees().enclos[3];return m.m?m.m.etape:"libre"};ne.push(mi());for(const q of ["fait","fait","retour"]){enclosAction({a:q,e:3});ne.push(mi())}enclosAction({a:"arreter",e:3});ne.push(mi());enclosAction({a:"nom",e:2,t:" Mes muldos "});ne.push(enclosDonnees().enclos[2].nom);enclosAction({a:"nom",e:2,t:""});ne.push(enclosDonnees().enclos[2].nom);const vide={...e.stock};e.stock={};enclosAction({a:"ne",e:0,id:c.id,sexe:0});ne.push(meStock(c.id)[0]);e.stock=vide;const w=enclosDonnees().enclos;return {D,avant:v0.pret,captures:v0.captures.length,pret:v.pret,ne,fam:[w[0].vise.f,w[1].vise.f]}})()`);
      assert.deepEqual([donneesVise.avant, donneesVise.captures, donneesVise.pret, donneesVise.ne, donneesVise.fam], [false, 2, true, [1, 1, 1, true, 0, "1 / 2", "2 / 2", "libre", "2 / 2", "libre", "Mes muldos", "Apprenti", 1], ["dragodinde", "muldo"]]);
      await erreurs();
    });
    await t.test("succès : Temporis masqué, Compagnons hors des totaux", async () => {
      const r = await p.lire(`(()=>{const garde=ency;const s=(n,c)=>({n,d:"",c,l:1,p:10,o:0,i:"",r:null});ency={...garde,cats:{1:["Temporis",0,1],2:["Niveaux",1,1],3:["Compagnons",0,2],4:["Général",0,3]},succes:{9001:s("T",1),9002:s("T2",2),9003:s("C",3),9004:s("G",4)}};encyIndex=null;
        const x=encyRenvois().succes,noms=()=>succesComptes().tous.map(z=>z.nom).filter(n=>/^[TCG]2?$/.test(n)).join(),o=[x.has(9001),x.has(9002),x.has(9003),noms()];progActive().succes[9003]=true;o.push(noms(),succesComptes().faits.some(z=>z.id===9003),encyGroupesSucces().some(g=>/temporis/i.test(g.nom)));delete progActive().succes[9003];ency=garde;encyIndex=null;oublierPoints();return o})()`);
      assert.deepEqual(r, [false, false, true, "G", "C,G", true, false]); await erreurs();
    });
    await t.test("donjon : Duo essentiel, Compagnon facultatif", async () => {
      const r = await p.lire(`(()=>{const s=(id,nom,critere,description)=>({id,nom,facultatif:ESTBONUS.test(nom),description:"",defi:critere?{nom,critere,description,cibleId:9}:null});
        const d={id:77,nom:"D",niveauMin:1,succes:[s(771,"B"),s(772,"B (Duo)","ST<20","avec 2 personnages maximum"),s(773,"B (Hardi)","TD<2,hc0,e1",""),s(774,"B (Compagnon)","Ma=0","avec 4 personnages minimum")]};
        const e=progEcriture(77),o=[etapesDonjon(d,new Set()).map(x=>x.titre).join()],n=ensembleDonjon(d,d.succes);o.push(n.combats.map(c=>c.succes.length).join(),n.pourquoi.length);
        e.succes=[771,773];let x=progressionDonjon(d);o.push(x.nb+"/"+x.total,x.termine);e.succes=[771,772,773];x=progressionDonjon(d);o.push(x.nb+"/"+x.total,x.termine,libelleEtat(x));delete progActive().donjons[77];return o})()`);
      assert.deepEqual(r, ["B,B (Duo),B (Hardi)", "3", 0, "2/3", false, "3/3", true, "Terminé"]); await erreurs();
    });
    await t.test("Duo et Trio : jamais partagés d'office, on demande avec qui", async () => {
      const r = await p.lire(`(async()=>{const attendre=()=>new Promise(f=>setTimeout(f,30)),qui=(id)=>["a","b","c"].filter(x=>(progressionDe(x).donjons[88]?.succes||[]).includes(id)).join("");propagerProgression();
        const d={id:88,nom:"Z",niveauMin:1,succes:[{id:881,nom:"Z (Duo)",description:""},{id:882,nom:"Z (Trio)",description:""},{id:883,nom:"Z",description:""}]};referentiel.donjons.push(d);const o=[];
        const clic=(z,t)=>[...z.querySelectorAll("button")].find(b=>b.textContent.includes(t)).click(),boite=()=>document.querySelector(".presents.equipe");
        progEcriture(88).succes=[881,883];propagerProgression();await attendre();o.push(qui(881),qui(883).includes("c"),boite().querySelector("h2").textContent);clic(boite(),nomPerso("b"));o.push(qui(881),!!boite());
        const lt=histo().find(e=>e.a.some(n=>n.element===881));histoBasculer(lt.t,"c");o.push(qui(881));histoBasculer(lt.t,"b");histoBasculer(lt.t,"c");o.push(qui(881));
        progEcriture(88).succes.push(882);propagerProgression();await attendre();clic(boite(),nomPerso("b"));clic(boite(),nomPerso("c"));clic(boite(),"Valider");o.push(qui(882));
        for(const x of ["a","b","c"])delete progressionDe(x).donjons[88];noterInstantaneProgression();progEcriture(88).succes=[881];propagerProgression();await attendre();clic(boite(),"Seul");o.push(qui(881),!!boite());
        delete progActive().donjons[88];noterInstantaneProgression();equipeDepuisGuide=true;progEcriture(88).succes=[881];propagerProgression();equipeDepuisGuide=false;await attendre();const g=equipeDonneesGuide();o.push(!!boite(),g.type,g.persos.length);actionGuide("equipe:"+g.t+":"+g.persos[1].i);o.push(qui(881),equipeDonneesGuide());
        for(const x of ["a","b","c"])delete progressionDe(x).donjons[88];referentiel.donjons.pop();etat.historique=[];noterInstantaneProgression();return o})()`);
      assert.deepEqual(r, ["a", true, "Avec qui as-tu fait ce Duo ?", "ab", false, "ab", "ac", "abc", "a", false, false, "Duo", 2, "ac", null]); await erreurs();
    });
    await t.test("valider pour le groupe puis corriger", async () => {
      const r = await p.lire(`(()=>{const a=id=>progressionDe(id).donjons[1]?.succes?.includes(11)||false,etats=()=>["a","b","c"].map(a).join();
        progEcriture(1).succes.push(11);propagerProgression();const auto=etats(),t=histo()[0].t,o=[auto];
        histoBasculer(t,"b");histoBasculer(t,"c");o.push(etats());
        histoAnnuler(t);o.push(etats(),histo()[0].x);histoRetablir(t);o.push(etats());
        choisirReference("b");histoAnnuler(t);o.push(etats(),histoDe("b").length);choisirReference("a");
        etat.historique=histoNormaliser(JSON.parse(JSON.stringify(etat.historique)));o.push(donneesHistorique().map(x=>x.nom+" | "+x.annulee).join(),blocHistorique().querySelectorAll(".histo-perso").length);
        return o})()`);
      assert.deepEqual(r, ["true,false,true", "true,true,false", "false,false,false", true, "true,true,false", "true,false,false", 0, "Duo | false", 2]); await erreurs();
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
    await t.test("Assistant : but, refus retenus, taille, aucune durée", async () => {
      const r = await p.lire(`(async()=>{const o=[],c=()=>guideEtat(),id=guidePerso(),att=()=>new Promise(r=>setTimeout(r,60)),avant=JSON.stringify(etat.conseiller),don=referentiel.donjons,puce=t=>[...document.querySelectorAll("#reco .as-puces button")].find(b=>b.textContent===t);
        referentiel.donjons=[1,2,3].map(i=>({id:900+i,nom:"Donjon "+i,niveau:40,niveauMin:40,niveaux:[40],boss:[],succes:[{id:9000+i,nom:"S"+i,niveau:40,points:10*i,description:""}]}));
        encyLu=true;aller("conseiller");afficherConseiller();await att();
        const nom=()=>(document.querySelector("#reco .as-titre h2")||{}).textContent;
        puce("Points de succès").click();await att();o.push(c().buts[id].but,nom(),!!document.querySelector(".as-pourquoi li"));
        [...document.querySelectorAll("#reco .as-actions button")].find(b=>b.textContent==="Autre chose").click();await att();o.push(nom(),!!document.querySelector(".as-question"));
        puce("Pas ce type de contenu").click();await att();o.push(c().refus[id][0].r,document.querySelectorAll(".as-memoire button").length,!!document.querySelector(".as-question"));
        document.querySelector(".as-memoire button").click();await att();o.push(c().refus[id][0].r,nom());
        const g=donneesGuide(guideChoisir());o.push(!!g.pourquoi,/\\d (min|h)\\b/.test(document.getElementById("conseiller").innerText));
        puce("Solo").click();await att();o.push(noteTaille(),guideChoisir().conseil.choix.equipe.amis);puce("Auto (3)").click();await att();o.push(noteTaille());
        etat.conseiller=JSON.parse(avant);referentiel.donjons=don;afficherConseiller();return o})()`);
      assert.deepEqual(r, ["succes", "Donjon 3", true, "Donjon 2", true, "genre", 1, false, "", "Donjon 2", true, false, 1, 0, 3]); await erreurs();
    });
    await t.test("quêtes : niveau réel, quêtes adaptatives et lots", async () => {
      const r = await p.lire(`(()=>{const q=(id,niveau,conseil,critere)=>({id,nom:"q"+id,niveau,critere:critere||"",etapes:[{niveau:conseil,objectifs:[]}]}),lot=(l,n,f)=>{const x=lotDeQuetes(l,{niveau:n},f||{},false);return x&&[x.quetes.map(y=>y.id).join(),x.niveau,x.adaptatif,x.suite,x.suiteNiveau]};
        const etale=[q(1,50,50),q(2,50,60),q(3,140,160),q(4,200,200)],adapte=[q(5,1,200),q(6,10,200)];
        return [lot(etale,76),lot(etale,200,{}),lot(etale.slice(2),150),lot(adapte,76),lot([q(7,10,10,"Qf=8"),q(8,30,30)],40),lot([q(9,10,10,"Ps=1")],40),lot([q(2037,130,200)],150),
          lot([q(10,10,10,"Qf=99")],40),lot([q(10,10,10,"Qf=99")],40,{99:true}),lot([q(11,10,10,"Qf=98|Qf=99")],40,{99:true}),lot([q(12,10,10,"Qf!99"),q(13,10,10)],40,{99:true}),lot([q(14,10,10,"Pm=2|Qf=99")],40),
          lot([q(15,10,10,"PL>5&(Qf=99|(Qa=99&Qo>8349))")],40),lot([q(15,10,10,"PL>5&(Qf=99|(Qa=99&Qo>8349))")],40,{99:true}),lot([q(16,10,10,"((Pm=1&PG=1)|(Pm=2&PG=9))")],40),lot([q(17,10,10,"(Qf=97&Qf=99)")],40,{99:true})]})()`);
      assert.deepEqual(r, [["1,2", 50, false, 2, 160], ["1,2,3,4", 50, false, 0, 0], null, ["5,6", 76, true, 0, 0], ["8,7", 30, false, 0, 0], null, null, null, ["10", 10, false, 0, 0], ["11", 10, false, 0, 0], ["13", 10, false, 1, 10], ["14", 10, false, 0, 0], null, ["15", 10, false, 0, 0], ["16", 10, false, 0, 0], null]);
    });
    await t.test("pourcentage des catégories de succès", async () => {
      assert.deepEqual(await p.lire('[[0,0],[0,50],[1,264],[10,264],[263,264],[264,264]].map(x=>pourcentSucces(...x))'), ["", "0 %", "< 1 %", "3 %", "99 %", "100 %"]);
    });
    await t.test("avis de recherche : une carte se retrouve malgré un surnom ou un titre", async () => {
      const r = await p.lire(`[["Aermyne Scalptaras","Aermyne 'Braco' Scalptaras"],["Kongoku","le Grand Kongoku"],["Fouduglen","Fouduglen l'Écureuil"],["Roi Camole","le Roi Nidas"],["Kongoku","Kanigroula"],["Hin","Le Chinois"]].map(([c,n])=>carteDuMonstre(c,n))`);
      assert.deepEqual(r, [true, true, true, false, false, false]);
    });
    await t.test("avis de recherche : réunis par succès, filtre des fragments de carte", async () => {
      const r = await p.lire(`(()=>{const avant=referentielQuetes.avis,f={nom:"Fragment 1/1",monstres:[]},q=(id,nom,niveau,frag)=>({id,nom:"On recherche "+nom,niveau,etapes:[],chasses:[{nom,chasse:frag?{carte:"Carte de "+nom,fragments:[f]}:null}]}),n=(id,nom,quetes)=>({id,nom,points:10,niveau:50,img:"",enfants:[],quetes,monstres:[]});
        referentielQuetes.avis=[n(1,"Premier",[q(91001,"Alpha",20,true),q(91002,"Beta",60,false)]),n(2,"Second",[q(91003,"Gamma",40,true)])];
        const l=()=>[...document.querySelectorAll("#liste-avis li")].map(x=>x.classList.contains("avis-groupe")?"# "+x.querySelector("strong").textContent+" "+x.querySelector("small").textContent:x.querySelector(".nom-region").textContent.split(" ")[0]),b=document.getElementById("avis-fragments"),c=document.getElementById("recherche-avis"),cherche=v=>{c.value=v;c.dispatchEvent(new Event("input"))};
        afficherAvis();const tous=l();b.click();const frag=l(),compte=document.getElementById("compte-avis").textContent;quetesFaites()[91001]=true;document.querySelector('#filtre-avis [data-filtre="afaire"]').click();const afaire=l();
        document.querySelector('#filtre-avis [data-filtre="tous"]').click();b.click();document.querySelector(".avis-succes").click();const replie=l();cherche("premier");const trouve=l();cherche("");document.querySelector(".avis-succes").click();
        delete quetesFaites()[91001];referentielQuetes.avis=avant;avisSelectionne=null;afficherAvis();return {tous,frag,compte,afaire,replie,trouve}})()`);
      assert.deepEqual(r, { tous: ["# Premier 0 / 2", "Alpha", "Beta", "# Second 0 / 1", "Gamma"], frag: ["# Premier 0 / 2", "Alpha", "# Second 0 / 1", "Gamma"], compte: "2 / 3 monstres", afaire: ["# Second 0 / 1", "Gamma"], replie: ["# Premier 1 / 2", "# Second 0 / 1", "Gamma"], trouve: ["# Premier 1 / 2", "Alpha", "Beta"] });
      await erreurs();
    });
    await t.test("classes : sorts en cases, bulle au survol, gardée au clic, lignées", async () => {
      const r = await p.lire(`(async()=>{const w=ms=>new Promise(f=>setTimeout(f,ms)),avant=[classesDonnees,CL.classe,classesLu],e=v=>[99,v,v+4,0,0,0,0,"A","I","P",1,1,v,v+4],g=(l,v)=>({l,pa:3,po:[1,5],m:0,li:0,di:0,v:1,t:2,c:0,r:0,i:0,k:0,s:1,e:[e(v)]}),s=(n,...x)=>({n,d:"Texte de "+n,i:"",b:21,o:0,g:x}),o=[];
        classesDonnees={version:Classes.VERSION,classes:{21:{n:"Bellaphone",d:"",j:"",c:2,r:[]}},paires:[[21,[1,2]]],sorts:{1:s("Un",g(1,10),g(100,20)),2:s("Deux",g(1,30))},sous:{},noms:{},etats:{},monstres:{},roles:{},effets:{99:"#1{{~1~2 à }}#2 dommages Feu"}};
        classesLu=true;CL.classe=21;CL.niveau=200;aller("classes");afficherClasses();const c=document.querySelector('#classes [data-sort="1"]'),b=document.getElementById("cl-bulle");
        o.push(document.querySelectorAll("#classes .cl-sort").length,document.querySelectorAll("#classes .cl-lignees button").length,b.hidden);
        c.dispatchEvent(new MouseEvent("mouseenter"));await w(200);o.push(b.hidden,b.querySelector(".cl-effets li span").textContent,b.querySelectorAll(".cl-rangs div").length,b.querySelector(".cl-rangs .actif b").textContent);
        c.dispatchEvent(new MouseEvent("mouseleave"));o.push(b.hidden);c.click();c.dispatchEvent(new MouseEvent("mouseleave"));o.push(b.hidden);document.dispatchEvent(new KeyboardEvent("keydown",{key:"Escape"}));o.push(b.hidden);
        [classesDonnees,CL.classe,classesLu]=avant;aller("accueil");return o})()`);
      assert.deepEqual(r, [2, 6, true, false, "20 à 24 dommages Feu", 2, "Niv. 100", true, false, true]); await erreurs();
    });
    await t.test("conseils de donjon : fiche complète, rien sans conseils", async () => {
      assert.deepEqual(await p.lire('(()=>{const b=blocConseils({id:28},true);return [b.open,b.querySelectorAll("section").length>=3,b.textContent.includes("rien n\'a été essayé en jeu"),blocConseils({id:999999},true)]})()'), [true, true, true, null]); await erreurs();
    });
    await t.test("recherche et enclos : réponses de la fenêtre principale", async () => {
      const r = await p.lire(`(()=>{ENV.splice(0);const o=[],dernier=c=>JSON.parse(ENV.filter(m=>m.startsWith(c)).at(-1).slice(c.length));
        recevoir({type:"recherche",a:"texte",v:""});o.push(dernier("recherche-sync:").groupes[0].l.length);
        recevoir({type:"recherche",a:"texte",v:"chasse"});recevoir({type:"recherche",a:"touche",v:"entree"});o.push(ENV.slice(-2).join());
        recevoir({type:"recherche",a:"texte",v:"donjon d'essai"});recevoir({type:"recherche",a:"touche",v:"entree"});o.push(dernier("recherche-sync:").fiche?.nom);recevoir({type:"recherche",a:"action",v:"action:fermer"});
        recevoir({type:"enclos-reglage",actif:true,touche:"D"});o.push(dernier("enclos-sync:").enclos.length);
        recevoir({type:"enclos-action",a:{a:"lancer",e:3,s:3600,t:"Essai"}});o.push(dernier("enclos-sync:").enclos[3].m.titre);
        recevoir({type:"enclos-action",a:{a:"lancer",e:3,s:60,t:"Autre"}});o.push(dernier("enclos-sync:").enclos[3].m.titre);
        recevoir({type:"enclos-action",a:{a:"arreter",e:3}});o.push(dernier("enclos-sync:").enclos[3].m);
        recevoir({type:"enclos-action",a:{a:"lot",e:2}});o.push(!!dernier("enclos-sync:").enclos[2].m.suite);recevoir({type:"enclos-action",a:{a:"arreter",e:2}});recevoir({type:"enclos-reglage",actif:false,touche:"D"});return o})()`);
      assert.deepEqual(r, [11, "recherche-fermer,recherche-lancer:barre-outil:chasse", "Donjon d'essai", 6, "Essai", "Essai", null, true]); await erreurs();
    });
    await t.test("la fenêtre Solution propose l'outil de la quête", async () => {
      const r = await p.lire(`(()=>{const q={id:1471,nom:"Ultime réminiscence",etapes:[]};ouvrirSolution(q,null,[q]);const c=JSON.parse(ENV.filter(m=>m.startsWith("solution-ouvrir:")).at(-1).slice(16));recevoir({type:"outil-action",a:{outil:"quete",id:1471}});return [c.quetes[0].outil,ENV.at(-1).split(":")[0],!!OUTILS_QUETES[657],ENV.includes("images-paquets:spells")]})()`);
      assert.deepEqual(r, ["Aide au combat", "emeraude-ouvrir", false, true]);
    });
    await t.test("l'enregistrement garde tous les réglages", async () => {
      const r = await p.lire(`(()=>{etat.presents=["a","b"];sauverMaintenant();const s=JSON.parse(ENV.filter(m=>m.startsWith("sauver:")).at(-1).slice(7));return [s.presents,s.groupe.length,Object.keys(s.progression).length]})()`);
      assert.deepEqual(r, [["a", "b"], 3, 3]);
    });
    for (const f of ["chasse.html", "solution.html", "outil.html?outil=dopeuls", "outil.html?outil=moisson", "ame.html", "emeraude.html", "barnabe.html", "trous.html", "guide.html", "hud.html", "barre.html", "enclos.html", "suivi.html", "hdv.html", "pastille.html", "jour.html", "indice.html?theme=ivoire", "confirm.html?theme=ivoire&c=a|b", "notif.html?t=Essai&m=Texte", "notif.html?t=Essai&m=Texte&c=vu&b=" + encodeURIComponent('[["a","Suite"],["b","Plus tard"]]')])
      await t.test("fenêtre " + f, async () => { await p.aller(f); await erreurs(); });
    await t.test("solution : résumé, lieux déduits, objectifs à cocher et trajet", async () => {
      await p.aller("index.html"); await p.lire(DEPART);
      const q = { id: 77, nom: "Essai", depart: null, besoin: [], etapes: [{ nom: "A", objectifs: [{ texte: "Aller voir **Bob**", x: 1, y: 2, carteId: 0 }, { texte: "Vaincre x2 **Bouftou** en un seul combat", x: 1, y: 2, carteId: 0 }] },
        { nom: "B", objectifs: [{ texte: "Lire la pancarte", x: null, y: null, carteId: 0, deduit: { par: "pnj", l: [{ x: 5, y: 6, carte: "Port", carteId: 9 }] } }, { texte: "Chercher", x: null, y: null, carteId: 0 }] }] };
      const s = await p.lire(`solutionDetaillee(${JSON.stringify(q)})`);
      assert.deepEqual([s.resume.combats, s.resume.arrets.map(a => [a.n, a.x, a.y, a.deduit]), s.etapes.flatMap(e => e.objectifs.map(o => o.arret || 0)), s.pas], [[{ nom: "Bouftou", qte: 2 }], [[1, 1, 2, false], [2, 5, 6, true]], [1, 1, 2, 0], 0]);
      const doute = JSON.parse(JSON.stringify(q)); doute.etapes[1].objectifs[0].deduit.par = "bouge";
      assert.equal((await p.lire(`solutionDetaillee(${JSON.stringify(doute)})`)).resume.arrets.length, 1, "un PNJ qui se déplace n'entre pas dans le trajet");
      const sac = JSON.parse(JSON.stringify(q)); sac.etapes[0].objectifs[0].ramasser = { id: 5, nom: "Peigne", grotte: true, x: 1, y: 2, carte: "Plage", carteId: 3 };
      const r = await p.lire(`solutionDetaillee(${JSON.stringify(sac)})`);
      assert.deepEqual([r.preparer.map(x => [x.nom, x.ramasser.x]), r.resume.arrets.map(a => [a.n, a.objet || "", a.x]), r.etapes[0].objectifs[0].arret], [[["Peigne", 1]], [[1, "Peigne", 1], [2, "", 1], [3, "", 5]], 2], "objet à ramasser : premier arrêt, distinct du personnage au même endroit");
      assert.deepEqual(await p.lire(`(()=>{sqPoserPas(77,2);const a=sqPas(77);sqPoserPas(77,0);return[a,sqPas(77),"s77" in guidePas()]})()`), [2, 0, false]);
      await p.aller("solution.html");
      assert.deepEqual(await p.lire(`(()=>{recevoir({quetes:[${JSON.stringify({ id: 77, nom: "Essai", ...s })}],index:0,faits:{}});recevoir({type:"quete-dialogues",id:77,etapes:{},objectifs:{"1.0":"Regarde bien"},livres:{"1.0":{titre:"Carnet",texte:"Au port"}}});
        const c=()=>[...document.querySelectorAll(".sol-obj")].map(x=>x.classList.contains("fait")?1:0).join(""),clic=n=>document.querySelectorAll(".sol-obj input")[n].click(),o=[document.querySelector(".sol-deduit").textContent.includes("autres quêtes"),document.querySelector(".sol-precis").textContent,document.querySelector(".sol-livre summary").textContent,c()];
        ENV.splice(0);clic(1);o.push(c(),ENV.at(-1));clic(3);o.push(c(),ENV.at(-1));clic(3);o.push(c(),ENV.slice(-2).join());document.querySelector(".sol-trajet").click();o.push(ENV.at(-1));return o})()`),
        [true, "💬 « Regarde bien »", "📖 Carnet", "0000", "1100", 'outil-action:{"outil":"pas","id":77,"n":2}', "1111", "solution-valider:77:1", "1110", 'solution-valider:77:0,outil-action:{"outil":"pas","id":77,"n":3}', 'outil-action:{"outil":"trajet","id":77,"n":0}']);
    });
    await t.test("solution dans la recherche : objectifs cochés, dernier qui valide, réouverture", async () => {
      await p.aller("barre.html");
      const q = { id: 5, etapes: [{ nom: "E", objectifs: [{ texte: "Un", x: 1, y: 2 }, { texte: "Deux", x: 1, y: 2 }] }], preparer: [], pas: 0, guide: "" };
      assert.deepEqual(await p.lire(`(()=>{const poser=s=>recevoir({type:"recherche",theme:"ivoire",fiche:{nom:"Essai",sous:"",img:[],actions:[],blocs:[],solution:s}}),clic=n=>document.querySelectorAll(".sol-obj input")[n].click(),o=[],q=${JSON.stringify(q)};
        poser(q);clic(0);o.push(ENV.at(-1),document.querySelectorAll(".sol-obj.fait").length);clic(1);o.push(ENV.at(-1));poser({...q,fait:true});o.push(document.querySelectorAll(".sol-obj.fait").length);clic(1);o.push(ENV.at(-1));return o})()`),
        ["recherche-action:action:pas-1", 1, "recherche-action:action:quete", 2, "recherche-action:action:reprendre-1"]);
    });
    await t.test("solution détaillée : objets, chemin, dialogue", async () => {
      await p.aller("index.html"); await p.lire('demarrer({etat:{presentationFaite:true}})').catch(() => 0);
      const q = { id: 1, nom: "Essai", depart: null, besoin: [{ id: 5, nom: "Clef", qte: 2 }], etapes: [{ nom: "E", objectifs: [{ texte: "Ramener à **Bob** : x3 **Os**", x: 1, y: 2, carteId: 0 }, { texte: "Montrer à **Bob** : 2 **Os**", x: 1, y: 2, carteId: 0 }] }] };
      assert.deepEqual(await p.lire(`solutionDetaillee(${JSON.stringify(q)}).preparer.map(x=>[x.nom,x.qte])`), [["Os", 3], ["Clef", 2]]);
      const petite = { id: 1, etapes: [{ nom: "E", objectifs: [{ texte: "Aller voir **Bob**", x: 1, y: 2, carteId: 9, carte: "Cave", chemin: [{ m: 8, x: 1, y: 2, c: 0, g: "p" }] }] }], preparer: [{ id: 7, nom: "Os", qte: 3, img: "", recette: [{ nom: "Bois", qte: 6 }], zones: [] }], guide: "" };
      await p.aller("barre.html");
      assert.deepEqual(await p.lire(`(()=>{ENV.splice(0);recevoir({type:"recherche",theme:"ivoire",fiche:{nom:"Essai",sous:"",img:[],actions:[],blocs:[],solution:${JSON.stringify(petite)}}});const o=[ENV.includes("quete-dialogues:1"),document.querySelector(".re-solution details summary").textContent,document.querySelector(".sol-pas").textContent.includes("en haut à gauche"),document.querySelector(".sol-lieu").textContent.trim()];recevoir({type:"quete-dialogues",id:1,etapes:{0:{pnj:"Bob",texte:"Salut",suite:[]}}});o.push(document.querySelector(".sol-dit").textContent);document.querySelector(".sol-atelier").click();o.push(ENV.at(-1));return o})()`), [true, "🧭 Comment y aller : un passage depuis [1, 2]", true, "Cave", "💬 Bob : « Salut »", "recherche-action:action:atelier-7"]);
      await p.aller("solution.html");
      const s = { ...q, preparer: [{ id: 7, nom: "Os", qte: 3, img: "", recette: [{ nom: "Bois", qte: 6 }], zones: [] }], etapes: [{ nom: "E", objectifs: [{ texte: "Aller voir **Bob**", x: 1, y: 2, carteId: 9, chemin: [{ m: 8, x: 1, y: 2, c: 198, g: "p", si: ["Avant"] }] }, { texte: "Chercher", x: null, y: null, carteId: 0 }] }] };
      assert.deepEqual(await p.lire(`(()=>{ENV.splice(0);recevoir({quetes:[${JSON.stringify(s)}],index:0,faits:{}});const o=[ENV.includes("quete-dialogues:1")];recevoir({type:"quete-dialogues",id:1,etapes:{0:{pnj:"Bob",texte:"Salut",suite:[{p:true,t:"Salut"},{p:false,t:"Partir"}]}}});document.querySelector(".sol-atelier").click();o.push(ENV.at(-1),document.querySelectorAll(".sol-rond").length,document.querySelector(".sol-dit").textContent,document.querySelector(".sol-reponse").textContent,document.querySelector(".sol-si").textContent.includes("Avant"),document.querySelectorAll(".sol-vu").length);return o})()`),
        [true, 'outil-action:{"outil":"solution","id":7}', 1, "💬 Bob : « Salut »", "→ Partir", true, 1]);
      await erreurs();
    });
    await t.test("petite fenêtre : avec qui as-tu fait ce Trio ?", async () => {
      await p.aller("guide.html");
      const r = await p.lire(`(()=>{const d={type:"guide",objectif:"D",genre:"Donjon",titre:"T",texte:"",cases:[],passage:[],index:0,nombre:1,fait:0,total:1},q={t:42,max:2,type:"Trio",source:"A",noms:"Z (Trio)",persos:[{i:1,nom:"B",img:[]},{i:2,nom:"C",img:[]},{i:3,nom:"D",img:[]}]};
        recevoir({...d,equipe:q});ENV.splice(0);const z=document.getElementById("gd-equipe"),b=t=>[...z.querySelectorAll("button")].find(x=>x.textContent===t),o=[z.hidden,getComputedStyle(document.getElementById("gd-corps")).display,b("Valider").disabled];
        b("B").click();b("D").click();o.push(b("C").disabled);b("Valider").click();o.push(ENV.join());recevoir({...d,equipe:null});o.push(z.hidden,getComputedStyle(document.getElementById("gd-corps")).display!=="none");
        recevoir({...d,equipe:{...q,t:43}});b("Seul").click();o.push(ENV.at(-1));return o})()`);
      assert.deepEqual(r, [false, "none", true, true, "guide-action:equipe:42:1,3", true, true, "guide-action:equipe:43:"]); await erreurs();
    });
    await t.test("succès manquants : icône, nom, description au survol", async () => {
      await p.aller("barre.html");
      assert.deepEqual(await p.lire(`(()=>{recevoir({type:"recherche",theme:"ivoire",fiche:{nom:"Donjon",sous:"",img:[],actions:[],blocs:[{t:"Succès manquants (1 sur 2)",s:[{nom:"Zombie",detail:"Un seul PM par tour",img:[]}]}]}});const t=document.querySelector(".pf-succes"),o=[t.querySelector("strong").textContent,!!t.querySelector(".pf-icone")];t.dispatchEvent(new MouseEvent("mouseenter"));const b=document.getElementById("pf-bulle");o.push(b.hidden,b.querySelector("span").textContent);t.dispatchEvent(new MouseEvent("mouseleave"));o.push(b.hidden);return o})()`), ["Zombie", true, false, "Un seul PM par tour", true]);
      await erreurs();
    });
    await t.test("petite fenêtre de l'Assistant : succès réunis par combat", async () => {
      await p.aller("guide.html");
      assert.deepEqual(await p.lire(`(()=>{const c=[{id:1,nom:"Duo",img:[]},{id:2,nom:"Hardi",img:[]},{id:3,nom:"Fini",img:[],fait:true}];recevoir({type:"guide",objectif:"D",genre:"Donjon",titre:"T",texte:"",nommes:true,cases:c,combats:[{t:"Combat 1",ids:[1],detail:"Conseil"},{t:"Combat 2",ids:[2],detail:""}],passage:[],index:0,nombre:2});const z=document.getElementById("gd-cases"),o=[...z.children].map(x=>x.textContent);z.querySelector(".gd-combat").dispatchEvent(new MouseEvent("mouseenter"));o.push(document.getElementById("pf-bulle").querySelector("span").textContent);return o})()`), ["⚔️ Combat 1 conseils", "🏆Duo", "⚔️ Combat 2", "🏆Hardi", "Conseil"]);
      await erreurs();
    });
    await t.test("aucune bande vide à droite des petites fenêtres", async () => {
      for (const f of ["barre.html", "enclos.html", "suivi.html", "hdv.html", "guide.html", "chasse.html", "outil.html?outil=dopeuls", "jour.html", "pastille.html"]) {
        await p.aller(f); assert.equal(await p.lire('getComputedStyle(document.documentElement).scrollbarGutter'), "auto", f);
      }
      await erreurs();
    });
    await t.test("recherche sur le jeu : barre, liste et fiche", async () => {
      await p.aller("barre.html");
      assert.deepEqual(await p.lire(`(async()=>{ENV.splice(0);const c=document.getElementById("bo-champ"),k=t=>c.dispatchEvent(new KeyboardEvent("keydown",{key:t,bubbles:true}));recevoir({type:"recherche-vue",visible:true});c.value="tofu";c.dispatchEvent(new Event("input"));await new Promise(r=>setTimeout(r,200));k("ArrowDown");k("Escape");recevoir({type:"recherche-vue",visible:false});k("Escape");return [...ENV.filter(m=>m!=="recherche-quitte"),c.value]})()`), ["recherche-texte:tofu", "recherche-touche:bas", "recherche-touche:echap", "recherche-jeu", ""]);
      await p.aller("barre.html");
      const l = { k: "bestiaire:1", nom: "Tofu", info: "niv. 1", img: [], ico: "x", n: 0 };
      assert.deepEqual(await p.lire(`(()=>{ENV.splice(0);recevoir({type:"recherche",theme:"ivoire",groupes:[{t:"Monstres",plus:2,l:[${JSON.stringify(l)}]}],i:0});const o=[document.querySelector("h2").textContent,!!document.querySelector(".re-choix.actif")];document.querySelector(".re-choix").click();o.push(ENV.at(-1));
        recevoir({type:"recherche",theme:"ivoire",fiche:{nom:"Tofu",sous:"",img:[],coord:[1,-2],blocs:[{t:"Butin",x:["Plume"],p:[{n:"Vie",v:10}],l:[${JSON.stringify(l)}]}],actions:[{k:"action:voir",t:"Voir"}]}});o.push(document.querySelector("h1").textContent,document.querySelector(".re-coord").textContent.includes("1"));document.querySelector(".re-pied button").click();o.push(ENV.at(-1));return o})()`),
        ["Monstres (+2)", true, "recherche-action:bestiaire:1", "Tofu", true, "recherche-action:action:voir"]);
      // champ et résultats dans la même fenêtre : le champ garde sa hauteur, tout se vide à la fermeture
      assert.deepEqual(await p.lire(`(()=>{const c=document.querySelector(".bo"),z=document.getElementById("re"),h=Number(ENV.filter(m=>m.startsWith("recherche-hauteur:")).at(-1).slice(18)),o=[c.offsetHeight,z.hidden,h>80,z.getBoundingClientRect().top>=46];recevoir({type:"recherche-sens",haut:true});o.push(c.getBoundingClientRect().top>z.getBoundingClientRect().top);recevoir({type:"recherche-sens",haut:false});recevoir({type:"recherche-vue",visible:false});o.push(z.hidden,z.children.length);return o})()`), [46, false, true, true, true, true, 0]); await erreurs();
    });
    await t.test("prix en HDV : un bouton par lot, prix moins 1", async () => {
      await p.aller("hdv.html");
      assert.deepEqual(await p.lire(`(()=>{ENV.splice(0);recevoir({type:"hdv",theme:"ivoire",lignes:[{lot:1,prix:499,sur:true,y:30,h:30},{lot:1000,prix:79990,sur:false,y:70,h:30}]});const b=[...document.querySelectorAll(".hv-prix")];b.forEach(x=>x.click());return [ENV,b.map(x=>x.classList.contains("doute")),b.map(x=>x.classList.contains("copie"))]})()`), [["hdv-copier:498", "hdv-copier:79989"], [false, true], [false, true]]); await erreurs();
    });
    await t.test("minuteurs d'enclos sur le jeu : boutons", async () => {
      await p.aller("enclos.html");
      assert.deepEqual(await p.lire(`(()=>{localStorage.removeItem("compagnon-enclos");ENV.splice(0);const t=Date.now(),v=["A","B","C"].map(nom=>({nom,m:null}));v[1].m={debut:t-1000,fin:t-10,titre:"Endurance",etape:"1 / 2",suite:"Maturité (1 h)",consigne:"",sonne:true};
        recevoir({type:"enclos",theme:"ivoire",touche:"D",enclos:v,lot:{ok:true,info:"-100 à 100",duree:"3 h",etapes:2,premiere:"Endurance"},jauges:[[10000,3600]]});const b=t=>[...document.querySelectorAll(".en button")].find(x=>x.textContent.startsWith(t)).click();
        b("+");b("Lancer l'alarme");b("Programme du lot");b("B");b("✓ Fait");b("🔕");return ENV.filter(m=>m.startsWith("enclos-action:")).map(m=>{const a=JSON.parse(m.slice(14));return a.a+a.e+(a.s||"")})})()`), ["lancer05400", "lot0", "fait1", "taire1"]); await erreurs();
    });
    await t.test("suivi sur le jeu : compteur, quête, version réduite", async () => {
      await p.aller("suivi.html");
      assert.deepEqual(await p.lire(`(()=>{localStorage.removeItem("compagnon-suivi-mini");ENV.splice(0);const b=t=>[...document.querySelectorAll("button")].find(x=>x.textContent===t).click(),base={sous:"",coord:null},choix=[{k:"obj:1",nom:"Tofus",groupe:"G",actif:true},{k:"obj:2",nom:"Autre",groupe:"G",actif:false}],env=(...blocs)=>recevoir({type:"suivi",theme:"ivoire",max:12,choix,blocs}),tofus={...base,k:"obj:1",titre:"Tofus",lignes:[{s:"compte",nom:"",v:3,max:50,fait:false,reste:""}],faits:3,total:50,fini:false};localStorage.removeItem("compagnon-suivi-plis");
        env(tofus);b("+8");b("−1");document.getElementById("sv-choisir").click();document.querySelectorAll(".sv-choix input")[1].click();b("Terminé");
        document.getElementById("sv-mini").click();const court=document.querySelector(".sv-l-mini strong").textContent;document.getElementById("sv-mini").click();
        env(tofus,{...base,k:"quete:5",titre:"Q",faits:1,total:2,fini:false,quete:{texte:"Aller voir **Bob**",lieu:{nom:"Port",x:1,y:2,doute:true},suite:""}});const n=document.querySelectorAll(".sv-bloc").length;document.querySelector(".sv-b-titre").click();const plie=!document.querySelector(".sv-bloc .sv-ligne");document.querySelector(".sv-b-retirer").click();const gras=document.querySelector(".sv-etape").textContent;b("✓ Fait, quête finie");b("Solution");
        return [ENV.filter(m=>m.startsWith("suivi-action:")).map(m=>{const a=JSON.parse(m.slice(13));return a.a+(a.n||"")+"@"+a.k}).join(),court,gras,n,plie]})()`), ["plus8@obj:1,plus-1@obj:1,choisir@obj:2,choisir@obj:1,fait@quete:5,solution@quete:5", "3 / 50", "Aller voir Bob", 2, true]);
      await erreurs();
    });
    await t.test("monture visée dans le panneau d'enclos : croisement, naissance, famille", async () => {
      await p.aller("enclos.html");
      assert.deepEqual(await p.lire(`(()=>{ENV.splice(0);recevoir(${JSON.stringify(donneesVise.D)});[...document.querySelectorAll(".en-choix button")][0].click();const z=document.getElementById("en-vise");const b=t=>[...z.querySelectorAll("button")].find(x=>x.textContent===t).click();b("✓ Fait");b("♀ née");document.getElementById("en-renommer").click();document.getElementById("en-nom-champ").value="Duo";document.querySelector("#en-nom button").click();const s=z.querySelector("select");s.selectedIndex=5;s.dispatchEvent(new Event("change"));return [/à accoupler/.test(z.textContent),/undefined|NaN/.test(z.textContent),ENV.filter(m=>m.startsWith("enclos-action:")).map(m=>JSON.parse(m.slice(14)).a)]})()`), [true, false, ["ne", "nom", "vise"]]);
      await erreurs();
    });
    await t.test("Dark Vlad sur le jeu : case, sort, relance, touches", async () => {
      await p.aller("emeraude.html");
      const r = await p.lire(`(async()=>{const {EmeraudeMoteur}=await import("/js/emeraude-moteur.js");localStorage.removeItem("compagnon-emeraude");const S=()=>JSON.parse(localStorage.getItem("compagnon-emeraude")).S,hud=()=>JSON.parse(ENV.filter(m=>m.startsWith("hud-etat:")).at(-1).slice(9)),touche=s=>recevoir({type:"combat-touche",sens:s}),agir=a=>recevoir({type:"hud-action",a}),M=EmeraudeMoteur;
        const b=t=>[...document.querySelectorAll("button")].find(x=>x.textContent===t).click();b("Nouveau combat");b("Afficher sur le jeu");
        const m0=hud().mode;agir("sort:fd");const tot=S().sort;touche("suivant");const m1=hud().mode;     // placement : rien n'est saisi
        const cases=hud().formes.filter(f=>f[1].case!==undefined).map(f=>f[1].case),v0=S().e.vlad;
        recevoir({type:"hud-clic",c:0});const loin=S().vers;recevoir({type:"hud-clic",c:cases[0]});const va=S().vers;
        agir("sort:fd");agir("plus:fd");agir("plus:fd");agir("sort:xx");const relu=S().relu.fd,sort=S().sort;
        touche("suivant");const e=S().e,phase=S().phase,malus=e.malus,bouge=e.vlad===va&&va!==v0,fd=e.compteurs.fd;
        touche("precedent");const retour=S().phase;touche("precedent");const vide=S().sort===""&&S().vers===null;
        agir("sort:pm");touche("suivant");let n=0;while(S().phase==="moi"&&n++<5)touche("suivant");
        return {m0,tot,m1,valides:cases.every(c=>c>=0&&c<560),loin,relu,sort,phase,malus,bouge,fd,retour,vide,fini:S().phase}})()`);
      assert.deepEqual(r, { m0: "jeu", tot: "", m1: "saisie", valides: true, loin: null, relu: 2, sort: "fd", phase: "moi", malus: 1, bouge: true, fd: 2, retour: "vlad", vide: true, fini: "vlad" });
      await erreurs();
    });
    await t.test("Dark Vlad sur le jeu : sort lu dans le chat avec la touche de suite", async () => {
      await p.aller("emeraude.html");
      const r = await p.lire(`(()=>{localStorage.removeItem("compagnon-emeraude");let vus=[[0,{case:0}]];const S=()=>JSON.parse(localStorage.getItem("compagnon-emeraude")).S,hud=()=>JSON.parse(ENV.filter(m=>m.startsWith("hud-etat:")).at(-1).slice(9)).bandeau,b=t=>[...document.querySelectorAll("button")].find(x=>x.textContent===t).click(),
        pas=()=>{const l=JSON.parse(ENV.filter(m=>m.startsWith("hud-etat:")).at(-1).slice(9)).formes.filter(f=>f[1].case!==undefined);return vus=l.length?l:vus},mots=l=>l.flatMap((t,n)=>{let x=30;return t.split(" ").map(t=>{const m={t,x,y:600+n*16,w:t.length*7,h:12};x+=m.w+5;return m;});}),f8=(l,joue=258)=>recevoir({type:"combat-touche",sens:"suivant",chat:l&&mots(l),reperes:{adverse:[[pas()[0][1].case,1]],allie:[],tour:[[joue,1]]}}),retour=()=>recevoir({type:"combat-touche",sens:"precedent"}),moi=()=>{let n=0;while(S().phase==="moi"&&n++<6)recevoir({type:"combat-touche",sens:"suivant"});};
        const A=["[16:13] Le combat commence."],B=A.concat("[16:13] Dark Vlad lance Cyclairvoyance.","[16:13] Dark Vlad lance Diagonale."),C=B.concat("[16:14] Toi lance Ardeur.","[16:14] Dark Vlad lance Courte Portée.","[16:14] Dark Vlad lance Flammes Diagonales.","[16:14] Toi : -1800 PV."),o={};
        b("Nouveau combat");b("Afficher sur le jeu");o.demande=hud().chat&&/Passer les entités au premier plan/.test(hud().alerte);const dep=S().e.vlad,dep0=S().e.moi;f8(A);f8(B);o.bouge=S().e.vlad!==dep;o.un=[S().phase,S().e.pvMoi,S().e.compteurs.fd,S().e.compteurs.ek,/prochain tour : Flammes Diagonales/.test(hud().note),!!hud().chat];
        retour();f8(B);o.refait=[S().phase,S().e.pvMoi];moi();f8(C,pas()[0][1].case);o.tour=[S().phase,/pas fini/.test(hud().alerte)];f8(C,228);const la=S().e.moi;o.place=la%1===0&&la!==dep0;o.deux=[S().phase,S().e.pvMoi,S().e.malus,S().e.compteurs.fd,S().e.compteurs.ek,/Il a lancé : Flammes/.test(hud().note)];
        moi();f8(C);o.rien=[S().phase,/pas encore joué/.test(hud().alerte),hud().chat];f8(C);o.valide=[S().phase,S().e.pvMoi,S().e.compteurs.fd];
        moi();f8(null);o.echec=[S().phase,/à l'aveugle/.test(hud().alerte)];retour();o.annule=[S().phase,S().sort];recevoir({type:"hud-action",a:"sort:ek"});f8(C);o.main=[S().phase,S().e.malus,S().suivi,S().chat.length];
        b("Nouveau combat");const coeur=n=>({t:String(n),x:640,y:20,w:60,h:14}),muet=(n,bouge)=>{const l=pas();recevoir({type:"combat-touche",sens:"suivant",chat:mots(["[17:01] Inventaire plein."]).concat(coeur(n)),reperes:{adverse:[[bouge?l[0][1].case:ici,1]],allie:[],tour:[[258,1]]}});if(bouge)ici=l[0][1].case;};let ici=402;
        recevoir({type:"combat-touche",sens:"suivant",chat:mots(["[17:01] Inventaire plein."]).concat(coeur(10000)),reperes:{adverse:[[402,1]],allie:[[258,1]],tour:[[402,1]]}});muet(10000,1);o.onglet=[S().phase,hud().titre];muet(10000,0);o.canal=[S().phase,hud().titre];muet(10000,0);o.muet1=[S().phase,S().tour,S().e.pvMoi,/canal « Combat »/.test(hud().alerte)];
        moi();muet(9700,1);o.muet2=[S().phase,S().tour,S().e.pvMoi,S().e.malus];moi();muet(9700,0);o.muet3=[S().phase,/pas bougé/.test(hud().alerte)];muet(9700,0);o.muet4=[S().phase,S().tour];moi();const cote=pas()[0][1].case,loin=560-1,ancienne=S().e.vlad;recevoir({type:"combat-touche",sens:"suivant",chat:mots(["[17:01] Inventaire plein."]).concat(coeur(9400)),reperes:{adverse:[[loin,1],[cote,.5]],allie:[],tour:[[258,1]]}});o.cote=[S().phase,S().e.vlad!==ancienne];return o})()`);
      assert.deepEqual(r, { demande: true, bouge: true, un: ["moi", 10000, 0, 20, true, false], refait: ["moi", 10000], deux: ["moi", 8200, 1, 20, 0, true], rien: ["vlad", true, true], valide: ["vlad", 9400, 20], tour: ["vlad", true], place: true, echec: ["moi", true], annule: ["vlad", ""], main: ["moi", 2, false, 7], onglet: ["vlad", "Change l'onglet du chat"], canal: ["vlad", "Le chat ne montre pas le combat"], muet1: ["moi", 2, 10000, true], muet2: ["moi", 3, 9700, 0], muet3: ["vlad", true], muet4: ["moi", 4], cote: ["moi", true] });
      await erreurs();
    });
    await t.test("Barnabé : un échange de places désélectionne le pion", async () => {
      await p.aller("barnabe.html");
      const r = await p.lire(`(async()=>{const {BarnabeMoteur}=await import("/js/barnabe-moteur.js");const M=BarnabeMoteur,S=()=>JSON.parse(localStorage.getItem("compagnon-barnabe")).S,b=t=>[...document.querySelectorAll("button")].find(x=>x.textContent===t).click(),
          pion=k=>{const l=M.TYPES[k].lettre;const e=[...document.querySelectorAll(".ba-pion")].find(g=>g.textContent.trim()===l).querySelector("ellipse"),x=+e.getAttribute("cx"),y=+e.getAttribute("cy");[...document.querySelectorAll(".ba-case")].find(p=>{const [a,b]=p.getAttribute("points").split(" ")[0].split(",").map(Number);return Math.abs(a-x)<1&&Math.abs(b+14.55-y)<1;}).dispatchEvent(new MouseEvent("click",{bubbles:true}));},choisis=()=>document.querySelectorAll(".ba-choisi").length;
        b("Recommencer");const a=S().e.u.seith.c,v=S().e.u.vindeux.c;pion("seith");const un=choisis();pion("vindeux");const apres=choisis(),u=S().e.u,ech=u.seith.c===v&&u.vindeux.c===a;
        pion("trantroa");const autre=choisis();pion("trantroa");return {un,apres,ech,autre,annule:choisis(),stable:S().e.u.trantroa.c===M.depart().u.trantroa.c}})()`);
      assert.deepEqual(r, { un: 1, apres: 0, ech: true, autre: 1, annule: 0, stable: true });
      await erreurs();
    });
    await t.test("Une âme en peine sur le jeu : calage, golems, gestes, corrections", async () => {
      await p.aller("ame.html");
      const r = await p.lire(`(async()=>{const {AmeMoteur}=await import("/js/ame-moteur.js");localStorage.removeItem("compagnon-ame");const M=AmeMoteur,L=()=>JSON.parse(localStorage.getItem("compagnon-ame")),hud=()=>JSON.parse(ENV.filter(m=>m.startsWith("hud-etat:")).at(-1).slice(9)),touche=s=>recevoir({type:"combat-touche",sens:s}),agir=a=>recevoir({type:"hud-action",a}),b=t=>[...document.querySelectorAll("button")].find(x=>x.textContent===t).click(),
          num=(c,du,dv)=>{const u=c%29+du,v=Math.floor(c/29)+dv;return v*14+(u-v%2)/2;};
        b("Nouveau combat");b("Afficher sur le jeu");const m0=hud().mode,brutes=hud().formes.filter(f=>f[1].case!==undefined).length;
        recevoir({type:"hud-clic",c:5});const loin=!!hud().bandeau.alerte;
        recevoir({type:"hud-clic",c:num(M.DEPART,-1,3)});const cale=L().cale,toi=hud().formes.find(f=>f[1].class==="h-va")[1].points.split(" ")[0];
        touche("suivant");const demande=[hud().mode,hud().bandeau.gros[0][0],hud().bandeau.boutons.length];touche("suivant");const tour1=L().S.tour;
        agir("golem:G");agir("golem:S");const serie=L().S.golems;agir("golem:X");agir("golem:O");agir("golem:G");const plein=L().S.golems.length,reste=hud().bandeau.boutons.some(x=>x[0].startsWith("golem"));
        const g=hud().formes.some(f=>f[1].class==="h-va"||f[1].class==="h-vise"),mur=hud().formes.some(f=>f[1].class==="h-mur");
        for(let i=0;i<6&&L().S.tour===1;i++)touche("suivant");const apres=L().S.tour,murs=L().S.e.murs;
        agir("outil:mur");const saisie=hud().mode;const libre=M.creerPlan().sol.findIndex((x,c)=>x&&c!==L().S.e.p&&!M.aMur(L().S.e.murs,c));recevoir({type:"hud-clic",c:num(libre,-1,3)});const ajoute=M.aMur(L().S.e.murs,libre),retour=hud().mode;
        touche("precedent");const annule=L().S.e.murs===murs;
        return {m0,brutes,loin,cale,toi,demande,tour1,serie,plein,reste,g,mur:mur===(murs!==""),apres,saisie,ajoute,retour,annule}})()`);
      assert.deepEqual(r, { m0: "saisie", brutes: 560, loin: true, cale: { du: -1, dv: 3 }, toi: "420," + (40 * 15 - 13.5), demande: ["survol", "Quels golems ?", 6], tour1: 1, serie: "GSOS", plein: 8, reste: false, g: true, mur: true, apres: 2, saisie: "saisie", ajoute: true, retour: "survol", annule: true });
      await erreurs();
    });
    await t.test("Émeraude : PV lus sous la souris pendant ton tour", async () => {
      await p.aller("emeraude.html");
      const r = await p.lire(`(()=>{localStorage.removeItem("compagnon-emeraude");const S=()=>JSON.parse(localStorage.getItem("compagnon-emeraude")).S,hud=()=>JSON.parse(ENV.filter(m=>m.startsWith("hud-etat:")).at(-1).slice(9)),touche=s=>recevoir({type:"combat-touche",sens:s}),b=t=>[...document.querySelectorAll("button")].find(x=>x.textContent===t).click(),mot=(t,x,y)=>({t,x,y,w:t.length*9,h:14}),lire=(...l)=>recevoir({type:"pv-lus",lectures:[l],souris:null});
        b("Nouveau combat");b("Afficher sur le jeu");lire(mot("Vlad",0,0),mot("9000",0,18));const trop=S().e.pvVlad;
        touche("suivant");touche("suivant");const phase=S().phase,propose=hud().bandeau.lire,mode=hud().mode;
        lire(mot("Dark",0,0),mot("Vlad",40,0),mot("13",0,18),mot("200",22,18));lire(mot("Reflet",0,0),mot("de",58,0),mot("Prysmaradoth",80,0),mot("8700",0,18));const vlad=S().e.pvVlad,moi=S().e.pvMoi;
        lire(mot("Vlad",0,0));const garde=S().e.pvVlad;return {trop,phase,propose,mode,vlad,moi,garde,note:/non lus/.test(hud().bandeau.note)}})()`);
      assert.deepEqual(r, { trop: 15000, phase: "moi", propose: true, mode: "jeu", vlad: 13200, moi: 8700, garde: 13200, note: true });
      await erreurs();
    });
    await t.test("Barnabé : démons qui se suivent saisis ensemble, après coup", async () => {
      await p.aller("barnabe.html");
      const r = await p.lire(`(async()=>{const {BarnabeMoteur}=await import("/js/barnabe-moteur.js");localStorage.removeItem("compagnon-barnabe");const M=BarnabeMoteur,S=()=>JSON.parse(localStorage.getItem("compagnon-barnabe")).S,hud=()=>JSON.parse(ENV.filter(m=>m.startsWith("hud-etat:")).at(-1).slice(9)),touche=s=>recevoir({type:"combat-touche",sens:s}),b=t=>[...document.querySelectorAll("button")].find(x=>x.textContent===t).click(),
          jeu=c=>{const u=M.J(c)-M.I(c)+5,v=M.I(c)+M.J(c)+29;recevoir({type:"hud-clic",c:v*14+(u-v%2)/2});},libre=n=>hud().formes.filter(f=>f[1].class==="h-pas")[n][1].case;
        b("Recommencer");b("Afficher sur le jeu");for(let i=0;i<60&&!(S().saisie&&S().e.actif==="vindeux");i++)touche("suivant");
        const groupe=S().saisie.groupe.join(),noms=hud().bandeau.gros.length,u0=S().e.u,rien=hud().formes.some(f=>f[1].class==="h-pas");
        jeu(u0.seith.c);const choisi=S().saisie.choisi;recevoir({type:"hud-clic",c:libre(2)});const s1=S().saisie,bouge=s1.pos.seith!==undefined&&s1.pos.seith!==u0.seith.c&&s1.choisi==="";
        jeu(u0.vindeux.c);jeu(u0.soissanth.c);const s2=S().saisie,ech=s2.pos.vindeux===u0.soissanth.c&&s2.pos.soissanth===u0.vindeux.c;
        jeu(u0.barnabe.c);const allie=S().saisie.choisi;jeu(u0.barnabe.c);const lache=S().saisie.choisi;
        touche("suivant");const u=S().e.u,fin=S().e.actif,ok=u.seith.c===s1.pos.seith&&u.vindeux.c===u0.soissanth.c&&u.soissanth.c===u0.vindeux.c&&u.barnabe.c===u0.barnabe.c;
        touche("precedent");const revenu=S().saisie.pos.seith===s1.pos.seith;return {groupe,noms,rien,choisi,bouge,ech,allie,lache,fin,ok,revenu}})()`);
      assert.deepEqual(r, { groupe: "vindeux,seith,soissanth", noms: 3, rien: false, choisi: "seith", bouge: true, ech: true, allie: "barnabe", lache: "", fin: "moi", ok: true, revenu: true });
      await erreurs();
    });
    await t.test("Barnabé : PV recopiés sur le jeu au début de ton tour", async () => {
      await p.aller("barnabe.html");
      const r = await p.lire(`(async()=>{const {BarnabeMoteur}=await import("/js/barnabe-moteur.js");localStorage.removeItem("compagnon-barnabe");const S=()=>JSON.parse(localStorage.getItem("compagnon-barnabe")).S,hud=()=>JSON.parse(ENV.filter(m=>m.startsWith("hud-etat:")).at(-1).slice(9)),touche=s=>recevoir({type:"combat-touche",sens:s}),agir=a=>recevoir({type:"hud-action",a}),b=t=>[...document.querySelectorAll("button")].find(x=>x.textContent===t).click();
        b("Recommencer");b("Afficher sur le jeu");for(let i=0;i<60&&!S().verif;i++)touche("suivant");
        const mode=hud().mode,n=hud().bandeau.champs.length;agir("pv:seith:1500");agir("pv:cra:99999");agir("pv:moi:5");agir("pv:trantroa:abc");
        const mot=(t,x,y)=>({t,x,y,w:t.length*9,h:14}),champ=k=>hud().bandeau.champs.find(c=>c[0]===k),lire=(mots,s)=>recevoir({type:"pv-lus",lectures:[[],mots],souris:s});
        lire([mot("Vindeux",10,-60),mot("1",10,-40),mot("234",22,-40),mot("PV",52,-40)],null);
        const M=BarnabeMoteur,c=S().e.u.feca.c,X=(M.J(c)-M.I(c)+6)*30,Y=(M.I(c)+M.J(c)+30)*15;lire([mot("900",-10,-50)],[X/870,(Y-15)/615]);const lu=[champ("vindeux")[2],champ("vindeux")[5],champ("feca")[2],champ("feca")[5]];lire([],null);
        touche("suivant");const u=S().e.u;return {mode,n,lu,seith:u.seith.pv,cra:u.cra.pv,moi:u.moi.pv,tr:u.trantroa.pv,actif:S().e.actif,verif:S().verif,suite:hud().bandeau.champs===undefined}})()`);
      assert.deepEqual(r, { mode: "survol", n: 8, lu: [1234, true, 900, true], seith: 1500, cra: 2100, moi: 1, tr: 3900, actif: "moi", verif: null, suite: true });
      await erreurs();
    });
    await t.test("Barnabé sur le jeu : cases, touches, clics du tour d'un démon", async () => {
      await p.aller("barnabe.html");
      const r = await p.lire(`(async()=>{const {BarnabeMoteur}=await import("/js/barnabe-moteur.js");localStorage.removeItem("compagnon-barnabe");const S=()=>JSON.parse(localStorage.getItem("compagnon-barnabe")).S,hud=()=>JSON.parse(ENV.filter(m=>m.startsWith("hud-etat:")).at(-1).slice(9)),touche=s=>recevoir({type:"combat-touche",sens:s});
        [...document.querySelectorAll("button")].find(b=>b.textContent==="Recommencer").click();
        touche("suivant");const avant=S().prep;                                  // aide pas encore sur le jeu : la touche ne fait rien
        [...document.querySelectorAll("button")].find(b=>b.textContent==="Afficher sur le jeu").click();
        const touches=ENV.includes("hud-touches:F8|F7|F9"),m0=hud().mode;
        touche("suivant");const appels=[S().e.actif,hud().bandeau.compte];
        touche("suivant");const rang=S().rang;touche("precedent");const recul=S().rang;
        for(let i=0;i<40&&hud().mode!=="saisie";i++)touche("suivant");
        const demon=S().e.actif,cases=hud().formes.filter(f=>f[1].case!==undefined).map(f=>f[1].case),c0=S().e.u[demon].c;
        recevoir({type:"hud-clic",c:hud().formes.find(f=>f[1].class==="h-pas")[1].case});const bouge=S().saisie.pos[demon]!==c0;
        const c1=S().saisie.pos[demon];recevoir({type:"hud-clic",c:0});const reste=S().saisie.pos[demon]===c1;            // hors de la carte : refusé
        recevoir({type:"hud-action",a:BarnabeMoteur.sortsDe(demon)[0]+":barnabe"});const touche1=S().saisie.touches[demon].length,pv=S().e.u.barnabe.pv;
        recevoir({type:"hud-action",a:"poison:barnabe"});const inconnu=S().saisie.touches[demon].length;
        touche("suivant");const perdu=S().e.u.barnabe.pv<pv;
        recevoir({type:"hud-ferme"});const n=ENV.length;touche("suivant");
        return {avant,touches,m0,appels,rang,recul,demon,valides:cases.every(c=>c>=0&&c<560),bouge,reste,touche1,inconnu,perdu,apres:ENV.length===n}})()`);
      assert.deepEqual(r, { avant: true, touches: true, m0: "jeu", appels: ["moi", "1/3"], rang: 1, recul: 0, demon: "trantroa", valides: true, bouge: true, reste: true, touche1: 1, inconnu: 1, perdu: true, apres: true });
      await erreurs();
    });
    await t.test("bouton de chasse : panneau lu, trajet calculé, /travel copié, position corrigée", async () => {
      const R = JSON.parse(fs.readFileSync(path.join(import.meta.dirname, "chasse-releves.json"), "utf8")), v = R.panneaux.find(v => v.attendu.length > 1 && v.marques.endsWith("0"));
      await p.aller("indice.html");
      const r = await p.lire(`(async()=>{const v=${JSON.stringify(v)},o=[],pause=ms=>new Promise(r=>setTimeout(r,ms));
        const c=document.createElement("canvas");c.width=v.l;c.height=v.h;const x=c.getContext("2d");x.fillStyle="rgb(55,57,80)";x.fillRect(0,0,v.l,v.h);
        v.fleches.forEach(([a,b,l,h],i)=>{x.fillStyle="#f0f0f0";const d=v.attendu[i][0],k="→←".includes(d);x.save();x.translate(a+l/2,b+h/2);x.rotate({"→":0,"↓":1,"←":2,"↑":3}[d]*Math.PI/2);const L=k?l:h,H=k?h:l;x.fillRect(-L/2,-H*.2,L*.6,H*.4);x.beginPath();x.moveTo(L/2+1,0);x.lineTo(0,-H/2);x.lineTo(0,H/2);x.fill();x.restore();x.fillStyle=v.marques[i]==="1"?"rgb(240,180,50)":"#f0f0f0";x.fillRect(250,b,9,12)});
        const img=c.toDataURL("image/png").split(",")[1],lectures=[v.mots.map(([t,x,y,w,h])=>({t,x,y,w,h}))],noms=v.attendu.map(t=>t.slice(2));
        // données de chasse : chaque indice est toujours sur la carte voisine de droite
        let vus=0;const repondre=(erreur)=>{ENV.slice(vus).forEach(m=>{const q=/^chasse:(-?\\d+),(-?\\d+),(\\d)$/.exec(m);if(!q)return;const [x,y,dir]=q.slice(1).map(Number);recevoir(erreur?{type:"chasse-erreur",x,y,dir,message:"Connexion impossible"}:{type:"chasse",x,y,dir,page:{data:[{posX:x+1,posY:y,distance:1,pois:noms.map((fr,id)=>({id,name:{fr}}))}]}})});vus=ENV.length};
        const suite=async e=>{for(let i=0;i<12;i++){await pause(30);repondre(e)}},texte=()=>document.getElementById("ind-message").textContent;
        document.getElementById("ind-lire").click();o.push(ENV.includes("indice-lire"),document.getElementById("ind-lire").disabled);
        recevoir({type:"panneau",img,lectures});await suite(true);o.push(texte().includes("ne sont pas encore sur ton PC"),document.getElementById("ind-lire").disabled);
        recevoir({type:"indice-touche"});recevoir({type:"panneau",img,lectures});await suite();
        const [X,Y]=v.depart.split(",").map(Number),but=(X+noms.length)+","+Y;o.push(ENV.filter(m=>m.startsWith("indice-copier:")).join()==="indice-copier:"+but,texte().includes(noms.at(-1))&&!!document.querySelector(".ind-tuile[role=img] path[transform]"));
        recevoir({type:"indice-copie",ok:true});await pause(80);const haut=()=>Math.ceil(document.getElementById("ind").getBoundingClientRect().height),derniere=()=>Number(ENV.filter(m=>m.startsWith("indice-hauteur:")).at(-1).slice(15));o.push(haut()===derniere()&&haut()>100&&document.getElementById("ind").getBoundingClientRect().right===innerWidth);o.push(texte().includes("/travel copié"),ENV.includes("chasse:"+but+",0")&&ENV.includes("chasse:"+but+",6"));
        [...document.querySelectorAll("#ind-message button")].find(b=>b.textContent==="Corriger ma position").click();document.querySelector(".ind-position input").value="4, -7";document.querySelector(".ind-position").requestSubmit();await suite();
        o.push(ENV.filter(m=>m.startsWith("indice-copier:")).at(-1));
        recevoir({type:"indice-touche"});recevoir({type:"panneau-erreur",message:"Panneau introuvable"});o.push(texte(),ENV.at(-1));return o})()`);
      assert.deepEqual(r, [true, true, true, false, true, true, true, true, true, "indice-copier:5,-7", "Panneau introuvable", "indice-jeu"]); await erreurs();
    });
    await t.test("fenêtre de chasse : nom complet prioritaire et bouton sur le jeu", async () => {
      await p.aller("chasse.html");
      const r = await p.lire(`(()=>{const c=(posX,distance,fr)=>({posX,posY:0,distance,pois:[{id:posX,name:{fr}}]}),q=i=>document.getElementById(i),o=[ENV.includes("indice-etat")];
        recevoir({type:"chasse",x:0,y:0,dir:0,page:{data:[c(2,2,"Logo Ankama peint"),c(5,5,"Kama peint")]}});
        const cherche=t=>{q("chasse-indice").value=t;q("chasse-indice").dispatchEvent(new Event("input"));return document.querySelector(".carte-chasse .coord").textContent};o.push(cherche("Kama peint"),cherche("ankama"));
        recevoir({type:"indice-etat",visible:true,touche:"F6",active:false});o.push(q("indice-basculer").textContent,q("indice-touche").value,q("indice-statut").textContent.includes("déjà utilisée"));
        q("indice-basculer").click();o.push(ENV.at(-1));return o})()`);
      assert.deepEqual(r, [true, "[5, 0]", "[2, 0]", "Retirer le bouton du jeu", "F6", true, "indice-basculer:ardoise"]); await erreurs();
    });
  } finally { await p.fermer(); }
});
