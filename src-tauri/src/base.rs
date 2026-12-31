//! Données du jeu : petites tables compressées préparées par `donnees/` (dofusdude, cartes du jeu), publiées dans la Release « donnees » du dépôt,
//! gardées dans le dossier `base` des données de Compagnon. Une table = une fiche par ligne (« id<tabulation>JSON »).

use std::collections::{HashMap, HashSet};
use std::io::Read;
use std::path::PathBuf;
use std::sync::{Arc, Mutex};
use std::time::{Duration, Instant};

use serde_json::{json, Value};
use sha2::{Digest, Sha256};

const ADRESSE: &str = "https://github.com/Riki-AIDev/Compagnon/releases/download/donnees";
/// Le sommaire (versions des tables) n'est redemandé qu'après ce délai.
const FRAICHEUR: Duration = Duration::from_secs(600);
const PAGE: usize = 400;

pub struct Base {
    dossier: PathBuf,
    http: ureq::Agent,
    sommaire: Mutex<Option<(Instant, Value)>>,
    chasse: Mutex<Option<Arc<Chasse>>>,
}

/// Indices et passages particuliers de chaque position du Monde des Douze.
type Chasse = HashMap<(i32, i32), Value>;

fn dossier_essai() -> Option<PathBuf> {
    cfg!(debug_assertions).then(|| std::env::var_os("COMPAGNON_DONNEES")).flatten().map(PathBuf::from)
}

fn empreinte(octets: &[u8]) -> String {
    Sha256::digest(octets).iter().map(|b| format!("{b:02x}")).collect()
}

fn decompresser(octets: &[u8]) -> Result<String, String> {
    let mut t = String::new();
    flate2::read::GzDecoder::new(octets).read_to_string(&mut t).map_err(|e| format!("Table illisible : {e}"))?;
    Ok(t)
}

/// Écrit un fichier d'un coup (temporaire puis renommage).
pub fn poser(chemin: &std::path::Path, octets: &[u8]) -> std::io::Result<()> {
    if let Some(d) = chemin.parent() {
        std::fs::create_dir_all(d)?;
    }
    let tmp = chemin.with_extension(format!("{:?}.tmp", std::thread::current().id()).replace(['(', ')'], ""));
    std::fs::write(&tmp, octets).and_then(|_| std::fs::rename(&tmp, chemin)).inspect_err(|_| {
        let _ = std::fs::remove_file(&tmp);
    })
}

impl Base {
    pub fn nouvelle(dossier: PathBuf, http: ureq::Agent) -> Self {
        Self { dossier, http, sommaire: Mutex::new(None), chasse: Mutex::new(None) }
    }

    fn telecharger(&self, nom: &str) -> Result<Vec<u8>, String> {
        if let Some(d) = dossier_essai() {
            return std::fs::read(d.join(nom)).map_err(|e| format!("{nom} : {e}"));
        }
        let r = self.http.get(&format!("{ADRESSE}/{nom}")).call().map_err(|e| match e {
            ureq::Error::Status(code, _) => format!("HTTP {code} sur les données du jeu ({nom})"),
            ureq::Error::Transport(t) => format!("Connexion impossible ({t})"),
        })?;
        let mut o = Vec::new();
        r.into_reader().take(60_000_000).read_to_end(&mut o).map_err(|e| format!("Lecture de {nom} impossible : {e}"))?;
        Ok(o)
    }

    /// Sommaire en ligne ; sans connexion, celui du dernier téléchargement (retenté à la demande suivante).
    fn sommaire(&self) -> Result<Value, String> {
        let mut garde = self.sommaire.lock().unwrap();
        if let Some((quand, v)) = garde.as_ref().filter(|(q, _)| q.elapsed() < FRAICHEUR) {
            let _ = quand;
            return Ok(v.clone());
        }
        let local = self.dossier.join("sommaire.json");
        let lire = |o: &[u8]| serde_json::from_slice::<Value>(o).ok().filter(|v| v["tables"].is_object());
        let distant = self.telecharger("sommaire.json").and_then(|o| lire(&o).map(|v| (o, v)).ok_or_else(|| "Sommaire des données illisible".into()));
        match distant {
            Ok((o, v)) => {
                let _ = poser(&local, &o);
                *garde = Some((Instant::now(), v.clone()));
                Ok(v)
            }
            Err(e) => std::fs::read(&local).ok().and_then(|o| lire(&o)).ok_or(e),
        }
    }

    /// Dates des événements du jeu, relues à chaque démarrage ; sans connexion, la dernière copie.
    pub fn evenements(&self) -> Result<Value, String> {
        let local = self.dossier.join("evenements.json");
        let lire = |o: &[u8]| serde_json::from_slice::<Value>(o).ok().filter(|v| v["dates"].is_array());
        match self.telecharger("evenements.json").and_then(|o| lire(&o).map(|v| (o, v)).ok_or_else(|| "fichier illisible".into())) {
            Ok((o, v)) => {
                let _ = poser(&local, &o);
                Ok(v)
            }
            Err(e) => std::fs::read(&local).ok().and_then(|o| lire(&o)).ok_or(e),
        }
    }

    /// Texte d'une table : la copie du PC si son empreinte est la bonne, sinon téléchargée puis vérifiée. Sans connexion, l'ancienne copie sert encore.
    fn table(&self, nom: &str) -> Result<String, String> {
        let fichier = format!("{nom}.jsonl.gz");
        let local = std::fs::read(self.dossier.join(&fichier)).ok();
        let s = match self.sommaire() {
            Ok(s) => s,
            Err(e) => return local.map_or(Err(e), |o| decompresser(&o)),
        };
        let voulue = s["tables"][nom]["sha256"].as_str().ok_or_else(|| format!("Table inconnue : {nom}"))?;
        if let Some(o) = local.as_ref().filter(|o| empreinte(o) == voulue) {
            return decompresser(o);
        }
        match self.telecharger(&fichier) {
            Ok(o) if empreinte(&o) == voulue => {
                poser(&self.dossier.join(&fichier), &o).map_err(|e| format!("{fichier} non enregistré : {e}"))?;
                decompresser(&o)
            }
            // le sommaire a changé entre-temps, ou le fichier est abîmé : rien n'est enregistré, le sommaire sera relu
            Ok(_) => {
                *self.sommaire.lock().unwrap() = None;
                Err(format!("Données reçues incomplètes ({nom}) : réessaie dans un instant"))
            }
            Err(e) => local.map_or(Err(e), |o| decompresser(&o)),
        }
    }

    /// Lance l'import demandé par « importer:<genre>[:<liste>] » : même format de pages qu'avant pour l'interface. Renvoie le genre (pour import-fin).
    pub fn importer(&self, param: &str, envoyer: &dyn Fn(String)) -> Result<String, String> {
        let (genre, reste) = param.split_once(':').unwrap_or((param, ""));
        let (table, filtre) = source(genre, reste).ok_or_else(|| format!("Import inconnu : {}", param.chars().take(60).collect::<String>()))?;
        let texte = self.table(table)?;
        let lignes: Vec<&str> = texte.lines().filter_map(|l| l.split_once('\t')).filter(|(id, j)| filtre.garde(id, j)).map(|(_, j)| j).collect();
        let genre = match genre {
            "crexact" => "crecherche",
            "cpanoexact" => "cpanoplies",
            g => g,
        };
        let pages: Vec<&[&str]> = if lignes.is_empty() { vec![&[]] } else { lignes.chunks(PAGE).collect() };
        for (k, p) in pages.iter().enumerate() {
            envoyer(format!(
                r#"{{"type":"import","genre":"{genre}","page":{{"total":{},"limit":{PAGE},"skip":{},"data":[{}]}}}}"#,
                lignes.len(),
                k * PAGE,
                p.join(",")
            ));
        }
        Ok(genre.to_string())
    }

    /// Dialogues d'une quête, étape par étape ; déduits des numéros de texte voisins (donnees/convertir.mjs), pas une donnée du jeu.
    pub fn dialogues(&self, id: u32) -> Result<Value, String> {
        let texte = self.table("dialogues")?;
        let debut = format!("{id}\t");
        let fiche = texte.lines().find_map(|l| l.strip_prefix(&debut)).map(serde_json::from_str::<Value>).transpose().map_err(|_| "Dialogues illisibles")?;
        let f = fiche.unwrap_or_else(|| json!({}));
        Ok(json!({ "type": "quete-dialogues", "id": id, "etapes": f["etapes"], "objectifs": f["objectifs"], "livres": f["livres"], "paroles": f["paroles"] }))
    }

    /// Cartes à indices depuis une position, dans une direction (0 est, 2 sud, 4 ouest, 6 nord), dix cartes au plus.
    pub fn chasse(&self, x: i32, y: i32, dir: u8) -> Result<Value, String> {
        let table = {
            let mut garde = self.chasse.lock().unwrap();
            match garde.as_ref() {
                Some(t) => t.clone(),
                None => {
                    let t = Arc::new(lire_chasse(&self.table("chasse")?));
                    *garde = Some(t.clone());
                    t
                }
            }
        };
        Ok(cartes_chasse(&table, x, y, dir))
    }

    /// Version du jeu dont viennent les données (vide si aucune).
    pub fn version(&self) -> String {
        self.sommaire().ok().and_then(|s| s["version"].as_str().map(String::from)).unwrap_or_default()
    }
}

fn position(v: &Value) -> Option<(i32, i32)> {
    Some((v[0].as_i64()? as i32, v[1].as_i64()? as i32))
}

fn lire_chasse(texte: &str) -> Chasse {
    texte.lines().filter_map(|l| serde_json::from_str::<Value>(l.split_once('\t')?.1).ok()).filter_map(|v| Some((position(&v["p"])?, v))).collect()
}

/// De carte en carte : la voisine, sauf aux passages particuliers (« s ») ; on s'arrête au bord du monde.
fn cartes_chasse(table: &Chasse, x: i32, y: i32, dir: u8) -> Value {
    let (dx, dy) = match dir {
        0 => (1, 0),
        2 => (0, 1),
        4 => (-1, 0),
        6 => (0, -1),
        _ => return json!([]),
    };
    let (mut p, mut r) = ((x, y), Vec::new());
    for n in 1..=10 {
        p = table.get(&p).and_then(|c| position(&c["s"][dir.to_string()])).unwrap_or((p.0 + dx, p.1 + dy));
        let Some(c) = table.get(&p) else { break };
        let pois: Vec<Value> = c["i"].as_array().into_iter().flatten().map(|i| json!({ "name": { "fr": i } })).collect();
        if !pois.is_empty() {
            r.push(json!({ "posX": p.0, "posY": p.1, "distance": n, "pois": pois }));
        }
    }
    Value::Array(r)
}

// ── Quelle table pour quel import, et quelles fiches ─────

enum Filtre {
    Tout,
    Ids(HashSet<String>),
    /// un champ numérique de la fiche est dans la liste
    Champ(&'static str, HashSet<i64>),
    Positif(&'static str),
    Vrai(&'static str),
    /// le nom (champ donné) contient ce texte, ou lui est égal
    Nom(&'static str, Vec<String>, bool),
    Butin(HashSet<i64>),
}

impl Filtre {
    fn garde(&self, id: &str, texte: &str) -> bool {
        let fiche = || serde_json::from_str::<Value>(texte).unwrap_or(Value::Null);
        match self {
            Filtre::Tout => true,
            Filtre::Ids(l) => l.contains(id),
            Filtre::Champ(c, l) => fiche()[*c].as_i64().is_some_and(|n| l.contains(&n)),
            Filtre::Positif(c) => fiche()[*c].as_i64().is_some_and(|n| n > 0),
            Filtre::Vrai(c) => fiche()[*c].as_bool() == Some(true),
            Filtre::Nom(c, l, exact) => {
                let n = simple(fiche()[*c]["fr"].as_str().unwrap_or(""));
                l.iter().any(|t| if *exact { n == *t } else { n.contains(t.as_str()) })
            }
            Filtre::Butin(l) => fiche()["drops"].as_array().into_iter().flatten().any(|d| d["objectId"].as_i64().is_some_and(|i| l.contains(&i))),
        }
    }
}

/// Texte comparable : minuscules, sans accents, apostrophes droites, espaces simples.
fn simple(s: &str) -> String {
    let t: String = s
        .to_lowercase()
        .chars()
        .map(|c| match c {
            'à' | 'â' | 'ä' => 'a',
            'é' | 'è' | 'ê' | 'ë' => 'e',
            'î' | 'ï' => 'i',
            'ô' | 'ö' => 'o',
            'ù' | 'û' | 'ü' => 'u',
            'ç' => 'c',
            '’' => '\'',
            c => c,
        })
        .collect();
    t.replace('œ', "oe").split_whitespace().collect::<Vec<_>>().join(" ")
}

fn source(genre: &str, reste: &str) -> Option<(&'static str, Filtre)> {
    use Filtre::*;
    let numeros = || reste.split(',').filter_map(|s| s.trim().parse::<i64>().ok()).collect::<HashSet<_>>();
    let ids = || Ids(numeros().iter().map(i64::to_string).collect());
    let noms = || reste.split('|').map(|s| simple(&crate::percent_decode(s))).filter(|s| !s.is_empty()).collect::<Vec<_>>();
    Some(match genre {
        "donjons" | "gdonjons" => ("donjons", Tout),
        "repetables" => ("quetes", Positif("repeatType")),
        "qtout" => ("quetes", Tout),
        "quetes" => ("quetes", ids()),
        // quêtes d'alignement : Bonta (catégorie 9) et Brâkmar (10)
        "galign" => ("quetes", Champ("categoryId", [9, 10].into())),
        "categories" | "gcats" => ("categories-succes", Tout),
        "gsucces" => ("succes", Tout),
        "succes" | "qsucces" | "msucces" | "gconditions" => ("succes", ids()),
        "defis" => ("defis", ids()),
        "qzones" | "gzones" => ("sous-zones", Tout),
        "avisss" | "mzones" => ("sous-zones", ids()),
        "gzaaps" => ("sous-zones", Positif("associatedZaapMapId")),
        "qaires" | "gaires" => ("zones", Tout),
        "avismap" => ("objets", Positif("startLegendaryTreasureHunt")),
        "avisfrag" => ("objets", Champ("typeId", [175].into())),
        "gobjets" => ("objets", Tout),
        "qobjets" | "cdrops" => ("objets", ids()),
        "avisbounty" => ("monstres", Vrai("isBounty")),
        "avisslug" | "avisnom" => ("monstres", Nom("name", noms(), true)),
        "avisdrop" => ("monstres", Butin(numeros())),
        "cbesti" | "gmonstres" => ("monstres", Tout),
        // protecteurs de ressources
        "cprotect" => ("monstres", Champ("race", (62..=66).collect())),
        "avismon" | "monstres" | "qmonstres" | "cmonstres" | "kmonstres" => ("monstres", ids()),
        "qpnj" | "gpnj" => ("pnj", ids()),
        "qcartes" | "gcartes" => ("cartes", ids()),
        "gmonde" => ("cartes", Positif("worldMap")),
        "gmondes" => ("mondes", Tout),
        "gzaapsjeu" => ("zaaps", Tout),
        "grecoltes" => ("recoltes", Tout),
        "gpassages" => ("passages", Tout),
        "galmanax" => ("almanax", Tout),
        "gtitres" => ("titres", Tout),
        // challenges ordinaires des combats (catégorie 1), sans ceux des succès de donjon
        "gdefis" => ("defis", Champ("categoryId", [1].into())),
        "crtout" => ("recettes", Tout),
        "crecettes" => ("recettes", ids()),
        "crecherche" | "crexact" => ("recettes", Nom("resultName", noms(), genre == "crexact")),
        "cpanotout" | "epanos" => ("panoplies", Tout),
        "cpanoplies" | "cpanoexact" => ("panoplies", Nom("name", noms(), genre == "cpanoexact")),
        "cjobs" => ("metiers", Tout),
        "cskills" => ("competences", Tout),
        "eobjets" => ("equipements", Champ("typeId", numeros())),
        // runes de forgemagie : type d'objet 78
        "eruns" => ("equipements", Champ("typeId", [78].into())),
        "eeffets" | "keffets" => ("effets", Tout),
        "ecarac" => ("caracteristiques", Tout),
        "graces" => ("races", Tout),
        "gtypes" => ("types", Tout),
        "kclasses" => ("classes", Tout),
        "kroles" => ("roles", Tout),
        "ksorts" => ("paires-sorts", Tout),
        "kniveaux" => ("niveaux-sorts", ids()),
        "ksous" => ("niveaux-sorts", Champ("spellId", numeros())),
        "knoms" => ("sorts", ids()),
        "ketats" => ("etats", ids()),
        _ => return None,
    })
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn chaque_filtre() {
        let garde = |g: &str, r: &str, id: &str, j: &str| source(g, r).unwrap().1.garde(id, j);
        assert!(garde("quetes", "12, 13", "13", "{}") && !garde("quetes", "12,13", "1", "{}"));
        assert!(garde("crecherche", "Ep%C3%A9e", "1", r#"{"resultName":{"fr":"Grande Épée"}}"#));
        assert!(!garde("crexact", "Ep%C3%A9e", "1", r#"{"resultName":{"fr":"Grande Épée"}}"#));
        assert!(garde("avisslug", "autre|l%27oeuf", "1", r#"{"name":{"fr":"L’Œuf"}}"#));
        assert!(garde("avisdrop", "5", "1", r#"{"drops":[{"objectId":4},{"objectId":5}]}"#));
        assert!(garde("cprotect", "1", "1", r#"{"race":66}"#) && !garde("cprotect", "1", "1", r#"{"race":67}"#));
        assert!(garde("repetables", "", "1", r#"{"repeatType":1}"#) && !garde("repetables", "", "1", r#"{"repeatType":0}"#));
        assert!(source("inconnu", "").is_none());
    }

    #[test]
    fn chasse_de_carte_en_carte() {
        let t = lire_chasse("1\t{\"p\":[1,0],\"i\":[]}\n2\t{\"p\":[2,0],\"i\":[\"Cairn\"],\"s\":{\"0\":[4,0]}}\n3\t{\"p\":[4,0],\"i\":[\"Rose noire\"]}\n4\t{\"p\":[3,0],\"i\":[\"Sautée\"]}");
        let r = cartes_chasse(&t, 0, 0, 0);
        assert_eq!(r.as_array().unwrap().iter().map(|c| (c["posX"].as_i64().unwrap(), c["distance"].as_i64().unwrap())).collect::<Vec<_>>(), [(2, 2), (4, 3)]);
        assert_eq!(r[0]["pois"][0]["name"]["fr"], "Cairn");
        assert_eq!(cartes_chasse(&t, 9, 9, 6), json!([]), "bord du monde");
    }
}
