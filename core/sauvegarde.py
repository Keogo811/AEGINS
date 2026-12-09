# sauvegarde.py — Sauvegarde et restauration de data/
#
# data/ est la seule chose irremplaçable d'AEGINS (mémoires, journaux,
# résumés, benchmarks). Une sauvegarde n'existe que si sa restauration a
# été testée : les deux sont donc ici, ensemble.
#
#   python aegins.py sauvegarde                     -> sauvegardes/aegins_<date>.zip
#   python aegins.py restaurer sauvegardes/xxx.zip  -> remet data/ en l'état
#
# Choix :
# - Les bases SQLite sont copiées avec la fonction de sauvegarde de SQLite
#   (copie cohérente même serveur lancé) ; une copie de fichier brute peut
#   donner une base corrompue.
# - data/chroma_db/ n'est pas sauvegardé : c'est un index qui se reconstruit
#   à partir des journaux (python aegins.py reindex alice elise).
# - Restaurer n'efface rien : l'ancien data/ est renommé, pas supprimé.

import os
import shutil
import sqlite3
import tempfile
import zipfile
from datetime import datetime

import config

DOSSIER_SAUVEGARDES = os.path.join(config.RACINE, "sauvegardes")
IGNORES = {"chroma_db"}


def sauvegarder():
    """Crée sauvegardes/aegins_<date>.zip et retourne son chemin."""
    if not os.path.isdir(config.DOSSIER_DATA):
        raise FileNotFoundError("Dossier data/ introuvable : rien à sauvegarder.")
    os.makedirs(DOSSIER_SAUVEGARDES, exist_ok=True)
    chemin_zip = os.path.join(
        DOSSIER_SAUVEGARDES, f"aegins_{datetime.now():%Y-%m-%d_%H%M%S}.zip"
    )
    nb = 0
    with tempfile.TemporaryDirectory() as tmp, \
            zipfile.ZipFile(chemin_zip, "w", zipfile.ZIP_DEFLATED) as zf:
        for dossier, sous_dossiers, fichiers in os.walk(config.DOSSIER_DATA):
            sous_dossiers[:] = [d for d in sous_dossiers if d not in IGNORES]
            for nom in fichiers:
                source = os.path.join(dossier, nom)
                dans_zip = os.path.relpath(source, config.RACINE)  # data/...
                if nom.endswith(".db"):
                    copie = os.path.join(tmp, f"{nb}.db")
                    src = sqlite3.connect(source)
                    dst = sqlite3.connect(copie)
                    src.backup(dst)
                    dst.close()
                    src.close()
                    zf.write(copie, dans_zip)
                else:
                    zf.write(source, dans_zip)
                nb += 1
    print(f"Sauvegarde : {nb} fichier(s) -> {os.path.relpath(chemin_zip, config.RACINE)}")
    return chemin_zip


def verifier(chemin_zip):
    """Vérifie l'archive avant toute restauration. Lève une erreur si elle est inutilisable."""
    if not os.path.exists(chemin_zip):
        raise FileNotFoundError(f"Fichier introuvable : {chemin_zip}")
    if not zipfile.is_zipfile(chemin_zip):
        raise ValueError("Ce fichier n'est pas une archive .zip.")
    with zipfile.ZipFile(chemin_zip) as zf:
        abime = zf.testzip()
        if abime:
            raise ValueError(f"Archive abîmée (fichier {abime}).")
        noms = zf.namelist()
        if not noms or not all(n.replace("\\", "/").startswith("data/") for n in noms):
            raise ValueError("Ce n'est pas une sauvegarde AEGINS (pas de dossier data/).")
        bases = [n for n in noms if n.endswith(".db")]
        with tempfile.TemporaryDirectory() as tmp:
            for n in bases:
                chemin = zf.extract(n, tmp)
                conn = sqlite3.connect(chemin)
                etat = conn.execute("PRAGMA integrity_check").fetchone()[0]
                conn.close()
                if etat != "ok":
                    raise ValueError(f"Base abîmée dans l'archive : {n}")
    return len(noms), len(bases)


def restaurer(chemin_zip):
    """Remet data/ dans l'état de la sauvegarde. Le serveur doit être arrêté.
    L'ancien data/ est conservé sous data_avant_restauration_<date>/."""
    nb, nb_bases = verifier(chemin_zip)
    print(f"Archive vérifiée : {nb} fichier(s), {nb_bases} base(s) intactes.")

    ancien = None
    if os.path.isdir(config.DOSSIER_DATA):
        ancien = os.path.join(
            config.RACINE, f"data_avant_restauration_{datetime.now():%Y-%m-%d_%H%M%S}"
        )
        try:
            os.rename(config.DOSSIER_DATA, ancien)
        except OSError as e:
            raise RuntimeError(
                f"Impossible de déplacer data/ ({e}). Le serveur est-il arrêté ?"
            ) from e
    try:
        with zipfile.ZipFile(chemin_zip) as zf:
            zf.extractall(config.RACINE)
    except Exception:
        # En cas d'échec, on remet l'ancien data/ en place.
        if ancien:
            shutil.rmtree(config.DOSSIER_DATA, ignore_errors=True)
            os.rename(ancien, config.DOSSIER_DATA)
        raise
    print("Restauration terminée.")
    if ancien:
        print(f"Ancien data/ conservé : {os.path.relpath(ancien, config.RACINE)}")
    print("Pour reconstruire le RAG : python aegins.py reindex alice elise")
