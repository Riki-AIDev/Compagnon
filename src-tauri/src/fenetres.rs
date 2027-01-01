//! Fenêtres de Compagnon : fenêtres détachées (chasse au trésor, solution de quête, Dopeuls, Éternelle moisson),
//! notifications en bas à droite de l'écran, icône de la zone de notification et lancement avec Windows.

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
pub const AME: Annexe = Annexe { label: "ame", page: "ame.html", titre: "Compagnon - Une âme en peine", largeur: 480.0, hauteur: 800.0, minimum: (400.0, 480.0), marge_droite: 40.0, haut: 50.0 };
pub const EMERAUDE: Annexe = Annexe { label: "emeraude", page: "emeraude.html", titre: "Compagnon - Dofus Émeraude", largeur: 480.0, hauteur: 820.0, minimum: (400.0, 480.0), marge_droite: 40.0, haut: 50.0 };
pub const BARNABE: Annexe = Annexe { label: "barnabe", page: "barnabe.html", titre: "Compagnon - Barnabé dans l'espace", largeur: 560.0, hauteur: 900.0, minimum: (420.0, 480.0), marge_droite: 40.0, haut: 40.0 };
pub const JOUR: Annexe = Annexe { label: "jour", page: "jour.html", titre: "Compagnon - Ma journée", largeur: 380.0, hauteur: 560.0, minimum: (300.0, 260.0), marge_droite: 40.0, haut: 90.0 };
pub const TROUS: Annexe = Annexe { label: "trous", page: "trous.html", titre: "Compagnon - Salles à trous", largeur: 460.0, hauteur: 760.0, minimum: (380.0, 440.0), marge_droite: 30.0, haut: 50.0 };

fn annexe(label: &str) -> Option<&'static Annexe> {
    [&CHASSE, &SOLUTION, &DOPEULS, &MOISSON, &AME, &EMERAUDE, &BARNABE, &TROUS, &JOUR].into_iter().find(|a| a.label == label)
}

/// La taille du texte vient de changer : la fenêtre grandit (ou rétrécit) d'autant, sans sortir de son écran.
pub fn redimensionner(app: &AppHandle, f: &WebviewWindow, rapport: f64) {
    if f.is_maximized().unwrap_or(false) {
        return;
    }
    if let Some(a) = annexe(f.label()) {
        let zoom = taille_texte(app);
        let _ = f.set_min_size(Some(LogicalSize::new(a.minimum.0 * zoom, a.minimum.1 * zoom)));
    }
    let (Ok(taille), Ok(dehors), Ok(position)) = (f.inner_size(), f.outer_size(), f.outer_position()) else { return };
    let Some(ecran) = f.current_monitor().ok().flatten().or_else(|| app.primary_monitor().ok().flatten()) else { return };
    let zone = ecran.work_area();
    let (bord_l, bord_h) = (dehors.width.saturating_sub(taille.width), dehors.height.saturating_sub(taille.height));
    let largeur = ((taille.width as f64 * rapport).round() as u32).min(zone.size.width.saturating_sub(bord_l));
    let hauteur = ((taille.height as f64 * rapport).round() as u32).min(zone.size.height.saturating_sub(bord_h));
    let _ = f.set_size(tauri::PhysicalSize::new(largeur, hauteur));
    let x = position.x.min(zone.position.x + zone.size.width as i32 - (largeur + bord_l) as i32).max(zone.position.x);
    let y = position.y.min(zone.position.y + zone.size.height as i32 - (hauteur + bord_h) as i32).max(zone.position.y);
    if (x, y) != (position.x, position.y) {
        let _ = f.set_position(tauri::PhysicalPosition::new(x, y));
    }
}

/// Taille de la fenêtre principale (Paramètres → Avancé) : grande = 1920 × 1080, ramenée à la place libre de l'écran (barre des tâches comprise).
pub const TAILLES_FENETRE: [(&str, f64, f64); 3] = [("grande", 1920.0, 1080.0), ("moyenne", 1560.0, 960.0), ("petite", 1280.0, 800.0)];
pub fn taille_fenetre(app: &AppHandle) -> &'static str {
    let ini = crate::donnees::lire_reglages(&app.state::<crate::Appli>().chemins);
    let v = crate::donnees::reglage(&ini, "fenetre", "taille", "grande");
    TAILLES_FENETRE.iter().find(|t| t.0 == v).map_or("grande", |t| t.0)
}
/// Affichage de la fenêtre principale : "fenetre" (taille choisie), "agrandi" (plein écran fenêtré : barre des tâches visible), "plein" (plein écran).
pub const MODES_FENETRE: [&str; 3] = ["fenetre", "agrandi", "plein"];
pub fn mode_fenetre(app: &AppHandle) -> &'static str {
    let ini = crate::donnees::lire_reglages(&app.state::<crate::Appli>().chemins);
    let v = crate::donnees::reglage(&ini, "fenetre", "mode", "fenetre");
    MODES_FENETRE.iter().find(|m| **m == v).copied().unwrap_or("fenetre")
}
/// Applique l'affichage choisi. choisie = vrai quand l'utilisateur vient de le changer (sinon : au démarrage).
/// La fenêtre principale est créée cachée (tauri.conf.json) : elle n'apparaît qu'une fois la page prête et sa taille ou son mode posés,
/// au lieu d'une fenêtre vide à la taille par défaut qui changeait ensuite. Rien ne se passe si elle est déjà visible.
static PRINCIPALE_MONTREE: std::sync::atomic::AtomicBool = std::sync::atomic::AtomicBool::new(false);
pub fn montrer_principale(app: &AppHandle) {
    if PRINCIPALE_MONTREE.swap(true, Ordering::SeqCst) {
        return;
    }
    if let Some(f) = app.get_webview_window("main") {
        if !f.is_visible().unwrap_or(true) {
            let _ = f.show();
            let _ = f.set_focus();
        }
    }
}

pub fn appliquer_mode_fenetre(app: &AppHandle, choisie: bool) {
    let Some(f) = app.get_webview_window("main") else { return };
    let etait_plein = f.is_fullscreen().unwrap_or(false);
    match mode_fenetre(app) {
        "plein" => {
            let _ = f.set_fullscreen(true);
        }
        "agrandi" => {
            if etait_plein {
                let _ = f.set_fullscreen(false);
                std::thread::sleep(Duration::from_millis(150));
            }
            let _ = f.maximize();
        }
        _ => {
            if etait_plein {
                let _ = f.set_fullscreen(false);
                std::thread::sleep(Duration::from_millis(150));
            }
            appliquer_taille_fenetre(app, choisie);
        }
    }
}
/// F11 : entre ou sort du plein écran sans changer le réglage enregistré.
pub fn basculer_plein_ecran(app: &AppHandle) {
    let Some(f) = app.get_webview_window("main") else { return };
    if !f.is_fullscreen().unwrap_or(false) {
        let _ = f.set_fullscreen(true);
    } else if mode_fenetre(app) == "plein" {
        let _ = f.set_fullscreen(false);
        std::thread::sleep(Duration::from_millis(150));
        let _ = f.maximize();
    } else {
        appliquer_mode_fenetre(app, true);
    }
}
/// Pose la fenêtre principale à la taille choisie, centrée sur son écran. Au démarrage, une fenêtre agrandie le reste.
pub fn appliquer_taille_fenetre(app: &AppHandle, choisie: bool) {
    let Some(f) = app.get_webview_window("main") else { return };
    if f.is_maximized().unwrap_or(false) {
        if !choisie {
            return;
        }
        let _ = f.unmaximize();          // taille choisie dans les Paramètres : la fenêtre quitte le mode agrandi
        std::thread::sleep(Duration::from_millis(150));
    }
    let (_, l, h) = TAILLES_FENETRE.iter().find(|t| t.0 == taille_fenetre(app)).copied().unwrap_or(TAILLES_FENETRE[0]);
    let (Ok(taille), Ok(dehors), Ok(echelle)) = (f.inner_size(), f.outer_size(), f.scale_factor()) else { return };
    let Some(ecran) = f.current_monitor().ok().flatten().or_else(|| app.primary_monitor().ok().flatten()) else { return };
    let zone = ecran.work_area();
    let (bord_l, bord_h) = (dehors.width.saturating_sub(taille.width), dehors.height.saturating_sub(taille.height));
    let largeur = ((l * echelle).round() as u32).min(zone.size.width.saturating_sub(bord_l));
    let hauteur = ((h * echelle).round() as u32).min(zone.size.height.saturating_sub(bord_h));
    let _ = f.set_size(tauri::PhysicalSize::new(largeur, hauteur));
    let x = zone.position.x + (zone.size.width as i32 - (largeur + bord_l) as i32).max(0) / 2;
    let y = zone.position.y + (zone.size.height as i32 - (hauteur + bord_h) as i32).max(0) / 2;
    let _ = f.set_position(tauri::PhysicalPosition::new(x, y));
}

pub fn est_annexe(label: &str) -> bool {
    matches!(label, "chasse" | "solution" | "dopeuls" | "moisson" | "ame" | "emeraude" | "barnabe" | "trous" | "guide" | "jour")
}

/// Taille du texte choisie dans les Paramètres (1 = normale).
pub fn taille_texte(app: &AppHandle) -> f64 {
    let ini = crate::donnees::lire_reglages(&app.state::<Appli>().chemins);
    crate::donnees::reglage(&ini, "fenetre", "taille_texte", "100").parse::<f64>().unwrap_or(100.0).clamp(90.0, 150.0) / 100.0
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

/// Thème choisi dans l'interface, retenu dans reglages.ini (`[fenetre] theme`) : notifications, confirmation du groupe, fond au lancement.
pub fn theme_courant(app: &AppHandle) -> String {
    let ini = crate::donnees::lire_reglages(&app.state::<Appli>().chemins);
    theme_de(&crate::donnees::reglage(&ini, "fenetre", "theme", "ardoise"))
}

/// Couleur de fond (`--bg` de ui/css/04-themes-sobres.css) d'un thème, pour la fenêtre principale avant l'affichage de la page.
pub fn fond_theme(theme: &str) -> tauri::window::Color {
    let (r, g, b) = match theme {
        "emeraude" => (0x0c, 0x15, 0x11),
        "turquoise" => (0x0b, 0x16, 0x20),
        "pourpre" => (0x1a, 0x0e, 0x11),
        "ivoire" => (0xec, 0xe8, 0xde),
        "ebene" => (0x0a, 0x0a, 0x0c),
        _ => (0x14, 0x18, 0x1f),
    };
    tauri::window::Color(r, g, b, 255)
}

/// Message `theme:<id>` de l'interface (à chaque application du thème) : retenu pour les prochains lancements et les notifications.
pub fn retenir_theme(app: &AppHandle, brut: &str) {
    let theme = theme_de(brut);
    if theme.is_empty() {
        return;
    }
    if theme != theme_courant(app) {
        let appli = app.state::<Appli>();
        if let Err(e) = crate::donnees::ecrire_reglage(&appli.chemins, "fenetre", "theme", &theme) {
            appli.journaliser(&format!("Thème non enregistré : {e}"));
        }
    }
    if let Some(f) = app.get_webview_window("main") {
        let _ = f.set_background_color(Some(fond_theme(&theme)));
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
    let zoom = taille_texte(app);
    let (largeur, hauteur) = ((a.largeur * zoom).min(largeur_ecran), (a.hauteur * zoom).min(hauteur_ecran - 120.0).max(a.minimum.1 * zoom).min(hauteur_ecran));
    let sep = if a.page.contains('?') { '&' } else { '?' };
    WebviewWindowBuilder::new(app, a.label, WebviewUrl::App(format!("{}{sep}theme={theme}", a.page).into()))
        .title(a.titre)
        .inner_size(largeur, hauteur)
        .min_inner_size(a.minimum.0 * zoom, a.minimum.1 * zoom)
        .position(gauche + (largeur_ecran - largeur - a.marge_droite).max(0.0), haut + a.haut)
        .always_on_top(true)
        .build()
        .map(|_| false)
        .map_err(|e| e.to_string())
}

// ── Guide de l'Assistant ─────────────────────────────────
// Petite fenêtre sans bordure, déplaçable, toujours au premier plan : l'étape en cours de l'objectif. Elle ne lit rien dans le jeu.

const LARGEUR_GUIDE: f64 = 360.0;

/// Ouvre le guide à sa dernière position (ou en haut à droite). Renvoie vrai s'il existait déjà.
pub fn ouvrir_guide(app: &AppHandle, theme: &str) -> Result<bool, String> {
    if let Some(f) = app.get_webview_window("guide") {
        montrer_sans_focus(&f);
        return Ok(true);
    }
    let ini = crate::donnees::lire_reglages(&app.state::<Appli>().chemins);
    let lire = |cle: &str| crate::donnees::reglage(&ini, "guide", cle, "").parse::<i32>().ok();
    let f = WebviewWindowBuilder::new(app, "guide", WebviewUrl::App(format!("guide.html?theme={theme}").into()))
        .title("Compagnon - Guide")
        .inner_size(LARGEUR_GUIDE * taille_texte(app), 150.0)
        .decorations(false)
        .resizable(false)
        .always_on_top(true)
        .skip_taskbar(true)
        .focused(false)
        .visible(false)
        .build()
        .map_err(|e| e.to_string())?;
    let visible = |x: i32, y: i32| {
        f.available_monitors().unwrap_or_default().iter().any(|m| {
            let (p, t) = (m.position(), m.size());
            x >= p.x && y >= p.y && x < p.x + t.width as i32 - 60 && y < p.y + t.height as i32 - 40
        })
    };
    let _ = match (lire("x"), lire("y")) {
        (Some(x), Some(y)) if visible(x, y) => f.set_position(tauri::PhysicalPosition::new(x, y)),
        _ => {
            let (gauche, haut, largeur, _) = zone_ecran(app);
            f.set_position(LogicalPosition::new(gauche + largeur - LARGEUR_GUIDE * taille_texte(app) - 40.0, haut + 90.0))
        }
    };
    montrer_sans_focus(&f);
    Ok(false)
}

pub fn hauteur_guide(app: &AppHandle, hauteur: f64) {
    if let Some(f) = app.get_webview_window("guide") {
        let zoom = taille_texte(app);
        let _ = f.set_size(LogicalSize::new(LARGEUR_GUIDE * zoom, hauteur.clamp(60.0, 620.0) * zoom));
    }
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
/// un clic la ferme, elle disparaît seule après 10 secondes (plus si le texte est long). Les notifications s'empilent, la plus récente en bas.
/// Elle n'apparaît qu'une fois sa hauteur mesurée par sa page (`hauteur_notif`).
pub fn notifier(app: &AppHandle, titre: &str, texte: &str) {
    ouvrir_notif(app, titre, texte, "", "", 10 + texte.chars().count() as u64 / 60);
}

/// Notification avec des boutons (message `notif-boutons:`) : { cle, titre, texte, duree, clic, boutons: [[action, texte]] }.
/// L'action choisie revient à l'interface (`notif-action`). Une seule notification à la fois par clé.
pub fn notifier_boutons(app: &AppHandle, json: &str) {
    let Ok(v) = serde_json::from_str::<serde_json::Value>(json) else { return };
    let texte = |c: &str| v[c].as_str().unwrap_or_default().to_string();
    let cle: String = texte("cle").chars().filter(char::is_ascii_alphanumeric).collect();
    retirer_notif(app, &cle);
    let suite = format!("&c={}&b={}", encoder_url(&texte("clic")), encoder_url(&v["boutons"].to_string()));
    ouvrir_notif(app, &texte("titre"), &texte("texte"), &cle, &suite, v["duree"].as_u64().unwrap_or(10).clamp(5, 600));
}

/// Ferme la notification ouverte avec cette clé, s'il y en a une.
pub fn retirer_notif(app: &AppHandle, cle: &str) {
    if cle.is_empty() {
        return;
    }
    let fin = format!("-{cle}");
    let ouvertes: Vec<String> = app.state::<Appli>().notifs.lock().unwrap().iter().filter(|(l, _)| l.ends_with(&fin)).map(|(l, _)| l.clone()).collect();
    for label in ouvertes {
        fermer_notif(app, &label);
    }
}

fn ouvrir_notif(app: &AppHandle, titre: &str, texte: &str, cle: &str, suite: &str, duree: u64) {
    let appli = app.state::<Appli>();
    let n = appli.compteur_notifs.fetch_add(1, Ordering::SeqCst);
    let label = if cle.is_empty() { format!("notif-{n}") } else { format!("notif-{n}-{cle}") };
    let zoom = taille_texte(app);
    let url = format!("notif.html?t={}&m={}&theme={}{suite}", encoder_url(titre), encoder_url(texte), theme_courant(app));
    let construite = WebviewWindowBuilder::new(app, &label, WebviewUrl::App(url.into()))
        .title("Compagnon - Notification")
        .inner_size(LARGEUR_NOTIF * zoom, 80.0 * zoom)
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
    appli.notifs.lock().unwrap().push((label.clone(), 0.0));
    let app = app.clone();
    std::thread::spawn(move || {
        std::thread::sleep(Duration::from_secs(duree));
        fermer_notif(&app, &label);
    });
}

/// Hauteur du contenu, mesurée par la page (avant agrandissement du texte).
pub fn hauteur_notif(app: &AppHandle, label: &str, hauteur: f64) {
    if let Some(n) = app.state::<Appli>().notifs.lock().unwrap().iter_mut().find(|(l, _)| l == label) {
        n.1 = hauteur.clamp(40.0, 420.0);
    }
    placer_notifs(app);
}

pub fn fermer_notif(app: &AppHandle, label: &str) {
    if let Some(f) = app.get_webview_window(label) {
        let _ = f.destroy();
    }
    app.state::<Appli>().notifs.lock().unwrap().retain(|(l, _)| l != label);
    placer_notifs(app);
}

const LARGEUR_NOTIF: f64 = 360.0;

/// Empile les notifications en bas à droite de la zone de travail (au-dessus de la barre des tâches).
pub fn placer_notifs(app: &AppHandle) {
    let (gauche, haut, largeur, hauteur) = zone_ecran(app);
    let mut y = haut + hauteur - 12.0;
    let liste = app.state::<Appli>().notifs.lock().unwrap().clone();
    let zoom = taille_texte(app);
    for (label, h) in liste.iter().rev().filter(|(_, h)| *h > 0.0) {
        let h = h * zoom;
        y -= h;
        if let Some(f) = app.get_webview_window(label) {
            let _ = f.set_position(LogicalPosition::new(gauche + largeur - LARGEUR_NOTIF * zoom - 12.0, y));
            let _ = f.set_size(LogicalSize::new(LARGEUR_NOTIF * zoom, h));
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
            "capture" => ouvrir_capture_groupe(app),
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

/// Masque une fenêtre détachée (croix de la fenêtre ou bouton de la barre d'outils).
pub fn masquer_annexe(app: &AppHandle, label: &str) {
    let Some(f) = app.get_webview_window(label) else { return };
    if label == "guide" {
        memoriser_position(app, "guide");
        cacher(&f);
        app.state::<Appli>().envoyer("main", r#"{"type":"guide-action","a":"ferme"}"#);
        return;
    }
    let _ = f.hide();
    if label == "trous" || crate::hud::combat(label).is_some() {
        crate::hud::masquer(app, label); // sans sa fenêtre de réglage, le chemin ne pourrait plus être retiré
        app.state::<Appli>().envoyer(label, r#"{"type":"hud-ferme"}"#);
    }
}

/// Vrai si la fenêtre est à l'écran (ni masquée, ni réduite).
pub fn est_affichee(f: &WebviewWindow) -> bool {
    use windows::Win32::UI::WindowsAndMessaging::{IsIconic, IsWindowVisible};
    f.hwnd().is_ok_and(|h| {
        let h = windows::Win32::Foundation::HWND(h.0);
        unsafe { IsWindowVisible(h).as_bool() && !IsIconic(h).as_bool() }
    })
}

/// Fermeture d'une fenêtre : les fenêtres détachées se masquent (réouverture instantanée) ;
/// la principale quitte Compagnon, ou se réduit dans la zone de notification si c'est demandé.
pub fn fermeture_demandee(fenetre: &tauri::Window, api: &tauri::CloseRequestApi) {
    let label = fenetre.label();
    let app = fenetre.app_handle();
    if est_annexe(label) {
        api.prevent_close();
        masquer_annexe(app, label);
        crate::barre::envoyer_etat(app);
    } else if label == "barre" {
        api.prevent_close();
        crate::barre::fermer(app);
    } else if label == "indice" {
        api.prevent_close();
        crate::indice::fermer(app);
    } else if label == "inviter" {
        api.prevent_close();
        crate::inviter::fermer(app);
    } else if label == "confirm" {
        api.prevent_close();
        repondre_confirmation(app, false);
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

// ── Pastille de capture ──────────────────────────────────
// Petite fenêtre déplaçable, toujours au premier plan, séparée du jeu. Un clic capture la fenêtre de Dofus
// qui était active juste avant ; tant qu'on ne clique pas, la pastille ne fait rien.

/// Affiche une fenêtre sans lui donner le focus (le jeu garde la main).
pub fn montrer_sans_focus(f: &WebviewWindow) {
    if let Ok(h) = f.hwnd() {
        let h = windows::Win32::Foundation::HWND(h.0);
        unsafe {
            let _ = windows::Win32::UI::WindowsAndMessaging::ShowWindow(h, windows::Win32::UI::WindowsAndMessaging::SW_SHOWNOACTIVATE);
        }
    }
}

/// La souris traverse la fenêtre (elle va au jeu) ou s'arrête dessus. À utiliser à la place de set_ignore_cursor_events : celui-ci réécrit tout le
/// style de la fenêtre et, comme Tauri la croit cachée (voir `montrer_sans_focus`), il la fait disparaître.
pub fn laisser_passer_souris(f: &WebviewWindow, passe: bool) {
    use windows::Win32::UI::WindowsAndMessaging::*;
    let Ok(h) = f.hwnd() else { return };
    let h = windows::Win32::Foundation::HWND(h.0 as *mut core::ffi::c_void);
    let bits = (WS_EX_TRANSPARENT.0 | WS_EX_LAYERED.0) as i32;
    unsafe {
        let avant = GetWindowLongW(h, GWL_EXSTYLE);
        let apres = if passe { avant | bits } else { avant & !bits };
        if apres != avant {
            SetWindowLongW(h, GWL_EXSTYLE, apres);
            let _ = SetWindowPos(h, None, 0, 0, 0, 0, SWP_NOMOVE | SWP_NOSIZE | SWP_NOZORDER | SWP_NOACTIVATE | SWP_FRAMECHANGED);
        }
    }
}

/// Cache une fenêtre affichée par `montrer_sans_focus` : Tauri la croit déjà cachée et son propre hide() ne fait rien.
pub fn cacher(f: &WebviewWindow) {
    if let Ok(h) = f.hwnd() {
        let h = windows::Win32::Foundation::HWND(h.0);
        unsafe {
            let _ = windows::Win32::UI::WindowsAndMessaging::ShowWindow(h, windows::Win32::UI::WindowsAndMessaging::SW_HIDE);
        }
    }
}

pub fn ouvrir_pastille(app: &AppHandle) {
    let appli = app.state::<Appli>();
    if let Some(f) = app.get_webview_window("pastille") {
        montrer_sans_focus(&f);
        return;
    }
    let ini = crate::donnees::lire_reglages(&appli.chemins);
    let (largeur_ecran, hauteur_ecran) = app
        .primary_monitor()
        .ok()
        .flatten()
        .map(|m| (m.size().width as i32, m.size().height as i32))
        .unwrap_or((1920, 1080));
    let lire = |cle: &str, defaut: i32| crate::donnees::reglage(&ini, "pastille", cle, "").parse::<i32>().unwrap_or(defaut);
    let (mut x, mut y) = (lire("x", largeur_ecran - 300), lire("y", 80));
    if x < 0 || y < 0 || x > largeur_ecran - 60 || y > hauteur_ecran - 40 {
        (x, y) = (largeur_ecran - 300, 80);
    }
    let construite = WebviewWindowBuilder::new(app, "pastille", WebviewUrl::App("pastille.html".into()))
        .title("Compagnon - Pastille")
        .inner_size(250.0 * taille_texte(app), 46.0 * taille_texte(app))
        .decorations(false)
        .resizable(false)
        .always_on_top(true)
        .skip_taskbar(true)
        .focused(false)
        .visible(false)
        .build();
    match construite {
        Ok(f) => {
            let _ = f.set_position(tauri::PhysicalPosition::new(x, y));
            montrer_sans_focus(&f);
        }
        Err(e) => {
            appli.journaliser(&format!("Impossible d'ouvrir la pastille de capture : {e}"));
            return;
        }
    }
    suivre_jeu(app);
}

/// Suivi de la fenêtre active tant que la pastille ou la barre est affichée (aucune lecture du jeu : seulement quelle fenêtre est au premier plan).
pub fn suivre_jeu(app: &AppHandle) {
    let appli = app.state::<Appli>();
    if !appli.suivi_actif.swap(true, Ordering::SeqCst) {
        let app = app.clone();
        std::thread::spawn(move || {
            while app.get_webview_window("pastille").is_some() || crate::barre::visible(&app) {
                crate::capture::suivre_fenetre_active();
                std::thread::sleep(Duration::from_millis(300));
            }
            app.state::<Appli>().suivi_actif.store(false, Ordering::SeqCst);
        });
    }
}

/// Retient la position d'une petite fenêtre (« pastille » ou « guide ») dans la section du même nom des réglages.
pub fn memoriser_position(app: &AppHandle, label: &str) {
    let Some(f) = app.get_webview_window(label) else { return };
    if let Ok(p) = f.outer_position() {
        let appli = app.state::<Appli>();
        let _ = crate::donnees::ecrire_reglage(&appli.chemins, label, "x", &p.x.to_string());
        let _ = crate::donnees::ecrire_reglage(&appli.chemins, label, "y", &p.y.to_string());
    }
}

pub fn fermer_pastille(app: &AppHandle, prevenir: bool) {
    memoriser_position(app, "pastille");
    if let Some(f) = app.get_webview_window("pastille") {
        let _ = f.destroy();
    }
    if prevenir {
        let appli = app.state::<Appli>();
        let _ = crate::donnees::ecrire_reglage(&appli.chemins, "pastille", "actif", "0");
        appli.envoyer("main", r#"{"type":"pastille","actif":false}"#);
    }
}

pub fn regler_pastille(app: &AppHandle, actif: bool) {
    if actif {
        ouvrir_pastille(app);
    } else {
        fermer_pastille(app, false);
    }
    let appli = app.state::<Appli>();
    let _ = crate::donnees::ecrire_reglage(&appli.chemins, "pastille", "actif", if actif { "1" } else { "0" });
}

/// Menu « Ouvrir la capture du groupe » : affiche la pastille au premier plan et prévient l'interface.
pub fn ouvrir_capture_groupe(app: &AppHandle) {
    regler_pastille(app, true);
    if let Some(f) = app.get_webview_window("pastille") {
        let _ = f.set_always_on_top(true);
        montrer_sans_focus(&f);
    }
    app.state::<Appli>().envoyer("main", r#"{"type":"pastille","actif":true}"#);
}

/// Clic sur la pastille : capture de la fenêtre du jeu (pastille masquée pendant la copie), puis lecture du texte.
pub fn capturer_pour_mise_a_jour(app: &AppHandle) {
    let appli = app.state::<Appli>();
    let jeu = match crate::capture::fenetre_a_capturer() {
        Ok(h) => h,
        Err(e) => {
            appli.envoyer("main", json!({ "type": "capture-erreur", "auto": true, "message": e }).to_string());
            return;
        }
    };
    let masquees: Vec<_> = ["pastille", "barre"].into_iter().filter_map(|l| app.get_webview_window(l)).filter(est_affichee).collect();
    masquees.iter().for_each(cacher); // elles ne doivent pas figurer sur l'image
    std::thread::sleep(Duration::from_millis(150));
    let image = crate::capture::capturer_fenetre(jeu);
    masquees.iter().for_each(montrer_sans_focus);
    let message = match image {
        Ok(png) => crate::capture::message_capture(&png, "image/png", true),
        Err(e) => json!({ "type": "capture-erreur", "auto": true, "message": e }).to_string(),
    };
    appli.envoyer("main", message);
}

/// Capture de la fiche d'équipement pour l'onglet Équipement : l'image est renvoyée telle quelle à l'interface.
pub fn capturer_pour_stuff(app: &AppHandle) {
    let appli = app.state::<Appli>();
    let jeu = match crate::capture::fenetre_a_capturer() {
        Ok(h) => h,
        Err(e) => {
            appli.envoyer("main", json!({ "type": "equip-image", "ok": false, "message": e }).to_string());
            return;
        }
    };
    let masquees: Vec<_> = ["pastille", "barre"].into_iter().filter_map(|l| app.get_webview_window(l)).filter(est_affichee).collect();
    masquees.iter().for_each(cacher); // elles ne doivent pas figurer sur l'image
    std::thread::sleep(Duration::from_millis(150));
    let image = crate::capture::capturer_fenetre(jeu);
    masquees.iter().for_each(montrer_sans_focus);
    use base64::Engine;
    let message = match image {
        Ok(png) => json!({ "type": "equip-image", "ok": true, "img": base64::engine::general_purpose::STANDARD.encode(png) }).to_string(),
        Err(e) => json!({ "type": "equip-image", "ok": false, "message": e }).to_string(),
    };
    appli.envoyer("main", message);
}

// ── Confirmation des changements du groupe ───────────────

/// « changements§remarques » (lignes séparées par « | ») : petite fenêtre Appliquer / Annuler qui ne vole pas le focus au jeu.
pub fn ouvrir_confirmation(app: &AppHandle, param: &str) {
    if let Some(f) = app.get_webview_window("confirm") {
        let _ = f.destroy();
    }
    let (changements, remarques) = param.split_once('§').unwrap_or((param, ""));
    let lignes = |s: &str| if s.is_empty() { 0.0 } else { s.split('|').map(|l| (l.chars().count() / 50) as f64 + 1.0).sum::<f64>() };
    let hauteur = 110.0 + lignes(changements) * 20.0 + if remarques.is_empty() { 0.0 } else { 10.0 + lignes(remarques) * 18.0 };
    let url = format!("confirm.html?c={}&r={}&theme={}", encoder_url(changements), encoder_url(remarques), theme_courant(app));
    let construite = WebviewWindowBuilder::new(app, "confirm", WebviewUrl::App(url.into()))
        .title("Compagnon - Mettre à jour le groupe ?")
        .inner_size(LARGEUR_CONFIRM * taille_texte(app), hauteur.min(700.0) * taille_texte(app))
        .resizable(false)
        .minimizable(false)
        .maximizable(false)
        .always_on_top(true)
        .skip_taskbar(true)
        .focused(false)
        .center()
        .visible(false)
        .build();
    match construite {
        Ok(f) => montrer_sans_focus(&f),
        Err(e) => {
            let appli = app.state::<Appli>();
            appli.journaliser(&format!("Impossible d'afficher la confirmation du groupe : {e}"));
            appli.envoyer("main", r#"{"type":"capture-reponse","ok":false}"#);
        }
    }
}

const LARGEUR_CONFIRM: f64 = 416.0;

/// Hauteur du contenu de la confirmation, mesurée par sa page.
pub fn hauteur_confirmation(app: &AppHandle, hauteur: f64) {
    if let Some(f) = app.get_webview_window("confirm") {
        let zoom = taille_texte(app);
        let _ = f.set_size(LogicalSize::new(LARGEUR_CONFIRM * zoom, hauteur.clamp(90.0, 700.0) * zoom));
        let _ = f.center();
    }
}

/// Réponse de la confirmation (bouton, Échap, Entrée ou fermeture de la fenêtre).
pub fn repondre_confirmation(app: &AppHandle, ok: bool) {
    if let Some(f) = app.get_webview_window("confirm") {
        let _ = f.destroy();
    }
    app.state::<Appli>().envoyer("main", json!({ "type": "capture-reponse", "ok": ok }).to_string());
}
