//! Accès en ligne : Almanax, imports depuis l'API DofusDB (page par page), chasse au trésor.

use std::time::Duration;

use serde_json::{json, Value};

pub const API: &str = "https://api.dofusdb.fr";

/// Client HTTP de Compagnon : il se présente sous son propre nom (jamais déguisé en navigateur).
pub fn client() -> ureq::Agent {
    ureq::AgentBuilder::new()
        .user_agent("Compagnon")
        .timeout_connect(Duration::from_secs(8))
        .timeout_read(Duration::from_secs(30))
        .build()
}

/// GET d'une réponse JSON objet (« { … } »), sous forme de texte brut.
pub fn http_get(agent: &ureq::Agent, url: &str) -> Result<String, String> {
    let debut: String = url.chars().take(90).collect();
    let reponse = agent
        .get(url)
        .set("Accept", "application/json")
        .call()
        .map_err(|e| match e {
            ureq::Error::Status(code, _) => format!("HTTP {code} sur {debut}"),
            ureq::Error::Transport(t) => format!("Connexion impossible ({t})"),
        })?;
    let texte = reponse
        .into_string()
        .map_err(|e| format!("Lecture de la réponse impossible : {e}"))?;
    let texte = texte.trim();
    if !texte.starts_with('{') {
        return Err("Réponse non JSON".into());
    }
    Ok(texte.to_string())
}

/// Champs à garder dans la réponse (« $select[]=… ») : les fiches complètes de l'API sont très lourdes.
fn choix(champs: &[&str]) -> String {
    champs.iter().map(|c| format!("&%24select%5B%5D={c}")).collect()
}

// ── Almanax ──────────────────────────────────────────────

/// Offrande d'un jour (date « AAAA-MM-JJ ») : DofusDB, puis Dofusdude en secours ; « null » si rien n'a répondu.
pub fn almanax(agent: &ureq::Agent, date: &str, langue: &str) -> String {
    let p: Vec<&str> = date.split('-').collect();
    let valide = p.len() == 3
        && [4, 2, 2].iter().zip(&p).all(|(n, s)| s.len() == *n && s.chars().all(|c| c.is_ascii_digit()));
    if !valide {
        return "null".into();
    }
    if let Ok(t) = http_get(agent, &format!("{API}/almanax?dates={}%2F{}%2F*&%24limit=1", p[2], p[1])) {
        if t.contains("\"itemIds\"") {
            return t;
        }
    }
    match http_get(agent, &format!("https://api.dofusdu.de/dofus3/v1/{langue}/almanax/{date}")) {
        Ok(t) => t,
        Err(_) => "null".into(),
    }
}

// ── Échanges d'archimonstres ──────────────────────────────

/// Relais des annonces (dossier relais/) : liste commune et copie sur Discord. Vide = publication et liste commune masquées.
const RELAIS: &str = "https://compagnon-annonces.compagnon-dofus.workers.dev";

pub fn relais() -> String {
    if cfg!(debug_assertions) {
        if let Ok(essai) = std::env::var("COMPAGNON_RELAIS") {
            return essai;
        }
    }
    RELAIS.to_string()
}

/// Clé du joueur : elle seule permet de remplacer ou de retirer son annonce.
fn cle_annonce(cle: &str) -> bool {
    cle.len() == 32 && cle.chars().all(|c| matches!(c, '0'..='9' | 'a'..='f'))
}

/// « clé code » publie ou remplace l'annonce du joueur, « clé » seule la retire → message « echange-envoi ».
pub fn publier_annonce(agent: &ureq::Agent, param: &str) -> String {
    let adresse = relais();
    let (cle, code) = param.split_once(' ').unwrap_or((param, ""));
    let retrait = code.is_empty();
    let code_valide = code.starts_with("COMPAGNON-ECHANGE:1.") && code.len() <= 600 && code.chars().all(|c| c.is_ascii_graphic());
    let valide = cle_annonce(cle) && (retrait || code_valide);
    let (chemin, corps) = if retrait { ("retirer", cle.to_string()) } else { ("annonce", format!("{code}\n{cle}")) };
    let (ok, message) = if adresse.is_empty() || !valide {
        (false, "Cette annonce ne peut pas être envoyée.".to_string())
    } else {
        let lire = |r: ureq::Response| {
            let v: Value = serde_json::from_str(&r.into_string().ok()?).ok()?;
            Some(v["message"].as_str()?.chars().take(200).collect::<String>())
        };
        match agent.post(&format!("{adresse}/{chemin}")).set("Content-Type", "text/plain; charset=utf-8").send_string(&corps) {
            Ok(r) => (true, lire(r).unwrap_or_else(|| "C'est fait.".into())),
            Err(ureq::Error::Status(_, r)) => (false, lire(r).unwrap_or_else(|| "Le relais a refusé l'annonce.".into())),
            Err(_) => (false, "Envoi impossible : vérifie ta connexion, ou copie l'annonce.".into()),
        }
    };
    json!({ "type": "echange-envoi", "ok": ok, "retrait": retrait, "message": message }).to_string()
}

/// Annonces publiées pour un serveur de jeu → message « echange-liste ». Seul le nom du serveur est transmis.
pub fn liste_annonces(agent: &ureq::Agent, serveur: &str) -> String {
    let adresse = relais();
    let valide = !adresse.is_empty() && (2..=40).contains(&serveur.len()) && serveur.chars().all(|c| c.is_ascii_lowercase() || c.is_ascii_digit());
    let page = if valide { http_get(agent, &format!("{adresse}/annonces?serveur={serveur}")).ok() } else { None };
    let codes = page.and_then(|p| serde_json::from_str::<Value>(&p).ok()).map(|v| v["codes"].clone()).filter(Value::is_array);
    json!({ "type": "echange-liste", "serveur": serveur, "ok": codes.is_some(), "codes": codes.unwrap_or_else(|| json!([])) }).to_string()
}

/// Atelier partagé : « action donnée » relayée telle quelle, seulement vers les adresses /atelier du relais → message « atelier-partage ».
/// « lire CODE » (GET /atelier?code=), sinon POST /atelier/<action> avec un JSON (vérifié par le relais).
pub fn atelier_partage(agent: &ureq::Agent, param: &str) -> String {
    let adresse = relais();
    let (action, donnee) = param.split_once(' ').unwrap_or((param, ""));
    let echec = |m: &str| json!({ "type": "atelier-partage", "action": action, "ok": false, "message": m }).to_string();
    if adresse.is_empty() {
        return echec("L'atelier partagé n'est pas disponible dans cette version.");
    }
    if donnee.len() > 4000 {
        return echec("Demande trop longue.");
    }
    let resultat = match action {
        "lire" if donnee.len() == 8 && donnee.chars().all(|c| c.is_ascii_uppercase() || c.is_ascii_digit()) => agent.get(&format!("{adresse}/atelier?code={donnee}")).call(),
        "creer" | "rejoindre" | "cocher" | "liste" | "supprimer" if donnee.starts_with('{') => {
            agent.post(&format!("{adresse}/atelier/{action}")).set("Content-Type", "application/json; charset=utf-8").send_string(donnee)
        }
        _ => return echec("Demande non reconnue."),
    };
    reponse_relais(resultat, "atelier-partage", action)
}

/// Éditeurs de la carte : « <action> <json> », seulement les adresses /editeur du relais.
pub fn editeur(agent: &ureq::Agent, param: &str) -> String {
    let adresse = relais();
    let (action, donnee) = param.split_once(' ').unwrap_or((param, ""));
    let echec = |m: &str| json!({ "type": "editeur", "action": action, "ok": false, "message": m }).to_string();
    if adresse.is_empty() {
        return echec("Le travail à plusieurs n'est pas disponible dans cette version.");
    }
    if !matches!(action, "entrer" | "envoyer" | "ajouter" | "retirer") || !donnee.starts_with('{') {
        return echec("Demande non reconnue.");
    }
    if donnee.len() > 600_000 {
        return echec("Trop de passages pour un seul envoi.");
    }
    let resultat = agent.post(&format!("{adresse}/editeur/{action}")).set("Content-Type", "application/json; charset=utf-8").send_string(donnee);
    reponse_relais(resultat, "editeur", action)
}

/// Réponse du relais telle quelle pour l'interface, avec son genre, l'action, et le statut en cas de refus.
#[allow(clippy::result_large_err)]
fn reponse_relais(resultat: Result<ureq::Response, ureq::Error>, genre: &str, action: &str) -> String {
    let lire = |r: ureq::Response| r.into_string().ok().and_then(|t| serde_json::from_str::<Value>(&t).ok()).filter(Value::is_object);
    let mut v = match resultat {
        Ok(r) => lire(r).unwrap_or_else(|| json!({ "ok": false, "message": "Réponse illisible du relais." })),
        Err(ureq::Error::Status(code, r)) => {
            let mut v = lire(r).unwrap_or_else(|| json!({ "message": "Le relais a refusé la demande." }));
            v["ok"] = json!(false);
            v["statut"] = json!(code);
            v
        }
        Err(_) => json!({ "ok": false, "hors_ligne": true, "message": "Relais injoignable : vérifie ta connexion." }),
    };
    v["type"] = json!(genre);
    v["action"] = json!(action);
    v.to_string()
}

// ── Chasse au trésor ─────────────────────────────────────

/// « x,y,direction » (direction DofusDB : 0 est, 2 sud, 4 ouest, 6 nord).
pub fn lire_chasse(param: &str) -> Option<(i32, i32, u8)> {
    let p: Vec<&str> = param.split(',').collect();
    match p[..] {
        [x, y, d] => Some((x.parse().ok()?, y.parse().ok()?, d.parse().ok().filter(|d| *d <= 7)?)),
        _ => None,
    }
}

/// Cartes à indices depuis une position, dans une direction ; seuls les champs utiles sont gardés. DofusDB répond 404 quand il n'y en a aucune.
pub fn chasse(agent: &ureq::Agent, x: i32, y: i32, dir: u8) -> Result<Value, String> {
    let texte = match http_get(agent, &format!("{API}/treasure-hunt?x={x}&y={y}&direction={dir}&%24limit=50&lang=fr")) {
        Ok(t) => t,
        Err(e) if e.starts_with("HTTP 404") => return Ok(json!([])),
        Err(e) => return Err(e),
    };
    let page: Value = serde_json::from_str(&texte).map_err(|e| format!("Réponse illisible : {e}"))?;
    let cartes = page["data"].as_array().ok_or("Réponse inattendue de DofusDB")?;
    Ok(cartes
        .iter()
        .map(|m| {
            let pois: Vec<Value> = m["pois"].as_array().into_iter().flatten().map(|p| json!({ "id": p["id"], "name": { "fr": p["name"]["fr"], "en": p["name"]["en"] } })).collect();
            json!({ "posX": m["posX"], "posY": m["posY"], "distance": m["distance"], "pois": pois })
        })
        .collect())
}

// ── Imports DofusDB ──────────────────────────────────────

/// Interroge l'API page par page et confie chaque page à `envoyer` (message « import »).
/// `max_total` : si l'API annonce plus de résultats, c'est qu'elle a ignoré le filtre → erreur.
pub fn importer_pages(
    agent: &ureq::Agent,
    genre: &str,
    url_base: &str,
    max_total: u64,
    taille_page: u64,
    envoyer: &dyn Fn(String),
) -> Result<(), String> {
    let sep = if url_base.contains('?') { '&' } else { '?' };
    let mut skip = 0u64;
    loop {
        let texte = http_get(agent, &format!("{url_base}{sep}%24limit={taille_page}&%24skip={skip}"))?;
        let v: Value = serde_json::from_str(&texte).map_err(|_| "Réponse illisible".to_string())?;
        let (Some(total), Some(limite)) = (v["total"].as_u64(), v["limit"].as_u64()) else {
            let debut: String = texte.chars().take(120).collect();
            return Err(format!("Réponse inattendue : {debut}"));
        };
        if max_total > 0 && total > max_total {
            return Err(format!("Filtre ignoré par l'API ({total} résultats)"));
        }
        envoyer(format!(r#"{{"type":"import","genre":"{genre}","page":{texte}}}"#));
        skip += limite.max(1);
        if skip >= total {
            return Ok(());
        }
        std::thread::sleep(Duration::from_millis(20));
    }
}

fn caracteres_surs(s: &str, en_plus: &str) -> bool {
    !s.is_empty() && s.chars().all(|c| c.is_ascii_alphanumeric() || "%_.~-".contains(c) || en_plus.contains(c))
}

/// Ids numériques d'une liste « 12,34,… » (les autres morceaux sont ignorés).
fn ids(liste: &str) -> Vec<&str> {
    liste
        .split(',')
        .map(str::trim)
        .filter(|s| !s.is_empty() && s.chars().all(|c| c.is_ascii_digit()))
        .collect()
}

/// Lance l'import demandé par « importer:<param> ». Renvoie le genre (pour import-fin) ou une erreur.
pub fn importer(agent: &ureq::Agent, param: &str, envoyer: &dyn Fn(String)) -> Result<String, String> {
    let pages = |genre: &str, url: &str, max: u64, taille: u64| importer_pages(agent, genre, url, max, taille, envoyer);
    let avis = choix(&["id", "name", "subareas", "img", "gfxId", "look"]) + "&lang=fr";

    match param {
        "donjons" => pages("donjons", &format!("{API}/dungeons"), 0, 50)?,
        "repetables" => pages("repetables", &format!("{API}/quests?repeatType%5B%24gt%5D=0"), 0, 50)?,
        "avismap" => pages(
            "avismap",
            &format!("{API}/items?startLegendaryTreasureHunt%5B%24gt%5D=0{}&lang=fr", choix(&["id", "name", "startLegendaryTreasureHunt", "description"])),
            0,
            50,
        )?,
        "avisbounty" => {
            // monstres d'avis de recherche : si l'API refuse ce filtre, on continue sans
            let _ = pages("avisbounty", &format!("{API}/monsters?isBounty=true{avis}"), 400, 50);
        }
        "avisfrag" => pages(
            "avisfrag",
            &format!("{API}/items?typeId=175{}&lang=fr", choix(&["id", "name", "recipeIds", "dropMonsterIds", "dropSubAreaIds"])),
            0,
            50,
        )?,
        "categories" => pages("categories", &format!("{API}/achievement-categories"), 0, 50)?,
        // Assistant par sous-zone : toutes les quêtes (aussi celles qui n'appartiennent à aucun succès), les sous-zones et les zones
        "qtout" => pages("qtout", &format!("{API}/quests"), 0, 50)?,
        "qzones" => pages(
            "qzones",
            &format!("{API}/subareas?{}&lang=fr", &choix(&["id", "areaId", "level", "mapIds", "dungeonId", "displayOnWorldMap", "name", "monsters"])[1..]),
            0,
            50,
        )?,
        "qaires" => pages("qaires", &format!("{API}/areas?{}&lang=fr", &choix(&["id", "name"])[1..]), 0, 100)?,
        _ => return importer_parametre(agent, param, envoyer),
    }
    Ok(param.to_string())
}

fn importer_parametre(agent: &ureq::Agent, param: &str, envoyer: &dyn Fn(String)) -> Result<String, String> {
    let pages = |genre: &str, url: &str, max: u64, taille: u64| importer_pages(agent, genre, url, max, taille, envoyer);
    let avis = choix(&["id", "name", "subareas", "img", "gfxId", "look"]) + "&lang=fr";
    let (cle, reste) = param.split_once(':').ok_or_else(|| format!("Import inconnu : {param}"))?;

    match cle {
        // monstres d'avis retrouvés par leur « slug » ou leur nom exact, un à la fois
        "avisslug" | "avisnom" if caracteres_surs(reste, "|") => {
            let filtre = if cle == "avisslug" { "slug.fr" } else { "name.fr" };
            for nom in reste.split('|').filter(|s| !s.is_empty()) {
                let _ = pages(cle, &format!("{API}/monsters?{filtre}={nom}{avis}"), 20, 50);
                std::thread::sleep(Duration::from_millis(30));
            }
        }
        // monstres dont la table de drop contient l'un des fragments, par lots de 20
        "avisdrop" => {
            let champs = choix(&["id", "name", "drops", "subareas", "img", "gfxId", "look"]) + "&lang=fr";
            for lot in ids(reste).chunks(20) {
                let filtre: Vec<String> = lot.iter().map(|id| format!("drops.objectId%5B%24in%5D%5B%5D={id}")).collect();
                let _ = pages(cle, &format!("{API}/monsters?{}{champs}", filtre.join("&")), 300, 50);
            }
        }
        // Atelier : panoplies dont le nom correspond (motif ou nom exact)
        "cpanoplies" | "cpanoexact" if caracteres_surs(reste, "") => {
            let filtre = if cle == "cpanoplies" { "name.fr%5B%24regex%5D=" } else { "name.fr=" };
            pages("cpanoplies", &format!("{API}/item-sets?{filtre}{reste}{}", choix(&["id", "name", "items", "level"])), 300, 50)?;
            return Ok("cpanoplies".into());
        }
        // liste de courses : recettes dont le nom de l'objet correspond (motif ou nom exact)
        "crecherche" | "crexact" if caracteres_surs(reste, "") => {
            let filtre = if cle == "crecherche" { "resultName.fr%5B%24regex%5D=" } else { "resultName.fr=" };
            pages("crecherche", &format!("{API}/recipes?{filtre}{reste}{}", choix(&["id", "resultName", "resultLevel", "jobId"])), 300, 50)?;
            return Ok("crecherche".into());
        }
        // Atelier : listes complètes, par grandes pages
        "crtout" => pages(cle, &format!("{API}/recipes"), 0, 100)?,
        "cprotect" => {
            let races: String = (62..=66).map(|r| format!("race%5B%24in%5D%5B%5D={r}&")).collect();
            pages(cle, &format!("{API}/monsters?{races}{}&lang=fr", &choix(&["id", "name", "race", "drops"])[1..]), 0, 100)?
        }
        "cjobs" => pages(cle, &format!("{API}/jobs"), 0, 100)?,
        "cskills" => pages(cle, &format!("{API}/skills"), 0, 100)?,
        "cbesti" => pages(cle, &format!("{API}/monsters?{}", &choix(&["id", "name", "img", "gfxId", "look", "isBoss", "isMiniBoss"])[1..]), 0, 100)?,
        "cpanotout" => pages(cle, &format!("{API}/item-sets?{}", &choix(&["id", "name", "items", "level"])[1..]), 0, 100)?,
        // Équipement : objets équipables (types d'objets listés par l'interface), effets, caractéristiques, bonus de panoplies
        "eobjets" => {
            let types: String = ids(reste).iter().map(|t| format!("typeId%5B%24in%5D%5B%5D={t}&")).collect();
            if types.is_empty() {
                return Err("Aucun type d'objet demandé".into());
            }
            let champs = choix(&[
                "id", "name", "typeId", "level", "img", "iconId", "itemSetId", "criterions", "effects",
                "apCost", "minRange", "range", "criticalHitProbability", "criticalHitBonus", "twoHanded",
            ]);
            pages(cle, &format!("{API}/items?{types}{}", &champs[1..]), 0, 100)?
        }
        "eeffets" => pages(cle, &format!("{API}/effects?{}", &choix(&["id", "description", "characteristic", "characteristicOperator", "category", "effectPowerRate"])[1..]), 0, 100)?,
        // runes de forgemagie (type d'objet 78) : ce qu'elles ajoutent, pour le guide de forgemagie
        "eruns" => pages(cle, &format!("{API}/items?typeId=78&{}", &choix(&["id", "name", "level", "img", "iconId", "effects"])[1..]), 0, 100)?,
        "ecarac" => pages(cle, &format!("{API}/characteristics?{}", &choix(&["id", "keyword", "name", "categoryId", "order", "visible"])[1..]), 0, 100)?,
        "epanos" => pages(cle, &format!("{API}/item-sets?{}", &choix(&["id", "name", "effects", "level"])[1..]), 0, 100)?,
        // Classes et sorts : classes, paires de sorts, puis tout ce que leurs effets citent (ids envoyés par l'interface)
        "kclasses" => pages(cle, &format!("{API}/breeds?{}", &choix(&["id", "shortName", "description", "gameplayDescription", "breedRoles", "complexity"])[1..]), 0, 50)?,
        "kroles" => pages(cle, &format!("{API}/breed-roles"), 0, 50)?,
        "ksorts" => pages(cle, &format!("{API}/spell-variants"), 0, 50)?,
        "keffets" => pages(cle, &format!("{API}/effects?{}", &choix(&["id", "description"])[1..]), 0, 100)?,
        "kniveaux" | "ksous" | "knoms" | "kmonstres" | "ketats" => {
            let (table, champ, suite) = match cle {
                "kniveaux" => ("spell-levels", "id", String::new()),
                "ksous" => ("spell-levels", "spellId", String::new()),
                "knoms" => ("spells", "id", choix(&["id", "name"])),
                "kmonstres" => ("monsters", "id", choix(&["id", "name"])),
                _ => ("spell-states", "id", choix(&["id", "name"])),
            };
            for lot in ids(reste).chunks(50) {
                let q: String = lot.iter().map(|i| format!("{champ}%5B%24in%5D%5B%5D={i}&")).collect();
                pages(cle, &format!("{API}/{table}?{}{suite}", q.trim_end_matches('&')), 0, 50)?;
            }
        }
        // Encyclopédie : listes complètes (objets, monstres, zones, succès), par grandes pages
        "gtypes" => pages(cle, &format!("{API}/item-types?{}", &choix(&["id", "name", "superTypeId"])[1..]), 0, 100)?,
        "gobjets" => {
            let champs = choix(&["id", "name", "typeId", "level", "iconId", "img", "description", "criterions"]);
            pages(cle, &format!("{API}/items?{}&lang=fr", &champs[1..]), 0, 100)?
        }
        "gmonstres" => {
            let champs = choix(&["id", "name", "race", "grades", "drops", "subareas", "gfxId", "isBoss", "isMiniBoss"]);
            pages(cle, &format!("{API}/monsters?{}&lang=fr", &champs[1..]), 0, 100)?
        }
        "graces" => pages(cle, &format!("{API}/monster-races?{}&lang=fr", &choix(&["id", "name"])[1..]), 0, 100)?,
        "gzones" => pages(cle, &format!("{API}/subareas?{}&lang=fr", &choix(&["id", "name", "dungeonId", "areaId", "level"])[1..]), 0, 100)?,
        "gaires" => pages(cle, &format!("{API}/areas?{}&lang=fr", &choix(&["id", "name"])[1..]), 0, 100)?,
        // entrée des donjons : leur carte d'entrée, puis les coordonnées de ces cartes (ids envoyés par l'interface)
        "gdonjons" => pages(cle, &format!("{API}/dungeons?{}&lang=fr", &choix(&["id", "entranceMapId", "exitMapId", "mapIds"])[1..]), 0, 50)?,
        // conditions de quelques succès (réponse lourde : petits lots)
        "gconditions" => {
            let champs = choix(&["id", "objectiveIds", "objectives"]);
            let lire = |lot: &[&str]| {
                let filtre: Vec<String> = lot.iter().map(|id| format!("id%5B%24in%5D%5B%5D={id}")).collect();
                importer_pages(agent, cle, &format!("{API}/achievements?{}{champs}", filtre.join("&")), 0, 15, envoyer)
            };
            // DofusDB échoue sur certains succès : le lot est alors repris un par un, sans ceux-là
            for lot in ids(reste).chunks(15) {
                if lire(lot).is_err() {
                    let recus = lot.iter().filter(|id| lire(std::slice::from_ref(*id)).is_ok()).count();
                    if recus == 0 {
                        return Err("conditions des succès illisibles".into());
                    }
                }
            }
        }
        "gcartes" | "qcartes" => {
            for lot in ids(reste).chunks(40) {
                let filtre: String = lot.iter().map(|id| format!("id%5B%24in%5D%5B%5D={id}&")).collect();
                pages(cle, &format!("{API}/map-positions?{filtre}{}", &choix(&["id", "posX", "posY", "subAreaId", "worldMap"])[1..]), 200, 50)?;
            }
        }
        // carte du monde : position de toutes les cartes du Monde des Douze (1) et d'Incarnam (2), environ 8 800
        "gmonde" => pages(
            cle,
            &format!(
                "{API}/map-positions?worldMap%5B%24gt%5D=0{}",
                choix(&["id", "posX", "posY", "subAreaId", "worldMap", "outdoor", "hasPriorityOnWorldmap"])
            ),
            20000,
            50,
        )?,
        // ressources récoltables de chaque carte (bois, céréales, minerais, plantes, poissons…), environ 3 800 cartes
        "grecoltes" => pages(cle, &format!("{API}/recoltable?{}", &choix(&["id", "quantities", "pos"])[1..]), 10000, 50)?,
        // noms des mondes (Monde des Douze, Incarnam, Souterrain d'Astrub, Srambad…)
        "gmondes" => pages(cle, &format!("{API}/worlds?{}&lang=fr", &choix(&["id", "name"])[1..]), 0, 50)?,
        // zaaps du jeu : repères « Zaap » de la carte du monde (46 repères)
        "gzaapsjeu" => pages(cle, &format!("{API}/hints?gfx=410&categoryId=9{}", choix(&["id", "mapId", "x", "y", "worldMapId", "subareaId"])), 500, 50)?,
        // carte du zaap associé à chaque sous-zone : sous-zones desservies et zaaps de sortie des dimensions
        "gzaaps" => pages(cle, &format!("{API}/subareas?associatedZaapMapId%5B%24gt%5D=0{}", choix(&["id", "associatedZaapMapId"])), 1000, 50)?,
        "gcats" => pages(cle, &format!("{API}/achievement-categories?{}&lang=fr", &choix(&["id", "name", "parentId", "order"])[1..]), 0, 100)?,
        "gsucces" => {
            let champs = choix(&["id", "name", "description", "categoryId", "level", "points", "order", "iconId", "img", "rewardIds", "rewards"]);
            pages(cle, &format!("{API}/achievements?{}&lang=fr", &champs[1..]), 0, 100)?
        }
        // quêtes d'alignement : Bonta (catégorie 9) et Brâkmar (10)
        "galign" => pages(cle, &format!("{API}/quests?categoryId%5B%24in%5D%5B%5D=9&categoryId%5B%24in%5D%5B%5D=10"), 400, 50)?,
        // listes d'identifiants, interrogées par lots
        "succes" | "defis" | "monstres" | "qsucces" | "quetes" | "qmonstres" | "qpnj" | "qobjets" | "avismon" | "avisss" | "msucces" | "mzones"
        | "crecettes" | "cdrops" | "cmonstres" | "aobjets" | "gpnj" => importer_ids(agent, cle, reste, envoyer)?,
        _ => return Err(format!("Import inconnu : {}", param.chars().take(60).collect::<String>())),
    }
    Ok(cle.to_string())
}

fn importer_ids(agent: &ureq::Agent, genre: &str, liste: &str, envoyer: &dyn Fn(String)) -> Result<(), String> {
    let point = match genre {
        "succes" | "qsucces" | "msucces" => "achievements",
        "defis" => "challenges",
        "quetes" => "quests",
        "qpnj" | "gpnj" => "npcs",
        "qobjets" | "crecettes" | "cdrops" | "aobjets" => "items",
        "avisss" | "mzones" => "subareas",
        _ => "monsters",
    };
    let champs = match genre {
        "avismon" => choix(&["id", "name", "drops", "subareas", "img", "gfxId", "look"]) + "&lang=fr",
        "avisss" => choix(&["id", "name"]) + "&lang=fr",
        "mzones" => choix(&["id", "name", "dungeonId"]) + "&lang=fr",
        "aobjets" => choix(&["id", "iconId", "img"]),
        "cdrops" => choix(&["id", "dropMonsterIds"]),
        "monstres" | "qmonstres" | "qpnj" | "gpnj" => choix(&["id", "name"]),
        "cmonstres" => choix(&["id", "name", "drops", "img", "gfxId", "look", "isBoss", "isMiniBoss"]) + "&lang=fr",
        _ => String::new(),
    };
    let ids = ids(liste);
    if genre == "crecettes" {
        // une recette à la fois, retrouvée par l'identifiant de l'objet fabriqué
        for id in ids {
            importer_pages(agent, genre, &format!("{API}/recipes?resultId={id}"), 0, 50, envoyer)?;
        }
        return Ok(());
    }
    // les succès de monstres embarquent les fiches de monstres : lots plus petits
    let taille = if genre == "msucces" { 10 } else { 40 };
    for lot in ids.chunks(taille) {
        let filtre: Vec<String> = lot.iter().map(|id| format!("id%5B%24in%5D%5B%5D={id}")).collect();
        importer_pages(agent, genre, &format!("{API}/{point}?{}{champs}", filtre.join("&")), 0, 50, envoyer)?;
    }
    Ok(())
}
