/* Style « Gravure » : un portrait de cinéma en 3D. Peau, yeux, cheveux et étoffes éclairés comme en studio ;
   tout est dessiné par des lignes de lumière, comme un billet gravé ou l'image d'une machine. */
import { charger, creerMoteur, camera, soleil, nz, hasard, T, VS_PEAU, VS_RUBAN, VS_OEIL, VS_PLEIN } from './moteur.js';
import { TENUES } from './tenues.js';

const hex = h => [1, 3, 5].map(i => Math.pow(parseInt(h.slice(i, i + 2), 16) / 255, 2.2));
const STYLE = {
  alice: { peau: '#f6d9cc', joue: '#ee8f8c', levre: '#d9767c', iris: '#4f9fe0', iris2: '#1c4a8e', ch1: '#2f629f', ch2: '#9fd2f7', reflet: '#eef9ff', sourcil: '#7590ab', cle: '#fff1e2', contre: '#7fc4ff', contre2: '#5b7be0', ciel: '#2c3a63', sol: '#3a2a35', habit: '#5d9bd0', habit2: '#f7f5f2', ruban: '#24376e', metal: '#e9c46a', taches: .35 },
  elise: { peau: '#f8dcca', joue: '#f07a6c', levre: '#cf5a5a', iris: '#6e4128', iris2: '#1c0b08', ch1: '#07060a', ch2: '#2c2830', reflet: '#c9d4ff', sourcil: '#2c2226', cle: '#ffeeda', contre: '#ff8f74', contre2: '#ff3f4a', ciel: '#4a2836', sol: '#40201f', habit: '#8f1420', habit2: '#f6ead8', ruban: '#4c0710', metal: '#ecc777', taches: 0 },
  gloria: { peau: '#f4d6c0', joue: '#e88a72', levre: '#c0605a', iris: '#d99a2c', iris2: '#5c3208', ch1: '#8a6433', ch2: '#e6c485', reflet: '#fff3d6', sourcil: '#a07a48', cle: '#fff0dc', contre: '#ffdca0', contre2: '#e8913a', ciel: '#3d3550', sol: '#41301f', habit: '#34364a', habit2: '#efe4d0', ruban: '#191722', metal: '#ecca84', taches: 0 },
};
const DEMI = 2.26;   /* demi-hauteur visible */
const L = nz([-.40, .56, 1.0]);

const COMMUN = `#version 300 es
precision highp float; precision highp sampler2DShadow;
uniform sampler2DShadow uOmbre; uniform sampler2D uBruit; uniform vec3 uL, uCle, uContre, uContre2, uCiel, uSol, uPeau, uJoueC, uLevre; uniform float uEclat, uT, uTrait; uniform vec3 uJoue; in vec4 vO; out vec4 o;
float bruit(vec2 p){ return texture(uBruit, p).r; }
const vec2 D8[8] = vec2[](vec2(-.94,-.10), vec2(.60,.75), vec2(-.30,.86), vec2(.92,-.32), vec2(.12,-.92), vec2(-.52,-.62), vec2(.30,.18), vec2(-.42,.26));
float ombre(float flou, float biais){ vec3 q = vO.xyz * .5 + .5; if (q.x < 0. || q.x > 1. || q.y < 0. || q.y > 1.) return 1.; float a = 6.283 * fract(52.98 * fract(dot(gl_FragCoord.xy, vec2(.0671, .00584)))), s = 0.; mat2 r = mat2(cos(a), sin(a), -sin(a), cos(a)) * flou; for (int i = 0; i < 8; i++) s += texture(uOmbre, vec3(q.xy + r * D8[i], q.z - biais)); return s / 8.; }
float ggx(float nh, float a){ a *= a; float d = nh * nh * (a - 1.) + 1.; return a / (3.1416 * d * d); }
vec3 ton(vec3 c){ c *= .50; c = (c * (2.51 * c + .03)) / (c * (2.43 * c + .59) + .14); return pow(clamp(c, 0., 1.), vec3(1. / 2.2)); }
vec3 oeilV(vec3 p){ return normalize(vec3(0., -.9, 9.) - p); }
vec3 ambiance(vec3 n){ return mix(uSol, uCiel, n.y * .5 + .5) * 1.0 + uCle * .20 * max(0., dot(n, normalize(vec3(.65, -.05, .75)))); }
vec3 contre(vec3 n, vec3 v, float g){ float f = pow(1. - max(0., dot(n, v)), g); vec3 a = normalize(vec3(.92, .38, -.42)), b = normalize(vec3(-.95, .25, -.55)); return (uContre * pow(max(0., dot(n, a) + .12), 1.3) * 2.6 + uContre2 * pow(max(0., dot(n, b) + .05), 1.4) * 1.5) * mix(.12, 1., f) * (.55 + uEclat * .8); }
/* le burin : une ligne de lumière à la fois ; plus c'est clair, plus la ligne est large ; k = force du filtre */
vec3 burin(vec3 c, float p, float k){ float t = dot(c, vec3(.35, .5, .15)), d = abs(fract(p) - .5) * 2., w = clamp(pow(max(t, 0.), .50) * 1.20 + .05, .10, .95), a = fwidth(p) * 1.5, g = smoothstep(w + a, w - a, d), m = mix(g, min(1., w), smoothstep(.45, 1.1, a)); return mix(c, c * 1.22 * m + uContre * .012 * (1. - m), k); }`;
const FS_PEAU = COMMUN + `
uniform vec3 uCh; uniform float uTaches; in vec3 vN, vR, vP; in vec4 vL;
void main(){
  if (vL.y > .92) { o = vec4(ton(vec3(.085, .022, .024) * (.4 + vL.z)), 1.); return; }
  vec3 n0 = normalize(vN), v = oeilV(vP); vec2 q = vR.xy * 1.9 + vR.z * .55;
  /* grain de la peau */
  vec2 e = vec2(1. / 256., 0.); float h = bruit(q), lv = smoothstep(.25, .8, vL.x); vec3 g = vec3(bruit(q + e.xy) - h, bruit(q + e.yx) - h, 0.); vec3 n = normalize(n0 - g * mix(.22, .10, lv) + vec3(-sin(vR.x * 190.) * .10 * lv, 0., 0.));
  float ax = abs(vR.x), ao = mix(pow(clamp(vL.z * 1.12, 0., 1.), 1.25), 1., .30 * step(.4, vR.z));
  /* couleurs : joues, nez, oreilles, paupières, lèvres */
  vec3 c = uPeau * (.95 + .10 * texture(uBruit, q * .11).g); float rose = .42 * exp(-6. * dot(vec2(ax - .40, vR.y + .38), vec2(ax - .40, (vR.y + .38) * 1.6))) + .34 * exp(-60. * dot(vR.xy - vec2(0., -.38), vR.xy - vec2(0., -.38))) * step(.9, vR.z) + .55 * smoothstep(.70, .80, ax) + .16 * exp(-24. * dot(vR.xy - vec2(0., -.96), vR.xy - vec2(0., -.96)));
  rose += uJoue.x * .62 * exp(-13. * dot(vec2(ax - .42, vR.y + .36), vec2(ax - .42, (vR.y + .36) * 1.7)));
  c = mix(c, uJoueC * .92, clamp(rose, 0., .8)); float pp = exp(-55. * dot(vec2(ax - .30, (vR.y - .02) * 1.25), vec2(ax - .30, (vR.y - .02) * 1.25))); c = mix(c, uJoueC * .62, pp * .06 * (.6 + .6 * ao));
  float ta = smoothstep(.70, .82, texture(uBruit, q * .42 + .3).b) * uTaches * exp(-7. * dot(vec2(ax - .24, (vR.y + .28) * 2.2), vec2(ax - .24, (vR.y + .28) * 2.2))); c = mix(c, vec3(.50, .24, .13), ta * .55);
  c = mix(c, uLevre * (.80 + .3 * h), lv * .66); c *= 1. - .45 * vL.w * step(vR.y, -.3);
  float pau = step(-.2, vR.y); c = mix(c, vec3(.20, .085, .065), vL.w * .55 * pau); c = mix(c, vec3(.035, .014, .013), smoothstep(.55, .85, vL.w) * .92 * pau);
  /* cuir chevelu */
  float cr = smoothstep(.50, .66, vR.y - .10 * smoothstep(.9, .2, vR.z) + .55 * smoothstep(.55, -.05, vR.z) - .14 * smoothstep(.45, .62, ax)); cr = max(cr, smoothstep(.12, -.10, vR.z) * smoothstep(-1.05, -.75, vR.y) * smoothstep(.80, .70, ax)); c = mix(c, uCh, cr * .96);
  float s = mix(1., ombre(.0085, .0045), .90), nl = dot(n, uL), nl0 = dot(n0, uL);
  /* la lumière traverse un peu la peau : le terminateur vire au rouge */
  vec3 w = vec3(.46, .24, .17), d = pow(clamp((vec3(mix(nl, nl0, .7), mix(nl, nl0, .35), nl) + w) / (1. + w), 0., 1.), vec3(1.35)); d *= pow(vec3(s), vec3(.82, 1.02, 1.10));
  vec3 lum = uCle * d * 1.78 + ambiance(n0) * pow(vec3(ao), vec3(.75, 1.05, 1.15)) * 1.15; vec3 r = c * lum * mix(vec3(.62, .42, .38), vec3(1.), pow(ao, .8));
  vec3 H = normalize(uL + v); float nh = max(0., dot(n, H)), hv = max(0., dot(H, v)), F = .028 + .97 * pow(1. - hv, 5.), gl = mix(ggx(nh, .46) * .62 + ggx(nh, .27) * .30, ggx(nh, .24) * .9, lv);
  float t = exp(-9. * (vR.x * vR.x)) * .35 + .65; r += uJoueC * uCle * .035 * smoothstep(.25, .7, ao); r += uCle * gl * F * 2.4 * max(0., nl) * s * t * ao * (1. - cr); 
  vec3 H2 = normalize(normalize(vec3(.75, .25, .75)) + v); r += uCiel * ggx(max(0., dot(n, H2)), .38) * .09 * ao * (1. - cr) * (1. + lv);
  r += contre(n, v, 2.2) * c * .85 * ao * mix(1., .35, cr) + contre(n0, v, 4.) * .10 * ao;
  r = burin(r, (vR.y * .93 + vR.z * .30 + .012 * sin(vR.x * 9.)) * uTrait, mix(.90, .45, lv));
  o = vec4(ton(r), 1.); }`;
const FS_OEIL = COMMUN + `
uniform vec3 uRegard, uIris, uIris2; uniform vec4 uO; uniform float uClin; in vec3 vL, vN, vP;
void main(){ vec3 q = normalize(vL), n = normalize(vN), v = oeilV(vP); float a = acos(clamp(dot(q, uRegard), -1., 1.)); vec3 h = normalize(cross(vec3(0., 1., 0.), uRegard)), k = cross(uRegard, h); float s = ombre(.004, .006);
  float R = .60, w = fwidth(a) * 1.4;
  /* l'iris est en retrait derrière la cornée : la réfraction le décale */
  vec3 vl = vec3(v.x, v.y, v.z); vec2 pl = vec2(dot(q, h), dot(q, k)), pr = pl - vec2(dot(vl, h), dot(vl, k)) * .10 * (1. - smoothstep(0., R, a)); float rr = length(pr) / sin(R), g = atan(pr.y, pr.x);
  float haut = smoothstep(.62, -.05, q.y + .06), bas = smoothstep(-.75, -.30, q.y), lid = haut * bas * mix(.35, 1., smoothstep(1., .72, abs(q.x)));
  vec3 bl = mix(vec3(.80, .75, .74), vec3(.80, .52, .48), smoothstep(.45, .95, abs(q.x)) * .55); bl *= (uCle * (.30 + .75 * max(0., dot(n, uL) * .5 + .5) * mix(.55, 1., s)) + ambiance(n) * .5) * mix(.16, 1., lid) * .95;
  float gt = g / 6.2832, f = smoothstep(.2, .8, texture(uBruit, vec2(gt, rr * .05)).b * .55 + bruit(vec2(gt, rr * .035 + .3)) * .45); float cou = smoothstep(.36, .60, rr + (f - .5) * .22);
  vec3 ir = mix(uIris * 1.25 + vec3(.05, .035, .01), uIris, cou); ir = mix(ir, uIris2, smoothstep(.66, 1.0, rr + (f - .5) * .12)); ir *= .22 + 1.35 * f; float ca = .5 + .5 * dot(normalize(pr + 1e-4), normalize(vec2(.45, -.75))); ir *= .55 + 1.5 * ca * smoothstep(.30, .85, rr) * mix(.7, 1.2, uEclat);
  float P = .37 + .05 * uEclat; ir = mix(vec3(.004), ir, smoothstep(P - .05, P + .05, rr + (f - .5) * .05)); ir *= uCle * mix(.22, 1.05, haut) * mix(.72, 1., s);
  vec3 c = mix(ir, bl, smoothstep(R - .05, R + .035, a));
  c *= mix(1., .82, smoothstep(.10, 0., abs(a - R)));
  /* reflets : une fenêtre haute, un rappel en bas */
  vec3 b = normalize(mix(q, uRegard, -.45 * (1. - smoothstep(0., R * 1.15, a)))); vec3 rf = reflect(-v, normalize(n + (b - q) * .6)); vec2 fe = vec2(rf.x + .42, rf.y - .60); float cr = smoothstep(R * 1.25, R * .9, a);
  float fen = smoothstep(.17, .12, abs(fe.x)) * smoothstep(.21, .16, abs(fe.y)) * smoothstep(.008, .022, abs(fe.x + .01)) ; c += uCle * 2.1 * fen * mix(.25, 1., cr) * mix(.4, 1., lid); vec2 f2 = vec2(rf.x - .50, rf.y + .40); c += uContre * .35 * smoothstep(.16, .05, length(f2)) * cr;
  c += uContre * .05 * pow(1. - max(0., dot(n, v)), 2.);
  o = vec4(ton(c), 1.); }`;
const FS_POIL = COMMUN + `
uniform vec3 uCouleur, uCil; in vec3 vN, vR, vP; in vec4 vL; void main(){ vec3 n = normalize(vN); float s = ombre(.004, .02); vec3 c = mix(uCil, uCouleur * (.75 + .5 * vL.z), vL.x); c = c * (uCle * (.35 + max(0., dot(n, uL)) * 1.2 * s) + ambiance(n)); o = vec4(ton(c), 1.); }`;
const FS_DENT = COMMUN + `
in vec3 vN, vR, vP; in vec4 vL; void main(){ vec3 n = normalize(vN); o = vec4(ton(vec3(.62, .57, .52) * (uCle * max(0., dot(n, uL)) * .55 + .10) * smoothstep(-1.02, -.70, vR.y) ), 1.); }`;
const FS_RUBAN = COMMUN + `
uniform vec3 uCh1, uCh2, uReflet, uHabit, uHabit2, uRubanC, uMetal; uniform float uPlanche; in vec3 vN, vR, vP, vD; in vec4 vS; in vec2 vU;
float brin(float x, float g){ return smoothstep(.22, .80, texture(uBruit, vec2(x * .085 + g * .173, g * .31 + vU.y * .010)).r * .7 + texture(uBruit, vec2(x * .22 + g * .37, g * .11 + vU.y * .02)).r * .3); }
vec3 etoffe(vec3 c, vec3 n, vec3 v, float s, float ao, float duvet){ float nl = max(0., (dot(n, uL) + .18) / 1.18); vec3 r = c * (uCle * nl * mix(.16, 1., s) * 2.1 + ambiance(n) * 1.1 * ao); r += c * duvet * pow(1. - max(0., dot(n, v)), 2.6) * (uCle * .9 * mix(.3, 1., s) + uContre * .5); return (r + contre(n, v, 1.6) * (c * .8 + .02)) * ao; }
void main(){ vec3 n = normalize(vN), v = oeilV(vP), c; float m = vS.z, al = 1.; bool cheveu = m < .5 || m > 8.5; if (dot(n, v) < 0.) n = -n;
  if (cheveu) {
    float b = brin(vU.x, vS.x), bord = min(vU.x, 1. - vU.x) * 2.; al = smoothstep(.0, .32, bord + (b - .5) * .7) * smoothstep(1.02, .55, vU.y + (b - .5) * .85 * smoothstep(.45, 1., vU.y)) ; if (m > 8.5) al = 1.; al = clamp((al - .42) / max(fwidth(al), .02) + .5, 0., 1.);
    if (al < .05) discard;
    vec3 t = normalize(vD); float s = ombre(.010, .014); s = mix(s, 1., .22); float j = (b - .5); vec3 t1 = normalize(t + n * (-.10 + j * .34)), t2 = normalize(t + n * (.13 + j * .5)), h = normalize(uL + v); float th1 = dot(t1, h), th2 = dot(t2, h); float s1 = pow(sqrt(max(0., 1. - th1 * th1)), 190.), s2 = pow(sqrt(max(0., 1. - th2 * th2)), 38.);
    float d = clamp((dot(n, uL) * .75 + .42) / 1.17, 0., 1.); d = pow(d, 1.15); vec3 base = mix(uCh1, uCh2, clamp(b * .85 + .16 * vU.y, 0., 1.)); float ao = vS.w;
    c = base * (uCle * d * mix(.14, 1., s) * 1.75 + ambiance(n) * 1.05 * ao) * mix(.45, 1., ao); c += uReflet * uCle * (s1 * 1.1 * smoothstep(.15, .8, b)) * d * s * ao + uCh2 * uCle * s2 * 1.5 * d * s * ao * (.25 + 1.2 * b);
    float f = pow(1. - max(0., dot(n, v)), 2.4); c += (uContre * max(0., dot(n, normalize(vec3(.92, .38, -.42))) + .25) * 1.7 + uContre2 * max(0., dot(n, normalize(vec3(-.95, .25, -.55))) + .2) * 1.1) * mix(uCh2, vec3(1.), .25) * (.10 + f) * (.45 + uEclat * .8) * (.35 + b) * ao;
    c = burin(c, vU.x * 5. + vS.x, .62);
    o = vec4(ton(c), al); return; }
  float s = ombre(.007, .010), ao = vS.w;
  if (m < 1.5) { c = etoffe(uHabit * (.88 + .24 * bruit(vR.xy * 5.)), n, v, s, ao, .55); }
  else if (m < 2.5) { float tr = .5 + .5 * sin(vU.x * 900.); c = etoffe(uHabit2 * (.92 + .10 * bruit(vR.xy * 7.)), n, v, s, ao, .25) * .82; }
  else if (m < 3.5) { vec3 r = reflect(-v, n); float e = smoothstep(-.35, .75, r.y) * .8 + .9 * smoothstep(.70, .95, dot(r, uL)) + .5 * smoothstep(.55, .9, dot(r, normalize(vec3(.92, .38, -.2)))); float tors = .72 + .28 * sin(vU.x * 6.283 * 2. + vS.x); c = uMetal * vec3(1.12, .96, .74) * (e * mix(.5, 1., s) * 1.7 + .28) * ao * tors + uCle * pow(max(0., dot(r, uL)), 60.) * .9 * s; }
  else if (m < 4.5) { vec3 r = reflect(-v, n); float g = pow(max(0., dot(r, uL)), 5.), b = smoothstep(.14, 0., min(vU.x, 1. - vU.x)); c = uContre * (.10 + b * .5) + uCle * g * 1.5; al = min(1., .20 + g + b * .7); o = vec4(ton(c) * al, al); return; }
  else if (m < 5.5) { float ve = smoothstep(.10, 0., abs(vU.x - .5)); c = uPlanche > .5 ? mix(vec3(.80, .42, .04), vec3(1., .78, .25), vU.y) : mix(vec3(.62, .008, .015), vec3(.95, .06, .05), vU.y); c = etoffe(c * mix(1.1, .72, ve), n, v, s, ao, .5) * 1.15 + c * .10; }
  else if (m < 6.5) { c = mix(uPlanche > .5 ? vec3(.8, .45, .06) : vec3(.70, .02, .03), uMetal, smoothstep(.55, 1., vU.y)) * (uCle * .8 * mix(.4, 1., s) + .15); }
  else if (m < 7.5) { c = etoffe(uRubanC, n, v, s, ao, 1.6) + uCle * pow(max(0., dot(reflect(-v, n), uL)), 14.) * .10 * s; }
  else { /* le buste : plis larges, trame fine */
    float pl = texture(uBruit, vec2(vR.x * .55 + vR.z * .3, vR.y * .10)).g - .5, p2 = texture(uBruit, vec2(vR.x * 1.3 - vR.y * .5, vR.y * .42)).g - .5; n = normalize(n + vec3(pl * 1.0 + p2 * .55, p2 * .5, 0.)); ao *= 1. - .5 * smoothstep(0., .35, -pl - p2 * .5); c = etoffe(uHabit * (.86 + .22 * bruit(vec2(vU.x * 3., vR.y * 2.))), n, v, s, ao, .55); }
  c = burin(c, m > 2.5 && m < 3.5 ? 0. : (vR.y * .85 + vR.z * .30) * uTrait * .9, m > 2.5 && m < 3.5 || m > 4.5 && m < 6.5 ? 0. : .85);
  o = vec4(ton(c), 1.); }`;
/* des éclats de données qui se détachent des cheveux */
const VS_POINT = `#version 300 es
precision highp float; uniform mat4 uVP; uniform mat3 uRetard; uniform vec3 uPivot; uniform float uT, uVent, uD; in vec3 aP, aN; out float vA, vK;
void main(){ float k = fract(aN.x + uT * aN.y * (.5 + uVent)); vec3 p = uRetard * (aP - uPivot) + uPivot + vec3(.55 + .9 * uVent, .60 - .3 * k, -.2) * k * (.6 + aN.z) + .10 * vec3(sin(uT * .8 + aN.x * 40.), cos(uT * .6 + aN.x * 70.), 0.) * k; vA = sin(min(1., k * 6.) * 1.57) * (1. - k); vK = aN.z; gl_Position = uVP * vec4(p, 1.); gl_PointSize = uD * (1.8 + aN.z * 4.2); }`;
const FS_POINT = `#version 300 es
precision highp float; uniform vec3 uContre, uReflet; uniform float uEclat; in float vA, vK; out vec4 o; void main(){ vec2 q = abs(gl_PointCoord - .5) * 2.; float d = length(q), a = vK > .55 ? step(max(q.x, q.y), .62) : exp(-d * d * 5.) * step(d, 1.); a *= vA * (.9 + uEclat * .9); o = vec4(mix(uContre, uReflet, vK) * a, a * .5); }`;
/* le tirage : flou d'arrière-plan, halo des hautes lumières, grain */
const FS_FLOU = `#version 300 es
precision mediump float; uniform sampler2D uI; uniform vec2 uD; in vec2 vT; out vec4 o; void main(){ vec4 c = texture(uI, vT) * .227; c += (texture(uI, vT + uD * 1.385) + texture(uI, vT - uD * 1.385)) * .316 + (texture(uI, vT + uD * 3.231) + texture(uI, vT - uD * 3.231)) * .0703; o = c; }`;
const FS_TIRAGE = `#version 300 es
precision highp float; uniform sampler2D uI, uF; uniform float uT, uGris; in vec2 vT; out vec4 o; void main(){ vec4 c = texture(uI, vT), f = texture(uF, vT); float fl = smoothstep(.40, .0, vT.y) * .5; c = mix(c, f, fl);
  vec3 h = max(vec3(0.), f.rgb - .42); c.rgb += h * h * .5 + h * .06; c.a = max(c.a, min(1., dot(h, vec3(.5)))); float lu = dot(c.rgb, vec3(.3, .55, .15)); c.rgb = mix(vec3(lu), c.rgb, .84); c.rgb = mix(c.rgb, c.rgb * c.rgb * (3. - 2. * c.rgb), .25); float g = fract(sin(dot(gl_FragCoord.xy + fract(uT) * 61., vec2(12.9898, 78.233))) * 43758.5453) - .5; c.rgb += g * .022 * c.a; c.rgb = mix(c.rgb, vec3(dot(c.rgb, vec3(.3, .55, .15))), uGris); float bas = smoothstep(0., .20, vT.y); o = c * bas; }`;

export async function creerGravure(toile, entite, { base = '/static/avatar/', dprMax = () => 1.75 } = {}) {
  const D = await charger(base + 'modeles.bin'), nom = STYLE[entite] ? entite : 'alice', V = D.visages[nom], S = STYLE[nom], gris = !STYLE[entite];
  const gl = toile.getContext('webgl2', { antialias: false, alpha: true, premultipliedAlpha: true, powerPreference: 'low-power' }); if (!gl) throw Error('WebGL2 absent');
  const M = creerMoteur(gl, D, V, TENUES[nom]), { prog } = M;
  const pPeau = prog(VS_PEAU, FS_PEAU), pPoil = prog(VS_PEAU, FS_POIL), pDent = prog(VS_PEAU, FS_DENT), pRuban = prog(VS_RUBAN, FS_RUBAN), pOeil = prog(VS_OEIL, FS_OEIL), pFlou = prog(VS_PLEIN, FS_FLOU), pTirage = prog(VS_PLEIN, FS_TIRAGE), pPoint = prog(VS_POINT, FS_POINT);
  const NP = 150, ha = hasard(3), pp = [], pq = []; for (let i = 0; i < NP; i++) { const a = ha() * T, y = 1.05 - ha() * 2.0, q = Math.sqrt(Math.max(.1, 1 - (y / 1.35) ** 2)); pp.push(Math.sin(a) * q * .95, y, .25 + Math.cos(a) * q * .8); pq.push(ha(), .05 + ha() * .10, ha()); } const oPoint = M.objet([['aP', M.tampon(new Float32Array(pp)), 3], ['aN', M.tampon(new Float32Array(pq)), 3]]);
  const tex = (w, h, i, f, t, d, fi = gl.LINEAR) => { const x = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, x); gl.texImage2D(gl.TEXTURE_2D, 0, i, w, h, 0, f, t, d); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, fi); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR); return x; };
  const tB = M.bruit();
  const SO = soleil(L, [0, -.7, .2], 2.3), om = M.ombres(tB, SO);
  let W = 0, H = 0, cib = null;
  const jeter = () => { if (cib) { for (const f of cib.f) gl.deleteFramebuffer(f); for (const t of cib.t) gl.deleteTexture(t); for (const r of cib.r) gl.deleteRenderbuffer(r); cib = null; } };
  const cadre = () => { const d = Math.min(devicePixelRatio || 1, dprMax()), w = Math.round(toile.clientWidth * d), h = Math.round(toile.clientHeight * d); if (!w || !h || (w === W && h === H)) return; W = toile.width = w; H = toile.height = h; jeter();
    const n = Math.min(4, gl.getParameter(gl.MAX_SAMPLES)), rb = f => { const r = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, r); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, n, f, w, h); return r; }, fb = () => { const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); return f; };
    const f1 = fb(), rc = rb(gl.RGBA8), rd = rb(gl.DEPTH_COMPONENT24); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, rc); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, rd);
    const ct = (w, h) => { const t = tex(w, h, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, null); for (const a of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, a, gl.CLAMP_TO_EDGE); const f = fb(); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0); return [f, t]; };
    const qw = Math.max(1, w >> 2), qh = Math.max(1, h >> 2), [f2, t2] = ct(w, h), [f3, t3] = ct(qw, qh), [f4, t4] = ct(qw, qh); cib = { f: [f1, f2, f3, f4], t: [t2, t3, t4], r: [rc, rd], qw, qh }; };
  const lie = (u, n, i, t) => { if (!u[n]) return; gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, t); gl.uniform1i(u[n], i); };
  const C = Object.entries({ uPeau: S.peau, uJoueC: S.joue, uLevre: S.levre, uIris: S.iris, uIris2: S.iris2, uCh: S.ch1, uCh1: S.ch1, uCh2: S.ch2, uReflet: S.reflet, uCouleur: S.sourcil, uCle: S.cle, uContre: S.contre, uContre2: S.contre2, uCiel: S.ciel, uSol: S.sol, uHabit: S.habit, uHabit2: S.habit2, uRubanC: S.ruban, uMetal: S.metal }).map(([n, h]) => [n, hex(h)]);
  return {
    moteur: M,
    dessiner(m, dt) {
      cadre(); if (!W) return;
      M.preparer({ ...m, clin: Math.max(m.clin, .10 - m.ecarquille * .3), ecarquille: m.ecarquille * .6, sourire: m.sourire * .50, plisse: m.plisse * .35, ouvre: m.ouvre * .42, rond: m.rond * .5, triste: m.triste * .7, sourcilG: m.sourcilG * .75, sourcilD: m.sourcilD * .75, sourcilInt: m.sourcilInt * .75, sourcilBas: m.sourcilBas * .8 }, dt, 2 * Math.max(DEMI, 1.72 / (W / H)) / H);
      const as = W / H, demi = Math.max(DEMI, 1.72 / as), VP = camera(as, demi, 1.60 - demi);
      gl.enable(gl.DEPTH_TEST); gl.disable(gl.BLEND); gl.disable(gl.CULL_FACE); gl.depthMask(true);
      om.tracer();   /* 1. les ombres, vues de la lumière */
      /* 2. le portrait */
      gl.bindFramebuffer(gl.FRAMEBUFFER, cib.f[0]); gl.viewport(0, 0, W, H); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      const pose = P => { const u = M.poser(P, VP, SO); lie(u, 'uOmbre', 1, om.t); lie(u, 'uBruit', 0, tB); gl.uniform3fv(u.uL, L); if (u.uEclat) gl.uniform1f(u.uEclat, m.eclat); if (u.uTrait) gl.uniform1f(u.uTrait, 34); if (u.uJoue) gl.uniform3f(u.uJoue, m.joue, 0, 0); if (u.uTaches) gl.uniform1f(u.uTaches, S.taches); if (u.uPlanche) gl.uniform1f(u.uPlanche, nom === 'gloria' ? 1 : 0); if (u.uCil) gl.uniform3f(u.uCil, .030, .016, .014); for (const [n, c] of C) if (u[n]) gl.uniform3fv(u[n], c); return u; };
      pose(pPeau); M.trace(M.oPeau); pose(pDent); M.trace(M.oDents); M.yeux(pose(pOeil), m);
      pose(pRuban); M.trace(M.oTorse);
      gl.enable(gl.SAMPLE_ALPHA_TO_COVERAGE); gl.enable(gl.BLEND); gl.blendFuncSeparate(gl.ONE, gl.ZERO, gl.ONE_MINUS_DST_ALPHA, gl.ONE); M.trace(M.oRuban); pose(pPoil); M.trace(M.oFils); gl.disable(gl.SAMPLE_ALPHA_TO_COVERAGE); gl.disable(gl.BLEND);
      gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false); const up = M.poser(pPoint, VP, SO); gl.uniform1f(up.uD, H / 560); gl.uniform1f(up.uEclat, m.eclat); gl.uniform3fv(up.uContre, hex(S.contre).map(Math.sqrt)); gl.uniform3fv(up.uReflet, hex(S.reflet)); gl.bindVertexArray(oPoint.v); gl.drawArrays(gl.POINTS, 0, NP); gl.depthMask(true); gl.disable(gl.BLEND);
      /* 3. le tirage */
      const [f1, f2, f3, f4] = cib.f, [t2, t3, t4] = cib.t, { qw, qh } = cib; gl.bindFramebuffer(gl.READ_FRAMEBUFFER, f1); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, f2); gl.blitFramebuffer(0, 0, W, H, 0, 0, W, H, gl.COLOR_BUFFER_BIT, gl.NEAREST); gl.disable(gl.DEPTH_TEST);
      gl.useProgram(pFlou.p); gl.viewport(0, 0, qw, qh); for (const [t, f, x, y] of [[t2, f3, 1.6 / qw, 0], [t3, f4, 0, 1.6 / qh], [t4, f3, 2.6 / qw, 0], [t3, f4, 0, 2.6 / qh]]) { gl.bindFramebuffer(gl.FRAMEBUFFER, f); lie(pFlou.u, 'uI', 0, t); gl.uniform2f(pFlou.u.uD, x, y); M.trace(M.oEcran); }
      gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, W, H); gl.useProgram(pTirage.p); lie(pTirage.u, 'uI', 0, t2); lie(pTirage.u, 'uF', 1, t4); gl.uniform1f(pTirage.u.uT, m.t); gl.uniform1f(pTirage.u.uGris, gris ? 1 : 0); M.trace(M.oEcran); gl.bindVertexArray(null);
    },
    detruire() { gl.getExtension('WEBGL_lose_context')?.loseContext(); },
  };
}
