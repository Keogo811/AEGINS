import os
from datetime import datetime

import config

DOSSIER_DATA = os.path.join(config.DOSSIER_DATA, config.ENTITE)
CHEMIN_JOURNAL = os.path.join(DOSSIER_DATA, "journal.md")
# Id du dernier souvenir déjà raconté dans le journal (anti-doublon).
CHEMIN_DERNIER_RACONTE = os.path.join(DOSSIER_DATA, "dernier_journal.txt")


def dernier_souvenir_raconte():
    """Id du dernier souvenir couvert par une entrée de journal (0 si aucun)."""
    if not os.path.exists(CHEMIN_DERNIER_RACONTE):
        return 0
    with open(CHEMIN_DERNIER_RACONTE, "r", encoding="utf-8") as f:
        contenu = f.read().strip()
    return int(contenu) if contenu.isdigit() else 0


def marquer_raconte(id_souvenir):
    os.makedirs(DOSSIER_DATA, exist_ok=True)
    with open(CHEMIN_DERNIER_RACONTE, "w", encoding="utf-8") as f:
        f.write(str(id_souvenir))


def ecrire(texte, marqueur=None):
    """Ajoute une entrée horodatée à la fin du journal.
    Le marqueur optionnel (ex: 'rumination') apparaît dans le titre."""
    os.makedirs(DOSSIER_DATA, exist_ok=True)
    horodatage = datetime.now().strftime("%Y-%m-%d %H:%M")
    suffixe = f" [{marqueur}]" if marqueur else ""
    with open(CHEMIN_JOURNAL, "a", encoding="utf-8") as f:
        f.write(f"\n---\n\n## {horodatage}{suffixe}\n\n{texte.strip()}\n")


def compter_entrees():
    """Retourne le nombre d'entrées (séparateurs '---')."""
    if not os.path.exists(CHEMIN_JOURNAL):
        return 0
    with open(CHEMIN_JOURNAL, "r", encoding="utf-8") as f:
        return f.read().count("\n---\n")
    
def _est_rumination(bloc):
    return "[rumination]" in bloc.split("\n", 1)[0]


def derniere_est_rumination():
    """Vrai si la toute dernière entrée du journal est une rumination."""
    return _est_rumination(dernieres_entrees(1))


def dernieres_entrees(n=2, avec_ruminations=True):
    """Retourne les n dernières entrées du journal, du plus ancien au plus récent."""
    if not os.path.exists(CHEMIN_JOURNAL):
        return ""
    with open(CHEMIN_JOURNAL, "r", encoding="utf-8") as f:
        contenu = f.read()
    blocs = [b.strip() for b in contenu.split("\n---\n") if b.strip()]
    if not avec_ruminations:
        blocs = [b for b in blocs if not _est_rumination(b)]
    return "\n\n---\n\n".join(blocs[-n:])