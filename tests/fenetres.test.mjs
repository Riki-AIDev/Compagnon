// Petites fenêtres et outils posés sur le jeu, dans un vrai navigateur. Séparé d'interface.test.mjs pour que les deux tournent en même temps.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { navigateur, ouvrir, sansErreur, DEPART } from "./outils/navigateur.mjs";

test("petites fenêtres", { skip: navigateur ? false : "aucun navigateur trouvé", timeout: 300000 }, async t => {
  const p = await ouvrir();
  const erreurs = sansErreur(p);
  try {
    for (const f of ["chasse.html", "solution.html", "outil.html?outil=dopeuls", "outil.html?outil=moisson", "ame.html", "emeraude.html", "barnabe.html", "trous.html", "guide.html", "hud.html", "barre.html", "enclos.html", "suivi.html", "inviter.html", "hdv.html", "pastille.html", "jour.html", "indice.html?theme=ivoire", "confirm.html?theme=ivoire&c=a|b", "notif.html?t=Essai&m=Texte", "notif.html?t=Essai&m=Texte&c=vu&b=" + encodeURIComponent('[["a","Suite"],["b","Plus tard"]]')])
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
      for (const f of ["barre.html", "enclos.html", "suivi.html", "inviter.html", "hdv.html", "guide.html", "chasse.html", "outil.html?outil=dopeuls", "jour.html", "pastille.html"]) {
        await p.aller(f); assert.equal(await p.lire('getComputedStyle(document.documentElement).scrollbarGutter'), "auto", f);
      }
      await erreurs();
    });
    await t.test("inviter le groupe : un nom par appui, équipe, autre personnage qui invite", async () => {
      await p.aller("inviter.html");
      const r = await p.lire(`(()=>{localStorage.removeItem("compagnon-inviter");const o=[],m={type:"inviter",connectes:[["Ccc","Sram"],["Aaa","Iop"],["Bbb","Cra"]],devant:"Aaa",groupe:{noms:["bbb","Ddd","Nom 2"],classes:{},portraits:{cra:{nom:"Crâ",img:[],c:"#3f8a74"}}},touche:"F5",active:true,appuyee:false},q=s=>[...document.querySelectorAll(s)],copies=()=>ENV.filter(x=>x.startsWith("inviter-copier:")).map(x=>x.slice(15)).join(),appui=()=>{const n=ENV.length;recevoir({...m,appuyee:true});const c=ENV.slice(n).find(x=>x.startsWith("inviter-copier:"));if(c)recevoir({type:"inviter-copie",nom:c.slice(15),ok:true});},clic=t=>q("button").find(b=>b.textContent===t).click();
        ENV.splice(0);recevoir(m);o.push(q(".iv-ligne").map(x=>x.querySelector("strong").textContent+(x.querySelector("input").checked?"+":"-")).join(" "));
        appui();appui();o.push(copies(),document.querySelector(".iv-suivant strong").textContent);appui();o.push(copies(),document.querySelector(".iv-suivant strong").textContent);appui();o.push(copies());
        q(".iv-ligne input")[0].click();clic("+ Équipe");const i=document.querySelector(".iv-saisie input");i.value="Duo";i.form.requestSubmit();o.push(JSON.parse(localStorage.getItem("compagnon-inviter")).equipes);
        clic("+ Joueur");const j=document.querySelector(".iv-saisie input");j.value="a b";j.form.requestSubmit();o.push(!!document.querySelector(".iv-etat.alerte"));const k=document.querySelector(".iv-saisie input");k.value="Zed";k.form.requestSubmit();
        ENV.splice(0);m.devant="Ccc";appui();appui();o.push(copies(),document.querySelector(".iv-chef strong").textContent);return o})()`);
      assert.deepEqual(r, ["Bbb+ Ccc+ Ddd- Nom 2-", "Bbb,Ccc", "✓ Groupe invité", "Bbb,Ccc", "↺ Recommencer", "Bbb,Ccc,Bbb", [{ n: "Duo", noms: ["Ccc"] }], true, "Zed", "Ccc"]); await erreurs();
      await p.lire('localStorage.removeItem("compagnon-inviter")');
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
    let donneesVise = null;
    await t.test("monture visée : données envoyées au panneau d'enclos", async () => {
      await p.aller("index.html"); await p.lire(DEPART);
      donneesVise = await p.lire(`(()=>{const e=meEtat();Object.assign(e,{stock:{},nees:[],cibles:{},choix:{},viser:{},famille:"dragodinde"});const c=meListe("dragodinde").find(m=>m.g===2),[a,b]=c.croix[0];enclosAction({a:"vise",e:0,id:c.id});const v0=enclosDonnees().enclos[0].vise;
        meChanger(a,0,1);meChanger(b,1,1);const D=enclosDonnees(),v=D.enclos[0].vise;enclosAction({a:"ne",e:0,id:c.id,sexe:1});const ne=[meStock(a)[2],meStock(b)[2],meStock(c.id)[1],enclosDonnees().enclos[0].vise.obtenue];enclosAction({a:"annuler",e:0});ne.push(meStock(c.id)[1]);
        enclosAction({a:"famille",e:1,f:"muldo"});elLancer(3,3600,"Un",[{j:["amour"],s:3600},{j:["maturite"],s:60}],0);const mi=()=>{const m=enclosDonnees().enclos[3];return m.m?m.m.etape:"libre"};ne.push(mi());for(const q of ["fait","fait","retour"]){enclosAction({a:q,e:3});ne.push(mi())}enclosAction({a:"arreter",e:3});ne.push(mi());enclosAction({a:"nom",e:2,t:" Mes muldos "});ne.push(enclosDonnees().enclos[2].nom);enclosAction({a:"nom",e:2,t:""});ne.push(enclosDonnees().enclos[2].nom);const vide={...e.stock};e.stock={};enclosAction({a:"ne",e:0,id:c.id,sexe:0});ne.push(meStock(c.id)[0]);e.stock=vide;const w=enclosDonnees().enclos;return {D,avant:v0.pret,captures:v0.captures.length,pret:v.pret,ne,fam:[w[0].vise.f,w[1].vise.f]}})()`);
      assert.deepEqual([donneesVise.avant, donneesVise.captures, donneesVise.pret, donneesVise.ne, donneesVise.fam], [false, 2, true, [1, 1, 1, true, 0, "1 / 2", "2 / 2", "libre", "2 / 2", "libre", "Mes muldos", "Apprenti", 1], ["dragodinde", "muldo"]]);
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
