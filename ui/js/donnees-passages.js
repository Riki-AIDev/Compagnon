/* ═══ Passages bloqués entre deux cartes, livrés à tous les joueurs ═══
   Rempli seulement avec des passages saisis en jeu par l'utilisateur (page Carte → « Modifier les passages »), jamais déduits.
   { numéro du monde : { surface: [...], sous: [...] } }, une entrée par blocage :
     "4,-18|5,-18"  passage bloqué dans les deux sens
     "4,-18>5,-18"  bloqué seulement de la première carte vers la seconde
     "4,-18"        carte entière infranchissable
   Pour ajouter un export reçu : Passages.livrer(PASSAGES_LIVRES, texte) (passages-moteur.js) donne le nouvel objet à écrire ici. */
const PASSAGES_LIVRES = {};
if (typeof module !== "undefined" && module.exports) module.exports = PASSAGES_LIVRES;
