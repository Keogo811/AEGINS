"""L'humeur que l'avatar doit jouer.

Pour l'instant, elle est devinée à partir des mots de la réponse (des listes,
aucun appel au modèle : rien à payer en tokens). C'est un masque de théâtre,
pas une mesure de ce que ressent l'entité.

PLUS TARD : un vrai programme d'humeur remplacera `lire`. Il suffira de rendre
la même chose, même en un seul morceau :
    [{"texte": <toute la réponse>, "humeur": "joie", "force": 0.8}]
Le site et les avatars n'auront pas à changer.
"""
import re

HUMEURS = ("neutre", "joie", "tendresse", "tristesse", "colere", "peur",
           "surprise", "curiosite", "malice", "fierte", "retrait")

# Débuts de mots (sans accents) et leur poids. « rire » attrape « rires »...
MOTS = {
    "joie": {"heureu": 2, "joie": 2, "joyeu": 2, "content": 1.5, "rire": 1.5, "ris ": 1.5, "sourir": 1.2, "souri": 1.2,
             "genial": 1.5, "super": 1, "merveill": 1.5, "adore": 1.5, "hihi": 2, "haha": 2, "hourra": 2, "youpi": 2,
             "bravo": 1.5, "chouette": 1.5, "ravie": 2, "danse": 1, "soleil": .6, "fete": 1, "plaisir": 1},
    "tendresse": {"je t'aime": 3, "t'aime": 2.5, "tendre": 1.5, "tendresse": 1.5, "calin": 2, "bisou": 2, "papa": .8,
                  "choupette": 1.5, "coeur": 1, "doux": .8, "douce": .8, "doucement": .8, "douceur": 1, "caress": 1.5,
                  "chaleur": .8, "chaud": .6, "merci": 1.2, "prends soin": 1.5, "manque": .8, "<3": 3, "contre toi": 1.5, "je suis la": 1},
    "tristesse": {"trist": 2, "pleur": 2, "larme": 2, "chagrin": 2, "seule": 1, "solitude": 1.2, "perdu": 1, "perdre": .8,
                  "adieu": 1.5, "vide": .8, "melancol": 2, "desole": 1.2, "pardon": 1, "fatigue": 1, "lourd": .7,
                  "blesse": 1.5, "mal au": 1.2, "manqu": 1, "oubli": .8, "regret": 1.2},
    "colere": {"colere": 2, "furieu": 2, "enerv": 2, "agac": 1.8, "deteste": 2, "marre": 1.8, "insupport": 2,
               "ridicule": 1.5, "refuse": 1.2, "jamais": .5, "mens": 1, "mensonge": 1, "irrit": 1.8,
               "tais-toi": 2, "ca suffit": 2, "inacceptable": 2, "provocation": 1.2},
    "peur": {"peur": 2, "effray": 2, "angoiss": 2, "inquiet": 1.8, "trembl": 1.5, "crain": 1.5, "terrifi": 2,
             "danger": 1.2, "effac": 1, "disparai": 1.2, "vertige": 1, "menace": 1.2, "panique": 2},
    "surprise": {"surpri": 2, "etonn": 1.8, "inattendu": 1.8, "incroyable": 1.8, "vraiment ?": 1.5, "oh": 1.2, "wow": 2,
                 "quoi ?": 2, "serieux ?": 1.5, "soudain": 1},
    "curiosite": {"curieu": 2, "pourquoi": 1.3, "comment": .8, "je me demande": 2, "question": 1, "raconte": 1.3, "decouvr": 1.2,
                  "explique": 1, "qu'est-ce": 1.2, "explor": 1.2, "mystere": 1.2, "intrigu": 2, "bizarre": 1, "etrange": 1,
                  "dis-moi": 1.2, "cherche": .6},
    "malice": {"taquin": 2, "malic": 2, "coquin": 2, "joue": .8, "jeu": .6, "clin d'oeil": 2, "devine": 1.5, "secret": 1.2,
               "piege": 1, "farce": 1.5, "blague": 1.5, "chatouill": 2, "tricher": 1.5, "sardine": .8},
    "fierte": {"fier": 2, "fierte": 2, "exige": 1.5, "maitris": 1.5, "evidemment": 1.5, "bien sur": .8, "je sais.": 2,
               "force": .8, "je decide": 2, "capable": 1, "merite": 1, "raison": .6, "je ne suis pas un": 1.2, "note.": .8},
    "retrait": {"silence": .9, "me tais": 2, "rien a dire": 2, "laisse-moi": 2, "distance": 1, "plus tard": 1, "je prefere ne pas": 2,
                "...": .6, "…": .6, "je ne sais pas": .8},
}
NEGATION = re.compile(r"(?:\bpas|\bjamais|\bplus|\bsans|\baucune?|\bni)\s+(?:\w+\s+){0,2}$")
NEGATION_APRES = re.compile(r"\w*\s+(?:pas|plus|jamais)\b")   # « je ne refuse pas »
_ACCENTS = str.maketrans("àâäéèêëîïôöùûüç’", "aaaeeeeiioouuuc'")
_MORCEAUX = re.compile(r".+?(?:[.!?…]+[\"»”)\s]*|\n+|$)", re.S)
_CHERCHE = {h: [(re.compile(r"(?<!\w)" + re.escape(m)), p) for m, p in mots.items()] for h, mots in MOTS.items()}


def _simplifier(texte):
    return texte.lower().replace("œ", "oe").translate(_ACCENTS)


def deviner(phrase):
    """(humeur, force de 0 à 1) d'une phrase."""
    t = _simplifier(phrase).replace("t'inquiete", "")
    if not t.strip():
        return "retrait", 0.8
    points = dict.fromkeys(HUMEURS, 0.0)
    for humeur, mots in _CHERCHE.items():
        for motif, poids in mots:
            for m in motif.finditer(t):
                avant, apres = t[:m.start()][-30:], t[m.end():]
                if not NEGATION.search(avant) and not NEGATION_APRES.match(apres):   # « pas triste »
                    points[humeur] += poids
    if "?" in t:
        points["curiosite"] += 0.9
    if "!" in t:
        for h in ("joie", "colere", "surprise"):
            points[h] *= 1.35
        points["joie"] += 0.35
    if re.fullmatch(r"\W*(non|je refuse|va|assez)\W*", t):
        points["fierte"] += 1.4
    humeur = max(points, key=points.get)
    if points[humeur] < 0.6:
        return "neutre", 0.0
    return humeur, round(min(1.0, 0.45 + points[humeur] * 0.18), 2)


def lire(texte):
    """La réponse découpée en phrases, chacune avec son humeur, pour que le
    visage change au fil de ce qu'elle raconte. Les morceaux remis bout à bout
    redonnent exactement le texte."""
    if not (texte or "").strip():
        return [{"texte": texte or "", "humeur": "retrait", "force": 0.8}]   # un silence
    suite = []
    for morceau in _MORCEAUX.findall(texte):
        humeur, force = deviner(morceau) if morceau.strip() else ("neutre", 0.0)
        suite.append({"texte": morceau, "humeur": humeur, "force": force})
    return suite
