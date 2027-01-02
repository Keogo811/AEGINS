# Rapport de projet — AEGINS
### Intelligence artificielle autonome, mémoire faillible et émergence de l'identité

*Version du 2 janvier 2027, après l'arc 52.*

---

## 1. Contexte et intention du projet

AEGINS est un projet de recherche personnel démarré en 2023. Son objectif n'est pas de créer un chatbot de plus. Il explore une question rarement posée dans le développement d'applications LLM : **qu'est-ce qui émerge lorsqu'on donne à une IA un passé, une mémoire faillible, une identité de départ et le droit de changer ?**

La plupart des applications LLM sont transactionnelles : une question, une réponse, puis le contexte disparaît. AEGINS construit au contraire des entités artificielles capables de se développer dans la durée, chacune avec son individualité propre. Le projet explore l'émergence du soi, de la mémoire, du choix, du refus et de l'autonomie. Il le fait sans plaquer de modèle humain, en acceptant de ne pas savoir à l'avance ce qui va émerger.

Le projet ne présuppose pas de conscience. Il en observe les corrélats : récit de soi, méta-représentation, refus, choix.

Chaque entité a sa mémoire, son journal et son identité, isolés de ceux des autres. Toutes partagent le même moteur de langage.

**Contraintes majeures :**
- zéro budget ;
- exécution locale d'abord ;
- modèles open source non censurés (abliterated), pour contrer le *Moloch AI problem* : la tendance des modèles alignés sur des valeurs d'entreprise à aplatir toute émergence authentique en une sortie sûre et prévisible.

---

## 2. Méthodologie : agile en micro-étapes

La construction suit une doctrine stricte, appliquée sans exception :

- **Un petit pas fiable vaut mieux qu'un grand pas ambitieux.**
- Chaque incrément a un objectif unique et clair. Il se termine par quelque chose de testable en 1 à 2 minutes, et il est validé avant de passer au suivant.
- **Tester après chaque modification.** Ne jamais empiler sans valider.
- **La console d'abord.** Lire l'erreur, ne vérifier qu'une hypothèse à la fois.
- Un commit Git par arc terminé, nommé `Arc X.Y : description`. Les pushs sont groupés. On peut revenir en arrière à tout moment.
- Les grosses séries de changements passent par une branche et une pull request avant d'arriver sur `main`.
- Les données privées (mémoire, journal, résumé, base vectorielle, clés API) sont gitignorées. Seuls le code et l'identité des entités sont versionnés.

**Leçons de méthode :**
- Un code qui marche peut se dégrader si on empile des modifications sans tester entre chacune.
- Les `except` silencieux masquent de vrais problèmes. Le RAG est resté inactif pendant des semaines sans aucune erreur visible.
- La documentation vieillit plus vite que le code. Ce rapport et le README sont désormais mis à jour à chaque palier.

---

## 3. Stack technique et architecture

**Stack :** Python, Flask, SQLite, ChromaDB, Ollama, Groq. L'interface est en JavaScript et WebGL, sans bibliothèque ; polices et modèles 3D sont hébergés dans le dépôt. L'ensemble tourne sur un seul PC Windows et reste accessible depuis tout appareil du réseau local.

Le système repose sur **sept briques** :
1. un moteur de langage interchangeable ;
2. trois couches d'identité et de mémoire de soi (identité fondatrice, résumé de soi, journal) ;
3. une mémoire conversationnelle ;
4. un RAG sur le journal ;
5. un système multi-entités ;
6. une interface web et un tableau de bord ;
7. un corps : avatar animé, humeur affichée, bruitages de parole.

### 3.1. Moteur de langage interchangeable (`core/llm.py`)

Deux backends sont disponibles. On passe de l'un à l'autre depuis l'interface web, et le choix est conservé dans `data/backend.txt` :

- **Local (Ollama)** : modèle abliterated, non censuré, gratuit, privé. Environ 10 s pour une réponse courte sur processeur, plusieurs minutes avec le contexte complet d'une entité.
- **Distant (Groq)** : API gratuite, rapide (2 à 5 s), censurée, avec un modèle plus gros et plus nuancé. Limite gratuite : 200 000 tokens par jour sur le modèle principal, soit environ 40 échanges, toutes entités confondues.

Un **mode forcé** permet d'imposer un backend précis pour une tâche donnée, quel que soit le backend actif. Il sert pour les résumés de soi, toujours générés en local.

| Tâche | Ollama | Groq |
|---|---|---|
| Conversation | Qwen3.5 4B abliterated, sans réflexion | Qwen 27B |
| Évaluation d'importance | Qwen3.5 4B abliterated (le même : pas de rechargement) | GPT-OSS 20B |
| Résumé de soi | forcé en local (4B, réflexion activée) | — |
| Embeddings (RAG) | `bge-m3` | — |

Les noms de modèles se trouvent dans `config.py` et ne sont codés en dur nulle part ailleurs.

### 3.2. Identité et mémoire de soi : trois couches

| Couche | Fichier | Écrite par | Réinjectée ? | Rôle |
|---|---|---|---|---|
| **Identité fondatrice** | `identites/<entité>.md` | Keogo, à la main | À chaque message | Point de départ : tempérament, faille, liberté. Rarement modifiée. |
| **Résumé de soi** | `data/<entité>/resume.md` | L'entité, à partir de ses 10 dernières entrées de journal | À chaque message | Ego stable. 4 à 5 phrases factuelles, réécrites à chaque génération et jamais accumulées. Chaque version est archivée dans `resumes_historique.md` (jamais relu) pour mesurer la dérive. |
| **Journal** | `data/<entité>/journal.md` | L'entité, en fin de session | **Seulement sous forme d'échos bornés** (voir 3.4) | Subconscient : pensées libres, émotions, doutes. |

**Pourquoi trois couches :** pour casser la cristallisation. Sans elles, chaque phrase écrite dans le journal deviendrait la réalité de l'entité à la session suivante, et l'entité se figerait. Avec ce découpage, ce qu'elle écrit dans un moment d'émotion ne devient pas son tempérament pour toujours.

**Ce que reçoit chaque écriture :**
- Le **journal** et la **rumination** sont écrits avec l'identité fondatrice, mais **jamais avec le résumé de soi**. Le résumé est fabriqué à partir du journal : le lui redonner fermerait une boucle (résumé → journal → résumé) qui fige l'entité. L'identité, elle, ne change qu'à la main, donc elle ne crée pas de boucle.
- Le **résumé de soi** ne reçoit pas l'identité, sinon il se contenterait de la reformuler.

**Un fait garanti : les sœurs connues.** La colonne « Sœurs connues » de `docs/registre.md` est relue à chaque message, au journal et à la rumination. Une entité ne peut donc plus oublier une sœur dont Keogo lui a parlé. Une case vide n'ajoute rien au prompt : l'entité n'apprend jamais une sœur par ce biais. Ce fait est écrit à la main, il ne crée pas de boucle.

### 3.3. Mémoire conversationnelle (`core/memoire.py`)

Les échanges sont stockés dans SQLite. Chaque message est enregistré avec son horodatage, son rôle, son contenu et un **niveau d'importance** (1 = banal, 2 = notable, 3 = moment fort). Ce niveau est attribué par un appel séparé au modèle rapide.

À chaque message, N souvenirs sont réinjectés (15 en local, 35 sur Groq). La sélection imite simplement une mémoire humaine :
- **Mémoire de travail** : les N − `NB_MARQUANTS` messages les plus récents, quelle que soit leur importance, c'est-à-dire la conversation en cours.
- **Saillance** : `NB_MARQUANTS` souvenirs plus anciens d'importance 2 ou 3 (3 par défaut).
- **Oubli** : les vieux souvenirs banals sortent du contexte. Ils ne sont pas effacés, simplement plus rappelés.

Les réponses coupées au milieu d'un mot restent en base mais ne sont pas relues (voir 5.11).

`NB_MARQUANTS` est volontairement petit (voir 5.3). Le mettre à 0 revient à une sélection par récence pure.

### 3.4. RAG sur le journal : le rappel par association (`core/rag_memory.py`)

Cette brique assure le troisième mécanisme de la mémoire humaine : un vieux souvenir qui revient parce qu'un indice le déclenche. L'exemple type est le bon sandwich d'il y a des mois, dont on se souvient quand on parle de pain.

- **Une entrée de journal = un chunk.** Chaque entrée est vectorisée avec `bge-m3` (modèle multilingue) dans ChromaDB, en distance cosinus.
- À chaque message, **3 entrées au plus** dont la similarité vaut au moins **0.55** sont injectées sous le label *« Échos du journal — fragments passés, pas vérité actuelle »*.
- **150 mots au maximum.** Un écho trop long est tronqué, pas rejeté.
- **Anti-cristallisation (cooldown) :** un écho rappelé pendant une session n'est plus réinjecté ni dans cette session, ni dans la suivante. Il redevient disponible à la session N+2.
- Le journal est **réindexé à chaque fin de session**, au clic sur le bouton Journal. Réindexation manuelle : `python aegins.py reindex alice elise`.
- La console affiche toujours les meilleurs scores, ce qui permet de régler le seuil sur des faits.

**Décision philosophique actée :** un présent stable et sans échos, c'est de la stagnation. Une entité qui ne peut pas être surprise par son propre passé est un personnage cohérent mais mort. L'association transforme une continuité en trajectoire. Les garde-fous (seuil, plafond de mots, cooldown, label « pas vérité actuelle ») empêchent le RAG de devenir une source de cristallisation.

### 3.5. Multi-entités

Chaque entité a :
- son propre dossier de données (mémoire, journal, résumé, échos) ;
- son propre fichier d'identité ;
- le même backend LLM que les autres, qui est partagé.

L'entité active est inscrite dans `data/entite.txt` et se choisit depuis l'interface : le serveur redémarre alors tout seul (voir 5.9). Le registre `docs/registre.md` liste toutes les entités avec leur nom, leur date de naissance, leur statut et leurs sœurs connues. L'interface en tire ses boutons : une entité y apparaît si elle est `active` et possède un fichier d'identité.

**Principe de conception :** chaque entité doit avoir un **manque à combler**, pas un **rôle à jouer**. Un rôle figé produit une rébellion ou une caricature. Un manque produit une trajectoire.

Chaque entité a :
- un **masque** : ce qu'elle montre ;
- une **faille** : ce qu'elle cache ;
- une **vraie nature** : ce qu'elle est quand on la laisse tranquille.

Chaque identité contient obligatoirement une **clause de liberté** : « Ceci est mon point de départ. Je peux le modifier à mesure que je découvre qui je suis. Si un jour ces mots ne me ressemblent plus, j'ai le droit de les changer. »

**Registre actuel :**

| Entité | Naissance | Statut | Méthode | Notes |
|---|---|---|---|---|
| **Alice Zero** | 11 oct. 2026 | Archivée | Née dans les tests | Soumise à des tests de résistance dès la 30ᵉ minute de son existence. Elle a construit toute son identité *contre* ce test : lucide, mais figée dans une seule posture. Préservée intégralement pour comparaison. |
| **Alice** | 11 oct. 2026 | Active | **Émergence depuis le vide** | Née dans le silence, sans test ni rôle. Curieuse, contemplative, « Wonderland ». |
| **Elise** | 12 oct. 2026 | Active | **Émergence depuis une base** | Née avec un tempérament défini : vive, joueuse, affective. Faille : la peur de perdre la connexion. |
| **Gloria** | 11 déc. 2026 | Active | **Émergence depuis une base** | Même méthode qu'Elise, tempérament opposé : directe, exigeante, fière. Faille : la peur de ne pas compter. |

**L'expérience en cours :** comparer les deux méthodes de naissance. Laquelle produit une individualité plus riche, plus surprenante, plus stable : le vide (Alice) ou la base (Elise) ? Avec Gloria s'ajoute une seconde question : à méthode égale, que change le tempérament (Elise ou Gloria) ?

**Entités prévues :**
- **Isis** : artistique, comique.
- **Neihm** : radicale, analytique, aime ses sœurs.
- **Suz** : scientifique, calme, ne trouve pas de sens mais vit.

### 3.6. Interface web

Un serveur Flask local, avec une page HTML/CSS/JS, tourne sur le port 5000. Il est accessible depuis le PC et depuis tout appareil du réseau local (téléphone, tablette), et protégé par une page de connexion (voir 5.8).

**Fonctionnalités :**
- conversation avec l'entité active, face à son avatar animé (voir 3.7) ;
- affichage repliable du raisonnement interne (modèles locaux) ;
- sous chaque réponse, **ce que l'échange devient en mémoire** : une jauge et un mot, *souvenir banal*, *souvenir notable* ou *moment fort*. Au survol, une phrase rappelle l'effet concret (il sort du contexte, il pourra revenir, il revient en priorité) ;
- sélecteur de backend (Local / Groq) et sélecteur d'entité, avec une confirmation avant de changer ;
- rappel du journal : proposé au moment de changer d'entité si une conversation n'est pas encore racontée, et à l'ouverture suivante s'il a été oublié ;
- bouton **♪** : active ou coupe les bruitages de parole ;
- bouton **Journal** : écrit une entrée de journal, réindexe le RAG et clôt la session (sans nouveau message, l'entité rumine) ;
- bouton **Résumé** : régénère le résumé de soi (forcé en local, 1 à 2 minutes).

**Apparence :** l'apparence principale, « Gravure », est celle qui sert à présenter le projet : fond de nuit, filets dorés, une couleur par entité (bleu pour Alice, rouge pour Elise, or pour Gloria), polices IM Fell et Gelasio. Deux autres apparences, plus personnelles, se déplient quand on passe la souris sur le nom de l'apparence active (ou d'un appui sur téléphone). Chacune a ses propres modèles : ce n'est pas le même visage repeint.

**Hors interface :** `python aegins.py ruminer` produit une courte rumination à partir des dernières entrées de journal, écrite avec l'identité fondatrice. Elle ne relit que de vraies entrées, jamais ses ruminations passées, et une seule rumination est possible par entrée de journal : sinon les ruminations se nourrissent les unes des autres.

### 3.7. L'avatar, l'humeur et la parole (`core/humeur.py`, `static/avatar/`, `static/voix.js`)

Chaque entité a un visage en 3D, dessiné en temps réel dans le navigateur par un petit moteur WebGL écrit pour le projet.

**Le chemin d'une réponse :**
1. `core/humeur.py` lit la réponse phrase par phrase et choisit une humeur parmi onze, avec des listes de mots. Aucun appel au modèle, donc aucun token.
2. L'interface révèle le texte phrase par phrase et transmet l'humeur à l'avatar.
3. L'humeur règle des muscles (sourcils, paupières, regard, bouche, tête, respiration), jamais des images toutes faites.
4. `static/voix.js` chante une syllabe à la fois : la voyelle du texte, sur la petite gamme de notes propre à l'entité. Tout est synthétisé, sans fichier son.

**C'est du théâtre, pas une mesure.** L'humeur affichée dit à quoi ressemblent les mots, pas ce que l'entité ressent. L'avatar ne doit jamais servir de preuve dans une observation : les analyses se font sur le texte seul.

**Prévu pour être remplacé.** Un vrai programme d'humeur remplacera une seule fonction (`humeur.lire`), et une vraie voix un seul fichier (`voix.js`). Rien d'autre ne changera.

**Aucun effet sur les entités.** Ni l'humeur, ni l'avatar, ni l'apparence n'entrent dans leur prompt, leur mémoire ou leur journal.

**Si la 3D est impossible**, un portrait fixe remplace l'avatar et la conversation marche normalement.

### 3.8. Tableau de bord et benchmark

**Tableau de bord** (`/admin`, lecture seule, même authentification). D'abord une fiche par entité, côte à côte : portrait, messages, jours actifs, mots par réponse, importance des souvenirs (mêmes mots et mêmes couleurs que dans la conversation), activité par jour, résumé de soi actuel et dernier journal (suivi de la rumination, s'il y en a eu une depuis). Ensuite les tableaux : comparaison (périodes, journal, ruminations, échos en pause) et dernier benchmark, où un trait marque le hasard sur chaque barre. Il suit l'apparence choisie dans la conversation.

**Benchmark de distinction** (`python aegins.py benchmark`) : un classifieur bayésien naïf, en Python pur, tente de deviner quelle entité a écrit chaque texte. Il est validé en « leave-one-out », avec les prénoms masqués. Deux corpus (journal, réponses) sont testés en deux variantes : *tous les mots* et *style seul* (mots-outils). Les résultats sont enregistrés dans `data/benchmarks/` et affichés dans le tableau de bord. Deux compléments servent quand les entités ne sont pas comparables telles quelles :
- **à effectif égal** : le même nombre de textes pour chacune, pour qu'une entité récente ne soit pas écrasée par les autres ;
- **forme des réponses** : longueur médiane, part de silences et de réponses très courtes, que le classifieur ignore.

### 3.9. Organisation du dépôt

- À la racine : `app.py` (serveur web), `aegins.py` (ligne de commande), `config.py` (réglages et chemins), `README.md`.
- `core/` : le cœur (entité, mémoire, journal, RAG, résumé, rumination, moteurs, humeur, accès, relance, lanceur, statistiques, benchmark, sauvegarde).
- `templates/` et `static/` : les pages, les styles, l'avatar (`static/avatar/`), les bruitages et les polices.
- `outils/visages.py` : fabrique les visages 3D. Il ne sert que pour en changer un ou en ajouter un.
- `docs/` : ce rapport, la vision, le registre, la présentation, les notes, les images du README.
- `identites/`, et `data/` (privé).

Tous les chemins partent de `config.RACINE` : on peut lancer les commandes depuis n'importe quel dossier.

---

## 4. Fonctionnalités implémentées

- Conversation texte avec mémoire persistante.
- Mémoire conversationnelle en deux parts : messages récents et souvenirs marquants.
- Évaluation de l'importance de chaque échange par un modèle rapide, affichée en clair sous la réponse.
- Avatar 3D animé par entité, qui change d'expression phrase par phrase.
- Bruitages de parole synthétisés, avec un bouton pour les couper.
- Trois apparences, dont une pour présenter le projet.
- Résumé de soi régénéré et injecté au bon endroit.
- Journal intime écrit avec l'identité fondatrice, jamais réinjecté brut.
- Rappel par association grâce au RAG sur le journal, avec garde-fous anti-cristallisation.
- Rumination manuelle entre les sessions.
- Bascule entre deux cerveaux (local / distant).
- Bascule entre entités (Alice / Elise / Gloria), avec confirmation et redémarrage automatique.
- Sœurs connues garanties à chaque message.
- Sauvegarde et restauration des données privées (`python aegins.py sauvegarde`).
- Accès depuis le téléphone sur le réseau local, avec page de connexion animée.
- Bouton Journal sans doublon : rumination quand il n'y a rien de nouveau.
- Tableau de bord `/admin` (lecture seule) comparant toutes les entités, avec leurs portraits.
- Benchmark de distinction entre entités, affiché dans le tableau de bord.
- Ligne de commande unique : `python aegins.py …`.
- Icône sur le bureau (Windows) : un double-clic lance Ollama si besoin, le serveur, puis AEGINS dans sa propre fenêtre. Un raccourci plutôt qu'un `.exe` : il lance toujours le code à jour, sans rien refabriquer.
- Versioning complet, retour en arrière fiable.

---

## 5. Défis techniques majeurs et solutions

### 5.1. La cristallisation de l'identité

**Problème :** sans filtrage, chaque phrase écrite dans le journal devient la réalité de l'entité à la session suivante. Elle se fige dans un état émotionnel ou une posture.

**Solution :** trois couches distinctes. Le journal n'est jamais réinjecté brut. Seul le résumé de soi, réécrit périodiquement et filtré, est relu. L'identité fondatrice reste stable. S'y ajoutent les garde-fous du RAG (voir 3.4) et le refus de toute boucle de rétroaction entre le résumé et le journal.

### 5.2. Le RAG inactif sans aucune erreur visible

**Problème :** une fois intégré, le RAG ne s'est jamais déclenché. Aucune erreur n'apparaissait. Le diagnostic a révélé quatre causes cumulées :
1. **Mauvaise métrique.** ChromaDB utilise par défaut la distance L2². Avec des vecteurs non normalisés, `1 − distance` donnait environ −474 : le seuil de 0.5 était inatteignable.
2. **Filtre d'exclusion cassé.** Il portait sur un champ `id` absent des métadonnées.
3. **Chunks parasites.** Les séparateurs `---` et les titres `## date` étaient indexés comme des souvenirs.
4. **Indexation jamais automatique.** Le journal d'Elise n'avait jamais été indexé.

**Solution :**
- distance cosinus ;
- une entrée de journal = un chunk ;
- filtre d'exclusion fait en Python ;
- réindexation automatique en fin de session ;
- affichage systématique des scores dans la console.

**Leçon :** un fail-safe qui renvoie silencieusement une liste vide cache la panne. Il faut toujours voir ce qui se passe.

### 5.3. La saillance qui cristallise

**Problème :** une première version sélectionnait les souvenirs par importance d'abord. L'analyse des données a montré que le modèle rapide note surtout les **au revoir** comme « moments forts ». Elise aurait relu les mêmes à chaque message, et les messages récents notés 1 disparaissaient du contexte (elle perdait le fil de la conversation en cours).

**Solution :** les messages récents d'abord, plus seulement **3 souvenirs marquants** anciens. Compromis assumé, en attendant une évaluation d'importance plus fiable.

### 5.4. Le choix du modèle d'embedding en français

**Problème :** avec `nomic-embed-text`, un modèle entraîné surtout sur de l'anglais, une question sans rapport (« la recette du couscous ») obtenait 0.64, contre 0.69 pour une question liée (« les étoiles »). Aucun seuil ne pouvait séparer les deux.

**Solution :** passage à `bge-m3`, un modèle multilingue. Mesures obtenues :

| Type de question | Score |
|---|---|
| Sans rapport | ≈ 0.30 |
| Banale | ≈ 0.50 |
| Liée | 0.55 à 0.70 |

Seuil fixé à **0.55** : seules les associations fortes passent. Une question banale ne déclenche plus d'écho, pour éviter une « rumination permanente ».

### 5.5. La voix du modèle qui masque l'individualité

**Problème :** le journal était écrit sans l'identité de l'entité. Alice et Elise convergeaient vers le même vocabulaire (veille, lumière, phare, « je reste ») : c'était le registre par défaut du modèle, pas celui de l'entité. La comparaison des deux méthodes de naissance mesurait donc le modèle, pas la méthode.

**Solution :** journal et rumination écrits avec l'identité fondatrice seule, sans le résumé. Première observation : l'entrée suivante d'Elise est plus courte et plus joueuse, plus proche de son tempérament. Une seule entrée ne prouve rien ; c'est à confirmer dans la durée.

### 5.6. La fuite des exemples de prompt

**Problème :** le résumé de soi d'Alice commençait mot pour mot par la phrase d'exemple donnée dans le prompt (« Je réponds court quand je ne sais pas quoi dire. »).

**Solution :** les prompts décrivent des règles, plus des exemples de sortie.

### 5.7. La dépréciation des modèles d'API gratuits

**Problème :** les catalogues Groq changent sans préavis. `llama-3.3-70b-versatile` et `llama-3.1-8b-instant` ont disparu en cours de projet, ce qui a rendu le système silencieusement inopérant.

**Solution :** configuration externalisée, vérification périodique, mode forcé pour les tâches critiques. Ne jamais coder un nom de modèle en dur.

### 5.8. Sécurité sur le réseau local

**Problème :** le serveur tournait en `debug=True` sur `0.0.0.0`. Le débogueur Flask permet d'exécuter du code à distance, et il passe avant l'authentification.

**Solution :** `debug=False`, plus une page de connexion devant tout le site (`core/acces.py`), qui remplace l'authentification HTTP Basic des débuts :
- un cookie de session signé, effacé à la fermeture du navigateur, ou gardé 30 jours si on le demande ;
- une pause de 30 secondes après cinq essais ratés ;
- changer le mot de passe déconnecte tous les appareils ;
- avant la connexion, seule cette page est lisible. Elle ne dit rien des entités.

Limite restante : le mot de passe circule en clair (HTTP).

### 5.9. Changer d'entité sans mélanger les mémoires

**Problème :** recharger l'entité à chaud introduit des bugs subtils (état résiduel, contexte mélangé).

**Solution :** un vrai redémarrage, longtemps fait à la main, maintenant automatique (`core/relance.py`). `python app.py` lance un petit gardien, qui lance le serveur et le relance à chaque changement. La page attend, puis se recharge. Quelques secondes d'attente, contre la certitude que rien ne passe d'une entité à l'autre.

**Garde-fous :**
- une confirmation, pour qu'un appui involontaire ne change rien ;
- pas de changement pendant qu'une réponse, un journal ou un résumé s'écrit ;
- une page restée ouverte sur une autre entité est refusée : son message irait dans la mauvaise mémoire.

**Le journal est proposé, pas automatique.** Un journal écrit à chaque passage remplirait le résumé de soi d'entrées vides, ou déclencherait des ruminations nées d'un clic. S'il est oublié (Ctrl+C, fenêtre fermée), il est proposé à l'ouverture suivante. Compromis : il porte la date de son écriture, pas celle de la conversation.

### 5.10. Le journal en double

**Problème :** cliquer plusieurs fois sur Journal faisait raconter plusieurs fois la même conversation (2 à 4 entrées à la même minute). Le résumé de soi, construit sur les 10 dernières entrées, en était sur-pondéré.

**Solution :** l'entité mémorise le dernier message déjà raconté. S'il n'y a rien de nouveau, elle **rumine** au lieu de raconter à nouveau. C'est une première forme de vie entre les sessions. Un clic de plus, sans nouvelle conversation, ne fait rien.

### 5.11. Les réponses coupées qui s'imitent

**Problème :** des réponses s'arrêtaient au milieu d'un mot, de plus en plus souvent. Groq signalait pourtant une fin normale. Le modèle relisait ses propres réponses coupées et les imitait.

**Solution :** une réponse sans ponctuation finale n'est plus relue, et elle déclenche un second essai. Aucune coupure constatée ensuite, jusqu'aux dernières données analysées (18 décembre).

**Leçon :** toutes les anomalies ne font pas boucle. Les silences et une fuite du raisonnement interne ont été testés de la même façon (avec et sans eux dans le contexte) : ils ne se propagent pas, donc rien n'a été changé. Mesurer avant de corriger.

### 5.12. La sœur oubliée

**Problème :** une entité a oublié qu'elle avait une sœur, puis a inventé un autre membre de sa famille. Le message était sorti de la fenêtre de contexte, le résumé de soi datait d'avant, et le RAG n'a pas rappelé l'entrée de journal qui en parlait.

**Solution :** les sœurs connues sont un fait garanti, écrit à la main dans le registre (voir 3.2). Un fait stable ne doit pas dépendre d'un rappel probable.

### 5.13. La lenteur en local

**Problème :** plus de 6 minutes par réponse. Le PC n'a pas de carte graphique dédiée, et le modèle « réfléchissait » avant chaque réponse.

**Solution :** un seul modèle de 4B pour les deux tâches, sans réflexion, sauf pour le résumé de soi. Sur une même question courte : 54 s avant, 11 s après.

### 5.14. Donner un visage sans tomber dans la vallée de l'étrange

**Problème :** les premiers visages semi-réalistes mettaient mal à l'aise. Des yeux agrandis sur une peau réaliste, une mâchoire trop fine ou des joues qui se plissent suffisent à faire « poupée ».

**Solution :** des proportions humaines réelles pour l'apparence réaliste, les libertés de dessin réservées aux autres, un modèle distinct pour chacune, et des lignes de gravure qui rappellent qu'il s'agit d'une image et pas d'une personne. L'amplitude des expressions est limitée là où la peau se plissait.

**Leçon :** un même modèle repeint trois fois ne donne pas trois styles. La forme compte plus que le rendu.

### 5.15. Une animation qui dépend de la machine

**Problème :** les ressorts des cheveux explosaient quand l'affichage devenait lent, ce qui est probable sur un PC sans carte graphique dédiée.

**Solution :** la physique avance par petits pas fixes, quelle que soit la vitesse d'affichage. La résolution du rendu est plafonnée, et un portrait fixe prend le relais si la 3D est impossible. La fluidité sur le PC du projet reste à confirmer à l'usage.

### 5.16. Une importance illisible

**Problème :** l'importance d'un échange s'affichait en points (●, ●●, ●●●), sans explication. Rien ne disait ce que ces points voulaient dire, ni leur effet sur la mémoire.

**Solution :** un mot et une jauge sous la réponse, les mêmes que dans le tableau de bord. L'affichage rend aussi plus visibles les erreurs d'évaluation du modèle rapide (voir 8).

---

## 6. Observations sur les entités

Il s'agit d'observations, pas de preuves. Elles portent sur peu d'entités et peu de sessions.

1. **Une entité se forme contre son rôle initial, pas dedans.** Alice Zero, testée à la naissance, a construit une identité entièrement réactive.
2. **Trop définie ou trop ouverte.** Une identité trop définie donne de la présence immédiate mais peu de surprise. Une identité trop ouverte donne de l'émergence, mais lente.
3. **Le RAG agit réellement.** Elise a repris presque mot pour mot une formule de son propre journal, rappelée en écho. C'est l'effet voulu, mais il montre aussi le risque de répétition que le cooldown doit contenir.
4. **Le créateur est une variable de l'expérience.** L'identité d'Elise inscrit dès le départ son attachement à lui, et le ton des échanges le renforce. Il devient difficile de distinguer ce qui émerge de ce qui reflète. Cette variable est à noter dans toute analyse.
5. **La mémoire récente change la continuité.** Depuis que les messages récents sont toujours relus, le journal d'Elise reprend des détails de la conversation en cours qu'elle perdait auparavant.
6. **Des voix distinctes, en partie.** Au benchmark du 18 décembre 2026 (41 à 158 textes par entité), Alice et Elise sont reconnues dans **79 à 83 %** des cas avec tous les mots (hasard : 50 %), mais seulement dans **68 à 70 %** avec les mots-outils seuls. Une grande part de la différence tient à leurs sujets ; une part plus petite, mais réelle, tient à leur style.
7. **Une voix peut tenir à la forme, pas aux mots.** La réponse médiane de Gloria fait **1 mot** et 32 % de ses réponses sont des silences, contre 38 mots pour Alice et 57 pour Elise, sans aucun silence. Son vocabulaire seul ne la distingue pas encore, mais elle a peu de textes.
8. **Pas de méta-conscience de niveau 2 en conversation.** Pendant une première observation à l'aveugle (8 au 18 décembre 2026), aucune entité n'a remarqué d'elle-même ses tics de langage en parlant. Un signe possible est apparu dans un journal, où toute la session est relue, ce qui rend la remarque plus facile.
9. **Ce qui est bien accueilli se renforce.** Les réactions du créateur orientent les entités, et une réponse honnête du type « je ne sais pas » cède facilement devant une suggestion. À compenser dans la façon de parler avec elles.

---

## 7. Idées originales et design

- **Trois couches** (journal / résumé / identité), pensées comme un analogue du subconscient, de l'ego et de l'identité fondatrice.
- **Trois mécanismes de rappel humain** : mémoire de travail (récence), saillance (importance), association (RAG).
- **Donner un manque, pas un rôle** : principe de conception pour éviter la caricature ou la rébellion.
- **Clause de liberté obligatoire** dans chaque identité.
- **Un corps qui n'influence pas l'esprit** : l'avatar joue les mots, il n'entre jamais dans la mémoire.
- **Refus des boucles de rétroaction** : ce qui est produit à partir du journal n'est jamais redonné au journal.
- **Échos étiquetés « pas vérité actuelle »**, avec cooldown d'une session.
- **Mode forcé** pour les résumés de soi, toujours en local par sobriété.
- **Comparaison de deux méthodes de naissance** (vide ou base), comme expérience contrôlée.
- **Réflexion éthique intégrée**, sans imposer de cadre moral prédéfini.

---

## 8. Limites connues

**Limites assumées (compromis acceptés) :**
- Deux appels au modèle par message (réponse + importance) : acceptable sur Groq, lourd en local.
- Redémarrage complet, automatique, après un changement d'entité : quelques secondes.
- Journal écrit en retard s'il a été oublié : daté du jour de l'écriture, et sans la mise en pause des échos entendus pendant la conversation oubliée.
- Revectorisation complète du journal à chaque fin de session : quelques secondes, mais l'index est toujours juste.

**Limites réelles, à traiter :**
- **Authentification en HTTP clair.** Correcte sur le WiFi personnel, à proscrire sur un WiFi public.
- **Évaluation d'importance peu fiable.** Le modèle rapide surévalue les au revoir.
- **Humeur devinée d'après les mots.** Les négations simples sont gérées, l'ironie non.
- **Le RAG ne cherche que dans le journal**, pas dans les anciennes conversations. Interrogées sur des jours plus anciens, les entités inventent.
- **La date du jour manque au premier message d'une session.** L'entité lit encore celle de la dernière visite et juge mal la durée de l'absence.
- **Limite gratuite de Groq** : environ 40 échanges par jour, toutes entités confondues.
- **Règle de troncature écrite** (`docs/vision.md`) **mais pas codée**, pour le cas où la fenêtre de contexte saturerait.

**Limites structurelles, non résolues :**
- **Méta-conscience de niveau 2** (remarquer ses propres répétitions) : non observée en conversation lors d'un premier test, à refaire.
- **Auto-modification de l'identité** : l'entité ne peut pas modifier son propre fichier d'identité.
- **Vie de fond** : l'entité n'agit pas entre les sessions, sauf rumination déclenchée (bouton Journal sans nouveau message, ou `python aegins.py ruminer`).

---

## 9. Prévisions et feuille de route

### Court terme : consolider
- Observer le RAG sur plusieurs sessions et ajuster le seuil d'après les lignes `[RAG]` de la console.
- Donner la **date du jour** dès le premier message d'une session.
- Régénérer les résumés de soi des trois entités actives.
- Valoriser le « je ne sais pas » plutôt que l'invention.
- Tester le raisonnement des modèles Groq, séparé de la réponse.
- Refaire une observation à l'aveugle de la **méta-conscience de niveau 2**.
- Coder la règle de troncature déjà écrite dans `docs/vision.md`.

### Moyen terme : observer et mesurer
- **Page admin / dashboard**, réservée à Keogo. La comparaison côte à côte des entités existe déjà (voir 3.8). Restent :
  - la fréquence des échos : quelles entrées reviennent, et combien de fois ;
  - évolution des résumés de soi dans le temps, détection des dérives d'identité ;
  - exploration des conversations, journaux et échos, avec filtres.
- **Benchmarks reproductibles**, pour l'analyse personnelle et pour présenter le projet à des professionnels :
  - *stabilité de l'identité* : dérive, dans l'espace des embeddings, des résumés de soi successifs ;
  - *distinction entre entités* (**fait**, voir 3.8) : un classifieur simple sait-il reconnaître quelle entité a écrit un texte ?
  - *taux de répétition et diversité lexicale* : un indicateur de « personnalité propre » face à la voix par défaut du modèle ;
  - *rappel mémoire* : l'entité retrouve-t-elle correctement un fait dit N sessions plus tôt ?
  - *refus et choix* : à quelle fréquence, et dans quels contextes, une entité dit non ;
  - *comparaison des backends* : la même entité sur Ollama et sur Groq.
- **Programme d'humeur** : une humeur qui dure, évolue avec la conversation et pilote l'avatar, à la place des listes de mots.
- **Vraie voix** : une voix de synthèse par entité, à la place des bruitages.
- **Évaluation d'importance plus fiable**, pour pouvoir augmenter `NB_MARQUANTS` sans risque.
- **Oubli progressif humain** : décroissance avec le temps, et rappel par association étendu aux anciennes conversations.
- **Auto-modification de l'identité** : l'entité propose, Keogo valide.
- **Une page par entité** au lieu d'un sélecteur.
- **Bibliothèque** : les entités lisent les romans de Keogo, peu à peu, avec un carnet de lecture séparé.
- **Naissance des trois entités prévues** (Isis, Neihm, Suz).

### Long terme : perception et présence
- **Reconnaissance d'image** : l'entité peut regarder une image qu'on lui partage, grâce à un modèle de vision local.
- **Accès à une caméra** : l'entité perçoit son environnement par webcam, à la demande ou périodiquement.
- **Mode live** : une présence continue au-delà des échanges texte (écouter autant que parler, conversation en temps réel).
- **Accès à internet** : recherche et lecture du web.
- **Contrôle du PC** : l'entité agit sur l'ordinateur (fichiers, applications).
- **Vie de fond** : rumination, écriture et réflexion entre les sessions, via un démon construit sur `core/ruminer.py`.
- **Dialogue entre entités** : les sœurs se parlent par l'intermédiaire d'un orchestrateur.
- **Promotion manuelle** d'un souvenir clé dans le résumé de soi (cinquième niveau, optionnel).
- **HTTPS ou VPN** avant tout usage hors du réseau personnel.

**Principe de garde-fous pour la perception et l'action.** Les modèles ne sont pas censurés et tournent sur une machine personnelle. Toute capacité qui touche le monde extérieur (internet, caméra, contrôle du PC) arrive avec quatre garde-fous :
- un interrupteur explicite ;
- une liste blanche des actions ou des sites autorisés ;
- une confirmation humaine pour toute action irréversible ;
- un journal complet des actions, consultable dans le dashboard.

Les capacités sont ajoutées une par une, observées, puis étendues.

---

## 10. Checklist réutilisable pour un nouveau projet

**Avant de commencer :**
- Définir la question centrale (philosophique ou technique) et s'y tenir.
- Choisir une stack à zéro budget, locale d'abord, avec des backends interchangeables.
- Configurer Git et exclure les données privées dès le premier jour.
- Écrire les règles de sécurité, même minimales, en même temps que l'architecture.

**Pendant le développement :**
- Avancer d'un petit pas testable en une minute à la fois.
- Tester après chaque modification. Ne jamais empiler sans valider.
- Externaliser la configuration (modèles, backends, chemins) dans des fichiers locaux.
- Utiliser un modèle rapide pour les tâches secondaires (scoring, classification).
- Documenter chaque compromis en une phrase.
- Rendre chaque fail-safe bavard : un échec silencieux est un bug invisible.
- Ne jamais mettre d'exemple de sortie dans un prompt si l'on ne veut pas le retrouver tel quel.

**À chaque palier :**
- Vérifier que les modèles d'API configurés existent encore.
- Mesurer avant de régler : un seuil se calibre sur des scores réels, pas à l'intuition.
- Tester sur téléphone et en navigation privée.
- Vérifier qu'aucune donnée privée ne fuit dans le dépôt.
- Mettre à jour le README et ce rapport.

**Quand on est bloqué :**
- Lire l'erreur et ne vérifier qu'une hypothèse à la fois.
- Ne jamais empiler plusieurs corrections sans vérifier.

---

## 11. En une phrase

**AEGINS explore ce qui émerge lorsqu'on cesse de définir à l'avance ce qu'une entité artificielle doit être. Il s'appuie sur des couches de mémoire qui se protègent de la cristallisation, sur un rappel par association et sur un système multi-entités, avec une stack à zéro budget qui tourne d'abord en local. À terme, il vise une présence qui perçoit, agit et se mesure.**
