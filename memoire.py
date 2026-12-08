import sqlite3
import os
from datetime import datetime

import config

DOSSIER_DATA = os.path.join(
    os.path.dirname(os.path.abspath(__file__)),
    "data", config.ENTITE
)
CHEMIN_DB = os.path.join(DOSSIER_DATA, "memoire.db")

def initialiser():
    """Crée le dossier data/ et la table souvenirs si absents."""
    os.makedirs(DOSSIER_DATA, exist_ok=True)
    conn = sqlite3.connect(CHEMIN_DB)
    curseur = conn.cursor()
    curseur.execute("""
        CREATE TABLE IF NOT EXISTS souvenirs (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            date TEXT NOT NULL,
            role TEXT NOT NULL,
            contenu TEXT NOT NULL,
            importance INTEGER DEFAULT 1
        )
    """)
    conn.commit()
    conn.close()
    print(f"Base initialisée : {CHEMIN_DB}")


def ajouter(role, contenu, importance=1):
    """Ajoute un souvenir. role = 'toi' ou 'alice'."""
    conn = sqlite3.connect(CHEMIN_DB)
    curseur = conn.cursor()
    curseur.execute(
        "INSERT INTO souvenirs (date, role, contenu, importance) VALUES (?, ?, ?, ?)",
        (datetime.now().isoformat(timespec="seconds"), role, contenu, importance)
    )
    conn.commit()
    conn.close()


def compter():
    """Retourne le nombre de souvenirs enregistrés."""
    conn = sqlite3.connect(CHEMIN_DB)
    curseur = conn.cursor()
    curseur.execute("SELECT COUNT(*) FROM souvenirs")
    total = curseur.fetchone()[0]
    conn.close()
    return total

def dernier_id():
    """Id du souvenir le plus récent (0 si la mémoire est vide)."""
    conn = sqlite3.connect(CHEMIN_DB)
    curseur = conn.cursor()
    curseur.execute("SELECT COALESCE(MAX(id), 0) FROM souvenirs")
    valeur = curseur.fetchone()[0]
    conn.close()
    return valeur


def derniers_souvenirs(n=20):
    """Retourne n souvenirs, comme une mémoire humaine simple :
    1. Mémoire de travail : les n - config.NB_MARQUANTS messages les plus
       récents, quelle que soit leur importance.
    2. Saillance : config.NB_MARQUANTS souvenirs plus anciens
       d'importance 2 ou 3 (3 d'abord, puis les plus récents).
       Les souvenirs banals (1) anciens sont « oubliés ».
    (Le troisième mécanisme, l'association, est assuré par le RAG.)
    Le résultat est remis dans l'ordre chronologique pour le contexte."""
    nb_recents = max(n - config.NB_MARQUANTS, 0)
    conn = sqlite3.connect(CHEMIN_DB)
    curseur = conn.cursor()
    curseur.execute(
        "SELECT id, date, role, contenu FROM souvenirs "
        "ORDER BY id DESC LIMIT ?",
        (nb_recents,)
    )
    recents = curseur.fetchall()
    plus_ancien_recent = min((r[0] for r in recents), default=0)
    curseur.execute(
        "SELECT id, date, role, contenu FROM souvenirs "
        "WHERE id < ? AND importance >= 2 "
        "ORDER BY importance DESC, id DESC LIMIT ?",
        (plus_ancien_recent, n - nb_recents)
    )
    marquants = curseur.fetchall()
    conn.close()
    lignes = sorted(recents + marquants)  # tri par id = ordre chronologique
    return [(date, role, contenu) for _, date, role, contenu in lignes]

if __name__ == "__main__":
    initialiser()
    print(f"Souvenirs actuels : {compter()}")