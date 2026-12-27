/* La page de conversation : le dialogue, les réglages, et l'avatar qui joue ce qu'elle dit. */
import { monter, MOTS } from './avatar/avatar.js';
import { creerVoix, syllabes } from './voix.js';
import { menuApparence } from './apparence.js';

const { entite, nom, backend, rappel } = window.AEGINS, racine = document.documentElement, $ = id => document.getElementById(id);
const conv = $('conversation'), saisie = $('saisie'), lent = matchMedia('(prefers-reduced-motion: reduce)').matches;
const pause = ms => new Promise(r => setTimeout(r, ms));

/* ---------- l'avatar ---------- */
let avatar = null, repos = 0;
function humeur(n, force = 1) {
  avatar?.humeur(n, force); $('humeur').textContent = MOTS[n] || n; racine.dataset.humeur = n;
  clearTimeout(repos); if (n !== 'neutre' && n !== 'pensive') repos = setTimeout(() => humeur('neutre', 0), 16000);
}
monter($('avatar'), entite, racine.dataset.style).then(a => { avatar = a; }).catch(e => console.error('Avatar indisponible :', e));
/* elle suit la souris des yeux ; quand on écrit, elle regarde la page */
addEventListener('pointermove', e => { avatar?.activite(); if (e.pointerType === 'touch') return; const b = $('avatar').getBoundingClientRect(); avatar?.regarder([(e.clientX - b.x - b.width / 2) / innerWidth * 1.8, -(e.clientY - b.y - b.height * .42) / innerHeight * 1.8].map(v => Math.max(-1, Math.min(1, v)))); }, { passive: true });
document.addEventListener('pointerleave', () => avatar?.regarder(null));
for (const n of ['pointerdown', 'keydown', 'wheel']) addEventListener(n, () => avatar?.activite(), { passive: true });
saisie.addEventListener('input', () => avatar?.regarder(innerWidth > 860 ? [.7, -.55] : [0, -.8]));

/* ---------- la voix ---------- */
const voix = creerVoix(entite), son = $('bouton-son');
function majSon() { son.setAttribute('aria-pressed', voix.active); son.title = voix.active ? 'Couper les bruitages' : 'Activer les bruitages'; }
son.addEventListener('click', () => { voix.basculer(); majSon(); }); majSon();

/* ---------- l'apparence ---------- */
const presente = () => racine.dataset.style === 'gravure';
/* « Gravure » sert à présenter le projet : le ton y est neutre */
function majStyle() { saisie.placeholder = presente() ? `Écrire à ${nom}…` : 'Écris à ta fille…'; }
menuApparence(s => { majStyle(); avatar?.style(s); }); majStyle();

/* ---------- le dialogue ---------- */
const enBas = () => conv.scrollHeight - conv.scrollTop - conv.clientHeight < 90;
function suivre(force) { if (force) conv.scrollTop = conv.scrollHeight; }
conv.addEventListener('scroll', () => { $('remonter').hidden = conv.scrollTop < 400; });
$('remonter').addEventListener('click', () => conv.scrollTo({ top: 0, behavior: lent ? 'auto' : 'smooth' }));

/* Sous la réponse : ce que l'échange devient dans la mémoire (1 à 3, évalué par le modèle rapide). */
const SOUVENIR = { 1: ['souvenir banal', 'Il sortira du contexte avec le temps.'], 2: ['souvenir notable', 'Il pourra revenir plus tard dans une conversation.'], 3: ['moment fort', 'Il revient en priorité dans les prochaines conversations.'] };
function souvenir(apres, n) {
  if (!SOUVENIR[n]) return; const p = document.createElement('p'), jauge = document.createElement('span'), mot = document.createElement('span'); p.className = 'memoire memoire-' + n; jauge.className = 'jauge'; jauge.setAttribute('aria-hidden', 'true');
  for (let i = 1; i <= 3; i++) { const b = document.createElement('i'); if (i <= n) b.className = 'plein'; jauge.append(b); }
  mot.textContent = SOUVENIR[n][0]; p.title = `Importance ${n} sur 3. ${SOUVENIR[n][1]}`; p.append(jauge, mot); const bas = enBas(); apres.after(p); suivre(bas);
}
function bloc(role, qui, texte) {
  $('accueil')?.remove(); const div = document.createElement('div'), label = document.createElement('span'), contenu = document.createElement('div');
  div.className = 'message ' + role; label.className = 'nom'; label.textContent = qui; contenu.className = 'contenu'; contenu.textContent = texte;
  div.append(label, contenu); conv.append(div); suivre(true); return div;
}
function blocPensee(texte) {
  const d = document.createElement('details'), s = document.createElement('summary'), c = document.createElement('div');
  d.className = 'pensee'; s.textContent = 'pensée interne'; c.className = 'contenu'; c.textContent = texte; d.append(s, c); conv.append(d); suivre(true);
}

/* Elle parle : le texte arrive phrase par phrase, et le visage change avec lui. Un clic affiche tout. */
let passer = null;
async function dire(data) {
  const suite = data.humeurs?.length ? data.humeurs : [{ texte: data.reponse, humeur: 'neutre', force: 0 }], div = bloc('alice', nom, ''), c = div.querySelector('.contenu');
  if (!data.reponse.trim()) { div.classList.add('silence'); c.textContent = 'silence'; humeur('retrait', .9); return div; }
  let vite = lent, visage = false; passer = () => { vite = true; }; div.addEventListener('click', passer, { once: true });
  for (const s of suite) {
    /* une phrase neutre garde l'humeur précédente, un peu retombée */
    if (s.humeur !== 'neutre') { humeur(s.humeur, s.force); visage = true; } else if (!visage) { humeur('neutre', 0); visage = true; }
    if (vite) { c.append(s.texte); continue; }
    avatar?.parler(true); const n = document.createTextNode(''); c.append(n);
    /* une syllabe à la fois ; la fin d'une question monte, celle d'une phrase descend */
    const Y = syllabes(s.texte), question = /\?\s*$/.test(s.texte); let y = 0;
    for (let i = 0; i < s.texte.length && !vite; i += 2) { const bas = enBas(); while (y < Y.length && Y[y].i < i) y++; if (y < Y.length && Y[y].i < i + 2 && !document.hidden) { voix.chanter(Y[y], s.humeur, y >= Y.length - 2 ? (question ? 4 : -2) : 0); y++; } n.data = s.texte.slice(0, i + 2); suivre(bas); await pause(document.hidden ? 0 : /[,;:]/.test(s.texte[i]) ? 130 : 46); }
    n.data = s.texte; avatar?.parler(false); if (!vite) await pause(170);
  }
  avatar?.parler(false); passer = null; suivre(enBas()); return div;
}

$('formulaire').addEventListener('submit', async e => {
  e.preventDefault(); const msg = saisie.value.trim(); if (!msg) return; saisie.value = ''; passer?.(); voix.ouvrir();
  bloc('toi', 'Toi', msg); const attente = bloc('alice', nom, 'réfléchit…'); attente.classList.add('attente'); humeur('pensive', 1);
  try {
    const r = await fetch('/parler', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ message: msg, entite }) });
    if (r.status === 409 || r.status === 503) throw Error((await r.json()).erreur);
    if (!r.ok) throw Error(r.status === 500 ? 'Le modèle n’a pas répondu (limite de tokens Groq atteinte ?). Le détail est dans la console du serveur.' : `Erreur ${r.status}`);
    const data = await r.json(); attente.remove(); if (data.pensee) blocPensee(data.pensee);
    souvenir(await dire(data), data.importance);
  } catch (err) { attente.remove(); humeur('neutre', 0); bloc('erreur', 'Erreur', err.message); }
});

/* ---------- journal, résumé ---------- */
async function geste(bouton, url, attente) {
  const texte = bouton.textContent; bouton.disabled = true; bouton.textContent = attente; humeur('pensive', 1);
  try {
    const data = await envoyer(url, { entite }), m = data.message || (data.ok ? 'OK' : 'Erreur');
    annoncer(presente() ? m.replace('Ta fille', nom) : m, 7000);
  } catch (err) { annoncer('Erreur : le serveur ne répond pas.'); }
  bouton.textContent = texte; bouton.disabled = false; humeur('neutre', 0);
}
$('bouton-terminer').addEventListener('click', e => geste(e.currentTarget, '/terminer', 'Écriture…'));
$('bouton-resume').addEventListener('click', e => geste(e.currentTarget, '/resume-manuel', '1-2 min…'));
let fin = 0;
function annoncer(texte, duree) { const p = $('message-entite'); p.textContent = texte; p.hidden = false; clearTimeout(fin); if (duree) fin = setTimeout(() => { p.hidden = true; }, duree); }

/* ---------- cerveau, entité ---------- */
const envoyer = (url, corps) => fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(corps) }).then(r => r.json());
function groupe(selecteur, actif, action) {
  const B = [...document.querySelectorAll(selecteur)], maj = v => B.forEach(b => b.setAttribute('aria-pressed', Object.values(b.dataset)[0] === v)); maj(actif);
  B.forEach(b => b.addEventListener('click', async () => { B.forEach(x => { x.disabled = true; }); try { const v = await action(Object.values(b.dataset)[0]); if (v) maj(v); } catch (err) { annoncer('Erreur réseau.', 6000); } finally { B.forEach(x => { x.disabled = false; }); } }));
}
groupe('.cerveau-bouton', backend, async v => { const d = await envoyer('/basculer', { backend: v }); if (d.ok) return d.backend; annoncer('Erreur : ' + d.erreur, 6000); });

/* ---------- changer d'entité ---------- */
/* Une question, des boutons [texte, action, principal]. L'action rend un texte si la question doit rester ouverte.
   Annuler vient en dernier et prend le focus : un appui involontaire sur Entrée ne change rien. */
const question = $('dialogue-entite'); let enAction = false;
question.addEventListener('cancel', e => { if (enAction) e.preventDefault(); });
function demander(titre, texte, boutons) {
  $('question-titre').textContent = titre; $('question-texte').textContent = texte;
  const B = boutons.map(([mot, action, principal]) => {
    const b = document.createElement('button'); b.type = 'button'; b.textContent = mot; if (principal) b.className = 'principal';
    b.addEventListener('click', async () => {
      if (!action) return question.close(); let suite; enAction = true; B.forEach(x => { x.disabled = true; });
      try { suite = await action(); } catch (err) { suite = 'Le serveur ne répond pas. Regarde le terminal.'; }
      enAction = false; if (!suite) return question.close(); $('question-texte').textContent = suite; B.forEach(x => { x.disabled = false; });
    }); return b;
  });
  question.querySelector('.reponses').replaceChildren(...B); if (!question.open) question.showModal(); B.at(-1).focus();
}
const etape = t => { $('question-texte').textContent = t; };
async function ecrireJournal() {
  etape(`${nom} écrit son journal…`); humeur('pensive', 1); const d = await envoyer('/terminer', { entite }).finally(() => humeur('neutre', 0));
  return d.ok ? '' : `Le journal n'a pas été écrit. ${(d.message || '').slice(0, 220)}`;
}
/* le serveur se relance avec l'autre entité ; la page attend qu'il réponde, puis se recharge */
async function partirVers(cle, prenom) {
  const d = await envoyer('/basculer-entite', { entite: cle }); if (!d.ok) return `Changement impossible : ${d.erreur || 'erreur inconnue'}`;
  etape(`${prenom} arrive…`);
  for (let i = 0; i < 180; i++) { await pause(500); try { if ((await (await fetch('/etat')).json()).entite === cle) { location.reload(); return new Promise(() => {}); } } catch (e) { /* il redémarre */ } }
  return 'Le serveur ne revient pas. Regarde le terminal, puis relance python app.py.';
}
groupe('.entite-bouton', entite, async cle => {
  if (cle === entite) return;
  const prenom = document.querySelector(`.entite-bouton[data-entite="${cle}"]`).textContent, etat = await (await fetch('/etat')).json(), partir = () => partirVers(cle, prenom);
  if (etat.entite === cle) { location.reload(); return; }
  if (etat.occupe) { annoncer(`${nom} est en train d'écrire. Attends qu'elle ait fini pour changer.`, 7000); return; }
  if (etat.a_raconter && etat.entite === entite) demander(`Passer à ${prenom} ?`, `${nom} n'a pas encore écrit son journal sur votre conversation.`, [['Journal, puis changer', async () => await ecrireJournal() || partir(), true], ['Changer sans journal', partir], ['Annuler']]);
  else demander(`Passer à ${prenom} ?`, 'Le serveur redémarre, ça prend quelques secondes.', [['Oui', partir, true], ['Annuler']]);
});

/* un journal oublié la dernière fois (Ctrl+C, fenêtre fermée…) : on le propose avant de reparler */
const vu = `${entite} ${rappel}`; let dejaVu = false; try { dejaVu = sessionStorage.getItem('aegins-rappel') === vu; } catch (e) { /* navigation privée */ }
if (rappel && !dejaVu) demander('Un journal oublié', `${nom} n'a pas raconté votre dernière conversation dans son journal.`, [['L’écrire maintenant', async () => { const e = await ecrireJournal(); if (!e) annoncer(`${nom} a écrit dans son journal.`, 7000); return e; }, true], ['Plus tard']]);
question.addEventListener('close', () => { if (rappel) try { sessionStorage.setItem('aegins-rappel', vu); } catch (e) { /* navigation privée */ } if (innerWidth > 860) saisie.focus(); });
