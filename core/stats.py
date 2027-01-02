# stats.py — Données du tableau de bord (palier 2)
# Lecture seule : ce module ne modifie jamais les données des entités.
# Il lit directement data/<entité>/, pour toutes les entités à la fois,
# indépendamment de l'entité active.

import os
import re
import json
import sqlite3
from collections import Counter

import config

DOSSIER_DATA = config.DOSSIER_DATA
CHEMIN_REGISTRE = os.path.join(config.RACINE, "docs", "registre.md")
DOSSIERS_IGNORES = {"chroma_db"}
NB_JOURS_ACTIVITE = 30  # jours d'activité affichés dans l'histogramme


def _lire_registre():
    """Lit le tableau de docs/registre.md : {dossier: {nom, naissance, statut, soeurs}}.
    La 5e colonne (sœurs connues) est facultative."""
    registre = {}
    if not os.path.exists(CHEMIN_REGISTRE):
        return registre
    with open(CHEMIN_REGISTRE, "r", encoding="utf-8") as f:
        for ligne in f:
            cases = [c.strip() for c in ligne.strip().strip("|").split("|")]
            if len(cases) in (4, 5) and cases[3].startswith("data/"):
                dossier = cases[3].strip("/").split("/")[-1]
                soeurs = cases[4].split(",") if len(cases) == 5 else []
                registre[dossier] = {
                    "nom": cases[0], "naissance": cases[1], "statut": cases[2],
                    "soeurs": [s.strip() for s in soeurs if s.strip(" —-")],
                }
    return registre


def soeurs_connues(entite):
    """Noms des sœurs que Keogo a déjà annoncées à cette entité (registre)."""
    return _lire_registre().get(entite, {}).get("soeurs", [])


def _est_entite(dossier):
    """Un dossier de data/ est une entité s'il a une mémoire ou un journal
    (data/benchmarks/ ou data/chroma_db/ ne sont pas des entités)."""
    chemin = os.path.join(DOSSIER_DATA, dossier)
    return os.path.isdir(chemin) and (
        os.path.exists(os.path.join(chemin, "memoire.db"))
        or os.path.exists(os.path.join(chemin, "journal.md"))
    )


def entites_actives():
    """Entités proposées dans l'interface, dans l'ordre du registre :
    statut « active » dans docs/registre.md ET fichier identites/<dossier>.md.
    Retourne [(dossier, nom), ...].
    Faire naître une entité = écrire son identité + ajouter sa ligne au registre."""
    actives = []
    for dossier, infos in _lire_registre().items():
        identite = os.path.join(config.DOSSIER_IDENTITES, f"{dossier}.md")
        if infos["statut"].lower().startswith("activ") and os.path.exists(identite):
            actives.append((dossier, infos["nom"]))
    return actives


def _entites():
    """Dossiers d'entités présents dans data/."""
    if not os.path.isdir(DOSSIER_DATA):
        return []
    return sorted(d for d in os.listdir(DOSSIER_DATA) if _est_entite(d))


def _nb_mots(texte):
    return len(texte.split())


def _stats_memoire(chemin_db):
    """Statistiques de la mémoire conversationnelle (SQLite, lecture seule)."""
    vide = {
        "lisible": False, "total": 0, "keogo": 0, "entite": 0,
        "importance": {1: 0, 2: 0, 3: 0}, "mots_reponse": 0, "mots_keogo": 0,
        "jours_actifs": 0, "premiere": "—", "derniere": "—", "activite": [],
    }
    if not os.path.exists(chemin_db):
        return vide
    try:
        # mode=ro : ouverture en lecture seule, aucune écriture possible.
        conn = sqlite3.connect(f"file:{chemin_db}?mode=ro", uri=True)
        lignes = conn.execute(
            "SELECT date, role, contenu, importance FROM souvenirs ORDER BY id"
        ).fetchall()
        conn.close()
    except sqlite3.Error as e:
        print(f"[stats] {chemin_db} illisible : {e}", flush=True)
        return vide

    if not lignes:
        vide["lisible"] = True
        return vide

    keogo = [l for l in lignes if l[1] == "toi"]
    entite = [l for l in lignes if l[1] != "toi"]
    importance = Counter(l[3] for l in lignes)
    jours = Counter(l[0][:10] for l in lignes)
    derniers_jours = sorted(jours.items())[-NB_JOURS_ACTIVITE:]
    maxi = max(n for _, n in derniers_jours)

    return {
        "lisible": True,
        "total": len(lignes),
        "keogo": len(keogo),
        "entite": len(entite),
        "importance": {k: importance.get(k, 0) for k in (1, 2, 3)},
        "mots_reponse": round(sum(_nb_mots(l[2]) for l in entite) / len(entite)) if entite else 0,
        "mots_keogo": round(sum(_nb_mots(l[2]) for l in keogo) / len(keogo)) if keogo else 0,
        "jours_actifs": len(jours),
        "premiere": lignes[0][0][:10],
        "derniere": lignes[-1][0][:10],
        "activite": [
            {"jour": j, "n": n, "pct": round(100 * n / maxi)} for j, n in derniers_jours
        ],
    }


MOIS = ("janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août",
        "septembre", "octobre", "novembre", "décembre")


def _date_lisible(titre):
    """« ## 2026-12-12 15:40 » devient « 12 décembre 2026 à 15:40 »."""
    m = re.search(r"(\d{4})-(\d{2})-(\d{2})(?: (\d{2}:\d{2}))?", titre)
    if not m or not 1 <= int(m[2]) <= 12:
        return ""
    jour = "1er" if m[3] == "01" else str(int(m[3]))
    return f"{jour} {MOIS[int(m[2]) - 1]} {m[1]}" + (f" à {m[4]}" if m[4] else "")


def _stats_journal(chemin_journal):
    """Entrées de journal, ruminations, longueur moyenne, dernière entrée."""
    resultat = {"entrees": 0, "ruminations": 0, "mots_moyens": 0, "derniere": "—", "dernier_texte": "", "dernier_quand": "", "rumination": None}
    if not os.path.exists(chemin_journal):
        return resultat
    with open(chemin_journal, "r", encoding="utf-8") as f:
        texte = f.read()
    mots = []
    for bloc in texte.split("\n---\n"):
        lignes = bloc.strip().splitlines()
        if not lignes or not lignes[0].startswith("## "):
            continue
        titre = lignes[0]
        contenu = "\n".join(lignes[1:]).strip()
        if not contenu:
            continue
        quand = _date_lisible(titre)
        if "[rumination]" in titre:
            resultat["ruminations"] += 1
            resultat["rumination"] = {"quand": quand, "texte": contenu}
        else:
            resultat["entrees"] += 1
            resultat["dernier_texte"], resultat["dernier_quand"] = contenu, quand
            resultat["rumination"] = None   # on ne garde que celle qui suit ce journal
            mots.append(_nb_mots(contenu))
        date = re.findall(r"\d{4}-\d{2}-\d{2}", titre)
        if date:
            resultat["derniere"] = date[0]
    if mots:
        resultat["mots_moyens"] = round(sum(mots) / len(mots))
    return resultat


def _lire_texte(chemin):
    if not os.path.exists(chemin):
        return ""
    with open(chemin, "r", encoding="utf-8") as f:
        return f.read().strip()


def _echos_en_pause(dossier):
    chemin = os.path.join(dossier, "last_echoes.json")
    if not os.path.exists(chemin):
        return 0
    try:
        with open(chemin, "r", encoding="utf-8") as f:
            return len(json.load(f).get("excluded_ids", []))
    except (OSError, ValueError):
        return 0


def collecter(entite_active=None):
    """Retourne la liste des entités avec leurs statistiques."""
    registre = _lire_registre()
    resultat = []
    for nom_dossier in _entites():
        dossier = os.path.join(DOSSIER_DATA, nom_dossier)
        infos = registre.get(nom_dossier, {})
        memoire = _stats_memoire(os.path.join(dossier, "memoire.db"))
        total_imp = sum(memoire["importance"].values()) or 1
        resultat.append({
            "dossier": nom_dossier,
            "nom": infos.get("nom", nom_dossier.replace("_", " ").title()),
            "naissance": infos.get("naissance", "—"),
            "statut": infos.get("statut", "—"),
            "active": nom_dossier == entite_active,
            "memoire": memoire,
            "importance_pct": {
                k: round(100 * v / total_imp) for k, v in memoire["importance"].items()
            },
            "journal": _stats_journal(os.path.join(dossier, "journal.md")),
            "resume": _lire_texte(os.path.join(dossier, "resume.md")),
            "echos_en_pause": _echos_en_pause(dossier),
        })
    return resultat


def afficher():
    """Vérification rapide en console."""
    for e in collecter():
        m, j = e["memoire"], e["journal"]
        print(f"{e['nom']:<12} {e['statut']:<9} messages={m['total']:<5} "
              f"importance={m['importance']} journal={j['entrees']} "
              f"ruminations={j['ruminations']} mots/réponse={m['mots_reponse']}")
