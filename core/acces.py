"""La porte d'entrée : une page de connexion, puis un cookie signé.

Tout le site est fermé tant qu'on n'est pas connecté, sauf la page de connexion
et les quelques fichiers qu'elle affiche. Les identifiants restent dans
auth_key.py, comme avant.
"""
import hashlib
import hmac
import os
import secrets
import time
from datetime import timedelta

from flask import jsonify, redirect, render_template, request, session, url_for

import config

# Ce que la page de connexion affiche. Rien ici ne parle des entités.
PUBLICS = ("polices/", "connexion.", "icone.svg", "aegins.ico")
ESSAIS_MAX = 5
ATTENTE = 30   # secondes de pause après trop d'essais ratés

_rates = {}    # adresse -> (nombre d'essais ratés, heure du dernier)


def _cle_secrete(identifiant, mot_de_passe):
    """Signe les cookies. Tirée au hasard une fois et gardée dans data/ (privé),
    pour rester connecté quand le serveur redémarre en changeant d'entité.
    Mélangée au mot de passe : le changer déconnecte tous les appareils."""
    chemin = os.path.join(config.DOSSIER_DATA, "cle_session.txt")
    hasard = ""
    if os.path.exists(chemin):
        with open(chemin, "r", encoding="utf-8") as f:
            hasard = f.read().strip()
    if len(hasard) < 32:
        hasard = secrets.token_hex(32)
        os.makedirs(config.DOSSIER_DATA, exist_ok=True)
        with open(chemin, "w", encoding="utf-8") as f:
            f.write(hasard)
    return hmac.new(hasard.encode(), f"{identifiant}\n{mot_de_passe}".encode(), hashlib.sha256).digest()


def _pareil(a, b):
    """Comparaison en temps constant : sa durée ne trahit rien."""
    return hmac.compare_digest(a.encode(), b.encode())


def _attente(adresse):
    """Secondes à attendre avant le prochain essai (0 si l'essai est permis)."""
    nombre, dernier = _rates.get(adresse, (0, 0))
    if nombre < ESSAIS_MAX:
        return 0
    reste = ATTENTE - (time.monotonic() - dernier)
    return int(reste) + 1 if reste > 0 else 0


def _suite():
    """La page demandée avant la connexion. Jamais une adresse extérieure."""
    return url_for("admin") if request.args.get("suite") == "admin" else url_for("accueil")


def proteger(app, identifiant, mot_de_passe):
    """Ferme toute l'application et ajoute /connexion et /deconnexion."""
    app.secret_key = _cle_secrete(identifiant, mot_de_passe)
    app.config.update(
        SESSION_COOKIE_NAME="aegins",
        SESSION_COOKIE_HTTPONLY=True,
        SESSION_COOKIE_SAMESITE="Lax",   # un autre site ne peut pas agir à ta place
        PERMANENT_SESSION_LIFETIME=timedelta(days=30),
    )

    @app.before_request
    def verifier():
        if session.get("entre") or request.endpoint in ("connexion", "deconnexion"):
            return None
        fichier = (request.view_args or {}).get("filename", "")
        if request.endpoint == "static" and fichier.startswith(PUBLICS) and ".." not in fichier:
            return None
        if request.endpoint in ("accueil", "admin"):
            suite = "admin" if request.endpoint == "admin" else None
            return redirect(url_for("connexion", suite=suite))
        message = "Tu n'es plus connecté. Recharge la page."
        return jsonify({"ok": False, "message": message, "erreur": message}), 401

    @app.after_request
    def entetes(reponse):
        reponse.headers["X-Aegins"] = "1"   # l'icône du bureau reconnaît le serveur à ça
        if reponse.mimetype == "text/html":
            reponse.headers["Cache-Control"] = "no-store"   # rien ne reste après la déconnexion
        return reponse

    @app.route("/connexion", methods=["GET", "POST"])
    def connexion():
        if request.method == "GET":
            return redirect(_suite()) if session.get("entre") else render_template("connexion.html")
        adresse = request.remote_addr
        attente = _attente(adresse)
        if attente:
            return jsonify({"ok": False, "erreur": f"Trop d'essais. Réessaie dans {attente} secondes."}), 429
        nom, secret = request.form.get("identifiant", ""), request.form.get("motdepasse", "")
        # « & » et pas « and » : les deux sont toujours comparés
        if not (_pareil(nom, identifiant) & _pareil(secret, mot_de_passe)):
            _rates[adresse] = (_rates.get(adresse, (0, 0))[0] + 1, time.monotonic())
            return jsonify({"ok": False, "erreur": "Identifiant ou mot de passe incorrect."}), 401
        _rates.pop(adresse, None)
        session.clear()
        session["entre"] = True
        session.permanent = request.form.get("rester") == "oui"
        return jsonify({"ok": True, "suite": _suite()})

    @app.route("/deconnexion", methods=["POST"])
    def deconnexion():
        session.clear()
        return redirect(url_for("connexion"))
