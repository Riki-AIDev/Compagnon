//! Dossier de données de Compagnon : emplacement, reprise de l'ancienne version AutoHotkey,
//! écriture sûre des fichiers, journal des erreurs, réglages (.ini) et sauvegardes datées.

use std::fs;
use std::io::Write;
use std::path::{Path, PathBuf};

use chrono::Local;
use ini::Ini;

/// Tous les fichiers de Compagnon, rangés dans un seul dossier (comme le dossier data\ de la version AutoHotkey).
pub struct Chemins {
    pub data: PathBuf,
    pub etat: PathBuf,
    pub reglages: PathBuf,
    pub donjons: PathBuf,
    pub quetes: PathBuf,
    pub recettes: PathBuf,
    pub equipements: PathBuf,
    pub encyclopedie: PathBuf,
    pub classes: PathBuf,
    pub historique: PathBuf,
    pub sauvegardes: PathBuf,
    pub journal_erreurs: PathBuf,
}

impl Chemins {
    pub fn depuis(data: PathBuf) -> Self {
        Chemins {
            etat: data.join("journal.json"),
            reglages: data.join("reglages.ini"),
            donjons: data.join("donjons.json"),
            quetes: data.join("quetes.json"),
            recettes: data.join("recettes.json"),
            equipements: data.join("equipements.json"),
            encyclopedie: data.join("encyclopedie.json"),
            classes: data.join("classes.json"),
            historique: data.join("historique.jsonl"),
            sauvegardes: data.join("sauvegardes"),
            journal_erreurs: data.join("journal-erreurs.log"),
            data,
        }
    }
}

/// Dossier de données : la variable COMPAGNON_DATA s'il y en a une (tests), sinon %APPDATA%\Compagnon.
pub fn dossier_data(appdata: Option<PathBuf>) -> PathBuf {
    if let Some(d) = std::env::var_os("COMPAGNON_DATA") {
        return PathBuf::from(d);
    }
    appdata
        .unwrap_or_else(|| std::env::current_dir().unwrap_or_default())
        .join("Compagnon")
}

/// Dossier data\ de l'ancienne version AutoHotkey : variable COMPAGNON_ANCIEN, sinon un dossier parent
/// du programme qui contient Journal.ahk (cas du développement, le programme étant dans src-tauri\target).
pub fn ancien_dossier() -> Option<PathBuf> {
    if let Some(d) = std::env::var_os("COMPAGNON_ANCIEN") {
        let p = PathBuf::from(d);
        return p.is_dir().then_some(p);
    }
    let exe = std::env::current_exe().ok()?;
    exe.ancestors()
        .find(|p| p.join("Journal.ahk").is_file() && p.join("data").is_dir())
        .map(|p| p.join("data"))
}

/// Au premier lancement, copie la progression de la version AutoHotkey. L'ancien dossier n'est jamais modifié.
pub fn reprendre_ancienne_version(c: &Chemins) -> Option<String> {
    if c.etat.exists() || c.reglages.exists() {
        return None;
    }
    let ancien = ancien_dossier()?;
    if ancien == c.data {
        return None;
    }
    let copies = copier_depuis(c, &ancien);
    Some(format!(
        "Reprise de l'ancienne version : {copies} fichier(s) copié(s) depuis {}",
        ancien.display()
    ))
}

/// Lit un fichier texte UTF-8 ou UTF-16 (les .ini écrits par AutoHotkey sont en UTF-16), sans marque d'ordre.
pub fn lire_texte(chemin: &Path) -> Option<String> {
    let octets = fs::read(chemin).ok()?;
    let texte = if octets.starts_with(&[0xFF, 0xFE]) {
        let mots: Vec<u16> = octets[2..]
            .chunks_exact(2)
            .map(|p| u16::from_le_bytes([p[0], p[1]]))
            .collect();
        String::from_utf16_lossy(&mots)
    } else {
        String::from_utf8_lossy(&octets).into_owned()
    };
    Some(texte.trim_start_matches('\u{FEFF}').to_string())
}

/// Contenu d'un fichier JSON tel quel s'il commence bien par « { », sinon « null ».
pub fn json_brut(chemin: &Path) -> String {
    match lire_texte(chemin) {
        Some(t) if t.trim_start().starts_with('{') => t.trim().to_string(),
        _ => "null".to_string(),
    }
}

/// Historique complet : une activité par ligne (objet JSON), les plus récentes à la fin.
pub fn lire_historique(c: &Chemins) -> String {
    lire_texte(&c.historique).unwrap_or_default()
}

/// Ajoute des lignes à l'historique, sans jamais réécrire les précédentes. Seuls des objets JSON d'une taille raisonnable y entrent.
pub fn ajouter_historique(c: &Chemins, lignes: &str) -> std::io::Result<()> {
    let bonnes: String = lignes
        .lines()
        .filter(|l| l.len() <= 4000 && serde_json::from_str::<serde_json::Value>(l).is_ok_and(|v| v.is_object()))
        .map(|l| format!("{l}\n"))
        .collect();
    fs::OpenOptions::new().create(true).append(true).open(&c.historique)?.write_all(bonnes.as_bytes())
}

/// Écriture sûre : fichier temporaire, copie .bak de l'ancien, puis remplacement.
pub fn ecrire_atomique(chemin: &Path, contenu: &str) -> std::io::Result<()> {
    let tmp = chemin.with_extension(ext_plus(chemin, "tmp"));
    {
        let mut f = fs::File::create(&tmp)?;
        f.write_all(contenu.as_bytes())?;
        f.sync_all()?;
    }
    if chemin.exists() {
        fs::copy(chemin, chemin.with_extension(ext_plus(chemin, "bak")))?;
    }
    fs::rename(&tmp, chemin)
}

fn ext_plus(chemin: &Path, ajout: &str) -> String {
    match chemin.extension() {
        Some(e) => format!("{}.{ajout}", e.to_string_lossy()),
        None => ajout.to_string(),
    }
}

/// Ajoute une ligne datée au journal des erreurs (renommé en .ancien au-delà de 300 Ko).
pub fn journaliser(c: &Chemins, texte: &str) {
    if fs::metadata(&c.journal_erreurs).map(|m| m.len() > 300_000).unwrap_or(false) {
        let _ = fs::rename(&c.journal_erreurs, c.journal_erreurs.with_extension("log.ancien"));
    }
    if let Ok(mut f) = fs::OpenOptions::new().create(true).append(true).open(&c.journal_erreurs) {
        let _ = writeln!(f, "{}  {}", Local::now().format("%Y-%m-%d %H:%M:%S"), texte);
    }
}

// ── Réglages ─────────────────────────────────────────────

pub fn lire_reglages(c: &Chemins) -> Ini {
    lire_texte(&c.reglages)
        .and_then(|t| Ini::load_from_str(&t).ok())
        .unwrap_or_default()
}

pub fn reglage(ini: &Ini, section: &str, cle: &str, defaut: &str) -> String {
    ini.get_from(Some(section), cle).unwrap_or(defaut).trim().to_string()
}

pub fn ecrire_reglage(c: &Chemins, section: &str, cle: &str, valeur: &str) -> Result<(), String> {
    let mut ini = lire_reglages(c);
    ini.with_section(Some(section)).set(cle, valeur);
    let mut sortie = Vec::new();
    ini.write_to(&mut sortie).map_err(|e| e.to_string())?;
    ecrire_atomique(&c.reglages, &String::from_utf8_lossy(&sortie)).map_err(|e| e.to_string())
}

pub fn creer_reglages_par_defaut(c: &Chemins) {
    if c.reglages.exists() {
        return;
    }
    let mut ini = Ini::new();
    ini.with_section(Some("resets"))
        .set("quotidien", "07:00")
        .set("hebdo_jour", "2") // 0 = dimanche, 1 = lundi, 2 = mardi … 6 = samedi
        .set("hebdo_heure", "10:00");
    ini.with_section(Some("almanax"))
        .set("heure", "00:00")
        .set("langue", "fr");
    let _ = ini.write_to_file(&c.reglages);
}

/// Garde seulement les caractères autorisés (les réglages sont injectés tels quels dans du JSON).
pub fn filtrer(texte: &str, garder: impl Fn(char) -> bool) -> String {
    texte.chars().filter(|&ch| garder(ch)).collect()
}

// ── Sauvegardes ──────────────────────────────────────────

/// Une copie de la progression au premier lancement de chaque jour (14 jours gardés).
pub fn sauvegarde_du_jour(c: &Chemins) {
    let taille = fs::metadata(&c.etat).map(|m| m.len()).unwrap_or(0);
    if taille < 50 {
        return;
    }
    let _ = fs::create_dir_all(&c.sauvegardes);
    let cible = c
        .sauvegardes
        .join(format!("journal-{}.json", Local::now().format("%Y-%m-%d")));
    if !cible.exists() {
        if let Err(e) = fs::copy(&c.etat, &cible) {
            journaliser(c, &format!("Copie automatique impossible : {e}"));
        }
    }
    elaguer(c, |n| n.starts_with("journal-") && n.len() == "journal-2026-01-01.json".len(), 14);
}

/// Supprime les plus anciennes copies d'un même type au-delà de « garder » (la date dans le nom donne l'ordre).
pub fn elaguer(c: &Chemins, motif: impl Fn(&str) -> bool, garder: usize) {
    let Ok(liste) = fs::read_dir(&c.sauvegardes) else { return };
    let mut noms: Vec<String> = liste
        .flatten()
        .map(|f| f.file_name().to_string_lossy().into_owned())
        .filter(|n| n.ends_with(".json") && motif(n))
        .collect();
    noms.sort();
    if noms.len() > garder {
        for n in &noms[..noms.len() - garder] {
            let _ = fs::remove_file(c.sauvegardes.join(n));
        }
    }
}

/// Met de côté la progression actuelle juste avant qu'une restauration la remplace (5 copies gardées).
pub fn copie_de_securite(c: &Chemins) {
    if !c.etat.exists() {
        return;
    }
    let _ = fs::create_dir_all(&c.sauvegardes);
    let cible = c.sauvegardes.join(format!(
        "avant-restauration-{}.json",
        Local::now().format("%Y%m%d-%H%M%S")
    ));
    if let Err(e) = fs::copy(&c.etat, cible) {
        journaliser(c, &format!("Copie de sécurité impossible : {e}"));
    }
    elaguer(c, |n| n.starts_with("avant-restauration-"), 5);
}

pub fn liste_sauvegardes(c: &Chemins) -> serde_json::Value {
    let mut liste = Vec::new();
    if let Ok(entrees) = fs::read_dir(&c.sauvegardes) {
        for f in entrees.flatten() {
            let nom = f.file_name().to_string_lossy().into_owned();
            let Ok(m) = f.metadata() else { continue };
            if !m.is_file() || !nom.ends_with(".json") {
                continue;
            }
            let date = m
                .modified()
                .map(|t| chrono::DateTime::<Local>::from(t).format("%Y-%m-%d %H:%M").to_string())
                .unwrap_or_default();
            liste.push(serde_json::json!({ "nom": nom, "octets": m.len(), "date": date }));
        }
    }
    let journal = fs::metadata(&c.journal_erreurs).map(|m| m.len()).unwrap_or(0);
    serde_json::json!({ "type": "sauvegardes", "liste": liste, "journal": journal })
}

/// Lit une sauvegarde du dossier sauvegardes\ (jamais un autre chemin) pour la confier à l'interface.
pub fn lire_sauvegarde(c: &Chemins, nom: &str) -> Result<serde_json::Value, String> {
    let valide = nom.ends_with(".json")
        && nom.len() > 5
        && nom[..nom.len() - 5]
            .chars()
            .all(|ch| ch.is_ascii_alphanumeric() || ch == '_' || ch == '-');
    if !valide {
        return Err("Nom de sauvegarde invalide.".into());
    }
    let chemin = c.sauvegardes.join(nom);
    let taille = fs::metadata(&chemin)
        .map_err(|_| format!("Sauvegarde introuvable : {nom}"))?
        .len();
    if taille > 40_000_000 {
        return Err("Fichier trop volumineux pour une sauvegarde Compagnon.".into());
    }
    let contenu = lire_texte(&chemin).unwrap_or_default();
    let contenu = contenu.trim();
    if !contenu.starts_with('{') {
        return Err("Ce fichier n'est pas une sauvegarde Compagnon.".into());
    }
    Ok(serde_json::json!({ "type": "restauration", "nom": nom, "contenu": contenu }))
}

/// Copie les fichiers de progression d'un ancien dossier data\ (sans jamais le modifier). Renvoie le nombre de fichiers copiés.
pub fn copier_depuis(c: &Chemins, ancien: &Path) -> usize {
    let mut copies = 0;
    for nom in ["journal.json", "reglages.ini", "donjons.json", "quetes.json", "recettes.json"] {
        let source = ancien.join(nom);
        if source.is_file() && fs::copy(&source, c.data.join(nom)).is_ok() {
            copies += 1;
        }
    }
    if let Ok(liste) = fs::read_dir(ancien.join("sauvegardes")) {
        let _ = fs::create_dir_all(&c.sauvegardes);
        for f in liste.flatten() {
            if f.path().is_file() {
                let _ = fs::copy(f.path(), c.sauvegardes.join(f.file_name()));
            }
        }
    }
    copies
}

#[cfg(test)]
mod tests_historique {
    #[test]
    fn l_historique_ne_fait_qu_ajouter() {
        let dossier = std::env::temp_dir().join(format!("compagnon-historique-{}", std::process::id()));
        std::fs::create_dir_all(&dossier).unwrap();
        let c = super::Chemins::depuis(dossier.clone());
        assert_eq!(super::lire_historique(&c), "");
        super::ajouter_historique(&c, r#"{"t":1,"g":"quete","n":"Été"}"#).unwrap();
        super::ajouter_historique(&c, "pas du json\n[1]\n{\"t\":2}").unwrap();
        assert_eq!(super::lire_historique(&c), "{\"t\":1,\"g\":\"quete\",\"n\":\"Été\"}\n{\"t\":2}\n");
        let _ = std::fs::remove_dir_all(dossier);
    }
}
