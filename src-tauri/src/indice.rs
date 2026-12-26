//! Bouton de chasse au trésor posé sur le jeu : à chaque clic (ou appui sur sa touche), une seule copie de l'écran sert à lire le panneau
//! de la chasse. Rien n'est surveillé entre deux clics et rien n'est envoyé au jeu : le joueur colle lui-même la commande /travel.

use std::collections::HashMap;
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::Mutex;
use std::time::Duration;

use base64::Engine;
use serde_json::{json, Value};
use tauri::{AppHandle, LogicalSize, Manager, WebviewUrl, WebviewWindow, WebviewWindowBuilder};
use tauri_plugin_clipboard_manager::ClipboardExt;
use tauri_plugin_global_shortcut::{GlobalShortcutExt, Shortcut};

use crate::reconnaissance::Image;
use crate::{barre, capture, donnees, fenetres, reseau, Appli};

const LARGEUR: f64 = 330.0;
const TOUCHE: &str = "F6";
/// Touche déclarée à Windows, seulement pendant que le bouton est affiché.
static PRISE: Mutex<Option<Shortcut>> = Mutex::new(None);
static LECTURE: AtomicBool = AtomicBool::new(false);

// ── Fenêtre ──────────────────────────────────────────────

fn visible(app: &AppHandle) -> bool {
    app.get_webview_window("indice").is_some_and(|f| fenetres::est_affichee(&f))
}

/// État du bouton pour la fenêtre de chasse (réglage) et pour le bouton lui-même.
pub fn envoyer_etat(app: &AppHandle) {
    let touche = touche(app);
    let active = PRISE.lock().unwrap().is_some();
    let texte = json!({ "type": "indice-etat", "visible": visible(app), "touche": touche, "active": active }).to_string();
    let appli = app.state::<Appli>();
    appli.envoyer("indice", texte.clone());
    appli.envoyer("chasse", texte);
}

pub fn basculer(app: &AppHandle, theme: &str) {
    if visible(app) {
        return fermer(app);
    }
    if app.get_webview_window("indice").is_none() {
        let zoom = fenetres::taille_texte(app);
        let construite = WebviewWindowBuilder::new(app, "indice", WebviewUrl::App(format!("indice.html?theme={theme}").into()))
            .title("Compagnon - Indice")
            .inner_size(LARGEUR * zoom, 46.0 * zoom)
            .decorations(false)
            .resizable(false)
            .always_on_top(true)
            .skip_taskbar(true)
            .focused(false)
            .visible(false)
            .build();
        match construite {
            Ok(f) => barre::placer(app, &f, "indice", LARGEUR, 120),
            Err(e) => return app.state::<Appli>().journaliser(&format!("Impossible d'ouvrir le bouton de chasse : {e}")),
        }
    }
    if let Some(f) = app.get_webview_window("indice") {
        fenetres::montrer_sans_focus(&f);
    }
    declarer_touche(app);
    envoyer_etat(app);
}

pub fn fermer(app: &AppHandle) {
    let remonte = std::mem::take(&mut *REMONTE.lock().unwrap());
    if let Some((f, p)) = app.get_webview_window("indice").filter(|_| remonte != 0).and_then(|f| f.outer_position().ok().map(|p| (f, p))) {
        let _ = f.set_position(tauri::PhysicalPosition::new(p.x, p.y + remonte)); // la vraie place est retenue
    }
    fenetres::memoriser_position(app, "indice");
    if let Some(f) = app.get_webview_window("indice") {
        fenetres::cacher(&f);
    }
    rendre_touche(app);
    envoyer_etat(app);
}

/// De combien de pixels le bouton est remonté pour que son message tienne à l'écran ; il redescend quand le message raccourcit.
static REMONTE: Mutex<i32> = Mutex::new(0);

/// Le joueur déplace lui-même le bouton : sa nouvelle place est la bonne.
pub fn deplacer(app: &AppHandle) {
    *REMONTE.lock().unwrap() = 0;
    if let Some(f) = app.get_webview_window("indice") {
        let _ = f.start_dragging();
    }
}

/// Hauteur du contenu, mesurée par la page.
pub fn hauteur(app: &AppHandle, h: f64) {
    if let Some(f) = app.get_webview_window("indice") {
        let zoom = fenetres::taille_texte(app);
        let h = h.clamp(40.0, 600.0) * zoom;
        let _ = f.set_size(LogicalSize::new(LARGEUR * zoom, h));
        let (Ok(p), Ok(Some(ecran)), Ok(echelle)) = (f.outer_position(), f.current_monitor(), f.scale_factor()) else { return };
        let zone = ecran.work_area();
        let avant = std::mem::take(&mut *REMONTE.lock().unwrap());
        let place = p.y + avant;
        let y = place.min(zone.position.y + zone.size.height as i32 - (h * echelle).ceil() as i32).max(zone.position.y.min(place));
        *REMONTE.lock().unwrap() = place - y;
        if y != p.y {
            let _ = f.set_position(tauri::PhysicalPosition::new(p.x, y));
        }
    }
}

/// Le clavier retourne au jeu après un clic sur le bouton.
pub fn rendre_la_main(app: &AppHandle) {
    if let Some(h) = app.get_webview_window("indice").and_then(|f| f.hwnd().ok()) {
        capture::revenir_au_jeu(h.0 as isize);
    }
}

// ── Touche ───────────────────────────────────────────────

fn touche(app: &AppHandle) -> String {
    donnees::reglage(&donnees::lire_reglages(&app.state::<Appli>().chemins), "indice", "touche", TOUCHE)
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
        envoyer_etat(app);
    }
}

pub fn changer_touche(app: &AppHandle, t: &str) {
    let connue = t == "aucune" || t.strip_prefix('F').and_then(|n| n.parse::<u8>().ok()).is_some_and(|n| (1..=12).contains(&n));
    if !connue {
        return;
    }
    let _ = donnees::ecrire_reglage(&app.state::<Appli>().chemins, "indice", "touche", t);
    if visible(app) {
        declarer_touche(app);
    }
    envoyer_etat(app);
}

/// Vrai si la touche appuyée est celle du bouton de chasse : même effet qu'un clic.
pub fn touche_appuyee(app: &AppHandle, r: &Shortcut) -> bool {
    let bonne = PRISE.lock().unwrap().as_ref() == Some(r);
    if bonne {
        app.state::<Appli>().envoyer("indice", r#"{"type":"indice-touche"}"#);
    }
    bonne
}

/// Copie « /travel x,y » (la page ne peut pas le faire elle-même quand le jeu a le clavier).
pub fn copier(app: &AppHandle, param: &str) {
    let c: Vec<i32> = param.split(',').filter_map(|v| v.parse().ok()).collect();
    if let [x, y] = c[..] {
        let ok = app.clipboard().write_text(format!("/travel {x},{y}")).is_ok();
        app.state::<Appli>().envoyer("indice", json!({ "type": "indice-copie", "ok": ok }).to_string());
    }
}

// ── Lecture du panneau ───────────────────────────────────

/// Repère orange de la ligne « Départ » : fond ardoise tout autour, texte blanc à sa droite. Du plus au moins probable : (x, y, hauteur).
fn reperes(im: &Image) -> Vec<(usize, usize, usize)> {
    let px = |x: usize, y: usize| {
        let k = 4 * (y * im.w + x);
        (im.px[k] as i32, im.px[k + 1] as i32, im.px[k + 2] as i32)
    };
    let orange = |(r, v, b): (i32, i32, i32)| r > 170 && r - b > 75 && r - v > 8 && r - v < 100;
    let ardoise = |(r, v, b): (i32, i32, i32)| b >= r - 2 && b - r < 45 && r < 95 && (r - v).abs() < 16;
    let mut vu = vec![false; im.w * im.h];
    let mut trouves = Vec::new();
    for y0 in 0..im.h {
        for x0 in 0..im.w {
            if vu[y0 * im.w + x0] || !orange(px(x0, y0)) {
                continue;
            }
            vu[y0 * im.w + x0] = true;
            let mut pile = vec![(x0, y0)];
            let (mut g, mut d, mut h, mut b, mut n) = (x0, x0, y0, y0, 0usize);
            while let Some((x, y)) = pile.pop() {
                n += 1;
                (g, d, h, b) = (g.min(x), d.max(x), h.min(y), b.max(y));
                for (u, v) in [(x + 1, y), (x.wrapping_sub(1), y), (x, y + 1), (x, y.wrapping_sub(1))] {
                    if u < im.w && v < im.h && !vu[v * im.w + u] && orange(px(u, v)) {
                        vu[v * im.w + u] = true;
                        pile.push((u, v));
                    }
                }
            }
            let (l, ht) = (d - g + 1, b - h + 1);
            // forme de goutte : 9 × 12 pixels à la taille normale de l'interface
            if !(7..=40).contains(&ht) || l * 10 < ht * 5 || l * 10 > ht * 11 || n * 100 < l * ht * 35 || g < 5 || h < 5 || d + 8 * ht >= im.w || b + 5 >= im.h {
                continue;
            }
            let autour: Vec<_> = (g - 3..=d + 3).flat_map(|x| [(x, h - 4), (x, b + 4)]).chain((h..=b).map(|y| (g - 4, y))).collect();
            if autour.iter().filter(|(x, y)| ardoise(px(*x, *y))).count() * 4 < autour.len() * 3 {
                continue;
            }
            let blancs = (h.saturating_sub(2)..=b + 2).flat_map(|y| (d + 2..d + 8 * ht).map(move |x| (x, y))).filter(|(x, y)| {
                let (r, v, bl) = px(*x, *y);
                r.min(v).min(bl) > 165
            });
            trouves.push((blancs.count() * 1000 / (ht * ht), g, h, ht));
        }
    }
    trouves.sort_by_key(|t| std::cmp::Reverse(t.0));
    trouves.into_iter().filter(|t| t.0 > 300).take(6).map(|(_, x, y, h)| (x, y, h)).collect()
}

fn decouper(im: &Image, (x, y, l, h): (usize, usize, usize, usize)) -> Image {
    let px = (y..y + h).flat_map(|v| im.px[(v * im.w + x) * 4..(v * im.w + x + l) * 4].iter().copied()).collect();
    Image { w: l, h, px }
}

/// Panneau de la chasse dans l'image du jeu : sa place, son image en PNG et ses mots, lus à trois agrandissements.
type Panneau = ((usize, usize, usize, usize), Vec<u8>, Vec<Vec<Value>>);
fn trouver_panneau(im: &Image) -> Result<Option<Panneau>, String> {
    let mots = |png: &[u8], echelle: f64| -> Result<Vec<Value>, String> {
        Ok(capture::lire_mots(png, echelle)?.into_iter().map(|m| json!({ "t": m.t, "x": m.x, "y": m.y, "w": m.w, "h": m.h })).collect())
    };
    let depart = |l: &[Value]| l.iter().any(|m| m["t"].as_str().is_some_and(|t| t.to_lowercase().contains("part")));
    for (x, y, h) in reperes(im) {
        let u = h as f64 / 12.0;
        let (gauche, haut) = (x.saturating_sub((26.0 * u) as usize), y.saturating_sub((56.0 * u) as usize));
        let cadre = (gauche, haut, ((280.0 * u) as usize).min(im.w - gauche), ((400.0 * u) as usize).min(im.h - haut));
        let coupe = decouper(im, cadre);
        let png = capture::encoder_png(&coupe.px, coupe.w as u32, coupe.h as u32)?;
        let premiere = mots(&png, 3.0 / u)?;
        if !depart(&premiere) {
            continue;
        }
        let autres = std::thread::scope(|s| {
            let fils = [2.0, 4.0].map(|e| s.spawn({ let (png, mots) = (&png, &mots); move || mots(png, e / u) }));
            fils.map(|f| f.join().ok().and_then(Result::ok).unwrap_or_default())
        });
        return Ok(Some((cadre, png, std::iter::once(premiere).chain(autres).collect())));
    }
    Ok(None)
}

fn message_panneau(app: &AppHandle) -> Result<Value, String> {
    let pas_vu = "Panneau de chasse introuvable : ouvre-le dans Dofus et vérifie que rien ne le recouvre.";
    for essai in 0..2 {
        // d'abord sans rien masquer ; si une fenêtre de Compagnon couvre le panneau, elles s'effacent un instant
        let affichees: Vec<WebviewWindow> = app.webview_windows().into_values().filter(|f| !matches!(f.label(), "main" | "hud") && fenetres::est_affichee(f)).collect();
        if essai == 1 {
            affichees.iter().for_each(fenetres::cacher);
            std::thread::sleep(Duration::from_millis(150));
        }
        let zone = capture::zone_du_jeu();
        let image = match zone {
            Some((z, true)) => capture::copier_pixels(z.0 as i32, z.1 as i32, z.2 as i32, z.3 as i32).map(|px| (z, px)),
            Some(_) => Err("La fenêtre de Dofus est cachée par une autre : ramène-la devant.".into()),
            None => Err("Aucune fenêtre de Dofus trouvée.".to_string()),
        };
        if essai == 1 {
            affichees.iter().for_each(fenetres::montrer_sans_focus);
        }
        let (z, px) = image?;
        let im = Image { w: z.2 as usize, h: z.3 as usize, px };
        if let Some((cadre, png, lectures)) = trouver_panneau(&im)? {
            let (g, h) = (z.0 as i32 + cadre.0 as i32, z.1 as i32 + cadre.1 as i32);
            let couvert = affichees.iter().any(|f| match (f.outer_position(), f.outer_size()) {
                (Ok(p), Ok(t)) => p.x < g + cadre.2 as i32 && p.x + t.width as i32 > g && p.y < h + cadre.3 as i32 && p.y + t.height as i32 > h,
                _ => false,
            });
            if essai == 1 || !couvert {
                return Ok(json!({ "type": "panneau", "img": base64::engine::general_purpose::STANDARD.encode(png), "lectures": lectures }));
            }
        }
    }
    Err(pas_vu.into())
}

/// Une lecture à la fois ; la réponse (« panneau » ou « panneau-erreur ») va au bouton.
pub fn lire(app: &AppHandle) {
    if LECTURE.swap(true, Ordering::SeqCst) {
        return;
    }
    let appli = app.state::<Appli>();
    let reponse = message_panneau(app).unwrap_or_else(|e| json!({ "type": "panneau-erreur", "message": e }));
    LECTURE.store(false, Ordering::SeqCst);
    appli.envoyer("indice", reponse.to_string());
}

// ── Indices gardés sur le PC ─────────────────────────────

/// Réponses de DofusDB déjà reçues (« x,y,direction » → { t: jour, c: cartes }), dans chasses.json : une recherche déjà faite est immédiate,
/// même sans connexion. Au-delà de 30 jours, la réponse est redemandée, et l'ancienne sert encore si DofusDB ne répond pas.
static GARDES: Mutex<Option<HashMap<String, Value>>> = Mutex::new(None);
const JOURS: i64 = 30;

fn aujourdhui() -> i64 {
    chrono::Utc::now().timestamp() / 86_400
}

fn avec_gardes<T>(appli: &Appli, f: impl FnOnce(&mut HashMap<String, Value>) -> T) -> T {
    let mut g = GARDES.lock().unwrap();
    f(g.get_or_insert_with(|| {
        std::fs::read_to_string(appli.chemins.data.join("chasses.json")).ok().and_then(|t| serde_json::from_str(&t).ok()).unwrap_or_default()
    }))
}

/// Réponse « chasse » (ou « chasse-erreur ») à « x,y,direction », depuis le PC si possible.
pub fn chercher(appli: &Appli, param: &str) -> String {
    let Some((x, y, dir)) = reseau::lire_chasse(param) else {
        return json!({ "type": "chasse-erreur", "message": "Paramètres invalides" }).to_string();
    };
    let cle = format!("{x},{y},{dir}");
    let message = |cartes: &Value| json!({ "type": "chasse", "x": x, "y": y, "dir": dir, "page": { "data": cartes } }).to_string();
    let garde = avec_gardes(appli, |g| g.get(&cle).cloned());
    if let Some(v) = garde.as_ref().filter(|v| v["t"].as_i64().is_some_and(|t| aujourdhui() - t <= JOURS)) {
        return message(&v["c"]);
    }
    match reseau::chasse(&appli.http, x, y, dir) {
        Ok(cartes) => {
            avec_gardes(appli, |g| {
                g.insert(cle, json!({ "t": aujourdhui(), "c": cartes }));
                // l'écriture se fait sous le verrou : deux réponses en même temps ne s'écrasent pas
                if let Err(e) = donnees::ecrire_atomique(&appli.chemins.data.join("chasses.json"), &serde_json::to_string(g).unwrap_or_default()) {
                    appli.journaliser(&format!("Indices de chasse non gardés : {e}"));
                }
            });
            message(&cartes)
        }
        Err(e) => match garde {
            Some(v) => message(&v["c"]),
            None => json!({ "type": "chasse-erreur", "x": x, "y": y, "dir": dir, "message": e }).to_string(),
        },
    }
}

/// Oublie les indices gardés (si le jeu a changé) ; ils se retéléchargent au fur et à mesure.
pub fn vider(appli: &Appli) -> String {
    let n = avec_gardes(appli, |g| std::mem::take(g).len());
    let fichier = appli.chemins.data.join("chasses.json");
    let _ = std::fs::remove_file(fichier.with_extension("json.bak"));
    let ok = !fichier.exists() || std::fs::remove_file(fichier).is_ok();
    json!({ "type": "chasse-vide", "ok": ok, "n": n }).to_string()
}

#[cfg(test)]
mod tests {
    use super::*;

    /// Panneau de fantaisie posé dans une image du jeu : fond ardoise, repère orange, texte blanc à sa droite.
    #[test]
    fn repere_du_depart() {
        let mut im = Image { w: 900, h: 600, px: [150u8, 170, 60, 255].repeat(900 * 600) };
        let mut rect = |x: usize, y: usize, l: usize, h: usize, c: [u8; 3]| {
            for v in y..y + h {
                for u in x..x + l {
                    im.px[4 * (v * 900 + u)..4 * (v * 900 + u) + 3].copy_from_slice(&c);
                }
            }
        };
        rect(500, 200, 277, 260, [55, 57, 80]);
        rect(521, 253, 9, 12, [240, 180, 50]); // départ
        rect(540, 254, 60, 10, [240, 240, 240]);
        rect(750, 305, 9, 12, [240, 180, 50]); // repère d'un indice, au bord droit
        rect(100, 100, 9, 12, [240, 180, 50]); // même couleur, mais dans le décor
        assert_eq!(reperes(&im), vec![(521, 253, 12)]);
    }

    /// Essai à la main : INDICE_IMAGE = capture de l'écran, puis « cargo test panneau_reel -- --ignored --nocapture ».
    #[test]
    #[ignore]
    fn panneau_reel() {
        for f in std::env::var("INDICE_IMAGE").unwrap().split(';') {
            let im = capture::decoder_image(&std::fs::read(f).unwrap()).unwrap();
            let t = std::time::Instant::now();
            let r = trouver_panneau(&im).unwrap();
            println!("{}", json!({ "ms": t.elapsed().as_millis() as u64, "cadre": r.as_ref().map(|p| p.0), "lectures": r.map(|p| p.2) }));
        }
    }
}
