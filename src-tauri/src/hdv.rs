//! Prix en hôtel de vente : à chaque appui sur sa touche (ou clic), une seule copie de l'écran sert à lire la liste « Lot / Prix » affichée par
//! Dofus, puis un bouton « prix − 1 » se pose en face de chaque lot (le prix tel quel pour un objet vendu à l'unité, rien pour une pierre d'âme). Un clic copie ce prix ; rien n'est envoyé au jeu et rien n'est surveillé.
//! Si aucun objet n'est ouvert, la même copie sert à lire la liste « Nom / Niveau / Prix moyen » : l'interface reconnaît les objets et note leurs prix (65-prix-hdv.js).

use std::sync::atomic::{AtomicBool, AtomicU64, Ordering};
use std::sync::Mutex;
use std::time::Duration;

use serde_json::{json, Value};
use tauri::{AppHandle, LogicalSize, Manager, PhysicalPosition, PhysicalSize, WebviewUrl, WebviewWindowBuilder};
use tauri_plugin_clipboard_manager::ClipboardExt;
use tauri_plugin_global_shortcut::{GlobalShortcutExt, Shortcut};

use crate::capture::Mot;
use crate::reconnaissance::Image;
use crate::{barre, capture, donnees, fenetres, Appli};

const TOUCHE: &str = "F7";
const LARGEUR: f64 = 250.0;
/// Les prix affichés s'effacent d'eux-mêmes : passé ce délai, ils pourraient ne plus être ceux de l'objet ouvert.
const DUREE: Duration = Duration::from_secs(60);
static PRISE: Mutex<Option<Shortcut>> = Mutex::new(None);
static PREPAREE: AtomicBool = AtomicBool::new(false);
static LECTURE: AtomicBool = AtomicBool::new(false);
static DERNIER: Mutex<String> = Mutex::new(String::new());
/// Taille du jeu et rectangle de la dernière liste trouvée.
static PLACE: Mutex<Option<((usize, usize), Cadre)>> = Mutex::new(None);
static TOUR: AtomicU64 = AtomicU64::new(0);
/// Éditeurs seulement (code vérifié par le relais) : la touche, sur la liste, lit en continu jusqu'à un nouvel appui.
static EDITEUR: AtomicBool = AtomicBool::new(false);
static CONTINU: AtomicBool = AtomicBool::new(false);
const CONTINU_MAX: Duration = Duration::from_secs(120);
const CONTINU_ABSENT: Duration = Duration::from_secs(3);

// ── Lecture ──────────────────────────────────────────────

#[derive(Debug, Clone, PartialEq)]
struct Ligne {
    lot: u32,
    prix: u64,
    y: f64,
    bord: f64,
    sur: bool,
}

fn milieu(m: &Mot) -> f64 {
    m.y + m.h / 2.0
}

/// Chiffres d'un mot (« O » et « l » sont des erreurs de lecture courantes) ; rien si c'est un autre mot.
fn chiffres(t: &str) -> Option<String> {
    let s: String = t
        .trim_matches(|c: char| !c.is_alphanumeric() && c != '|') // l'icône des kamas, mal lue, colle parfois un signe au prix
        .chars()
        .filter(|c| !matches!(c, ' ' | '.' | ',' | '\'' | '\u{a0}' | '\u{202f}'))
        .map(|c| match c {
            'O' | 'o' => '0',
            'l' | 'I' | '|' => '1',
            c => c,
        })
        .collect();
    (!s.is_empty() && s.len() <= 12 && s.chars().all(|c| c.is_ascii_digit())).then_some(s)
}

/// Onglet « Vente » : la colonne des lots s'appelle « Qté. ».
fn est_quantite(t: &str) -> bool {
    matches!(t.to_lowercase().trim_end_matches(['.', ',', ':']), "qté" | "qtè" | "qte" | "oté" | "ote" | "0té")
}

/// Séparation entre les lots et les prix. Sous « Qté. », les nombres sont décalés vers la droite.
fn limite(lot: &Mot, prix: &Mot) -> f64 {
    let fin = lot.x + lot.w;
    if est_quantite(&lot.t) { fin + 0.4 * (prix.x - fin) } else { fin + prix.h.max(6.0) }
}

/// Titres de colonnes « Lot » (ou « Qté. ») et « Prix » sur une même ligne. Le tableau des ventes du joueur, qui commence par « Nom », est ignoré.
fn entetes(mots: &[Mot]) -> Option<(&Mot, &Mot)> {
    mots.iter().filter(|m| m.t.eq_ignore_ascii_case("prix")).find_map(|p| {
        mots.iter()
            .filter(|l| (matches!(l.t.to_ascii_lowercase().as_str(), "lot" | "l0t" | "lots") || est_quantite(&l.t)) && (milieu(l) - milieu(p)).abs() < p.h && l.x < p.x && p.x - l.x < 40.0 * p.h)
            .max_by(|a, b| a.x.total_cmp(&b.x))
            .filter(|l| !mots.iter().any(|n| n.t.eq_ignore_ascii_case("nom") && (milieu(n) - milieu(p)).abs() < p.h && n.x < l.x))
            .map(|l| (l, p))
    })
}

/// Une ligne lue : lot (ou 0), prix, milieu, bord droit du prix.
type Lue = (u32, u64, f64, f64);

/// Objets vendus un par un (équipements, familiers, montures…) : leur prix dépend de leurs caractéristiques, il est copié tel quel, sans le « − 1 ».
/// Onglet « Vente » : leur colonne s'appelle « Qté. », celle des ressources « Lot ». Onglet « Achat » (colonnes bien plus écartées) : une ressource montre
/// toujours ses lots de 10, 100 et 1 000, même sans offre.
fn a_l_unite(lectures: &[Vec<Mot>], lot: &Mot, prix: &Mot) -> bool {
    let (h, haut, limite) = (prix.h.max(6.0), prix.y + prix.h, limite(lot, prix));
    let achat = prix.x - (lot.x + lot.w) > 12.0 * h;
    let gros = |m: &Mot| m.y > haut && m.y < haut + 20.0 * h && m.x + m.w / 2.0 < limite && chiffres(&m.t).is_some_and(|c| matches!(c.as_str(), "10" | "100" | "1000" | "000"));
    est_quantite(&lot.t) || achat && !lectures.iter().flatten().any(gros)
}

/// Pierre d'âme pleine, d'après son nom (« Âme capturée : … ») ou sa colonne « Butin ».
fn est_ame<'a>(mut mots: impl Iterator<Item = &'a Mot>) -> bool {
    mots.any(|m| {
        let t = m.t.to_lowercase();
        t == "butin" || (t.starts_with("captur") && t.chars().count() >= 8)
    })
}

/// Lignes sous les titres. `limite` sépare les deux colonnes.
fn lignes(mots: &[Mot], limite: f64, haut: f64) -> Vec<Lue> {
    let mut nombres: Vec<(&Mot, String)> = mots.iter().filter(|m| m.y > haut).filter_map(|m| chiffres(&m.t).map(|c| (m, c))).collect();
    nombres.sort_by(|a, b| milieu(a.0).total_cmp(&milieu(b.0)));
    let mut hauteurs: Vec<f64> = nombres.iter().map(|n| n.0.h).collect();
    hauteurs.sort_by(f64::total_cmp);
    let ecart = 1.5 * hauteurs.get(hauteurs.len() / 2).map_or(10.0, |h| h.max(6.0));
    let mut rangs: Vec<Vec<(&Mot, String)>> = Vec::new();
    for n in nombres {
        match rangs.last_mut() {
            Some(r) if (milieu(r[0].0) - milieu(n.0)).abs() < n.0.h * 0.8 => r.push(n),
            _ => rangs.push(vec![n]),
        }
    }
    rangs
        .into_iter()
        .filter_map(|mut r| {
            r.sort_by(|a, b| a.0.x.total_cmp(&b.0.x));
            let y = milieu(r.last()?.0);
            let (lot, prix): (Vec<_>, Vec<_>) = r.into_iter().partition(|(m, _)| m.x + m.w / 2.0 < limite);
            // une autre colonne avant le prix (« Butin » des pierres d'âme) en est séparée par un grand vide
            let debut = prix.windows(2).rposition(|w| w[1].0.x - (w[0].0.x + w[0].0.w) > ecart).map_or(0, |i| i + 1);
            let prix = &prix[debut..];
            // après le premier groupe, les milliers vont par trois : le reste n'est pas du prix
            let (mut texte, mut bord) = (String::new(), 0.0);
            for (i, (m, c)) in prix.iter().enumerate() {
                if i > 0 && c.len() % 3 != 0 {
                    break;
                }
                texte += c;
                bord = m.x + m.w;
            }
            let lot = lot.iter().map(|(_, c)| c.as_str()).collect::<String>().parse().ok().filter(|l| matches!(l, 1 | 10 | 100 | 1000)).unwrap_or(0);
            texte.parse::<u64>().ok().filter(|p| *p > 0).map(|p| (lot, p, y, bord))
        })
        .collect()
}

/// Plusieurs lectures de la même liste : pour chaque ligne, le prix le plus souvent lu ; il est sûr si deux lectures au moins l'ont donné.
fn voter(lectures: Vec<Vec<Lue>>, h: f64) -> Vec<Ligne> {
    let mut rangs: Vec<(f64, Vec<(u32, u64, f64)>)> = Vec::new();
    for (lot, prix, y, bord) in lectures.into_iter().flatten() {
        match rangs.iter_mut().find(|r| (r.0 - y).abs() < h) {
            Some(r) => r.1.push((lot, prix, bord)),
            None => rangs.push((y, vec![(lot, prix, bord)])),
        }
    }
    rangs.sort_by(|a, b| a.0.total_cmp(&b.0));
    rangs
        .into_iter()
        .map(|(y, l)| {
            let voix = |p: u64| l.iter().filter(|x| x.1 == p).count();
            let prix = l.iter().map(|x| x.1).max_by_key(|p| voix(*p)).unwrap_or(0);
            Ligne { lot: l.iter().map(|x| x.0).find(|x| *x > 0).unwrap_or(0), prix, y, bord: l.iter().find(|x| x.1 == prix).map_or(0.0, |x| x.2), sur: voix(prix) >= 2 && voix(prix) * 2 > l.len() }
        })
        .collect()
}

fn accorder(lectures: Vec<Vec<Lue>>, h: f64) -> Vec<Ligne> {
    let mut out = voter(lectures, h);
    // la liste s'arrête au premier grand vide : plus bas, ce sont d'autres nombres de l'écran (liste derrière la fenêtre, barre de raccourcis)
    let pas = if out.len() > 2 { (1.6 * (out[1].y - out[0].y)).min(5.0 * h) } else { 5.0 * h };
    let couper = |l: &mut Vec<Ligne>| {
        let fin = l.windows(2).position(|w| w[1].y - w[0].y > pas).map_or(l.len(), |i| i + 1);
        l.truncate(fin);
    };
    couper(&mut out);
    // les prix sont alignés à droite, un nombre étranger ne l'est pas (l'icône des kamas, parfois collée au prix, décale son bord de deux hauteurs)
    let voisins = |b: f64| out.iter().filter(|x| (x.bord - b).abs() < 2.5 * h).count();
    let mut colonne = out.first().map_or(0.0, |x| x.bord);
    for x in &out {
        if voisins(x.bord) > voisins(colonne) {
            colonne = x.bord;
        }
    }
    out.retain(|x| (x.bord - colonne).abs() < 2.5 * h);
    couper(&mut out);
    out
}

/// Texte clair en noir sur blanc : l'icône dorée des kamas disparaît.
fn texte_clair(im: &Image, (x, y, l, h): (usize, usize, usize, usize)) -> Image {
    let px = (y..y + h).flat_map(|v| im.px[(v * im.w + x) * 4..(v * im.w + x + l) * 4].chunks_exact(4)).flat_map(|p| { let c = 255 - p[0].min(p[1]).min(p[2]); [c, c, c, 255] }).collect();
    Image { w: l, h, px }
}

/// Liste lue : lignes, bord droit de la colonne des prix, hauteur du texte et cadre à relire la prochaine fois, en pixels de l'image.
struct Liste {
    lignes: Vec<Ligne>,
    bord: f64,
    h: f64,
    cadre: Cadre,
    unite: bool,
    ame: bool,
    /// Où se trouve le nom de l'objet, au-dessus des titres : gauche, haut, largeur, hauteur.
    nom: (f64, f64, f64, f64),
}
type Cadre = (usize, usize, usize, usize);

/// Rectangle de la liste d'après ses titres de colonnes.
fn cadre_de(lot: &Mot, prix: &Mot, im: &Image) -> Cadre {
    let h = prix.h.max(6.0);
    let (x, y) = ((lot.x - 6.0 * h).max(0.0) as usize, (prix.y - 1.5 * h).max(0.0) as usize);
    (x, y, ((prix.x + prix.w + 3.0 * h) as usize).min(im.w) - x, ((prix.y + 34.0 * h) as usize).min(im.h) - y)
}

/// Mots d'une partie de l'image, dans les pixels de l'image entière. Le BMP évite une compression inutile.
fn mots_de(im: &Image, c: Cadre, echelle: f64, clair: bool) -> Vec<Mot> {
    let coupe = if clair { texte_clair(im, c) } else { Image { w: c.2, h: c.3, px: (c.1..c.1 + c.3).flat_map(|v| im.px[(v * im.w + c.0) * 4..(v * im.w + c.0 + c.2) * 4].iter().copied()).collect() } };
    let mots = capture::lire_mots(&capture::encoder_bmp(&coupe.px, coupe.w as u32, coupe.h as u32), echelle).unwrap_or_default();
    mots.into_iter().map(|m| Mot { x: m.x + c.0 as f64, y: m.y + c.1 as f64, ..m }).collect()
}

/// Lit une liste dont le cadre est connu, à trois agrandissements en même temps ; rien si les titres n'y sont plus.
fn lire_cadre(im: &Image, c: Cadre) -> Option<Liste> {
    let lectures = std::thread::scope(|s| {
        let fils = [2.0, 3.0, 4.0].map(|e| s.spawn(move || mots_de(im, c, e, true)));
        fils.map(|f| f.join().unwrap_or_default())
    });
    let (lot, prix) = lectures.iter().find_map(|l| entetes(l))?;
    let (h, limite, haut, bord) = (prix.h.max(6.0), limite(lot, prix), prix.y + prix.h, prix.x + prix.w);
    let l = accorder(lectures.iter().map(|m| lignes(m, limite, haut)).collect(), h);
    let dessus = if est_quantite(&lot.t) { 38.0 * h } else { 16.0 * h };
    let nom = (lot.x - h, lot.y - dessus, prix.x + 8.0 * h - lot.x, dessus);
    let titres = lectures.iter().flatten().filter(|m| m.y < haut);
    (!l.is_empty()).then(|| Liste { lignes: l, bord, h, cadre: cadre_de(lot, prix, im), unite: a_l_unite(&lectures, lot, prix), ame: est_ame(titres), nom })
}

// ── Liste des prix moyens ────────────────────────────────

/// Colonnes de la liste « Nom / Niveau / Prix moyen » : début des noms, bords du titre « Niveau », fin de « moyen », bas des titres, hauteur du texte.
#[derive(Debug, Clone, Copy)]
struct Colonnes {
    nom: f64,
    niveau: (f64, f64),
    fin: f64,
    bas: f64,
    h: f64,
}

/// Un objet de la liste : son prix moyen, et ce que chaque lecture a donné pour son nom (une ou deux lignes, puis le type) et son niveau.
struct Moyen {
    prix: u64,
    sur: bool,
    lus: Vec<(Vec<String>, u32)>,
}

fn colonnes<'a>(mots: impl Iterator<Item = &'a Mot> + Clone) -> Option<Colonnes> {
    let titre = |t: &'static str, p: &'a Mot| mots.clone().filter(move |m| m.t.eq_ignore_ascii_case(t) && (milieu(m) - milieu(p)).abs() < p.h && m.x < p.x).max_by(|a, b| a.x.total_cmp(&b.x));
    mots.clone().filter(|m| m.t.eq_ignore_ascii_case("prix")).find_map(|p| {
        let moyen = mots.clone().find(|m| m.t.eq_ignore_ascii_case("moyen") && (milieu(m) - milieu(p)).abs() < p.h && m.x > p.x && m.x - p.x < 6.0 * p.h)?;
        let (niveau, nom) = (titre("niveau", p)?, titre("nom", p)?);
        (nom.x < niveau.x).then(|| Colonnes { nom: nom.x, niveau: (niveau.x, niveau.x + niveau.w), fin: moyen.x + moyen.w, bas: p.y + p.h, h: p.h.max(6.0) })
    })
}

/// La fenêtre d'un objet est ouverte par-dessus la liste : ce sont ses lots qu'il faut lire.
fn objet_ouvert<'a>(mut mots: impl Iterator<Item = &'a Mot>) -> bool {
    mots.any(|m| matches!(m.t.to_lowercase().as_str(), "lot" | "l0t" | "lots" | "acheter"))
}

/// Lignes de texte (de haut en bas) et niveau de l'objet dont le prix est à la hauteur `y`.
fn nom_et_niveau(mots: &[Mot], c: &Colonnes, y: f64) -> (Vec<String>, u32) {
    let mut noms: Vec<&Mot> = mots.iter().filter(|m| m.y > c.bas && (milieu(m) - y).abs() < 2.6 * c.h && m.x > c.nom - c.h && m.x + m.w / 2.0 < c.niveau.0 - c.h).collect();
    noms.sort_by(|a, b| milieu(a).total_cmp(&milieu(b)));
    let mut rangs: Vec<Vec<&Mot>> = Vec::new();
    for m in noms {
        match rangs.last_mut() {
            Some(r) if (milieu(r[0]) - milieu(m)).abs() < c.h * 0.7 => r.push(m),
            _ => rangs.push(vec![m]),
        }
    }
    let textes = rangs
        .into_iter()
        .map(|mut r| {
            r.sort_by(|a, b| a.x.total_cmp(&b.x));
            r.iter().map(|m| m.t.as_str()).collect::<Vec<_>>().join(" ")
        })
        .collect();
    let dans = |m: &&Mot| (milieu(m) - y).abs() < c.h && (c.niveau.0 - c.h..=c.niveau.1 + c.h).contains(&(m.x + m.w / 2.0));
    (textes, mots.iter().filter(dans).find_map(|m| chiffres(&m.t)).and_then(|n| n.parse().ok()).unwrap_or(0))
}

fn moyens(lectures: &[Vec<Mot>], c: &Colonnes) -> Vec<Moyen> {
    voter(lectures.iter().map(|m| lignes(m, c.niveau.1 + c.h, c.bas)).collect(), c.h)
        .into_iter()
        .map(|l| Moyen { prix: l.prix, sur: l.sur, lus: lectures.iter().map(|m| nom_et_niveau(m, c, l.y)).filter(|x| !x.0.is_empty()).collect() })
        .filter(|m| !m.lus.is_empty())
        .collect()
}

fn cadre_moyens(c: &Colonnes, im: &Image) -> Cadre {
    let (x, y) = ((c.nom - c.h).max(0.0) as usize, (c.bas - 2.5 * c.h).max(0.0) as usize);
    (x, y, ((c.fin + 2.0 * c.h) as usize).min(im.w) - x, ((c.bas + 62.0 * c.h) as usize).min(im.h) - y)
}

fn trois_lectures(im: &Image, cadre: Cadre) -> [Vec<Mot>; 3] {
    std::thread::scope(|s| {
        let fils = [2.0, 3.0, 4.0].map(|e| s.spawn(move || mots_de(im, cadre, e, true)));
        fils.map(|f| f.join().unwrap_or_default())
    })
}

fn lire_moyens(im: &Image, c: &Colonnes) -> Vec<Moyen> {
    moyens(&trois_lectures(im, cadre_moyens(c, im)), c)
}

enum Trouve {
    Lots(Liste),
    Moyens(Colonnes),
}

/// Cherche les lots d'un objet dans toute l'image, découpée en bandes lues en même temps ; à défaut, la liste des prix moyens.
fn chercher(im: &Image) -> Option<Trouve> {
    const BANDES: usize = 4;
    let recouvre = 340.min(im.w);
    let pas = (im.w - recouvre).div_ceil(BANDES).max(1);
    for (e, clair) in [(2.0, true), (2.0, false), (3.0, true)] {
        let bandes = std::thread::scope(|s| {
            let fils: Vec<_> = (0..BANDES).map(|i| i * pas).filter(|x| *x < im.w).map(|x| s.spawn(move || mots_de(im, (x, 0, (pas + recouvre).min(im.w - x), im.h), e, clair))).collect();
            fils.into_iter().map(|f| f.join().unwrap_or_default()).collect::<Vec<_>>()
        });
        for (lot, prix) in bandes.iter().filter_map(|m| entetes(m)) {
            if let Some(l) = lire_cadre(im, cadre_de(lot, prix, im)) {
                return Some(Trouve::Lots(l));
            }
        }
        let tous = || bandes.iter().flatten();
        if let Some(c) = colonnes(tous()) {
            if !objet_ouvert(tous()) {
                return Some(Trouve::Moyens(c));
            }
        }
    }
    None
}

// ── Fenêtre ──────────────────────────────────────────────

fn ouvrir_fenetre(app: &AppHandle) -> Option<tauri::WebviewWindow> {
    if let Some(f) = app.get_webview_window("hdv") {
        return Some(f);
    }
    let zoom = fenetres::taille_texte(app);
    let f = WebviewWindowBuilder::new(app, "hdv", WebviewUrl::App(format!("hdv.html?theme={}", fenetres::theme_courant(app)).into()))
        .title("Compagnon - Prix en HDV")
        .inner_size(LARGEUR * zoom, 110.0 * zoom)
        .decorations(false)
        .resizable(false)
        .always_on_top(true)
        .skip_taskbar(true)
        .focused(false)
        .visible(false)
        .build();
    match f {
        Ok(f) => Some(f),
        Err(e) => {
            app.state::<Appli>().journaliser(&format!("Impossible d'ouvrir les prix en HDV : {e}"));
            None
        }
    }
}

fn envoyer(app: &AppHandle, v: Value) {
    let texte = v.to_string();
    *DERNIER.lock().unwrap() = texte.clone();
    app.state::<Appli>().envoyer("hdv", texte);
}

pub fn pret(app: &AppHandle) {
    let dernier = DERNIER.lock().unwrap().clone();
    if !dernier.is_empty() {
        app.state::<Appli>().envoyer("hdv", dernier);
    }
}

fn dire(app: &AppHandle, message: &str) {
    let Some(f) = ouvrir_fenetre(app) else { return };
    let zoom = fenetres::taille_texte(app);
    let _ = f.set_size(LogicalSize::new(LARGEUR * zoom, 120.0 * zoom));
    barre::placer(app, &f, "hdv", LARGEUR, 120);
    envoyer(app, json!({ "type": "hdv", "theme": fenetres::theme_courant(app), "message": message }));
    fenetres::montrer_sans_focus(&f);
}

/// Depuis les outils : active la touche et explique quoi faire.
pub fn ouvrir(app: &AppHandle) {
    regler(app, "oui");
    let t = touche(app);
    let suite = if PRISE.lock().unwrap().is_some() { format!("appuie sur {t} ou clique sur « Lire »") } else { "clique sur « Lire »".into() };
    dire(app, &format!("Affiche un objet (prix à copier) ou la liste (prix moyens à noter) dans un hôtel de vente, puis {suite}."));
}

pub fn fermer(app: &AppHandle) {
    arreter();
    TOUR.fetch_add(1, Ordering::SeqCst);
    rendre_la_main(app);
    if let Some(f) = app.get_webview_window("hdv") {
        fenetres::cacher(&f);
    }
}

pub fn rendre_la_main(app: &AppHandle) {
    if let Some(h) = app.get_webview_window("hdv").and_then(|f| f.hwnd().ok()) {
        capture::revenir_au_jeu(h.0 as isize);
    }
}

pub fn copier(app: &AppHandle, prix: u64) {
    if let Err(e) = app.clipboard().write_text(prix.to_string()) {
        app.state::<Appli>().journaliser(&format!("Prix non copié : {e}"));
    }
    rendre_la_main(app);
    effacer_plus_tard(app);
}

fn effacer_plus_tard(app: &AppHandle) {
    let tour = TOUR.fetch_add(1, Ordering::SeqCst) + 1;
    let app = app.clone();
    std::thread::spawn(move || {
        std::thread::sleep(DUREE);
        if TOUR.load(Ordering::SeqCst) == tour {
            if let Some(f) = app.get_webview_window("hdv") {
                fenetres::cacher(&f);
            }
        }
    });
}

/// Une lecture à la fois : copie de l'écran, puis boutons en face des prix.
pub fn lire(app: &AppHandle) {
    if CONTINU.swap(false, Ordering::SeqCst) {
        return; // un appui pendant la lecture en continu l'arrête
    }
    if LECTURE.swap(true, Ordering::SeqCst) {
        return;
    }
    if let Err(e) = lire_et_poser(app) {
        dire(app, &e);
    }
    LECTURE.store(false, Ordering::SeqCst);
}

fn lire_et_poser(app: &AppHandle) -> Result<(), String> {
    let (z, devant) = capture::zone_du_jeu().ok_or("Aucune fenêtre de Dofus trouvée.")?;
    if !devant {
        return Err("La fenêtre de Dofus est cachée par une autre : ramène-la devant.".into());
    }
    let affichees: Vec<_> = app.webview_windows().into_values().filter(|f| f.label() != "main" && fenetres::est_affichee(f)).collect();
    // nos petites fenêtres ne s'effacent, le temps de la copie, que si elles couvrent la partie à lire
    let copier = |c: Cadre| -> Result<Image, String> {
        let (x, y) = (z.0 as i32 + c.0 as i32, z.1 as i32 + c.1 as i32);
        let dessus: Vec<_> = affichees.iter().filter(|f| matches!((f.outer_position(), f.outer_size()), (Ok(p), Ok(t))
            if p.x < x + c.2 as i32 && p.x + t.width as i32 > x && p.y < y + c.3 as i32 && p.y + t.height as i32 > y)).collect();
        if !dessus.is_empty() {
            dessus.iter().for_each(|f| fenetres::cacher(f));
            std::thread::sleep(Duration::from_millis(60));
        }
        let px = capture::copier_pixels(x, y, c.2 as i32, c.3 as i32);
        dessus.iter().filter(|f| f.label() != "hdv").for_each(|f| fenetres::montrer_sans_focus(f));
        Ok(Image { w: c.2, h: c.3, px: px? })
    };
    let taille = (z.2 as usize, z.3 as usize);
    // la liste est presque toujours au même endroit : on ne relit d'abord que ce rectangle
    let connu = PLACE.lock().unwrap().filter(|p| p.0 == taille).map(|p| p.1);
    let rapide = connu.and_then(|c| {
        let mut l = lire_cadre(&copier(c).ok()?, (0, 0, c.2, c.3))?;
        l.lignes.iter_mut().for_each(|x| x.y += c.1 as f64);
        l.bord += c.0 as f64;
        (l.nom.0, l.nom.1) = (l.nom.0 + c.0 as f64, l.nom.1 + c.1 as f64);
        Some(l)
    });
    let liste = match rapide {
        Some(l) => l,
        None => {
            let im = copier((0, 0, taille.0, taille.1))?;
            let perso = capture::personnage_du_jeu(); // relevé avec l'image : ses prix sont ceux de son serveur
            match chercher(&im).ok_or("Aucun prix trouvé : affiche un objet ou la liste d'un hôtel de vente, sans rien devant.")? {
                Trouve::Lots(l) => {
                    *PLACE.lock().unwrap() = Some((taille, l.cadre));
                    l
                }
                Trouve::Moyens(c) if EDITEUR.load(Ordering::SeqCst) => {
                    suivre(app, z, &perso, cadre_moyens(&c, &im), &affichees);
                    return Ok(());
                }
                Trouve::Moyens(c) => return noter_moyens(app, &perso, lire_moyens(&im, &c)),
            }
        }
    };
    // le nom n'est lu que pour un objet vendu à l'unité : rien ne ralentit les ressources
    let ame = liste.ame || liste.unite && {
        let (x, y) = (liste.nom.0.max(0.0) as usize, liste.nom.1.max(0.0) as usize);
        let c = (x, y, (liste.nom.2 as usize).min(taille.0.saturating_sub(x)), ((liste.nom.1 + liste.nom.3) as usize).saturating_sub(y));
        c.2 > 0 && c.3 > 0 && est_ame(mots_de(&copier(c)?, (0, 0, c.2, c.3), 2.0, true).iter())
    };
    if ame {
        dire(app, "Pierre d'âme : pas de prix à copier. Ferme sa fenêtre et relis la liste pour noter les prix moyens.");
        effacer_plus_tard(app);
        return Ok(());
    }
    let (l, bord, h, moins) = (liste.lignes, liste.bord, liste.h, if liste.unite { 0 } else { 1 });
    let f = ouvrir_fenetre(app).ok_or("Fenêtre impossible à ouvrir.")?;
    let echelle = f.scale_factor().unwrap_or(1.0) * fenetres::taille_texte(app); // pixels de l'écran par point de la page
    let pas = if l.len() > 1 { (l[l.len() - 1].y - l[0].y) / (l.len() - 1) as f64 } else { 3.6 * h };
    let (rang, tete) = ((pas * 0.86 / echelle).clamp(18.0, 40.0), 30.0);
    let haut = l[0].y - (tete + rang / 2.0) * echelle;
    let bas = l[l.len() - 1].y + (rang / 2.0 + 5.0) * echelle;
    let lignes: Vec<Value> = l.iter().map(|x| json!({ "lot": x.lot, "prix": x.prix, "sur": x.sur, "y": ((x.y - haut) / echelle - rang / 2.0).round(), "h": rang.round() })).collect();
    let largeur = 150.0 * echelle;
    let droite = bord + 4.0 * h; // après l'icône des kamas et le bord du panneau
    let x = if droite + largeur > z.2 { (z.2 - largeur).max(0.0) } else { droite };
    let _ = f.set_size(PhysicalSize::new(largeur.round() as u32, (bas - haut).round() as u32));
    let _ = f.set_position(PhysicalPosition::new((z.0 + x).round() as i32, (z.1 + haut).round() as i32));
    envoyer(app, json!({ "type": "hdv", "theme": fenetres::theme_courant(app), "moins": moins, "lignes": lignes }));
    fenetres::montrer_sans_focus(&f);
    effacer_plus_tard(app);
    Ok(())
}

/// Prix moyens lus : l'interface reconnaît les objets, les note, puis répond par `resultat`.
fn noter_moyens(app: &AppHandle, perso: &str, l: Vec<Moyen>) -> Result<(), String> {
    if l.is_empty() {
        return Err("Liste trouvée, mais aucun prix moyen lisible : réessaie.".into());
    }
    dire(app, "Prix moyens lus…");
    envoyer_moyens(app, perso, &l, false);
    effacer_plus_tard(app);
    Ok(())
}

fn envoyer_moyens(app: &AppHandle, perso: &str, l: &[Moyen], continu: bool) {
    let lignes: Vec<Value> = l.iter().map(|m| json!({ "prix": m.prix, "sur": m.sur, "lus": m.lus })).collect();
    app.state::<Appli>().envoyer("main", json!({ "type": "hdv-moyens", "perso": perso, "continu": continu, "lignes": lignes }).to_string());
}

pub fn editeur(oui: bool) {
    EDITEUR.store(oui, Ordering::SeqCst);
    if !oui {
        arreter();
    }
}

pub fn arreter() {
    CONTINU.store(false, Ordering::SeqCst);
}

/// Lecture en continu : l'éditeur fait défiler la liste lui-même, seul le rectangle de la liste est copié et une image identique à la précédente n'est pas relue.
/// Elle s'arrête sur un appui, à la fermeture de la petite fenêtre, au bout de deux minutes, ou si la liste ou le jeu n'est plus visible.
fn suivre(app: &AppHandle, z: (f64, f64, f64, f64), perso: &str, cadre: Cadre, affichees: &[tauri::WebviewWindow]) {
    CONTINU.store(true, Ordering::SeqCst);
    TOUR.fetch_add(1, Ordering::SeqCst); // un ancien délai ne doit pas cacher le voyant
    let (gauche, haut) = (z.0 as i32 + cadre.0 as i32, z.1 as i32 + cadre.1 as i32);
    let dessus: Vec<_> = affichees.iter().filter(|f| f.label() != "hdv" && matches!((f.outer_position(), f.outer_size()), (Ok(p), Ok(t))
        if p.x < gauche + cadre.2 as i32 && p.x + t.width as i32 > gauche && p.y < haut + cadre.3 as i32 && p.y + t.height as i32 > haut)).collect();
    dessus.iter().for_each(|f| fenetres::cacher(f));
    dire(app, "● Lecture en continu : fais défiler la liste. Appuie de nouveau pour arrêter.");
    // le voyant se pose à côté de la liste, jamais dessus : il serait lu avec elle
    if let Some((f, t)) = app.get_webview_window("hdv").and_then(|f| f.outer_size().ok().map(|t| (f, t))) {
        let (l, h) = (t.width as i32 + 8, t.height as i32 + 8);
        let droite = gauche + cadre.2 as i32 + 8;
        let place = if cadre.0 as i32 >= l { (gauche - l, haut) } else if droite + l <= (z.0 + z.2) as i32 { (droite, haut) } else { (gauche, (haut - h).max(0)) };
        let _ = f.set_position(PhysicalPosition::new(place.0, place.1));
    }
    std::thread::sleep(Duration::from_millis(80));
    let debut = std::time::Instant::now();
    let (mut avant, mut absent): (Vec<u8>, Option<std::time::Instant>) = (Vec::new(), None);
    while CONTINU.load(Ordering::SeqCst) && debut.elapsed() < CONTINU_MAX && absent.is_none_or(|t| t.elapsed() < CONTINU_ABSENT) {
        std::thread::sleep(Duration::from_millis(120));
        let present = capture::zone_du_jeu() == Some((z, true)) && capture::personnage_du_jeu() == perso;
        let px = if present { capture::copier_pixels(gauche, haut, cadre.2 as i32, cadre.3 as i32).unwrap_or_default() } else { Vec::new() };
        if px.is_empty() {
            absent.get_or_insert_with(std::time::Instant::now);
            avant.clear();
            continue;
        }
        if px == avant {
            continue;
        }
        let im = Image { w: cadre.2, h: cadre.3, px };
        let lectures = trois_lectures(&im, (0, 0, cadre.2, cadre.3));
        match lectures.iter().find_map(|m| colonnes(m.iter())).filter(|_| !objet_ouvert(lectures.iter().flatten())) {
            Some(c) => {
                absent = None;
                envoyer_moyens(app, perso, &moyens(&lectures, &c), true);
            }
            None => {
                absent.get_or_insert_with(std::time::Instant::now);
            }
        }
        avant = im.px;
    }
    arreter();
    dessus.iter().for_each(|f| fenetres::montrer_sans_focus(f));
    app.state::<Appli>().envoyer("main", json!({ "type": "hdv-moyens-fin" }).to_string());
}

pub fn resultat(app: &AppHandle, message: &str) {
    let message = message.chars().take(200).collect::<String>();
    if CONTINU.load(Ordering::SeqCst) {
        envoyer(app, json!({ "type": "hdv", "theme": fenetres::theme_courant(app), "message": message })); // le voyant reste où il est
        return;
    }
    dire(app, &message);
    effacer_plus_tard(app);
}

// ── Réglages et touche ───────────────────────────────────

fn reglage(app: &AppHandle, cle: &str, defaut: &str) -> String {
    donnees::reglage(&donnees::lire_reglages(&app.state::<Appli>().chemins), "hdv", cle, defaut)
}

fn touche(app: &AppHandle) -> String {
    reglage(app, "touche", TOUCHE)
}

/// Déclare la touche à Windows si l'option est active (l'ancienne est rendue).
pub fn declarer_touche(app: &AppHandle) {
    let ancienne = PRISE.lock().unwrap().take(); // le verrou n'est jamais gardé pendant un appel à Windows
    if let Some(r) = ancienne {
        let _ = app.global_shortcut().unregister(r);
    }
    if reglage(app, "actif", "0") != "1" {
        return;
    }
    let Ok(r) = touche(app).parse::<Shortcut>() else { return };
    if !app.global_shortcut().is_registered(r) && app.global_shortcut().register(r).is_ok() {
        *PRISE.lock().unwrap() = Some(r);
        // la fenêtre est préparée d'avance, cachée : le premier appui n'attend pas sa création
        if !PREPAREE.swap(true, Ordering::SeqCst) {
            let app = app.clone();
            std::thread::spawn(move || {
                std::thread::sleep(Duration::from_secs(2));
                ouvrir_fenetre(&app);
            });
        }
    }
}

/// Après un changement du raccourci de la recherche (qui libère tout).
pub fn redeclarer_touche(app: &AppHandle) {
    *PRISE.lock().unwrap() = None;
    declarer_touche(app);
}

pub fn touche_appuyee(app: &AppHandle, r: &Shortcut) -> bool {
    let bonne = PRISE.lock().unwrap().as_ref() == Some(r);
    if bonne {
        let app = app.clone();
        std::thread::spawn(move || lire(&app));
    }
    bonne
}

pub fn envoyer_etat(app: &AppHandle) {
    let actif = reglage(app, "actif", "0") == "1";
    let prise = PRISE.lock().unwrap().is_some();
    let erreur = if actif && !prise { format!("La touche {} est déjà utilisée : choisis-en une autre pour les prix en HDV.", touche(app)) } else { String::new() };
    app.state::<Appli>().envoyer("main", json!({ "type": "hdv-reglage", "actif": actif, "touche": touche(app), "erreur": erreur }).to_string());
}

/// `param` : « oui », « non » ou « touche:F1 » à « touche:F12 ».
pub fn regler(app: &AppHandle, param: &str) {
    let (cle, v) = match param.strip_prefix("touche:") {
        Some(t) if t.strip_prefix('F').and_then(|n| n.parse::<u8>().ok()).is_some_and(|n| (1..=12).contains(&n)) => ("touche", t),
        Some(_) => return,
        None => ("actif", if param == "oui" { "1" } else { "0" }),
    };
    let appli = app.state::<Appli>();
    if let Err(e) = donnees::ecrire_reglage(&appli.chemins, "hdv", cle, v) {
        appli.journaliser(&format!("Réglage des prix en HDV non enregistré : {e}"));
    }
    declarer_touche(app);
    envoyer_etat(app);
}

#[cfg(test)]
mod tests {
    use super::*;

    fn mot(t: &str, x: f64, y: f64, w: f64) -> Mot {
        Mot { t: t.into(), x, y, w, h: 10.0 }
    }

    #[test]
    fn liste_des_prix() {
        let mots = vec![
            mot("Lot", 82.0, 36.0, 19.0), mot("Prix", 181.0, 36.0, 24.0),
            mot("1", 62.0, 74.0, 4.0), mot("499", 178.0, 74.0, 25.0),
            mot("1O", 62.0, 111.0, 12.0), mot("749", 178.0, 111.0, 25.0),
            mot("100", 62.0, 149.0, 20.0), mot("7", 168.0, 149.0, 7.0), mot("468", 178.0, 149.0, 25.0), mot("4", 208.0, 149.0, 9.0), // icône mal lue
            mot("1000", 62.0, 186.0, 26.0), mot("79", 157.0, 186.0, 15.0), mot("990", 178.0, 186.0, 25.0),
        ];
        let (lot, prix) = entetes(&mots).unwrap();
        let l = lignes(&mots, lot.x + lot.w + 10.0, prix.y + prix.h);
        assert_eq!(l.iter().map(|x| (x.0, x.1)).collect::<Vec<_>>(), vec![(1, 499), (10, 749), (100, 7468), (1000, 79990)]);
        // deux lectures sur trois d'accord : le prix est sûr ; une ligne loin dessous n'est pas de la liste
        let mut fausse = l.clone();
        fausse[0].1 = 4990;
        fausse.push((0, 12, 400.0, 203.0));
        let r = accorder(vec![l.clone(), fausse, l], 10.0);
        assert_eq!(r.iter().map(|x| (x.prix, x.sur)).collect::<Vec<_>>(), vec![(499, true), (749, true), (7468, true), (79990, true)]);
        assert_eq!(chiffres("kamas"), None);
    }

    /// Onglet « Vente » : titres « Qté. » et « Prix », et barre de raccourcis juste sous la fenêtre.
    #[test]
    fn onglet_vente() {
        let mots = vec![
            mot("Prix", 608.0, 300.0, 24.0), mot("du", 636.0, 300.0, 14.0), mot("lot", 654.0, 300.0, 18.0),
            mot("Qté.", 608.0, 601.0, 25.0), mot("1", 654.0, 601.0, 5.0), mot("Prix", 770.0, 601.0, 24.0),
            mot("1", 652.0, 644.0, 5.0), mot("1", 753.0, 644.0, 5.0), mot("999", 767.0, 644.0, 24.0),
            mot("1", 652.0, 681.0, 5.0), mot("23", 722.0, 681.0, 14.0), mot("278", 741.0, 681.0, 22.0), mot("359", 767.0, 681.0, 24.0),
            mot("1", 652.0, 718.0, 5.0), mot("3", 750.0, 718.0, 8.0), mot("288", 767.0, 718.0, 24.0),
            mot("1", 652.0, 755.0, 5.0), mot("3", 750.0, 755.0, 8.0), mot("289", 767.0, 755.0, 24.0),
            mot("153", 722.0, 787.0, 25.0), mot("1624", 765.0, 830.0, 32.0), // la deuxième est par hasard sous les prix
        ];
        let (lot, prix) = entetes(&mots).unwrap();
        assert_eq!(lot.t, "Qté.");
        let l = accorder(vec![lignes(&mots, limite(lot, prix), prix.y + prix.h); 3], 10.0);
        assert_eq!(l.iter().map(|x| (x.lot, x.prix, x.sur)).collect::<Vec<_>>(), vec![(1, 1999, true), (1, 23_278_359, true), (1, 3288, true), (1, 3289, true)]);
    }

    #[test]
    fn vendu_a_l_unite() {
        let titres = |x: f64| vec![mot("Lot", 912.0, 371.0, 21.0), mot("Prix", x, 371.0, 24.0), mot("1", 935.0, 404.0, 4.0), mot("499", 1090.0, 404.0, 25.0)];
        let voir = |m: Vec<Mot>| {
            let (lot, prix) = entetes(&m).map(|(l, p)| (mot(&l.t, l.x, l.y, l.w), mot(&p.t, p.x, p.y, p.w))).unwrap();
            a_l_unite(&[m], &lot, &prix)
        };
        assert!(voir(titres(1112.0))); // équipement, onglet Achat
        let mut ressource = titres(1112.0);
        ressource.push(mot("10", 932.0, 442.0, 13.0));
        assert!(!voir(ressource));
        assert!(!voir(titres(1013.0))); // ressource à un seul lot, onglet Vente
        assert!(voir(vec![mot("Qté.", 608.0, 606.0, 25.0), mot("Prix", 770.0, 606.0, 24.0)]));
    }

    /// Onglet « Vente » d'une ressource : le tableau de gauche, pas celui des ventes du joueur.
    #[test]
    fn mes_ventes_ignorees() {
        let mots = vec![
            mot("Nom", 629.0, 229.0, 30.0), mot("Lot", 851.0, 229.0, 21.0), mot("Prix", 967.0, 229.0, 24.0), mot("100", 850.0, 267.0, 22.0), mot("39", 949.0, 267.0, 15.0), mot("991", 969.0, 267.0, 25.0),
            mot("Lot", 405.0, 545.0, 21.0), mot("Prix", 505.0, 545.0, 24.0), mot("1", 387.0, 584.0, 4.0), mot("529", 471.0, 584.0, 24.0), mot("998", 500.0, 584.0, 25.0),
        ];
        let (lot, prix) = entetes(&mots).unwrap();
        assert_eq!((lot.x, prix.x), (405.0, 505.0));
    }

    /// Pierres d'âme : colonne « Butin » entre le lot et le prix.
    #[test]
    fn pierres_d_ame() {
        let mots = vec![
            mot("Lot", 912.0, 451.0, 21.0), mot("Butin", 973.0, 451.0, 33.0), mot("Prix", 1112.0, 451.0, 24.0),
            mot("1", 935.0, 483.0, 4.0), mot("7", 986.0, 483.0, 7.0), mot("245", 1066.0, 483.0, 24.0), mot("000", 1094.0, 483.0, 25.0),
            mot("200", 1112.0, 553.0, 23.0), mot("48", 1116.0, 624.0, 15.0), // niveaux de la liste, sous la fenêtre de l'objet
        ];
        let (lot, prix) = entetes(&mots).unwrap();
        assert!(est_ame(mots.iter()));
        assert!(est_ame([mot("capturée", 960.0, 324.0, 60.0)].iter()) && !est_ame([mot("Filet", 1.0, 1.0, 9.0), mot("capture", 1.0, 1.0, 9.0)].iter()));
        let l = accorder(vec![lignes(&mots, limite(lot, prix), prix.y + prix.h); 3], 10.0);
        assert_eq!(l.iter().map(|x| (x.lot, x.prix, x.sur)).collect::<Vec<_>>(), vec![(1, 245_000, true)]);
    }

    /// Positions relevées sur une vraie capture (3.8.4.9), fenêtre de l'objet fermée.
    #[test]
    fn liste_des_prix_moyens() {
        let page = || {
            vec![
                mot("NIVEAUX", 608.0, 296.0, 56.0), mot("Nom", 904.0, 269.0, 30.0), mot("Niveau", 1102.0, 269.0, 45.0), mot("Prix", 1210.0, 269.0, 24.0), mot("moyen", 1238.0, 269.0, 43.0),
                mot("Aile", 905.0, 301.0, 24.0), mot("Atrophiée", 933.0, 301.0, 62.0), mot("de", 999.0, 301.0, 14.0), mot("Tofu", 1019.0, 301.0, 30.0), mot("Dodu", 905.0, 317.0, 34.0), mot("Aile", 905.0, 336.0, 22.0),
                mot("118", 1113.0, 319.0, 20.0), mot("7", 1249.0, 319.0, 7.0), mot("626", 1260.0, 319.0, 22.0),
                mot("Aile", 905.0, 733.0, 24.0), mot("de", 933.0, 733.0, 14.0), mot("Kérigoule", 952.0, 733.0, 64.0), mot("Aile", 905.0, 752.0, 22.0),
                mot("2OO", 1112.0, 743.0, 23.0), mot("3", 1248.0, 743.0, 7.0), mot("066", 1259.0, 743.0, 23.0),
                mot("120", 1158.0, 965.0, 20.0), // barre de raccourcis, sous la liste : sans nom en face
            ]
        };
        let c = colonnes(page().iter()).unwrap();
        let l = moyens(&[page(), page(), page()], &c);
        assert_eq!(l.iter().map(|m| (m.prix, m.sur, m.lus.len())).collect::<Vec<_>>(), vec![(7626, true, 3), (3066, true, 3)]);
        assert_eq!(l[0].lus[0], (vec!["Aile Atrophiée de Tofu".to_string(), "Dodu".into(), "Aile".into()], 118));
        assert_eq!(l[1].lus[0], (vec!["Aile de Kérigoule".to_string(), "Aile".into()], 200));
        // objet ouvert par-dessus la liste : ses lots passent d'abord
        assert!(!objet_ouvert(page().iter()));
        assert!(objet_ouvert([mot("ACHETER", 1183.0, 573.0, 64.0)].iter()));
        assert!(!objet_ouvert([mot("ACHAT", 899.0, 216.0, 48.0)].iter()));
    }

    /// Essai à la main sur une capture entière de la liste : MOYENS_IMAGE = fichier, puis « cargo test moyens_reel -- --ignored --nocapture ».
    #[test]
    #[ignore]
    fn moyens_reel() {
        let im = capture::decoder_image(&std::fs::read(std::env::var("MOYENS_IMAGE").unwrap()).unwrap()).unwrap();
        let t = std::time::Instant::now();
        let Some(Trouve::Moyens(c)) = chercher(&im) else { panic!("liste des prix moyens non trouvée") };
        for m in lire_moyens(&im, &c) {
            println!("{} {} {:?}", m.prix, if m.sur { "sûr" } else { "douteux" }, m.lus);
        }
        println!("{} ms", t.elapsed().as_millis());
    }

    /// Essai à la main : HDV_IMAGE = captures séparées par « ; », puis « cargo test hdv_reel -- --ignored --nocapture ».
    #[test]
    #[ignore]
    fn hdv_reel() {
        for f in std::env::var("HDV_IMAGE").unwrap().split(';') {
            let petite = capture::decoder_image(&std::fs::read(f).unwrap()).unwrap();
            // posée dans un écran entier, sur un fond quelconque
            let mut im = Image { w: 1920, h: 1009, px: (0..1920 * 1009u32).flat_map(|i| [(i % 97) as u8, (i % 61) as u8 + 40, (i % 43) as u8, 255]).collect() };
            for v in 0..petite.h {
                im.px[((300 + v) * 1920 + 900) * 4..((300 + v) * 1920 + 900 + petite.w) * 4].copy_from_slice(&petite.px[v * petite.w * 4..(v + 1) * petite.w * 4]);
            }
            for _ in 0..3 {
                let t = std::time::Instant::now();
                let Some(Trouve::Lots(l)) = chercher(&im) else { panic!("lots non trouvés") };
                let (tout, t) = (t.elapsed().as_millis(), std::time::Instant::now());
                let r = lire_cadre(&im, l.cadre).unwrap();
                println!("écran entier {tout} ms, rectangle connu {} ms", t.elapsed().as_millis());
                assert_eq!(l.lignes, r.lignes);
                println!("{:?}", r.lignes);
            }
        }
    }
}
