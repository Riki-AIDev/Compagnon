// Compagnon, version Tauri : remplace Journal.ahk en gardant le même dialogue par messages texte avec l'interface (ui\).
// JS → Rust : commande « message » avec le même texte que celui envoyé à AutoHotkey (« sauver:… », « charger »…).
// Rust → JS : texte JSON {type: …} envoyé par le canal que chaque fenêtre ouvre au démarrage (commande « connecter »).

#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

mod donnees;

use std::collections::HashMap;
use std::sync::Mutex;

use donnees::{filtrer, reglage, Chemins};
use serde_json::json;
use tauri::ipc::Channel;
use tauri::{Manager, State, WebviewWindow};

struct Appli {
    chemins: Chemins,
    canaux: Mutex<HashMap<String, Channel<String>>>,
    reduire_zone: Mutex<bool>,
}

impl Appli {
    /// Envoie un message à l'interface d'une fenêtre (équivalent de Envoyer() dans Journal.ahk).
    fn envoyer(&self, fenetre: &str, texte: impl Into<String>) {
        let canaux = self.canaux.lock().unwrap();
        if let Some(canal) = canaux.get(fenetre) {
            if let Err(e) = canal.send(texte.into()) {
                donnees::journaliser(&self.chemins, &format!("Envoi vers la fenêtre {fenetre} impossible : {e}"));
            }
        }
    }

    fn journaliser(&self, texte: &str) {
        donnees::journaliser(&self.chemins, texte);
    }

    fn info_sauvegarde(&self, fenetre: &str, ok: bool, message: &str) {
        self.envoyer(fenetre, json!({ "type": "info-sauvegarde", "ok": ok, "message": message }).to_string());
    }

    /// Message « init » : réglages, progression et données du jeu (fichiers JSON transmis tels quels).
    fn construire_init(&self) -> String {
        let c = &self.chemins;
        let ini = donnees::lire_reglages(c);
        let heure = |t: String| filtrer(&t, |ch| ch.is_ascii_digit() || ch == ':');
        let hebdo_jour = filtrer(&reglage(&ini, "resets", "hebdo_jour", "2"), |ch| ch.is_ascii_digit());
        let reglages = json!({
            "quotidien": heure(reglage(&ini, "resets", "quotidien", "07:00")),
            "hebdoJour": hebdo_jour.parse::<u8>().unwrap_or(2),
            "hebdoHeure": heure(reglage(&ini, "resets", "hebdo_heure", "10:00")),
            "almanaxHeure": heure(reglage(&ini, "almanax", "heure", "00:00")),
            "langue": filtrer(&reglage(&ini, "almanax", "langue", "fr"), |ch| ch.is_ascii_lowercase()),
            "reduireZone": *self.reduire_zone.lock().unwrap(),
            "lancerDemarrage": false,
            "pastille": reglage(&ini, "pastille", "actif", "0") == "1",
        });
        format!(
            r#"{{"type":"init","reglages":{},"etat":{},"donjons":{},"quetes":{},"recettes":{}}}"#,
            reglages,
            donnees::json_brut(&c.etat),
            donnees::json_brut(&c.donjons),
            donnees::json_brut(&c.quetes),
            donnees::json_brut(&c.recettes),
        )
    }

    /// Écrit un fichier de données et prévient l'interface, comme EcrireAtomique() dans Journal.ahk.
    fn ecrire(&self, fenetre: &str, chemin: &std::path::Path, contenu: &str) -> bool {
        match donnees::ecrire_atomique(chemin, contenu) {
            Ok(()) => {
                self.envoyer(fenetre, r#"{"type":"sauve"}"#);
                true
            }
            Err(e) => {
                self.journaliser(&format!("Écriture de {} impossible : {e}", chemin.display()));
                false
            }
        }
    }

    /// Aiguillage des commandes de l'interface (équivalent de MessageRecu() dans Journal.ahk).
    fn traiter(&self, fenetre: &str, msg: &str) {
        let c = &self.chemins;
        if msg == "charger" {
            self.envoyer(fenetre, self.construire_init());
        } else if let Some(json) = msg.strip_prefix("sauver:") {
            if !self.ecrire(fenetre, &c.etat, json) {
                self.info_sauvegarde(fenetre, false, "La sauvegarde de la progression a échoué.");
            }
        } else if let Some(json) = msg.strip_prefix("referentiel:") {
            self.ecrire(fenetre, &c.donjons, json);
        } else if let Some(json) = msg.strip_prefix("quetes-ref:") {
            if self.ecrire(fenetre, &c.quetes, json) {
                let octets = std::fs::metadata(&c.quetes).map(|m| m.len()).unwrap_or(0);
                self.envoyer(fenetre, json!({ "type": "quetes-ecrit", "octets": octets }).to_string());
            }
        } else if let Some(json) = msg.strip_prefix("recettes-ref:") {
            self.ecrire(fenetre, &c.recettes, json);
        } else if let Some(texte) = msg.strip_prefix("journal:") {
            self.journaliser(&format!("Interface : {texte}"));
        } else if let Some(valeur) = msg.strip_prefix("reglage-zone:") {
            let actif = valeur == "1";
            *self.reduire_zone.lock().unwrap() = actif;
            if let Err(e) = donnees::ecrire_reglage(c, "fenetre", "reduire_zone", if actif { "1" } else { "0" }) {
                self.journaliser(&format!("Réglage « réduire dans la zone » non enregistré : {e}"));
            }
        } else if msg == "sauvegardes-liste" {
            self.envoyer(fenetre, donnees::liste_sauvegardes(c).to_string());
        } else if msg == "copie-securite" {
            donnees::copie_de_securite(c);
        } else if let Some(nom) = msg.strip_prefix("sauvegarde-restaurer:") {
            match donnees::lire_sauvegarde(c, nom) {
                Ok(v) => self.envoyer(fenetre, v.to_string()),
                Err(e) => {
                    self.journaliser(&format!("Restauration impossible : {e}"));
                    self.info_sauvegarde(fenetre, false, &format!("Restauration impossible : {e}"));
                }
            }
        } else {
            // pas encore porté depuis Journal.ahk : on le note pour savoir ce qui manque
            let debut: String = msg.chars().take(40).collect();
            self.journaliser(&format!("Version Tauri : commande pas encore disponible « {debut} »"));
        }
    }
}

/// Chaque fenêtre ouvre son canal de réception au chargement de sa page.
#[tauri::command]
fn connecter(fenetre: WebviewWindow, appli: State<'_, Appli>, canal: Channel<String>) {
    appli.canaux.lock().unwrap().insert(fenetre.label().to_string(), canal);
}

/// Message de l'interface. Les messages d'une fenêtre arrivent dans l'ordre (l'interface les enchaîne).
#[tauri::command]
async fn message(fenetre: WebviewWindow, appli: State<'_, Appli>, msg: String) -> Result<(), String> {
    appli.traiter(fenetre.label(), &msg);
    Ok(())
}

fn main() {
    tauri::Builder::default()
        .setup(|app| {
            let data = donnees::dossier_data(app.path().data_dir().ok());
            std::fs::create_dir_all(&data)?;
            let chemins = Chemins::depuis(data);
            if let Some(info) = donnees::reprendre_ancienne_version(&chemins) {
                donnees::journaliser(&chemins, &info);
            }
            donnees::journaliser(
                &chemins,
                &format!("Démarrage : Compagnon {} (Tauri), dossier {}", app.package_info().version, chemins.data.display()),
            );
            donnees::creer_reglages_par_defaut(&chemins);
            donnees::sauvegarde_du_jour(&chemins);
            let ini = donnees::lire_reglages(&chemins);
            let reduire = reglage(&ini, "fenetre", "reduire_zone", "0") == "1";
            app.manage(Appli {
                chemins,
                canaux: Mutex::new(HashMap::new()),
                reduire_zone: Mutex::new(reduire),
            });
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![connecter, message])
        .run(tauri::generate_context!())
        .expect("Compagnon n'a pas pu démarrer");
}
