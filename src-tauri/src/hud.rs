//! Chemin posé sur le jeu : fenêtre transparente au premier plan, commandée par la fenêtre « Salles à trous ».
//! Elle ne lit rien dans le jeu ; seule la position de la fenêtre de Dofus sert à la placer au même endroit relatif.

use std::{
    sync::atomic::{AtomicBool, Ordering},
    time::Duration,
};

use tauri::{AppHandle, Manager, PhysicalPosition, PhysicalSize, WebviewUrl, WebviewWindow, WebviewWindowBuilder};

use crate::{capture, donnees, fenetres, Appli};

/// Une carte du jeu : 29 demi-cases de large, 41 demi-hauteurs de case.
const RATIO: f64 = 870.0 / 615.0;

/// Place de la carte (centre, haut, largeur) en hauteurs de la zone de jeu. Mesurée sur quatre captures de Dofus 3.8 :
/// 1920 × 1009, 976 × 691 et 958 × 1000, à un pixel près.
const CALAGE: (f64, f64, f64) = (0.0, -0.0074, 1.2463);

static SUIVI: AtomicBool = AtomicBool::new(false);

type Cadre = (f64, f64, f64, f64); // gauche, haut, largeur, hauteur en pixels

/// Zone de jeu : Dofus la limite au plus grand rectangle 4/3 en hauteur, centré (bandes noires en haut et en bas si la fenêtre est étroite).
fn zone_utile((x, y, l, h): Cadre) -> Cadre {
    let utile = h.min(l * 0.75);
    (x, y + (h - utile) / 2.0, l, utile)
}

/// Repère de placement : la fenêtre du jeu, sinon l'écran principal.
fn repere(app: &AppHandle) -> Cadre {
    zone_utile(capture::zone_du_jeu().map(|z| z.0).unwrap_or_else(|| match app.primary_monitor().ok().flatten() {
        Some(m) => {
            let z = m.work_area();
            (z.position.x as f64, z.position.y as f64, z.size.width as f64, z.size.height as f64)
        }
        None => (0.0, 0.0, 1920.0, 1040.0),
    }))
}

/// Cadre du chemin dans le repère donné : réglage de l'utilisateur s'il existe, sinon le calage mesuré.
fn cible(app: &AppHandle, (gx, gy, gl, gh): Cadre) -> (i32, i32, u32, u32) {
    let ini = donnees::lire_reglages(&app.state::<Appli>().chemins);
    let lire = |cle: &str| donnees::reglage(&ini, "hud", cle, "").parse::<f64>().ok().filter(|v| v.is_finite());
    let (cx, y, l) = match (lire("cx"), lire("y"), lire("l")) {
        (Some(cx), Some(y), Some(l)) if (0.1..6.0).contains(&l) && cx.abs() < 3.0 && y.abs() < 3.0 => (cx, y, l),
        _ => CALAGE,
    };
    let largeur = l * gh;
    (
        (gx + gl / 2.0 + cx * gh - largeur / 2.0).round() as i32,
        (gy + y * gh).round() as i32,
        largeur.round() as u32,
        (largeur / RATIO).round() as u32,
    )
}

/// Pose le chemin s'il n'est pas déjà à sa place. La position d'abord : sur un écran d'une autre échelle, Windows change la taille après coup.
fn poser(app: &AppHandle, f: &WebviewWindow, repere: Cadre) {
    let (x, y, l, h) = cible(app, repere);
    if f.outer_position().is_ok_and(|p| p.x != x || p.y != y) {
        let _ = f.set_position(PhysicalPosition::new(x, y));
    }
    if f.inner_size().is_ok_and(|t| t.width.abs_diff(l) > 1 || t.height.abs_diff(h) > 1) {
        let _ = f.set_size(PhysicalSize::new(l, h));
    }
}

/// Tant que le chemin est demandé, il suit la fenêtre du jeu (déplacée, agrandie, autre écran, autre personnage) et disparaît
/// quand elle est réduite ou recouverte. Pendant le placement à la main, rien ne bouge.
fn suivre(app: &AppHandle) {
    if SUIVI.swap(true, Ordering::SeqCst) {
        return;
    }
    let app = app.clone();
    std::thread::spawn(move || {
        let mut vu = None;
        loop {
            std::thread::sleep(Duration::from_millis(120));
            let etat = app.state::<Appli>().annexes.lock().unwrap().get("hud").map(|e| e.0.clone()).unwrap_or_default();
            let Some(f) = app.get_webview_window("hud").filter(|_| !etat.is_empty()) else { break };
            let placement = etat.contains(r#""mode":"placer""#);
            let zone = capture::zone_du_jeu();
            let visible = placement || zone.is_some_and(|z| z.1);
            if let (Some(z), false, true) = (zone, placement, visible) {
                poser(&app, &f, zone_utile(z.0));
            }
            if vu != Some(visible) {
                vu = Some(visible);
                if visible {
                    fenetres::montrer_sans_focus(&f);
                } else {
                    fenetres::cacher(&f);
                }
                app.state::<Appli>().envoyer("trous", format!(r#"{{"type":"hud-jeu","visible":{visible}}}"#));
            }
        }
        SUIVI.store(false, Ordering::SeqCst);
    });
}

/// Retient la position actuelle (appelée quand le placement est terminé).
fn memoriser(app: &AppHandle, f: &WebviewWindow) {
    let (Ok(p), Ok(t)) = (f.inner_position(), f.inner_size()) else { return };
    let zone = repere(app);
    let (x, y, l, _) = cible(app, zone);
    if p.x.abs_diff(x) <= 1 && p.y.abs_diff(y) <= 1 && t.width.abs_diff(l) <= 1 {
        return; // rien n'a bougé : le calage exact vaut mieux qu'une position arrondie au pixel
    }
    let (gx, gy, gl, gh) = zone;
    let chemins = &app.state::<Appli>().chemins;
    let valeurs = [
        ("cx", (p.x as f64 + t.width as f64 / 2.0 - gx - gl / 2.0) / gh),
        ("y", (p.y as f64 - gy) / gh),
        ("l", t.width as f64 / gh),
    ];
    for (cle, v) in valeurs {
        let _ = donnees::ecrire_reglage(chemins, "hud", cle, &format!("{v:.5}"));
    }
}

/// Affiche le chemin. `mode` : « jeu » laisse passer les clics, « placer » et « modifier » les reçoivent.
pub fn afficher(app: &AppHandle, json: &str) -> Result<(), String> {
    let appli = app.state::<Appli>();
    let mode = serde_json::from_str::<serde_json::Value>(json).ok().and_then(|v| v["mode"].as_str().map(String::from)).unwrap_or_default();
    let (pret, avant) = {
        let mut annexes = appli.annexes.lock().unwrap();
        let entree = annexes.entry("hud".to_string()).or_insert((String::new(), false));
        let avant = std::mem::replace(&mut entree.0, json.to_string());
        (entree.1, avant)
    };
    let f = match app.get_webview_window("hud") {
        Some(f) => f,
        None => {
            appli.annexes.lock().unwrap().insert("hud".into(), (json.to_string(), false));
            WebviewWindowBuilder::new(app, "hud", WebviewUrl::App("hud.html".into()))
                .title("Compagnon - Chemin")
                .inner_size(870.0, 615.0)
                .transparent(true)
                .decorations(false)
                .shadow(false)
                .resizable(false)
                .always_on_top(true)
                .skip_taskbar(true)
                .focused(false)
                .visible(false)
                .build()
                .map_err(|e| e.to_string())?
        }
    };
    if avant.contains(r#""mode":"placer""#) && mode != "placer" {
        memoriser(app, &f);
    } else if avant.is_empty() {
        poser(app, &f, repere(app)); // première ouverture, ou réaffichage après avoir été masqué
    }
    f.set_ignore_cursor_events(mode == "jeu").map_err(|e| e.to_string())?;
    fenetres::montrer_sans_focus(&f);
    if pret {
        appli.envoyer("hud", json);
    }
    suivre(app);
    Ok(())
}

pub fn masquer(app: &AppHandle) {
    let Some(f) = app.get_webview_window("hud") else { return };
    let avant = app.state::<Appli>().annexes.lock().unwrap().get_mut("hud").map(|e| std::mem::take(&mut e.0)).unwrap_or_default();
    if avant.contains(r#""mode":"placer""#) {
        memoriser(app, &f);
    }
    fenetres::cacher(&f);
}

/// Oublie le réglage à la main et revient au calage mesuré.
pub fn recentrer(app: &AppHandle) {
    if let Some(f) = app.get_webview_window("hud") {
        for cle in ["cx", "y", "l"] {
            let _ = donnees::ecrire_reglage(&app.state::<Appli>().chemins, "hud", cle, "");
        }
        poser(app, &f, repere(app));
    }
}

/// Décale de (dx, dy) pixels et élargit de dl (le centre reste en place).
pub fn bouger(app: &AppHandle, param: &str) {
    let v: Vec<i32> = param.split(',').filter_map(|x| x.parse().ok()).filter(|x: &i32| x.abs() <= 400).collect();
    let (Some(f), [dx, dy, dl]) = (app.get_webview_window("hud"), v.as_slice()) else { return };
    let (Ok(p), Ok(t)) = (f.inner_position(), f.inner_size()) else { return };
    if *dl != 0 {
        let l = (t.width as i32 + dl).clamp(150, 8000);
        let h = (l as f64 / RATIO).round() as i32;
        let _ = f.set_size(PhysicalSize::new(l as u32, h as u32));
        let _ = f.set_position(PhysicalPosition::new(p.x - (l - t.width as i32) / 2, p.y - (h - t.height as i32) / 2));
    } else {
        let _ = f.set_position(PhysicalPosition::new(p.x + dx, p.y + dy));
    }
}

/// Nouvelle largeur donnée par la poignée du coin (le coin haut gauche reste en place).
pub fn taille(app: &AppHandle, param: &str) {
    if let (Some(f), Ok(l)) = (app.get_webview_window("hud"), param.parse::<i32>()) {
        let l = l.clamp(150, 8000);
        let _ = f.set_size(PhysicalSize::new(l as u32, (l as f64 / RATIO).round() as u32));
    }
}
