/* Le jeu d'acteur, commun aux deux styles.
   Une HUMEUR (un nom, une force) devient des muscles : sourcils, paupières, bouche, tête.
   Le dessin (gravure.js, manga.js) ne connaît que ces muscles. Le texte, lui, ne passe jamais ici :
   demain, un programme d'humeur pourra appeler rig.humeur('joie', .8) sans rien changer d'autre. */

export const HUMEURS = {
  /*            muscles du visage                                                            tête (hoche, tourne, penche)   corps */
  neutre:    { },
  joie:      { sourire: .95, plisse: .30, sourcilG: .30, sourcilD: .30, joue: .55,             penche: .07, vent: .55, eclat: 1 },
  tendresse: { sourire: .60, plisse: .22, sourcilInt: .45, joue: .85, hoche: .05,              penche: .13, vent: .30, eclat: .8 },
  tristesse: { triste: .75, sourcilInt: 1, clin: .26, regardY: -.45, hoche: .16,               penche: -.06, vent: .06, eclat: .25 },
  colere:    { sourcilBas: 1, plisse: .55, pince: .55, triste: .25, hoche: .07,                vent: 1.0, eclat: .9, frappe: 1 },
  peur:      { ecarquille: .85, sourcilInt: .95, sourcilG: .40, sourcilD: .40, ouvre: .10, triste: .30, hoche: -.03, tremble: 1, vent: .45, eclat: .4 },
  surprise:  { ecarquille: 1, sourcilG: .95, sourcilD: .95, ouvre: .30, rond: .30, hoche: -.07, vent: .7, eclat: .9 },
  curiosite: { ecarquille: .35, sourcilG: .80, sourcilD: .15, sourire: .16,                    penche: .16, tourne: .08, vent: .35, eclat: .7 },
  malice:    { sourire: .65, plisse: .45, sourcilG: .70, sourcilBas: .30, regardX: .35, tourne: -.13, penche: -.08, vent: .4, eclat: .8, joue: .2 },
  fierte:    { sourcilBas: .42, plisse: .28, clin: .10, pince: .22, sourire: .12, hoche: -.10, tourne: .07, vent: .5, eclat: .7 },
  retrait:   { clin: .34, sourcilInt: .28, pince: .30, regardX: -.75, regardY: -.30, tourne: -.24, hoche: .07, vent: .10, eclat: .3 },
  pensive:   { regardX: .55, regardY: .55, sourcilInt: .30, sourcilD: .25, pince: .15, penche: .09, tourne: .10, vent: .25, eclat: .5 },
};

/* Ce que l'on lit sous le nom de l'entité. */
export const MOTS = {
  neutre: 'calme', joie: 'joyeuse', tendresse: 'tendre', tristesse: 'triste', colere: 'en colère', peur: 'inquiète',
  surprise: 'surprise', curiosite: 'curieuse', malice: 'malicieuse', fierte: 'fière', retrait: 'en retrait', pensive: 'pensive',
};

/* Le visage au repos : chacune a son tempérament. */
const REPOS = {
  alice:  { ecarquille: .15, sourcilG: .14, sourcilD: .06, sourire: .16, joue: .22, penche: .05, vif: 1.15 },
  elise:  { sourire: .42, plisse: .08, joue: .34, sourcilInt: .10, penche: .06, vif: 1.05 },
  gloria: { sourcilBas: .22, plisse: .12, pince: .06, sourire: .05, hoche: -.06, penche: -.02, vif: .80 },
};

const MUSCLES = ['clin', 'ecarquille', 'plisse', 'sourcilG', 'sourcilD', 'sourcilInt', 'sourcilBas', 'sourire', 'triste', 'ouvre', 'pince', 'rond',
  'joue', 'regardX', 'regardY', 'hoche', 'tourne', 'penche', 'vent', 'eclat', 'tremble', 'frappe'];
const borne = (v, a, b) => Math.min(b, Math.max(a, v));

export function creerRig(entite) {
  const repos = REPOS[entite] || {}, vif = repos.vif || 1;
  const m = {}, v = {}; for (const k of MUSCLES) { m[k] = repos[k] || 0; v[k] = 0; }
  m.vent = .3; m.eclat = .55;
  let nom = 'neutre', force = 0, parle = false, syllabe = 0, bouche = 0, prochainClin = 1.5, clin = 0, saccade = [0, 0], prochaine = 1, oeil = [0, 0], cible = null, t = 0;

  const rig = {
    m, get nom() { return nom; }, get force() { return force; }, get temps() { return t; },
    humeur(n, f = 1) { if (n !== nom && n !== 'neutre') prochainClin = Math.min(prochainClin, .05); nom = HUMEURS[n] ? n : 'neutre'; force = borne(f, 0, 1); },
    parler(oui) { parle = oui; },
    /* un point à regarder, de -1 à 1, ou null pour laisser vivre le regard */
    regarder(p) { cible = p; },
    avancer(dt) {
      dt = Math.min(dt, .1); t += dt;
      const h = HUMEURS[nom];
      for (const k of MUSCLES) {
        const r = k === 'vent' ? .3 : k === 'eclat' ? .55 : (repos[k] || 0), but = h[k] === undefined ? r * (1 - force * .6) : r * (1 - force) + h[k] * force;
        /* un ressort amorti : les paupières et sourcils vont vite, la tête prend son temps */
        const lent = k === 'hoche' || k === 'tourne' || k === 'penche' || k === 'vent' || k === 'eclat', w = (lent ? 4.2 : 9.5) * vif;
        for (let r = dt; r > 0; r -= .008) { const p = Math.min(r, .008); v[k] += (w * w * (but - m[k]) - 2 * .82 * w * v[k]) * p; m[k] += v[k] * p; }   /* petits pas : stable même si la machine rame */
      }
      /* cligner */
      prochainClin -= dt; if (prochainClin < 0) { clin = 1; prochainClin = (nom === 'peur' ? 1.2 : nom === 'fierte' || nom === 'colere' ? 4.5 : 2.6) * (.6 + Math.random()); if (Math.random() < .15) prochainClin = .28; }
      clin = Math.max(0, clin - dt * 6.2);
      /* le regard : il se pose, puis saute ailleurs */
      prochaine -= dt; if (prochaine < 0) { prochaine = .7 + Math.random() * 2.4; const a = cible ? .10 : .34; saccade = [(Math.random() - .5) * 2 * a, (Math.random() - .5) * a]; }
      const fuite = nom === 'retrait' ? .25 : 1, gx = borne((cible ? cible[0] * .75 * fuite : 0) + saccade[0] + m.regardX, -1, 1), gy = borne((cible ? cible[1] * .6 * fuite : 0) + saccade[1] + m.regardY, -1, 1);
      const s = 1 - Math.exp(-dt * 26); oeil[0] += (gx - oeil[0]) * s; oeil[1] += (gy - oeil[1]) * s;
      /* la bouche, syllabe après syllabe */
      syllabe += dt * (8.6 + Math.sin(t * 2.3) * 2.2);
      const o = parle ? Math.max(0, Math.sin(syllabe * 2) * .55 + Math.sin(syllabe * 3.17 + 1) * .30 + .22) : 0; bouche += (o - bouche) * (1 - Math.exp(-dt * 22));
      const clinT = clin > 0 ? Math.sin(Math.min(1, clin) * Math.PI) : 0, tr = m.tremble * .008;
      return {
        clin: borne(m.clin + clinT * (1 - m.clin), 0, 1), ecarquille: borne(m.ecarquille * (1 - clinT), 0, 1.1), plisse: borne(m.plisse, 0, 1), sourcilG: m.sourcilG, sourcilD: m.sourcilD, sourcilInt: m.sourcilInt,
        sourcilBas: m.sourcilBas, sourire: m.sourire * (1 - bouche * .25), triste: m.triste, ouvre: borne(m.ouvre + bouche * .42, 0, 1), pince: Math.max(0, m.pince * (1 - bouche * 1.4)), rond: borne(m.rond + (parle ? Math.max(0, Math.sin(syllabe * .9)) * bouche * .5 : 0), 0, 1),
        joue: borne(m.joue, 0, 1), regardX: oeil[0], regardY: oeil[1], bouche,
        hoche: m.hoche - (cible ? cible[1] * .06 * fuite : 0) + Math.sin(t * .73) * .012 + bouche * .018 + Math.sin(t * 41) * tr,
        tourne: m.tourne + (cible ? cible[0] * .20 * fuite : 0) + Math.sin(t * .41 + 1) * .035 + Math.sin(t * 37) * tr,
        penche: m.penche + Math.sin(t * .53 + 2) * .014 + (parle ? Math.sin(syllabe * .31) * .014 : 0),
        souffle: Math.sin(t * (nom === 'peur' || nom === 'colere' ? 2.5 : 1.35)), vent: m.vent, eclat: m.eclat, frappe: m.frappe, t,
      };
    },
  };
  return rig;
}
