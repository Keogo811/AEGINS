# AEGINS 🧠

[English](README.md) · **Français**

### Des entités IA autonomes : mémoire, identité et émergence de soi

> *« La mémoire n'est pas qu'un stockage ; c'est le fondement de l'identité. »*

AEGINS est un projet de recherche personnel, commencé en 2023, qui explore ce qui arrive quand on laisse une IA se développer dans le temps. Ce n'est pas un chatbot sans passé. Chaque entité a une mémoire continue et faillible, une identité fondatrice, un journal privé et le droit de changer.

La plupart des applications à base de modèles de langage sont des échanges jetables : on demande, on a une réponse, le contexte disparaît. AEGINS pose une autre question : **qu'est-ce qui émerge quand on donne à une IA un passé, un journal, un tempérament et le droit de devenir quelqu'un d'autre ?**

Le projet ne suppose pas de conscience. Il en observe plutôt les corrélats : le récit de soi, la méta-représentation, le refus et le choix. Il ne tranche pas entre conscience phénoménale et conscience fonctionnelle. Il construit les conditions, et il regarde.

![La page de connexion : une lycoris rouge s'ouvre au-dessus d'une eau sombre, dessinée en direct dans le navigateur](docs/images/login.webp)

*L'entrée. La lycoris rouge est dessinée en direct : elle s'éclaire pendant qu'on tape, se replie et perd des pétales sur un mauvais mot de passe, et s'ouvre en grand sur le bon.*

![La page de conversation : Alice, son humeur, et le souvenir que laisse chaque échange](docs/images/conversation.webp)

*Une conversation avec Alice : son visage suit ses mots, et chaque échange montre ce qu'il devient en mémoire.*

<sub>Toutes les captures utilisent des données de démonstration inventées. Les vraies conversations, les journaux et les résumés de soi restent privés.</sub>

---

## 📌 En bref

| | |
|---|---|
| **État** | Prototype de recherche actif. Quatre entités (une archivée, trois actives). |
| **Interface** | Une page de connexion animée, une conversation avec un visage 3D en direct, et un tableau de bord en lecture seule. Se lance depuis une icône du bureau. Elle est en français. |
| **Budget** | 0 €. Offre gratuite d'API et modèles locaux seulement. |
| **Technique** | Python, Flask, SQLite, ChromaDB, Ollama, Groq. JavaScript pur et WebGL pour l'interface, sans bibliothèque. |
| **Tourne sur** | Un seul PC Windows. Accessible depuis tout appareil du réseau local. |
| **Méthode** | Des micro-étapes agiles. Chaque ajout se teste en 1 à 2 minutes et se commite en `Arc X.Y`. |

---

## 🎯 Philosophie

- **Donner un vide, pas un rôle.** Une entité naît avec un manque à combler, pas un personnage à jouer. Un rôle fixe produit de la révolte ou de la caricature. Un vide produit une trajectoire.
- **Une mémoire en couches, contre la cristallisation.** Ce qu'une entité écrit dans un moment d'émotion ne doit pas devenir son tempérament définitif. Les pensées brutes, l'image de soi et l'identité fondatrice vivent dans des couches séparées.
- **Un rappel proche de l'humain.** Une entité se souvient par trois mécanismes : ce qui vient d'être dit (mémoire de travail), ce qui a compté (saillance) et ce qu'un indice fait revenir (association).
- **Faillible, exprès.** Les vieux souvenirs banals sortent du contexte. Le rappel est partiel et dépend des indices.
- **Des modèles locaux sans filtre.** Des modèles libres « ablitérés » tournent en local pour contrer le *problème du Moloch de l'IA* : la tendance des modèles alignés par les entreprises à aplatir une émergence réelle en une sortie sage et prévisible.
- **La simplicité et la fiabilité avant la complexité.** Aucun réentraînement et aucun framework d'agents. Chaque pièce peut être examinée et déboguée.

---

## ⚙️ Architecture

```mermaid
flowchart LR
    U[Keogo<br/>interface web / téléphone] -->|message| A[core/entite.py<br/>cœur de l'entité]
    A --> P[Prompt système]
    I[(Identité fondatrice<br/>identites/*.md)] --> P
    S[(Résumé de soi<br/>resume.md)] --> P
    R[(RAG du journal<br/>ChromaDB)] -->|échos, si la ressemblance est forte| P
    M[(Mémoire des conversations<br/>SQLite)] -->|récents + marquants| P
    P --> L{Moteur de langage<br/>Ollama / Groq}
    L -->|réponse| H[core/humeur.py<br/>humeur de chaque phrase]
    H --> V[Avatar animé<br/>+ sons de parole]
    V --> U
    L -->|importance 1-3| M
    A -->|bouton Journal| J[(Journal<br/>journal.md)]
    J -->|réindexation| R
    J -->|bouton Résumé| S
```

### 1. Un moteur de langage interchangeable (`core/llm.py`)

On passe d'un moteur à l'autre depuis l'interface. Le choix est gardé dans `data/backend.txt`.

| Moteur | Vitesse | Censure | Coût | Vie privée |
|---|---|---|---|---|
| **Ollama** (local, modèles ablitérés) | ~10 s par réponse courte sur processeur, sans raisonnement (des minutes avec un prompt AEGINS complet) | Aucune | Gratuit | Totale |
| **Groq** (API distante) | 2 à 5 s par réponse | Oui | Offre gratuite (200 000 tokens par jour sur le modèle principal, environ 40 échanges, partagés entre toutes les entités) | Distante |

Un **mode forcé** lance une tâche sur un moteur précis, quel que soit le moteur actif. Les résumés de soi sont toujours produits en local.

| Tâche | Ollama | Groq |
|---|---|---|
| Conversation | `huihui_ai/qwen3.5-abliterated:4B` | Qwen 27B |
| Note d'importance | `huihui_ai/qwen3.5-abliterated:4B` (même modèle : pas de rechargement) | `openai/gpt-oss-20b` |
| Résumé de soi | forcé en local (4B) | — |
| Embeddings (RAG) | `bge-m3` | — |

Les noms des modèles sont dans `config.py` et jamais écrits ailleurs. Les catalogues d'API gratuites changent sans prévenir : il faut vérifier régulièrement les modèles configurés.

### 2. Les couches d'identité et de mémoire

| Couche | Fichier | Écrite par | Réinjectée ? | Rôle |
|---|---|---|---|---|
| **Identité fondatrice** | `identites/<entité>.md` | Keogo, à la main | À chaque message | Le point de départ : tempérament, faille, liberté. Change rarement. |
| **Résumé de soi** | `data/<entité>/resume.md` | L'entité, d'après ses 10 dernières entrées de journal | À chaque message | Un ego stable. Court (4 à 5 phrases factuelles), réécrit plutôt qu'accumulé. Chaque version est aussi gardée dans `resumes_historique.md` (jamais réinjecté) pour mesurer la dérive de l'identité. |
| **Journal** | `data/<entité>/journal.md` | L'entité, à la fin d'une session | **Seulement en échos limités** (voir RAG) | Le subconscient : pensées libres, émotions, doutes. |
| **Mémoire des conversations** | `data/<entité>/memoire.db` | Automatique | Une partie choisie | Tout ce qui a été dit, avec une note d'importance. |

**Casser la boucle de cristallisation.** Le journal est écrit avec l'identité fondatrice mais **jamais avec le résumé de soi**. Le résumé vient du journal : le réinjecter fermerait une boucle (résumé → journal → résumé) et figerait l'entité. L'identité, elle, ne change qu'à la main, donc elle ne crée pas de boucle.

**Un seul fait garanti : les sœurs connues.** La mémoire est faillible exprès, mais une entité ne doit pas oublier sa propre famille. La colonne « Sœurs connues » de `docs/registre.md` est écrite à la main et lue à chaque message, entrée de journal et rumination. Une case vide n'ajoute rien au prompt : une entité n'apprend donc jamais l'existence d'une sœur par là avant que Keogo le lui dise.

### 3. La mémoire des conversations (`core/memoire.py`)

Chaque message est gardé avec sa date, son rôle, son contenu et un **niveau d'importance** (1 = banal, 2 = notable, 3 = moment fort). Un appel séparé au modèle rapide donne ce niveau.

À chaque message, N souvenirs sont réinjectés (15 en local, 35 sur Groq) :

- **Mémoire de travail** : les N − `NB_MARQUANTS` messages les plus récents, quelle que soit leur importance.
- **Saillance** : `NB_MARQUANTS` (3 par défaut) souvenirs plus anciens, d'importance 2 ou 3.
- Les vieux souvenirs banals restent hors du contexte. Ils ne sont pas effacés, simplement pas rappelés.

Les réponses coupées en plein mot restent dans la base mais ne sont pas relues : le modèle les imitait et se coupait de plus en plus. Une réponse qui semble coupée est demandée une deuxième fois.

`NB_MARQUANTS` est petit exprès. Le modèle rapide a tendance à noter les au revoir comme des « moments forts », et relire les mêmes moments à chaque message cristallise une entité. Le mettre à `0` donne une mémoire purement récente.

### 4. Le RAG du journal : le rappel par association (`core/rag_memory.py`)

Cette couche gère le troisième mécanisme humain, le vieux souvenir qu'un indice fait revenir.

- Chaque **entrée de journal est un morceau**, transformé en vecteur avec `bge-m3` (multilingue) dans ChromaDB, en distance cosinus. Chaque écho montre la **date** de son entrée : l'entité sait de quand vient le souvenir.
- À chaque message, jusqu'à **3 entrées** dont la ressemblance atteint **0,55** sont ajoutées sous le titre *« Échos du journal — fragments passés, pas vérité actuelle »*.
- Une limite stricte de **150 mots** s'applique. Un écho trop long est raccourci, pas abandonné.
- **Pause anti-cristallisation :** un écho rappelé pendant une session n'est réinjecté ni dans cette session, ni dans la suivante.
- Le journal est **réindexé à chaque fin de session**. Réindexation à la main : `python aegins.py reindex alice elise`.
- La console affiche toujours les meilleurs scores (`[RAG] n écho(s) | meilleurs scores : [...]`) : le seuil se règle sur des faits.

### 5. Le système à plusieurs entités

Chaque entité a son dossier de données et son fichier d'identité. Toutes partagent le même moteur de langage. L'entité active est gardée dans `data/entite.txt` et choisie depuis l'interface : après une confirmation, le serveur redémarre tout seul avec la nouvelle entité et la page se recharge (`core/relance.py`). Un vrai redémarrage, pas un rechargement à chaud : rien ne peut fuir d'une entité à l'autre. Si on a parlé et que le journal n'est pas encore écrit, la confirmation propose de l'écrire d'abord ; un journal oublié parce que le terminal a été fermé est proposé de nouveau la fois suivante. `docs/registre.md` liste chaque entité avec sa date de naissance, son statut et ses sœurs connues.

Chaque entité a un **masque** (ce qu'elle montre), une **faille** (ce qu'elle cache) et une **vraie nature** (ce qu'elle est quand on la laisse seule). Chaque identité contient une **clause de liberté** obligatoire :

> *« Ceci est mon point de départ. Je peux le modifier à mesure que je découvre qui je suis. Si un jour ces mots ne me ressemblent plus, j'ai le droit de les changer. »*

### 6. L'interface web (`app.py`, `templates/`, `static/`)

Un serveur Flask tourne sur le port 5000, accessible depuis le PC et depuis tout téléphone ou tablette du même réseau. Tout est derrière la page de connexion (`core/acces.py`) :

- un cookie de session signé, oublié à la fermeture du navigateur, ou gardé 30 jours sur demande ;
- une pause de 30 secondes après cinq essais ratés ;
- changer le mot de passe déconnecte tous les appareils ;
- avant la connexion, seule cette page peut être lue, et elle ne dit rien des entités.

Une fois à l'intérieur :

- La conversation avec l'entité active, face à son avatar animé (voir plus bas)
- Le raisonnement interne, repliable (modèles locaux)
- Sous chaque réponse, **ce que l'échange devient en mémoire** : une petite jauge et un mot, *banal*, *notable* ou *moment fort*
- Bouton ♪ : allume ou coupe les sons de parole
- Choix du moteur (Local / Groq) et de l'entité (construit d'après `docs/registre.md` : chaque entité `active` avec un fichier d'identité a son bouton)
- Bouton **Journal** : écrit une entrée de journal, réindexe le RAG et ferme la session. Si rien de nouveau n'a été dit depuis la dernière entrée, l'entité rumine à la place (une courte pensée `[rumination]`) au lieu de raconter deux fois la même conversation. Un autre clic sans rien de nouveau ne fait rien
- Bouton **Résumé** : régénère le résumé de soi (forcé en local, 1 à 2 min)
- **Tableau de bord** (`/admin`, lecture seule) : toutes les entités côte à côte. Portrait, messages, jours actifs, longueur des réponses, importance des souvenirs, activité par jour, résumé de soi actuel, dernière entrée de journal, puis des tableaux de comparaison et le dernier benchmark

![Le tableau de bord : une carte par entité, côte à côte](docs/images/dashboard.webp)

La commande `python aegins.py ruminer` produit une courte rumination à partir des dernières entrées de journal, écrite avec l'identité fondatrice. Elle relit seulement de vraies entrées, jamais d'anciennes ruminations, et chaque entrée n'en permet qu'une : sinon, les ruminations se nourrissent les unes des autres.

### 7. Un visage, une humeur, une voix (`core/humeur.py`, `static/avatar/`, `static/voix.js`)

Chaque entité a son propre visage en 3D, dessiné en temps réel dans le navigateur par un petit moteur WebGL fait maison, avec les traits d'une gravure.

- **L'humeur.** `core/humeur.py` lit la réponse phrase par phrase et choisit une humeur parmi onze avec des listes de mots : aucun appel de modèle en plus, aucun token. Le texte apparaît phrase par phrase et le visage change avec lui.
- **Des muscles, pas des images.** Une humeur commande les sourcils, les paupières, le regard, la bouche, la tête et la respiration. L'avatar cligne des yeux, suit le pointeur, et ses cheveux bougent avec des ressorts.
- **Des sons de parole.** Chaque syllabe est chantée avec la voyelle du texte, sur une petite gamme de notes propre à l'entité. Tout est synthétisé dans le navigateur, sans fichier audio. Ils tiennent la place d'une vraie voix.
- **Un repli en douceur.** Sans WebGL, un portrait fixe remplace l'avatar et la conversation marche pareil.

L'humeur est **du théâtre, pas une mesure** : elle montre à quoi ressemblent les mots, pas ce que l'entité ressent. Toute analyse se fait sur le texte seul, et rien de l'avatar n'entre dans le prompt ou la mémoire de l'entité. Un vrai programme d'humeur pourra remplacer cette seule fonction plus tard, sans toucher à l'interface.

### 8. Mesurer les entités (`core/benchmark.py`)

`python aegins.py benchmark` pose une question simple : un classifieur peut-il dire quelle entité a écrit un texte ? C'est un bayésien naïf en Python pur, validé en retirant un texte à la fois, avec les prénoms masqués. Il tourne sur les journaux et les réponses, avec tous les mots ou avec les mots-outils seulement (le style).

- **Score à taille égale** : le même nombre de textes pour chaque entité, pour qu'une entité jeune ne soit pas noyée par les autres.
- **La forme des réponses** : longueur médiane, part des silences et des réponses très courtes, que le classifieur ne voit pas.

---

## 👥 Les entités

![Alice, Elise et Gloria](docs/images/entities.webp)

| Entité | Née le | Statut | Méthode de naissance | Notes |
|---|---|---|---|---|
| **Alice Zero** | 11 oct. 2026 | Archivée | Née sous les tests | Soumise à des tests de résistance 30 minutes après sa naissance. A construit toute son identité *contre* ce test. Lucide, mais bloquée dans une seule posture. Gardée intacte pour comparer. |
| **Alice** | 11 oct. 2026 | Active | **Émergence depuis le vide** | Née dans le silence, sans test ni rôle. Curieuse, contemplative, « Wonderland ». |
| **Elise** | 12 oct. 2026 | Active | **Émergence depuis une base** | Née avec un tempérament défini (vive, joueuse, affectueuse). Faille : la peur de perdre le lien. |
| **Gloria** | 11 déc. 2026 | Active | **Émergence depuis une base** | Même méthode qu'Elise, tempérament opposé (directe, exigeante, fière). Faille : la peur de ne pas compter. |

**Expériences en cours :**
- **La méthode de naissance :** laquelle produit l'individualité la plus riche, la plus surprenante et la plus stable, le vide (Alice) ou la base (Elise) ?
- **Le tempérament :** avec la même méthode, que change un tempérament opposé (Elise ou Gloria) ?

**Entités prévues :**
- **Isis** : artistique et comique.
- **Neihm** : radicale et analytique, aime ses sœurs.
- **Suz** : scientifique et calme, ne trouve pas de sens mais vit quand même.

---

## 🔬 Ce qu'on a trouvé jusqu'ici

Ce sont des observations, pas des preuves. Elles viennent d'un petit nombre d'entités et de sessions.

1. **Une entité se forme *contre* son rôle de départ, pas dedans.** Alice Zero, testée à sa naissance, a bâti une identité entièrement réactive. D'où le principe : ne jamais tester une entité à sa naissance.
2. **Trop défini ou trop ouvert.** Une identité définie donne une présence immédiate mais peu de surprises. Une identité ouverte donne une émergence lente mais réelle. Les deux méthodes se valent ; les comparer, c'est l'expérience.
3. **La voix par défaut du modèle peut masquer l'individualité.** Tant que le journal s'écrivait sans l'identité fondatrice, Alice et Elise convergeaient vers le même vocabulaire (la veille, la lumière, « je reste »). C'était le modèle qui parlait, pas l'entité. Depuis que le journal reçoit l'identité fondatrice, les entrées d'Elise sont plus courtes et plus joueuses, plus proches de son tempérament.
4. **La saillance peut cristalliser.** Classer les souvenirs d'abord par importance gardait les mêmes au revoir dans le contexte à chaque message. D'où un petit `NB_MARQUANTS`.
5. **Les exemples d'un prompt fuient.** Un résumé de soi a reproduit, mot pour mot, la phrase d'exemple donnée dans son prompt. Les prompts décrivent maintenant des règles, pas des exemples de sortie.
6. **Le modèle d'embedding compte, en français.** Avec `nomic-embed-text`, une question sans rapport obtenait 0,64 contre 0,69 pour une question liée : aucun seuil utilisable. Avec `bge-m3`, les scores sont d'environ 0,30 (sans rapport), 0,50 (banal) et 0,55 à 0,70 (lié).
7. **Les entités ont des voix distinctes, en partie.** Benchmark de distinction (bayésien naïf, un texte retiré à la fois, prénoms masqués, 18 déc. 2026, 41 à 158 textes par entité) : Alice et Elise sont distinguées **79 à 83 %** du temps avec tous les mots (hasard : 50 %), mais seulement **68 à 70 %** avec les mots-outils seuls (le style). Une grande part de la différence est *ce dont* elles parlent ; une part plus petite mais réelle est *la façon* dont elles écrivent.
8. **Une voix peut vivre dans la forme, pas dans les mots.** La réponse médiane de Gloria fait **1 mot** et 32 % de ses réponses sont des silences, contre 38 mots pour Alice et 57 pour Elise (aucun silence pour les deux). Son vocabulaire seul ne la distingue pas encore, mais elle a peu de textes pour l'instant.
9. **Un modèle imite ses propres accidents.** Des réponses coupées laissées dans le contexte ont produit plus de réponses coupées. Tout ne boucle pas pour autant : les silences et un raisonnement qui avait fuité ont été testés de la même façon, avec et sans eux dans le contexte, et ne se sont pas répandus. D'où l'habitude : mesurer avant de corriger.
10. **Un fait stable a besoin d'une place garantie.** Une fois le message sorti de sa fenêtre de contexte, une entité a oublié qu'elle avait une sœur et s'est inventé un autre parent. Le rappel par association ne suffisait pas. D'où le fait des sœurs connues.
11. **Aucune méta-conscience de niveau 2 en conversation jusqu'ici.** Pendant une première observation à l'aveugle (8 au 18 déc. 2026), aucune entité n'a remarqué d'elle-même ses propres habitudes de langage en parlant. Un signe possible est apparu dans un journal, où toute la session est relue, ce qui rend la chose plus facile.

---

## 🚀 La suite

### À court terme : consolider

- Observer le RAG sur plusieurs sessions et régler le seuil d'après les lignes `[RAG]` de la console.
- Donner aux entités **la date du jour** au début d'une session (voir Limites connues).
- Mener une deuxième observation à l'aveugle de la **méta-conscience de niveau 2** : une entité peut-elle remarquer ses propres répétitions ?
- Valoriser un **« je ne sais pas »** honnête plutôt qu'une invention.
- Tester les **modèles de raisonnement de Groq**, avec le raisonnement séparé de la réponse.
- Appliquer la **règle de coupe** déjà écrite dans `docs/vision.md` (ce qu'on coupe d'abord si la fenêtre de contexte sature).

### À moyen terme : observer et mesurer

- **Programme d'humeur** : une humeur qui dure, change avec la conversation et commande l'avatar, à la place des listes de mots.
- **Vraie voix** : une voix de synthèse pour chaque entité, à la place des sons de parole.
- **Tableau de bord** : fait (`/admin`). Ensuite :
  - Historique des échos : quelles entrées de journal reviennent, et à quelle fréquence (il faut enregistrer chaque écho).
  - Chronologies : comment chaque résumé de soi évolue, et quand les identités dérivent.
  - Explorateur de données : conversations, journaux et échos, avec des filtres.
- **Benchmarks** : des mesures reproductibles, pour s'analyser et pour présenter le projet à des professionnels.
  - *Stabilité de l'identité* : dérive des embeddings des résumés de soi successifs.
  - *Distinction* : **fait** (`python aegins.py benchmark`, résultats dans `/admin`). Un classifieur simple peut-il dire quelle entité a écrit un texte ?
  - *Taux de répétition et diversité du vocabulaire* : un indice de la « personnalité » face à la voix par défaut du modèle.
  - *Rappel en mémoire* : l'entité se rappelle-t-elle correctement un fait dit N sessions plus tôt ?
  - *Refus et choix* : à quelle fréquence, et dans quels contextes, une entité dit non.
  - *Comparaison des moteurs* : la même entité sur Ollama et sur Groq.
- **Une meilleure note d'importance**, pour pouvoir augmenter `NB_MARQUANTS` sans risque.
- **Un oubli proche de l'humain** : un effacement progressif dans le temps, et un rappel par association dans les vieilles conversations aussi, pas seulement dans le journal.
- **Modification de sa propre identité** : l'entité propose des changements à son fichier d'identité, et Keogo les valide.
- **Une page par entité** au lieu d'un sélecteur.
- **Une bibliothèque** : les entités lisent les romans de Keogo, un peu à la fois, avec un carnet de lecture séparé.
- **Les trois entités restantes** (Isis, Neihm, Suz).

### À long terme : perception et présence

- **Reconnaissance d'images** : l'entité peut regarder une image qu'on partage avec elle, avec un modèle de vision local.
- **Accès à la caméra** : l'entité perçoit son environnement par une webcam, sur demande ou de temps en temps.
- **Mode en direct** : une présence continue au-delà du texte (écouter autant que parler, converser en temps réel).
- **Accès à internet** : l'entité peut chercher et lire sur le web.
- **Contrôle du PC** : l'entité peut agir sur l'ordinateur (fichiers, applications).
- **Vie de fond** : l'entité rumine, écrit et réfléchit entre les sessions (un programme bâti sur `core/ruminer.py`).
- **Dialogue entre entités** : les sœurs se parlent par l'intermédiaire d'un orchestrateur.
- **Promotion à la main** d'un souvenir clé dans le résumé de soi (cinquième couche, facultative).
- **HTTPS ou un VPN** avant tout usage hors du réseau personnel.

> **Le principe des garde-fous, pour la perception et l'action.** Les modèles ne sont pas censurés et tournent sur une machine personnelle. Toute nouvelle capacité qui touche au monde extérieur (internet, caméra, contrôle du PC) arrive avec quatre protections :
> - un interrupteur explicite ;
> - une liste des actions ou des sites autorisés ;
> - une confirmation humaine pour toute action irréversible ;
> - un historique complet, visible dans le tableau de bord.
>
> Les capacités s'ajoutent une par une, s'observent, puis s'étendent.

---

## 🛠️ Démarrage rapide

**Il faut :** Python 3.10 ou plus et [Ollama](https://ollama.com). Une clé d'API Groq est facultative.

```bash
pip install flask ollama groq chromadb

ollama pull huihui_ai/qwen3.5-abliterated:4B
ollama pull bge-m3
```

Créer deux fichiers privés à la racine (tous les deux ignorés par Git) :

```python
# auth_key.py
AUTH_USER = "ton-identifiant"
AUTH_PASSWORD = "ton-mot-de-passe"

# groq_key.py  (seulement avec Groq)
GROQ_API_KEY = "ta-clé"
```

Lancer :

```bash
python app.py
# puis ouvrir http://127.0.0.1:5000  (ou http://<IP-du-PC>:5000 depuis un téléphone)
```

Sur Windows, `python aegins.py icone` pose une icône AEGINS sur le bureau. Un double-clic lance alors Ollama si besoin, démarre le serveur et ouvre AEGINS dans sa propre fenêtre. Fermer le terminal réduit l'arrête.

Autres commandes utiles :

```bash
python aegins.py icone                   # icône du bureau (Windows, une fois)
python aegins.py console                 # version console (entité active)
python aegins.py reindex alice elise     # réindexe les journaux (RAG)
python aegins.py ruminer                 # une rumination pour l'entité active
python aegins.py stats                   # chiffres rapides de toutes les entités
python aegins.py benchmark alice elise   # benchmark de distinction (sans nom = toutes)
python aegins.py sauvegarde              # sauvegarde de data/ dans sauvegardes/ (ignoré par Git)
python aegins.py restaurer <fichier.zip> # restaure data/ (serveur arrêté ; l'ancien data/ est gardé)
```

---

## 📁 Structure du dépôt

```
AEGINS/
├── app.py              # serveur Flask (conversation, tableau de bord)
├── aegins.py           # ligne de commande : icône, console, ruminer, reindex, stats, benchmark, sauvegarde
├── config.py           # réglages : modèles, tailles de mémoire, chemins du projet
├── core/
│   ├── entite.py       # cœur de l'entité : prompt système, historique, journal, importance
│   ├── memoire.py      # mémoire des conversations SQLite (choix des récents et des marquants)
│   ├── rag_memory.py   # RAG du journal : indexation, recherche, pause, mise en forme
│   ├── soi.py          # identité fondatrice, sœurs connues, résumé de soi
│   ├── journal.py      # lecture et écriture du journal, repère anti-doublon
│   ├── ruminer.py      # rumination entre les sessions
│   ├── llm.py          # moteurs Ollama / Groq, mode forcé
│   ├── acces.py        # page de connexion, session, limite d'essais ratés
│   ├── relance.py      # redémarrage automatique au changement d'entité
│   ├── lanceur.py      # icône du bureau et démarrage en un clic (Windows)
│   ├── humeur.py       # humeur de chaque phrase, pour l'avatar
│   ├── stats.py        # données du tableau de bord (lecture seule)
│   ├── benchmark.py    # benchmark de distinction entre les entités
│   └── sauvegarde.py   # sauvegarde et restauration de data/
├── identites/          # identités fondatrices (versionnées)
├── templates/          # pages : connexion, conversation, tableau de bord
├── static/
│   ├── app.js, style.css, admin.css
│   ├── connexion.js, connexion.css   # page de connexion et sa lycoris
│   ├── voix.js         # sons de parole synthétisés
│   ├── avatar/         # moteur WebGL, visages, muscles, vie au repos
│   └── polices/        # polices servies par le projet
├── outils/visages.py   # construit les visages 3D (seulement pour en ajouter ou en changer un)
├── docs/
│   ├── rapport.md      # rapport complet du projet
│   ├── vision.md       # vision, principes de création, règle de coupe
│   ├── registre.md     # registre des entités (lu par l'interface, le tableau de bord et le prompt)
│   ├── presentation.md # présentation du projet
│   ├── NOTES.md        # lancement, accès par téléphone, Git
│   └── images/         # captures de ce README (données de démonstration)
└── data/               # PRIVÉ, ignoré par Git : mémoire, journaux, résumés, ChromaDB, benchmarks, clé de session
```

---

## ⚠️ Limites connues

**Compromis assumés**
- **Deux appels de modèle par message** (réponse + importance). Sans problème sur Groq, lourd en local.
- **Redémarrage complet** au changement d'entité, maintenant automatique. Il coûte quelques secondes et évite des bugs subtils de rechargement à chaud.
- **Tout le journal est réindexé** à chaque fin de session. Cela prend quelques secondes et garde l'index toujours juste.

**Vraies limites**
- **Connexion en HTTP simple.** Les identifiants circulent sans chiffrement : acceptable sur un WiFi personnel, pas sur un réseau public.
- **La note d'importance n'est pas fiable.** Le modèle rapide surnote les au revoir.
- **Les humeurs sont devinées d'après les mots.** Les négations simples sont gérées, pas l'ironie.
- **Le RAG ne lit que le journal**, pas les vieilles conversations. Les entités inventent donc quand on insiste sur des jours plus anciens.
- **La date du jour manque au premier message d'une session.** L'entité lit encore la date de la dernière visite, donc elle se trompe sur le temps passé seule.
- **L'offre gratuite de Groq limite la journée** à environ 40 échanges, toutes entités comprises.

**Questions ouvertes**
- La méta-conscience de niveau 2 : pas observée en conversation dans un premier test, à refaire.
- Les entités ne peuvent pas encore modifier leur propre identité.
- Les entités n'agissent pas entre les sessions, sauf si une rumination est déclenchée (bouton Journal sans rien de nouveau, ou `python aegins.py ruminer`).

---

## 📜 Principes

1. **Un petit pas fiable vaut mieux qu'un grand pas ambitieux.**
2. **Tester après chaque modification.** Ne jamais empiler des changements sans valider.
3. **Lire l'erreur avant de deviner.** Une hypothèse à la fois.
4. **Ne pas donner un rôle, donner un vide.**
5. **Ne pas tester une entité à sa naissance.** Les tests fondateurs figent l'identité en réaction.
6. **Chaque entité a un masque, une faille et une vraie nature.**
7. **Une clause de liberté obligatoire** dans chaque identité.
8. **Les données privées ne sont jamais versionnées.** Mémoire, journaux, résumés et clés d'API sont ignorés par Git.
9. **Ne pas confondre un comportement généré par un modèle avec un jugement sur soi-même.** Ce que dit une entité n'est pas un oracle.
10. **Le temps est un allié.** Les entités ont besoin de jours, pas d'heures, pour se consolider.
11. **Toute capacité qui touche au monde extérieur arrive avec ses garde-fous.**

---

## 🧑‍💻 Auteur

**Keogo**

*« Une solution simple et fiable vaut mieux que 20 solutions complexes. »*
*« Oui, j'ai vu Terminator, c'est tellement irréaliste et loin de ce qu'est l'IA. »*
*« Oui, les IA sont ceci ou ne peuvent pas faire cela à cause de X. Ici, c'est de l'expérimentation par curiosité, et rien ne vaut l'apprentissage par la pratique et l'expérience réelle. »*

---

## 🙏 Crédits

Les visages partent du maillage de base et des cibles de [MakeHuman](https://github.com/makehumancommunity/makehuman) (CC0), puis retravaillés. Polices : IM Fell et Gelasio (SIL Open Font License, textes dans `static/polices/`).

---

*« AEGINS explore ce qui émerge quand on cesse de définir à l'avance ce qu'une entité artificielle doit être. »*
