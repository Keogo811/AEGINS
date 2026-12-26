/* Style « Pixel » : un personnage de jeu 32 bits, dans son décor.
   Chaque point est calculé à la taille d'un gros pixel (jamais réduit ni flouté) : dégradés en six tons,
   trame de Bayer, contour coloré, et des bulles d'émotion comme dans un RPG. */
import { charger, creerMoteur, camera, soleil, hasard, T, VS_PEAU, VS_RUBAN, VS_OEIL, VS_PLEIN } from './moteur.js';
import { hex, STYLE, DESSIN, L, redessiner, FS_PEAU, FS_OEIL, FS_POIL, FS_DENT, FS_RUBAN } from './dessin.js';
import { TENUES } from './tenues.js';
import { creerDecor } from './decors.js';

const FS_PIXEL = `#version 300 es
precision highp float; uniform sampler2D u0, u1, uFond; uniform ivec2 uN; uniform vec3 uOmbreC, uLumC, uContourC; uniform float uHalo; in vec2 vT; out vec4 o;
const int B[16] = int[16](0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5);
void main(){ ivec2 p = ivec2(gl_FragCoord.xy); vec4 a = texelFetch(u0, p, 0), b = texelFetch(u1, p, 0); vec4 fd = texelFetch(uFond, ivec2(p.x, uN.y - 1 - p.y), 0), dv = texelFetch(uFond, ivec2(p.x, 2 * uN.y - 1 - p.y), 0);
  bool corps = b.z > .004; float bord = 0., prof = 0., form = 0., coul = 0.; for (int i = 0; i < 4; i++) { ivec2 d = ivec2(i == 0 ? 1 : i == 1 ? -1 : 0, i == 2 ? 1 : i == 3 ? -1 : 0), q = clamp(p + d, ivec2(0), uN - 1); vec4 x = texelFetch(u1, q, 0), y = texelFetch(u0, q, 0); bool cx = x.z > .004; if (cx != corps) bord = 1.; if (cx && corps) { prof = max(prof, x.z - b.z); if (i == 0 || i == 3) { form = max(form, length(x.xy - b.xy)); coul = max(coul, length(y.rgb - a.rgb)); } } }
  vec3 c;
  if (corps) {
    float d = (float(B[(p.x & 3) + (p.y & 3) * 4]) + .5) / 16. - .5; float n = 5., v = clamp(a.a, 0., 1.); v = floor(v * n + .5 + d * .62) / n;
    /* une rampe par matière : l'ombre glisse vers le froid, la lumière vers le chaud */
    vec3 mi = a.rgb, om = pow(a.rgb, vec3(1.45, 2.3, 2.0)) * .88 + uOmbreC * .05, som = om * om * .42 + uOmbreC * .30, cl = mix(a.rgb, vec3(1.), .42) * uLumC; c = v < .4 ? mix(som, om, v / .4) : v < .8 ? mix(om, mi, (v - .4) / .4) : mix(mi, cl, (v - .8) / .2);
    float e = b.w * 2.; if (e > .52) c = mix(a.rgb * .25 + uContourC * .5, uContourC, .5); 
    if (prof > .008) c = c * .30 + uContourC * .5; else if (coul > .30 || form > .62) c = c * .52 + uContourC * .3;
    if (bord > .5) c = uContourC;
  } else { c = fd.rgb; if (bord > .5) c = mix(uContourC, c, .0); }
  if (dv.a > .5) c = dv.rgb; o = vec4(floor(c * 31. + .5) / 31., 1.); }`;
const FS_AGRANDIR = `#version 300 es
precision highp float; uniform sampler2D uI; uniform int uP; uniform ivec2 uN; uniform int uH; out vec4 o; void main(){ ivec2 q = ivec2(gl_FragCoord.xy); o = texelFetch(uI, clamp(q / uP, ivec2(0), uN - 1), 0); }`;
const TEINTE = { alice: { ombre: '#2a2f7a', lum: '#f4fbff', contour: '#131436' }, elise: { ombre: '#5a1050', lum: '#fff0dc', contour: '#2c0a22' }, gloria: { ombre: '#3c2058', lum: '#fff6d8', contour: '#1d1028' } };

export async function creerPixel(toile, entite, { base = '/static/avatar/' } = {}) {
  const D0 = await charger(base + 'modeles.bin'), nom = D0.visages[entite] ? entite : 'alice', S = STYLE[nom], C0 = TEINTE[nom], gris = !D0.visages[entite], k = DESSIN[nom], [D, V] = redessiner(D0, D0.visages[nom], { yeux: k.yeux + .16, nez: .34, bouche: .30 });
  const gl = toile.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'low-power' }); if (!gl) throw Error('WebGL2 absent');
  const te = TENUES[nom], M = creerMoteur(gl, D, V, { ...te, sourcils: { ...te.sourcils, n: 60, y: te.sourcils.y + .11, epais: .030, long: .10, w: .0075 }, cils: { haut: 8, bas: 0, L: .085, w: .010 } }), { prog } = M;
  const pPeau = prog(VS_PEAU, FS_PEAU(1)), pPoil = prog(VS_PEAU, FS_POIL(1)), pDent = prog(VS_PEAU, FS_DENT(1)), pRuban = prog(VS_RUBAN, FS_RUBAN(1)), pOeil = prog(VS_OEIL, FS_OEIL(1)), pPixel = prog(VS_PLEIN, FS_PIXEL), pGrand = prog(VS_PLEIN, FS_AGRANDIR), tB = M.bruit(), SO = soleil(L, [0, -.7, .2], 2.9), om = M.ombres(tB, SO);
  const tex = () => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); for (const [a, b] of [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, gl.NEAREST], [gl.TEXTURE_MAG_FILTER, gl.NEAREST]]) gl.texParameteri(gl.TEXTURE_2D, a, b); return t; };
  const t0 = tex(), t1 = tex(), tF = tex(), tS = tex(), fb = gl.createFramebuffer(), fs = gl.createFramebuffer(), rd = gl.createRenderbuffer(); let W = 0, H = 0, P = 2, w = 0, h = 0, decor = null, tempo = 9;
  const cadre = () => { const d = devicePixelRatio || 1, A = Math.round(toile.clientWidth * d), B = Math.round(toile.clientHeight * d); if (!A || !B || (A === W && B === H)) return; W = toile.width = A; H = toile.height = B; P = Math.max(1, Math.round(Math.min(A, B * 1.15) / 330)); w = Math.ceil(W / P); h = Math.ceil(H / P);
    for (const t of [t0, t1, tS]) { gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null); }
    gl.bindFramebuffer(gl.FRAMEBUFFER, fs); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tS, 0); gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t0, 0); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT1, gl.TEXTURE_2D, t1, 0); gl.bindRenderbuffer(gl.RENDERBUFFER, rd); gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, w, h); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, rd); decor = creerDecor(nom, w, h); tempo = 9; };
  const lie = (u, n, i, t) => { if (!u[n]) return; gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, t); gl.uniform1i(u[n], i); };
  const C = Object.entries({ uPeau: S.peau, uLevre: S.levre, uIris: S.iris, uCheveu: S.cheveu, uCouleur: S.sourcil, uHabit: S.habit, uHabit2: S.habit2, uRubanC: S.ruban, uMetal: S.metal, uFleur: S.fleur }).map(([n, h]) => [n, hex(h)]);
  return {
    dessiner(m, dt, humeur = 'neutre', force = 0) {
      cadre(); if (!W) return; tempo += dt; if (tempo < 1 / 14) return; const pas = tempo; tempo = 0;
      const as = w / h, demi = Math.max(2.66, 2.0 / as), VP = camera(as, demi, 2.16 - demi);
      M.preparer({ ...m, sourire: m.sourire * .9, ouvre: m.ouvre * .8, rond: m.rond * .7 }, Math.min(.2, pas), 2 * demi / h, 1.26);
      gl.enable(gl.DEPTH_TEST); gl.disable(gl.BLEND); gl.depthMask(true); om.tracer();
      gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.drawBuffers([gl.COLOR_ATTACHMENT0, gl.COLOR_ATTACHMENT1]); gl.viewport(0, 0, w, h); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      const pose = P => { const u = M.poser(P, VP, SO); lie(u, 'uOmbre', 1, om.t); lie(u, 'uBruit', 0, tB); if (u.uL) gl.uniform3fv(u.uL, L); if (u.uJoue) gl.uniform3f(u.uJoue, m.joue, 0, 0); if (u.uEclat) gl.uniform1f(u.uEclat, m.eclat); for (const [n, c] of C) if (u[n]) gl.uniform3fv(u[n], c); return u; };
      pose(pPeau); M.trace(M.oPeau); pose(pDent); M.trace(M.oDents); M.yeux(pose(pOeil), m); pose(pRuban); M.trace(M.oTorse); M.trace(M.oRuban); pose(pPoil); gl.depthRange(0, .82); M.trace(M.oFils); gl.depthRange(0, 1);
      gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, tF); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, decor(m.t, humeur, force));
      gl.disable(gl.DEPTH_TEST); gl.bindFramebuffer(gl.FRAMEBUFFER, fs); gl.useProgram(pPixel.p); let u = pPixel.u; lie(u, 'u0', 0, t0); lie(u, 'u1', 1, t1); lie(u, 'uFond', 2, tF); gl.uniform2i(u.uN, w, h); gl.uniform3fv(u.uOmbreC, hex(C0.ombre)); gl.uniform3fv(u.uLumC, hex(C0.lum)); gl.uniform3fv(u.uContourC, hex(C0.contour)); M.trace(M.oEcran);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, W, H); gl.useProgram(pGrand.p); u = pGrand.u; lie(u, 'uI', 0, tS); gl.uniform1i(u.uP, P); gl.uniform2i(u.uN, w, h); M.trace(M.oEcran); gl.bindVertexArray(null); toile.style.filter = gris ? 'grayscale(1)' : '';
    },
    detruire() { gl.getExtension('WEBGL_lose_context')?.loseContext(); },
  };
}
