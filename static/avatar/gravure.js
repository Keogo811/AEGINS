/* Style « Gravure » : un buste 3D dessiné au burin, une ligne de lumière à la fois. WebGL2, sans bibliothèque.
   Les visages viennent de visages.bin (voir outils/visages.py). Cheveux, cols et fleurs sont fabriqués ici. */

const STYLE = {
  alice: { encre: [.96, .96, .98], ombre: [.26, .40, .70], accent: [.49, .78, .95], levre: [.95, .62, .66], iris: [.36, .74, 1.0], cheveu: [.93, .95, 1.0], cheveu2: [.36, .50, .82], habit: [.62, .76, 1.0], lueur: [.42, .70, 1.0] },
  elise: { encre: [1.0, .90, .74], ombre: [.62, .30, .26], accent: [1.0, .70, .45], levre: [.98, .48, .46], iris: [1.0, .66, .30], cheveu: [1.0, .82, .50], cheveu2: [.74, .36, .20], habit: [1.0, .74, .66], lueur: [1.0, .64, .40] },
  gloria: { encre: [.98, .94, .88], ombre: [.46, .12, .17], accent: [.92, .16, .22], levre: [.90, .16, .22], iris: [1.0, .20, .24], cheveu: [.78, .74, .80], cheveu2: [.30, .10, .17], habit: [.94, .26, .30], lueur: [.92, .14, .20] },
};
const T = Math.PI * 2, mix = (a, b, k) => a + (b - a) * k, borne = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), lisse = (a, b, v) => { const k = borne((v - a) / (b - a)); return k * k * (3 - 2 * k); };
const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], nz = a => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
const hasard = g => () => { g = g + 0x6D2B79F5 | 0; let t = Math.imul(g ^ g >>> 15, 1 | g); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };

let donnees;   /* visages.bin, chargé une seule fois */
function charger(url) {
  return donnees ||= fetch(url).then(r => { if (!r.ok) throw Error('visages.bin : ' + r.status); return r.arrayBuffer(); }).then(b => {
    const n = new DataView(b).getUint32(0, true), h = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, n))), o = 4 + n, N = h.n;
    const f16 = (p, c) => Float32Array.from(new Int16Array(b, o + p, c), v => v / h.ech), visages = {}, expr = {};
    for (const [k, v] of Object.entries(h.visages)) visages[k] = { ...v, p: f16(v.p, N * 3) };
    for (const [k, [i, d, c]] of Object.entries(h.expr)) expr[k] = { i: new Uint16Array(b, o + i, c), d: f16(d, c * 3) };
    return { N, tris: new Uint16Array(b, o + h.tris[0], h.tris[1]), parts: h.parts, levres: Float32Array.from(new Uint8Array(b, o + h.levres, N), v => v / 200), visages, expr };
  });
}

/* ---------- la fabrique : cheveux, cols, fleurs sont tous des rubans ---------- */
function Rubans() {
  const P = [], N = [], S = [], U = [], I = [];
  return {
    /* pts : points du ruban ; nor : normale en chaque point ; larg(k) ; uv.x va d'un bord à l'autre, uv.y de la racine à la pointe */
    ruban(pts, nor, larg, { graine = 0, fins = 6, souple = 1, mat = 0 } = {}) {
      const n = pts.length, b = P.length / 3;
      for (let i = 0; i < n; i++) {
        const t = nz(add(pts[Math.min(n - 1, i + 1)], pts[Math.max(0, i - 1)], -1)), N0 = nor[i], c = nz(cross(t, N0)), k = i / (n - 1), w = larg(k) / 2;
        for (const s of [-1, 0, 1]) { const bombe = s ? 0 : larg(k) * .16; P.push(...add(add(pts[i], c, s * w), N0, bombe)); N.push(...nz(add(N0, c, s * .75))); S.push(graine, fins, souple * k * k, mat); U.push((s + 1) / 2, k); }
        if (i) for (const j of [0, 1]) { const a = b + (i - 1) * 3 + j, d = b + i * 3 + j; I.push(a, a + 1, d, a + 1, d + 1, d); }
      }
    },
    /* une nappe (col, cape) : f(u, v) donne un point */
    nappe(f, nu, nv, { graine = 0, fins = 1, mat = 1, ferme = true } = {}) {
      const b = P.length / 3, e = 1e-3;
      for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) { const u = i / nu, v = j / nv, p = f(u, v), du = add(f(u + e, v), f(u - e, v), -1), dv = add(f(u, Math.min(1, v + e)), f(u, Math.max(0, v - e)), -1); P.push(...p); N.push(...nz(cross(dv, du))); S.push(graine, fins, 0, mat); U.push(u, v); }
      for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { const a = b + i * (nv + 1) + j, c = a + nv + 1; I.push(a, c, a + 1, a + 1, c, c + 1); }
    },
    fin: () => ({ P: new Float32Array(P), N: new Float32Array(N), S: new Float32Array(S), U: new Float32Array(U), I: new Uint32Array(I) }),
  };
}

function chevelure(R, V, nom) {
  const r = hasard({ alice: 11, elise: 23, gloria: 37 }[nom] || 5), c = V.crane, C = [0, .30, (c[2] + c[5]) / 2 - .06], E = [c[3] * 1.035, c[4] - .30 + .035, (c[5] - c[2]) / 2 + .02];
  const surf = p => { const d = [(p[0] - C[0]) / E[0], (p[1] - C[1]) / E[1], (p[2] - C[2]) / E[2]]; return Math.hypot(...d); };
  const norm = p => nz([(p[0] - C[0]) / E[0] ** 2, (p[1] - C[1]) / E[1] ** 2, (p[2] - C[2]) / E[2] ** 2]);
  const poser = (p, h) => { const k = surf(p); return k < 1 + h ? add(C, add(p, C, -1), (1 + h) / k) : p; };
  const point = (th, ph) => [C[0] + E[0] * Math.sin(th) * Math.sin(ph), C[1] + E[1] * Math.cos(th), C[2] + E[2] * Math.sin(th) * Math.cos(ph)];
  /* une mèche : elle suit le crâne, puis tombe */
  const meche = (p, dir, L, o) => {
    const n = 20, pts = [], nor = [], pas = L / n; let d = nz(dir);
    for (let i = 0; i <= n; i++) {
      const k = i / n, N0 = norm(p), libre = lisse(.10, -.55, p[1]); pts.push(p); nor.push(nz([N0[0], N0[1] * (1 - libre), N0[2]])); if (o.coupe !== undefined && p[1] < o.coupe && i > 2) break;
      const g = o.champ(p, k, N0); d = nz(add(d, g, .42)); const h = dot(d, N0); if (surf(p) < 1.05 + o.h && h < 0) d = nz(add(d, N0, -h));
      p = poser(add(p, d, pas), o.h);
      /* les épaules repoussent les longues mèches */
      if (p[1] < -1.15) { const q = .62 + (-1.15 - p[1]) * .55, l = Math.hypot(p[0], p[2] * 1.25); if (l < q && o.epaules) p = [p[0] * q / l, p[1], p[2] * q / l]; }
    }
    R.ruban(pts, nor, o.larg, { graine: r() * 50, fins: o.fins || 7, souple: o.souple || 1, mat: 0 });
    return pts;
  };
  const bouts = [];
  const nappe = (n, th0, th1, ph0, ph1, f) => { for (let i = 0; i < n; i++) { const u = (i + .5 + (r() - .5) * .7) / n, ph = mix(ph0, ph1, u), th = mix(th0, th1, r()); const q = f(ph, th, u); if (q) bouts.push(meche(point(th, ph), q.dir, q.L, q)); } };
  const eff = (w, a = .25) => k => w * (k < .12 ? mix(.55, 1, k / .12) : 1) * Math.pow(Math.max(0, 1 - Math.pow(k, 2.6)), .62) + .002 * a;
  const bas = (tour, creux) => (p, k, N0) => [Math.sin(k * tour + p[1] * 3) * creux, -1, 0];

  if (nom === 'gloria') {
    /* longs, lisses, une frange droite : rien ne dépasse */
    for (const h of [.02, .055, .09]) nappe(46, .10, .85, -Math.PI * .96 + .62, -Math.PI * .96 + T - .74 + .62 - .62 + .06, (ph, th) => { ph = Math.atan2(Math.sin(ph), Math.cos(ph)); if (Math.abs(ph) < .62) return null; return { dir: [Math.sin(ph), -.4, Math.cos(ph)], L: 3.3 + r() * .25, h, larg: eff(.20), souple: .30, epaules: true, champ: p => [Math.sign(p[0]) * .02, -1, p[2] > .15 && p[1] < .3 ? -.10 : 0] }; });
    for (const h of [.09, .13]) for (let i = 0; i < 20; i++) { const ph = mix(-.92, .92, (i + (h > .1 ? .5 : 0)) / 19.5), x = Math.sin(ph) * .74; bouts.push(meche(point(.16 + .10 * r(), ph * .9), [Math.sin(ph) * .9, -.05, 1], 1.7, { h, coupe: .30 - .05 * Math.abs(ph), larg: () => .105, souple: .04, champ: p => [(x - p[0]) * 1.6, -1, p[1] > .55 ? .5 : .02] })); }
    for (const s of [-1, 1]) for (let i = 0; i < 5; i++) bouts.push(meche(point(1.02 + i * .05, s * (.86 + i * .10)), [s * .5, -1, .3], 1.62, { h: .11 + i * .008, larg: k => .12 * (k > .95 ? .75 : 1), souple: .10, champ: p => [s * .03, -1, .02] }));
  } else if (nom === 'elise') {
    /* de grandes ondulations, une raie sur le côté, du vent */
    const onde = (a, f, v) => (p, k, N0) => { const l = lisse(.25, -.45, p[1]); return [Math.sin(k * f + v) * a * l + N0[0] * .10 * l, -1, Math.cos(k * f * .9 + v) * a * .6 * l - .04]; };
    for (const h of [.03, .08, .13]) nappe(44, .16, .95, .52, T - .62, (ph, th) => { ph = Math.atan2(Math.sin(ph), Math.cos(ph)); const v = r() * T; return { dir: [Math.sin(ph), -.2, Math.cos(ph) * .8], L: 2.75 + r() * .85, h: h + r() * .02, larg: eff(.17 + r() * .07), souple: 1, epaules: true, champ: onde(.95, 9.5, h * 22 + ph * 2.2 + (v / T - .5) * .5) }; });
    for (let i = 0; i < 24; i++) { const u = i / 23, s = u < .34 ? -1 : 1, q = s < 0 ? u / .34 : (u - .34) / .66; bouts.push(meche(point(.24 + r() * .14, -.42 + r() * .12), [s * (.12 + q * 1.1), .10, 1.2 - q * .7], 1.75 + q * 1.1, { h: .11 + r() * .05, larg: eff(.15), souple: .75, epaules: true, champ: (p, k, N0) => { const l = lisse(.2, -.4, p[1]); return [s * (p[1] > .42 ? .62 * lisse(1.12, .7, p[1]) + q * .6 : .06) + Math.sin(k * 9 + q * 1.5) * .8 * l, -1, p[1] > .5 ? .55 : -.10 + Math.cos(k * 9 + q * 1.5) * .35 * l]; } })); }
    for (let i = 0; i < 26; i++) { const u = i / 25, s = u < .4 ? -1 : 1, q = s < 0 ? 1 - u / .4 : (u - .4) / .6; bouts.push(meche(point(.20 + r() * .22, mix(-.75, .75, u)), [s * (.04 + q * .6), 0, 1], .92 + q * .62 + r() * .10, { h: .10 + r() * .05, larg: eff(.12), souple: .35, champ: p => [s * (.16 + q * .42) * lisse(1.1, .6, p[1]) + (p[1] < .25 ? s * .30 : 0), -1, p[1] > .55 ? .5 : .04] })); }
  } else {
    /* un carré court, léger, dont les pointes partent en éclats */
    const champ = v => (p, k, N0) => { const l = lisse(.1, -.5, p[1]); return [N0[0] * (.35 * l - 1.5 * lisse(.72, 1, k)) + Math.sin(k * 5 + v) * .22 * l, -1 + .55 * lisse(.8, 1, k), N0[2] * .25 * l - .5 * lisse(.72, 1, k) * N0[2]]; };
    for (const h of [.03, .08, .13]) nappe(42, .10, .90, .58, T - .58, ph => { ph = Math.atan2(Math.sin(ph), Math.cos(ph)); return { dir: [Math.sin(ph), -.2, Math.cos(ph)], L: 1.88 + r() * .34, h: h + r() * .03, larg: eff(.17 + r() * .05), souple: .8, champ: champ(r() * T) }; });
    for (let i = 0; i < 26; i++) { const u = i / 25, ph = mix(-.95, .95, u), v = r(); bouts.push(meche(point(.20 + r() * .22, ph * .8), [Math.sin(ph) * .9 + .15, 0, 1], .98 + Math.abs(ph) * .42 + v * .12, { h: .10 + r() * .05, larg: eff(.12 + v * .05), souple: .35, champ: p => [Math.sin(ph) * .22 + .10, -1, p[1] > .55 ? .5 : .05] })); }
    /* une mèche rebelle */
    for (const s of [0, 1, 2]) bouts.push(meche(point(.04 + s * .03, .8 + s), [.5 - s * .5, 1.7, .25], .74, { h: .12, larg: eff(.075), souple: 1.5, champ: (p, k) => [.7 - s * .55, 1.4 - k * 3.6, .15] }));
  }
  return bouts;
}

/* Lycoris radiata : six pétales qui se retournent, de longues étamines. */
function lycoris(R, o, n0, taille, r, ferme = 0) {
  const n = nz(n0), a = nz(cross(n, [0, 1, .2])), b = cross(n, a);
  for (let i = 0; i < 7; i++) { const g = i / 7 * T + r() * .2, d = add([a[0] * Math.cos(g), a[1] * Math.cos(g), a[2] * Math.cos(g)], b, Math.sin(g)), pts = [], nor = []; for (let j = 0; j <= 12; j++) { const k = j / 12, e = taille * (.10 + k * .92), l = taille * (.42 * Math.sin(k * 2.5) - .34 * k * k * k), on = Math.sin(k * 14 + i) * taille * .025; pts.push(add(add(add(o, d, e * (1 - .35 * k * k)), n, l), cross(n, d), on)); nor.push(nz(add(n, d, -.4 + k * 1.4))); } R.ruban(pts, nor, k => taille * .25 * Math.sin(Math.min(1, k * 1.15 + .12) * Math.PI) ** .7 + .004, { graine: i * 7, fins: 3, souple: .12, mat: 2 }); }
  for (let i = 0; i < 12; i++) { const g = i / 12 * T + r() * .3, d = add([a[0] * Math.cos(g), a[1] * Math.cos(g), a[2] * Math.cos(g)], b, Math.sin(g)), pts = [], nor = []; for (let j = 0; j <= 10; j++) { const k = j / 10; pts.push(add(add(o, d, taille * (1.18 * Math.sin(k * 1.45))), n, taille * (.15 + k * .55 + .55 * k * k))); nor.push(n); } R.ruban(pts, nor, k => .008 + (k > .92 ? .020 : 0), { graine: i, fins: 1, souple: .25, mat: 3 }); }
}

function parure(R, V, nom) {
  const r = hasard(71), y0 = -1.18, cx = 0, cz = (V.cou[2] + V.cou[5]) / 2 + .05;
  if (nom === 'gloria') {
    /* col montant d'officier, puis la cape */
    R.nappe((u, v) => { const a = u * T, q = .50 + .05 * v + .02 * Math.cos(a), o = Math.max(0, Math.cos(a)) ** 14; return [cx + Math.sin(a) * q, mix(-1.62, -.98 - .13 * o, 1 - v) - 0, cz + Math.cos(a) * (q + .03 + .05 * o)]; }, 64, 6, { mat: 1, fins: 2 });
    R.nappe((u, v) => { const a = u * T, q = .56 + v * 1.55 + .22 * Math.sin(v * Math.PI) * Math.abs(Math.sin(a)); return [cx + Math.sin(a) * q * 1.06, -1.52 - .30 * v - 1.35 * v * v, cz + Math.cos(a) * q * .62]; }, 72, 16, { mat: 1, fins: 1 });
    /* passements en chevrons */
    for (let i = 0; i < 4; i++) { const y = -1.60 - i * .24, w = .26 + i * .05, z = cz + .60 + i * .17; for (const s of [-1, 1]) { const pts = [], nor = []; for (let j = 0; j <= 10; j++) { const k = j / 10; pts.push([s * w * k, y + .10 * k + .03 * Math.sin(k * Math.PI), z - .22 * k * k + .06]); nor.push([0, .2, 1]); } R.ruban(pts, nor, () => .055, { fins: 3, mat: 3, souple: 0 }); } }
    lycoris(R, [.86, .56, .74], [.55, .20, 1], .29, r);
  } else if (nom === 'elise') {
    /* une étole nouée */
    R.nappe((u, v) => { const a = u * T, p = Math.sin(a * 9 + v * 5) * .05 * Math.sin(v * Math.PI), q = .47 + .26 * Math.sin(v * Math.PI * .85) + v * .16 + p; return [cx + Math.sin(a) * q * 1.05, mix(-1.05, -1.70, v) - .10 * Math.cos(a) * v, cz + Math.cos(a) * q * .98]; }, 90, 12, { mat: 1, fins: 1 });
    R.nappe((u, v) => { const a = u * T, p = Math.sin(a * 13) * .035 * v, q = .70 + v * 1.35 + p; return [cx + Math.sin(a) * q * 1.02, -1.62 - .26 * v - 1.45 * v * v, cz + Math.cos(a) * q * .62]; }, 90, 14, { mat: 1, fins: 1 });
    lycoris(R, [-.86, .56, .84], [-.5, .20, 1], .31, r); lycoris(R, [-1.00, .20, .76], [-.7, -.1, .9], .20, r); lycoris(R, [-.66, .94, .72], [-.4, .6, .9], .19, r);
  } else {
    /* une collerette de papier plissé */
    for (const [y, q0, q1, n, g] of [[-1.20, .42, .98, 15, 0], [-1.34, .46, 1.20, 17, 2]]) R.nappe((u, v) => { const a = u * T, w = Math.sin(a * n + g), q = mix(q0, q1, v); return [cx + Math.sin(a) * q, y - .10 * v - .12 * v * v + w * .085 * v, cz + .02 + Math.cos(a) * q * .84]; }, 220, 8, { mat: 1, fins: 3 });
    R.nappe((u, v) => { const a = u * T, q = .60 + v * 1.30; return [cx + Math.sin(a) * q, -1.50 - .26 * v - 1.30 * v * v, cz + Math.cos(a) * q * .60]; }, 64, 14, { mat: 1, fins: 1 });
    /* des éclats de miroir : elle est passée au travers */
    for (let i = 0; i < 16; i++) { const a = r() * T, q = 1.30 + r() * .28, o = [Math.sin(a) * q * .98, .10 + Math.cos(a) * q * 1.02, -.35 + r() * .9], e = .05 + r() * .13, g = r() * T, nn = nz([r() - .5, r() - .5, 1.2]), d = nz(cross(nn, [Math.cos(g), Math.sin(g), 0])); R.ruban([add(o, d, -e), add(o, d, -e * .2), add(o, d, e * 1.2)], [nn, nn, nn], k => e * 1.15 * (k < .1 ? .1 : k < .7 ? 1 : .02), { graine: i * 3 + 1, fins: 2, mat: 4, souple: 0 }); }
  }
}

/* ---------- les nuanceurs ---------- */
const TETE = `#version 300 es
precision highp float;
uniform mat4 uVP; uniform mat3 uTete, uRetard; uniform vec3 uPivot; uniform float uT, uVent, uSouffle;`;
const VS_PEAU = TETE + `
in vec3 aP, aN, aR; in float aL; out vec3 vN, vR, vP; out float vL;
void main(){ float k = smoothstep(-1.45, -.80, aR.y); vec3 q = uTete * (aP - uPivot) + uPivot; vec3 p = mix(aP, q, k); p.y += uSouffle * .012 * (1. - k * .5);
  vN = mix(aN, uTete * aN, k); vR = aR; vP = p; vL = aL; gl_Position = uVP * vec4(p, 1.); }`;
const VS_RUBAN = TETE + `
in vec3 aP, aN; in vec4 aS; in vec2 aU; out vec3 vN, vR, vP; out vec4 vS; out vec2 vU;
void main(){ vec3 p = aP, n = aN; float m = aS.w;
  if (m > 3.5) { float a = uT * (.25 + fract(aS.x * .37) * .3) + aS.x; p.y += sin(a) * .07; p.x += cos(a * .7) * .05; vec3 q = mix(p, uTete * p, .25); vN = normalize(aN + .5 * vec3(sin(a * 1.3), cos(a), 0.)); p = q; }
  else if (m > .5 && m < 1.5 || (m > 2.5 && aS.z == 0. && aP.y < -1.2)) { p.y += uSouffle * .016; p.xz *= 1. + uSouffle * .006; vN = n; }
  else { float s = aS.z; vec3 v = vec3(sin(uT * 1.1 + aS.x * .21 + aP.y * 1.7) + .45 * sin(uT * 2.3 + aS.x + aP.y * 3.), .35 * sin(uT * 1.7 + aS.x * .7), .7 * cos(uT * .9 + aS.x * .4 + aP.y * 1.3));
    p += v * s * (.035 + .11 * uVent) + vec3(.22, .05, -.03) * s * s * max(0., uVent - .32);
    vec3 a = uTete * (p - uPivot), b = uRetard * (p - uPivot); float r = clamp(s * 1.2, 0., .92); p = mix(a, b, r) + uPivot; p.y += uSouffle * .008; vN = uTete * n; }
  vR = aP; vP = p; vS = aS; vU = aU; gl_Position = uVP * vec4(p, 1.); }`;
const COMMUN = `#version 300 es
precision highp float;
uniform vec3 uEncre, uOmbre, uAccent, uLueur, uFond, uLevre; uniform float uEclat, uTrait, uFrappe, uT; uniform vec3 uJoue; uniform vec4 uC; out vec4 o;
/* une taille : son épaisseur suit la lumière */
float taille(float p, float t){ float d = abs(fract(p) - .5) * 2., a = fwidth(p) * 1.6; float w = clamp(t, 0., 1.); float g = smoothstep(w + a, w - a, d); return mix(g, w, smoothstep(.45, 1.1, a)); }
vec2 lumiere(vec3 n, vec3 p){ vec3 L = normalize(vec3(-.55, .62, .85)), R = normalize(vec3(.95, .25, -.38)); float d = max(0., dot(n, L)); vec3 v = normalize(vec3(0., -.1, 7.) - p); float f = pow(1. - max(0., dot(n, v)), 2.2);
  return vec2(pow(d, 1.25) * .92 + .055, (max(0., dot(n, R)) * .9 + f * .35) * (.45 + uEclat * .75)); }
float fondu(float y){ return smoothstep(-2.38, -1.62, y); }`;
const FS_PEAU = COMMUN + `
in vec3 vN, vR, vP; in float vL;
void main(){ if (vR.y < -1.46 || (vR.y < -1.10 && abs(vR.x) > .52)) discard; if (vL > 1.04) { o = vec4(uFond * .4 + uLevre * .05, 1.); return; } vec3 n = normalize(vN); if (!gl_FrontFacing) { o = vec4(uFond * .5, 1.); return; }
  vec2 l = lumiere(n, vP); float s = smoothstep(.0, .22, vR.y - (.62 - .30 * smoothstep(.75, .2, vR.z)));
  float t = l.x * (1. - s); float creux = smoothstep(.28, .0, abs(abs(vR.x) - .30)) * smoothstep(.26, .02, abs(vR.y - .03)) * .30; t = max(0., t - creux * (1. - t));
  float p = (vR.y * .93 + vR.z * .30 + .012 * sin(vR.x * 9.)) * uTrait;
  float a = taille(p, t * 1.02);
  vec3 c = mix(uOmbre, uEncre, smoothstep(.12, .62, t));
  float j = uJoue.x * smoothstep(.30, .0, length(vec2((abs(vR.x) - .46) * .9, vR.y + .40))) * step(.3, vR.z); c = mix(c, uLevre, j * .85); 
  float q = taille((vR.x * .8 + vR.y * .55) * uTrait * .9, j * .5); a = max(a, q * .8 * step(.02, j));
  c = mix(c, uLevre * (.62 + .55 * t), vL * .92); a = mix(a, max(a, taille(p * 1.5, .35 + t * .8)), vL);
  vec3 r = uAccent * taille(p, l.y * .9) * l.y * 1.1;
  vec3 g = uFond + (c - uFond) * a * mix(.55, 1., t) + r * (1. - a) * (1. - s * .7);
  g += uOmbre * .09 * (t + .2);
  o = vec4(g, 1.) ; }`;
const FS_RUBAN = COMMUN + `
uniform vec3 uCheveu, uCheveu2, uHabit; in vec3 vN, vR, vP; in vec4 vS; in vec2 vU;
void main(){ vec3 n = normalize(vN); if (!gl_FrontFacing) n = -n; vec2 l = lumiere(n, vP); float m = vS.w, a, t; vec3 c; float f = fondu(vR.y);
  if (m < .5) { /* cheveux : des fils serrés, deux reflets en travers */
    float b = pow(max(0., 1. - abs(n.y - .52 + .04 * sin(vS.x * 9.)) * 2.3), 3.); t = .13 + l.x * .42 + b * .52; float e = vU.x * vS.y + vS.x; float j = fract(sin(floor(e) * 91.7 + vS.x) * 437.5); t *= .62 + .62 * j; t *= smoothstep(1.02, .86, vU.y) * smoothstep(-.02, .10, vU.y);
    a = taille(e, t); c = mix(uCheveu2, uCheveu, smoothstep(.16, .62, t)); c = mix(c, uAccent, smoothstep(.62, 1., vU.y) * .55); vec3 r = uAccent * l.y * .55 * taille(e, .5);
    o = vec4(uFond * .85 + (c - uFond) * a + r * (1. - a * .5) + uCheveu2 * .05, 1.) * f; return; }
  if (m < 1.5) { /* étoffe */ t = l.x * .80; float p = vS.y > 2.5 ? vU.y * 9. : vS.y > 1.5 ? vU.y * 15. : vU.y * 40. + .22 * sin(vU.x * 60.); a = taille(p, t); c = mix(uOmbre * .9, uHabit, smoothstep(.05, .6, t)); if (vS.y > 1.5 && (vU.y < .10 || abs(vU.y - .92) < .05)) { a = 1.; c = mix(uAccent, uEncre, .55) * (.45 + t); } o = vec4(uFond + (c - uFond) * a * .92 + uAccent * l.y * .55 * taille(p, l.y), 1.) * f; return; }
  if (m < 2.5) { /* pétale */ t = .25 + l.x * .75; a = taille(vU.x * 5., t); c = mix(vec3(.50, .03, .07), vec3(1., .22, .25), t); c = mix(c, vec3(1., .75, .62), smoothstep(.30, 0., abs(vU.x - .5)) * .22); o = vec4(mix(vec3(.23, .02, .05), c, a) * (.9 + uEclat * .3), 1.); return; }
  if (m < 3.5) { o = vec4(mix(uAccent, vec3(1., .86, .56), .72) * (.50 + l.x * .85), 1.) * f; return; }
  /* éclat de miroir */ float g = pow(max(0., dot(reflect(vec3(0., 0., -1.), n), normalize(vec3(-.4, .5, .8)))), 5.); float bord = smoothstep(.12, .0, min(vU.x, 1. - vU.x)); a = .10 + g * .85 + bord * .55 + .25 * taille((vP.x + vP.y) * 16., .25 + g); o = vec4(mix(uAccent, vec3(1.), g) * a, min(1., a)); }`;
const VS_OEIL = TETE + `
uniform vec4 uO; in vec3 aP; out vec3 vL, vN, vP; void main(){ vec3 p = aP * uO.w + uO.xyz; p = uTete * (p - uPivot) + uPivot; p.y += uSouffle * .006; vL = aP; vN = uTete * aP; vP = p; gl_Position = uVP * vec4(p, 1.); }`;
const FS_OEIL = COMMUN + `
uniform vec3 uRegard, uIris; in vec3 vL, vN, vP;
void main(){ vec3 q = normalize(vL); float a = acos(clamp(dot(q, uRegard), -1., 1.)); vec2 l = lumiere(normalize(vN), vP); vec3 h = normalize(cross(uRegard, vec3(0., 1., 0.))), k = cross(h, uRegard); float g = atan(dot(q, k), dot(q, h));
  float R = .69, P = .30 + .05 * uEclat; float w = fwidth(a) * 1.2; vec3 blanc = uFond + (uEncre * .95 - uFond) * (.42 + .5 * l.x) * smoothstep(.62, .05, vL.y + .1);
  float rayon = .5 + .5 * sin(g * 34. + 3. * sin(g * 5.)); vec3 iris = uIris * (.28 + .95 * smoothstep(P, R, a) * (.55 + .45 * rayon) + .50 * smoothstep(.2, -.8, dot(q, k) * 2.)) * (.75 + uEclat * .55); iris *= smoothstep(R, R - .13, a) * .85 + .15;
  vec3 c = mix(iris, blanc, smoothstep(R - w, R + w, a)); c = mix(uFond * .25, c, smoothstep(P - w, P + w, a));
  c *= mix(.42, 1., smoothstep(.75, .18, vL.y));
  float r = smoothstep(.155, .115, length(q.xy - normalize(uRegard + vec3(-.42, .50, 0.)).xy)) + .55 * smoothstep(.085, .05, length(q.xy - normalize(uRegard + vec3(.34, -.36, 0.)).xy)); c = mix(c, vec3(1.), clamp(r, 0., 1.) * .95);
  o = vec4(c, 1.); }`;
const FS_UNI = COMMUN + `
in vec3 vN, vR, vP; in float vL; void main(){ o = vec4(uC.rgb * (.35 + lumiere(normalize(vN), vP).x * uC.a), 1.); }`;
const VS_POINT = TETE + `
uniform float uD; in vec3 aP; in vec3 aS; out float vA; out float vK; void main(){ float k = fract(aS.x + uT * aS.y * (.5 + uVent)); vec3 p = uRetard * (aP - uPivot) + uPivot; p += vec3(.55 + .9 * uVent, .55 - .3 * k, -.2) * k * (.6 + aS.z) + .12 * vec3(sin(uT * .8 + aS.x * 40.), cos(uT * .6 + aS.x * 70.), 0.) * k; vA = sin(min(1., k * 6.) * 1.57) * (1. - k); vK = aS.z; gl_Position = uVP * vec4(p, 1.); gl_PointSize = uD * (2.2 + aS.z * 5.) * (1. - k * .4); }`;
const FS_POINT = COMMUN + `
in float vA, vK; void main(){ float d = length(gl_PointCoord - .5) * 2.; float a = (exp(-d * d * 9.) + .35 * exp(-d * d * 2.5) * (1. - d)) * vA * (.35 + uEclat * .7); if (d > 1.) discard; vec3 c = vK > .8 ? vec3(1., .86, .55) : uLueur * .6 + uEncre * .4; o = vec4(c * a, a * .6); }`;

export async function creerGravure(toile, entite, { base = '/static/avatar/', dprMax = () => 1.75 } = {}) {
  const D = await charger(base + 'visages.bin'), nom = D.visages[entite] ? entite : 'alice', V = D.visages[nom], K = STYLE[nom], gris = !D.visages[entite];
  const gl = toile.getContext('webgl2', { antialias: true, alpha: true, premultipliedAlpha: true, powerPreference: 'low-power' }); if (!gl) throw Error('WebGL2 absent');
  const prog = (vs, fs) => { const p = gl.createProgram(); for (const [t, s] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) { const h = gl.createShader(t); gl.shaderSource(h, s); gl.compileShader(h); if (!gl.getShaderParameter(h, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(h)); gl.attachShader(p, h); } gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(p)); const u = {}; for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i++) { const n = gl.getActiveUniform(p, i).name; u[n] = gl.getUniformLocation(p, n); } return { p, u, a: n => gl.getAttribLocation(p, n) }; };
  const tampon = (d, dyn) => { const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, d, dyn ? gl.DYNAMIC_DRAW : gl.STATIC_DRAW); return b; };
  const objet = (P, at, I) => { const v = gl.createVertexArray(); gl.bindVertexArray(v); for (const [n, b, k] of at) { const l = P.a(n); if (l < 0) continue; gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, k, gl.FLOAT, false, 0, 0); } if (I) { gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, I, gl.STATIC_DRAW); } gl.bindVertexArray(null); return v; };

  const pPeau = prog(VS_PEAU, FS_PEAU), pUni = prog(VS_PEAU, FS_UNI), pRuban = prog(VS_RUBAN, FS_RUBAN), pOeil = prog(VS_OEIL, FS_OEIL), pPoint = prog(VS_POINT, FS_POINT);
  /* la peau : déformée ici, sur le processeur (quelques milliers de sommets) */
  const pos = V.p.slice(), nor = new Float32Array(D.N * 3), bPos = tampon(pos, true), bNor = tampon(nor, true), bRep = tampon(V.p), bLev = tampon(D.levres);
  const oPeau = objet(pPeau, [['aP', bPos, 3], ['aN', bNor, 3], ['aR', bRep, 3], ['aL', bLev, 1]], D.tris), oUni = objet(pUni, [['aP', bPos, 3], ['aN', bNor, 3], ['aR', bRep, 3], ['aL', bLev, 1]], D.tris);
  const deformer = m => {
    pos.set(V.p); for (const [k, e] of Object.entries(D.expr)) { const w = (m[k] || 0) * V.s; if (Math.abs(w) < .004) continue; const { i, d } = e; for (let j = 0; j < i.length; j++) { const q = i[j] * 3; pos[q] += d[j * 3] * w; pos[q + 1] += d[j * 3 + 1] * w; pos[q + 2] += d[j * 3 + 2] * w; } }
    nor.fill(0); const t = D.tris; for (let i = 0; i < t.length; i += 3) { const a = t[i] * 3, b = t[i + 1] * 3, c = t[i + 2] * 3, ux = pos[b] - pos[a], uy = pos[b + 1] - pos[a + 1], uz = pos[b + 2] - pos[a + 2], vx = pos[c] - pos[a], vy = pos[c + 1] - pos[a + 1], vz = pos[c + 2] - pos[a + 2], x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx; for (const q of [a, b, c]) { nor[q] += x; nor[q + 1] += y; nor[q + 2] += z; } }
    for (let i = 0; i < nor.length; i += 3) { const l = Math.hypot(nor[i], nor[i + 1], nor[i + 2]) || 1; nor[i] /= l; nor[i + 1] /= l; nor[i + 2] /= l; }
    gl.bindBuffer(gl.ARRAY_BUFFER, bPos); gl.bufferSubData(gl.ARRAY_BUFFER, 0, pos); gl.bindBuffer(gl.ARRAY_BUFFER, bNor); gl.bufferSubData(gl.ARRAY_BUFFER, 0, nor);
  };
  /* les sourcils : des fils accrochés à la peau */
  const [ps, pn] = D.parts.peau, peau = [...new Set(D.tris.subarray(ps, ps + pn))], sourcils = []; {
    const r = hasard(9), ep = { alice: .75, elise: .85, gloria: 1.05 }[nom], pente = { alice: .015, elise: .03, gloria: .085 }[nom];
    for (const s of [1, -1]) { const e = s > 0 ? V.oeilG : V.oeilD; for (let i = 0; i < 30; i++) { const u = i / 29, x = e[0] + s * mix(-.155, .235, u), y = .232 + pente * u * 1.3 + .040 * Math.sin(u * Math.PI * .85) - .050 * u ** 4, q = peau.filter(j => V.p[j * 3 + 2] > .45).map(j => [Math.hypot(V.p[j * 3] - x, V.p[j * 3 + 1] - y), j]).sort((a, b) => a[0] - b[0]).slice(0, 4), S = q.reduce((a, b) => a + 1 / (b[0] + .01), 0); sourcils.push({ x, y, s, u, l: (.052 + .02 * r()) * (1 - .35 * u), a: mix(1.15, .16, u ** .6) + (r() - .5) * .22, w: .024 * ep * (1 - .55 * u), q: q.map(([d, j]) => [j, 1 / (d + .01) / S]) }); } }
  }
  const sP = new Float32Array(sourcils.length * 12), sI = new Uint16Array(sourcils.flatMap((_, i) => [0, 1, 2, 1, 3, 2].map(k => k + i * 4))), bS = tampon(sP, true), sN = new Float32Array(sP.length).fill(0).map((_, i) => i % 3 === 2 ? 1 : 0), oS = objet(pUni, [['aP', bS, 3], ['aN', tampon(sN), 3], ['aR', tampon(new Float32Array(sP.length)), 3]], sI);
  const poserSourcils = () => { sourcils.forEach((b, i) => { let dx = 0, dy = 0, z = 0; for (const [j, w] of b.q) { dx += (pos[j * 3] - V.p[j * 3]) * w; dy += (pos[j * 3 + 1] - V.p[j * 3 + 1]) * w; z += pos[j * 3 + 2] * w; } const x = b.x + dx, y = b.y + dy, c = Math.cos(b.a) * b.s, s = Math.sin(b.a), L = b.l * 1.5, zz = z + .028; const nx = -s * b.w * .5, ny = Math.abs(c) * b.w * .5; sP.set([x - nx, y - ny, zz, x + nx, y + ny, zz, x + c * L - nx * .2, y + s * L * .7 - ny * .2, zz - .01 * b.u, x + c * L + nx * .2, y + s * L * .7 + ny * .2, zz - .01 * b.u], i * 12); }); gl.bindBuffer(gl.ARRAY_BUFFER, bS); gl.bufferSubData(gl.ARRAY_BUFFER, 0, sP); };
  /* cheveux, col, fleurs */
  const R = Rubans(), bouts = chevelure(R, V, nom); parure(R, V, nom); const g = R.fin(), oR = objet(pRuban, [['aP', tampon(g.P), 3], ['aN', tampon(g.N), 3], ['aS', tampon(g.S), 4], ['aU', tampon(g.U), 2]], g.I);
  /* les souvenirs qui s'en vont */
  const r = hasard(3), NP = 170, pp = [], pq = []; for (let i = 0; i < NP; i++) { const b = bouts[Math.floor(r() * bouts.length)]; pp.push(...b[Math.floor((.55 + .45 * r()) * (b.length - 1))]); pq.push(r(), .05 + r() * .10, r()); } const oP = objet(pPoint, [['aP', tampon(new Float32Array(pp)), 3], ['aS', tampon(new Float32Array(pq)), 3]]);
  /* l'œil */
  const sp = [], si = []; for (let i = 0; i <= 18; i++) for (let j = 0; j <= 28; j++) { const a = i / 18 * Math.PI, b = j / 28 * T; sp.push(Math.sin(a) * Math.cos(b), Math.cos(a), Math.sin(a) * Math.sin(b)); if (i < 18 && j < 28) { const q = i * 29 + j; si.push(q, q + 1, q + 29, q + 1, q + 30, q + 29); } } const oO = objet(pOeil, [['aP', tampon(new Float32Array(sp)), 3]], new Uint16Array(si));

  const rot = (x, y, z) => { const [a, b, c, d, e, f] = [Math.cos(x), Math.sin(x), Math.cos(y), Math.sin(y), Math.cos(z), Math.sin(z)]; /* Y·X·Z, colonne par colonne */ return new Float32Array([c * e + d * b * f, a * f, -d * e + c * b * f, -c * f + d * b * e, a * e, d * f + c * b * e, d * a, -b, c * a]); };
  const retard = [0, 0, 0], PIV = [0, -.78, .10]; let W = 0, H = 0;
  const cadre = () => { const d = Math.min(devicePixelRatio || 1, dprMax()), w = Math.round(toile.clientWidth * d), h = Math.round(toile.clientHeight * d); if (w && h && (w !== W || h !== H)) { W = toile.width = w; H = toile.height = h; } return d; };
  return {
    dessiner(m, dt) {
      const d = cadre(); if (!W) return; gl.viewport(0, 0, W, H); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); gl.enable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE); gl.disable(gl.BLEND);
      const but = [m.hoche, m.tourne, m.penche], k = 1 - Math.exp(-dt * 3.2); for (let i = 0; i < 3; i++) retard[i] += (but[i] - retard[i]) * k;
      const tete = rot(...but.map((v, i) => i === 2 ? -v : v)), ret = rot(retard[0], retard[1], -retard[2]);
      /* la caméra : le buste tient toujours dans le cadre */
      const as = W / H, demi = Math.max(1.98, 1.62 / as), z0 = 7.4, f = z0 / demi, n = 2, F = 14, cy = -.42; const VP = new Float32Array([f / as, 0, 0, 0, 0, f, 0, 0, 0, 0, -(F + n) / (F - n), -1, 0, -cy * f, z0 * (F + n) / (F - n) - 2 * F * n / (F - n), z0]);
      const trait = Math.min(46, Math.max(20, H / d / (demi * 2) / 4.3 * 1)), J = [m.joue, 0, 0];
      const commun = P => { gl.useProgram(P.p); const u = P.u; gl.uniformMatrix4fv(u.uVP, false, VP); gl.uniformMatrix3fv(u.uTete, false, tete); gl.uniformMatrix3fv(u.uRetard, false, ret); gl.uniform3fv(u.uPivot, PIV); gl.uniform1f(u.uT, m.t); gl.uniform1f(u.uVent, m.vent); gl.uniform1f(u.uSouffle, m.souffle); gl.uniform1f(u.uEclat, m.eclat); gl.uniform1f(u.uTrait, trait); gl.uniform1f(u.uFrappe, m.frappe); gl.uniform3fv(u.uJoue, J); for (const [n, c] of [['uEncre', K.encre], ['uOmbre', K.ombre], ['uAccent', K.accent], ['uLueur', K.lueur], ['uLevre', K.levre], ['uFond', [.045, .040, .085]], ['uCheveu', K.cheveu], ['uCheveu2', K.cheveu2], ['uHabit', K.habit], ['uIris', K.iris]]) if (u[n]) gl.uniform3fv(u[n], c); return u; };
      deformer({ ...m, sourire: m.sourire * .72, ouvre: m.ouvre * .62, rond: m.rond * .6 }); poserSourcils();
      commun(pPeau); gl.bindVertexArray(oPeau); gl.drawElements(gl.TRIANGLES, pn, gl.UNSIGNED_SHORT, ps * 2);
      const u = commun(pUni); gl.bindVertexArray(oUni); gl.uniform4f(u.uC, .80, .78, .74, .7); if (m.ouvre > .10) gl.drawElements(gl.TRIANGLES, D.parts.dents[1], gl.UNSIGNED_SHORT, D.parts.dents[0] * 2);
      gl.uniform4f(u.uC, .035, .03, .06, .2); gl.drawElements(gl.TRIANGLES, D.parts.cils[1], gl.UNSIGNED_SHORT, D.parts.cils[0] * 2);
      gl.bindVertexArray(oS); const cs = K.cheveu2; gl.uniform4f(u.uC, cs[0] * .30, cs[1] * .24, cs[2] * .30, .8); gl.drawElements(gl.TRIANGLES, sI.length, gl.UNSIGNED_SHORT, 0);
      const e = commun(pOeil); gl.bindVertexArray(oO); const gx = m.regardX * .42, gy = m.regardY * .26; for (const [q, s] of [[V.oeilG, -1], [V.oeilD, 1]]) { gl.uniform4f(e.uO, q[0], q[1], q[2] + .006, q[3] * 1.03); const a = gx + s * .035; gl.uniform3f(e.uRegard, Math.sin(a) * Math.cos(gy), Math.sin(gy), Math.cos(a) * Math.cos(gy)); gl.drawElements(gl.TRIANGLES, si.length, gl.UNSIGNED_SHORT, 0); }
      commun(pRuban); gl.bindVertexArray(oR); gl.drawElements(gl.TRIANGLES, g.I.length, gl.UNSIGNED_INT, 0);
      gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false); const v = commun(pPoint); gl.uniform1f(v.uD, d * H / d / 560); gl.bindVertexArray(oP); gl.drawArrays(gl.POINTS, 0, NP); gl.depthMask(true); gl.bindVertexArray(null);
      toile.style.filter = gris ? 'grayscale(1)' : '';
    },
    detruire() { gl.getExtension('WEBGL_lose_context')?.loseContext(); },
  };
}
