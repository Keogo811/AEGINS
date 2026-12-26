/* Style « Figurine » : une petite figurine en pied, en cel-shading (aplats, contour d'encre), posée sur son socle
   devant un décor en pixel art. Modèle entièrement fabriqué ici ; tout le corps joue l'humeur.
   La lune derrière le personnage et le socle rond viennent de Ruins Wrath, le jeu de Keogo. */
import { Fabrique, hasard, T, mix, borne, lisse, add, dot, cross, nz } from './moteur.js';
import { creerDecor } from './decors.js';

const hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255);
/* palette : 0 peau, 1 cheveu, 2 habit, 3 clair, 4 sombre, 5 métal, 6 fleur, 7 chaussure, 8 bas, 9 iris, 10 accent */
const STYLE = {
  alice: { pal: ['#ffe3d3', '#8fcdf5', '#5f9fe0', '#fdfaf2', '#26397c', '#f0c660', '#e8465a', '#2a2540', '#fdfaf2', '#3f86dc', '#26397c'], ombre: [.66, .64, .92], jour: [.98, 1.0, 1.06], rim: [.62, .80, 1.0], encre: '#1a1a3c', L: [-.55, .75, .75] },
  elise: { pal: ['#ffe2cd', '#2c2831', '#cf2a35', '#fff5e4', '#6c1120', '#f2c35c', '#f0303a', '#3a1420', '#4a1a26', '#7c4526', '#8c1626'], ombre: [.74, .52, .74], jour: [1.05, 1.0, .94], rim: [1.0, .62, .38], encre: '#260a1e', L: [.55, .62, .80] },
  gloria: { pal: ['#ffe4cc', '#f3d28c', '#3f435e', '#f6efdf', '#23212f', '#efc258', '#f0a828', '#1c1a26', '#f6efdf', '#d08a1c', '#d99a30'], ombre: [.66, .58, .82], jour: [1.04, 1.0, .95], rim: [1.0, .82, .50], encre: '#1a1226', L: [-.50, .70, .80] },
};
/* les gestes : bras [écart, devant, pli vers l'avant, pli vers l'intérieur] droit puis gauche, buste [penche avant, penche côté, tourne], saut, tremblement */
const POSES = {
  neutre:    { d: [.20, .05, .25, .10], g: [.20, .05, .25, .10], b: [0, 0, 0] },
  joie:      { d: [1.80, .30, .25, -.55], g: [1.80, .30, .25, -.55], b: [-.04, 0, 0], saut: 1 },
  tendresse: { d: [.10, .75, 1.35, .75], g: [.10, .75, 1.35, .75], b: [.04, .07, .10] },
  tristesse: { d: [.06, .30, .30, .25], g: [.06, .30, .30, .25], b: [.15, 0, 0] },
  colere:    { d: [.85, -.10, .10, 1.75], g: [.85, -.10, .10, 1.75], b: [.08, 0, 0], tape: 1 },
  peur:      { d: [.12, .85, 1.75, .55], g: [.12, .85, 1.75, .55], b: [-.08, 0, .12], tremble: 1 },
  surprise:  { d: [1.15, .25, .85, -.60], g: [1.15, .25, .85, -.60], b: [-.10, 0, 0], saut: .5 },
  curiosite: { d: [.15, .95, 1.75, .45], g: [.35, -.35, .30, .50], b: [.14, .10, .22] },
  malice:    { d: [.20, .95, 1.90, .60], g: [.85, -.10, .10, 1.75], b: [0, -.09, -.25] },
  fierte:    { d: [.85, -.10, .10, 1.75], g: [.85, -.10, .10, 1.75], b: [-.10, 0, .10] },
  retrait:   { d: [.10, .60, 1.10, .95], g: [.10, .60, 1.10, .95], b: [.06, 0, -.62] },
  pensive:   { d: [.15, .95, 1.85, .50], g: [.12, .55, 1.15, .95], b: [-.03, .06, .18] },
};

/* les gestes du repos (voir vie.js) : k = avancement, t = secondes ; tour = pirouette, marche = pas sur place */
const LOIN = [.20, .05, .25, .10], GESTES = {
  baille: () => ({ d: [.15, .95, 1.90, .62], g: [2.55, 0, .35, 0], b: [-.10, 0, 0] }),
  etire: (k, t) => ({ d: [2.80, 0, .12, -.05], g: [2.80, 0, .12, -.05], b: [-.12, .07 * Math.sin(t * 2.2), 0] }),
  fredonne: (k, t) => ({ d: [.40, -.45, .20, .55], g: [.40, -.45, .20, .55], b: [0, .09 * Math.sin(t * 3.1), .16 * Math.sin(t * 1.55)] }),
  salue: (k, t) => ({ d: LOIN, g: [2.25, .25, .20, -.35 + .50 * Math.sin(t * 11)], b: [0, .05, .10] }),
  danse: (k, t) => ({ d: [1.45 + .2 * Math.sin(t * 3), 0, .15, -.15], g: [1.45 - .2 * Math.sin(t * 3), 0, .15, -.15], b: [0, .05 * Math.sin(t * 3), 0], tour: Math.PI * 4 * lisse(.10, .88, k), saut: .35 }),
  papillon: (k, t, v) => { const x = v.pap[0], p = lisse(-.7, -.2, x) * (1 - lisse(.5, 1, x)); return { d: x < 0 ? [mix(.2, .75, p), mix(.05, 1.75, p), .25, 0] : LOIN, g: x >= 0 ? [mix(.2, .75, p), mix(.05, 1.75, p), .25, 0] : LOIN, b: [.05, 0, x * .45] }; },
  montre: k => k < .18 ? { d: LOIN, g: LOIN, b: [0, 0, -.35] } : { d: [.18, .95, 2.05, .45], g: [.18, .95, 2.05, .45], b: [-.06, 0, -.20], saut: k < .6 ? .5 : 0 },
  petale: (k, t) => ({ d: [.12, mix(1.9, 1.0, lisse(.2, .7, k)), .55, .65], g: [.12, mix(1.9, 1.0, lisse(.2, .7, k)), .55, .65], b: [mix(-.08, .06, k), 0, 0] }),
  salut: () => ({ long: 1.42, d: [1.55, .42, 0, -2.12], g: [.05, 0, .06, .02], b: [-.08, 0, 0] }),
  marche: (k, t) => ({ d: [.12, .60 * Math.sin(t * 5.5), .45, .05], g: [.12, -.60 * Math.sin(t * 5.5), .45, .05], b: [-.05, 0, 0], marche: 1 }),
  regarde: (k, t) => ({ d: LOIN, g: LOIN, b: [.03, 0, .30 * Math.sin(t * 1.5 - .5)] }),
  somnole: (k, t) => ({ d: [.06, .28, .40, .30], g: [.06, .28, .40, .30], b: [.10 + .02 * Math.sin(t * 1.2), .05 * Math.sin(t * .5), 0] }),
  sursaut: () => ({ d: [1.15, .25, .85, -.60], g: [1.15, .25, .85, -.60], b: [-.10, 0, 0], saut: .8 }),
};

/* ---------- le modèle ---------- */
const ligne = (n, f) => Array.from({ length: n + 1 }, (_, i) => f(i / n));
const HT = 2.40, RT = .66;                                                         /* hauteur et rayon de la tête */
const crane = (th, ph, r = RT) => { const s = Math.sin(th), c = Math.cos(th), bas = lisse(.05, -1, c), av = Math.max(0, Math.cos(ph)); return [Math.sin(ph) * s * r * (1.0 - .20 * bas * av + .045 * Math.exp(-(((c + .30) / .26) ** 2))), c * r * (c < 0 ? .86 + .03 * av * bas : .97), Math.cos(ph) * s * r * (.94 - .06 * bas)]; };
function atelier(F) {
  /* une mèche pleine, effilée, à section ovale ; pts dans le repère de la tête */
  const meche = (pts, l, e, o = {}) => { const n = pts.length - 1, N = 9, g = (u, v) => { const f = v * n, i = Math.min(n - 1, Math.floor(f)), p = add([0, 0, 0], pts[i], 1 - (f - i)), q = add(p, pts[i + 1], f - i), t = nz(add(pts[i + 1], pts[i], -1)), m = nz([q[0], q[1] * .35 + .05, q[2]]), c = nz(cross(m, t)), k = nz(cross(t, c)), w = (o.prof ? o.prof(v) : Math.sin(Math.min(1, v * .72 + .30) * Math.PI) ** .8) * l, a = u * T; return add(add(q, c, Math.cos(a) * w), k, Math.sin(a) * w * e + (o.lift || 0)); }; F.nappe(g, N, o.nv || 14, { mat: o.mat ?? 1, souple: o.souple ?? .5, graine: o.g || 0 }); };
  const boule = (o, r, mat, e = [1, 1, 1], s = 0) => F.nappe((u, v) => { const a = u * T, b = (.001 + v * .998) * Math.PI; return [o[0] + Math.sin(a) * Math.sin(b) * r * e[0], o[1] + Math.cos(b) * r * e[1], o[2] + Math.cos(a) * Math.sin(b) * r * e[2]]; }, 18, 12, { mat, souple: s });
  /* une surface de révolution : P = liste de [rayon, y] */
  const tour = (P, mat, o = {}) => F.nappe((u, v) => { const f = v * (P.length - 1), i = Math.min(P.length - 2, Math.floor(f)), k = lisse(0, 1, f - i) * .5 + (f - i) * .5, r = mix(P[i][0], P[i + 1][0], k), y = mix(P[i][1], P[i + 1][1], k), a = mix(o.a0 ?? 0, o.a1 ?? T, u), pl = o.plis ? 1 + Math.sin(a * o.plis) * (o.amp || .05) * lisse(o.d0 ?? .2, 1, v) : 1; return [Math.sin(a) * (r + (o.e || 0)) * pl, y, Math.cos(a) * (r + (o.e || 0)) * pl * (o.z ?? .86)]; }, o.nu || 48, o.nv || 24, { mat, souple: o.souple || 0, ombre: o.plis ? u => .5 + .5 * Math.sin(mix(o.a0 ?? 0, o.a1 ?? T, u) * o.plis) : () => 1 });
  const noeud = (o, t, mat, n = [0, 0, 1]) => { const z = nz(n), x = nz(cross([0, 1, 0], z)), y = cross(z, x), en = (a, b, c) => add(add(add(o, x, a * t), y, b * t), z, c * t); for (const s of [-1, 1]) { F.nappe((u, v) => { const a = u * T, w = Math.sin(v * Math.PI * .62 + .15); return en(s * (v * 1.05), Math.cos(a) * w * .46 + v * .12, Math.sin(a) * w * .20 + .04); }, 12, 10, { mat }); F.nappe((u, v) => en(s * (.10 + v * .55) + (u - .5) * .34, -v * 1.05, .05 - v * .05), 4, 6, { mat }); } boule(en(0, 0, .10), t * .20, mat); };
  const lycoris = (o, n, t, g = 1) => { const r = hasard(g), z = nz(n), x = nz(cross(z, [0, 1, .2])), y = cross(z, x), d = a => add([x[0] * Math.cos(a), x[1] * Math.cos(a), x[2] * Math.cos(a)], y, Math.sin(a)); for (let i = 0; i < 6; i++) { const q = d(i / 6 * T + .3), pts = ligne(9, k => add(add(o, q, t * (.08 + k * .95) * (1 - .38 * k * k)), z, t * (.55 * Math.sin(k * 2.5) - .30 * k ** 3))); F.ruban(pts, pts.map(() => z), k => t * .30 * Math.sin(Math.min(1, k + .14) * Math.PI) + .004, { mat: 6, bombe: .1, souple: .1 }); } for (let i = 0; i < 7; i++) { const q = d(i / 7 * T + r()); F.cordon(ligne(8, k => add(add(o, q, t * 1.15 * Math.sin(k * 1.4)), z, t * (.15 + k * .9))), k => t * (.028 + (k > .9 ? .05 : 0)), { mat: 6, cotes: 5, souple: .2 }); } };
  return { meche, boule, tour, noeud, lycoris };
}
/* un chemin de mèche : du crâne (th0, ph0) à (th1, ph1), puis dans le vide jusqu'à la pointe */
const coule = (th0, ph0, th1, ph1, pointe, e = .05, n = 14) => ligne(n, k => { const q = Math.min(1, k / .62), p = crane(mix(th0, th1, q), mix(ph0, ph1, lisse(0, 1, q)), RT * (1 + e * (.4 + Math.sin(q * Math.PI * .6)))); if (k <= .62) return p; const f = (k - .62) / .38, a = crane(th1, ph1, RT * (1 + e * 1.35)); return [mix(a[0], pointe[0], f), mix(a[1], pointe[1], f), mix(a[2], pointe[2], f) + Math.sin(f * Math.PI) * .02]; });

const TETES = {
  alice(F, A) {
    for (let i = 0; i < 15; i++) { const ph = mix(1.0, T - 1.0, i / 14), l = [.60, .74, .64][i % 3]; A.meche(coule(.25, ph, 1.75, ph, [Math.sin(ph) * .66, -l, Math.cos(ph) * .60], .13), .17, .42, { g: i }); }
    for (let i = 0; i < 8; i++) { const ph = mix(-.92, .92, i / 7), l = [.02, .10, .04, .13][i % 4] + Math.abs(ph) * .10; A.meche(coule(.18, ph * .5 + .1, 1.10, ph, [Math.sin(ph) * .66, .20 - l, Math.cos(ph) * .69], .12), .125, .42, { g: 20 + i, souple: .25 }); }
    /* les mèches plus longues */
    for (const [ph, l] of [[-1.12, 1.02], [1.15, .96], [2.2, 1.0], [-2.4, .94]]) A.meche(coule(.30, ph, 1.72, ph, [Math.sin(ph) * .70, -l, Math.cos(ph) * .62], .17), .075, .5, { g: ph * 9, souple: .8 });
    F.nappe((u, v) => { const a = mix(-1.62, 1.62, u), p = crane(Math.abs(a), (a < 0 ? -1 : 1) * Math.PI / 2, RT * 1.17); return [p[0], p[1] + .01, p[2] + .10 + (v - .5) * .12]; }, 40, 3, { mat: 4 });
    A.noeud([.34, .74, .20], .26, 4, [.3, .35, 1]);
  },
  elise(F, A) {
    /* la raie à gauche (pour nous, à droite) : tout part de là */
    for (let i = 0; i < 15; i++) { const ph = mix(1.0, T - 1.0, i / 14), l = [.68, .80, .72, .86][i % 4], v = [.05, -.02, .09][i % 3]; A.meche(coule(.25, ph, 1.75, ph, [Math.sin(ph) * (.60 + v), -l, Math.cos(ph) * (.56 + v)], .09), .165, .42, { g: i }); }
    const R = [.16, .10]; for (const [ph1, l, w, d] of [[-1.35, .82, .19, .14], [-1.10, .66, .17, .20], [-.86, .40, .12, .23], [1.32, .84, .18, .15], [1.05, .64, .15, .20], [.82, .34, .09, .22]]) A.meche(coule(.22, .9, 1.42, ph1, [Math.sin(ph1) * .66, -l, Math.cos(ph1) * .62], d), w, .40, { g: ph1 * 9 });
    /* mèches fines sur le front */
    for (const [ph, y, w, x] of [[-.30, .12, .050, -.34], [-.55, -.10, .055, -.56], [.05, .22, .038, -.02], [.62, .02, .045, .60]]) A.meche(coule(.30, .30, 1.08, ph, [x, y, .56], .15), w, .5, { g: ph * 7, souple: .4 });
    A.lycoris([.58, .30, .40], [.75, .25, .7], .24, 3); A.lycoris([.66, .04, .28], [.9, -.1, .5], .15, 5);
  },
  gloria(F, A) {
    const s0 = .10, s1 = 2.7, an = ph => mix(.62, 1.75, Math.pow(borne((ph - s0) / (s1 - s0)), 1.0));
    for (const s of [-1, 1]) {
      for (let i = 0; i < 12; i++) { const ph = mix(.06, 2.9, i / 11), bas = mix(1.12, 1.95, lisse(.5, 1.6, ph)); A.meche(ligne(10, k => crane(mix(bas, an(ph), k), s * (ph + .12 * k), RT * (1.015 + .07 * Math.sin(k * Math.PI)))), .17, .30, { souple: 0, g: i, prof: v => .62 + .38 * Math.sin(v * Math.PI) }); A.meche(ligne(10, k => crane(mix(.04, an(ph), k), s * ph * lisse(0, .5, k), RT * (1.03 + .09 * Math.sin(k * Math.PI)))), .19, .30, { souple: 0, g: i + 30, prof: v => .5 + .5 * Math.sin(v * Math.PI) }); }
      /* l'épi */
      for (let i = 0; i < 15; i++) for (const e of [-1, 1]) { const u0 = (i + (e > 0 ? .5 : 0)) / 15; A.meche(ligne(8, k => { const ph = mix(s0, s1, Math.min(1, u0 + k * .10)), w = .13 * e * Math.cos(k * 1.7); return crane(an(ph) + w, s * ph, RT * (1.10 + .13 * Math.sin((k * .8 + .15) * Math.PI))); }), .062, .75, { souple: 0, g: i * 2 + e }); }
      /* les longues mèches */
      A.meche(ligne(18, k => { const a = crane(mix(.75, 1.45, Math.min(1, k * 2.4)), s * mix(.25, .98, Math.min(1, k * 2.4)), RT * 1.10); const f = lisse(.38, 1, k); return [a[0] + s * (.02 * f + Math.sin(k * 9) * .05 * f), a[1] - f * 1.02, a[2] + f * .06]; }), .080, .5, { souple: .9, g: s * 5, nv: 20 });
      A.meche(ligne(16, k => { const a = crane(mix(.85, 1.5, Math.min(1, k * 2.4)), s * mix(.45, 1.22, Math.min(1, k * 2.4)), RT * 1.09); const f = lisse(.40, 1, k); return [a[0] + s * (.05 * f + Math.sin(k * 8 + 2) * .05 * f), a[1] - f * .72, a[2] + f * .02]; }), .055, .5, { souple: .9, g: s * 7, nv: 18 });
    }
    A.meche(coule(.45, .12, 1.05, -.34, [-.30, .10, .62], .12), .045, .5, { souple: .4 }); A.meche(coule(.45, .12, 1.0, .36, [.36, .16, .60], .12), .035, .5, { souple: .4 });
    A.boule([0, -.42, -.55], .26, 1, [1.15, .9, .8]);
  },
};
const jambe = (F, A, s, chausse, bas, haut) => { A.tour([[.105, .92], [.095, .50], [.080, .16]], bas, { nu: 14, nv: 8, z: 1 }); if (haut) { A.tour([[.118, haut], [.108, .30], [.100, .10]], chausse, { nu: 14, nv: 8, z: 1 }); A.tour([[.128, haut + .02], [.128, haut - .04]], 5, { nu: 14, nv: 2, z: 1 }); } A.boule([0, .075, .055], .125, chausse, [.88, .62, 1.30]); };
const HABITS = {
  alice(P, A) {
    A.corps.tour([[.235, 1.80], [.255, 1.62], [.215, 1.42], [.30, 1.30], [.52, 1.02], [.70, .72]], 2, { plis: 14, amp: .055, d0: .45, nu: 84 }); A.corps.tour([[.66, .80], [.72, .68], [.70, .60]], 3, { plis: 26, amp: .045, d0: 0, nu: 110, nv: 6 });
    A.corps.tour([[.23, 1.36], [.32, 1.27], [.53, 1.01], [.68, .80]], 3, { a0: -.80, a1: .80, e: .025, plis: 14, amp: .05, nu: 44 }); A.corps.tour([[.245, 1.68], [.235, 1.42]], 3, { a0: -.62, a1: .62, e: .02, nu: 20, nv: 8 }); A.corps.tour([[.225, 1.44], [.235, 1.36]], 3, { e: .022, nu: 30, nv: 3 });
    A.corps.noeud([0, 1.40, -.24], .30, 3, [0, 0, -1]); for (const s of [-1, 1]) P.corps.nappe((u, v) => { const a = mix(-.9, 2.3, u), w = Math.sin(u * 40) * .018 * v; return [s * (.17 + v * .16 * Math.sin(u * Math.PI)), 1.44 + .38 * Math.sin(borne(a, 0, 1.57)) - v * .05 * Math.sin(u * Math.PI) + w, Math.cos(a) * .24 + w]; }, 50, 4, { mat: 3 });
    A.corps.tour([[.15, 1.82], [.27, 1.76], [.31, 1.69]], 3, { e: .01, nu: 40, nv: 5 }); A.corps.noeud([0, 1.71, .27], .15, 4); A.corps.boule([0, 1.71, .30], .034, 5);
    for (const s of ['D', 'G']) { A['bras' + s].boule([0, -.05, 0], .165, 2, [1, .92, 1]); A['bras' + s].tour([[.135, -.14], [.105, -.20]], 3, { nu: 16, nv: 3, z: 1 }); A['bras' + s].tour([[.075, -.15], [.068, -.33]], 0, { nu: 12, nv: 4, z: 1 }); A['avant' + s].tour([[.068, .03], [.055, -.24]], 0, { nu: 12, nv: 6, z: 1 }); A['avant' + s].boule([0, -.29, 0], .072, 0, [.85, 1.05, .8]); }
    for (const s of ['D', 'G']) jambe(P['jambe' + s], A['jambe' + s], s, 7, 8);
  },
  elise(P, A) {
    A.corps.tour([[.235, 1.80], [.26, 1.62], [.225, 1.42], [.32, 1.28], [.50, .96], [.62, .56]], 2, { plis: 11, amp: .065, d0: .42, nu: 84 }); A.corps.tour([[.60, .60], [.645, .50]], 5, { plis: 11, amp: .065, d0: -1, nu: 84, nv: 3 }); A.corps.tour([[.60, .52], [.64, .44], [.62, .38]], 3, { plis: 24, amp: .05, d0: 0, nu: 110, nv: 6 });
    A.corps.tour([[.228, 1.46], [.235, 1.37]], 4, { e: .02, nu: 34, nv: 3 }); A.corps.noeud([0, 1.41, -.24], .32, 4, [0, 0, -1]);
    A.corps.tour([[.14, 1.84], [.30, 1.76], [.44, 1.60]], 3, { plis: 15, amp: .06, d0: .1, nu: 100, nv: 10 }); A.corps.tour([[.14, 1.86], [.24, 1.79], [.33, 1.70]], 3, { plis: 13, amp: .06, d0: .1, nu: 90, nv: 8, e: .012 }); A.corps.tour([[.44, 1.605], [.445, 1.585]], 5, { plis: 15, amp: .06, d0: -1, nu: 100, nv: 2 });
    A.corps.noeud([0, 1.72, .30], .17, 4); A.corps.boule([0, 1.72, .335], .038, 5);
    for (const s of ['D', 'G']) { A['bras' + s].boule([0, -.05, 0], .145, 2); A['bras' + s].tour([[.135, -.06], [.105, -.34]], 2, { nu: 16, nv: 6, z: 1 }); A['avant' + s].boule([0, 0, 0], .104, 2); A['avant' + s].tour([[.104, .02], [.118, -.20]], 2, { nu: 16, nv: 6, z: 1 }); A['avant' + s].tour([[.10, -.18], [.135, -.25]], 3, { nu: 44, nv: 4, z: 1, plis: 9, amp: .09, d0: 0 }); A['avant' + s].boule([0, -.29, 0], .072, 0, [.85, 1.05, .8]); }
    for (const s of ['D', 'G']) jambe(P['jambe' + s], A['jambe' + s], s, 7, 8, .36);
  },
  gloria(P, A) {
    A.corps.tour([[.245, 1.82], [.275, 1.62], [.225, 1.40], [.31, 1.26], [.40, .96]], 2, { nu: 60 }); A.corps.tour([[.40, .97], [.405, .92]], 5, { nu: 60, nv: 2 }); A.corps.tour([[.24, 1.24], [.30, .90]], 4, { a0: -.42, a1: .42, e: .115, nu: 12, nv: 8 });
    A.corps.tour([[.228, 1.44], [.232, 1.36]], 10, { e: .02, nu: 34, nv: 3 }); A.corps.boule([0, 1.40, .235], .05, 5, [1, 1, .5]);
    A.corps.tour([[.165, 1.94], [.185, 1.80]], 3, { nu: 30, nv: 4, z: .95 }); A.corps.tour([[.172, 1.945], [.172, 1.925]], 5, { nu: 30, nv: 2, z: .95, e: .012 });
    for (let i = 0; i < 4; i++) for (const s of [-1, 1]) { const y = 1.72 - i * .085, r = [.262, .270, .258, .240][i]; P.corps.cordon(ligne(12, k => { const a = s * k * (.80 - i * .06); return [Math.sin(a) * (r + .012), y + .018 * Math.sin(k * 3), Math.cos(a) * (r + .012) * .87]; }), () => .015, { mat: 5, cotes: 6 }); A.corps.boule([s * Math.sin(.80 - i * .06) * r, y, Math.cos(.80 - i * .06) * r * .88], .024, 5); }
    for (let i = 0; i < 4; i++) A.corps.boule([0, 1.72 - i * .085, .245 - Math.abs(i - 1) * .004], .026, 5);
    P.corps.cordon(ligne(20, k => [mix(-.28, -.02, k), 1.76 - .24 * Math.sin(k * Math.PI) - .05 * k, .17 + .12 * Math.sin(k * 1.9)]), () => .016, { mat: 5, cotes: 6 });
    /* le sabre au côté */
    P.corps.cordon(ligne(18, k => [.36 + k * .22, 1.26 - k * 1.0, -.06 - k * .42 - .10 * Math.sin(k * 3)]), k => .034 * (1 - k * .4), { mat: 4, cotes: 8 }); P.corps.cordon(ligne(6, k => [.33 - k * .03, 1.30 + k * .16, 0]), () => .026, { mat: 5, cotes: 8 }); P.corps.cordon(ligne(10, k => [.33 + .09 * Math.sin(k * 3.1), 1.28 + k * .17, .04]), () => .012, { mat: 5, cotes: 6 });
    for (const s of ['D', 'G']) { A['bras' + s].tour([[.135, .06], [.120, -.10], [.098, -.34]], 2, { nu: 16, nv: 8, z: 1 }); A['bras' + s].boule([0, .055, 0], .165, 4, [1, .30, 1]); A['bras' + s].tour([[.168, .062], [.172, .035]], 5, { nu: 24, nv: 2, z: 1 }); A['bras' + s].tour([[.166, .04], [.170, -.075]], 5, { nu: 80, nv: 3, z: 1, plis: 22, amp: .035, d0: -1 }); A['avant' + s].boule([0, 0, 0], .096, 2); A['avant' + s].tour([[.096, .02], [.090, -.16]], 2, { nu: 16, nv: 5, z: 1 }); A['avant' + s].tour([[.104, -.15], [.108, -.24]], 3, { nu: 18, nv: 3, z: 1 }); A['avant' + s].tour([[.108, -.145], [.108, -.165]], 5, { nu: 18, nv: 2, z: 1, e: .004 }); A['avant' + s].boule([0, -.29, 0], .076, 3, [.85, 1.05, .8]); }
    for (const s of ['D', 'G']) jambe(P['jambe' + s], A['jambe' + s], s, 7, 8, .52);
  },
};

/* ---------- les nuanceurs ---------- */
const VS = `#version 300 es
precision highp float; uniform mat4 uVP, uM, uS; uniform vec3 uBal; uniform float uT, uVent, uTrait; layout(location=0) in vec3 aP; layout(location=1) in vec3 aN; layout(location=5) in vec4 aS; layout(location=6) in vec2 aU; out vec3 vN, vL, vP; out vec4 vS, vO; out vec2 vU;
void main(){ float s = aS.y; vec3 p = aP + uBal * s + vec3(sin(uT * 1.6 + aS.x + aP.y * 3.), 0., cos(uT * 1.3 + aS.x)) * s * (.006 + .035 * uVent); vec4 w = uM * vec4(p, 1.); vec3 n = normalize(mat3(uM) * aN); vN = n; vL = aP; vP = w.xyz; vS = aS; vU = aU; vO = uS * w; gl_Position = uVP * w;
  if (uTrait > 0.) { vec2 d = (uVP * vec4(n, 0.)).xy; gl_Position.xy += normalize(d + 1e-5) * uTrait * gl_Position.w; gl_Position.z += .0075 * gl_Position.w; } }`;
const FS_ENCRE = `#version 300 es
precision mediump float; uniform vec3 uEncre; out vec4 o; void main(){ o = vec4(uEncre, 1.); }`;
const FS_NOIR = `#version 300 es
precision mediump float; void main(){}`;
const FS = `#version 300 es
precision highp float; precision highp sampler2DShadow; uniform sampler2DShadow uOmbre; uniform vec3 uPal[11], uOmb, uJour, uRim, uL, uEncre; uniform float uTete, uA; uniform vec4 uOeil, uSourcil, uBouche; uniform vec2 uReg; uniform float uJoue, uRire; in vec3 vN, vL, vP; in vec4 vS, vO; in vec2 vU; out vec4 o;
float seg(vec2 p, vec2 a, vec2 b){ vec2 q = p - a, d = b - a; return length(q - d * clamp(dot(q, d) / dot(d, d), 0., 1.)); }
/* une courbe : y = y0 + c·x² entre -l et l */
float arc(vec2 p, float l, float c){ float x = clamp(p.x, -l, l); return length(vec2(p.x - x, (p.y - c * (x * x / (l * l) - 1.)) * .9)); }
void main(){ int i = int(vS.z + .5); vec3 n = normalize(vN), v = normalize(vec3(0., 1.6, 9.) - vP); if (dot(n, v) < 0.) n = -n; vec3 c = uPal[i]; vec3 q = vO.xyz * .5 + .5; float s = 0.; for (int k = 0; k < 4; k++) s += texture(uOmbre, vec3(q.xy + .0011 * vec2(float(k & 1) - .5, float(k >> 1) - .5), q.z - .006)); s *= .25;
  float a = fwidth(vL.x) + fwidth(vL.y) + 1e-4, d = dot(n, uL); bool tete = uTete > .5 && i == 0;
  if (tete) { vec3 m = normalize(vec3(vL.x * .8, vL.y * .45 + .15, .75)); d = dot(normalize(mix(n, m, .72)), uL); s = mix(1., s, smoothstep(-.02, .12, vL.y)); }   /* le visage reste clair : seule la frange y porte une ombre */
  float t = smoothstep(.02, .06, d) * smoothstep(.45, .55, s); if (i == 3 || i == 2) t = min(t, 1. - .55 * smoothstep(.30, .22, vS.w));
  if (tete && vL.z > 0.) { vec2 p = vL.xy / ${RT}; float e = a / ${RT} * .8;
    float jo = smoothstep(.17, .05, length(vec2((abs(p.x) - .56) * 1.0, (p.y + .335) * 1.7))); c = mix(c, vec3(1., .56, .54), jo * (.28 + uJoue * .55));
    float na = length((p - vec2(0., -.255)) * vec2(1., 1.6)); c = mix(c, c * vec3(.86, .62, .60), smoothstep(.028 + e, .028 - e, na) * .8);
    for (int k = 0; k < 2; k++) { float sg = k == 0 ? -1. : 1., ouv = k == 0 ? uOeil.x : uOeil.y; vec2 z = p - vec2(sg * .335, -.120); z.x *= sg; vec2 g = vec2(uReg.x * sg, uReg.y) * vec2(.035, .03);
      float H = .205 * ouv, W = .150, y = z.y + (1. - ouv) * .05; vec2 el = vec2(z.x / W, y / max(H, .012)); float r = length(vec2(el.x, el.y * mix(1., .92, step(0., el.y)))), er = e / max(.03, min(W, H));
      if (ouv > .16) { float dans = smoothstep(1. + er, 1. - er, r); vec3 oe = mix(vec3(1.), uPal[9] * vec3(.55, .55, .75) + .40, smoothstep(.25, 1., el.y) * .45); vec2 ir = (z - g) - vec2(-.008, -.012 - (1. - ouv) * .03); float R = length(ir / vec2(.118, .165)); er = e / .118; vec3 ic = mix(uPal[9] * 1.35 + .12, uPal[9] * .42, smoothstep(-.10, .11, ir.y)); ic = mix(ic, uPal[9] * .22, smoothstep(.80, .98, R)); ic = mix(ic, uEncre * .6, smoothstep(.50 + er, .50 - er, length(ir / vec2(.105, .150)))); ic = mix(ic, uPal[9] * 1.7 + .2, smoothstep(.42, .30, length((ir - vec2(0., -.085)) / vec2(.11, .10))) * .75);
        oe = mix(oe, ic, smoothstep(1. + er, 1. - er, R)); oe = mix(oe, vec3(1.), smoothstep(.034 + e, .034 - e, length((z - g) - vec2(-.040 * sg, .065)))); oe = mix(oe, vec3(1.), smoothstep(.017 + e, .017 - e, length((z - g) - vec2(.045 * sg, -.075)))); c = mix(c, oe, dans);
        /* la paupière, un trait plein, et un cil au coin */
        float cil = abs(r - 1.02) * min(W, H + .02), ep = mix(.010, .034, smoothstep(-.7, .6, el.x)) * step(-.02, y + .02); c = mix(c, uEncre, smoothstep(ep + e, ep - e, cil) * step(0., y)); c = mix(c, uEncre, smoothstep(.016 + e, .016 - e, seg(z, vec2(W * .93, H * .30 - (1. - ouv) * .05), vec2(W * 1.32, H * .62 - (1. - ouv) * .04)))); c = mix(c, c * vec3(.80, .55, .55), smoothstep(.006 + e, .006 - e, abs(r - 1.) * min(W, H)) * step(y, -H * .4) * .6); }
      else c = mix(c, uEncre, smoothstep(.017 + e, .017 - e, arc(z - vec2(0., -.03), W * 1.02, mix(.045, -.075, uRire))));
      /* le sourcil */
      vec2 b = p - vec2(sg * .335, .205 + uSourcil.z + (k == 0 ? uSourcil.x : uSourcil.y)); b.x *= sg; float an = uSourcil.w; b.y -= -an * (b.x + .02) ; c = mix(c, mix(uEncre, uPal[1] * .45, .5), smoothstep(.017 + e, .017 - e, arc(b, .125, -.028)) ); }
    /* la bouche : un trait fin, ou un petit rond quand elle parle */
    vec2 b = p - vec2(0., -.455); float ou = uBouche.y; if (ou > .06) { vec2 f = vec2(b.x / (uBouche.z), (b.y + ou * .02) / (.02 + ou * .115)); float r = length(vec2(f.x, f.y + uBouche.x * .55 * (1. - f.x * f.x))), er = e / .05; c = mix(c, vec3(.42, .10, .14), smoothstep(1. + er, 1. - er, r)); c = mix(c, vec3(.92, .46, .46), smoothstep(1. + er, 1. - er, r) * smoothstep(-.25, -.45, f.y)); c = mix(c, uEncre, smoothstep(.010 + e, .010 - e, abs(r - 1.) * .05)); }
    else c = mix(c, uEncre * .9 + vec3(.18, .02, .03), smoothstep(.0105 + e, .0105 - e, arc(b, uBouche.z, uBouche.x * .055)));
  }
  vec3 om = tete ? mix(uOmb, vec3(1., .93, .93), .38) : uOmb; vec3 r = c * mix(om, uJour, t);
  if (i == 1) { float b = dot(n, normalize(uL + vec3(0., .55, .9))); r = mix(r, mix(c, uRim * .75 + .25, .34) * uJour, smoothstep(.935, .945, b + .030 * sin(vU.x * 25. + vS.x * 3.)) * t * .9); }
  if (i == 5) { float b = dot(reflect(-v, n), uL); r = mix(r, vec3(1., .96, .78), smoothstep(.60, .66, b)); r = mix(r, c * vec3(.62, .42, .30), smoothstep(-.25, -.35, dot(n, uL))); }
  if (i == 7 || i == 4) r += vec3(.10, .10, .14) * smoothstep(.80, .84, dot(reflect(-v, n), uL));
  float f = 1. - max(0., dot(n, v)); r = mix(r, uRim * (.35 + .75 * dot(c, vec3(.33))) + c * .35, smoothstep(.62, .68, f) * smoothstep(-.15, .25, n.x * sign(-uL.x) + n.y * .4) * .75);
  o = vec4(r, 1.); }`;
const VS_FOND = `#version 300 es
layout(location=0) in vec3 aP; void main(){ gl_Position = vec4(aP.xy, .9999, 1.); }`;
const FS_FOND = `#version 300 es
precision highp float; uniform sampler2D uI; uniform int uP, uB; uniform ivec2 uN; out vec4 o; void main(){ ivec2 q = clamp(ivec2(gl_FragCoord.xy) / uP, ivec2(0), uN - 1); vec4 c = texelFetch(uI, ivec2(q.x, uN.y - 1 - q.y + uB * uN.y), 0); if (uB > 0 && c.a < .5) discard; o = vec4(c.rgb, 1.); }`;
/* le socle */
const FS_SOCLE = `#version 300 es
precision highp float; precision highp sampler2DShadow; uniform sampler2DShadow uOmbre; uniform vec3 uOmb, uRim, uA, uB, uC; uniform int uG; in vec3 vN, vL, vP; in vec4 vS, vO; in vec2 vU; out vec4 o; void main(){ vec3 c = uA; float r = length(vL.xz), e = fwidth(r) * 1.2; if (vL.y > -.001) { if (uG == 0) { vec2 k = floor(vL.xz * 4.6 + 100.); c = mod(k.x + k.y, 2.) > .5 ? uB : uA; } float g = atan(vL.z, vL.x); if (uG == 1) { float p = abs(fract(g / 6.2832 * 6.) - .5) * 2., q = .30 + .42 * pow(1. - p, 1.6); c = mix(c, uB, smoothstep(q + e, q - e, r) * step(.10, r)); } if (uG == 2) { float p = abs(fract(g / 6.2832 * 8.) - .5) * 2.; float q = .26 + .52 * (1. - p); c = mix(c, uB, smoothstep(q + e, q - e, r)); c = mix(c, uA, smoothstep(q * .72 + e, q * .72 - e, r)); } c = mix(c, uC, smoothstep(.022 + e, .022 - e, abs(r - .90))); vec3 q = vO.xyz * .5 + .5; float s = 0.; for (int k = 0; k < 4; k++) s += texture(uOmbre, vec3(q.xy + .002 * vec2(float(k & 1) - .5, float(k >> 1) - .5), q.z - .004)); c *= mix(uOmb * .72, vec3(1.), smoothstep(.4, .6, s * .25)); } else { c = uA * .62; c = mix(c, uC, smoothstep(.02, .0, abs(vL.y + .05) - .012)); c = mix(c, uRim, smoothstep(.75, .95, abs(normalize(vN).x)) * .5); } o = vec4(c, 1.); }`;

/* ---------- petites matrices 4×4 (colonnes) ---------- */
const mul = (A, B) => { const o = new Float32Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) o[c * 4 + r] = A[r] * B[c * 4] + A[4 + r] * B[c * 4 + 1] + A[8 + r] * B[c * 4 + 2] + A[12 + r] * B[c * 4 + 3]; return o; };
const tr = (x, y, z) => new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, x, y, z, 1]), rx = a => { const c = Math.cos(a), s = Math.sin(a); return new Float32Array([1, 0, 0, 0, 0, c, s, 0, 0, -s, c, 0, 0, 0, 0, 1]); }, ry = a => { const c = Math.cos(a), s = Math.sin(a); return new Float32Array([c, 0, -s, 0, 0, 1, 0, 0, s, 0, c, 0, 0, 0, 0, 1]); }, rz = a => { const c = Math.cos(a), s = Math.sin(a); return new Float32Array([c, s, 0, 0, -s, c, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]); };
const chaine = (...M) => M.reduce(mul);

export async function creerFigurine(toile, entite, { dprMax = () => 2 } = {}) {
  const nom = STYLE[entite] ? entite : 'alice', S = STYLE[nom], gris = !STYLE[entite], gl = toile.getContext('webgl2', { antialias: true, alpha: false, powerPreference: 'low-power' }); if (!gl) throw Error('WebGL2 absent');
  const prog = (vs, fs) => { const p = gl.createProgram(); for (const [t, s] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) { const h = gl.createShader(t); gl.shaderSource(h, s); gl.compileShader(h); if (!gl.getShaderParameter(h, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(h)); gl.attachShader(p, h); } gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(p)); const u = {}; for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i++) { const n = gl.getActiveUniform(p, i).name.replace('[0]', ''); u[n] = gl.getUniformLocation(p, n); } return { p, u }; };
  const pT = prog(VS, FS), pE = prog(VS, FS_ENCRE), pN = prog(VS, FS_NOIR), pF = prog(VS_FOND, FS_FOND), pS = prog(VS, FS_SOCLE);
  const objet = g => { const v = gl.createVertexArray(); gl.bindVertexArray(v); for (const [l, d, k] of [[0, g.P, 3], [1, g.N, 3], [5, g.S, 4], [6, g.U, 2]]) { gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, d, gl.STATIC_DRAW); gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, k, gl.FLOAT, false, 0, 0); } gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, g.I, gl.STATIC_DRAW); gl.bindVertexArray(null); return { v, n: g.I.length }; }, trace = o => { gl.bindVertexArray(o.v); gl.drawElements(gl.TRIANGLES, o.n, gl.UNSIGNED_INT, 0); };
  /* les pièces, chacune attachée à un os */
  const OS = ['corps', 'tete', 'brasD', 'brasG', 'avantD', 'avantG', 'jambeD', 'jambeG'], P = {}, A = {}; for (const o of OS) { P[o] = Fabrique(); A[o] = atelier(P[o]); }
  P.tete.nappe((u, v) => crane(.001 + v * 3.139, u * T), 56, 40, { mat: 0 }); for (const s of [-1, 1]) A.tete.boule([s * RT * .99, -.10, .02], .10, 0, [.5, 1.1, .8]);
  P.tete.nappe((u, v) => { const ph = mix(1.05, T - 1.05, u); return crane(v * 1.95, ph, RT * 1.045); }, 50, 20, { mat: 1 }); P.tete.nappe((u, v) => crane(v * .98, mix(-1.1, 1.1, u), RT * 1.045), 24, 12, { mat: 1 }); A.corps.tour([[.10, 2.0], [.10, 1.78]], 0, { nu: 12, nv: 3, z: 1 });
  TETES[nom](P.tete, A.tete); HABITS[nom](P, A); const O = {}; for (const o of OS) O[o] = objet(P[o].fin());
  const Fs = Fabrique(), As = atelier(Fs); Fs.nappe((u, v) => [Math.sin(u * T) * v, 0, Math.cos(u * T) * v], 64, 6, { mat: 0 }); As.tour([[1, 0], [1.02, -.03], [1.0, -.12]], 0, { nu: 64, nv: 6, z: 1 }); const oS = objet(Fs.fin()), oE = objet({ P: new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), N: new Float32Array(9), S: new Float32Array(12), U: new Float32Array(6), I: new Uint32Array([0, 1, 2]) });
  /* ombres portées */
  const NO = 2048, tO = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tO); gl.texImage2D(gl.TEXTURE_2D, 0, gl.DEPTH_COMPONENT24, NO, NO, 0, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT, null); for (const [a, b] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, a, b);
  const fO = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, fO); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, tO, 0); gl.drawBuffers([gl.NONE]);
  const L = nz(S.L), z = L, x = nz(cross([0, 1, 0], z)), y = cross(z, x), CO = [0, 1.5, 0], e = 2.1, pr = 4, MS = new Float32Array([x[0] / e, y[0] / e, -z[0] / pr, 0, x[1] / e, y[1] / e, -z[1] / pr, 0, x[2] / e, y[2] / e, -z[2] / pr, 0, -dot(x, CO) / e, -dot(y, CO) / e, dot(z, CO) / pr, 1]);
  const tF = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tF); for (const [a, b] of [[gl.TEXTURE_MIN_FILTER, gl.NEAREST], [gl.TEXTURE_MAG_FILTER, gl.NEAREST], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, a, b);
  let W = 0, H = 0, PX = 2, w = 0, h = 0, decor = null, tDecor = 9, nPose = 0; const pose = [...POSES.neutre.d, ...POSES.neutre.g, ...POSES.neutre.b], vit = pose.map(() => 0), bal = [0, 0, 0], vb = [0, 0, 0]; let tAv = [0, 0], saut = 0, tape = 0, trem = 0, depuis = 9, humAv = '', pas = 0, allonge = 1;
  const cadre = () => { const d = Math.min(devicePixelRatio || 1, dprMax()), a = Math.round(toile.clientWidth * d), b = Math.round(toile.clientHeight * d); if (!a || !b || (a === W && b === H)) return; W = toile.width = a; H = toile.height = b; PX = Math.max(1, Math.round(Math.min(a, b * 1.15) / 330)); w = Math.ceil(W / PX); h = Math.ceil(H / PX); decor = creerDecor(nom, w, h); tDecor = 9; };
  const lie = (u, n, i, t) => { if (!u[n]) return; gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, t); gl.uniform1i(u[n], i); };
  return {
    dessiner(m, dt, humeur = 'neutre', force = 0, vie = null) {
      cadre(); if (!W) return; dt = Math.min(dt, .1); const N0 = POSES.neutre, gs = vie && humeur === 'neutre' && GESTES[vie.nom], Q = gs ? gs(vie.k, vie.t, vie) : POSES[humeur] || N0, f = gs ? vie.f : humeur === 'neutre' ? 0 : borne(force * 1.25), t = m.t; pas += ((gs && Q.marche || 0) * f - pas) * (1 - Math.exp(-dt * 6)); allonge += (1 + ((gs && Q.long || 1) - 1) * f - allonge) * (1 - Math.exp(-dt * 8)); if (humeur !== humAv) { humAv = humeur; depuis = 0; } depuis += dt;
      /* le corps va vers la pose, avec un ressort un peu élastique */
      const but = [...Q.d.map((v, i) => mix(N0.d[i], v, f)), ...Q.g.map((v, i) => mix(N0.g[i], v, f)), ...Q.b.map(v => v * f)]; for (let r = dt; r > 0; r -= .008) { const p = Math.min(r, .008); for (let i = 0; i < but.length; i++) { vit[i] += (62 * (but[i] - pose[i]) - 10.5 * vit[i]) * p; pose[i] += vit[i] * p; } }
      const k = 1 - Math.exp(-dt * 5); saut += ((Q.saut || 0) * f * (humeur === 'surprise' ? Math.exp(-depuis * 2.2) : 1) - saut) * k; tape += ((Q.tape || 0) * f - tape) * k; trem += ((Q.tremble || 0) * f - trem) * k;
      const rythme = t * 5.2, bond = Math.abs(Math.sin(rythme)) * .13 * saut, ecrase = 1 - .045 * saut * Math.cos(rythme * 2) + .010 * m.souffle, agite = Math.sin(rythme) * saut, tt = Math.sin(t * 43) * .012 * trem;
      const [de, da, dp, di, ge, ga, gp, gi, bx, bz, by] = pose, lac = Math.sin(t * .9) * .015, corps = chaine(tr(tt, bond, 0), ry(by + (Q.tour || 0) + m.tourne * .35 + lac * 2), rz(bz + lac), new Float32Array([1, 0, 0, 0, 0, ecrase, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1])), haut = chaine(corps, tr(0, 1.35, 0), rx(bx), tr(0, -1.35, 0));
      const tete = chaine(haut, tr(0, 1.88, 0), ry(m.tourne * 1.1 - by * .45), rz(-m.penche * 1.25 - agite * .05), rx(m.hoche * 1.2), tr(0, HT - 1.88, 0)), M = { corps: haut, tete };
      for (const [s, E, Av, Pl, In, c] of [[-1, de, da, dp, di, 'D'], [1, ge, ga, gp, gi, 'G']]) { const al = s < 0 ? allonge : 1, ech = new Float32Array([1, 0, 0, 0, 0, al, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]), nu = chaine(haut, tr(s * .285, 1.68, 0), rz(s * (E + agite * .22 * s + .02 * m.souffle)), rx(-Av)), ep = mul(nu, ech); M['bras' + c] = ep; M['avant' + c] = chaine(nu, tr(0, -.34 * al, 0), rz(-s * In), rx(-Pl), ech); const pied = s < 0 ? Math.max(0, Math.sin(t * 9)) * tape : 0, leve = pas ? Math.max(0, Math.sin((vie?.t || 0) * 5.5) * s) * pas : 0; M['jambe' + c] = chaine(corps, tr(s * .135, .0, 0), tr(0, .85, 0), rx(-leve * .75), tr(0, -.85, 0), rx(-pied * .35), tr(0, pied * .06, 0)); }
      /* les cheveux ont de l'inertie */
      const mv = [-(m.tourne - tAv[0]) * 5 - agite * .10, -bond * .9 + (saut > .05 ? .06 : 0), m.hoche * .3]; tAv = [m.tourne, m.hoche]; for (let i = 0; i < 3; i++) { vb[i] += (50 * (mv[i] - bal[i]) - 7 * vb[i]) * Math.min(dt, .03); bal[i] += vb[i] * Math.min(dt, .03); } const ps = m.penche * 1.25; const B = [borne(bal[0], -.25, .25) - Math.sin(-ps) * .25, borne(bal[1], -.2, .2), borne(bal[2], -.2, .2)];
      /* la caméra : du haut de la bulle au socle */
      const as = W / H, demi = Math.max(1.92, 1.42 / as), z0 = 10, fo = z0 / demi, n = 4, Fz = 18, inc = .10, cy = 1.60, VP = mul(new Float32Array([fo / as, 0, 0, 0, 0, fo, 0, 0, 0, 0, -(Fz + n) / (Fz - n), -1, 0, 0, -2 * Fz * n / (Fz - n), 0]), chaine(tr(0, 0, -z0), rx(inc), tr(0, -cy, 0)));
      const os = (u, o) => { gl.uniformMatrix4fv(u.uM, false, M[o]); gl.uniform3fv(u.uBal, o === 'tete' ? B : [0, 0, 0]); if (u.uTete) gl.uniform1f(u.uTete, o === 'tete' ? 1 : 0); }, commun = (P, vp, trait) => { gl.useProgram(P.p); const u = P.u; gl.uniformMatrix4fv(u.uVP, false, vp); if (u.uS) gl.uniformMatrix4fv(u.uS, false, MS); gl.uniform1f(u.uT, t); gl.uniform1f(u.uVent, m.vent); gl.uniform1f(u.uTrait, trait); return u; };
      gl.enable(gl.DEPTH_TEST); gl.disable(gl.BLEND); gl.disable(gl.CULL_FACE); gl.depthMask(true); gl.bindFramebuffer(gl.FRAMEBUFFER, fO); gl.viewport(0, 0, NO, NO); gl.clear(gl.DEPTH_BUFFER_BIT); let u = commun(pN, MS, 0); for (const o of OS) { os(u, o); trace(O[o]); }
      gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, W, H); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      /* le décor reste en gros pixels, à douze images par seconde */
      tDecor += dt; if (tDecor > 1 / 12) { tDecor = 0; gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, tF); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, decor(t, humeur, force, vie)); }
      const fond = b => { gl.useProgram(pF.p); lie(pF.u, 'uI', 2, tF); gl.uniform1i(pF.u.uP, PX); gl.uniform1i(pF.u.uB, b); gl.uniform2i(pF.u.uN, w, h); gl.disable(gl.DEPTH_TEST); trace(oE); gl.enable(gl.DEPTH_TEST); }; fond(0);
      u = commun(pS, VP, 0); gl.uniformMatrix4fv(u.uM, false, tr(0, 0, 0)); gl.uniform3f(u.uBal, 0, 0, 0); lie(u, 'uOmbre', 1, tO); const so = { alice: ['#1d2248', '#e8ecf6', '#efc660', 0], elise: ['#2a0d1c', '#c8202e', '#f2c35c', 1], gloria: ['#191722', '#c98f2c', '#efc258', 2] }[nom]; gl.uniform3fv(u.uA, hex(so[0])); gl.uniform3fv(u.uB, hex(so[1])); gl.uniform3fv(u.uC, hex(so[2])); gl.uniform1i(u.uG, so[3]); gl.uniform3fv(u.uOmb, S.ombre); gl.uniform3fv(u.uRim, S.rim); trace(oS);
      u = commun(pE, VP, 2.1 * Math.max(1, H / 620) / H * 2); gl.uniform3fv(u.uEncre, hex(S.encre)); for (const o of OS) { os(u, o); trace(O[o]); } gl.uniformMatrix4fv(u.uM, false, tr(0, 0, 0)); trace(oS);
      u = commun(pT, VP, 0); lie(u, 'uOmbre', 1, tO); gl.uniform3fv(u.uPal, S.pal.flatMap(hex)); gl.uniform3fv(u.uOmb, S.ombre); gl.uniform3fv(u.uJour, S.jour); gl.uniform3fv(u.uRim, S.rim); gl.uniform3fv(u.uL, L); gl.uniform3fv(u.uEncre, hex(S.encre));
      const ou = borne(.90 + m.ecarquille * .16 - m.plisse * .30) * (1 - borne(m.clin * 1.12)); gl.uniform4f(u.uOeil, ou, ou, 0, 0); gl.uniform4f(u.uSourcil, m.sourcilD * .07, m.sourcilG * .07, -m.sourcilBas * .055, m.sourcilInt * .30 - m.sourcilBas * .38); gl.uniform4f(u.uBouche, m.sourire * 1.25 - m.triste * 1.2 + (nom === 'gloria' ? -.10 : .10), borne(m.ouvre * 1.1), .085 + m.sourire * .05 - m.rond * .035 - m.pince * .02, 0); gl.uniform2f(u.uReg, m.regardX, m.regardY); gl.uniform1f(u.uJoue, m.joue); gl.uniform1f(u.uRire, borne(m.sourire * 1.4)); for (const o of OS) { os(u, o); trace(O[o]); }
      fond(1); gl.bindVertexArray(null); toile.style.filter = gris ? 'grayscale(1)' : '';
    },
    detruire() { gl.getExtension('WEBGL_lose_context')?.loseContext(); },
  };
}
