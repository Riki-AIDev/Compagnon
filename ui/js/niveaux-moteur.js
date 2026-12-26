/* ═══ Niveaux : expérience nécessaire pour chaque type de niveau (page Niveaux, 56-niveaux.js) ═══
   Chaque table donne l'expérience TOTALE pour atteindre le niveau (rang 0 = niveau 1, ou Oméga 0 = niveau 200). Relevées le 2026-12-26, Dofus 3.8 :
   - personnage et Oméga : données du jeu (char_xp_mappings, dépôt public dofusdude/dofus3-main) ; Oméga 1 = 50 M, puis +1 % par niveau (vérifié sur 1 000 niveaux) ;
   - métier : 10·N·(N−1), la formule de l'outil Montée de métier ;
   - monture, familier, guilde (niveaux 1 à 20 depuis la 3.4), JcJ, objet vivant : tableaux d'expérience de Dofus pour les Noobs (crédité dans la page).
     Monture recoupée avec 172 668 (niveau 100) et 867 582 (niveau 200) ; guilde : SigilOS annonce 1 890 au lieu de 1 870 pour le niveau 20. */
export const Niveaux = (() => {
  const PERSO = [
    0,110,650,1500,2800,4800,7300,10500,14500,19200,25200,32600,41000,50500,61000,75000,91000,115000,142000,171000,202000,235000,270000,310000,353000,398500,448000,503000,
    561000,621600,687000,755000,829000,910000,1000000,1100000,1240000,1400000,1580000,1780000,2000000,2250000,2530000,2850000,3200000,3570000,3960000,4400000,4860000,5350000,
    5860000,6390000,6950000,7530000,8130000,8765100,9420000,10150000,10894000,11655000,12450000,13278000,14138000,15171000,16251000,17377000,18553000,19778000,21055000,22385000,
    23769000,25209000,26707000,28264000,29882000,31563000,33307000,35118000,36997000,38945000,40965000,43059000,45229000,47476000,49803000,52211000,54704000,57284000,59952000,
    62712000,65565000,68514000,71561000,74710000,77963000,81323000,84792000,88374000,92071000,95886000,99823000,103885000,108075000,112396000,116853000,121447000,126184000,
    131066000,136098000,141283000,146626000,152130000,157800000,163640000,169655000,175848000,182225000,188791000,195550000,202507000,209667000,217037000,224620000,232424000,
    240452000,248712000,257209000,265949000,274939000,284186000,293694000,303473000,313527000,323866000,334495000,345423000,356657000,368206000,380076000,392278000,404818000,
    417706000,430952000,444564000,458551000,472924000,487693000,502867000,518458000,534476000,550933000,567839000,585206000,603047000,621374000,640199000,659536000,679398000,
    699798000,720751000,742272000,764374000,787074000,810387000,834329000,858917000,884167000,910098000,936727000,964073000,992154000,1020991000,1050603000,1081010000,1112235000,
    1144298000,1177222000,1211030000,1245745000,1281393000,1317997000,1355584000,1404179000,1463811000,1534506000,1616294000,1709205000,1813267000,1928513000,2054975000,2192686000,
    2341679000,2501990000,2673655000,2856710000,3051194000,3257146000,3474606000,3703616000,5555424000];
  const MONTURE = [
    0,19,49,96,161,246,353,481,633,809,1011,1238,1491,1772,2081,2419,2786,3182,3609,4067,4557,5078,5632,6219,6839,7493,8182,8905,9664,10457,11287,12154,13057,13997,14974,
    15990,17043,18135,19266,20437,21646,22896,24186,25516,26887,28299,29753,31248,32785,34365,35987,37652,39360,41111,42906,44745,46628,48555,50527,52544,54607,56714,58868,
    61067,63312,65604,67942,70327,72760,75239,77766,80341,82964,85635,88355,91123,93940,96806,99721,102685,105700,108764,111878,115042,118257,121523,124840,128207,131626,
    135096,138618,142191,145817,149495,153225,157008,160843,164732,168673,172668,176716,180818,184974,189183,193447,197765,202137,206565,211046,215583,220176,224823,229526,
    234284,239099,243969,248895,253878,258917,264013,269165,274375,279641,284965,290346,295784,301280,306834,312446,318116,323845,329631,335477,341381,347343,353365,359446,
    365587,371786,378045,384364,390743,397182,403681,410240,416859,423539,430280,437082,443944,450868,457852,464898,472006,479175,486406,493699,501054,508470,515950,523491,
    531095,538762,546491,554283,562139,570057,578039,586084,594193,602365,610601,618901,627265,635693,644185,652742,661363,670049,678799,687615,696495,705440,714451,723527,
    732668,741875,751148,760486,769890,779361,788897,798500,808169,817904,827706,837575,847510,857513,867582];
  const FAMILIER = [
    0,2,3,4,6,8,10,12,14,16,19,22,25,29,33,38,43,49,56,63,71,80,90,102,115,129,145,163,183,205,229,256,286,319,356,397,442,492,547,608,676,751,833,924,1024,1135,1257,1392,
    1540,1703,1883,2081,2299,2538,2801,3090,3408,3757,4141,4562,5024,5531,6088,6699,7369,8103,8908,9790,10756,11815,12975,14245,15635,17157,18823,20646,22641,24823,27209,
    29819,32673,35793,39203,42930,47003,51453,56315,61626,67427,73762,80679,88231,96476,105476,115299,126019,137716,150479,164403,179592];
  const OMEGA = [PERSO[199]], OMEGA_MAX = 1000;                                                 // Oméga 0 = niveau 200 : son XP compte dans le total
  for (let n = 1, pas = 50000000, total = PERSO[199]; n <= OMEGA_MAX; n++, pas *= 1.01) { total += pas; OMEGA.push(Math.round(total)); }
  const COURBES = {
    perso: PERSO, omega: OMEGA, monture: MONTURE, familier: FAMILIER,
    metier: Array.from({ length: 200 }, (_, i) => 10 * (i + 1) * i),
    guilde: [0, 50, 100, 150, 210, 270, 340, 410, 490, 570, 660, 750, 860, 970, 1100, 1230, 1380, 1530, 1700, 1870],
    jcj: [0, 500, 1500, 3000, 5000, 7500, 10000, 12500, 15000, 17500],
    objet: [0, 10, 21, 33, 46, 60, 75, 91, 108, 126, 145, 165, 186, 208, 231, 255, 280, 306, 333, 361]
  };
  const JOUR = 86400000, jourDe = t => { const d = new Date(t); return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime(); };
  const min = type => type === "omega" ? 0 : 1, max = type => COURBES[type].length - 1 + min(type);
  const borne = (type, n) => Math.max(min(type), Math.min(max(type), Math.round(n) || 0));
  const cumul = (type, n) => COURBES[type][borne(type, n) - min(type)];
  const palier = (type, n) => n >= max(type) ? 0 : cumul(type, n + 1) - cumul(type, n);       // pour passer du niveau n au suivant
  /* niveau et expérience dans ce niveau pour un total donné */
  function place(type, total) {
    const c = COURBES[type]; let i = 0;
    while (i < c.length - 1 && total >= c[i + 1]) i++;
    return { niveau: i + min(type), xp: i === c.length - 1 ? 0 : Math.max(0, total - c[i]) };
  }
  /* texte saisi : « 45 % », « 1 250 000 », « 1,5 M » ; renvoie l'expérience dans le niveau, ou null si ce n'est pas possible à ce niveau */
  function lire(texte) {
    const m = String(texte).toLowerCase().replace(/[\s\u202f\u00a0]/g, "").match(/^(\d+(?:[.,]\d+)?)(%|k|m|md)?$/);
    return m ? { v: Number(m[1].replace(",", ".")) * ({ k: 1e3, m: 1e6, md: 1e9 }[m[2]] || 1), pourcent: m[2] === "%" } : null;
  }
  function lireXp(type, niveau, texte) {
    if (!String(texte).trim()) return 0;
    const l = lire(texte), pas = palier(type, niveau), base = cumul(type, niveau);
    if (!l || !pas) return null;
    if (l.pourcent) return l.v < 100 ? Math.floor(pas * l.v / 100) : null;
    if (l.v < pas) return Math.round(l.v);
    return l.v >= base && l.v < base + pas ? Math.round(l.v - base) : null;                   // total du personnage plutôt qu'avancement
  }
  /* points = [[date, total], …] : le premier sert de départ, ensuite un seul par jour */
  function noter(points, total, t) {
    const p = points.slice(-120), d = p[p.length - 1];
    if (!d || total < d[1]) return [[t, total]];                                               // baisse = correction : les gains repartent de là
    if (p.length > 1 && jourDe(d[0]) === jourDe(t)) p[p.length - 1] = [t, total]; else if (total > d[1]) p.push([t, total]);
    return p;
  }
  function gain(points, depuis) {
    if (!points.length) return 0;
    const avant = points.filter(p => p[0] < depuis), base = avant.length ? avant[avant.length - 1] : points[0];
    return points[points.length - 1][1] - base[1];
  }
  /* gains : aujourd'hui, sept derniers jours, depuis le début, et moyenne par jour (après un jour de suivi, sur 14 jours au plus) */
  function gains(points, t) {
    if (!points.length) return { jour: 0, semaine: 0, total: 0, moyenne: 0 };
    const auj = jourDe(t), debut = Math.max(points[0][0], t - 14 * JOUR), jours = (t - debut) / JOUR;
    return { jour: gain(points, auj), semaine: gain(points, jourDe(t - 6 * JOUR)), total: gain(points, 0), moyenne: jours >= 1 ? gain(points, debut) / jours : 0 };
  }
  return { COURBES, min, max, borne, cumul, palier, place, lire, lireXp, noter, gains };
})();
