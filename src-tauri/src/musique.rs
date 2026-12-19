//! Lecteur de musique de l'accueil (case dans Paramètres → Apparence, `[perso] musique = oui` dans reglages.ini) :
//! titre, artiste, pochette et précédent / lecture-pause / suivant du lecteur en cours sur le PC (Spotify ou autre),
//! par les contrôles multimédias de Windows. Aucun compte, aucune API de service de musique.

use std::sync::Mutex;

use base64::Engine;
use serde_json::{json, Value};
use windows::Media::Control::{
    GlobalSystemMediaTransportControlsSession as Session, GlobalSystemMediaTransportControlsSessionManager as Gestionnaire,
    GlobalSystemMediaTransportControlsSessionPlaybackStatus as Statut,
};
use windows::core::Interface;
use windows::Media::MediaPlaybackAutoRepeatMode as Repetition;
use windows::Storage::Streams::DataReader;
use windows::Win32::Media::Audio::{
    eConsole, eRender, IAudioSessionControl2, IAudioSessionManager2, IMMDeviceEnumerator, ISimpleAudioVolume, MMDeviceEnumerator,
};
use windows::Win32::System::Com::{CoCreateInstance, CoInitializeEx, CoTaskMemFree, CLSCTX_ALL, COINIT_MULTITHREADED};

/// Pochette du dernier morceau lu : (clé titre + artiste, image en data URL)
static POCHETTE: Mutex<(String, String)> = Mutex::new((String::new(), String::new()));

fn session() -> Option<Session> {
    Gestionnaire::RequestAsync().ok()?.join().ok()?.GetCurrentSession().ok()
}

/// Image de la pochette, lue une seule fois par morceau (au plus 2 Mo)
fn pochette(props: &windows::Media::Control::GlobalSystemMediaTransportControlsSessionMediaProperties) -> Option<String> {
    let flux = props.Thumbnail().ok()?.OpenReadAsync().ok()?.join().ok()?;
    let taille = flux.Size().ok()?.min(2_000_000) as u32;
    if taille == 0 {
        return None;
    }
    let lecteur = DataReader::CreateDataReader(&flux.GetInputStreamAt(0).ok()?).ok()?;
    lecteur.LoadAsync(taille).ok()?.join().ok()?;
    let mut octets = vec![0u8; taille as usize];
    lecteur.ReadBytes(&mut octets).ok()?;
    let type_mime = flux.ContentType().map(|t| t.to_string()).unwrap_or_default();
    let type_mime = if type_mime.starts_with("image/") { type_mime } else { "image/png".into() };
    Some(format!("data:{type_mime};base64,{}", base64::engine::general_purpose::STANDARD.encode(octets)))
}

/// Clé de reconnaissance de l'appli dans le mélangeur de volume, tirée de l'identifiant donné par les contrôles multimédias :
/// « Spotify.exe » → « spotify.exe », « AppleInc.AppleMusicWin_xxx!App » → « appleinc.applemusicwin_xxx », « MSEdge » → « msedge.exe »,
/// « Chrome._crx_xxx » → « chrome.exe » (dans ce cas le volume est celui de tout le navigateur)
fn cle_appli(source: &str) -> String {
    let s = source.to_lowercase();
    let s = s.split('!').next().unwrap_or("").to_string();
    // application web installée par un navigateur (« Chrome._crx_… », « MSEdge._crx_… ») : le son passe par le navigateur
    let s = match s.split_once("._crx_") { Some((nav, _)) => nav.to_string(), None => s };
    if s.is_empty() || s.contains('_') || s.ends_with(".exe") { s } else { format!("{s}.exe") }
}

/// Volumes des sessions audio de l'appli de musique (sortie par défaut) : celles dont l'identifiant de session contient sa clé.
/// Le son du jeu et des autres applis n'est jamais touché.
fn volumes_appli(source: &str) -> Vec<ISimpleAudioVolume> {
    let cle = cle_appli(source);
    if cle.len() < 4 {
        return Vec::new();
    }
    unsafe {
        let _ = CoInitializeEx(None, COINIT_MULTITHREADED);
        let liste = || -> windows::core::Result<Vec<ISimpleAudioVolume>> {
            let enumerateur: IMMDeviceEnumerator = CoCreateInstance(&MMDeviceEnumerator, None, CLSCTX_ALL)?;
            let sortie = enumerateur.GetDefaultAudioEndpoint(eRender, eConsole)?;
            let gestion: IAudioSessionManager2 = sortie.Activate(CLSCTX_ALL, None)?;
            let sessions = gestion.GetSessionEnumerator()?;
            let mut out = Vec::new();
            for i in 0..sessions.GetCount()? {
                let Ok(s2) = sessions.GetSession(i).and_then(|s| s.cast::<IAudioSessionControl2>()) else { continue };
                let Ok(id) = s2.GetSessionIdentifier() else { continue };
                let texte = id.to_string().unwrap_or_default().to_lowercase();
                CoTaskMemFree(Some(id.0 as *const _));
                if texte.contains(&cle) {
                    if let Ok(v) = s2.cast::<ISimpleAudioVolume>() {
                        out.push(v);
                    }
                }
            }
            Ok(out)
        };
        liste().unwrap_or_default()
    }
}

/// État du lecteur ; `cle_connue` : clé du morceau dont l'interface a déjà la pochette (elle n'est alors pas renvoyée)
pub fn etat(cle_connue: &str) -> Value {
    let Some(s) = session() else { return json!({ "type": "musique", "actif": false }) };
    let lecture = s.GetPlaybackInfo().and_then(|i| i.PlaybackStatus()).map(|st| st == Statut::Playing).unwrap_or(false);
    let Some(props) = s.TryGetMediaPropertiesAsync().ok().and_then(|a| a.join().ok()) else {
        return json!({ "type": "musique", "actif": false });
    };
    let titre = props.Title().map(|t| t.to_string()).unwrap_or_default();
    let artiste = props.Artist().map(|t| t.to_string()).unwrap_or_default();
    let source = s.SourceAppUserModelId().map(|t| t.to_string()).unwrap_or_default();
    let cle = format!("{titre}\u{1}{artiste}");
    // aléatoire et répétition : seulement si l'appli les gère (sinon absents, les boutons sont grisés)
    let infos = s.GetPlaybackInfo().ok();
    let controles = infos.as_ref().and_then(|i| i.Controls().ok());
    let aleatoire_possible = controles.as_ref().and_then(|c| c.IsShuffleEnabled().ok()).unwrap_or(false);
    let repetition_possible = controles.as_ref().and_then(|c| c.IsRepeatEnabled().ok()).unwrap_or(false);
    let aleatoire = infos.as_ref().and_then(|i| i.IsShuffleActive().ok()).and_then(|r| r.Value().ok()).unwrap_or(false);
    let repetition = infos.as_ref().and_then(|i| i.AutoRepeatMode().ok()).and_then(|r| r.Value().ok()).map(|m| m.0).unwrap_or(0);
    // volume de l'appli dans le mélangeur de Windows (absent si aucune session audio ne lui correspond)
    let vols = volumes_appli(&source);
    let volume = vols.first().and_then(|v| unsafe { v.GetMasterVolume().ok() });
    let muet = vols.first().and_then(|v| unsafe { v.GetMute().ok() }).map(|b| b.as_bool()).unwrap_or(false);
    let mut res = json!({ "type": "musique", "actif": !titre.is_empty(), "titre": titre, "artiste": artiste, "lecture": lecture, "source": source, "cle": cle,
        "aleatoirePossible": aleatoire_possible, "aleatoire": aleatoire, "repetitionPossible": repetition_possible, "repetition": repetition, "muet": muet });
    if let Some(v) = volume {
        res["volume"] = json!((v * 100.0).round());
    }
    // progression : position au dernier relevé du lecteur, durée, et heure de ce relevé (l'interface avance la position elle-même)
    if let Ok(t) = s.GetTimelineProperties() {
        let ms = |d: windows::Foundation::TimeSpan| d.Duration / 10_000;
        let debut = t.StartTime().map(ms).unwrap_or(0);
        let duree = t.EndTime().map(ms).unwrap_or(0) - debut;
        if duree > 0 {
            res["duree"] = json!(duree);
            res["position"] = json!(t.Position().map(ms).unwrap_or(0) - debut);
            // DateTime : centaines de nanosecondes depuis 1601 → millisecondes depuis 1970
            res["releve"] = json!(t.LastUpdatedTime().map(|d| (d.UniversalTime - 116_444_736_000_000_000) / 10_000).unwrap_or(0));
            res["maintenant"] = json!(chrono::Utc::now().timestamp_millis());
        }
    }
    if cle != cle_connue {
        let mut p = POCHETTE.lock().unwrap();
        if p.0 != cle {
            *p = (cle.clone(), pochette(&props).unwrap_or_default());
        }
        res["image"] = json!(p.1);
    }
    res
}

/// « prec », « lecture », « suiv », « aleatoire », « repetition » (aucune → liste → morceau → aucune), « muet », « volume:<0-100> »
pub fn commande(c: &str) {
    let Some(s) = session() else { return };
    if c == "muet" || c.starts_with("volume:") {
        let source = s.SourceAppUserModelId().map(|t| t.to_string()).unwrap_or_default();
        let vols = volumes_appli(&source);
        let muet = vols.first().and_then(|v| unsafe { v.GetMute().ok() }).map(|b| b.as_bool()).unwrap_or(false);
        let niveau = c.strip_prefix("volume:").and_then(|v| v.parse::<f32>().ok()).map(|v| (v / 100.0).clamp(0.0, 1.0));
        for v in vols {
            unsafe {
                let _ = match niveau {
                    Some(n) => v.SetMasterVolume(n, std::ptr::null()),
                    None => v.SetMute(!muet, std::ptr::null()),
                };
            }
        }
        return;
    }
    if c == "aleatoire" || c == "repetition" {
        let infos = s.GetPlaybackInfo().ok();
        let r = if c == "aleatoire" {
            let actif = infos.as_ref().and_then(|i| i.IsShuffleActive().ok()).and_then(|r| r.Value().ok()).unwrap_or(false);
            s.TryChangeShuffleActiveAsync(!actif)
        } else {
            let mode = infos.as_ref().and_then(|i| i.AutoRepeatMode().ok()).and_then(|r| r.Value().ok()).unwrap_or(Repetition::None);
            let suivant = if mode == Repetition::None { Repetition::List } else if mode == Repetition::List { Repetition::Track } else { Repetition::None };
            s.TryChangeAutoRepeatModeAsync(suivant)
        };
        if let Ok(a) = r {
            let _ = a.join();
        }
        return;
    }
    let r = match c {
        "prec" => s.TrySkipPreviousAsync(),
        "suiv" => s.TrySkipNextAsync(),
        _ => s.TryTogglePlayPauseAsync(),
    };
    if let Ok(a) = r {
        let _ = a.join();
    }
}
