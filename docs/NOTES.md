# Notes personnelles — Projekt AEGINS

## Lancer AEGINS sur le PC

Avec l'icône du bureau : double-clic. Le terminal reste réduit dans la barre
des tâches ; le fermer arrête AEGINS. Fermer la fenêtre d'AEGINS n'arrête rien.
Pour créer l'icône (une seule fois, ou si le dossier a changé de place) :
`python aegins.py icone`

À la main :

```
cd C:\Users\aegin\AEGINS
python app.py
```

Puis ouvrir dans le navigateur : `http://127.0.0.1:5000`
Tableau de bord : `http://127.0.0.1:5000/admin`

Pour arrêter : `Ctrl + C` dans PowerShell.

L'icône lance Ollama s'il ne tourne pas ; à la main, il faut y penser.
Ollama doit tourner (modèles locaux + `bge-m3` pour le RAG), même quand
le cerveau actif est Groq : le RAG utilise toujours Ollama.

## Utiliser AEGINS depuis le téléphone (même WiFi que le PC)

1. Vérifier que PC et téléphone sont sur la même box (téléphone en WiFi, pas en 4G).
2. Sur le PC, dans PowerShell : `ipconfig`
3. Repérer la ligne **Adresse IPv4** de la carte connectée. Ex : `192.168.1.XX`
4. Lancer le serveur : `python app.py`
5. Sur le téléphone, ouvrir : `http://[IP]:5000` (ex : `http://192.168.1.XX:5000`)

Si Windows demande l'autorisation, accepter sur **réseaux privés uniquement**.
La page de connexion est la même que sur le PC ; « Rester connecté » évite de
retaper le mot de passe pendant 30 jours. En HTTP, le mot de passe
circule en clair : jamais sur un WiFi public.

## Fin de session

Cliquer sur le bouton **Journal** dans la barre du bas.
- S'il y a eu de nouveaux messages : l'entité écrit une entrée dans
  `data/<entité>/journal.md`, le RAG est réindexé, la session se clôt.
- Sinon : elle rumine (entrée marquée `[rumination]`).

Bouton **Résumé** : régénère le résumé de soi (1-2 min, toujours en local).

## Ligne de commande

```
python aegins.py console                 conversation dans le terminal
python aegins.py ruminer                 une rumination
python aegins.py reindex alice elise     réindexer les journaux (RAG)
python aegins.py stats                   statistiques rapides
python aegins.py benchmark alice elise   benchmark de distinction
```

## Fichiers importants

- `app.py` : serveur web Flask (conversation + tableau de bord).
- `aegins.py` : commandes en ligne de commande.
- `config.py` : réglages (modèles, nombre de souvenirs, `NB_MARQUANTS`, chemins).
- `core/` : le cœur (entité, mémoire, journal, RAG, résumé, statistiques, benchmark).
- `identites/<entité>.md` : qui est chaque entité. Modifiable à la main.
- `docs/registre.md` : liste des entités (lue par le tableau de bord).
- `data/` : **local et privé**, jamais envoyé sur GitHub.
- `auth_key.py`, `groq_key.py` : clés privées, à la racine, jamais envoyées sur GitHub.

## Sauvegarder / restaurer

- Après chaque arc : `git add . ; git commit -m "Arc X.Y : ..." ; git push`
- Grosse série de changements : sur une branche, puis pull request sur GitHub.
- Revenir à une version antérieure : `git log --oneline` puis `git checkout [hash]`
- Sauvegarder les données privées : `python aegins.py sauvegarde` (archive datée dans `sauvegardes/`, à copier aussi hors du PC de temps en temps). Restaurer : serveur arrêté, `python aegins.py restaurer sauvegardes\aegins_<date>.zip` (l'ancien `data/` est conservé, rien n'est effacé), puis `python aegins.py reindex alice elise`.

## Polices

IM Fell (titres) + Gelasio (texte), rangées dans `static/polices/`. Pas besoin d'internet.
