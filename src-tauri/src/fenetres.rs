//! Fenêtres de Compagnon : fenêtres détachées (chasse au trésor, solution de quête, Dopeuls, Éternelle moisson),
//! notifications en bas à droite de l'écran, icône de la zone de notification et lancement avec Windows.
//! Équivalent de OuvrirChasse/Solution/Dopeuls/Moisson, AfficherPopup, A_TrayMenu et ReglerDemarrage dans Journal.ahk.

use std::sync::atomic::Ordering;
use std::time::Duration;

use serde_json::json;
use tauri::menu::{Menu, MenuItem};
use tauri::tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent};
use tauri::{AppHandle, LogicalPosition, LogicalSize, Manager, WebviewUrl, WebviewWindow, WebviewWindowBuilder};

use crate::Appli;

/// Fenêtre détachée : page, titre, largeur, hauteur maximale, taille minimale, marge à droite, position haute, toujours au premier plan.
pub struct Annexe {
    pub label: &'static str,
    page: &'static str,
    titre: &'static str,
    largeur: f64,
    hauteur: f64,
    minimum: (f64, f64),
    marge_droite: f64,
    haut: f64,
}

pub const CHASSE: Annexe = Annexe { label: "chasse", page: "chasse.html", titre: "Compagnon - Chasse au trésor", largeur: 460.0, hauteur: 780.0, minimum: (380.0, 520.0), marge_droite: 40.0, haut: 60.0 };
pub const SOLUTION: Annexe = Annexe { label: "solution", page: "solution.html", titre: "Compagnon - Solution de quête", largeur: 560.0, hauteur: 840.0, minimum: (420.0, 480.0), marge_droite: 60.0, haut: 50.0 };
pub const DOPEULS: Annexe = Annexe { label: "dopeuls", page: "outil.html?outil=dopeuls", titre: "Compagnon - Chasse aux Dopeuls", largeur: 470.0, hauteur: 235.0, minimum: (420.0, 200.0), marge_droite: 40.0, haut: 50.0 };
pub const MOISSON: Annexe = Annexe { label: "moisson", page: "outil.html?outil=moisson", titre: "Compagnon - Éternelle moisson", largeur: 520.0, hauteur: 820.0, minimum: (400.0, 460.0), marge_droite: 110.0, haut: 80.0 };

pub fn est_annexe(label: &str) -> bool {
    matches!(label, "chasse" | "solution" | "dopeuls" | "moisson")
}

/// Zone de travail de l'écran principal (sans la barre des tâches), en points logiques : (gauche, haut, largeur, hauteur).
fn zone_ecran(app: &AppHandle) -> (f64, f64, f64, f64) {
    let ecran = app.primary_monitor().ok().flatten();
    match ecran {
        Some(m) => {
            let zone = m.work_area();
            let echelle = m.scale_factor();
            let pos = zone.position.to_logical::<f64>(echelle);
            let taille = zone.size.to_logical::<f64>(echelle);
            (pos.x, pos.y, taille.width, taille.height)
        }
        None => (0.0, 0.0, 1920.0, 1040.0),
    }
}

/// Thème de l'interface (« ardoise », « bois »…) lu dans un message JSON, en gardant seulement les caractères sûrs.
pub fn theme_de(json_ou_texte: &str) -> String {
    let brut = serde_json::from_str::<serde_json::Value>(json_ou_texte)
        .ok()
        .and_then(|v| v["theme"].as_str().map(String::from))
        .unwrap_or_else(|| json_ou_texte.to_string());
    let t: String = brut.chars().filter(|c| c.is_ascii_lowercase() || c.is_ascii_digit() || *c == '_' || *c == '-').collect();
    if t.is_empty() { "ardoise".into() } else { t }
}

/// Ouvre (ou ramène au premier plan) une fenêtre détachée. Renvoie vrai si elle existait déjà.
pub fn ouvrir_annexe(app: &AppHandle, a: &Annexe, theme: &str) -> Result<bool, String> {
    if let Some(f) = app.get_webview_window(a.label) {
        let _ = f.show();
        let _ = f.unminimize();
        let _ = f.set_focus();
        return Ok(true);
    }
    let (gauche, haut, largeur_ecran, hauteur_ecran) = zone_ecran(app);
    let hauteur = a.hauteur.min(hauteur_ecran - 120.0).max(a.minimum.1);
    let sep = if a.page.contains('?') { '&' } else { '?' };
    WebviewWindowBuilder::new(app, a.label, WebviewUrl::App(format!("{}{sep}theme={theme}", a.page).into()))
        .title(a.titre)
        .inner_size(a.largeur, hauteur)
        .min_inner_size(a.minimum.0, a.minimum.1)
        .position(gauche + (largeur_ecran - a.largeur - a.marge_droite).max(0.0), haut + a.haut)
        .always_on_top(true)
        .build()
        .map(|_| false)
        .map_err(|e| e.to_string())
}

/// Ramène la fenêtre principale.
pub fn restaurer_principale(app: &AppHandle) {
    if let Some(f) = app.get_webview_window("main") {
        let _ = f.show();
        let _ = f.unminimize();
        let _ = f.set_focus();
    }
}

// ── Notifications ────────────────────────────────────────

fn encoder_url(s: &str) -> String {
    s.bytes()
        .map(|b| if b.is_ascii_alphanumeric() || b"-_.~".contains(&b) { (b as char).to_string() } else { format!("%{b:02X}") })
        .collect()
}

/// Petite fenêtre propre à Compagnon en bas à droite de l'écran, au-dessus de tout, sans prendre le focus ;
/// un clic la ferme, elle disparaît seule après 10 secondes. Les notifications s'empilent, la plus récente en bas.
pub fn notifier(app: &AppHandle, titre: &str, texte: &str) {
    let appli = app.state::<Appli>();
    let n = appli.compteur_notifs.fetch_add(1, Ordering::SeqCst);
    let label = format!("notif-{n}");
    let lignes = texte.lines().map(|l| (l.chars().count() / 52) as f64 + 1.0).sum::<f64>().max(1.0);
    let hauteur = 46.0 + lignes * 17.0;
    let url = format!("notif.html?t={}&m={}", encoder_url(titre), encoder_url(texte));
    let construite = WebviewWindowBuilder::new(app, &label, WebviewUrl::App(url.into()))
        .title("Compagnon - Notification")
        .inner_size(360.0, hauteur)
        .decorations(false)
        .resizable(false)
        .always_on_top(true)
        .skip_taskbar(true)
        .focused(false)
        .visible(false)
        .build();
    if let Err(e) = construite {
        appli.journaliser(&format!("Notification impossible : {e}"));
        return;
    }
    appli.notifs.lock().unwrap().push((label.clone(), hauteur));
    placer_notifs(app);
    let app = app.clone();
    std::thread::spawn(move || {
        std::thread::sleep(Duration::from_secs(10));
        fermer_notif(&app, &label);
    });
}

pub fn fermer_notif(app: &AppHandle, label: &str) {
    if let Some(f) = app.get_webview_window(label) {
        let _ = f.destroy();
    }
    app.state::<Appli>().notifs.lock().unwrap().retain(|(l, _)| l != label);
    placer_notifs(app);
}

/// Empile les notifications en bas à droite de la zone de travail (au-dessus de la barre des tâches).
fn placer_notifs(app: &AppHandle) {
    let (gauche, haut, largeur, hauteur) = zone_ecran(app);
    let mut y = haut + hauteur - 12.0;
    let liste = app.state::<Appli>().notifs.lock().unwrap().clone();
    for (label, h) in liste.iter().rev() {
        y -= h;
        if let Some(f) = app.get_webview_window(label) {
            let _ = f.set_position(LogicalPosition::new(gauche + largeur - 360.0 - 12.0, y));
            let _ = f.set_size(LogicalSize::new(360.0, *h));
            let _ = f.show();
        }
        y -= 8.0;
    }
}

// ── Zone de notification ─────────────────────────────────

pub fn creer_icone_zone(app: &AppHandle) -> tauri::Result<()> {
    let ouvrir = MenuItem::with_id(app, "ouvrir", "Ouvrir Compagnon", true, None::<&str>)?;
    let capture = MenuItem::with_id(app, "capture", "Ouvrir la capture du groupe", true, None::<&str>)?;
    let quitter = MenuItem::with_id(app, "quitter", "Quitter", true, None::<&str>)?;
    let menu = Menu::with_items(app, &[&ouvrir, &capture, &quitter])?;
    let mut icone = TrayIconBuilder::with_id("compagnon")
        .tooltip("Compagnon")
        .menu(&menu)
        .show_menu_on_left_click(false)
        .on_menu_event(|app, e| match e.id.as_ref() {
            "ouvrir" => restaurer_principale(app),
            "capture" => {
                // la capture du groupe arrive à l'étape 5 de la migration : en attendant, on ouvre Compagnon
                restaurer_principale(app);
                app.state::<Appli>().journaliser("Version Tauri : « Ouvrir la capture du groupe » pas encore disponible");
            }
            "quitter" => app.exit(0),
            _ => {}
        })
        .on_tray_icon_event(|icone, e| {
            if let TrayIconEvent::Click { button: MouseButton::Left, button_state: MouseButtonState::Up, .. } = e {
                restaurer_principale(icone.app_handle()); // un simple clic sur l'icône rouvre la fenêtre
            }
        });
    if let Some(i) = app.default_window_icon() {
        icone = icone.icon(i.clone());
    }
    icone.build(app)?;
    Ok(())
}

/// Fermeture d'une fenêtre : les fenêtres détachées se masquent (réouverture instantanée) ;
/// la principale quitte Compagnon, ou se réduit dans la zone de notification si c'est demandé.
pub fn fermeture_demandee(fenetre: &tauri::Window, api: &tauri::CloseRequestApi) {
    let label = fenetre.label();
    let app = fenetre.app_handle();
    if est_annexe(label) {
        api.prevent_close();
        let _ = fenetre.hide();
    } else if label == "main" {
        let appli = app.state::<Appli>();
        if *appli.reduire_zone.lock().unwrap() {
            api.prevent_close();
            let _ = fenetre.hide();
            if !appli.prevenu_zone.swap(true, Ordering::SeqCst) {
                notifier(app, "Compagnon", "Compagnon reste actif dans la zone de notification. Clique sur son icône pour le rouvrir.");
            }
        } else {
            app.exit(0);
        }
    }
}

// ── Lancement avec Windows ───────────────────────────────

const CLE_RUN: &str = r"Software\Microsoft\Windows\CurrentVersion\Run";

/// Vrai si Compagnon (ce programme-ci) se lance avec Windows.
pub fn demarrage_actif() -> bool {
    let Ok(exe) = std::env::current_exe() else { return false };
    winreg::RegKey::predef(winreg::enums::HKEY_CURRENT_USER)
        .open_subkey(CLE_RUN)
        .and_then(|k| k.get_value::<String, _>("Compagnon"))
        .map(|v| v.trim_matches('"').eq_ignore_ascii_case(&exe.to_string_lossy()))
        .unwrap_or(false)
}

pub fn regler_demarrage(actif: bool) -> Result<(), String> {
    let (cle, _) = winreg::RegKey::predef(winreg::enums::HKEY_CURRENT_USER)
        .create_subkey(CLE_RUN)
        .map_err(|e| e.to_string())?;
    if actif {
        let exe = std::env::current_exe().map_err(|e| e.to_string())?;
        cle.set_value("Compagnon", &format!("\"{}\"", exe.display())).map_err(|e| e.to_string())
    } else {
        match cle.delete_value("Compagnon") {
            Err(e) if e.kind() != std::io::ErrorKind::NotFound => Err(e.to_string()),
            _ => Ok(()),
        }
    }
}

pub fn message_demarrage() -> String {
    json!({ "type": "demarrage-etat", "actif": demarrage_actif() }).to_string()
}

/// Fenêtre d'une annexe par son nom (pour lui envoyer un message ou changer son titre).
pub fn fenetre(app: &AppHandle, label: &str) -> Option<WebviewWindow> {
    app.get_webview_window(label)
}
