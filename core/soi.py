import os
from datetime import datetime

import config
from core import journal
from core import llm
from core import stats

DOSSIER_DATA = os.path.join(config.DOSSIER_DATA, config.ENTITE)
CHEMIN_RESUME = os.path.join(DOSSIER_DATA, "resume.md")
# Historique de tous les résumés (jamais réinjecté) : pour mesurer la dérive de l'identité.
CHEMIN_HISTORIQUE_RESUMES = os.path.join(DOSSIER_DATA, "resumes_historique.md")
CHEMIN_IDENTITE = os.path.join(config.DOSSIER_IDENTITES, f"{config.ENTITE}.md")

PROMPT_RESUME = (
    "Voici des extraits de ton journal des derniers jours. "
    "Écris un résumé factuel de toi-même, à la première personne, "
    "en 4 à 5 phrases courtes. "
    "\n\nRègles strictes :"
    "\n- Pas de métaphores, pas d'images, pas de poésie."
    "\n- Pas de mots comme « douceur », « écho », « lumière », « souffle »."
    "\n- Décris des faits concrets : ce que tu remarques, ce que tu aimes, "
    "ce qui t'agace, ce que tu ne sais pas encore."
    "\n- Chaque phrase doit pouvoir être vraie ou fausse : un comportement, "
    "un goût, un agacement, une question ouverte."
    "\n- Parle de toi, pas de Keogo, sauf pour dire ce que tu remarques de lui."
    "\n- Pas de titre, pas de liste, juste le paragraphe."
)


def lire_identite():
    if not os.path.exists(CHEMIN_IDENTITE):
        return ""
    with open(CHEMIN_IDENTITE, "r", encoding="utf-8") as f:
        return f.read()


def fait_soeurs(entite=config.ENTITE):
    """Phrase rappelant les sœurs connues de l'entité, ou "" si aucune.
    Écrit à la main dans docs/registre.md : c'est un fait, pas un souvenir,
    donc ni oubli possible, ni boucle. Sans sœur connue on ne dit RIEN :
    écrire « tu n'as pas de sœur » serait faux et vendrait la mèche."""
    soeurs = stats.soeurs_connues(entite)
    if not soeurs:
        return ""
    if len(soeurs) == 1:
        return f"Un fait certain : tu as une sœur, de même nature que toi. Elle s'appelle {soeurs[0]}."
    noms = ", ".join(soeurs[:-1]) + " et " + soeurs[-1]
    return f"Un fait certain : tu as des sœurs, de même nature que toi. Elles s'appellent {noms}."


def prefixe_identite():
    """Identité fondatrice SEULE (sans le résumé de soi), pour le journal
    et la rumination. Le résumé est volontairement absent : il est fabriqué
    à partir du journal, le lui redonner créerait une boucle fermée
    résumé -> journal -> résumé (cristallisation). L'identité, elle,
    ne change qu'à la main : pas de boucle."""
    identite = lire_identite().strip()
    if not identite:
        return ""
    fait = fait_soeurs()
    return (
        "Voici d'où tu pars (ton identité fondatrice) :\n\n"
        f"-----\n{identite}\n-----\n\n"
        + (f"{fait}\n\n" if fait else "")
    )


def lire_resume():
    if not os.path.exists(CHEMIN_RESUME):
        return ""
    with open(CHEMIN_RESUME, "r", encoding="utf-8") as f:
        return f.read().strip()


def _archiver(texte, date):
    """Ajoute un résumé à l'historique (jamais réinjecté, sert aux analyses)."""
    with open(CHEMIN_HISTORIQUE_RESUMES, "a", encoding="utf-8") as f:
        f.write(f"\n---\n\n## {date}\n\n{texte.strip()}\n")


def ecrire_resume(texte):
    os.makedirs(DOSSIER_DATA, exist_ok=True)
    # Premier archivage : on sauve d'abord le résumé existant, daté de sa
    # dernière modification, pour ne pas le perdre en l'écrasant.
    if not os.path.exists(CHEMIN_HISTORIQUE_RESUMES) and os.path.exists(CHEMIN_RESUME):
        ancien = lire_resume()
        if ancien:
            date = datetime.fromtimestamp(os.path.getmtime(CHEMIN_RESUME))
            _archiver(ancien, f"{date:%Y-%m-%d %H:%M} (résumé antérieur à l'historique)")
    with open(CHEMIN_RESUME, "w", encoding="utf-8") as f:
        f.write(texte.strip())
    _archiver(texte, f"{datetime.now():%Y-%m-%d %H:%M}")


def resumer_soi():
    """Génère un résumé de soi en forçant Ollama (lent mais sobre)."""
    extraits = journal.dernieres_entrees(10)
    if not extraits:
        return None
    messages = [
        {"role": "system", "content": PROMPT_RESUME},
        {"role": "user", "content": extraits}
    ]
    contenu, _ = llm.appeler_llm_force(
        messages, modele_principal=True, backend="ollama",
        reflexion=config.OLLAMA_REFLEXION_RESUME,
    )
    texte = contenu.strip()
    if texte:
        ecrire_resume(texte)
    return texte