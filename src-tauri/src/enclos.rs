//! HUD d'enclos posé sur le jeu : les minuteurs d'élevage de Compagnon, réglables sans quitter Dofus. Il s'affiche avec la touche qui ouvre
//! l'enclos dans le jeu (D par défaut) et seulement quand Dofus est au premier plan. La touche n'est ni prise ni envoyée : le jeu la reçoit
//! normalement. Compagnon ne regarde que cette touche (et Échap pour le fermer), jamais le reste du clavier, et rien n'est lu dans le jeu.

use std::sync::atomic::{AtomicBool, AtomicU16, Ordering};
use std::sync::Mutex;
use std::time::{Duration, Instant};

use serde_json::json;
use tauri::{AppHandle, LogicalSize, Manager, WebviewUrl, WebviewWindowBuilder};
use windows::Win32::UI::Input::KeyboardAndMouse::{GetAsyncKeyState, GetLastInputInfo, LASTINPUTINFO, VK_CONTROL, VK_ESCAPE, VK_LBUTTON, VK_LWIN, VK_MENU, VK_RBUTTON, VK_SHIFT};

use crate::{barre, capture, donnees, fenetres, Appli};

const LARGEUR: f64 = 330.0;
const TOUCHE: &str = "D";
/// Option activée ; surveillance en cours ; HUD demandé par la touche ; code de la touche.
static ACTIF: AtomicBool = AtomicBool::new(false);
static MARCHE: AtomicBool = AtomicBool::new(false);
static VOULU: AtomicBool = AtomicBool::new(false);
static CODE: AtomicU16 = AtomicU16::new(b'D' as u16);
/// Dernier état des minuteurs envoyé par l'interface, pour une fenêtre tout juste créée.
static DERNIER: Mutex<String> = Mutex::new(String::new());

/// Une lettre, un chiffre ou F1 à F12.
fn code_de(touche: &str) -> Option<u16> {
    let t = touche.trim().to_ascii_uppercase();
    match t.as_bytes() {
        [c] if c.is_ascii_uppercase() || c.is_ascii_digit() => Some(*c as u16),
        [b'F', reste @ ..] => std::str::from_utf8(reste).ok()?.parse::<u16>().ok().filter(|n| (1..=12).contains(n)).map(|n| 0x6F + n),
        _ => None,
    }
}

fn reglage(app: &AppHandle, cle: &str, defaut: &str) -> String {
    donnees::reglage(&donnees::lire_reglages(&app.state::<Appli>().chemins), "enclos", cle, defaut)
}

pub fn envoyer_etat(app: &AppHandle) {
    let texte = json!({ "type": "enclos-reglage", "actif": ACTIF.load(Ordering::SeqCst), "touche": reglage(app, "touche", TOUCHE) }).to_string();
    app.state::<Appli>().envoyer("main", texte);
}

/// Au lancement : reprend les réglages enregistrés.
pub fn demarrer(app: &AppHandle) {
    CODE.store(code_de(&reglage(app, "touche", TOUCHE)).unwrap_or(b'D' as u16), Ordering::SeqCst);
    ACTIF.store(reglage(app, "actif", "0") == "1", Ordering::SeqCst);
    surveiller(app);
    envoyer_etat(app);
}

/// `param` : « oui », « non » ou « touche:<X> ».
pub fn regler(app: &AppHandle, param: &str) {
    let ecrire = |cle: &str, v: &str| {
        let appli = app.state::<Appli>();
        if let Err(e) = donnees::ecrire_reglage(&appli.chemins, "enclos", cle, v) {
            appli.journaliser(&format!("Réglage du HUD d'enclos non enregistré : {e}"));
        }
    };
    if let Some(t) = param.strip_prefix("touche:") {
        if let Some(c) = code_de(t) {
            CODE.store(c, Ordering::SeqCst);
            ecrire("touche", &t.trim().to_ascii_uppercase());
        }
    } else {
        let actif = param == "oui";
        ACTIF.store(actif, Ordering::SeqCst);
        VOULU.store(false, Ordering::SeqCst);
        ecrire("actif", if actif { "1" } else { "0" });
        surveiller(app);
    }
    envoyer_etat(app);
}

pub fn synchroniser(app: &AppHandle, json: &str) {
    *DERNIER.lock().unwrap() = json.to_string();
    if app.get_webview_window("enclos").is_some() {
        app.state::<Appli>().envoyer("enclos", json);
    }
}

pub fn pret(app: &AppHandle) {
    let dernier = DERNIER.lock().unwrap().clone();
    if !dernier.is_empty() {
        app.state::<Appli>().envoyer("enclos", dernier);
    }
}

pub fn fermer() {
    VOULU.store(false, Ordering::SeqCst);
}

/// Hauteur du contenu, mesurée par la page.
pub fn hauteur(app: &AppHandle, h: f64) {
    if let Some(f) = app.get_webview_window("enclos") {
        let zoom = fenetres::taille_texte(app);
        let _ = f.set_size(LogicalSize::new(LARGEUR * zoom, h.clamp(60.0, 830.0) * zoom));
    }
}

/// Le clavier retourne au jeu après un clic sur le HUD.
pub fn rendre_la_main(app: &AppHandle) {
    if let Some(h) = app.get_webview_window("enclos").and_then(|f| f.hwnd().ok()) {
        capture::revenir_au_jeu(h.0 as isize);
    }
}

fn afficher(app: &AppHandle, oui: bool) {
    let fenetre = app.get_webview_window("enclos");
    if fenetre.as_ref().is_some_and(fenetres::est_affichee) == oui {
        return;
    }
    if !oui {
        if let Some(f) = fenetre {
            fenetres::cacher(&f);
        }
        return;
    }
    let f = match fenetre {
        Some(f) => f,
        None => {
            let zoom = fenetres::taille_texte(app);
            let construite = WebviewWindowBuilder::new(app, "enclos", WebviewUrl::App(format!("enclos.html?theme={}", fenetres::theme_courant(app)).into()))
                .title("Compagnon - Enclos")
                .inner_size(LARGEUR * zoom, 200.0 * zoom)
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
                    barre::placer(app, &f, "enclos", LARGEUR, 120);
                    f
                }
                Err(e) => {
                    VOULU.store(false, Ordering::SeqCst);
                    return app.state::<Appli>().journaliser(&format!("Impossible d'ouvrir le HUD d'enclos : {e}"));
                }
            }
        }
    };
    fenetres::montrer_sans_focus(&f);
}

fn enfoncee(code: u16) -> bool {
    unsafe { GetAsyncKeyState(code as i32) as u16 & 0x8000 != 0 }
}

/// Moment de la dernière action au clavier ou à la souris, sans savoir laquelle.
fn derniere_action() -> u32 {
    let mut i = LASTINPUTINFO { cbSize: std::mem::size_of::<LASTINPUTINFO>() as u32, dwTime: 0 };
    unsafe {
        let _ = GetLastInputInfo(&mut i);
    }
    i.dwTime
}

/// Une touche isolée est un raccourci ; une touche entourée d'autres frappes est un mot écrit dans le chat, et elle est ignorée.
fn surveiller(app: &AppHandle) {
    if !ACTIF.load(Ordering::SeqCst) || MARCHE.swap(true, Ordering::SeqCst) {
        return;
    }
    let app = app.clone();
    std::thread::spawn(move || {
        const CALME: Duration = Duration::from_millis(350);
        let (mut vue, mut jeu, mut bas, mut echap, mut clic) = (0isize, false, true, true, false);
        let (mut action, mut souris) = (derniere_action(), capture::souris());
        let mut frappe: Option<Instant> = None;
        let mut essai = false; // touche enfoncée seule
        let mut attente: Option<Instant> = None; // relâchée : on attend de voir si une autre frappe suit
        while ACTIF.load(Ordering::SeqCst) {
            std::thread::sleep(Duration::from_millis(if jeu { 25 } else { 200 }));
            let h = capture::premier_plan();
            if h != vue {
                vue = h;
                jeu = capture::est_jeu(h);
                (bas, echap, essai, attente) = (true, true, false, None);
            }
            let hud = app.get_webview_window("enclos").and_then(|f| f.hwnd().ok()).map(|h| h.0 as isize);
            afficher(&app, VOULU.load(Ordering::SeqCst) && (jeu || (h != 0 && Some(h) == hud)));
            if !jeu {
                continue;
            }
            let (a, s, c) = (derniere_action(), capture::souris(), enfoncee(VK_LBUTTON.0) || enfoncee(VK_RBUTTON.0));
            let maintenant = enfoncee(CODE.load(Ordering::SeqCst));
            // une action sans mouvement ni clic de souris : une autre touche du clavier
            let autre = a != action && s == souris && !c && !clic && !maintenant && !bas;
            (action, souris, clic) = (a, s, c);
            if autre {
                frappe = Some(Instant::now());
                attente = None;
            }
            if maintenant && !bas {
                let avec = [VK_CONTROL, VK_MENU, VK_SHIFT, VK_LWIN].iter().any(|v| enfoncee(v.0));
                essai = !avec && attente.is_none() && frappe.is_none_or(|f| f.elapsed() > CALME);
                attente = None;
            } else if !maintenant && bas && essai {
                essai = false;
                attente = Some(Instant::now());
            }
            bas = maintenant;
            if attente.is_some_and(|t| t.elapsed() > CALME) {
                attente = None;
                VOULU.fetch_xor(true, Ordering::SeqCst);
            }
            let e = VOULU.load(Ordering::SeqCst) && enfoncee(VK_ESCAPE.0); // Échap ferme l'enclos dans le jeu : le HUD suit
            if e && !echap {
                VOULU.store(false, Ordering::SeqCst);
            }
            echap = e;
        }
        afficher(&app, false);
        MARCHE.store(false, Ordering::SeqCst);
        surveiller(&app); // réactivé pendant l'arrêt
    });
}

#[cfg(test)]
mod tests {
    #[test]
    fn touches_du_hud() {
        assert_eq!(super::code_de("d"), Some(0x44));
        assert_eq!(super::code_de("F6"), Some(0x75));
        assert_eq!(super::code_de("F13"), None);
        assert_eq!(super::code_de("Ctrl"), None);
    }
}
