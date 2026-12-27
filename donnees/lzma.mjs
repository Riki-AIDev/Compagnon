/* Décompression LZMA (celle des paquets Unity : 5 octets de réglages, puis le flux) */
export function lzma(src, taille) {
  const p0 = src[0], lc = p0 % 9, r0 = (p0 / 9) | 0, lp = r0 % 5, pb = (r0 / 5) | 0, out = Buffer.allocUnsafe(taille);
  let p = 6, range = 0xffffffff, code = 0, o = 0;
  for (let i = 0; i < 4; i++) code = ((code << 8) | src[p++]) >>> 0;
  const table = n => new Uint16Array(n).fill(1024);
  const norm = () => { if (range < 0x1000000) { range = (range << 8) >>> 0; code = ((code << 8) | src[p++]) >>> 0; } };
  const bit = (t, i) => {
    norm();
    const v = t[i], b = (range >>> 11) * v;
    if (code < b) { range = b; t[i] = v + ((2048 - v) >> 5); return 0; }
    range = (range - b) >>> 0; code = (code - b) >>> 0; t[i] = v - (v >> 5); return 1;
  };
  const directs = n => { let r = 0; while (n--) { norm(); range >>>= 1; const b = code >= range ? 1 : 0; if (b) code = (code - range) >>> 0; r = r * 2 + b; } return r; };
  const arbre = (t, n, d = 0) => { let m = 1; for (let i = 0; i < n; i++) m = m * 2 + bit(t, d + m); return m - (1 << n); };
  const inverse = (t, d, n) => { let m = 1, r = 0; for (let i = 0; i < n; i++) { const b = bit(t, d + m); m = m * 2 + b; r |= b << i; } return r; };
  const longueurs = () => ({ c: table(2), bas: table(16 << 3), moyen: table(16 << 3), haut: table(256) });
  const longueur = (l, ps) => (!bit(l.c, 0) ? arbre(l.bas, 3, ps << 3) : !bit(l.c, 1) ? 8 + arbre(l.moyen, 3, ps << 3) : 16 + arbre(l.haut, 8));
  const lit = table(0x300 << (lc + lp)), match = table(192), rep = table(12), rep0 = table(12), rep1 = table(12), rep2 = table(12), court = table(192), slot = table(256), loin = table(128), aligne = table(16), L = longueurs(), LR = longueurs();
  let s = 0, a = 0, b = 0, c = 0, d = 0;
  while (o < taille) {
    const ps = o & ((1 << pb) - 1);
    if (!bit(match, (s << 4) + ps)) {
      const base = 0x300 * (((o & ((1 << lp) - 1)) << lc) + ((o ? out[o - 1] : 0) >> (8 - lc)));
      let m = 1;
      if (s >= 7) { let x = out[o - a - 1]; do { const k = (x >> 7) & 1; x <<= 1; const y = bit(lit, base + ((1 + k) << 8) + m); m = m * 2 + y; if (k !== y) break; } while (m < 256); }
      while (m < 256) m = m * 2 + bit(lit, base + m);
      out[o++] = m & 255; s = s < 4 ? 0 : s < 10 ? s - 3 : s - 6;
      continue;
    }
    let n;
    if (bit(rep, s)) {
      if (!bit(rep0, s)) { if (!bit(court, (s << 4) + ps)) { out[o] = out[o - a - 1]; o++; s = s < 7 ? 9 : 11; continue; } }
      else { let x; if (!bit(rep1, s)) x = b; else { if (!bit(rep2, s)) x = c; else { x = d; d = c; } c = b; } b = a; a = x; }
      n = longueur(LR, ps); s = s < 7 ? 8 : 11;
    } else {
      d = c; c = b; b = a; n = longueur(L, ps); s = s < 7 ? 7 : 10;
      const k = arbre(slot, 6, Math.min(n, 3) << 6);
      if (k < 4) a = k;
      else { const f = (k >> 1) - 1; a = (2 | (k & 1)) * 2 ** f; a += k < 14 ? inverse(loin, a - k, f) : directs(f - 4) * 16 + inverse(aligne, 0, 4); }
      if (a === 0xffffffff) break;
    }
    for (n += 2; n > 0 && o < taille; n--, o++) out[o] = out[o - a - 1];
  }
  if (o !== taille) throw new Error("LZMA incomplet");
  return out;
}
