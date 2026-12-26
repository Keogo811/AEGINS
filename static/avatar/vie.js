/* La vie au repos : quand rien ne se passe, l'avatar regarde ailleurs, s'étire, fredonne, s'endort…
   C'est de la mise en scène tirée au hasard : aucun lien avec ce que l'entité pense ou ressent.
   Tout s'arrête dès qu'on parle ou qu'on touche à la page. */
import { borne, lisse, mix } from './moteur.js';

const DUREE = { regarde: 5, baille: 3.4, etire: 3.6, fredonne: 7, salue: 3, danse: 5, papillon: 9, montre: 3.4, salut: 3.4, marche: 5.5, petale: 5, gribouille: 11, somnole: 55, sursaut: 1.3 };
const COMMUNS = ['regarde', 'baille', 'fredonne', 'papillon'];
const REPERTOIRE = {
  figurine: { alice: ['etire', 'salue', 'montre', 'montre', 'papillon', 'danse'], elise: ['danse', 'danse', 'petale', 'petale', 'salue', 'etire', 'fredonne'], gloria: ['salut', 'salut', 'marche', 'marche', 'etire'] },
  manga: { alice: ['gribouille', 'gribouille', 'gribouille'], elise: ['gribouille', 'gribouille', 'gribouille', 'fredonne'], gloria: ['gribouille', 'gribouille', 'gribouille'] },
};
const bosse = (k, a, b, c, d) => lisse(a, b, k) * (1 - lisse(c, d, k));

export function creerVie(entite) {
  let attente = 9, g = null, repos = 0, avant = '';
  const lancer = nom => { g = { nom, t: 0, duree: DUREE[nom] * (nom === 'somnole' ? 1 + Math.random() : 1), graine: Math.floor(Math.random() * 1e6) }; };
  return {
    lancer,
    /* quelqu'un est là : elle se réveille en sursaut, ou finit vite son geste */
    reveiller() { repos = 0; attente = Math.max(attente, 7 + Math.random() * 5); if (g?.nom === 'somnole') lancer('sursaut'); else if (g && g.nom !== 'sursaut') g.duree = Math.min(g.duree, g.t + .5); },
    avancer(dt, occupee, style) {
      const R = REPERTOIRE[style]; if (occupee || !R) { g = null; repos = 0; attente = 9; return null; }
      repos += dt;
      if (!g) { attente -= dt; if (attente > 0) return null; const L = [...COMMUNS, ...(R[entite] || R.alice)].filter(n => n !== avant); lancer(repos > 120 && Math.random() < .30 ? 'somnole' : L[Math.floor(Math.random() * L.length)]); avant = g.nom; }
      g.t += dt; if (g.t >= g.duree) { if (g.nom === 'somnole') repos = 0; g = null; attente = 5 + Math.random() * 9; return null; }
      const k = g.t / g.duree, f = lisse(0, .45, g.t) * lisse(0, .5, g.duree - g.t), pap = [mix(-1.25, 1.25, k) + .22 * Math.sin(g.t * 2.1), .30 + .22 * Math.sin(g.t * 1.7) + .07 * Math.sin(g.t * 5.3)]; return { ...g, k, f, pap };
    },
    /* le visage pendant le geste ; m vient du rig */
    visage(m, v) {
      if (!v) return m; const { nom, t, k, f } = v, o = { ...m }, vers = (n, x) => { o[n] = mix(m[n], x, f); }, plus = (n, x) => { o[n] = m[n] + x * f; };
      if (nom === 'regarde') { plus('regardX', .9 * Math.sin(t * 1.5)); plus('tourne', .20 * Math.sin(t * 1.5 - .3)); plus('regardY', .2 * Math.sin(t * 2.3)); }
      if (nom === 'baille') { const b = bosse(k, .12, .38, .62, .85); o.ouvre = Math.max(m.ouvre, .95 * b); o.clin = Math.max(m.clin, .97 * b); o.sourire *= 1 - b; o.sourcilInt += .5 * b; o.hoche -= .10 * b; }
      if (nom === 'etire') { vers('clin', .9); vers('sourire', .7); plus('hoche', -.10); }
      if (nom === 'fredonne') { vers('clin', .95); vers('sourire', .8); vers('joue', .6); plus('penche', .13 * Math.sin(t * 3.1)); o.ouvre = .10 * f * (1 + Math.sin(t * 6.2)); }
      if (nom === 'salue') { vers('sourire', .95); vers('joue', .5); plus('penche', .08); }
      if (nom === 'danse') { vers('sourire', 1); vers('joue', .6); vers('clin', .5 + .45 * Math.sin(t * 2)); }
      if (nom === 'papillon') { vers('regardX', borne(v.pap[0] * 1.1, -1, 1)); vers('regardY', borne(v.pap[1] * 1.6, -1, 1)); plus('tourne', borne(v.pap[0], -1, 1) * .22); plus('ecarquille', .35); vers('sourire', .55); }
      if (nom === 'montre') { const b = bosse(k, .15, .28, .75, .95); o.regardX = mix(m.regardX, -.95, lisse(0, .1, k) * f); plus('tourne', -.16); o.ecarquille += b; o.ouvre = Math.max(m.ouvre, .35 * b); o.sourcilG += .7 * b; o.sourcilD += .7 * b; }
      if (nom === 'petale') { vers('regardY', mix(.9, -.3, k)); plus('hoche', mix(-.12, .08, k)); vers('sourire', .8); vers('joue', .5); }
      if (nom === 'salut') { vers('sourcilBas', .35); vers('sourire', .1); vers('regardX', 0); vers('regardY', 0); plus('hoche', -.05); }
      if (nom === 'marche') { vers('sourcilBas', .3); vers('regardX', 0); }
      if (nom === 'gribouille') { const [x, y] = LIEUX[v.graine % LIEUX.length]; vers('regardX', x < 160 ? -.9 : .9); vers('regardY', y < .4 ? .5 : -.4); plus('tourne', x < 160 ? -.10 : .10); vers('sourire', .5 * lisse(.45, .6, k)); plus('ecarquille', .2); }
      if (nom === 'somnole') { const tete = (t % 9) / 9, chute = lisse(0, .75, tete) * (1 - lisse(.80, .84, tete)); vers('clin', 1); vers('sourire', .15); o.hoche += (.05 + .15 * chute) * f; plus('penche', .10); o.ouvre = .06 * f * (1 + Math.sin(t * 1.2)); o.regardX *= 1 - f; }
      if (nom === 'sursaut') { vers('ecarquille', 1); vers('clin', 0); plus('sourcilG', .8); plus('sourcilD', .8); plus('hoche', -.08); }
      return o;
    },
  };
}
/* où gribouiller dans la marge du carnet : x sur 320, y en part de la hauteur */
export const LIEUX = [[38, .15], [30, .47], [288, .15]];
