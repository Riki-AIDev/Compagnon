/* ═══ Sonneries : sons fabriqués par l'appli (aucun fichier audio), pour les minuteurs d'élevage (52-elevage-calculs.js) ═══
   Une note : [début en s, fréquence en Hz, durée en s, forme d'onde]. */
const SONNERIES = {
  clochette: { nom: "Clochette", notes: [[0, 1318, .9, "sine"], [.18, 1760, 1.1, "sine"]] },
  carillon: { nom: "Carillon", notes: [[0, 784, 1, "sine"], [.25, 988, 1, "sine"], [.5, 1175, 1, "sine"], [.75, 1568, 1.6, "sine"]] },
  bois: { nom: "Coups sur du bois", notes: [[0, 440, .12, "triangle"], [.18, 440, .12, "triangle"], [.36, 587, .2, "triangle"], [.8, 440, .12, "triangle"], [.98, 440, .12, "triangle"], [1.16, 587, .2, "triangle"]] },
  cor: { nom: "Cor de chasse", notes: [[0, 294, .35, "sawtooth"], [.38, 392, .35, "sawtooth"], [.76, 494, .9, "sawtooth"]] },
  alarme: { nom: "Alarme", notes: [0, .25, .5, 1, 1.25, 1.5].map(t => [t, 988, .16, "square"]) }
};
let sonContexte = null, sonGain = null;
/* volume : 0 à 100. Une sonnerie en cours est remplacée. */
function jouerSonnerie(id, volume) {
  const s = SONNERIES[id] || SONNERIES.clochette;
  try {
    sonContexte = sonContexte || new AudioContext();
    if (sonContexte.state === "suspended") sonContexte.resume().catch(() => {});
    couperSonnerie();
    const c = sonContexte, sortie = c.createGain(), depart = c.currentTime + .05;
    sortie.gain.value = Math.max(0, Math.min(1, volume / 100)) ** 2;          // l'oreille suit mieux un volume au carré
    sortie.connect(c.destination); sonGain = sortie;
    s.notes.forEach(([t, f, d, forme]) => {
      const o = c.createOscillator(), g = c.createGain(), a = depart + t;
      o.type = forme; o.frequency.value = f;
      g.gain.setValueAtTime(0, a); g.gain.linearRampToValueAtTime(forme === "square" || forme === "sawtooth" ? .3 : .8, a + .01); g.gain.exponentialRampToValueAtTime(.001, a + d);
      o.connect(g); g.connect(sortie); o.start(a); o.stop(a + d + .05);
    });
  } catch (e) { journaliser("Sonnerie impossible : " + e.message); }
}
function couperSonnerie() { if (sonGain) { sonGain.disconnect(); sonGain = null; } }
