//! Capture de la fenêtre de Dofus (sur clic de la pastille, ou sur la touche « lire les PV » de l'aide au combat) et lecture du texte avec l'OCR intégré à Windows.
//! Rien n'est lu dans le jeu : seule l'image affichée à l'écran est copiée, et seulement quand l'utilisateur le demande.

use std::sync::atomic::{AtomicIsize, Ordering};

use base64::Engine;
use serde_json::json;
use windows::core::{BOOL, HSTRING};
use windows::Graphics::Imaging::{
    BitmapAlphaMode, BitmapBounds, BitmapDecoder, BitmapInterpolationMode, BitmapPixelFormat, BitmapTransform, ColorManagementMode, ExifOrientationMode,
};
use windows::Media::Ocr::OcrEngine;
use windows::Storage::Streams::{DataWriter, InMemoryRandomAccessStream};
use windows::Win32::Foundation::{CloseHandle, HWND, LPARAM, POINT, RECT};
use windows::Win32::Graphics::Dwm::{DwmFlush, DwmGetWindowAttribute, DWMWA_EXTENDED_FRAME_BOUNDS};
use windows::Win32::Graphics::Gdi::{
    BitBlt, ClientToScreen, CreateCompatibleBitmap, CreateCompatibleDC, DeleteDC, DeleteObject, GetDC, GetDIBits, ReleaseDC, SelectObject, BITMAPINFO,
    BITMAPINFOHEADER, BI_RGB, CAPTUREBLT, DIB_RGB_COLORS, SRCCOPY,
};
use windows::Win32::System::Threading::{OpenProcess, QueryFullProcessImageNameW, PROCESS_NAME_WIN32, PROCESS_QUERY_LIMITED_INFORMATION};
use windows::Win32::UI::WindowsAndMessaging::{
    EnumWindows, GetAncestor, GetClassNameW, GetClientRect, GetCursorPos, GetForegroundWindow, GetWindowTextW, GetWindowThreadProcessId, IsIconic, IsWindow, IsWindowVisible, SetForegroundWindow, SetWindowDisplayAffinity,
    WindowFromPoint, GA_ROOT, WDA_EXCLUDEFROMCAPTURE, WDA_NONE,
};

/// Dernière fenêtre active qui n'est pas Compagnon (Dofus ou non), et dernière fenêtre de Dofus.
pub static DERNIER_ACTIF: AtomicIsize = AtomicIsize::new(0);
pub static DERNIER_JEU: AtomicIsize = AtomicIsize::new(0);

fn hwnd(v: isize) -> HWND {
    HWND(v as *mut core::ffi::c_void)
}

fn texte_fenetre(h: HWND) -> String {
    let mut tampon = [0u16; 512];
    let n = unsafe { GetWindowTextW(h, &mut tampon) };
    String::from_utf16_lossy(&tampon[..n.max(0) as usize])
}

fn classe_fenetre(h: HWND) -> String {
    let mut tampon = [0u16; 256];
    let n = unsafe { GetClassNameW(h, &mut tampon) };
    String::from_utf16_lossy(&tampon[..n.max(0) as usize])
}

fn processus(h: HWND) -> (u32, String) {
    let mut pid = 0u32;
    unsafe { GetWindowThreadProcessId(h, Some(&mut pid)) };
    let mut nom = String::new();
    if let Ok(p) = unsafe { OpenProcess(PROCESS_QUERY_LIMITED_INFORMATION, false, pid) } {
        let mut tampon = [0u16; 1024];
        let mut taille = tampon.len() as u32;
        if unsafe { QueryFullProcessImageNameW(p, PROCESS_NAME_WIN32, windows::core::PWSTR(tampon.as_mut_ptr()), &mut taille) }.is_ok() {
            let chemin = String::from_utf16_lossy(&tampon[..taille as usize]);
            nom = chemin.rsplit('\\').next().unwrap_or_default().to_string();
        }
        let _ = unsafe { CloseHandle(p) };
    }
    (pid, nom)
}

/// Titre terminé par un numéro de version suivi d'un mot (« … 3.8.4.8 - Release »).
fn titre_de_jeu(titre: &str) -> bool {
    let Some((avant, apres)) = titre.trim_end().rsplit_once('-') else { return false };
    let mot = apres.trim();
    let version = avant.trim_end().rsplit(char::is_whitespace).next().unwrap_or("");
    !mot.is_empty()
        && mot.chars().all(|c| c.is_alphanumeric() || c == '_')
        && version.split('.').count() >= 3
        && version.split('.').all(|p| !p.is_empty() && p.chars().all(|c| c.is_ascii_digit()))
}

/// Fenêtre du jeu : le client Dofus (processus « Dofus… ») ou un titre du type « … 3.8.4.8 - Release ».
fn est_fenetre_dofus(h: HWND) -> bool {
    processus(h).1.to_ascii_lowercase().starts_with("dofus") || titre_de_jeu(&texte_fenetre(h))
}

fn jeu_affiche(h: HWND) -> bool {
    unsafe {
        let mut r = RECT::default();
        IsWindowVisible(h).as_bool() && !IsIconic(h).as_bool() && GetClientRect(h, &mut r).is_ok() && r.bottom > 150 && est_fenetre_dofus(h)
    }
}

/// Nom possible d'un personnage : des lettres et des tirets.
pub fn nom_de_personnage(nom: &str) -> bool {
    (2..=30).contains(&nom.chars().count()) && nom.starts_with(char::is_alphabetic) && nom.chars().all(|c| c.is_alphabetic() || c == '-')
}

/// Nom et classe du personnage dans le titre d'une fenêtre du jeu (« Nom - Classe - 3.8.4.9 - Release ») ; rien avant l'entrée en jeu.
fn personnage_du_titre(titre: &str) -> Option<(String, String)> {
    let parties: Vec<&str> = titre.split(" - ").map(str::trim).collect();
    (titre_de_jeu(titre) && parties.len() >= 4 && nom_de_personnage(parties[0])).then(|| (parties[0].to_string(), parties[1].to_string()))
}

/// Personnages (nom, classe) des fenêtres de Dofus ouvertes (réduites comprises), et nom de celui de la fenêtre active ou la plus en avant. Seuls les titres sont lus.
pub fn personnages_ouverts() -> (Vec<(String, String)>, Option<String>) {
    unsafe extern "system" fn voir(h: HWND, liste: LPARAM) -> BOOL {
        if IsWindowVisible(h).as_bool() {
            if let Some(n) = personnage_du_titre(&texte_fenetre(h)) {
                let liste = &mut *(liste.0 as *mut Vec<(String, String)>);
                if !liste.contains(&n) {
                    liste.push(n);
                }
            }
        }
        BOOL(1)
    }
    let mut noms: Vec<(String, String)> = Vec::new();
    let _ = unsafe { EnumWindows(Some(voir), LPARAM(&mut noms as *mut Vec<(String, String)> as isize)) };
    (noms, fenetre_du_jeu().and_then(|h| personnage_du_titre(&texte_fenetre(h))).map(|p| p.0))
}

/// Fenêtre de Dofus active, sinon la plus en avant.
fn fenetre_du_jeu() -> Option<HWND> {
    unsafe extern "system" fn voir(h: HWND, trouvee: LPARAM) -> BOOL {
        let bonne = jeu_affiche(h);
        if bonne {
            *(trouvee.0 as *mut isize) = h.0 as isize;
        }
        BOOL(!bonne as i32) // l'énumération va de la fenêtre la plus en avant à la plus en arrière : on garde la première
    }
    unsafe {
        let mut h = GetForegroundWindow();
        if h.0.is_null() || !jeu_affiche(h) {
            let mut v = 0isize;
            let _ = EnumWindows(Some(voir), LPARAM(&mut v as *mut isize as isize));
            h = hwnd(v);
        }
        (!h.0.is_null()).then_some(h)
    }
}

/// Fenêtre au premier plan (0 s'il n'y en a pas).
pub fn premier_plan() -> isize {
    unsafe { GetForegroundWindow().0 as isize }
}

pub fn est_jeu(h: isize) -> bool {
    h != 0 && est_fenetre_dofus(hwnd(h))
}

/// Met une fenêtre de Compagnon au premier plan, avec le clavier.
pub fn prendre_la_main(h: isize) {
    unsafe {
        let _ = SetForegroundWindow(hwnd(h));
    }
}

/// Remet la fenêtre du jeu au premier plan si c'est `depuis` (une fenêtre de Compagnon où l'on vient de cliquer) qui y est.
pub fn revenir_au_jeu(depuis: isize) {
    unsafe {
        if GetForegroundWindow().0 as isize == depuis {
            if let Some(h) = fenetre_du_jeu() {
                let _ = SetForegroundWindow(h);
            }
        }
    }
}

/// Zone d'affichage de la fenêtre de Dofus active, sinon de la plus en avant : (gauche, haut, largeur, hauteur) en pixels,
/// et vrai si son centre n'est pas caché par une autre application. Seule la position des fenêtres est lue.
pub fn zone_du_jeu() -> Option<((f64, f64, f64, f64), bool)> {
    let h = fenetre_du_jeu()?;
    unsafe {
        let (mut r, mut p) = (RECT::default(), POINT::default());
        GetClientRect(h, &mut r).ok()?;
        if !ClientToScreen(h, &mut p).as_bool() {
            return None;
        }
        let dessus = GetAncestor(WindowFromPoint(POINT { x: p.x + r.right / 2, y: p.y + r.bottom / 2 }), GA_ROOT);
        let degage = dessus == h || processus(dessus).0 == std::process::id();
        Some(((p.x as f64, p.y as f64, r.right as f64, r.bottom as f64), degage))
    }
}

/// Appelée toutes les 300 ms tant que la pastille est ouverte : retient la dernière fenêtre active hors Compagnon et bureau.
pub fn suivre_fenetre_active() {
    let h = unsafe { GetForegroundWindow() };
    if h.0.is_null() || processus(h).0 == std::process::id() {
        return;
    }
    if matches!(classe_fenetre(h).as_str(), "Progman" | "WorkerW" | "Shell_TrayWnd" | "Shell_SecondaryTrayWnd") {
        return;
    }
    DERNIER_ACTIF.store(h.0 as isize, Ordering::SeqCst);
    if est_fenetre_dofus(h) {
        DERNIER_JEU.store(h.0 as isize, Ordering::SeqCst);
    }
}

/// Vérifie que la capture est possible : renvoie la fenêtre du jeu, ou le message à afficher.
pub fn fenetre_a_capturer() -> Result<isize, String> {
    let jeu = DERNIER_JEU.load(Ordering::SeqCst);
    if jeu == 0 || !unsafe { IsWindow(Some(hwnd(jeu))) }.as_bool() {
        return Err("Aucune fenêtre de Dofus trouvée : clique d'abord sur la fenêtre du jeu, puis sur le bouton de capture.".into());
    }
    if DERNIER_ACTIF.load(Ordering::SeqCst) != jeu {
        return Err("La dernière fenêtre active n'est pas Dofus : clique sur le jeu, puis sur le bouton de capture. Rien n'a été capturé.".into());
    }
    if unsafe { IsIconic(hwnd(jeu)) }.as_bool() {
        return Err("La fenêtre du jeu est réduite : rouvre-la avant de capturer.".into());
    }
    Ok(jeu)
}

/// Copie de l'écran à l'emplacement de la fenêtre (comme une capture d'écran), en PNG.
pub fn capturer_fenetre(h: isize) -> Result<Vec<u8>, String> {
    let h = hwnd(h);
    let mut r = RECT::default();
    unsafe { DwmGetWindowAttribute(h, DWMWA_EXTENDED_FRAME_BOUNDS, &mut r as *mut RECT as *mut _, std::mem::size_of::<RECT>() as u32) }
        .map_err(|e| format!("Position de la fenêtre introuvable : {e}"))?;
    copier_ecran(r.left, r.top, r.right - r.left, r.bottom - r.top)
}

/// Position de la souris à l'écran, en pixels.
pub fn souris() -> Option<(f64, f64)> {
    let mut p = POINT::default();
    unsafe { GetCursorPos(&mut p) }.ok()?;
    Some((p.x as f64, p.y as f64))
}

/// Mots affichés autour de la souris (640 × 420 pixels au plus, dans la fenêtre du jeu), en pixels de l'écran. Une seule copie, à la demande,
/// lue de plusieurs façons.
pub fn lire_autour((sx, sy): (f64, f64)) -> Result<Vec<Vec<Mot>>, String> {
    let Some(((x, y, l, h), true)) = zone_du_jeu() else { return Err("La fenêtre de Dofus n'est pas au premier plan.".into()) };
    if sx < x || sy < y || sx >= x + l || sy >= y + h {
        return Err("Passe la souris sur un personnage du jeu.".into());
    }
    let (cl, ch) = (l.min(640.0), h.min(420.0));
    let (cx, cy) = ((sx - cl / 2.0).clamp(x, x + l - cl).round(), (sy - ch / 2.0).clamp(y, y + h - ch).round());
    let png = copier_ecran(cx as i32, cy as i32, cl as i32, ch as i32)?;
    let lectures = lire_varie(&png, (sx - cx, sy - cy))?;
    Ok(lectures.into_iter().map(|l| l.into_iter().map(|m| Mot { x: m.x + cx, y: m.y + cy, ..m }).collect()).collect())
}

/// Une seule copie de la fenêtre du jeu, à la demande, si elle est au premier plan : (gauche, haut, largeur, hauteur) et pixels RGBA.
/// « cachee » (notre aide, dessinée par-dessus) est écartée de la copie ; elle reste visible à l'écran.
pub fn copier_jeu(cachee: isize) -> Result<((f64, f64, f64, f64), Vec<u8>), String> {
    let Some((z, true)) = zone_du_jeu() else { return Err("La fenêtre de Dofus n'est pas au premier plan.".into()) };
    Ok((z, sans_fenetre(cachee, || copier_pixels(z.0 as i32, z.1 as i32, z.2 as i32, z.3 as i32))?))
}

fn sans_fenetre<T>(h: isize, copie: impl FnOnce() -> T) -> T {
    unsafe {
        if SetWindowDisplayAffinity(hwnd(h), WDA_EXCLUDEFROMCAPTURE).is_ok() {
            let _ = (DwmFlush(), DwmFlush()); // Windows doit avoir recomposé l'écran sans elle
        }
        let r = copie();
        let _ = SetWindowDisplayAffinity(hwnd(h), WDA_NONE);
        r
    }
}

/// Repères que le jeu dessine au sol pendant un combat : cases candidates, les plus nettes d'abord, avec la part du dessin retrouvée.
#[derive(Debug, Default)]
pub struct Reperes {
    /// cercle orange des adversaires
    pub adverse: Vec<(usize, f64)>,
    /// cercle bleu des alliés
    pub allie: Vec<(usize, f64)>,
    /// chevrons blancs de celui qui joue
    pub tour: Vec<(usize, f64)>,
}

impl Reperes {
    pub fn json(&self) -> serde_json::Value {
        serde_json::json!({ "adverse": self.adverse, "allie": self.allie, "tour": self.tour })
    }
}

/// Cherche ces repères sur les 560 cases. Seule la moitié basse des dessins compte, le personnage cache l'autre. « coin » et « echelle » placent le
/// dessin de 870 × 615 dans l'image.
pub fn reperes_au_sol(px: &[u8], l: usize, h: usize, coin: (f64, f64), echelle: (f64, f64)) -> Reperes {
    let point = |x: f64, y: f64| -> [u32; 3] {
        let (x, y) = (x.round(), y.round());
        if x < 0.0 || y < 0.0 || x >= l as f64 || y >= h as f64 {
            return [0; 3];
        }
        let p = &px[(y as usize * l + x as usize) * 4..];
        [p[0] as u32, p[1] as u32, p[2] as u32]
    };
    // presque sans bleu, contrairement aux dégâts écrits en rouge au-dessus des personnages
    let orange = |[r, v, b]: [u32; 3]| r > 140 && r * 10 > v * 16 && b * 100 < r * 16;
    let bleu = |[r, v, b]: [u32; 3]| b > 150 && b * 10 > r * 18 && b * 100 > v * 125;
    let blanc = |p: [u32; 3]| p.iter().all(|c| *c > 205);
    // meilleure part des points trouvée en déplaçant un peu le dessin
    let meilleure = |(cx, cy): (f64, f64), (dx, dy): (i32, std::ops::RangeInclusive<i32>), vus: &dyn Fn(f64, f64) -> f64| {
        let mut note: f64 = 0.0;
        for x in -dx..=dx {
            for y in dy.clone() {
                note = note.max(vus(cx + x as f64, cy + y as f64));
            }
        }
        note
    };
    let arc: Vec<(f64, f64)> = (0..=18).map(|k| (k as f64 * 10.0).to_radians()).map(|a| (a.cos() * 17.3 * echelle.0, a.sin() * 8.6 * echelle.1)).collect();
    let cercle = |c: (f64, f64), teinte: &dyn Fn([u32; 3]) -> bool| {
        meilleure(c, (2, -2..=4), &|x, y| arc.iter().filter(|(a, b)| [0.93, 1.0, 1.07].iter().any(|r| teinte(point(x + a * r, y + b * r)))).count() as f64 / arc.len() as f64)
    };
    // cercle dont le bas est caché par un bloc du décor : tout un côté, du haut vers le bas, à un point près
    let cotes: [Vec<(f64, f64)>; 2] = [0.0, 180.0].map(|d: f64| (-5..=4).map(|k| (d + k as f64 * if d > 0.0 { -10.0 } else { 10.0 }).to_radians()).map(|a| (a.cos() * 17.3 * echelle.0, a.sin() * 8.6 * echelle.1)).collect());
    let entame = |c: (f64, f64), teinte: &dyn Fn([u32; 3]) -> bool| {
        cotes.iter().any(|arc| meilleure(c, (2, -2..=4), &|x, y| arc.iter().filter(|(a, b)| [0.93, 1.0, 1.07].iter().any(|r| teinte(point(x + a * r, y + b * r)))).count() as f64) >= 9.0)
    };
    const BAS: [(f64, f64); 7] = [(-8.3, 7.6), (-5.5, 9.0), (-2.8, 10.0), (0.0, 10.7), (2.8, 10.0), (5.5, 9.0), (8.3, 7.6)];
    const COTE: [(f64, f64); 4] = [(24.2, 0.0), (22.1, 1.0), (20.1, 2.1), (18.0, 3.1)];
    let chevron = |c: (f64, f64), dessin: &[(f64, f64)], sens: f64| {
        meilleure(c, (3, -3..=4), &|x, y| dessin.iter().filter(|(a, b)| blanc(point(x + a * sens * echelle.0, y + b * echelle.1))).count() as f64 / dessin.len() as f64)
    };
    let mut r = Reperes::default();
    for n in 0..560 {
        let (rang, col) = (n / 14, n % 14);
        let c = (coin.0 + (2 * col + rang % 2 + 1) as f64 * 30.0 * echelle.0, coin.1 + (rang + 1) as f64 * 15.0 * echelle.1);
        let bas = chevron(c, &BAS, 1.0);
        let tour = if bas > 0.5 { (bas * 2.0 + chevron(c, &COTE, 1.0) + chevron(c, &COTE, -1.0)) / 4.0 } else { 0.0 };
        let mut adverse = cercle(c, &orange);
        if (0.15..0.5).contains(&adverse) && entame(c, &orange) {
            adverse = 0.5;
        }
        for (liste, note) in [(&mut r.adverse, adverse), (&mut r.allie, cercle(c, &bleu)), (&mut r.tour, tour)] {
            if note > 0.3 {
                liste.push((n, note));
            }
        }
    }
    for liste in [&mut r.adverse, &mut r.allie, &mut r.tour] {
        liste.sort_by(|a, b| b.1.total_cmp(&a.1));
        liste.truncate(12);
    }
    r
}

/// Même image lue de cinq façons : sur le décor du jeu, l'OCR de Windows ne voit un petit texte que selon le cadrage et le contraste.
/// Chaque façon : largeur et hauteur du cadre autour du point, agrandissement, couleurs (0 telles quelles, 1 gris inversé, 2 texte clair en noir).
fn lire_varie(png: &[u8], centre: (f64, f64)) -> Result<Vec<Vec<Mot>>, String> {
    let im = crate::reconnaissance::lire_png(png)?;
    let facon = |(l, h, echelle, couleurs): (usize, usize, f64, u8)| -> Result<Vec<Mot>, String> {
        let (l, h) = (im.w.min(l), im.h.min(h));
        let place = |c: f64, taille: usize, total: usize| (c - taille as f64 / 2.0).clamp(0.0, (total - taille) as f64) as usize;
        let (x0, y0) = (place(centre.0, l, im.w), place(centre.1, h, im.h));
        let mut px = Vec::with_capacity(l * h * 4);
        for y in y0..y0 + h {
            for p in im.px[(y * im.w + x0) * 4..(y * im.w + x0 + l) * 4].chunks_exact(4) {
                let (r, v, b) = (p[0], p[1], p[2]);
                match couleurs {
                    0 => px.extend([r, v, b, 255]),
                    1 => px.extend([[255 - ((r as u32 * 30 + v as u32 * 59 + b as u32 * 11) / 100) as u8; 3].as_slice(), &[255]].concat()),
                    _ => px.extend([[255 - r.min(v).min(b); 3].as_slice(), &[255]].concat()),
                }
            }
        }
        let mots = lire_mots(&encoder_png(&px, l as u32, h as u32)?, echelle)?;
        Ok(mots.into_iter().map(|m| Mot { x: m.x + x0 as f64, y: m.y + y0 as f64, ..m }).collect())
    };
    let facons = [(360, 240, 2.0, 2), (360, 240, 2.0, 0), (360, 240, 2.0, 1), (240, 160, 2.0, 2), (640, 420, 4.0, 1)];
    std::thread::scope(|s| {
        let en_cours: Vec<_> = facons.map(|x| s.spawn({ let facon = &facon; move || facon(x) })).into_iter().collect();
        en_cours.into_iter().map(|t| t.join().unwrap_or_else(|_| Err("La lecture a échoué.".into()))).collect()
    })
}

/// Image sans compression (BMP) : bien plus rapide que le PNG quand elle ne sert qu'à être lue.
pub fn encoder_bmp(pixels: &[u8], l: u32, h: u32) -> Vec<u8> {
    let taille = l * h * 4;
    let mut o = Vec::with_capacity(54 + taille as usize);
    o.extend(b"BM");
    for v in [54 + taille, 0, 54, 40, l, (h as i32).wrapping_neg() as u32, 1 | 32 << 16, 0, taille, 0, 0, 0, 0] {
        o.extend(v.to_le_bytes());
    }
    o.extend(pixels.chunks_exact(4).flat_map(|p| [p[2], p[1], p[0], 255]));
    o
}

pub fn encoder_png(pixels: &[u8], l: u32, h: u32) -> Result<Vec<u8>, String> {
    let mut octets = Vec::new();
    let mut encodeur = png::Encoder::new(&mut octets, l, h);
    encodeur.set_color(png::ColorType::Rgba);
    encodeur.set_depth(png::BitDepth::Eight);
    let mut ecrivain = encodeur.write_header().map_err(|e| e.to_string())?;
    ecrivain.write_image_data(pixels).map_err(|e| format!("L'enregistrement de la capture a échoué : {e}"))?;
    drop(ecrivain);
    Ok(octets)
}

/// Copie d'un rectangle de l'écran, en PNG.
fn copier_ecran(gauche: i32, dessus: i32, l: i32, haut: i32) -> Result<Vec<u8>, String> {
    encoder_png(&copier_pixels(gauche, dessus, l, haut)?, l as u32, haut as u32)
}

/// Copie d'un rectangle de l'écran, en pixels RGBA.
pub fn copier_pixels(gauche: i32, dessus: i32, l: i32, haut: i32) -> Result<Vec<u8>, String> {
    if l < 50 || haut < 50 {
        return Err("Fenêtre trop petite pour être capturée.".into());
    }
    let mut pixels = vec![0u8; (l * haut * 4) as usize];
    unsafe {
        let ecran = GetDC(None);
        let memoire = CreateCompatibleDC(Some(ecran));
        let image = CreateCompatibleBitmap(ecran, l, haut);
        let ancien = SelectObject(memoire, image.into());
        let copie = BitBlt(memoire, 0, 0, l, haut, Some(ecran), gauche, dessus, SRCCOPY | CAPTUREBLT);
        SelectObject(memoire, ancien);
        let mut info = BITMAPINFO {
            bmiHeader: BITMAPINFOHEADER {
                biSize: std::mem::size_of::<BITMAPINFOHEADER>() as u32,
                biWidth: l,
                biHeight: -haut, // lignes de haut en bas
                biPlanes: 1,
                biBitCount: 32,
                biCompression: BI_RGB.0,
                ..Default::default()
            },
            ..Default::default()
        };
        let lignes = GetDIBits(memoire, image, 0, haut as u32, Some(pixels.as_mut_ptr() as *mut _), &mut info, DIB_RGB_COLORS);
        let _ = DeleteObject(image.into());
        let _ = DeleteDC(memoire);
        ReleaseDC(None, ecran);
        if copie.is_err() || lignes == 0 {
            return Err("La copie de l'écran a échoué.".into());
        }
    }
    // BGRA (Windows) → RGBA opaque
    for p in pixels.chunks_exact_mut(4) {
        p.swap(0, 2);
        p[3] = 255;
    }
    Ok(pixels)
}

/// Lit le texte d'une image (PNG, JPEG, BMP, WebP) avec l'OCR de Windows, agrandie 2 fois au plus (l'OCR limite la taille).
/// Les positions des mots sont rendues dans les pixels de l'image d'origine.
pub fn lire_texte(octets: &[u8]) -> Result<Vec<serde_json::Value>, String> {
    let mots = lire_mots(octets, 2.0)?;
    Ok(mots.into_iter().map(|m| json!({ "t": m.t, "x": m.x.round(), "y": m.y.round(), "w": m.w.round(), "h": m.h.round() })).collect())
}

/// Mots d'une image agrandie (au plus « echelle », dans la limite de l'OCR).
pub fn lire_mots(octets: &[u8], echelle: f64) -> Result<Vec<Mot>, String> {
    let erreur = |e: windows::core::Error| format!("Lecture automatique impossible : {}", e.message());
    let flux = InMemoryRandomAccessStream::new().map_err(erreur)?;
    let ecrivain = DataWriter::CreateDataWriter(&flux).map_err(erreur)?;
    ecrivain.WriteBytes(octets).map_err(erreur)?;
    ecrivain.StoreAsync().map_err(erreur)?.join().map_err(erreur)?;
    ecrivain.DetachStream().map_err(erreur)?;
    flux.Seek(0).map_err(erreur)?;
    let decodeur = BitmapDecoder::CreateAsync(&flux).map_err(erreur)?.join().map_err(|_| "Image illisible (format non pris en charge).".to_string())?;
    let (l, h) = (decodeur.PixelWidth().map_err(erreur)? as f64, decodeur.PixelHeight().map_err(erreur)? as f64);
    let maxi = OcrEngine::MaxImageDimension().map_err(erreur)? as f64;
    let moteur = OcrEngine::TryCreateFromUserProfileLanguages()
        .map_err(|_| "Aucune langue de reconnaissance de texte installée dans Windows.".to_string())?;
    let e = echelle.min(maxi / l.max(h).max(1.0)).max(0.1);
    lire_zone(&decodeur, &moteur, e, (0.0, 0.0, l, h), (0.0, 0.0, l, h), l, h)
}

pub struct Mot {
    pub t: String,
    pub x: f64,
    pub y: f64,
    pub w: f64,
    pub h: f64,
}

/// Lit une zone (x, y, largeur, hauteur en pixels d'origine) agrandie à « echelle » ; ne rend que les mots dont le centre est dans « coeur ».
fn lire_zone(
    decodeur: &BitmapDecoder,
    moteur: &OcrEngine,
    echelle: f64,
    zone: (f64, f64, f64, f64),
    coeur: (f64, f64, f64, f64),
    l: f64,
    h: f64,
) -> Result<Vec<Mot>, String> {
    let erreur = |e: windows::core::Error| format!("Lecture automatique impossible : {}", e.message());
    let transformation = BitmapTransform::new().map_err(erreur)?;
    transformation.SetScaledWidth((l * echelle).round().max(1.0) as u32).map_err(erreur)?;
    transformation.SetScaledHeight((h * echelle).round().max(1.0) as u32).map_err(erreur)?;
    transformation.SetInterpolationMode(BitmapInterpolationMode::Fant).map_err(erreur)?;
    let (bx, by) = ((zone.0 * echelle).floor(), (zone.1 * echelle).floor());
    let bornes = BitmapBounds {
        X: bx as u32,
        Y: by as u32,
        Width: ((zone.2 * echelle).floor() as u32).min((l * echelle).round() as u32 - bx as u32).max(1),
        Height: ((zone.3 * echelle).floor() as u32).min((h * echelle).round() as u32 - by as u32).max(1),
    };
    transformation.SetBounds(bornes).map_err(erreur)?;
    let image = decodeur
        .GetSoftwareBitmapTransformedAsync(
            BitmapPixelFormat::Bgra8,
            BitmapAlphaMode::Premultiplied,
            &transformation,
            ExifOrientationMode::IgnoreExifOrientation,
            ColorManagementMode::DoNotColorManage,
        )
        .map_err(erreur)?
        .join()
        .map_err(erreur)?;
    let resultat = moteur.RecognizeAsync(&image).map_err(erreur)?.join().map_err(erreur)?;
    let mut mots = Vec::new();
    for ligne in resultat.Lines().map_err(erreur)? {
        for mot in ligne.Words().map_err(erreur)? {
            let cadre = mot.BoundingRect().map_err(erreur)?;
            let t: HSTRING = mot.Text().map_err(erreur)?;
            let m = Mot {
                t: t.to_string(),
                x: (bx + cadre.X as f64) / echelle,
                y: (by + cadre.Y as f64) / echelle,
                w: cadre.Width as f64 / echelle,
                h: cadre.Height as f64 / echelle,
            };
            let (cx, cy) = (m.x + m.w / 2.0, m.y + m.h / 2.0);
            if cx >= coeur.0 && cx < coeur.0 + coeur.2 && cy >= coeur.1 && cy < coeur.1 + coeur.3 {
                mots.push(m);
            }
        }
    }
    Ok(mots)
}

/// Pixels d'une image (PNG, JPEG, BMP, WebP…), décodée par Windows.
pub fn decoder_image(octets: &[u8]) -> Result<crate::reconnaissance::Image, String> {
    let erreur = |e: windows::core::Error| format!("Image illisible : {}", e.message());
    let flux = InMemoryRandomAccessStream::new().map_err(erreur)?;
    let ecrivain = DataWriter::CreateDataWriter(&flux).map_err(erreur)?;
    ecrivain.WriteBytes(octets).map_err(erreur)?;
    ecrivain.StoreAsync().map_err(erreur)?.join().map_err(erreur)?;
    ecrivain.DetachStream().map_err(erreur)?;
    flux.Seek(0).map_err(erreur)?;
    let decodeur = BitmapDecoder::CreateAsync(&flux).map_err(erreur)?.join().map_err(erreur)?;
    let donnees = decodeur
        .GetPixelDataTransformedAsync(
            BitmapPixelFormat::Rgba8,
            BitmapAlphaMode::Straight,
            &BitmapTransform::new().map_err(erreur)?,
            ExifOrientationMode::IgnoreExifOrientation,
            ColorManagementMode::DoNotColorManage,
        )
        .map_err(erreur)?
        .join()
        .map_err(erreur)?;
    let px = donnees.DetachPixelData().map_err(erreur)?.to_vec();
    let (w, h) = (decodeur.OrientedPixelWidth().map_err(erreur)? as usize, decodeur.OrientedPixelHeight().map_err(erreur)? as usize);
    if px.len() < w * h * 4 {
        return Err("Image illisible".into());
    }
    Ok(crate::reconnaissance::Image { w, h, px })
}

/// Message « capture » pour l'interface : mots lus, lignes du tableau de fin de combat repérées par sa structure
/// (nom et niveau lus ligne par ligne), et image (pour repérer le cadre doré du niveau oméga si le tableau n'est pas repéré).
pub fn message_capture(octets: &[u8], mime: &str, auto: bool) -> String {
    match lire_texte(octets) {
        Ok(mots) => {
            let lignes = decoder_image(octets).map(|i| crate::combat::lire_tableau(&i)).unwrap_or_default();
            let img = if octets.len() < 12_000_000 { base64::engine::general_purpose::STANDARD.encode(octets) } else { String::new() };
            json!({ "type": "capture", "auto": auto, "mots": mots, "lignes": lignes, "mime": mime, "img": img }).to_string()
        }
        Err(e) => json!({ "type": "capture-erreur", "auto": auto, "message": e }).to_string(),
    }
}

pub fn mime_de(nom: &str) -> &'static str {
    let n = nom.to_ascii_lowercase();
    if n.ends_with(".png") {
        "image/png"
    } else if n.ends_with(".bmp") {
        "image/bmp"
    } else {
        "image/jpeg"
    }
}

#[cfg(test)]
mod tests {
    use super::titre_de_jeu;

    #[test]
    fn titres() {
        assert!(titre_de_jeu("Virgin-Mojito - Dofus 3.8.4.8 - Release"));
        assert!(titre_de_jeu("Dofus 3.0.12 - Beta"));
        assert!(!titre_de_jeu("Compagnon - Chasse au trésor"));
        assert!(!titre_de_jeu("Discord"));
    }
}

#[cfg(test)]
mod tests_titres {
    use super::*;

    #[test]
    fn personnage_dans_le_titre() {
        let nom = |t: &str| personnage_du_titre(t).map(|(n, c)| format!("{n}/{c}"));
        assert_eq!(nom("Petit-Essai - Sram - 3.8.4.9 - Release").as_deref(), Some("Petit-Essai/Sram"));
        assert_eq!(nom("Éléa - Iop - 3.8.4.9 - Release").as_deref(), Some("Éléa/Iop"));
        assert_eq!(nom("Dofus - 3.8.4.9 - Release"), None); // pas encore en jeu
        assert_eq!(nom("Petit-Essai - Sram - notes - Navigateur"), None);
        assert!(!nom_de_personnage("Nom /w autre") && !nom_de_personnage("") && !nom_de_personnage("-a"));
    }
}

#[cfg(test)]
mod tests_ocr {
    /// Test manuel : `COMPAGNON_IMAGE=<image> cargo test ocr -- --ignored --nocapture`
    #[test]
    #[ignore]
    fn ocr() {
        let chemin = std::env::var("COMPAGNON_IMAGE").expect("COMPAGNON_IMAGE");
        let mots = super::lire_texte(&std::fs::read(chemin).unwrap()).unwrap();
        println!("{}", serde_json::to_string(&mots).unwrap());
        assert!(!mots.is_empty());
    }

    /// Test manuel : repères au sol dans des captures entières du jeu, séparées par « ; » (COMPAGNON_IMAGE), calage par défaut.
    #[test]
    #[ignore]
    fn cercles() {
        for chemin in std::env::var("COMPAGNON_IMAGE").expect("COMPAGNON_IMAGE").split(';') {
            let im = crate::reconnaissance::lire_png(&std::fs::read(chemin).unwrap()).unwrap();
            let large = 1.2463 * im.h as f64;
            let debut = std::time::Instant::now();
            let c = super::reperes_au_sol(&im.px, im.w, im.h, (im.w as f64 / 2.0 - large / 2.0, -0.0074 * im.h as f64), (large / 870.0, large / 870.0));
            println!("REPERES {chemin}|{}|{}", debut.elapsed().as_millis(), c.json());
        }
    }

    /// Test manuel : une fenêtre écartée de la copie n'y paraît pas (petit carré blanc affiché un instant en haut à gauche).
    #[test]
    #[ignore]
    fn ecarter() {
        use windows::{core::w, Win32::UI::WindowsAndMessaging::*};
        unsafe {
            let style = WS_POPUP | WS_VISIBLE | WINDOW_STYLE(6);
            let f = CreateWindowExW(WS_EX_TOPMOST | WS_EX_NOACTIVATE | WS_EX_TOOLWINDOW | WS_EX_LAYERED | WS_EX_TRANSPARENT, w!("STATIC"), w!(""), style, 0, 0, 60, 60, None, None, None, None).unwrap();
            SetLayeredWindowAttributes(f, Default::default(), 255, LWA_ALPHA).unwrap();
            let _ = windows::Win32::Graphics::Gdi::UpdateWindow(f);
            let blanc = |px: Vec<u8>| px.chunks_exact(4).filter(|p| p[..3] == [255, 255, 255]).count();
            std::thread::sleep(std::time::Duration::from_millis(150));
            let avec = blanc(super::copier_pixels(0, 0, 60, 60).unwrap());
            let debut = std::time::Instant::now();
            let sans = blanc(super::sans_fenetre(f.0 as isize, || super::copier_pixels(0, 0, 60, 60)).unwrap());
            println!("ECARTER avec {avec} sans {sans} en {} ms", debut.elapsed().as_millis());
            DestroyWindow(f).unwrap();
            assert!(avec > 3000 && sans < 1000);
        }
    }

    /// Test manuel : mots d'une image de 640 × 420 (COMPAGNON_IMAGE), lue comme les PV sous la souris.
    #[test]
    #[ignore]
    fn pv() {
        for chemin in std::env::var("COMPAGNON_IMAGE").expect("COMPAGNON_IMAGE").split(';') {
            let debut = std::time::Instant::now();
            let lectures = super::lire_varie(&std::fs::read(chemin).unwrap(), (320.0, 210.0)).unwrap();
            let ms = debut.elapsed().as_millis();
            let l: Vec<Vec<_>> = lectures.iter().map(|l| l.iter().map(|m| serde_json::json!({ "t": m.t, "x": m.x - 320.0, "y": m.y - 210.0, "w": m.w, "h": m.h })).collect()).collect();
            println!("TEMPS {ms}");
            println!("MOTS {}", serde_json::to_string(&l).unwrap());
        }
    }

    /// Test manuel : message complet envoyé à l'interface pour une image (COMPAGNON_IMAGE), écrit dans COMPAGNON_SORTIE.
    #[test]
    #[ignore]
    fn message() {
        let chemin = std::env::var("COMPAGNON_IMAGE").expect("COMPAGNON_IMAGE");
        let octets = std::fs::read(&chemin).unwrap();
        let m = super::message_capture(&octets, super::mime_de(&chemin), false);
        std::fs::write(std::env::var("COMPAGNON_SORTIE").expect("COMPAGNON_SORTIE"), m).unwrap();
    }

    /// Test manuel : capture de la fenêtre au premier plan, puis lecture de son texte.
    #[test]
    #[ignore]
    fn capture_premier_plan() {
        let h = unsafe { windows::Win32::UI::WindowsAndMessaging::GetForegroundWindow() };
        let png = super::capturer_fenetre(h.0 as isize).unwrap();
        let mots = super::lire_texte(&png).unwrap();
        println!("capture {} octets, {} mots", png.len(), mots.len());
        assert!(png.starts_with(&[0x89, b'P', b'N', b'G']));
    }
}
