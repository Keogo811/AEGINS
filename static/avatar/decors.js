/* Les décors en pixel art du style « Figurine », peints point par point. creerDecor(nom, w, h) rend une fonction (t, humeur, force)
   qui donne une image de w × 2h : en haut le fond, en bas ce qui passe devant (neige, pétales, bulle d'émotion). */
import { hasard, T, mix, borne } from './moteur.js';

const B = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5], rgb = h => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
function toileP(w, h) {
  const d = new Uint8ClampedArray(w * h * 4), P = {
    d, w, h, p(x, y, c) { x |= 0; y |= 0; if (x < 0 || y < 0 || x >= w || y >= h) return; const i = (y * w + x) * 4; d[i] = c[0]; d[i + 1] = c[1]; d[i + 2] = c[2]; d[i + 3] = 255; },
    r(x, y, a, b, c) { for (let j = 0; j < b; j++) for (let i = 0; i < a; i++) P.p(x + i, y + j, c); },
    /* dégradé tramé entre les couleurs d'une palette */
    fondu(x, y, a, b, L, f) { for (let j = 0; j < b; j++) for (let i = 0; i < a; i++) { const v = borne(f ? f(i / a, j / b) : j / b, 0, .9999) * (L.length - 1), k = Math.floor(v), t = (B[(x + i & 3) + (y + j & 3) * 4] + .5) / 16; P.p(x + i, y + j, L[Math.min(L.length - 1, v - k > t ? k + 1 : k)]); } },
    disque(x, y, r, c) { for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) if (i * i + j * j <= r * r + r * .6) P.p(x + i, y + j, typeof c === 'function' ? c(i / r, j / r, x + i, y + j) : c); },
    ligne(x, y, X, Y, c, e = 1) { const n = Math.max(Math.abs(X - x), Math.abs(Y - y), 1); for (let i = 0; i <= n; i++) for (let k = 0; k < e; k++) P.p(Math.round(mix(x, X, i / n)) + (Math.abs(X - x) < Math.abs(Y - y) ? k : 0), Math.round(mix(y, Y, i / n)) + (Math.abs(X - x) < Math.abs(Y - y) ? 0 : k), c); },
    colle(s, x, y, pal, e = 1) { s.forEach((l, j) => [...l].forEach((q, i) => { if (pal[q]) P.r(x + i * e, y + j * e, e, e, pal[q]); })); },
  }; return P;
}
const trame = (x, y, v) => v > (B[(x & 3) + (y & 3) * 4] + .5) / 16;

/* une lycoris de profil, vue comme dans un jeu : tige, pétales en crosse, longues étamines */
function lycorisP(P, x, y, h, L, pench = 0) {
  const tx = k => Math.round(x + pench * k * k); for (let j = 0; j < h; j++) P.p(tx(j / h), y - j, j % 5 ? L[0] : L[1]); const X = tx(1), Y = y - h;
  for (let i = -3; i <= 3; i++) for (let k = 0; k < 7; k++) { const a = i * .42 - Math.PI / 2, q = k * 1.25, cx = X + Math.cos(a) * q * 1.25, cy = Y + Math.sin(a) * q + Math.max(0, k - 3) ** 2 * .42; P.p(cx, cy, L[k < 2 ? 2 : k < 5 ? 3 : 4]); if (k > 1 && k < 6) P.p(cx, cy + 1, L[2]); }
  for (let i = -4; i <= 4; i++) { const a = i * .36 - Math.PI / 2; for (let k = 3; k < 13; k++) { const q = k * 1.05; if (k % 2 || k > 9) P.p(X + Math.cos(a) * q * 1.15, Y + Math.sin(a) * q - 1 + Math.max(0, 6 - k) * .1, k > 11 ? L[5] : L[3]); } }
}

const SCENES = {
  /* Alice : une bibliothèque la nuit, une grande fenêtre, la lune, des montres et des cartes */
  alice(P, w, h) {
    const r = hasard(4), nuit = ['#0b0d2b', '#141a4a', '#1f2c70', '#2f4796', '#4a6cb8', '#6f98d4'].map(rgb), bois = ['#120c22', '#1f1433', '#2e1d45', '#432a58', '#5d3c6c'].map(rgb), or = ['#6e4a2c', '#b98540', '#f2d07a'].map(rgb), lune = ['#8fb4e4', '#c4dcf4', '#eef6ff'].map(rgb), cx = Math.round(w * .5), lf = Math.round(Math.min(w * .36, 132)), ht = Math.round(h * .05);
    P.fondu(0, 0, w, h, [bois[1], bois[2], bois[1]]);
    /* les rayonnages */
    const LIV = [['#6b2a3f', '#a8425a'], ['#2a4a78', '#4a78ae'], ['#3b5f4c', '#5f9270'], ['#7a5a2c', '#b98e4a'], ['#4b3470', '#7a5aa6'], ['#8a8296', '#c9c0d0']].map(a => a.map(rgb));
    for (let y = 6; y < h; y += 42) { P.r(0, y + 36, w, 5, bois[3]); P.r(0, y + 36, w, 1, bois[4]); P.r(0, y + 41, w, 1, bois[0]); for (let x = 0; x < w;) { if (r() < .06) { x += 5; continue; } const e = 4 + Math.floor(r() * 6), H = 22 + Math.floor(r() * 13), [a, b] = LIV[Math.floor(r() * LIV.length)]; P.r(x, y + 36 - H, e, H, a); P.r(x + 1, y + 36 - H, 1, H, b); P.r(x + e - 1, y + 36 - H, 1, H, bois[0]); if (e > 5) { P.r(x + 1, y + 40 - H, e - 2, 2, or[1]); P.r(x + 1, y + 28, e - 2, 1, or[0]); } x += e; } }
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const d = Math.abs(x - cx) / (w * .5); if (trame(x, y, (d - .45) * 1.1 + y / h * .35)) P.p(x, y, bois[0]); }
    /* la fenêtre en arc */
    const R = lf, yb = Math.round(h * .92), dans = (x, y, m = 0) => { const dx = Math.abs(x - cx); return dx < R - m && y < yb - m && (y > ht + R ? true : dx * dx + (y - ht - R) ** 2 < (R - m) ** 2); }, mx = cx, my = Math.round(h * .38), Rm = Math.round(R * .70);
    for (let y = 0; y < yb; y++) for (let x = cx - R; x <= cx + R; x++) { if (!dans(x, y)) continue; if (!dans(x, y, 6)) { P.p(x, y, dans(x, y, 2) ? (dans(x, y, 4) ? bois[2] : or[1]) : bois[0]); continue; } const v = borne(y / h * 1.05 + .28 * Math.exp(-(((x - mx) ** 2 + (y - my) ** 2) / (R * R * .5))), 0, .999) * 5, k = Math.floor(v); P.p(x, y, nuit[trame(x, y, v - k) ? k + 1 : k]); }
    for (let i = 0; i < 70; i++) { const x = cx - R + Math.floor(r() * 2 * R), y = Math.floor(r() * h * .6); if (dans(x, y, 9)) P.p(x, y, lune[i % 3]); }
    P.disque(mx, my, Rm, (a, b, x, y) => { const cr = Math.hypot(a - .3, b + .25) < .24 || Math.hypot(a + .35, b - .2) < .30 || Math.hypot(a - .1, b - .55) < .17; return cr ? (trame(x, y, .55) ? lune[0] : lune[1]) : a + b > .75 && trame(x, y, .6) ? lune[1] : lune[2]; });
    /* collines, arbres-champignons et croisillons */
    for (let x = cx - R; x <= cx + R; x++) { const y0 = Math.round(h * .70 + Math.sin(x * .045) * 9 + Math.sin(x * .13) * 3); for (let y = y0; y < yb; y++) if (dans(x, y, 6)) P.p(x, y, trame(x, y, (y - y0) / 60) ? nuit[0] : nuit[1]); }
    for (const [dx, e] of [[-.62, 13], [.52, 17], [.78, 9]]) { const x = Math.round(cx + dx * R), y = Math.round(h * .70); for (let j = 0; j < e * 1.5; j++) for (let i = -2; i < 2; i++) if (dans(x + i, y - j, 7)) P.p(x + i, y - j, nuit[2]); for (let j = 0; j < e * .8; j++) { const l = Math.round(e * Math.sqrt(1 - (1 - j / (e * .8)) ** 2)); for (let i = -l; i <= l; i++) if (dans(x + i, y - e * 2 + j, 7)) P.p(x + i, y - Math.round(e * 2) + j, (i * 7 + j * 5) % 23 < 4 ? nuit[4] : nuit[2]); } }
    for (let y = ht; y < yb; y++) for (const dx of [-Math.round(R * .5), 0, Math.round(R * .5)]) if (dans(cx + dx, y, 6)) { P.p(cx + dx, y, bois[2]); P.p(cx + dx + 1, y, or[0]); } for (let y = ht + 40; y < yb; y += 58) for (let x = cx - R; x < cx + R; x++) if (dans(x, y, 6)) { P.p(x, y, bois[2]); P.p(x, y + 1, or[0]); }
    /* les rideaux */
    const VE = ['#16224e', '#22387a', '#3557a4', '#5b86cc'].map(rgb); for (const s of [-1, 1]) for (let y = 0; y < h; y++) { const l = Math.round(26 + 13 * Math.cos(y / h * 2.6)); for (let i = 0; i < l; i++) { const x = s < 0 ? cx - R - 9 + i : cx + R + 9 - i, v = (.5 + .5 * Math.sin(i * .62 + Math.sin(y * .03) * 1.2)) * 2.6; P.p(x, y, VE[Math.floor(v) + (trame(x, y, v % 1) ? 1 : 0)]); } }
    /* deux montres de gousset pendues */
    const mt = (x, l, R) => { for (let y = 0; y < l; y++) P.p(x + (y % 4 > 1 ? 1 : 0), y, or[y % 2]); P.disque(x, l + R, R + 2, or[1]); P.disque(x, l + R, R, rgb('#fbf3dc')); for (let i = 0; i < 12; i++) P.p(Math.round(x + Math.cos(i / 12 * T) * (R - 2)), Math.round(l + R + Math.sin(i / 12 * T) * (R - 2)), bois[1]); P.ligne(x, l + R, x + Math.round(R * .5), l + Math.round(R * .5), bois[0]); P.ligne(x, l + R, x - 1, l + 3, bois[0]); };
    mt(Math.round(w * .10), Math.round(h * .16), 13); mt(Math.round(w * .915), Math.round(h * .30), 10);
    return { pluie: nuit[5], poudre: [lune[2], or[2], nuit[5]], genre: 'eclat' };
  },
  /* Elise : le champ de lycoris au couchant */
  elise(P, w, h) {
    const r = hasard(8), ciel = ['#2b1450', '#57206a', '#96305f', '#d64f52', '#f58a4e', '#ffc56b', '#ffe9a6'].map(rgb), cx = Math.round(w * .5), hz = Math.round(h * .66); P.fondu(0, 0, w, hz + 2, ciel, (u, v) => Math.pow(v, 1.15));
    const R = Math.round(Math.min(w, h * 1.1) * .33), sy = Math.round(h * .40), so = ['#ffd98a', '#ffedb8', '#fff8dc'].map(rgb); P.disque(cx, sy, R, (a, b, x, y) => { const v = borne(.95 - b * .9) * 1.99, k = Math.floor(v); return (b > .15 && Math.floor((b - .15) * R) % 9 < (b - .15) * 6) ? null || ciel[4] : so[trame(x, y, v - k) ? Math.min(2, k + 1) : k]; });
    /* nuages en strates */
    for (let i = 0; i < 16; i++) { const y = Math.round(h * (.06 + r() * .46)), x = Math.round(r() * w * 1.2 - w * .1), l = 26 + r() * 70, c = y < h * .24 ? ciel[2] : y < h * .4 ? ciel[3] : ciel[5]; for (let j = 0; j < 5; j++) { const q = l * (1 - Math.abs(j - 2) * .28) * (.8 + r() * .3); for (let k = -q / 2; k < q / 2; k++) if (trame(Math.round(x + k), y + j, 1.25 - Math.abs(k) / q * 1.7)) P.p(x + k + j * 3, y + j, c); } }
    /* montagnes, puis un torii */
    for (const [a, b, c, f] of [[.52, 26, '#7c2c66', .021], [.58, 16, '#5a1f58', .037]]) for (let x = 0; x < w; x++) { const y0 = Math.round(h * a - Math.abs(Math.sin(x * f + a * 9)) * b - Math.sin(x * f * 2.7) * b * .25); for (let y = y0; y < hz + 4; y++) P.p(x, y, trame(x, y, (y - y0) / 70) ? ciel[3] : rgb(c)); }
    const to = (x, y, s) => { const n = rgb('#3a0f33'), k = rgb('#6b1a3a'); P.r(x - 15 * s, y - 34 * s, 4 * s, 34 * s, n); P.r(x + 11 * s, y - 34 * s, 4 * s, 34 * s, n); P.r(x - 18 * s, y - 27 * s, 36 * s, 3 * s, n); P.r(x - 23 * s, y - 38 * s, 46 * s, 3 * s, k); P.r(x - 25 * s, y - 41 * s, 50 * s, 3 * s, n); P.r(x - 26 * s, y - 42 * s, 3 * s, 2 * s, n); P.r(x + 23 * s, y - 42 * s, 3 * s, 2 * s, n); P.r(x - 1 * s, y - 35 * s, 3 * s, 8 * s, k); }; to(Math.round(w * .13), hz + 3, 1.5);
    P.fondu(0, hz, w, h - hz, ['#8e2446', '#5c1840', '#341034', '#1d0a28'].map(rgb), (u, v) => v * 1.1); 
    const L0 = ['#4a5a3a', '#6d7d48', '#7c1030', '#c81e36', '#ff5a4a', '#ffd98a'].map(rgb), L1 = ['#2f4a34', '#4d6b40', '#8e1230', '#e3263a', '#ff7058', '#ffe9a6'].map(rgb), F = []; for (let i = 0; i < 90; i++) { const v = i / 90; if (v < .62) { const x = r() * w, y = hz + 4 + v * (h - hz) * .75; for (let k = -2; k <= 2; k++) { P.p(x + k, y - 3 - Math.abs(k) % 2, L0[3]); P.p(x + k, y - 2, L0[2]); } P.p(x, y - 5, L0[4]); } else F.push([r() * w, h + 6 - r() * 14, 38 + r() * 40, r()]); }
    return { pluie: ciel[4], poudre: [L1[4], L1[5], ciel[5]], genre: 'petale', anime: (Q, t, vent) => { for (const [x, y, l, g] of F) lycorisP(Q, x, y, l, L1, Math.sin(t * 1.3 + g * 7) * (3 + 7 * vent) + 2); } };
  },
  /* Gloria : une galerie de palais ouverte sur une ville d'hiver, des bannières noires et or */
  gloria(P, w, h) {
    const r = hasard(15), ciel = ['#171433', '#2b2150', '#4d3268', '#8a4c70', '#cf7f64', '#f2bf74'].map(rgb), pi = ['#1c1428', '#33243c', '#54405a', '#86708a', '#bfa9b0', '#eadccf'].map(rgb), or = ['#5c3514', '#a56a1e', '#e2a838', '#ffe08a'].map(rgb), no = ['#0e0a18', '#1d1628', '#34283f'].map(rgb), cx = Math.round(w * .5), hz = Math.round(h * .62);
    P.fondu(0, 0, w, h, ciel, (u, v) => v * 1.45);
    for (let i = 0; i < 40; i++) P.p(r() * w, r() * h * .3, pi[4]);
    /* la ville : bulbes, flèches, fenêtres allumées */
    const bulbe = (x, y, e, c, d) => { for (let j = 0; j < e * 2; j++) { const k = j / (e * 2), l = Math.round(e * (k < .25 ? .10 + k * 1.2 : Math.sin((k - .1) * 3.1) * 1.0)); for (let i = -l; i <= l; i++) P.p(x + i, y - e * 2 + j, i < -l * .2 ? d : c); } P.r(x, y - e * 2 - 7, 1, 8, or[2]); P.r(x - 2, y - e * 2 - 5, 5, 1, or[2]); };
    for (const [q, cl, m] of [[.0, '#5a3a68', .8], [.07, '#3a2650', 1]]) for (let x = -10; x < w + 10;) { const l = 14 + Math.floor(r() * 22), H = Math.round((24 + r() * 58) * m), y = Math.round(hz + q * h); P.r(x, y - H, l, h, rgb(cl)); P.r(x, y - H, l, 2, pi[4]); if (r() < .42) { const e = Math.round(l * .30); P.r(x + l / 2 - e * .7, y - H - 9, e * 1.4, 9, rgb(cl)); bulbe(Math.round(x + l / 2), y - H - 8, Math.max(4, e), or[1], or[2]); } for (let j = 6; j < H - 4; j += 8) for (let i = 3; i < l - 3; i += 6) if (r() < .5) P.r(x + i, y - H + j, 2, 3, or[r() < .5 ? 2 : 3]); x += l + 1; }
    P.r(0, Math.round(h * .86), w, h, pi[1]); P.r(0, Math.round(h * .86), w, 3, pi[4]);
    /* colonnes et arcs */
    const col = (x, l) => { for (let y = 0; y < h; y++) for (let i = 0; i < l; i++) { const v = borne(.18 + .9 * Math.sin((i / l) * Math.PI * .92 + .15) - .25 * (i / l) + .10 * Math.sin(i * 1.4), 0, .99) * 5, k = Math.floor(v); P.p(x + i, y, pi[trame(x + i, y, v - k) ? k + 1 : k]); } for (const y of [Math.round(h * .15), Math.round(h * .80)]) { P.r(x - 4, y, l + 8, 4, or[2]); P.r(x - 4, y + 4, l + 8, 2, or[0]); P.r(x - 6, y - 5, l + 12, 5, pi[4]); P.r(x - 6, y - 5, l + 12, 1, pi[5]); } }, cl = Math.round(w * .10);
    const yA = Math.round(h * .13), demi = Math.round(w * .5 - cl); for (let y = 0; y < yA + 26; y++) for (let x = 0; x < w; x++) { const e = Math.hypot((x - cx) / demi, (y - yA - 26) / (yA + 12)); if (e > 1) P.p(x, y, e < 1.05 ? or[2] : e < 1.08 ? or[0] : trame(x, y, .35 + (e - 1) * .5) ? pi[1] : pi[2]); }
    col(-2, cl); col(w - cl + 2, cl);
    /* bannières à la lycoris d'or */
    const ban = (x, l, H) => { for (let y = 10; y < H; y++) for (let i = 0; i < l; i++) { const pointe = y > H - 14 && Math.abs(i - l / 2) < (y - H + 14) * l / 34; if (pointe) continue; const v = .5 + .5 * Math.sin(i * .30 + y * .035); P.p(x + i, y, i < 2 || i > l - 3 || (y > H - 17 && y < H - 14) ? or[2] : no[v > .75 ? 2 : v > .3 ? 1 : 0]); } P.r(x - 3, 8, l + 6, 3, or[3]); const X = x + (l >> 1), Y = Math.round(H * .52); for (let i = 0; i < 6; i++) { const a = i / 6 * T - Math.PI / 2; for (let k = 2; k < 10; k++) { const q = a + k * .055; P.p(Math.round(X + Math.cos(q) * k), Math.round(Y + Math.sin(q) * k), or[k < 7 ? 2 : 3]); if (k < 8) P.p(Math.round(X + Math.cos(q + .16) * k), Math.round(Y + Math.sin(q + .16) * k), or[1]); } } };
    ban(Math.round(w * .135), 34, Math.round(h * .56)); ban(Math.round(w * .865) - 34, 34, Math.round(h * .56));
    return { pluie: pi[4], poudre: [pi[5], pi[4], or[3]], genre: 'neige' };
  },
};

/* les bulles d'émotion, 13 × 11 */
const SIGNES = {
  joie: ['.....o.......', '.....o....o..', '.ooo.o...o...', '...oo.o.o....', '......o......', '.oooooooooo..', '......o......', '...oo.o.o....', '.ooo.o...o...', '.....o....o..', '.....o.......'],
  tendresse: ['.............', '..rrr...rrr..', '.rrrrr.rrrrr.', '.rrprrrrrrrr.', '.rprrrrrrrrr.', '.rrrrrrrrrrr.', '..rrrrrrrrr..', '...rrrrrrr...', '....rrrrr....', '.....rrr.....', '......r......'],
  tristesse: ['......b......', '......b......', '.....bbb.....', '.....bbb.....', '....bbbbb....', '...bbbbbbb...', '...bcbbbbb...', '...bcbbbbb...', '...bbcbbbb...', '....bbbbb....', '.....bbb.....'],
  colere: ['...rr...rr...', '...rr...rr...', '.rrrr...rrrr.', '.rr.......rr.', '.............', '.............', '.rr.......rr.', '.rrrr...rrrr.', '...rr...rr...', '...rr...rr...', '.............'],
  peur: ['.k...k...k...', '.k...k...k...', '.k...k...k...', '.k...k...k...', '.k...k...k...', '..k...k...k..', '..k...k...k..', '..k...k...k..', '.k...k...k...', '.k...k...k...', '.............'],
  surprise: ['.....rrr.....', '.....rrr.....', '.....rrr.....', '.....rrr.....', '.....rrr.....', '......r......', '......r......', '.............', '.....rrr.....', '.....rrr.....', '.............'],
  curiosite: ['....kkkkk....', '...kk...kk...', '...kk...kk...', '........kk...', '......kkk....', '.....kk......', '.....kk......', '.............', '.....kk......', '.....kk......', '.............'],
  malice: ['.....kkkkkk..', '.....kkkkkk..', '.....k....k..', '.....k....k..', '.....k....k..', '.....k....k..', '...kkk..kkk..', '..kkkk.kkkk..', '..kkkk.kkkk..', '...kk...kk...', '.............'],
  fierte: ['.............', '......o......', '......o......', '.o...ooo...o.', '.oo..ooo..oo.', '.ooo.ooo.ooo.', '.ooooooooooo.', '.orooorooroo.', '.ooooooooooo.', '..ooooooooo..', '.............'],
  retrait: ['.............', '.............', '.............', '.............', '..kk..kk..kk.', '..kk..kk..kk.', '.............', '.............', '.............', '.............', '.............'],
  somnole: ['kkkkkk.......', '....kk.......', '...kk........', '..kk.........', '.kk..........', 'kkkkkk.......', '.......kkkkk.', '..........k..', '.........k...', '........k....', '.......kkkkk.'],
  salut: ['......o......', '......o......', '.....ooo.....', 'ooooooooooooo', '..ooooooooo..', '...ooooooo...', '...ooooooo...', '..oooo.oooo..', '..oo.....oo..', '.o.........o.', '.............'],
  pensive: ['.............', '....yyy......', '...yyyyy.....', '...yyyyy.....', '...yyyyy.....', '....yyy......', '....kkk......', '....kkk......', '.....k.......', '.............', '.............'],
};
const SP = { r: rgb('#d92038'), p: rgb('#ffb0b8'), b: rgb('#4a86d8'), c: rgb('#c4e0ff'), o: rgb('#e8a020'), k: rgb('#2a2038'), y: rgb('#f8d040') };

/* les gestes du repos qui ont leur bulle */
const BULLES = { somnole: 'somnole', fredonne: 'malice', danse: 'malice', salut: 'salut', montre: 'surprise', sursaut: 'surprise', petale: 'tendresse' };
/* les petits signes qui s'envolent de la tête, en plus de la bulle */
const ENVOL = { joie: ['..o..', '..o..', 'ooooo', '..o..', '..o..'], tendresse: ['.r.r.', 'rrrrr', 'rrrrr', '.rrr.', '..r..'], colere: ['r...r', '.r.r.', '.....', '.r.r.', 'r...r'], tristesse: ['..b..', '..b..', '.bbb.', 'bcbbb', '.bbb.'], malice: ['..kkk', '..k.k', '..k.k', 'kkk..', 'kkk..'], surprise: ['.r.', '.r.', '.r.', '...', '.r.'], fierte: ['..o..', '.ooo.', 'ooooo', '.ooo.', '..o..'], curiosite: ['kkk.', '...k', '..k.', '....', '..k.'], somnole: ['kkkk', '..k.', '.k..', 'kkkk'], fredonne: ['..yyy', '..y.y', '..y.y', 'yyy..', 'yyy..'], danse: ['..yyy', '..y.y', '..y.y', 'yyy..', 'yyy..'] };

export function creerDecor(nom, w, h) {
  const F = toileP(w, h), S = SCENES[nom](F, w, h), Q = toileP(w, h), V = toileP(w, h), out = new ImageData(w, h * 2), r = hasard(21), G = Array.from({ length: 70 }, () => [r(), r(), r(), r()]);
  let signeAv = '', depuis = 0;
  return (t, humeur, force, vie = null) => {
    const vent = { colere: 1, surprise: .7, joie: .5, tristesse: .05 }[humeur] ?? .25; Q.d.set(F.d); S.anime?.(Q, t, vent); V.d.fill(0);
    /* la lumière du décor suit l'humeur */
    const [a, b, c] = { tristesse: [.62, .72, .95], colere: [1.12, .66, .62], peur: [.58, .60, .82], retrait: [.74, .72, .84], joie: [1.10, 1.06, .98], tendresse: [1.10, .98, 1.0] }[humeur] || [1, 1, 1], f = force; if (f > .01 && (a !== 1 || b !== 1)) for (let i = 0; i < Q.d.length; i += 4) { Q.d[i] *= 1 + (a - 1) * f; Q.d[i + 1] *= 1 + (b - 1) * f; Q.d[i + 2] *= 1 + (c - 1) * f; }
    /* ce qui flotte dans l'air */
    const n = { joie: 60, tendresse: 48, retrait: 12, tristesse: 16 }[humeur] ?? 30;
    for (let i = 0; i < n; i++) { const [x0, y0, v, g] = G[i], P = g > .62 ? V : Q, co = S.poudre[i % 3];
      if (S.genre === 'neige') { const x = ((x0 * w * 1.2 + t * (6 + v * 10) * (1 + vent * 5) + Math.sin(t + g * 9) * 5) % (w * 1.1)) - 6, y = (y0 * h + t * (12 + v * 22)) % h; P.p(x, y, co); if (v > .6) { P.p(x + 1, y, co); P.p(x, y + 1, co); P.p(x + 1, y + 1, co); } }
      else if (S.genre === 'petale') { const x = ((x0 * w * 1.2 + t * (9 + v * 14) * (1 + vent * 3)) % (w * 1.15)) - 8, y = (y0 * h + t * (7 + v * 13) + Math.sin(t * 1.7 + g * 9) * 5) % h, s = Math.floor(t * 4 + g * 9) % 3; P.p(x, y, co); P.p(x + 1, y, co); if (s) P.p(x + 2, y - 1, co); if (s > 1) P.p(x - 1, y + 1, co); }
      else { const y = h - (y0 * h + t * (4 + v * 9)) % h, x = x0 * w + Math.sin(t * .8 + g * 9) * 6, s = Math.floor(t * 3 + g * 8) % 4; P.p(x, y, co); if (s === 1 || s === 2) { P.p(x + 1, y, co); P.p(x - 1, y, co); P.p(x, y + 1, co); P.p(x, y - 1, co); } if (s === 2 && v > .5) { P.p(x + 2, y, co); P.p(x - 2, y, co); P.p(x, y + 2, co); P.p(x, y - 2, co); } } }
    if (humeur === 'tristesse' || humeur === 'peur') for (let i = 0; i < 70 * f; i++) { const [x0, y0, v] = G[i % 70], P = i % 3 ? Q : V, x = x0 * w * 1.2 - ((t * 60 * (1 + v)) % 30), y = ((y0 * h + t * (190 + v * 90)) % (h + 12)) - 12; for (let k = 0; k < 6 + v * 5; k++) P.p(x - k * .25, y + k, S.pluie); }
    if (humeur === 'colere' && f > .2) for (let i = 0; i < 26; i++) { const g = (i + Math.floor(t * 12) * .37) / 26 * T, R = Math.hypot(w, h) * .5; for (let k = .74 + G[i][0] * .12; k < 1; k += .004) Q.p(w / 2 + Math.cos(g) * R * k, h * .45 + Math.sin(g) * R * k, i % 2 ? [255, 236, 210] : [216, 40, 50]); }
    const GR = Math.max(2, Math.round(h / 125));                                    /* taille des signes, en gros pixels */
    /* un papillon, un pétale : ce que l'on suit des yeux */
    if (vie?.nom === 'papillon') { const x = Math.round(w * (.5 + vie.pap[0] * .42)), y = Math.round(h * (.5 - vie.pap[1] * .62)), o = [1, .75, .35, .75][Math.floor(vie.t * 11) % 4], A = S.poudre[0], B = S.poudre[2]; for (const s of [-1, 1]) for (let j = -4 * GR; j < 4 * GR; j++) for (let i = 1; i < 6 * GR; i++) { const u = i / (5.5 * GR * o), v = j / (GR * (j < 0 ? 4 : 3.4)); if (u * u * .9 + (v + (j < 0 ? .25 : -.1)) ** 2 * 1.4 < 1) V.p(x + s * i, y + j - Math.round(i * .3 * o), u > .72 || Math.abs(v) > .85 ? [38, 26, 48] : j < 0 ? A : B); } V.r(x, y - 3 * GR, GR, 6 * GR, [38, 26, 48]); }
    if (vie?.nom === 'petale') { const k = Math.min(1, vie.k * 1.5), x = Math.round(w * .5 + Math.sin(vie.t * 2.6) * 26 * (1 - k)), y = Math.round(h * (.02 + .53 * k)); for (const [i, j] of [[0, 0], [1, 0], [2, 0], [3, 0], [1, -1], [2, -1], [3, -1], [4, -1], [2, -2], [3, -2], [1, 1], [2, 1]]) V.r(x + (i - 2) * GR, y + j * GR, GR, GR, i > 2 ? [255, 120, 100] : [226, 38, 54]); }
    /* les signes : une grande bulle, et de petits signes qui s'envolent de la tête */
    const cle = vie && humeur === 'neutre' ? BULLES[vie.nom] : humeur, s = SIGNES[cle], nomE = vie && humeur === 'neutre' ? vie.nom : humeur, fs = vie && humeur === 'neutre' ? vie.f : f; if (nomE !== signeAv) { signeAv = nomE; depuis = t; } const e = t - depuis, vol = ENVOL[nomE];
    if (vol && fs > .3) for (let i = 0; i < 5; i++) { const c = (e * .42 + i / 5) % 1; if (e * .42 < i / 5 - .001 && e < 2.4) continue; const cote = i % 2 ? 1 : -1, bas = nomE === 'tristesse', x = w * .5 + cote * (h * (.17 + .06 * c) + (i * 7) % 11) + Math.sin(c * 9 + i) * 4, y = h * (bas ? .30 + c * .34 : .34 - c * .30); if (c > .86 && Math.floor(t * 10) % 2) continue; V.colle(vol, Math.round(x) - 5 - 1, Math.round(y), { r: [255, 246, 236], p: [255, 246, 236], b: [255, 246, 236], c: [255, 246, 236], o: [38, 26, 48], k: [255, 246, 236], y: [38, 26, 48] }, GR); V.colle(vol, Math.round(x) - 5, Math.round(y) - 1, SP, GR); }
    if (s && fs > .15) { const E = GR, pop = e < .32 ? .35 + 2.03 * (e / .32) * (1 - .33 * e / .32) : 1, saut = Math.round(e < .5 ? 0 : Math.abs(Math.sin(e * 3.4)) * 3), L = Math.round(18.5 * E * pop), H = Math.round(16.5 * E * pop), cx = Math.round(Math.min(w - 10 * E - 3, w * .5 + h * .36)), x = cx - (L >> 1), y = Math.max(3, Math.round(h * .045)) + Math.round(16.5 * E) - H - saut + 3, bl = [255, 251, 240], bo = [38, 26, 48], om = [214, 200, 196];
      V.r(x + 2, y, L - 4, H, bo); V.r(x, y + 2, L, H - 4, bo); V.r(x + 1, y + 1, L - 2, H - 2, bo); V.r(x + 2, y + 2, L - 4, H - 4, bl); V.r(x + 2, y + H - 4, L - 4, 2, om); if (pop > .9) { for (let k = 0; k < 9; k++) { V.r(x + 7, y + H - 2 + k, 10 - k, 1, bl); V.r(x + 5, y + H - 2 + k, 2, 1, bo); V.r(x + 17 - k, y + H - 2 + k, 2, 1, bo); } V.r(x + 5, y + H + 7, 4, 2, bo); V.colle(s, x + ((L - 13 * E) >> 1), y + ((H - 11 * E) >> 1), SP, E); } }
    out.data.set(Q.d); out.data.set(V.d, w * h * 4); return out;
  };
}
