//! Fichiers choisis par l'utilisateur (export et import de la progression, listes de l'Atelier) et journal des erreurs.
//! Équivalent de ExporterDonnees, ImporterDonnees, ExporterListeAtelier, ImporterListeAtelier,
//! OuvrirJournalErreurs et CopierJournalErreurs dans Journal.ahk. Les boîtes de dialogue bloquent : à appeler hors du fil principal.

use std::path::PathBuf;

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
fn lire_json(chemin: &PathBuf, limite: u64, pas_le_bon: &str) -> Result<String, String> {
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

fn nom_de(chemin: &PathBuf) -> String {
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

pub fn exporter_liste(app: &AppHandle, a: &Appli, f: &str, contenu: &str) {
    let nom = format!("Atelier-liste-{}.json", Local::now().format("%Y-%m-%d"));
    let Some(dest) = choisir_destination(app, "Exporter ma liste de courses", "Liste Atelier Compagnon", nom) else { return };
    let (ok, message) = match std::fs::write(&dest, contenu) {
        Ok(()) => (true, format!("Liste exportée : {}", dest.display())),
        Err(e) => {
            a.journaliser(&format!("Export de la liste impossible : {e}"));
            (false, format!("Export impossible : {e}"))
        }
    };
    a.envoyer(f, json!({ "type": "atelier-info", "ok": ok, "message": message }).to_string());
}

pub fn importer_liste(app: &AppHandle, a: &Appli, f: &str) {
    let Some(fichier) = choisir_fichier(app, "Choisis une liste de courses de l'Atelier", "Liste Atelier Compagnon") else { return };
    match lire_json(&fichier, 20_000_000, "Ce fichier n'est pas une liste de l'Atelier.") {
        Ok(contenu) => a.envoyer(f, json!({ "type": "liste-import", "nom": nom_de(&fichier), "contenu": contenu }).to_string()),
        Err(e) => {
            a.journaliser(&format!("Import de la liste impossible : {e}"));
            a.envoyer(f, json!({ "type": "atelier-info", "ok": false, "message": format!("Import impossible : {e}") }).to_string());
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
