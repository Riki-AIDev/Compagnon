//! Accès en ligne : Almanax, relais de Compagnon (annonces, atelier partagé, éditeurs de la carte).

use std::time::Duration;

use serde_json::{json, Value};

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

// ── Almanax ──────────────────────────────────────────────

/// Offrande d'un jour (date « AAAA-MM-JJ »), donnée par Dofusdude ; « null » si rien n'a répondu.
pub fn almanax(agent: &ureq::Agent, date: &str, langue: &str) -> String {
    let p: Vec<&str> = date.split('-').collect();
    let valide = p.len() == 3
        && [4, 2, 2].iter().zip(&p).all(|(n, s)| s.len() == *n && s.chars().all(|c| c.is_ascii_digit()));
    if !valide {
        return "null".into();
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

/// Prix publiés par les éditeurs pour un serveur de jeu, depuis une date (« salar 1766900000000 ») → message « prix-liste ». Rien d'autre n'est transmis.
pub fn liste_prix(agent: &ureq::Agent, param: &str) -> String {
    let adresse = relais();
    let (serveur, depuis) = param.split_once(' ').unwrap_or((param, "0"));
    let valide = !adresse.is_empty() && (2..=40).contains(&serveur.len()) && serveur.chars().all(|c| c.is_ascii_lowercase() || c.is_ascii_digit());
    let page = depuis.parse::<u64>().ok().filter(|_| valide).and_then(|d| http_get(agent, &format!("{adresse}/prix?serveur={serveur}&depuis={d}")).ok());
    let v = page.and_then(|p| serde_json::from_str::<Value>(&p).ok()).filter(|v| v["prix"].is_array() && v["maj"].is_u64());
    json!({ "type": "prix-liste", "serveur": serveur, "ok": v.is_some(), "maj": v.as_ref().map(|v| v["maj"].clone()), "prix": v.map(|v| v["prix"].clone()) }).to_string()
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
    if !matches!(action, "entrer" | "envoyer" | "ajouter" | "retirer" | "prix") || !donnee.starts_with('{') {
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

/// « x,y,direction » (direction : 0 est, 2 sud, 4 ouest, 6 nord).
pub fn lire_chasse(param: &str) -> Option<(i32, i32, u8)> {
    let p: Vec<&str> = param.split(',').collect();
    match p[..] {
        [x, y, d] => Some((x.parse().ok()?, y.parse().ok()?, d.parse().ok().filter(|d| *d <= 7)?)),
        _ => None,
    }
}

