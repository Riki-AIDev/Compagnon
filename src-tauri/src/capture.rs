//! Capture de la fenêtre de Dofus (sur clic de la pastille uniquement) et lecture du texte avec l'OCR intégré à Windows.
//! Équivalent de SuivreFenetreActive, EstFenetreDofus, CapturerFenetre et LireCapture (bibliothèque OCR.ahk) dans Journal.ahk.
//! Rien n'est lu dans le jeu : seule l'image affichée à l'écran est copiée, et seulement quand l'utilisateur le demande.

use std::sync::atomic::{AtomicIsize, Ordering};

use base64::Engine;
use serde_json::json;
use windows::core::HSTRING;
use windows::Graphics::Imaging::{
    BitmapAlphaMode, BitmapDecoder, BitmapInterpolationMode, BitmapPixelFormat, BitmapTransform, ColorManagementMode, ExifOrientationMode,
};
use windows::Media::Ocr::OcrEngine;
use windows::Storage::Streams::{DataWriter, InMemoryRandomAccessStream};
use windows::Win32::Foundation::{CloseHandle, HWND, RECT};
use windows::Win32::Graphics::Dwm::{DwmGetWindowAttribute, DWMWA_EXTENDED_FRAME_BOUNDS};
use windows::Win32::Graphics::Gdi::{
    BitBlt, CreateCompatibleBitmap, CreateCompatibleDC, DeleteDC, DeleteObject, GetDC, GetDIBits, ReleaseDC, SelectObject, BITMAPINFO,
    BITMAPINFOHEADER, BI_RGB, CAPTUREBLT, DIB_RGB_COLORS, SRCCOPY,
};
use windows::Win32::System::Threading::{OpenProcess, QueryFullProcessImageNameW, PROCESS_NAME_WIN32, PROCESS_QUERY_LIMITED_INFORMATION};
use windows::Win32::UI::WindowsAndMessaging::{
    GetClassNameW, GetForegroundWindow, GetWindowTextW, GetWindowThreadProcessId, IsIconic, IsWindow,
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
        return Err("Aucune fenêtre de Dofus trouvée : clique d'abord sur la fenêtre du jeu, puis sur la pastille.".into());
    }
    if DERNIER_ACTIF.load(Ordering::SeqCst) != jeu {
        return Err("La dernière fenêtre active n'est pas Dofus : clique sur le jeu, puis sur la pastille. Rien n'a été capturé.".into());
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

/// Lit le texte d'une image (PNG, JPEG, BMP) avec l'OCR de Windows, agrandie 2 fois comme dans la version AutoHotkey.
/// Les positions des mots sont rendues dans les pixels de l'image d'origine.
pub fn lire_texte(octets: &[u8]) -> Result<Vec<serde_json::Value>, String> {
    let erreur = |e: windows::core::Error| format!("Lecture automatique impossible : {}", e.message());
    let flux = InMemoryRandomAccessStream::new().map_err(erreur)?;
    let ecrivain = DataWriter::CreateDataWriter(&flux).map_err(erreur)?;
    ecrivain.WriteBytes(octets).map_err(erreur)?;
    ecrivain.StoreAsync().map_err(erreur)?.join().map_err(erreur)?;
    ecrivain.DetachStream().map_err(erreur)?;
    flux.Seek(0).map_err(erreur)?;
    let decodeur = BitmapDecoder::CreateAsync(&flux).map_err(erreur)?.join().map_err(|_| "Image illisible (format non pris en charge).".to_string())?;
    let (largeur, hauteur) = (decodeur.PixelWidth().map_err(erreur)?, decodeur.PixelHeight().map_err(erreur)?);
    let maxi = OcrEngine::MaxImageDimension().map_err(erreur)? as f64;
    let echelle = 2.0_f64.min(maxi / largeur.max(hauteur).max(1) as f64).max(0.1);
    let transformation = BitmapTransform::new().map_err(erreur)?;
    transformation.SetScaledWidth((largeur as f64 * echelle) as u32).map_err(erreur)?;
    transformation.SetScaledHeight((hauteur as f64 * echelle) as u32).map_err(erreur)?;
    transformation.SetInterpolationMode(BitmapInterpolationMode::Fant).map_err(erreur)?;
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
    let moteur = OcrEngine::TryCreateFromUserProfileLanguages()
        .map_err(|_| "Aucune langue de reconnaissance de texte installée dans Windows.".to_string())?;
    let resultat = moteur.RecognizeAsync(&image).map_err(erreur)?.join().map_err(erreur)?;
    let mut mots = Vec::new();
    for ligne in resultat.Lines().map_err(erreur)? {
        for mot in ligne.Words().map_err(erreur)? {
            let cadre = mot.BoundingRect().map_err(erreur)?;
            let t: HSTRING = mot.Text().map_err(erreur)?;
            mots.push(json!({
                "t": t.to_string(),
                "x": (cadre.X as f64 / echelle).round(),
                "y": (cadre.Y as f64 / echelle).round(),
                "w": (cadre.Width as f64 / echelle).round(),
                "h": (cadre.Height as f64 / echelle).round(),
            }));
        }
    }
    Ok(mots)
}

/// Message « capture » pour l'interface : mots lus et image (pour repérer le cadre doré du niveau oméga).
pub fn message_capture(octets: &[u8], mime: &str, auto: bool) -> String {
    match lire_texte(octets) {
        Ok(mots) => {
            let img = if octets.len() < 12_000_000 { base64::engine::general_purpose::STANDARD.encode(octets) } else { String::new() };
            json!({ "type": "capture", "auto": auto, "mots": mots, "mime": mime, "img": img }).to_string()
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
