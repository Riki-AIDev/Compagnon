//! Capture de la fenêtre de Dofus (sur clic de la pastille uniquement) et lecture du texte avec l'OCR intégré à Windows.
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
use windows::Win32::Graphics::Dwm::{DwmGetWindowAttribute, DWMWA_EXTENDED_FRAME_BOUNDS};
use windows::Win32::Graphics::Gdi::{
    BitBlt, ClientToScreen, CreateCompatibleBitmap, CreateCompatibleDC, DeleteDC, DeleteObject, GetDC, GetDIBits, ReleaseDC, SelectObject, BITMAPINFO,
    BITMAPINFOHEADER, BI_RGB, CAPTUREBLT, DIB_RGB_COLORS, SRCCOPY,
};
use windows::Win32::System::Threading::{OpenProcess, QueryFullProcessImageNameW, PROCESS_NAME_WIN32, PROCESS_QUERY_LIMITED_INFORMATION};
use windows::Win32::UI::WindowsAndMessaging::{
    EnumWindows, GetAncestor, GetClassNameW, GetClientRect, GetForegroundWindow, GetWindowTextW, GetWindowThreadProcessId, IsIconic, IsWindow, IsWindowVisible,
    WindowFromPoint, GA_ROOT,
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

/// Zone d'affichage de la fenêtre de Dofus active, sinon de la plus en avant : (gauche, haut, largeur, hauteur) en pixels,
/// et vrai si son centre n'est pas caché par une autre application. Seule la position des fenêtres est lue.
pub fn zone_du_jeu() -> Option<((f64, f64, f64, f64), bool)> {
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
        if h.0.is_null() {
            return None;
        }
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
    let (l, haut) = (r.right - r.left, r.bottom - r.top);
    if l < 50 || haut < 50 {
        return Err("Fenêtre trop petite pour être capturée.".into());
    }
    let mut pixels = vec![0u8; (l * haut * 4) as usize];
    unsafe {
        let ecran = GetDC(None);
        let memoire = CreateCompatibleDC(Some(ecran));
        let image = CreateCompatibleBitmap(ecran, l, haut);
        let ancien = SelectObject(memoire, image.into());
        let copie = BitBlt(memoire, 0, 0, l, haut, Some(ecran), r.left, r.top, SRCCOPY | CAPTUREBLT);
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
    // BGRA (Windows) → RGBA opaque (PNG)
    for p in pixels.chunks_exact_mut(4) {
        p.swap(0, 2);
        p[3] = 255;
    }
    let mut png_octets = Vec::new();
    {
        let mut encodeur = png::Encoder::new(&mut png_octets, l as u32, haut as u32);
        encodeur.set_color(png::ColorType::Rgba);
        encodeur.set_depth(png::BitDepth::Eight);
        let mut ecrivain = encodeur.write_header().map_err(|e| e.to_string())?;
        ecrivain.write_image_data(&pixels).map_err(|e| format!("L'enregistrement de la capture a échoué : {e}"))?;
    }
    Ok(png_octets)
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
