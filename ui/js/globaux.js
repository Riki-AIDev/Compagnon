/* Liaison entre les modules et la fenêtre principale : ses scripts numérotés (01 à 48) ne sont pas encore des modules et lisent ces noms
   comme des variables globales. Pour convertir un de ces scripts : lui faire importer directement ce dont il a besoin, puis retirer d'ici
   ce que plus aucun script classique n'utilise. Un nouveau fichier s'écrit directement en module. */
import { RACINE_ASSETS, el, norm, boutonCoord, copierTexte, texteGras, liensQuete } from "./commun.js";
import { ICONES, icone } from "./icones.js";
import { OUTILS_DONNEES } from "./donnees-outils.js";
import { GUIDES_QUETES } from "./donnees-guides.js";
import { ALIGN_OBJETS, ALIGN_DONJONS } from "./donnees-alignement.js";
import { ECHANGE } from "./echange-moteur.js";
import { CircuitsRecolte } from "./circuits-moteur.js";

Object.assign(window, {
  RACINE_ASSETS, el, norm, boutonCoord, copierTexte, texteGras, liensQuete, ICONES, icone,
  OUTILS_DONNEES, GUIDES_QUETES, ALIGN_OBJETS, ALIGN_DONJONS, ECHANGE, CircuitsRecolte
});
