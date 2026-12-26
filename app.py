from flask import Flask, render_template, request, jsonify, Response
import config
from core import memoire, entite, llm, stats, benchmark, humeur

app = Flask(__name__)

from auth_key import AUTH_USER, AUTH_PASSWORD

@app.before_request
def verifier_auth():
    auth = request.authorization
    if not auth or auth.username != AUTH_USER or auth.password != AUTH_PASSWORD:
        return Response(
            "Authentification requise.",
            401,
            {"WWW-Authenticate": 'Basic realm="AEGINS"'}
        )

memoire.initialiser()


@app.route("/")
def accueil():
    total = memoire.compter()
    backend = llm.backend_actuel()
    actives = stats.entites_actives()
    noms = dict(actives)
    return render_template(
        "index.html",
        total=total,
        backend=backend,
        entite=config.ENTITE,
        nom_entite=noms.get(config.ENTITE, config.ENTITE.replace("_", " ").title()),
        entites=actives,
        naissance=stats._lire_registre().get(config.ENTITE, {}).get("naissance", ""),
    )


@app.route("/admin")
def admin():
    """Tableau de bord en lecture seule : toutes les entités côte à côte."""
    return render_template(
        "admin.html",
        entites=stats.collecter(config.ENTITE),
        bench=benchmark.dernier_resultat(),
    )


@app.route("/parler", methods=["POST"])
def parler():
    data = request.get_json() or {}
    msg = (data.get("message") or "").strip()
    if not msg:
        return jsonify({"erreur": "message vide"}), 400

    historique = entite.construire_historique()
    texte, pensee = entite.demander_a_alice(msg, historique)
    texte = entite.nettoyer_emojis(texte)

    importance = entite.evaluer_importance(msg, texte)
    memoire.ajouter("toi", msg, importance)
    memoire.ajouter(config.ENTITE, texte, importance)

    return jsonify({
        "reponse": texte,
        "pensee": pensee.strip() if pensee else "",
        "importance": importance,
        "humeurs": humeur.lire(texte),   # ce que l'avatar joue, phrase par phrase
    })


@app.route("/terminer", methods=["POST"])
def terminer():
    ok, message = entite.ecrire_journal_du_jour()
    return jsonify({"ok": ok, "message": message})

@app.route("/resume-manuel", methods=["POST"])
def resume_manuel():
    try:
        print("[Résumé demandé. Backend forcé : ollama]", flush=True)
        from core import soi
        texte = soi.resumer_soi()
        if texte:
            return jsonify({"ok": True, "message": "Résumé généré."})
        return jsonify({"ok": False, "message": "Rien à résumer."})
    except Exception as e:
        print(f"[Erreur resume : {e}]", flush=True)
        return jsonify({"ok": False, "message": f"Erreur : {e}"}), 500

@app.route("/basculer-entite", methods=["POST"])
def basculer_entite():
    import os
    data = request.get_json() or {}
    nom = (data.get("entite") or "").strip().lower()
    actives = dict(stats.entites_actives())
    if nom not in actives:
        return jsonify({"ok": False, "erreur": "entité inconnue ou non active (voir docs/registre.md)"}), 400
    chemin = os.path.join(config.DOSSIER_DATA, "entite.txt")
    try:
        with open(chemin, "w", encoding="utf-8") as f:
            f.write(nom)
        return jsonify({
            "ok": True,
            "entite": nom,
            "message": f"Entité changée pour « {actives[nom]} ». Redémarrez le serveur (Ctrl+C, puis python app.py)."
        })
    except Exception as e:
        return jsonify({"ok": False, "erreur": str(e)}), 500

@app.route("/basculer", methods=["POST"])
def basculer():
    data = request.get_json() or {}
    nouveau = (data.get("backend") or "").strip().lower()
    if nouveau not in ("ollama", "groq"):
        return jsonify({"ok": False, "erreur": "backend invalide"}), 400
    try:
        llm.definir_backend(nouveau)
        return jsonify({"ok": True, "backend": llm.backend_actuel()})
    except Exception as e:
        return jsonify({"ok": False, "erreur": str(e)}), 500


if __name__ == "__main__":
    # debug=False : le débogueur Flask permet d'exécuter du code à distance
    # et passe avant l'authentification. Jamais en debug sur le réseau.
    app.run(host="0.0.0.0", port=5000, debug=False)