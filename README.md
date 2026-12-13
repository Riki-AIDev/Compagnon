# Compagnon

Assistant personnel de suivi de progression pour **Dofus Unity**, sous Windows.

Compagnon ne touche pas au jeu : il ne lit pas sa mémoire, n'intercepte pas ses communications, n'automatise aucune action et ne surveille pas l'écran. C'est un carnet de bord qui s'ouvre à côté du jeu.

![Accueil de Compagnon](docs/accueil.png)

## Fonctions

- Journal et objectifs, Almanax du jour
- Groupe et suivi par personnage
- Donjons : solutions et succès
- Quêtes : encyclopédie, avis, quêtes répétables
- Chasse au trésor (fenêtre détachable)
- Atelier : recettes de métiers, liste de craft, ressources
- Montée de métier : calcul du parcours de craft ou de récolte le plus économique
- Sauvegardes quotidiennes automatiques, thèmes, présentation guidée

Les données du jeu (donjons, quêtes, recettes, images) sont téléchargées depuis l'API publique de [DofusDB](https://dofusdb.fr) au premier lancement, puis gardées sur le PC.

## Installation

1. Ouvre la page des [versions publiées](https://github.com/Riki-AIDev/Compagnon/releases/latest).
2. Télécharge le fichier `Compagnon_…_x64-setup.exe` et lance-le. L'installation ne demande pas de droits administrateur.
3. Lance Compagnon depuis le menu Démarrer.

Windows peut afficher « Windows a protégé votre ordinateur » : l'installateur n'est pas signé par un éditeur reconnu (c'est payant). Clique sur **Informations complémentaires**, puis **Exécuter quand même**.

Au premier lancement, Compagnon télécharge les données du jeu (environ une minute). Si tu utilisais l'ancienne version (avec AutoHotkey), il te propose de choisir son dossier pour reprendre ta progression ; l'ancien dossier n'est pas modifié.

Ta progression, tes réglages et les images téléchargées sont rangés dans `%APPDATA%\Compagnon`.

Les visuels du jeu ne sont pas fournis : l'Assistant et les classes s'affichent avec un médaillon neutre. Pour les personnaliser, dépose tes propres images de classe dans `%APPDATA%\Compagnon\assets\classes\` (noms attendus : `feca.png`, `iop.png`, `cra.png`…, voir `assets/classes/LISEZ-MOI.txt`), et le portrait de l’Assistant dans `%APPDATA%\Compagnon\assets\assistant.png`.

## Mise à jour

Compagnon vérifie au démarrage si une nouvelle version est publiée et te propose de l'installer. Rien n'est installé sans ton accord, et ta progression est conservée.

## Organisation

```
src-tauri/    programme (Rust, Tauri) : fenêtres, fichiers, téléchargements, capture et lecture de texte
ui/           interface (HTML, CSS, JavaScript)
Journal.ahk   ancienne version (AutoHotkey), gardée pour référence
```

Pour compiler soi-même : [Rust](https://rustup.rs), [Node.js](https://nodejs.org) et les outils C++ de Visual Studio, puis `npm install` et `npm run build`.

## Questions et contact

Une question, un bug, une idée ? Rejoins le [Discord de Compagnon](https://discord.gg/T7efGxZDBZ).

## Crédits

- [Tauri](https://tauri.app)
- [WebView2.ahk, Promise.ahk, ComVar.ahk](https://github.com/thqby/ahk2_lib) par thqby (ancienne version)
- [OCR.ahk](https://github.com/Descolada/OCR) par Descolada (ancienne version)
- Données du jeu : [DofusDB](https://dofusdb.fr)
- Univers, noms, illustrations des classes et visuels du jeu : © [Ankama](https://www.ankama.com). Les visuels visibles sur la capture d'écran appartiennent à Ankama.

Dofus est une marque d'Ankama. Compagnon est un projet de fan indépendant, sans lien avec Ankama ni approuvé par Ankama.

## Licence

MIT, voir [LICENSE](LICENSE).
