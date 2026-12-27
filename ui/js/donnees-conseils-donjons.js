/* Conseils de donjon : ce qu'il faut éviter et faire, déduit des sorts du boss et des monstres dans les données du jeu (publiées par dofusdude, lues le 2026-12-27).
   Textes écrits pour Compagnon : aucun guide recopié. C'est de la théorie, rien n'a été essayé en jeu ; ce qui reste flou va dans « doute », jamais deviné.
   Numéro de donjon → { bref, eviter, faire, ordre: [[monstre, pourquoi]], doute }. Donjon absent = pas de bloc. */
export const CONSEILS_DONJONS = {
  1: {                                                       // Cour du Bouftou Royal
    bref: "Presque tout se joue au corps à corps : tenez-les à distance et achevez les monstres un par un, car le boss soigne les siens.",
    eviter: [
      "Finir ton tour collé au Bouftou Royal : sa morsure est son seul sort de dégâts, et elle ne porte qu'à 1 case.",
      "Mettre des invocations à côté de lui : d'après les données, sa morsure leur vole de la vie, donc elle le soigne.",
      "Rester aligné avec un Bouftou Noir à 6 cases ou moins (dommages subis × 120 %, attire de 2 cases) ou avec un Chef de Guerre à 4 cases ou moins (il fonce sur toi).",
      "Blesser plusieurs monstres sans en tuer : le boss soigne ses alliés entre deux de tes tours."],
    faire: [
      "Tenez les Bouftons à plus de 3 cases : le blanc retire 2 PA (en ligne), le noir 2 PM.",
      "Concentrez les coups sur un seul monstre à la fois.",
      "Le boss a 5 PM : il faut 7 cases d'écart, ou un retrait de PM, pour être sûr qu'il ne morde pas."],
    ordre: [[4822, "il augmente les dommages que vous subissez"], [148, "il fonce et rapproche ses alliés"], [147, "ensuite le boss : il ne peut pas se lancer son propre soin"]],
    doute: []
  },
  3: {                                                       // Bibliothèque du Maître Corbac
    bref: "Le boss frappe au contact mais appelle des Corbacs : plus le combat dure, plus il y a de monde. Dispersez-vous et ne le laissez pas s'installer.",
    eviter: [
      "Finir ton tour collé au Maître Corbac : Sanction Ténébreuse n'a pas de limite par tour, il peut la lancer trois fois avec ses 12 PA.",
      "Se regrouper : Daudoh (Kapotie et Buveurs de Sang) retire 2 à 3 PA et 2 à 3 PM dans un rayon de 5 cases.",
      "Rester aligné avec Rono à 6 cases ou moins : Croassement retire 100 % de résistance dans un élément au hasard, pendant 2 tours.",
      "Rester aligné avec Horace ou un Corbac Dressé avec un mur derrière toi : ils t'attirent puis te repoussent de 12 cases.",
      "Miser sur de longs bonus : les Corbacs enlèvent tes envoûtements en ligne, jusqu'à 6 cases."],
    faire: [
      "Garde de la vie : à partir du 3e tour environ, puis tous les 4 tours, Carapace d'Ailes vole de la vie à toute l'équipe, où que vous soyez.",
      "Quand un Buveur ou Kapotie lance Buvette (75 % de résistance, 2 tours, lui et ses voisins), change de cible.",
      "Occupe les cases autour du boss avec des invocations : il appelle ses Corbacs sur une case voisine de la sienne."],
    ordre: [[823, "sa perte de résistance rend tous les autres dangereux"], [825, "il retire PA et PM à toute l'équipe"], [289, "ensuite le boss, pour arrêter les invocations"]],
    doute: ["Capsaaloocke fait esquiver les coups à ses alliés pendant 2 tours (ils reculent d'une case) : les données ne disent pas clairement si cela concerne aussi les attaques à distance."]
  },
  72: {                                                      // Théâtre de Dramak
    bref: "Deux ennemis invulnérables : pour le Maître des Pantins, détruisez les 5 marionnettes ; pour Dramak, il faut une condition particulière.",
    eviter: [
      "Taper le Maître des Pantins tant qu'une marionnette est en vie : il reste Invulnérable.",
      "Tuer les marionnettes trop lentement : invulnérable, il peut rappeler celles qui manquent, tous les 4 tours.",
      "Rester à 2 cases ou moins d'un allié changé en Marionnette par Dramak : au début de son tour, il blesse ses alliés proches et soigne les monstres.",
      "Commencer ton tour dans les flammes de la Marionnette Rouge, ou finir ton tour sur le glyphe rose du Bouledogre.",
      "Se coller à Dramak, même en diagonale : Entracte blesse et repousse de 4 cases."],
    faire: [
      "Frappe chaque marionnette dans son point faible. Blanche et Verte : Feu ou Eau. Bleue et Rouge : Terre ou Air. Grise : tout sauf Neutre.",
      "Laisse les marionnettes côte à côte : elles se blessent entre elles au début de leur tour, et celle qui meurt blesse ses voisines.",
      "Garde tes gros sorts pour le tour où la cinquième tombe : le boss n'est vulnérable que 2 tours, à partir du début du sien.",
      "Prévois des soins pour ces tours-là : c'est seulement vulnérable qu'il utilise Tirer les ficelles, à toute distance et sans ligne de vue.",
      "Contre Dramak : d'après les données, son invulnérabilité saute 1 tour quand un de vos personnages collé à lui subit un coup d'arme. Un allié peut donc le frapper exprès."],
    ordre: [[3486, "il donne 200 de Puissance aux monstres à 2 cases ou moins de lui"], [3485, "elle soigne et protège"], [3482, "Dramak, quand il est vulnérable"]],
    doute: [
      "Un Pantin « Contrôlé » peut aussi lever l'invulnérabilité de Dramak pendant 2 tours, mais les données ne disent pas clairement comment en prendre le contrôle.",
      "Bunraku fait apparaître une Petite Marionnette sur un joueur. Elle semble taper votre équipe : mieux vaut ne pas rester à côté les uns des autres."]
  },
  28: {                                                      // Canopée du Kimbo
    bref: "Le Kimbo a 400 % de résistance partout. Il ne devient vulnérable que grâce au glyphe de son Disciple, et ce même glyphe tue un joueur qui y commence son tour.",
    eviter: [
      "Commencer ton tour sur une case du damier dessiné par le Disciple : le glyphe tue.",
      "Rester collé au Disciple : en posant son glyphe, il tue les ennemis voisins.",
      "Mélanger les éléments sur le Kimbo : chaque coup peut changer son état, donc le glyphe suivant.",
      "Commencer ton tour sur une case marquée par la Bave d'un Kaskargo : elle tue aussi, et reste tout le combat. Il peut en plus échanger sa place avec toi.",
      "Être à exactement 3 cases d'un Abrakleur Clair : −3 PM, et les coups que tu reçois ensuite peuvent être doublés.",
      "Rester aligné avec une Meupette : Meurtrissure traverse toute la carte, sans ligne de vue, mais seulement en ligne."],
    faire: [
      "Décidez ensemble d'un duo d'éléments. Frappé en Feu ou Air, il passe en « pair » : il perd 400 % de résistance Feu et Air. En Terre ou Eau, il passe en « impair » : il perd 400 % en Terre et Eau.",
      "Regarde le damier avant de finir ton tour et place-toi sur l'autre couleur. Le Kimbo, lui, doit commencer son tour dessus.",
      "Frappe-le juste après, dans le même duo d'éléments : l'effet ne dure qu'un tour.",
      "L'état Pesanteur bloque la téléportation du Kimbo, la Bave et les échanges de place. Attention : sur un Kaskargo, il lui permet de lancer Mucus autour de lui.",
      "Achève une cible à la fois avec peu de gros coups : Poolay et Abrakleur renforcent leurs alliés chaque fois qu'ils sont blessés."],
    ordre: [[1044, "ses cases mortelles restent en place : moins il en pose, mieux c'est"], [1047, "il retire 3 PM, ce qui empêche de quitter le damier"], [1046, "elle rend poisons et glyphes presque inutiles sur ses voisins"], [1045, "dès qu'un glyphe le rend vulnérable"]],
    doute: [
      "Les noms des glyphes laissent penser que « pair » touche les cases à distance paire du Disciple et « impair » les autres : fie-toi au damier affiché en jeu.",
      "Poolay peut se rendre Invulnérable un tour, avec un effet × 150 % sur les dommages qu'il subit : les données ne disent pas comment les deux vont ensemble."]
  },
  89: {                                                      // Antre de la Reine Nyée
    bref: "Le vrai danger est un duo : la Néfileuse enferme un joueur dans un Cocon, puis l'Arapex tue d'un coup un joueur en Cocon.",
    eviter: [
      "Finir ton tour collé à une Néfileuse : Prison de soie te met en Cocon, sans PA ni PM pendant 2 tours.",
      "Laisser un allié en Cocon à portée d'un Arapex : Exécution le tue à 1 ou 2 cases.",
      "Rester à 2 cases ou moins d'une Toile : plus de PM, impossible à déplacer, et 10 % de résistance perdus à chaque tour.",
      "Rester collé à une Dardalaine en étant Empoisonné : elle peut frapper environ deux fois plus fort.",
      "Rester aligné avec la Reine à 8 cases ou moins : Mitraille de soie passe sans ligne de vue et retire 15 % de résistance."],
    faire: [
      "Un allié est en Cocon ? Frappe-le avec un petit sort : d'après les données, un coup d'un allié le libère.",
      "Détruis les Œufs de Trégénaire : la Reine peut en pondre un tous les 2 tours, et ils volent de la vie.",
      "Détruis vite la Toile si quelqu'un est pris dedans (environ 400 PV).",
      "Frappe la Reine en Eau, évite l'Air."],
    ordre: [[3993, "sans Néfileuse, plus de Cocon ni de Toile"], [3991, "c'est lui qui tue d'un coup"], [3995, "il gagne 20 dommages à chaque morsure, sans limite de durée"], [3996, "la Reine, en détruisant ses œufs au passage"]],
    doute: ["Les œufs donnent sans doute des Trégénaires, que la Reine renforce, mais les données ne disent pas au bout de combien de tours."]
  },
  4: {                                                       // Centre du Labyrinthe du Minotoror
    bref: "Le Minotoror fonce au contact et repousse de 6 cases. Ses compagnons lui donnent des dommages et des PM : séparez-les.",
    eviter: [
      "Finir ton tour collé au Minotoror : Sabotage part 2 fois, avec 6 cases de recul.",
      "Finir ton tour collé au Minotot, en croix : Destinos te prive de PA pendant 3 tours et enlève tes envoûtements.",
      "Laisser tes invocations en vie quand le Mominotor est là : sa Malédiction les tue et blesse l'équipe.",
      "Rester aligné avec un Mominotor à 8 cases ou moins : il t'attire à lui."],
    faire: [
      "Les murs du labyrinthe bougent : place-toi derrière l'un d'eux, mais garde une sortie.",
      "Tuez les Gaminos vite : ils donnent PM et dommages à tous leurs voisins.",
      "Restez à distance du Minotot : à plus de 5 cases, il ne peut presque rien faire."],
    ordre: [[668, "il renforce les autres"], [829, "il baisse vos résistances et soigne"], [832, "il donne beaucoup de Puissance à ses voisins"], [121, "à garder pour la fin"]],
    doute: [
      "Le Minogolem séculaire déplace des éléments du labyrinthe selon des états (Sang, Sel, Or) tirés au hasard : impossible à prévoir avec les données."]
  },
  6: {                                                       // Antre du Dragon Cochon
    bref: "Une seule chose à savoir : quand le Dragon Cochon lance Étourderie Mortelle, chaque PA dépensé coûte très cher.",
    eviter: [
      "Dépenser des PA sous Étourderie Mortelle : environ 200 dommages par PA utilisé, en fin de tour, pendant 2 tours, pour toute l'équipe.",
      "Rester au contact avec un mur derrière toi : Croutage repousse de 6 cases, jusqu'à trois fois.",
      "Compter sur tes PM : Immobilisation en retire 14.",
      "Finir ton tour collé à une Gorgouille : son aura retire 4 PA."],
    faire: [
      "Passe ton tour, ou joue très peu, tant que l'effet est affiché sur toi : il ne revient que 12 tours plus tard.",
      "Hors de ce moment, restez à distance : ses attaques se font au contact."],
    ordre: [[600, "il soigne beaucoup et vole de la vie"], [601, "il baisse toutes tes caractéristiques et invoque"], [113, "à garder pour la fin"]],
    doute: []
  },
  7: {                                                       // Antre de Crocabulia
    bref: "Les dragons appellent des Coquilles, et Crocabulia renforce sa troupe. Le terrain se couvre de feu : ne restez pas en place.",
    eviter: [
      "Rester aligné avec Crocabulia à 10 cases ou moins : Souffle traverse la ligne et laisse des flammes 2 tours.",
      "Vous regrouper à 5 cases ou moins de lui : Pied Tinement le renforce pour chaque joueur touché, et donne des PA à ses alliés.",
      "Finir ton tour à 2 cases ou moins d'un Dragmatique : il entre en éruption à la fin de son tour.",
      "Rester dos à un mur : Crokenjambe repousse de 3 cases, 3 fois par tour."],
    faire: [
      "Attaquez Crocabulia un ou deux à la fois, les autres à plus de 5 cases.",
      "Un Dragmatique qui a beaucoup attaqué explose moins fort.",
      "Tuez la Dragueuse vite : elle attire et retire PM et portée."],
    ordre: [[855, "elle attire et retire 3 PO"], [853, "il donne de gros boucliers"], [5805, "ses éruptions touchent toute la zone"], [854, "à garder pour la fin"]],
    doute: [
      "Quatre sortes de Coquilles existent, chacune avec son effet : les données ne les détaillent pas."]
  },
  8: {                                                       // Grange du Tournesol Affamé
    bref: "Le Tournesol n'a que 2 PM et mord au contact : jouez à distance et videz d'abord les plantes.",
    eviter: [
      "Finir ton tour collé au Tournesol Affamé : Goinfrage le soigne et lui donne 10 dommages à chaque fois.",
      "Rester aligné avec un Épouvanteur à 4 cases ou moins : il t'attire de 3 cases.",
      "Dépenser beaucoup de PA sous Poison Sauvage : le poison blesse pour chaque PA utilisé.",
      "Rester à 2 cases ou moins d'un allié visé par un Pissenlit Diabolique : Herbe Sauvage retire 4 PM en zone."],
    faire: [
      "Attaquez le boss de loin : hors de portée de sa morsure, il ne fait que soigner et invoquer.",
      "Il rappelle une plante au hasard tous les 3 tours : finissez-le sans trop attendre."],
    ordre: [[4821, "elle soigne et renforce les autres à 3 cases"], [4820, "il attire vers le boss"], [799, "à garder pour la fin"]],
    doute: []
  },
  9: {                                                       // Domaine Ancestral
    bref: "L'Abraknyde Ancestral se soigne beaucoup tous les 5 tours : préparez de quoi le tuer entre deux soins.",
    eviter: [
      "Dépenser beaucoup de PA après Branche Paralysante : 3 tours de poison par PA utilisé, et il se cumule.",
      "Finir ton tour à 1 ou 2 cases de lui : 2 PA et 100 de Puissance en moins.",
      "Rester à 4 cases ou moins d'un groupe d'Abraknydes après Motivation Sylvestre : l'effet leur ouvre des sorts en plus."],
    faire: [
      "Commence à le frapper juste après Reconstitution : elle ne revient que 5 tours plus tard.",
      "Restez en diagonale : la Branche Paralysante demande une ligne."],
    ordre: [[917, "il donne à tous 200 de Puissance et une portée immense"], [651, "il réveille les Abraknydes et invoque"], [173, "le boss, entre deux soins"]],
    doute: []
  },
  10: {                                                      // Clairière du Chêne Mou
    bref: "Le Chêne Mou a peu de PM mais une portée énorme : 12 cases, sans ligne de vue. Tuez ses branches, puis restez à plus de 2 cases de lui.",
    eviter: [
      "Finir ton tour en croix avec lui, jusqu'à 12 cases : il t'attire à son contact.",
      "Finir ton tour collé à lui : Enracinement annule ton prochain tour.",
      "Rester à 2 cases ou moins de lui : Tornade de Branches vole de la vie et repousse.",
      "Rester à 1 case en croix d'un Abrakne qui saute : il enlève 25 % de résistance."],
    faire: [
      "Mets-toi en biais par rapport à lui, jamais sur la même ligne.",
      "Un allié est à son contact ? Éloigne-le avant le tour du boss, sinon il passe son tour.",
      "Détruis vite la Branche Invocatrice : elle ne bouge pas et appelle des renforts."],
    ordre: [[260, "elle soigne sans arrêt, sur toute la carte"], [258, "elle appelle des renforts"], [992, "il baisse les résistances et renforce les autres"], [257, "à garder pour la fin"]],
    doute: []
  },
  11: {                                                      // Clos des Blops
    bref: "Quatre Blops Royaux, un par élément : chacun peut donner 100 % de résistance dans le sien. Changez d'élément.",
    eviter: [
      "Attaquer dans l'élément protégé par Blotection (3 tours). Coco : Air. Indigo : Eau. Griotte : Feu. Reinette : Terre.",
      "Rester à 4 cases ou moins d'un Blop Royal : Blopunition Royale vole de la vie et 1 PM.",
      "Laisser les invocations s'installer : chaque Royal en fait venir une tous les 3 tours."],
    faire: [
      "Ayez au moins deux éléments dans l'équipe.",
      "Tuez les Royaux un par un plutôt que de tous les entamer.",
      "Attention au Gloutoblop : il avale une cible à son contact, sauf un Royal ou un autre Gloutoblop."],
    ordre: [[1181, "il avale ce qui est à côté de lui"], [1183, "il soigne et vole de la vie à 3 cases"], [1184, "puis les Royaux, un à la fois"]],
    doute: []
  },
  13: {                                                      // Donjon des Bworks
    bref: "La Bworkette frappe au contact et peut rendre la moitié de sa vie à un allié : achevez toujours ce que vous commencez.",
    eviter: [
      "Blesser un monstre sans le finir : Reconstitution Bwork rend 50 % de vie, tous les 6 tours.",
      "Vous mettre en croix à 3 cases ou moins les uns des autres : Mot Croisé vous blesse et soigne ses alliés.",
      "Laisser un Bwork au contact : Éventration est leur coup le plus fort.",
      "Poser des invocations à 4 cases ou moins d'elle : Abolissement leur inflige de gros dommages."],
    faire: [
      "Pensez à son bonus Rage : 3 tours de dommages en plus, à laisser passer de loin.",
      "Avec un Trooll Apprivoisé, restez hors de ses lignes : il lance sa massue jusqu'à 12 cases."],
    ordre: [[74, "il donne 100 de Puissance et des dommages aux autres"], [53, "il invoque des Tofus Maléfiques"], [792, "à garder pour la fin"]],
    doute: []
  },
  14: {                                                      // Grotte du Bworker
    bref: "Le Bworker a 9 PM et frappe selon SA vie maximale : un seul contact peut suffire. Gardez-le loin ou bloqué.",
    eviter: [
      "Finir ton tour collé au Bworker : Sanction et Correction dépendent de sa vie, pas de tes résistances habituelles.",
      "Subir deux Élémentaires différents à la suite : chacun laisse un état qui aggrave le coup du suivant (Insoignable, Pesanteur, perte de tacle…).",
      "Laisser les Élémentaires vivre longtemps : ils appellent des Flammèches tous les 3 tours.",
      "Rester aligné avec un Cybwork."],
    faire: [
      "Retirez des PM au Bworker, ou occupez-le avec des invocations : il ne peut pas tout frapper.",
      "Tuez les Élémentaires un par un, pour casser leurs combinaisons.",
      "Mama Bwork soigne très fort les alliés sous la moitié de leur vie : passez de la moitié à zéro en un tour, ou tuez-la d'abord."],
    ordre: [[479, "elle soigne énormément les blessés"], [484, "il retire 4 PA"], [486, "il enlève 200 de Puissance"], [478, "à garder pour la fin"]],
    doute: []
  },
  15: {                                                      // Tanière du Meulou
    bref: "Le Meulou a 7 PM et mord trois fois par tour. Sous 80 % de vie, il se soigne : préparez de gros tours.",
    eviter: [
      "Finir ton tour à portée de lui sans protection : Étripage vole de la vie et n'a pas de limite par tour.",
      "L'entamer trop tôt : sous 80 % de vie, il récupère de la vie, des PM et du tacle.",
      "Laisser un Muloubard te frapper en Terre : tu gagnes 2 PA, mais chaque PA utilisé te blesse.",
      "Poser tes invocations à 5 cases ou moins d'un Mulou : son cri les blesse."],
    faire: [
      "Bloque le passage avec un personnage solide ou une invocation.",
      "Videz les Mulous d'abord, puis faites tomber le Meulou le plus vite possible : son soin revient tous les 6 tours.",
      "Commence par un petit coup : la première attaque de chacun, à chaque tour, ne lui fait que la moitié des dommages."],
    ordre: [[4869, "il donne 4 PA et 200 de Puissance aux autres"], [4867, "il augmente les dommages que tu subis"], [232, "en peu de tours"]],
    doute: []
  },
  17: {                                                      // Terrier du Wa Wabbit
    bref: "Le Wa Wobot vous attire de très loin et transforme les cawottes en Wobots : nettoyez les invocations.",
    eviter: [
      "Rester aligné avec lui entre 4 et 12 cases : il t'attire jusqu'à lui et pose un Wobot Tamponneur.",
      "Laisser des Cawottes en jeu : il peut les changer en Tamponneurs, deux fois par tour.",
      "Finir ton tour devant lui avec un mur derrière toi : Wouste repousse de 3 cases, deux fois.",
      "Frapper le Black Wo Wabbit au contact : il te repousse de 3 cases et te retire 3 PM.",
      "Pousser quelqu'un à côté d'un Wobot : tout déplacement déclenche des dommages Feu autour de lui."],
    faire: [
      "Tenez-vous hors de ses lignes : c'est la meilleure protection.",
      "N'attaque pas le Blanc Pa Wabbit à distance quand Mawtyw est actif : tu renforces ceux qui l'entourent.",
      "Attends la fin de Mékawapace (30 % de résistance, 2 tours) pour tout donner."],
    ordre: [[3463, "il soigne et donne PM et PO"], [3461, "il attire de loin et pose des cawottes"], [3460, "à garder pour la fin"]],
    doute: []
  },
  18: {                                                      // Pitons Rocheux des Craqueleurs
    bref: "Le Craqueleur Légendaire gagne des PA à chaque tour. Arrivé à 12, il peut retirer tous vos PA pour un tour : ne traînez pas.",
    eviter: [
      "Le laisser atteindre 12 PA : Pierre Étourdissante touche toute la carte et retire 100 PA. Il commence à 8 et Cœur de Craqueleur lui en rend un par tour.",
      "Finir ton tour à côté d'un allié au contact du boss : sa frappe touche tout ce qui est à 2 cases de la cible.",
      "Taper en Terre ou en Neutre pendant Peau de Granite (5 tours) : ces dommages sont réduits."],
    faire: [
      "Retirez-lui des PA autour du 4e tour.",
      "Peau de Silex donne 50 % de résistance, mais un seul tour : attendez-la, puis frappez.",
      "Il n'a que 3 PM et ses attaques se font au contact : gardez vos distances."],
    ordre: [[4570, "il augmente fortement les dommages des autres"], [483, "il devient dangereux au contact"], [669, "le boss, avant qu'il ait ses 12 PA"]],
    doute: []
  },
  19: {                                                      // Château Ensablé
    bref: "Mob l'Éponge frappe seulement au contact, mais son coup traverse 8 cases en ligne derrière la cible.",
    eviter: [
      "Se mettre à la suite les uns des autres devant le boss : Dégraissage vole de la vie à toute la ligne, et retire 2 PO.",
      "Rester à 2 cases ou moins de lui avec des bonus importants : Rinçage raccourcit les effets de 2 tours.",
      "Rester à côté d'un allié visé par un Pichon Orange : l'attaque touche les cases voisines, tout de suite et en fin de tour."],
    faire: [
      "Jouez dispersés et à distance : 3 PM seulement.",
      "Frappe fort d'un coup plutôt que petit à petit : il se soigne tous les 2 tours, avec ses voisins."],
    ordre: [[923, "il donne de la Puissance à ses voisins"], [920, "il les soigne"], [928, "à garder pour la fin"]],
    doute: []
  },
  21: {                                                      // Donjon des Forgerons
    bref: "Le Coffre frappe d'autant plus fort qu'il est blessé : entamez-le en dernier et finissez-le vite.",
    eviter: [
      "Finir ton tour à 4 cases ou plus du Coffre blessé : Tchaiste touche à partir de 4 cases, selon la vie qu'il a perdue.",
      "Finir ton tour collé à lui : Avidité vole 4 PA.",
      "Rester devant un Forgeron Sombre avec un mur derrière toi : 5 cases de poussée."],
    faire: [
      "Le meilleur endroit contre le Coffre est à 2 ou 3 cases : trop loin pour Avidité, trop près pour Tchaiste.",
      "Attends la fin de Protection Magique (2 tours) avant de frapper un Forgeron."],
    ordre: [[118, "il peut retirer 2 PA à tout le monde pendant 3 tours"], [153, "il frappe très fort au contact"], [252, "le Coffre à la fin, d'un seul coup si possible"]],
    doute: [
      "La zone de Tchaiste est notée « tout sauf à moins de 4 cases » : à vérifier sur la carte en jeu."]
  },
  22: {                                                      // Temple du Grand Ougah
    bref: "Ougah se soigne à chaque coup pendant Spore Hanchambre : ces tours-là, il faut le laisser tranquille.",
    eviter: [
      "Frapper Ougah, ou lui retirer des PA ou des PM, pendant Spore Hanchambre : chaque fois, il récupère une grande quantité de vie et gagne des coups critiques.",
      "Dépenser beaucoup de PA sous Sirop Spore : le poison blesse pour chaque PA utilisé.",
      "Grignoter les champignons : ils gagnent des bonus chaque fois qu'ils sont blessés.",
      "Rester à 3 cases ou moins d'un Champa Explosif."],
    faire: [
      "Regarde les effets sur Ougah avant de frapper : Spore Hanchambre revient tous les 3 tours.",
      "Tuez les champignons en quelques gros coups, un à la fois.",
      "Le boss en appelle un par tour : ne vous laissez pas déborder."],
    ordre: [[1156, "il renvoie les dommages quand il a été blessé"], [1157, "il baisse vos résistances de 25 %"], [1154, "il réduit fortement les soins"], [1159, "pour la fin, hors de Spore Hanchambre"]],
    doute: [
      "L'état « Bénédiction de Surru » semble affaiblir ses poisons, mais les données ne disent pas comment l'obtenir."]
  },
  24: {                                                      // Gelaxième Dimension
    bref: "Quatre Gelées Royales aux rôles différents. La Citron rend les siens presque intouchables un tour ou deux : changez de cible.",
    eviter: [
      "Frapper une cible sous Fixation Béton (Citron) : les dommages sont réduits pendant 2 tours.",
      "Rester sur les traces de Tartinade : elles blessent les vôtres et soignent la gelée de la même couleur.",
      "Rester entre 2 et 7 cases sans obstacle : chaque Royale y retire quelque chose. Bleuet : 2 PA. Menthe : 2 PM. Citron : Puissance. Fraise : soins."],
    faire: [
      "Attire une gelée sur la Tartinade d'une autre couleur : elle y perd 15 % de résistance.",
      "Au contact, leurs attaques à distance (2 cases minimum) ne passent plus."],
    ordre: [[86, "la Fraise soigne"], [58, "la Bleuet donne 3 PA à ses voisines"], [430, "la Citron, hors de sa protection"], [85, "la Menthe"]],
    doute: []
  },
  25: {                                                      // Grotte Hesque
    bref: "Le Corailleur Magistral se charge en PA, puis tue d'un coup la personne à son contact.",
    eviter: [
      "Rester collé à lui après Coraillement Magistral : avec 12 PA de plus, il peut lancer Frappe de Corail Magistrale, qui tue la cible.",
      "Garder tes gros coups pour plus tard si un Palmifleur t'a visé : 100 % de résistance en moins pendant 2 tours, tu dois surtout te protéger."],
    faire: [
      "Compte ses tours : la frappe coûte 16 PA et il n'en a que 11. Sans Coraillement, elle est impossible.",
      "Retirez-lui des PA pendant ces 4 tours, ou fuyez : son bonus lui fait aussi perdre 3 PM à chaque fin de tour."],
    ordre: [[1064, "les Palmifleurs enlèvent toute résistance et soignent"], [1022, "il retire des PM dans un rayon de 6 cases"], [1027, "le boss, à distance"]],
    doute: []
  },
  27: {                                                      // Village Kanniboul
    bref: "Le Kanniboul Ebil fabrique une poupée : quand elle est frappée, un joueur Maudit encaisse les mêmes dommages.",
    eviter: [
      "Frapper la poupée invoquée quand l'un de vous est Maudit : il reçoit 100 % des dommages.",
      "Rester aligné avec le boss à 6 cases ou moins : Bouboule donne l'état Maudit pour un tour.",
      "Rester en croix à 4 cases ou moins : Ebilation attire de 2 cases."],
    faire: [
      "Regarde qui est Maudit avant d'utiliser un sort de zone.",
      "Attention à l'Éternuement de l'Eth : un personnage touché peut encaisser les coups à sa place."],
    ordre: [[4151, "il donne PM, Puissance et portée aux autres"], [212, "il donne 100 de Puissance"], [2960, "à garder pour la fin"]],
    doute: []
  },
  30: {                                                      // Caverne du Koulosse
    bref: "Le Koulosse fait perdre tous les PA à ceux qui sont alignés avec lui. Restez en diagonale.",
    eviter: [
      "Finir ton tour aligné avec lui à 5 cases ou moins : Souffle du Koulosse retire 100 PA, jusqu'à trois fois par tour.",
      "Rester aligné de 2 à 8 cases : Appel du Koulosse t'attire jusqu'à lui.",
      "Poser des invocations sur ses lignes : le même souffle les tue."],
    faire: [
      "Avancez en diagonale, et ne laissez jamais deux personnages sur la même ligne que lui.",
      "Le Calumet de la paix rend un de ses alliés bien plus fort et rapide pendant 2 tours : fuyez-le ou tuez-le."],
    ordre: [[671, "les Bouftous des cavernes retirent PA et PM"], [755, "la Mama Koalak invoque"], [670, "à garder pour la fin"]],
    doute: [
      "Un personnage touché par le souffle semble gagner des dommages quand il est blessé : à vérifier en jeu."]
  },
  31: {                                                      // Antre du Kralamoure Géant
    bref: "Le Kralamoure ne bouge pas. Il ne devient vulnérable que lorsque la condition des quatre tentacules est remplie, et le combat devient alors très dangereux.",
    eviter: [
      "Le frapper en Air : d'après les données, cela le met en « Envie de tuer ».",
      "Compter sur les téléportations : tout le monde est en Pesanteur.",
      "Miser sur de longs bonus : Kracheau enlève les envoûtements, jusqu'à 22 cases.",
      "Te soigner au mauvais moment : un soin peut te faire perdre 6 PM.",
      "Traîner une fois sa Vulnérabilité lancée : ses alliés gagnent alors des dommages énormes et une portée sur toute la carte."],
    faire: [
      "Il appelle un tentacule par tour : Primaire, Secondaire, Tertiaire, puis Quaternaire. Préparez-vous pendant ce temps.",
      "Choisissez ensemble un élément : Eau, Feu et Terre provoquent chacun une réaction différente (paralysie, malédiction, poison).",
      "Gardez tous vos gros sorts pour le tour où il perd ses résistances : il faut le finir à ce moment-là."],
    ordre: [[1057, "il enlève jusqu'à 7 PM : débarrassez-vous des autres monstres pendant l'attente"], [423, "le boss, pendant sa vulnérabilité"]],
    doute: [
      "La condition exacte (avoir les quatre tentacules en même temps ou non) n'est pas claire dans les données."]
  },
  32: {                                                      // Nid du Kwakwa
    bref: "Quatre Bwaks arrivent d'un coup, un par élément, et tout le monde repousse en ligne.",
    eviter: [
      "Rester aligné avec un Kwak ou le Kwakwa à 7 cases ou moins, surtout avec un mur derrière toi : 3 ou 4 cases de poussée.",
      "Finir ton tour collé au Kwakwa : Kwabolition frappe dans les quatre éléments.",
      "Laisser les Bwaks s'accumuler : il les rappelle tous les 5 tours."],
    faire: [
      "Tuez les Kwaks avant le Kwakwa : chaque mort lui retire 40 % de résistance dans l'élément du Kwak.",
      "Poussez-les contre un obstacle : ils y perdent 10 % de résistance pendant 3 tours.",
      "Tenez-vous en diagonale : presque toutes leurs attaques à distance demandent une ligne."],
    ordre: [[269, "les Kwakeres augmentent de 10 % les dommages que tu subis"], [2995, "le Kwakwa après ses Kwaks, il aura perdu ses résistances"]],
    doute: []
  },
  33: {                                                      // Donjon des Larves
    bref: "La Shin Larve cloue tout le monde sur place, puis donne des PA : préparez-vous à jouer sans bouger.",
    eviter: [
      "Compter sur tes PM pour t'enfuir : Enlisement retire 6 PM à toute l'équipe.",
      "Finir ton tour à côté d'elle : Déglutition retire 3 PA et repousse de 4 cases."],
    faire: [
      "Enlisement donne aussi 4 PA à tout le monde, vous compris : gardez vos gros sorts pour ce tour-là.",
      "Placez-vous d'avance à bonne distance : elle n'a que 2 PM et ne frappe qu'au contact.",
      "Attends la fin de Carapace et de Retour de flamme avant de frapper une larve protégée."],
    ordre: [[412, "la Saphir soigne les autres"], [414, "l'Émeraude leur enlève tes malus"], [457, "qui bouge peu"]],
    doute: []
  },
  34: {                                                      // Maison Fantôme
    bref: "Boostache est enraciné : il ne bouge pas de tout le combat, mais il peut relever un mort à côté de lui. Gardez-le pour la fin, de loin.",
    eviter: [
      "Rester à 3 cases ou moins de lui, en croix : Frayeurs repousse et retire 2 PA.",
      "Tuer un gros monstre juste avant son tour s'il a une case libre à côté : il relève le dernier mort avec toute sa vie.",
      "Compter sur les soins si un Tofu Maléfique t'a touché : tu deviens Insoignable pendant 2 tours.",
      "Laisser une Gargrouille voir mourir ses alliés : elle gagne 2 PM à chaque fois, en échange de résistances plus basses."],
    faire: [
      "Attirez les monstres loin de lui et tuez-les là-bas.",
      "Occupe les cases autour de Boostache : il ne peut relever un mort qu'à son contact.",
      "Dégage-toi du Kwoan avant de vouloir te téléporter : il donne l'état Pesanteur à ses voisins."],
    ordre: [[111, "il empêche les soins et frappe à distance"], [127, "il vole de la Force et de la Chance dans une grande zone"], [2975, "le boss en dernier, sinon ses renforts reviennent"]],
    doute: []
  },
  35: {                                                      // Laboratoire de Brumen Tinctorias
    bref: "Nelween retire 30 % de résistance d'un coup, puis mord. Ne restez pas groupés autour d'elle.",
    eviter: [
      "Vous tenir à 3 cases ou moins d'un allié à son contact : Exhalation Toxique touche toute la zone pendant 2 tours.",
      "Soigner un allié touché par Soin Diffus : d'après les données, le soin profite aux voisins.",
      "Laisser traîner Hypnose Brûlante (Kolérat) : elle blesse selon ta vie, un tour plus tard.",
      "Attaquer un Kolérat quand vous êtes plusieurs autour de lui : il empoisonne ses voisins et raccourcit leurs effets de 4 tours."],
    faire: [
      "Gardez 6 cases d'écart avec elle, ou retirez-lui des PM : elle en a 5.",
      "Prévois d'enlever les poisons : le Scorbute et le Croc Gland en posent beaucoup."],
    ordre: [[3096, "elle donne 2 PM et 4 PO aux autres"], [298, "il baisse toutes vos caractéristiques en zone"], [3100, "à garder pour la fin"]],
    doute: [
      "Toxine surprise fait « intercepter les dommages » entre joueurs voisins : les données ne disent pas qui encaisse pour qui."]
  },
  36: {                                                      // Donjon de Nowel
    bref: "Sapik ne bouge pas : tout le danger vient de ses compagnons. Finissez-les hors de sa portée.",
    eviter: [
      "Rester à côté de Sapik : Câlin Kipik frappe toutes les cases voisines.",
      "Rester en vue de lui sans raison : Enguirlandage porte à toute distance, jusqu'à trois fois par tour.",
      "Laisser le Black Tiwabbitus te voler de la portée : il s'éloigne ensuite."],
    faire: [
      "Cachez-vous derrière un obstacle pour nettoyer la salle.",
      "À 1 case, Sapik ne peut plus lancer Enguirlandage : attaque-le au contact en acceptant Câlin Kipik (un tour sur deux au mieux)."],
    ordre: [[896, "il donne PM et Puissance à toute l'équipe"], [901, "il donne aussi de la Puissance"], [1179, "Sapik en dernier"]],
    doute: [
      "Le Kitsou Nakwatus, le Black Tiwabbitus et les Kwakus commencent gelés : les données ne disent pas clairement ce qui les libère."]
  },
  37: {                                                      // Caverne de Nowel
    bref: "Papa Nowel récupère toute sa vie une fois, puis devient Fragilisé : c'est après ce soin qu'il faut le tuer.",
    eviter: [
      "Garder tous tes gros sorts pour le début : Embûche de Nowel lui rend toute sa vie, une seule fois dans le combat.",
      "Laisser les « nenfans » s'approcher de lui : il peut les manger pour se soigner.",
      "Rester aligné avec lui, à n'importe quelle distance : il attire de 3 cases, deux fois par tour.",
      "Lui retirer des PM : il gagne 5 de portée."],
    faire: [
      "Attends l'état Fragilisé (4 tours) pour concentrer vos attaques.",
      "S'il se divise en deux (Dichotomie), sa vie est réduite de moitié : achevez une moitié après l'autre."],
    ordre: [[2622, "il vole des PM à toute l'équipe"], [867, "elle soigne ses alliés"], [872, "une fois Fragilisé"]],
    doute: []
  },
  38: {                                                      // Maison du Papa Nowel
    bref: "Le Père Fwetar frappe de loin, entre 8 et 20 cases, et seulement là : approchez-vous, mais sans le toucher.",
    eviter: [
      "Rester entre 8 et 20 cases de lui : Fwetage frappe dans les cinq éléments, deux fois par tour.",
      "Finir ton tour à 3 cases ou moins de lui : Infantophagie tue au contact, et le soigne.",
      "Rester aligné avec lui de près : il attire de 3 cases.",
      "Lui retirer des PM : il en gagne ensuite pendant 4 tours."],
    faire: [
      "La bonne distance est 4 ou 5 cases, hors de sa ligne : avec ses 2 PM, il ne peut ni te toucher au contact, ni reculer assez pour lancer Fwetage.",
      "Il récupère beaucoup de vie avec Embûche, une fois tous les 10 tours environ : gardez de quoi finir après.",
      "Tuez la Peluche Wabbit avant lui : elle le soigne."],
    ordre: [[3109, "elle soigne le boss"], [906, "ensuite les autres monstres gênants"], [1194, "à garder pour la fin"]],
    doute: [
      "L'effet exact de l'Assaisonnement du Yiti sur les dommages n'est pas clair dans les données."]
  },
  39: {                                                      // Cale de l'Arche d'Otomaï
    bref: "Des pirates partout, dont un qui achève : le Nakunbra tue un personnage à la moitié de sa vie ou moins.",
    eviter: [
      "Finir ton tour collé à un Nakunbra avec 50 % de vie ou moins : Tranchage Mortel tue.",
      "Rester aligné avec lui, à n'importe quelle distance : il attire de 3 cases, tous les tours ou presque.",
      "Finir ton tour collé au Flib : Passton Tournoube annule ton prochain tour.",
      "Rester dans les 2 cases autour d'une cible de Gourlo (4 à 8 cases) : ses boulets frappent en zone."],
    faire: [
      "Soigne en priorité ceux qui passent sous la moitié de leur vie.",
      "Au contact, Gourlo n'a plus que Bombarde, très irrégulière (de 11 à 110 de base)."],
    ordre: [[229, "c'est lui qui achève"], [1050, "il fait passer des tours et donne 4 PA aux autres"], [1051, "à garder pour la fin"]],
    doute: []
  },
  41: {                                                      // Goulet du Rasboul
    bref: "Règle d'or : ne retirez jamais de PA à Silf. Chaque essai lui en donne 2, et à 14 PA il déclenche un énorme bonus.",
    eviter: [
      "Utiliser un retrait de PA sur lui pendant Rasage (4 tours) : il y gagne 2 PA à chaque tentative.",
      "Le laisser atteindre 14 PA (il en a 8) : Hololole donne 900 de Puissance et 500 % de résistance Neutre à toute son équipe.",
      "Frapper un personnage touché par un Kilibriss : s'il est blessé, il perd son prochain tour."],
    faire: [
      "Prévenez tout le groupe avant le combat, y compris pour les sorts qui retirent des PA en plus des dégâts.",
      "Si Hololole passe, gardez le même élément : la cible perd 50 % de résistance dans l'élément qui la frappe et en gagne dans les autres."],
    ordre: [[1070, "il fait passer des tours"], [1068, "il donne portée et dommages aux autres"], [1071, "à garder pour la fin"]],
    doute: []
  },
  42: {                                                      // Garde-manger du Rat Blanc
    bref: "Le Rat Blanc s'adapte : l'élément qui le frappe devient moins efficace. Alternez, et faites attention aux soins.",
    eviter: [
      "Le frapper toujours dans le même élément pendant Rascasse : +50 % de résistance dans cet élément, pendant 2 tours.",
      "Soigner un allié sous Peste Blanche : le soin lui enlève tous ses envoûtements.",
      "Finir ton tour collé à lui, ou à côté d'un allié qui l'est : ses attaques débordent sur les cases voisines."],
    faire: [
      "Ayez deux éléments ou plus, et changez à chaque série de coups.",
      "Attaquez de loin : il n'a que 4 PM et frappe au contact.",
      "Il commence avec un gros bouclier. Au 4e tour environ, il perd la moitié de ses résistances pendant 2 tours : gardez vos gros sorts pour ce moment."],
    ordre: [[6744, "elle soigne 20 % de vie en zone"], [938, "elle retire résistance et critiques"], [940, "à garder pour la fin"]],
    doute: []
  },
  43: {                                                      // Sousouricière du Rat Noir
    bref: "Pas de dommages Terre ni Neutre contre le Rat Noir : ils soignent les siens et peuvent tuer les vôtres.",
    eviter: [
      "Taper en Terre ou en Neutre une cible sous Kackisoigne : elle récupère plus de 2 000 points de vie.",
      "Rester collé au Rat Noir quand il lance Kackitu : pendant un tour, un coup Terre ou Neutre te tue.",
      "Soigner un allié sous Peste Noire (6 tours) : il prend des dommages énormes, égaux à la moitié de la vie du boss."],
    faire: [
      "Jouez en Feu, Eau ou Air, et regardez vos alliés avant de les soigner.",
      "Éloignez-vous de lui à la fin du tour : ses attaques se font au contact.",
      "Il perd 10 % de résistance à chaque tour : inutile de se jeter sur lui dès le début."],
    ordre: [[6739, "elle soigne et invoque des Rats Molos"], [936, "il fonce, retire des PA et empêche de bouger"], [939, "à garder pour la fin"]],
    doute: []
  },
  44: {                                                      // Repaire de Sphincter Cell
    bref: "Trois gros rats et leurs aides. Les pires sorts réagissent à la Terre, au Neutre et aux soins : réfléchissez avant de les utiliser.",
    eviter: [
      "Frapper en Terre ou en Neutre près du Rat Noir sous Kackitu : d'après les données, un joueur collé à lui meurt s'il reçoit ces dommages.",
      "Soigner un joueur sous Peste Noire : il subit d'énormes dommages. Sous Peste Blanche, il perd ses envoûtements.",
      "Finir ton tour à 1 ou 2 cases de Sphincter Cell : Rasoir vole de la vie dans tous les éléments, deux fois.",
      "Frapper le Rat Blanc toujours dans le même élément sous Rascasse : il y gagne 50 % de résistance."],
    faire: [
      "Vérifie les effets sur ton allié avant chaque soin.",
      "Tuez le Rat Noir et le Rat Blanc avant Sphincter Cell, un par un.",
      "Sphincter Cell se téléporte partout et appelle une tortue tous les 2 tours : ne laissez pas le combat traîner."],
    ordre: [[939, "il peut tuer au contact et soigne énormément"], [940, "il enlève vos bonus"], [3351, "il donne jusqu'à 6 PM à toute la troupe"], [943, "à garder pour la fin"]],
    doute: []
  },
  45: {                                                      // Donjon des Scarafeuilles
    bref: "Des Scarafeuilles arrivent par vagues : tuez-les vite, le boss lui-même est assez lent.",
    eviter: [
      "Rester aligné avec le Scarabosse à 3 cases ou moins : Picoti frappe dans les quatre éléments et le soigne.",
      "Compter sur la distance quand il lance Brouillard Empoisonné : 6 PO et 2 PM en moins pour tout le monde, un tour sur quatre.",
      "Vous coller les uns aux autres : Scaraforce touche les cases voisines."],
    faire: [
      "Garde un sort de zone pour Naissance : jusqu'à cinq Scarafeuilles Immatures d'un coup, tous les 5 tours.",
      "Vérifie l'élément de chaque Scarafeuille avant de frapper : leurs résistances changent avec la couleur."],
    ordre: [[795, "il retire 10 PM et rend les autres invisibles"], [798, "ils soignent et invoquent"], [797, "à garder pour la fin"]],
    doute: []
  },
  46: {                                                      // Repaire de Skeunk
    bref: "Skeunk soigne et renforce ses quatre filles. Réduisez l'équipe avant de vous attaquer à lui.",
    eviter: [
      "Finir ton tour collé à une sœur : Tripotée enlève tous tes envoûtements.",
      "Finir ton tour collé à Rubise : elle te prive de PA et de PM pour un tour.",
      "Finir ton tour collé à un Fauchalak : Fauche tue sur le coup.",
      "Rester aligné avec une sœur entre 3 et 9 cases : c'est la portée des Bouh M'Rang.",
      "Rester à 2 cases ou moins d'un allié : Chant Foudroyant touche la zone."],
    faire: [
      "Restez à 2 cases des sœurs : trop loin pour le contact, trop près pour les Bouh M'Rang.",
      "Détruisez les Poupées Affamées avant qu'elles explosent sur toute la carte.",
      "Skeunk enlève 2 tours à tes bonus : ne mise pas tout dessus."],
    ordre: [[783, "il tue au contact"], [677, "avec ses totems et sa paralysie"], [681, "qui bloque les téléportations"], [780, "à garder pour la fin"]],
    doute: [
      "Les quatre sœurs semblent donner chacune un bonus à Skeunk tant qu'elles sont là : soins, résistance, PM, PA. À vérifier en jeu."]
  },
  47: {                                                      // Donjon des Squelettes
    bref: "Le Chafer Rōnin peut frapper quatre fois au contact : le but est de l'empêcher de vous toucher.",
    eviter: [
      "Finir ton tour collé à lui : Bushido vole de la vie, jusqu'à quatre fois par tour, et touche la case derrière toi.",
      "Gaspiller tes gros sorts sur ses illusions : Bunshin crée des copies et finit son tour.",
      "Rester devant un Rib avec un mur derrière toi : il repousse de 5 cases."],
    faire: [
      "Restez à plus de 5 cases (4 PM), quitte à encaisser Kikoha à distance.",
      "Un sort de zone aide à trouver le vrai Rōnin parmi ses illusions."],
    ordre: [[3240, "il fonce, empoisonne et baisse la résistance Eau"], [108, "il renvoie des dommages"], [3238, "le boss"]],
    doute: []
  },
  48: {                                                      // Donjon des Tofus
    bref: "Des Tofus très rapides (10 PM et plus) : impossible de les fuir, il faut les tuer au fur et à mesure.",
    eviter: [
      "Dépenser tous tes PA après une Graine Empoisonnée (Tofoune) : elle blesse pour chaque PA utilisé, pendant 5 tours.",
      "Rester aligné avec le Batofu à 10 cases ou moins : il lance un Tofu, qui reste ensuite en jeu."],
    faire: [
      "Mettez-vous dos aux obstacles, côte à côte : moins de cases libres autour de vous, moins de Tofus au contact.",
      "Utilisez vos sorts de zone : ils arrivent groupés."],
    ordre: [[808, "il donne PA et Agilité à tous les autres"], [804, "elle soigne et donne des PA"], [4824, "il se renforce avec le temps"], [800, "à garder pour la fin"]],
    doute: []
  },
  49: {                                                      // Antre du Blop Multicolore Royal
    bref: "Quatre Blops Royaux et leur roi : chacun vole de la vie et appelle des renforts tous les 3 tours.",
    eviter: [
      "Rester à 4 cases ou moins de plusieurs Blops Royaux : chacun vole de la vie et 1 PM.",
      "Compter sur les soins quand le boss lance Blopagation : toute l'équipe devient Insoignable un tour.",
      "Frapper un Blop dans l'élément où il vient d'être protégé : 100 % de résistance pendant 3 tours.",
      "Laisser les petits Blops s'accumuler."],
    faire: [
      "Tuez un Blop Royal à la fois : chaque mort arrête un vol de vie et des invocations.",
      "Soigne-toi avant le tour du boss, pas après.",
      "Garde deux éléments différents : chaque Blop protège contre le sien (Coco Air, Griotte Feu, Indigo Eau, Reinette Terre)."],
    ordre: [[1184, "commencez par les Blops Royaux, un par un"], [1183, "s'il soigne les autres"], [1188, "à garder pour la fin"]],
    doute: [
      "Le sort Bloprêt Royal lie les Blops entre eux, mais son effet n'est pas lisible dans les données."]
  },
  50: {                                                      // Tofulailler Royal
    bref: "Le Tofu Royal a 30 PM : il ira où il veut. Tenez-vous dispersés et frappez-le quand il s'approche.",
    eviter: [
      "Vous regrouper : Écrasement Royal touche à 2 cases autour de lui et retire 1 à 2 PA.",
      "Vous aligner devant un Tofuzmo : son bec traverse 8 cases.",
      "Dépenser beaucoup de PA sous Graine Toxique (Tofubine) : le poison dure 5 tours.",
      "Rester à 3 cases ou moins d'un allié visé par un Tofu Dodu : il érode et retire des PA en zone."],
    faire: [
      "Ne courez pas après lui : il vient tout seul au contact, frappez-le à ce moment-là.",
      "Bloquez-le entre des obstacles ou retirez-lui beaucoup de PM.",
      "Tuez les Tofubines : elles donnent 2 à 3 PA à leurs voisins."],
    ordre: [[3301, "elle soigne et donne des PA"], [3302, "il protège et érode"], [807, "le plus fort en ligne"], [382, "à garder pour la fin"]],
    doute: []
  },
  51: {                                                      // Laboratoire du Tynril
    bref: "Quatre Tynrils identiques, un par élément. Ils détruisent ta résistance dans leur élément, puis se soignent entre eux d'un seul coup.",
    eviter: [
      "Finir ton tour collé à un Tynril : de n'importe où, il t'enlève toute résistance dans son élément, puis son coup au contact devient énorme.",
      "Blesser un Tynril sans le tuer quand un autre est collé à lui : un seul soin lui rend toute sa vie.",
      "Vous répartir sur plusieurs Tynrils à la fois."],
    faire: [
      "Tenez-vous loin : ils n'ont que 2 PM et ne frappent qu'au contact. Attention, ils peuvent échanger leurs places.",
      "Séparez-les : le soin demande d'être collé à l'autre.",
      "Tuez-en un en un seul tour, puis passez au suivant.",
      "Écorce Putride (Abrakleur Sombre) te blesse quand tu frappes ses alliés : attends un tour."],
    ordre: [[1029, "elle baisse vos résistances en zone"], [1077, "il punit chaque attaque"], [1087, "ensuite un Tynril à la fois, le plus isolé d'abord"]],
    doute: []
  },
  52: {                                                      // Château du Wa Wabbit
    bref: "Le Wa Wabbit divise les dommages de toute son équipe et retire votre Puissance : tout se joue dans les tours creux.",
    eviter: [
      "Lancer tes plus gros sorts juste après Awmuwe Woyale : 30 % de dommages en moins sur tous les monstres pendant 2 tours.",
      "Rester devant un Wo Wabbit avec un mur derrière toi : 6 cases de poussée.",
      "Vous regrouper : Grand Pa Wabbit frappe et retire PA et PM dans un rayon de 2 cases.",
      "Laisser le Wa Wabbit seul trop longtemps : une fois le dernier de son équipe, ses sorts deviennent bien plus forts."],
    faire: [
      "Attends deux tours, puis concentrez tout : l'armure ne revient que tous les 5 tours.",
      "Tuez la Cawotte Woyale quand elle gêne : il peut en poser une tous les 2 tours.",
      "Entamez-le avant de tuer son dernier garde, pour le finir dans la foulée."],
    ordre: [[97, "il invoque sans arrêt"], [99, "il soigne et paralyse en zone"], [180, "pour la fin, hors de son armure"]],
    doute: []
  },
  53: {                                                      // Salle du Minotot
    bref: "Le Minotot est lent et a peu de portée, mais un contact avec lui te met hors jeu pendant 3 tours.",
    eviter: [
      "Finir ton tour collé au Minotot, en croix : Destinos te retire tous tes PA pendant 3 tours, te brûle et enlève tes envoûtements.",
      "Rester aligné avec lui à 4 cases ou moins : Mythos vole de la vie et 2 PA, deux fois par tour.",
      "Laisser le Minotoror t'approcher : il repousse de 6 cases, parfois droit sur le Minotot.",
      "Rester aligné avec un Mominotor à 8 cases ou moins : il t'attire."],
    faire: [
      "Le Minotot soigne toute son équipe deux tours de suite avec Kitos : retire-lui des PA pour l'en empêcher (ce sort en coûte 15).",
      "Tuez les autres d'abord, en gardant toujours plus de 5 cases avec lui.",
      "Un allié pris par Destinos ? Protégez-le et éloignez les monstres : il ne peut plus agir."],
    ordre: [[668, "il donne des PM aux autres"], [121, "le plus mobile des gros monstres"], [831, "il attire vers les autres"], [827, "à garder pour la fin"]],
    doute: [
      "Le labyrinthe change au hasard à chaque tour : les données ne permettent pas de le prévoir."]
  },
  54: {                                                      // Serre du Royalmouth
    bref: "Royalmouth est Invulnérable. Il faut le pousser sans le cogner contre un obstacle.",
    eviter: [
      "Le pousser contre un mur ou un combattant : les dommages de poussée le mettent en fureur. Ses alliés gagnent 100 dommages, et il peut tuer les joueurs alignés avec lui.",
      "Rester en croix à 3 cases ou moins de lui : il attire et retire des PM.",
      "Finir ton tour collé à lui : Lichemouth vole de la vie.",
      "Laisser vivre un Boufmouth de guerre près de toi : il enlève 50 % de résistance partout."],
    faire: [
      "Pousse-le ou attire-le d'une ou deux cases, vers un espace vide : il devient vulnérable un tour.",
      "Attention, il gagne alors 4 PM : éloignez-vous après l'avoir frappé.",
      "Tuez les Boufmouths : chaque mort lui enlève un bonus."],
    ordre: [[2851, "il fait tomber vos résistances"], [2852, "il donne des PM au boss"], [2850, "il lui donne de la Puissance"], [2854, "juste après une poussée propre"]],
    doute: []
  },
  55: {                                                      // Excavation du Mansot Royal
    bref: "Le Mansot Royal est Invulnérable. D'après les données, il faut soigner un joueur collé à lui pour lever sa protection.",
    eviter: [
      "Rester à côté du joueur que l'on soigne près du boss : le soin déclenche des dommages Eau en croix autour de lui.",
      "Tuer tous ses compagnons d'abord : chaque mort lui donne de la vie, des dommages et 1 PM.",
      "Finir ton tour collé à lui sans plan : Mansolénoïde fait plus mal quand il est blessé.",
      "Te placer en ligne derrière un allié face à un Timansot : Mansotise traverse 10 cases."],
    faire: [
      "Envoyez un seul joueur solide au contact, puis soignez-le de loin : le boss devient vulnérable pour plusieurs tours.",
      "Attaquez-le ensuite tous ensemble, plutôt que ses compagnons.",
      "S'il est vulnérable, il se donne un bouclier tous les 4 tours : frappez fort juste après."],
    ordre: [[2857, "elle ressuscite les morts : la seule à tuer tôt"], [2848, "une fois vulnérable"], [2849, "les autres ensuite"]],
    doute: []
  },
  56: {                                                      // Épave du Grolandais violent
    bref: "Ben le Ripate est Invulnérable, et tout tourne autour du Hamrack qu'il fait apparaître.",
    eviter: [
      "Finir ton tour à 4 cases ou moins de lui, en croix : il attire de 3 cases et frappe selon sa vie perdue.",
      "Le pousser ou le porter : il est Lourd.",
      "Finir ton tour collé à un Vigie Pirate : tu perds tous tes PM.",
      "Vous mettre à la file devant un fantôme : presque tous frappent 2 à 4 cases en ligne."],
    faire: [
      "Observe le Hamrack dès qu'il apparaît (tous les 2 tours environ) : il est lié à la protection de Ben.",
      "Tuez d'abord les autres pirates, qui frappent fort mais n'ont que 3 à 5 PM.",
      "Plus Ben a perdu de vie, plus il fait mal : gardez de quoi le finir d'un coup."],
    ordre: [[2876, "il immobilise et empêche les soins"], [2875, "il appelle des renforts et soigne"], [2881, "il donne 4 PO aux autres"], [2877, "Ben, une fois vulnérable"]],
    doute: [
      "Les données montrent un lien entre Hamrack et l'invulnérabilité de Ben, mais pas la marche à suivre."]
  },
  57: {                                                      // Hypogée de l'Obsidiantre
    bref: "L'Obsidiantre est Invulnérable. Il faut qu'un joueur subisse des dommages de poussée juste à côté de lui.",
    eviter: [
      "Pousser un monstre contre un obstacle : il soigne tous ses voisins et leur donne des dommages.",
      "Rester aligné avec le boss jusqu'à 10 cases : Objection vole de la vie, deux fois.",
      "Finir ton tour à 3 cases ou moins de lui quand il est blessé : Scie Licate fait plus mal.",
      "Oublier les Zombis : un Atomystique peut les faire exploser."],
    faire: [
      "Placez un joueur solide collé à l'Obsidiantre, contre un obstacle, puis poussez-le : le boss devient vulnérable 3 tours.",
      "Ce joueur et ses voisins gagnent aussi 50 dommages : profitez-en.",
      "Prévoyez de quoi pousser un allié avant de lancer le combat."],
    ordre: [[2866, "il ressuscite et fait exploser les morts"], [2865, "il donne 100 dommages et 2 PM"], [2924, "dès qu'il est vulnérable"]],
    doute: []
  },
  58: {                                                      // Tanière Givrefoux
    bref: "Deux boss : le Tengu, Invulnérable, et la Fuji. Tous les deux peuvent tuer un joueur collé à eux.",
    eviter: [
      "Finir ton tour collé au Tengu : Mornifle tue, une fois tous les 3 tours.",
      "Finir ton tour collé à la Fuji : Progéniture tue et change le joueur en Givrefoux, à chaque tour.",
      "Rester aligné avec le Tengu entre 2 et 8 cases : il attire de 3 cases.",
      "Déplacer un Yokaï ou frapper un Yomi avec une arme sans plan : ils réagissent sur toute leur ligne."],
    faire: [
      "Restez toujours à plus de 5 cases des deux boss, avec de quoi vous éloigner : le Tengu a 5 PM, la Fuji 4.",
      "Le Tengu perd son invulnérabilité pendant 4 tours quand il lance Toison Givrée : gardez vos gros sorts.",
      "Quand la Fuji meurt, les autres gagnent beaucoup de dommages pour un tour : éloignez-vous avant."],
    ordre: [[2888, "le Yokaï et le Yomi semblent liés à la Toison"], [2890, "il retire 4 PA"], [3234, "la Fuji, à distance"], [2967, "le Tengu, vulnérable"]],
    doute: [
      "Les états Floutage (Yokaï) et Fulguration (Yomi), donnés au Tengu, semblent déclencher Toison Givrée : à vérifier en jeu."]
  },
  59: {                                                      // Antre du Korriandre
    bref: "Korriandre est Invulnérable et pose des glyphes qui tuent. Lis les cases avant chaque déplacement.",
    eviter: [
      "Marcher ou finir ton tour sur les glyphes Daivain et Daidisse : ils tuent un joueur.",
      "Frapper une Mérulette à distance : elle renvoie toute l'équipe à sa position de début de combat.",
      "Rester aligné avec Korriandre à 4 cases ou moins : il attire de 3 cases.",
      "Dépenser beaucoup de PA sous l'effet d'un Dramanite : il blesse pour chaque PA utilisé et retire jusqu'à 6 PM."],
    faire: [
      "Frappe les Mérulettes au corps à corps.",
      "Garde des PM pour sortir des glyphes : les pertes de PM sont ce qu'il y a de plus dangereux ici.",
      "Utilise le Sporakne : d'après les données, sa mort au bon endroit lève l'invulnérabilité."],
    ordre: [[2895, "il retire 6 PM, ce qui te laisse sur les glyphes"], [2900, "au corps à corps, pour éviter le retour au départ"], [2968, "le boss, une fois vulnérable"]],
    doute: [
      "Il semble qu'il faille faire mourir le Sporakne sur un glyphe Daidisse : à vérifier en jeu."]
  },
  60: {                                                      // Cavernes du Kolosso
    bref: "Deux boss liés : tant que Professeur Xa vit, vous ne pouvez presque pas être soignés, mais sa mort rend Kolosso bien plus fort.",
    eviter: [
      "Compter sur les soins tant que Professeur Xa est en vie.",
      "Finir ton tour collé à Kolosso (Razepoutine frappe en cône) ou à Professeur Xa (−4 PA).",
      "Tuer Professeur Xa trop tôt : sa mort soigne les monstres, leur donne beaucoup de dommages, et Kolosso gagne PM et Puissance.",
      "Frapper un Croleur au corps à corps : il esquive et devient invisible.",
      "Frapper une Blérice avec une arme : elle prive tout le monde de PM."],
    faire: [
      "Professeur Xa ressuscite un mort : achevez les petits monstres quand vous pouvez enchaîner sur lui.",
      "Kolosso est Invulnérable : il ne perd cette protection qu'un tour à la fois. Gardez vos gros sorts pour ce tour.",
      "Tuez un seul petit monstre à la fois : chacun réagit quand il est blessé."],
    ordre: [[2966, "elle bloque les déplacements"], [2885, "il se soigne à chaque coup"], [2992, "quand Kolosso est déjà affaibli"], [2986, "pendant ses tours de vulnérabilité"]],
    doute: [
      "D'après les données, ce sont des dommages d'invocations ou indirects qui lèvent l'invulnérabilité de Kolosso : à vérifier en jeu."]
  },
  61: {                                                      // Antichambre des Gloursons
    bref: "Contre le Glourséleste, le piège mortel est la poussée : un joueur poussé contre un obstacle meurt.",
    eviter: [
      "Subir des dommages de poussée : d'après les données, ils tuent le joueur sur le coup. Ne reste jamais dos à un mur, à un allié ou à un monstre.",
      "Lui retirer des PM ou de la portée : cela semble débloquer Petit Glours Brun, qui ressuscite un allié mort avec toute sa vie.",
      "Frapper un Glourmand à distance : il pousse beaucoup plus fort.",
      "Rester en ligne avec un Glouragan que l'on frappe : il attire tout le monde."],
    faire: [
      "Frappe le Glourséleste au corps à corps : cela retire son invulnérabilité, mais il te repousse de 4 cases. Vérifie que rien ne se trouve derrière toi.",
      "Enchaîne dans le même tour avec tes sorts à distance : l'invulnérabilité revient dès qu'un joueur commence son tour. Chacun doit donc refaire le coup de mêlée.",
      "Il a 8 PM : l'attendre au milieu du terrain, loin des murs, est plus sûr que de courir après lui."],
    ordre: [[2987, "il est le plus dangereux pour les poussées"], [2988, "il regroupe toute l'équipe"], [2864, "à garder pour la fin"]],
    doute: [
      "Les conditions exactes de Petit Glours Brun ne sont pas claires dans les données."]
  },
  62: {                                                      // Donjon de la mine de Sakaï
    bref: "Grolloum est Invulnérable. Il faut faire mourir un monstre déjà ressuscité (état Zombi) juste à côté de lui.",
    eviter: [
      "Lui retirer des PM : il gagne alors des résistances énormes.",
      "Finir ton tour collé à lui : Banquise retire 4 PO et le soigne.",
      "Frapper un Ouilleur sans le tuer : il devient très fort pendant un tour.",
      "Soigner sans regarder : un Perkü peut transformer un soin en dommages."],
    faire: [
      "Laisse-le ressusciter un monstre avec Cycle : le mort revient en Zombi, avec très peu de vie.",
      "Amène ce Zombi au contact de Grolloum et tue-le là : l'invulnérabilité tombe pour un tour.",
      "Tuez les autres monstres loin de lui avant, pour choisir celui qui reviendra : c'est toujours le dernier mort."],
    ordre: [[2934, "il se renforce quand il est blessé"], [2936, "il gêne les soins"], [2942, "le boss, juste après la mort d'un Zombi"]],
    doute: []
  },
  66: {                                                      // Potager d'Halouine
    bref: "Halouine rend invulnérable un allié en relevant un mort, et fait payer les coups portés aux malades.",
    eviter: [
      "Vous aligner avec elle entre 2 et 6 cases : Râttirance attire de 5 cases et donne Pesanteur.",
      "Rester à 2 cases ou moins d'un allié touché par Peste Issyde : quand il est blessé, la moitié des dommages se répand autour de lui.",
      "Frapper le monstre qu'elle vient de relever : il est Invulnérable pendant un tour."],
    faire: [
      "Écarte-toi du malade dès qu'il est marqué : la zone fait 2 cases.",
      "Tuez-la avant ses gardes si possible : sans mort, pas de plante zombie. Sinon, occupez les cases à son contact."],
    ordre: [[3308, "il fait perdre 4 PM avec ses toiles"], [3307, "il retire 4 PM et bloque les soins"], [3306, "Halouine dès que la voie est libre"]],
    doute: []
  },
  67: {                                                      // Transporteur de Sylargh
    bref: "Sylargh est Invulnérable. Il faut tuer un monstre deux fois : la seconde mort, entre 5 et 10 cases de lui, le rend vulnérable.",
    eviter: [
      "Tuer un monstre ressuscité avec plus de 90 % de ta vie : tu deviens Pacifiste.",
      "Finir ton tour collé à Sylargh ou à deux cases en ligne : Poinçon enlève tes envoûtements.",
      "Frapper un Mansordide à distance : il renvoie tous les dommages en croix.",
      "Frapper un Brikoglours au corps à corps : ses alliés gagnent beaucoup de dommages.",
      "Rester près d'un Mécanofoux qu'on frappe : il repousse tout le monde de 4 cases."],
    faire: [
      "Tuez un monstre une première fois : il revient entre 6 et 10 cases du monstre suivant, Indéplaçable, et passe son tour.",
      "Tuez-le une seconde fois à 5 à 10 cases de Sylargh : son invulnérabilité tombe.",
      "La seconde mort blesse autour d'elle : tenez-vous à distance, mais avec un peu moins de 90 % de vie."],
    ordre: [[3406, "son renvoi blesse toute l'équipe"], [3405, "il renforce les autres"], [3409, "le boss, après la seconde mort"]],
    doute: []
  },
  68: {                                                      // Salons privés de Klime
    bref: "Contre Klime, on ne peut attaquer qu'avec l'état Peau Lisse, qui se gagne en finissant son tour sur les bonnes cases.",
    eviter: [
      "Finir ton tour ailleurs que sur un glyphe quand Peau Lisse s'arrête : sans cet état, tu es Pacifiste.",
      "Laisser un monstre finir son tour sur ces glyphes : il gagne beaucoup de dommages.",
      "Rester aligné avec Klime à 7 cases ou moins : Moustache attire de 6 cases.",
      "Te tenir à exactement 6 cases d'un Harrogant ou 5 cases d'un Grodruche que l'on frappe : ils renvoient les dommages à cette distance.",
      "Rester collé à un Peunch : il enlève la moitié de ta vie perdue et 8 PM."],
    faire: [
      "Chaque monstre laisse un glyphe sur la case où il commence son tour : finis ton tour dessus.",
      "À partir du 2e tour, l'invulnérabilité de Klime tombe s'il subit des dommages de poussée sans être poussé lui-même : poussez quelqu'un d'autre contre lui.",
      "Gardez les gros sorts pour ce moment-là."],
    ordre: [[3381, "le plus dangereux au contact"], [3382, "il attire de 7 cases et retire 6 PM"], [3384, "dès qu'il est vulnérable"]],
    doute: []
  },
  69: {                                                      // Forgefroide de Missiz Frizz
    bref: "Tous les monstres sont Invulnérables. Ce sont les poussées qui enlèvent leur protection, et chacun pose un piège à poussée sous ses pieds.",
    eviter: [
      "Frapper Missiz Frizz en étant groupés : elle attire toute l'équipe autour d'elle et vous met en Surgelé, ce qui la soigne ensuite.",
      "Subir des dommages de poussée : ils érodent et blessent en plus.",
      "Rester à 4 cases ou moins de Missiz Frizz en étant Surgelé : Sang Froid vole de la vie, deux fois par tour.",
      "Frapper les autres monstres à distance : presque tous réagissent (renvoi, dommages en plus, Pesanteur)."],
    faire: [
      "Au début de ton tour, un piège apparaît sur ta case : il pousse ceux qui l'entourent. Sers-t'en près des monstres.",
      "Quand quelqu'un est poussé, l'invulnérabilité tombe autour de lui : pousse, puis frappe tout de suite.",
      "Frappe les autres monstres au corps à corps."],
    ordre: [[3386, "il renvoie les dommages autour de lui"], [3385, "il renforce ses voisins"], [3391, "pour la fin, équipe dispersée"]],
    doute: []
  },
  70: {                                                      // Laboratoire de Nileza
    bref: "Nileza change les règles selon sa vie : au-dessus de 75 %, entre 40 et 74 %, puis en dessous de 40 %. Et la zone où l'on peut l'attaquer rétrécit.",
    eviter: [
      "Rester loin de lui : il rend Pacifistes les joueurs trop éloignés, et cette zone diminue tous les 2 tours.",
      "Finir ton tour collé à un allié : d'après les données, un joueur achève ses voisins à la fin de son tour.",
      "Soigner entre 74 et 40 % de sa vie : le soigneur est blessé.",
      "Faire des coups critiques sous 40 % : chacun te retire des PM.",
      "Frapper à distance sans réfléchir : il prend ta place et laisse un glyphe derrière lui."],
    faire: [
      "Finissez avant le 8e tour : tous les 2 tours, vous perdez de la fuite, puis du tacle, puis vos téléportations, puis les soins.",
      "Quand Liqueur est active, évite les coups au corps à corps : ils le soignent.",
      "Au-dessus de 75 %, lancer des sorts augmente tes dommages mais baisse tes résistances : protège-toi."],
    ordre: [[3392, "il augmente les dommages que vous subissez"], [3394, "il empêche les soins"], [3397, "pour la fin, sans attendre"]],
    doute: []
  },
  71: {                                                      // Donjon du Comte Harebourg
    bref: "Le Comte alterne deux modes à chaque tour. Le frapper au mauvais endroit peut tuer toute l'équipe : regarde le mode, puis la symétrie, avant chaque coup.",
    eviter: [
      "Frapper sans vérifier la case d'arrivée : si quelqu'un est téléporté dans le décor, toute l'équipe meurt.",
      "Commencer ton tour sur le glyphe en croix du Comte (3 cases) : il tue.",
      "Frapper les autres monstres au corps à corps : ta confusion augmente, et tes sorts partent ailleurs.",
      "Placer une invocation comme point d'échange près d'un allié : elle tue vos alliés à 3 cases ou moins."],
    faire: [
      "Mode Alternance : c'est TOI qui es téléporté, à la symétrie par rapport au Comte. Profites-en pour te placer ou frapper les autres.",
      "Mode Mi-temps : c'est LUI qui se téléporte, à la symétrie par rapport à toi. S'il prend la place de quelqu'un, il devient vulnérable pour un tour.",
      "En Mi-temps, place un allié ou un monstre de l'autre côté de toi, à la même distance que le Comte, puis frappe.",
      "Teste ta confusion avec un petit sort au début de ton tour : elle dépend de ta vie restante."],
    ordre: [[3410, "débarrassez-vous des monstres voisins pour avoir de la place"], [3416, "le Comte, un tour sur deux"]],
    doute: [
      "L'angle exact de la confusion selon les paliers de vie est à lire en jeu, sur la case visée."]
  },
  73: {                                                      // Aquadôme de Merkator
    bref: "Merkator devient plus fort chaque fois qu'on le frappe à distance, sans limite : ce combat se gagne au corps à corps.",
    eviter: [
      "Frapper Merkator à distance : dommages réduits, et il gagne des dommages pour tout le combat.",
      "Lui retirer des PM, ou en retirer aux autres : chaque essai te vole de la vie.",
      "Rester dans le glyphe en croix de l'Eskoglyphe : il tue, et reste 3 tours.",
      "Frapper un monstre au corps à corps avec des alliés en croix autour de lui : ils sont poussés de 3 cases.",
      "Rester aligné avec Merkator après Baphe Thysca : au tour suivant, il attire de 11 cases et retire 4 PM."],
    faire: [
      "Mettez-vous en diagonale des monstres frappés au corps à corps, pas en croix.",
      "Un Pikoleur t'a attiré ? Éloigne-toi vite : il frappe à 4 cases autour de lui au tour suivant.",
      "Essayez de finir vite : à partir du 6e tour, Merkator ressuscite un allié mort."],
    ordre: [[3543, "ses glyphes tuent"], [3535, "il rassemble l'équipe puis frappe en zone"], [3534, "pour la fin, au corps à corps"]],
    doute: []
  },
  74: {                                                      // Pyramide d'Ombre
    bref: "Le combat se joue sur la lumière : l'Ombre n'est vraiment vulnérable que dans la lumière, et devient plus forte dans la pénombre.",
    eviter: [
      "Pousser ou attirer l'Ombre : elle gagne 100 de Puissance pour un tour.",
      "Vous regrouper à 3 cases ou moins d'elle : Distorsion touche toute la zone, plus fort chaque fois qu'elle est blessée dans la pénombre.",
      "Finir ton tour collé à un Panterreur : −10 PM.",
      "Rester dos à un mur près d'un Brutopak : il détruit ta résistance à la poussée."],
    faire: [
      "Repère les deux sources de lumière dès le début, et bats-toi près d'elles.",
      "Un échange de place avec l'Ombre semble annulé aussitôt : ne compte pas dessus pour la placer.",
      "Reste au-dessus de la moitié de ta vie près d'un Caznoar : en dessous, Aigriffure frappe deux fois plus fort."],
    ordre: [[3567, "il immobilise et piège la zone autour de lui"], [3566, "il soigne les autres au début de son tour"], [3568, "il rend les poussées mortelles"], [3564, "à garder pour la fin"]],
    doute: [
      "Le fonctionnement précis des lumières (portée, déplacement) n'est pas clair dans les données."]
  },
  75: {                                                      // Grotte de Kanigroula
    bref: "Chaque monstre tué vous affaiblit pour tout le combat, et la mort du boss renforce les autres : choisissez bien votre ordre.",
    eviter: [
      "Tuer tous les autres monstres d'abord : chaque mort vous retire 50 de Puissance et 10 % de résistance.",
      "Subir des dommages de poussée d'un Kaniblou : ton tour est annulé.",
      "Laisser tes invocations près de Kanigroula : elle peut en tuer une tous les 2 tours.",
      "Frapper un Orfélin au corps à corps pendant Boubou : il ne subit rien."],
    faire: [
      "Restez à 2 cases les uns des autres en début et fin de tour : vous gagnez Puissance et critiques. Écartez-vous seulement si une zone arrive.",
      "Tuez un ou deux monstres gênants, puis Kanigroula, puis le reste.",
      "Elle donne 3 PA à toute sa troupe tous les 2 tours : gardez vos protections pour ces tours-là."],
    ordre: [[3561, "il peut annuler un tour et soigne"], [3559, "elle retire 4 PO de très loin"], [3556, "sans attendre la fin"], [3557, "ensuite les autres"]],
    doute: []
  },
  76: {                                                      // Palais du roi Nidas
    bref: "Nidas échange sa place avec ses coffres et rend coup pour coup. Le vrai danger est le Lévitrof : une cible marquée meurt un tour plus tard.",
    eviter: [
      "Ignorer les Reflets Placides du Lévitrof : le joueur marqué meurt au tour suivant si personne ne réagit.",
      "Éroder la vie de Nidas : Liquidation frappe selon SA vie érodée.",
      "Rester aligné avec lui à 6 cases ou moins : Attrape-Mutin attire, jusqu'à 3 fois.",
      "Laisser agir longtemps un Barbétoal : il devient plus fort à chaque sort, pour tout le combat."],
    faire: [
      "Un allié est marqué ? Frappez aussitôt le Lévitrof : cela retire la marque.",
      "Tuez le Lévitrof en premier si vous le pouvez.",
      "Un Paspartou rend ses voisins Invulnérables : séparez les monstres."],
    ordre: [[3655, "il peut condamner un joueur tous les 3 tours"], [3656, "il rend ses voisins Invulnérables"], [3654, "il se renforce sans fin"], [3648, "à garder pour la fin"]],
    doute: []
  },
  77: {                                                      // Fabrique de Malléfisk
    bref: "Chaque coup porté au Malléfisk vous rend plus forts, lui et toi, pour tout le combat. Peu de coups, mais des gros.",
    eviter: [
      "Le frapper avec beaucoup de petits sorts : chaque coup donne 100 de Puissance à celui qui frappe, mais aussi à lui.",
      "Le grignoter sous la moitié de sa vie : chaque coup lui donne alors un bouclier de 500 pour le tour.",
      "Utiliser l'érosion sur lui avant le 5e tour : Nonoube Noharnak frappe tous les joueurs selon la vie érodée.",
      "Rester en diagonale à 3 cases ou moins de lui : il échange sa place avec la tienne."],
    faire: [
      "Confiez les attaques à un ou deux personnages : ce sont eux qui gagnent la Puissance.",
      "Visez une victoire avant ou autour du 5e tour : ensuite, il a un bouclier de 1 000.",
      "Un Précieux qui n'est pas tué frappe de plus en plus fort : ne le laisse pas mordre à répétition."],
    ordre: [[3663, "il soigne ses alliés"], [3667, "il gagne en dommages à chaque morsure"], [3652, "le Malléfisk avant le 5e tour"]],
    doute: []
  },
  79: {                                                      // Galerie du Phossile
    bref: "Tous les 4 tours, le Phossile tue tous les joueurs à 3 cases ou moins de lui. Comptez les tours.",
    eviter: [
      "Être à 3 cases ou moins du Phossile au moment de l'Abîme : la première fois après 4 tours, puis tous les 4 tours.",
      "Te faire attirer juste avant : Épicentre attire de 2 cases en ligne, jusqu'à 7 cases.",
      "Finir ton tour à côté de lui : Bain de Lave raccourcit tes bonus et brûle.",
      "Pousser tes alliés sans raison : un joueur déplacé laisse un glyphe derrière lui."],
    faire: [
      "Notez le numéro du tour et éloignez-vous à plus de 5 cases au 4e, au 8e, au 12e…",
      "Entre deux Abîmes, approchez et frappez fort.",
      "Vous recevez un petit bouclier et 1 PM à la fin de chaque tour : utilisez ce PM pour garder vos distances."],
    ordre: [[3662, "ses effets changent selon l'allié visé, et elle soigne"], [3660, "il se soigne quand on le frappe au corps à corps"], [3659, "il annule les dommages à distance autour de lui"], [3651, "à garder pour la fin"]],
    doute: []
  },
  80: {                                                      // Volière de la Haute Truche
    bref: "Laissez les armes de côté : un coup d'arme rend la Haute Truche Invulnérable et renforce ses alliés.",
    eviter: [
      "La frapper avec une arme : Invulnérable pendant 2 tours, et ses alliés gagnent 200 de Puissance.",
      "Faire durer le combat : elle gagne 1 PA à chaque tour, jusqu'à pouvoir lancer ses gros sorts à 12 PA.",
      "Finir ton tour collé à elle : elle baisse tes résistances de 20 % à chaque coup.",
      "Donner des PA aux autres truches sans le vouloir : la Gruche réagit au retrait de PM, le Truchmuche aux coups à distance, le Truchon aux coups de mêlée."],
    faire: [
      "Attaquez-la avec des sorts, à distance : elle réduit les dommages de mêlée.",
      "Retirez-lui des PA : ses pires sorts en demandent 12.",
      "Tuez une truche avant qu'elle n'atteigne 11 ou 12 PA : chacune garde un gros sort pour ce moment-là."],
    ordre: [[3621, "sa Bouffée de Chaleur enlève 40 % de ta vie"], [3620, "il fait tomber toutes vos résistances"], [3619, "ensuite la Gruche"], [3618, "à garder pour la fin"]],
    doute: []
  },
  81: {                                                      // Ring du Capitaine Ekarlatte
    bref: "Le Capitaine déplace tout le monde et retire PA et PM. Quand on le blesse, il revient à sa position précédente : il faut l'anticiper.",
    eviter: [
      "Rester aligné avec lui à 5 cases ou moins : Case Départ te renvoie à ta place de début de combat.",
      "Rester à 4 cases ou moins de lui avec un gros sort prévu : sous Tourbilaule, te frapper soigne celui qui te frappe.",
      "Vous regrouper : Milimaître retire 5 PA dans un rayon de 2 cases.",
      "Vous aligner avec un Tromblion : sa Décharge traverse toute la carte."],
    faire: [
      "Il revient en arrière après chaque coup : frappez-le de l'endroit où il était avant.",
      "S'il échange sa place avec quelqu'un en revenant, il se soigne : gardez libre la case d'où il vient.",
      "Tuez le Milimaître en premier pour garder vos PA."],
    ordre: [[3730, "il retire 5 PA et 3 PM"], [3731, "ses tirs grossissent à chaque lancer"], [3734, "il fait très mal au contact"], [3753, "à garder pour la fin"]],
    doute: []
  },
  82: {                                                      // Cave du Toxoliath
    bref: "Frapper le Toxoliath t'empoisonne pour chaque PM utilisé : déplace-toi d'abord, frappe ensuite, et ne bouge plus.",
    eviter: [
      "Te déplacer après avoir frappé le Toxoliath : l'état Toxmose blesse pour chaque PM utilisé, pendant 2 tours.",
      "Rester sur les glyphes de Poison Volatil, à partir du 5e tour.",
      "Rester à 1 ou 2 cases de lui : Flacune part 3 fois par tour.",
      "Frapper un Scoliopode à distance : il te rend Insoignable.",
      "Vous coller à un Lucrane quand vous le frappez : il renvoie la moitié des dommages à tous ses voisins."],
    faire: [
      "Commence ton tour par ton déplacement, et finis par tes attaques.",
      "Un Lucrane qui subit des dommages de poussée ne renvoie plus rien : poussez-le contre un obstacle.",
      "Finissez avant que le poison du 5e tour s'installe."],
    ordre: [[3738, "il retire 5 PA dans un rayon de 2 cases"], [3735, "au corps à corps"], [3739, "il retire 3 PO"], [3752, "à garder pour la fin"]],
    doute: []
  },
  83: {                                                      // Trône de la Cour Sombre
    bref: "Chaque joueur fait apparaître un Bonbombe près de lui à chaque tour. Bien placés, ils se désamorcent et vous sauvent. Mal placés, ils tuent.",
    eviter: [
      "Finir ton tour aligné avec un Bonbombe, même de loin : son explosion en croix tue les joueurs.",
      "Aligner deux Bonbombes : ils se tuent entre eux.",
      "Oublier la Mort en Sursis : la cible meurt au bout de 6 tours si elle n'est pas soignée par un Bonbombe désamorcé.",
      "Finir ton tour collé à la Reine : Coup Critique est son attaque la plus forte."],
    faire: [
      "Décalez les Bonbombes en diagonale les uns des autres : l'explosion désamorce ceux qui sont en diagonale.",
      "Un Bonbombe désamorcé soigne entièrement et retire la Mort en Sursis : garde-le pour le joueur marqué.",
      "Chaque Bonbombe en vie réduit les dommages reçus par la Reine : frappez-la juste après leurs explosions."],
    ordre: [[3747, "il ajoute ses propres bombes"], [3750, "il soigne les autres"], [3726, "à garder pour la fin"]],
    doute: []
  },
  84: {                                                      // Ventre de la Baleine
    bref: "Tout le monde est Invulnérable. Chaque dommage est renvoyé vers une Malamibe, qui tue l'équipe entière 2 tours après son apparition : il faut la détruire à chaque fois.",
    eviter: [
      "Laisser une Malamibe plus de 2 tours : elle tue toute l'équipe.",
      "Relancer le compteur des monstres : ils meurent seuls au bout de 3 tours, sauf si vous faites ce qui les relance.",
      "Soigner quand un Tabacille est là, ou déplacer un Virustine, ou lui retirer des PM.",
      "Finir ton tour à 5 cases ou moins d'un Bacterrib.",
      "Finir ton tour collé au Protozorreur : il retire 6 PA et 6 PM."],
    faire: [
      "Frappez n'importe quel monstre pour envoyer les dommages dans la Malamibe.",
      "Reste collé au Verminocule, et frappe le Pataugerme dans les quatre éléments à chaque tour : c'est la seule façon de les laisser mourir.",
      "Pour le Protozorreur : un glyphe apparaît sous un joueur attaqué. S'il passe dessus, il entre en Infection et meurt au bout de 6 tours, à condition de rester infecté à la fin de chacun de ses tours."],
    ordre: [[3823, "le plus simple : il suffit de ne pas soigner"], [3825, "tenez-vous loin"], [3827, "quatre éléments par tour"], [3828, "avec l'Infection"]],
    doute: []
  },
  85: {                                                      // Mégalithe de Fraktale
    bref: "Tous les monstres de Fraktale renvoient la moitié des dommages autour d'eux : frapper en groupe serré vous blesse vous-mêmes.",
    eviter: [
      "Rester à 2 cases ou moins d'un monstre que l'on frappe : tu prends la moitié des dommages.",
      "Finir ton tour collé à un Gromorso : Massassine tue, sans condition.",
      "Frapper une Farfacette au corps à corps quand elle est protégée : tu es repoussé de 4 cases.",
      "Arriver blessé au 4e tour : Instabilité Temporelle vole de la vie à toute l'équipe."],
    faire: [
      "Frappez à 3 cases ou plus, et profitez-en : les monstres groupés se blessent entre eux.",
      "Le Gromorso n'a que 2 PM : gardez vos distances, mais il peut échanger sa place avec toi à 3 cases.",
      "Déplacer Fraktale lui donne 1 PM : évitez de le pousser pour rien."],
    ordre: [[3854, "il tue au contact"], [3855, "elle augmente les dommages que tu subis"], [3852, "pour la fin, à distance"]],
    doute: []
  },
  86: {                                                      // Horologium de XLII
    bref: "Les monstres de XLII changent de comportement au-dessus et en dessous de la moitié de leur vie. Beaucoup de leurs sorts touchent aussi leurs alliés.",
    eviter: [
      "Finir ton tour à 3 cases ou moins de XLII : Souffle Démoniaque part 3 fois et rend Pacifiste.",
      "Laisser un Trezz juste sous la moitié de sa vie : il gagne 50 de Puissance à chaque coup.",
      "Rester à côté d'un Trantroa blessé : ses poings font plus mal quand il a perdu de la vie.",
      "Être toi-même sous la moitié de ta vie près d'un Vindeux que l'on frappe : la moitié des dommages se propage autour de toi."],
    faire: [
      "Passe chaque monstre de la moitié à zéro en un seul tour.",
      "Un Vindeux au-dessus de la moitié soigne ses alliés quand il est frappé : isole-le.",
      "Restez à 5 cases ou plus de XLII : il a 5 PM et une portée de 3."],
    ordre: [[3841, "il soigne les autres"], [3840, "il vole 4 PM et empêche les soins"], [3842, "il fait très mal une fois blessé"], [3849, "à garder pour la fin"]],
    doute: [
      "XLII pose aussi un élément lié à l'heure, dont l'effet n'est pas lisible dans les données."]
  },
  87: {                                                      // Œil de Vortex
    bref: "Vortex reste Invulnérable tant que ses compagnons ne sont pas morts pour de bon. Chacun doit être tué deux fois, à la même Heure.",
    eviter: [
      "Tuer un monstre au hasard : il revient avec le bonus de l'Heure, et Vortex le gagne aussi.",
      "Tuer aux Heures IV, V, VIII et XI : elles donnent des PM, une grosse réduction des dommages, des PA ou de la vie.",
      "Rester aligné avec l'Auroraire : En temps et en heure frappe en croix autour de lui, où qu'il soit.",
      "Marcher sur les glyphes des monstres sans raison : ils échangent les places et avancent l'Heure."],
    faire: [
      "L'Auroraire avance d'une Heure au début du tour de chaque joueur : comptez à voix haute qui jouera à quelle Heure.",
      "Première mort à une Heure peu gênante (II, VII ou X), seconde mort à la même Heure, un tour de cadran plus tard.",
      "Un joueur qui a tué au moins un monstre par Heure subit 25 % de dommages en moins.",
      "Une fois tous les compagnons morts, tout le monde revient à sa place de départ et Vortex devient vulnérable."],
    ordre: [[3837, "il double les dommages du prochain coup reçu et retire 4 PM"], [3834, "puis les autres, un par un"], [3835, "à la fin"]],
    doute: []
  },
  88: {                                                      // Cache de Kankreblath
    bref: "Kankreblath se téléporte, devient invisible et ramène un allié : prévoyez qu'il arrive au milieu de vous.",
    eviter: [
      "Vous aligner devant lui : Blathération touche 6 cases en ligne depuis son contact.",
      "Vous regrouper à 3 cases ou moins de lui : Kankroulahoup vous blesse et soigne ses alliés.",
      "Laisser quelqu'un collé au Mirgrillon : 2 PA en moins et une case de recul."],
    faire: [
      "L'état Pesanteur empêche sa téléportation : si l'un de vous peut l'appliquer, gardez-le pour lui.",
      "Restez à plus de 2 cases du Sakarien : Frappe circulaire touche tout autour de lui."],
    ordre: [[3941, "il donne PM et Puissance à toute son équipe"], [3943, "il frappe fort en zone et invoque"], [3945, "à garder pour la fin"]],
    doute: []
  },
  90: {                                                      // Crypte de Kardorim
    bref: "Un combat de mêlée tout simple : le boss ne frappe qu'à une ou deux cases devant lui.",
    eviter: [
      "Finir ton tour collé à Kardorim : Casse-crâne est son seul sort de dégâts, et il touche aussi la case derrière toi.",
      "Rester aligné à 6 cases ou moins d'un Chafer Éclaireur : sa flèche brûle encore au tour suivant."],
    faire: [
      "Tenez-vous à plus de 5 cases du boss (4 PM), ou tuez-le vite : il n'a presque pas de vie.",
      "Garde un coup pour Kardorib, qu'il peut appeler tous les 6 tours."],
    ordre: [[4050, "il donne 50 de Puissance à toute son équipe"], [4049, "il augmente les dommages de tous les autres"], [4051, "à garder pour la fin"]],
    doute: []
  },
  91: {                                                      // Bateau du Chouque
    bref: "Un personnage Maudit par le Chouque et tombé à 30 % de vie est tué, puis remplacé par un pirate. Surveillez vos points de vie.",
    eviter: [
      "Laisser un Maudit à 30 % de vie ou moins au début du tour du Chouque : il meurt et devient un pirate.",
      "Finir ton tour collé au Chouque : son Coup de Sabre Maudit pose la malédiction.",
      "Finir ton tour collé à un Nakunbra avec 50 % de vie ou moins : Tranchage Mortel tue.",
      "Te croire loin de lui : Téléportation Spectrale porte sur toute la carte."],
    faire: [
      "Soignez les Maudits en premier, bien au-dessus de 30 %.",
      "Gardez un sort pour repousser le Chouque après son arrivée : il ne frappe qu'au contact."],
    ordre: [[229, "c'est lui qui achève"], [231, "il retire 25 % de résistance"], [230, "à garder pour la fin"]],
    doute: []
  },
  92: {                                                      // Arbre de Moon
    bref: "Moon retire 3 PA et 3 PM à chaque coup de marteau. Et le Gloutovore avale un personnage à son contact.",
    eviter: [
      "Finir ton tour collé à un Gloutovore : Gobage tue, et il récupère toute sa vie.",
      "Rester aligné avec lui, à n'importe quelle distance : il t'attire de 3 cases, deux fois par tour.",
      "Rester à 3 cases ou moins de Moon : Choc Sismique te déplace de l'autre côté de lui.",
      "Finir ton tour dans la zone du Fourbasse : une cible Chassée prend plus du double et perd 6 PA.",
      "Retirer des PA au Gloutovore : il gagne 1 PM à chaque fois."],
    faire: [
      "Le Gloutovore est la première cible, sans discussion.",
      "Placez-vous à plus de 8 cases de Moon tant que vous n'êtes pas prêts à le finir."],
    ordre: [[216, "il tue au contact"], [217, "il punit les personnages Chassés"], [226, "à garder pour la fin"]],
    doute: [
      "Les données ne donnent aucune condition à Gobage : à prendre comme une mort immédiate."]
  },
  93: {                                                      // Miausolée du Pounicheur
    bref: "Le Pounicheur renvoie les dommages en double, sauf quand ses trois Pougénitures portent la même mutation. C'est la clé du combat.",
    eviter: [
      "Attaquer le Pounicheur sans l'état Poutrage : tes dommages te reviennent en double.",
      "Frapper une Pougéniture au contact sans regarder les mutations : elle avance d'un cran (I, II, III, puis I) et les deux autres reculent d'un cran.",
      "Rester en croix autour de lui avec un mur derrière toi : Poulvérisation repousse de 4 cases.",
      "Rester aligné ou en diagonale avec ses puces : elles foncent ou échangent leur place avec la tienne."],
    faire: [
      "Au contact, frappez les Pougénitures jusqu'à ce que les trois aient la même mutation : l'état Poutrage apparaît et son renvoi tombe.",
      "Ne les touchez plus ensuite : dès que deux mutations diffèrent, le renvoi revient.",
      "Après ce coup, écarte-toi des murs : les personnages voisins sont repoussés de 3 cases."],
    ordre: [[4295, "il divise tes dommages par deux"], [4294, "il parasite toute l'équipe et retire de la résistance"], [4278, "une fois son renvoi levé"]],
    doute: [
      "Mécanique lue dans les effets des sorts, pas essayée : vérifie l'état du Pounicheur avant de lancer un gros sort."]
  },
  94: {                                                      // Plateau de Ush
    bref: "Deux Ush partagent les dommages, et la mort de l'un tue l'autre : frappez celui qui est le plus facile à atteindre.",
    eviter: [
      "Finir ton tour collé à un Ush : il repousse ou frappe deux fois.",
      "Rester aligné avec l'Ush Rouge entre 6 et 12 cases : Éclair Rouge baisse tes résistances de 15 %.",
      "Finir ton tour collé à un Chakichan transformé : Griffe à un Pouce peut tuer.",
      "Frapper un Chacrebleu au corps à corps après Retour de Chachaton : les dommages te reviennent."],
    faire: [
      "À chaque tour, un Ush est Intaclable et l'autre Indéplaçable, puis ils inversent : déplace celui qui peut l'être.",
      "Leurs compagnons changent de forme un tour sur deux environ : garde tes distances quand ils sont transformés.",
      "Une cible sous Griffure Ondulante évite le second coup si elle est soignée."],
    ordre: [[4298, "il peut tuer au contact"], [4299, "il se dédouble et rend Pacifiste"], [4296, "il soigne tout le monde quand il est blessé"], [4264, "ensuite l'un des deux Ush"]],
    doute: []
  },
  95: {                                                      // Défi du Chalœil
    bref: "Chaque case du terrain porte un numéro de 1 à 6. Où tu finis ton tour compte plus que ce que tu frappes.",
    eviter: [
      "Finir ton tour sur le même numéro qu'un monstre : à partir du 2e tour, il te blesse au début du sien.",
      "Finir ton tour au hasard : ta case te donne un état.",
      "Te jeter sur Chalœil au début : il est Invulnérable pendant longtemps, jusqu'à 20 tours d'après les données.",
      "Rester à portée d'un Cavalier à son 3e tour : ses dommages de poussée explosent."],
    faire: [
      "Avant de finir ton tour, regarde les numéros des monstres et choisis-en un autre.",
      "Les glyphes laissés sur les cases impaires soignent en fin de tour : utilise-les.",
      "Chaque monstre change de bonus sur 3 tours : frappe le Roi quand son bouclier est tombé."],
    ordre: [[4286, "la Dame, qui gagne des PA et se fait soigner"], [4284, "le Cavalier, avant son 3e tour"], [4287, "le Roi, hors de son bouclier"], [4263, "à garder pour la fin"]],
    doute: [
      "Les données ne disent pas clairement ce qui met fin plus tôt à l'invulnérabilité de Chalœil."]
  },
  97: {                                                      // Vaisseau du Capitaine Meno
    bref: "Ne frappez que le Capitaine : ses monstres sont Invulnérables et meurent seuls au bout de 4 tours. Votre problème, c'est de ne pas être touchés.",
    eviter: [
      "Te faire toucher : tous les dommages que tu subis soignent le Capitaine.",
      "Perdre des sorts sur les autres monstres : ils sont Invulnérables.",
      "Finir ton tour collé à un Crabe Yoloniste.",
      "Garder longtemps l'état Conducteur (Mantaze) : la foudre frappe tous les Conducteurs à la fois."],
    faire: [
      "Restez loin des monstres qui apparaissent à chaque tour, toujours sur les mêmes cases : repérez-les.",
      "Le temps joue pour vous : d'après la description, vos dommages augmentent à chaque tour à partir du 2e.",
      "Attaquez fort sur un ou deux tours, quand personne ne vient d'être blessé."],
    ordre: [[4460, "le Capitaine, et lui seul"]],
    doute: []
  },
  98: {                                                      // Temple de Koutoulou
    bref: "Surveille ta FOLIE : à 10, tu meurs. Elle monte quand on frappe mal, et redescend quand on fait une pause.",
    eviter: [
      "Atteindre 10 en FOLIE. Dès 4, les soins baissent. Dès 6, tu subis plus de dommages.",
      "Finir ton tour dans la ligne de vue de la Larve : +1 FOLIE.",
      "Échanger deux fois ta place avec la même entité dans ton tour : +1 FOLIE, et si c'est un monstre, il devient Invulnérable un tour.",
      "Finir ton tour collé à la Larve : Frappe Koutonienne peut partir 4 fois, avec +1 FOLIE à chaque coup."],
    faire: [
      "Chaque attaque te fait changer de place avec le combattant le plus proche. Avant le coup suivant, vérifie que ton nouveau voisin n'a pas déjà été échangé pendant ton tour.",
      "Trop de FOLIE ? Fais-toi frapper par un allié avec un petit sort, ou reste un tour sans en gagner.",
      "Cache-toi derrière un obstacle : au début de son tour, la Larve téléporte autour d'elle ceux qu'elle voit."],
    ordre: [[4449, "il attire toute l'équipe avec son piège en croix"], [4451, "il empêche les soins et se dédouble"], [4453, "à garder pour la fin"]],
    doute: [
      "Une entité appelée par la Larve semble la rendre Invulnérable de près ou plus forte de loin : à vérifier en jeu."]
  },
  99: {                                                      // Palais de Dantinéa
    bref: "Un Grokillage est attaché à chaque joueur. Tous les 5 tours, Dantinéa tue ceux qui sont encore attachés : détruisez-les d'abord.",
    eviter: [
      "Arriver au 5e tour avec un Grokillage encore en vie : le joueur lié meurt.",
      "Commencer ton tour aligné avec un Grokillage : dommages Eau.",
      "Être Affaibli près d'un Rilur : son Harpon tue une cible Affaiblie.",
      "Finir ton tour à 1 ou 2 cases de Dantinéa : Siphon part 2 fois."],
    faire: [
      "Partagez-vous les Grokillages dès le 1er tour : le lien réduit tes dommages et te retire des PM à chaque tour.",
      "Ils reviennent toujours aux mêmes endroits : placez-vous à côté avant le retour.",
      "Frappez Dantinéa juste après avoir détruit les Grokillages, pas avant."],
    ordre: [[4442, "son Harpon peut tuer"], [4439, "il retire 4 PA et rend Pacifiste"], [4444, "entre deux vagues"]],
    doute: [
      "Le Diondin semble aussi pouvoir tuer un joueur Pacifiste qu'il pousse : gardez vos distances."]
  },
  100: {                                                     // Cimetière des Mastodontes
    bref: "La Mantiscore punit celui qu'elle frappe deux fois : après un premier Darmoclès, éloigne-toi d'elle.",
    eviter: [
      "Rester à son contact en état Sursis (2 tours) : le deuxième Darmoclès frappe presque deux fois plus fort et la soigne.",
      "Rester enraciné près d'elle : Tombeau du Désert (2 à 5 cases) empêche de bouger pendant 2 tours.",
      "Finir ton tour collé à un Léolhyène deux fois de suite : Mort sûre te rend Vulnérable au tour suivant."],
    faire: [
      "Change de personnage en première ligne : celui qui a Sursis recule, un autre prend sa place.",
      "Attendez-vous à Provocaspion tous les 5 tours : elle attire tout le monde de 3 cases."],
    ordre: [[4616, "il donne de la vie et 100 de Puissance"], [4619, "il frappe très fort au contact"], [4621, "à garder pour la fin"]],
    doute: []
  },
  101: {                                                     // Caverne d'El Piko
    bref: "Règle d'or : ne jamais finir un tour collé à un allié. El Piko blesse tous les voisins à ce moment-là.",
    eviter: [
      "Finir ton tour à côté d'un allié : dommages pour chaque voisin.",
      "Rester à 2 cases ou moins d'un allié visé : Bamba vole PA, PM, portée ou vie en zone.",
      "Frapper un Pampactus au contact ou avec une arme pendant Couche Pampars : il ne subit rien.",
      "Frapper une Cactana avec une arme : elle renvoie une partie des dommages à tes voisins."],
    faire: [
      "Gardez au moins une case vide entre vous, même en diagonale si possible.",
      "El Piko change de tactique (A, B, C ou D) : ses éléments changent avec elle. Regarde son état avant son tour.",
      "Un Lévito protégé bloque soit la distance, soit la mêlée : essayez l'autre."],
    ordre: [[4604, "elle empêche soins ou attaques"], [4606, "il érode et devient invisible"], [4607, "Milépines peut faire perdre beaucoup de vie d'un coup"], [4609, "à garder pour la fin"]],
    doute: []
  },
  102: {                                                     // Boyau du Père Ver
    bref: "Le Père Ver ne se blesse qu'au corps à corps et ne bouge pas. Chaque mort de monstre secoue tout le monde, mais l'affaiblit, lui.",
    eviter: [
      "Le frapper à distance : il y est Invulnérable.",
      "Tuer un monstre quand l'équipe a peu de vie : chaque mort inflige 500 dommages Feu à tout le monde.",
      "Tuer plusieurs monstres dans le même tour.",
      "Marcher beaucoup sous Coup d'Œil : dommages pour chaque PM utilisé, sur toute la carte.",
      "Frapper un Masticroc ensablé : il est Invulnérable et invisible 2 tours."],
    faire: [
      "Tuez les monstres un par un, en vous soignant entre deux : chaque mort enlève 10 % de résistance au Père Ver pour tout le combat.",
      "Attaquez-le ensuite au corps à corps, tous ensemble : il se soigne chaque tour.",
      "Vous êtes érodés dès le début : privilégiez les boucliers aux soins."],
    ordre: [[4731, "il attire toute l'équipe et retire 4 PA"], [4728, "il empêche de jouer longtemps au contact"], [4730, "il se renforce quand vous êtes blessés"], [4726, "à garder pour la fin"]],
    doute: [
      "Il semble qu'à sa mort les joueurs perdent de la vie à chaque tour : finissez les autres monstres avant."]
  },
  103: {                                                     // Chambre de Tal Kasha
    bref: "Tal Kasha est Invulnérable jusqu'à recevoir 3 Sceaux. Chaque Sceau vient d'un monstre différent, tué une fois puis ressuscité.",
    eviter: [
      "Finir ton tour collé à Tal Kasha : Transe-Perse part 3 fois, et peut passer à travers ses alliés.",
      "Lui retirer des PM par habitude : elle prend ta place.",
      "Tuer toujours le même monstre : il faut trois Sceaux différents.",
      "Déplacer un Bandleth : il érode et frappe plus fort.",
      "Frapper un Chakanoubis sans le tuer : il passe de 0 à 10 PM."],
    faire: [
      "Tuez un monstre : il revient là où il est mort, passe un tour, et laisse un glyphe à chacun de ses débuts de tour.",
      "Faites commencer le tour de Tal Kasha sur ce glyphe : elle reçoit un Sceau.",
      "Une tentative de retrait de PM échange sa place avec la tienne (1 fois par tour) : place-toi sur le glyphe, puis fais-le. C'est le moyen le plus simple."],
    ordre: [[4743, "ou tout autre monstre à votre portée : il en faut trois différents"], [4744, "après le 3e Sceau"]],
    doute: []
  },
  104: {                                                     // Camp du Comte Razof
    bref: "Le Comte Razof fait apparaître un Minikrone près de chaque joueur, puis se nourrit d'eux. Détruisez-les, et méfiez-vous des pièges.",
    eviter: [
      "Laisser vivre les Minikrones ou tes invocations à côté du Comte : Trophée de Chasse les tue et lui donne à chaque fois PM et 200 de Puissance.",
      "Marcher dans les pièges de Nemroz : état Piégé, −6 PA et −9 PO, et tous les autres coups font plus mal.",
      "Rester à vue du Comte sans abri : Pelliste retire 6 PM à 15 cases.",
      "Commencer un tour à pleine vie face à un Crâmbo : il frappe deux fois plus fort."],
    faire: [
      "Tuez les Minikrones avant le tour du Comte.",
      "Approchez-vous pour le frapper : Chasse Gardée bloque les dommages à distance autour de lui.",
      "Garde plus de la moitié de ta vie près d'un Viandargh : en dessous, ses coups font plus mal."],
    ordre: [[4807, "ses pièges rendent tout le reste dangereux"], [4806, "il retire 3 PA et augmente les dommages subis"], [4804, "il gêne les soins"], [4803, "à garder pour la fin"]],
    doute: []
  },
  105: {                                                     // Chapiteau des Magik Riktus
    bref: "Un cirque de repousseurs à longue portée : le Choudini touche à 12 cases et ne quitte pas ses distances.",
    eviter: [
      "Te déplacer beaucoup après Reste assis : ce poison blesse pour chaque PM utilisé.",
      "Vous coller les uns aux autres : Détriktus repousse de 3 cases tout ce qui entoure la case visée.",
      "Finir ton tour dans les 3 cases en croix ou en diagonale d'une Pirolienne : portée réduite, feu et érosion."],
    faire: [
      "Approche-toi du Choudini derrière des obstacles : Vinriktus demande une ligne de vue.",
      "L'état Pesanteur sur toi annule l'échange de place de Vinriktus."],
    ordre: [[4861, "il protège les autres et vole ta portée"], [4863, "elle donne 200 de Puissance"], [4860, "à garder pour la fin"]],
    doute: []
  },
  106: {                                                     // Manoir des Katrepat
    bref: "Anerice ne subit presque rien, sauf si vos joueurs sont changés en Goules : il faut accepter quelques transformations.",
    eviter: [
      "Frapper une Goule monstre avec toute l'équipe à portée : chaque Goule touchée attire ses alliées d'une case vers toi.",
      "Être changé en Goule avec peu de vie : tu subis 50 % de dommages en plus.",
      "Frapper un allié changé en Goule trop tôt : cela le libère, et Anerice redevient presque intouchable.",
      "Finir ton tour collé à un Goulafre : il frappe 3 fois."],
    faire: [
      "Tuez d'abord les autres Goules : Anerice réduit ses dommages, pas elles.",
      "Gardez deux ou trois joueurs en Goules pendant que vous frappez Anerice : plus il y en a (4 au plus), plus elle a mal.",
      "Un allié en Goule est en danger ? Un petit coup d'un allié le libère."],
    ordre: [[4880, "il soigne les autres"], [4878, "il partage les dommages et retire 5 PM"], [4877, "il frappe très fort au contact"], [4882, "Anerice, avec des Goules dans l'équipe"]],
    doute: []
  },
  107: {                                                     // Belvédère d'Ilyzaelle
    bref: "Pas besoin de tuer Ilyzaelle : amenez-la à 75 %, puis à 50 % de sa vie, et survivez. Le combat s'arrête alors tout seul.",
    eviter: [
      "Pousser, attirer ou déplacer un Brûlâme, ou lui retirer des PM : tu reçois l'état Brûlure, qui débloque ses sorts les plus dangereux.",
      "Vouloir tuer tous les Brûlâmes : elle en rappelle tous les 3 tours, et ils ont beaucoup de vie.",
      "Rester aligné avec elle à 4 cases ou moins : Lance frappe 3 fois et rend Pacifiste.",
      "La frapper pendant Défense des Rois : elle est Invulnérable."],
    faire: [
      "Concentrez tous vos dommages sur Ilyzaelle, jusqu'au seuil.",
      "Pendant Défense des Rois (3 tours), elle se place près de vos positions de départ. Rejoignez sa zone : elle augmente vos dommages, vous protège et blesse les monstres.",
      "Au second seuil, tenez ces quelques tours : elle tue tous les monstres et le combat est gagné."],
    ordre: [[4967, "Ilyzaelle seule, jusqu'à la moitié de sa vie"]],
    doute: []
  },
  108: {                                                     // Tour de Bethel
    bref: "Bethel est Invulnérable : seul un Dagon Insoumis peut le blesser. Et rester loin des monstres les renforce tous, sans limite.",
    eviter: [
      "Finir ton tour sans aucun monstre à 6 cases ou moins, à partir du 2e tour : ils gagnent tous des PM, de la portée et d'autres bonus.",
      "Rester sur les bords du terrain : tu perds des PM et tu subis plus de dommages.",
      "Tuer Bethel sans l'état Nécronyx : il tue alors toute l'équipe.",
      "Tuer un monstre sans l'état Nécronyx : il est ressuscité à 3 à 5 cases du suivant."],
    faire: [
      "Détruisez le Monolithe au corps à corps (il est Invulnérable à distance) : le Dagon des Profondeurs meurt, et le joueur le plus proche obtient un Dagon Insoumis.",
      "Décidez avant qui sera le plus proche : c'est ce Dagon qui doit frapper Bethel. S'il meurt, il faut recommencer.",
      "Un monstre tué avec Nécronyx revient neutralisé : il ne joue plus."],
    ordre: [[5110, "le Monolithe d'abord, puis Bethel avec le Dagon"], [5114, "si le terrain vous oblige à rester loin"]],
    doute: [
      "La façon d'obtenir l'état Nécronyx n'est pas claire dans les données."]
  },
  109: {                                                     // Tour de Solar
    bref: "Solar change d'état tous les 3 tours : Aurore, Zénith, Crépuscule, Nadir. On ne peut le blesser qu'en Nadir, et il doit mourir avec l'état Nécronyx.",
    eviter: [
      "Le tuer sans l'état Nécronyx : il tue toute l'équipe.",
      "Le frapper hors du Nadir : il est Invulnérable.",
      "Finir ton tour collé à lui en Zénith : c'est là qu'il frappe le plus fort.",
      "Frapper un Calciné avec tes alliés autour de lui : une partie des dommages leur est renvoyée.",
      "Rester sur les bords du terrain : les glyphes y changent selon son état."],
    faire: [
      "Comptez les tours : 3 par état. Pendant les trois premiers, occupez-vous des Calcinés.",
      "Avec Nécronyx, il passe à l'état suivant dès le tour d'après : cela permet d'arriver plus vite au Nadir. Attention, l'état s'enlève quand il change.",
      "En Nadir, remettez-lui Nécronyx avant le coup final."],
    ordre: [[5101, "un Calciné tué avec Nécronyx revient neutralisé"], [5100, "en Nadir"]],
    doute: [
      "La façon d'appliquer Nécronyx n'est pas claire dans les données."]
  },
  110: {                                                     // Brasserie du roi Dazak
    bref: "Les Nimbos deviennent plus forts à chaque tour et à chaque coup porté : c'est une course contre la montre.",
    eviter: [
      "Finir ton tour collé à Dazak : Empalement Royal frappe 2 fois, érode de 40 % et enlève des résistances pour tout le combat.",
      "Rester à 3 cases ou moins d'un Kasrok, 5 cases quand il est renforcé : −4 à −7 PA.",
      "Rester aligné avec un Boufbos entre 3 et 12 cases : au dernier palier, son tir double et te rend Pacifiste.",
      "Laisser un Vatenbière agir : il peut retirer tous les PM de toute l'équipe."],
    faire: [
      "Gardez de la distance : plus ils vous touchent, plus ils montent vite.",
      "Tuez un seul monstre à la fois, vite, avant son 3e palier.",
      "Prévoyez de quoi vous éloigner sans PM (téléportation, échange de place)."],
    ordre: [[5318, "il prive toute l'équipe de PM"], [5317, "il retire beaucoup de PA"], [5316, "au dernier palier, il enlève un quart de ta vie maximale"], [5319, "à garder pour la fin"]],
    doute: []
  },
  111: {                                                     // Temple du dieu Kao
    bref: "La Prêtresse est Invulnérable au départ, et tout fait plus mal si tu es Chocolaté : restez dispersés et tuez les monstres un par un.",
    eviter: [
      "Rester Chocolaté : presque tous les sorts des monstres doublent leurs dommages ou leurs effets.",
      "Recevoir Refroidissement puis Surchauffe (Températurge), dans un sens ou dans l'autre : le Choc Thermique te rend Pacifiste.",
      "Rester groupés face à un Cabosseur : il frappe plus fort pour chaque joueur touché.",
      "Rester aligné avec un Torréfactueur à 5 cases ou moins : il fonce et érode."],
    faire: [
      "Détruisez les Éclats de Kao qui apparaissent au tour des monstres.",
      "Quand la Prêtresse lance Equador, ses alliés gagnent beaucoup de dommages pour un tour : mettez-vous à l'abri.",
      "Un Torréfactueur est Indéplaçable après son élan : ne comptez pas le pousser."],
    ordre: [[5671, "il empêche d'attaquer"], [5672, "le plus fort contre un groupe"], [5670, "elle protège et vole de la vie"], [5666, "à garder pour la fin"]],
    doute: [
      "Les données ne disent pas clairement comment lever l'invulnérabilité de la Prêtresse : les Éclats de Kao semblent être la clé."]
  },
  112: {                                                     // Croquanterie
    bref: "Le Croqueleur est Invulnérable et se casse par étapes : un élément précis, puis un déplacement, dans le même tour.",
    eviter: [
      "Le frapper dans n'importe quel élément : seule la bonne étape compte.",
      "Finir ton tour à 1 ou 2 cases de lui : Total Impwâkt part 3 fois.",
      "Rester aligné avec lui à 8 cases ou moins : il t'attire.",
      "Laisser les pépites aux monstres : ils les mangent pour se renforcer."],
    faire: [
      "Étape 1 : frappe-le en Feu, puis pousse-le ou attire-le. Ensuite, même chose en Air, puis en Eau, puis en Terre.",
      "Le coup et le déplacement doivent se faire dans le même tour : mettez-vous à deux si besoin.",
      "Vérifiez avant de commencer que l'équipe a les quatre éléments et de quoi le déplacer."],
    ordre: [[5681, "il blesse pour chaque PM utilisé"], [5677, "il retire 2 PA en zone"], [5680, "il donne des PM au boss"], [5664, "étape par étape"]],
    doute: [
      "L'ordre Feu, Air, Eau, Terre est tiré des données : vérifie en jeu l'état affiché sur lui."]
  },
  113: {                                                     // Fonderie des Waddicts
    bref: "Le Mawabouaino frappe à 2 cases autour de lui et invoque des Twakeufs, qui explosent en liqueur au contact.",
    eviter: [
      "Finir ton tour à 2 cases ou moins du boss : Éclat frappe fort et repousse, tous les 2 tours à partir du 3e.",
      "Rester aligné avec lui à 10 cases ou moins, même caché : Chocolave retire 20 % de résistance Terre, son élément principal.",
      "Te croire à l'abri loin d'un monstre : presque tous ont Mowfal, qui les fait venir à toi depuis n'importe où.",
      "Laisser mourir des monstres sur votre passage : chaque mort fait poser au boss un glyphe permanent."],
    faire: [
      "Jouez entre 3 et 8 cases, hors de ses lignes.",
      "Frappez le Wadulant en priorité : au-dessus de la moitié de sa vie, un allié qu'il aide tape plus fort ; en dessous, il résiste mieux."],
    ordre: [[5692, "il soutient tous les autres"], [5652, "il se tue vite"], [5653, "à garder pour la fin"]],
    doute: []
  },
  114: {                                                     // Sanctuaire de Torkélonia
    bref: "Le combat suit les 8 phases de la lune. Certaines renvoient tes coups ou soignent les monstres : regarde la phase avant de frapper.",
    eviter: [
      "Frapper pendant la Pleine lune : les dommages sont renvoyés.",
      "Tuer un monstre pendant la Pleine ou la Nouvelle lune : ses alliés sont entièrement soignés.",
      "Être Cible lunaire : plusieurs sorts retirent alors des PA ou de l'érosion en plus.",
      "Rester à 5 cases ou moins les uns des autres : Ricochet Sacré rebondit de joueur en joueur.",
      "Rester en ligne droite ou en diagonale avec Torkélonia : ses faisceaux traversent tout le terrain."],
    faire: [
      "Tuez un monstre au Premier croissant ou au Premier quartier : le bonus transmis aux autres est faible.",
      "Pendant Carapace lunaire, elle subit moins de dommages : occupez-vous des autres.",
      "Avant une Pleine lune, prépare soins et déplacements plutôt que des attaques."],
    ordre: [[5809, "elle met en Cible lunaire et baisse les résistances"], [5810, "il soigne et vole de la portée"], [5811, "il se renforce au contact"], [5806, "à garder pour la fin"]],
    doute: []
  },
  115: {                                                     // Repaire du Kharnozor
    bref: "Le Kharnozor riposte quand on le frappe de près, et devient plus fort à chaque Dragoss tué. Attaquez-le à 3 cases ou plus.",
    eviter: [
      "Le frapper à 2 cases ou moins : il riposte et t'attire.",
      "Rester aligné avec lui à 15 cases ou moins : il fonce, et repousse de 6 cases ce qui entoure sa cible.",
      "Finir ton tour à 3 cases ou moins de lui : son cri donne l'état Assourdi, et ses morsures te rendent alors Insoignable.",
      "Laisser les Dragoss vous toucher à plusieurs : leurs Offrandes soignent le Kharnozor."],
    faire: [
      "Chaque Dragoss mort lui donne 10 % de dommages et de vie : ne tuez que ceux qui vous gênent, puis finissez-le vite.",
      "Il est Indéplaçable : c'est à vous de garder vos distances.",
      "Repérez les murs derrière vous avant sa charge."],
    ordre: [[858, "son Offrande soigne le plus le boss"], [905, "son Offrande le soigne aussi"], [5819, "à garder pour la fin"]],
    doute: []
  },
  116: {                                                     // Épreuve de Draegnerys
    bref: "Les Dragœufs grandissent : lents et faibles au début, bien plus forts après quelques tours. Tuez-les jeunes.",
    eviter: [
      "Laisser un Dragœuf renforcé s'approcher : Somatotropine lui donne 2 PA, 2 PM et 200 de Puissance pendant 2 tours.",
      "Rester devant Draegnerys avec un mur derrière toi : Knout repousse de 2 cases, deux fois par tour.",
      "Vous coller les uns aux autres face au Dragœuf Albâtre : Dralbatre retire 2 PA en zone.",
      "Laisser un Dragœuf en vie plusieurs tours : il gagne deux fois des PA, des PM et de la Puissance."],
    faire: [
      "Au début, les petits Dragœufs n'ont que 3 PA et 1 PM : c'est le moment de les tuer.",
      "Draegnerys en fait naître quatre de plus tous les 2 ou 3 tours : ne laissez pas durer.",
      "Elle frappe surtout en Feu : la résistance Feu aide beaucoup."],
    ordre: [[5822, "il retire des PA et empoisonne"], [5823, "Draegnerys tôt, pour couper les renforts"]],
    doute: []
  },
  117: {                                                     // Arbre de Mort
    bref: "Corruption et ses monstres vous transmettent des maladies. Les soins reçus les enlèvent : gardez un soigneur en forme.",
    eviter: [
      "Laisser une maladie s'accumuler : au bout de plusieurs, la Corruption elle-même augmente.",
      "Vous faire retirer des PA, PM, de la portée ou du tacle : c'est ainsi que certaines maladies s'attrapent.",
      "Rester à 3 cases ou moins d'un monstre visé par Bombe Bactériologique : il explose à la fin de son tour et contamine.",
      "Rester à 1 ou 2 cases en ligne de Corruption : Bêche Corrompue part 3 fois et raccourcit tes bonus."],
    faire: [
      "Soigne-toi dès que tu es malade, même un peu : c'est le soin reçu qui guérit. Attention, il pousse aussi tes voisins.",
      "Quand une cible est sous Incu-Batteur, elle revient en arrière à chaque coup reçu : ne compte pas sur ta position.",
      "Tuez les monstres qui donnent les maladies les plus gênantes pour votre équipe."],
    ordre: [[6031, "il contamine de loin et soigne"], [6029, "il appelle des renforts"], [6030, "il retire 3 PM à chaque coup"], [6026, "à garder pour la fin"]],
    doute: [
      "Les effets précis de chaque maladie sont à lire en jeu, dans la description de l'état."]
  },
  118: {                                                     // Fers de la Tyrannie
    bref: "Pour blesser Servitude, il faut être marqué « Traître », et cette marque se gagne quand un allié te frappe.",
    eviter: [
      "Frapper Servitude sans la marque Traître : les dommages te reviennent, doublés.",
      "Finir ton tour à 2 cases ou moins de lui : Tyrannie touche toute la zone et retire des PA.",
      "Rester aligné avec lui jusqu'à 10 cases : Asservissement t'attire de 9 cases.",
      "Laisser agir un Ecaptif au-delà du 3e tour : il double de taille et de dommages.",
      "Frapper un monstre protégé par un Boularbin : 100 % de résistance tant que le Boularbin tient."],
    faire: [
      "Un allié te frappe avec un petit sort : tu gagnes une marque. Chaque coup sur Servitude en consomme une.",
      "Organisez-vous par deux : l'un donne les marques, l'autre frappe fort.",
      "Tuez les Armécréantes : une apparaît au tour des joueurs, et elles s'affaiblissent d'elles-mêmes à chaque tour."],
    ordre: [[5983, "frappez-le plusieurs fois pour faire tomber sa protection"], [5989, "avant le 3e tour"], [5978, "ses bonus grandissent quand les monstres sont blessés"], [5955, "à garder pour la fin"]],
    doute: []
  },
  119: {                                                     // Sentence de la Balance
    bref: "Misère et ses monstres volent tes caractéristiques pour tout le combat : plus ça dure, plus vous êtes faibles et eux forts.",
    eviter: [
      "Te faire toucher souvent : Puissance, PA, PM, critiques volés ne reviennent pas.",
      "Rester aligné avec Misère à 6 cases ou moins : Balance-Fléau transfère 200 de Puissance, 2 fois par tour.",
      "Finir ton tour à 1 ou 2 cases d'elle : Dakhma te prive de PA et de PM, Grand Urubu te pousse de 6 cases.",
      "Lui retirer des PA, des PM ou de la portée à répétition : ses monstres gagnent de l'esquive à chaque essai."],
    faire: [
      "Tenez-vous à plus de 8 cases de Misère quand c'est possible : ses sorts n'ont pas plus de portée.",
      "Quand elle passe sous la moitié de sa vie, elle devient Invulnérable un tour et gagne 4 PM : éloignez-vous avant.",
      "Un allié pris dans Dakhma est aussi Invulnérable : il ne risque rien pendant ce tour."],
    ordre: [[5992, "il vole des PA, sans limite de durée"], [5993, "il vole des PM, sans limite de durée"], [5991, "il renforce et protège les autres"], [5990, "à garder pour la fin"]],
    doute: []
  },
  120: {                                                     // Trône de Sang
    bref: "Guerre appelle une arme à chaque palier de vie. Ces armes frappent très fort dans une forme précise : apprenez leurs zones.",
    eviter: [
      "Rester dans la zone d'une arme : l'Épée frappe en étoile, le Marteau dans un rayon de 3 cases, la Hache en carré, la Morgenstern en diagonale.",
      "Finir ton tour à 3 cases ou moins de Guerre : presque tous ses sorts s'y lancent.",
      "Être Brave sans frapper Guerre, ou le frapper sans être Brave : Bravoure rend Pacifistes les autres joueurs qui l'attaquent.",
      "Rester aux coins des lignes de vue : un Olgoth blesse toute la carte."],
    faire: [
      "Guerre échange sa place avec ses armes, puis elles frappent : regarde où elles sont avant de finir ton tour.",
      "Franchissez un seul palier à la fois (80, 60, 40, puis 20 %) pour ne pas avoir plusieurs armes d'un coup.",
      "Frappez l'Olgoth à distance : il est Invulnérable au corps à corps au-dessus de la moitié de sa vie."],
    ordre: [[6022, "il donne des PA aux autres"], [6023, "il blesse toute l'équipe chaque tour"], [6025, "il se téléporte et vole 2 PA"], [6014, "à garder pour la fin"]],
    doute: [
      "Guerre commence Invulnérable : les données ne disent pas clairement ce qui lève cette protection."]
  },
  121: {                                                     // Tempête de l'Eliocalypse
    bref: "Les quatre cavaliers dans un même combat : Guerre, Servitude, Misère et Corruption. Faites d'abord chacun de leurs donjons.",
    eviter: [
      "Disperser vos dommages sur les quatre : un cavalier en moins change tout.",
      "Frapper Servitude sans la marque Traître : les dommages te reviennent.",
      "Rester dans la zone d'une arme de Guerre.",
      "Laisser les maladies de Corruption s'accumuler sans soin.",
      "Passer plusieurs paliers de vie dans le même tour : chaque cavalier réagit à ses paliers."],
    faire: [
      "Relisez les conseils des quatre donjons : Trône de Sang, Fers de la Tyrannie, Sentence de la Balance, Arbre de Mort.",
      "Choisissez une cible et tenez-vous-y.",
      "Gardez un soigneur en vie : le soin enlève aussi les maladies."],
    ordre: [[5990, "elle vous affaiblit un peu plus à chaque tour"], [6026, "ses maladies pèsent sur toute l'équipe"], [6014, "palier par palier"], [5955, "qui demande de l'organisation"]],
    doute: [
      "L'ordre proposé est une idée tirée des sorts : les données ne montrent pas de lien entre les cavaliers."]
  },
  122: {                                                     // Dojo du Vent
    bref: "Shihan et Hanshi partagent les dommages reçus. Une moitié de l'équipe adverse résiste à la distance, l'autre à la mêlée.",
    eviter: [
      "Frapper sans regarder l'état de la cible : le camp de Shihan (Wukin) réduit de moitié les dommages à distance, celui de Hanshi (Wukang) ceux de mêlée.",
      "Rester aligné avec Hanshi à 7 cases ou moins : il t'attire de 6 cases.",
      "Finir ton tour dans la zone de Jufang (2 cases autour de Hanshi) : au tour suivant, il frappe et t'immobilise.",
      "Rester dos à un mur face à Shihan : Grande Lame du Vent repousse de 3 cases et laisse un glyphe."],
    faire: [
      "Mêlée sur le camp de Shihan, distance sur le camp de Hanshi.",
      "Comme les dommages sont partagés entre les deux chefs, frappez celui qui est le plus facile à atteindre.",
      "Ils gagnent des PM en perdant de la vie : gardez un retrait de PM pour la fin."],
    ordre: [[6215, "il renforce les autres pour tout le combat"], [6217, "il rend ses alliés intouchables à distance"], [6214, "elle donne des PM"], [6204, "ensuite Shihan et Hanshi ensemble"]],
    doute: [
      "Les effets quand l'un des deux chefs meurt avant l'autre ne sont pas clairs dans les données."]
  },
  123: {                                                     // Vallée de la Dame des eaux
    bref: "Nagate est Invulnérable à distance et se soigne d'un quart de sa vie à chaque tour. Il faut la frapper fort, au corps à corps, et vite.",
    eviter: [
      "Entrer dans le cercle d'un Bombombre : il explose et blesse tout le monde.",
      "La frapper à distance : aucun effet.",
      "Rester à portée de Colère Bouillonnante sans pouvoir la finir : elle frappe 3 fois au contact.",
      "Rester aligné avec un Kokom à 15 cases ou moins : il attire de 8 cases."],
    faire: [
      "Elle a 0 PM mais se téléporte : gardez des PM pour la rejoindre.",
      "Préparez deux ou trois joueurs de mêlée et frappez le même tour : sinon elle récupère tout.",
      "Attirez les monstres dans les Bombombres : ils les blessent aussi.",
      "Réduisez ses soins si vous le pouvez."],
    ordre: [[6229, "il regroupe l'équipe"], [6230, "il blesse à 2 cases autour de lui"], [6256, "pour la fin, en un ou deux tours"]],
    doute: []
  },
  124: {                                                     // Fabrique de foux d'artifice
    bref: "Founoroshi tue toute l'équipe à la fin de son tour si son feu de Bengale est encore allumé : l'éteindre passe avant tout le reste.",
    eviter: [
      "Laisser le Feu de Bengale allumé au début du tour de Founoroshi : à la fin de ce tour, tout le monde meurt.",
      "Vous concentrer sur les dommages au premier tour : tous les monstres sont Invulnérables.",
      "Rester dans les traînées de feu : chaque attaque en laisse une pour 2 tours.",
      "Garder Foux d'Artifice sur toi près de ton équipe : une fusée de Rouquette fait alors profiter ses alliés de l'explosion."],
    faire: [
      "Le premier tour est gratuit : profitez-en pour repérer le Feu de Bengale et l'Extincteur.",
      "L'Extincteur pose des zones « Extinction des feux » à la fin du tour de Founoroshi : servez-vous-en pour éteindre.",
      "Répartissez les rôles avant le combat : un ou deux joueurs s'occupent uniquement du feu."],
    ordre: [[6254, "il protège les autres de loin"], [6252, "elle soigne et fait exploser les marques"], [6249, "à garder pour la fin"]],
    doute: [
      "La façon exacte de porter l'extinction jusqu'au feu, et de rendre les monstres vulnérables, n'est pas lisible dans les données.",
      "Entourer complètement Founoroshi semble aussi avoir un effet : à tester."]
  },
  125: {                                                     // Bambusaie de Damadrya
    bref: "Tous les monstres frappent dans un élément au hasard et en zone : la meilleure défense est de rester écartés.",
    eviter: [
      "Vous coller les uns aux autres : presque toutes leurs attaques débordent de 1 ou 2 cases.",
      "Finir ton tour collé à un monstre, même en croix à 2 cases : Damadrya et Bambouto frappent tout autour d'eux.",
      "Te faire soigner après Nectarissement (Bulbuisson) : les soins sont divisés par deux.",
      "Finir ton tour loin de tout soin : Damadrya vole de la vie à toute l'équipe en fin de tour, surtout au début du combat."],
    faire: [
      "Damadrya n'a que 2 PM, mais frappe jusqu'à 10 cases sans ligne de vue : une fois la salle vide, allez la chercher.",
      "Équilibrez vos résistances : aucun élément ne domine."],
    ordre: [[6318, "il soigne ses alliés"], [6322, "ses chances de critique montent sans limite"], [6326, "à garder pour la fin"]],
    doute: [
      "Chaque coup te laisse la « mémoire » de son élément pendant un tour : les données ne disent pas à quoi elle sert."]
  },
  126: {                                                     // Atelier du Tanukouï San
    bref: "Tanukouï San change de phase à certains seuils de vie et se soigne de 30 % juste après. Les symboles au sol aident ses monstres.",
    eviter: [
      "Rester dos à un mur ou à un allié : Coup de Boules et Boulodrome repoussent, avec de gros dommages de poussée.",
      "Franchir un seuil sans pouvoir enchaîner : il récupère 30 % de sa vie au tour suivant.",
      "Frapper un monstre pendant qu'il est sur son géoglyphe.",
      "Rester à 4 cases ou moins d'un Tétonuki : il attire toute l'équipe."],
    faire: [
      "Repère les géoglyphes : en phase 1 ils entourent les monstres, ensuite ils grandissent. Fais-en sortir les monstres en les poussant.",
      "Franchissez un seuil en début de tour d'équipe, pour que tous frappent juste après.",
      "Un allié changé en théière ne peut pas agir un tour, mais plusieurs sorts ne le blessent plus."],
    ordre: [[6222, "il empêche un joueur d'agir"], [6221, "elle regroupe l'équipe et renforce les autres"], [6219, "il retire 3 PM en zone"], [6218, "à garder pour la fin"]],
    doute: [
      "Les seuils de vie exacts et l'effet précis des géoglyphes ne sont pas lisibles dans les données."]
  },
  131: {                                                     // Demeure des Esprits
    bref: "Koumiho est Invulnérable au départ, protégée par ses Kitsounebis. La lumière (Lueur d'Externam) vous protège de plusieurs sorts mortels.",
    eviter: [
      "Finir ton tour hors de la lumière près d'un Kaonashi : Noroi peut enlever 75 % de ta vie.",
      "Finir ton tour à 1 ou 2 cases de Koumiho hors de la lumière : Kaiyo ajoute un gros coup selon ta vie.",
      "Rester en ligne ou en diagonale avec elle entre 2 et 10 cases : −3 PO et −4 PM.",
      "Frapper un Onigori de n'importe quel côté : son effet dépend de son orientation."],
    faire: [
      "Tuez les deux Kitsounebis pour passer à la seconde phase.",
      "Éclairez les Kaonashis : ils sont invisibles hors de la lumière.",
      "Un Bakazako partage ses dommages avec sa copie, et une Madura avec sa cible liée : frappez-les en zone.",
      "Sous la moitié de sa vie, Koumiho se cache et se soigne : gardez de quoi la finir."],
    ordre: [[6391, "il peut enlever presque toute ta vie"], [6390, "il distribue des boucliers"], [6394, "à garder pour la fin"]],
    doute: [
      "Le lien exact entre les Kitsounebis, l'invulnérabilité et l'état « Komihoz tu » n'est pas clair dans les données."]
  },
  132: {                                                     // Tombe du Shogun Tofugawa
    bref: "Dans la lumière (Lueur d'Externam), les sorts des monstres font moitié moins mal. Restez près des lanternes.",
    eviter: [
      "Finir ton tour hors de la lumière : dommages doublés par rapport à un joueur éclairé.",
      "Finir ton tour collé à un Kabushido : Shishi Sonson enlève la moitié de ta vie, deux fois par tour.",
      "Finir ton tour à 4 cases ou moins d'un Kabushido : il gagne un gros bouclier.",
      "Frapper un Jiangshi-Nobi à distance : −3 PO, et il t'attire.",
      "Frapper un Tsukinochi sous Croissant Réflecteur : la moitié des dommages te revient."],
    faire: [
      "Avant chaque fin de tour, vérifie que tu as l'état Lueur d'Externam.",
      "Un Tambouraï se protège selon le nombre d'alliés à 6 cases : isole-le. Mais tout seul, il appelle des renforts.",
      "Le Shogun attire de 6 cases et repousse de 2 : reste loin des bords de la lumière."],
    ordre: [[6387, "le plus dangereux au contact"], [6386, "au corps à corps, il empêche les soins"], [6385, "elle soigne et échange les places"], [6388, "à garder pour la fin"]],
    doute: []
  },
  133: {                                                     // Mémoire d'Orukam
    bref: "Le Roi Imagami se bat surtout au contact et en ligne. Ses monstres de papier se protègent entre eux.",
    eviter: [
      "Finir ton tour collé à lui, même en diagonale : Roque Papier Ciseaux érode de 40 % et enlève 2 tours à tes bonus.",
      "Ignorer Papetuerie : il se protège, puis blesse l'équipe au tour suivant.",
      "Rester aligné avec lui à 5 cases ou moins : Kami no Jishin retire 3 PM dans un rayon de 3 cases.",
      "Laisser traîner un joueur sous la moitié de sa vie près d'un Imushin : il frappe plus fort."],
    faire: [
      "Papetuerie revient tous les 3 tours : prépare boucliers et soins pour le tour d'après.",
      "Pendant Tessellation, l'Imorok encaisse à la place des autres : frappe l'Imorok.",
      "Avant de soigner un allié, regarde s'il a été touché par Ronces de Papier : le soigner semble faire perdre 3 PM autour de lui."],
    ordre: [[6469, "il soigne, et de plus en plus fort"], [6468, "il protège les autres"], [6471, "il donne des PA à ses voisins"], [6472, "à garder pour la fin"]],
    doute: [
      "Papetuerie semble toucher les joueurs en chaîne : par prudence, écartez-vous les uns des autres."]
  },
  134: {                                                     // Souvenir d'Imagiro
    bref: "La Reine Amirukam frappe en ligne et en diagonale, alliés compris. Beaucoup de sorts touchent tout le monde : utilisez-le contre eux.",
    eviter: [
      "Rester en ligne ou en diagonale avec elle entre 3 et 12 cases : c'est là que partent ses deux attaques principales.",
      "Finir ton tour collé à elle : elle repousse de 4 cases et retire de la portée.",
      "Cumuler Toner Deubraiste : chaque fois, tu subis un peu plus de dommages.",
      "Rester dans le glyphe de Pli de la Montagne (Rokoram)."],
    faire: [
      "Mets-toi sur une case qui n'est ni en ligne ni en diagonale : un pas de côté suffit.",
      "Getsuga Tenshō empêche soins et téléportations : soigne-toi avant, pas après.",
      "Un joueur touché par Entracte aux Papillons (Mabram) soigne quand il est blessé, de 20 % des dommages : protège-le."],
    ordre: [[6475, "il soigne de plus en plus fort"], [6474, "il donne de gros boucliers"], [6473, "il érode en ligne de 6 cases"], [6478, "à garder pour la fin"]],
    doute: []
  },
  135: {                                                     // Rituel de Kabahal
    bref: "Kabahal s'adapte : frappé dans un élément, il y devient plus faible et se renforce dans les autres. Ses bras frappent ceux qui sont marqués.",
    eviter: [
      "Changer d'élément à chaque coup : vous perdez ce que vous veniez de gagner.",
      "Rester à 3 cases ou moins d'un bras démoniaque en étant sa « Cible » : il frappe, repousse ou échange ta place.",
      "Finir ton tour collé à Kabahal : Offrande au Chaos vole de la vie et te rend Insoignable.",
      "Rester près d'une rune de Menace Grandissante : des renforts arrivent dessus."],
    faire: [
      "Choisissez un élément pour toute l'équipe et gardez-le.",
      "Presque tous les sorts des monstres te marquent : finis donc ton tour loin des bras.",
      "Les bras blessent aussi Kabahal, plus fort que les autres : attirez leurs coups près de lui.",
      "Plus sa vie baisse, plus il pose de runes à la fois : gardez de quoi finir vite sous 30 %."],
    ordre: [[6656, "il donne des PA et des dommages à tous"], [6653, "il distribue de gros boucliers"], [6651, "elle érode au contact"], [6654, "à garder pour la fin"]],
    doute: []
  },
  136: {                                                     // Bataille de l'Aurore Pourpre
    bref: "L'Éternel Conflit monte en colère jusqu'à 10, puis entre en Paroxysme avec un énorme bouclier. Il faut le gérer avant.",
    eviter: [
      "Finir ton tour collé à lui : Poing de la Cité Sombre part 3 fois et repousse de 4 cases.",
      "Rester groupés près de lui : Massacre de l'Aurore Pourpre frappe à 2 cases, puis 5 cases en Paroxysme.",
      "Rester aligné avec lui à 7 cases ou moins : Cycle de la Violence rassemble l'équipe.",
      "Descendre très bas en vie près d'un Brutasmodan : son Uppercut fait bien plus mal sous 40 %.",
      "Laisser agir un Démoloch : il se multiplie."],
    faire: [
      "Surveille les deux compteurs, Colère Bontarienne et Haine Brâkmarienne.",
      "Paroxysme arrive ? Éloignez-vous : il gagne aussi 5 PM.",
      "Un Maléphisto t'a visé avec Pacte Démoniaque ? Le gros coup tombe 3 tours plus tard : garde de la vie pour ce tour-là."],
    ordre: [[6790, "il se multiplie et protège les autres"], [6791, "ses poisons sont lents mais lourds"], [6789, "il blesse de très loin"], [6792, "à garder pour la fin"]],
    doute: [
      "Les données ne disent pas clairement ce qui fait monter chaque compteur : sans doute les combattants des deux armées."]
  },
  138: {                                                     // Akadémie des Gobs
    bref: "Tant que Dagobert est en vie, le Directeur esquive mieux : occupez-vous de l'invocation d'abord.",
    eviter: [
      "Ignorer Dagobert : d'après la description du sort, il donne un bonus d'esquive au Directeur.",
      "Rester aligné avec un Gobichon entre 2 et 4 cases : il fonce sur toi, puis brûle en cône.",
      "Laisser les Gobs autour de toi quand le Directeur te vise : il attire ses alliés en croix autour de sa cible."],
    faire: [
      "Profitez-en pour les frapper en zone : le Directeur les regroupe lui-même.",
      "Il peut rappeler Dagobert tous les 4 tours : gardez un gros coup à ce moment-là.",
      "Un Gobelin qui a bougé donne 5 % de dommages à ses alliés à 2 cases : séparez-les."],
    ordre: [[6902, "elle protège tout le monde avec un bouclier"], [6900, "il fonce"], [6903, "le Directeur, quand Dagobert est tombé"]],
    doute: []
  },
  139: {                                                     // Tertre du long sommeil
    bref: "Hell Mina est Invulnérable, avec une rage différente à chaque tour. Les autres monstres commencent invisibles.",
    eviter: [
      "Frapper sans regarder sa rage du moment : Feu, Eau, Air ou Terre.",
      "Rester dos à un mur : Extermination Iopesque repousse de 6 cases, deux fois par tour, avec des dommages de poussée renforcés.",
      "Rester aligné avec elle à 5 cases ou moins : elle attire puis frappe.",
      "Laisser les Malteregos en vie : ce sont eux que les monstres invisibles envoient."],
    faire: [
      "Lis son état au début de chaque tour : l'élément affiché est celui qui la fait réagir.",
      "Tuez les Malteregos pour faire apparaître les vrais monstres.",
      "Restez au milieu du terrain, loin des murs, avec un écart entre vous."],
    ordre: [[6871, "il empêche les soins"], [6864, "il soigne de plus en plus fort"], [6872, "il gagne des critiques à chaque coup"], [107, "à garder pour la fin"]],
    doute: [
      "Les données montrent que l'élément de sa rage compte, mais pas clairement si le frapper dans cet élément lève l'invulnérabilité ou la met en colère : essayez avec un petit sort."]
  },
  140: {                                                     // Chambre des maléfices
    bref: "Belladone a plusieurs phases, liées aux monstres vivants ou morts. Ses pires sorts se voient à l'avance sur le sol.",
    eviter: [
      "Finir ton tour dans un glyphe de Belladone (Condamnation ou Maléfice Immobile) : il tue.",
      "Finir ton tour dans la ligne de vue de ses protecteurs : ils te repèrent et gagnent de gros bonus.",
      "Rester à 2 cases ou moins d'un monstre ensorcelé : il explose deux tours plus tard, très fort.",
      "Rester alignés à plusieurs : Condamnation traverse tout le terrain."],
    faire: [
      "Avant de finir ton tour, vérifie deux choses : aucun glyphe sous toi, et un obstacle entre toi et les protecteurs.",
      "Garde un sort de déplacement : Maléfice Immobile retire tous tes PM.",
      "Chaque monstre mort renforce Belladone : tuez-les quand vous êtes prêts à enchaîner sur elle."],
    ordre: [[7205, "elle empêche les soins et protège les autres"], [7207, "il partage les dommages"], [7206, "elle repousse contre les murs"], [7210, "quand elle est vulnérable"]],
    doute: [
      "Le détail des phases (combien de monstres doivent mourir) n'est pas clair dans les données."]
  },
  141: {                                                     // Bastion des Marteaux-Aigris
    bref: "Barbéryl tue au contact avec Nindécence. Le frapper te marque, et la marque te ramène à lui : tout l'enjeu est de s'en débarrasser.",
    eviter: [
      "Finir ton tour collé à Barbéryl : Nindécence tue, une fois tous les 2 tours environ.",
      "Garder l'état Clochecuivre : à ton tour suivant, tu perds tous tes PM et tu es ramené près de lui.",
      "Rester aligné avec lui à 5 cases ou moins, ou à portée de saut (3 à 6 cases).",
      "Faire durer le combat : les monstres gagnent des bonus à chaque tour."],
    faire: [
      "Tu as été marqué ? D'après les données, des coups au corps à corps sur Barbéryl retirent la marque. Prévois ensuite de quoi t'éloigner.",
      "Frappez-le à tour de rôle, avec un seul joueur marqué à la fois.",
      "Jouez vite : chaque tour qui passe renforce les monstres."],
    ordre: [[7216, "il blesse toute l'équipe à la fois"], [7218, "il partage les dommages et protège les autres"], [7217, "il retire PA et résistances"], [7219, "à garder pour la fin"]],
    doute: [
      "Le nombre de coups nécessaires pour retirer la marque n'est pas clair dans les données."]
  },
  142: {                                                     // Refuge sylvestre
    bref: "Les monstres se préparent le terrain : chacun t'affaiblit dans un élément, et Rakoopeur frappe dans tous.",
    eviter: [
      "Encaisser plusieurs attaques d'éléments différents avant le tour de Rakoopeur : chaque monstre pose une faiblesse dans le sien.",
      "Rester aligné avec un Buffalourd entre 2 et 5 cases : il te plaque au sol.",
      "Te faire soigner après Croc brûlant (Trankilou) : les soins sont divisés par deux."],
    faire: [
      "Rakoopeur bondit vers ses alliés et les protège : isole-le en tuant ceux qui sont loin.",
      "Attends la fin d'Empressement (Grolours) : les dommages sont alors partagés entre voisins."],
    ordre: [[7192, "il donne 3 PA à ses alliés"], [7196, "il coupe les soins"], [7197, "à garder pour la fin"]],
    doute: []
  },
  163: {                                                     // Poste de contrôle du Supervizœuf
    bref: "Supervizœuf est Invulnérable tant qu'il n'est pas « Zœuf'd ». Tout explose dans ce combat, lui compris : l'essentiel est de ne pas rester groupés.",
    eviter: [
      "Rester à côté d'un Kabombz qui meurt : selon la saison, il explose sur les cases voisines.",
      "Laisser un Clonabz en vie : il explose après 2 tours, dans un rayon de 3 cases, et blesse tout le monde.",
      "Finir ton tour à 2 cases ou moins d'un allié : le boss peut sauter à 5 cases et blesser autour de lui.",
      "Compter sur les soins près d'un Toubibz : il rend Insoignables les joueurs à 2 cases.",
      "Achever Supervizœuf à 3 cases ou moins avec peu de vie : il explose dans les quatre éléments en mourant."],
    faire: [
      "Détruisez les Clonabz : le boss subit alors 20 % de dommages en plus pendant un tour.",
      "Gardez les gros sorts pour la seconde phase, quand son invulnérabilité tombe. Il frappe alors plus fort : finissez vite."],
    ordre: [[8049, "il soigne, donne des PA et vous empêche d'être soignés"], [8048, "il protège les autres avec de gros boucliers"], [8050, "il a 8 PM et fonce sur vous"], [8052, "pour la fin, vulnérable"]],
    doute: [
      "Les œufs semblent liés à la fin de son invulnérabilité, mais les données ne disent pas clairement comment."]
  },
  164: {                                                     // Breuil du Vénérable
    bref: "Le Vénérable dort : il est Invulnérable et immobile. Réveillez-le quand vous êtes prêts, pas avant.",
    eviter: [
      "Le réveiller par accident au début du combat.",
      "Finir ton tour contre un mur une fois qu'il est réveillé : il repousse toute l'équipe de 4 cases, ou l'attire.",
      "Subir des dommages de poussée d'un Gropotam : tu passes ton prochain tour si personne ne te blesse entre-temps.",
      "Laisser les petits s'accumuler : chaque monstre appelle un bébé tous les 5 tours."],
    faire: [
      "Tuez les autres monstres pendant qu'il dort : c'est un gros avantage.",
      "Un allié est sonné par un Gropotam ? Un petit coup le réveille.",
      "Sous la moitié de sa vie, il frappe plus fort et plus loin : gardez vos gros sorts pour ce moment."],
    ordre: [[8045, "il peut te faire passer un tour"], [8044, "il soigne et vole des PM"], [8042, "il retire de la portée en zone"], [8047, "le Vénérable, en dernier"]],
    doute: [
      "Les données ne disent pas clairement ce qui le réveille (un coup, un bruit, un allié tué)."]
  },
  165: {                                                     // Autel de la Déchireuse
    bref: "La Déchireuse est Invulnérable au départ et ses sorts touchent aussi ses alliés. Elle réagit chaque fois qu'elle est blessée.",
    eviter: [
      "Te déplacer beaucoup sous Hémorasoir : le poison blesse pour chaque PM utilisé.",
      "Finir ton tour à 3 cases ou moins d'elle ou d'un Ébourifauve : leurs plus gros sorts touchent toute cette zone.",
      "Finir ton tour collé à elle : Atermoiement est son coup le plus fort.",
      "Être sous Détresse (Domptueuse) : tu subis 70 % de dommages en plus."],
    faire: [
      "Ses sorts s'arrêtent à 5 cases, mais elle a 6 PM : retirez-lui des PM ou bloquez-la pour être à l'abri.",
      "Sous Brutank, ses alliés partagent les dommages : frappez-les ensemble, en zone.",
      "Une cible touchée par Hauspice soigne ses ennemis au tour suivant : éloigne-toi des monstres si tu l'as reçue."],
    ordre: [[8039, "elle augmente énormément les dommages subis"], [8040, "elle soigne les autres de loin"], [8038, "il frappe très fort de près"], [8037, "à garder pour la fin"]],
    doute: [
      "Les données ne disent pas clairement ce qui lève son invulnérabilité : les saisons semblent jouer un rôle."]
  },
  208: {                                                     // Pinacle du Temple
    bref: "Zuhul ne bouge jamais, mais il atteint toute la carte. Restez dispersés et regardez quels joueurs il a marqués.",
    eviter: [
      "Rester à 2 cases ou moins d'un allié : Déluge frappe plusieurs fois dans cette zone (3 cases en mode avancé).",
      "Garder Bourrasque Émeraude près de ton équipe : au tour suivant de Zuhul, tu blesses tous ceux qui t'entourent.",
      "Finir ton tour collé à un allié : Asphyxie retire des PA aux voisins.",
      "Ouvrir avec ton plus gros sort sous Consécration : le premier coup reçu est réduit de moitié, et presque annulé en mode avancé."],
    faire: [
      "Tu as Bourrasque Émeraude ? Éloigne-toi des autres avant la fin de ton tour.",
      "Commence chaque tour par un petit coup sur Zuhul, pour faire tomber Consécration.",
      "En mode avancé, Vortex te pousse si tu es à moins de 15 cases et t'attire au-delà : évite les murs derrière toi."],
    ordre: [[8427, "le Gardien, s'il est seul"]],
    doute: [
      "Les données du mode renforcé (monstres de couleur) sont incomplètes : lis les descriptions en jeu."]
  },
  209: {                                                     // Puits des Ombrâmes (Aventure)
    bref: "Quand une Ombrâme meurt, un glyphe apparaît sur sa case : marchez dessus avant les monstres, il vous protège et vous donne des PA.",
    eviter: [
      "Te placer à égale distance de plusieurs Ombrâmes : leur attaque « Résonance des Âmes » se déclenche alors en même temps.",
      "Vous regrouper : Destin macabre (le boss) touche en croix de 2 cases et érode.",
      "Rester aligné avec les Ombrâmes à 6 cases ou moins : la plupart de leurs attaques demandent une ligne, et elles attirent, repoussent ou échangent les places."],
    faire: [
      "Prends vite l'Amalgâme laissé par une Ombrâme morte : le glyphe sert au premier qui passe, une seule fois par personne. Un monstre qui le prend gagne de la vie et en vole.",
      "Tuez les Ombrâmes une par une. Le boss a peu de vie, mais sa mort donne l'Amalgâme à toutes celles qui restent : gardez-le pour la fin."],
    ordre: [[8392, "il augmente les dommages de toute son équipe"], [8389, "il protège les autres avec un bouclier"], [8394, "le boss en dernier"]],
    doute: []
  },
  210: {                                                     // Puits des Ombrâmes
    bref: "Quand une Ombrâme meurt, un glyphe apparaît sur sa case : marchez dessus avant les monstres, il vous protège et vous donne des PA.",
    eviter: [
      "Te placer à égale distance de plusieurs Ombrâmes : leur attaque « Résonance des Âmes » se déclenche alors en même temps.",
      "Vous regrouper : Destin macabre (le boss) touche en croix de 2 cases et érode.",
      "Rester aligné avec les Ombrâmes à 6 cases ou moins : la plupart de leurs attaques demandent une ligne, et elles attirent, repoussent ou échangent les places."],
    faire: [
      "Prends vite l'Amalgâme laissé par une Ombrâme morte : le glyphe sert au premier qui passe, une seule fois par personne. Un monstre qui le prend gagne de la vie et en vole.",
      "Tuez les Ombrâmes une par une. Le boss a peu de vie, mais sa mort donne l'Amalgâme à toutes celles qui restent : gardez-le pour la fin."],
    ordre: [[8392, "il augmente les dommages de toute son équipe"], [8389, "il protège les autres avec un bouclier"], [8394, "le boss en dernier"]],
    doute: []
  },
  211: {                                                     // Arène Vitrifiée (Aventure)
    bref: "Les monstres passent d'éteints à enflammés. On ne peut les tuer qu'éteints, et ils explosent en mourant.",
    eviter: [
      "Vouloir achever un monstre Enflammé : il ne meurt qu'une fois éteint.",
      "Finir ton tour à 2 cases ou moins d'un monstre Enflammé : Brasier Primordial brûle autour d'eux au début du tour du boss.",
      "Rester aligné avec le boss, jusqu'à 20 cases, même caché : Souffle Pourpre te repousse et soigne ses alliés.",
      "Achever un monstre au milieu de ton équipe : il explose."],
    faire: [
      "Frappez-les quand ils sont enflammés, finissez-les quand ils sont éteints. Hors mode Aventure, un monstre éteint réduit de 70 % les dommages reçus.",
      "À partir du 2e tour, le boss inverse la forme de tout le monde à chaque tour : prévoyez qui sera éteint au prochain.",
      "Marcher sur une braise enflamme un monstre éteint pendant 2 tours : évitez de les y pousser au mauvais moment."],
    ordre: [[8381, "il soigne, ou donne de la Puissance une fois enflammé"], [8379, "il réduit les dommages reçus et invoque"], [8383, "à garder pour la fin"]],
    doute: []
  },
  212: {                                                     // Arène Vitrifiée
    bref: "Les monstres passent d'éteints à enflammés. On ne peut les tuer qu'éteints, et ils explosent en mourant.",
    eviter: [
      "Vouloir achever un monstre Enflammé : il ne meurt qu'une fois éteint.",
      "Finir ton tour à 2 cases ou moins d'un monstre Enflammé : Brasier Primordial brûle autour d'eux au début du tour du boss.",
      "Rester aligné avec le boss, jusqu'à 20 cases, même caché : Souffle Pourpre te repousse et soigne ses alliés.",
      "Achever un monstre au milieu de ton équipe : il explose."],
    faire: [
      "Frappez-les quand ils sont enflammés, finissez-les quand ils sont éteints. Hors mode Aventure, un monstre éteint réduit de 70 % les dommages reçus.",
      "À partir du 2e tour, le boss inverse la forme de tout le monde à chaque tour : prévoyez qui sera éteint au prochain.",
      "Marcher sur une braise enflamme un monstre éteint pendant 2 tours : évitez de les y pousser au mauvais moment."],
    ordre: [[8381, "il soigne, ou donne de la Puissance une fois enflammé"], [8379, "il réduit les dommages reçus et invoque"], [8383, "à garder pour la fin"]],
    doute: []
  },
  213: {                                                     // Cachette du Vent Voyageur (Aventure)
    bref: "Au début de leur tour, les monstres sont protégés par le vent : insensibles à distance tant qu'on ne les a pas touchés au contact ou poussés contre un obstacle.",
    eviter: [
      "Tirer sur un monstre sous Vents d'Émeraude : il ne prend rien et te repousse de 2 cases.",
      "Rester en vue du boss avec un mur derrière toi : il repousse tout le monde de 4 cases au début de son tour, 6 puis 8 quand sa vie baisse.",
      "Rester dans le glyphe de Cage aux oiseaux : il se déclenche au début du prochain tour du boss.",
      "Finir ton tour collé au boss : Melancholia frappe à 2 cases autour, plus fort sous la moitié de sa vie."],
    faire: [
      "Un premier coup au contact (ou une poussée contre un obstacle) lève le vent : ensuite, tout le monde peut tirer pendant ce tour-là.",
      "Ce premier coup échange les places de part et d'autre du monstre : regarde ce qu'il y a en face.",
      "Attention à Alcyon : le boss te ramène à ta position précédente, donc parfois dans son glyphe."],
    ordre: [[8425, "il protège ses alliés avec un bouclier"], [8422, "il érode et donne des PM"], [8426, "à garder pour la fin"]],
    doute: []
  },
  214: {                                                     // Cachette du Vent Voyageur
    bref: "Au début de leur tour, les monstres sont protégés par le vent : insensibles à distance tant qu'on ne les a pas touchés au contact ou poussés contre un obstacle.",
    eviter: [
      "Tirer sur un monstre sous Vents d'Émeraude : il ne prend rien et te repousse de 2 cases.",
      "Rester en vue du boss avec un mur derrière toi : il repousse tout le monde de 4 cases au début de son tour, 6 puis 8 quand sa vie baisse.",
      "Rester dans le glyphe de Cage aux oiseaux : il se déclenche au début du prochain tour du boss.",
      "Finir ton tour collé au boss : Melancholia frappe à 2 cases autour, plus fort sous la moitié de sa vie."],
    faire: [
      "Un premier coup au contact (ou une poussée contre un obstacle) lève le vent : ensuite, tout le monde peut tirer pendant ce tour-là.",
      "Ce premier coup échange les places de part et d'autre du monstre : regarde ce qu'il y a en face.",
      "Attention à Alcyon : le boss te ramène à ta position précédente, donc parfois dans son glyphe."],
    ordre: [[8425, "il protège ses alliés avec un bouclier"], [8422, "il érode et donne des PM"], [8426, "à garder pour la fin"]],
    doute: []
  },
  215: {                                                     // Archives d'Écorce (Aventure)
    bref: "Les Mandragons changent de forme. Plus ils sont nombreux à avoir la même, plus ils prennent de dommages… mais plus ils déclenchent d'attaques.",
    eviter: [
      "Laisser plusieurs monstres de la même forme jouer : au début de son tour, chacun déclenche une Syncrise. Coniféroce et Scorbois frappent jusqu'à 10 cases, en croix ou en diagonale ; Dracinaire attire de 3 cases ; Troncaille échange sa place avec la tienne.",
      "Laisser plusieurs monstres en vue du boss : chacun le soigne au début de son tour.",
      "Vous regrouper : Efflorescence augmente de 15 % les dommages subis dans un rayon de 2 cases."],
    faire: [
      "Retirer des PA, des PM ou de la portée à un Mandragon le fait passer à la forme suivante : Coniféroce, Scorbois, Dracinaire, Troncaille, puis on recommence.",
      "Servez-vous-en pour les mettre tous à la même forme juste avant vos gros sorts, puis pour les séparer.",
      "Le boss prend la forme du Mandragon le plus proche de lui : son élément change avec."],
    ordre: [[8420, "comme les autres, il soigne le boss tant qu'il est en vue"], [8421, "le boss, une fois seul"]],
    doute: []
  },
  216: {                                                     // Archives d'Écorce
    bref: "Les Mandragons changent de forme. Plus ils sont nombreux à avoir la même, plus ils prennent de dommages… mais plus ils déclenchent d'attaques.",
    eviter: [
      "Laisser plusieurs monstres de la même forme jouer : au début de son tour, chacun déclenche une Syncrise. Coniféroce et Scorbois frappent jusqu'à 10 cases, en croix ou en diagonale ; Dracinaire attire de 3 cases ; Troncaille échange sa place avec la tienne.",
      "Laisser plusieurs monstres en vue du boss : chacun le soigne au début de son tour.",
      "Vous regrouper : Efflorescence augmente de 15 % les dommages subis dans un rayon de 2 cases."],
    faire: [
      "Retirer des PA, des PM ou de la portée à un Mandragon le fait passer à la forme suivante : Coniféroce, Scorbois, Dracinaire, Troncaille, puis on recommence.",
      "Servez-vous-en pour les mettre tous à la même forme juste avant vos gros sorts, puis pour les séparer.",
      "Le boss prend la forme du Mandragon le plus proche de lui : son élément change avec."],
    ordre: [[8420, "comme les autres, il soigne le boss tant qu'il est en vue"], [8421, "le boss, une fois seul"]],
    doute: []
  },
  217: {                                                     // Ordalie des Justes (Aventure)
    bref: "Le Déni renvoie les coups pendant un tour : regarde ses effets avant de frapper.",
    eviter: [
      "Attaquer le boss sous Miroir de Psyché : il renvoie la moitié des dommages. L'effet dure un tour et revient au mieux tous les 3 tours.",
      "Finir ton tour à 1 ou 2 cases de lui : Glaive Impartial frappe jusqu'à quatre fois.",
      "Attaquer un Nacréléon trop tard : invisible, il empoisonne tout le monde."],
    faire: [
      "Touche le Nacréléon pendant qu'il est invisible : le premier coup retire son poison.",
      "Laissez passer Cour Suprême : les Prismantiques invoqués disparaissent au bout de 2 tours.",
      "Restez hors du grand cône devant lui : Face cachée de la Lune part d'une case à son contact et va très loin.",
      "Les gardes commencent en statue : ils se réveillent et s'approchent quand on les blesse. Réveillez-les un par un.",
      "Une fois réveillé, chacun pose une aura qui baisse les résistances dans son élément (Nacréléon : Feu. Albâtrix : Air. Tortivoire : Eau. Marbragon : Terre)."],
    ordre: [[8409, "son poison touche toute l'équipe"], [8411, "il frappe jusqu'à 16 cases et donne des boucliers"], [8416, "le boss, quand son miroir est tombé"]],
    doute: [
      "Les quatre lumières ensemble semblent mettre le boss en état Prismatique, avec une aura contre toutes les résistances : à vérifier en jeu."]
  },
  218: {                                                     // Ordalie des Justes
    bref: "Le Déni renvoie les coups pendant un tour : regarde ses effets avant de frapper.",
    eviter: [
      "Attaquer le boss sous Miroir de Psyché : il renvoie la moitié des dommages. L'effet dure un tour et revient au mieux tous les 3 tours.",
      "Finir ton tour à 1 ou 2 cases de lui : Glaive Impartial frappe jusqu'à quatre fois.",
      "Attaquer un Nacréléon trop tard : invisible, il empoisonne tout le monde."],
    faire: [
      "Touche le Nacréléon pendant qu'il est invisible : le premier coup retire son poison.",
      "Laissez passer Cour Suprême : les Prismantiques invoqués disparaissent au bout de 2 tours.",
      "Restez hors du grand cône devant lui : Face cachée de la Lune part d'une case à son contact et va très loin.",
      "Les gardes commencent en statue : ils se réveillent et s'approchent quand on les blesse. Réveillez-les un par un.",
      "Une fois réveillé, chacun pose une aura qui baisse les résistances dans son élément (Nacréléon : Feu. Albâtrix : Air. Tortivoire : Eau. Marbragon : Terre)."],
    ordre: [[8409, "son poison touche toute l'équipe"], [8411, "il frappe jusqu'à 16 cases et donne des boucliers"], [8416, "le boss, quand son miroir est tombé"]],
    doute: [
      "Les quatre lumières ensemble semblent mettre le boss en état Prismatique, avec une aura contre toutes les résistances : à vérifier en jeu."]
  },
  221: {                                                     // ?
    bref: "Zuhul ne bouge jamais, mais il atteint toute la carte. Restez dispersés et regardez quels joueurs il a marqués.",
    eviter: [
      "Rester à 2 cases ou moins d'un allié : Déluge frappe plusieurs fois dans cette zone (3 cases en mode avancé).",
      "Garder Bourrasque Émeraude près de ton équipe : au tour suivant de Zuhul, tu blesses tous ceux qui t'entourent.",
      "Finir ton tour collé à un allié : Asphyxie retire des PA aux voisins.",
      "Ouvrir avec ton plus gros sort sous Consécration : le premier coup reçu est réduit de moitié, et presque annulé en mode avancé."],
    faire: [
      "Tu as Bourrasque Émeraude ? Éloigne-toi des autres avant la fin de ton tour.",
      "Commence chaque tour par un petit coup sur Zuhul, pour faire tomber Consécration.",
      "En mode avancé, Vortex te pousse si tu es à moins de 15 cases et t'attire au-delà : évite les murs derrière toi."],
    ordre: [[8427, "le Gardien, s'il est seul"]],
    doute: [
      "Les données du mode renforcé (monstres de couleur) sont incomplètes : lis les descriptions en jeu."]
  }
};
