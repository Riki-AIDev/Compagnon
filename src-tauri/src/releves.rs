//! Relevés de prix de l'hôtel de vente : reconnaît l'objet ouvert et son prix moyen parmi les mots lus à l'écran (hdv.rs), et range chaque
//! lecture dans prix-hdv.json. Rien n'est noté dans le doute : un prix faux abîmerait la base de celui qui s'en sert.

use std::collections::HashMap;

use serde_json::{json, Map, Value};

use crate::base::simple;
use crate::capture::Mot;

const VERSION: u32 = 1;
/// Au-delà, les plus anciens relevés s'effacent.
const MAXI: usize = 20_000;
/// Relire le même objet dans ce délai corrige le relevé au lieu d'en ajouter un.
const CORRECTION: i64 = 600;

// ── Noms des objets ──────────────────────────────────────

#[derive(Debug, Clone, PartialEq)]
pub struct Objet {
    pub id: u32,
    pub nom: String,
    pub niveau: u32,
}

/// Objets rangés par nom comparable ; plusieurs objets du jeu portent parfois le même nom.
pub struct Noms(HashMap<String, Vec<Objet>>);

/// Lettres et chiffres seulement : l'OCR se trompe surtout sur les espaces, les accents et les apostrophes.
fn cle(t: &str) -> String {
    simple(t).chars().filter(|c| c.is_alphanumeric()).collect()
}

fn ecart(a: &[char], b: &[char]) -> usize {
    let mut avant: Vec<usize> = (0..=b.len()).collect();
    for (i, x) in a.iter().enumerate() {
        let mut ici = vec![i + 1];
        for (j, y) in b.iter().enumerate() {
            ici.push((avant[j] + usize::from(x != y)).min(avant[j + 1] + 1).min(ici[j] + 1));
        }
        avant = ici;
    }
    avant[b.len()]
}

impl Noms {
    /// Table « objets » : une fiche par ligne (« id<tabulation>JSON »).
    pub fn lire(table: &str) -> Self {
        let mut m: HashMap<String, Vec<Objet>> = HashMap::new();
        for v in table.lines().filter_map(|l| serde_json::from_str::<Value>(l.split_once('\t')?.1).ok()) {
            let nom = v["name"]["fr"].as_str().unwrap_or("").trim();
            let (Some(id), c) = (v["id"].as_u64(), cle(nom)) else { continue };
            if !c.is_empty() {
                m.entry(c).or_default().push(Objet { id: id as u32, nom: nom.into(), niveau: v["level"].as_u64().unwrap_or(0) as u32 });
            }
        }
        Noms(m)
    }

    /// Objets de ce nom. Une ou deux lettres mal lues sont admises dans un nom long, si un seul nom est aussi proche ; jamais un chiffre.
    fn trouver(&self, texte: &str) -> Option<&Vec<Objet>> {
        let c = cle(texte);
        if let Some(o) = self.0.get(&c) {
            return Some(o);
        }
        let l: Vec<char> = c.chars().collect();
        let admis = match l.len() {
            0..=7 => return None,
            8..=15 => 1,
            _ => 2,
        };
        let numero = |t: &str| t.chars().filter(char::is_ascii_digit).collect::<String>();
        let (mut mieux, mut seul) = ((admis + 1, None), true);
        for (nom, o) in &self.0 {
            let n: Vec<char> = nom.chars().collect();
            if n.len().abs_diff(l.len()) > admis || numero(nom) != numero(&c) {
                continue;
            }
            let e = ecart(&l, &n);
            if e < mieux.0 {
                (mieux, seul) = ((e, Some(o)), true);
            } else if e == mieux.0 {
                seul = false;
            }
        }
        mieux.1.filter(|_| seul)
    }
}

// ── Mots de l'écran ──────────────────────────────────────

/// Mots qui se suivent sur une ligne, sans grand vide entre eux.
#[derive(Debug, Clone)]
struct Morceau {
    t: String,
    x: f64,
    y: f64,
    l: f64,
    h: f64,
}

fn morceaux(mots: &[Mot]) -> Vec<Morceau> {
    let mut tri: Vec<&Mot> = mots.iter().collect();
    tri.sort_by(|a, b| a.x.total_cmp(&b.x));
    let mut r: Vec<Morceau> = Vec::new();
    for m in tri {
        let suite = r.iter_mut().filter(|s| ((s.y + s.h / 2.0) - (m.y + m.h / 2.0)).abs() < 0.5 * s.h.max(m.h) && m.x - (s.x + s.l) < 1.2 * s.h.max(m.h)).max_by(|a, b| (a.x + a.l).total_cmp(&(b.x + b.l)));
        match suite {
            Some(s) => {
                let bas = (s.y + s.h).max(m.y + m.h);
                s.t = format!("{} {}", s.t, m.t);
                s.y = s.y.min(m.y);
                (s.l, s.h) = ((m.x + m.w).max(s.x + s.l) - s.x, bas - s.y);
            }
            None => r.push(Morceau { t: m.t.clone(), x: m.x, y: m.y, l: m.w, h: m.h }),
        }
    }
    r.sort_by(|a, b| a.y.total_cmp(&b.y));
    r
}

/// « Blé Niv. 1 » → le nom seul, et le niveau s'il est écrit.
fn sans_niveau(t: &str) -> (String, Option<u32>) {
    let mots: Vec<&str> = t.split_whitespace().collect();
    match mots.iter().position(|m| matches!(simple(m).trim_matches(|c: char| !c.is_alphanumeric()), "niv" | "niveau" | "lvl")) {
        Some(i) => (mots[..i].join(" "), mots.get(i + 1).and_then(|n| n.trim_matches(|c: char| !c.is_ascii_digit()).parse().ok())),
        None => (t.to_string(), None),
    }
}

/// Place de la liste « Lot / Prix » : bords de ses colonnes, haut des titres et hauteur du texte.
#[derive(Debug, Clone, Copy)]
pub struct Place {
    pub gauche: f64,
    pub droite: f64,
    pub haut: f64,
    pub h: f64,
}

impl Place {
    fn au_dessus(&self, m: &Morceau) -> bool {
        m.y + m.h <= self.haut + 0.3 * self.h && m.x < self.droite + 3.0 * self.h && m.x + m.l > self.gauche - 3.0 * self.h
    }
}

/// Le nom d'objet le plus proche au-dessus de `p`. Seul un morceau entier compte : un nom cité dans une phrase n'est pas l'objet ouvert.
fn nom_au_dessus(l: &[Morceau], p: &Place, noms: &Noms) -> Option<Vec<Objet>> {
    let dessus: Vec<&Morceau> = l.iter().filter(|m| p.au_dessus(m)).collect();
    for (i, m) in dessus.iter().enumerate().rev() {
        let (nom, mut niveau) = sans_niveau(&m.t);
        // nom coupé en deux lignes : le début est juste au-dessus, aligné à gauche ou au centre
        let avant = dessus[..i].iter().rev().find(|a| {
            let vide = m.y - (a.y + a.h);
            vide > -0.3 * m.h && vide < 0.9 * m.h && ((a.x - m.x).abs() < m.h || (a.x + a.l / 2.0 - m.x - m.l / 2.0).abs() < m.h)
        });
        let Some(o) = avant.and_then(|a| noms.trouver(&format!("{} {nom}", a.t))).or_else(|| noms.trouver(&nom)) else { continue };
        if o.len() > 1 && niveau.is_none() {
            niveau = l.iter().filter(|x| (x.y - m.y).abs() < 4.0 * m.h && p.au_dessus(x)).find_map(|x| sans_niveau(&x.t).1);
        }
        let precis: Vec<Objet> = o.iter().filter(|x| Some(x.niveau) == niveau).cloned().collect();
        return Some(if precis.is_empty() { o.clone() } else { precis });
    }
    None
}

/// Objet ouvert, d'après plusieurs lectures du même écran : elles ne doivent pas se contredire.
pub fn objet_ouvert(lectures: &[Vec<Mot>], p: &Place, noms: &Noms) -> Option<Vec<Objet>> {
    let mut vus: Vec<Vec<Objet>> = lectures.iter().filter_map(|m| nom_au_dessus(&morceaux(m), p, noms)).collect();
    // une lecture peut avoir trouvé le niveau, qui départage deux objets de même nom
    vus.sort_by_key(Vec::len);
    let premier = vus.first()?.clone();
    vus.iter().all(|v| v[0].nom == premier[0].nom).then_some(premier)
}

/// Nombre écrit au début d'un texte (« : 1 234 kamas », « 12.345 »), milliers groupés par trois. Un nombre abrégé (« 1,2 M ») est refusé.
fn nombre(t: &str) -> Option<u64> {
    let mut n = String::new();
    for m in t.split_whitespace().map(|m| m.trim_matches(|c: char| !c.is_alphanumeric())).filter(|m| !m.is_empty()) {
        for g in m.split(['.', ',', '\u{a0}', '\u{202f}']) {
            if matches!(g.to_ascii_lowercase().as_str(), "k" | "m") || g.ends_with(['k', 'K', 'm', 'M']) && g.starts_with(|c: char| c.is_ascii_digit()) {
                return None;
            }
            if g.is_empty() || !g.chars().all(|c| c.is_ascii_digit()) {
                return n.parse().ok().filter(|p| *p > 0 && n.len() <= 12);
            }
            if !n.is_empty() && g.len() != 3 {
                return None;
            }
            n += g;
        }
    }
    n.parse().ok().filter(|p| *p > 0 && n.len() <= 12)
}

/// Prix moyens écrits à l'écran : (valeur, morceau du titre).
fn prix_moyens(l: &[Morceau]) -> Vec<(u64, &Morceau)> {
    l.iter()
        .filter_map(|m| {
            let mots: Vec<&str> = m.t.split_whitespace().collect();
            let i = mots.windows(2).position(|w| cle(w[0]) == "prix" && cle(w[1]) == "moyen")?;
            let reste = mots[i + 2..].join(" ");
            let v = nombre(&reste).or_else(|| {
                if reste.chars().any(char::is_alphanumeric) {
                    return None; // « Prix moyen du lot » : ce n'est pas celui d'un objet
                }
                let milieu = |x: &Morceau| x.y + x.h / 2.0;
                // le nombre est plus loin sur la ligne, ou juste dessous
                l.iter()
                    .filter(|x| (milieu(x) - milieu(m)).abs() < 0.6 * m.h && x.x > m.x && x.x - (m.x + m.l) < 15.0 * m.h)
                    .min_by(|a, b| a.x.total_cmp(&b.x))
                    .or_else(|| l.iter().find(|x| x.y > m.y + 0.5 * m.h && x.y - (m.y + m.h) < 1.2 * m.h && x.x < m.x + m.l && x.x + x.l > m.x))
                    .and_then(|x| nombre(&x.t))
            })?;
            Some((v, m))
        })
        .collect()
}

/// Prix moyen de l'objet, s'il est affiché : au-dessus de la liste, ou dans une bulle ailleurs à l'écran si elle ne parle pas d'un autre objet.
fn prix_moyen_lu(mots: &[Mot], p: &Place, noms: &Noms, nom: &str) -> Option<u64> {
    let l = morceaux(mots);
    let tous = prix_moyens(&l);
    if let Some((v, _)) = tous.iter().rev().find(|(_, m)| p.au_dessus(m)) {
        return Some(*v);
    }
    let (v, m) = tous.first()?;
    let bulle = Place { gauche: m.x, droite: m.x + m.l, haut: m.y, h: m.h };
    let proches: Vec<Morceau> = l.iter().filter(|x| m.y - x.y < 25.0 * m.h).cloned().collect();
    let autre = nom_au_dessus(&proches, &bulle, noms).is_some_and(|o| o[0].nom != nom);
    (tous.iter().all(|t| t.0 == *v) && !autre).then_some(*v)
}

/// Le même prix doit être lu deux fois.
pub fn prix_moyen(lectures: &[Vec<Mot>], p: &Place, noms: &Noms, nom: &str) -> Option<u64> {
    let lus: Vec<u64> = lectures.iter().filter_map(|m| prix_moyen_lu(m, p, noms, nom)).collect();
    (lus.len() >= 2 && lus.iter().all(|v| *v == lus[0])).then(|| lus[0])
}

// ── Fichier ──────────────────────────────────────────────

/// Un relevé ; `lots` = (taille du lot, prix), seulement ceux dont la lecture est sûre. Rien s'il n'y a aucun prix.
pub fn releve(objets: &[Objet], serveur: &str, moyen: Option<u64>, lots: &[(u32, u64)], date: &str) -> Option<Value> {
    let o = objets.first()?;
    if moyen.is_none() && lots.is_empty() {
        return None;
    }
    let unites: Vec<f64> = lots.iter().map(|(n, p)| *p as f64 / f64::from((*n).max(1))).collect();
    let unitaire = (!unites.is_empty()).then(|| (unites.iter().sum::<f64>() / unites.len() as f64 * 100.0).round() / 100.0);
    let lots: Map<String, Value> = lots.iter().map(|(n, p)| (n.to_string(), json!(p))).collect();
    let mut v = json!({ "id": o.id, "nom": o.nom, "serveur": serveur, "prixMoyen": moyen, "prixUnitaireMoyen": unitaire, "lots": lots, "date": date });
    if objets.len() > 1 {
        v["idsPossibles"] = objets.iter().map(|o| o.id).collect();
    }
    Some(v)
}

fn secondes(v: &Value) -> i64 {
    v["date"].as_str().and_then(|d| chrono::DateTime::parse_from_rfc3339(d).ok()).map_or(0, |d| d.timestamp())
}

/// Relevés d'un fichier existant ; une erreur s'il est illisible, pour ne jamais l'écraser.
pub fn lire_fichier(texte: Option<&str>) -> Result<Vec<Value>, String> {
    let Some(t) = texte.filter(|t| !t.trim().is_empty()) else { return Ok(Vec::new()) };
    let v: Value = serde_json::from_str(t).map_err(|e| e.to_string())?;
    v["releves"].as_array().cloned().ok_or_else(|| "pas de relevés dans ce fichier".into())
}

pub fn ecrire_fichier(l: &[Value]) -> String {
    let lignes: Vec<String> = l.iter().map(Value::to_string).collect();
    format!("{{\"version\":{VERSION},\"releves\":[\n{}\n]}}\n", lignes.join(",\n"))
}

pub fn ajouter(l: &mut Vec<Value>, v: Value) {
    let t = secondes(&v);
    l.retain(|x| x["id"] != v["id"] || x["serveur"] != v["serveur"] || (t - secondes(x)).abs() > CORRECTION);
    l.push(v);
    if l.len() > MAXI {
        l.drain(..l.len() - MAXI);
    }
}

/// Nom de serveur acceptable, espaces simples ; rien sinon.
pub fn serveur_valide(t: &str) -> Option<String> {
    let s = t.split_whitespace().collect::<Vec<_>>().join(" ");
    ((2..=25).contains(&s.chars().count()) && s.chars().all(|c| c.is_alphanumeric() || matches!(c, ' ' | '-' | '\''))).then_some(s)
}

#[cfg(test)]
mod tests {
    use super::*;

    const P: Place = Place { gauche: 1000.0, droite: 1200.0, haut: 400.0, h: 10.0 };

    fn ligne(t: &str, x: f64, y: f64) -> Vec<Mot> {
        let mut x = x;
        t.split(' ')
            .map(|m| {
                let w = m.chars().count() as f64 * 6.0;
                x += w + 4.0;
                Mot { t: m.into(), x: x - w - 4.0, y, w, h: 10.0 }
            })
            .collect()
    }

    fn ecran(l: &[(&str, f64, f64)]) -> Vec<Mot> {
        l.iter().flat_map(|(t, x, y)| ligne(t, *x, *y)).collect()
    }

    fn noms() -> Noms {
        let f = |id: u32, nom: &str, n: u32| format!("{id}\t{}", json!({ "id": id, "name": { "fr": nom }, "level": n }));
        Noms::lire(&[f(289, "Blé", 1), f(303, "Bois de Frêne", 1), f(1010, "Carapace Verte", 1), f(2609, "Carapace Verte", 50), f(7, "Coiffe du Bouftou", 20), f(8, "Coiffe du Bouftou Royal", 60), f(11, "Potion de soin 10", 1), f(12, "Potion de soin 20", 1)].join("\n"))
    }

    fn ids(l: &[(&str, f64, f64)]) -> Option<Vec<u32>> {
        objet_ouvert(&[ecran(l)], &P, &noms()).map(|o| o.iter().map(|x| x.id).collect())
    }

    #[test]
    fn objet() {
        // la liste des objets, à gauche, et une phrase qui cite un objet ne comptent pas
        assert_eq!(ids(&[("Bois de Frêne", 400.0, 390.0), ("Blé", 1020.0, 200.0), ("Moudre le Blé donne", 1000.0, 300.0)]), Some(vec![289]));
        assert_eq!(ids(&[("Bois de Frène Niv. 1", 1020.0, 200.0)]), Some(vec![303]));
        assert_eq!(ids(&[("Bois de Frene", 400.0, 200.0)]), None);
        // nom coupé en deux lignes
        assert_eq!(ids(&[("Coiffe du Bouftou", 1020.0, 200.0), ("Royal", 1020.0, 214.0)]), Some(vec![8]));
        // même nom : le niveau départage, sinon tous les numéros sont donnés
        assert_eq!(ids(&[("Carapace Verte", 1020.0, 200.0), ("Niveau 50", 1020.0, 220.0)]), Some(vec![2609]));
        assert_eq!(ids(&[("Carapace Verte", 1020.0, 200.0)]), Some(vec![1010, 2609]));
    }

    #[test]
    fn lettres_mal_lues() {
        assert_eq!(ids(&[("Coiffe du Bouftcu", 1020.0, 200.0)]), Some(vec![7]));
        assert_eq!(ids(&[("Potion de soin 30", 1020.0, 200.0)]), None); // un chiffre n'est jamais deviné
        assert_eq!(ids(&[("Bla", 1020.0, 200.0)]), None);
        // deux lectures qui se contredisent : rien
        assert_eq!(objet_ouvert(&[ecran(&[("Blé", 1020.0, 200.0)]), ecran(&[("Bois de Frêne", 1020.0, 200.0)])], &P, &noms()), None);
    }

    #[test]
    fn moyen() {
        let lu = |l: &[(&str, f64, f64)]| prix_moyen(&[ecran(l), ecran(l)], &P, &noms(), "Blé");
        assert_eq!(lu(&[("Prix moyen : 1 234 kamas", 1000.0, 300.0)]), Some(1234));
        assert_eq!(lu(&[("Prix moyen", 1000.0, 300.0), ("12.345", 1150.0, 300.0)]), Some(12345));
        assert_eq!(lu(&[("Prix moyen :", 1000.0, 300.0), ("87 kamas", 1000.0, 316.0)]), Some(87));
        assert_eq!(lu(&[("Prix moyen : 87 K", 1000.0, 300.0)]), None);
        assert_eq!(lu(&[("Prix moyen : 1,2 M", 1000.0, 300.0)]), None);
        assert_eq!(lu(&[("Prix moyen du lot : 900", 1000.0, 300.0)]), None);
        // bulle ailleurs à l'écran : acceptée, sauf si elle décrit un autre objet
        assert_eq!(lu(&[("Blé", 300.0, 500.0), ("Prix moyen : 55 kamas", 300.0, 540.0)]), Some(55));
        assert_eq!(lu(&[("Bois de Frêne", 300.0, 500.0), ("Prix moyen : 55 kamas", 300.0, 540.0)]), None);
        // lu une seule fois : pas assez sûr
        assert_eq!(prix_moyen(&[ecran(&[("Prix moyen : 55", 1000.0, 300.0)])], &P, &noms(), "Blé"), None);
    }

    #[test]
    fn fichier() {
        let n = noms();
        let r = |lots: &[(u32, u64)], m, d| releve(&n.0["ble"], "Draconiros", m, lots, d);
        assert_eq!(r(&[], None, "2026-12-30T10:00:00Z"), None);
        let mut l = lire_fichier(None).unwrap();
        ajouter(&mut l, r(&[(1, 12), (10, 100)], Some(11), "2026-12-30T10:00:00Z").unwrap());
        assert_eq!(l[0], json!({ "id": 289, "nom": "Blé", "serveur": "Draconiros", "prixMoyen": 11, "prixUnitaireMoyen": 11.0, "lots": { "1": 12, "10": 100 }, "date": "2026-12-30T10:00:00Z" }));
        ajouter(&mut l, r(&[(1, 13)], None, "2026-12-30T10:05:00Z").unwrap()); // relu aussitôt : corrigé
        assert_eq!((l.len(), &l[0]["lots"]["1"], &l[0]["prixMoyen"]), (1, &json!(13), &Value::Null));
        ajouter(&mut l, r(&[(1, 14)], None, "2026-12-30T12:00:00Z").unwrap());
        assert_eq!(lire_fichier(Some(&ecrire_fichier(&l))).unwrap(), l);
        assert_eq!(l.len(), 2);
        assert!(lire_fichier(Some("{\"releves\":[")).is_err() && lire_fichier(Some("{}")).is_err());
        assert_eq!(serveur_valide("  Tal   Kasha "), Some("Tal Kasha".into()));
        assert_eq!(serveur_valide("a\n[b]=1"), None);
    }
}
