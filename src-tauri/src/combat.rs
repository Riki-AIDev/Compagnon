// Lecture du tableau « Combat terminé » à partir de sa structure, et non plus du texte de toute l'image :
// 1. les barres d'expérience de la colonne Niveau (rectangles sombres alignés, tous de même taille) donnent les lignes du tableau
//    et l'échelle de l'interface ; une classe à deux barres (deux barres l'une sous l'autre) compte pour une seule ligne ;
// 2. pour chaque ligne, le nombre à gauche de la (première) barre et le nom sont découpés, agrandis, nettoyés,
//    puis lus séparément par l'OCR de Windows : un petit nombre isolé et grossi se lit bien mieux qu'au milieu de l'écran ;
// 3. un cadre doré autour du nombre signale un niveau oméga.
// Seule l'image fournie par le joueur est lue.

use serde_json::{json, Value};

use crate::reconnaissance::Image;

#[derive(Debug, Clone, Copy)]
pub struct Barre {
    pub x: i32,
    pub y: i32,
    pub l: i32,
    pub h: i32,
}

/// Couleurs les plus présentes de l'image (moyenne de chaque case d'un histogramme grossier), les plus fréquentes d'abord.
/// Le fond des lignes du tableau en fait partie, quelle que soit sa teinte (l'interface du jeu peut différer d'un joueur à l'autre).
fn couleurs_dominantes(img: &Image, n: usize) -> Vec<[i32; 3]> {
    let mut cases = vec![(0u32, [0u64; 3]); 4096];
    for p in img.px.chunks_exact(4) {
        let k = ((p[0] as usize >> 4) << 8) | ((p[1] as usize >> 4) << 4) | (p[2] as usize >> 4);
        cases[k].0 += 1;
        for (total, v) in cases[k].1.iter_mut().zip(p) {
            *total += *v as u64;
        }
    }
    cases.sort_by_key(|c| std::cmp::Reverse(c.0));
    let mut r: Vec<[i32; 3]> = Vec::new();
    for (nb, somme) in cases.into_iter().take(40) {
        if nb == 0 || r.len() >= n {
            break;
        }
        let c = [0, 1, 2].map(|i| (somme[i] / nb as u64) as i32);
        if !r.iter().any(|d| (d[0] - c[0]).abs() + (d[1] - c[1]).abs() + (d[2] - c[2]).abs() < 18) {
            r.push(c);
        }
    }
    r
}

/// Barres d'expérience de la colonne Niveau. Le fond des lignes n'est pas une couleur fixe :
/// chacune des couleurs dominantes de l'image est essayée comme fond, et on garde celle qui donne le plus de barres alignées.
pub fn barres(img: &Image) -> Vec<Barre> {
    let mut meilleur: Vec<Barre> = Vec::new();
    for fond in couleurs_dominantes(img, 8) {
        let b = barres_sur_fond(img, fond);
        if b.len() > meilleur.len() {
            meilleur = b;
        }
    }
    meilleur
}

/// Barres sur un fond donné : rectangles hors du fond, entourés de fond, allongés (hauteur 6 à 30 % de la longueur),
/// puis le groupe le plus nombreux de barres de même position et de même taille.
fn barres_sur_fond(img: &Image, couleur: [i32; 3]) -> Vec<Barre> {
    let (w, h) = (img.w, img.h);
    if w < 50 || h < 50 {
        return Vec::new();
    }
    let f: Vec<bool> = img
        .px
        .chunks_exact(4)
        .map(|p| (p[0] as i32 - couleur[0]).abs() + (p[1] as i32 - couleur[1]).abs() + (p[2] as i32 - couleur[2]).abs() < 30)
        .collect();
    let fond = |x: i32, y: i32| x >= 0 && y >= 0 && (x as usize) < w && (y as usize) < h && f[y as usize * w + x as usize];
    // segments hors du fond, bornés par du fond, ligne par ligne
    let mut segments: Vec<Vec<(i32, i32)>> = vec![Vec::new(); h];
    for y in 1..h - 1 {
        let mut x = 1;
        while x < w - 1 {
            if f[y * w + x] {
                x += 1;
                continue;
            }
            let x0 = x;
            while x < w - 1 && !f[y * w + x] {
                x += 1;
            }
            let x1 = x - 1;
            if x1 - x0 + 1 >= 16 && f[y * w + x0 - 1] && f[y * w + x1 + 1] {
                segments[y].push((x0 as i32, x1 as i32));
            }
        }
    }
    let compte = |x0: i32, x1: i32, y: i32| (x0..=x1).filter(|&x| fond(x, y)).count() as f32;
    let mut rects = Vec::new();
    let mut pris = std::collections::HashSet::new();
    for y in 1..h - 1 {
        for &(x0, x1) in &segments[y] {
            if pris.contains(&(y, x0)) {
                continue;
            }
            let mut y1 = y;
            while y1 + 1 < h - 1 {
                let Some(&(a, _)) = segments[y1 + 1].iter().find(|q| (q.0 - x0).abs() <= 3 && (q.1 - x1).abs() <= 3) else { break };
                y1 += 1;
                pris.insert((y1, a));
            }
            let (l, hh) = (x1 - x0 + 1, (y1 - y + 1) as i32);
            let r = hh as f32 / l as f32;
            if hh < 3 || !(0.06..=0.3).contains(&r) {
                continue;
            }
            let (yi, y1i) = (y as i32, y1 as i32);
            let dessus = compte(x0, x1, yi - 1).max(compte(x0, x1, yi - 2));
            let dessous = compte(x0, x1, y1i + 1).max(compte(x0, x1, y1i + 2));
            if dessus < 0.6 * l as f32 || dessous < 0.6 * l as f32 {
                continue;
            }
            rects.push(Barre { x: x0, y: yi, l, h: hh });
        }
    }
    let mut meilleur: Vec<Barre> = Vec::new();
    for a in &rects {
        let g: Vec<Barre> = rects.iter().filter(|b| (b.x - a.x).abs() <= 2 && (b.l - a.l).abs() <= 3 && (b.h - a.h).abs() <= 2).copied().collect();
        if g.len() > meilleur.len() {
            meilleur = g;
        }
    }
    let Some(modele) = meilleur.first().copied() else { return meilleur };
    // 2e passage dans la colonne trouvée : barres collées à un autre élément (cadre doré d'un niveau oméga…)
    let (x0, x1) = (modele.x + 2, modele.x + modele.l - 3);
    let plein = |y: i32| (x1 - x0 + 1) as f32 - compte(x0, x1, y) >= 0.85 * (x1 - x0 + 1) as f32;
    // à droite d'une barre, le fond de la ligne (ce n'est pas le cas d'un interstice entre deux lignes, qui traverse tout le tableau)
    let droite = |y: i32| (modele.x + modele.l + 2..modele.x + modele.l + 6).filter(|&xx| fond(xx, y)).count() >= 3;
    let mut y = 2;
    while y + modele.h + 2 < h as i32 {
        if (y..y + modele.h - 1).all(|yy| plein(yy) && droite(yy)) && !plein(y - 1) && !plein(y + modele.h)
            && !meilleur.iter().any(|b| (b.y - y).abs() < modele.h)
        {
            let n = (x1 - x0 + 1) as f32;
            if compte(x0, x1, y - 2).max(compte(x0, x1, y - 1)) >= 0.6 * n && compte(x0, x1, y + modele.h).max(compte(x0, x1, y + modele.h + 1)) >= 0.6 * n {
                meilleur.push(Barre { x: modele.x, y, l: modele.l, h: modele.h });
                y += modele.h;
            }
        }
        y += 1;
    }
    meilleur.sort_by_key(|b| b.y);
    meilleur
}

/// Lignes du tableau : une ou deux barres (classe à deux barres d'expérience).
pub fn lignes(b: &[Barre]) -> Vec<Vec<Barre>> {
    let mut r: Vec<Vec<Barre>> = Vec::new();
    for &x in b {
        match r.last_mut() {
            Some(l) if l.len() == 1 && x.y - l[0].y < (3.5 * x.h as f32) as i32 => l.push(x),
            _ => r.push(vec![x]),
        }
    }
    r
}

/// Découpe une zone en niveaux de gris, texte sombre sur fond blanc, agrandie (interpolation bilinéaire).
struct Gris {
    l: u32,
    h: u32,
    px: Vec<u8>,
}

fn decoupe(img: &Image, x: f32, y: f32, l: f32, h: f32, echelle: f32, inverser: bool) -> Gris {
    let (lw, lh) = (((l * echelle) as u32).max(1), ((h * echelle) as u32).max(1));
    let mut px = vec![255u8; (lw * lh) as usize];
    let lum = |xx: usize, yy: usize| {
        let o = (yy * img.w + xx) * 4;
        0.299 * img.px[o] as f32 + 0.587 * img.px[o + 1] as f32 + 0.114 * img.px[o + 2] as f32
    };
    for j in 0..lh {
        for i in 0..lw {
            let sx = (x + (i as f32 + 0.5) / echelle - 0.5).clamp(0.0, img.w as f32 - 1.001);
            let sy = (y + (j as f32 + 0.5) / echelle - 0.5).clamp(0.0, img.h as f32 - 1.001);
            let (x0, y0) = (sx.floor() as usize, sy.floor() as usize);
            let (fx, fy) = (sx - x0 as f32, sy - y0 as f32);
            let v = lum(x0, y0) * (1.0 - fx) * (1.0 - fy) + lum(x0 + 1, y0) * fx * (1.0 - fy) + lum(x0, y0 + 1) * (1.0 - fx) * fy + lum(x0 + 1, y0 + 1) * fx * fy;
            // texte clair sur fond sombre : on inverse ; contraste étiré dans les deux cas
            let v = if inverser { 255.0 - ((v - 55.0) * 255.0 / 140.0) } else { (v - 40.0) * 255.0 / 140.0 };
            px[(j * lw + i) as usize] = v.clamp(0.0, 255.0) as u8;
        }
    }
    Gris { l: lw, h: lh, px }
}

/// Assemble des découpes sur une ligne (centrées verticalement, séparées par un espace), avec une marge blanche ; encodée en PNG.
fn assembler(morceaux: &[&Gris], espace: u32) -> Vec<u8> {
    let marge = 16;
    let h = morceaux.iter().map(|m| m.h).max().unwrap_or(1) + 2 * marge;
    let l = morceaux.iter().map(|m| m.l).sum::<u32>() + espace * (morceaux.len() as u32).saturating_sub(1) + 2 * marge;
    let mut px = vec![255u8; (l * h) as usize];
    let mut x = marge;
    for m in morceaux {
        let y = (h - m.h) / 2;
        for j in 0..m.h {
            let d = ((y + j) * l + x) as usize;
            px[d..d + m.l as usize].copy_from_slice(&m.px[(j * m.l) as usize..((j + 1) * m.l) as usize]);
        }
        x += m.l + espace;
    }
    let mut png = Vec::new();
    {
        let mut enc = png::Encoder::new(&mut png, l, h);
        enc.set_color(png::ColorType::Grayscale);
        enc.set_depth(png::BitDepth::Eight);
        if let Ok(mut w) = enc.write_header() {
            let _ = w.write_image_data(&px);
        }
    }
    png
}

/// Part de pixels dorés (cadre d'un niveau oméga) dans une zone.
fn part_doree(img: &Image, x0: i32, y0: i32, x1: i32, y1: i32) -> f32 {
    let (mut n, mut d) = (0f32, 0f32);
    for y in y0.max(0)..y1.min(img.h as i32) {
        for x in x0.max(0)..x1.min(img.w as i32) {
            let o = (y as usize * img.w + x as usize) * 4;
            let (r, g, b) = (img.px[o] as i32, img.px[o + 1] as i32, img.px[o + 2] as i32);
            n += 1.0;
            if r > 170 && g > 120 && b < 120 && r - b > 90 && g - b > 40 && r >= g {
                d += 1.0;
            }
        }
    }
    if n > 0.0 { d / n } else { 0.0 }
}

/* Chiffres de la colonne Niveau (police du jeu, relevée sur une capture nette : 9 pixels de haut à l'échelle 1, 0 = fond, 9 = texte).
   Servent quand l'OCR ne lit pas le nombre (fenêtre de jeu petite, texte de 5 à 7 pixels) : chaque niveau de 1 à 200 est « dessiné »
   avec ces chiffres, aligné à droite contre la barre, et comparé à l'image ; le plus ressemblant l'emporte. */
const CHIFFRES: [&str; 10] = [
    "0799950/6964893/9800197/9500099/9500089/9600099/9800297/6975993/0699940",
    "1698000/6998000/4398003/0098003/0098000/0098000/0098000/6799750/6999950",
    "3999600/9968940/8203950/0006930/0049700/0398101/2991001/9977770/9999990",
    "9999940/5669600/0187000/0897300/0979930/0001960/6001970/9858930/5999400",
    "00018900/00079900/00699900/04968900/39808900/99668965/49999995/00008900/00008900",
    "6999950/8855550/9610000/9899600/6647950/0000980/6001980/9868940/5999400",
    "0069200/0396000/0893200/3999970/7941694/9800196/8900395/4986991/0499820",
    "6999992/6666891/0002960/0006920/0019700/0059300/0099000/0495000/0891000",
    "1799830/6943990/7900691/3976960/3999950/9910692/9800593/6976990/0589720",
    "1799930/7955991/9600593/9700693/7977991/1797970/0006920/0029700/0069300",
];

fn chiffre(d: usize) -> (usize, Vec<f32>) {
    let lignes: Vec<&str> = CHIFFRES[d].split('/').collect();
    let l = lignes[0].len();
    (l, lignes.iter().flat_map(|r| r.bytes().map(|b| (b - b'0') as f32 / 9.0)).collect())
}

/// Niveau lu par comparaison avec les chiffres dessinés : (niveau, écart moyen, écart avec le 2e meilleur).
fn niveau_par_formes(img: &Image, barre: Barre) -> Option<(u32, f32, f32)> {
    let u = barre.l as f32 / 57.0;
    let (xb, yt) = (barre.x as f32, barre.y as f32);
    let (x0, x1) = ((xb - 28.0 * u).floor() as i32, (xb - 2.0 * u).ceil() as i32);
    let (y0, y1) = ((yt - 2.0 * u).floor() as i32, (yt + 11.0 * u).ceil() as i32);
    if x0 < 0 || y0 < 0 || x1 >= img.w as i32 || y1 >= img.h as i32 {
        return None;
    }
    let lum = |x: i32, y: i32| {
        let o = (y as usize * img.w + x as usize) * 4;
        0.299 * img.px[o] as f32 + 0.587 * img.px[o + 1] as f32 + 0.114 * img.px[o + 2] as f32
    };
    let mut vals: Vec<f32> = Vec::new();
    for y in y0..y1 {
        for x in x0..x1 {
            vals.push(lum(x, y));
        }
    }
    let mut tri = vals.clone();
    tri.sort_by(|a, b| a.partial_cmp(b).unwrap());
    let (fond, texte) = (tri[tri.len() / 3], tri[tri.len() * 97 / 100]);
    if texte - fond < 40.0 {
        return None;
    }
    let obs: Vec<f32> = vals.iter().map(|v| ((v - fond) / (texte - fond)).clamp(0.0, 1.0)).collect();
    let (lw, lh) = ((x1 - x0) as usize, (y1 - y0) as usize);
    let glyphes: Vec<(usize, Vec<f32>)> = (0..10).map(chiffre).collect();
    let sous = if u >= 0.9 { 2 } else { 3 };
    let mut pred = vec![0f32; lw * lh];
    let mut resultats: Vec<(f32, u32)> = Vec::new();
    for n in 1..=200u32 {
        let ch: Vec<usize> = n.to_string().bytes().map(|b| (b - b'0') as usize).collect();
        let mut meilleur = f32::MAX;
        for dyi in -3..=3 {
            for dxi in -6..=6 {
                let (dx, dy) = (dxi as f32 * 0.33 * u, dyi as f32 * 0.4 * u);
                // position (gauche) de chaque chiffre, en partant de la droite
                let mut droite = xb - 4.0 * u + dx;
                let mut places = Vec::new();
                for &c in ch.iter().rev() {
                    let l = glyphes[c].0 as f32 * u;
                    droite -= l;
                    places.push((c, droite));
                }
                pred.iter_mut().for_each(|p| *p = 0.0);
                for j in 0..lh {
                    for i in 0..lw {
                        let mut t = 0f32;
                        for sj in 0..sous {
                            for si in 0..sous {
                                let px = x0 as f32 + i as f32 + (si as f32 + 0.5) / sous as f32;
                                let py = y0 as f32 + j as f32 + (sj as f32 + 0.5) / sous as f32;
                                // valeur du chiffre en ce point (interpolation bilinéaire entre les centres des pixels du modèle)
                                let gy = (py - yt - dy) / u - 0.5;
                                if gy <= -1.0 || gy >= 9.0 {
                                    continue;
                                }
                                for &(c, gx0) in &places {
                                    let gx = (px - gx0) / u - 0.5;
                                    let (l, g) = (glyphes[c].0 as i32, &glyphes[c].1);
                                    if gx <= -1.0 || gx >= l as f32 {
                                        continue;
                                    }
                                    let (ix, iy) = (gx.floor() as i32, gy.floor() as i32);
                                    let (fx, fy) = (gx - ix as f32, gy - iy as f32);
                                    let v = |x: i32, y: i32| if x >= 0 && y >= 0 && x < l && y < 9 { g[(y * l + x) as usize] } else { 0.0 };
                                    t += v(ix, iy) * (1.0 - fx) * (1.0 - fy) + v(ix + 1, iy) * fx * (1.0 - fy) + v(ix, iy + 1) * (1.0 - fx) * fy + v(ix + 1, iy + 1) * fx * fy;
                                }
                            }
                        }
                        pred[j * lw + i] = t / (sous * sous) as f32;
                    }
                }
                let e: f32 = pred.iter().zip(&obs).map(|(p, o)| (p - o).abs()).sum::<f32>() / obs.len() as f32;
                meilleur = meilleur.min(e);
            }
        }
        resultats.push((meilleur, n));
    }
    resultats.sort_by(|a, b| a.0.partial_cmp(&b.0).unwrap());
    Some((resultats[0].1, resultats[0].0, resultats[1].0 - resultats[0].0))
}

fn texte_ocr(png: &[u8]) -> String {
    if let Ok(d) = std::env::var("COMPAGNON_DECOUPES") {
        static N: std::sync::atomic::AtomicUsize = std::sync::atomic::AtomicUsize::new(0);
        let _ = std::fs::write(format!("{d}/{:03}.png", N.fetch_add(1, std::sync::atomic::Ordering::SeqCst)), png);
    }
    crate::capture::lire_mots(png, 1.0).map(|m| m.into_iter().map(|w| w.t).collect::<Vec<_>>().join(" ")).unwrap_or_default()
}

/// Nombre lu dans une découpe (les confusions courantes de l'OCR sur les chiffres sont corrigées).
fn nombre(t: &str) -> Option<u32> {
    // un mot qui est surtout fait de lettres n'est pas un nombre (« Mojito » donnerait 0…)
    let chiffres = t.chars().filter(|c| c.is_ascii_digit()).count();
    if chiffres == 0 || chiffres * 2 < t.chars().filter(|c| c.is_alphanumeric()).count() {
        return None;
    }
    let c: String = t
        .chars()
        .map(|c| match c {
            'O' | 'o' | 'D' | 'Q' => '0',
            'l' | 'I' | 'i' | '|' | '!' => '1',
            'Z' | 'z' => '2',
            'S' | 's' => '5',
            'B' => '8',
            'g' => '9',
            _ => c,
        })
        .skip_while(|c| !c.is_ascii_digit())
        .collect::<String>()
        .chars()
        .take_while(|c| c.is_ascii_digit())
        .collect();
    let n: u32 = c.get(..c.len().min(3))?.parse().ok()?;
    (1..=200).contains(&n).then_some(n)
}

/// Lit le tableau : [{nom, niveau, omega, y}] dans l'ordre de l'image. Vide si aucun tableau n'est repéré.
pub fn lire_tableau(img: &Image) -> Vec<Value> {
    let b = barres(img);
    if b.is_empty() {
        return Vec::new();
    }
    let mut sortie = Vec::new();
    for l in lignes(&b) {
        let haut = l[0];
        let u = haut.l as f32 / 57.0; // unité : 1 à la taille d'interface des captures de référence
        let x = haut.x as f32;
        let yc = haut.y as f32 + haut.h as f32 / 2.0;
        let ech = (3.2 / u).clamp(1.5, 8.0);
        // niveau : zone à gauche de la barre du haut ; cadre doré = oméga (le texte y est sombre sur fond clair)
        let dore = part_doree(img, (x - 40.0 * u) as i32, (yc - 9.0 * u) as i32, x as i32, (yc + 9.0 * u) as i32) > 0.25;
        let (nx, nl) = if dore { (x - 36.0 * u, 32.0 * u) } else { (x - 34.0 * u, 32.0 * u) };
        let ym = if l.len() > 1 { (yc + l[1].y as f32 + l[1].h as f32 / 2.0) / 2.0 } else { yc };
        // nom et niveau assemblés sur une seule ligne : l'OCR lit bien mieux une ligne de texte qu'un nombre isolé
        let nom_d = decoupe(img, x - 240.0 * u, ym - 10.0 * u, 195.0 * u, 20.0 * u, ech, true);
        let niv_d = decoupe(img, nx, yc - 7.5 * u, nl, 15.0 * u, ech, !dore);
        let lu = texte_ocr(&assembler(&[&nom_d, &niv_d], (12.0 * ech * u) as u32));
        // le dernier mot est le niveau, le reste le nom
        let mut mots: Vec<&str> = lu.split_whitespace().collect();
        let mut niveau = mots.last().and_then(|m| nombre(m));
        if niveau.is_some() {
            mots.pop();
        }
        let nom = mots.concat();
        // sinon, le nombre seul à d'autres tailles
        if niveau.is_none() {
            for k in [1.0f32, 1.5, 0.7, 2.0] {
                let d = decoupe(img, nx, yc - 7.5 * u, nl, 15.0 * u, ech * k, !dore);
                niveau = nombre(&texte_ocr(&assembler(&[&d], 0)));
                if niveau.is_some() {
                    break;
                }
            }
        }
        // l'OCR n'a pas lu de nombre : comparaison avec les chiffres du jeu ; un résultat serré est signalé « à vérifier »
        let mut douteux = false;
        if niveau.is_none() && !dore {
            if let Some((n, _, marge)) = niveau_par_formes(img, haut) {
                niveau = Some(n);
                douteux = marge < 0.006;
            }
        }
        sortie.push(json!({ "nom": nom, "niveau": niveau, "omega": dore, "douteux": douteux, "y": haut.y }));
    }
    sortie
}

#[cfg(test)]
mod tests {
    use super::*;
    /// Essai sur des captures réelles : COMPAGNON_COMBAT=<dossier contenant les PNG>
    #[test]
    #[ignore]
    fn tableau_captures() {
        let Ok(dossier) = std::env::var("COMPAGNON_COMBAT") else { return };
        let mut noms: Vec<_> = std::fs::read_dir(&dossier).unwrap().filter_map(|e| e.ok()).map(|e| e.path()).filter(|p| p.extension().is_some_and(|x| x == "png")).collect();
        noms.sort();
        for p in noms {
            let img = crate::reconnaissance::lire_png(&std::fs::read(&p).unwrap()).unwrap();
            let t = std::time::Instant::now();
            let r = lire_tableau(&img);
            println!("{} ({} ms)", p.file_name().unwrap().to_string_lossy(), t.elapsed().as_millis());
            for l in r {
                println!("   {l}");
            }
        }
    }
}
