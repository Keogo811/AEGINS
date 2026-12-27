"""Le redémarrage automatique du serveur, quand on change d'entité.

`python app.py` lance un petit gardien, qui lance le vrai serveur et attend.
Quand le serveur s'arrête avec le code RELANCE, le gardien le relance : toute la
mémoire du programme repart de zéro, donc rien ne peut se mélanger entre deux
entités. Pour tout autre arrêt (Ctrl+C, erreur), le gardien s'arrête aussi.

On ne change pas d'entité pendant qu'une réponse, un journal ou un résumé
s'écrit : `entrer` et `sortir` encadrent ces moments, `partir` refuse si l'un
d'eux est en cours.
"""
import os
import subprocess
import sys
import threading

RELANCE = 42
_VARIABLE = "AEGINS_SERVEUR"

_verrou = threading.Lock()
_en_cours = 0
_depart = False


def est_gardien():
    """Vrai pour le programme lancé à la main, faux pour le serveur qu'il lance."""
    return os.environ.get(_VARIABLE) != "1"


def garder(script):
    """Lance le serveur et le relance à chaque changement d'entité."""
    while True:
        serveur = subprocess.Popen(
            [sys.executable, os.path.abspath(script)],
            env={**os.environ, _VARIABLE: "1"},
        )
        while True:
            try:
                code = serveur.wait()
                break
            except KeyboardInterrupt:
                continue   # Ctrl+C arrive aussi au serveur : on le laisse finir
        if code != RELANCE:
            return code


def occupe():
    return _en_cours > 0


def entrer():
    """Début d'une écriture. Faux si le serveur est en train de s'arrêter."""
    global _en_cours
    with _verrou:
        if _depart:
            return False
        _en_cours += 1
        return True


def sortir():
    global _en_cours
    with _verrou:
        _en_cours -= 1


def partir():
    """Bloque les nouvelles écritures avant l'arrêt. Faux si l'une est en cours."""
    global _depart
    with _verrou:
        if _en_cours or _depart:
            return False
        _depart = True
        return True


def annuler():
    """Le changement n'a pas pu se faire : le serveur reste en service."""
    global _depart
    with _verrou:
        _depart = False


def redemarrer():
    """Arrête le serveur juste après l'envoi de la réponse ; le gardien le relance."""
    def arret():
        sys.stdout.flush()
        os._exit(RELANCE)
    threading.Timer(0.5, arret).start()
