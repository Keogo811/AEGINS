/* Style « Manga » : un buste animé, à l'encre et en aplats, sur du papier. Canvas 2D, sans bibliothèque.
   L'option { pixel: true } rejoue le même dessin en pixel art (petite image, palette réduite, moins d'images par seconde). */

const ENCRE = '#1a1220', PAPIER = '#f3ead8', ROUGE = '#c8102e';
const PERSO = {
  alice: { peau: '#ffeee4', ombre: '#f2c9bf', cheveu: '#d9e7f8', cheveuO: '#9cb9e0', reflet: '#ffffff', iris: '#2f8fe0', irisB: '#a6e4ff', irisS: '#123a78', habit: '#27345f', habitO: '#182145', clair: '#ffffff', clairO: '#c9d6ea', sourcil: '#6d86b4', ton: '#8fb2dd' },
  elise: { peau: '#ffeadb', ombre: '#f4bfa6', cheveu: '#f7c768', cheveuO: '#d98f3a', reflet: '#fff2c4', iris: '#d9762a', irisB: '#ffdf8c', irisS: '#6b2814', habit: '#e4685f', habitO: '#b43f47', clair: '#fff3e2', clairO: '#f0cdb2', sourcil: '#a8642a', ton: '#eda27f' },
  gloria: { peau: '#fff0e8', ombre: '#ecc3bd', cheveu: '#3d2f45', cheveuO: '#241a2c', reflet: '#a487a8', iris: '#d3172f', irisB: '#ff8c78', irisS: '#560918', habit: '#2a2230', habitO: '#17111c', clair: '#d9ab4a', clairO: '#9c7024', sourcil: '#94759b', ton: '#b99aa6' },
};
const T = Math.PI * 2, mix = (a, b, k) => a + (b - a) * k, borne = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), hasard = g => () => { g = g + 0x6D2B79F5 | 0; let t = Math.imul(g ^ g >>> 15, 1 | g); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };

/* ---------- les mèches : [racine x, y, contrôle x, y, pointe x, y, largeur, profondeur, souplesse] ---------- */
function coiffure(nom) {
  const r = hasard({ alice: 5, elise: 8, gloria: 13 }[nom]), D = [], F = [], C = [];
  if (nom === 'alice') {
    for (let i = 0; i < 13; i++) { const u = i / 12, s = u * 2 - 1; D.push([s * 78, -60, s * 150, 20, s * (118 + 14 * r()) + s * 8, 112 + 26 * (1 - Math.abs(s)) + r() * 22, 62, -30, 1]); }
    for (const [x, px, py, w] of [[-6, -92, 14, 42], [2, -62, -2, 40], [8, -30, 6, 40], [14, 2, -8, 38], [18, 34, 8, 40], [24, 66, -4, 38], [26, 94, 18, 40]]) F.push([x * .6 + 4, -128, mix(x, px, .75) + 4, -78, px, py, w, 34, .35]);
    for (const s of [-1, 1]) { F.push([s * 40, -112, s * 122, -56, s * 108, 96, 40, 20, .8]); F.push([s * 52, -104, s * 134, -30, s * 124, 66, 34, 12, .9]); }
    C.push([4, -128, 26, -186, 62, -166, 15, 10, 2.4], [0, -128, -16, -176, -40, -168, 10, 10, 2.2]);
  } else if (nom === 'elise') {
    for (let i = 0; i < 15; i++) { const u = i / 14, s = u * 2 - 1; D.push([s * 80, -56, s * 178, 60, s * (142 + 30 * r()), 236 + r() * 40, 70, -30, 1.5, 1]); }
    for (const [x, px, py, w] of [[-12, -100, 26, 46], [-6, -74, 4, 40], [0, -44, -14, 38], [12, 20, -22, 36], [20, 52, -8, 42], [26, 84, 14, 44], [28, 104, 40, 40]]) F.push([-14 + x * .3, -128, mix(x, px, .8), -86, px, py, w, 34, .4]);
    for (const s of [-1, 1]) { F.push([s * 44, -110, s * 142, -30, s * 104, 150, 42, 18, 1.2, 1]); F.push([s * 54, -100, s * 156, 10, s * 132, 206, 40, 10, 1.5, 1]); }
    C.push([-10, -128, 14, -168, 44, -150, 12, 10, 2]);
  } else {
    for (let i = 0; i < 15; i++) { const u = i / 14, s = u * 2 - 1; D.push([s * 80, -56, s * 136, 40, s * 128, 262 + r() * 8, 50, -30, .5]); }
    for (let i = 0; i < 11; i++) { const s = i / 5 - 1; F.push([s * 34, -128, s * 104, -92, s * 98, -6 + 14 * s * s, 30, 34, .10, 2]); }
    for (const s of [-1, 1]) { F.push([s * 46, -112, s * 124, -40, s * 106, 128, 34, 22, .3, 2]); F.push([s * 56, -102, s * 134, -20, s * 126, 236, 32, 10, .5, 2]); }
  }
  return { D, F, C };
}

export async function creerManga(toile, entite, { pixel = false } = {}) {
  const nom = PERSO[entite] ? entite : 'alice', K = PERSO[nom], gris = !PERSO[entite], H = coiffure(nom), pc = toile.getContext('2d', { alpha: true, willReadFrequently: pixel });
  const LP = 168; let petit = null, table = null; if (pixel) { petit = document.createElement('canvas'); toile.style.imageRendering = 'pixelated'; }
  toile.style.filter = gris ? 'grayscale(1)' : '';
  /* une trame de points, comme dans un manga imprimé */
  const trame = (() => { const t = document.createElement('canvas'); t.width = t.height = 12; const c = t.getContext('2d'); c.fillStyle = '#000'; for (const [x, y] of [[3, 3], [9, 9]]) { c.beginPath(); c.arc(x, y, 1.7, 0, T); c.fill(); } return t; })();
  let c, m, X, Y, U, retard = [0, 0, 0], fx = { nom: 'neutre', k: 0, t: 0 }, cumul = 0, larg = 3.4;

  /* un point de la tête : il glisse selon sa profondeur z quand elle tourne */
  const pt = (x, y, z = 0, q = m) => { const R = 118, a = q.tourne * 1.15, b = q.hoche * 1.1; let x1 = x * Math.cos(a) + (z + 26) * Math.sin(a), y1 = y * Math.cos(b * .6) + (z + 20) * Math.sin(b); const p = q.penche, dx = x1, dy = y1 - R; return [dx * Math.cos(p) - dy * Math.sin(p), dx * Math.sin(p) + dy * Math.cos(p) + R]; };
  const chemin = (P, z = 0, ferme = true) => { const A = P.map(p => pt(p[0], p[1], p[2] ?? z)), n = A.length; c.beginPath(); c.moveTo(...A[0]); for (let i = 0; i < (ferme ? n : n - 1); i++) { const a = A[(i - 1 + n) % n], b = A[i], d = A[(i + 1) % n], e = A[(i + 2) % n], p0 = !ferme && i === 0 ? b : a, p3 = !ferme && i === n - 2 ? d : e; c.bezierCurveTo(b[0] + (d[0] - p0[0]) / 6, b[1] + (d[1] - p0[1]) / 6, d[0] - (p3[0] - b[0]) / 6, d[1] - (p3[1] - b[1]) / 6, d[0], d[1]); } if (ferme) c.closePath(); };
  const trait = (w = larg, col = ENCRE) => { c.strokeStyle = col; c.lineWidth = w; c.lineJoin = c.lineCap = 'round'; c.stroke(); };

  function forme(M, i) {   /* le contour d'une mèche, balancée par le vent */
    const [x0, y0, x1, y1, x2, y2, w, z, s, type] = M, q = { ...m, tourne: mix(m.tourne, retard[1], .85), hoche: mix(m.hoche, retard[0], .85), penche: mix(m.penche, retard[2], borne(s * .8)) };
    const v = (Math.sin(m.t * 1.5 + i * .55 + x2 * .01) * 4 + Math.sin(m.t * 2.7 + i) * 2) * s * (.45 + m.vent * 1.5) + Math.max(0, m.vent - .35) * 34 * s, a = pt(x0, y0, z), b = pt(x1 + v * .35, y1, z), d = pt(x2 + v, y2 - Math.abs(v) * .12, z * .8, q), n = 11, G = [], R = [];
    for (let j = 0; j <= n; j++) { const k = j / n, e = 1 - k, x = e * e * a[0] + 2 * e * k * b[0] + k * k * d[0], y = e * e * a[1] + 2 * e * k * b[1] + k * k * d[1]; let tx = 2 * e * (b[0] - a[0]) + 2 * k * (d[0] - b[0]), ty = 2 * e * (b[1] - a[1]) + 2 * k * (d[1] - b[1]); const l = Math.hypot(tx, ty) || 1; tx /= l; ty /= l;
      const o = type === 1 ? Math.sin(k * 10.5 + (x0 > 0 ? .8 : -.8) - m.t * .8) * 13 * Math.min(1, k * 1.5) * (x0 > 0 ? 1 : -1) : 0, L = type === 2 ? w * .5 * Math.min(1, .55 + k * 1.2) : w * .5 * Math.pow(Math.sin(Math.PI * Math.min(1, .30 + k * .70)), .75); G.push([x - ty * (L + o), y + tx * (L + o)]); R.push([x + ty * (L - o), y - tx * (L - o)]); }
    const p = new Path2D(); p.moveTo(...G[0]); for (let j = 1; j < G.length; j++) { const a = G[j - 1], b = G[j]; p.quadraticCurveTo(a[0], a[1], (a[0] + b[0]) / 2, (a[1] + b[1]) / 2); } p.lineTo(...G[n]); p.lineTo(...R[n]); for (let j = n - 1; j >= 0; j--) { const a = R[j + 1], b = R[j]; p.quadraticCurveTo(a[0], a[1], (a[0] + b[0]) / 2, (a[1] + b[1]) / 2); } p.lineTo(...R[0]); p.closePath(); return p;
  }
  function masse(L, col, omb, det) {   /* un groupe de mèches : un seul contour, puis des traits fins à l'intérieur */
    const P = L.map(forme); if (det) { const q = pt(0, -46, 6), cap = new Path2D(); cap.ellipse(q[0], q[1], 101, 95, m.penche, Math.PI * .98, Math.PI * 2.02); cap.closePath(); P.unshift(cap); } c.lineJoin = 'round'; c.strokeStyle = ENCRE; c.lineWidth = larg * 2.1; for (const p of P) c.stroke(p); c.fillStyle = col; for (const p of P) c.fill(p);
    if (det) { const h0 = pt(0, -92, 20), h1 = pt(0, -18, 20), fin = c.createLinearGradient(...h0, ...h1); fin.addColorStop(0, ENCRE + '00'); fin.addColorStop(1, ENCRE); P.forEach((p, i) => { if (!i) return; i--; c.save(); c.clip(p); c.fillStyle = omb; c.globalAlpha = .55; const [, , , , x2, y2, w] = L[i], b = pt(x2, y2, 10); c.beginPath(); c.ellipse(b[0] + w * .1, b[1] + 6, w * 1.1, 46, 0, 0, T); c.fill(); c.globalAlpha = 1; c.restore(); c.strokeStyle = fin; c.lineWidth = larg * .5; c.globalAlpha = .8; c.stroke(p); c.globalAlpha = 1; }); } return P;
  }

  function lycoris(x, y, z, e, g = 0) {
    const o = pt(x, y, z), k = .86 + .14 * m.eclat; c.save(); c.translate(...o); c.rotate(g + m.penche + Math.sin(m.t * 1.1 + x) * .04); c.scale(e * k, e * k); c.lineCap = 'round';
    for (let i = 0; i < 9; i++) { const a = i / 9 * T; c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo(Math.cos(a) * 36, Math.sin(a) * 36, Math.cos(a + .35) * 46, Math.sin(a + .35) * 46 - 4); c.strokeStyle = ENCRE; c.lineWidth = 3.6; c.stroke(); c.strokeStyle = '#ff6a5a'; c.lineWidth = 1.6; c.stroke(); c.fillStyle = '#ffd98a'; c.beginPath(); c.arc(Math.cos(a + .35) * 46, Math.sin(a + .35) * 46 - 4, 2.6, 0, T); c.fill(); }
    for (const p of [0, 1]) for (let i = 0; i < 7; i++) { const a = i / 7 * T + .2, C = Math.cos(a), S = Math.sin(a); c.beginPath(); c.moveTo(0, 0); c.bezierCurveTo(C * 14 - S * 9, S * 14 + C * 9, C * 34 - S * 9, S * 34 + C * 9, C * 30 + S * 12, S * 30 - C * 12); c.bezierCurveTo(C * 25 + S * 4, S * 25 - C * 4, C * 14 + S * 5, S * 14 - C * 5, 0, 0); if (!p) { c.strokeStyle = ENCRE; c.lineWidth = 5; c.stroke(); } else { c.fillStyle = i % 2 ? '#e0182f' : '#f5333f'; c.fill(); } }
    c.fillStyle = '#7c0a1c'; c.beginPath(); c.arc(0, 0, 4, 0, T); c.fill(); c.restore();
  }

  function corps() {
    const b = m.souffle * 2.2; c.save(); c.translate(0, b);
    /* les épaules */
    c.beginPath(); c.moveTo(-34, 118); c.bezierCurveTo(-40, 158, -96, 152, -134, 206); c.bezierCurveTo(-150, 240, -156, 300, -160, 360); c.lineTo(160, 360); c.bezierCurveTo(156, 300, 150, 240, 134, 206); c.bezierCurveTo(96, 152, 40, 158, 34, 118); c.closePath(); c.fillStyle = K.habit; c.fill(); c.save(); c.clip(); c.fillStyle = K.habitO; c.beginPath(); c.moveTo(60, 120); c.bezierCurveTo(60, 200, 90, 280, 70, 380); c.lineTo(260, 380); c.lineTo(260, 120); c.fill(); c.globalAlpha = .16; c.fillStyle = c.createPattern(trame, 'repeat'); c.fillRect(-220, 100, 440, 280); c.globalAlpha = 1; c.restore(); c.beginPath(); c.moveTo(-34, 118); c.bezierCurveTo(-40, 158, -96, 152, -134, 206); c.bezierCurveTo(-150, 240, -156, 300, -160, 360); c.moveTo(160, 360); c.bezierCurveTo(156, 300, 150, 240, 134, 206); c.bezierCurveTo(96, 152, 40, 158, 34, 118); trait();
    /* le cou */
    c.beginPath(); c.moveTo(-26, 74); c.bezierCurveTo(-24, 110, -26, 136, -40, 156); c.quadraticCurveTo(0, 190, 40, 156); c.bezierCurveTo(26, 136, 24, 110, 26, 74); c.fillStyle = K.ombre; c.fill(); trait();
    if (nom === 'alice') {
      /* la collerette et son nœud */
      for (const [y, L, n] of [[162, 104, 9], [149, 82, 8]]) { c.beginPath(); c.moveTo(-L * .42, y - 26); for (let i = 0; i <= n; i++) { const a = Math.PI * (1 - i / n), px = Math.cos(a) * L, py = y + Math.sin(a) * 34, q = Math.PI * (1 - (i - .5) / n); if (i) c.quadraticCurveTo(Math.cos(q) * L * 1.12, y + Math.sin(q) * 34 + 17, px, py); else c.lineTo(px, py); } c.lineTo(L * .42, y - 26); c.quadraticCurveTo(0, y + 2, -L * .42, y - 26); c.fillStyle = K.clair; c.fill(); trait(); for (let i = 1; i < n; i++) { const a = Math.PI * (1 - i / n); c.beginPath(); c.moveTo(Math.cos(a) * L * .45, y - 14 + Math.sin(a) * 8); c.lineTo(Math.cos(a) * L * .93, y + Math.sin(a) * 31); trait(larg * .5, K.clairO); } }
      c.fillStyle = ENCRE; for (const s of [-1, 1]) { c.beginPath(); c.moveTo(0, 190); c.bezierCurveTo(s * 20, 166, s * 48, 168, s * 46, 192); c.bezierCurveTo(s * 44, 212, s * 18, 208, 0, 190); c.fill(); c.beginPath(); c.moveTo(0, 190); c.quadraticCurveTo(s * 16, 226, s * 30, 256); c.lineTo(s * 12, 250); c.quadraticCurveTo(s * 6, 220, 0, 190); c.fill(); } c.beginPath(); c.arc(0, 190, 9, 0, T); c.fillStyle = '#5fb4f0'; c.fill(); trait();
    } else if (nom === 'elise') {
      /* l'étole nouée */
      c.beginPath(); c.moveTo(-52, 130); c.bezierCurveTo(-100, 148, -124, 180, -116, 208); c.bezierCurveTo(-80, 240, 80, 240, 116, 208); c.bezierCurveTo(124, 180, 100, 148, 52, 130); c.quadraticCurveTo(0, 176, -52, 130); c.fillStyle = K.clair; c.fill(); trait(); for (const s of [-1, 1]) for (const k of [.3, .55, .8]) { c.beginPath(); c.moveTo(s * mix(20, 60, k), 158 - k * 12); c.quadraticCurveTo(s * mix(40, 100, k), 190, s * mix(20, 116, k), 226 - k * 10); trait(larg * .55, K.clairO); }
      for (const s of [-1, 1]) { c.beginPath(); c.moveTo(0, 204); c.bezierCurveTo(s * 24, 170, s * 66, 176, s * 60, 206); c.bezierCurveTo(s * 56, 232, s * 22, 226, 0, 204); c.fillStyle = K.habit; c.fill(); trait(); c.beginPath(); c.moveTo(0, 206); c.quadraticCurveTo(s * 14, 246, s * 38, 286); c.lineTo(s * 14, 290); c.quadraticCurveTo(s * 2, 246, 0, 206); c.fill(); trait(); } c.beginPath(); c.arc(0, 205, 11, 0, T); c.fillStyle = K.habitO; c.fill(); trait();
    } else {
      /* le col d'officier */
      c.beginPath(); c.moveTo(-50, 106); c.quadraticCurveTo(0, 142, 50, 106); c.lineTo(60, 168); c.quadraticCurveTo(0, 212, -60, 168); c.closePath(); c.fillStyle = ROUGE; c.fill(); trait(); for (const k of [.10, .90]) { c.beginPath(); c.moveTo(mix(-50, -60, k), mix(106, 168, k)); c.quadraticCurveTo(0, mix(142, 212, k), mix(50, 60, k), mix(106, 168, k)); trait(larg * 2.3, ENCRE); trait(larg * 1.2, K.clair); }
      for (let i = 0; i < 4; i++) { const y = 218 + i * 34; c.beginPath(); c.moveTo(-54 - i * 5, y - 12); c.quadraticCurveTo(-18, y + 2, 0, y + 6); c.quadraticCurveTo(18, y + 2, 54 + i * 5, y - 12); trait(larg * 3.2, ENCRE); trait(larg * 1.8, K.clair); c.beginPath(); c.arc(0, y + 5, 6.5, 0, T); c.fillStyle = K.clair; c.fill(); trait(larg * .8); }
      for (const s of [-1, 1]) { c.beginPath(); c.ellipse(s * 120, 200, 36, 14, s * .46, 0, T); c.fillStyle = K.clair; c.fill(); trait(); for (let i = -3; i <= 3; i++) { c.beginPath(); c.moveTo(s * (120 + i * 9), 210 + i * 4.4); c.lineTo(s * (123 + i * 10), 232 + i * 5); trait(larg * 1.5, ENCRE); trait(larg * .7, K.clair); } }
    }
    c.restore();
  }

  const VISAGE = { alice: [[0, 112], [40, 98], [76, 62], [92, 16], [92, -34], [70, -92], [0, -116]], elise: [[0, 114], [36, 100], [72, 64], [90, 16], [91, -34], [70, -92], [0, -116]], gloria: [[0, 120], [30, 104], [68, 64], [89, 12], [90, -34], [70, -92], [0, -116]] }[nom];
  function visage() {
    const j = m.bouche * 5 + m.ouvre * 5, P = [...VISAGE, ...VISAGE.slice(1, -1).reverse().map(p => [-p[0], p[1]])].map((p, i) => [p[0], p[1] + (p[1] > 90 ? j : p[1] > 50 ? j * .5 : 0), p[1] > 60 ? 22 : 0]);
    chemin(P); c.fillStyle = K.peau; c.fill(); c.save(); c.clip();
    /* l'ombre des cheveux sur le front */
    c.fillStyle = K.ombre; const a = pt(0, -86, 20); c.beginPath(); c.ellipse(a[0] - 6, a[1], 118, nom === 'gloria' ? 92 : 78, m.penche, 0, T); c.fill(); const b = pt(112, 40, 0); c.globalAlpha = .75; c.beginPath(); c.ellipse(b[0], b[1], 34, 96, .25, 0, T); c.fill(); c.globalAlpha = 1;
    /* les joues */
    if (m.joue > .04) for (const s of [-1, 1]) { const q = pt(s * 58, 54, 30), g = c.createRadialGradient(q[0], q[1], 0, q[0], q[1], 30); g.addColorStop(0, `rgba(255,96,104,${.62 * m.joue})`); g.addColorStop(1, 'rgba(255,96,104,0)'); c.fillStyle = g; c.fillRect(q[0] - 32, q[1] - 32, 64, 64); if (m.joue > .35) for (let i = -1; i <= 1; i++) { c.beginPath(); c.moveTo(q[0] + i * 9 + 3, q[1] - 5); c.lineTo(q[0] + i * 9 - 3, q[1] + 6); c.globalAlpha = borne(m.joue * 1.2); trait(larg * .55, '#d8434f'); c.globalAlpha = 1; } }
    c.restore(); chemin(P); trait();
    /* le nez */ const n = pt(3, 46, 46); c.beginPath(); c.moveTo(n[0] - 1, n[1] - 3); c.lineTo(n[0] + 4, n[1] + 3); c.lineTo(n[0] - 2, n[1] + 4); trait(larg * .6, '#a8584f');
  }

  function oeil(s) {
    const large = { alice: 31, elise: 30, gloria: 29 }[nom], haut = { alice: 37, elise: 34, gloria: 28 }[nom], inc = { alice: 0, elise: -.02, gloria: .16 }[nom], x = s * 46, y = 16;
    const o = borne((1 - m.clin) * (1 - m.plisse * .42) * (1 + m.ecarquille * .16), 0, 1.2), O = pt(x, y, 34), px = 1 - Math.abs(m.tourne) * .5 * (Math.sign(m.tourne) === s ? 1 : .2);
    c.save(); c.translate(...O); c.rotate(m.penche); c.scale(s * px, 1); c.rotate(-inc - m.sourcilBas * .24 + (m.sourcilInt + m.triste) * .11);
    const rieur = fx.nom === 'joie' && fx.k > .75 && Math.sin(m.t * .9) > .1 && !m.bouche;
    if (o < .16 || rieur) { const d = rieur ? -1 : 1; c.beginPath(); c.moveTo(-large, rieur ? 10 : 2); c.quadraticCurveTo(0, d * (rieur ? 24 : 18), large + 4, rieur ? 8 : -2); trait(larg * 1.9); if (!rieur) for (const [a, b] of [[large - 4, 3], [large + 4, -2]]) { c.beginPath(); c.moveTo(a, b); c.lineTo(a + 9, b + 7); trait(larg); } c.restore(); return; }
    const h = haut * o, bas = 28 - m.plisse * 9, ht = y0 => -h * (nom === 'gloria' ? .92 : 1) + y0;
    const contour = () => { c.beginPath(); c.moveTo(-large, 6); c.bezierCurveTo(-large + 4, ht(0), large * .5, ht(-3), large + 3, nom === 'elise' ? 2 : -6); c.bezierCurveTo(large, bas * .8, large * .4, bas, 0, bas); c.bezierCurveTo(-large * .6, bas, -large, bas * .6, -large, 6); c.closePath(); };
    contour(); c.fillStyle = '#fffdfb'; c.fill(); c.save(); c.clip();
    const gx = m.regardX * 11 * s, gy = -m.regardY * 8, r = 1 - Math.max(0, m.ecarquille - .5) * .32, iw = 22.5 * r, ih = 30 * r, g = c.createLinearGradient(0, gy - ih, 0, gy + ih); g.addColorStop(0, K.irisS); g.addColorStop(.45, K.iris); g.addColorStop(1, K.irisB);
    c.beginPath(); c.ellipse(gx, gy, iw, ih, 0, 0, T); c.fillStyle = g; c.fill(); trait(larg * .8, K.irisS); c.beginPath(); c.ellipse(gx, gy - 1, iw * .42, ih * .46, 0, 0, T); c.fillStyle = '#14080f'; c.fill();
    c.globalAlpha = .8; c.fillStyle = K.irisB; c.beginPath(); c.ellipse(gx, gy + ih * .60, iw * .58, ih * .22, 0, 0, T); c.fill(); c.globalAlpha = 1;
    /* l'ombre de la paupière */ c.fillStyle = 'rgba(60,40,90,.28)'; c.fillRect(-40, -60, 80, 60 - h + 15);
    c.fillStyle = '#fff'; const v = fx.nom === 'tristesse' || fx.nom === 'peur' ? Math.sin(m.t * 9) * 1.2 : 0; c.beginPath(); c.ellipse(gx - 7 * s + v, gy - 11, 6.8, 8.6, 0, 0, T); c.fill(); c.beginPath(); c.ellipse(gx + 8 * s - v, gy + 11, 3.4, 4.2, 0, 0, T); c.fill(); c.restore();
    /* les cils */
    c.beginPath(); c.moveTo(-large - 1, 9); c.bezierCurveTo(-large + 3, ht(-3), large * .5, ht(-7), large + 5, nom === 'elise' ? 2 : -7); c.lineTo(large + 13, nom === 'gloria' ? -16 : -9); c.lineTo(large + 7, 1); c.bezierCurveTo(large * .55, ht(3), -large + 7, ht(5), -large - 1, 9); c.closePath(); c.fillStyle = ENCRE; c.fill(); trait(larg * .8);
    for (const [a, b, d] of nom === 'gloria' ? [[large + 2, 2, 11]] : [[large + 3, 2, 9]]) { c.beginPath(); c.moveTo(a, b); c.quadraticCurveTo(a + d * .6, b + 2, a + d, b - 3); trait(larg); }
    c.beginPath(); c.moveTo(-large * .3, bas + .5); c.quadraticCurveTo(large * .35, bas + 2, large * .85, bas * .55); trait(larg * .7, '#7a3d48');
    c.beginPath(); c.moveTo(-large * .55, ht(-5) * .92); c.quadraticCurveTo(0, ht(-14), large * .8, ht(-6) * .75); c.globalAlpha = .6; trait(larg * .6, '#a8584f'); c.globalAlpha = 1; c.restore();
  }
  function sourcil(s) {
    const e = s < 0 ? m.sourcilD : m.sourcilG, base = -36 - e * 13 + m.sourcilBas * 12 - m.ecarquille * 6, i = base - m.sourcilInt * 12 + m.sourcilBas * 9, x = nom === 'gloria' ? base - 9 : base + 5, A = pt(s * 22, i, 40), B = pt(s * 48, base - 7, 34), C = pt(s * 76, x + m.sourcilInt * 7, 18), w = nom === 'gloria' ? 6.5 : 5; c.beginPath(); c.moveTo(A[0], A[1] - w * .4); c.quadraticCurveTo(B[0], B[1] - w, C[0], C[1]); c.quadraticCurveTo(B[0], B[1] + w * .6, A[0], A[1] + w * .8); c.closePath(); c.fillStyle = K.sourcil; c.fill(); trait(larg * .55, K.sourcil);
  }
  function bouche() {
    const o = borne(m.ouvre * .9 + m.bouche * .85), y = 78, L = mix(13, 8, borne(m.rond + m.pince * .4)) + m.sourire * 9, k = 1.6 + m.sourire * 13 - m.triste * 13 - m.pince * 3 - (nom === 'gloria' ? 2.4 : 0), g = pt(-L, y - k * .55, 38), d = pt(L, y - k * .55, 38), b = pt(0, y + k * .8, 42), n = (d[0] - g[0]) / 2;
    if (o > .09) { const F = new Path2D(), k = Math.max(0, m.sourire * 9 - m.triste * 3), g = pt(-L, y - k * .55, 38), d = pt(L, y - k * .55, 38), h = 4 + o * 17, z = pt(0, y + k * .6 + h, 42), hx = pt(0, y + k * .25 - 2, 42); F.moveTo(...g); F.quadraticCurveTo(hx[0], hx[1], ...d); F.bezierCurveTo(d[0] - n * .1, d[1] + h * .8, z[0] + n * .6, z[1], z[0], z[1]); F.bezierCurveTo(z[0] - n * .6, z[1], g[0] + n * .1, g[1] + h * .8, ...g); F.closePath(); c.fillStyle = '#8c1f33'; c.fill(F); c.save(); c.clip(F); c.fillStyle = '#ff8b8b'; c.beginPath(); c.ellipse(z[0], z[1] + 1, n * .8, h * .42, 0, 0, T); c.fill(); if (m.sourire > .3 || nom === 'gloria') { c.fillStyle = '#fff'; c.fillRect(g[0] - 4, g[1] - 8, n * 2 + 8, 7 + h * .18); } c.restore(); c.strokeStyle = ENCRE; c.lineWidth = larg * .9; c.lineJoin = 'round'; c.stroke(F); return; }
    c.beginPath(); if (fx.nom === 'malice' && fx.k > .4) { const a = pt(0, y - 1, 42); c.moveTo(g[0] - 3, g[1] - 3); c.quadraticCurveTo(mix(g[0], a[0], .5), b[1] + 7, ...a); c.quadraticCurveTo(mix(d[0], a[0], .5), b[1] + 7, d[0] + 3, d[1] - 3); } else if (fx.nom === 'peur' && fx.k > .4) { c.moveTo(...g); for (let i = 1; i <= 6; i++) c.lineTo(mix(g[0], d[0], i / 6), mix(g[1], d[1], i / 6) + (i % 2 ? -3.5 : 3.5) + Math.sin(m.t * 18 + i)); } else { c.moveTo(...g); c.quadraticCurveTo(b[0], b[1] + k * .3, ...d); } trait(larg * 1.05);
    if (nom === 'gloria' && m.sourire > .25) { c.beginPath(); c.moveTo(d[0] - 9, d[1] + 2); c.lineTo(d[0] - 6, d[1] + 9); c.lineTo(d[0] - 2, d[1]); c.fillStyle = '#fff'; c.fill(); trait(larg * .6); }
  }

  /* ---------- le décor et les signes du manga ---------- */
  const r0 = hasard(21), TRAITS = Array.from({ length: 70 }, () => [r0(), .5 + r0(), r0()]), FLEURS = Array.from({ length: 11 }, () => [r0() * 2 - 1, r0() * 2 - 1, r0(), r0() * T]), PETALES = Array.from({ length: 16 }, () => [r0(), r0(), r0()]);
  function fond(w, h) {
    const k = fx.k, n = fx.nom, R = Math.hypot(w, h) * .62; c.save(); c.translate(w / 2, h * .46);
    c.fillStyle = K.ton; c.globalAlpha = .55; c.beginPath(); c.arc(0, 10 * U, 196 * U * (1 + m.souffle * .006), 0, T); c.fill(); c.globalAlpha = .20; c.fillStyle = c.createPattern(trame, 'repeat'); c.fill(); c.globalAlpha = 1;
    if (n === 'colere' || n === 'surprise') { const e = n === 'colere'; c.fillStyle = ENCRE; TRAITS.forEach(([a, l, q], i) => { const g = a * T + (e ? Math.floor(m.t * 9) * .7 : 0), d = (e ? 226 : 244) * U * (1 + .18 * q), b = .007 + .013 * q; c.globalAlpha = k * .85; c.beginPath(); c.moveTo(Math.cos(g) * d, Math.sin(g) * d); c.lineTo(Math.cos(g - b) * R * 1.6, Math.sin(g - b) * R * 1.6); c.lineTo(Math.cos(g + b) * R * 1.6, Math.sin(g + b) * R * 1.6); c.fill(); }); }
    if (n === 'joie' || n === 'fierte') { c.fillStyle = n === 'joie' ? '#f0b93f' : ROUGE; for (let i = 0; i < 16; i++) { const g = i / 16 * T + m.t * .06; c.globalAlpha = k * (n === 'joie' ? .42 : .30); c.beginPath(); c.moveTo(Math.cos(g) * 214 * U, Math.sin(g) * 214 * U); c.arc(0, 0, R * 1.6, g - .09, g + .09); c.fill(); } }
    if (n === 'tristesse' || n === 'peur') { for (let i = 0; i < 46; i++) { const x = (i / 45 - .5) * w; c.globalAlpha = k * .55; c.fillStyle = '#3b3557'; const l = (.20 + .22 * TRAITS[i][2]) * h * k; c.fillRect(x, -h * .46, Math.max(1, 1.8 * U), l); } }
    if (n === 'tendresse' || n === 'joie') for (const [x, y, q, a] of FLEURS) { const s = (10 + 20 * q) * U, X = x * w * .48 + Math.sin(m.t * .5 + a) * 6, Z = y * h * .44; if (Math.hypot(X, Z) < 190 * U) continue; c.globalAlpha = k * .8; c.fillStyle = '#fff'; c.strokeStyle = n === 'joie' ? '#d9971e' : '#d8707a'; c.lineWidth = 2 * U; c.beginPath(); c.arc(X, Z, s, 0, T); c.fill(); c.stroke(); c.beginPath(); c.arc(X - s * .3, Z - s * .3, s * .28, 0, T); c.stroke(); }
    if (n === 'retrait') { c.globalAlpha = k * .30; c.fillStyle = c.createPattern(trame, 'repeat'); c.fillRect(-w / 2, -h / 2, w, h * 1.2); }
    c.globalAlpha = 1; c.restore();
  }
  function signes() {
    const k = fx.k, n = fx.nom, e = 1 - Math.pow(1 - borne(fx.t * 3.2), 3) * Math.cos(fx.t * 14) * 1, g = nom === 'gloria' ? -1 : 1, a = pt(108 * g, -112, 20), b = pt(-112 * g, -104 + (g < 0 ? 60 : 0), 20); if (k < .25) return; c.save(); c.globalAlpha = borne((k - .2) * 4);
    const en = (p, f, s = 1) => { c.save(); c.translate(...p); c.scale(e * s, e * s); f(); c.restore(); };
    const texte = (t, col, s = 64) => { c.font = `700 ${s}px Fell, Georgia, serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round'; c.lineWidth = 12; c.strokeStyle = PAPIER; c.strokeText(t, 0, 0); c.lineWidth = 5; c.strokeStyle = ENCRE; c.strokeText(t, 0, 0); c.fillStyle = col; c.fillText(t, 0, 0); };
    const coeur = col => { c.beginPath(); c.moveTo(0, 16); c.bezierCurveTo(-30, -6, -16, -26, 0, -9); c.bezierCurveTo(16, -26, 30, -6, 0, 16); c.fillStyle = col; c.fill(); trait(); };
    const etoile = () => { c.beginPath(); for (let i = 0; i < 8; i++) { const g = i / 8 * T, q = i % 2 ? 5 : 20; c.lineTo(Math.cos(g) * q, Math.sin(g) * q); } c.closePath(); c.fillStyle = '#ffd34d'; c.fill(); trait(larg * .9); };
    const goutte = () => { c.beginPath(); c.moveTo(0, -20); c.bezierCurveTo(16, 2, 13, 18, 0, 18); c.bezierCurveTo(-13, 18, -16, 2, 0, -20); c.fillStyle = '#9fdcff'; c.fill(); trait(); c.beginPath(); c.arc(-4, 6, 4, 0, T); c.fillStyle = '#fff'; c.fill(); };
    if (n === 'colere') en(a, () => { c.rotate(.2); c.scale(1 + Math.sin(m.t * 12) * .06, 1 + Math.sin(m.t * 12) * .06); for (let i = 0; i < 4; i++) { c.save(); c.rotate(i * T / 4); c.beginPath(); c.moveTo(6, -26); c.quadraticCurveTo(7, -7, 26, -6); trait(larg * 4.2); trait(larg * 2.4, ROUGE); c.restore(); } });
    if (n === 'tendresse') { en([a[0], a[1] - 6 + Math.sin(m.t * 2) * 4], () => { c.rotate(.2); coeur('#ff5468'); }, 1.35); en([b[0] - 24 * g, b[1] + 52 + Math.sin(m.t * 2 + 2) * 4], () => { c.rotate(-.25); coeur('#ff8f9a'); }, .8); }
    if (n === 'joie') { en([a[0] + 6, a[1] + Math.sin(m.t * 3) * 3], () => { c.rotate(m.t * .5); etoile(); }, 1.35); en([b[0] - 14 * g, b[1] + 44], () => { c.rotate(-m.t * .6); etoile(); }, .85); }
    if (n === 'surprise') en([a[0], a[1] + 4], () => { c.rotate(.16); texte('!', ROUGE, 92); });
    if (n === 'curiosite') en([a[0], a[1] + Math.sin(m.t * 2) * 3], () => { c.rotate(.18 + Math.sin(m.t * 2) * .06); texte('?', '#3b8fd6', 84); });
    if (n === 'malice') en([a[0], a[1] + Math.sin(m.t * 3) * 5], () => { c.rotate(.1); texte('♪', '#e0912a', 70); });
    if (n === 'peur') { const q = pt(84, -40 + (m.t * 26 % 34), 26); en(q, goutte, .95); }
    if (n === 'retrait' || n === 'pensive') en([a[0] - 4, a[1]], () => { for (let i = 0; i < 3; i++) { const v = Math.max(0, Math.sin(m.t * 3 - i * .8)); c.beginPath(); c.arc(i * 21 - 20, -v * 7, 6.5, 0, T); c.fillStyle = n === 'retrait' ? '#8d849c' : PAPIER; c.fill(); trait(); } });
    if (n === 'tristesse' && k > .5) { const g = m.t * .45 % 1, q = pt(-58, 48 + g * 52, 34); c.globalAlpha *= 1 - g * g; en(q, goutte, .62); }
    if (n === 'fierte') en(a, () => { c.rotate(m.t * .3); etoile(); }, .9);
    c.restore();
  }

  function scene(w, h) {
    c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, w, h); U = Math.min(w / 420, h / 540); fond(w, h); const tr = m.tremble2 || 0; X = w / 2 + tr * U; Y = h - 330 * U; c.setTransform(U, 0, 0, U, X, Y);
    masse(H.D, K.cheveuO, K.cheveuO, false); corps(); visage(); for (const s of [-1, 1]) oeil(s); bouche(); masse(H.C, K.cheveu, K.cheveuO, false); const P = masse(H.F, K.cheveu, K.cheveuO, true);
    /* le reflet, en couronne */
    c.save(); const clip = new Path2D(); for (const p of P) clip.addPath(p); c.clip(clip); const a = pt(0, -34, 44); c.strokeStyle = K.reflet; c.globalAlpha = nom === 'gloria' ? .55 : .85; c.lineWidth = 9; c.setLineDash([26, 9, 44, 12, 16, 10]); c.beginPath(); c.ellipse(a[0], a[1] + 14, 96, 74, m.penche, Math.PI * 1.13, Math.PI * 1.80); c.stroke(); c.setLineDash([]); c.restore();
    /* les sourcils se voient toujours à travers la frange, comme dans les animes */
    c.globalAlpha = .92; for (const s of [-1, 1]) sourcil(s); c.globalAlpha = 1;
    if (nom === 'elise') { lycoris(-92, -76, 30, 1.0, -.3); lycoris(-114, -36, 22, .62, .6); lycoris(-62, -112, 26, .56, .2); }
    if (nom === 'gloria') lycoris(94, -74, 30, .92, .3);
    if (nom === 'alice') { const q = pt(-74, -62, 40); c.save(); c.translate(...q); c.rotate(-.7 + m.penche); /* une petite clé */ c.beginPath(); c.arc(-15, 0, 9, 0, T); c.moveTo(-6, 0); c.lineTo(24, 0); c.moveTo(15, 0); c.lineTo(15, 9); c.moveTo(23, 0); c.lineTo(23, 11); trait(larg * 2.7); trait(larg * 1.2, '#f2c14e'); c.restore(); }
    signes(); c.setTransform(1, 0, 0, 1, 0, 0);
  }

  /* palette du pixel art : chaque couleur va vers la plus proche */
  function pixeliser(w, h) {
    const x = c.getImageData(0, 0, w, h), d = x.data; if (!table) { const pal = [ENCRE, ROUGE, '#ffffff', '#ff8b8b', '#ffd34d', '#9fdcff', '#8c1f33', '#f5333f', '#d8707a', '#ffd0c6', '#fbb0a8', '#ffe2d8', '#ffc0b8', ...Object.values(K)].map(s => [1, 3, 5].map(i => parseInt(s.slice(i, i + 2), 16))); table = new Uint8Array(32768 * 3); for (let i = 0; i < 32768; i++) { const r = (i >> 10) * 8 + 4, g = (i >> 5 & 31) * 8 + 4, b = (i & 31) * 8 + 4; let q = pal[0], e = 1e9; for (const p of pal) { const f = 2 * (p[0] - r) ** 2 + 4 * (p[1] - g) ** 2 + 3 * (p[2] - b) ** 2; if (f < e) { e = f; q = p; } } table.set(q, i * 3); } }
    for (let i = 0; i < d.length; i += 4) { if (d[i + 3] < 128) { d[i + 3] = 0; continue; } const k = ((d[i] >> 3) << 10 | (d[i + 1] >> 3) << 5 | d[i + 2] >> 3) * 3; d[i] = table[k]; d[i + 1] = table[k + 1]; d[i + 2] = table[k + 2]; d[i + 3] = 255; } c.putImageData(x, 0, 0);
  }

  return {
    dessiner(muscles, dt, humeur = 'neutre', force = 0) {
      m = { ...muscles }; const k = 1 - Math.exp(-dt * 3.4); [m.hoche, m.tourne, m.penche].forEach((v, i) => { retard[i] += (v - retard[i]) * k; });
      if (humeur !== fx.nom) { fx.k -= dt * 6; if (fx.k <= 0) fx = { nom: humeur, k: 0, t: 0 }; } else { fx.k += (force - fx.k) * (1 - Math.exp(-dt * 6)); fx.t += dt; }
      m.tremble2 = muscles.frappe * Math.sin(m.t * 46) * 2.2 * (fx.t < .7 ? 1 : .25);
      const d = Math.min(devicePixelRatio || 1, 2), w = toile.clientWidth, h = toile.clientHeight; if (!w || !h) return;
      if (pixel) { cumul += dt; if (cumul < 1 / 12 && toile.width > 1 && toile.dataset.pret) return; cumul = 0; toile.dataset.pret = 1; const W = LP, Hh = Math.round(LP * h / w); if (toile.width !== W || toile.height !== Hh) { toile.width = W; toile.height = Hh; } c = pc; larg = 4.6; scene(W, Hh); pixeliser(W, Hh); return; }
      const W = Math.round(w * d), Hh = Math.round(h * d); if (toile.width !== W || toile.height !== Hh) { toile.width = W; toile.height = Hh; } c = pc; larg = 3.4; scene(W, Hh);
    },
    detruire() { },
  };
}
