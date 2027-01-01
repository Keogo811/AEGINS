"""L'icône du bureau : AEGINS se lance d'un double-clic (Windows).

`python aegins.py icone`   crée l'icône, une seule fois.
`python aegins.py lancer`  est ce que l'icône exécute : Ollama si besoin, le
serveur, puis la fenêtre d'AEGINS. L'icône lance toujours le code présent dans
le dossier : rien à refaire après un `git pull`.
"""
import os
import shutil
import socket
import subprocess
import sys
import threading
import time
import urllib.error
import urllib.request
import webbrowser

import config
from core import relance

ADRESSE = "http://127.0.0.1:5000/"
OLLAMA = "http://127.0.0.1:11434/"
# Réservé tant qu'un AEGINS lancé par l'icône tourne : deux double-clics ne
# doivent jamais lancer deux serveurs sur la même mémoire.
PORT_UNIQUE = 5711
ARRET_CTRL_C = 0xC000013A
WINDOWS = os.name == "nt"
# Tout se passe sur ce PC : on ignore un éventuel proxy.
_local = urllib.request.build_opener(urllib.request.ProxyHandler({}))


def _aegins_repond():
    """Vrai si c'est bien AEGINS qui répond (il demande le mot de passe, c'est normal)."""
    try:
        _local.open(ADRESSE, timeout=2)
    except urllib.error.HTTPError as e:
        return "AEGINS" in (e.headers.get("WWW-Authenticate") or "")
    except OSError:
        pass
    return False


def _ollama_repond():
    try:
        _local.open(OLLAMA, timeout=2)
        return True
    except OSError:
        return False


def _lancer_ollama():
    """Lance Ollama s'il ne tourne pas. Il s'arrêtera alors avec AEGINS."""
    if _ollama_repond():
        return None
    programme = shutil.which("ollama")
    if not programme:
        print("⚠ Ollama est introuvable : pas de cerveau local ni d'échos du journal.")
        return None
    print("Ollama ne tournait pas : je le lance.")
    return subprocess.Popen(
        [programme, "serve"],
        stdin=subprocess.DEVNULL, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL,
    )


def _navigateur():
    """Chrome s'il est le navigateur par défaut, sinon Edge. None ailleurs."""
    if not WINDOWS:
        return None
    import winreg
    try:
        cle = r"Software\Microsoft\Windows\Shell\Associations\UrlAssociations\http\UserChoice"
        with winreg.OpenKey(winreg.HKEY_CURRENT_USER, cle) as k:
            defaut = winreg.QueryValueEx(k, "ProgId")[0]
    except OSError:
        defaut = ""
    chemins = [r"Microsoft\Edge\Application\msedge.exe", r"Google\Chrome\Application\chrome.exe"]
    if defaut.startswith("Chrome"):
        chemins.reverse()
    for chemin in chemins:
        for variable in ("ProgramFiles", "ProgramFiles(x86)", "LOCALAPPDATA"):
            complet = os.path.join(os.environ.get(variable, ""), chemin)
            if os.path.isfile(complet):
                return complet
    return None


def _ouvrir_fenetre():
    """Une fenêtre sans onglets ni barre d'adresse ; sinon, le navigateur habituel."""
    navigateur = _navigateur()
    if navigateur:
        subprocess.Popen([navigateur, f"--app={ADRESSE}"])
    else:
        webbrowser.open(ADRESSE)


def _attendre_puis_ouvrir(fini):
    """Ouvre la fenêtre dès que le serveur répond. Renonce si `fini` est posé."""
    while not fini.is_set():
        if _aegins_repond():
            _ouvrir_fenetre()
            return True
        time.sleep(0.5)
    return False


def _preparer_terminal():
    """Un titre clair, et réduit dans la barre des tâches."""
    if WINDOWS:
        import ctypes
        ctypes.windll.kernel32.SetConsoleTitleW("AEGINS (fermer pour arrêter)")
        ctypes.windll.user32.ShowWindow(ctypes.windll.kernel32.GetConsoleWindow(), 7)


def _signaler(message):
    """Le terminal est réduit : sans ce message, une panne passerait inaperçue."""
    print(f"\n⚠ {message}")
    if WINDOWS:
        import ctypes
        ctypes.windll.user32.ShowWindow(ctypes.windll.kernel32.GetConsoleWindow(), 9)
        ctypes.windll.user32.MessageBoxW(None, message, "AEGINS", 0x30)
        input("Appuie sur Entrée pour fermer.")


def lancer():
    _preparer_terminal()
    if _aegins_repond():
        print("AEGINS tourne déjà : j'ouvre seulement la fenêtre.")
        _ouvrir_fenetre()
        return 0

    verrou = socket.socket()
    try:
        verrou.bind(("127.0.0.1", PORT_UNIQUE))
    except OSError:
        print("AEGINS est déjà en train de démarrer : j'attends qu'il réponde.")
        abandon = threading.Event()
        minuteur = threading.Timer(90, abandon.set)
        minuteur.daemon = True
        minuteur.start()
        if _attendre_puis_ouvrir(abandon):
            return 0
        _signaler("AEGINS ne répond pas. Ferme son terminal dans la barre des tâches, puis relance l'icône.")
        return 1

    ollama = _lancer_ollama()
    fini = threading.Event()
    threading.Thread(target=_attendre_puis_ouvrir, args=(fini,), daemon=True).start()
    code = relance.garder(os.path.join(config.RACINE, "app.py"))
    fini.set()
    if ollama:
        ollama.terminate()
    verrou.close()
    if code not in (0, ARRET_CTRL_C):
        _signaler("AEGINS s'est arrêté à cause d'une erreur. Le détail est dans le terminal.")
    return code


def creer_icone():
    """Pose un raccourci « AEGINS » sur le bureau, avec le Python utilisé maintenant."""
    if not WINDOWS:
        print("L'icône du bureau n'existe que sous Windows. Ici : python aegins.py lancer")
        return 1
    # GetFolderPath trouve le bon bureau, même déplacé dans OneDrive. Les chemins
    # passent par l'environnement : ni espace ni apostrophe ne peut gêner.
    script = (
        "$ErrorActionPreference = 'Stop';"
        "$lien = Join-Path ([Environment]::GetFolderPath('Desktop')) 'AEGINS.lnk';"
        "$r = (New-Object -ComObject WScript.Shell).CreateShortcut($lien);"
        "$r.TargetPath = $env:AEGINS_PYTHON;"
        "$r.Arguments = '{0}{1}{0} lancer' -f [char]34, $env:AEGINS_SCRIPT;"
        "$r.WorkingDirectory = $env:AEGINS_DOSSIER;"
        "$r.IconLocation = $env:AEGINS_ICONE + ',0';"
        "$r.WindowStyle = 7;"
        "$r.Description = 'Lancer AEGINS';"
        "$r.Save()"
    )
    resultat = subprocess.run(
        ["powershell", "-NoProfile", "-Command", script],
        env={
            **os.environ,
            "AEGINS_PYTHON": sys.executable,
            "AEGINS_SCRIPT": os.path.join(config.RACINE, "aegins.py"),
            "AEGINS_DOSSIER": config.RACINE,
            "AEGINS_ICONE": os.path.join(config.RACINE, "static", "aegins.ico"),
        },
    )
    if resultat.returncode:
        print("L'icône n'a pas pu être créée (voir le message au-dessus).")
        return 1
    print("Icône « AEGINS » créée sur ton bureau. Double-clique dessus pour lancer.")
    return 0
