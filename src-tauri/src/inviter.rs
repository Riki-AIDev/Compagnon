//! Invitations en groupe : petite fenêtre posée sur le jeu. Chaque appui sur sa touche copie « /invite Nom » pour le personnage suivant ; le joueur
//! colle et envoie lui-même la commande. Du jeu, seul le titre des fenêtres ouvertes est lu (nom du personnage) ; rien ne lui est envoyé.

use std::sync::Mutex;

use serde_json::{json, Value};
use tauri::{AppHandle, LogicalSize, Manager, WebviewUrl, WebviewWindowBuilder};
use tauri_plugin_clipboard_manager::ClipboardExt;
use tauri_plugin_global_shortcut::{GlobalShortcutExt, Shortcut};

use crate::{barre, capture, donnees, fenetres, Appli};

const LARGEUR: f64 = 300.0;
const TOUCHE: &str = "F5";
/// Touche déclarée à Windows, seulement pendant que la fenêtre est affichée.
static PRISE: Mutex<Option<Shortcut>> = Mutex::new(None);
/// Donné par l'interface à l'ouverture : { noms, classes: { nom: classe }, portraits: { classe: { nom, img, c } } } de « Mon groupe ».
static GROUPE: Mutex<Value> = Mutex::new(Value::Null);

fn visible(app: &AppHandle) -> bool {
    app.get_webview_window("inviter").is_some_and(|f| fenetres::est_affichee(&f))
}

/// Personnages des fenêtres de Dofus ouvertes, celui de la fenêtre la plus en avant, et réglage de la touche. `touche` : la touche vient d'être appuyée.
fn envoyer(app: &AppHandle, appuyee: bool) {
    let (noms, devant) = capture::personnages_ouverts();
    let active = PRISE.lock().unwrap().is_some();
    let groupe = GROUPE.lock().unwrap().clone();
    let texte = json!({ "type": "inviter", "connectes": noms, "devant": devant, "groupe": groupe, "touche": touche(app), "active": active, "appuyee": appuyee }).to_string();
    app.state::<Appli>().envoyer("inviter", texte);
}

pub fn actualiser(app: &AppHandle) {
    envoyer(app, false);
}

pub fn ouvrir(app: &AppHandle, groupe: &str) {
    *GROUPE.lock().unwrap() = serde_json::from_str(groupe).unwrap_or_default();
    if app.get_webview_window("inviter").is_none() {
        let zoom = fenetres::taille_texte(app);
        let construite = WebviewWindowBuilder::new(app, "inviter", WebviewUrl::App(format!("inviter.html?theme={}", fenetres::theme_courant(app)).into()))
            .title("Compagnon - Inviter le groupe")
            .inner_size(LARGEUR * zoom, 420.0 * zoom)
            .decorations(false)
            .resizable(false)
            .always_on_top(true)
            .skip_taskbar(true)
            .focused(false)
            .visible(false)
            .build();
        match construite {
            Ok(f) => barre::placer(app, &f, "inviter", LARGEUR, 110),
            Err(e) => return app.state::<Appli>().journaliser(&format!("Impossible d'ouvrir les invitations : {e}")),
        }
    }
    if let Some(f) = app.get_webview_window("inviter") {
        fenetres::montrer_sans_focus(&f);
    }
    declarer_touche(app);
    actualiser(app);
}

pub fn fermer(app: &AppHandle) {
    if let Some(f) = app.get_webview_window("inviter") {
        fenetres::memoriser_position(app, "inviter");
        rendre_la_main(app);
        fenetres::cacher(&f);
    }
    rendre_touche(app);
}

/// Hauteur du contenu, mesurée par la page.
pub fn hauteur(app: &AppHandle, h: f64) {
    if let Some(f) = app.get_webview_window("inviter") {
        let zoom = fenetres::taille_texte(app);
        let _ = f.set_size(LogicalSize::new(LARGEUR * zoom, h.clamp(40.0, 700.0) * zoom));
    }
}

/// Le clavier retourne au jeu après un clic.
pub fn rendre_la_main(app: &AppHandle) {
    if let Some(h) = app.get_webview_window("inviter").and_then(|f| f.hwnd().ok()) {
        capture::revenir_au_jeu(h.0 as isize);
    }
}

/// Copie « /invite Nom » ; un nom qui n'en est pas un est refusé.
pub fn copier(app: &AppHandle, nom: &str) {
    let ok = capture::nom_de_personnage(nom) && app.clipboard().write_text(format!("/invite {nom}")).is_ok();
    app.state::<Appli>().envoyer("inviter", json!({ "type": "inviter-copie", "nom": nom, "ok": ok }).to_string());
}

fn touche(app: &AppHandle) -> String {
    donnees::reglage(&donnees::lire_reglages(&app.state::<Appli>().chemins), "inviter", "touche", TOUCHE)
}

fn rendre_touche(app: &AppHandle) {
    let ancienne = PRISE.lock().unwrap().take(); // le verrou n'est jamais gardé pendant un appel à Windows
    if let Some(r) = ancienne {
        let _ = app.global_shortcut().unregister(r);
    }
}

fn declarer_touche(app: &AppHandle) {
    rendre_touche(app);
    let Ok(r) = touche(app).parse::<Shortcut>() else { return };
    if !app.global_shortcut().is_registered(r) && app.global_shortcut().register(r).is_ok() {
        *PRISE.lock().unwrap() = Some(r);
    }
}

/// Après un changement du raccourci de la barre d'outils (qui libère tout), la touche est redéclarée.
pub fn redeclarer_touche(app: &AppHandle) {
    if PRISE.lock().unwrap().take().is_some() {
        declarer_touche(app);
        actualiser(app);
    }
}

pub fn changer_touche(app: &AppHandle, t: &str) {
    if !(t == "aucune" || t.strip_prefix('F').and_then(|n| n.parse::<u8>().ok()).is_some_and(|n| (1..=12).contains(&n))) {
        return;
    }
    let _ = donnees::ecrire_reglage(&app.state::<Appli>().chemins, "inviter", "touche", t);
    if visible(app) {
        declarer_touche(app);
    }
    actualiser(app);
}

/// Vrai si la touche appuyée est celle des invitations : la page copie alors la commande suivante.
pub fn touche_appuyee(app: &AppHandle, r: &Shortcut) -> bool {
    let bonne = PRISE.lock().unwrap().as_ref() == Some(r);
    if bonne {
        envoyer(app, true);
    }
    bonne
}
