// Reconnaissance d'un stuff sur une capture de la fiche d'équipement du jeu (inventaire ou profil d'un joueur).
// Une seule image, fournie par le joueur (collée, choisie ou prise par la pastille) : rien n'est lu dans le jeu.
// 1. Repérage des cases : deux colonnes (gauche : 2 cases en haut + 4 en bas ; droite : 5 en haut + 1 en bas)
//    et la rangée des 6 Dofus, cherchées comme des carrés aux bords continus, avec les proportions de l'interface.
// 2. Pour chaque case pleine, comparaison de son contenu avec les icônes des objets de la même catégorie
//    (icônes DofusDB gardées dans assets\images, téléchargées si besoin).

use std::collections::HashMap;
use std::path::Path;
use std::sync::Mutex;

use serde_json::{json, Value};

pub struct Image {
    pub w: usize,
    pub h: usize,
    pub px: Vec<u8>, // RGBA
}

/// Décode un PNG en RGBA 8 bits.
pub fn lire_png(octets: &[u8]) -> Result<Image, String> {
    let mut dec = png::Decoder::new(std::io::Cursor::new(octets));
    dec.set_transformations(png::Transformations::normalize_to_color8());
    let mut lecteur = dec.read_info().map_err(|e| format!("Image illisible : {e}"))?;
    let mut buf = vec![0; lecteur.output_buffer_size().ok_or("Image trop grande")?];
    let info = lecteur.next_frame(&mut buf).map_err(|e| format!("Image illisible : {e}"))?;
    let (w, h) = (info.width as usize, info.height as usize);
    let canaux = match info.color_type {
        png::ColorType::Rgba => 4,
        png::ColorType::Rgb => 3,
        png::ColorType::GrayscaleAlpha => 2,
        png::ColorType::Grayscale => 1,
        _ => return Err("Format d'image inattendu".into()),
    };
    let mut px = vec![0u8; w * h * 4];
    for i in 0..w * h {
        let s = &buf[i * canaux..i * canaux + canaux];
        let (r, g, b, a) = match canaux {
            4 => (s[0], s[1], s[2], s[3]),
            3 => (s[0], s[1], s[2], 255),
            2 => (s[0], s[0], s[0], s[1]),
            _ => (s[0], s[0], s[0], 255),
        };
        px[i * 4..i * 4 + 4].copy_from_slice(&[r, g, b, a]);
    }
    Ok(Image { w, h, px })
}

/* ── 1. Repérage des cases ── */

#[derive(Debug, Clone, Copy)]
pub struct Disposition {
    pub s: i32,
    pub q: i32,
    pub x_g: i32,
    pub x_d: i32,
    pub y_haut: i32,
    pub y_bas: i32,
    /// rangée des Dofus : décalage depuis la colonne gauche, pas entre deux cases, hauteur
    pub rang: Option<(f32, f32, i32)>,
}

struct Bords {
    w: usize,
    h: usize,
    ch: Vec<f32>, // continuité des bords horizontaux, cumulée le long des lignes ((w+1)×h)
    cv: Vec<f32>, // continuité des bords verticaux, cumulée le long des colonnes (w×(h+1))
    mh: Vec<f32>, // intensité, mêmes cumuls
    mv: Vec<f32>,
}

impl Bords {
    fn new(img: &Image) -> Bords {
        let (w, h) = (img.w, img.h);
        let l: Vec<f32> = (0..w * h).map(|i| 0.299 * img.px[i * 4] as f32 + 0.587 * img.px[i * 4 + 1] as f32 + 0.114 * img.px[i * 4 + 2] as f32).collect();
        const SEUIL: f32 = 7.0;
        let (mut bh, mut bv) = (vec![0u8; w * h], vec![0u8; w * h]);
        for y in 1..h.saturating_sub(1) {
            for x in 1..w - 1 {
                let i = y * w + x;
                if (l[i + w] - l[i - w]).abs() > SEUIL {
                    bh[i] = 1;
                }
                if (l[i + 1] - l[i - 1]).abs() > SEUIL {
                    bv[i] = 1;
                }
            }
        }
        let (mut ch, mut mh) = (vec![0f32; (w + 1) * h], vec![0f32; (w + 1) * h]);
        for y in 1..h.saturating_sub(1) {
            for x in 0..w {
                let i = y * w + x;
                let b = (bh[i] | bh[i - w] | bh[i + w]) as f32;
                ch[y * (w + 1) + x + 1] = ch[y * (w + 1) + x] + b;
                mh[y * (w + 1) + x + 1] = mh[y * (w + 1) + x] + (l[i + w] - l[i - w]).abs().min(40.0);
            }
        }
        let (mut cv, mut mv) = (vec![0f32; w * (h + 1)], vec![0f32; w * (h + 1)]);
        for x in 1..w - 1 {
            for y in 0..h {
                let i = y * w + x;
                let b = (bv[i] | bv[i - 1] | bv[i + 1]) as f32;
                cv[(y + 1) * w + x] = cv[y * w + x] + b;
                mv[(y + 1) * w + x] = mv[y * w + x] + (l[i + 1] - l[i - 1]).abs().min(40.0);
            }
        }
        Bords { w, h, ch, cv, mh, mv }
    }
    /// Note d'un carré de côté s en (x, y) : continuité du côté le plus faible (0 à 1), départagée par l'intensité des bords.
    fn note(&self, x: i32, y: i32, s: i32) -> f32 {
        let (w, h) = (self.w as i32, self.h as i32);
        if x < 1 || y < 1 || x + s >= w - 1 || y + s >= h - 1 {
            return 0.0;
        }
        let m = (s >> 3).max(2);
        let (x0, x1, y0, y1) = ((x + m) as usize, (x + s - m) as usize, (y + m) as usize, (y + s - m) as usize);
        let lw = self.w + 1;
        let hz = |t: &Vec<f32>, yy: usize| (t[yy * lw + x1] - t[yy * lw + x0]) / (x1 - x0) as f32;
        let vt = |t: &Vec<f32>, xx: usize| (t[y1 * self.w + xx] - t[y0 * self.w + xx]) / (y1 - y0) as f32;
        let (yh, yb, xg, xd) = (y as usize, (y + s) as usize, x as usize, (x + s) as usize);
        let f = hz(&self.ch, yh).min(hz(&self.ch, yb)).min(vt(&self.cv, xg)).min(vt(&self.cv, xd));
        if f < 0.3 {
            return f;
        }
        f + (hz(&self.mh, yh) + hz(&self.mh, yb) + vt(&self.mv, xg) + vt(&self.mv, xd)) / 1600.0
    }
    /// Premier filtre, peu coûteux : le côté gauche du carré doit être un trait assez continu.
    fn gauche_continu(&self, x: i32, y: i32, s: i32) -> bool {
        let m = (s >> 3).max(2);
        let (y0, y1, xx) = ((y + m) as usize, (y + s - m) as usize, x as usize);
        (self.cv[y1 * self.w + xx] - self.cv[y0 * self.w + xx]) / (y1 - y0) as f32 > 0.55
    }
    /// Même note, avec un pixel de tolérance autour de la position.
    fn note_t(&self, x: f32, y: f32, s: i32) -> f32 {
        let (x, y) = (x.round() as i32, y.round() as i32);
        let mut b = 0f32;
        for dy in -1..=1 {
            for dx in -1..=1 {
                b = b.max(self.note(x + dx, y + dy, s));
            }
        }
        b
    }
}

pub fn reperer(img: &Image) -> Option<Disposition> {
    if img.w < 120 || img.h < 120 {
        return None;
    }
    let b = Bords::new(img);
    let (w, h) = (img.w as i32, img.h as i32);
    let mut meilleur: Option<(f32, Disposition)> = None;
    let smax = 140.min(h / 6);
    for s in 28..=smax {
        // carrés candidats : maxima locaux
        let mut cand: Vec<(f32, i32, i32)> = Vec::new();
        for y in 1..h - s - 1 {
            for x in 1..w - s - 1 {
                if !b.gauche_continu(x, y, s) {
                    continue;
                }
                let v = b.note(x, y, s);
                if v > 0.55 {
                    cand.push((v, x, y));
                }
            }
        }
        cand.sort_by(|a, c| c.0.partial_cmp(&a.0).unwrap());
        let mut c: Vec<(f32, i32, i32)> = Vec::new();
        for k in cand {
            if c.iter().any(|g| ((g.1 - k.1).abs() as f32) < s as f32 * 0.5 && ((g.2 - k.2).abs() as f32) < s as f32 * 0.5) {
                continue;
            }
            c.push(k);
            if c.len() >= 150 {
                break;
            }
        }
        // deux carrés à la même hauteur, écartés comme les deux colonnes de la fiche
        for a in &c {
            for d in &c {
                let ecart = (d.1 - a.1) as f32;
                if ecart < 6.2 * s as f32 || ecart > 6.7 * s as f32 || (d.2 - a.2).abs() > 2 {
                    continue;
                }
                let (x_g, x_d, y) = (a.1, d.1, (a.2 + d.2) as f32 / 2.0);
                let note = |y_haut: f32, y_bas: f32, q: f32| {
                    let mut t = b.note_t(x_g as f32, y_haut, s) + b.note_t(x_g as f32, y_haut + q, s);
                    for k in 0..5 {
                        t += b.note_t(x_d as f32, y_haut + k as f32 * q, s);
                    }
                    for k in 0..4 {
                        t += b.note_t(x_g as f32, y_bas - k as f32 * q, s);
                    }
                    t + b.note_t(x_d as f32, y_bas, s)
                };
                for q in (s as f32 * 1.06).round() as i32..=(s as f32 * 1.17).round() as i32 {
                    let qf = q as f32;
                    let mut garder = |t: f32, y_haut: f32, y_bas: f32| {
                        if meilleur.is_none_or(|m| t > m.0) {
                            meilleur = Some((t, Disposition { s, q, x_g, x_d, y_haut: y_haut.round() as i32, y_bas: y_bas.round() as i32, rang: None }));
                        }
                    };
                    // la paire est la première rangée, la deuxième, ou la rangée du bas
                    for role in 0..3 {
                        if role == 2 {
                            let mut yh = (y - 9.0 * qf).round();
                            while yh <= y - 5.0 * qf {
                                garder(note(yh, y, qf), yh, y);
                                yh += 1.0;
                            }
                        } else {
                            let yh = y - role as f32 * qf;
                            let mut yb = (yh + 5.0 * qf).round();
                            while yb <= yh + 9.0 * qf {
                                garder(note(yh, yb, qf), yh, yb);
                                yb += 1.0;
                            }
                        }
                    }
                }
            }
        }
    }
    let (_, mut d) = meilleur?;
    // rangée des Dofus, centrée entre les deux colonnes, sous la dernière rangée
    let s = d.s;
    let mut rang: Option<(f32, f32, f32, i32)> = None;
    for dx in (0.25 * s as f32).round() as i32..=(0.42 * s as f32) as i32 {
        let p = (d.x_d - d.x_g - 2 * dx) as f32 / 5.0;
        let mut y = (d.y_bas as f32 + 1.3 * s as f32).round() as i32;
        while y <= (h - s - 2).min((d.y_bas as f32 + 2.8 * s as f32) as i32) {
            let t: f32 = (0..6).map(|k| b.note_t(d.x_g as f32 + dx as f32 + k as f32 * p, y as f32, s)).sum();
            if rang.is_none_or(|r| t > r.0) {
                rang = Some((t, dx as f32, p, y));
            }
            y += 1;
        }
    }
    d.rang = rang.map(|r| (r.1, r.2, r.3));
    Some(d)
}

/// Les cases de la fiche (nom, x, y), dans l'ordre du jeu. « compagnon » et « divers » ne sont pas des emplacements de stuff.
pub fn cases(d: &Disposition) -> Vec<(String, i32, i32)> {
    let (q, xg, xd, yh, yb) = (d.q, d.x_g, d.x_d, d.y_haut, d.y_bas);
    let mut r = vec![
        ("chapeau".to_string(), xg, yh),
        ("cape".into(), xg, yh + q),
        ("arme".into(), xg, yb - 3 * q),
        ("bouclier".into(), xg, yb - 2 * q),
        ("compagnon".into(), xg, yb - q),
        ("familier".into(), xg, yb),
    ];
    for (k, n) in ["amulette", "anneau1", "anneau2", "ceinture", "bottes"].iter().enumerate() {
        r.push((n.to_string(), xd, yh + k as i32 * q));
    }
    r.push(("divers".into(), xd, yb));
    if let Some((dx, p, y)) = d.rang {
        for k in 0..6 {
            r.push((format!("dofus{}", k + 1), (xg as f32 + dx + k as f32 * p).round() as i32, y));
        }
    }
    r
}

/* ── 2. Reconnaissance des icônes ── */

const N: usize = 24;
const COUVERTURES: [f32; 3] = [0.8, 0.9, 1.0];

/// Icône réduite en grilles N×N (couleur prémultipliée et opacité), pour chaque taille d'affichage essayée.
struct IconeReduite {
    grilles: Vec<(Vec<f32>, Vec<f32>)>,
}

static CACHE_ICONES: Mutex<Option<HashMap<String, IconeReduite>>> = Mutex::new(None);

fn reduire_icone(img: &Image) -> IconeReduite {
    let mut grilles = Vec::new();
    for &cv in &COUVERTURES {
        let (mut c, mut a) = (vec![0f32; N * N * 3], vec![0f32; N * N]);
        for j in 0..N {
            for i in 0..N {
                // zone de l'icône couverte par la cellule (l'icône occupe la fraction cv de la case, centrée)
                let u0 = ((i as f32 / N as f32) - 0.5) / cv + 0.5;
                let u1 = (((i + 1) as f32 / N as f32) - 0.5) / cv + 0.5;
                let v0 = ((j as f32 / N as f32) - 0.5) / cv + 0.5;
                let v1 = (((j + 1) as f32 / N as f32) - 0.5) / cv + 0.5;
                let (x0, x1) = ((u0.max(0.0) * img.w as f32) as usize, ((u1.min(1.0) * img.w as f32).ceil() as usize).min(img.w));
                let (y0, y1) = ((v0.max(0.0) * img.h as f32) as usize, ((v1.min(1.0) * img.h as f32).ceil() as usize).min(img.h));
                let mut s = [0f32; 4];
                let mut n = 0f32;
                if x1 > x0 && y1 > y0 && u1 > 0.0 && u0 < 1.0 && v1 > 0.0 && v0 < 1.0 {
                    for y in y0..y1 {
                        for x in x0..x1 {
                            let o = (y * img.w + x) * 4;
                            let al = img.px[o + 3] as f32 / 255.0;
                            s[0] += img.px[o] as f32 * al;
                            s[1] += img.px[o + 1] as f32 * al;
                            s[2] += img.px[o + 2] as f32 * al;
                            s[3] += al;
                            n += 1.0;
                        }
                    }
                }
                // partie de la cellule hors de l'icône : transparente
                let part = if n > 0.0 { ((u1.min(1.0) - u0.max(0.0)).max(0.0) * (v1.min(1.0) - v0.max(0.0)).max(0.0)) / ((u1 - u0) * (v1 - v0)) } else { 0.0 };
                let k = j * N + i;
                if n > 0.0 {
                    for q in 0..3 {
                        c[k * 3 + q] = s[q] / n * part;
                    }
                    a[k] = s[3] / n * part;
                }
            }
        }
        grilles.push((c, a));
    }
    IconeReduite { grilles }
}

/// Contenu d'une zone carrée de la capture en grille N×N.
fn grille_capture(img: &Image, x: f32, y: f32, taille: f32) -> Vec<f32> {
    let mut g = vec![0f32; N * N * 3];
    let pas = taille / N as f32;
    for j in 0..N {
        for i in 0..N {
            let (x0, x1) = ((x + i as f32 * pas) as i32, (x + (i + 1) as f32 * pas) as i32);
            let (y0, y1) = ((y + j as f32 * pas) as i32, (y + (j + 1) as f32 * pas) as i32);
            let mut s = [0f32; 3];
            let mut n = 0f32;
            for yy in y0.max(0)..y1.max(y0 + 1).min(img.h as i32) {
                for xx in x0.max(0)..x1.max(x0 + 1).min(img.w as i32) {
                    let o = (yy as usize * img.w + xx as usize) * 4;
                    s[0] += img.px[o] as f32;
                    s[1] += img.px[o + 1] as f32;
                    s[2] += img.px[o + 2] as f32;
                    n += 1.0;
                }
            }
            let k = (j * N + i) * 3;
            for q in 0..3 {
                g[k + q] = s[q] / n.max(1.0);
            }
        }
    }
    g
}

/// Couleur du fond d'une case : moyenne d'un anneau à 3-4 px du bord, et sa luminosité.
fn fond_case(img: &Image, x: i32, y: i32, s: i32) -> ([f32; 3], f32) {
    let mut t = [0f32; 3];
    let mut n = 0f32;
    for k in 3..s - 3 {
        for (xx, yy) in [(x + k, y + 4), (x + k, y + s - 4), (x + 4, y + k), (x + s - 4, y + k)] {
            if xx < 0 || yy < 0 || xx >= img.w as i32 || yy >= img.h as i32 {
                continue;
            }
            let o = (yy as usize * img.w + xx as usize) * 4;
            for (total, px) in t.iter_mut().zip(&img.px[o..o + 3]) {
                *total += *px as f32;
            }
            n += 1.0;
        }
    }
    let f = [t[0] / n.max(1.0), t[1] / n.max(1.0), t[2] / n.max(1.0)];
    (f, (f[0] + f[1] + f[2]) / 3.0)
}

/// Luminosité moyenne autour d'une case (anneau à 4 px à l'extérieur du bord).
fn lum_autour(img: &Image, x: i32, y: i32, s: i32) -> f32 {
    let (mut t, mut n) = (0f32, 0f32);
    for k in 0..s {
        for (xx, yy) in [(x + k, y - 4), (x + k, y + s + 4), (x - 4, y + k), (x + s + 4, y + k)] {
            if xx < 0 || yy < 0 || xx >= img.w as i32 || yy >= img.h as i32 {
                continue;
            }
            let o = (yy as usize * img.w + xx as usize) * 4;
            t += (img.px[o] as f32 + img.px[o + 1] as f32 + img.px[o + 2] as f32) / 3.0;
            n += 1.0;
        }
    }
    t / n.max(1.0)
}

fn distance(cap: &[f32], ic: &(Vec<f32>, Vec<f32>), fond: &[f32; 3]) -> f32 {
    let mut d = 0f32;
    for k in 0..N * N {
        let a = 1.0 - ic.1[k];
        for q in 0..3 {
            d += (cap[k * 3 + q] - (ic.0[k * 3 + q] + a * fond[q])).abs();
        }
    }
    d / (N * N * 3) as f32
}

/// « equip-reconnaitre:{img, cand} » : cand = {catégorie: [[chemin relatif de l'icône, adresse, [ids]], …]}.
pub fn reconnaitre(agent: &ureq::Agent, assets: &Path, param: &str, envoyer: &dyn Fn(String)) -> String {
    let erreur = |m: &str| json!({ "type": "equip-reco", "ok": false, "message": m }).to_string();
    let v: Value = match serde_json::from_str(param) {
        Ok(v) => v,
        Err(_) => return erreur("Demande illisible"),
    };
    use base64::Engine;
    let octets = match base64::engine::general_purpose::STANDARD.decode(v["img"].as_str().unwrap_or("")) {
        Ok(o) => o,
        Err(_) => return erreur("Image absente"),
    };
    let img = match lire_png(&octets) {
        Ok(i) => i,
        Err(e) => return erreur(&e),
    };
    envoyer(json!({ "type": "equip-reco-etape", "texte": "Recherche de la fiche d'équipement sur l'image…" }).to_string());
    let Some(d) = reperer(&img) else {
        return erreur("Fiche d'équipement introuvable sur l'image. Ouvre l'inventaire (ou l'onglet Équipement du profil d'un joueur) en entier, sans fenêtre par-dessus.");
    };
    let s = d.s;
    let toutes = cases(&d);
    // catégorie de chaque case, et cases vides (fond sombre)
    let categorie = |n: &str| -> Option<&'static str> {
        Some(match n {
            "chapeau" => "chapeau",
            "cape" => "cape",
            "arme" => "arme",
            "bouclier" => "bouclier",
            "familier" => "familier",
            "amulette" => "amulette",
            "anneau1" | "anneau2" => "anneau",
            "ceinture" => "ceinture",
            "bottes" => "bottes",
            n if n.starts_with("dofus") => "dofus",
            _ => return None,
        })
    };
    let mut infos = Vec::new();
    for (nom, x, y) in &toutes {
        let Some(cat) = categorie(nom) else { continue };
        // case vide : son fond est plus sombre que ce qui l'entoure (case pleine : plus clair), quelles que soient les couleurs de l'interface
        let (fond, lum) = fond_case(&img, *x, *y, s);
        infos.push((nom.clone(), *x, *y, cat, fond, lum < lum_autour(&img, *x, *y, s)));
    }
    // icônes nécessaires : catégories des cases pleines ; les absentes sont téléchargées
    let mut besoin: Vec<&str> = infos.iter().filter(|i| !i.5).map(|i| i.3).collect();
    besoin.sort();
    besoin.dedup();
    let mut a_telecharger = Vec::new();
    for cat in &besoin {
        for c in v["cand"][*cat].as_array().into_iter().flatten() {
            let (rel, url) = (c[0].as_str().unwrap_or(""), c[1].as_str().unwrap_or(""));
            if !crate::images::image_locale_existe(assets, rel) {
                a_telecharger.push((rel.to_string(), url.to_string()));
            }
        }
    }
    if !a_telecharger.is_empty() {
        let total = a_telecharger.len().min(2000);
        for (k, (rel, url)) in a_telecharger.iter().take(2000).enumerate() {
            if k % 20 == 0 {
                envoyer(json!({ "type": "equip-reco-etape", "texte": format!("Téléchargement des icônes d'objets : {k} / {total}…") }).to_string());
            }
            crate::images::telecharger_une(agent, assets, rel, url);
        }
    }
    envoyer(json!({ "type": "equip-reco-etape", "texte": "Comparaison des icônes…" }).to_string());
    let mut cache = CACHE_ICONES.lock().unwrap();
    let cache = cache.get_or_insert_with(HashMap::new);
    let mut sortie = Vec::new();
    for (nom, x, y, cat, fond, vide) in &infos {
        let mut caseo = json!({ "slot": nom, "x": x, "y": y, "s": s, "vide": vide, "sur": *vide, "propositions": [] });
        if !*vide {
            // contenu de la case, à plusieurs marges et petits décalages
            let mut caps = Vec::new();
            for m in [3.0f32, 5.0, 7.0] {
                for dy in [-2.0f32, 0.0, 2.0] {
                    for dx in [-2.0f32, 0.0, 2.0] {
                        caps.push(grille_capture(&img, *x as f32 + m + dx, *y as f32 + m + dy, s as f32 - 2.0 * m));
                    }
                }
            }
            let centre = &caps[13]; // marge 5, sans décalage
            let mut notes: Vec<(f32, Value)> = Vec::new();
            for c in v["cand"][*cat].as_array().into_iter().flatten() {
                let rel = c[0].as_str().unwrap_or("");
                if !cache.contains_key(rel) {
                    let Some(icone) = crate::images::lire_image_locale(assets, rel).and_then(|o| lire_png(&o).ok()) else { continue };
                    cache.insert(rel.to_string(), reduire_icone(&icone));
                }
                let ic = &cache[rel];
                // premier tri rapide, affiné ensuite pour les meilleures
                let d0 = distance(centre, &ic.grilles[1], fond);
                notes.push((d0, c.clone()));
            }
            notes.sort_by(|a, b| a.0.partial_cmp(&b.0).unwrap());
            notes.truncate(25);
            for n in notes.iter_mut() {
                let ic = &cache[n.1[0].as_str().unwrap_or("")];
                let mut best = f32::MAX;
                for g in &ic.grilles {
                    for cap in &caps {
                        best = best.min(distance(cap, g, fond));
                    }
                }
                n.0 = best;
            }
            notes.sort_by(|a, b| a.0.partial_cmp(&b.0).unwrap());
            let sur = notes.len() >= 2 && notes[0].0 <= 0.75 * notes[1].0 || notes.len() == 1;
            let props: Vec<Value> = notes.iter().take(5).map(|(d, c)| json!({ "ids": c[2], "d": (d * 10.0).round() / 10.0 })).collect();
            caseo["sur"] = json!(sur);
            caseo["propositions"] = json!(props);
        }
        sortie.push(caseo);
    }
    json!({ "type": "equip-reco", "ok": true, "s": s, "cases": sortie }).to_string()
}

#[cfg(test)]
mod tests {
    use super::*;
    /// Essai sur des captures réelles : COMPAGNON_CAPTURES=<dossier contenant 6.png…9.png>
    #[test]
    #[ignore]
    fn reperage_captures() {
        let Ok(dossier) = std::env::var("COMPAGNON_CAPTURES") else { return };
        for f in ["6.png", "7.png", "8.png", "9.png", "g6.png", "g8.png", "eq6-brun.png", "eq6-vert.png", "eq6-gris.png", "eq9-brun.png", "eq9-vert.png", "eq9-gris.png"] {
            let Ok(octets) = std::fs::read(Path::new(&dossier).join(f)) else { continue };
            let img = lire_png(&octets).unwrap();
            let t = std::time::Instant::now();
            let d = reperer(&img);
            println!("{f} {:?} en {} ms", d, t.elapsed().as_millis());
            if let Some(d) = d {
                let vides: Vec<String> = cases(&d).iter().filter(|(_, x, y)| fond_case(&img, *x, *y, d.s).1 < lum_autour(&img, *x, *y, d.s)).map(|c| c.0.clone()).collect();
                println!("   vides : {}", vides.join(" "));
            }
        }
    }
}
