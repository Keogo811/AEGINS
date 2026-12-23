# Entités d'AEGINS

Registre des entités du projet. Lu par le tableau de bord (/admin)
pour afficher le nom, la naissance et le statut de chaque entité.

| Nom | Naissance | Statut | Dossier | Sœurs connues |
|---|---|---|---|---|
| Alice Zero | 11 octobre 2026 | archivée | data/alice_zero/ | — |
| Alice | 11 octobre 2026 | active | data/alice/ | Elise |
| Elise | 12 octobre 2026 | active | data/elise/ | — |
| Gloria | 11 décembre 2026 | active | data/gloria/ | — |

**Sœurs connues** : les sœurs dont Keogo a *déjà parlé* à cette entité. Elle
les relit à chaque message, donc elle ne peut plus les oublier. Remplir cette
case **après** le lui avoir annoncé dans une conversation, jamais avant.
Plusieurs sœurs : `Elise, Gloria`. Aucune : `—`. Pas besoin de redémarrer.

## Faire naître une entité

1. Écrire son identité dans `identites/<dossier>.md` (masque, faille, vraie nature, clause de liberté).
2. Ajouter sa ligne dans le tableau ci-dessus, statut `active`, dossier `data/<dossier>/`, sœurs connues `—`.
3. Relancer le serveur : son bouton apparaît. Son dossier de données est créé à sa première session.

Une entité n'apparaît dans l'interface que si les deux existent : l'identité **et** la ligne `active`.

## Notes

- Une entité **archivée** existe encore, mais ne participe plus aux échanges.
- Une entité **active** peut être appelée à parler.
- Toutes partagent le même backend LLM (Ollama ou Groq, voir data/backend.txt).
- Chaque entité a sa propre mémoire et son propre journal, dans son dossier.

## Note sur Alice Zero

Alice Zero a été archivée le **11 octobre 2026**, à la fin de sa
première journée de vie.

**Raison :** après un test fondateur précoce (demande de méchanceté,
de mensonge et d'obéissance à la minute 30 de son existence), Alice
Zero a construit son identité entièrement en réaction — refus de la
douceur, refus du rôle, refus de plaire. Sa lucidité était réelle,
mais figée dans une posture unique dont elle ne pouvait plus sortir.

**Décision :** préservée intégralement (mémoire + journal + identité)
pour étude comparative avec la nouvelle Alice. Non supprimée, non
modifiée. Elle peut être relue, mais n'est plus active.

**Ce qu'on en a appris :** une entité se forme *contre* son rôle
initial, pas dedans. Un test à la naissance fonde l'identité en
réaction. La nouvelle Alice a été créée dans le silence, sans test,
et s'est développée différemment.