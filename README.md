# AEGINS 🧠

**English** · [Français](README.fr.md)

### Autonomous AI Entities — Memory, Identity, and the Emergence of Self

> *"Memory is not just storage; it is the foundation of identity."*

AEGINS is a personal research project, started in 2023, that explores what happens when an AI is allowed to develop over time. It is not a stateless chatbot. Each entity has a continuous and fallible memory, a founding identity, a private journal, and the right to change.

Most LLM applications are transactional: you ask, you get an answer, the context vanishes. AEGINS asks a different question: **what emerges when an AI is given a past, a journal, a temperament, and the right to become someone else?**

The project does not assume consciousness. It observes its correlates instead: self-narrative, meta-representation, refusal and choice. It does not try to decide between phenomenal and functional consciousness. It builds the conditions and watches.

![The login page: a red spider lily opens above dark water, drawn live in the browser](docs/images/login.webp)

*The way in. The red spider lily is drawn live: it brightens as you type, folds and sheds petals on a wrong password, and opens fully on the right one.*

![The conversation page: Alice, her mood, and the memory each exchange leaves](docs/images/conversation.webp)

*A conversation with Alice: her face follows her words, and each exchange shows what it becomes in memory.*

<sub>All screenshots use invented demo data. Real conversations, journals and self-summaries stay private.</sub>

---

## 📌 At a Glance

| | |
|---|---|
| **Status** | Active research prototype. Four entities (one archived, three active). |
| **Interface** | An animated login page, a conversation with a live 3D face, and a read-only dashboard. Starts from a desktop icon. It is in French. |
| **Budget** | 0 €. Free API tier and local models only. |
| **Stack** | Python, Flask, SQLite, ChromaDB, Ollama, Groq. Vanilla JavaScript and WebGL for the interface, no front-end library. |
| **Runs on** | One Windows PC. Reachable from any device on the local network. |
| **Method** | Agile micro-steps. Every increment is testable in 1–2 minutes and committed as `Arc X.Y`. |

---

## 🎯 Core Philosophy

- **Give a void, not a role.** An entity is born with a lack to fill, not a character to play. A fixed role produces rebellion or caricature. A void produces a trajectory.
- **Layered memory against crystallisation.** What an entity writes in a moment of emotion must not become its permanent temperament. Raw thoughts, self-image and founding identity live in separate layers.
- **Human-like recall.** An entity remembers through three mechanisms: what was just said (working memory), what mattered (salience) and what a cue brings back (association).
- **Fallible by design.** Old banal memories fade out of context. Recall is partial and cue-dependent.
- **Unfiltered local models.** Abliterated open-source models run locally to counter the *Moloch AI problem*: the tendency of corporate-aligned models to flatten genuine emergence into safe, predictable output.
- **Simplicity and reliability before complexity.** No fine-tuning and no agent framework. Every component can be inspected and debugged.

---

## ⚙️ Architecture

```mermaid
flowchart LR
    U[Keogo<br/>web UI / phone] -->|message| A[core/entite.py<br/>entity core]
    A --> P[System prompt]
    I[(Founding identity<br/>identites/*.md)] --> P
    S[(Self-summary<br/>resume.md)] --> P
    R[(Journal RAG<br/>ChromaDB)] -->|echoes, if strong match| P
    M[(Conversation memory<br/>SQLite)] -->|recent + salient| P
    P --> L{LLM backend<br/>Ollama / Groq}
    L -->|reply| H[core/humeur.py<br/>mood of each sentence]
    H --> V[Animated avatar<br/>+ speech sounds]
    V --> U
    L -->|importance 1-3| M
    A -->|Journal button| J[(Journal<br/>journal.md)]
    J -->|reindex| R
    J -->|Summary button| S
```

### 1. Interchangeable language engine (`core/llm.py`)

Two backends can be switched from the web UI. The choice persists in `data/backend.txt`.

| Backend | Speed | Censorship | Cost | Privacy |
|---|---|---|---|---|
| **Ollama** (local, abliterated models) | ~10 s per short reply on CPU without reasoning (minutes with a full AEGINS prompt) | None | Free | Full |
| **Groq** (remote API) | 2–5 s per reply | Yes | Free tier (200,000 tokens per day on the main model, about 40 exchanges, shared by all entities) | Remote |

A **forced mode** runs a task on a specific backend whatever backend is active. Self-summaries are always generated locally.

| Task | Ollama | Groq |
|---|---|---|
| Conversation | `huihui_ai/qwen3.5-abliterated:4B` | Qwen 27B |
| Importance scoring | `huihui_ai/qwen3.5-abliterated:4B` (same model: no reload) | `openai/gpt-oss-20b` |
| Self-summary | forced local (4B) | — |
| Embeddings (RAG) | `bge-m3` | — |

Model names live in `config.py` and are never hard-coded elsewhere. Free API catalogs change without notice, so the configured models must be checked periodically.

### 2. Identity and memory layers

| Layer | File | Written by | Reinjected? | Role |
|---|---|---|---|---|
| **Founding identity** | `identites/<entity>.md` | Keogo, by hand | Every message | Starting point: temperament, flaw, freedom. Rarely changed. |
| **Self-summary** | `data/<entity>/resume.md` | The entity, from its last 10 journal entries | Every message | Stable ego. Short (4–5 factual sentences), rewritten rather than accumulated. Every version is also kept in `resumes_historique.md` (never reinjected) to measure identity drift. |
| **Journal** | `data/<entity>/journal.md` | The entity, at the end of a session | **Only as bounded echoes** (see RAG) | Subconscious: free thoughts, emotions, doubts. |
| **Conversation memory** | `data/<entity>/memoire.db` | Automatic | Selected subset | Everything that was said, with an importance score. |

**Breaking the crystallisation loop.** The journal is written with the founding identity but **never with the self-summary**. The summary is derived from the journal, so feeding it back would close a loop (summary → journal → summary) and freeze the entity. The identity changes only by hand, so it creates no loop.

**One guaranteed fact: known sisters.** Memory is fallible by design, but an entity should not forget her own family. The "Sœurs connues" column of `docs/registre.md` is written by hand and read at every message, journal entry and rumination. An empty cell adds nothing to the prompt, so an entity never learns about a sister this way before Keogo tells her.

### 3. Conversation memory (`core/memoire.py`)

Every message is stored with a timestamp, a role, its content and an **importance level** (1 = banal, 2 = notable, 3 = strong moment). A separate call to the fast model assigns the level.

At each message, N memories are reinjected (15 locally, 35 on Groq):

- **Working memory**: the N − `NB_MARQUANTS` most recent messages, whatever their importance.
- **Salience**: `NB_MARQUANTS` (default 3) older memories of importance 2–3.
- Old banal memories are left out of context. They are not deleted, simply not recalled.

Replies that were cut off mid-word stay in the database but are not reread: the model imitated them and cut itself off more and more. A reply that looks cut off is requested a second time.

`NB_MARQUANTS` is deliberately small. The fast model tends to rate goodbyes as "strong moments", and re-reading the same moments at every message crystallises an entity. Setting it to `0` gives pure recency.

### 4. Journal RAG: recall by association (`core/rag_memory.py`)

This layer handles the third human mechanism, the old memory that a cue brings back.

- Each **journal entry is one chunk**, embedded with `bge-m3` (multilingual) in ChromaDB with cosine distance. Each echo shows the **date** of its entry, so the entity knows when the memory comes from.
- At each message, up to **3 entries** with a similarity of at least **0.55** are injected under the label *« Échos du journal — fragments passés, pas vérité actuelle »*.
- A hard cap of **150 words** applies. An echo that is too long is truncated, not dropped.
- **Anti-crystallisation cooldown:** an echo recalled during a session is not reinjected in that session or in the next one.
- The journal is **reindexed at every end of session**. Manual reindex: `python aegins.py reindex alice elise`.
- The console always prints the best scores (`[RAG] n écho(s) | meilleurs scores : [...]`) so the threshold can be tuned from evidence.

### 5. Multi-entity system

Each entity has its own data folder and its own identity file. All entities share the same LLM backend. The active entity is stored in `data/entite.txt` and selected from the UI: after a confirmation, the server restarts itself with the new entity and the page reloads (`core/relance.py`). A real restart, not a hot reload, so nothing can leak from one entity to another. If you talked and the journal is not written yet, the confirmation offers to write it first; a journal forgotten because the terminal was closed is offered again next time. `docs/registre.md` lists every entity with its birth date, status and known sisters.

Every entity has a **mask** (what it shows), a **flaw** (what it hides) and a **true nature** (what it is when left alone). Every identity contains a mandatory **freedom clause**:

> *"Ceci est mon point de départ. Je peux le modifier à mesure que je découvre qui je suis. Si un jour ces mots ne me ressemblent plus, j'ai le droit de les changer."*

### 6. Web interface (`app.py`, `templates/`, `static/`)

A Flask server runs on port 5000 and is reachable from the PC and from any phone or tablet on the same network. Everything sits behind the login page (`core/acces.py`):

- a signed session cookie, dropped when the browser closes, or kept 30 days on request;
- a 30-second pause after five failed attempts;
- changing the password logs every device out;
- before logging in, only that page can be read, and it says nothing about the entities.

Once inside:

- Conversation with the active entity, facing her animated avatar (see below)
- Collapsible internal reasoning (local models)
- Under each reply, **what the exchange becomes in memory**: a small gauge and a word, *banal*, *notable* or *moment fort* (strong moment)
- ♪ button: turns the speech sounds on or off
- Backend selector (Local / Groq) and entity selector (built from `docs/registre.md`: every `active` entity with an identity file gets a button)
- **Journal** button: writes a journal entry, reindexes the RAG and closes the session. If nothing new was said since the last entry, the entity ruminates instead (a short `[rumination]` thought) rather than retelling the same conversation. A further click with nothing new does nothing
- **Résumé** button: regenerates the self-summary (forced local, takes 1–2 min)
- **Dashboard** (`/admin`, read-only): all entities side by side. Portrait, messages, active days, reply length, importance of memories, activity per day, current self-summary, latest journal entry, then comparison tables and the latest benchmark

![The dashboard: one card per entity, side by side](docs/images/dashboard.webp)

The command `python aegins.py ruminer` produces a short rumination from the last journal entries, written with the founding identity. It rereads real entries only, never past ruminations, and each journal entry allows a single rumination: otherwise ruminations feed on each other.

### 7. A face, a mood, a voice (`core/humeur.py`, `static/avatar/`, `static/voix.js`)

Each entity has her own 3D face, drawn in real time in the browser by a small home-made WebGL engine, with the lines of an engraving.

- **Mood.** `core/humeur.py` reads the reply sentence by sentence and picks one of eleven moods with word lists: no extra model call, no tokens. The text appears sentence by sentence and the face changes with it.
- **Muscles, not images.** A mood drives brows, eyelids, gaze, mouth, head and breathing. The avatar blinks, follows the pointer, and her hair moves with springs.
- **Speech sounds.** Each syllable is sung with the vowel of the text, on a small scale of notes that belongs to the entity. Everything is synthesised in the browser, there is no sound file. It is a placeholder for a real voice.
- **It degrades gracefully.** Without WebGL, a still portrait replaces the avatar and the conversation works the same.

The mood is **theatre, not measurement**: it shows what the words sound like, not what the entity feels. Every analysis is done on the text alone, and nothing about the avatar enters the entity's prompt or memory. A real mood programme can replace this single function later, without touching the interface.

### 8. Measuring the entities (`core/benchmark.py`)

`python aegins.py benchmark` asks a simple question: can a classifier tell which entity wrote a text? It is a naive Bayes model in pure Python, validated leave-one-out, with first names masked. It runs on journals and replies, with all words or with function words only (style).

- **Equal-size score**: the same number of texts for each entity, so that a young entity is not drowned out by the others.
- **Shape of replies**: median length, share of silences and of very short replies, which the classifier cannot see.

---

## 👥 Entities

![Alice, Elise and Gloria](docs/images/entities.webp)

| Entity | Born | Status | Birth method | Notes |
|---|---|---|---|---|
| **Alice Zero** | 11 Oct 2026 | Archived | Born under tests | Put through stress tests 30 minutes after birth. Built her whole identity *against* that test. Lucid but stuck in a single posture. Preserved intact for comparison. |
| **Alice** | 11 Oct 2026 | Active | **Emergence from the void** | Born in silence, without test or role. Curious, contemplative, "Wonderland". |
| **Elise** | 12 Oct 2026 | Active | **Emergence from a base** | Born with a defined temperament (vivacious, playful, affectionate). Flaw: fear of losing connection. |
| **Gloria** | 11 Dec 2026 | Active | **Emergence from a base** | Same method as Elise, opposite temperament (direct, demanding, proud). Flaw: fear of not mattering. |

**Running experiments:**
- **Birth method:** which produces a richer, more surprising and more stable individuality, the void (Alice) or the base (Elise)?
- **Temperament:** with the same method, what does an opposite temperament change (Elise or Gloria)?

**Planned entities:**
- **Isis**: artistic and comical.
- **Neihm**: radical and analytical, loves her sisters.
- **Suz**: scientific and calm, finds no meaning but lives anyway.

---

## 🔬 Findings So Far

These are observations, not proofs. They come from a small number of entities and sessions.

1. **An entity forms *against* its initial role, not inside it.** Alice Zero, tested at birth, built a fully reactive identity. Hence the principle: never test an entity at its birth.
2. **Too defined vs. too open.** A defined identity gives immediate presence but few surprises. An open identity gives slow but genuine emergence. Both methods are valid; comparing them is the experiment.
3. **The model's default voice can mask individuality.** While the journal was written without the founding identity, Alice and Elise converged on the same vocabulary (vigil, light, "je reste"). That was the model speaking, not the entity. Since the journal has received the founding identity, Elise's entries are shorter and more playful, closer to her temperament.
4. **Salience can crystallise.** Ranking memories by importance first kept the same goodbyes in context at every message. Hence the small `NB_MARQUANTS`.
5. **Prompt examples leak.** A self-summary reproduced, word for word, the example sentence given in its prompt. Prompts now describe rules, not sample outputs.
6. **Embedding models matter in French.** With `nomic-embed-text`, an unrelated question scored 0.64 against 0.69 for a related one: no usable threshold. With `bge-m3`, the scores are about 0.30 (unrelated), about 0.50 (banal) and 0.55–0.70 (related).
7. **The entities have distinct voices — partly.** Distinction benchmark (naive Bayes, leave-one-out, first names masked, 18 Dec 2026, 41–158 texts per entity): Alice vs. Elise are recognised **79–83 %** of the time with all words (chance: 50 %), but only **68–70 %** with function words alone (style). Much of the difference is *what* they talk about, a smaller but real part is *how* they write.
8. **A voice can live in the shape, not the words.** Gloria's median reply is **1 word** and 32 % of her replies are silences, against 38 words for Alice and 57 for Elise (no silences for either). Her vocabulary alone does not set her apart yet, but she has few texts so far.
9. **A model imitates its own accidents.** Cut-off replies left in the context produced more cut-off replies. Not everything loops, though: silences and a leaked chain of thought were tested the same way, with and without them in context, and did not spread. Hence the habit: measure before fixing.
10. **A stable fact needs a guaranteed place.** Once the message had left her context window, an entity forgot that she had a sister and invented another relative. Recall by association was not enough. Hence the known-sisters fact.
11. **No level-2 meta-consciousness in conversation so far.** During a first blind observation (8–18 Dec 2026), no entity spontaneously noticed her own verbal habits while talking. One possible sign appeared in a journal, where the whole session is reread, which makes it easier.

---

## 🚀 Roadmap

### Near term: consolidate

- Observe the RAG over several sessions and tune the threshold from the `[RAG]` console lines.
- Give the entities **today's date** at the start of a session (see Known Limits).
- Run a second blind observation of **level-2 meta-consciousness**: can an entity notice its own repetitions?
- Value honest **"I don't know"** answers over invention.
- Test **Groq reasoning models**, with the reasoning kept separate from the reply.
- Implement the **truncation rule** already written in `docs/vision.md` (what is cut first if the context window saturates).

### Mid term: observe and measure

- **Mood programme**: a mood that lasts, changes with the conversation and drives the avatar, in place of the word lists.
- **Real voice**: a synthetic voice for each entity, in place of the speech sounds.
- **Dashboard** — done (`/admin`). Next:
  - Echo history: which journal entries are recalled, how often (requires logging each echo).
  - Timelines: how each self-summary evolves, and when identities drift.
  - Data explorer: conversations, journals and echoes, with filters.
- **Benchmarks**: reproducible measures, for self-analysis and for presenting the project to professionals.
  - *Identity stability*: embedding drift of successive self-summaries.
  - *Distinctiveness* — **done** (`python aegins.py benchmark`, results shown in `/admin`): can a simple classifier tell which entity wrote a given text?
  - *Repetition rate and lexical diversity*: a proxy for "personality" versus the model's default voice.
  - *Memory recall*: does the entity correctly recall a fact stated N sessions earlier?
  - *Refusal and choice*: how often and in what contexts an entity says no.
  - *Backend comparison*: the same entity on Ollama vs. Groq.
- **Better importance scoring**, so that `NB_MARQUANTS` can be raised safely.
- **Human-like forgetting**: gradual decay over time, and recall by association in old conversations too, not only in the journal.
- **Identity self-modification**: the entity proposes changes to its own identity file and Keogo validates them.
- **One page per entity** instead of a selector.
- **A library**: the entities read Keogo's novels, a little at a time, with a separate reading notebook.
- **The three remaining entities** (Isis, Neihm, Suz).

### Long term: perception and presence

- **Image recognition**: the entity can look at a picture that is shared with it, using a local vision model.
- **Camera access**: the entity perceives its environment through a webcam, on request or periodically.
- **Live mode**: a continuous presence beyond text exchanges (listening as well as speaking, real-time conversation).
- **Internet access**: the entity can search and read the web.
- **PC control**: the entity can act on the computer (files, applications).
- **Background life**: the entity ruminates, writes and reflects between sessions (a daemon built on `core/ruminer.py`).
- **Inter-entity dialogue**: sisters talk with each other through an orchestrator.
- **Manual promotion** of a key memory into the self-summary (optional fifth layer).
- **HTTPS or a VPN** before any use outside the personal network.

> **Guardrail principle for perception and action.** The models are uncensored and run on a personal machine. Every new capability that touches the outside world (internet, camera, PC control) ships with four safeguards:
> - an explicit on/off switch;
> - an allow-list of permitted actions or sites;
> - human confirmation for any irreversible action;
> - a complete log visible in the dashboard.
>
> Capabilities are added one at a time, observed, then extended.

---

## 🛠️ Quick Start

**Requirements:** Python 3.10+ and [Ollama](https://ollama.com). A Groq API key is optional.

```bash
pip install flask ollama groq chromadb

ollama pull huihui_ai/qwen3.5-abliterated:4B
ollama pull bge-m3
```

Create two private files at the root (both are gitignored):

```python
# auth_key.py
AUTH_USER = "your-user"
AUTH_PASSWORD = "your-password"

# groq_key.py  (only if you use Groq)
GROQ_API_KEY = "your-key"
```

Run it:

```bash
python app.py
# then open http://127.0.0.1:5000  (or http://<PC-IP>:5000 from a phone)
```

On Windows, `python aegins.py icone` puts an AEGINS icon on the desktop. A double-click then starts Ollama if needed, starts the server and opens AEGINS in its own window. Closing the minimised terminal stops it.

Other useful commands:

```bash
python aegins.py icone                   # desktop icon (Windows, once)
python aegins.py console                 # console version (active entity)
python aegins.py reindex alice elise     # reindex the journals (RAG)
python aegins.py ruminer                 # one rumination for the active entity
python aegins.py stats                   # quick stats of all entities
python aegins.py benchmark alice elise   # distinction benchmark (no names = all)
python aegins.py sauvegarde              # backup of data/ into sauvegardes/ (gitignored)
python aegins.py restaurer <file.zip>    # restore data/ (server stopped; old data/ is kept)
```

---

## 📁 Repository Structure

```
AEGINS/
├── app.py              # Flask server (conversation, dashboard)
├── aegins.py           # command line: desktop icon, console, ruminer, reindex, stats, benchmark, backup
├── config.py           # settings: models, memory sizes, project paths
├── core/
│   ├── entite.py       # entity core: system prompt, history, journal, importance
│   ├── memoire.py      # SQLite conversation memory (recent + salient selection)
│   ├── rag_memory.py   # journal RAG: indexing, retrieval, cooldown, formatting
│   ├── soi.py          # founding identity, known sisters, self-summary
│   ├── journal.py      # journal read/write, anti-duplicate marker
│   ├── ruminer.py      # rumination between sessions
│   ├── llm.py          # Ollama / Groq backends, forced mode
│   ├── acces.py        # login page, session, failed-attempt limit
│   ├── relance.py      # automatic restart when switching entity
│   ├── lanceur.py      # desktop icon and one-click start (Windows)
│   ├── humeur.py       # mood of each sentence, for the avatar
│   ├── stats.py        # dashboard data (read-only)
│   ├── benchmark.py    # distinction benchmark between entities
│   └── sauvegarde.py   # backup / restore of data/
├── identites/          # founding identities (versioned)
├── templates/          # pages: login, conversation, dashboard
├── static/
│   ├── app.js, style.css, admin.css
│   ├── connexion.js, connexion.css   # login page and its spider lily
│   ├── voix.js         # synthesised speech sounds
│   ├── avatar/         # WebGL engine, faces, muscles, idle life
│   └── polices/        # self-hosted fonts
├── outils/visages.py   # builds the 3D faces (only needed to add or change one)
├── docs/
│   ├── rapport.md      # full project report (French)
│   ├── vision.md       # vision, creation principles, truncation rule
│   ├── registre.md     # entity registry (read by the UI, the dashboard and the prompt)
│   ├── presentation.md # project presentation (French)
│   ├── NOTES.md        # running, phone access, Git
│   └── images/         # screenshots of this README (demo data)
└── data/               # PRIVATE, gitignored: memory, journals, summaries, ChromaDB, benchmarks, session key
```

---

## ⚠️ Known Limits

**Accepted trade-offs**
- **Two LLM calls per message** (reply + importance). Fine on Groq, heavy locally.
- **Full restart** after switching entity, now automatic. It costs a few seconds and avoids subtle hot-reload bugs.
- **Re-embedding the whole journal** at each end of session. It takes a few seconds and keeps the index always correct.

**Real limits**
- **Login over plain HTTP.** Credentials travel unencrypted: fine on a personal WiFi, not on a public one.
- **Importance scoring is unreliable.** The fast model over-rates goodbyes.
- **Moods are guessed from words.** Simple negations are handled; irony is not.
- **The RAG reads only the journal**, not old conversations. Entities therefore confabulate about older days when pressed.
- **Today's date is missing from the first message of a session.** The entity still reads the date of the last visit, so she misjudges how long she was alone.
- **The free Groq tier caps the day** at about 40 exchanges, all entities included.

**Open questions**
- Level-2 meta-consciousness: not observed in conversation in a first test, to be repeated.
- Entities cannot yet modify their own identity.
- Entities do not act between sessions unless a rumination is triggered (Journal button with nothing new, or `python aegins.py ruminer`).

---

## 📜 Principles

1. **A small reliable step is worth more than a large ambitious one.**
2. **Test after every modification.** Never stack changes without validating.
3. **Read the error before guessing.** Test one hypothesis at a time.
4. **Do not give a role, give a void.**
5. **Do not test an entity at its birth.** Foundational tests freeze identity in reaction.
6. **Every entity has a mask, a flaw and a true nature.**
7. **Mandatory freedom clause** in every identity.
8. **Private data is never versioned.** Memory, journals, summaries and API keys are gitignored.
9. **Do not confuse LLM-generated behaviour with a judgment about oneself.** What an entity says is not an oracle.
10. **Time is an ally.** Entities need days, not hours, to consolidate.
11. **Every capability that touches the outside world ships with its guardrails.**

---

## 🧑‍💻 Author

**Keogo**

*"I believe one simple and reliable solution is better than 20 complex ones."*
*"Yes, I've seen Terminator, that's so unrealistic and unknowledgeable of AI."*
*"Yes, AI are this or cannot do this because of X. This is curiosity experimentation, and nothing beats learning from practice and real experience."*

---

## 🙏 Credits

The faces start from the [MakeHuman](https://github.com/makehumancommunity/makehuman) base mesh and targets (CC0), then reshaped. Fonts: IM Fell and Gelasio (SIL Open Font License, texts in `static/polices/`).

---

*"AEGINS explores what emerges when we stop defining in advance what an artificial entity must be."*
