// Compagnon : dialogue par messages texte avec l'interface (ui\).
// JS → Rust : commande « message » (« sauver:… », « charger »…).
// Rust → JS : texte JSON {type: …} envoyé par le canal que chaque fenêtre ouvre au démarrage (commande « connecter »).
// Les images gardées sur le PC (dossier assets) sont servies à l'interface à l'adresse http://assets.localhost/….

#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

mod barre;
mod base;
mod capture;
mod combat;
mod donnees;
mod enclos;
mod missions;
mod suivi;
mod fenetres;
mod fichiers;
mod hdv;
mod inviter;
mod hud;
mod images;
mod indice;
mod jeu;
mod mise_a_jour;
mod musique;
mod paquets;
mod reconnaissance;
mod reseau;

use std::collections::HashMap;
use std::path::PathBuf;
use std::sync::atomic::{AtomicBool, AtomicUsize, Ordering};
use std::sync::Mutex;

use donnees::{filtrer, reglage, Chemins};
use serde_json::json;
use tauri::ipc::Channel;
use tauri::{AppHandle, Manager, State, WebviewWindow};

/// Sites de référence des quêtes, ouverts dans le navigateur à la demande du joueur.
const SITE_GUIDES: &str = "https://www.dofuspourlesnoobs.com/";

/// « dpln:page » ou « dpln: » (accueil) → adresse. Rien d'autre ne peut être ouvert.
fn adresse_site(param: &str) -> Option<String> {
    let (site, page) = param.split_once(':')?;
    match site {
        "news" if page.is_empty() => Some("https://www.dofus.com/fr/mmorpg/actualites/news".into()),
        "dpln" if page.is_empty() => Some(SITE_GUIDES.into()),
        "dpln" if page.len() <= 120 && page.chars().all(|c| c.is_ascii_alphanumeric() || c == '-') => Some(format!("{SITE_GUIDES}{page}.html")),
        _ => None,
    }
}

fn ouvrir_site(param: &str) {
    if let Some(adresse) = adresse_site(param) {
        let _ = std::process::Command::new("explorer.exe").arg(adresse).spawn();
    }
}

#[cfg(test)]
mod tests_sites {
    use super::adresse_site;
    #[test]
    fn seules_les_pages_de_quetes() {
        assert_eq!(adresse_site("dpln:cliquetis-fou").unwrap(), "https://www.dofuspourlesnoobs.com/cliquetis-fou.html");
        for x in ["", "dpln", "dpln:../x", "news:x", "dpln:a b", "autre:1", "https://exemple.fr"] {
            assert!(adresse_site(x).is_none(), "{x}");
        }
    }
}

pub struct Appli {
    chemins: Chemins,
    assets: PathBuf,
    http: ureq::Agent,
    base: base::Base,
    canaux: Mutex<HashMap<String, Channel<String>>>,
    reduire_zone: Mutex<bool>,
    import_en_cours: AtomicBool,
    images_en_cours: AtomicBool,
    /// fenêtres détachées : dernier contenu envoyé par l'interface principale, et page prête à le recevoir
    annexes: Mutex<HashMap<String, (String, bool)>>,
    /// notifications affichées (nom de fenêtre, hauteur), de la plus ancienne à la plus récente
    notifs: Mutex<Vec<(String, f64)>>,
    compteur_notifs: AtomicUsize,
    prevenu_zone: AtomicBool,
    /// suivi de la fenêtre active en cours (tant que la pastille est ouverte)
    suivi_actif: AtomicBool,
    /// la prochaine capture de la pastille est pour l'import d'un stuff (onglet Équipement)
    capture_stuff: AtomicBool,
    handle: AppHandle,
}

impl Appli {
    fn app(&self) -> AppHandle {
        self.handle.clone()
    }

    /// Envoie un message à l'interface d'une fenêtre.
    fn envoyer(&self, fenetre: &str, texte: impl Into<String>) {
        let canaux = self.canaux.lock().unwrap();
        if let Some(canal) = canaux.get(fenetre) {
            if let Err(e) = canal.send(texte.into()) {
                donnees::journaliser(&self.chemins, &format!("Envoi vers la fenêtre {fenetre} impossible : {e}"));
            }
        }
    }

    pub fn journaliser(&self, texte: &str) {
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
            "lancerDemarrage": fenetres::demarrage_actif(),
            "pastille": reglage(&ini, "pastille", "actif", "0") == "1",
            "barre": barre::visible(&self.app()),
            "relais": !reseau::relais().is_empty(),
            "raccourci": barre::raccourci(&self.app()),
            "raccourciActif": barre::raccourci_actif(&self.app()),
            "tailleTexte": (fenetres::taille_texte(&self.app()) * 100.0).round(),
            "tailleFenetre": fenetres::taille_fenetre(&self.app()),
            "modeFenetre": fenetres::mode_fenetre(&self.app()),
            "musique": musique_active(&ini),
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

    /// Écrit un fichier de données et prévient l'interface.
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

    /// Aiguillage des commandes de l'interface.
    /// Tout ce qui passe par internet tourne dans un fil à part : l'appli reste fluide pendant ce temps.
    fn traiter(&self, app: &AppHandle, fenetre: &str, msg: &str) {
        let c = &self.chemins;
        if fenetre != "main" && !(matches!(fenetre, "chasse" | "indice") && msg.starts_with("chasse:")) {
            self.traiter_annexe(app, fenetre, msg);
        } else if msg == "charger" {
            static TAILLE_POSEE: std::sync::Once = std::sync::Once::new();
            TAILLE_POSEE.call_once(|| fenetres::appliquer_mode_fenetre(app, false));
            fenetres::montrer_principale(app);
            self.envoyer(fenetre, self.construire_init());
            mise_a_jour::verifier(app, fenetre);
            enclos::demarrer(app);
            hdv::envoyer_etat(app);
        } else if msg == "maj-installer" {
            mise_a_jour::installer(app, fenetre);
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
        } else if let Some(json) = msg.strip_prefix("equipements-ref:") {
            self.ecrire(fenetre, &c.equipements, json);
        } else if msg == "equipements-lire" {
            // données de l'onglet Équipement, lues seulement à sa première ouverture (fichier volumineux)
            self.envoyer(fenetre, format!(r#"{{"type":"equipements","data":{}}}"#, donnees::json_brut(&c.equipements)));
        } else if let Some(json) = msg.strip_prefix("classes-ref:") {
            self.ecrire(fenetre, &c.classes, json);
        } else if msg == "classes-lire" {
            self.envoyer(fenetre, format!(r#"{{"type":"classes","data":{}}}"#, donnees::json_brut(&c.classes)));
        } else if let Some(json) = msg.strip_prefix("encyclopedie-ref:") {
            self.ecrire(fenetre, &c.encyclopedie, json);
        } else if msg == "encyclopedie-lire" {
            // objets, monstres et succès du jeu, lus à la première ouverture de l'Encyclopédie (fichier volumineux)
            self.envoyer(fenetre, format!(r#"{{"type":"encyclopedie","data":{}}}"#, donnees::json_brut(&c.encyclopedie)));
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
        } else if msg == "evenements-lire" {
            en_fond(app, fenetre, |a, f| match a.base.evenements() {
                Ok(v) => a.envoyer(f, json!({ "type": "evenements", "data": v }).to_string()),
                Err(e) => a.journaliser(&format!("Dates des événements non relues : {e}")),
            });
        } else if let Some(param) = msg.strip_prefix("importer:") {
            if self.import_en_cours.swap(true, Ordering::SeqCst) {
                self.journaliser(&format!("Import « {} » ignoré : un autre import est déjà en cours", debut(param, 60)));
                return;
            }
            self.journaliser(&format!("Import demandé : {}", debut(param, 60)));
            let param = param.to_string();
            en_fond(app, fenetre, move |a, f| {
                let depart = std::time::Instant::now();
                match a.base.importer(&param, &|texte| a.envoyer(f, texte)) {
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
            en_fond(app, fenetre, move |a, f| a.envoyer(f, indice::chercher(a, &param)));
        } else if let Some(v) = msg.strip_prefix("musique-activer:") {
            // lecteur de musique de l'accueil : case des Paramètres (Apparence)
            if let Err(e) = donnees::ecrire_reglage(c, "perso", "musique", if v == "oui" { "oui" } else { "non" }) {
                self.journaliser(&format!("Lecteur de musique : réglage non enregistré : {e}"));
            }
        } else if let Some(m) = msg.strip_prefix("musique-") {
            // télécommande de musique : seulement si `[perso] musique = oui`
            if musique_active(&donnees::lire_reglages(c)) {
                let m = m.to_string();
                en_fond(app, fenetre, move |a, f| {
                    if let Some(cmd) = m.strip_prefix("commande:") {
                        musique::commande(cmd);
                        std::thread::sleep(std::time::Duration::from_millis(if matches!(cmd, "prec" | "suiv" | "lecture") { 400 } else { 150 })); // le lecteur change de morceau
                        a.envoyer(f, musique::etat("").to_string());
                    } else if let Some(cle) = m.strip_prefix("etat:") {
                        a.envoyer(f, musique::etat(cle).to_string());
                    }
                });
            }
        } else if let Some(code) = msg.strip_prefix("echange-envoyer:") {
            let code = code.to_string();
            en_fond(app, fenetre, move |a, f| a.envoyer(f, reseau::publier_annonce(&a.http, &code)));
        } else if let Some(param) = msg.strip_prefix("atelier-relais:") {
            let param = param.to_string();
            en_fond(app, fenetre, move |a, f| a.envoyer(f, reseau::atelier_partage(&a.http, &param)));
        } else if let Some(param) = msg.strip_prefix("editeur-relais:") {
            let param = param.to_string();
            en_fond(app, fenetre, move |a, f| a.envoyer(f, reseau::editeur(&a.http, &param)));
        } else if let Some(serveur) = msg.strip_prefix("echange-liste:") {
            let serveur = serveur.to_string();
            en_fond(app, fenetre, move |a, f| a.envoyer(f, reseau::liste_annonces(&a.http, &serveur)));
        } else if let Some(param) = msg.strip_prefix("images:") {
            if self.images_en_cours.swap(true, Ordering::SeqCst) {
                return;
            }
            let param = param.to_string();
            en_fond(app, fenetre, move |a, f| {
                images::telecharger_images(&a.http, &a.assets, &a.base.version(), &param, &|t| a.envoyer(f, t), &|t| a.journaliser(t));
                a.images_en_cours.store(false, Ordering::SeqCst);
            });
        } else if let Some(genres) = msg.strip_prefix("images-paquets:") {
            // archives d'images utiles aux petites fenêtres, qui ne peuvent pas les demander elles-mêmes
            let genres = genres.to_string();
            en_fond(app, fenetre, move |a, f| {
                let mut ok = true;
                for g in genres.split(',') {
                    match paquets::installer(&a.http, &a.assets, g, &a.base.version()) {
                        Ok(0) => {}
                        Ok(n) => a.journaliser(&format!("Images du jeu installées ({g}) : {n}")),
                        Err(raison) => {
                            ok = false;
                            a.journaliser(&format!("Images du jeu non reçues ({g}) : {raison}"));
                        }
                    }
                }
                a.envoyer(f, json!({ "type": "images-paquets", "genres": genres, "ok": ok }).to_string());
            });
        } else if let Some(cle) = msg.strip_prefix("carte-jeu:") {
            // carte du monde du jeu, si le joueur l'a acceptée : « ouvrir », « effacer » ou un carreau « monde/zoom/numéro »
            let cle = cle.to_string();
            en_fond(app, fenetre, move |a, f| {
                let r = match cle.as_str() {
                    "ouvrir" => jeu::ouvrir_cartes(&a.assets).map(|_| ()),
                    "effacer" => {
                        jeu::effacer_cartes(&a.assets);
                        return;
                    }
                    _ => jeu::carreau(&a.assets, &cle),
                };
                if let Err(raison) = &r {
                    a.journaliser(&format!("Carte du jeu ({cle}) : {raison}"));
                }
                a.envoyer(f, json!({ "type": "carte-jeu", "cle": cle, "ok": r.is_ok(), "raison": r.err() }).to_string());
            });
        } else if let Some(nom) = msg.strip_prefix("image-jeu:") {
            // illustration d'une classe, lue dans le jeu installé (jeu.rs)
            let nom = nom.to_string();
            en_fond(app, fenetre, move |a, f| {
                let r = jeu::preparer(&a.assets, Some(&nom));
                if let Err(raison) = &r {
                    a.journaliser(&format!("Image du jeu {nom} : {raison}"));
                }
                a.envoyer(f, json!({ "type": "image-jeu", "nom": nom, "ok": r.is_ok() }).to_string());
            });
        } else if let Some(param) = msg.strip_prefix("images-etat:") {
            let param = param.to_string();
            en_fond(app, fenetre, move |a, f| {
                if let Some(reponse) = images::etat_images(&a.assets, &param) {
                    a.envoyer(f, reponse);
                }
            });
        } else if let Some(param) = msg.strip_prefix("images-ranger:") {
            if let Some(info) = images::ranger_anciennes(&self.assets, param) {
                self.journaliser(&info);
            }
        // ── fenêtres, notifications, réglages de Windows ──
        } else if let Some(param) = msg.strip_prefix("notif:") {
            let (titre, texte) = param.split_once('|').unwrap_or(("Compagnon", param));
            fenetres::notifier(app, titre, texte);
        } else if let Some(param) = msg.strip_prefix("notif-boutons:") {
            fenetres::notifier_boutons(app, param);
        } else if let Some(cle) = msg.strip_prefix("notif-retirer:") {
            fenetres::retirer_notif(app, cle);
        } else if let Some(reste) = msg.strip_prefix("detacher-chasse") {
            let theme = fenetres::theme_de(reste.trim_start_matches(':'));
            match fenetres::ouvrir_annexe(app, &fenetres::CHASSE, &theme) {
                Ok(true) => self.envoyer("chasse", json!({ "type": "theme", "id": theme }).to_string()),
                Ok(false) => {}
                Err(e) => self.journaliser(&format!("Impossible d'ouvrir la fenêtre de chasse : {e}")),
            }
        } else if let Some((annexe, json)) = [&fenetres::SOLUTION, &fenetres::DOPEULS, &fenetres::MOISSON, &fenetres::AME, &fenetres::EMERAUDE, &fenetres::BARNABE, &fenetres::TROUS, &fenetres::JOUR]
            .iter()
            .find_map(|a| msg.strip_prefix(&format!("{}-ouvrir:", a.label)).map(|j| (*a, j)))
        {
            let pret = {
                let mut annexes = self.annexes.lock().unwrap();
                let entree = annexes.entry(annexe.label.to_string()).or_insert((String::new(), false));
                entree.0 = json.to_string();
                entree.1
            };
            match fenetres::ouvrir_annexe(app, annexe, &fenetres::theme_de(json)) {
                Ok(true) if pret => self.envoyer(annexe.label, json),
                Ok(_) => {}
                Err(e) => self.journaliser(&format!("Impossible d'ouvrir la fenêtre {} : {e}", annexe.label)),
            }
        } else if let Some(json) = msg.strip_prefix("guide-ouvrir:") {
            // étape en cours de l'Assistant, par-dessus le jeu
            let pret = {
                let mut annexes = self.annexes.lock().unwrap();
                let entree = annexes.entry("guide".to_string()).or_insert((String::new(), false));
                entree.0 = json.to_string();
                entree.1
            };
            match fenetres::ouvrir_guide(app, &fenetres::theme_de(json)) {
                Ok(true) if pret => self.envoyer("guide", json),
                Ok(_) => {}
                Err(e) => self.journaliser(&format!("Impossible d'ouvrir le guide de l'Assistant : {e}")),
            }
        } else if let Some((label, json)) = ["solution", "dopeuls", "moisson", "guide", "jour"]
            .iter()
            .find_map(|l| msg.strip_prefix(&format!("{l}-sync:")).map(|j| (*l, j)))
        {
            let pret = self.annexes.lock().unwrap().get(label).map(|e| e.1).unwrap_or(false);
            if pret && fenetres::fenetre(app, label).is_some() {
                self.envoyer(label, json);
            }
        // ── barre d'outils, raccourci et taille du texte ──
        } else if let Some(json) = msg.strip_prefix("recherche-sync:") {
            barre::montrer_resultats(app, json);
        } else if msg == "recherche-fermer" {
            barre::fermer_resultats(app);
        } else if let Some(m) = msg.strip_prefix("recherche-lancer:").filter(|m| m.starts_with("barre-outil:") || matches!(*m, "barre-capturer" | "barre-compagnon")) {
            self.traiter_annexe(app, "barre", m);
        } else if let Some(json) = msg.strip_prefix("enclos-sync:") {
            enclos::synchroniser(app, json);
        } else if let Some(json) = msg.strip_prefix("suivi-ouvrir:") {
            suivi::ouvrir(app, json);
        } else if let Some(json) = msg.strip_prefix("suivi-sync:") {
            suivi::synchroniser(app, json);
        } else if msg == "suivi-fermer" {
            suivi::fermer(app);
        } else if let Some(noms) = msg.strip_prefix("inviter-ouvrir:") {
            inviter::ouvrir(app, noms);
        } else if msg == "missions-debut" {
            missions::debut(app);
        } else if msg == "missions-lire" {
            en_fond(app, fenetre, |a, f| a.envoyer(f, missions::lire(&a.app())));
        } else if msg == "missions-fin" {
            fenetres::restaurer_principale(app);
        } else if let Some(d) = msg.strip_prefix("missions-image:") {
            let d = d.to_string();
            en_fond(app, fenetre, move |a, f| a.envoyer(f, missions::lire_image(&d)));
        // ── historique complet : un fichier où l'on ne fait qu'ajouter des lignes ──
        } else if msg == "historique-lire" {
            self.envoyer(fenetre, json!({ "type": "historique-complet", "texte": donnees::lire_historique(c) }).to_string());
        } else if let Some(ligne) = msg.strip_prefix("historique-ajouter:") {
            if let Err(e) = donnees::ajouter_historique(c, ligne) {
                self.journaliser(&format!("Historique non enregistré : {e}"));
            }
        } else if msg == "historique-effacer" {
            let _ = std::fs::remove_file(&c.historique);
        } else if let Some(json) = msg.strip_prefix("signaler:") {
            let json = json.to_string();
            en_fond(app, fenetre, move |a, f| a.envoyer(f, reseau::signaler(&a.http, &json)));
        } else if msg == "hdv-ouvrir" {
            hdv::ouvrir(app);
        } else if let Some(p) = msg.strip_prefix("hdv-regler:") {
            hdv::regler(app, p);
        } else if let Some(p) = msg.strip_prefix("enclos-regler:") {
            enclos::regler(app, p);
        } else if msg == "barre-basculer" {
            barre::basculer(app);
        } else if msg == "barre-etat" {
            barre::envoyer_etat(app);
        } else if let Some(theme) = msg.strip_prefix("theme:") {
            fenetres::retenir_theme(app, theme);
        } else if let Some(theme) = msg.strip_prefix("barre-theme:") {
            if fenetres::fenetre(app, "barre").is_some() {
                self.envoyer("barre", json!({ "type": "theme", "id": fenetres::theme_de(theme) }).to_string());
            }
        } else if let Some(r) = msg.strip_prefix("raccourci:") {
            barre::changer_raccourci(app, r);
        } else if let Some(t) = msg.strip_prefix("taille-fenetre:").filter(|t| fenetres::TAILLES_FENETRE.iter().any(|x| x.0 == *t)) {
            // choisir une taille repasse en mode fenêtré
            if let Err(e) = donnees::ecrire_reglage(c, "fenetre", "taille", t).and_then(|_| donnees::ecrire_reglage(c, "fenetre", "mode", "fenetre")) {
                self.journaliser(&format!("Taille de la fenêtre non enregistrée : {e}"));
            }
            fenetres::appliquer_mode_fenetre(app, true);
        } else if let Some(m) = msg.strip_prefix("mode-fenetre:").filter(|m| fenetres::MODES_FENETRE.contains(m)) {
            if let Err(e) = donnees::ecrire_reglage(c, "fenetre", "mode", m) {
                self.journaliser(&format!("Affichage de la fenêtre non enregistré : {e}"));
            }
            fenetres::appliquer_mode_fenetre(app, true);
        } else if msg == "plein-ecran-basculer" {
            fenetres::basculer_plein_ecran(app);
        } else if let Some(p) = msg.strip_prefix("taille-texte:").and_then(|p| p.parse::<u32>().ok()) {
            barre::regler_taille(app, p);
        // ── pastille, capture et confirmation du groupe ──
        } else if let Some(valeur) = msg.strip_prefix("pastille:") {
            fenetres::regler_pastille(app, valeur == "1");
        } else if let Some(param) = msg.strip_prefix("equip-reconnaitre:") {
            // reconnaissance d'un stuff sur une capture de la fiche d'équipement (image fournie par le joueur)
            let param = param.to_string();
            en_fond(app, fenetre, move |a, f| {
                let depart = std::time::Instant::now();
                let rep = reconnaissance::reconnaitre(&a.http, &a.assets, &param, &|t| a.envoyer(f, t));
                a.journaliser(&format!("Reconnaissance d'un stuff : {} ms", depart.elapsed().as_millis()));
                a.envoyer(f, rep);
            });
        } else if let Some(v) = msg.strip_prefix("equip-capture-armer:") {
            self.capture_stuff.store(v == "1", Ordering::SeqCst);
        } else if msg == "capture" {
            en_fond(app, fenetre, |a, f| fichiers::lire_capture_choisie(&a.app(), a, f));
        } else if let Some(param) = msg.strip_prefix("confirmer:") {
            fenetres::ouvrir_confirmation(app, param);
        } else if let Some(valeur) = msg.strip_prefix("reglage-demarrage:") {
            if let Err(e) = fenetres::regler_demarrage(valeur == "1") {
                self.journaliser(&format!("Lancement au démarrage non modifié : {e}"));
                fenetres::notifier(app, "Compagnon", &format!("Impossible de modifier le lancement au démarrage : {e}"));
            }
            self.envoyer(fenetre, fenetres::message_demarrage());
        // ── fichiers choisis par l'utilisateur, dossier et journal ──
        } else if msg == "ouvrir-journal" {
            fichiers::ouvrir_journal(self, fenetre);
        } else if msg == "copier-journal" {
            fichiers::copier_journal(app, self, fenetre);
        } else if let Some(param) = msg.strip_prefix("lien-site:") {
            ouvrir_site(param);
        } else if msg == "ouvrir-data" {
            let _ = std::process::Command::new("explorer.exe").arg(&c.data).spawn();
        } else if msg == "export-donnees" {
            en_fond(app, fenetre, |a, f| fichiers::exporter_donnees(&a.app(), a, f));
        } else if let Some(param) = msg.strip_prefix("carte-enregistrer:") {
            let param = param.to_string();
            en_fond(app, fenetre, move |a, f| fichiers::enregistrer_carte(&a.app(), a, f, &param));
        } else if let Some(texte) = msg.strip_prefix("passages-enregistrer:") {
            let texte = texte.to_string();
            en_fond(app, fenetre, move |a, f| fichiers::enregistrer_passages(&a.app(), a, f, &texte));
        } else if msg == "import-donnees" {
            en_fond(app, fenetre, |a, f| fichiers::importer_donnees(&a.app(), a, f));
        } else {
            // commande inconnue : on la note dans le journal
            self.journaliser(&format!("Commande inconnue « {} »", debut(msg, 40)));
        }
    }

    /// Messages des fenêtres détachées et des notifications (équivalent de MessageRecuChasse/Solution/Dopeuls/Moisson).
    fn traiter_annexe(&self, app: &AppHandle, fenetre: &str, msg: &str) {
        if fenetre.starts_with("notif-") {
            if msg == "fermer" {
                fenetres::fermer_notif(app, fenetre);
            } else if let Some(action) = msg.strip_prefix("bouton:").filter(|a| a.len() <= 60 && a.chars().all(|c| c.is_ascii_alphanumeric() || c == '-' || c == ':')) {
                fenetres::fermer_notif(app, fenetre);
                self.envoyer("main", json!({ "type": "notif-action", "a": action }).to_string());
            } else if let Some(h) = msg.strip_prefix("hauteur:").and_then(|h| h.parse::<f64>().ok()) {
                fenetres::hauteur_notif(app, fenetre, h);
            }
        } else if let Some(h) = msg.strip_prefix("confirmer-hauteur:").and_then(|h| h.parse::<f64>().ok()) {
            fenetres::hauteur_confirmation(app, h);
        } else if let Some(id) = msg.strip_prefix("quete-dialogues:").filter(|_| matches!(fenetre, "solution" | "barre")).and_then(|i| i.parse::<u32>().ok()) {
            en_fond(app, fenetre, move |a, f| {
                let r = a.base.dialogues(id).unwrap_or_else(|e| json!({ "type": "quete-dialogues", "id": id, "erreur": e }));
                a.envoyer(f, r.to_string());
            });
        } else if let Some(param) = msg.strip_prefix("lien-site:").filter(|_| fenetre == "barre") {
            ouvrir_site(param); // guides de la quête, dans le navigateur
        } else if fenetre == "barre" && msg.starts_with("recherche-") {
            if let Some(t) = msg.strip_prefix("recherche-texte:") {
                self.envoyer("main", json!({ "type": "recherche", "a": "texte", "v": debut(t, 80) }).to_string());
            } else if let Some(t) = msg.strip_prefix("recherche-touche:") {
                self.envoyer("main", json!({ "type": "recherche", "a": "touche", "v": debut(t, 20) }).to_string());
            } else if let Some(t) = msg.strip_prefix("recherche-action:") {
                self.envoyer("main", json!({ "type": "recherche", "a": "action", "v": debut(t, 120) }).to_string());
            } else if let Some(h) = msg.strip_prefix("recherche-hauteur:").and_then(|h| h.parse::<f64>().ok()) {
                barre::hauteur_resultats(app, h);
            } else {
                match msg {
                    "recherche-jeu" => barre::rendre_la_main(app),
                    "recherche-quitte" => barre::champ_quitte(app),
                    _ => {}
                }
            }
        } else if fenetre == "hdv" {
            if let Some(p) = msg.strip_prefix("hdv-copier:").and_then(|p| p.parse::<u64>().ok()) {
                hdv::copier(app, p);
            } else {
                match msg {
                    "hdv-pret" => hdv::pret(app),
                    "hdv-lire" => {
                        hdv::rendre_la_main(app);
                        let app = app.clone();
                        std::thread::spawn(move || hdv::lire(&app));
                    }
                    "hdv-fermer" => hdv::fermer(app),
                    "hdv-deplacer" => {
                        if let Some(f) = fenetres::fenetre(app, "hdv") {
                            let _ = f.start_dragging();
                        }
                    }
                    _ => {}
                }
            }
        } else if fenetre == "inviter" {
            if let Some(nom) = msg.strip_prefix("inviter-copier:") {
                inviter::copier(app, nom);
                inviter::rendre_la_main(app);
            } else if let Some(t) = msg.strip_prefix("inviter-touche:") {
                inviter::changer_touche(app, t);
            } else if let Some(h) = msg.strip_prefix("inviter-hauteur:").and_then(|h| h.parse::<f64>().ok()) {
                inviter::hauteur(app, h);
            } else {
                match msg {
                    "inviter-pret" => inviter::actualiser(app),
                    "inviter-actualiser" => {
                        inviter::rendre_la_main(app);
                        inviter::actualiser(app);
                    }
                    "inviter-jeu" => inviter::rendre_la_main(app),
                    "inviter-fermer" => inviter::fermer(app),
                    "inviter-deplacer" => {
                        if let Some(f) = fenetres::fenetre(app, "inviter") {
                            let _ = f.start_dragging();
                        }
                        let app = app.clone();
                        std::thread::spawn(move || {
                            std::thread::sleep(std::time::Duration::from_millis(1500));
                            fenetres::memoriser_position(&app, "inviter");
                        });
                    }
                    _ => {}
                }
            }
        } else if fenetre == "suivi" {
            if let Some(json) = msg.strip_prefix("suivi-action:") {
                let a = serde_json::from_str::<serde_json::Value>(json).unwrap_or_default();
                self.envoyer("main", json!({ "type": "suivi-action", "a": a }).to_string());
                if !matches!(a["a"].as_str(), Some("solution" | "finir")) {
                    suivi::rendre_la_main(app);
                }
            } else if let Some(h) = msg.strip_prefix("suivi-hauteur:").and_then(|h| h.parse::<f64>().ok()) {
                suivi::hauteur(app, h);
            } else {
                match msg {
                    "suivi-pret" => suivi::pret(app),
                    "suivi-jeu" => suivi::rendre_la_main(app),
                    "suivi-deplacer" => {
                        if let Some(f) = fenetres::fenetre(app, "suivi") {
                            let _ = f.start_dragging();
                        }
                        let app = app.clone();
                        std::thread::spawn(move || {
                            std::thread::sleep(std::time::Duration::from_millis(1500));
                            fenetres::memoriser_position(&app, "suivi");
                        });
                    }
                    "suivi-fermer" => {
                        self.envoyer("main", r#"{"type":"suivi-action","a":{"a":"ferme"}}"#);
                        suivi::fermer(app);
                    }
                    _ => {}
                }
            }
        } else if fenetre == "enclos" {
            if let Some(json) = msg.strip_prefix("enclos-action:") {
                let a = serde_json::from_str::<serde_json::Value>(json).unwrap_or_default();
                self.envoyer("main", json!({ "type": "enclos-action", "a": a }).to_string());
                enclos::rendre_la_main(app);
            } else if let Some(h) = msg.strip_prefix("enclos-hauteur:").and_then(|h| h.parse::<f64>().ok()) {
                enclos::hauteur(app, h);
            } else {
                match msg {
                    "enclos-pret" => enclos::pret(app),
                    "enclos-jeu" => enclos::rendre_la_main(app),
                    "enclos-deplacer" => {
                        if let Some(f) = fenetres::fenetre(app, "enclos") {
                            let _ = f.start_dragging();
                        }
                        let app = app.clone();
                        std::thread::spawn(move || {
                            std::thread::sleep(std::time::Duration::from_millis(1500));
                            fenetres::memoriser_position(&app, "enclos");
                        });
                    }
                    "enclos-fermer" => {
                        enclos::fermer();
                        enclos::rendre_la_main(app);
                    }
                    _ => {}
                }
            }
        } else if fenetre == "barre" {
            if let Some(nom) = msg.strip_prefix("barre-outil:").filter(|n| matches!(*n, "guide" | "chasse" | "dopeuls" | "moisson" | "trous" | "jour")) {
                barre::outil(app, nom);
            } else {
                match msg {
                    "barre-pret" => {
                        self.envoyer("main", r#"{"type":"barre","actif":true}"#); // l'interface principale répond avec le thème
                        barre::envoyer_etat(app);
                    }
                    "barre-deplacer" => barre::deplacer(app),
                    "barre-etat" => barre::envoyer_etat(app),
                    "barre-capturer" => en_fond(app, fenetre, |a, _| fenetres::capturer_pour_mise_a_jour(&a.app())),
                    "barre-compagnon" => fenetres::restaurer_principale(app),
                    "barre-fermer" => barre::fermer(app),
                    _ => {}
                }
            }
        } else if fenetre == "chasse" && msg.starts_with("indice-") {
            if let Some(theme) = msg.strip_prefix("indice-basculer:") {
                indice::basculer(app, &fenetres::theme_de(theme));
            } else if let Some(t) = msg.strip_prefix("indice-touche:") {
                indice::changer_touche(app, t);
            } else if msg == "indice-etat" {
                indice::envoyer_etat(app);
            }
        } else if fenetre == "indice" {
            if let Some(h) = msg.strip_prefix("indice-hauteur:").and_then(|h| h.parse::<f64>().ok()) {
                indice::hauteur(app, h);
            } else if let Some(c) = msg.strip_prefix("indice-copier:") {
                indice::copier(app, c);
            } else if let Some(action) = msg.strip_prefix("indice-rapport:").filter(|a| a.len() < 2000 && serde_json::from_str::<serde_json::Value>(a).is_ok()) {
                self.envoyer("main", format!(r#"{{"type":"outil-action","a":{action}}}"#)); // proposer un indice absent des données
            } else {
                match msg {
                    "indice-pret" => indice::envoyer_etat(app),
                    "indice-lire" => en_fond(app, fenetre, |a, _| indice::lire(&a.app())),
                    "indice-jeu" => indice::rendre_la_main(app),
                    "indice-fermer" => indice::fermer(app),
                    "indice-deplacer" => {
                        indice::deplacer(app);
                        let app = app.clone();
                        std::thread::spawn(move || {
                            std::thread::sleep(std::time::Duration::from_millis(1500));
                            fenetres::memoriser_position(&app, "indice");
                        });
                    }
                    _ => {}
                }
            }
        } else if fenetre == "pastille" {
            match msg {
                "pastille-deplacer" => {
                    if let Some(f) = fenetres::fenetre(app, "pastille") {
                        let _ = f.start_dragging();
                    }
                    let app = app.clone();
                    std::thread::spawn(move || {
                        std::thread::sleep(std::time::Duration::from_millis(1500));
                        fenetres::memoriser_position(&app, "pastille");
                    });
                }
                "pastille-capturer" => {
                    if self.capture_stuff.swap(false, Ordering::SeqCst) {
                        en_fond(app, fenetre, |a, _| fenetres::capturer_pour_stuff(&a.app()));
                    } else {
                        en_fond(app, fenetre, |a, _| fenetres::capturer_pour_mise_a_jour(&a.app()));
                    }
                }
                "pastille-fermer" => fenetres::fermer_pastille(app, true),
                _ => {}
            }
        } else if (fenetre == "trous" || hud::combat(fenetre).is_some()) && msg.starts_with("hud-") {
            if let Some(json) = msg.strip_prefix("hud-etat:") {
                if let Err(e) = hud::afficher(app, fenetre, json) {
                    self.journaliser(&format!("Impossible d'afficher le chemin sur le jeu : {e}"));
                }
            } else if msg == "hud-cacher" {
                hud::masquer(app, fenetre);
            } else if msg == "hud-recentrer" {
                hud::recentrer(app);
            } else if let Some(p) = msg.strip_prefix("hud-bouger:") {
                hud::bouger(app, p);
            } else if let Some(t) = msg.strip_prefix("hud-touches:").filter(|_| hud::combat(fenetre).is_some() && hud::maitre() == fenetre) {
                hud::regler_touches(app, t);
            }
        } else if fenetre == "hud" && msg != "hud-pret" {
            if msg == "hud-deplacer" {
                if let Some(f) = fenetres::fenetre(app, "hud") {
                    let _ = f.start_dragging();
                }
            } else if let Some(l) = msg.strip_prefix("hud-taille:") {
                hud::taille(app, l);
            } else if let Some(z) = msg.strip_prefix("hud-panneau:") {
                hud::panneau(z);
            } else if msg == "hud-fini" {
                self.envoyer(hud::maitre(), r#"{"type":"hud-fini"}"#);
            } else if let Some(c) = msg.strip_prefix("hud-clic:").and_then(|c| c.parse::<u16>().ok()).filter(|c| *c < 560) {
                self.envoyer(hud::maitre(), format!(r#"{{"type":"hud-clic","c":{c}}}"#));
            } else if let Some(a) = msg.strip_prefix("hud-action:").filter(|a| a.len() < 60 && a.chars().all(|c| c.is_ascii_alphanumeric() || c == ':')) {
                self.envoyer(hud::maitre(), format!(r#"{{"type":"hud-action","a":"{a}"}}"#));
            }
        } else if fenetre == "guide" && msg != "guide-pret" {
            if msg == "guide-deplacer" {
                if let Some(f) = fenetres::fenetre(app, "guide") {
                    let _ = f.start_dragging();
                }
                let app = app.clone();
                std::thread::spawn(move || {
                    std::thread::sleep(std::time::Duration::from_millis(1500));
                    fenetres::memoriser_position(&app, "guide");
                });
            } else if msg == "guide-fermer" {
                fenetres::masquer_annexe(app, "guide");
                barre::envoyer_etat(app);
            } else if let Some(h) = msg.strip_prefix("guide-hauteur:").and_then(|h| h.parse::<f64>().ok()) {
                fenetres::hauteur_guide(app, h);
            } else if let Some(param) = msg.strip_prefix("lien-site:") {
                ouvrir_site(param); // guide de la quête (Dofus pour les Noobs), dans le navigateur
            } else if let Some(a) = msg.strip_prefix("guide-action:").filter(|a| matches!(*a, "fait" | "prec" | "suiv" | "autre" | "annuler" | "niveau" | "quete" | "tout" | "solution" | "sz-suivante") || a.strip_prefix("coche:").or_else(|| a.strip_prefix("passage:")).or_else(|| a.strip_prefix("histo:")).or_else(|| a.strip_prefix("sdonjon:")).is_some_and(|n| !n.is_empty() && n.chars().all(|c| c.is_ascii_digit())) || a.strip_prefix("equipe:").is_some_and(|n| !n.is_empty() && n.chars().all(|c| c.is_ascii_digit() || c == ':' || c == ','))) {
                if a == "niveau" {
                    fenetres::restaurer_principale(app);
                }
                self.envoyer("main", format!(r#"{{"type":"guide-action","a":"{a}"}}"#));
            }
        } else if let Some(v) = msg.strip_prefix("confirmer-reponse:") {
            fenetres::repondre_confirmation(app, v == "1");
        } else if msg == "solution-pret" || msg == "outil-pret" || msg == "guide-pret" || msg == "hud-pret" {
            let charge = {
                let mut annexes = self.annexes.lock().unwrap();
                let entree = annexes.entry(fenetre.to_string()).or_insert((String::new(), false));
                entree.1 = true;
                entree.0.clone()
            };
            if !charge.is_empty() {
                self.envoyer(fenetre, charge);
            }
        } else if let Some(titre) = msg.strip_prefix("solution-titre:") {
            let titre = titre.split_whitespace().collect::<Vec<_>>().join(" ");
            if let Some(f) = fenetres::fenetre(app, fenetre) {
                let _ = f.set_title(&if titre.is_empty() { "Compagnon - Solution de quête".to_string() } else { format!("Compagnon - Solution de quête - {titre}") });
            }
        } else if let Some(param) = msg.strip_prefix("lien-site:") {
            ouvrir_site(param);
        } else if let Some(v) = msg.strip_prefix("solution-valider:") {
            if let Some((id, fait)) = v.split_once(':') {
                if !id.is_empty() && id.chars().all(|c| c.is_ascii_digit()) && (fait == "0" || fait == "1") {
                    self.envoyer("main", format!(r#"{{"type":"solution-valider","id":{id},"fait":{}}}"#, fait == "1"));
                }
            }
        } else if let Some(action) = msg.strip_prefix("outil-action:") {
            // l'action est un objet JSON écrit par notre propre page : vérifiée puis transmise à l'interface principale
            if action.starts_with('{') && serde_json::from_str::<serde_json::Value>(action).is_ok() {
                self.envoyer("main", format!(r#"{{"type":"outil-action","a":{action}}}"#));
            }
        } else {
            self.journaliser(&format!("Version Tauri : message inconnu de la fenêtre {fenetre} « {} »", debut(msg, 40)));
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
    barre::appliquer_taille(&appli.app(), &fenetre);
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
    // La fenêtre principale fait le travail de la petite fenêtre posée sur le jeu : sans ces options, WebView2 la ralentit
    // dès que le jeu la recouvre ou qu'elle est réduite.
    let options = std::env::var("WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS").unwrap_or_default();
    std::env::set_var(
        "WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS",
        format!("{options} --disable-renderer-backgrounding --disable-backgrounding-occluded-windows --disable-background-timer-throttling --autoplay-policy=no-user-gesture-required").trim(),
    );
    tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_clipboard_manager::init())
        .plugin(
            tauri_plugin_global_shortcut::Builder::new()
                .with_handler(|app, touche, e| {
                    if e.state() == tauri_plugin_global_shortcut::ShortcutState::Pressed && !hud::touche_appuyee(app, touche) && !indice::touche_appuyee(app, touche) && !hdv::touche_appuyee(app, touche) && !inviter::touche_appuyee(app, touche) {
                        let app = app.clone();
                        std::thread::spawn(move || barre::basculer(&app)); // une fenêtre ne peut pas être créée depuis ce rappel
                    }
                })
                .build(),
        )
        .plugin(tauri_plugin_updater::Builder::new().build())
        .on_window_event(|fenetre, evenement| {
            if let tauri::WindowEvent::CloseRequested { api, .. } = evenement {
                fenetres::fermeture_demandee(fenetre, api);
            }
        })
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
            // indices de chasse gardés par les anciennes versions : les données du jeu les remplacent
            let _ = std::fs::remove_file(chemins.data.join("chasses.json"));
            let sans_progression = !chemins.etat.exists();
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
                base: base::Base::nouvelle(chemins.data.join("base"), reseau::client()),
                chemins,
                assets: assets.clone(),
                http: reseau::client(),
                canaux: Mutex::new(HashMap::new()),
                reduire_zone: Mutex::new(reduire),
                import_en_cours: AtomicBool::new(false),
                images_en_cours: AtomicBool::new(false),
                annexes: Mutex::new(HashMap::new()),
                notifs: Mutex::new(Vec::new()),
                compteur_notifs: AtomicUsize::new(0),
                prevenu_zone: AtomicBool::new(false),
                suivi_actif: AtomicBool::new(false),
                capture_stuff: AtomicBool::new(false),
                handle: app.handle().clone(),
            });
            // fond de la fenêtre principale avant l'affichage de la page : couleur du thème choisi (avant, marron pour tous)
            if let Some(f) = app.get_webview_window("main") {
                let _ = f.set_background_color(Some(fenetres::fond_theme(&fenetres::theme_courant(app.handle()))));
            }
            fenetres::creer_icone_zone(app.handle())?;
            // filet de sécurité : la fenêtre principale, cachée au lancement, s'affiche même si la page ne demande jamais ses données
            {
                let app = app.handle().clone();
                std::thread::spawn(move || {
                    std::thread::sleep(std::time::Duration::from_secs(8));
                    fenetres::montrer_principale(&app);
                });
            }
            if sans_progression {
                mise_a_jour::proposer_reprise(app.handle());
            }
            if let Err(e) = barre::activer_raccourci(app.handle(), &barre::raccourci(app.handle())) {
                app.state::<Appli>().journaliser(&format!("Raccourci de la recherche non activé : {e}"));
            }
            hdv::declarer_touche(app.handle());
            if reglage(&ini, "barre", "actif", "0") == "1" {
                let app = app.handle().clone();
                std::thread::spawn(move || {
                    std::thread::sleep(std::time::Duration::from_millis(2500));
                    barre::ouvrir(&app);
                });
            }
            if reglage(&ini, "pastille", "actif", "0") == "1" {
                let app = app.handle().clone();
                std::thread::spawn(move || {
                    std::thread::sleep(std::time::Duration::from_millis(2500));
                    fenetres::ouvrir_pastille(&app);
                });
            }
            // portraits des classes en meilleure qualité, si le jeu est installé sur ce PC
            let (poignee, dossier) = (app.handle().clone(), assets.clone());
            std::thread::spawn(move || match jeu::preparer(&dossier, None) {
                Ok(0) => {}
                Ok(n) => poignee.state::<Appli>().journaliser(&format!("Portraits des classes lus dans le jeu : {n}")),
                Err(raison) => poignee.state::<Appli>().journaliser(&format!("Portraits des classes : {raison}")),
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

/// Lecteur de musique de l'accueil : `[perso] musique = oui` dans reglages.ini (case dans Paramètres → Apparence, désactivé par défaut)
fn musique_active(ini: &ini::Ini) -> bool {
    matches!(reglage(ini, "perso", "musique", "non").trim().to_lowercase().as_str(), "oui" | "1" | "true")
}
