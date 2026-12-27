// Images lues dans le jeu installé sur ce PC, jamais fournies avec Compagnon : classes (illustrations et portraits) et, si le
// joueur l'accepte dans les Paramètres, carreaux des cartes du monde. Le jeu n'est que lu : paquets Unity (blocs LZ4, textures
// BC7) de Dofus_Data/StreamingAssets/Content/Picto. Les images converties sont gardées dans assets/jeu/ (cartes dans
// assets/jeu/cartes/, une par une, quand elles s'affichent) et refaites quand le jeu change ses fichiers.
use std::collections::HashMap;
use std::io::{Read, Seek, SeekFrom};
use std::path::{Path, PathBuf};
use std::sync::Mutex;

const PAQUET: &str = "Dofus_Data/StreamingAssets/Content/Picto/UI/class_assets_.bundle";
const PAQUET_CARTES: &str = "Dofus_Data/StreamingAssets/Content/Picto/Worldmaps/worldmap_assets_.bundle";
const PAQUET_REPERES: &str = "Dofus_Data/StreamingAssets/aa/StandaloneWindows64/uidarkstone_assets_all.bundle";
const REPERES: [&str; 4] = ["410", "422", "quest", "questRepeatable"]; // icônes de la carte du jeu : zaap, donjon, quêtes
const CATALOGUE_CARTES: &str = "catalog_1.0.bin"; // à côté du paquet : quel monde, quel zoom, quelle place
const TEXTURE: i32 = 28; // numéro de Texture2D chez Unity
const CONTENU: i32 = 142; // AssetBundle : identifiant du jeu → objets
const BC3: u32 = 12;
const BC7: u32 = 25;
static SEUL: Mutex<()> = Mutex::new(()); // une seule conversion à la fois

/// Dossiers possibles du jeu : ceux que note le lanceur d'Ankama, puis l'emplacement habituel.
fn dossiers() -> Vec<PathBuf> {
    let mut l: Vec<PathBuf> = std::env::var_os("COMPAGNON_JEU").map(PathBuf::from).into_iter().collect();
    if !l.is_empty() {
        return l; // essais
    }
    if let Some(a) = std::env::var_os("APPDATA") {
        for version in ["dofus3", "beta"] {
            let f = Path::new(&a).join("zaap/repositories/production/dofus").join(version).join("release.json");
            let lieu = std::fs::read(f).ok().and_then(|t| serde_json::from_slice::<serde_json::Value>(&t).ok());
            l.extend(lieu.and_then(|j| j["location"].as_str().map(PathBuf::from)));
        }
    }
    l.extend(std::env::var_os("LOCALAPPDATA").map(|a| Path::new(&a).join("Ankama/Dofus-dofus3")));
    l
}

/// Un fichier du jeu et de quoi savoir s'il a changé (taille et date).
fn trouver(fichier: &str) -> Result<(PathBuf, String), String> {
    let source = dossiers().into_iter().map(|d| d.join(fichier)).find(|f| f.is_file()).ok_or("jeu introuvable sur ce PC")?;
    let infos = source.metadata().map_err(|e| e.to_string())?;
    let date = infos.modified().ok().and_then(|t| t.duration_since(std::time::UNIX_EPOCH).ok()).map_or(0, |d| d.as_secs());
    let marque = format!("{}:{date}", infos.len());
    Ok((source, marque))
}

/* ── Cartes du monde ── */
struct Cartes {
    marque: String,
    paquet: Paquet,
    carreaux: HashMap<String, Texture>, // « monde/zoom/numéro »
}
static CARTES: Mutex<Option<Cartes>> = Mutex::new(None);

fn dossier_cartes(assets: &Path) -> PathBuf {
    assets.join("jeu").join("cartes")
}

/// Ouvre les cartes du jeu (une fois) ; sert aussi à dire si elles sont disponibles sur ce PC.
pub fn ouvrir_cartes(assets: &Path) -> Result<usize, String> {
    let (source, marque) = trouver(PAQUET_CARTES)?;
    let mut garde = CARTES.lock().unwrap_or_else(|e| e.into_inner());
    if let Some(c) = garde.as_ref().filter(|c| c.marque == marque) {
        return Ok(c.carreaux.len());
    }
    *garde = None;
    let temoin = dossier_cartes(assets).join("source.txt");
    if std::fs::read_to_string(&temoin).is_ok_and(|t| t != marque) {
        effacer_cartes(assets); // le jeu a changé ses cartes
    }
    let noms = std::fs::read(source.with_file_name(CATALOGUE_CARTES)).ok().and_then(|d| lire_catalogue(&d)).ok_or("catalogue des cartes illisible")?;
    let mut paquet = Paquet::ouvrir(&source).ok_or("fichier des cartes d'un format inattendu")?;
    let (textures, contenu) = paquet.objets().ok_or("contenu du fichier des cartes inattendu")?;
    let mut par_id: HashMap<u64, Texture> = textures.into_iter().map(|t| (t.id, t)).collect();
    let carreaux: HashMap<_, _> = contenu.into_iter().filter_map(|(cle, id)| Some((noms.get(&cle)?.clone(), par_id.remove(&id)?))).collect();
    if carreaux.is_empty() {
        return Err("aucune carte reconnue dans le jeu".into());
    }
    std::fs::create_dir_all(dossier_cartes(assets)).map_err(|e| e.to_string())?;
    std::fs::write(temoin, &marque).map_err(|e| e.to_string())?;
    let n = carreaux.len();
    *garde = Some(Cartes { marque, paquet, carreaux });
    Ok(n)
}

/// Prépare un carreau « monde/zoom/numéro » dans assets/jeu/cartes/<monde>-<zoom>-<numéro>.jpg
pub fn carreau(assets: &Path, cle: &str) -> Result<(), String> {
    if let Some(nom) = cle.strip_prefix("icone/").filter(|n| REPERES.contains(n)) {
        return repere(assets, nom);
    }
    ouvrir_cartes(assets)?;
    let (blocs, largeur, hauteur) = {
        let mut garde = CARTES.lock().unwrap_or_else(|e| e.into_inner());
        let c = garde.as_mut().ok_or("cartes refermées")?;
        let t = c.carreaux.get(cle).ok_or("carreau inconnu")?; // la clé vient de l'interface : seules celles du catalogue passent
        (c.paquet.blocs_image(t).ok_or("carreau illisible")?, t.largeur, t.hauteur)
    };
    let fichier = dossier_cartes(assets).join(format!("{}.jpg", cle.replace('/', "-")));
    if fichier.is_file() {
        return Ok(());
    }
    let rgb: Vec<u8> = decoder(&blocs, largeur as usize, hauteur as usize, BC7).chunks_exact(4).flat_map(|p| [p[0], p[1], p[2]]).collect();
    let mut jpg = Vec::new();
    jpeg_encoder::Encoder::new(&mut jpg, 88).encode(&rgb, largeur as u16, hauteur as u16, jpeg_encoder::ColorType::Rgb).map_err(|e| e.to_string())?;
    let provisoire = fichier.with_extension("tmp");
    std::fs::write(&provisoire, jpg).map_err(|e| e.to_string())?;
    std::fs::rename(provisoire, fichier).map_err(|e| e.to_string())
}

/// Icône d'un repère de la carte du jeu, dans assets/jeu/cartes/icone-<numéro>.png
fn repere(assets: &Path, nom: &str) -> Result<(), String> {
    let _seul = SEUL.lock().unwrap_or_else(|e| e.into_inner());
    let mut paquet = Paquet::ouvrir(&trouver(PAQUET_REPERES)?.0).ok_or("fichier des repères d'un format inattendu")?;
    let (textures, _) = paquet.objets().ok_or("contenu du fichier des repères inattendu")?;
    let t = textures.iter().find(|t| t.nom == nom).ok_or("repère absent du jeu")?;
    let pixels = paquet.pixels(t).ok_or("repère illisible")?;
    let dossier = dossier_cartes(assets);
    std::fs::create_dir_all(&dossier).map_err(|e| e.to_string())?;
    let provisoire = dossier.join(format!("icone-{nom}.tmp"));
    ecrire_png(&provisoire, t.largeur, t.hauteur, &pixels).map_err(|e| e.to_string())?;
    std::fs::rename(provisoire, dossier.join(format!("icone-{nom}.png"))).map_err(|e| e.to_string())
}

/// Retire les copies des cartes (option décochée, ou jeu mis à jour) ; seulement les fichiers que Compagnon a créés.
pub fn effacer_cartes(assets: &Path) {
    for f in std::fs::read_dir(dossier_cartes(assets)).into_iter().flatten().flatten().map(|f| f.path()) {
        if f.extension().is_some_and(|e| e == "jpg" || e == "png" || e == "tmp") || f.ends_with("source.txt") {
            let _ = std::fs::remove_file(f);
        }
    }
}

/// Catalogue « Addressables » d'Unity : identifiant du jeu → « monde/zoom/numéro » (adresses « worldmaps/1/0.4/3.jpg »).
fn lire_catalogue(d: &[u8]) -> Option<HashMap<String, String>> {
    let u = |o: usize| Curseur { d, p: o }.u32();
    if u(0)? != 0x0de3_8942 {
        return None;
    }
    let court = |id: u32| {
        let o = (id & 0x3fff_ffff) as usize;
        let n = u(o.checked_sub(4)?)? as usize;
        Some(String::from_utf8_lossy(Curseur { d, p: o }.prendre(n)?).into_owned())
    };
    // un texte long est coupé en morceaux chaînés, du dernier au premier
    let texte = |id: u32| {
        if id & 0x4000_0000 == 0 {
            return court(id);
        }
        let (mut o, mut morceaux) = ((id & 0x3fff_ffff) as usize, Vec::new());
        for _ in 0..16 {
            morceaux.push(court(u(o)?)?);
            match u(o + 4)? {
                u32::MAX => break,
                suite => o = (suite & 0x3fff_ffff) as usize,
            }
        }
        morceaux.reverse();
        Some(morceaux.join("/"))
    };
    let mut noms = HashMap::new();
    for i in 0..u(32)? as usize / 8 {
        let liste = u(40 + 8 * i)? as usize; // lieux de cette adresse
        let lieu = u(liste)? as usize;
        let (Some(adresse), Some(objet)) = (texte(u(lieu)?), texte(u(lieu + 4)?)) else { continue };
        if let Some(cle) = adresse.strip_prefix("worldmaps/").and_then(|a| a.strip_suffix(".jpg")) {
            if cle.split('/').count() == 3 && cle.bytes().all(|c| c.is_ascii_digit() || c == b'.' || c == b'/') && !cle.contains("..") {
                noms.insert(objet, cle.to_string());
            }
        }
    }
    (!noms.is_empty()).then_some(noms)
}

/* ── Classes ── */
/// Seules ces images peuvent être demandées : LevelUp<classe> (illustration) et Head_<classe><0|1> (portrait).
fn nom_valide(nom: &str) -> bool {
    nom.strip_prefix("LevelUp").or_else(|| nom.strip_prefix("Head_")).is_some_and(|n| (1..=4).contains(&n.len()) && n.bytes().all(|c| c.is_ascii_digit()))
}

/// Prépare les images demandées dans assets/jeu/ ; renvoie le nombre d'images écrites.
/// Sans nom, tous les portraits. Err : pas de jeu trouvé, ou fichier d'un format inattendu.
pub fn preparer(assets: &Path, nom: Option<&str>) -> Result<usize, String> {
    if nom.is_some_and(|n| !nom_valide(n)) {
        return Err("image inconnue".into());
    }
    let _seul = SEUL.lock().unwrap_or_else(|e| e.into_inner());
    let (source, marque) = trouver(PAQUET)?;
    let dossier = assets.join("jeu");
    let temoin = dossier.join("source.txt");
    let a_jour = std::fs::read_to_string(&temoin).is_ok_and(|t| t == marque);
    if !a_jour {
        // le jeu a changé : seules nos conversions sont retirées
        for f in std::fs::read_dir(&dossier).into_iter().flatten().flatten().map(|f| f.path()) {
            if f.file_stem().and_then(|n| n.to_str()).is_some_and(nom_valide) {
                let _ = std::fs::remove_file(f);
            }
        }
    }
    let cible = |n: &str| dossier.join(format!("{n}.png"));
    let deja = match nom {
        Some(n) => cible(n).is_file(),
        None => a_jour,
    };
    if deja {
        return Ok(0);
    }
    let mut paquet = Paquet::ouvrir(&source).ok_or("fichier du jeu d'un format inattendu")?;
    let (textures, _) = paquet.objets().ok_or("contenu du fichier du jeu inattendu")?;
    std::fs::create_dir_all(&dossier).map_err(|e| e.to_string())?;
    let mut n = 0;
    for t in textures.iter().filter(|t| nom.map_or(t.nom.starts_with("Head_") && nom_valide(&t.nom), |x| x == t.nom)) {
        let pixels = paquet.pixels(t).ok_or_else(|| format!("image {} illisible", t.nom))?;
        let provisoire = dossier.join(format!("{}.tmp", t.nom));
        ecrire_png(&provisoire, t.largeur, t.hauteur, &pixels).map_err(|e| e.to_string())?;
        std::fs::rename(&provisoire, cible(&t.nom)).map_err(|e| e.to_string())?;
        n += 1;
    }
    if n == 0 {
        return Err("image absente du jeu".into());
    }
    // le témoin n'est posé qu'avec les portraits, ou s'il l'était déjà : sinon ils ne seraient jamais préparés
    if nom.is_none() {
        std::fs::write(temoin, marque).map_err(|e| e.to_string())?;
    }
    Ok(n)
}

fn ecrire_png(fichier: &Path, largeur: u32, hauteur: u32, pixels: &[u8]) -> Result<(), png::EncodingError> {
    let mut e = png::Encoder::new(std::io::BufWriter::new(std::fs::File::create(fichier)?), largeur, hauteur);
    e.set_color(png::ColorType::Rgba);
    e.set_depth(png::BitDepth::Eight);
    e.write_header()?.write_image_data(pixels)
}

/// Lecture à la suite dans un tampon ; None dès qu'on dépasse la fin.
struct Curseur<'a> {
    d: &'a [u8],
    p: usize,
}
impl<'a> Curseur<'a> {
    fn prendre(&mut self, n: usize) -> Option<&'a [u8]> {
        let fin = self.p.checked_add(n)?;
        let r = self.d.get(self.p..fin)?;
        self.p = fin;
        Some(r)
    }
    fn octets<const N: usize>(&mut self) -> Option<[u8; N]> {
        self.prendre(N)?.try_into().ok()
    }
    fn u8(&mut self) -> Option<u8> {
        self.octets::<1>().map(|b| b[0])
    }
    fn u32(&mut self) -> Option<u32> {
        self.octets().map(u32::from_le_bytes)
    }
    fn u64(&mut self) -> Option<u64> {
        self.octets().map(u64::from_le_bytes)
    }
    fn be16(&mut self) -> Option<u16> {
        self.octets().map(u16::from_be_bytes)
    }
    fn be32(&mut self) -> Option<u32> {
        self.octets().map(u32::from_be_bytes)
    }
    fn be64(&mut self) -> Option<u64> {
        self.octets().map(u64::from_be_bytes)
    }
    fn texte(&mut self) -> Option<String> {
        let n = self.d.get(self.p..)?.iter().position(|&c| c == 0)?;
        let r = String::from_utf8_lossy(self.prendre(n)?).into_owned();
        self.p += 1;
        Some(r)
    }
    fn aligner(&mut self, n: usize) {
        self.p = self.p.next_multiple_of(n);
    }
}

struct Bloc {
    lieu: u64,    // dans le fichier
    debut: usize, // dans les données décompressées
    brut: usize,
    serre: usize,
    mode: u16,
}
struct Paquet {
    fichier: std::fs::File,
    blocs: Vec<Bloc>,
    index: (usize, usize), // place du fichier d'objets, puis des données d'images, une fois décompressé
    donnees: (usize, usize),
}
#[derive(Debug, Default)]
struct Texture {
    id: u64,
    nom: String,
    largeur: u32,
    hauteur: u32,
    format: u32,
    debut: usize,
    taille: usize,
}

fn decompresser(serre: &[u8], brut: usize, mode: u16) -> Option<Vec<u8>> {
    match mode & 63 {
        0 => Some(serre.to_vec()),
        2 | 3 if brut <= 64 << 20 => lz4_flex::block::decompress(serre, brut).ok(),
        _ => None,
    }
}

impl Paquet {
    fn ouvrir(source: &Path) -> Option<Self> {
        let mut fichier = std::fs::File::open(source).ok()?;
        let longueur = fichier.metadata().ok()?.len();
        let mut tete = vec![0; 4096.min(longueur as usize)];
        fichier.read_exact(&mut tete).ok()?;
        let mut c = Curseur { d: &tete, p: 0 };
        if c.texte()? != "UnityFS" {
            return None;
        }
        let version = c.be32()?;
        c.texte()?;
        c.texte()?;
        c.be64()?;
        let (serre, brut, mode) = (c.be32()? as usize, c.be32()? as usize, c.be32()?);
        if serre > 16 << 20 {
            return None;
        }
        if version >= 7 {
            c.aligner(16);
        }
        let mut lieu = c.p as u64;
        let index = if mode & 0x80 != 0 { longueur.checked_sub(serre as u64)? } else { lieu };
        let mut table = vec![0; serre];
        fichier.seek(SeekFrom::Start(index)).ok()?;
        fichier.read_exact(&mut table).ok()?;
        if mode & 0x80 == 0 {
            lieu += serre as u64;
        }
        if mode & 0x200 != 0 {
            lieu = lieu.next_multiple_of(16);
        }
        let table = decompresser(&table, brut, mode as u16)?;
        let mut c = Curseur { d: &table, p: 16 };
        let (mut blocs, mut debut) = (Vec::new(), 0);
        for _ in 0..c.be32()? {
            let b = Bloc { lieu, debut, brut: c.be32()? as usize, serre: c.be32()? as usize, mode: c.be16()? };
            lieu += b.serre as u64;
            debut += b.brut;
            blocs.push(b);
        }
        let (mut objets, mut donnees) = (None, None);
        for _ in 0..c.be32()? {
            let place = (c.be64()? as usize, c.be64()? as usize);
            c.be32()?;
            *(if c.texte()?.ends_with(".resS") { &mut donnees } else { &mut objets }) = Some(place);
        }
        Some(Self { fichier, blocs, index: objets?, donnees: donnees? })
    }

    /// Un morceau des données : seuls les blocs concernés sont décompressés.
    fn lire(&mut self, debut: usize, taille: usize) -> Option<Vec<u8>> {
        let fin = debut.checked_add(taille)?;
        let mut sortie = Vec::with_capacity(taille.min(64 << 20));
        for b in self.blocs.iter().filter(|b| b.debut < fin && b.debut + b.brut > debut) {
            let mut serre = vec![0; b.serre];
            self.fichier.seek(SeekFrom::Start(b.lieu)).ok()?;
            self.fichier.read_exact(&mut serre).ok()?;
            let brut = decompresser(&serre, b.brut, b.mode)?;
            sortie.extend_from_slice(brut.get(debut.saturating_sub(b.debut)..b.brut.min(fin - b.debut))?);
        }
        (sortie.len() == taille).then_some(sortie)
    }

    fn objets(&mut self) -> Option<(Vec<Texture>, Contenu)> {
        let d = self.lire(self.index.0, self.index.1)?;
        lire_objets(&d)
    }

    fn pixels(&mut self, t: &Texture) -> Option<Vec<u8>> {
        Some(decoder(&self.blocs_image(t)?, t.largeur as usize, t.hauteur as usize, t.format))
    }

    /// Données compressées d'une texture, après contrôle de ses dimensions
    fn blocs_image(&mut self, t: &Texture) -> Option<Vec<u8>> {
        let (l, h) = (t.largeur as usize, t.hauteur as usize);
        let attendu = l.div_ceil(4) * h.div_ceil(4) * 16;
        if ![BC3, BC7].contains(&t.format) || l == 0 || h == 0 || l > 4096 || h > 4096 || t.taille < attendu || t.debut + t.taille > self.donnees.1 {
            return None;
        }
        self.lire(self.donnees.0 + t.debut, attendu)
    }
}

/// BC3 ou BC7 (blocs de 4 × 4 pixels, 16 octets) → RVBA ; Unity range les images de bas en haut.
fn decoder(blocs: &[u8], l: usize, h: usize, format: u32) -> Vec<u8> {
    let mut sortie = vec![0; l * h * 4];
    let mut carre = [0u8; 64];
    for (i, bloc) in blocs.chunks_exact(16).enumerate() {
        let (x, y) = (i % l.div_ceil(4) * 4, i / l.div_ceil(4) * 4);
        if format == BC3 { bcdec_rs::bc3(bloc, &mut carre, 16) } else { bcdec_rs::bc7(bloc, &mut carre, 16) }
        for (k, rangee) in carre.chunks_exact(16).enumerate().take(h - y) {
            let (o, n) = (((h - 1 - y - k) * l + x) * 4, (l - x).min(4) * 4);
            sortie[o..o + n].copy_from_slice(&rangee[..n]);
        }
    }
    sortie
}

/// Contenu du paquet : (identifiant du jeu, numéro d'objet)
type Contenu = Vec<(String, u64)>;

/// Une ligne de la description d'un type : (niveau, type, nom, alignement après lecture)
type Noeud = (u8, String, String, bool);

/// Noms communs à tous les fichiers Unity utiles ici : (position dans la table d'Unity, nom)
fn nom_unity(table: &[u8], o: u32) -> Option<String> {
    if o & 0x8000_0000 == 0 {
        return Curseur { d: table, p: o as usize }.texte();
    }
    let mut place = 0;
    for n in NOMS_UNITY.split('|') {
        if place == (o & 0x7fff_ffff) as usize {
            return Some(n.into());
        }
        place += n.len() + 1;
    }
    Some(String::new())
}

fn lire_objets(d: &[u8]) -> Option<(Vec<Texture>, Contenu)> {
    let mut c = Curseur { d, p: 8 };
    if c.be32()? < 22 || *d.get(16)? != 0 {
        return None;
    }
    c.p = 32;
    let base = c.be64()? as usize;
    c.p = 48;
    c.texte()?;
    c.u32()?;
    if c.u8()? == 0 {
        return None; // sans description des types, rien ne dit où sont les champs
    }
    let mut types: Vec<(i32, Vec<Noeud>)> = Vec::new();
    for _ in 0..c.u32()? {
        let classe = c.u32()? as i32;
        c.prendre(if classe == 114 { 3 + 32 } else { 3 + 16 })?;
        let (n, m) = (c.u32()? as usize, c.u32()? as usize);
        let lignes = c.prendre(n.checked_mul(32)?)?;
        let table = c.prendre(m)?;
        let noeuds = if classe != TEXTURE && classe != CONTENU {
            Vec::new()
        } else {
            lignes
                .chunks_exact(32)
                .map(|l| {
                    let mut x = Curseur { d: l, p: 4 };
                    let (genre, nom) = (nom_unity(table, x.u32()?)?, nom_unity(table, x.u32()?)?);
                    x.p = 20;
                    Some((l[2], genre, nom, x.u32()? & 0x4000 != 0))
                })
                .collect::<Option<_>>()?
        };
        let deps = c.u32()? as usize;
        c.prendre(deps.checked_mul(4)?)?;
        types.push((classe, noeuds));
    }
    let (mut sortie, mut contenu) = (Vec::new(), Contenu::new());
    for _ in 0..c.u32()? {
        c.aligner(4);
        let id = c.u64()?;
        let (debut, taille, genre) = (c.u64()? as usize, c.u32()? as usize, c.u32()? as usize);
        let (classe, noeuds) = types.get(genre)?;
        if !noeuds.is_empty() {
            let debut = base.checked_add(debut)?;
            let mut t = Lu { t: Texture { id, ..Default::default() }, ..Default::default() };
            lire_champ(noeuds, &mut 0, &mut Curseur { d: d.get(debut..debut.checked_add(taille)?)?, p: 0 }, &mut t)?;
            if *classe == TEXTURE {
                sortie.push(t.t);
            } else {
                contenu = t.contenu;
            }
        }
    }
    Some((sortie, contenu))
}

#[derive(Default)]
struct Lu {
    t: Texture,
    cle: String,
    contenu: Contenu,
}

/// Lit un champ (et ses sous-champs) en suivant la description du type ; ne retient que ce qui sert.
fn lire_champ(noeuds: &[Noeud], i: &mut usize, c: &mut Curseur, lu: &mut Lu) -> Option<()> {
    let (niveau, genre, nom, aligne) = noeuds.get(*i)?;
    *i += 1;
    let fin = noeuds[*i..].iter().position(|n| n.0 <= *niveau).map_or(noeuds.len(), |k| *i + k);
    let mut entier = None;
    match genre.as_str() {
        "bool" | "UInt8" | "SInt8" | "char" => entier = Some(u64::from(c.u8()?)),
        "short" | "SInt16" | "UInt16" | "unsigned short" => drop(c.prendre(2)?),
        "int" | "SInt32" | "unsigned int" | "UInt32" | "float" => entier = Some(u64::from(c.u32()?)),
        "long long" | "SInt64" | "UInt64" | "unsigned long long" | "double" => entier = Some(c.u64()?),
        "string" | "TypelessData" => {
            let n = c.u32()? as usize;
            let v = c.prendre(n)?;
            match nom.as_str() {
                "m_Name" => lu.t.nom = String::from_utf8_lossy(v).into_owned(),
                "first" => lu.cle = String::from_utf8_lossy(v).into_owned(),
                _ => {}
            }
            c.aligner(4);
            *i = fin;
            return Some(());
        }
        "Array" => {
            let n = c.u32()?;
            let element = *i + 1; // après « size »
            for _ in 0..n {
                lire_champ(noeuds, &mut element.clone(), c, lu)?;
            }
            *i = fin;
        }
        _ => {
            while *i < fin {
                lire_champ(noeuds, i, c, lu)?;
            }
        }
    }
    if let Some(v) = entier {
        let t = &mut lu.t;
        match nom.as_str() {
            "m_Width" => t.largeur = v as u32,
            "m_Height" => t.hauteur = v as u32,
            "m_TextureFormat" => t.format = v as u32,
            "offset" => t.debut = v as usize,
            "size" => t.taille = v as usize,
            "m_PathID" if !lu.cle.is_empty() => lu.contenu.push((lu.cle.clone(), v)),
            _ => {}
        }
    }
    if *aligne {
        c.aligner(4);
    }
    Some(())
}

const NOMS_UNITY: &str = "AABB|AnimationClip|AnimationCurve|AnimationState|Array|Base|BitField|bitset|bool|char|ColorRGBA|Component|data|deque|double|dynamic_array|FastPropertyName|first|float|Font|GameObject|Generic Mono|GradientNEW|GUID|GUIStyle|int|list|long long|map|Matrix4x4f|MdFour|MonoBehaviour|MonoScript|m_ByteSize|m_Curve|m_EditorClassIdentifier|m_EditorHideFlags|m_Enabled|m_ExtensionPtr|m_GameObject|m_Index|m_IsArray|m_IsStatic|m_MetaFlag|m_Name|m_ObjectHideFlags|m_PrefabInternal|m_PrefabParentObject|m_Script|m_StaticEditorFlags|m_Type|m_Version|Object|pair|PPtr<Component>|PPtr<GameObject>|PPtr<Material>|PPtr<MonoBehaviour>|PPtr<MonoScript>|PPtr<Object>|PPtr<Prefab>|PPtr<Sprite>|PPtr<TextAsset>|PPtr<Texture>|PPtr<Texture2D>|PPtr<Transform>|Prefab|Quaternionf|Rectf|RectInt|RectOffset|second|set|short|size|SInt16|SInt32|SInt64|SInt8|staticvector|string|TextAsset|TextMesh|Texture|Texture2D|Transform|TypelessData|UInt16|UInt32|UInt64|UInt8|unsigned int|unsigned long long|unsigned short|vector|Vector2f|Vector3f|Vector4f|m_ScriptingClassIdentifier|Gradient|Type*|int2_storage|int3_storage|BoundsInt|m_CorrespondingSourceObject|m_PrefabInstance|m_PrefabAsset|FileSize|Hash128|RenderingLayerMask";

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn seules_les_images_de_classes_se_demandent() {
        assert!(nom_valide("LevelUp8") && nom_valide("Head_81") && nom_valide("Head_200"));
        assert!(!nom_valide("LevelUp") && !nom_valide("../Head_81") && !nom_valide("logo_8") && !nom_valide("Head_8a"));
    }

    #[test]
    fn un_fichier_abime_ne_fait_rien_planter() {
        assert!(lire_objets(&[0; 64]).is_none());
        assert!(lire_catalogue(&[0; 64]).is_none());
        assert!(lire_catalogue(b"\x42\x89\xe3\x0d\xff\xff\xff\xff").is_none());
        assert!(decompresser(&[255; 20], 1000, 3).is_none());
        let f = std::env::temp_dir().join(format!("compagnon-unityfs-{}", std::process::id()));
        std::fs::write(&f, b"UnityFS\0\0\0\0\x08abc").unwrap();
        assert!(Paquet::ouvrir(&f).is_none());
        let _ = std::fs::remove_file(f);
    }

    /// Essai sur le jeu installé : cargo test images_du_jeu -- --ignored --nocapture
    #[test]
    #[ignore]
    fn images_du_jeu() {
        let d = std::env::temp_dir().join(format!("compagnon-jeu-{}", std::process::id()));
        let t = std::time::Instant::now();
        println!("portraits : {:?} en {:?}", preparer(&d, None), t.elapsed());
        let t = std::time::Instant::now();
        println!("illustration : {:?} en {:?}, {:?} octets", preparer(&d, Some("LevelUp8")), t.elapsed(), d.join("jeu/LevelUp8.png").metadata().map(|m| m.len()));
        assert_eq!(preparer(&d, None), Ok(0));
        assert_eq!(preparer(&d, Some("LevelUp8")), Ok(0));
        let t = std::time::Instant::now();
        println!("cartes : {:?} carreaux en {:?}", ouvrir_cartes(&d), t.elapsed());
        for cle in ["1/0.2/1", "1/1/55", "2/0.25/1", "43/1/6", "icone/410", "icone/422", "icone/quest", "icone/questRepeatable"] {
            let t = std::time::Instant::now();
            println!("{cle} : {:?} en {:?}, {:?} octets", carreau(&d, cle), t.elapsed(), dossier_cartes(&d).join(format!("{}.jpg", cle.replace('/', "-"))).metadata().map(|m| m.len()));
        }
        assert!(carreau(&d, "1/1/101").is_err() && carreau(&d, "../x").is_err() && carreau(&d, "icone/1").is_err());
        let _ = std::fs::remove_dir_all(d);
    }
}
