/* Chevelures et tenues des trois entités. Partagé par les styles « Gravure » et « Manga ».
   Alice : carré court bleu ciel, robe et tablier du pays des merveilles, en plus habillé.
   Elise : cheveux longs, lisses et lâchés ; robe de velours rouge, souple, à col de dentelle.
   Gloria : tresse en couronne, mèches échappées ; uniforme d'officier de hussards (XIXe siècle). */
import { T, mix, borne, lisse, add, dot, cross, nz, hasard } from './moteur.js';

/* ---------- les cheveux : des mèches qui suivent le crâne, puis tombent ---------- */
function coiffeur(F, V, graine) {
  const r = hasard(graine), c = V.crane, C = [0, .28, .30], E = [c[3] * 1.02, c[4] - .28 + .02, (c[5] - c[2]) / 2 - .02];
  const surf = p => Math.hypot((p[0] - C[0]) / E[0], (p[1] - C[1]) / E[1], (p[2] - C[2]) / E[2]);
  const norm = p => nz([(p[0] - C[0]) / E[0] ** 2, (p[1] - C[1]) / E[1] ** 2, (p[2] - C[2]) / E[2] ** 2]);
  const poser = (p, h) => { const k = surf(p); return k < 1 + h ? add(C, add(p, C, -1), (1 + h) / k) : p; };
  const point = (th, ph, h = 0) => [C[0] + E[0] * (1 + h) * Math.sin(th) * Math.sin(ph), C[1] + E[1] * (1 + h) * Math.cos(th), C[2] + E[2] * (1 + h) * Math.sin(th) * Math.cos(ph)];
  /* le cou et les épaules repoussent les mèches */
  const corps = (p, e) => { if (p[1] > -1.0) return p; const x = borne(p[0], -1.35, 1.35), y = -2.04 + .42 * lisse(.95, .25, Math.abs(x)), z = V.cou[2] + .12, dx = p[0] - x, dy = p[1] - y, dz = (p[2] - z) * .92, q = Math.hypot(dx, dy, dz), R = .44 + e; if (q < R && p[1] > -2.2) { const k = R / (q || 1); return [x + dx * k, y + dy * k, z + dz * k / .92]; } if (p[1] <= -2.2) { const l = Math.hypot(p[0] / 1.22, (p[2] - z) / .80); if (l < 1 + e) { const k = (1 + e) / (l || 1); return [p[0] * k, p[1], z + (p[2] - z) * k]; } } return p; };
  const meche = (p, dir, L, o) => {
    const n = o.n || 20, pts = [], nor = [], pas = L / n; let d = nz(dir);
    for (let i = 0; i <= n; i++) {
      const k = i / n, N0 = norm(p), libre = lisse(.05, -.70, p[1]); pts.push(p); nor.push(nz([N0[0], N0[1] * (1 - libre), N0[2]])); if (o.coupe !== undefined && p[1] < o.coupe && i > 2) break;
      d = nz(add(d, o.champ(p, k, N0), o.vif ?? .55)); const h = dot(d, N0); if (surf(p) < 1.05 + o.h && h < 0) d = nz(add(d, N0, -h));
      p = corps(poser(add(p, d, pas), o.h), o.e ?? .03);
    }
    F.ruban(pts, nor, o.larg, { graine: o.g ?? r() * 50, souple: o.souple ?? 1, mat: o.mat || 0, bombe: o.bombe ?? .14, ombre: o.ombre || (() => 1) }); return pts;
  };
  const nappe = (n, th0, th1, ph0, ph1, f) => { for (let i = 0; i < n; i++) { const u = (i + .5 + (r() - .5) * .7) / n, q = f(mix(ph0, ph1, u), mix(th0, th1, r()), u); if (q) meche(q.p || point(mix(th0, th1, r()), mix(ph0, ph1, u)), q.dir, q.L, q); } };
  /* quelques cheveux fous : sans eux, une coiffure a l'air d'un casque */
  const fous = (n, h, L, champ) => { for (let i = 0; i < n; i++) { const ph = r() * T, p = point(.25 + r() * 1.15, ph, h); if (Math.cos(ph) > .72 && p[1] < .75) continue; meche(p, [Math.sin(ph) + (r() - .5) * .8, (r() - .3) * .8, Math.cos(ph) + (r() - .5) * .6], L * (.5 + r()), { h, larg: k => .016 * (1 - k * .6), souple: 1.3, mat: .3, champ: champ || ((p, k) => [Math.sin(ph) * .4, -.6 + (r() - .5) * .8, Math.cos(ph) * .3]) }); } };
  return { r, C, E, surf, norm, point, poser, meche, nappe, fous, corps };
}
const eff = w => k => w * (k < .1 ? mix(.6, 1, k / .1) : 1) * Math.pow(Math.max(0, 1 - Math.pow(k, 3.2)), .55) + .003;

/* Lycoris : six pétales qui se retournent, de longues étamines. */
function lycoris(F, o, n0, taille, r) {
  const n = nz(n0), a = nz(cross(n, [0, 1, .2])), b = cross(n, a), rayon = g => add([a[0] * Math.cos(g), a[1] * Math.cos(g), a[2] * Math.cos(g)], b, Math.sin(g));
  for (let i = 0; i < 7; i++) { const d = rayon(i / 7 * T + r() * .2), pts = [], nor = []; for (let j = 0; j <= 14; j++) { const k = j / 14, e = taille * (.10 + k * .92), l = taille * (.42 * Math.sin(k * 2.5) - .34 * k * k * k), on = Math.sin(k * 14 + i) * taille * .022; pts.push(add(add(add(o, d, e * (1 - .35 * k * k)), n, l), cross(n, d), on)); nor.push(nz(add(n, d, -.4 + k * 1.4))); } F.ruban(pts, nor, k => taille * .20 * Math.sin(Math.min(1, k * 1.12 + .10) * Math.PI) ** .7 + .003, { graine: i * 7, souple: .10, mat: 5, bombe: -.12, ombre: k => .45 + .55 * lisse(0, .4, k) }); }
  for (let i = 0; i < 9; i++) { const d = rayon(i / 9 * T + r() * .3), pts = []; for (let j = 0; j <= 12; j++) { const k = j / 12; pts.push(add(add(o, d, taille * (1.05 * Math.sin(k * 1.45))), n, taille * (.15 + k * .50 + .50 * k * k))); } F.cordon(pts, k => taille * (.014 + (k > .93 ? .022 : 0)), { graine: i, souple: .22, mat: 6, cotes: 5 }); }
}
/* un nœud : deux boucles, deux pans, un cœur */
function noeud(F, o, n0, t, { mat = 7, pans = 1.5, tombe = [0, -1, 0], haut = [0, 1, 0], larg = .62 } = {}) {
  const n = nz(n0), x = nz(cross(haut, n)), y = cross(n, x), en = (a, b, c) => add(add(add(o, x, a * t), y, b * t), n, c * t);
  for (const s of [-1, 1]) {
    F.nappe((u, v) => { const g = u * T, l = (1 - Math.cos(g)) / 2, e = larg * (.22 + .78 * Math.sin(Math.min(1, l * 1.05) * Math.PI * .5)) * (1 + .10 * Math.sin(v * 9 + l * 4)); return en(s * (l * 1.08 + .04), (v - .5) * e * 1.25 + .14 * l + .03 * Math.sin(l * 7), Math.sin(g) * .20 * Math.sin(l * Math.PI * .85) + .06 + .10 * l * (1 - l) + .05 * Math.cos((v - .5) * 3)); }, 34, 8, { mat, ombre: (u, v) => mix(.35, 1, lisse(.02, .35, (1 - Math.cos(u * T)) / 2)) * mix(.55, 1, u > .5 ? 1 : .6) });
    F.nappe((u, v) => { const e = .16 + .30 * u, p = en(s * (.10 + .42 * u), -.10 * u, .05 - .03 * u); return add(add(p, tombe, u * t * pans), x, t * (v - .5) * e * 1.4 + t * .05 * s * Math.sin(u * 6)); }, 14, 5, { mat, ombre: u => mix(.4, 1, lisse(0, .3, u)) });
  }
  F.nappe((u, v) => { const g = (u - .5) * Math.PI * 1.15; return en(Math.sin(g) * .17, (v - .5) * .34 * (1 + .08 * Math.cos(g * 3)), .06 + Math.cos(g) * .17); }, 12, 6, { mat, ombre: u => .65 + .35 * Math.sin(u * Math.PI) });
}
/* un col posé sur les épaules : anneau intérieur (cou) → anneau extérieur, collé à l'habit */
function col(F, S, V, { a0 = 0, a1 = T, q0 = .47, y0 = -1.56, q1 = .95, devant = -2.45, cote = -2.0, nu = 60, nv = 7, e = .05, mat = 2, plis = 0, amp = 0, bord = null, contour = () => 1 }) {
  const z = V.cou[2] + .16, f = (u, v) => { const a = mix(a0, a1, u), k = v * contour(a), c = Math.cos(a), q = mix(q0, q1, k), y = mix(y0 - .06 * Math.max(0, c), c > 0 ? mix(cote, devant, c * c) : cote - .05 * -c, k); return S.coller([Math.sin(a) * q, y, z + c * q * .92], e * (.35 + .65 * Math.sin(Math.min(1, v * 1.4) * Math.PI * .5)) + amp * v * (.5 + .5 * Math.sin(a * plis)) + .03 * Math.sin(v * Math.PI)).p; };
  F.nappe(f, nu, nv, { mat, ku: 6, ombre: (u, v) => mix(.62, 1, lisse(0, .35, v)) * (amp ? mix(.62, 1, .5 + .5 * Math.sin(mix(a0, a1, u) * plis)) : 1) });
  if (bord) F.cordon(Array.from({ length: nu + 1 }, (_, i) => S.coller(f(i / nu, 1), e + .012 + amp * (.5 + .5 * Math.sin(mix(a0, a1, i / nu) * plis))).p), () => bord.r, { mat: bord.mat, torsade: bord.tors || 0, cotes: 6 });
  return f;
}
/* un col montant : il suit le cou mesuré, un peu plus bas devant */
function montant(V, y0, y1, e = .05, onde = () => 0) { const A = V.tour(y0 + .12), B = V.tour(Math.min(-1.30, y1)); A.x = Math.min(A.x, .56); return (u, v) => { const a = u * T, c = Math.cos(a), w = e + onde(a, v) + .02 * Math.sin(v * Math.PI); return [Math.sin(a) * (mix(A.x, B.x, v) + w), mix(y0, y1, v) - .20 * (.5 + .5 * c) + .06, mix(A.z, B.z, v) + c * (mix(A.d, B.d, v) + w) + .02]; }; }
const ligne = (n, f) => Array.from({ length: n + 1 }, (_, i) => f(i / n));

/* ---------- Alice ---------- */
const alice = {
  sourcils: { n: 460, x0: -.150, x1: .235, y: .218, pente: .012, arc: .030, epais: .046, long: .052, w: .0013 },
  cils: { haut: 78, bas: 36, L: .072, w: .0020 },
  /* manches ballon */
  habit(p, n) { const x = Math.abs(p[0]), b = lisse(1.05, 1.45, x) * lisse(-2.95, -2.55, p[1]) * lisse(-1.55, -1.95, p[1]), g = Math.atan2(p[2], x - 1.5); return add(p, n, .055 + b * (.21 + .030 * Math.sin(g * 9 + p[1] * 4))); },
  construire(F, V, S) {
    const H = coiffeur(F, V, 11), { r, point, meche, nappe } = H;
    /* le carré : trois épaisseurs, les pointes rentrent vers la nuque */
    const champ = v => (p, k, N0) => { const l = lisse(.15, -.55, p[1]), f = lisse(.70, 1, k); return [N0[0] * (.42 * l * (1 - f) - 1.25 * f) + Math.sin(k * 5 + v) * .16 * l, -1 + .30 * f, N0[2] * (.20 * l - 1.0 * f) + Math.cos(k * 4 + v) * .08]; };
    for (const [h, o, n] of [[.03, .38, 54], [.075, .66, 60], [.12, 1, 64]]) nappe(n, .08, .85, .66, T - .66, ph => { ph = Math.atan2(Math.sin(ph), Math.cos(ph)); return { dir: [Math.sin(ph), -.2, Math.cos(ph)], L: 1.92 + r() * .22 + (h < .1 ? .06 : 0), h: h + r() * .025, larg: eff(.17 + r() * .05), souple: .55, champ: champ(r() * T), ombre: k => o * mix(1, .82, k) }; });
    /* la frange, légère, balayée */
    for (const [h, o, n] of [[.10, .66, 34], [.145, 1, 38]]) for (let i = 0; i < n; i++) { const u = (i + r() * .6) / n, ph = mix(-.98, .98, u), v = r(), cote = lisse(.45, .95, Math.abs(ph)); meche(point(.12 + r() * .20, ph * .75), [Math.sin(ph) * .9 + .10, 0, 1], 1.36 + cote * .40 + v * .16, { h: h + r() * .025, larg: eff(.080 + v * .05), souple: .22, champ: p => [Math.sin(ph) * (.16 + cote * .55) + .11, -1, p[1] > .55 ? .5 : .03], ombre: () => o }); }
    /* deux mèches qui encadrent le visage */
    for (const s of [-1, 1]) for (let i = 0; i < 7; i++) meche(point(.42 + i * .03, s * (.86 + i * .05)), [s * .8, -.2, .8], 1.72 + r() * .22, { h: .12 + r() * .03, larg: eff(.12), souple: .5, champ: (p, k) => [s * (p[1] > .2 ? .45 : -.10 - .55 * lisse(.7, 1, k)), -1, .10], ombre: () => 1 });
    H.fous(46, .15, .42);
    /* le ruban et son nœud */
    const bande = (u, v) => { const a = mix(-1.72, 1.72, u), th = Math.abs(a), s = Math.sign(a) || 1, q = point(th, s * Math.PI / 2 * .97, .172 + .015 * lisse(1.2, .4, th)); return [q[0], q[1] - .02, q[2] + .13 + (v - .5) * .17]; };
    F.nappe(bande, 60, 4, { mat: 7, ombre: (u, v) => .75 + .25 * Math.sin(v * Math.PI) });
    noeud(F, add(bande(.665, .5), [.03, .05, .05]), [.50, .45, .80], .34, { pans: .55, tombe: nz([.7, -.45, .3]), haut: [-.4, .8, -.5] });
    F.cousu(true);
    /* la robe : tablier blanc, bretelles à volants, col rond, nœud et broche */
    const larg = v => mix(.50, .66, lisse(0, .5, v)), bav = (u, v) => S.devant(mix(-1, 1, u) * larg(v), mix(-2.48, -4.1, v), .075).p;
    F.nappe(bav, 16, 14, { mat: 2, ku: 3 }); F.cordon(ligne(24, k => S.devant(mix(-1, 1, k) * larg(0), -2.48, .085).p), () => .022, { mat: 2 });
    for (const s of [-1, 1]) {
      const bret = k => { const a = k * 1.0, x = s * mix(.50, .74, Math.sin(a * Math.PI * .5)), y = mix(-2.48, -1.79, Math.sin(a * Math.PI * .5)), z = mix(1.0, .02, a); return S.coller([x, y, z], .07); };
      F.ruban(ligne(18, k => bret(k).p), ligne(18, k => bret(k).n), () => .17, { mat: 2, bombe: .04, souple: 0 });
      /* le volant de la bretelle */
      F.nappe((u, v) => { const q = bret(u), c = nz(cross(q.n, [0, .3, 1])), o = add(q.p, [s * .07, 0, 0]), w = Math.sin(u * 52) * .035 * v, L = .34 * Math.sin(Math.min(1, u * 1.15 + .12) * Math.PI * .62) ** .6; return add(add(o, nz([s * 1, -.12 - .5 * v, .10]), v * L), q.n, .05 + .16 * Math.sin(v * 2.2) * .8 + w); }, 90, 6, { mat: 2, ku: 5, ombre: (u, v) => mix(.55, 1, v) * mix(.7, 1, .5 + .5 * Math.sin(u * 52)) });
    }
    for (const s of [-1, 1]) col(F, S, V, { a0: s * .06, a1: s * Math.PI, q1: .98, devant: -2.22, cote: -1.84, nu: 44, e: .075, contour: a => Math.pow(Math.sin(Math.min(1, Math.abs(a) * 1.9 + .32) * Math.PI * .5), .8), bord: { r: .014, mat: 7 } });
    F.nappe(montant(V, -1.62, -1.25, .035), 44, 4, { mat: 2, ku: 4, ombre: (u, v) => mix(.6, 1, v) });
    const o = S.devant(0, -1.86, .13); noeud(F, o.p, [0, .15, 1], .34, { pans: 1.35 }); F.bille(add(o.p, [0, 0, .075]), .062, { mat: 3, plat: .6 });
    for (let i = 0; i < 3; i++) { const b = S.devant(0, -2.72 - i * .30, .10); F.bille(b.p, .042, { n: b.n, plat: .7 }); }
  },
};

/* ---------- Elise ---------- */
const elise = {
  sourcils: { n: 460, x0: -.150, x1: .245, y: .206, pente: .022, arc: .032, epais: .048, long: .052, w: .0013 },
  cils: { haut: 78, bas: 34, L: .072, w: .0020 },
  habit(p, n) { const x = Math.abs(p[0]), b = lisse(1.10, 1.55, x) * lisse(-1.85, -2.25, p[1]), g = Math.atan2(p[2], x - 1.5); return add(p, n, .06 + b * (.10 + .02 * Math.sin(g * 7 + p[1] * 3)) + .03 * lisse(-2.9, -3.8, p[1])); },
  construire(F, V, S) {
    const H = coiffeur(F, V, 23), { r, point, meche, nappe } = H;
    /* longs, lisses, lâchés : une raie presque au milieu, du poids, un seul grand reflet */
    const raie = -.10, droit = v => (p, k, N0) => { const l = lisse(.1, -.8, p[1]); return [-p[0] * .10 * l + Math.sin(k * 3 + v) * .05 * l, -1, Math.cos(k * 2.5 + v) * .03 * l]; };
    for (const [h, o, n] of [[.02, .32, 50], [.06, .60, 60], [.10, 1, 70]]) nappe(n, .10, .80, .60, T - .60, ph => { ph = Math.atan2(Math.sin(ph), Math.cos(ph)); const v = r() * T; return { dir: [Math.sin(ph) * .8, -.6, Math.cos(ph) * .8], L: 4.1 + r() * .7, h: h + r() * .02, larg: eff(.17 + r() * .06), n: 26, souple: .50, e: .03 + h * .8, champ: droit(v), ombre: k => o * mix(1, .8, k) }; });
    /* devant : les longues mèches passent sur les épaules */
    for (const s of [-1, 1]) for (let i = 0; i < 30; i++) { const q = (i + r()) / 30, p = point(.10 + r() * .10, mix(.2, 1.3, q) * s); p[0] += raie * (1 - q); meche(p, [s * (.75 + q * .3), .12, .80 - q * .6], 3.7 + r() * .7, { h: .085 + r() * .045, larg: eff(.14 + r() * .05), n: 26, souple: .45, e: .07 + r() * .05, champ: (p, k) => [s * (p[1] > .30 ? (.80 - .3 * q) * lisse(1.22, .60, p[1]) : p[1] > -.7 ? -.06 : -.05 + .06 * q), -1, p[1] > .55 ? .42 - q * .3 : p[1] < -.9 ? .22 * (1 - q) : 0], ombre: k => mix(.95, 1, k) }); }
    /* une frange fine, presque transparente */
    for (let i = 0; i < 58; i++) { const u = (i + r() * .7) / 58, ph = mix(-.78, .78, u), a = Math.abs(ph); meche(point(.14 + r() * .12, ph * .7), [Math.sin(ph) * .8, 0, 1], 1.34 + a * .34 + r() * .16, { h: .125 + r() * .035, larg: eff(.060 + r() * .03), souple: .20, champ: p => [Math.sin(ph) * (.18 + a * .55), -1, p[1] > .55 ? .5 : .03] }); }
    H.fous(40, .115, .40);
    lycoris(F, [.80, .62, .92], [.6, .25, 1], .27, r); lycoris(F, [.92, .32, .74], [.85, -.05, .8], .17, r);
    F.cousu(true);
    /* la robe : col de dentelle en deux volants, ruban de velours, galon d'or */
    col(F, S, V, { q1: 1.22, devant: -2.60, cote: -1.94, nu: 150, e: .06, plis: 21, amp: .075, bord: { r: .012, mat: 3 } });
    col(F, S, V, { q1: .88, devant: -2.20, cote: -1.79, nu: 130, e: .10, plis: 17, amp: .070, bord: { r: .012, mat: 3 } });
    F.nappe(montant(V, -1.68, -1.28, .045, (a, v) => Math.sin(a * 26) * .018 * v), 130, 5, { mat: 2, ku: 4, ombre: (u, v) => mix(.6, 1, v) * (.8 + .2 * Math.sin(u * T * 26)) });
    F.nappe(montant(V, -1.56, -1.45, .062), 44, 2, { mat: 7 });
    const o = S.devant(0, -1.84, .17); noeud(F, o.p, [0, .15, 1], .40, { pans: 1.7 }); F.bille(add(o.p, [0, 0, .09]), .070, { plat: .6 });
    /* broderies : deux tiges de lycoris qui montent sur le corsage */
    for (const s of [-1, 1]) { F.cordon(ligne(40, k => S.devant(s * (.30 + .16 * Math.sin(k * 5.5)), mix(-4.0, -2.75, k), .012).p), () => .012, { torsade: 6 }); for (let i = 0; i < 6; i++) { const k = i / 6 + .05, x = .30 + .16 * Math.sin(k * 5.5), y = mix(-4.0, -2.75, k), c = i % 2 ? 1 : -1; F.cordon(ligne(12, j => S.devant(s * (x + c * .20 * Math.sin(j * 1.5)), y + .16 * j - .10 * j * j, .012).p), j => .011 * (1.1 - j * .7)); } }
    for (let i = 0; i < 4; i++) { const b = S.devant(0, -2.80 - i * .27, .03); F.bille(b.p, .036, { n: b.n }); }
  },
};

/* ---------- Gloria ---------- */
const gloria = {
  sourcils: { n: 460, x0: -.150, x1: .250, y: .188, pente: .055, arc: .028, epais: .048, long: .052, w: .0013 },
  cils: { haut: 78, bas: 32, L: .072, w: .0020 },
  habit(p, n) { return add(p, n, .065 + .05 * lisse(1.2, 1.7, Math.abs(p[0]))); },
  construire(F, V, S) {
    const H = coiffeur(F, V, 37), { r, C, E, point, meche, nappe, norm } = H;
    /* l'anneau de la couronne : au-dessus du front, plus bas derrière */
    const anneau = ph => .80 + .52 * Math.pow((1 - Math.cos(ph)) * .5, .8), vers = (th0, th1, ph0, ph1, o) => { const n = 12, pts = [], nor = []; for (let i = 0; i <= n; i++) { const k = i / n, p = point(mix(th0, th1, k), mix(ph0, ph1, k), mix(-.045, o.h, lisse(0, .22, k)) + (o.gonfle || 0) * Math.sin(k * Math.PI)); pts.push(p); nor.push(norm(p)); } F.ruban(pts, nor, () => o.w, { graine: r() * 50, mat: 0, souple: 0, bombe: .18, ombre: o.ombre || (() => 1) }); };
    /* cheveux tirés de la lisière vers la tresse, puis du sommet vers la tresse */
    for (const [h, o] of [[.005, .55], [.028, 1]]) {
      for (let i = 0; i < 74; i++) { const ph = (i + r() * .6) / 74 * T, c = Math.cos(ph), bas = c > .2 ? mix(1.36, 1.15, lisse(.55, 1, c)) : mix(1.95, 1.60, lisse(-.6, .2, c)); vers(bas, anneau(ph) - .02, ph + Math.sin(ph) * .08, ph, { h, w: .125, gonfle: .035, ombre: k => o * mix(1, .45, lisse(.7, 1, k)) }); }
      for (let i = 0; i < 60; i++) { const ph = (i + r() * .6) / 60 * T; vers(.05, anneau(ph), ph * 1 + .5, ph, { h, w: .15, gonfle: .02, ombre: k => o * mix(1, .45, lisse(.65, 1, k)) }); }
    }
    /* la tresse : trois brins, quatre mèches par brin */
    const tours = 11, n = 330; for (let b = 0; b < 3; b++) { const pts = []; for (let i = 0; i <= n; i++) { const ph = i / n * T, g = ph * tours + b * T / 3, base = point(anneau(ph), ph, .045), N0 = norm(base), t = nz(cross(N0, add(point(anneau(ph + .01), ph + .01, .045), base, -1))), gr = .95 + .10 * Math.cos(ph); pts.push(add(add(base, t, Math.sin(g) * .092 * gr), N0, (.030 + Math.sin(g * 2) * .046) * gr)); } F.cordon(pts, () => .074, { graine: b * 9, mat: 9, cotes: 12, torsade: 9, ombre: k => mix(.45, 1, .5 + .5 * Math.sin((k * T * tours + b * T / 3) * 2)) }); }
    /* les mèches échappées */
    const boucle = (f, a, v, s) => (p, k) => { const l = lisse(.55, -.3, p[1]); return [Math.sin(k * f + v) * a * l + s * .10, -1, Math.cos(k * f + v) * a * .7 * l + .06]; };
    const locks = (p, dir, L, o, nb) => { const g = r() * 50, v = o.v; for (let j = 0; j < nb; j++) { const e = [(r() - .5) * .07, (r() - .5) * .05, (r() - .5) * .05]; meche(add(p, e), dir, L * (.82 + r() * .3), { h: .04 + r() * .03, larg: eff(.026 + r() * .028), souple: .9, n: 28, g: g + j * 3.1, champ: boucle(o.f, o.a, v + (r() - .5) * .35, o.s) }); } };
    for (const s of [-1, 1]) { locks(point(1.02, s * .66), [s * .7, .25, 1], 2.05, { f: 10, a: .55, v: s, s }, 9); locks(point(1.10, s * .95), [s * .8, 0, .7], 1.55, { f: 11, a: .5, v: s + 2, s }, 7); locks(point(1.55, s * 2.0), [s * .5, -.6, -.2], 1.7, { f: 9, a: .5, v: s + 1, s: s * .8 }, 8); }
    for (const [ph, L] of [[-.30, .62], [.16, .50], [.40, .78]]) locks(point(.90, ph), [ph, .7, 1], L, { f: 5, a: .35, v: ph * 9, s: Math.sign(ph) * 3.4 }, 5);
    H.fous(26, .10, .30, (p, k) => [(r() - .5) * 1.6, .5 - k * 1.6, (r() - .5) * 1.2]);
    F.cousu(true);
    /* l'uniforme : col montant, brandebourgs, épaulettes à franges, fourragère, étoile */
    const hc = montant(V, -1.76, -1.27, .03);
    F.nappe(hc, 60, 6, { mat: 7, ombre: (u, v) => mix(.7, 1, v) }); for (const [v, w] of [[1, .024], [.80, .013], [.05, .022]]) F.cordon(ligne(72, k => { const p = hc(k, v), a = k * T; return [p[0] + Math.sin(a) * .015, p[1], p[2] + Math.cos(a) * .015]; }), () => w, { torsade: 22, cotes: 6 });
    /* le plastron sombre sous les tresses d'or */
    F.nappe((u, v) => S.devant(mix(-1, 1, u) * mix(.80, .46, v), mix(-1.86, -4.1, v), .02).p, 22, 18, { mat: 7 });
    for (const s of [-1, 1]) F.cordon(ligne(40, k => S.devant(s * mix(.81, .47, k), mix(-1.83, -4.1, k), .04).p), () => .022, { torsade: 14 });
    for (let i = 0; i < 10; i++) { const y = -1.99 - i * .19, w = mix(.70, .46, i / 9); for (const s of [-1, 1]) { for (const d of [-.026, .026]) F.cordon(ligne(20, k => S.devant(s * w * k, y + .05 * Math.sin(k * Math.PI * .5) + d, .055).p), () => .021, { torsade: 7, cotes: 6 }); F.cordon(ligne(26, k => { const g = k * T; return S.devant(s * (w + .055 * (1 - Math.cos(g)) * .8), y + .05 + .065 * Math.sin(g), .055).p; }), () => .015, { torsade: 6, cotes: 6 }); } const c = S.devant(0, y, .075); F.bille(c.p, .048, { n: c.n, plat: .8 }); for (const s of [-1, 1]) { const b = S.devant(s * w * .97, y + .05, .075); F.bille(b.p, .040, { n: b.n, plat: .8 }); } }
    for (const s of [-1, 1]) {
      const A = V.epaule, cx = s * (A[0] - .06), pl = (u, v) => { const a = u * T, q = v, x = cx + s * Math.cos(a) * .40 * q, z = A[2] + .02 + Math.sin(a) * .36 * q; return S.coller([x, A[1] + .42, z], .075 + .05 * (1 - q * q)).p; };
      F.nappe(pl, 32, 5, { mat: 7 }); for (const q of [1, .82]) F.cordon(ligne(48, k => add(pl(k, q), [0, .02, 0])), () => q === 1 ? .040 : .018, { torsade: 20 });
      F.nappe((u, v) => S.coller([s * mix(.62, 1.22, u), mix(-1.66, -1.72, u), A[2] + .10 + (v - .5) * .24], .07).p, 12, 4, { mat: 7 }); for (const v of [-.12, .12]) F.cordon(ligne(16, k => S.coller([s * mix(.62, 1.22, k), mix(-1.66, -1.72, k), A[2] + .10 + v], .08).p), () => .016, { torsade: 6 });
      for (let i = 0; i < 58; i++) { const a = mix(-2.0, 2.0, i / 57), p = add(pl((s > 0 ? a : a) / T + (s > 0 ? 0 : 0), 1), [0, -.01, 0]), d = [s * Math.cos(a), 0, Math.sin(a)]; F.cordon(ligne(7, k => add(add(p, d, .05 + .10 * Math.sin(k * 1.4)), [0, -1, 0], k * (.38 + .02 * Math.sin(i * 5)))), k => .0135 + .004 * lisse(.8, 1, k), { graine: i, torsade: 3, cotes: 5 }); }
    }
    for (const [d, t] of [[0, .16], [.10, .30], [.20, .46]]) F.cordon(ligne(46, k => { const x = mix(-1.18, -.42 + d * .3, k), y = mix(-1.82, -2.24, k) - (t + .40) * Math.sin(k * Math.PI) * .8; return S.devant(x, y, .085 + d * .2).p; }), () => .024, { torsade: 16, cotes: 6 });
    const m = S.devant(.52, -2.86, .11), et = add(m.p, [.12, 0, 0]), M2 = S.devant(.62, -2.92, .11); F.nappe((u, v) => { const a = u * T, q = v * (.115 + .055 * Math.cos(a * 8)), p = S.devant(M2.p[0] + Math.sin(a) * q, M2.p[1] + Math.cos(a) * q, .10 + .03 * (1 - v)); return p.p; }, 64, 2, { mat: 3 }); F.bille(add(M2.p, M2.n, .03), .046, { mat: 7, n: M2.n, plat: .5 });
  },
};
export const TENUES = { alice, elise, gloria };
