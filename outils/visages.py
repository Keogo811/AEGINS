"""Fabrique static/avatar/modeles.bin : têtes et bustes 3D des avatars.

À relancer seulement pour changer un visage ou en ajouter un (Isis, Neihm, Suz).
Demande numpy, scipy et les données de MakeHuman (CC0) :
    git clone https://github.com/makehumancommunity/makehuman
    python outils/visages.py chemin/vers/makehuman/makehuman/data
L'application n'a besoin ni de ce script ni de MakeHuman.
"""
import json
import os
import struct
import sys

import numpy as np
from scipy.sparse import csr_matrix, identity, vstack

D = sys.argv[1]
SORTIE = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))),
                      "static", "avatar", "modeles.bin")
M = "macrodetails/"

# Les traits de chaque entité : {cible MakeHuman: poids}. « * » = l- et r-.
# Deux modèles par entité : le portrait réaliste (Gravure), et le modèle de dessin (Manga), plus jeune et plus doux.
def traits(jeune, enfant, asie=0, minceur=.85, **t):
    d = {M + "caucasian-female-young": jeune, M + "caucasian-female-child": enfant, M + "asian-female-young": asie,
         M + "universal-female-young-averagemuscle-minweight": minceur}
    d.update({k.replace("__", "/").replace("_", "-").replace("X-", "*-"): w for k, w in t.items()})
    return d


LEVRES_FINES = {"mouth/mouth-upperlip-volume-decr": .9, "mouth/mouth-lowerlip-volume-decr": .9,
                "mouth/mouth-upperlip-height-decr": .9, "mouth/mouth-lowerlip-height-decr": .8}
VISAGES = {
    # innocente : visage ovale et doux, regard clair, petit nez ; des proportions réelles
    "alice": traits(.70, .30, head__head_oval=.70, eyes__X_eye_scale_incr=.34, eyes__X_eye_height2_incr=.14,
                    eyes__X_eye_trans_out=.16, nose__nose_scale_vert_decr=.12, nose__nose_point_up=.25,
                    nose__nose_scale_horiz_decr=.60, nose__nose_width3_decr=.35, nose__nose_volume_decr=.15,
                    nose__nose_hump_decr=.20, mouth__mouth_scale_horiz_decr=.35, mouth__mouth_cupidsbow_incr=.20,
                    mouth__mouth_angles_up=.15, chin__chin_width_decr=.50),
    # joviale : pommettes hautes, coins des lèvres relevés
    "elise": traits(.50, .08, .42, head__head_oval=.80, eyes__X_eye_scale_incr=.34, eyes__X_eye_corner2_up=.20,
                    eyes__X_eye_trans_out=.06, nose__nose_point_up=.15, nose__nose_scale_horiz_decr=.62,
                    nose__nose_width3_decr=.40, nose__nose_volume_decr=.15, mouth__mouth_scale_horiz_decr=.35,
                    mouth__mouth_angles_up=.45, mouth__mouth_cupidsbow_incr=.25, chin__chin_width_decr=.60,
                    cheek__X_cheek_bones_incr=.25),
    # autoritaire : menton net, pommettes marquées, regard étiré
    "gloria": traits(.82, .18, minceur=1, head__head_invertedtriangular=.25, head__head_oval=.75,
                     eyes__X_eye_scale_incr=.70, eyes__X_eye_corner2_up=.65, nose__nose_scale_horiz_decr=.75,
                     nose__nose_width3_decr=.45, nose__nose_hump_decr=.15, nose__nose_volume_decr=.20,
                     cheek__X_cheek_bones_incr=.55, cheek__X_cheek_volume_decr=.25, mouth__mouth_scale_horiz_decr=.50,
                     mouth__mouth_cupidsbow_incr=.30, chin__chin_width_decr=.75, chin__chin_triangle=.25),
    # le modèle de dessin : très jeune, joues pleines, lèvres à peine marquées
    "alice_dessin": traits(.28, .82, head__head_oval=.55, eyes__X_eye_scale_incr=.8, nose__nose_scale_vert_decr=.7,
                           nose__nose_point_up=.45, nose__nose_scale_horiz_decr=.9, nose__nose_volume_decr=.8,
                           nose__nose_scale_depth_decr=.55, mouth__mouth_scale_horiz_decr=.65,
                           mouth__mouth_angles_up=.35, chin__chin_width_decr=.85, chin__chin_triangle=.45,
                           chin__chin_prominent_decr=.30, cheek__X_cheek_volume_incr=.25, **LEVRES_FINES),
    "elise_dessin": traits(.20, .60, .30, head__head_oval=.55, eyes__X_eye_scale_incr=.75, eyes__X_eye_corner2_up=.25,
                           nose__nose_scale_vert_decr=.5, nose__nose_point_up=.5, nose__nose_scale_horiz_decr=.8,
                           nose__nose_volume_decr=.6, mouth__mouth_scale_horiz_decr=.40, mouth__mouth_angles_up=.5,
                           chin__chin_width_decr=.75, chin__chin_triangle=.35, **LEVRES_FINES),
    "gloria_dessin": traits(.35, .72, head__head_invertedtriangular=.25, head__head_oval=.40,
                            eyes__X_eye_scale_incr=.7, eyes__X_eye_corner2_up=.75, nose__nose_scale_vert_decr=.4,
                            nose__nose_point_up=.4, nose__nose_scale_horiz_decr=.8, nose__nose_volume_decr=.5,
                            mouth__mouth_scale_horiz_decr=.45, chin__chin_width_decr=.80, chin__chin_triangle=.40,
                            **LEVRES_FINES),
}

# bas du visage raccourci, mâchoire affinée, yeux agrandis
RETOUCHES = {"alice_dessin": (.32, .19, 0), "alice": (.06, .06, 0), "elise": (.03, .07, 0), "gloria": (.10, .10, .04)}
CARRURE = {"alice": .19, "elise": .17, "gloria": .13}   # épaules resserrées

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
# le bord des paupières, de l'intérieur vers l'extérieur (œil gauche) : les cils y poussent
BORD_HAUT = [14763, 14762, 14761, 14760, 14743, 14742, 14744, 14745, 14746, 14749]
BORD_BAS = [14770, 14765, 14759, 14758, 14757, 14756, 14755, 14754, 14753, 14752, 14751]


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


def lisse(a, b, x):
    k = np.clip((x - a) / (b - a), 0, 1)
    return k * k * (3 - 2 * k)


def subdiviser(F, n):
    """Catmull-Clark : rend la matrice (nouveaux points = S · anciens) et les nouvelles faces."""
    F = np.asarray(F)
    aretes = {}
    for f, q in enumerate(F):
        for k in range(4):
            a, b = int(q[k]), int(q[(k + 1) % 4])
            aretes.setdefault((min(a, b), max(a, b)), []).append(f)
    cle = list(aretes)
    num = {c: i for i, c in enumerate(cle)}
    lig, col, val = [], [], []

    def met(l, c, v):
        lig.append(l); col.append(c); val.append(v)
    val_f, val_a, bord = [[] for _ in range(n)], [[] for _ in range(n)], [[] for _ in range(n)]
    for f, q in enumerate(F):
        for i in q:
            val_f[i].append(f)
            met(n + f, int(i), .25)
    dep = n + len(F)
    for (a, b), fs in aretes.items():
        e = dep + num[(a, b)]
        if len(fs) == 2:
            met(e, a, .25); met(e, b, .25)
            for f in fs:
                for i in F[f]:
                    met(e, int(i), .0625)
        else:
            met(e, a, .5); met(e, b, .5)
            bord[a].append(b); bord[b].append(a)
        val_a[a].append(b); val_a[b].append(a)
    for i in range(n):
        if not val_f[i]:
            met(i, i, 1)
        elif bord[i]:
            if len(bord[i]) == 2:
                met(i, i, .75); [met(i, j, .125) for j in bord[i]]
            else:
                met(i, i, 1)
        else:
            k = len(val_f[i])
            met(i, i, (k - 3) / k + 1 / k)
            for f in val_f[i]:
                for j in F[f]:
                    met(i, int(j), .25 / k / k)
            for j in val_a[i]:
                met(i, j, 1 / k / k)
    N = dep + len(cle)
    Q = []
    for f, q in enumerate(F):
        e = [dep + num[(min(int(q[k]), int(q[(k + 1) % 4])), max(int(q[k]), int(q[(k + 1) % 4])))] for k in range(4)]
        for k in range(4):
            Q.append([int(q[k]), e[k], n + f, e[k - 1]])
    return csr_matrix((val, (lig, col)), shape=(N, n)), np.array(Q)


def normales(P, F):
    N = np.zeros_like(P)
    d = np.cross(P[F[:, 2]] - P[F[:, 0]], P[F[:, 3]] - P[F[:, 1]])
    for k in range(4):
        np.add.at(N, F[:, k], d)
    return N / np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-9)


def occlusion(P, N, T, rayons=72, portee=.9):
    """Part de ciel visible en chaque point (lancer de rayons)."""
    r = np.random.default_rng(1)
    A, E1, E2 = P[T[:, 0]], P[T[:, 1]] - P[T[:, 0]], P[T[:, 2]] - P[T[:, 0]]
    C = A + (E1 + E2) / 3
    vu = np.zeros(len(P))
    for i in range(len(P)):
        k = np.linalg.norm(C - P[i], axis=1) < portee
        a, e1, e2, o = A[k], E1[k], E2[k], P[i] + N[i] * .008
        d = r.normal(size=(rayons, 3)); d /= np.linalg.norm(d, axis=1, keepdims=True)
        d = d + N[i] * 1.02; d /= np.linalg.norm(d, axis=1, keepdims=True)
        h = np.cross(d[:, None], e2[None]); det = (h * e1).sum(2)
        inv = 1 / np.where(np.abs(det) < 1e-9, 1e-9, det)
        s = o - a; u = (h * s).sum(2) * inv
        q = np.cross(s, e1); v = (d[:, None] * q).sum(2) * inv; t = (e2 * q).sum(1) * inv
        vu[i] = 1 - (((u > 0) & (v > 0) & (u + v < 1) & (t > 0) & (t < portee)).any(1)).mean()
    return vu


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
EX = {k: delta(v, n) for k, v in EXPRESSIONS.items()}


def sommets(prefixe):
    return sorted({i for f, k in zip(F, G) if k.startswith(prefixe) for i in f})


def quads(garde):
    return np.array([f if len(f) == 4 else [f[0], f[1], f[2], f[2]] for f, k in zip(F, G) if garde(f, k)])


# la tête et le cou, en finesse double ; le torse, base des habits ; les dents
PEAU = quads(lambda f, k: k == "body" and all(V[i, 1] > 5.05 and abs(V[i, 0]) < 1.15 for i in f))
TORSE = quads(lambda f, k: k == "body" and all(1.3 < V[i, 1] < 6.0 and abs(V[i, 0]) < 3.15 for i in f)
              and not all(V[i, 1] > 5.62 and abs(V[i, 0]) < .55 for i in f))
DENTS = quads(lambda f, k: "teeth" in k)


def piece(Q, fin=True):
    ids = np.unique(Q)
    nouv = np.full(n, -1); nouv[ids] = np.arange(len(ids))
    if not fin:
        return ids, identity(len(ids), format="csr"), nouv[Q]
    S, Q2 = subdiviser(nouv[Q], len(ids))
    return ids, S, Q2


pi, pS, pQ = piece(PEAU)
ti, tS, tQ = piece(TORSE)
di, dS, dQ = piece(DENTS, False)

# les cils suivent la paupière : ils copient le mouvement du point de peau le plus proche
corps = np.array(sommets("body"))
miroir = lambda i: int(np.argmin(np.linalg.norm(V - V[i] * [-1, 1, 1], axis=1)))
bords = [BORD_HAUT, BORD_BAS, [miroir(i) for i in BORD_HAUT], [miroir(i) for i in BORD_BAS]]
for b in bords:
    for i in b:
        j = corps[np.argmin(np.linalg.norm(V[corps] - V[i], axis=1))]
        for d in EX.values():
            d[i] = d[j]
bi = np.array(sum(bords, []))

# les lèvres : leur contour (demi-bouche) dans le modèle de base, interpolé en chaque point
X = [0, .025, .055, .11, .15, .18, .21, .235, .255]
HAUT, BAS = [6.700, 6.707, 6.714, 6.704, 6.690, 6.672, 6.650, 6.628, 6.612], [6.480, 6.481, 6.483, 6.489, 6.502, 6.524, 6.554, 6.584, 6.606]


def contour(P):
    ax = np.abs(P[:, 0])
    d = np.minimum(np.interp(ax, X, HAUT) - P[:, 1], P[:, 1] - np.interp(ax, X, BAS))
    return lisse(-.010, .014, d) * (ax < .262) * (P[:, 2] > 1.36)


L = V[corps][contour(V[corps]) > .5]
dedans = np.zeros(n)
zone = np.where((np.abs(V[:, 0]) < L[:, 0].max() + .03) & (V[:, 1] > L[:, 1].min() - .02)
                & (V[:, 1] < L[:, 1].max() + .02) & (V[:, 2] > .5) & np.isin(np.arange(n), corps))[0]
for i in zone:
    pres = V[zone][np.hypot(V[zone, 0] - V[i, 0], V[zone, 1] - V[i, 1]) < .07]
    if pres[:, 2].max() - V[i, 2] > .11:
        dedans[i] = 1

ECH = 4000.0   # positions en entiers 16 bits
blocs, tete = [], {"ech": ECH, "expr": {}, "visages": {}}


def ajoute(a):
    o = sum(len(b) for b in blocs)
    b = a.tobytes()
    blocs.append(b + b"\0" * (-len(b) % 4))
    return o


def triangles(Q):
    t = np.concatenate([Q[:, [0, 1, 2]], Q[:, [0, 2, 3]]])
    return t[(t[:, 0] != t[:, 1]) & (t[:, 1] != t[:, 2]) & (t[:, 0] != t[:, 2])].astype(np.uint16)


nP, nT, nD = pS.shape[0], tS.shape[0], dS.shape[0]
tete.update(nPeau=nP, nTorse=nT, nDents=nD, bords=[len(b) for b in bords])
for nom, Q in (("peau", pQ), ("torse", tQ), ("dents", dQ)):
    t = triangles(Q)
    tete["tris_" + nom] = [ajoute(t), int(t.size)]
octet = lambda a: ajoute((np.clip(a, 0, 1) * 255).round().astype(np.uint8))
tete["levres"] = octet(contour(pS @ V[pi]))
tete["dedans"] = octet(pS @ dedans[pi])
# le bord des paupières : la ligne sombre d'où partent les cils
fin_cil = np.zeros(pS.shape[0])
for b, force in zip(bords, (1, .55, 1, .55)):
    ligne = np.concatenate([V[b[i]] + (V[b[i + 1]] - V[b[i]]) * np.linspace(0, 1, 9)[:, None] for i in range(len(b) - 1)])
    d = np.linalg.norm((pS @ V[pi])[:, None] - ligne[None], axis=2).min(1)
    fin_cil = np.maximum(fin_cil, force * lisse(.052, .006, d))
# même canal, plus bas sur le visage : la ligne entre les lèvres
B = pS @ V[pi]
fin_cil = np.maximum(fin_cil, lisse(.016, .004, np.abs(B[:, 1] - 6.609)) * lisse(.262, .235, np.abs(B[:, 0])) * (B[:, 2] > 1.37))
tete["cils"] = octet(fin_cil)

oeil = {k: sommets("helper-%s-eye" % c) for k, c in (("G", "l"), ("D", "r"))}
oeil = {k: [i for i in v if not any(i in f for f, q in zip(F, G) if "eyelashes" in q)] for k, v in oeil.items()}
for nom, poids in VISAGES.items():
    P = V.copy()
    for t, w in poids.items():
        for c in ([t.replace("*", "l"), t.replace("*", "r")] if "*" in t else [t]):
            P += w * delta([c], n)
    # les bras retombent le long du corps
    ep, co = P[sommets("joint-l-shoulder")].mean(0), P[sommets("joint-l-elbow")].mean(0)
    axe = (co - ep)[:2] / np.linalg.norm((co - ep)[:2])
    a = -.44
    for s in (1, -1):
        q = (P[:, :2] - ep[:2] * [s, 1]) * [s, 1]
        long, trav = q @ axe, q[:, 0] * axe[1] - q[:, 1] * axe[0]      # trav > 0 : sous le bras
        w = lisse(-.30, .55, long) * (1 - lisse(.42, .80, trav)) * (P[:, 0] * s > .8)
        c, si = np.cos(a * w), np.sin(a * w)
        x, y = q[:, 0] * c - q[:, 1] * si, q[:, 0] * si + q[:, 1] * c
        P[:, 0], P[:, 1] = np.where(w > 0, (x + ep[0]) * s, P[:, 0]), np.where(w > 0, y + ep[1], P[:, 1])
    # même cadrage pour toutes : hauteur du crâne = 2, yeux à y = 0
    yeux = {k: P[v] for k, v in oeil.items()}
    cy = np.mean([y.mean(0) for y in yeux.values()], axis=0)
    haut, menton = P[pi][:, 1].max(), P[sommets("joint-jaw"), 1].mean()
    s = 2.0 / (haut - menton)
    dep = np.array([0, cy[1], cy[2] - .9])
    W = (P - dep) * s
    # un cou plus long et plus fin, des épaules plus basses
    y, axe_z = W[:, 1].copy(), -.02 + .10 * (W[:, 1] + 1.2)
    k = lisse(-.95, -1.35, y) * 1.0
    f = 1 - .15 * lisse(-.80, -1.15, y) * lisse(-1.95, -1.55, y) * lisse(1.15, .75, np.abs(W[:, 0])) * lisse(.72, .48, W[:, 2])
    W[:, 0] *= f
    W[:, 2] = axe_z + (W[:, 2] - axe_z) * f
    W[:, 1] = y - .03 * k
    # des traits plus doux : bas du visage plus court et plus fin, yeux un peu plus grands
    court, fin_m, grand = RETOUCHES.get(nom, (.27, .13, 0))
    bas_v = lisse(-.20, -.45, y) * lisse(-.35, .10, W[:, 2])
    W[:, 1] += bas_v * court * np.clip(-.30 - y, 0, .85)
    W[:, 0] *= 1 - fin_m * lisse(-.25, -.95, y) * lisse(-.20, .35, W[:, 2]) * lisse(-1.45, -1.05, y)
    for q in oeil.values():
        c = W[q].mean(0)
        d = np.hypot((W[:, 0] - c[0]) * .85, W[:, 1] - c[1])
        W += (W - c) * (grand * lisse(.36, .12, d) * lisse(.30, .60, W[:, 2]))[:, None]
    # une carrure de jeune fille
    W[:, 0] *= 1 - CARRURE.get(nom, .24) * lisse(-1.35, -1.75, y) * lisse(.35, 1.0, np.abs(W[:, 0]))
    ent = lambda a: ajoute(np.round(a * ECH).astype(np.int16))
    Pp, Tt = pS @ W[pi], tS @ W[ti]
    v = {"s": s, "peau": ent(Pp), "torse": ent(Tt), "dents": ent(W[di]), "bord": ent(W[bi])}
    T3 = triangles(pQ).astype(int)
    g0 = np.concatenate([W[pi]]); ids = np.full(n, -1); ids[pi] = np.arange(len(pi))
    Tg = np.concatenate([ids[PEAU][:, [0, 1, 2]], ids[PEAU][:, [0, 2, 3]]])
    if "ombre" not in tete:      # les creux du visage sont au même endroit pour toutes : un seul calcul
        tete["ombre"] = octet(np.clip(pS @ occlusion(g0, normales(g0, ids[PEAU]), Tg), 0, 1))
    for k, y in yeux.items():
        y = W[oeil[k]]
        c = (y.max(0) + y.min(0)) / 2
        v["oeil" + k] = [*np.round(c, 4).tolist(), round(float((y.max(0) - y.min(0))[0] / 2), 4)]
    crane = Pp[(Pp[:, 1] > .15) & (np.abs(Pp[:, 0]) < 1.2)]
    v["crane"] = [round(float(x), 4) for x in (*crane.min(0), *crane.max(0))]
    v["menton"] = round(float((menton - dep[1]) * s), 4)
    for k, j in (("cou", "joint-neck"), ("epaule", "joint-l-shoulder"), ("clavicule", "joint-l-clavicle")):
        v[k] = [round(float(x), 4) for x in W[sommets(j)].mean(0)]
    tete["visages"][nom] = v
    print(nom, v)
for k, d in EX.items():
    e = np.concatenate([pS @ d[pi], d[bi], d[di]])         # peau, puis bords des paupières, puis dents
    i = np.where(np.linalg.norm(e, axis=1) > 4e-4)[0]
    tete["expr"][k] = [ajoute(i.astype(np.uint16)), ajoute(np.round(e[i] * ECH).astype(np.int16)), len(i)]
en_tete = json.dumps(tete, separators=(",", ":")).encode()
en_tete += b" " * (-len(en_tete) % 4)
with open(SORTIE, "wb") as f:
    f.write(struct.pack("<I", len(en_tete)) + en_tete + b"".join(blocs))
print(nP, "+", nT, "+", nD, "sommets,", os.path.getsize(SORTIE) // 1024, "Ko")
