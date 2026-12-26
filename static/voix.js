/* Les bruitages de parole, en attendant une vraie voix. Tout est synthétisé ici, sans fichier son.
   Chaque syllabe est chantée avec la voyelle du texte (deux formants), sur la petite gamme de l'entité ;
   l'humeur change la hauteur, le volume et l'attaque. Une vraie voix pourra remplacer ce fichier. */

/* base : hauteur en Hz ; gamme : demi-tons ; f : taille de la bouche (plus grand = plus petite fille) ; glisse : la note monte ou descend */
const VOIX = {
  alice:  { base: 349, gamme: [0, 2, 4, 7, 9, 12], f: 1.24, glisse: .5, duree: .095, souffle: .05 },
  elise:  { base: 294, gamme: [0, 3, 5, 7, 10, 12], f: 1.14, glisse: 1.1, duree: .100, souffle: .03 },
  gloria: { base: 233, gamme: [0, 2, 3, 7, 8], f: 1.05, glisse: -.6, duree: .080, souffle: .02 },
};
const VOYELLES = { a: [800, 1250], e: [430, 1500], é: [400, 2100], i: [290, 2350], o: [430, 850], u: [290, 1800], ou: [310, 760], on: [420, 950], an: [620, 1050], in: [560, 1550] };
/* demi-tons, volume, durée */
const HUMEUR = { joie: [2.5, 1.1, .92], tendresse: [.5, .75, 1.25], tristesse: [-3, .65, 1.35], colere: [1, 1.35, .82], peur: [4, .8, .85], surprise: [5, 1.15, .9], curiosite: [2, .95, 1], malice: [1, .95, .95], fierte: [-1, 1.1, 1.05], retrait: [-2.5, .5, 1.2], pensive: [-1, .8, 1.1] };
const sansAccent = c => ({ à: 'a', â: 'a', è: 'é', ê: 'é', ë: 'é', î: 'i', ï: 'i', ô: 'o', ö: 'o', û: 'u', ù: 'u', ü: 'u', y: 'i', œ: 'e', æ: 'é' }[c] || c);

/* découpe une phrase en syllabes : position du caractère, voyelle, y a-t-il une consonne dure avant */
export function syllabes(texte) {
  const s = [...texte.toLowerCase()].map(sansAccent), L = []; let dure = false;
  for (let i = 0; i < s.length; i++) {
    const c = s[i], d = c + (s[i + 1] || ''), n = s[i + 2] || '';
    if (!'aeéiou'.includes(c)) { dure = 'ptkcqdbg'.includes(c) || (dure && /[a-zç]/.test(c)); continue; }
    let v = c, pas = 1; if (d === 'ou') { v = 'ou'; pas = 2; } else if (d === 'au') { v = 'o'; pas = 2; } else if (d === 'eu') { v = 'e'; pas = 2; } else if (d === 'ai' || d === 'ei') { v = 'é'; pas = 2; } else if (d === 'oi') { v = 'a'; pas = 2; }
    else if (/^[aeio][nm]$/.test(d) && !'aeéiounm'.includes(n || '.')) { v = { a: 'an', e: 'an', i: 'in', o: 'on' }[c]; pas = 2; }
    else if (c === 'e' && !/[a-zç]/.test(s[i + 1] || ' ') && /[a-zç]/.test(s[i - 1] || ' ') && /[a-zç]/.test(s[i - 2] || ' ')) { continue; }   /* e muet */
    L.push({ i, v, dure }); dure = false; i += pas - 1;
  }
  return L;
}

export function creerVoix(entite) {
  const V = VOIX[entite] || VOIX.alice; let ctx = null, sortie = null, bruit = null, active = true, degre = 0, dernier = 0;
  try { active = localStorage.getItem('aegins-son') !== 'non'; } catch (e) { /* navigation privée */ }
  /* le navigateur n'autorise le son qu'après un geste : on ouvre à l'envoi du message */
  function ouvrir() { if (!active) return; try { if (!ctx) { ctx = new AudioContext(); sortie = ctx.createDynamicsCompressor(); const g = ctx.createGain(); g.gain.value = .55; const doux = ctx.createBiquadFilter(); doux.type = 'lowpass'; doux.frequency.value = 4200; sortie.connect(doux).connect(g).connect(ctx.destination); bruit = ctx.createBuffer(1, ctx.sampleRate * .2, ctx.sampleRate); const d = bruit.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; } if (ctx.state === 'suspended') ctx.resume(); } catch (e) { ctx = null; } }
  function chanter({ v, dure }, humeur = 'neutre', fin = 0) {
    if (!active || !ctx || ctx.state !== 'running') return; const t = ctx.currentTime + .004; if (t - dernier < .062) return; dernier = t;
    const [h, vol, du] = HUMEUR[humeur] || [0, 1, 1], G = V.gamme; degre = Math.max(0, Math.min(G.length - 1, degre + Math.round((Math.random() - .5) * 3.4)));   /* la mélodie avance par petits pas */
    const f0 = V.base * 2 ** ((G[degre] + h + fin + (Math.random() - .5) * .3) / 12), D = V.duree * du * (.74 + Math.random() * .2), [a, b] = VOYELLES[v] || VOYELLES.a, env = ctx.createGain();
    env.gain.setValueAtTime(0, t); env.gain.linearRampToValueAtTime(.34 * vol, t + (dure ? .006 : .016)); env.gain.setTargetAtTime(0, t + D * .55, D * .22); env.connect(sortie);
    const o = ctx.createOscillator(), p = ctx.createOscillator(), mel = ctx.createGain(); o.type = 'sawtooth'; p.type = 'triangle'; mel.gain.value = .8; for (const x of [o, p]) { x.frequency.setValueAtTime(f0 * 2 ** (-V.glisse / 12), t); x.frequency.exponentialRampToValueAtTime(f0 * 2 ** ((V.glisse + (humeur === 'peur' ? 1.5 : 0)) / 12), t + D); }
    for (const [fr, q, g] of [[a * V.f, 7, 1], [b * V.f, 9, .55], [3000 * V.f, 6, .10]]) { const F = ctx.createBiquadFilter(), k = ctx.createGain(); F.type = 'bandpass'; F.frequency.value = fr; F.Q.value = q; k.gain.value = g * 2.1; o.connect(F).connect(k).connect(env); }
    p.connect(mel).connect(env); for (const x of [o, p]) { x.start(t); x.stop(t + D * 2.2); }
    if (dure || V.souffle) { const n = ctx.createBufferSource(), F = ctx.createBiquadFilter(), k = ctx.createGain(); n.buffer = bruit; F.type = 'highpass'; F.frequency.value = 2600; k.gain.setValueAtTime(dure ? .06 * vol : V.souffle * vol, t); k.gain.setTargetAtTime(0, t + .006, dure ? .008 : D * .4); n.connect(F).connect(k).connect(sortie); n.start(t, Math.random() * .1); n.stop(t + D); }
  }
  return { ouvrir, chanter, get active() { return active; }, basculer() { active = !active; try { localStorage.setItem('aegins-son', active ? 'oui' : 'non'); } catch (e) { /* rien */ } if (active) { ouvrir(); setTimeout(() => ['a', 'i', 'ou'].forEach((v, i) => setTimeout(() => chanter({ v, dure: true }), i * 110)), 60); } return active; } };
}
