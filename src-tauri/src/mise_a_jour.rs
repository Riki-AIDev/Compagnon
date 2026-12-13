//! Mises à jour par GitHub, pendant l'écran d'ouverture : Compagnon regarde la dernière version publiée
//! (fichier latest.json des Releases). S'il y en a une plus récente, il la télécharge, l'installe et redémarre,
//! en affichant la progression sur l'écran d'ouverture ; sinon il démarre normalement. Les paquets sont signés :
//! une version qui ne porte pas la signature de l'auteur est refusée (et l'appli démarre normalement).
//! Aussi : reprise de la progression d'une ancienne version AutoHotkey dont l'utilisateur choisit le dossier.

use std::time::Duration;

use serde_json::json;
use tauri::{AppHandle, Manager};
use tauri_plugin_dialog::{DialogExt, MessageDialogButtons, MessageDialogKind};
use tauri_plugin_updater::UpdaterExt;

use crate::{donnees, images, Appli};

/// Commande « charger » : en version optimisée, mise à jour éventuelle avant d'envoyer les données à l'interface.
pub fn puis_demarrer(app: &AppHandle, fenetre: &str) {
    let (app, fenetre) = (app.clone(), fenetre.to_string());
    if cfg!(debug_assertions) || std::env::var_os("COMPAGNON_SANS_MAJ").is_some() {
        let appli = app.state::<Appli>();
        appli.envoyer(&fenetre, appli.construire_init());
        return;
    }
    tauri::async_runtime::spawn(async move {
        let appli = app.state::<Appli>();
        if let Err(e) = mettre_a_jour(&app, &fenetre).await {
            appli.journaliser(&format!("Mises à jour : {e}"));
        }
        appli.envoyer(&fenetre, appli.construire_init());   // pas de nouvelle version, ou échec : démarrage normal
    });
}

/// Ne revient pas si une mise à jour est installée (l'appli redémarre sur la nouvelle version).
async fn mettre_a_jour(app: &AppHandle, fenetre: &str) -> Result<(), String> {
    let appli = app.state::<Appli>();
    let etape = |pct: f64, texte: String| appli.envoyer(fenetre, json!({ "type": "maj-appli", "pct": pct, "texte": texte }).to_string());
    etape(12.0, "Recherche de mise à jour…".into());
    let maj = app
        .updater_builder()
        .timeout(Duration::from_secs(6))
        .build()
        .map_err(|e| format!("vérification impossible ({e})"))?
        .check()
        .await
        .map_err(|e| format!("vérification impossible ({e})"))?;
    let Some(maj) = maj else { return Ok(()) };
    let version = maj.version.clone();
    appli.journaliser(&format!("Mise à jour vers la version {version} : téléchargement"));
    etape(15.0, format!("Mise à jour vers la version {version}…"));
    let mut recu: usize = 0;
    let mut dernier = -1i64;
    let octets = maj
        .download(
            |morceau, total| {
                recu += morceau;
                if let Some(t) = total.filter(|t| *t > 0) {
                    let p = (recu as f64 / t as f64 * 100.0).min(100.0);
                    if p as i64 != dernier {
                        dernier = p as i64;
                        etape(15.0 + p * 0.75, format!("Téléchargement de la version {version} : {} %", p as i64));
                    }
                }
            },
            || {},
        )
        .await
        .map_err(|e| format!("téléchargement impossible ({e})"))?;
    etape(95.0, format!("Installation de la version {version}…"));
    appli.journaliser(&format!("Mise à jour vers la version {version} : installation"));
    maj.install(octets).map_err(|e| format!("installation impossible ({e})"))?;
    app.restart();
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
