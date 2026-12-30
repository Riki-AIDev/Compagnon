//! Fichiers choisis par l'utilisateur (export et import de la progression) et journal des erreurs.
//! Les boîtes de dialogue bloquent : à appeler hors du fil principal.

use std::path::{Path, PathBuf};

use chrono::Local;
use serde_json::json;
use tauri::{AppHandle, Manager};
use tauri_plugin_clipboard_manager::ClipboardExt;
use tauri_plugin_dialog::DialogExt;

use crate::{donnees, Appli};

fn bureau(app: &AppHandle) -> PathBuf {
    app.path().desktop_dir().unwrap_or_default()
}

fn choisir_destination(app: &AppHandle, titre: &str, filtre: &str, nom: String) -> Option<PathBuf> {
    let chemin = app
        .dialog()
        .file()
        .set_title(titre)
        .add_filter(filtre, &["json"])
        .set_directory(bureau(app))
        .set_file_name(nom)
        .blocking_save_file()?
        .into_path()
        .ok()?;
    let a_json = chemin.extension().is_some_and(|e| e.eq_ignore_ascii_case("json"));
    Some(if a_json { chemin } else { chemin.with_extension("json") })
}

fn choisir_fichier(app: &AppHandle, titre: &str, filtre: &str) -> Option<PathBuf> {
    app.dialog()
        .file()
        .set_title(titre)
        .add_filter(filtre, &["json"])
        .set_directory(bureau(app))
        .blocking_pick_file()?
        .into_path()
        .ok()
}

/// Contenu d'un fichier JSON choisi (taille limitée, doit commencer par « { »).
fn lire_json(chemin: &Path, limite: u64, pas_le_bon: &str) -> Result<String, String> {
    let taille = std::fs::metadata(chemin).map_err(|e| e.to_string())?.len();
    if taille > limite {
        return Err("Fichier trop volumineux.".into());
    }
    let contenu = donnees::lire_texte(chemin).ok_or("Lecture impossible.")?;
    let contenu = contenu.trim();
    if !contenu.starts_with('{') {
        return Err(pas_le_bon.into());
    }
    Ok(contenu.to_string())
}

fn nom_de(chemin: &Path) -> String {
    chemin.file_name().map(|n| n.to_string_lossy().into_owned()).unwrap_or_default()
}

pub fn exporter_donnees(app: &AppHandle, a: &Appli, f: &str) {
    if !a.chemins.etat.exists() {
        a.info_sauvegarde(f, false, "Aucune progression enregistrée à exporter pour l'instant.");
        return;
    }
    let nom = format!("Compagnon-sauvegarde-{}.json", Local::now().format("%Y-%m-%d"));
    let Some(dest) = choisir_destination(app, "Exporter mes données Compagnon", "Sauvegarde Compagnon", nom) else { return };
    match std::fs::copy(&a.chemins.etat, &dest) {
        Ok(_) => a.info_sauvegarde(f, true, &format!("Données exportées : {}", dest.display())),
        Err(e) => {
            a.journaliser(&format!("Export impossible : {e}"));
            a.info_sauvegarde(f, false, &format!("Export impossible : {e}"));
        }
    }
}

/// Copie des relevés de prix de l'hôtel de vente, là où l'utilisateur le choisit.
pub fn exporter_prix(app: &AppHandle, a: &Appli, f: &str) {
    let reponse = |ok: bool, texte: &str| a.envoyer(f, json!({ "type": "hdv-export", "ok": ok, "texte": texte }).to_string());
    if !a.chemins.prix_hdv.exists() {
        reponse(false, "Aucun prix relevé pour l'instant.");
        return;
    }
    let nom = format!("prix-hdv-{}.json", Local::now().format("%Y-%m-%d"));
    let Some(dest) = choisir_destination(app, "Exporter les prix relevés", "Prix en hôtel de vente", nom) else { return };
    match std::fs::copy(&a.chemins.prix_hdv, &dest) {
        Ok(_) => reponse(true, &format!("Prix exportés : {}", dest.display())),
        Err(e) => {
            a.journaliser(&format!("Export des prix impossible : {e}"));
            reponse(false, &format!("Export impossible : {e}"));
        }
    }
}

pub fn importer_donnees(app: &AppHandle, a: &Appli, f: &str) {
    let Some(fichier) = choisir_fichier(app, "Choisis une sauvegarde Compagnon", "Sauvegarde Compagnon") else {
        a.envoyer(f, r#"{"type":"restauration","annule":true}"#);
        return;
    };
    // l'interface vérifie le contenu et demande confirmation avant de remplacer quoi que ce soit
    match lire_json(&fichier, 40_000_000, "Ce fichier n'est pas une sauvegarde Compagnon.") {
        Ok(contenu) => a.envoyer(f, json!({ "type": "restauration", "nom": nom_de(&fichier), "contenu": contenu }).to_string()),
        Err(e) => {
            a.journaliser(&format!("Import d'une sauvegarde impossible : {e}"));
            a.info_sauvegarde(f, false, &format!("Import impossible : {e}"));
        }
    }
}

pub fn ouvrir_journal(a: &Appli, f: &str) {
    if !a.chemins.journal_erreurs.exists() {
        a.info_sauvegarde(f, true, "Le journal d'erreurs est vide : aucun problème noté pour l'instant.");
        return;
    }
    if let Err(e) = std::process::Command::new("notepad.exe").arg(&a.chemins.journal_erreurs).spawn() {
        a.info_sauvegarde(f, false, &format!("Impossible d'ouvrir le journal : {e}"));
    }
}

pub fn copier_journal(app: &AppHandle, a: &Appli, f: &str) {
    let Some(contenu) = donnees::lire_texte(&a.chemins.journal_erreurs) else {
        a.info_sauvegarde(f, true, "Le journal d'erreurs est vide : rien à copier.");
        return;
    };
    let n = contenu.chars().count();
    let extrait = if n > 6000 { format!("[…]\n{}", contenu.chars().skip(n - 6000).collect::<String>()) } else { contenu };
    let texte = format!("Compagnon {} (Tauri), Windows\n{extrait}", app.package_info().version);
    match app.clipboard().write_text(texte) {
        Ok(()) => a.info_sauvegarde(f, true, "Journal copié : tu peux le coller dans la conversation."),
        Err(e) => a.info_sauvegarde(f, false, &format!("Impossible de copier le journal : {e}")),
    }
}

/// « capture » : l'utilisateur choisit lui-même une capture d'écran du résultat de combat, lue avec l'OCR de Windows.
pub fn lire_capture_choisie(app: &AppHandle, a: &Appli, f: &str) {
    let choix = app
        .dialog()
        .file()
        .set_title("Choisis la capture d'écran du résultat de combat")
        .add_filter("Images", &["png", "jpg", "jpeg", "bmp"])
        .blocking_pick_file()
        .and_then(|p| p.into_path().ok());
    let Some(fichier) = choix else {
        a.envoyer(f, r#"{"type":"capture-annule"}"#);
        return;
    };
    let message = match std::fs::read(&fichier) {
        Ok(octets) => crate::capture::message_capture(&octets, crate::capture::mime_de(&nom_de(&fichier)), false),
        Err(e) => json!({ "type": "capture-erreur", "auto": false, "message": format!("Lecture du fichier impossible : {e}") }).to_string(),
    };
    a.envoyer(f, message);
}

/// « passages-enregistrer:<date>|<export> » : passages bloqués saisis sur la carte du monde, en fichier texte.
/// Aucun dossier imposé : Windows rouvre le dernier utilisé.
pub fn enregistrer_passages(app: &AppHandle, a: &Appli, f: &str, param: &str) {
    let reponse = |ok: bool, texte: &str| a.envoyer(f, &json!({ "type": "passages-enregistres", "ok": ok, "texte": texte }).to_string());
    let (date, export) = param.split_once('|').unwrap_or(("", ""));
    if !export.starts_with("COMPAGNON-PASSAGES:1") || export.len() > 5_000_000 {
        reponse(false, "Passages illisibles.");
        return;
    }
    let date: String = date.chars().filter(|c| c.is_ascii_digit() || *c == '-').take(10).collect();
    let Some(dest) = app
        .dialog()
        .file()
        .set_title("Enregistrer les passages de la carte")
        .add_filter("Fichier texte", &["txt"])
        .set_file_name(format!("passages-{date}.txt"))
        .blocking_save_file()
        .and_then(|c| c.into_path().ok())
    else {
        a.envoyer(f, r#"{"type":"passages-enregistres","annule":true}"#);
        return;
    };
    let dest = if dest.extension().is_some_and(|e| e.eq_ignore_ascii_case("txt")) { dest } else { dest.with_extension("txt") };
    match std::fs::write(&dest, format!("{export}\n")) {
        Ok(()) => reponse(true, &format!("Passages enregistrés : {}", dest.display())),
        Err(e) => {
            a.journaliser(&format!("Passages non enregistrés : {e}"));
            reponse(false, &format!("Enregistrement impossible : {e}"));
        }
    }
}

/// « carte-enregistrer:<nom>|<png en base64> » : la carte d'identité d'un personnage, enregistrée où l'utilisateur le choisit.
pub fn enregistrer_carte(app: &AppHandle, a: &Appli, f: &str, param: &str) {
    use base64::Engine;
    let reponse = |ok: bool, texte: &str| a.envoyer(f, json!({ "type": "carte-enregistree", "ok": ok, "texte": texte }).to_string());
    let (nom, donnees) = param.split_once('|').unwrap_or(("", param));
    let nom: String = nom.chars().filter(|c| c.is_alphanumeric() || matches!(c, '-' | '_' | '.')).take(60).collect();
    let nom = if nom.to_ascii_lowercase().ends_with(".png") { nom } else { "Carte-personnage.png".to_string() };
    let Ok(png) = base64::engine::general_purpose::STANDARD.decode(donnees.trim()) else { reponse(false, "Image illisible."); return };
    if png.len() < 8 || &png[..8] != b"\x89PNG\r\n\x1a\n" || png.len() > 20_000_000 {
        reponse(false, "Image illisible.");
        return;
    }
    let Some(dest) = app
        .dialog()
        .file()
        .set_title("Enregistrer la carte d'identité")
        .add_filter("Image PNG", &["png"])
        .set_directory(bureau(app))
        .set_file_name(nom)
        .blocking_save_file()
        .and_then(|c| c.into_path().ok())
    else {
        a.envoyer(f, r#"{"type":"carte-enregistree","annule":true}"#);
        return;
    };
    let dest = if dest.extension().is_some_and(|e| e.eq_ignore_ascii_case("png")) { dest } else { dest.with_extension("png") };
    match std::fs::write(&dest, png) {
        Ok(()) => reponse(true, &format!("Image enregistrée : {}", dest.display())),
        Err(e) => {
            a.journaliser(&format!("Carte d'identité non enregistrée : {e}"));
            reponse(false, &format!("Enregistrement impossible : {e}"));
        }
    }
}
