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
    for (const page of ["accueil", "conseiller", "agenda", "bestiaire", "donjons", "equipements", "panoplies", "objets", "succes", "quetes", "avis", "metiers", "equipement", "carte"])
      await t.test("page " + page, async () => { await p.lire(`(async()=>{aller("${page}");await new Promise(r=>setTimeout(r,250))})()`); await p.attendre(`document.getElementById("${page}").offsetHeight>0`, "page " + page); await erreurs(); });
    for (const section of ["sync", "apparence", "groupe", "jeu", "avance"])
      await t.test("paramètres " + section, async () => { await p.lire(`(ouvrirParametres("${section}"),fermerPresentation())`); await erreurs(); });
    const OBJECTIFS_CHANTIER_TEST = await p.lire("OBJECTIFS_CHANTIER");   // page Objectifs en chantier : son étape de visite est retirée
    for (const vide of [false, true]) await t.test("visite guidée " + (vide ? "sans personnage" : "avec un groupe"), async () => {
      const r = await p.lire(`(async()=>{const g=etat.groupe;if(${vide}){etat.groupe=[];majSelectReference()}
        etat.presentationFaite=false;presentation.demarree=false;lancerPresentationSiBesoin();await new Promise(r=>setTimeout(r,1100));
        const vus=[],soucis=[];for(let n=0;n<20&&visite.ouverte;n++){placerVisite();const e=ETAPES_VISITE[visite.etape],b=document.querySelector(".vi-bulle").getBoundingClientRect();vus.push(e.id);
          if(b.top<0||b.left<0||b.bottom>innerHeight+1||b.right>innerWidth+1)soucis.push(e.id+" : bulle hors de l'écran");
          const c=[...document.querySelectorAll(".vi-voile g path")].pop();if(c){const z=c.getBoundingClientRect();if(b.left<z.right&&z.left<b.right&&b.top<z.bottom-1&&z.top<b.bottom-1)soucis.push(e.id+" : cible cachée")}
          visiteAller(1);await new Promise(r=>setTimeout(r,60))}
        const o=[vus.length,vus.includes("perso"),soucis,etat.presentationFaite,document.querySelector(".cadre").inert,presentation.ouverte,document.querySelectorAll("#parametres > #param-groupe, #parametres > #param-apparence").length];
        fermerPresentation();etat.groupe=g;delete etat.progression[ID_SANS_GROUPE];noterInstantaneProgression();majSelectReference();return o})()`);
      assert.deepEqual(r, [(vide ? 18 : 19) - (OBJECTIFS_CHANTIER_TEST ? 1 : 0), !vide, [], true, false, vide, vide ? 1 : 2]); await erreurs();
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
      assert.deepEqual(r, { texte: "Aller voir Ned", fait: [20, 1], besoin: "7x3", ajout: "44x10", garde: true, suiveur: false, annule: 19, saut: 31, retour: 10, place: [true, false, null], liens: 1, envois: "lien-site:dpln:cliquetis-fou,lien-site:dofusdb:375", ordreCache: true, ordre: [9200, 2], camps: true }); await erreurs();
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
        // récoltes reçues de l'API : rangées par position, souterrain si la carte n'est pas du Monde des Douze
        const br = { monde: { 1: { "0,0": 5 }, 2: {} } };
        encyRanger(br, "grecoltes", { id: 1, pos: { posX: 0, posY: 0, worldMap: 1 }, quantities: [{ item: 9101, quantity: 2 }] });
        encyRanger(br, "grecoltes", { id: 2, pos: { posX: 0, posY: 0, worldMap: -1 }, quantities: [{ item: 9102, quantity: 4 }] });
        encyRanger(br, "grecoltes", { id: 3, pos: { posX: 50, posY: 50, worldMap: -1 }, quantities: [{ item: 9102, quantity: 4 }] });
        o.recuesBrutes = br._recoltes.length;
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
        panneau: "[7, 1] · Bois d'Essai", resultats: ["Montagne Fictive"], zone: "Montagne Fictive", incarnam: "2", coord: true, recuesBrutes: 3, recoltesIci: 2, zaapProche: true, zaapCherche: true, cachee: "⤵ Aussi à cette position : Souterrain d'Essai", cacheeCherchee: "Souterrain d'Essai 1", etage: true, autres: "Monde des Douze300 cartes|Incarnam1 carte|Mine d'Essai2 cartes", autreMonde: "13 2 🗺Mine d'Essai▾ true false", menu: "Bois:1,Minerai:1", recolte: "2 true", plusieurs: ["9101,9102", "9101,9102", true], copie: true }); await erreurs();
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
        carteChoisirRecoltes([]); carteEtat.s = 0; aller("accueil"); ency = avant; encyLu = lu; carteRafraichir();
        return o;
      })()`);
      assert.deepEqual(r, { circuit: ["Plaine des Tests", 8, 4], etapes: 1, averti: true }); await erreurs();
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
    await t.test("ordre de l'Assistant : facile d'abord, tout sur place à la suite", async () => {
      const r = await p.lire(`(()=>{const o=(nom,niveau,r,plus)=>({nom,niveau,regions:r?[r]:[],genre:"quete",fait:0,total:4,...plus}),l=[o("dur",150,"A"),o("b15",15,"B"),o("a18",18,"A"),o("a5",5,"A",{genre:"monstre"}),o("a5 entamé",5,"A",{fait:1}),o("sans lieu",1,""),o("bloqué",2,"A",{avant:[1]}),o("b30",30,"B"),o("a25",25,"A"),o("a26",26,"A")],n=d=>guideOrdonner(l,d).map(x=>x.nom).join();return [n(""),n("B")]})()`);
      assert.deepEqual(r, ["a5 entamé,a5,a18,b15,sans lieu,bloqué,b30,a25,a26,dur", "b15,b30,a5 entamé,a5,a18,sans lieu,bloqué,a25,a26,dur"]);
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
    await t.test("l'enregistrement garde tous les réglages", async () => {
      const r = await p.lire(`(()=>{etat.presents=["a","b"];sauverMaintenant();const s=JSON.parse(ENV.filter(m=>m.startsWith("sauver:")).at(-1).slice(7));return [s.presents,s.groupe.length,Object.keys(s.progression).length]})()`);
      assert.deepEqual(r, [["a", "b"], 3, 3]);
    });
    for (const f of ["chasse.html", "solution.html", "outil.html?outil=dopeuls", "outil.html?outil=moisson", "ame.html", "trous.html", "guide.html", "hud.html", "barre.html", "pastille.html", "jour.html", "confirm.html?theme=ivoire&c=a|b", "notif.html?t=Essai&m=Texte"])
      await t.test("fenêtre " + f, async () => { await p.aller(f); await erreurs(); });
  } finally { await p.fermer(); }
});
