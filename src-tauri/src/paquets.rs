//! Images du jeu publiées par dofusdude. Les icônes d'objets se demandent une par une (archive entière, 170 Mo, seulement pour « Tout sur le PC ») ;
//! les autres (monstres, sorts, succès…) sont dans des archives : chacune est téléchargée une fois, puis rangée dans assets\images\<dossier>\<nom>.png.

use std::collections::BTreeMap;
use std::path::Path;
use std::sync::Mutex;

const ARCHIVES: &str = "https://github.com/dofusdude/dofus3-main/releases/latest/download";
const OBJETS: &str = "https://api.dofusdu.de/dofus3/v1/img/item";

struct Paquet {
    genre: &'static str,
    archive: &'static str,
    dossier: &'static str,
}

const PAQUETS: [Paquet; 10] = [
    Paquet { genre: "items", archive: "items_images_128", dossier: "objets" },
    Paquet { genre: "monsters", archive: "monster_images_128", dossier: "monstres" },
    Paquet { genre: "spells", archive: "spell_images_96", dossier: "sorts" },
    Paquet { genre: "achievements", archive: "achievement_images", dossier: "succes" },
    Paquet { genre: "challenges", archive: "challenge_images_64", dossier: "challenges" },
    Paquet { genre: "jobs", archive: "job_images_64", dossier: "metiers" },
    Paquet { genre: "breeds", archive: "class_head_images_64", dossier: "classes" },
    Paquet { genre: "ornaments", archive: "ui_ornaments_images", dossier: "ornements" },
    Paquet { genre: "stats", archive: "statistics_images_96", dossier: "stats" },
    Paquet { genre: "carac", archive: "ui_guidebook_images", dossier: "carac" },
];

/// « dofus:<genre>/<nom> », ou l'adresse complète que gardent les données des versions précédentes (« https://…/img/<genre>/<nom>.png », jamais appelée) → (genre, nom).
pub fn lire_adresse(url: &str) -> Option<(&str, &str)> {
    let suite = url.strip_prefix("dofus:").or_else(|| url.strip_prefix("https://")?.split_once("/img/").filter(|(site, _)| !site.contains('/'))?.1.strip_suffix(".png"))?;
    let (genre, nom) = suite.split_once('/')?;
    let connu = PAQUETS.iter().any(|p| p.genre == genre);
    (connu && !nom.is_empty() && nom.len() <= 40 && nom.chars().all(|c| c.is_ascii_alphanumeric() || c == '_')).then_some((genre, nom))
}

/// Adresse directe de l'image, si elle existe seule en ligne (objets).
pub fn adresse_directe(url: &str) -> Option<String> {
    lire_adresse(url).filter(|(g, n)| *g == "items" && n.chars().all(|c| c.is_ascii_digit())).map(|(_, n)| format!("{OBJETS}/{n}-128.png"))
}

/// Un verrou par archive : deux demandes en même temps ne la téléchargent pas deux fois, et la plus grosse ne retient pas les autres.
static VERROUS: [Mutex<()>; PAQUETS.len()] = [const { Mutex::new(()) }; PAQUETS.len()];
static LISTE: Mutex<()> = Mutex::new(());

fn installes(assets: &Path) -> BTreeMap<String, String> {
    std::fs::read(assets.join("images").join("paquets.json")).ok().and_then(|o| serde_json::from_slice(&o).ok()).unwrap_or_default()
}

/// Installe l'archive d'un genre si elle manque ou date d'une autre version du jeu → nombre d'images rangées (0 : rien à faire).
pub fn installer(agent: &ureq::Agent, assets: &Path, genre: &str, version: &str) -> Result<usize, String> {
    let i = PAQUETS.iter().position(|p| p.genre == genre).ok_or("Images inconnues")?;
    let p = &PAQUETS[i];
    let _un_seul = VERROUS[i].lock().unwrap_or_else(|e| e.into_inner());
    if installes(assets).get(p.archive).is_some_and(|v| version.is_empty() || v == version) {
        return Ok(0);
    }
    let r = agent.get(&format!("{ARCHIVES}/{}.tar.gz", p.archive)).call().map_err(|e| match e {
        ureq::Error::Status(code, _) => format!("HTTP {code}"),
        e => e.to_string(),
    })?;
    let n = extraire(r.into_reader(), &assets.join("images").join(p.dossier)).map_err(|e| format!("Archive {} incomplète : {e}", p.archive))?;
    if n == 0 {
        return Err(format!("Archive {} vide", p.archive));
    }
    let _liste = LISTE.lock().unwrap_or_else(|e| e.into_inner());
    let mut deja = installes(assets);
    deja.insert(p.archive.into(), version.into());
    crate::base::poser(&assets.join("images").join("paquets.json"), serde_json::to_string(&deja).unwrap_or_default().as_bytes()).map_err(|e| e.to_string())?;
    Ok(n)
}

/// Range chaque PNG « …/<nom>-<taille>.png » sous « <nom>.png ». Le chemin écrit dans l'archive n'est jamais suivi : seul le nom, vérifié, est gardé.
fn extraire(source: impl std::io::Read, dossier: &Path) -> std::io::Result<usize> {
    use std::io::Read;
    let mut archive = tar::Archive::new(flate2::read::GzDecoder::new(source));
    let mut n = 0;
    for e in archive.entries()? {
        let mut e = e?;
        let chemin = e.path()?.to_string_lossy().replace('\\', "/");
        let Some(nom) = chemin.rsplit('/').next().and_then(nom_image).map(String::from) else { continue };
        if !e.header().entry_type().is_file() || e.size() > 5_000_000 {
            continue;
        }
        let mut octets = Vec::new();
        e.read_to_end(&mut octets)?;
        if octets.starts_with(&[0x89, b'P', b'N', b'G']) {
            crate::base::poser(&dossier.join(format!("{nom}.png")), &octets)?;
            n += 1;
        }
    }
    Ok(n)
}

/// « 1234-128.png » → « 1234 », « sort_12-96.png » → « sort_12 », « dodgePA-19x20.png » → « dodgePA ».
fn nom_image(fichier: &str) -> Option<&str> {
    let nom = fichier.strip_suffix(".png")?;
    let nom = nom.rsplit_once('-').filter(|(_, t)| t.chars().all(|c| c.is_ascii_digit() || c == 'x')).map_or(nom, |(n, _)| n);
    (!nom.is_empty() && nom.chars().all(|c| c.is_ascii_alphanumeric() || c == '_')).then_some(nom)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn adresses_des_images() {
        assert_eq!(lire_adresse("dofus:monsters/12"), Some(("monsters", "12")));
        assert_eq!(lire_adresse("https://exemple.fr/img/items/77.png"), Some(("items", "77")));
        assert_eq!(adresse_directe("dofus:items/77").unwrap(), "https://api.dofusdu.de/dofus3/v1/img/item/77-128.png");
        assert!(adresse_directe("dofus:monsters/77").is_none());
        for x in ["", "dofus:maps/1", "dofus:items/../x", "dofus:items/", "https://exemple.fr/img/maps/0.5/1.jpg", "https://exemple.fr/autre/img/items/1.png"] {
            assert!(lire_adresse(x).is_none(), "{x}");
        }
        assert_eq!([nom_image("12-128.png"), nom_image("sort_3-96.png"), nom_image("dodgePA-19x20.png"), nom_image("..-1.png"), nom_image("a.txt")], [Some("12"), Some("sort_3"), Some("dodgePA"), None, None]);
    }

    #[test]
    fn archive_rangee_sans_suivre_ses_chemins() {
        let d = std::env::temp_dir().join(format!("compagnon-paquet-{}", std::process::id()));
        let mut t = tar::Builder::new(flate2::write::GzEncoder::new(Vec::new(), flate2::Compression::fast()));
        for (nom, corps) in [("data/img/monster/2x/12-128.png", &b"\x89PNGok"[..]), ("data/img/faux-128.png", b"texte")] {
            let mut h = tar::Header::new_gnu();
            h.set_size(corps.len() as u64);
            h.set_cksum();
            t.append_data(&mut h, nom, corps).unwrap();
        }
        let gz = t.into_inner().unwrap().finish().unwrap();
        assert_eq!(extraire(&gz[..], &d).unwrap(), 1);
        assert_eq!(std::fs::read(d.join("12.png")).unwrap(), b"\x89PNGok");
        let _ = std::fs::remove_dir_all(d);
    }
}
