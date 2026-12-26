//! Barre d'outils posée sur le jeu : une petite fenêtre déplaçable avec un bouton par outil, affichée ou masquée par un raccourci
//! clavier (déclaré auprès de Windows : Compagnon n'écoute pas le clavier). Taille du texte des fenêtres.

use serde_json::json;
use tauri::{AppHandle, LogicalSize, Manager, PhysicalPosition, WebviewUrl, WebviewWindow, WebviewWindowBuilder};
use tauri_plugin_global_shortcut::{GlobalShortcutExt, Shortcut};

use crate::{donnees, fenetres, Appli};

const TAILLE: (f64, f64) = (358.0, 46.0);
pub const RACCOURCI: &str = "Ctrl+Alt+C";

fn fenetre_visible(app: &AppHandle, label: &str) -> bool {
    app.get_webview_window(label).is_some_and(|f| fenetres::est_affichee(&f))
}

pub fn visible(app: &AppHandle) -> bool {
    fenetre_visible(app, "barre")
}

/// Outils actuellement affichés, pour allumer leurs boutons.
pub fn envoyer_etat(app: &AppHandle) {
    if visible(app) {
        let ouverts: Vec<&str> = ["guide", "chasse", "dopeuls", "moisson", "trous", "jour"].into_iter().filter(|l| fenetre_visible(app, l)).collect();
        app.state::<Appli>().envoyer("barre", json!({ "type": "barre-etat", "ouverts": ouverts }).to_string());
    }
}

pub fn ouvrir(app: &AppHandle) {
    let appli = app.state::<Appli>();
    if app.get_webview_window("barre").is_none() {
        let zoom = fenetres::taille_texte(app);
        let construite = WebviewWindowBuilder::new(app, "barre", WebviewUrl::App("barre.html".into()))
            .title("Compagnon - Barre d'outils")
            .inner_size(TAILLE.0 * zoom, TAILLE.1 * zoom)
            .decorations(false)
            .resizable(false)
            .always_on_top(true)
            .skip_taskbar(true)
            .focused(false)
            .visible(false)
            .build();
        match construite {
            Ok(f) => placer(app, &f, "barre", TAILLE.0, 40),
            Err(e) => return appli.journaliser(&format!("Impossible d'ouvrir la barre d'outils : {e}")),
        }
    }
    if let Some(f) = app.get_webview_window("barre") {
        fenetres::montrer_sans_focus(&f);
    }
    fenetres::suivre_jeu(app);
    let _ = donnees::ecrire_reglage(&appli.chemins, "barre", "actif", "1");
    appli.envoyer("main", r#"{"type":"barre","actif":true}"#);
    envoyer_etat(app);
}

/// Dernière position si elle est encore sur un écran, sinon en haut au centre de l'écran principal.
pub fn placer(app: &AppHandle, f: &WebviewWindow, section: &str, largeur: f64, haut: i32) {
    let ini = donnees::lire_reglages(&app.state::<Appli>().chemins);
    let lire = |cle: &str| donnees::reglage(&ini, section, cle, "").parse::<i32>().ok();
    let ecrans = f.available_monitors().unwrap_or_default();
    let position = match (lire("x"), lire("y")) {
        (Some(x), Some(y))
            if ecrans.iter().any(|m| {
                let (p, t) = (m.position(), m.size());
                x >= p.x && y >= p.y && x < p.x + t.width as i32 - 60 && y < p.y + t.height as i32 - 40
            }) =>
        {
            PhysicalPosition::new(x, y)
        }
        _ => match app.primary_monitor().ok().flatten() {
            Some(m) => PhysicalPosition::new(m.position().x + (m.size().width as f64 - largeur * m.scale_factor()) as i32 / 2, m.position().y + haut),
            None => PhysicalPosition::new(800, haut),
        },
    };
    let _ = f.set_position(position);
}

pub fn fermer(app: &AppHandle) {
    let Some(f) = app.get_webview_window("barre") else { return };
    fenetres::memoriser_position(app, "barre");
    fenetres::cacher(&f);
    let appli = app.state::<Appli>();
    let _ = donnees::ecrire_reglage(&appli.chemins, "barre", "actif", "0");
    appli.envoyer("main", r#"{"type":"barre","actif":false}"#);
}

pub fn basculer(app: &AppHandle) {
    if visible(app) {
        fermer(app);
    } else {
        ouvrir(app);
    }
}

/// Clic sur un bouton : ferme l'outil s'il est affiché, sinon demande à l'interface principale de l'ouvrir (elle en connaît le contenu).
pub fn outil(app: &AppHandle, nom: &str) {
    if fenetre_visible(app, nom) {
        fenetres::masquer_annexe(app, nom);
        envoyer_etat(app);
    } else {
        app.state::<Appli>().envoyer("main", json!({ "type": "barre-outil", "outil": nom }).to_string());
    }
}

/// Raccourci enregistré (« Ctrl+Alt+C »), ou « aucun ».
pub fn raccourci(app: &AppHandle) -> String {
    donnees::reglage(&donnees::lire_reglages(&app.state::<Appli>().chemins), "barre", "raccourci", RACCOURCI)
}

/// Vrai si le raccourci enregistré fonctionne (faux s'il est déjà pris par un autre logiciel).
pub fn raccourci_actif(app: &AppHandle) -> bool {
    let texte = raccourci(app);
    texte == "aucun" || texte.parse::<Shortcut>().is_ok_and(|r| app.global_shortcut().is_registered(r))
}

/// Déclare le raccourci à Windows (un seul à la fois). Échoue s'il est illisible ou déjà pris par un autre logiciel.
pub fn activer_raccourci(app: &AppHandle, texte: &str) -> Result<(), String> {
    let _ = app.global_shortcut().unregister_all();
    crate::hud::redeclarer_touches(app);
    crate::indice::redeclarer_touche(app);
    if texte == "aucun" {
        return Ok(());
    }
    let r: Shortcut = texte.parse().map_err(|_| format!("Raccourci illisible : {texte}"))?;
    app.global_shortcut().register(r).map_err(|_| format!("{texte} est déjà utilisé par un autre logiciel."))
}

/// Change le raccourci ; en cas d'échec, l'ancien est remis.
pub fn changer_raccourci(app: &AppHandle, texte: &str) {
    let appli = app.state::<Appli>();
    let avant = raccourci(app);
    let erreur = match activer_raccourci(app, texte) {
        Ok(()) => {
            let _ = donnees::ecrire_reglage(&appli.chemins, "barre", "raccourci", texte);
            String::new()
        }
        Err(e) => {
            let _ = activer_raccourci(app, &avant);
            e
        }
    };
    appli.envoyer("main", json!({ "type": "raccourci", "valeur": raccourci(app), "erreur": erreur }).to_string());
}

/// Nouvelle taille du texte : appliquée à toutes les fenêtres ouvertes, retenue pour les suivantes.
pub fn regler_taille(app: &AppHandle, pourcent: u32) {
    let avant = fenetres::taille_texte(app);
    let _ = donnees::ecrire_reglage(&app.state::<Appli>().chemins, "fenetre", "taille_texte", &pourcent.clamp(90, 150).to_string());
    let rapport = fenetres::taille_texte(app) / avant;
    for f in app.webview_windows().values() {
        appliquer_taille(app, f);
        // la fenêtre suit son texte ; la principale garde sa taille (elle défile), la barre a déjà la sienne
        if rapport != 1.0 && (fenetres::est_annexe(f.label()) || matches!(f.label(), "pastille" | "confirm" | "indice")) {
            fenetres::redimensionner(app, f, rapport);
        }
    }
    fenetres::placer_notifs(app);
}

/// Zoom d'une fenêtre (comme Ctrl + dans un navigateur). Le chemin posé sur le jeu garde toujours sa taille exacte.
pub fn appliquer_taille(app: &AppHandle, f: &WebviewWindow) {
    let label = f.label();
    if matches!(label, "main" | "barre" | "pastille" | "confirm" | "indice") || label.starts_with("notif-") || fenetres::est_annexe(label) {
        let zoom = fenetres::taille_texte(app);
        let _ = f.set_zoom(zoom);
        if label == "barre" {
            let _ = f.set_size(LogicalSize::new(TAILLE.0 * zoom, TAILLE.1 * zoom));
        }
    }
}
