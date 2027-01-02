/* Le lycoris de la page de connexion, dessiné trait par trait dans un canvas.
   Sept fleurs en couronne ; chacune a six pétales qui se recourbent et six longues étamines.
   `ouvert` va du bouton fermé (0) à la fleur épanouie (1) : il suit ce qui se passe dans le formulaire. */
const toile = document.getElementById('fleur'), g = toile.getContext('2d'), calme = matchMedia('(prefers-reduced-motion: reduce)').matches;
const porte = document.getElementById('porte'), erreur = document.getElementById('erreur'), racine = document.documentElement;
const { PI, sin, cos, min, max, hypot, random } = Math, borne = (v, a = 0, b = 1) => max(a, min(b, v));

/* ---------- la fleur, en 3D ---------- */
const croix = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unite = a => { const n = hypot(...a) || 1; return [a[0] / n, a[1] / n, a[2] / n]; };
const mele = (a, x, b, y) => [a[0] * x + b[0] * y, a[1] * x + b[1] * y, a[2] * x + b[2] * y];
const hasard = n => { const s = sin(n * 127.1 + 11.7) * 43758.5453; return s - Math.floor(s); };   // toujours la même fleur
const FLEURS = Array.from({ length: 7 }, (_, i) => {
  const a = i * 2 * PI / 7 + .2 + (hasard(i) - .5) * .25, e = .12 + hasard(i + 9) * .34, d = [cos(a) * cos(e), sin(e), sin(a) * cos(e)], u = unite(croix(d, [0, 1, 0])), v = croix(u, d);
  return { d, rayon: k => { const t = k * PI / 3 + i; return mele(u, cos(t), v, sin(t)); }, i };
});
const PAS = 12, LUMIERE = unite([-.45, .75, .55]);

/* les morceaux à dessiner, du plus loin au plus près */
function morceaux(ouvert, tour, vent, projeter) {
  const M = [];
  for (const { d, rayon, i } of FLEURS) {
    const pied = mele(d, .3, [0, 1, 0], .04), o = borne(ouvert * 1.12 - hasard(i + 30) * .12, 0, 1.15);
    M.push({ z: projeter(mele(pied, .5, pied, 0))[2] - .2, tige: [projeter([0, -.06, 0]), projeter(pied)] });
    for (let k = 0; k < 6; k++) {
      const r = rayon(k), cote = croix(d, r), long = .98 + hasard(i * 6 + k) * .2, courbe = o * (3.5 + hasard(i * 6 + k + 50) * .8), L = [];
      let p = pied;
      for (let s = 0; s <= PAS; s++) {
        const t = s / PAS, angle = .1 + .5 * o + courbe * t ** 1.25 + vent * .05 * sin(i + k + t * 2), T = mele(d, cos(angle), r, sin(angle)), N = mele(d, -sin(angle), r, cos(angle));
        const demi = .082 * sin(PI * borne(.1 + t * .9) ** .8) * (.55 + .45 * o) + .004, onde = .03 * o * sin(t * 24 + k * 2), ligne = [];
        for (const v of [-1, -.5, 0, .5, 1]) { const q = mele(p, 1, cote, v * demi); ligne.push(projeter(mele(q, 1, N, onde * Math.abs(v) * v + .018 * v * v))); }
        L.push({ ligne, clair: N[0] * LUMIERE[0] + N[1] * LUMIERE[1] + N[2] * LUMIERE[2], t }); p = mele(p, 1, T, long / PAS);
      }
      for (let s = 0; s < PAS; s += 3) { const bout = L.slice(s, s + 4); M.push({ z: bout.reduce((a, b) => a + b.ligne[2][2], 0) / bout.length, petale: bout }); }
      /* une étamine entre deux pétales : elle part avec la fleur, puis remonte */
      const re = rayon(k + .5), le = (1.35 + hasard(i * 6 + k + 80) * .5) * (.15 + .85 * borne(o)), P = []; p = pied;
      for (let s = 0; s <= 16; s++) { const t = s / 16; P.push(projeter(p)); const T = unite(mele(mele(d, 1.1 - .7 * t, re, (.5 - .1 * t) * o), 1, [0, 1, 0], (1.5 * t * t - .22) * o + .05 * vent * t)); p = mele(p, 1, T, le / 16); }
      M.push({ z: P[9][2] + .05, etamine: P });
    }
  }
  return M.sort((a, b) => a.z - b.z);
}

function peindre(c, M, e, eclat) {
  c.lineCap = c.lineJoin = 'round';
  for (const { petale, etamine, tige, z } of M) {
    const pres = borne((z + 1.3) / 2.6);
    if (tige) { c.strokeStyle = `rgb(${70 + 50 * pres},${74 + 40 * pres},${52 + 20 * pres})`; c.lineWidth = .05 * e; c.beginPath(); c.moveTo(...tige[0].slice(0, 2)); c.lineTo(...tige[1].slice(0, 2)); c.stroke(); continue; }
    if (etamine) {
      c.strokeStyle = `rgba(${200 + 55 * pres},${70 + 90 * pres + 60 * eclat},${70 + 50 * pres + 50 * eclat},${.45 + .55 * pres})`; c.lineWidth = (.008 + .007 * pres) * e; c.beginPath(); etamine.forEach((p, n) => n ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1])); c.stroke();
      const a = etamine[16], b = etamine[15]; c.fillStyle = `rgba(${236 + 19 * eclat},${196 + 40 * eclat},${120 + 90 * eclat},${.55 + .45 * pres})`; c.beginPath(); c.ellipse(a[0], a[1], .034 * e, .013 * e, Math.atan2(a[1] - b[1], a[0] - b[0]) + PI / 2.6, 0, 2 * PI); c.fill(); continue;
    }
    for (let n = 0; n < petale.length - 1; n++) {
      const A = petale[n].ligne, B = petale[n + 1].ligne, l = borne(.5 + .5 * Math.abs(petale[n].clair) * (petale[n].clair > 0 ? 1 : .55)) ** 1.6 * (.4 + .6 * pres);
      c.fillStyle = c.strokeStyle = `rgb(${30 + 190 * l + 30 * eclat * l},${4 + 18 * l},${14 + 34 * l})`; c.lineWidth = .6; c.beginPath(); c.moveTo(A[0][0], A[0][1]); for (let v = 1; v < 5; v++) c.lineTo(A[v][0], A[v][1]); for (let v = 4; v >= 0; v--) c.lineTo(B[v][0], B[v][1]); c.closePath(); c.fill(); c.stroke();
    }
    /* la taille de la gravure : des traits clairs dans la longueur, appuyés sur les bords */
    for (let v = 0; v < 5; v++) { c.strokeStyle = `rgba(255,${96 + 60 * pres},${96 + 40 * pres},${(v % 4 ? .34 : .78) * (.3 + .7 * pres)})`; c.lineWidth = (v % 4 ? .005 : .0085) * e; c.beginPath(); petale.forEach((s, n) => n ? c.lineTo(s.ligne[v][0], s.ligne[v][1]) : c.moveTo(s.ligne[v][0], s.ligne[v][1])); c.stroke(); }
  }
}
const camera = (x, y, e, tour, plonge = .24) => { const C = cos(tour), S = sin(tour), c = cos(plonge), s = sin(plonge); return p => { const X = p[0] * C + p[2] * S, Z = p[2] * C - p[0] * S, Y = p[1] * c - Z * s, z = Z * c + p[1] * s, k = 5.2 / (5.2 - z); return [x + X * k * e, y - Y * k * e, z]; }; };

/* ---------- la scène ---------- */
let L = 0, H = 0, D = 1, haut, h, loin, grandeur, cx, cy, eau;
function tailler() {
  D = min(devicePixelRatio || 1, 1.5); L = innerWidth; H = innerHeight; toile.width = L * D; toile.height = H * D;
  const etroit = L <= 860; grandeur = etroit ? min(L * .24, H * .125) : min(L * .165, H * .215); cx = etroit ? L / 2 : L * .715; cy = etroit ? H * .2 : H * .36; eau = etroit ? H * .47 : H * .8;
  haut = document.createElement('canvas'); haut.width = L * D; haut.height = Math.ceil(eau * D); h = haut.getContext('2d');
  /* les autres fleurs, au loin : dessinées une fois pour toutes */
  loin = document.createElement('canvas'); loin.width = loin.height = 420; const c = loin.getContext('2d'); peindre(c, morceaux(.85, 0, 0, camera(210, 225, 98, 1.1)), 98, 0);
}
const AUTRES = [[-.36, .3, .5, .2], [.3, .36, .62, 1.7], [-.2, .2, .34, 3], [.17, .17, .28, 4.1], [-.52, .15, .24, 5.2], [.05, .13, .2, 2.2]].sort((a, b) => a[1] - b[1]);
const POLLEN = Array.from({ length: 46 }, () => ({ x: random(), y: random(), v: .008 + random() * .02, r: .5 + random() * 1.3, a: random() * 6 }));
const PETALES = [];

let ouvert = 0, but = .78, vitesse = 0, eclat = 0, secousse = 0, zoom = 0, entree = false, sx = 0, sy = 0, px = 0, py = 0, t0 = performance.now(), avant = t0;
function dessiner(t) {
  const s = (t - t0) / 1000, dt = min(.05, (t - avant) / 1000); avant = t;
  const pousse = calme ? 1 : borne(s / 1.1), tige = 1 - (1 - pousse) ** 3;
  if (calme) ouvert = but; else if (s > .55) { vitesse += ((but - ouvert) * (entree ? 16 : 5) - vitesse * (entree ? 6 : 3.4)) * dt; ouvert += vitesse * dt; }
  eclat += ((entree ? 1 : 0) - eclat) * dt * (entree ? 2.5 : 2.2); secousse *= 1 - dt * 4; if (entree) zoom += dt * (.3 + zoom * 2.6); sx += (px - sx) * dt * 2.5; sy += (py - sy) * dt * 2.5;
  const vent = sin(s * .7) * .6 + sin(s * 1.63) * .4, tour = s * .045 + sx * .5, e = grandeur * (1 + zoom), tangue = vent * .012 + sin(s * 31) * .035 * secousse;
  g.setTransform(D, 0, 0, D, 0, 0); g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1; g.fillStyle = '#0b0a14'; g.fillRect(0, 0, L, H);
  const lueur = g.createRadialGradient(cx, cy, 0, cx, cy, grandeur * (4.2 + 4 * eclat)); lueur.addColorStop(0, `rgba(150,16,40,${.3 * tige + .35 * eclat})`); lueur.addColorStop(.45, `rgba(70,18,60,${.2 * tige + .2 * eclat})`); lueur.addColorStop(1, 'rgba(11,10,20,0)'); g.fillStyle = lueur; g.fillRect(0, 0, L, H);

  /* tout ce qui est au-dessus de l'eau va sur sa propre toile, pour pouvoir s'y refléter */
  h.setTransform(D, 0, 0, D, 0, 0); h.clearRect(0, 0, L, eau);
  for (const [dx, taille, alpha, phase] of AUTRES) {
    const x = cx + dx * L * (L <= 860 ? 1.3 : .95) + sx * 26 * taille, w = taille * grandeur * 5.2, y = eau - w * .78 * tige, b = sin(s * .6 + phase) * .03; if (L > 860 && x < L * .4) continue;
    h.save(); h.translate(x, eau); h.rotate(b); h.globalAlpha = alpha * .75 * tige; h.strokeStyle = '#47503a'; h.lineWidth = max(1, w * .012); h.beginPath(); h.moveTo(0, 2); h.lineTo(0, y - eau + w * .06); h.stroke(); h.drawImage(loin, -w / 2, y - eau - w * .5, w, w); h.restore();
  }
  h.globalAlpha = 1; h.save(); h.translate(cx, eau); h.rotate(tangue); h.translate(-cx, -eau);
  const sommet = eau + (cy - eau) * tige; h.lineCap = 'round';
  for (const [dx, c, w] of [[0, '#3c4630', .085], [-.02, '#8a9566', .016], [.022, '#1a2018', .02]]) { h.strokeStyle = c; h.lineWidth = w * grandeur; h.beginPath(); h.moveTo(cx + dx * grandeur, eau + 4); h.quadraticCurveTo(cx + (dx + .12 + .05 * vent) * grandeur, (eau + sommet) / 2, cx + dx * grandeur, sommet); h.stroke(); }
  if (ouvert > .002 || tige > .5) { const q = calme ? 1 : borne((s - .35) / .9), f = e * (.25 + .75 * q); h.globalAlpha = borne(q * 2); peindre(h, morceaux(max(0, ouvert), tour, vent, camera(cx, sommet, f, tour, .24 + sy * .14)), f, eclat); }
  h.restore(); h.globalAlpha = 1;
  g.drawImage(haut, 0, 0, L, eau);

  /* l'eau : le reflet, taillé en lignes comme une gravure */
  const bas = H - eau, tasse = min(3.6, eau / bas * .97); for (let y = 0; y < bas; y += 3) { const p = y / bas, src = eau - y * tasse - 2; if (src < 2) break; const dx = sin(y * .11 - s * 1.6) * (1 + p * 9) + sin(y * .037 + s * .8) * p * 6; g.globalAlpha = .62 * (1 - p * .8); g.drawImage(haut, 0, (src - 2) * D, L * D, max(1, tasse) * D, dx, eau + y, L, 1.7); }
  g.globalAlpha = 1; g.fillStyle = 'rgba(236,209,153,.16)'; for (let n = 0; n < 15; n++) { const y = eau + bas * (n / 15) ** 1.7, w = L * (.1 + hasard(n) * .3), x = cx + (hasard(n + 5) - .5) * L * .8 + sin(s * .3 + n) * 22; g.fillRect(x - w / 2, y, w, .8); }

  g.globalCompositeOperation = 'lighter';
  for (const p of POLLEN) { p.y -= p.v * dt * (1 + eclat * 9); if (p.y < -.02) { p.y = 1.02; p.x = random(); } const x = (p.x + sin(s * .4 + p.a) * .012) * L + sx * 18 * p.r, y = p.y * H; g.fillStyle = `rgba(236,209,153,${(.24 + .24 * sin(s * 1.3 + p.a)) * tige})`; g.beginPath(); g.arc(x, y, p.r, 0, 7); g.fill(); }
  g.globalCompositeOperation = 'source-over';
  for (let n = PETALES.length - 1; n >= 0; n--) { const p = PETALES[n]; p.t += dt; p.x += (p.vx + sin(p.t * 3 + p.a) * 46) * dt; p.y += (26 + p.t * 30) * dt; if (p.y > eau) { PETALES.splice(n, 1); continue; } g.save(); g.translate(p.x, p.y); g.rotate(sin(p.t * 2.4 + p.a) * 1.3); g.scale(1, .35 + .6 * Math.abs(sin(p.t * 3.1 + p.a))); g.fillStyle = '#b3142b'; g.strokeStyle = '#ff7f7c'; g.lineWidth = .8; g.beginPath(); g.moveTo(-.2 * grandeur, 0); g.quadraticCurveTo(0, -.11 * grandeur, .2 * grandeur, 0); g.quadraticCurveTo(0, .06 * grandeur, -.2 * grandeur, 0); g.fill(); g.stroke(); g.restore(); }
}
let derniere = 0;
function boucle(t) { if (t - derniere > 24) { derniere = t; dessiner(t); } requestAnimationFrame(boucle); }
tailler(); let large = innerWidth;
if (calme) { dessiner(performance.now()); document.fonts?.ready.then(() => dessiner(performance.now())); } else requestAnimationFrame(boucle);
addEventListener('resize', () => { if (innerWidth === large && matchMedia('(pointer: coarse)').matches) return; large = innerWidth; tailler(); if (calme) dessiner(performance.now()); });   // le clavier du téléphone ne redessine pas tout
addEventListener('pointermove', e => { if (e.pointerType !== 'touch') { px = e.clientX / L * 2 - 1; py = e.clientY / H * 2 - 1; } }, { passive: true });

/* ---------- le formulaire ---------- */
const bouton = porte.querySelector('button'), secret = document.getElementById('motdepasse');
porte.addEventListener('input', () => { erreur.textContent = ''; eclat = min(1, eclat + .3); but = min(.95, .78 + secret.value.length * .016); });   // chaque lettre l'éclaire
porte.addEventListener('submit', async e => {
  e.preventDefault(); bouton.disabled = true; erreur.textContent = ''; let d;
  try { const r = await fetch(location.href, { method: 'POST', body: new FormData(porte) }); d = await r.json(); } catch (err) { d = { ok: false, erreur: 'Le serveur ne répond pas.' }; }
  if (d.ok) { entree = true; but = 1.1; racine.classList.add('entre'); setTimeout(() => location.replace(d.suite), calme ? 0 : 1350); return; }
  /* refus : elle se referme, perd quelques pétales, puis se rouvre */
  bouton.disabled = false; erreur.textContent = d.erreur; secret.select(); secret.focus(); if (calme) return;
  but = .16; secousse = 1; for (let n = 0; n < 5; n++) PETALES.push({ x: cx + (random() - .5) * grandeur * 2, y: cy + (random() - .6) * grandeur, vx: (random() - .5) * 60, a: random() * 6, t: 0 });
  setTimeout(() => { if (!entree) but = .78; }, 1300);
});
addEventListener('pageshow', e => { if (e.persisted) location.reload(); });
