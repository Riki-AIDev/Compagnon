//! Dessin posé sur le jeu : fenêtre transparente au premier plan, commandée par la fenêtre « Salles à trous » ou par l'aide au
//! combat de Barnabé (une seule à la fois).
//! Elle ne lit rien dans le jeu ; seule la position de la fenêtre de Dofus sert à la placer au même endroit relatif. Au début de son
//! tour, le joueur peut demander (une touche, une capture) la lecture des PV du personnage sous sa souris ; contre le Dark Vlad, la touche
//! de suite fait aussi une capture, pour lire le chat de combat.

use std::{
    sync::{
        atomic::{AtomicBool, Ordering},
        Mutex,
    },
    time::Duration,
};

use serde_json::json;
use tauri::{AppHandle, Manager, PhysicalPosition, PhysicalSize, WebviewUrl, WebviewWindow, WebviewWindowBuilder};
use tauri_plugin_global_shortcut::{GlobalShortcutExt, Shortcut};

use crate::{capture, donnees, fenetres, Appli};

/// Une carte du jeu : 29 demi-cases de large, 41 demi-hauteurs de case.
const RATIO: f64 = 870.0 / 615.0;

/// Place de la carte (centre, haut, largeur) en hauteurs de la zone de jeu. Mesurée sur quatre captures de Dofus 3.8 :
/// 1920 × 1009, 976 × 691 et 958 × 1000, à un pixel près.
const CALAGE: (f64, f64, f64) = (0.0, -0.0074, 1.2463);

static SUIVI: AtomicBool = AtomicBool::new(false);
/// Fenêtre d'aide à un combat (étapes et touches du clavier) ; None pour les autres.
pub fn combat(label: &str) -> Option<&'static str> {
    match label {
        "barnabe" => Some("barnabe"),
        "emeraude" => Some("emeraude"),
        "ame" => Some("ame"),
        _ => None,
    }
}
/// Fenêtre qui commande le dessin : « trous », « barnabe », « emeraude » ou « ame ».
static MAITRE: Mutex<&'static str> = Mutex::new("trous");
/// Partie de la fenêtre qui reçoit la souris en mode « survol » (gauche, haut, largeur, hauteur, en parts de la fenêtre) ; ailleurs, elle va au jeu.
static PANNEAU: Mutex<Cadre> = Mutex::new((0.0, 0.0, 0.0, 0.0));
/// Touches de l'aide au combat (étape suivante, étape précédente, lire les PV), déclarées à Windows seulement pendant que l'aide est sur le jeu.
static TOUCHES: Mutex<Vec<Shortcut>> = Mutex::new(Vec::new());

pub fn maitre() -> &'static str {
    *MAITRE.lock().unwrap()
}

/// Réserve les touches (« F8|F7 » ou « F8|F7|F9 ») ou les rend toutes (texte vide). Elles ne servent qu'à avancer dans l'aide : rien n'est envoyé au jeu.
pub fn regler_touches(app: &AppHandle, texte: &str) {
    let voulues: Vec<&str> = texte.split('|').filter(|t| !t.is_empty()).take(3).collect();
    // le verrou n'est jamais gardé pendant un appel à Windows : la touche appuyée au même moment l'attendrait
    let anciennes = std::mem::take(&mut *TOUCHES.lock().unwrap());
    for r in anciennes {
        let _ = app.global_shortcut().unregister(r);
    }
    let mut prises = Vec::new();
    let mut erreur = String::new();
    for t in &voulues {
        match t.parse::<Shortcut>() {
            Ok(r) if !app.global_shortcut().is_registered(r) && app.global_shortcut().register(r).is_ok() => prises.push(r),
            _ => {
                erreur = format!("La touche {t} est déjà utilisée par un autre logiciel : choisis-en une autre.");
                break;
            }
        }
    }
    if !erreur.is_empty() {
        for r in prises.drain(..) {
            let _ = app.global_shortcut().unregister(r);
        }
    }
    let actives = prises.len() >= 2;
    *TOUCHES.lock().unwrap() = prises;
    app.state::<Appli>().envoyer(maitre(), json!({ "type": "combat-touches", "actives": actives, "erreur": erreur }).to_string());
}

/// Après un changement du raccourci de la barre d'outils (qui libère tout), les touches du combat sont redéclarées.
pub fn redeclarer_touches(app: &AppHandle) {
    let prises = TOUCHES.lock().unwrap().clone();
    for r in prises {
        let _ = app.global_shortcut().register(r);
    }
}

/// Vrai si la touche appuyée est l'une des touches du combat : l'aide avance, recule d'une étape ou lit les PV sous la souris.
pub fn touche_appuyee(app: &AppHandle, r: &Shortcut) -> bool {
    let Some(rang) = TOUCHES.lock().unwrap().iter().position(|t| t == r) else { return false };
    if rang == 2 {
        lire_pv(app);
        return true;
    }
    if rang == 0 && lecture_du_chat(app) {
        suite_avec_chat(app);
        return true;
    }
    app.state::<Appli>().envoyer(maitre(), json!({ "type": "combat-touche", "sens": if rang == 0 { "suivant" } else { "precedent" } }).to_string());
    true
}

type Cadre = (f64, f64, f64, f64); // gauche, haut, largeur, hauteur en pixels

/// L'aide affichée propose-t-elle de lire les PV en ce moment ? (vérification des PV, ou tour du joueur)
fn lecture_proposee(app: &AppHandle) -> bool {
    let etat = app.state::<Appli>().annexes.lock().unwrap().get("hud").map(|e| e.0.clone()).unwrap_or_default();
    serde_json::from_str::<serde_json::Value>(&etat).is_ok_and(|v| v["mode"] == "survol" || (v["mode"] == "jeu" && v["bandeau"]["lire"] == true))
}

/// L'aide affichée veut-elle le chat de combat avec la touche de suite ?
fn lecture_du_chat(app: &AppHandle) -> bool {
    let etat = app.state::<Appli>().annexes.lock().unwrap().get("hud").map(|e| e.0.clone()).unwrap_or_default();
    serde_json::from_str::<serde_json::Value>(&etat).is_ok_and(|v| v["bandeau"]["chat"] == true)
}

/// Mots affichés et repères au sol (cases des combattants, celui qui joue), sur une seule copie de la fenêtre du jeu.
type Combat = (Option<Vec<serde_json::Value>>, capture::Reperes);
fn lire_combat(app: &AppHandle) -> Option<Combat> {
    let f = app.get_webview_window("hud")?;
    let (p, t) = (f.inner_position().ok()?, f.inner_size().ok()?);
    let ((x, y, l, h), px) = capture::copier_jeu(f.hwnd().ok()?.0 as isize).ok()?;
    let reperes = capture::reperes_au_sol(&px, l as usize, h as usize, (p.x as f64 - x, p.y as f64 - y), (t.width as f64 / 870.0, t.height as f64 / 615.0));
    let mots = capture::lire_texte(&capture::encoder_bmp(&px, l as u32, h as u32)).ok();
    Some((mots, reperes))
}

/// Touche de suite avec une seule copie de la fenêtre du jeu : ce qui y est lu part avec la touche (« chat » vaut null si la lecture a échoué).
fn suite_avec_chat(app: &AppHandle) {
    static EN_COURS: AtomicBool = AtomicBool::new(false);
    if EN_COURS.swap(true, Ordering::SeqCst) {
        return; // deux appuis rapprochés : une seule lecture, une seule étape
    }
    let app = app.clone();
    std::thread::spawn(move || {
        let (chat, reperes) = lire_combat(&app).unwrap_or_default();
        app.state::<Appli>().envoyer(maitre(), json!({ "type": "combat-touche", "sens": "suivant", "chat": chat, "reperes": reperes.json() }).to_string());
        EN_COURS.store(false, Ordering::SeqCst);
    });
}

/// Place du panneau dans la fenêtre, donnée par la page (« gauche,haut,largeur,hauteur » en millièmes).
pub fn panneau(param: &str) {
    let v: Vec<f64> = param.split(',').filter_map(|x| x.parse::<f64>().ok()).filter(|x| (0.0..=1000.0).contains(x)).map(|x| x / 1000.0).collect();
    if let [x, y, l, h] = v[..] {
        *PANNEAU.lock().unwrap() = (x, y, l, h);
    }
}

/// Position d'un point de l'écran dans la fenêtre transparente, en parts de sa taille.
fn dans_fenetre(f: &WebviewWindow, (x, y): (f64, f64)) -> Option<(f64, f64)> {
    let (p, t) = (f.inner_position().ok()?, f.inner_size().ok()?);
    Some(((x - p.x as f64) / t.width.max(1) as f64, (y - p.y as f64) / t.height.max(1) as f64))
}

fn sur_panneau((x, y): (f64, f64)) -> bool {
    let (px, py, pl, ph) = *PANNEAU.lock().unwrap();
    x >= px && y >= py && x < px + pl && y < py + ph
}

/// Touche « lire les PV », seulement quand l'aide la propose : une capture autour de la souris, les mots lus vont à la fenêtre du combat.
fn lire_pv(app: &AppHandle) {
    if !lecture_proposee(app) {
        return;
    }
    let app = app.clone();
    std::thread::spawn(move || {
        let Some(f) = app.get_webview_window("hud") else { return };
        let Some(s) = capture::souris() else { return };
        let m = match capture::lire_autour(s) {
            // le panneau de l'aide est aussi à l'écran : ses propres nombres ne comptent pas
            Ok(lectures) => {
                let garder = |mots: Vec<capture::Mot>| -> Vec<serde_json::Value> { mots
                    .into_iter()
                    .filter(|m| !dans_fenetre(&f, (m.x + m.w / 2.0, m.y + m.h / 2.0)).is_some_and(sur_panneau))
                    .map(|m| json!({ "t": m.t, "x": m.x - s.0, "y": m.y - s.1, "w": m.w, "h": m.h }))
                    .collect() };
                let lectures: Vec<_> = lectures.into_iter().map(garder).collect();
                json!({ "type": "pv-lus", "lectures": lectures, "souris": dans_fenetre(&f, s) })
            }
            Err(e) => json!({ "type": "pv-lus", "erreur": e }),
        };
        app.state::<Appli>().envoyer(maitre(), m.to_string());
    });
}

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
        let mut libre = None;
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
            if etat.contains(r#""mode":"survol""#) {
                // la souris va au jeu, sauf au-dessus du panneau des PV
                let passe = !capture::souris().and_then(|s| dans_fenetre(&f, s)).is_some_and(sur_panneau);
                if libre != Some(passe) {
                    libre = Some(passe);
                    fenetres::laisser_passer_souris(&f, passe);
                }
            } else {
                libre = None;
            }
            if vu != Some(visible) {
                vu = Some(visible);
                if visible {
                    fenetres::montrer_sans_focus(&f);
                } else {
                    fenetres::cacher(&f);
                }
                app.state::<Appli>().envoyer(maitre(), format!(r#"{{"type":"hud-jeu","visible":{visible}}}"#));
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

/// Affiche le dessin de la fenêtre `qui`. `mode` : « jeu » laisse passer les clics ; « placer », « modifier » et « saisie » les reçoivent ;
/// « survol » les laisse passer sauf sur le panneau.
pub fn afficher(app: &AppHandle, qui: &str, json: &str) -> Result<(), String> {
    let appli = app.state::<Appli>();
    let qui = combat(qui).unwrap_or("trous");
    let ancien = std::mem::replace(&mut *MAITRE.lock().unwrap(), qui);
    if ancien != qui {
        appli.envoyer(ancien, r#"{"type":"hud-ferme"}"#); // l'autre outil laisse sa place
        if combat(ancien).is_some() {
            regler_touches(app, "");
        }
    }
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
    if mode != "survol" || !avant.contains(r#""mode":"survol""#) {
        fenetres::laisser_passer_souris(&f, mode == "jeu" || mode == "survol");
    }
    if (avant.contains(r#""mode":"saisie""#) || avant.contains(r#""mode":"survol""#)) && mode == "jeu" {
        if let Ok(h) = f.hwnd() {
            capture::revenir_au_jeu(h.0 as isize); // les clics du tour du démon sont finis : le clavier retourne au jeu
        }
    }
    fenetres::montrer_sans_focus(&f);
    if pret {
        appli.envoyer("hud", json);
    }
    suivre(app);
    Ok(())
}

/// Retire le dessin de la fenêtre `qui` (sans effet si c'est l'autre outil qui l'utilise).
pub fn masquer(app: &AppHandle, qui: &str) {
    if maitre() != qui {
        return;
    }
    if combat(qui).is_some() {
        regler_touches(app, "");
    }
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
