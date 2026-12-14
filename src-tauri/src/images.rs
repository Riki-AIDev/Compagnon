//! Images DofusDB gardées sur le PC (dossier assets\images\<catégorie>\<nom>.png) : téléchargement en parallèle,
//! état d'une catégorie, rangement des anciennes images. Équivalent de TelechargerIcones, TelechargerImagesMonstres,
//! CompterImagesManquantes, RangerAnciennesImages, RangerImagesParType et RangerDossierChallenges dans Journal.ahk.

use std::fs;
use std::io::Read;
use std::path::{Path, PathBuf};
use std::sync::atomic::{AtomicUsize, Ordering};
use std::sync::Mutex;
use std::time::Duration;

use serde_json::json;

/// Vrai si le fichier existe et commence par la signature d'un PNG.
pub fn image_valide(chemin: &Path) -> bool {
    let mut debut = [0u8; 4];
    fs::File::open(chemin)
        .and_then(|mut f| f.read_exact(&mut debut))
        .map(|_| debut == [0x89, b'P', b'N', b'G'])
        .unwrap_or(false)
}

/// Chemin relatif « catégorie/…/nom » : minuscules, chiffres, _ et - pour les dossiers (1 à 3), lettres en plus pour le nom.
fn chemin_relatif_valide(rel: &str) -> bool {
    let morceaux: Vec<&str> = rel.split('/').collect();
    if !(2..=4).contains(&morceaux.len()) {
        return false;
    }
    let (nom, dossiers) = morceaux.split_last().unwrap();
    let ok = |s: &str, majuscules: bool| {
        !s.is_empty() && s.chars().all(|c| c.is_ascii_digit() || c == '_' || c == '-' || c.is_ascii_lowercase() || (majuscules && c.is_ascii_uppercase()))
    };
    dossiers.iter().all(|d| ok(d, false)) && ok(nom, true)
}

fn fichier_image(assets: &Path, rel: &str) -> PathBuf {
    let mut p = assets.join("images");
    for m in rel.split('/') {
        p.push(m);
    }
    p.set_extension("png");
    p
}

/// « catégorie/nom=https://… » → (chemin relatif, adresse), seulement pour les images DofusDB (jamais les cartes).
fn lire_ligne(ligne: &str) -> Option<(&str, &str)> {
    let (rel, url) = ligne.split_once('=')?;
    let dofusdb = url.starts_with("https://renderer.dofusdb.fr/") || url.starts_with("https://api.dofusdb.fr/");
    (chemin_relatif_valide(rel) && dofusdb && !url.contains("/img/maps/") && !url.contains(char::is_whitespace)).then_some((rel, url))
}

struct ATelecharger {
    url: String,
    cible: PathBuf,
}

enum Resultat {
    Nouvelle,
    Inchangee,
    Echec(String),
}

/// Télécharge une image dans un fichier temporaire, et ne remplace l'ancienne que si la nouvelle est un vrai PNG.
/// Avec `forcer`, une image déjà présente n'est retéléchargée que si le site la signale plus récente.
fn telecharger(agent: &ureq::Agent, it: &ATelecharger, forcer: bool) -> Resultat {
    let mut requete = agent.get(&it.url);
    if forcer {
        if let Ok(date) = fs::metadata(&it.cible).and_then(|m| m.modified()) {
            requete = requete.set("If-Modified-Since", &httpdate(date));
        }
    }
    let reponse = match requete.call() {
        Ok(r) if r.status() == 304 => return Resultat::Inchangee,
        Ok(r) => r,
        Err(ureq::Error::Status(code, _)) => return Resultat::Echec(format!("HTTP {code}")),
        Err(e) => return Resultat::Echec(e.to_string()),
    };
    let mut octets = Vec::new();
    if let Err(e) = reponse.into_reader().take(20_000_000).read_to_end(&mut octets) {
        return Resultat::Echec(e.to_string());
    }
    if !octets.starts_with(&[0x89, b'P', b'N', b'G']) {
        return Resultat::Echec("image absente du site DofusDB (ou format inattendu)".into());
    }
    if let Some(dossier) = it.cible.parent() {
        let _ = fs::create_dir_all(dossier);
    }
    let temp = it.cible.with_extension("png.tmp");
    match fs::write(&temp, &octets).and_then(|_| fs::rename(&temp, &it.cible)) {
        Ok(()) => Resultat::Nouvelle,
        Err(e) => {
            let _ = fs::remove_file(&temp);
            Resultat::Echec(e.to_string())
        }
    }
}

/// Vrai si l'image « catégorie/…/nom » est déjà dans assets\images.
pub fn image_locale_existe(assets: &Path, rel: &str) -> bool {
    chemin_relatif_valide(rel) && image_valide(&fichier_image(assets, rel))
}

/// Contenu d'une image gardée dans assets\images (chemin relatif validé).
pub fn lire_image_locale(assets: &Path, rel: &str) -> Option<Vec<u8>> {
    if !chemin_relatif_valide(rel) {
        return None;
    }
    fs::read(fichier_image(assets, rel)).ok()
}

/// Télécharge une seule image DofusDB vers assets\images (adresse et chemin validés comme pour « images: »).
pub fn telecharger_une(agent: &ureq::Agent, assets: &Path, rel: &str, url: &str) -> bool {
    let ligne = format!("{rel}={url}");
    let Some((rel, url)) = lire_ligne(&ligne) else { return false };
    let it = ATelecharger { url: url.to_string(), cible: fichier_image(assets, rel) };
    matches!(telecharger(agent, &it, false), Resultat::Nouvelle | Resultat::Inchangee)
}

fn httpdate(t: std::time::SystemTime) -> String {
    chrono::DateTime::<chrono::Utc>::from(t).format("%a, %d %b %Y %H:%M:%S GMT").to_string()
}

/// « images: » / « images-force: » : toutes les images de la liste, 8 à la fois. `envoyer` reçoit la progression.
pub fn telecharger_images(agent: &ureq::Agent, assets: &Path, param: &str, forcer: bool, envoyer: &(dyn Fn(String) + Sync), journaliser: &(dyn Fn(&str) + Sync)) {
    let lot: Vec<ATelecharger> = param
        .split('|')
        .filter_map(lire_ligne)
        .map(|(rel, url)| ATelecharger { url: url.to_string(), cible: fichier_image(assets, rel) })
        .filter(|it| forcer || !image_valide(&it.cible))
        .collect();
    let total = lot.len();
    if total == 0 {
        envoyer(json!({ "type": "images-monstres", "fin": true, "echecs": 0, "nouveaux": 0, "message": "0 image à télécharger : tout est déjà présent." }).to_string());
        return;
    }
    let suivant = AtomicUsize::new(0);
    let fait = AtomicUsize::new(0);
    let nouveaux = AtomicUsize::new(0);
    let inchangees = AtomicUsize::new(0);
    let echecs: Mutex<Vec<String>> = Mutex::new(Vec::new());
    let introuvables: Mutex<Vec<String>> = Mutex::new(Vec::new()); // le site répond « n'existe pas » (404, 410) : ce n'est pas une panne
    std::thread::scope(|s| {
        for _ in 0..8.min(total) {
            s.spawn(|| loop {
                let i = suivant.fetch_add(1, Ordering::SeqCst);
                let Some(it) = lot.get(i) else { break };
                match telecharger(agent, it, forcer && it.cible.exists()) {
                    Resultat::Nouvelle => {
                        nouveaux.fetch_add(1, Ordering::SeqCst);
                    }
                    Resultat::Inchangee => {
                        inchangees.fetch_add(1, Ordering::SeqCst);
                    }
                    Resultat::Echec(raison) => {
                        if forcer && it.cible.exists() {
                            inchangees.fetch_add(1, Ordering::SeqCst); // site injoignable : on garde l'image locale
                        } else {
                            let mut e = echecs.lock().unwrap();
                            if e.len() < 20 {
                                journaliser(&format!("Image non reçue : {} ({raison})", it.url));
                            }
                            e.push(it.url.clone());
                            if raison == "HTTP 404" || raison == "HTTP 410" {
                                introuvables.lock().unwrap().push(it.url.clone());
                            }
                        }
                    }
                }
                let n = fait.fetch_add(1, Ordering::SeqCst) + 1;
                if n % 10 == 0 && n < total {
                    envoyer(json!({ "type": "images-monstres", "fin": false, "fait": n, "total": total }).to_string());
                }
            });
        }
    });
    let echecs = echecs.into_inner().unwrap();
    let (nouveaux, inchangees) = (nouveaux.into_inner(), inchangees.into_inner());
    let mut message = format!("{nouveaux} image(s) téléchargée(s) ou mise(s) à jour dans assets\\images.");
    if inchangees > 0 {
        message += &format!(" {inchangees} déjà à jour.");
    }
    if !echecs.is_empty() {
        message += &format!(" Échec pour {} image(s).", echecs.len());
    }
    let introuvables = introuvables.into_inner().unwrap();
    let absentes: Vec<&String> = introuvables.iter().take(300).collect();
    let reseau = echecs.len() - introuvables.len();
    envoyer(json!({ "type": "images-monstres", "fin": true, "echecs": echecs.len(), "reseau": reseau, "nouveaux": nouveaux, "absentes": absentes, "message": message }).to_string());
}

/// « icones:<base>|<id>,<id>… » : icônes de challenges dans assets\images\challenges, une à la fois.
pub fn telecharger_icones(agent: &ureq::Agent, assets: &Path, param: &str, envoyer: &dyn Fn(String)) {
    let Some((base, liste)) = param.split_once('|') else { return };
    if !base.starts_with("https://api.dofusdb.fr/") {
        return;
    }
    let ids: Vec<String> = liste.split(',').map(|s| s.chars().filter(char::is_ascii_digit).collect()).collect();
    let total = ids.len();
    let (mut fait, mut nouveaux, mut presentes, mut echecs, mut consecutifs) = (0, 0, 0, 0, 0);
    let mut derniere_erreur = String::new();
    for id in ids.iter().filter(|s| !s.is_empty()) {
        let it = ATelecharger { url: format!("{base}{id}.png"), cible: fichier_image(assets, &format!("challenges/{id}")) };
        if image_valide(&it.cible) {
            presentes += 1;
        } else {
            match telecharger(agent, &it, false) {
                Resultat::Echec(e) => {
                    echecs += 1;
                    consecutifs += 1;
                    derniere_erreur = e;
                }
                _ => {
                    nouveaux += 1;
                    consecutifs = 0;
                }
            }
            std::thread::sleep(Duration::from_millis(250));
        }
        fait += 1;
        if fait % 5 == 0 {
            envoyer(json!({ "type": "icones", "fin": false, "fait": fait, "total": total }).to_string());
        }
        if consecutifs >= 3 {
            break;
        }
    }
    let mut message = format!("{nouveaux} icône(s) téléchargée(s) dans assets\\images\\challenges ({presentes} déjà présente(s)).");
    if echecs > 0 {
        message += &format!(" Échec pour {echecs} : {derniere_erreur}. Tu peux aussi enregistrer les images toi-même dans ce dossier (assets\\images\\challenges), nommées <numéro>.png.");
    }
    envoyer(json!({ "type": "icones", "fin": true, "message": message }).to_string());
}

/// « images-etat:<clé>:<chemin>=<adresse>|… » : combien d'images d'une catégorie manquent sur l'ordinateur.
pub fn etat_images(assets: &Path, param: &str) -> Option<String> {
    let (cle, liste) = param.split_once(':')?;
    let (mut total, mut manquantes) = (0, Vec::new());
    for ligne in liste.split('|') {
        let Some((rel, url)) = ligne.split_once('=') else { continue };
        if !chemin_relatif_valide(rel) || !url.starts_with("https://") {
            continue;
        }
        total += 1;
        if !image_valide(&fichier_image(assets, rel)) {
            manquantes.push(url);
        }
    }
    let liste: Vec<&&str> = manquantes.iter().take(300).collect();
    Some(json!({ "type": "images-etat", "cle": cle, "total": total, "manquantes": manquantes.len(), "liste": liste }).to_string())
}

/// Déplace une image vers son nouveau rangement (ou retire le doublon si elle y est déjà). Renvoie (déplacée, doublon).
fn deplacer(ancien: &Path, cible: &Path) -> (bool, bool) {
    if ancien == cible || !ancien.exists() {
        return (false, false);
    }
    if image_valide(cible) {
        return (false, fs::remove_file(ancien).is_ok());
    }
    if image_valide(ancien) {
        if let Some(d) = cible.parent() {
            let _ = fs::create_dir_all(d);
        }
        return (fs::rename(ancien, cible).is_ok(), false);
    }
    (false, false)
}

/// « images-ranger:<empreinte>>catégorie/nom|… » : assets\monstres\<empreinte>.png → assets\images\…
pub fn ranger_anciennes(assets: &Path, param: &str) -> Option<String> {
    let (mut deplacees, mut doublons) = (0, 0);
    for ligne in param.split('|') {
        let Some((empreinte, rel)) = ligne.split_once('>') else { continue };
        if empreinte.len() != 8 || !empreinte.chars().all(|c| c.is_ascii_hexdigit() && !c.is_ascii_uppercase()) || !chemin_relatif_valide(rel) {
            continue;
        }
        let (d, x) = deplacer(&assets.join("monstres").join(format!("{empreinte}.png")), &fichier_image(assets, rel));
        deplacees += d as u32;
        doublons += x as u32;
    }
    let _ = fs::remove_dir(assets.join("monstres")); // seulement s'il est vide
    (deplacees + doublons > 0).then(|| format!("Images rangées par catégorie : {deplacees} déplacée(s), {doublons} doublon(s) retiré(s)"))
}

/// « images-sousrep:ancien>nouveau|… » : objets rangés par type (chemins relatifs à assets\images).
pub fn ranger_par_type(assets: &Path, param: &str) -> Option<String> {
    let (mut deplacees, mut doublons) = (0, 0);
    for ligne in param.split('|') {
        let Some((ancien, nouveau)) = ligne.split_once('>') else { continue };
        if !chemin_relatif_valide(ancien) || !chemin_relatif_valide(nouveau) {
            continue;
        }
        let (d, x) = deplacer(&fichier_image(assets, ancien), &fichier_image(assets, nouveau));
        deplacees += d as u32;
        doublons += x as u32;
    }
    (deplacees + doublons > 0).then(|| format!("Images d'objets rangées par type : {deplacees} déplacée(s), {doublons} doublon(s) retiré(s)"))
}

/// Ancien dossier assets\challenges → assets\images\challenges (sans effet une fois fait).
pub fn ranger_dossier_challenges(assets: &Path) -> Option<String> {
    let ancien = assets.join("challenges");
    let liste = fs::read_dir(&ancien).ok()?;
    let cible = assets.join("images").join("challenges");
    let _ = fs::create_dir_all(&cible);
    let mut n = 0;
    for f in liste.flatten() {
        let nom = f.file_name();
        if f.path().extension().is_some_and(|e| e == "png") && !cible.join(&nom).exists() && fs::rename(f.path(), cible.join(&nom)).is_ok() {
            n += 1;
        }
    }
    let _ = fs::remove_dir(&ancien);
    (n > 0).then(|| format!("Icônes de challenges rangées dans assets\\images\\challenges : {n}"))
}

/// Copie récursive (reprise des images de l'ancienne version) : les fichiers déjà présents sont gardés.
pub fn copier_dossier(source: &Path, cible: &Path) -> usize {
    let Ok(liste) = fs::read_dir(source) else { return 0 };
    let _ = fs::create_dir_all(cible);
    let mut n = 0;
    for f in liste.flatten() {
        let (de, vers) = (f.path(), cible.join(f.file_name()));
        if de.is_dir() {
            n += copier_dossier(&de, &vers);
        } else if !vers.exists() && fs::copy(&de, &vers).is_ok() {
            n += 1;
        }
    }
    n
}

/// Type MIME d'après l'extension, pour servir les fichiers du dossier assets à l'interface.
pub fn type_mime(chemin: &Path) -> &'static str {
    match chemin.extension().and_then(|e| e.to_str()).map(|e| e.to_ascii_lowercase()).as_deref() {
        Some("png") => "image/png",
        Some("jpg" | "jpeg") => "image/jpeg",
        Some("webp") => "image/webp",
        Some("gif") => "image/gif",
        Some("svg") => "image/svg+xml",
        Some("ico") => "image/x-icon",
        _ => "application/octet-stream",
    }
}
