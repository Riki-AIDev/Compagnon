//! Mises à jour par GitHub. Après l'ouverture, Compagnon regarde en arrière-plan la dernière version publiée
//! (fichier latest.json des Releases). S'il y en a une plus récente, l'interface l'annonce dans une notification
//! (Installer / Refuser) qui reste affichée jusqu'au choix de l'utilisateur. « Installer » télécharge la mise à jour
//! (progression dans la notification), l'installe sans fenêtre et redémarre Compagnon. Les paquets sont signés :
//! une version qui ne porte pas la signature de l'auteur est refusée.
//! Aussi : reprise de la progression d'une ancienne version AutoHotkey dont l'utilisateur choisit le dossier.

use std::sync::Mutex;
use std::time::Duration;

use serde_json::json;
use tauri::{AppHandle, Manager};
use tauri_plugin_dialog::{DialogExt, MessageDialogButtons, MessageDialogKind};
use tauri_plugin_updater::{Update, UpdaterExt};

use crate::{donnees, images, Appli};

/// Mise à jour trouvée au démarrage, en attente de la réponse de l'utilisateur.
static DISPONIBLE: Mutex<Option<Update>> = Mutex::new(None);

/// Après l'envoi des données à l'interface : recherche d'une nouvelle version (version optimisée seulement).
pub fn verifier(app: &AppHandle, fenetre: &str) {
    if cfg!(debug_assertions) || std::env::var_os("COMPAGNON_SANS_MAJ").is_some() {
        return;
    }
    let (app, fenetre) = (app.clone(), fenetre.to_string());
    tauri::async_runtime::spawn(async move {
        let appli = app.state::<Appli>();
        let maj = match app.updater_builder().timeout(Duration::from_secs(20)).build() {
            Ok(u) => u.check().await,
            Err(e) => Err(e),
        };
        match maj {
            Ok(Some(maj)) => {
                let message = json!({ "type": "maj-dispo", "version": maj.version, "actuelle": maj.current_version, "notes": maj.body.clone().unwrap_or_default() });
                appli.journaliser(&format!("Mises à jour : version {} disponible", maj.version));
                *DISPONIBLE.lock().unwrap() = Some(maj);
                appli.envoyer(&fenetre, message.to_string());
            }
            Ok(None) => {}
            Err(e) => appli.journaliser(&format!("Mises à jour : vérification impossible ({e})")),
        }
    });
}

/// « Installer » dans la notification : téléchargement (progression envoyée à l'interface), installation, redémarrage.
pub fn installer(app: &AppHandle, fenetre: &str) {
    let Some(maj) = DISPONIBLE.lock().unwrap().clone() else {
        let appli = app.state::<Appli>();
        appli.envoyer(fenetre, json!({ "type": "maj-erreur", "message": "Aucune mise à jour en attente : relance Compagnon pour vérifier de nouveau." }).to_string());
        return;
    };
    let (app, fenetre) = (app.clone(), fenetre.to_string());
    tauri::async_runtime::spawn(async move {
        let appli = app.state::<Appli>();
        let version = maj.version.clone();
        let etape = |pct: f64, texte: String| appli.envoyer(&fenetre, json!({ "type": "maj-progression", "pct": pct, "texte": texte }).to_string());
        appli.journaliser(&format!("Mise à jour vers la version {version} : téléchargement"));
        etape(0.0, format!("Téléchargement de Compagnon {version}…"));
        let mut recu: usize = 0;
        let mut dernier = -1i64;
        let resultat = maj
            .download(
                |morceau, total| {
                    recu += morceau;
                    if let Some(t) = total.filter(|t| *t > 0) {
                        let p = (recu as f64 / t as f64 * 100.0).min(100.0);
                        if p as i64 != dernier {
                            dernier = p as i64;
                            etape(p * 0.95, format!("Téléchargement de Compagnon {version} : {} %", p as i64));
                        }
                    }
                },
                || {},
            )
            .await
            .map_err(|e| format!("téléchargement impossible ({e})"))
            .and_then(|octets| {
                etape(97.0, format!("Installation de Compagnon {version}, redémarrage…"));
                appli.journaliser(&format!("Mise à jour vers la version {version} : installation"));
                maj.install(octets).map_err(|e| format!("installation impossible ({e})"))
            });
        match resultat {
            Ok(()) => app.restart(),
            Err(e) => {
                appli.journaliser(&format!("Mise à jour : {e}"));
                appli.envoyer(&fenetre, json!({ "type": "maj-erreur", "message": format!("La mise à jour a échoué : {e}.") }).to_string());
            }
        }
    });
}

/// Premier lancement sans progression et sans ancienne version trouvée à côté du programme :
/// on propose de choisir le dossier de la version AutoHotkey (celui qui contient Journal.ahk ou data\).
pub fn proposer_reprise(app: &AppHandle) {
    let app = app.clone();
    std::thread::spawn(move || {
        std::thread::sleep(std::time::Duration::from_millis(1500));
        let oui = app
            .dialog()
            .message("Tu utilisais déjà Compagnon (l'ancienne version, avec AutoHotkey) ?\n\nChoisis son dossier pour reprendre ta progression. L'ancien dossier ne sera pas modifié.")
            .title("Bienvenue dans Compagnon")
            .buttons(MessageDialogButtons::OkCancelCustom("Choisir le dossier".into(), "Non, je commence".into()))
            .blocking_show();
        if !oui {
            return;
        }
        let Some(dossier) = app.dialog().file().set_title("Dossier de l'ancienne version de Compagnon").blocking_pick_folder().and_then(|p| p.into_path().ok()) else {
            return;
        };
        let data = if dossier.join("data").join("journal.json").is_file() { dossier.join("data") } else { dossier.clone() };
        let appli = app.state::<Appli>();
        if !data.join("journal.json").is_file() {
            app.dialog()
                .message("Aucune progression trouvée dans ce dossier (fichier data\\journal.json absent).")
                .title("Compagnon")
                .kind(MessageDialogKind::Warning)
                .blocking_show();
            return;
        }
        let n = donnees::copier_depuis(&appli.chemins, &data);
        appli.journaliser(&format!("Reprise de l'ancienne version : {n} fichier(s) copié(s) depuis {}", data.display()));
        if let Some(racine) = data.parent() {
            let source = racine.join("assets");
            if source.is_dir() {
                let m = images::copier_dossier(&source, &appli.assets);
                appli.journaliser(&format!("Reprise de l'ancienne version : {m} image(s) copiée(s)"));
            }
        }
        app.restart();
    });
}
