# Compagnon

Assistant personnel de suivi de progression pour **Dofus Unity**, sous Windows.

**[Découvrir et télécharger Compagnon](https://riki-aidev.github.io/Compagnon/)**

Compagnon ne touche pas au jeu : il ne lit pas sa mémoire, n'intercepte pas ses communications, n'automatise aucune action et ne surveille pas l'écran. Quand il lit quelque chose à l'écran (niveaux, indice de chasse, prix), c'est une seule image, prise à ta demande. C'est un carnet de bord qui s'ouvre à côté du jeu.

![Accueil de Compagnon](docs/accueil.png)

## Fonctions

- Assistant : conseille quoi faire selon ton but, ton niveau et la taille du groupe, en disant pourquoi, ou t’aide à vider une zone ; petite fenêtre à garder sur le jeu
- Journal et objectifs, Almanax du jour, historique des activités
- Missions de guilde : liste de la semaine lue sur capture, partagée par un code
- Suivi transparent sur le jeu : objectifs, missions et quêtes choisis
- Groupe et suivi par personnage ; commandes « /invite » de tes personnages connectés, à copier une par une
- Donjons : succès à cocher (Duo et Trio compris), conseils tirés des sorts des monstres, succès réalisables dans un même combat
- Quêtes : solutions détaillées, avec objets à préparer, chemins et dialogues
- Recherche posée sur le jeu : fiches et solutions sans quitter Dofus
- Classes : sorts, variantes et effets
- Équipement (exos, forgemagie par objet, panoplies, recherche d’un stuff complet selon tes éléments et tes PA/PM), forgemagie, niveaux et XP
- Élevage : tutoriel, calculateurs, minuteurs d'enclos avec sonnerie, monture visée, affichage sur le jeu
- Prix en hôtel de vente : lecture à la demande de la liste affichée, prix moins 1 kama à copier
- Carte du monde dessinée, ressources et circuits de récolte
- Encyclopédie : monstres, donjons, équipements, panoplies, objets, succès, toutes les quêtes (aussi celles hors succès), feuille de route des Dofus
- Quêtes d'alignement : étapes de Bonta et de Brâkmar, objets à apporter
- Échanges d'archimonstres : un stand par joueur, annonces entre joueurs du même serveur, envoyées seulement si tu les publies (pseudo, serveur, archimonstres ; 14 jours au plus dans l'application, aussi postées sur le Discord)
- Chasse au trésor (fenêtre détachable, bouton à poser sur le jeu)
- Atelier : recettes de métiers, liste de craft, ressources
- Montée de métier : calcul du parcours de craft ou de récolte le plus économique
- Sauvegardes quotidiennes automatiques, thèmes, présentation guidée

Les données du jeu (donjons, quêtes, recettes, images) viennent des fichiers du jeu publiés par [dofusdude](https://github.com/dofusdude/dofus3-main) ; elles sont téléchargées au premier lancement, puis gardées sur le PC.

## Installation

1. Ouvre la [page de Compagnon](https://riki-aidev.github.io/Compagnon/) et clique sur **Télécharger pour Windows**.
2. Lance le fichier téléchargé (`Compagnon_…_x64-setup.exe`). L'installation ne demande pas de droits administrateur.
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
relais/       liste commune des échanges et ateliers partagés (Cloudflare Worker)
tests/        tests de l'interface et des calculs
```

Dans `ui/js`, les moteurs de calcul, les données et les petites fenêtres (`pages/`) sont des modules. Les fichiers numérotés de la fenêtre principale sont encore des scripts classiques, chargés dans l'ordre de `index.html` ; `globaux.js` leur donne accès aux modules.

Avant d'envoyer une modification : `npm run lint` (erreurs et code mort) et `npm test`.

Pour compiler soi-même : [Rust](https://rustup.rs), [Node.js](https://nodejs.org) et les outils C++ de Visual Studio, puis `npm install` et `npm run build`.

## Questions et contact

Une question, un bug, une idée ? Rejoins le [Discord de Compagnon](https://discord.gg/T7efGxZDBZ).

## Crédits

- [Tauri](https://tauri.app)
- Données et images du jeu, Almanax : [dofusdude](https://github.com/dofusdude/dofus3-main) (GPL-3.0)
- Points de récolte, zaaps et indices de chasse au trésor : lus dans les cartes du jeu (dossier `donnees/`) ; les dessins des indices ont été reconnus un par un pour Compagnon
- Guides de quêtes : [Dofus pour les Noobs](https://www.dofuspourlesnoobs.com), ouverts dans le navigateur depuis l'application ; leurs listes ont servi à recouper les objets à apporter des quêtes d'alignement. Merci à eux !
- Chemins vers les cartes cachées des quêtes : calculés avec le plan des déplacements de [Dofus-Batteries-Included](https://github.com/Dofus-Batteries-Included/DDC)
- Univers, noms, illustrations des classes et visuels du jeu : © [Ankama](https://www.ankama.com). Les visuels visibles sur la capture d'écran appartiennent à Ankama.

Dofus est une marque d'Ankama. Compagnon est un projet de fan indépendant, sans lien avec Ankama ni approuvé par Ankama.

## Licence

MIT, voir [LICENSE](LICENSE).
