//! Barre de recherche posée sur le jeu : une petite fenêtre déplaçable avec un champ, affichée ou masquée par un raccourci clavier (déclaré
//! auprès de Windows : Compagnon n'écoute pas le clavier). Ses résultats, préparés par la fenêtre principale, s'affichent dans la même
//! fenêtre, qui s'agrandit vers le bas (ou vers le haut près du bas de l'écran) puis se referme. Taille du texte des fenêtres.

use serde_json::json;
use std::sync::atomic::{AtomicBool, AtomicI32, AtomicU32, Ordering};

use tauri::{AppHandle, Manager, PhysicalPosition, WebviewUrl, WebviewWindow, WebviewWindowBuilder};
use tauri_plugin_global_shortcut::{GlobalShortcutExt, Shortcut};

use crate::{capture, donnees, fenetres, Appli};

const TAILLE: (f64, f64) = (380.0, 46.0);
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
            .title("Compagnon - Recherche")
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
    fermer_resultats(app); // la fenêtre reprend la taille du champ : la position retenue est la sienne
    fenetres::memoriser_position(app, "barre");
    rendre_la_main(app);
    fenetres::cacher(&f);
    let appli = app.state::<Appli>();
    let _ = donnees::ecrire_reglage(&appli.chemins, "barre", "actif", "0");
    appli.envoyer("main", r#"{"type":"barre","actif":false}"#);
}

/// Affiche la barre prête à écrire ; si on y écrit déjà, la masque et rend le clavier au jeu.
pub fn basculer(app: &AppHandle) {
    if visible(app) && poignee(app) == capture::premier_plan() {
        return fermer(app);
    }
    ouvrir(app);
    capture::prendre_la_main(poignee(app));
    app.state::<Appli>().envoyer("barre", r#"{"type":"barre-focus"}"#);
}

// ── Résultats ────────────────────────────────────────────

/// Hauteur la plus grande de la fenêtre, champ compris.
const HAUTEUR_MAX: f64 = 606.0;
static OUVERTS: AtomicBool = AtomicBool::new(false);
/// Une fiche ouverte ou épinglée reste affichée quand on revient au jeu.
static RESTE: AtomicBool = AtomicBool::new(false);
/// Hauteur demandée par la page pour les résultats (sans le champ, à 100 %).
static RESULTATS: AtomicU32 = AtomicU32::new(0);
/// Distance entre le haut de la fenêtre et le champ : 0, sauf quand les résultats s'ouvrent vers le haut.
static DECALAGE: AtomicI32 = AtomicI32::new(0);

fn poignee(app: &AppHandle) -> isize {
    app.get_webview_window("barre").and_then(|f| f.hwnd().ok()).map_or(-1, |h| h.0 as isize)
}

fn dire_vue(app: &AppHandle, visible: bool) {
    app.state::<Appli>().envoyer("barre", json!({ "type": "recherche-vue", "visible": visible }).to_string());
}

pub fn montrer_resultats(app: &AppHandle, texte: &str) {
    if !visible(app) {
        return;
    }
    RESTE.store(texte.contains(r#""reste":true"#), Ordering::SeqCst);
    if !OUVERTS.swap(true, Ordering::SeqCst) {
        dire_vue(app, true);
    }
    app.state::<Appli>().envoyer("barre", texte); // la page l'affiche, puis donne sa hauteur
}

pub fn fermer_resultats(app: &AppHandle) {
    RESTE.store(false, Ordering::SeqCst);
    RESULTATS.store(0, Ordering::SeqCst);
    if OUVERTS.swap(false, Ordering::SeqCst) {
        dire_vue(app, false);
    }
    ajuster(app);
}

pub fn hauteur_resultats(app: &AppHandle, h: f64) {
    if OUVERTS.load(Ordering::SeqCst) {
        RESULTATS.store(h.clamp(0.0, HAUTEUR_MAX) as u32, Ordering::SeqCst);
        ajuster(app);
    }
}

/// Haut et hauteur de la fenêtre, et si elle s'ouvre vers le haut. Le champ (`y`, haut de `champ` pixels) ne bouge pas, sauf s'il dépasse de l'écran.
fn geometrie(y: i32, champ: i32, voulue: i32, ecran: (i32, i32)) -> (i32, i32, bool) {
    let (dessous, dessus) = (ecran.1 - y, y + champ - ecran.0);
    if voulue <= dessous || dessous >= dessus {
        (y, voulue.min(dessous).max(champ), false)
    } else {
        let h = voulue.min(dessus).max(champ);
        (y + champ - h, h, true)
    }
}

/// Donne à la fenêtre la taille du champ et des résultats, d'un seul coup pour qu'elle ne saute pas.
pub fn ajuster(app: &AppHandle) {
    use windows::Win32::UI::WindowsAndMessaging::{SetWindowPos, SWP_NOACTIVATE, SWP_NOZORDER};
    let Some(f) = app.get_webview_window("barre") else { return };
    let (Ok(p), Ok(dehors), Ok(dedans), Ok(echelle), Ok(h)) = (f.outer_position(), f.outer_size(), f.inner_size(), f.scale_factor(), f.hwnd()) else { return };
    let k = echelle * fenetres::taille_texte(app);
    let (bord_l, bord_h) = (dehors.width as i32 - dedans.width as i32, dehors.height as i32 - dedans.height as i32);
    let champ = (TAILLE.1 * k).round() as i32 + bord_h;
    let voulue = ((TAILLE.1 + RESULTATS.load(Ordering::SeqCst) as f64).min(HAUTEUR_MAX) * k).round() as i32 + bord_h;
    let ecran = f.current_monitor().ok().flatten().map_or((i32::MIN / 4, i32::MAX / 4), |m| {
        let z = m.work_area();
        (z.position.y, z.position.y + z.size.height as i32)
    });
    let (y, hauteur, vers_le_haut) = geometrie(p.y + DECALAGE.load(Ordering::SeqCst), champ, voulue, ecran);
    let decalage = if vers_le_haut { hauteur - champ } else { 0 };
    if (DECALAGE.swap(decalage, Ordering::SeqCst) > 0) != vers_le_haut {
        app.state::<Appli>().envoyer("barre", json!({ "type": "recherche-sens", "haut": vers_le_haut }).to_string());
    }
    let h = windows::Win32::Foundation::HWND(h.0);
    unsafe {
        let _ = SetWindowPos(h, None, p.x, y, (TAILLE.0 * k).round() as i32 + bord_l, hauteur, SWP_NOZORDER | SWP_NOACTIVATE);
    }
}

/// Déplacement à la souris : les résultats suivent, puisqu'ils sont dans la fenêtre. Au relâchement, la place est retenue et le sens revu.
pub fn deplacer(app: &AppHandle) {
    use windows::Win32::UI::Input::KeyboardAndMouse::{GetAsyncKeyState, VK_LBUTTON};
    let Some(f) = app.get_webview_window("barre") else { return };
    let _ = f.start_dragging();
    let app = app.clone();
    std::thread::spawn(move || {
        let attendre = || std::thread::sleep(std::time::Duration::from_millis(120));
        attendre();
        while unsafe { GetAsyncKeyState(VK_LBUTTON.0 as i32) } < 0 {
            attendre();
        }
        attendre();
        ajuster(&app);
        if let Some(p) = app.get_webview_window("barre").and_then(|f| f.outer_position().ok()) {
            let chemins = &app.state::<Appli>().chemins;
            let _ = donnees::ecrire_reglage(chemins, "barre", "x", &p.x.to_string());
            let _ = donnees::ecrire_reglage(chemins, "barre", "y", &(p.y + DECALAGE.load(Ordering::SeqCst)).to_string());
        }
    });
}

/// Le clavier retourne au jeu si c'est la recherche qui l'a.
pub fn rendre_la_main(app: &AppHandle) {
    capture::revenir_au_jeu(poignee(app));
}

/// La fenêtre a perdu le clavier : la liste se ferme si on est retourné au jeu.
pub fn champ_quitte(app: &AppHandle) {
    if !RESTE.load(Ordering::SeqCst) && OUVERTS.load(Ordering::SeqCst) && poignee(app) != capture::premier_plan() {
        fermer_resultats(app);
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
    crate::hdv::redeclarer_touche(app);
    crate::inviter::redeclarer_touche(app);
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
        if rapport != 1.0 && (fenetres::est_annexe(f.label()) || matches!(f.label(), "pastille" | "confirm" | "indice" | "enclos" | "hdv" | "suivi" | "inviter")) {
            fenetres::redimensionner(app, f, rapport);
        }
    }
    fenetres::placer_notifs(app);
}

/// Zoom d'une fenêtre (comme Ctrl + dans un navigateur). Le chemin posé sur le jeu garde toujours sa taille exacte.
pub fn appliquer_taille(app: &AppHandle, f: &WebviewWindow) {
    let label = f.label();
    if matches!(label, "main" | "barre" | "pastille" | "confirm" | "indice" | "enclos" | "hdv" | "suivi" | "inviter") || label.starts_with("notif-") || fenetres::est_annexe(label) {
        let zoom = fenetres::taille_texte(app);
        let _ = f.set_zoom(zoom);
        if label == "barre" {
            ajuster(app);
        }
    }
}

#[cfg(test)]
mod tests {
    use super::geometrie;

    #[test]
    fn la_recherche_s_ouvre_du_bon_cote_sans_bouger_le_champ() {
        let ecran = (0, 1040);
        assert_eq!(geometrie(40, 46, 606, ecran), (40, 606, false));
        assert_eq!(geometrie(900, 46, 606, ecran), (340, 606, true)); // en bas : vers le haut, le champ reste à 900
        assert_eq!(geometrie(900, 46, 100, ecran), (900, 100, false));
        assert_eq!(geometrie(900, 46, 46, ecran), (900, 46, false)); // refermée
        assert_eq!(geometrie(300, 46, 606, (0, 700)), (300, 400, false)); // pas la place : elle défile
    }
}
