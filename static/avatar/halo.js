/* L'ornement d'or derrière le buste (style « Gravure ») : un par entité, en SVG. */
const T = Math.PI * 2, P = (r, a) => `${(Math.cos(a) * r).toFixed(1)},${(Math.sin(a) * r).toFixed(1)}`;
const ronds = L => L.map(([r, w, d]) => `<circle r="${r}" stroke-width="${w}"${d ? ` stroke-dasharray="${d}"` : ''}/>`).join('');
const rayons = (n, a, b, w, long = 0, l2 = 0) => `<path stroke-width="${w}" d="${Array.from({ length: n }, (_, i) => { const g = i / n * T; return `M${P(a, g)}L${P(long && i % long === 0 ? l2 : b, g)}`; }).join('')}"/>`;
const petale = (g, r, l, e) => `M${P(r, g)}C${P(r + l * .5, g - e)} ${P(r + l * .95, g - e * .7)} ${P(r + l, g + e * .35)}C${P(r + l * .8, g + e * .2)} ${P(r + l * .4, g + e * .55)} ${P(r, g)}Z`;

const DESSINS = {
  /* le cadran et le miroir : le temps d'Alice ne marche pas droit */
  alice: () => [[ronds([[232, 1.4], [246, .7], [300, 1], [306, .5]]) + rayons(120, 252, 262, .8, 10, 280), 160],
    [Array.from({ length: 12 }, (_, i) => { const g = i / 12 * T; return `<g transform="translate(${P(330, g)}) rotate(${g * 57.3 + 90})"><path stroke-width="1" d="M0,-15L8,0L0,15L-8,0Z"/><path stroke-width=".6" d="M0,-15L0,15M-8,0L8,0"/></g>`; }).join('') + ronds([[362, .7, '2 9']]), -240]],
  /* une lycoris grande ouverte */
  elise: () => [[ronds([[226, 1.2], [300, .6, '1 7']]) + `<path stroke-width="1.1" d="${Array.from({ length: 12 }, (_, i) => petale(i / 12 * T, 232, 92, .13)).join('')}"/>`, 200],
    [`<path stroke-width=".9" d="${Array.from({ length: 36 }, (_, i) => { const g = i / 36 * T; return `M${P(236, g)}Q${P(320, g + .02)} ${P(352, g + .16)}`; }).join('')}"/>` + Array.from({ length: 36 }, (_, i) => `<circle cx="${P(352, i / 36 * T + .16).replace(',', '" cy="')}" r="2.6" fill="currentColor" stroke="none"/>`).join(''), -300]],
  /* un soleil de lames, comme une décoration militaire */
  gloria: () => [[ronds([[228, 1.6], [238, .7]]) + `<path stroke-width="1" d="${Array.from({ length: 32 }, (_, i) => { const g = i / 32 * T, l = i % 4 === 0 ? 372 : i % 2 ? 292 : 326, e = .045; return `M${P(242, g - e)}L${P(l, g)}L${P(242, g + e)}M${P(242, g)}L${P(l, g)}`; }).join('')}"/>`, 0],
    [ronds([[270, .5, '3 6'], [384, .8], [390, .4]]) + rayons(64, 384, 376, .8), 260]],
};
export function halo(entite) {
  const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); s.setAttribute('viewBox', '-400 -400 800 800'); s.setAttribute('class', 'halo'); s.setAttribute('aria-hidden', 'true');
  s.innerHTML = (DESSINS[entite] || DESSINS.alice)().map(([d, t]) => `<g fill="none" stroke="currentColor" style="${t ? `animation:tourne ${Math.abs(t)}s linear infinite${t < 0 ? ' reverse' : ''}` : ''}">${d}</g>`).join(''); return s;
}
