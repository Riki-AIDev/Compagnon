//! Missions de guilde : lecture du texte d'une seule copie de la fenêtre de Dofus, à chaque clic sur « Lire » (jamais de surveillance, rien n'est envoyé au jeu),
//! ou d'une capture collée par le joueur. L'interface (68b-missions-lecture.js) y reconnaît les missions ; l'image n'est ni gardée ni envoyée.

use std::time::Duration;

use base64::Engine;
use serde_json::{json, Value};
use tauri::{AppHandle, Manager};

use crate::{capture, fenetres};

/// Le jeu doit être visible : la fenêtre principale se réduit le temps de la lecture.
pub fn debut(app: &AppHandle) {
    if let Some(f) = app.get_webview_window("main") {
        let _ = f.minimize();
    }
}

fn copier(app: &AppHandle) -> Result<Vec<u8>, String> {
    if let Some(f) = app.get_webview_window("main").filter(|f| fenetres::est_affichee(f) && !f.is_minimized().unwrap_or(true)) {
        let _ = f.minimize();
        std::thread::sleep(Duration::from_millis(350));
    }
    let (z, devant) = capture::zone_du_jeu().ok_or("Aucune fenêtre de Dofus trouvée.")?;
    if !devant {
        return Err("La fenêtre de Dofus est cachée par une autre : ramène-la devant.".into());
    }
    let (x, y, l, h) = (z.0 as i32, z.1 as i32, z.2 as i32, z.3 as i32);
    let dessus: Vec<_> = app
        .webview_windows()
        .into_values()
        .filter(|f| f.label() != "main" && fenetres::est_affichee(f))
        .filter(|f| matches!((f.outer_position(), f.outer_size()), (Ok(p), Ok(t)) if p.x < x + l && p.x + t.width as i32 > x && p.y < y + h && p.y + t.height as i32 > y))
        .collect();
    dessus.iter().for_each(fenetres::cacher); // nos petites fenêtres ne doivent pas cacher la liste
    std::thread::sleep(Duration::from_millis(80));
    let px = capture::copier_pixels(x, y, l, h);
    dessus.iter().for_each(fenetres::montrer_sans_focus);
    Ok(capture::encoder_bmp(&px?, l as u32, h as u32))
}

fn message(source: &str, lu: Result<Vec<Value>, String>) -> String {
    match lu {
        Ok(mots) => json!({ "type": "missions-lues", "source": source, "ok": true, "mots": mots }),
        Err(e) => json!({ "type": "missions-lues", "source": source, "ok": false, "message": e }),
    }
    .to_string()
}

pub fn lire(app: &AppHandle) -> String {
    message("jeu", copier(app).and_then(|i| capture::lire_texte(&i)))
}

/// Capture collée dans la fenêtre des missions (base64).
pub fn lire_image(donnee: &str) -> String {
    let image = if donnee.len() > 60_000_000 { Err("Image trop grande.".to_string()) } else { base64::engine::general_purpose::STANDARD.decode(donnee).map_err(|_| "Image illisible.".to_string()) };
    message("image", image.and_then(|i| capture::lire_texte(&i)))
}
