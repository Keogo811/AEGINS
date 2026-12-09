# benchmark.py — Palier 3 : benchmark de distinction entre entités
#
# Question : un classifieur simple arrive-t-il à dire QUELLE entité a écrit
# un texte ? Si oui, les entités ont des voix distinctes. Si non, c'est
# surtout la voix du modèle qu'on entend.
#
# Méthode (simple, sans dépendance, entièrement inspectable) :
#   - Classifieur bayésien naïf sur les mots et paires de mots.
#   - Validation « leave-one-out » : chaque texte est deviné par un modèle
#     entraîné sur tous les AUTRES textes. Aucun texte n'est jugé par un
#     modèle qui l'a déjà vu.
#   - Score = exactitude équilibrée (moyenne des taux de réussite par
#     entité), comparée au hasard (1 / nombre d'entités).
#   - Les noms propres (Alice, Elise, Zero, Keogo) sont masqués : sinon
#     l'entité se trahirait par son prénom, ce qui ne mesure rien.
#
# Deux corpus (journal, réponses) x deux variantes (tous les mots, style seul).
#
# Usage :
#   python aegins.py benchmark              -> toutes les entités
#   python aegins.py benchmark alice elise  -> seulement celles-là
# Les résultats sont aussi enregistrés dans data/benchmarks/ (privé).

import os
import re
import json
import math
import sqlite3
from collections import Counter

import config
from datetime import datetime

DOSSIER_DATA = config.DOSSIER_DATA
DOSSIER_RESULTATS = os.path.join(DOSSIER_DATA, "benchmarks")

MIN_TEXTES = 5          # une entité avec moins de textes est écartée
MIN_MOTS_REPONSE = 5    # les réponses trop courtes (« Bonjour. ») sont ignorées
NOMS_MASQUES = {"alice", "elise", "zero", "keogo", "kéogo"}
NB_MOTS_DISTINCTIFS = 12

# Variante « style seul » (stylométrie) : on ne garde que les mots-outils,
# qui ne dépendent pas du sujet. Si les entités restent reconnaissables,
# c'est leur FAÇON d'écrire qui diffère, pas seulement ce dont elles parlent.
MOTS_OUTILS = set("""
je j me m moi tu t te toi il elle on nous vous ils elles lui leur leurs se s soi
le la les l un une des du de d au aux ce cet cette ces c ça cela ceci
mon ma mes ton ta tes son sa ses notre nos votre vos
qui que qu quoi dont où quand comme si
et ou mais donc or ni car puis alors aussi encore même déjà toujours jamais
ne n pas plus rien personne peu très trop tout tous toute toutes
à a en dans par pour sur sous avec sans vers chez entre contre depuis pendant avant après
est suis es sommes êtes sont être été ai as avons avez ont avoir
y là ici non oui peut parce juste presque seulement bien
""".split())

VARIANTES = {
    "complet": "Tous les mots",
    "style": "Style seul (mots-outils)",
}


# ---------- Lecture des textes ----------

def _entrees_journal(dossier):
    """Entrées de journal (hors ruminations), sans les titres."""
    chemin = os.path.join(dossier, "journal.md")
    if not os.path.exists(chemin):
        return []
    with open(chemin, "r", encoding="utf-8") as f:
        texte = f.read()
    entrees = []
    for bloc in texte.split("\n---\n"):
        lignes = bloc.strip().splitlines()
        if not lignes or not lignes[0].startswith("## ") or "[rumination]" in lignes[0]:
            continue
        contenu = "\n".join(lignes[1:]).strip()
        if contenu:
            entrees.append(contenu)
    return entrees


def _reponses(dossier):
    """Messages écrits par l'entité dans la conversation (pas ceux de Keogo)."""
    chemin = os.path.join(dossier, "memoire.db")
    if not os.path.exists(chemin):
        return []
    try:
        conn = sqlite3.connect(f"file:{chemin}?mode=ro", uri=True)
        lignes = conn.execute(
            "SELECT contenu FROM souvenirs WHERE role != 'toi' ORDER BY id"
        ).fetchall()
        conn.close()
    except sqlite3.Error as e:
        print(f"[benchmark] {chemin} illisible : {e}")
        return []
    return [l[0] for l in lignes if len(l[0].split()) >= MIN_MOTS_REPONSE]


CORPUS = {
    "journal": ("Entrées de journal", _entrees_journal),
    "reponses": ("Réponses en conversation", _reponses),
}


# ---------- Mots ----------

def tokeniser(texte, variante="complet"):
    """Mots en minuscules + paires de mots consécutifs. Noms propres masqués.
    Variante « style » : seuls les mots-outils sont gardés."""
    mots = re.findall(r"\w+", texte.lower())
    mots = ["<nom>" if m in NOMS_MASQUES else m for m in mots]
    if variante == "style":
        mots = [m for m in mots if m in MOTS_OUTILS]
    paires = [f"{a}_{b}" for a, b in zip(mots, mots[1:])]
    return mots + paires


# ---------- Classifieur bayésien naïf ----------

class Modele:
    def __init__(self, exemples):
        """exemples : liste de (entite, Counter de mots)."""
        self.compte = {}      # entite -> Counter des mots
        self.total = {}       # entite -> nombre total de mots
        self.docs = Counter() # entite -> nombre de textes
        for entite, mots in exemples:
            self.ajouter(entite, mots, +1)

    def ajouter(self, entite, mots, signe):
        c = self.compte.setdefault(entite, Counter())
        for m, n in mots.items():
            c[m] += signe * n
            if c[m] <= 0:
                del c[m]
        self.total[entite] = self.total.get(entite, 0) + signe * sum(mots.values())
        self.docs[entite] += signe

    def deviner(self, mots):
        vocab = set()
        for c in self.compte.values():
            vocab.update(c)
        v = len(vocab) + 1
        meilleur, score_max = None, -math.inf
        for entite, c in self.compte.items():
            # Chaque entité a la même chance a priori (on ne favorise pas
            # celle qui a le plus de textes) : seule la façon d'écrire compte.
            score = 0.0
            denom = self.total[entite] + v
            for m, n in mots.items():
                score += n * math.log((c.get(m, 0) + 1) / denom)
            if score > score_max:
                meilleur, score_max = entite, score
        return meilleur


def leave_one_out(exemples):
    """Chaque texte est deviné par un modèle entraîné sur tous les autres."""
    modele = Modele(exemples)
    predictions = []
    for entite, mots in exemples:
        modele.ajouter(entite, mots, -1)       # on retire le texte...
        predictions.append(modele.deviner(mots))
        modele.ajouter(entite, mots, +1)       # ... puis on le remet
    return predictions


def mots_distinctifs(exemples, entite):
    """Mots simples bien plus fréquents chez cette entité que chez les autres."""
    chez_elle, ailleurs = Counter(), Counter()
    for e, mots in exemples:
        cible = chez_elle if e == entite else ailleurs
        for m, n in mots.items():
            if "_" not in m and m != "<nom>":
                cible[m] += n
    total_elle = sum(chez_elle.values()) or 1
    total_ailleurs = sum(ailleurs.values()) or 1
    scores = []
    for m, n in chez_elle.items():
        if n < 3:
            continue
        ratio = ((n + 1) / total_elle) / ((ailleurs.get(m, 0) + 1) / total_ailleurs)
        scores.append((ratio, m))
    scores.sort(reverse=True)
    return [m for _, m in scores[:NB_MOTS_DISTINCTIFS]]


# ---------- Benchmark ----------

def evaluer(entites, nom_corpus, variante="complet"):
    titre, lecteur = CORPUS[nom_corpus]
    titre = f"{titre} — {VARIANTES[variante]}"
    exemples, effectifs = [], {}
    for entite in entites:
        textes = lecteur(os.path.join(DOSSIER_DATA, entite))
        if len(textes) < MIN_TEXTES:
            continue
        effectifs[entite] = len(textes)
        exemples += [(entite, Counter(tokeniser(t, variante))) for t in textes]

    if len(effectifs) < 2:
        return {"corpus": nom_corpus, "variante": variante, "titre": titre, "effectifs": effectifs,
                "erreur": "Moins de deux entités avec assez de textes."}

    predictions = leave_one_out(exemples)
    noms = sorted(effectifs)
    confusion = {v: {p: 0 for p in noms} for v in noms}
    for (vraie, _), devinee in zip(exemples, predictions):
        confusion[vraie][devinee] += 1
    reussite = {e: confusion[e][e] / effectifs[e] for e in noms}

    return {
        "corpus": nom_corpus,
        "variante": variante,
        "titre": titre,
        "effectifs": effectifs,
        "exactitude_equilibree": round(100 * sum(reussite.values()) / len(noms)),
        "hasard": round(100 / len(noms)),
        "reussite_par_entite": {e: round(100 * r) for e, r in reussite.items()},
        "confusion": confusion,
        "mots_distinctifs": {e: mots_distinctifs(exemples, e) for e in noms},
    }


def entites_disponibles():
    from core import stats
    return stats._entites()


def lancer(entites=None):
    entites = entites or entites_disponibles()
    resultat = {
        "date": datetime.now().isoformat(timespec="seconds"),
        "entites": entites,
        "corpus": [evaluer(entites, c, v) for c in CORPUS for v in VARIANTES],
    }
    if all("erreur" in c for c in resultat["corpus"]):
        return resultat, None  # rien de mesurable : on n'enregistre pas
    os.makedirs(DOSSIER_RESULTATS, exist_ok=True)
    nom = f"distinction_{datetime.now():%Y-%m-%d_%H%M%S}_{'-'.join(entites)}.json"
    with open(os.path.join(DOSSIER_RESULTATS, nom), "w", encoding="utf-8") as f:
        json.dump(resultat, f, ensure_ascii=False, indent=2)
    return resultat, nom


def dernier_resultat():
    """Dernier benchmark enregistré (pour le tableau de bord), ou None."""
    if not os.path.isdir(DOSSIER_RESULTATS):
        return None
    fichiers = sorted(f for f in os.listdir(DOSSIER_RESULTATS) if f.startswith("distinction_"))
    if not fichiers:
        return None
    with open(os.path.join(DOSSIER_RESULTATS, fichiers[-1]), "r", encoding="utf-8") as f:
        return json.load(f)


def _afficher(resultat):
    print(f"Benchmark de distinction — {resultat['date']}")
    print(f"Entités : {', '.join(resultat['entites'])}\n")
    for c in resultat["corpus"]:
        print(f"== {c['titre']} ==")
        print("   Textes : " + ", ".join(f"{e} {n}" for e, n in c["effectifs"].items()))
        if "erreur" in c:
            print(f"   {c['erreur']}\n")
            continue
        print(f"   Exactitude équilibrée : {c['exactitude_equilibree']} %"
              f"  (hasard : {c['hasard']} %)")
        for e, r in c["reussite_par_entite"].items():
            print(f"   - {e} reconnue dans {r} % des cas")
        print("   Confusion (ligne = vraie entité, colonne = entité devinée) :")
        noms = list(c["confusion"])
        print("   " + " " * 12 + "".join(f"{n[:10]:>11}" for n in noms))
        for v in noms:
            print(f"   {v[:12]:<12}" + "".join(f"{c['confusion'][v][p]:>11}" for p in noms))
        print("   Mots les plus distinctifs :")
        for e, mots in c["mots_distinctifs"].items():
            print(f"   - {e} : {', '.join(mots)}")
        print()


def main(entites=None):
    disponibles = entites_disponibles()
    inconnues = [e for e in (entites or []) if e not in disponibles]
    if inconnues:
        print(f"Entité(s) inconnue(s) : {', '.join(inconnues)}")
        print(f"Entités disponibles : {', '.join(disponibles)}")
        print("Exemple : python aegins.py benchmark alice elise   (sans crochets)")
        return
    resultat, fichier = lancer(entites or None)
    _afficher(resultat)
    if fichier:
        print(f"Résultats enregistrés : data/benchmarks/{fichier}")
    else:
        print("Aucun résultat mesurable : rien n'a été enregistré.")
