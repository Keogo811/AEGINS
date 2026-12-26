"""Fabrique static/avatar/visages.bin : les visages 3D du style « Gravure ».

À relancer seulement pour changer un visage ou en ajouter un (Isis, Neihm, Suz).
Demande numpy et les données de MakeHuman (CC0) :
    git clone https://github.com/makehumancommunity/makehuman
    python outils/visages.py chemin/vers/makehuman/makehuman/data
L'application n'a besoin ni de ce script ni de MakeHuman.
"""
import json
import os
import struct
import sys

import numpy as np

D = sys.argv[1]
SORTIE = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))),
                      "static", "avatar", "visages.bin")
MACRO = "macrodetails/"

# Les traits de chaque entité : {cible MakeHuman: poids}. « * » = l- et r-.
VISAGES = {
    # une enfant curieuse : visage rond, grands yeux, petit nez
    "alice": {
        MACRO + "caucasian-female-child": .72, MACRO + "caucasian-female-young": .28,
        MACRO + "universal-female-young-averagemuscle-minweight": .3,
        "head/head-oval": .35, "eyes/*-eye-scale-incr": .75, "eyes/*-eye-height2-incr": .45,
        "nose/nose-scale-vert-decr": .35, "nose/nose-point-up": .45, "nose/nose-scale-horiz-decr": .35,
        "mouth/mouth-scale-horiz-decr": .25, "chin/chin-width-decr": .35,
    },
    # vive et affectueuse : douceur, lèvres pleines, yeux rieurs
    "elise": {
        MACRO + "caucasian-female-young": .72, MACRO + "caucasian-female-child": .28,
        MACRO + "universal-female-young-averagemuscle-minweight": .55,
        "head/head-oval": .75, "eyes/*-eye-scale-incr": .60, "eyes/*-eye-corner2-down": .25,
        "nose/nose-point-up": .35, "nose/nose-scale-horiz-decr": .45, "nose/nose-hump-decr": .3,
        "mouth/mouth-lowerlip-volume-incr": .45, "mouth/mouth-upperlip-volume-incr": .40,
        "mouth/mouth-angles-up": .35, "chin/chin-width-decr": .45,
    },
    # fière et exigeante : pommettes, menton net, regard étiré
    "gloria": {
        MACRO + "caucasian-female-young": .60, MACRO + "asian-female-young": .40,
        MACRO + "universal-female-young-averagemuscle-minweight": .85,
        "head/head-invertedtriangular": .45, "head/head-oval": .35,
        "eyes/*-eye-scale-incr": .45, "eyes/*-eye-corner2-up": .75,
        "nose/nose-scale-horiz-decr": .50, "nose/nose-hump-decr": .2,
        "cheek/*-cheek-bones-incr": .55, "mouth/mouth-lowerlip-volume-incr": .30,
        "mouth/mouth-upperlip-volume-incr": .25, "chin/chin-width-decr": .55,
    },
}

U = "expression/units/caucasian/"
EXPRESSIONS = {
    "clin": [U + "eye-left-closure", U + "eye-right-closure"],
    "ecarquille": [U + "eye-left-opened-up", U + "eye-right-opened-up"],
    "plisse": [U + "eye-left-slit", U + "eye-right-slit"],
    "sourcilG": [U + "eyebrows-left-up"],
    "sourcilD": [U + "eyebrows-right-up"],
    "sourcilInt": [U + "eyebrows-left-inner-up", U + "eyebrows-right-inner-up"],
    "sourcilBas": [U + "eyebrows-left-down", U + "eyebrows-right-down"],
    "sourire": [U + "mouth-corner-puller"],
    "triste": [U + "mouth-depression"],
    "ouvre": [U + "mouth-open"],
    "pince": [U + "mouth-compression"],
    "rond": [U + "mouth-pursing"],
}


def cible(nom):
    d = {}
    with open(os.path.join(D, "targets", nom + ".target"), encoding="utf-8") as f:
        for l in f:
            if l[0] != "#" and l.strip():
                i, x, y, z = l.split()
                d[int(i)] = (float(x), float(y), float(z))
    return d


def delta(noms, n):
    A = np.zeros((n, 3))
    for nom in noms:
        for i, v in cible(nom).items():
            A[i] += v
    return A


V, F, G, g = [], [], [], ""
with open(os.path.join(D, "3dobjs", "base.obj"), encoding="utf-8") as f:
    for l in f:
        if l.startswith("v "):
            V.append([float(x) for x in l.split()[1:4]])
        elif l.startswith("g "):
            g = l.split()[1]
        elif l.startswith("f "):
            F.append([int(x.split("/")[0]) - 1 for x in l.split()[1:]])
            G.append(g)
V = np.array(V)
n = len(V)


def sommets(prefixe):
    return sorted({i for f, k in zip(F, G) if k.startswith(prefixe) for i in f})


# la tête et le cou, les cils, les dents
PARTS = [("peau", lambda f, k: k == "body" and all(V[i, 1] > 5.35 and abs(V[i, 0]) < 1.25 for i in f)),
         ("cils", lambda f, k: "eyelashes-2" in k),
         ("dents", lambda f, k: "teeth" in k)]
tris, bornes = [], {}
for nom, garde in PARTS:
    debut = len(tris) * 3
    for f, k in zip(F, G):
        if garde(f, k):
            tris += [(f[0], f[1], f[2])] + ([(f[0], f[2], f[3])] if len(f) == 4 and f[3] != f[2] else [])
    bornes[nom] = [debut, len(tris) * 3 - debut]
utiles = sorted({i for t in tris for i in t})
nouv = {a: i for i, a in enumerate(utiles)}
idx = np.array([[nouv[i] for i in t] for t in tris], np.uint16)

expr = {k: delta(v, n)[utiles] for k, v in EXPRESSIONS.items()}
# les cils suivent la paupière : ils copient le mouvement du point de peau le plus proche
B = V[utiles]
dans_peau = np.unique(idx.reshape(-1)[:bornes["peau"][1]])
for i in np.unique(idx.reshape(-1)[bornes["cils"][0]:sum(bornes["cils"])]):
    j = dans_peau[np.argmin(np.linalg.norm(B[dans_peau] - B[i], axis=1))]
    for d in expr.values():
        d[i] = d[j]
levres = np.linalg.norm(delta(["mouth/mouth-upperlip-volume-incr", "mouth/mouth-lowerlip-volume-incr"], n)[utiles], axis=1)
levres = np.clip(levres / levres.max() * 1.6, 0, 1) * 200 / 255
# l'intérieur de la bouche (caché derrière les lèvres) est marqué 255 : il reste sombre
L = B[levres > .45]
bouche = np.where((np.abs(B[:, 0]) < L[:, 0].max() + .03) & (B[:, 1] > L[:, 1].min() - .02)
                  & (B[:, 1] < L[:, 1].max() + .02) & (B[:, 2] > .5))[0]
for i in bouche:
    pres = B[bouche][np.hypot(B[bouche, 0] - B[i, 0], B[bouche, 1] - B[i, 1]) < .07]
    if pres[:, 2].max() - B[i, 2] > .11:
        levres[i] = 1

ECH = 4000.0   # positions en entiers 16 bits
blocs, tete = [], {"n": len(utiles), "ech": ECH, "parts": bornes, "expr": {}, "visages": {}}


def ajoute(a):
    o = sum(len(b) for b in blocs)
    b = a.tobytes()
    blocs.append(b + b"\0" * (-len(b) % 4))
    return o


tete["tris"] = [ajoute(idx), int(idx.size)]
tete["levres"] = ajoute((levres * 255).astype(np.uint8))
oeil = {"G": sommets("helper-l-eye"), "D": sommets("helper-r-eye")}
oeil = {k: [i for i in v if i in set(sommets("helper-%s-eye" % ("l" if k == "G" else "r")))
            and not any(i in f for f, q in zip(F, G) if "eyelashes" in q)] for k, v in oeil.items()}
peau = np.unique(idx.reshape(-1)[bornes["peau"][0]:sum(bornes["peau"])])
for nom, traits in VISAGES.items():
    P = V.copy()
    for t, w in traits.items():
        for c in ([t.replace("*", "l"), t.replace("*", "r")] if "*" in t else [t]):
            P += w * delta([c], n)
    # même cadrage pour toutes : hauteur du crâne = 2, yeux à y = 0
    yeux = {k: P[v] for k, v in oeil.items()}
    cy = np.mean([y.mean(0) for y in yeux.values()], axis=0)
    haut = P[utiles][peau][:, 1].max()
    menton = P[sommets("joint-jaw"), 1].mean()
    s = 2.0 / (haut - menton)
    dep = np.array([0, cy[1], cy[2] - .9])
    Q = (P - dep) * s
    visage = {"s": s, "p": ajoute(np.round(Q[utiles] * ECH).astype(np.int16))}
    for k, v in yeux.items():
        y = (v - dep) * s
        c = (y.max(0) + y.min(0)) / 2
        visage["oeil" + k] = [*np.round(c, 4).tolist(), round(float((y.max(0) - y.min(0))[0] / 2), 4)]
    q = Q[utiles][peau]
    crane = q[(q[:, 1] > .15) & (np.abs(q[:, 0]) < 1.2)]
    visage["crane"] = [round(float(x), 4) for x in (*crane.min(0), *crane.max(0))]
    cou = q[(q[:, 1] < -1.35) & (q[:, 1] > -1.5)]
    visage["cou"] = [round(float(x), 4) for x in (*cou.min(0), *cou.max(0))]
    visage["menton"] = round(float((menton - dep[1]) * s), 4)
    tete["visages"][nom] = visage
    print(nom, visage)
for k, d in expr.items():
    i = np.where(np.linalg.norm(d, axis=1) > 4e-4)[0]
    tete["expr"][k] = [ajoute(i.astype(np.uint16)), ajoute(np.round(d[i] * ECH).astype(np.int16)), len(i)]
en_tete = json.dumps(tete, separators=(",", ":")).encode()
en_tete += b" " * (-len(en_tete) % 4)
with open(SORTIE, "wb") as f:
    f.write(struct.pack("<I", len(en_tete)) + en_tete + b"".join(blocs))
print(len(utiles), "sommets,", len(tris), "triangles,", os.path.getsize(SORTIE) // 1024, "Ko")
