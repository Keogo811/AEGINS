# rag_memory.py — Couche 4 : RAG borné sur le journal intime
# Arc 20.1 : la date de l'entrée est affichée dans chaque écho.

import os
import json
import chromadb
import ollama

# --- Garde-fous ---
TOP_K = 3
MAX_WORDS_TOTAL = 150
SIMILARITY_THRESHOLD = 0.55  # bge-m3 : sans rapport ≈ 0.3, banal ≈ 0.5, lié ≈ 0.55–0.7. Seules les associations fortes passent.
EXCLUDE_RECENT_SESSIONS = 1
ECHO_LABEL = "### Échos du journal — fragments passés, pas vérité actuelle"

_RACINE = os.path.dirname(os.path.abspath(__file__))
CHROMA_PATH = os.path.join(_RACINE, "data", "chroma_db")
# Modèle multilingue : nomic-embed-text (surtout anglais) donnait ~0.64 à une
# question sans rapport contre ~0.69 à une question liée, sur un journal français.
EMBED_MODEL = "bge-m3"


def get_collection(entity_name: str):
    client = chromadb.PersistentClient(path=CHROMA_PATH)
    # Distance cosinus : 1 - distance = vraie similarité (entre -1 et 1).
    # Par défaut Chroma utilise L2², ce qui rendait le seuil 0.5 inatteignable.
    return client.get_or_create_collection(
        name=f"journal_{entity_name}",
        metadata={"hnsw:space": "cosine"}
    )


def embed(text: str, prefixe: str = "search_document: ") -> list[float]:
    # Les modèles nomic attendent un préfixe ("search_document: " pour ce
    # qu'on stocke, "search_query: " pour ce qu'on cherche). Les autres non.
    if "nomic" not in EMBED_MODEL:
        prefixe = ""
    response = ollama.embeddings(model=EMBED_MODEL, prompt=prefixe + text)
    return response["embedding"]


def decouper_entrees(text: str) -> list[tuple[str, str]]:
    """Une entrée de journal = un chunk. Retourne [(date, contenu), ...].
    La date est lue dans le titre '## 2026-10-17 00:13' (jour seulement).
    Les séparateurs '---' et la ligne de titre ne sont pas vectorisés."""
    entrees = []
    for bloc in text.split("\n---\n"):
        lignes = bloc.strip().splitlines()
        date = ""
        if lignes and lignes[0].startswith("## "):
            date = lignes[0][3:].split()[0] if lignes[0][3:].split() else ""
            lignes = lignes[1:]
        contenu = "\n".join(lignes).strip()
        if contenu and contenu != "---":
            entrees.append((date, contenu))
    return entrees


def chunk_text(text: str) -> list[str]:
    return [contenu for _, contenu in decouper_entrees(text)]


def index_journal_file(file_path: str, entity_name: str) -> int:
    if not os.path.exists(file_path):
        raise FileNotFoundError(f"Fichier introuvable : {file_path}")

    with open(file_path, "r", encoding="utf-8") as f:
        text = f.read().strip()
    if not text:
        return 0

    entrees = decouper_entrees(text)
    if not entrees:
        return 0
    chunks = [contenu for _, contenu in entrees]

    # Réindexation complète : on repart d'une collection vide, pour qu'aucun
    # ancien chunk (ancien découpage, journal modifié à la main) ne traîne.
    client = chromadb.PersistentClient(path=CHROMA_PATH)
    try:
        client.delete_collection(name=f"journal_{entity_name}")
    except Exception:
        pass  # la collection n'existait pas encore : normal
    collection = get_collection(entity_name)
    base_id = f"{entity_name}::{os.path.basename(file_path)}"
    ids = [f"{base_id}::{i}" for i in range(len(chunks))]
    
    print(f"Vectorisation de {len(chunks)} chunk(s) en cours...")
    embeddings = [embed(c) for c in chunks]
    
    metadatas = [
        {"source": file_path, "entity": entity_name, "chunk": i, "date": entrees[i][0]}
        for i in range(len(chunks))
    ]

    collection.upsert(
        documents=chunks,
        embeddings=embeddings,
        ids=ids,
        metadatas=metadatas,
    )
    return len(chunks)


# --- Anti-cristallisation : cooldown d'une session ---
# Un écho rappelé pendant la session en cours n'est plus réinjecté dans
# cette session (il est déjà « actif » dans la conversation).
# Les échos de la session précédente sont exclus aussi.
# À la fin de session (écriture du journal), les échos de la session
# deviennent ceux de « la session précédente », et le compteur repart à zéro.
# Un souvenir exclu à la session N redevient disponible à la session N+2.
_echos_session = set()


def _get_last_echoes_path(entity_name: str) -> str:
    return os.path.join(_RACINE, "data", entity_name, "last_echoes.json")


def _load_last_echo_ids(entity_name: str) -> list[str]:
    path = _get_last_echoes_path(entity_name)
    if not os.path.exists(path):
        return []
    try:
        with open(path, "r", encoding="utf-8") as f:
            data = json.load(f)
            return data.get("excluded_ids", [])
    except Exception as e:
        print(f"[RAG] last_echoes.json illisible, ignoré : {e}", flush=True)
        return []


def _save_last_echo_ids(entity_name: str, ids: list[str]):
    path = _get_last_echoes_path(entity_name)
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path, "w", encoding="utf-8") as f:
        json.dump({"excluded_ids": ids}, f, indent=2)


def fin_de_session(entity_name: str):
    """À appeler en fin de session (après l'écriture du journal)."""
    _save_last_echo_ids(entity_name, sorted(_echos_session))
    _echos_session.clear()


def retrieve(query: str, entity_name: str, top_k: int = TOP_K) -> list[dict]:
    try:
        collection = get_collection(entity_name)
        total = collection.count()
        if total == 0:
            print("[RAG] journal non indexé : 0 écho.", flush=True)
            return []

        exclus = set(_echos_session)
        if EXCLUDE_RECENT_SESSIONS:
            exclus |= set(_load_last_echo_ids(entity_name))

        # On demande quelques résultats de plus, puis on écarte les exclus
        # en Python (le filtre "where" de Chroma ne porte pas sur les IDs).
        n = min(total, top_k + len(exclus))
        results = collection.query(
            query_embeddings=[embed(query, prefixe="search_query: ")],
            n_results=n,
            include=["documents", "metadatas", "distances"],
        )
        if not results["documents"] or not results["documents"][0]:
            return []

        echoes = []
        scores_vus = []
        for i in range(len(results["documents"][0])):
            id_chunk = results["ids"][0][i]
            if id_chunk in exclus:
                continue
            similarity = 1.0 - results["distances"][0][i]
            scores_vus.append(round(similarity, 2))
            if len(echoes) < top_k and similarity >= SIMILARITY_THRESHOLD:
                meta = results["metadatas"][0][i]
                echoes.append({
                    "text": results["documents"][0][i],
                    "source": meta["source"],
                    "date": meta.get("date", ""),
                    "score": round(similarity, 3),
                })
                _echos_session.add(id_chunk)

        # Console first : on voit toujours les scores, même quand rien ne passe.
        print(f"[RAG] {len(echoes)} écho(s) | meilleurs scores : "
              f"{scores_vus[:top_k]} | seuil : {SIMILARITY_THRESHOLD}", flush=True)
        return echoes
    except Exception as e:
        print(f"[RAG Fail-safe] Erreur lors du retrieve : {e}", flush=True)
        return []


def format_echoes_for_prompt(echoes: list[dict]) -> str:
    """
    Formate les échos pour injection dans le prompt système.
    Applique le cap MAX_WORDS_TOTAL.
    Retourne "" si echoes est vide.
    """
    if not echoes:
        return ""

    lines = [ECHO_LABEL + "\n"]
    word_count = 0

    for e in echoes:
        words = e["text"].split()
        reste = MAX_WORDS_TOTAL - word_count
        if reste <= 0:
            break
        # Un écho trop long est coupé au dernier mot qui rentre (« … »),
        # plutôt que jeté : une entrée entière dépasse souvent 150 mots.
        if len(words) > reste:
            words = words[:reste]
            texte = " ".join(words) + " …"
        else:
            texte = " ".join(words)
        # La date dit à l'entité de quand date le souvenir.
        # (Index ancien sans date : on retombe sur le nom du fichier.)
        etiquette = e.get("date") or os.path.basename(e["source"])
        lines.append(f"- [{etiquette}] {texte}\n")
        word_count += len(words)

    if len(lines) == 1:
        return ""

    return "".join(lines)

if __name__ == "__main__":
    # Réindexe le journal des entités données en argument.
    # Exemple : python rag_memory.py alice elise
    import sys
    for nom in sys.argv[1:]:
        chemin = os.path.join(_RACINE, "data", nom, "journal.md")
        print(f"{nom} : {index_journal_file(chemin, nom)} entrée(s) indexée(s).")
