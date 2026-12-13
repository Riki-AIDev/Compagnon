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

1. Installer [AutoHotkey v2](https://www.autohotkey.com/) (version 2.0 ou plus récente).
2. Télécharger ce dépôt (bouton **Code → Download ZIP**) et le décompresser où tu veux.
3. Lancer `Journal.ahk` par un double-clic.

Le runtime Microsoft Edge WebView2, nécessaire à l'affichage, est déjà présent sur Windows 10 et 11 à jour.

Au premier lancement, Compagnon crée le dossier `data/` (ta progression et tes réglages) et télécharge les données du jeu, ce qui prend environ une minute.

Les visuels du jeu ne sont pas fournis : l'Assistant et les classes s'affichent avec un médaillon neutre. Pour les personnaliser, dépose tes propres images de classe dans `assets/classes/` (voir le fichier `LISEZ-MOI.txt` de ce dossier).

## Mise à jour

Remplace les fichiers du programme par ceux de la nouvelle version **sans toucher** aux dossiers `data/` et `assets/` : ta progression et les images déjà téléchargées sont conservées.

## Organisation

```
Journal.ahk   script principal : fenêtres, fichiers, téléchargements
ui/           interface (HTML, CSS, JavaScript)
lib/          bibliothèques AutoHotkey tierces
data/         ta progression (créé au lancement, jamais publié)
assets/       images téléchargées (créé au lancement, jamais publié)
```

## Questions et contact

Une question, un bug, une idée ? Rejoins le [Discord de Compagnon](https://discord.gg/T7efGxZDBZ).

## Crédits

- [WebView2.ahk, Promise.ahk, ComVar.ahk](https://github.com/thqby/ahk2_lib) par thqby
- [OCR.ahk](https://github.com/Descolada/OCR) par Descolada
- Données du jeu : [DofusDB](https://dofusdb.fr)
- Univers, noms, illustrations des classes et visuels du jeu : © [Ankama](https://www.ankama.com). Les visuels visibles sur la capture d'écran appartiennent à Ankama.

Dofus est une marque d'Ankama. Compagnon est un projet de fan indépendant, sans lien avec Ankama ni approuvé par Ankama.

## Licence

MIT, voir [LICENSE](LICENSE).
