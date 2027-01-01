/* Qui inviter, et dans quel ordre. Sans page ni jeu : utilisable dans node (tests/moteurs.test.mjs).
   Réglages : sans = connectés décochés, avec = non connectés cochés, amis = joueurs ajoutés à la main, equipes = [{ n, noms }], equipe = équipe choisie ("" = tous les connectés). */
export const MAX_GROUPE = 8;                     // un groupe du jeu, celui qui invite compris
export const cleNom = n => String(n || "").trim().toLowerCase();
export const nomValide = n => /^\p{L}[\p{L}-]{1,29}$/u.test(n);
const textes = l => (Array.isArray(l) ? l : []).filter(x => typeof x === "string").slice(0, 40);
const contient = (l, n) => l.some(x => cleNom(x) === cleNom(n));

export function lireReglages(brut) {
  const r = brut && typeof brut === "object" ? brut : {};
  const equipes = (Array.isArray(r.equipes) ? r.equipes : []).filter(e => e && e.n).slice(0, 12).map(e => ({ n: String(e.n).slice(0, 24), noms: textes(e.noms) }));
  return { sans: textes(r.sans), avec: textes(r.avec), amis: textes(r.amis).filter(nomValide), equipes, equipe: equipes.some(e => e.n === r.equipe) ? r.equipe : "" };
}
const equipeDe = R => R.equipes.find(e => e.n === R.equipe);

/* Lignes à afficher : connectés d'abord, puis « Mon groupe » et les amis sans fenêtre ouverte. Celui qui invite n'y est pas. */
export function lignes(R, etat) {
  const vue = n => cleNom(n).replace(/i/g, "l");           // I et l se confondent quand un nom a été lu sur une capture
  const vus = new Set([vue(etat.devant)]), eq = equipeDe(R), out = [];
  const ajouter = (nom, connecte) => {
    if (!cleNom(nom) || vus.has(vue(nom))) return;
    vus.add(vue(nom));
    const valide = nomValide(nom);
    out.push({ nom, connecte, valide, ami: contient(R.amis, nom), coche: valide && (eq ? contient(eq.noms, nom) : connecte ? !contient(R.sans, nom) : contient(R.avec, nom)) });
  };
  (etat.connectes || []).forEach(n => ajouter(n, true));
  [...(etat.groupe || []), ...R.amis, ...(eq ? eq.noms : [])].forEach(n => ajouter(String(n).trim(), false));
  return out;
}
export function cocher(R, ligne, oui) {
  const eq = equipeDe(R), retirer = l => l.filter(x => cleNom(x) !== cleNom(ligne.nom));
  if (eq) eq.noms = oui ? [...retirer(eq.noms), ligne.nom] : retirer(eq.noms);
  else if (ligne.connecte) R.sans = oui ? retirer(R.sans) : [...retirer(R.sans), ligne.nom];
  else R.avec = oui ? [...retirer(R.avec), ligne.nom] : retirer(R.avec);
}
/* prochain à inviter, ou null quand tous ceux qui sont cochés ont été copiés */
export const suivant = (L, faits) => L.find(l => l.coche && !faits.has(cleNom(l.nom))) || null;
