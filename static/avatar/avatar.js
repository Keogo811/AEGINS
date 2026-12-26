/* Monte un avatar dans un élément de la page.
     const a = await monter(boite, 'alice', 'gravure');   // ou 'manga', 'figurine'
     a.humeur('joie', .8);  a.parler(true);  a.regarder([x, y]);  a.style('manga');
     a.activite();   // quelqu'un est là : les petits gestes du repos s'arrêtent
   L'avatar ne lit jamais le texte : il joue l'humeur qu'on lui donne. */
import { creerRig, MOTS } from './rig.js';
import { creerGravure } from './gravure.js';
import { creerManga } from './manga.js';
import { creerFigurine } from './figurine.js';
import { halo } from './halo.js';
import { creerVie } from './vie.js';

export { MOTS };
const calme = matchMedia('(prefers-reduced-motion: reduce)');
const PEINTRES = { gravure: creerGravure, manga: creerManga, figurine: creerFigurine }, peintre = (toile, entite, style, options) => (PEINTRES[style] || creerGravure)(toile, entite, options);
/* sans WebGL2 (très vieux navigateur), une image fixe remplace l'avatar */
function secours(toile, entite) { const i = new Image(); i.src = `/static/avatar/secours-${['elise', 'gloria'].includes(entite) ? entite : 'alice'}.webp`; i.className = 'avatar-secours'; i.alt = ''; toile.replaceWith(i); return { dessiner() {}, detruire() { i.remove(); } }; }

export async function monter(boite, entite, style = 'gravure') {
  const rig = creerRig(entite), vie = creerVie(entite); let parle = false, courant = style, dessin = null, toile = null, avant = 0, ralenti = 0, dpr = 1.75, reveil = 1.2, change = 0;
  async function choisir(s) {
    const tour = ++change; let t = document.createElement('canvas'), d; t.className = 'avatar-toile';
    boite.append(t);
    try { d = await peintre(t, entite, s, { dprMax: () => dpr }); }
    catch (e) { console.warn('Avatar 3D impossible ici, image fixe à la place :', e); d = secours(t, entite); }
    if (tour !== change) { d.detruire(); t.remove(); return s; }
    dessin?.detruire(); toile?.remove(); boite.querySelector('.halo')?.remove(); if (s === 'gravure') boite.prepend(halo(entite));
    dessin = d; toile = t; courant = s; reveil = 1.2; return s;
  }
  const retenu = await choisir(style);
  function image(ms) {
    requestAnimationFrame(image); if (document.hidden || !dessin) { avant = ms; return; }
    const dt = (ms - avant) / 1000; if (dt < .022) return; avant = ms;            /* 40 images par seconde suffisent */
    if (calme.matches && (reveil -= dt) < 0) return;                             /* animations réduites : on ne bouge que pour changer d'expression */
    /* une carte graphique modeste : on baisse la finesse plutôt que la fluidité */
    if (toile.isConnected && retenu) { ralenti = dt > .055 && dt < .5 ? ralenti + 1 : Math.max(0, ralenti - .5); if (ralenti > 25 && dpr > .8) { dpr = Math.max(.8, dpr * .8); ralenti = 0; } }
    const v = calme.matches ? null : vie.avancer(Math.min(dt, .1), parle || rig.nom !== 'neutre', courant);
    dessin.dessiner(vie.visage(rig.avancer(dt), v), Math.min(dt, .1), rig.nom, rig.force, v);
  }
  requestAnimationFrame(image);
  return { humeur(n, f) { rig.humeur(n, f); reveil = 1.2; }, parler(o) { parle = o; rig.parler(o && !calme.matches); }, activite: vie.reveiller, geste: vie.lancer, regarder: rig.regarder, style: choisir, get styleRetenu() { return retenu; } };
}

/* Une image fixe, pour le tableau de bord. */
export async function portrait(boite, entite, style = 'gravure') {
  const t = document.createElement('canvas'); t.className = 'avatar-toile'; boite.append(t); let d; try { d = await peintre(t, entite, style, { dprMax: () => 1.75 }); } catch { secours(t, entite); return; }
  const r = creerRig(entite); let m; for (let i = 0; i < 40; i++) m = r.avancer(.04); m.clin = 0; for (let i = 0; i < 6; i++) d.dessiner(m, .2, 'neutre', 0);
  const i = new Image(); i.alt = ''; i.className = 'avatar-toile'; i.src = t.toDataURL(); i.style.filter = t.style.filter; await i.decode(); t.replaceWith(i); d.detruire();
}
