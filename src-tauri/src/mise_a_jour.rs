//! Mises à jour par GitHub : au démarrage, Compagnon regarde la dernière version publiée (fichier latest.json des Releases),
//! propose de l'installer, et n'installe rien sans l'accord de l'utilisateur. Les paquets sont signés : une version
//! qui ne porte pas la signature de l'auteur est refusée.
//! Aussi : reprise de la progression d'une ancienne version AutoHotkey dont l'utilisateur choisit le dossier.

use tauri::{AppHandle, Manager};
use tauri_plugin_dialog::{DialogExt, MessageDialogButtons, MessageDialogKind};
use tauri_plugin_updater::UpdaterExt;

use crate::{donnees, images, Appli};

pub fn verifier(app: &AppHandle) {
    let app = app.clone();
    tauri::async_runtime::spawn(async move {
        let appli = app.state::<Appli>();
        let maj = match app.updater() {
            Ok(u) => u.check().await,
            Err(e) => {
                appli.journaliser(&format!("Mises à jour : vérification impossible ({e})"));
                return;
            }
        };
        let maj = match maj {
            Ok(Some(m)) => m,
            Ok(None) => return,
            Err(e) => {
                appli.journaliser(&format!("Mises à jour : vérification impossible ({e})"));
                return;
            }
        };
        let notes = maj.body.clone().unwrap_or_default();
        let texte = format!(
            "La version {} de Compagnon est disponible (tu as la {}).{}\n\nTa progression est conservée. Installer maintenant ?",
            maj.version,
            maj.current_version,
            if notes.trim().is_empty() { String::new() } else { format!("\n\n{}", notes.trim()) }
        );
        let app2 = app.clone();
        app.dialog()
            .message(texte)
            .title("Mise à jour de Compagnon")
            .kind(MessageDialogKind::Info)
            .buttons(MessageDialogButtons::OkCancelCustom("Installer".into(), "Plus tard".into()))
            .show(move |accepte| {
                if !accepte {
                    return;
                }
                tauri::async_runtime::spawn(async move {
                    let appli = app2.state::<Appli>();
                    appli.journaliser(&format!("Mise à jour vers la version {} : téléchargement", maj.version));
                    match maj.download_and_install(|_, _| {}, || {}).await {
                        Ok(()) => app2.restart(),
                        Err(e) => {
                            appli.journaliser(&format!("Mise à jour impossible : {e}"));
                            crate::fenetres::notifier(&app2, "Mise à jour impossible", &e.to_string());
                        }
                    }
                });
            });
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
