/* Lignées draconiques du Bellaphone (classe 21) : absentes de la liste des sorts de la classe, relevées dans les sorts 33262-33275 (Bellauras),
   33244-33256 et 33300 (sorts ultimes) et 33238 (Ovation) de l'API DofusDB le 2026-12-27.
   Le lien lignée → sort ultime suit l'ordre des icônes (15703-15708 et 15710-15715) et les noms. Les données ne disent ni le coût des sorts ultimes,
   ni comment la lignée évolue : la page le précise. « aura » = numéro de l'aura dans les cibles des effets (HCH{n}). */
const image = n => "https://api.dofusdb.fr/img/spells/sort_" + n + ".png";
export const LIGNEES = [
  { id: "emeraude", nom: "Émeraude", couleur: "#2fa866", aura: 13, img: image(15703), allies: "Bouclier de 100 % du niveau à la fin de leur tour", ennemis: "10 % d'érosion",
    ultime: { nom: "Pic des Tempêtes", img: image(15710), effets: ["41 à 45 dommages du meilleur élément aux ennemis dans la Bellaura", "Bouclier de 300 % du niveau aux alliés dans la Bellaura, 1 tour", "Ces alliés renvoient 30 % des dommages subis à l'attaquant"] } },
  { id: "turquoise", nom: "Turquoise", couleur: "#2bb5c4", aura: 15, img: image(15704), allies: "10 % de Critique", ennemis: "Qui les attaque est soigné de 10 % des dommages",
    ultime: { nom: "Cité Engloutie", img: image(15711), effets: ["44 à 48 dommages du meilleur élément aux ennemis dans la Bellaura", "Attaquer ces ennemis soigne tous les alliés dans la Bellaura de 10 % des dommages, 1 tour", "Leurs effets aléatoires sont réduits au minimum, 1 tour"] } },
  { id: "ocre", nom: "Ocre", couleur: "#d9942b", aura: 16, img: image(15705), allies: "1 PA", ennemis: "−20 % de Fuite",
    ultime: { nom: "Piliers de la Terre", img: image(15712), effets: ["43 à 47 dommages du meilleur élément aux ennemis dans la Bellaura", "Fait apparaître des Piliers de la Terre à côté des cibles dans la Bellaura", "Un Pilier explose un tour plus tard : dommages Terre autour de lui, selon la vie qui lui reste"] } },
  { id: "pourpre", nom: "Pourpre", couleur: "#d8493f", aura: 14, img: image(15706), allies: "80 de Puissance", ennemis: "Soins reçus × 70 %",
    ultime: { nom: "Creuset Écarlate", img: image(15713), effets: ["42 à 46 dommages du meilleur élément aux ennemis dans la Bellaura", "Leurs soins reçus sont encore réduits (× 80 %)", "Ils subissent 8 dommages du meilleur élément quand ils utilisent des PA, 1 tour"] } },
  { id: "ivoire", nom: "Ivoire", couleur: "#c9bd9a", aura: 12, img: image(15707), allies: "4 % de résistance", ennemis: "−6 Portée",
    ultime: { nom: "Tour d'Ivoire", img: image(15714), effets: ["46 à 50 soins du meilleur élément aux alliés dans la Bellaura", "20 % de résistance à distance pour ces alliés, 1 tour", "Un ennemi qui entre dans la Bellaura subit 25 dommages du meilleur élément, une fois par tour"] } },
  { id: "ebene", nom: "Ébène", couleur: "#7a6a94", aura: 11, img: image(15708), allies: "40 de Fuite", ennemis: "Dommages subis × 107 %",
    ultime: { nom: "Royaume des Ombres", img: image(15715), effets: ["46 à 50 dommages du meilleur élément aux ennemis dans la Bellaura", "Rend invisibles les alliés dans la Bellaura, 1 tour", "Un ennemi qui sort de la Bellaura subit 25 dommages du meilleur élément, une fois par tour"] } }
];
