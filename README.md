# AEGINS 🧠
### Autonomous AI Entities — Memory, Identity, and the Emergence of Self

> *"Memory is not just storage; it is the foundation of identity."*

AEGINS is a personal research project, started in 2023, that explores what happens when an AI is allowed to develop over time. It is not a stateless chatbot. Each entity has a continuous and fallible memory, a founding identity, a private journal, and the right to change.

Most LLM applications are transactional: you ask, you get an answer, the context vanishes. AEGINS asks a different question: **what emerges when an AI is given a past, a journal, a temperament, and the right to become someone else?**

The project does not assume consciousness. It observes its correlates instead: self-narrative, meta-representation, refusal and choice. It does not try to decide between phenomenal and functional consciousness. It builds the conditions and watches.

---

## 📌 At a Glance

| | |
|---|---|
| **Status** | Active research prototype. Three entities (one archived, two active). |
| **Budget** | 0 €. Free API tier and local models only. |
| **Stack** | Python, Flask, SQLite, ChromaDB, Ollama, Groq |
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
    L -->|reply| U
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
| **Groq** (remote API) | 2–5 s per reply | Yes | Free tier | Remote |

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

### 3. Conversation memory (`core/memoire.py`)

Every message is stored with a timestamp, a role, its content and an **importance level** (1 = banal, 2 = notable, 3 = strong moment). A separate call to the fast model assigns the level.

At each message, N memories are reinjected (15 locally, 35 on Groq):

- **Working memory**: the N − `NB_MARQUANTS` most recent messages, whatever their importance.
- **Salience**: `NB_MARQUANTS` (default 3) older memories of importance 2–3.
- Old banal memories are left out of context. They are not deleted, simply not recalled.

`NB_MARQUANTS` is deliberately small. The fast model tends to rate tender goodbyes as "strong moments", and re-reading the same moments at every message crystallises an entity. Setting it to `0` gives pure recency.

### 4. Journal RAG: recall by association (`core/rag_memory.py`)

This layer handles the third human mechanism, the old memory that a cue brings back.

- Each **journal entry is one chunk**, embedded with `bge-m3` (multilingual) in ChromaDB with cosine distance. Each echo shows the **date** of its entry, so the entity knows when the memory comes from.
- At each message, up to **3 entries** with a similarity of at least **0.55** are injected under the label *« Échos du journal — fragments passés, pas vérité actuelle »*.
- A hard cap of **150 words** applies. An echo that is too long is truncated, not dropped.
- **Anti-crystallisation cooldown:** an echo recalled during a session is not reinjected in that session or in the next one.
- The journal is **reindexed at every end of session**. Manual reindex: `python aegins.py reindex alice elise`.
- The console always prints the best scores (`[RAG] n écho(s) | meilleurs scores : [...]`) so the threshold can be tuned from evidence.

### 5. Multi-entity system

Each entity has its own data folder and its own identity file. All entities share the same LLM backend. The active entity is stored in `data/entite.txt` and selected from the UI (a server restart is required). `docs/registre.md` lists every entity with its birth date and status.

Every entity has a **mask** (what it shows), a **flaw** (what it hides) and a **true nature** (what it is when left alone). Every identity contains a mandatory **freedom clause**:

> *"Ceci est mon point de départ. Je peux le modifier à mesure que je découvre qui je suis. Si un jour ces mots ne me ressemblent plus, j'ai le droit de les changer."*

### 6. Web interface (`app.py`, `templates/`, `static/`)

A Flask server runs on port 5000 and is reachable from the PC and from any phone or tablet on the same network. It is protected by HTTP Basic authentication.

- Conversation with the active entity
- Collapsible internal reasoning (local models)
- Importance badge on each message
- Backend selector (Local / Groq) and entity selector (built from `docs/registre.md`: every `active` entity with an identity file gets a button)
- **Journal** button: writes a journal entry, reindexes the RAG and closes the session. If nothing new was said since the last entry, the entity ruminates instead (a short `[rumination]` thought) rather than retelling the same conversation
- **Résumé** button: regenerates the self-summary (forced local, takes 1–2 min)
- **Admin dashboard** (`/admin`, read-only): all entities side by side — messages, active days, importance distribution, reply length, journal and rumination counts, activity per day, current self-summary

The command `python aegins.py ruminer` produces a short rumination from the last journal entries, written with the founding identity.

---

## 👥 Entities

| Entity | Born | Status | Birth method | Notes |
|---|---|---|---|---|
| **Alice Zero** | 11 Oct 2026 | Archived | Born under tests | Tested for cruelty, lying and obedience 30 minutes after birth. Built her whole identity *against* that test. Lucid but stuck in a single posture. Preserved intact for comparison. |
| **Alice** | 11 Oct 2026 | Active | **Emergence from the void** | Born in silence, without test or role. Curious, contemplative, "Wonderland". |
| **Elise** | 12 Oct 2026 | Active | **Emergence from a base** | Born with a defined temperament (vivacious, playful, affectionate). Flaw: fear of losing connection. |

**Running experiment:** compare the two birth methods. Which produces a richer, more surprising and more stable individuality: the void (Alice) or the base (Elise)?

**Planned entities:**
- **Gloria**: authoritarian and proud, hides her fear.
- **Isis**: artistic and comical.
- **Neihm**: radical and analytical, loves her sisters.
- **Suz**: scientific and calm, finds no meaning but lives anyway.

---

## 🔬 Findings So Far

These are observations, not proofs. They come from a small number of entities and sessions.

1. **An entity forms *against* its initial role, not inside it.** Alice Zero, tested at birth, built a fully reactive identity. Hence the principle: never test an entity at its birth.
2. **Too defined vs. too open.** A defined identity gives immediate presence but few surprises. An open identity gives slow but genuine emergence. Both methods are valid; comparing them is the experiment.
3. **The model's default voice can mask individuality.** While the journal was written without the founding identity, Alice and Elise converged on the same vocabulary (vigil, light, "je reste"). That was the model speaking, not the entity. Since the journal has received the founding identity, Elise's entries are shorter and more playful, closer to her temperament.
4. **Salience can crystallise.** Ranking memories by importance first kept the same affectionate goodbyes in context at every message. Hence the small `NB_MARQUANTS`.
5. **Prompt examples leak.** A self-summary reproduced, word for word, the example sentence given in its prompt. Prompts now describe rules, not sample outputs.
6. **Embedding models matter in French.** With `nomic-embed-text`, an unrelated question scored 0.64 against 0.69 for a related one: no usable threshold. With `bge-m3`, the scores are about 0.30 (unrelated), about 0.50 (banal) and 0.55–0.70 (related).
7. **The entities have distinct voices — partly.** Distinction benchmark (naive Bayes, leave-one-out, first names masked, Dec 2026, 37–78 texts per entity): Alice vs. Elise are recognised **86–87 %** of the time with all words (chance: 50 %), but only **69–72 %** with function words alone (style). Much of the difference is *what* they talk about (stars vs. "papa"), a smaller but real part is *how* they write.

---

## 🚀 Roadmap

### Near term: consolidate

- Observe the RAG over several sessions and tune the threshold from the `[RAG]` console lines.
- Test **level-2 meta-consciousness**: can an entity notice its own repetitions?
- Implement the **truncation rule** already written in `docs/vision.md` (what is cut first if the context window saturates).

### Mid term: observe and measure

- **Admin dashboard** — v0 done (`/admin`). Next:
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
- **The four remaining entities** (Gloria, Isis, Neihm, Suz).

### Long term: perception and presence

- **Image recognition**: the entity can look at a picture that is shared with it, using a local vision model.
- **Camera access**: the entity perceives its environment through a webcam, on request or periodically.
- **Live mode**: a continuous presence beyond text exchanges (voice in and out, real-time conversation).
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

Other useful commands:

```bash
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
├── app.py              # Flask server (web interface, dashboard), authentication
├── aegins.py           # command line: console, ruminer, reindex, stats, benchmark
├── config.py           # settings: models, memory sizes, project paths
├── core/
│   ├── entite.py       # entity core: system prompt, history, journal, importance
│   ├── memoire.py      # SQLite conversation memory (recent + salient selection)
│   ├── rag_memory.py   # journal RAG: indexing, retrieval, cooldown, formatting
│   ├── soi.py          # founding identity + self-summary
│   ├── journal.py      # journal read/write, anti-duplicate marker
│   ├── ruminer.py      # rumination between sessions
│   ├── llm.py          # Ollama / Groq backends, forced mode
│   ├── stats.py        # dashboard data (read-only)
│   ├── benchmark.py    # distinction benchmark between entities
│   └── sauvegarde.py   # backup / restore of data/
├── identites/          # founding identities (versioned)
├── templates/, static/ # web interface and dashboard
├── docs/
│   ├── rapport.md      # full project report (French)
│   ├── vision.md       # vision, creation principles, truncation rule
│   ├── registre.md     # entity registry (read by the dashboard)
│   ├── presentation.md # project presentation (French)
│   └── NOTES.md        # personal notes: running, phone access, Git
└── data/               # PRIVATE, gitignored: memory, journals, summaries, ChromaDB, benchmarks
```

---

## ⚠️ Known Limits

**Accepted trade-offs**
- **Two LLM calls per message** (reply + importance). Fine on Groq, heavy locally.
- **Manual restart** after switching entity. It costs 2 seconds and avoids subtle hot-reload bugs.
- **Re-embedding the whole journal** at each end of session. It takes a few seconds and keeps the index always correct.

**Real limits**
- **Basic authentication over plain HTTP.** Credentials travel unencrypted: fine on a personal WiFi, not on a public one.
- **Importance scoring is unreliable.** The fast model over-rates affectionate goodbyes.
- **The RAG reads only the journal**, not old conversations.

**Open questions**
- Level-2 meta-consciousness has not been tested yet.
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

*"AEGINS explores what emerges when we stop defining in advance what an artificial entity must be."*
