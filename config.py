# ============================================================
# Configuration générale du projet AEGINS
# ============================================================

# Nom de l'entité active. Détermine où vivent ses données.
# "alice"      -> data/alice/       + identites/alice.md
# "alice_zero" -> data/alice_zero/  + identites/alice_zero.md
# "elise"      -> data/elise/       + identites/elise.md
import os as _os

# Chemins du projet : point de vérité unique, utilisé par tous les modules.
RACINE = _os.path.dirname(_os.path.abspath(__file__))
DOSSIER_DATA = _os.path.join(RACINE, "data")
DOSSIER_IDENTITES = _os.path.join(RACINE, "identites")

_CHEMIN_ENTITE = _os.path.join(DOSSIER_DATA, "entite.txt")

def _lire_entite():
    if _os.path.exists(_CHEMIN_ENTITE):
        with open(_CHEMIN_ENTITE, "r", encoding="utf-8") as f:
            nom = f.read().strip()
        if nom:
            return nom
    return "alice"

ENTITE = _lire_entite()


# ============================================================
# Backend LLM (PARTAGÉ par toutes les entités)
# ============================================================
#
#   "ollama"  -> modèle local, abliterated, lent mais libre
#   "groq"    -> API distante, rapide mais censurée
#
# Peut être surchargé à chaud via data/backend.txt
#
LLM_BACKEND = "ollama"

# Nombre de souvenirs injectés dans le contexte, selon le backend
# Total = souvenirs récents (conversation en cours) + NB_MARQUANTS anciens.
OLLAMA_NB_SOUVENIRS = 15
GROQ_NB_SOUVENIRS = 35
# Compromis : peu de souvenirs « marquants », car l'importance est jugée
# par le modèle rapide (il note souvent les adieux tendres à 3).
# Trop de marquants = les mêmes moments relus à chaque message = cristallisation.
# 0 = récence pure.
NB_MARQUANTS = 3

# Local : ce PC n'a pas de carte graphique dédiée, tout tourne sur le processeur.
# Mesures du 10/12/2026 (même question) : 8B avec réflexion 54 s, 8B sans 9 s,
# 4B (qwen3.5) sans réflexion 11 s pour une réponse 3 fois plus longue.
# Un seul modèle pour les deux tâches : pas de rechargement entre deux appels.
# Ancien réglage : qwen3-abliterated:8b (principal) et :4b (rapide).
OLLAMA_MODELE_PRINCIPAL = "huihui_ai/qwen3.5-abliterated:4B"
OLLAMA_MODELE_RAPIDE = "huihui_ai/qwen3.5-abliterated:4B"
# Réflexion (« pensée interne ») en local : multiplie le temps par 5 ou 6.
# Conversation et importance : quelqu'un attend la réponse -> pas de réflexion.
# False = réponse directe. True = pensée affichée dans l'interface, mais lent.
OLLAMA_REFLEXION = False
# Résumé de soi : personne n'attend, la qualité prime -> réflexion activée.
OLLAMA_REFLEXION_RESUME = True

GROQ_MODELE_PRINCIPAL = "qwen/qwen3.8-27b"
GROQ_MODELE_RAPIDE = "openai/gpt-oss-20b"