//! Dialogues d'une quête, demandés à l'API DofusDB à l'ouverture de sa solution (rien n'est enregistré).
//! Une réplique et ses réponses ont des numéros de texte voisins : on regroupe celles qui se suivent. Déduction, pas une donnée du jeu.
use crate::reseau::{http_get, API};
use serde_json::{json, Value};
use std::collections::{BTreeMap, BTreeSet};

/// Écart toléré entre deux numéros de texte d'une même conversation, et longueur la plus grande gardée.
const ECART: i64 = 4;
const LONGUEUR: usize = 14;

#[derive(Clone, Copy, PartialEq, Debug)]
struct Ligne {
    pnj: bool,
    id: i64,
    texte: i64,
}

fn paires(v: &Value, pnj: bool) -> impl Iterator<Item = Ligne> + '_ {
    v.as_array().into_iter().flatten().filter_map(move |p| Some(Ligne { pnj, id: p[0].as_i64()?, texte: p[1].as_i64()? }))
}

/// Lignes voisines de la réplique `dialogue` dans la fiche d'un PNJ ; vide si ce PNJ ne la dit pas.
fn conversation(pnj: &Value, dialogue: i64) -> Vec<Ligne> {
    let mut l: Vec<Ligne> = paires(&pnj["dialogMessages"], true).chain(paires(&pnj["dialogReplies"], false)).collect();
    l.sort_by_key(|x| x.texte);
    let Some(i) = l.iter().position(|x| x.pnj && x.id == dialogue) else { return Vec::new() };
    let (mut a, mut b) = (i, i);
    while a > 0 && l[a].texte - l[a - 1].texte <= ECART && b - a < LONGUEUR / 2 {
        a -= 1;
    }
    while b + 1 < l.len() && l[b + 1].texte - l[b].texte <= ECART && b - a + 1 < LONGUEUR {
        b += 1;
    }
    l[a..=b].to_vec()
}

fn par_lots(agent: &ureq::Agent, point: &str, ids: &BTreeSet<i64>) -> Result<Vec<Value>, String> {
    let ids: Vec<i64> = ids.iter().copied().collect();
    let mut r = Vec::new();
    for lot in ids.chunks(40) {
        let filtre: String = lot.iter().map(|i| format!("&id%5B%24in%5D%5B%5D={i}")).collect();
        let v: Value = serde_json::from_str(&http_get(agent, &format!("{API}/{point}?%24limit=50{filtre}"))?).map_err(|_| "Réponse illisible")?;
        r.extend(v["data"].as_array().cloned().unwrap_or_default());
    }
    Ok(r)
}

/// Texte seul (réponse du joueur) : l'API renvoie une simple chaîne JSON, ou une phrase d'erreur si le numéro n'existe pas.
fn texte_seul(agent: &ureq::Agent, id: i64) -> Option<String> {
    let t = agent.get(&format!("{API}/i18n/{id}")).call().ok()?.into_string().ok()?;
    serde_json::from_str::<String>(&t).ok().filter(|t| !t.starts_with("A new message with ID"))
}

pub fn quete(agent: &ureq::Agent, id: u32) -> Result<Value, String> {
    let q: Value = serde_json::from_str(&http_get(agent, &format!("{API}/quests/{id}"))?).map_err(|_| "Réponse illisible")?;
    let vide = Vec::new();
    let etapes = q["steps"].as_array().unwrap_or(&vide);
    let mut pnjs: BTreeSet<i64> = q["startPosition"].as_array().into_iter().flatten().filter_map(|s| s["npcId"].as_i64()).collect();
    for o in etapes.iter().flat_map(|e| e["objectives"].as_array().into_iter().flatten()) {
        // aller voir, montrer à, ramener à, retourner voir : le premier paramètre est le PNJ
        if matches!(o["typeId"].as_i64(), Some(1 | 2 | 3 | 9)) {
            pnjs.extend(o["parameters"]["parameter0"].as_i64());
        }
    }
    pnjs.retain(|i| *i > 0);
    let fiches = par_lots(agent, "npcs", &pnjs)?;
    let conv: Vec<(usize, i64, String, Vec<Ligne>)> = etapes
        .iter()
        .enumerate()
        .filter_map(|(k, e)| {
            let d = e["dialogId"].as_i64().filter(|d| *d > 0)?;
            let (nom, l) = fiches.iter().map(|p| (p["name"]["fr"].as_str().unwrap_or(""), conversation(p, d))).find(|(_, l)| !l.is_empty()).unwrap_or(("", Vec::new()));
            Some((k, d, nom.to_string(), l))
        })
        .collect();
    let messages: BTreeSet<i64> = conv.iter().flat_map(|c| c.3.iter().filter(|l| l.pnj).map(|l| l.id).chain([c.1])).collect();
    let messages: BTreeMap<i64, String> =
        par_lots(agent, "npc-messages", &messages)?.iter().filter_map(|m| Some((m["id"].as_i64()?, m["message"]["fr"].as_str()?.to_string()))).collect();
    // réponses du joueur : une demande par texte, quatre à la fois
    let voulues: Vec<i64> = conv.iter().flat_map(|c| c.3.iter().filter(|l| !l.pnj).map(|l| l.texte)).collect::<BTreeSet<_>>().into_iter().take(60).collect();
    let reponses: BTreeMap<i64, String> = std::thread::scope(|s| {
        let fils: Vec<_> = (0..4)
            .map(|n| {
                let v = &voulues;
                s.spawn(move || v.iter().skip(n).step_by(4).filter_map(|i| Some((*i, texte_seul(agent, *i)?))).collect::<Vec<_>>())
            })
            .collect();
        fils.into_iter().flat_map(|f| f.join().unwrap_or_default()).collect()
    });
    let etapes: serde_json::Map<String, Value> = conv
        .into_iter()
        .filter_map(|(k, d, pnj, l)| {
            let suite: Vec<Value> =
                l.iter().filter_map(|x| Some(json!({ "p": x.pnj, "cle": x.pnj && x.id == d, "t": if x.pnj { messages.get(&x.id) } else { reponses.get(&x.texte) }? }))).collect();
            let texte = messages.get(&d)?;
            Some((k.to_string(), json!({ "pnj": pnj, "texte": texte, "suite": if suite.len() > 1 { suite } else { Vec::new() } })))
        })
        .collect();
    Ok(json!({ "type": "quete-dialogues", "id": id, "etapes": etapes }))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn conversation_regroupee_par_numeros_voisins() {
        let p = json!({ "dialogMessages": [[1, 100], [2, 102], [3, 300]], "dialogReplies": [[9, 101], [8, 104], [7, 290]] });
        let l = conversation(&p, 2);
        assert_eq!(l.iter().map(|x| x.texte).collect::<Vec<_>>(), [100, 101, 102, 104]);
        assert!(l[1] == Ligne { pnj: false, id: 9, texte: 101 });
        assert_eq!(conversation(&p, 3).len(), 1);
        assert!(conversation(&p, 9).is_empty(), "une réponse n'est pas une réplique");
    }
}
