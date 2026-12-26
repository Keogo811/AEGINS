/* Le moteur 3D commun : charge les modèles, les anime avec les muscles du rig, les dessine.
   Il ne sait rien du style : gravure.js et manga.js lui donnent leurs nuanceurs. WebGL2, sans bibliothèque. */

export const T = Math.PI * 2, mix = (a, b, k) => a + (b - a) * k, borne = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), lisse = (a, b, v) => { const k = borne((v - a) / (b - a)); return k * k * (3 - 2 * k); };
export const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], nz = a => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
export const hasard = g => () => { g = g + 0x6D2B79F5 | 0; let t = Math.imul(g ^ g >>> 15, 1 | g); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };

let donnees;   /* modeles.bin, chargé une seule fois */
export function charger(url) {
  return donnees ||= fetch(url).then(r => { if (!r.ok) throw Error('modeles.bin : ' + r.status); return r.arrayBuffer(); }).then(b => {
    const n = new DataView(b).getUint32(0, true), h = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, n))), o = 4 + n;
    const f16 = (p, c) => Float32Array.from(new Int16Array(b, o + p, c), v => v / h.ech), oct = p => new Uint8Array(b, o + p, h.nPeau), tri = k => new Uint16Array(b, o + h['tris_' + k][0], h['tris_' + k][1]);
    const nb = h.bords.reduce((a, c) => a + c), N = h.nPeau + nb + h.nDents, visages = {}, expr = {};
    for (const [k, v] of Object.entries(h.visages)) { const p = new Float32Array(N * 3); p.set(f16(v.peau, h.nPeau * 3)); p.set(f16(v.bord, nb * 3), h.nPeau * 3); p.set(f16(v.dents, h.nDents * 3), (h.nPeau + nb) * 3); visages[k] = { ...v, p, torse: f16(v.torse, h.nTorse * 3), ombre: oct(v.ombre) }; }
    for (const [k, [i, d, c]] of Object.entries(h.expr)) expr[k] = { i: new Uint16Array(b, o + i, c), d: f16(d, c * 3) };
    return { N, nPeau: h.nPeau, nTorse: h.nTorse, bords: h.bords, tris: tri('peau'), torse: tri('torse'), dents: Uint16Array.from(tri('dents'), v => v + h.nPeau + nb), levres: oct(h.levres), dedans: oct(h.dedans), cils: oct(h.cils), visages, expr };
  });
}

export function normales(P, I, N = new Float32Array(P.length)) {
  N.fill(0);
  for (let i = 0; i < I.length; i += 3) { const a = I[i] * 3, b = I[i + 1] * 3, c = I[i + 2] * 3, ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2], vx = P[c] - P[a], vy = P[c + 1] - P[a + 1], vz = P[c + 2] - P[a + 2], x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx; N[a] += x; N[a + 1] += y; N[a + 2] += z; N[b] += x; N[b + 1] += y; N[b + 2] += z; N[c] += x; N[c + 1] += y; N[c + 2] += z; }
  for (let i = 0; i < N.length; i += 3) { const l = Math.hypot(N[i], N[i + 1], N[i + 2]) || 1; N[i] /= l; N[i + 1] /= l; N[i + 2] /= l; }
  return N;
}

/* ---------- la fabrique : cheveux, étoffes et bijoux sont des rubans et des nappes ----------
   Chaque sommet porte : P position, N normale, D direction du fil, S (graine, souplesse, matière, ombre), U (travers, long). */
export function Fabrique() {
  const P = [], N = [], D = [], S = [], U = [], I = []; let cousu = false; const so = v => cousu ? -1 : v;   /* cousu : suit le buste et non la tête */
  const f = {
    cousu(oui) { cousu = oui; },
    ruban(pts, nor, larg, { graine = 0, souple = 1, mat = 0, bombe = .16, ombre = () => 1, u0 = 0, u1 = 1 } = {}) {
      const n = pts.length, b = P.length / 3;
      for (let i = 0; i < n; i++) {
        const t = nz(add(pts[Math.min(n - 1, i + 1)], pts[Math.max(0, i - 1)], -1)), N0 = nor[i], c = nz(cross(t, N0)), k = i / (n - 1), w = larg(k) / 2;
        for (const s of [-1, 0, 1]) { const h = s ? 0 : w * 2 * bombe; P.push(...add(add(pts[i], c, s * w), N0, h)); N.push(...nz(add(N0, c, s * bombe * 4.4))); D.push(...t); S.push(graine, so(souple * k * k), mat, ombre(k)); U.push(mix(u0, u1, (s + 1) / 2), k); }
        if (i) for (const j of [0, 1]) { const a = b + (i - 1) * 3 + j, d = b + i * 3 + j; I.push(a, a + 1, d, a + 1, d + 1, d); }
      }
    },
    /* une nappe : f(u, v) donne un point ; ombre(u, v) assombrit les creux */
    nappe(g, nu, nv, { graine = 0, mat = 1, souple = 0, ombre = () => 1, ku = 1, kv = 1 } = {}) {
      const b = P.length / 3, e = 1e-3;
      for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) { const u = i / nu, v = j / nv, p = g(u, v), du = add(g(u + e, v), g(u - e, v), -1), dv = add(g(u, Math.min(1, v + e)), g(u, Math.max(0, v - e)), -1); P.push(...p); N.push(...nz(cross(dv, du))); D.push(...nz(dv)); S.push(graine, so(souple * v), mat, ombre(u, v)); U.push(u * ku, v * kv); }
      for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { const a = b + i * (nv + 1) + j, c = a + nv + 1; I.push(a, c, a + 1, a + 1, c, c + 1); }
    },
    /* un cordon rond le long de pts ; r(k) son rayon */
    cordon(pts, r, { graine = 0, mat = 3, cotes = 7, souple = 0, ombre = () => 1, torsade = 0 } = {}) {
      const n = pts.length, b = P.length / 3; let up = [0, 0, 1];
      for (let i = 0; i < n; i++) { const t = nz(add(pts[Math.min(n - 1, i + 1)], pts[Math.max(0, i - 1)], -1)); let a = cross(t, up); if (Math.hypot(...a) < .1) a = cross(t, [0, 1, .1]); a = nz(a); const c = cross(a, t); up = c; const k = i / (n - 1), w = r(k); for (let j = 0; j <= cotes; j++) { const g = j / cotes * T, m = add([a[0] * Math.cos(g), a[1] * Math.cos(g), a[2] * Math.cos(g)], c, Math.sin(g)); P.push(...add(pts[i], m, w)); N.push(...m); D.push(...t); S.push(graine, so(souple * k * k), mat, ombre(k)); U.push(j / cotes + k * torsade, k); } if (i) for (let j = 0; j < cotes; j++) { const q = b + (i - 1) * (cotes + 1) + j, d = q + cotes + 1; I.push(q, q + 1, d, q + 1, d + 1, d); } }
    },
    bille(o, r, { mat = 3, graine = 0, n = [0, 0, 1], plat = 1, ombre = 1 } = {}) {
      const b = P.length / 3, z = nz(n), x = nz(cross([0, 1, .01], z)), y = cross(z, x), A = 7, B = 14;
      for (let i = 0; i <= A; i++) for (let j = 0; j <= B; j++) { const a = i / A * Math.PI * .5, g = j / B * T, s = Math.sin(a), l = [Math.cos(g) * s, Math.sin(g) * s, Math.cos(a)]; P.push(...[0, 1, 2].map(k => o[k] + r * (x[k] * l[0] + y[k] * l[1] + z[k] * l[2] * plat))); N.push(...nz([0, 1, 2].map(k => x[k] * l[0] + y[k] * l[1] + z[k] * l[2] / plat))); D.push(...x); S.push(graine, so(0), mat, ombre); U.push(j / B, i / A); if (i < A && j < B) { const q = b + i * (B + 1) + j; I.push(q, q + B + 1, q + 1, q + 1, q + B + 1, q + B + 2); } }
    },
    fin: () => ({ P: new Float32Array(P), N: new Float32Array(N), D: new Float32Array(D), S: new Float32Array(S), U: new Float32Array(U), I: new Uint32Array(I) }),
  };
  return f;
}

/* ---------- la partie commune des nuanceurs de sommets ---------- */
const TETE = `#version 300 es
precision highp float;
uniform mat4 uVP, uSoleil; uniform mat3 uTete, uRetard; uniform vec3 uPivot; uniform float uT, uVent, uSouffle; out vec4 vO;
vec3 respire(vec3 p, float k){ p.y += uSouffle * .012 * k; p.z += uSouffle * .012 * k * smoothstep(0., .8, p.z); return p; }
void fin(vec3 p){ vO = uSoleil * vec4(p, 1.); gl_Position = uVP * vec4(p, 1.); }`;
export const VS_PEAU = TETE + `
in vec3 aP, aN, aR; in vec4 aL; out vec3 vN, vR, vP; out vec4 vL;
void main(){ float k = smoothstep(-1.60, -.85, aR.y); vec3 p = mix(aP, uTete * (aP - uPivot) + uPivot, k); p = respire(p, 1. - k * .5); vN = mix(aN, uTete * aN, k); vR = aR; vP = p; vL = aL; fin(p); }`;
/* matières : 0 cheveu, 1 étoffe principale, 2 étoffe claire, 3 métal, 4 éclat de verre, 5 pétale, 6 étamine, 7 ruban sombre, 8 étoffe du buste */
export const VS_RUBAN = TETE + `
in vec3 aP, aN, aD; in vec4 aS; in vec2 aU; out vec3 vN, vR, vP, vD; out vec4 vS; out vec2 vU;
void main(){ vec3 p = aP, n = aN, d = aD; float m = aS.z;
  if (m > 3.5 && m < 4.5) { float a = uT * (.22 + fract(aS.x * .37) * .25) + aS.x; p.y += sin(a) * .06; p.x += cos(a * .7) * .05; n = normalize(aN + .4 * vec3(sin(a * 1.3), cos(a), 0.)); p = mix(p, uTete * p, .2); }
  else if (aS.y < 0.) { p = respire(p, 1.); }                                     /* cousu au buste */
  else { float s = aS.y; vec3 v = vec3(sin(uT * 1.0 + aS.x * .21 + aP.y * 1.5) + .4 * sin(uT * 2.1 + aS.x + aP.y * 2.6), .3 * sin(uT * 1.5 + aS.x * .7), .6 * cos(uT * .9 + aS.x * .4 + aP.y * 1.2));
    p += v * s * (.012 + .055 * uVent) + vec3(.13, .02, -.02) * s * s * max(0., uVent - .32);
    float r = clamp(s * 1.15, 0., .88); p = mix(uTete * (p - uPivot), uRetard * (p - uPivot), r) + uPivot; p = respire(p, .5); n = uTete * n; d = uTete * d; }
  vR = aP; vP = p; vN = n; vD = d; vS = aS; vU = aU; fin(p); }`;
export const VS_OEIL = TETE + `
uniform vec4 uO; in vec3 aP; out vec3 vL, vN, vP; void main(){ vec3 p = aP * uO.w + uO.xyz; p = uTete * (p - uPivot) + uPivot; p = respire(p, .5); vL = aP; vN = uTete * aP; vP = p; fin(p); }`;
export const VS_PLEIN = `#version 300 es
in vec2 aP; out vec2 vT; void main(){ vT = aP * .5 + .5; gl_Position = vec4(aP, 0., 1.); }`;

const FS_NOIR = `#version 300 es
precision mediump float; in vec4 vO; void main(){}`;
const FS_NOIR_R = `#version 300 es
precision mediump float; uniform sampler2D uBruit; in vec4 vS; in vec2 vU; void main(){ if (vS.z > 3.5 && vS.z < 4.5) discard; if (vS.z < .5) { float b = min(vU.x, 1. - vU.x) * 2.; if (b + (texture(uBruit, vec2(vU.x * .37 + vS.x * .173, vS.x * .31)).r - .5) * .9 < .42 || vU.y > .93) discard; } }`;
/* ---------- le moteur ---------- */
/* demi-largeur, arrière et avant du cou à la hauteur y */
export function mesurerCou(V, n, y) { let x = 0, a = 9, b = -9; for (let i = 0; i < n; i++) if (Math.abs(V.p[i * 3 + 1] - y) < .04) { x = Math.max(x, Math.abs(V.p[i * 3])); a = Math.min(a, V.p[i * 3 + 2]); b = Math.max(b, V.p[i * 3 + 2]); } return { x, z: (a + b) / 2, d: (b - a) / 2 }; }

export function creerMoteur(gl, D, V, { sourcils: SO, cils: CI, construire, habit }) {
  const prog = (vs, fs) => { const p = gl.createProgram(); for (const [t, s] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) { const h = gl.createShader(t); gl.shaderSource(h, s); gl.compileShader(h); if (!gl.getShaderParameter(h, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(h)); gl.attachShader(p, h); } ['aP', 'aN', 'aR', 'aL', 'aD', 'aS', 'aU'].forEach((n, i) => gl.bindAttribLocation(p, i, n)); gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(p)); const u = {}; for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i++) { const n = gl.getActiveUniform(p, i).name.replace('[0]', ''); u[n] = gl.getUniformLocation(p, n); } return { p, u }; };
  const LIEU = { aP: 0, aN: 1, aR: 2, aL: 3, aD: 4, aS: 5, aU: 6 };
  const tampon = (d, dyn) => { const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, d, dyn ? gl.DYNAMIC_DRAW : gl.STATIC_DRAW); return b; };
  const objet = (at, I) => { const v = gl.createVertexArray(); gl.bindVertexArray(v); for (const [n, b, k] of at) { gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.enableVertexAttribArray(LIEU[n]); gl.vertexAttribPointer(LIEU[n], k, gl.FLOAT, false, 0, 0); } if (I) { gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, I, gl.STATIC_DRAW); } gl.bindVertexArray(null); return { v, n: I ? I.length : 0, t: I instanceof Uint32Array ? gl.UNSIGNED_INT : gl.UNSIGNED_SHORT }; };
  const maj = (b, d) => { gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferSubData(gl.ARRAY_BUFFER, 0, d); };

  /* la peau et les dents, déformées sur le processeur */
  const pos = V.p.slice(), nor = new Float32Array(D.N * 3), bPos = tampon(pos, true), bNor = tampon(nor, true), bRep = tampon(V.p), marque = new Float32Array(D.N * 4);
  for (let i = 0; i < D.nPeau; i++) { marque.set([D.levres[i] / 255, D.dedans[i] / 255, V.ombre[i] / 255, D.cils[i] / 255], i * 4); }
  const at = [['aP', bPos, 3], ['aN', bNor, 3], ['aR', bRep, 3], ['aL', tampon(marque), 4]], oPeau = objet(at, D.tris), oDents = objet(at, D.dents);
  const tous = new Uint16Array(D.tris.length + D.dents.length); tous.set(D.tris); tous.set(D.dents, D.tris.length);
  function deformer(m) {
    pos.set(V.p); for (const [k, e] of Object.entries(D.expr)) { const w = (m[k] || 0) * V.s; if (Math.abs(w) < .004) continue; const { i, d } = e; for (let j = 0, l = 0; j < i.length; j++, l += 3) { const q = i[j] * 3; pos[q] += d[l] * w; pos[q + 1] += d[l + 1] * w; pos[q + 2] += d[l + 2] * w; } }
    normales(pos, tous, nor); maj(bPos, pos); maj(bNor, nor);
  }

  /* sourcils et cils : des poils plantés dans la peau, un petit ruban de 4 points chacun */
  const r = hasard(9), poils = [], front = []; for (let j = 0; j < D.nPeau; j++) if (V.p[j * 3 + 2] > .5 && V.p[j * 3 + 1] > .05 && V.p[j * 3 + 1] < .55) front.push(j);
  for (const s of [1, -1]) { const e = s > 0 ? V.oeilG : V.oeilD; for (let i = 0; i < SO.n; i++) {
    const u = (i + r()) / SO.n, h = r() - .5, ep = SO.epais * (u < .16 ? .55 + u * 2.8 : 1) * (1 - .72 * lisse(.45, 1, u)), x = e[0] + s * mix(SO.x0, SO.x1, u), y = SO.y + SO.pente * u + SO.arc * Math.sin(Math.pow(u, 1.25) * Math.PI) + h * ep;
    const q = front.map(j => [Math.hypot(V.p[j * 3] - x, V.p[j * 3 + 1] - y), j]).sort((a, b) => a[0] - b[0]).slice(0, 4), S = q.reduce((a, b) => a + 1 / (b[0] + .003), 0);
    const ang = mix(1.25, .12, Math.pow(u, .55)) - h * .9 * (u > .15 ? 1 : .2) + (r() - .5) * .25 + SO.pente * .6; poils.push({ sc: 1, x, y, s, L: SO.long * (.75 + r() * .5) * (1 - .35 * u), a: ang, w: SO.w * (.8 + .5 * r()), q: q.map(([d, j]) => [j, 1 / (d + .003) / S]) }); } }
  let deb = D.nPeau; D.bords.forEach((n, b) => { const haut = b % 2 === 0, s = b < 2 ? 1 : -1, nb = haut ? CI.haut : CI.bas; for (let i = 0; i < nb; i++) { const u = (i + r() * .8) / nb, f = borne(u) * (n - 1), j = Math.min(n - 2, Math.floor(f)); poils.push({ sc: 0, haut, s, u, j: deb + j, f: f - j, L: (haut ? CI.L * mix(.55, 1.15, lisse(0, .8, u)) : CI.L * .50) * (.75 + r() * .4), v: (r() - .5) * .22 + Math.sin(i * 2.09) * .16, w: haut ? CI.w : CI.w * .62 }); } deb += n; });
  const K = 5, fP = new Float32Array(poils.length * K * 6), fN = new Float32Array(fP.length), fS = new Float32Array(poils.length * K * 6), fI = new Uint16Array(poils.length * (K - 1) * 6);
  poils.forEach((p, i) => { for (let k = 0; k < K; k++) for (let c = 0; c < 2; c++) fS.set([p.sc, k / (K - 1), i % 7 / 7], (i * K * 2 + k * 2 + c) * 3); for (let k = 0; k < K - 1; k++) { const a = i * K * 2 + k * 2; fI.set([a, a + 1, a + 2, a + 1, a + 3, a + 2], (i * (K - 1) + k) * 6); } });
  const bF = tampon(fP, true), bFN = tampon(fN, true), oFils = objet([['aP', bF, 3], ['aN', bFN, 3], ['aR', tampon(new Float32Array(fP.length)), 3], ['aL', tampon(fS), 3]], fI);
  function planter(px = 0) {
    let o = 0; const met = (x, y, z, dx, dy, dz, w, nx, ny, nz_) => { /* largeur face à la caméra */ const l = Math.hypot(dx, dy) || 1, a = -dy / l * w, b = dx / l * w; fP[o] = x - a; fP[o + 1] = y - b; fP[o + 2] = z; fP[o + 3] = x + a; fP[o + 4] = y + b; fP[o + 5] = z; for (const c of [0, 3]) { fN[o + c] = nx; fN[o + c + 1] = ny; fN[o + c + 2] = nz_; } o += 6; };
    for (const p of poils) {
      if (p.sc) { let x = p.x, y = p.y, z = 0, a = 0, b = 0, c = 0; for (const [j, w] of p.q) { const i = j * 3; x += (pos[i] - V.p[i]) * w; y += (pos[i + 1] - V.p[i + 1]) * w; z += pos[i + 2] * w; a += nor[i] * w; b += nor[i + 1] * w; c += nor[i + 2] * w; }
        const cx = Math.cos(p.a) * p.s, sy = Math.sin(p.a); for (let k = 0; k < K; k++) { const t = k / (K - 1), l = p.L * t, dx = cx, dy = sy - t * .35, px = x + dx * l, py = y + dy * l; met(px, py, z + .006 + .016 * Math.sin(t * 2.4) - (a * dx + b * dy) / Math.max(.4, c) * l, dx, dy, 0, p.w * (1 - t * t * .9), a, b, c); }
      } else { const i = p.j * 3, x = mix(pos[i], pos[i + 3], p.f), y = mix(pos[i + 1], pos[i + 4], p.f), z = mix(pos[i + 2], pos[i + 5], p.f), e = p.s > 0 ? V.oeilG : V.oeilD, R = e[3], ux = (x - e[0]) / R, uy = (y - e[1]) / R; 
        const ev = (p.u - .36) * p.s, dx = ev * 1.75 + p.v, dy0 = p.haut ? -.35 + uy * .5 : -.30, dy1 = p.haut ? 1.75 : -.35;
        for (let k = 0; k < K; k++) { const t = k / (K - 1), l = p.L * t, dy = dy0 + dy1 * t; met(x + dx * l * .9, y + (dy0 * t + dy1 * t * t * .5) * p.L, z + .004 + l * (1.0 - .45 * t), dx + .001, dy, 0, Math.max(p.w, p.haut ? px * .55 : px * .24) * (1 - t * t * .92), ux * .5, uy * .5 + .3, .8); } }
    }
    maj(bF, fP); maj(bFN, fN);
  }

  /* le buste habillé : le torse du modèle, gonflé par habit(p, n) */
  const tn = normales(V.torse, D.torse), tp = new Float32Array(V.torse.length); for (let i = 0; i < tp.length; i += 3) { const p = [V.torse[i], V.torse[i + 1], V.torse[i + 2]], q = habit(p, [tn[i], tn[i + 1], tn[i + 2]], V); tp.set(q, i); }
  const tN = normales(tp, D.torse), nt = tp.length / 3, tS = new Float32Array(nt * 4), tU = new Float32Array(nt * 2), tD = new Float32Array(nt * 3); for (let i = 0; i < nt; i++) { tS.set([0, -1, 8, 1], i * 4); tU.set([Math.atan2(tp[i * 3], tp[i * 3 + 2]), tp[i * 3 + 1]], i * 2); tD.set([0, -1, 0], i * 3); }
  const oTorse = objet([['aP', tampon(tp), 3], ['aN', tampon(tN), 3], ['aD', tampon(tD), 3], ['aS', tampon(tS), 4], ['aU', tampon(tU), 2]], D.torse);
  /* colle un point à la surface de l'habit, à la distance e : pour y coudre cols, galons et boutons */
  const case_ = v => Math.floor(v / .3), grille = new Map(); for (let i = 0; i < nt; i++) { const c = [0, 1, 2].map(k => case_(tp[i * 3 + k])).join(); grille.has(c) ? grille.get(c).push(i) : grille.set(c, [i]); }
  const tousT = Array.from({ length: nt }, (_, i) => i), pres = q => { const [a, b, c] = q.map(case_), l = []; for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) for (let k = -1; k < 2; k++) l.push(...(grille.get([a + i, b + j, c + k].join()) || [])); return l.length > 40 ? l : tousT; };
  const coller = (q, e = .02) => { const m = Array.from({ length: 12 }, () => [9, 0]); for (const i of pres(q)) { const x = tp[i * 3] - q[0], y = tp[i * 3 + 1] - q[1], z = tp[i * 3 + 2] - q[2], d = x * x + y * y + z * z; if (d < m[11][0]) { let k = 11; while (k && m[k - 1][0] > d) { m[k] = m[k - 1]; k--; } m[k] = [d, i]; } }
    let s = 0, c = [0, 0, 0], n = [0, 0, 0]; for (const [d, i] of m) { const w = 1 / (d + .008); s += w; c = add(c, [tp[i * 3], tp[i * 3 + 1], tp[i * 3 + 2]], w); n = add(n, [tN[i * 3], tN[i * 3 + 1], tN[i * 3 + 2]], w); } n = nz(n); c = c.map(v => v / s); return { p: add(q, n, e - dot(add(q, c, -1), n)), n }; };
  /* le même, en partant d'un point (x, y) vu de face */
  const devant = (x, y, e) => { let b = [9, .9]; for (let i = 0; i < nt; i++) if (tN[i * 3 + 2] > .1) { const d = Math.hypot(tp[i * 3] - x, tp[i * 3 + 1] - y); if (d < b[0]) b = [d, tp[i * 3 + 2]]; } return coller([x, y, b[1]], e); };
  const Fb = Fabrique(); V.tour = y => mesurerCou(V, D.nPeau, y); construire(Fb, V, { coller, devant }); const g = Fb.fin(), oRuban = objet([['aP', tampon(g.P), 3], ['aN', tampon(g.N), 3], ['aD', tampon(g.D), 3], ['aS', tampon(g.S), 4], ['aU', tampon(g.U), 2]], g.I);

  /* l'œil et l'écran */
  const sp = [], si = []; for (let i = 0; i <= 20; i++) for (let j = 0; j <= 32; j++) { const a = i / 20 * Math.PI, b = j / 32 * T; sp.push(Math.sin(a) * Math.cos(b), Math.sin(a) * Math.sin(b), Math.cos(a)); if (i < 20 && j < 32) { const q = i * 33 + j; si.push(q, q + 33, q + 1, q + 1, q + 33, q + 34); } }
  const oOeil = objet([['aP', tampon(new Float32Array(sp)), 3]], new Uint16Array(si)), oEcran = objet([['aP', tampon(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0])), 3]], new Uint16Array([0, 1, 2]));
  const rot = (x, y, z) => { const [a, b, c, d, e, f] = [Math.cos(x), Math.sin(x), Math.cos(y), Math.sin(y), Math.cos(z), Math.sin(z)]; return new Float32Array([c * e + d * b * f, a * f, -d * e + c * b * f, -c * f + d * b * e, a * e, d * f + c * b * e, d * a, -b, c * a]); };
  const retard = [0, 0, 0]; let etat = {};
  return {
    prog, tampon, objet, oPeau, oDents, oFils, oTorse, oRuban, oOeil, oEcran, V, triangles: g.I.length / 3,
    trace(o) { gl.bindVertexArray(o.v); gl.drawElements(gl.TRIANGLES, o.n, o.t, 0); },
    preparer(m, dt, px, grosse = 1) { deformer(m); planter(px); const but = [m.hoche, m.tourne, m.penche], k = 1 - Math.exp(-dt * 3.2); for (let i = 0; i < 3; i++) retard[i] += (but[i] - retard[i]) * k; etat = { m, tete: rot(but[0], but[1], -but[2]), ret: rot(retard[0], retard[1], -retard[2]) }; if (grosse !== 1) for (const r of [etat.tete, etat.ret]) for (let i = 0; i < 9; i++) r[i] *= grosse; }   /* une tête plus grosse, pour le pixel art */,
    poser(P, VP, soleil) { gl.useProgram(P.p); const u = P.u, m = etat.m; gl.uniformMatrix4fv(u.uVP, false, VP); if (u.uSoleil) gl.uniformMatrix4fv(u.uSoleil, false, soleil); gl.uniformMatrix3fv(u.uTete, false, etat.tete); if (u.uRetard) gl.uniformMatrix3fv(u.uRetard, false, etat.ret); gl.uniform3f(u.uPivot, 0, -.85, .05); if (u.uT) gl.uniform1f(u.uT, m.t); if (u.uVent) gl.uniform1f(u.uVent, m.vent); gl.uniform1f(u.uSouffle, m.souffle); return u; },
    /* les deux yeux ; regle(u) reçoit la direction du regard */
    yeux(u, m) { const gx = m.regardX * .40, gy = m.regardY * .24; for (const [q, s] of [[V.oeilG, -1], [V.oeilD, 1]]) { gl.uniform4f(u.uO, q[0], q[1], q[2], q[3] * 1.01); const a = gx + s * .03; if (u.uRegard) gl.uniform3f(u.uRegard, Math.sin(a) * Math.cos(gy), Math.sin(gy), Math.cos(a) * Math.cos(gy)); this.trace(oOeil); } },
    /* une texture de bruit : r fin, g large, b moyen */
    bruit() { const n = 256, d = new Uint8Array(n * n * 4), ha = hasard(77), al = Float32Array.from({ length: n * n }, ha), lire = (x, y, p) => { const e = n / p, fx = x / e, fy = y / e, i = Math.floor(fx), j = Math.floor(fy), u = fx - i, v = fy - j, s = u * u * (3 - 2 * u), t = v * v * (3 - 2 * v), q = (a, b) => al[((b % p + p) % p) * 7919 % n * n + ((a % p + p) % p)]; return (q(i, j) * (1 - s) + q(i + 1, j) * s) * (1 - t) + (q(i, j + 1) * (1 - s) + q(i + 1, j + 1) * s) * t; };
      for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) d.set([255 * (lire(x, y, 128) * .55 + lire(x, y, 64) * .45), 255 * (lire(x, y, 8) * .6 + lire(x + 9, y, 16) * .4), 255 * lire(x, y, 32), 255 * lire(x, y, 256)], (y * n + x) * 4);
      const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, n, n, 0, gl.RGBA, gl.UNSIGNED_BYTE, d); gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); return t; },
    /* la carte des ombres portées */
    ombres(tB, SO, n = 1024) { const pP = prog(VS_PEAU, FS_NOIR), pR = prog(VS_RUBAN, FS_NOIR_R), t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.DEPTH_COMPONENT24, n, n, 0, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT, null); for (const [a, b] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, a, b);
      const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, t, 0); gl.drawBuffers([gl.NONE]);
      return { t, tracer: () => { gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.viewport(0, 0, n, n); gl.clear(gl.DEPTH_BUFFER_BIT); gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(2, 4); this.poser(pP, SO, SO); this.trace(oPeau); const u = this.poser(pR, SO, SO); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tB); gl.uniform1i(u.uBruit, 0); this.trace(oTorse); this.trace(oRuban); gl.disable(gl.POLYGON_OFFSET_FILL); } }; },
    get tete() { return etat.tete; },
  };
}
/* une caméra qui regarde droit devant ; demi = demi-hauteur visible à z = 0 */
export function camera(as, demi, cy, z0 = 9, cx = 0) { const f = z0 / demi, n = 3, F = 16; return new Float32Array([f / as, 0, 0, 0, 0, f, 0, 0, 0, 0, -(F + n) / (F - n), -1, -cx * f / as, -cy * f, z0 * (F + n) / (F - n) - 2 * F * n / (F - n), z0]); }
/* la lumière vue comme une caméra orthographique, pour les ombres portées */
export function soleil(L, c, e) { const z = nz(L), x = nz(cross([0, 1, 0], z)), y = cross(z, x), p = 4; return new Float32Array([x[0] / e, y[0] / e, -z[0] / p, 0, x[1] / e, y[1] / e, -z[1] / p, 0, x[2] / e, y[2] / e, -z[2] / p, 0, -dot(x, c) / e, -dot(y, c) / e, dot(z, c) / p, 1]); }
