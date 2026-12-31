//! Suivi d'un objectif posé sur le jeu : petite fenêtre transparente, toujours au-dessus, ouverte et fermée à la main. Son contenu vient de
//! l'interface principale (69-suivi-jeu.js) et chaque clic y retourne : rien n'est lu dans le jeu, rien ne lui est envoyé.

use std::sync::Mutex;

use tauri::{AppHandle, LogicalSize, Manager, WebviewUrl, WebviewWindowBuilder};

use crate::{barre, capture, fenetres, Appli};

const LARGEUR: f64 = 300.0;
/// Dernier contenu envoyé par l'interface, pour une fenêtre tout juste créée.
static DERNIER: Mutex<String> = Mutex::new(String::new());

pub fn ouvrir(app: &AppHandle, json: &str) {
    synchroniser(app, json);
    let f = match app.get_webview_window("suivi") {
        Some(f) => f,
        None => {
            let zoom = fenetres::taille_texte(app);
            let construite = WebviewWindowBuilder::new(app, "suivi", WebviewUrl::App(format!("suivi.html?theme={}", fenetres::theme_courant(app)).into()))
                .title("Compagnon - Suivi")
                .inner_size(LARGEUR * zoom, 160.0 * zoom)
                .transparent(true)
                .decorations(false)
                .shadow(false)
                .resizable(false)
                .always_on_top(true)
                .skip_taskbar(true)
                .focused(false)
                .visible(false)
                .build();
            match construite {
                Ok(f) => {
                    barre::placer(app, &f, "suivi", LARGEUR, 90);
                    f
                }
                Err(e) => return app.state::<Appli>().journaliser(&format!("Impossible d'ouvrir le suivi sur le jeu : {e}")),
            }
        }
    };
    fenetres::montrer_sans_focus(&f);
}

pub fn synchroniser(app: &AppHandle, json: &str) {
    *DERNIER.lock().unwrap() = json.to_string();
    pret(app);
}

pub fn pret(app: &AppHandle) {
    let dernier = DERNIER.lock().unwrap().clone();
    if !dernier.is_empty() && app.get_webview_window("suivi").is_some() {
        app.state::<Appli>().envoyer("suivi", dernier);
    }
}

pub fn fermer(app: &AppHandle) {
    if let Some(f) = app.get_webview_window("suivi") {
        fenetres::memoriser_position(app, "suivi");
        rendre_la_main(app);
        fenetres::cacher(&f);
    }
}

/// Hauteur du contenu, mesurée par la page.
pub fn hauteur(app: &AppHandle, h: f64) {
    if let Some(f) = app.get_webview_window("suivi") {
        let zoom = fenetres::taille_texte(app);
        let _ = f.set_size(LogicalSize::new(LARGEUR * zoom, h.clamp(30.0, 700.0) * zoom));
    }
}

/// Le clavier retourne au jeu après un clic.
pub fn rendre_la_main(app: &AppHandle) {
    if let Some(h) = app.get_webview_window("suivi").and_then(|f| f.hwnd().ok()) {
        capture::revenir_au_jeu(h.0 as isize);
    }
}
