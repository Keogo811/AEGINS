/* Style « Manga » : un dessin à la main. Encre, crayons de couleur, hachures croisées, grain du papier ;
   le trait est redessiné plusieurs fois par seconde, comme une animation sur papier.
   Le volume vient du moteur 3D (perspective et lumière justes), mais rien n'y est rendu en 3D :
   on n'en tire que des valeurs, que l'on hachure. Inspiré des carnets de Keogo. */
import { charger, creerMoteur, camera, soleil, hasard, T, VS_PEAU, VS_RUBAN, VS_OEIL, VS_PLEIN } from './moteur.js';
import { hex, STYLE, DESSIN, L, redessiner, FS_PEAU, FS_OEIL, FS_POIL, FS_DENT, FS_RUBAN } from './dessin.js';
import { TENUES } from './tenues.js';
import { LIEUX } from './vie.js';

const FS_DESSIN = `#version 300 es
precision highp float; uniform sampler2D u0, u1, uFond, uBruit; uniform vec2 uR; uniform float uG, uPx; in vec2 vT; out vec4 o;
float br(vec2 p){ return texture(uBruit, p).r; }
/* une passe de hachures : angle, pas ; plus la valeur descend, plus le trait est large */
float hach(vec2 p, float a, float pas, float f, float g){ float c = cos(a), s = sin(a); vec2 q = vec2(c * p.x + s * p.y, -s * p.x + c * p.y); q.y += (br(q * vec2(.0011, .0042) + g) - .5) * pas * 1.5; float i = floor(q.y / pas), y = abs(fract(q.y / pas) - .5) * 2., bout = br(vec2(q.x * .0030 + i * .371, i * .173 + g)); float w = clamp(f, 0., 1.) * mix(.55, 1.25, bout); return smoothstep(w + .22, w - .12, y) * smoothstep(.0, .12, f) * smoothstep(.20, .38, bout + f * .3); }
void main(){
  vec2 px = 1. / uR, m = vT * uR / uPx;                                             /* m : position en « points » de papier */
  vec2 tr = (vec2(br(m * .0022 + uG), br(m * .0022 + .5 + uG * 1.7)) - .5) * 5.0 + (vec2(br(m * .0052 + uG), br(m * .0052 + .3 + uG)) - .5) * 1.5; vec2 t = vT + tr * px * uPx * .8;
  float grain = br(m * .0065) * .55 + texture(uBruit, m * .0040 + .37).a * .45, fibre = texture(uBruit, m * .0011).g;
  vec3 papier = vec3(.972, .950, .902) * (.975 + .05 * fibre) * (.985 + .03 * grain);
  vec4 a = texture(u0, t), b = texture(u1, t); float corps = step(.004, b.z);
  /* contours : ruptures de profondeur, de forme et de couleur */
  float prof = 0., form = 0., coul = 0., bordE = 0.; for (int i = 0; i < 8; i++) { float g = float(i) * .7854; vec2 dd = vec2(cos(g), sin(g)) * px * uPx * 1.15; vec4 x = texture(u1, t + dd), y = texture(u0, t + dd); float cx = step(.004, x.z); bordE = max(bordE, abs(cx - corps)); if (cx * corps > .5) { prof = max(prof, abs(x.z - b.z)); form = max(form, length(x.xy - b.xy)); coul = max(coul, length(y.rgb - a.rgb)); } }
  float pres = mix(.45, 1.1, br(m * .0035 + .2 + uG * .3)), trait = max(bordE, max(smoothstep(.006, .016, prof), max(smoothstep(.34, .62, form) * .75, smoothstep(.22, .42, coul) * .85))); 
  float encre = max(trait * pres, max(0., b.w * 2.) * mix(.75, 1.1, pres));
  vec4 fd = texture(uFond, vec2(t.x * .5, 1. - t.y)), dv = texture(uFond, vec2(.5 + t.x * .5, 1. - t.y));
  /* le pigment accroche les bosses du papier */
  float v = corps > .5 ? a.a : 1.; vec3 pig = a.rgb; float sat = max(pig.r, max(pig.g, pig.b)) - min(pig.r, min(pig.g, pig.b));
  float strie = hach(m, -.95, 4.6, .62, uG * .5 + .1), cou = corps * mix(.62, .97, smoothstep(1., .45, v)) * mix(.80, 1.06, smoothstep(.25, .62, grain + (strie - .5) * .35));
  vec3 c = mix(papier, papier * pig, clamp(cou, 0., 1.)); vec3 fonce = mix(pig * pig * .62, vec3(.20, .13, .20), .30);
  /* trois passes de crayon, puis l'encre */
  float h1 = hach(m, -.80, 6.2, (.78 - v) * 1.7, uG), h2 = hach(m, -1.55, 6.6, (.56 - v) * 2.0, uG + .3), h3 = hach(m, .55, 6.0, (.36 - v) * 2.4, uG + .6);
  c = mix(c, papier * fonce, corps * clamp(h1 * .46 + h2 * .46 + h3 * .5, 0., .92) * mix(.75, 1., grain)); c = mix(c, papier * fonce * 1.15, corps * smoothstep(.55, .10, v) * .42);
  if (corps < .5) { c = papier; c = mix(c, papier * fd.rgb / max(fd.a, .001), fd.a * mix(.55, 1.05, smoothstep(.25, .60, grain))); }
  /* l'encre prend un peu la couleur de ce qu'elle cerne */ vec3 ec = mix(vec3(.115, .080, .110), corps > .5 ? pig * pig * .42 : vec3(.115, .080, .110), .55);
  c = mix(c, ec, clamp(encre, 0., 1.) * mix(.80, 1., grain) * .94);
  c = mix(c, dv.rgb / max(dv.a, .001), dv.a * mix(.86, 1., grain));
  o = vec4(c, 1.); }`;

/* ---------- le fond et les signes, au crayon, selon l'humeur ---------- */
function decor(g, W, H, humeur, force, C, graine, t, vie, depuis) {
  const r = hasard(graine), e = W / 320; g.clearRect(0, 0, W * 2, H); g.lineCap = 'round'; g.lineJoin = 'round';
  const trait = (P, w, c, a = 1) => { g.strokeStyle = c; g.globalAlpha = a; g.lineWidth = w * e; g.beginPath(); P.forEach(([x, y], i) => { const X = (x + (r() - .5) * 1.4) * e, Y = (y + (r() - .5) * 1.4) * e; i ? g.lineTo(X, Y) : g.moveTo(X, Y); }); g.stroke(); g.globalAlpha = 1; };
  const h = H / e, cx = 160, cy = h * .46;
  g.save(); g.beginPath(); g.rect(0, 0, W, H); g.clip();
  /* un grand disque de hachures derrière la tête, jamais fermé : la signature du carnet */
  const fond = C.fond, R = Math.min(150, h * .44), pas = 5.2, vif = { joie: 1, tendresse: .9, colere: 1.15, tristesse: .75, peur: .8, retrait: .6 }[humeur] || .85;
  for (let y = -R; y < R; y += pas) { const l = Math.sqrt(R * R - y * y), a = -.80, ca = Math.cos(a), sa = Math.sin(a), d0 = -l * (.93 + r() * .16), d1 = l * (.93 + r() * .16), P = u => [cx + ca * u - sa * y, cy + sa * u + ca * y]; trait([P(d0), P((d0 + d1) / 2 + (r() - .5) * 8), P(d1)], 1.9 + r() * 1.2, fond, (.34 + r() * .22) * vif); }
  const F = force, enc = '#2a1c26';
  if (humeur === 'colere') for (let i = 0; i < 90; i++) { const a = r() * T, q = 150 + r() * 26, x = cx + Math.cos(a) * q * 1.05, y = cy + Math.sin(a) * q; trait([[x, y], [cx + Math.cos(a) * 330, cy + Math.sin(a) * 330]], .8 + r() * 2.4, r() < .3 ? fond : enc, .75 * F); }
  if (humeur === 'surprise') for (let i = 0; i < 44; i++) { const a = i / 44 * T, q = 162 + (i % 3) * 8; trait([[cx + Math.cos(a) * q, cy + Math.sin(a) * q], [cx + Math.cos(a) * 260, cy + Math.sin(a) * 260]], 1 + (i % 2) * 1.2, enc, .55 * F); }
  if (humeur === 'tristesse' || humeur === 'peur') for (let i = 0; i < 46; i++) { const x = r() * 320, y = ((r() * h * 1.4 + t * 150) % (h * 1.3)) - 30; trait([[x, y], [x - 7, y + 16 + r() * 26]], 1 + r() * .8, humeur === 'peur' ? enc : '#5b7da6', .5 * F); }
  if (humeur === 'retrait') for (let i = 0; i < 40; i++) { const y = i / 40 * h; trait([[0, y], [320, y + (r() - .5) * 4]], .9, enc, .16 * F * (y / h)); }
  const petale = (x, y, q, a, c) => { g.fillStyle = c; g.globalAlpha = .85 * F; g.beginPath(); const P = (u, v) => [(x + Math.cos(a) * u - Math.sin(a) * v) * e, (y + Math.sin(a) * u + Math.cos(a) * v) * e]; g.moveTo(...P(-q, 0)); g.quadraticCurveTo(...P(0, -q * .7), ...P(q, 0)); g.quadraticCurveTo(...P(0, q * .5), ...P(-q, 0)); g.fill(); g.globalAlpha = 1; };
  if (humeur === 'joie' || humeur === 'tendresse' || humeur === 'fierte') for (let i = 0; i < 22; i++) { const x = (r() * 360 + t * (8 + r() * 10)) % 350 - 15, y = (r() * h * 1.2 + t * (14 + r() * 14)) % (h * 1.15) - 20; petale(x, y, 4 + r() * 5, r() * T + t * .7, C.fleur); }
  g.restore();
  /* devant : les signes du manga, à l'encre, avec une réserve de papier autour pour bien ressortir */
  g.save(); g.translate(W, 0); g.beginPath(); g.rect(0, 0, W, H); g.clip();
  const signe = (nom, x, y, ech, k = 1, a = 1) => { const L = SIGNES[nom]; if (!L) return; const pts = P => P.map(([u, v]) => [x + u * ech, y + v * ech]), J = L.map(([P, w, c, rempli]) => [pts(P).map(([u, v]) => [u + (r() - .5) * 1.5, v + (r() - .5) * 1.5]), w * ech, c, rempli]);
    const long = P => P.reduce((l, p, i) => i ? l + Math.hypot(p[0] - P[i - 1][0], p[1] - P[i - 1][1]) : 0, 0), total = J.reduce((l, [P]) => l + long(P) + 4, 0);
    for (const reserve of [1, 0]) { let reste = total * k; for (const [P, w, c, rempli] of J) { const l = long(P); if (reste <= 0) break; const q = Math.min(1, reste / l); reste -= l + 4; g.beginPath(); let fait = 0; g.moveTo(P[0][0] * e, P[0][1] * e); for (let i = 1; i < P.length; i++) { const d = Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]), u = Math.min(1, Math.max(0, (l * q - fait) / (d || 1))); g.lineTo((P[i - 1][0] + (P[i][0] - P[i - 1][0]) * u) * e, (P[i - 1][1] + (P[i][1] - P[i - 1][1]) * u) * e); fait += d; if (u < 1) break; }
      g.globalAlpha = a; if (rempli && q >= 1 && !reserve) { g.fillStyle = rempli; g.globalAlpha = a * .85; g.fill(); g.globalAlpha = a; } g.strokeStyle = reserve ? '#f8f2e6' : c || enc; g.lineWidth = (reserve ? w + 6.5 : w) * e; g.stroke(); } } g.globalAlpha = 1; };
  const repos = vie && humeur === 'neutre', nomS = repos ? DE_REPOS[vie.nom] : humeur, age = t - depuis, pop = age < .4 ? 1.25 * Math.sin(age / .4 * 1.95) : 1 + .05 * Math.sin(t * 6), al = Math.min(1, (repos ? vie.f : F) * 1.4), X = 278, Y = Math.max(34, h * .15);
  if (nomS && al > .05) { signe(nomS, X, Y, 1.75 * pop, 1, al);
    /* et de plus petits, qui montent (ou tombent) autour d'elle */
    if (VOLENT.includes(nomS)) for (let i = 0; i < 4; i++) { const c = (age * .30 + i / 4) % 1, bas = nomS === 'tristesse', x = [30, 292, 48, 276][i] + 7 * Math.sin(c * 8 + i * 2), y = bas ? h * (.30 + .42 * c) : h * (.66 - .46 * c); if (age * .30 > i / 4) signe(nomS, x, y, .72 + .18 * Math.sin(i * 3), 1, al * Math.sin(c * Math.PI)); } }
  if (repos && vie.nom === 'gribouille') { const [x, y] = LIEUX[vie.graine % LIEUX.length], L = GRIBOUILLES[C.nom]; signe(L[Math.floor(vie.graine / 7) % L.length], x, y * h, 1.55, Math.min(1, vie.k / .5), Math.min(1, (1 - vie.k) * 8)); }
  if (repos && vie.nom === 'papillon') { const x = 160 + vie.pap[0] * 140, y = h * (.5 - vie.pap[1] * .6), o = .45 + .55 * Math.abs(Math.sin(vie.t * 9)); g.save(); g.translate(x * e, y * e); g.rotate(.25 * Math.sin(vie.t * 2.1)); g.scale(o * 1.5, 1.5); g.translate(-x * e, -y * e); signe('papillon', x, y, 1); g.restore(); }
  g.restore();
}
/* chaque signe : [points, épaisseur, couleur d'encre, remplissage au crayon], autour de (0, 0) */
const rond = (x, y, R, n = 14, a0 = 0, a1 = T) => Array.from({ length: n + 1 }, (_, i) => { const a = a0 + (a1 - a0) * i / n; return [x + Math.cos(a) * R, y + Math.sin(a) * R]; }), coeur = q => Array.from({ length: 25 }, (_, i) => { const a = i / 24 * T; return [q * .062 * 16 * Math.sin(a) ** 3, -q * .062 * (13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a)) - 1]; }), petales = (x, y, R, n) => Array.from({ length: n }, (_, i) => { const a = i / n * T - Math.PI / 2, c = Math.cos(a), s = Math.sin(a); return [[[x, y], [x + c * R * .6 - s * R * .22, y + s * R * .6 + c * R * .22], [x + c * R, y + s * R], [x + c * R * .6 + s * R * .22, y + s * R * .6 - c * R * .22], [x, y]], 1.6, null, '#e23a44']; });
const etoile = (R, n, q = .45) => Array.from({ length: n * 2 + 1 }, (_, i) => { const a = i / n * Math.PI - Math.PI / 2, l = i % 2 ? R * q : R; return [Math.cos(a) * l, Math.sin(a) * l]; });
const NOTE = [[[[-6, 8], [-6, -9], [7, -12], [7, 5]], 2.2], [rond(-9, 9, 3.2, 8), 2, null, '#2a1c26'], [rond(4, 6, 3.2, 8), 2, null, '#2a1c26']];
const SIGNES = {
  joie: [[etoile(12, 4, .28), 1.8, null, '#f3c43c'], [[[14, -10], [19, -14]], 1.8], [[[15, 0], [21, 0]], 1.8], [[[14, 9], [19, 13]], 1.8]],
  tendresse: [[coeur(11), 2.1, '#8c1626', '#e8404e']],
  tristesse: [[[[0, -13], [-5, -3], [-7, 4], [-4, 10], [0, 12], [4, 10], [7, 4], [5, -3], [0, -13]], 1.9, '#2f5684', '#79aee4'], [[[-3, 4], [-1, 7]], 1.6, '#ffffff']],
  colere: [0, 1, 2, 3].map(i => { const a = i * T / 4 + .78; return [[[Math.cos(a - .62) * 15, Math.sin(a - .62) * 15], [Math.cos(a - .30) * 7, Math.sin(a - .30) * 7], [Math.cos(a) * 5, Math.sin(a) * 5], [Math.cos(a + .30) * 7, Math.sin(a + .30) * 7], [Math.cos(a + .62) * 15, Math.sin(a + .62) * 15]], 3.4, '#c81e2c']; }),
  peur: [[[[0, -14], [-6, -2], [-7, 5], [-3, 10], [3, 10], [7, 5], [6, -2], [0, -14]], 2, '#2f5684', '#b8dcf4'], [[[13, -8], [16, -2], [13, 4], [16, 10]], 1.8]],
  surprise: [[[[-6, -14], [-3, 4]], 4.4, '#c81e2c'], [[[-2, 11], [-2, 11.6]], 5, '#c81e2c'], [[[7, -13], [6, 4]], 4.4, '#c81e2c'], [[[6, 11], [6, 11.6]], 5, '#c81e2c']],
  curiosite: [[[[-8, -5], [-6, -12], [1, -15], [8, -11], [8, -4], [2, 1], [1, 6]], 3.6], [[[1, 13], [1, 13.6]], 5]],
  pensive: [[rond(-12, 0, 2.2, 8), 2, null, '#2a1c26'], [rond(0, 0, 2.2, 8), 2, null, '#2a1c26'], [rond(12, 0, 2.2, 8), 2, null, '#2a1c26']],
  retrait: [[rond(-12, 0, 1.6, 8), 1.6, null, '#6a5a66'], [rond(0, 0, 1.6, 8), 1.6, null, '#6a5a66'], [rond(12, 0, 1.6, 8), 1.6, null, '#6a5a66']],
  malice: NOTE, note: NOTE,
  fierte: [[[[-13, 8], [-14, -7], [-6, 0], [0, -12], [6, 0], [14, -7], [13, 8], [-13, 8]], 2, null, '#f0bc3c'], [[[-12, 12], [12, 12]], 2]],
  dodo: [[[[-14, -2], [-4, -2], [-14, 10], [-4, 10]], 2.8], [[[2, -13], [9, -13], [2, -4], [9, -4]], 2.3], [[[14, -20], [19, -20], [14, -14], [19, -14]], 1.8]],
  papillon: [[[[0, 0], [-4, -8], [-11, -9], [-11, -2], [0, 1], [-8, 3], [-8, 9], [-3, 8], [0, 1]], 1.5, null, '#8fc0ea'], [[[0, 0], [4, -8], [11, -9], [11, -2], [0, 1], [8, 3], [8, 9], [3, 8], [0, 1]], 1.5, null, '#8fc0ea'], [[[0, -4], [0, 7]], 2], [[[0, -4], [-3, -9]], 1], [[[0, -4], [3, -9]], 1]],
  /* les gribouillis de la marge */
  chat: [[[[-9, -4], [-10, -13], [-4, -8], [4, -8], [10, -13], [9, -4], [9, 4], [5, 9], [-5, 9], [-9, 4], [-9, -4]], 1.8, null, '#fdf6ea'], [[[-4, -1], [-4, 1]], 2.2], [[[4, -1], [4, 1]], 2.2], [[[-2, 4], [0, 5], [2, 4]], 1.4], [[[-8, 3], [-15, 1]], 1], [[[-8, 5], [-15, 6]], 1], [[[8, 3], [15, 1]], 1], [[[8, 5], [15, 6]], 1]],
  lapin: [[[[-3, -6], [-7, -19], [-2, -19], [0, -7], [2, -19], [7, -19], [3, -6], [8, 0], [6, 7], [0, 9], [-6, 7], [-8, 0], [-3, -6]], 1.8, null, '#fdf6ea'], [[[-3, 0], [-3, 1.5]], 2.2], [[[3, 0], [3, 1.5]], 2.2], [[[-1.5, 4], [0, 5], [1.5, 4]], 1.3], [[[-6, 12], [0, 10], [6, 12]], 2, '#2b3f7c']],
  montre: [[rond(0, 2, 11, 18), 1.9, null, '#fdf3d4'], [[[0, 2], [0, -5]], 1.7], [[[0, 2], [5, 4]], 1.7], [rond(0, -11, 2.4, 8), 1.6], [[[2, -13], [7, -17], [12, -14], [16, -18]], 1.3, '#a97a1c']],
  tasse: [[[[-10, -3], [-8, 8], [6, 8], [8, -3], [-10, -3]], 1.8, null, '#8fc0ea'], [[[8, -1], [13, 0], [12, 5], [7, 5]], 1.7], [[[-12, 11], [10, 11]], 1.8], [[[-4, -7], [-6, -11], [-3, -14]], 1.2], [[[2, -7], [0, -11], [3, -14]], 1.2]],
  cle: [[rond(0, -8, 5.5, 12), 1.9, null, '#f0c04c'], [[[0, -2], [0, 14]], 2.4], [[[0, 9], [5, 9]], 2.2], [[[0, 13], [6, 13]], 2.2]],
  lycoris: [...petales(0, -5, 11, 6), [[[0, -4], [1, 6], [-1, 17]], 1.8, '#3f6a3c'], [[[0, -5], [-10, -13], [-13, -17]], 1, '#c81e2c'], [[[0, -5], [10, -13], [13, -17]], 1, '#c81e2c'], [[[0, -5], [0, -16], [1, -20]], 1, '#c81e2c']],
  soleil: [[rond(0, 0, 7, 14), 1.8, null, '#f3b83c'], ...Array.from({ length: 8 }, (_, i) => { const a = i / 8 * T; return [[[Math.cos(a) * 10, Math.sin(a) * 10], [Math.cos(a) * 15, Math.sin(a) * 15]], 1.7]; }), [[[-3, -1], [-3, 0]], 1.8], [[[3, -1], [3, 0]], 1.8], [[[-3, 3], [0, 4.5], [3, 3]], 1.4]],
  coeurs: [[coeur(8).map(([x, y]) => [x - 5, y + 3]), 1.8, '#8c1626', '#e8404e'], [coeur(5).map(([x, y]) => [x + 9, y - 8]), 1.5, '#8c1626', '#f49aa2']],
  poisson: [[[[-12, 0], [-5, -6], [4, -5], [9, 0], [4, 5], [-5, 6], [-12, 0]], 1.8, null, '#f4a08a'], [[[9, 0], [15, -6], [14, 6], [9, 0]], 1.7, null, '#e8404e'], [rond(-7, -1.5, 1, 6), 1.4], [[[-2, -3], [-1, 0], [-2, 3]], 1.2]],
  sabre: [[[[-12, 13], [-2, 3], [8, -9], [13, -17]], 2.4, '#5a5a6e'], [[[-9, 5], [-4, 10]], 2.4, '#a97a1c'], [[[-12, 13], [-14, 9], [-9, 5]], 1.6, '#a97a1c']],
  medaille: [[[[-6, -16], [6, -16], [3, -5], [-3, -5], [-6, -16]], 1.7, null, '#5b6190'], [etoile(11, 5, .46).map(([x, y]) => [x, y + 5]), 1.7, null, '#f0bc3c']],
  chateau: [[[[-13, 11], [-13, -7], [-9, -7], [-9, -3], [-5, -3], [-5, -12], [0, -18], [5, -12], [5, -3], [9, -3], [9, -7], [13, -7], [13, 11], [-13, 11]], 1.8, null, '#e9dcc6'], [[[-2, 11], [-2, 5], [2, 5], [2, 11]], 1.6], [[[0, -18], [0, -23], [6, -21], [0, -19]], 1.3, '#c81e2c', '#e8404e']],
};
SIGNES.couronne = SIGNES.fierte;
const DE_REPOS = { somnole: 'dodo', fredonne: 'note', sursaut: 'surprise' }, VOLENT = ['joie', 'tendresse', 'tristesse', 'malice', 'note', 'fierte'];
const GRIBOUILLES = { alice: ['lapin', 'chat', 'montre', 'tasse', 'cle'], elise: ['lycoris', 'soleil', 'coeurs', 'chat', 'poisson'], gloria: ['sabre', 'couronne', 'medaille', 'chateau', 'chat'] };

/* chacune pose de trois quarts, comme un portrait au crayon : buste, tête, inclinaison, regard ramené vers nous */
const POSE = { alice: { buste: .33, tete: -.05, penche: -.05, hoche: .06, oeil: -.42, sourire: .55 }, elise: { buste: .40, tete: -.08, penche: -.12, hoche: .02, oeil: -.58 }, gloria: { buste: -.34, tete: .06, penche: -.03, hoche: -.02, oeil: .50 } };
const tourner = (M, a) => { const c = Math.cos(a), s = Math.sin(a), o = new Float32Array(M); for (let i = 0; i < 4; i++) { o[i] = c * M[i] - s * M[8 + i]; o[8 + i] = s * M[i] + c * M[8 + i]; } return o; };

export async function creerManga(toile, entite, { base = '/static/avatar/', dprMax = () => 1.75 } = {}) {
  const D0 = await charger(base + 'modeles.bin'), nom = STYLE[entite] ? entite : 'alice', S = STYLE[nom], gris = !STYLE[entite], [D, V] = redessiner(D0, D0.visages[nom + '_dessin'], DESSIN[nom]), O = POSE[nom];
  const gl = toile.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'low-power' }); if (!gl) throw Error('WebGL2 absent');
  const te = TENUES[nom], M = creerMoteur(gl, D, V, { ...te, sourcils: { ...te.sourcils, n: 60, y: te.sourcils.y + .075, epais: .026, long: .095, w: .0040 }, cils: { haut: 12, bas: 5, L: .092, w: .0070 } }), { prog } = M;
  const pPeau = prog(VS_PEAU, FS_PEAU), pPoil = prog(VS_PEAU, FS_POIL), pDent = prog(VS_PEAU, FS_DENT), pRuban = prog(VS_RUBAN, FS_RUBAN), pOeil = prog(VS_OEIL, FS_OEIL), pDessin = prog(VS_PLEIN, FS_DESSIN), tB = M.bruit(), SO = soleil(L, [0, -.7, .2], 2.3), om = M.ombres(tB, SO);
  const pr = (t, a, b) => gl.texParameteri(t, a, b), tex = () => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); for (const a of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) pr(gl.TEXTURE_2D, a, gl.CLAMP_TO_EDGE); for (const a of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) pr(gl.TEXTURE_2D, a, gl.LINEAR); return t; };
  const t0 = tex(), t1 = tex(), tF = tex(), fb = gl.createFramebuffer(), rd = gl.createRenderbuffer(), papier = document.createElement('canvas'), g2 = papier.getContext('2d'); let W = 0, H = 0, px = 1, tempo = 0, image = 0, grav = 1, signeAv = '', signeT = 0;
  const cadre = () => { const d = Math.min(devicePixelRatio || 1, dprMax()), w = Math.round(toile.clientWidth * d), h = Math.round(toile.clientHeight * d); if (!w || !h || (w === W && h === H)) return; W = toile.width = w; H = toile.height = h; px = Math.max(.72, d * Math.min(w, h) / d / 620); for (const t of [t0, t1]) { gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null); }
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t0, 0); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT1, gl.TEXTURE_2D, t1, 0); gl.bindRenderbuffer(gl.RENDERBUFFER, rd); gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, w, h); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, rd); papier.width = Math.min(1400, w) & ~1; papier.height = Math.round(papier.width / 2 * h / w); tempo = 9; };
  const lie = (u, n, i, t) => { if (!u[n]) return; gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, t); gl.uniform1i(u[n], i); };
  const C = Object.entries({ uPeau: S.peau, uLevre: S.levre, uIris: S.iris, uCheveu: S.cheveu, uCouleur: S.sourcil, uHabit: S.habit, uHabit2: S.habit2, uRubanC: S.ruban, uMetal: S.metal, uFleur: S.fleur }).map(([n, h]) => [n, hex(h)]);
  return {
    dessiner(m, dt, humeur = 'neutre', force = 0, vie = null) {
      cadre(); if (!W) return; tempo += dt; if (tempo < 1 / 12) return; const pas = tempo; tempo = 0;                        /* douze dessins par seconde */
      const as = W / H, demi = Math.max(1.78, 1.50 / as), VP = tourner(camera(as, demi, 1.56 - demi, 9, .06 * Math.sign(O.buste)), O.buste); m = { ...m, tourne: m.tourne * .8 + O.tete, penche: m.penche * .8 + O.penche, hoche: m.hoche * .6 + O.hoche, regardX: Math.max(-1, Math.min(1, m.regardX * .55 + O.oeil)) };
      M.preparer({ ...m, sourire: m.sourire * (O.sourire || .85), ouvre: m.ouvre * .62, rond: m.rond * .7, clin: Math.max(m.clin, .06 - m.ecarquille * .2) }, Math.min(.2, pas), 2 * demi / H);
      gl.enable(gl.DEPTH_TEST); gl.disable(gl.BLEND); gl.depthMask(true); om.tracer();
      gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.drawBuffers([gl.COLOR_ATTACHMENT0, gl.COLOR_ATTACHMENT1]); gl.viewport(0, 0, W, H); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      const pose = P => { const u = M.poser(P, VP, SO); lie(u, 'uOmbre', 1, om.t); lie(u, 'uBruit', 0, tB); if (u.uL) gl.uniform3fv(u.uL, L); if (u.uJoue) gl.uniform3f(u.uJoue, m.joue, 0, 0); if (u.uEclat) gl.uniform1f(u.uEclat, m.eclat); if (u.uClin) gl.uniform1f(u.uClin, Math.min(1, m.clin * 1.3)); for (const [n, c] of C) if (u[n]) gl.uniform3fv(u[n], c); return u; };
      pose(pPeau); M.trace(M.oPeau); pose(pDent); M.trace(M.oDents); M.yeux(pose(pOeil), m); pose(pRuban); M.trace(M.oTorse); M.trace(M.oRuban); pose(pPoil); gl.depthRange(0, .82); M.trace(M.oFils); gl.depthRange(0, 1);   /* cils et sourcils se voient à travers la frange, comme dans un manga */
      /* le trait change un dessin sur deux */
      image++; if (image % 2) { grav = (grav * 16807) % 2147483647; } const cle = vie ? vie.nom : humeur; if (cle !== signeAv) { signeAv = cle; signeT = m.t; } decor(g2, papier.width / 2, papier.height, humeur, force, { ...S, nom }, 5 + (image >> 1) % 4, m.t, vie, signeT); gl.activeTexture(gl.TEXTURE0 + 2); gl.bindTexture(gl.TEXTURE_2D, tF); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, papier); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, W, H); gl.disable(gl.DEPTH_TEST); gl.useProgram(pDessin.p); const u = pDessin.u; lie(u, 'u0', 0, t0); lie(u, 'u1', 1, t1); lie(u, 'uFond', 2, tF); lie(u, 'uBruit', 3, tB); gl.uniform2f(u.uR, W, H); gl.uniform1f(u.uG, (grav % 97) / 97); gl.uniform1f(u.uPx, px); M.trace(M.oEcran); gl.bindVertexArray(null); toile.style.filter = gris ? 'grayscale(1)' : '';
    },
    detruire() { gl.getExtension('WEBGL_lose_context')?.loseContext(); },
  };
}
