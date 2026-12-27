/* Objets à apporter et donjons des quêtes d'alignement, là où les données du jeu sont incomplètes : elles ne connaissent ni les objets demandés dans les dialogues, ni ceux à réunir
   pour fabriquer un objet de quête, et comptent parfois deux fois une même remise. Recoupé le 2026-12-16 avec le guide Dofus pour les Noobs.
   Niveau d'alignement atteint : [[objet, quantité, précision], …]. La liste remplace celle des données ; objet 0 = n'importe lequel, nommé par la précision. */
export const ALIGN_OBJETS = {
  bontarien: {
    1: [[44, 10]],      // Épée de Boisaille
    6: [[1895, 1]],      // Bière du Feubuk
    11: [[140, 10], [749, 1]],      // Bâton de Boisaille, Bakélélite
    18: [[30328, 1]],      // Ticket de la Foire du Trool
    20: [[153, 1]],      // Pelle de Boisaille
    26: [[1773, 5], [1732, 1], [1734, 3], [2150, 10, "si tu suis Danathor"], [17134, 5, "si tu ne suis pas Danathor"]],      // Bout de Blop Reinette, Bol, Cerise, Graine de Scorbute, Viande Avariée
    28: [],      // rien : l'objet s'obtient pendant la quête
    35: [[393, 1]],      // Gland
    43: [[9935, 1, "à garder"]],      // Corde d'escalade
    45: [[16495, 5], [9935, 1, "à garder"]],      // Planche à Pâtisserie, Corde d'escalade
    53: [[388, 4], [387, 2], [2044, 1], [1815, 1], [33380, 1], [0, 1, "Un slip, à garder"]],      // Poils d'Arakne Malade, Défense du Sanglier, Bière du Chabrûlé, Aile de Raie, Philtre d'Amour, slip
    54: [[1498, 1], [16488, 6], [1334, 1], [6457, 1], [8800, 2]],      // Souvenir d'Enutrof, Bois de Noisetier, Blague de Soufre, Kriptonite, Étoffe Zoth
    57: [[16496, 5], [6458, 3], [642, 1], [8780, 5]],      // Planche de Gravure, Kobalite, Cocon de Ver à Soie, Sépale de Nerbe
    59: [[1456, 2], [1457, 2], [519, 1], [1652, 1], [463, 1]],      // Ailes de Scarafeuille Blanc, Ailes de Scarafeuille Rouge, Poudre de Perlinpainpain, Patte d'Arakne Majeure, Ambre
    62: [[6764, 1, "à garder"], [9968, 1]],      // Fourbacoiffe, Bouteille de Gloutoburg
    63: [[602, 12], [1764, 3], [1736, 2], [1974, 4], [11313, 1], [1734, 10], [6764, 1, "à garder"], [9968, 1]],      // Requin Marteau-Faucille, Bâton de Crabe, Citron, Feuille de salace, Huile de Fantimonier, Cerise, Fourbacoiffe, Bouteille de Gloutoburg
    64: [[9935, 1, "à garder"]],      // Corde d'escalade
    65: [[7301, 5], [2287, 5], [8756, 3], [7304, 1], [643, 1], [1686, 1], [1689, 1], [14474, 3], [16465, 30]],      // Étoffe de Kurookin, Concombre, Duvet du Kilibriss, Étoffe de Firefoux, Fil de Soie, Teinture Magique de Rougeur, Teinture Magique Orange, Sang de Wabbit Garou, Lotte
    68: [[9968, 1], [6764, 1, "à garder"]],      // Bouteille de Gloutoburg, Fourbacoiffe
    69: [[1335, 5], [311, 10], [7059, 10], [519, 4], [472, 2], [1337, 4]],      // Potion de Crachin, Eau Potable, Graine de Pandouille, Poudre de Perlinpainpain, Bois de Charme, Potion de Courant d'Air
    72: [[1439, 1], [2358, 80], [746, 3]],      // Mauvaise Pioche, Bois de Bombu, Ébonite
    76: [[2252, 1], [1986, 10], [276, 1], [313, 35], [16454, 35], [11337, 1], [11339, 10]],      // Dent en Or de Craqueleur, Poudre Temporelle, Pièce du Trésor du Badoul, Or, Maïs, Cuir de Maho Givrefoux, Laine de Yokaï Givrefoux
    77: [[9689, 4]],      // Énorme pierre d'âme
    78: [[16415, 5], [1737, 5], [9935, 1, "à garder"]],      // Larme d'Eniripsa, Pain des Champs, Corde d'escalade
    79: [[16497, 1], [7035, 1]],      // Planche à Pain, Pyrute
    80: [[7035, 2], [426, 20], [884, 20], [13741, 1], [11890, 2]],      // Pyrute, Fibre de Chanvre, Cuir de Bouftou Noir, Caleçon Brun, Volve de Fongeur
    84: [[7035, 1], [7026, 1], [16389, 15], [1339, 1]],      // Pyrute, Aigue-Marine, Mandragore, Clochettes
    85: [[11893, 2], [11890, 3], [16389, 35], [14635, 2], [7033, 10], [1334, 1]],      // Lamelle de Mérulette, Volve de Fongeur, Mandragore, Pépite, Dolomite, Blague de Soufre
    88: [[16456, 7], [2331, 5], [1978, 5], [17156, 1], [311, 1], [351, 1], [1977, 5]],      // Millet, Aubergine, Mesure de Poivre, Viande Gâtée, Eau Potable, Bière d'Amakna, Épices
    89: [[15455, 1], [15454, 1], [11928, 1], [466, 1]],      // Venin d'Éperfide, Pince de Lucrane, Oreille de Blérice, Saphir
    90: [[15533, 1]],      // Rossignol
    95: [[18836, 1]],      // Breuvage d'Erazal
  },
  brakmarien: {
    1: [[97, 10]],      // Dagues de Boisaille
    2: [[2044, 1]],      // Bière du Chabrûlé
    8: [[2044, 1]],      // Bière du Chabrûlé
    17: [[1777, 1], [1773, 1], [1775, 1], [1770, 1]],      // Bout de Blop Indigo, Bout de Blop Reinette, Bout de Blop Griotte, Bout de Blop Coco
    20: [[153, 1]],      // Pelle de Boisaille
    21: [],      // rien : l'objet s'obtient pendant la quête
    43: [[9935, 1, "à garder"]],      // Corde d'escalade
    46: [[1333, 1], [1337, 1], [1338, 1], [9941, 1], [7032, 50]],      // Potion d'Étincelle, Potion de Courant d'Air, Potion de Secousse, Nacre, Silicate
    48: [[14479, 3], [387, 45], [16149, 9]],      // Cawotte Transgénique, Défense du Sanglier, Œil d'Abrakne
    50: [[757, 20], [2436, 20], [369, 20], [580, 30], [311, 30], [8058, 3], [9686, 3]],      // Gelée Bleuet, Gelée Citron, Gelée à la Menthe, Potion Ghetto Raide, Eau Potable, Cubitus de Momie Koalak, Petite pierre d'âme
    52: [[2087, 10]],      // Bière de la Bagrutte
    54: [[420, 10]],      // Ficelle en Lin
    62: [[6764, 1, "à garder"], [2632, 1], [1974, 10], [7045, 5]],      // Fourbacoiffe, Glouto Rhum, Feuille de salace, Pandaburg
    63: [[602, 12], [1764, 3], [1736, 2], [1974, 4], [11313, 1], [2151, 1]],      // Requin Marteau-Faucille, Bâton de Crabe, Citron, Feuille de salace, Huile de Fantimonier, Blopisier empoisonné
    64: [[9935, 1, "à garder"]],      // Corde d'escalade
    65: [[9974, 1], [9972, 1], [16496, 1], [8784, 1], [7294, 5], [305, 3], [6458, 1], [8766, 3], [2574, 1], [8682, 1]],      // Tailladeuse de Manche, Marteau de Forgeur de Grattoir, Planche de Gravure, Talon d'achille de l'Abrakleur sombre, Poils de Pétartifoux, Dent de Wabbit, Kobalite, Plume de fesse du Kido, Crinière de Scélérat Strubien, Peau de Mob l'Éponge
    68: [[2528, 10], [9983, 1], [9982, 1], [9980, 1], [9979, 1]],      // Ongle de Kanigrou, Pain Phecte, Salade Houbée, Plat de Gravette, Philtre de Longévité
    69: [[9968, 1], [6764, 1, "à garder"]],      // Bouteille de Gloutoburg, Fourbacoiffe
    71: [[17154, 1], [16467, 7], [313, 7], [7016, 6]],      // Viande Maigre, Morue, Or, Bois de Bambou Sombre
    72: [[16454, 70], [11335, 1], [11337, 1], [15722, 5], [7036, 5], [16497, 5], [420, 10], [11948, 1], [2060, 5], [312, 10]],      // Maïs, Patte de Soryo Givrefoux, Cuir de Maho Givrefoux, Dent de Trezz, Rutile, Planche à Pain, Ficelle en Lin, Cornée de Kami Givrefoux, Patte de Corbac, Fer
    73: [[1333, 3], [16459, 1], [11880, 5], [7035, 1]],      // Potion d'Étincelle, Substrat de Forêt vierge, Malléole de Yomi Givrefoux, Pyrute
    74: [[1692, 1], [16154, 1], [16150, 1], [1612, 1]],      // Teinture Magique Sombre, Écorce d'Abrakne Sombre, Racine d'Abraknyde Vénérable, Racine d'Abraknyde Sombre
    75: [[1337, 5], [16467, 35], [11338, 2], [519, 10], [1986, 10], [16387, 35], [17060, 3]],      // Potion de Courant d'Air, Morue, Laine de Maho Givrefoux, Poudre de Perlinpainpain, Poudre Temporelle, Belladone, Potion de Vieillesse
    77: [[399, 10], [1333, 1]],      // Huile de Sésame, Potion d'Étincelle
    78: [[7925, 35], [7016, 35], [746, 5], [7036, 5], [16481, 5], [15724, 1], [11338, 1], [1461, 10]],      // Bois de Kaliptus, Bois de Bambou Sombre, Ébonite, Rutile, Estouffade de Morue, Pagne de Trantroa, Laine de Maho Givrefoux, Poison cinglant
    80: [[7035, 2], [426, 20], [884, 20], [13741, 1], [11890, 2]],      // Pyrute, Fibre de Chanvre, Cuir de Bouftou Noir, Caleçon Brun, Volve de Fongeur
    83: [[15990, 1], [7033, 14], [470, 14], [16389, 14]],      // Baguette Rikiki, Dolomite, Bois d'Orme, Mandragore
    84: [[1334, 1], [7028, 1], [7035, 1], [16389, 15]],      // Blague de Soufre, Agathe, Pyrute, Mandragore
    85: [[11893, 2], [11890, 3], [16389, 35], [14635, 2], [7033, 10], [1334, 1]],      // Lamelle de Mérulette, Volve de Fongeur, Mandragore, Pépite, Dolomite, Blague de Soufre
    88: [[311, 1], [16389, 7], [17156, 1], [1975, 5], [6671, 5], [1730, 5]],      // Eau Potable, Mandragore, Viande Gâtée, Oignon, Haricot, Mesure de sel
    89: [[10272, 1], [9935, 1, "à garder"], [15533, 1], [467, 1], [11919, 1], [15455, 1], [15454, 1]],      // Masque à Zag, Corde d'escalade, Rossignol, Rubis, Œil de Fleuro, Venin d'Éperfide, Pince de Lucrane
    90: [[11522, 1], [15533, 1]],      // Fragment de pépite de Sakaï, Rossignol
    95: [[18836, 1]],      // Breuvage d'Erazal
  }
};
export const ALIGN_DONJONS = {
  bontarien: { 34: [105], 41: [42], 70: [75], 90: [62] },
  brakmarien: { 34: [105], 41: [43], 55: [80], 90: [62] }
};
