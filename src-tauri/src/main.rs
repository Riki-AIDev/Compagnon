// Compagnon, version Tauri : remplace Journal.ahk en gardant le même dialogue par messages texte avec l'interface (ui\).
// JS → Rust : commande « message » avec le même texte que celui envoyé à AutoHotkey (« sauver:… », « charger »…).
// Rust → JS : texte JSON {type: …} envoyé par le canal que chaque fenêtre ouvre au démarrage (commande « connecter »).
// Les images gardées sur le PC (dossier assets) sont servies à l'interface à l'adresse http://assets.localhost/….

#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

mod donnees;
mod images;
mod reseau;

use std::collections::HashMap;
use std::path::PathBuf;
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::Mutex;

use donnees::{filtrer, reglage, Chemins};
use serde_json::json;
use tauri::ipc::Channel;
use tauri::{AppHandle, Manager, State, WebviewWindow};

struct Appli {
    chemins: Chemins,
    assets: PathBuf,
    http: ureq::Agent,
    canaux: Mutex<HashMap<String, Channel<String>>>,
    reduire_zone: Mutex<bool>,
    import_en_cours: AtomicBool,
    images_en_cours: AtomicBool,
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
            "langue": self.langue(),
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

    fn langue(&self) -> String {
        let ini = donnees::lire_reglages(&self.chemins);
        filtrer(&reglage(&ini, "almanax", "langue", "fr"), |ch| ch.is_ascii_lowercase())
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
    /// Tout ce qui passe par internet tourne dans un fil à part : l'appli reste fluide pendant ce temps.
    fn traiter(&self, app: &AppHandle, fenetre: &str, msg: &str) {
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
        // ── accès en ligne ──
        } else if let Some(dates) = msg.strip_prefix("almanax:") {
            let d: Vec<String> = dates.split('|').map(String::from).collect();
            if d.len() >= 2 {
                en_fond(app, fenetre, move |a, f| {
                    let langue = a.langue();
                    let jour = reseau::almanax(&a.http, &d[0], &langue);
                    let demain = reseau::almanax(&a.http, &d[1], &langue);
                    a.envoyer(f, format!(r#"{{"type":"almanax","dates":[{},{}],"jour":{jour},"demain":{demain}}}"#, json!(d[0]), json!(d[1])));
                });
            }
        } else if let Some(param) = msg.strip_prefix("importer:") {
            if self.import_en_cours.swap(true, Ordering::SeqCst) {
                self.journaliser(&format!("Import « {} » ignoré : un autre import est déjà en cours", debut(param, 60)));
                return;
            }
            self.journaliser(&format!("Import demandé : {}", debut(param, 60)));
            let param = param.to_string();
            en_fond(app, fenetre, move |a, f| {
                let depart = std::time::Instant::now();
                match reseau::importer(&a.http, &param, &|texte| a.envoyer(f, texte)) {
                    Ok(genre) => {
                        a.journaliser(&format!("Import « {genre} » terminé en {} ms", depart.elapsed().as_millis()));
                        a.envoyer(f, json!({ "type": "import-fin", "genre": genre }).to_string());
                    }
                    Err(e) => {
                        a.journaliser(&format!("Import « {} » en échec : {e}", debut(&param, 30)));
                        a.envoyer(f, json!({ "type": "import-erreur", "message": e }).to_string());
                    }
                }
                a.import_en_cours.store(false, Ordering::SeqCst);
            });
        } else if let Some(param) = msg.strip_prefix("chasse:") {
            let param = param.to_string();
            en_fond(app, fenetre, move |a, f| a.envoyer(f, reseau::chasse(&a.http, &param)));
        } else if let Some(param) = msg.strip_prefix("icones:") {
            let param = param.to_string();
            en_fond(app, fenetre, move |a, f| images::telecharger_icones(&a.http, &a.assets, &param, &|t| a.envoyer(f, t)));
        } else if let Some((param, forcer)) = msg.strip_prefix("images:").map(|p| (p, false)).or_else(|| msg.strip_prefix("images-force:").map(|p| (p, true))) {
            if self.images_en_cours.swap(true, Ordering::SeqCst) {
                return;
            }
            let param = param.to_string();
            en_fond(app, fenetre, move |a, f| {
                images::telecharger_images(&a.http, &a.assets, &param, forcer, &|t| a.envoyer(f, t), &|t| a.journaliser(t));
                a.images_en_cours.store(false, Ordering::SeqCst);
            });
        } else if let Some(param) = msg.strip_prefix("images-etat:") {
            if let Some(reponse) = images::etat_images(&self.assets, param) {
                self.envoyer(fenetre, reponse);
            }
        } else if let Some(param) = msg.strip_prefix("images-ranger:") {
            if let Some(info) = images::ranger_anciennes(&self.assets, param) {
                self.journaliser(&info);
            }
        } else if let Some(param) = msg.strip_prefix("images-sousrep:") {
            if let Some(info) = images::ranger_par_type(&self.assets, param) {
                self.journaliser(&info);
            }
        } else {
            // pas encore porté depuis Journal.ahk : on le note pour savoir ce qui manque
            self.journaliser(&format!("Version Tauri : commande pas encore disponible « {} »", debut(msg, 40)));
        }
    }
}

fn debut(texte: &str, n: usize) -> String {
    let mut d: String = texte.chars().take(n).collect();
    if texte.chars().count() > n {
        d.push('…');
    }
    d
}

/// Lance un travail dans un fil à part, avec accès à l'appli et au nom de la fenêtre qui a demandé.
fn en_fond(app: &AppHandle, fenetre: &str, travail: impl FnOnce(&Appli, &str) + Send + 'static) {
    let (app, fenetre) = (app.clone(), fenetre.to_string());
    std::thread::spawn(move || {
        let appli = app.state::<Appli>();
        travail(&appli, &fenetre);
    });
}

/// Chaque fenêtre ouvre son canal de réception au chargement de sa page.
#[tauri::command]
fn connecter(fenetre: WebviewWindow, appli: State<'_, Appli>, canal: Channel<String>) {
    appli.canaux.lock().unwrap().insert(fenetre.label().to_string(), canal);
}

/// Message de l'interface. Les messages d'une fenêtre arrivent dans l'ordre (l'interface les enchaîne).
#[tauri::command]
async fn message(app: AppHandle, fenetre: WebviewWindow, appli: State<'_, Appli>, msg: String) -> Result<(), String> {
    appli.traiter(&app, fenetre.label(), &msg);
    Ok(())
}

/// Sert un fichier du dossier assets (images téléchargées, images de classes) ; jamais en dehors de ce dossier.
fn servir_asset(app: &AppHandle, chemin_url: &str) -> tauri::http::Response<Vec<u8>> {
    let reponse = |code: u16, mime: &str, corps: Vec<u8>| {
        tauri::http::Response::builder()
            .status(code)
            .header("Content-Type", mime)
            .header("Access-Control-Allow-Origin", "*")
            .body(corps)
            .unwrap()
    };
    let relatif = percent_decode(chemin_url.trim_start_matches('/'));
    let sur = !relatif.is_empty()
        && relatif.split('/').all(|m| !m.is_empty() && m != ".." && m != "." && !m.contains(['\\', ':']));
    if !sur {
        return reponse(400, "text/plain", Vec::new());
    }
    let appli = app.state::<Appli>();
    let mut fichier = appli.assets.clone();
    for m in relatif.split('/') {
        fichier.push(m);
    }
    match std::fs::read(&fichier) {
        Ok(octets) => reponse(200, images::type_mime(&fichier), octets),
        Err(_) => reponse(404, "text/plain", Vec::new()),
    }
}

fn percent_decode(s: &str) -> String {
    let b = s.as_bytes();
    let mut sortie = Vec::with_capacity(b.len());
    let mut i = 0;
    while i < b.len() {
        if b[i] == b'%' && i + 2 < b.len() {
            if let Ok(v) = u8::from_str_radix(&s[i + 1..i + 3], 16) {
                sortie.push(v);
                i += 3;
                continue;
            }
        }
        sortie.push(b[i]);
        i += 1;
    }
    String::from_utf8_lossy(&sortie).into_owned()
}

fn main() {
    tauri::Builder::default()
        .register_uri_scheme_protocol("assets", |ctx, requete| servir_asset(ctx.app_handle(), requete.uri().path()))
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
            let assets = chemins.data.join("assets");
            if let Some(info) = images::ranger_dossier_challenges(&assets) {
                donnees::journaliser(&chemins, &info);
            }
            let ancien_assets = (!assets.exists()).then(donnees::ancien_dossier).flatten().and_then(|d| d.parent().map(|p| p.join("assets"))).filter(|p| p.is_dir());
            let ini = donnees::lire_reglages(&chemins);
            let reduire = reglage(&ini, "fenetre", "reduire_zone", "0") == "1";
            app.manage(Appli {
                chemins,
                assets: assets.clone(),
                http: reseau::client(),
                canaux: Mutex::new(HashMap::new()),
                reduire_zone: Mutex::new(reduire),
                import_en_cours: AtomicBool::new(false),
                images_en_cours: AtomicBool::new(false),
            });
            // images de l'ancienne version : copiées en fond (plusieurs centaines de Mo), l'ancien dossier n'est pas modifié
            if let Some(source) = ancien_assets {
                let app = app.handle().clone();
                std::thread::spawn(move || {
                    let n = images::copier_dossier(&source, &assets);
                    app.state::<Appli>().journaliser(&format!("Reprise de l'ancienne version : {n} image(s) copiée(s) depuis {}", source.display()));
                });
            }
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![connecter, message])
        .run(tauri::generate_context!())
        .expect("Compagnon n'a pas pu démarrer");
}
