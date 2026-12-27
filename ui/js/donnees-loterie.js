/* ═══ Contenu relevé des objets « loterie » (Encyclopédie → Objets) ═══
   Les données du jeu ne disent pas ce que contiennent ces objets : tout vient d'ouvertures faites en jeu et notées à partir du chat, rien n'est déduit.
   { numéro de l'objet : { nom, ouverts, maj, familles: [{ nom, lot, objets: [[numéro, nom, icône, quantité reçue]] }] } }
   « lot » : exemplaires donnés d'un coup par un objet ouvert. La somme des lots doit être égale au nombre d'objets ouverts (vérifié par les tests). */
export const LOTERIE = {
  30212: {
    nom: "Petit plaisir de Nowel", ouverts: 1073, maj: "2026-12-25",
    familles: [
      { nom: "Petite Fée d'Artifice", lot: 3, objets: [
        [6555,"Petite Fée d'Artifice Verte",74026,120],
        [6570,"Petite Fée d'Artifice Bleue",74029,129],
        [6585,"Petite Fée d'Artifice Jaune",74027,90],
        [6627,"Petite Fée d'Artifice Multicolore",74030,111],
        [2240,"Petite Fée d'Artifice Rouge",74028,108]
      ] },
      { nom: "Fée d'Artifice", lot: 2, objets: [
        [6586,"Fée d'Artifice Jaune",74027,66],
        [6628,"Fée d'Artifice Multicolore",74030,46],
        [6556,"Fée d'Artifice Verte",74026,44],
        [6571,"Fée d'Artifice Bleue",74029,42],
        [6541,"Fée d'Artifice Rouge",74028,54]
      ] },
      { nom: "Parchemin de métier", lot: 1, objets: [
        [10398,"Parchemin de Mineur",13003,19],
        [10397,"Parchemin de Façonneur",13003,17],
        [10403,"Parchemin de Paysan",13003,18],
        [10382,"Parchemin de Bijoutier",13003,11],
        [10385,"Parchemin de Bricoleur",13003,14],
        [879,"Parchemin de Cordonnier",13003,12],
        [10405,"Parchemin de Pêcheur",13003,12],
        [10402,"Parchemin d'Alchimiste",13003,12],
        [695,"Parchemin de Bûcheron",13003,14],
        [10404,"Parchemin de Chasseur",13003,14],
        [713,"Parchemin de Forgeron",13003,9],
        [715,"Parchemin de Sculpteur",13003,15],
        [10400,"Parchemin de Tailleur",13003,10]
      ] },
      { nom: "Sachet", lot: 1, objets: [
        [16826,"Sachet de Feuilles de salace",180006,10],
        [16819,"Sachet d'Aubergines",180001,9],
        [16821,"Sachet de Cerises",180003,9],
        [16822,"Sachet de Citrons",180004,14],
        [16825,"Sachet d'Épices",180005,13],
        [16828,"Sachet de Haricots",180008,17],
        [16830,"Sachet de Poivre",180009,19],
        [16834,"Sachet de Poudre Temporelle",180013,13],
        [16820,"Sachet de Cendres Éternelles",180002,13],
        [16835,"Sachet de Résine",180014,17],
        [16831,"Sachet de Sel",180010,12],
        [16833,"Sachet de Poudre de Perlinpainpain",180012,10],
        [16827,"Sachet de Graisse Gélatineuse",180007,8],
        [16832,"Sachet d'Oignons",180011,4]
      ] },
      { nom: "Élixir de classe", lot: 1, objets: [
        [10212,"Élixir Crâ",12157,16],
        [27704,"Élixir Forgelance",12810,8],
        [10214,"Élixir Ecaflip",12159,10],
        [16135,"Élixir Eliotrope",12196,6],
        [10210,"Élixir Eniripsa",12155,8],
        [10217,"Élixir Enutrof",12162,13],
        [10213,"Élixir Iop",12158,8],
        [18620,"Élixir Ouginak",12198,7],
        [10219,"Élixir Sram",12164,7],
        [13278,"Élixir Steamer",12730,3],
        [12228,"Élixir Zobal",12194,7],
        [10216,"Élixir Féca",12161,5],
        [10208,"Élixir Pandawa",12153,10],
        [12156,"Élixir Roublard",12193,7],
        [10209,"Élixir Sacrieur",12154,7],
        [10211,"Élixir Sadida",12156,6],
        [10215,"Élixir Xélor",12160,5],
        [17529,"Élixir Huppermage",12197,9],
        [10218,"Élixir Osamodas",12163,7]
      ] },
      { nom: "Rune", lot: 3, objets: [
        [1525,"Rune Cha",78040,54],
        [1524,"Rune Age",78046,30],
        [1521,"Rune Sa",78049,33],
        [1519,"Rune Fo",78043,45],
        [1522,"Rune Ine",78037,24],
        [1523,"Rune Vi",78052,18]
      ] },
      { nom: "Potion et téléportation", lot: 1, objets: [
        [548,"Potion de Rappel",12017,18],
        [6964,"Potion de cité : Brâkmar",12145,13],
        [29464,"Potion de Kolizéum",12020,6],
        [13442,"Potion de Bibliotemple",12731,5],
        [6965,"Potion de cité : Bonta",12144,8],
        [15236,"Potion de Chasseur de Trésor",14101,6],
        [20221,"Potion de Mériana",43041,8],
        [26362,"Potion d'Otomaï",176043,9],
        [15237,"Potion de Voyageur Dimensionnel",12743,7],
        [26660,"Ankre d'Ecaflipus",12064,3],
        [26661,"Ankre d'Enutrosor",12066,5],
        [26663,"Ankre du Xélorium",12067,2],
        [14488,"Cocawotte",94032,7],
        [26662,"Ankre de Srambad",12065,3]
      ] },
      { nom: "Tonneau", lot: 1, objets: [
        [16836,"Tonneau de Sang de Scorbute",180018,5],
        [16829,"Tonneau d'Huile à Frire",180017,8],
        [16824,"Tonneau d'Eau Potable",180016,9],
        [16823,"Tonneau de Jus Goûtu",180015,12]
      ] },
      { nom: "Blague Glutine", lot: 1, objets: [
        [12876,"Blague Glutine",153012,57]
      ] },
      { nom: "Flocon de Neige Doré", lot: 1, objets: [
        [20668,"Flocon de Neige Doré",153015,8]
      ] }
    ]
  }
};
