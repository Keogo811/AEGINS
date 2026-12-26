/* Ce que partagent les deux styles dessinés, « Manga » et « Pixel » : couleurs, proportions, et des nuanceurs
   qui ne rendent pas une image mais des valeurs (pigment, clair-obscur, encre, forme), que chaque style interprète. */
import { nz, lisse } from './moteur.js';

export const hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255);
export const STYLE = {
  alice: { peau: '#fbe6d6', levre: '#e59a94', iris: '#4b93d6', cheveu: '#8fc7ee', habit: '#79b3e4', habit2: '#fbf8f0', ruban: '#2b3f7c', metal: '#e2b64f', fleur: '#d8434e', fond: '#6ea9dc', sourcil: '#4c6c92' },
  elise: { peau: '#fbe3cf', levre: '#dd7470', iris: '#b5652f', cheveu: '#b43a34', habit: '#c62b33', habit2: '#fbf4e6', ruban: '#6d1420', metal: '#dba844', fleur: '#e8202c', fond: '#d4313a', sourcil: '#6b2320' },
  gloria: { peau: '#fae2ca', levre: '#d07c6c', iris: '#d3962a', cheveu: '#eec46a', habit: '#dfa232', habit2: '#fbf4e6', ruban: '#2a2230', metal: '#f0c04c', fleur: '#eda31f', fond: '#e0a02c', sourcil: '#8c6122' },
};
/* proportions du dessin : yeux plus grands, nez et bouche plus petits */
export const DESSIN = { alice: { yeux: .46, nez: .30, bouche: .26 }, elise: { yeux: .40, nez: .30, bouche: .20 }, gloria: { yeux: .30, nez: .24, bouche: .18 } };
export const L = nz([-.55, .70, .85]);

export function redessiner(D, V, k) {
  const p = V.p.slice(), e = {}, w = new Float32Array(D.N), out = { ...V, p };
  for (let i = 0; i < D.N; i++) {
    let x = p[i * 3], y = p[i * 3 + 1], z = p[i * 3 + 2];
    for (const c of [V.oeilG, V.oeilD]) { const f = k.yeux * lisse(.50, .10, Math.hypot((x - c[0]) * .8, y - c[1])) * lisse(.35, .6, z); x += (x - c[0]) * f * .80; y += (y - c[1]) * f * 1.12 - f * .03; z += (z - c[2]) * f * .55; w[i] = Math.max(w[i], f); }
    const n = lisse(.30, .10, Math.hypot(x * 1.2, (y + .30) * .8)) * lisse(.85, 1.1, z) * k.nez; x *= 1 - n; z -= (z - .98) * n * .9; y += (-.26 - y) * n * .35;
    const b = lisse(.42, .18, Math.hypot(x, (y + .66) * 1.3)) * lisse(.55, .8, z) * k.bouche; x *= 1 - b; y += (-.64 - y) * b;
    p[i * 3] = x; p[i * 3 + 1] = y; p[i * 3 + 2] = z;
  }
  for (const c of ['oeilG', 'oeilD']) out[c] = [V[c][0], V[c][1] - k.yeux * .03, V[c][2], V[c][3] * (1 + k.yeux * .80)];
  /* les paupières ont plus de chemin à faire */
  for (const [n, { i, d }] of Object.entries(D.expr)) { if (!/clin|ecarq|pliss|sourcil/.test(n)) { e[n] = { i, d }; continue; } const q = d.slice(); for (let j = 0; j < i.length; j++) { const f = 1 + w[i[j]] * 1.12; q[j * 3] *= f; q[j * 3 + 1] *= f; q[j * 3 + 2] *= f; } e[n] = { i, d: q }; }
  return [{ ...D, expr: e }, out];
}

/* p = 1 pour le pixel art : des masses nettes, pas de traits fins */
const COMMUN = p => `#version 300 es
#define PIXEL ${p}.
precision highp float; precision highp sampler2DShadow;
uniform sampler2DShadow uOmbre; uniform sampler2D uBruit; uniform vec3 uL; uniform vec3 uJoue; in vec4 vO; layout(location=0) out vec4 o0; layout(location=1) out vec4 o1;
float bruit(vec2 p){ return texture(uBruit, p).r; }
float ombre(float f, float b){ vec3 q = vO.xyz * .5 + .5; float s = 0.; for (int i = 0; i < 4; i++) s += texture(uOmbre, vec3(q.xy + f * vec2(float(i & 1) - .5, float(i >> 1) - .5), q.z - b)); return s * .25; }
/* pigment, valeur (0 noir, 1 papier), encre, et la forme (normale, profondeur) pour les contours */
void rends(vec3 c, float v, float e, vec3 n, float id){ o0 = vec4(c, clamp(v, 0., 1.)); o1 = vec4(n.xy * .5 + .5, clamp(gl_FragCoord.z, 0., 1.), clamp(e, 0., 1.) * .5 + id); }`;
export const FS_PEAU = p => COMMUN(p) + `
uniform vec3 uPeau, uLevre, uCheveu; in vec3 vN, vR, vP; in vec4 vL;
void main(){ vec3 n = normalize(vN); float ax = abs(vR.x); vec3 plat = vR.y > -1.0 ? normalize(mix(n, vec3(0., 0., 1.), .72)) : n;   /* pas de contour au milieu des joues */
  if (vL.y > .80) { rends(vec3(.55, .20, .20), .22, .0, n, 0.); return; }
  /* les joues s'éclairent comme une boule lisse : c'est ce que ferait un dessinateur */
  float lisseJ = smoothstep(-1.02, -.85, vR.y) * smoothstep(.40, .75, vR.z) * smoothstep(.10, .24, length(vec2(vR.x, (vR.y + .30) * .8))) * .92; vec3 nl = normalize(mix(n, normalize(vec3(vR.x * 1.25, vR.y * .8 + .22, .85)), lisseJ));
  float s = ombre(.006, .006), d = dot(nl, uL), v = .52 + .50 * smoothstep(-.10, .45, d); v = min(v, mix(.50, 1., s)); v *= mix(.55, 1., smoothstep(.12, .55, vL.z)); if (vR.y > -1.0) v = max(v, .50);
  vec3 c = uPeau; float lv = smoothstep(.35, .7, vL.x); c = mix(c, uLevre, lv * mix(.30, .62, smoothstep(.25, -.35, n.y))); v = mix(v, max(v, .86), lv);
  float j = exp(-30. * dot(vec2(ax - .44, vR.y + .33), vec2(ax - .44, (vR.y + .33) * 1.9))) * (.30 + uJoue.x * .75) + .25 * exp(-90. * dot(vR.xy - vec2(0., -.33), vR.xy - vec2(0., -.33))) * step(.9, vR.z); c = mix(c, vec3(.96, .55, .50), clamp(j, 0., .8));
  /* le nez : une ombre dessous, deux narines */ float na = smoothstep(.22, .05, length(vec2(vR.x, (vR.y + .40) * 1.2))) * step(.8, vR.z); v = mix(v, max(v, .84), na * (1. - smoothstep(-.10, -.55, n.y))); v = min(v, mix(1., .58, na * smoothstep(-.15, -.60, n.y)));
  float cr = smoothstep(.56, .66, vR.y + .55 * smoothstep(.55, -.05, vR.z) - .14 * smoothstep(.45, .62, ax)); c = mix(c, uCheveu, cr); v = mix(v, .34, cr);
  float e = smoothstep(.46, .60, vL.w) * smoothstep(-.02, .035, vR.y) ; e = max(e, smoothstep(.62, .75, vL.w) * .22); e = max(e, smoothstep(.30, .75, vL.y) * .9); e = max(e, na * smoothstep(.34, .16, vL.z) * .85); e = max(e, step(vR.y, -.3) * smoothstep(.30, .62, vL.w) * .95);
  rends(c, v, e, plat, 0.); }`;
export const FS_OEIL = p => COMMUN(p) + `
uniform vec3 uRegard, uIris; uniform float uEclat; in vec3 vL, vN, vP;
void main(){ vec3 q = normalize(vL); float a = acos(clamp(dot(q, uRegard), -1., 1.)); vec3 h = normalize(cross(vec3(0., 1., 0.), uRegard)), k = cross(uRegard, h); vec2 p = vec2(dot(q, h), dot(q, k)); float g = atan(p.y, p.x), R = .68, r = a / R;
  float haut = smoothstep(.10, .55, q.y); vec3 c = vec3(1., .99, .97); float v = mix(1., .55, haut), e = 0.;
  if (r < 1.06) { float f = bruit(vec2(g / 6.2832, .3)); c = uIris; v = mix(.98, .40, smoothstep(-.55, .45, p.y / sin(R))); v = min(v, mix(1., .55, smoothstep(.72, .98, r)));
    e = smoothstep(.90, .97, r) * smoothstep(1.06, 1.0, r) * .95; e = max(e, smoothstep(.50, .62, f) * smoothstep(.42, .55, r) * smoothstep(.98, .80, r) * .55 * smoothstep(-.9, .4, p.y / sin(R)) );
    float P = .40 + .06 * uEclat; e = max(e, smoothstep(P + .05, P - .03, r)); v = mix(v, .1, smoothstep(P + .04, P - .02, r)); }
  /* le blanc du papier, laissé en réserve */
  float b = max(smoothstep(.20, .15, length((p - vec2(-.24, .26)) * vec2(1.15, .85))), smoothstep(.10, .06, length(p - vec2(.24, -.26)))); if (r < 1.1) { c = mix(c, vec3(1.), b); v = mix(v, 1., b); e *= 1. - b; }
  rends(c, v, e, vec3(0., 0., 1.), 0.); }`;
export const FS_POIL = p => COMMUN(p) + `
uniform vec3 uCouleur; in vec3 vN, vR, vP; in vec4 vL; void main(){ rends(mix(vec3(.12, .08, .10), uCouleur, vL.x), .1, mix(1., .72, vL.x), vec3(0., 0., 1.), 0.); }`;
export const FS_DENT = p => COMMUN(p) + `
in vec3 vN, vR, vP; in vec4 vL; void main(){ rends(vec3(1., .98, .95), .92, 0., vec3(0., 0., 1.), 0.); }`;
export const FS_RUBAN = p => COMMUN(p) + `
uniform vec3 uCheveu, uHabit, uHabit2, uRubanC, uMetal, uFleur; in vec3 vN, vR, vP, vD; in vec4 vS; in vec2 vU;
void main(){ vec3 n = normalize(vN); if (n.z < 0.) n = -n; float m = vS.z, d = dot(n, uL), v, e = 0.; vec3 c; float s = ombre(.007, .012);
  if (m > .1 && m < .5) discard;   /* les cheveux fous sont trop fins pour un crayon */
  if (m < .5 || m > 8.5) { float bord = min(vU.x, 1. - vU.x) * 2., b = texture(uBruit, vec2(vU.x * .045 + vS.x * .173, vS.x * .31 + vU.y * .008)).r;
    if (m < .5 && (bord + (b - .5) * .7 < .16 || vU.y + (b - .5) * .5 > .99)) discard;
    float hl = smoothstep(.16, .04, abs(dot(normalize(vD), normalize(uL + vec3(0., 0., 1.))) + .05 + (b - .5) * .30));
    c = uCheveu; v = .30 + .55 * smoothstep(-.2, .8, d) * mix(.45, 1., s); v = mix(v, 1., hl * s * .9); v *= mix(.50, 1., vS.w); v = min(v, .97);
    float f = m > 8.5 ? fract(vU.x * 5.) : fract(vU.x * 2.6 + vS.x * .7 + (b - .5) * .5);  e = smoothstep(.11, .03, abs(f - .5)) * (.75 - .55 * hl) * smoothstep(.02, .15, vU.y) * mix(.45, 1., b); if (m < .5) e = max(e, smoothstep(.30, .18, bord + (b - .5) * .7) * .55);
    if (PIXEL > .5) { float q = m > 8.5 ? fract(vU.x * 3.) : fract(vU.x * 1.2 + vS.x * .7 + (b - .5) * .3); e = 0.; v = .34 + .42 * smoothstep(-.2, .8, d) * mix(.45, 1., s) + (b - .5) * .30 + hl * s * .42 * step(.42, b); v *= mix(.42, 1., vS.w); v -= smoothstep(.16, .05, abs(q - .5)) * .26; if (m < .5) v -= smoothstep(.36, .20, bord) * .16; }
    rends(c, v, e, n, 0.); return; }
  v = .42 + .58 * smoothstep(-.1, .65, d); v = min(v, mix(.46, 1., s)); v *= mix(.6, 1., vS.w);
  if (m < 1.5) c = uHabit; else if (m < 2.5) { c = uHabit2; v = min(v, mix(.45, 1., smoothstep(.55, 1., vS.w))); e = smoothstep(.72, .60, vS.w) * .5; } else if (m < 3.5) { c = uMetal; e = smoothstep(.12, .02, abs(fract(vU.x * 2. + .25) - .5)) * .55; v = .35 + .7 * smoothstep(.1, .85, d); } else if (m < 4.5) discard;
  else if (m < 5.5) { c = uFleur; e = smoothstep(.06, .01, abs(vU.x - .5)) * .4 * smoothstep(.9, .4, vU.y); v = max(v, .55); } else if (m < 6.5) { c = uFleur * .8; v = .5; } else if (m < 7.5) { c = uRubanC; v *= .82; }
  else { c = uHabit; float p = texture(uBruit, vec2(vR.x * .55 + vR.z * .3, vR.y * .10)).g; v -= smoothstep(.50, .66, p) * .20; }
  rends(c, v, e, n, 0.); }`;
