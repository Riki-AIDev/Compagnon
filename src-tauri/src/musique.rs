//! Télécommande de musique (option personnelle, `[perso] musique = oui` dans reglages.ini) :
//! titre, artiste, pochette et précédent / lecture-pause / suivant du lecteur en cours sur le PC (Spotify ou autre),
//! par les contrôles multimédias de Windows. Aucun compte, aucune API de service de musique.

use std::sync::Mutex;

use base64::Engine;
use serde_json::{json, Value};
use windows::Media::Control::{
    GlobalSystemMediaTransportControlsSession as Session, GlobalSystemMediaTransportControlsSessionManager as Gestionnaire,
    GlobalSystemMediaTransportControlsSessionPlaybackStatus as Statut,
};
use windows::Storage::Streams::DataReader;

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
    let mut res = json!({ "type": "musique", "actif": !titre.is_empty(), "titre": titre, "artiste": artiste, "lecture": lecture, "source": source, "cle": cle });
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

/// « prec », « lecture » ou « suiv »
pub fn commande(c: &str) {
    let Some(s) = session() else { return };
    let r = match c {
        "prec" => s.TrySkipPreviousAsync(),
        "suiv" => s.TrySkipNextAsync(),
        _ => s.TryTogglePlayPauseAsync(),
    };
    if let Ok(a) = r {
        let _ = a.join();
    }
}
