/* Le choix d'apparence, commun à la conversation et au tableau de bord.
   Seule l'apparence active est visible ; les autres se déplient au survol, au clavier, ou d'un appui sur téléphone. */
export function menuApparence(auChangement) {
  const racine = document.documentElement, groupe = document.querySelector('.apparences'), boutons = [...groupe.querySelectorAll('.style-bouton')];
  const maj = () => boutons.forEach(b => b.setAttribute('aria-pressed', b.dataset.apparence === racine.dataset.style));
  boutons.forEach(b => b.addEventListener('click', () => {
    if (b.dataset.apparence === racine.dataset.style) { groupe.classList.toggle('ouvert'); return; }
    racine.dataset.style = b.dataset.apparence; try { localStorage.setItem('aegins-style', b.dataset.apparence); } catch (e) { /* navigation privée */ }
    maj(); groupe.classList.remove('ouvert'); b.blur(); auChangement(b.dataset.apparence);
  }));
  document.addEventListener('pointerdown', e => { if (!groupe.contains(e.target)) groupe.classList.remove('ouvert'); });
  maj();
}
