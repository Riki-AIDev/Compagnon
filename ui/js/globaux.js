/* Liaison entre les modules et la fenêtre principale : ses scripts numérotés (01 à 54) ne sont pas encore des modules et lisent ces noms
   comme des variables globales. Pour convertir un de ces scripts : lui faire importer directement ce dont il a besoin, puis retirer d'ici
   ce que plus aucun script classique n'utilise. Un nouveau fichier s'écrit directement en module. */
import { RACINE_ASSETS, el, norm, boutonCoord, copierTexte, texteGras, liensQuete } from "./commun.js";
import { ICONES, icone } from "./icones.js";
import { OUTILS_DONNEES } from "./donnees-outils.js";
import { GUIDES_QUETES } from "./donnees-guides.js";
import { ALIGN_OBJETS, ALIGN_DONJONS } from "./donnees-alignement.js";
import { ECHANGE } from "./echange-moteur.js";
import { CircuitsRecolte } from "./circuits-moteur.js";
import { Elevage } from "./elevage-moteur.js";
import { MONTURES, MONTURES_EFFETS, MONTURES_SUCCES } from "./donnees-montures.js";
import { Niveaux } from "./niveaux-moteur.js";
import { Classes } from "./classes-moteur.js";
import { LIGNEES } from "./donnees-lignees.js";
import { SuccesEnsemble } from "./succes-ensemble.js";
import { CONSEILS_DONJONS } from "./donnees-conseils-donjons.js";
import { Passages } from "./passages-moteur.js";
import { PASSAGES_LIVRES } from "./donnees-passages.js";
import { CHEMINS_QUETES } from "./donnees-chemins-quetes.js";
import { EVENEMENTS, EVENEMENTS_DATES, Evenements } from "./donnees-evenements.js";
import { AssistantMoteur } from "./assistant-moteur.js";
import { ConditionsQuete } from "./conditions-moteur.js";
import { MISSIONS, MISSIONS_CATS, MISSIONS_RANGS } from "./donnees-missions.js";
import { CodeMissions, LectureMissions } from "./missions-moteur.js";
import { RAPPORT } from "./rapport-moteur.js";
import { NOMS_INDICES } from "./donnees-indices.js";
import { Loterie } from "./loterie-moteur.js";
import { Equipement } from "./equipement-moteur.js";
import { RechercheEquipement } from "./recherche-equipement-moteur.js";
import { LOTERIE } from "./donnees-loterie.js";

Object.assign(window, {
  RACINE_ASSETS, el, norm, boutonCoord, copierTexte, texteGras, liensQuete, ICONES, icone,
  OUTILS_DONNEES, GUIDES_QUETES, ALIGN_OBJETS, ALIGN_DONJONS, ECHANGE, CircuitsRecolte,
  Elevage, MONTURES, MONTURES_EFFETS, MONTURES_SUCCES, Passages, PASSAGES_LIVRES, Loterie, LOTERIE, Niveaux, Classes, LIGNEES, CONSEILS_DONJONS, ConditionsQuete, SuccesEnsemble, CHEMINS_QUETES, AssistantMoteur, EVENEMENTS, EVENEMENTS_DATES, Evenements, MISSIONS, MISSIONS_CATS, MISSIONS_RANGS, CodeMissions, LectureMissions, RAPPORT, NOMS_INDICES, Equipement, RechercheEquipement
});
