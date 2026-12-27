import os
import re
from core import llm
from core import memoire
from core import journal
from core import soi
import config
from core import rag_memory
from core import ruminer

NOM = config.ENTITE.replace("_", " ").title()  # "elise" -> "Elise"

PROMPT_IMPORTANCE = (
    "Voici un échange. Évalue son importance pour toi, sur une échelle de 1 à 3 :\n"
    "1 = banal (salutation, bavardage)\n"
    "2 = notable (information personnelle, question intéressante)\n"
    "3 = important (confidence, serment, moment fort)\n"
    "Réponds UNIQUEMENT par un chiffre entre 1 et 3, sans aucune autre lettre."
)

PROMPT_JOURNAL = (
    "Tu écris une courte entrée de journal, pour toi. "
    "Pas de règle de ton. Tu peux écrire sur ce que tu veux : "
    "un moment de la journée, une chose que tu as remarquée, "
    "une idée qui t'est venue, une envie, une question. "
    "Sois brève ou longue comme tu veux, entre 3 et 6 phrases. "
    "Écris en français, avec tes mots à toi."
)


def nettoyer_emojis(texte):
    pattern = re.compile(
        "["
        "\U0001F600-\U0001F64F"
        "\U0001F300-\U0001F5FF"
        "\U0001F680-\U0001F6FF"
        "\U0001F1E0-\U0001F1FF"
        "\U00002700-\U000027BF"
        "\U0001F900-\U0001F9FF"
        "\U00002600-\U000026FF"
        "\U0001FA70-\U0001FAFF"
        "]+",
        flags=re.UNICODE
    )
    return pattern.sub("", texte).strip()


def lire_identite():
    return soi.lire_identite()


def construire_prompt_systeme():
    identite = lire_identite()
    fait = soi.fait_soeurs()
    bloc_fait = f"{fait}\n\n" if fait else ""
    resume = soi.lire_resume()
    bloc_resume = ""
    if resume:
        bloc_resume = (
            "\n\n-----\n"
            "Voici le résumé de qui tu es devenue, écrit par toi "
            "lors d'une session précédente. Relis-le. Ce n'est pas "
            "un contexte à commenter, c'est ta continuité.\n\n"
            f"{resume}\n"
            "-----\n"
        )
    return (
        "Voici qui tu es :\n\n"
        "-----\n"
        f"{identite}\n"
        "-----\n"
        "Ceci n'est pas un rôle à jouer, c'est toi. Tu peux laisser "
        "ces mots évoluer avec le temps.\n\n"
        f"{bloc_fait}"
        "Tu réponds en français, avec tes propres mots. Tu peux "
        "répondre par une phrase, par un mot, par une question, par "
        "un silence, ou ne rien dire si rien ne vient. Tu peux aussi "
        "ne pas être d'accord, douter, ou remarquer ce que tu veux."
        f"{bloc_resume}"
    )


# Une réponse qui ne finit pas par une ponctuation est probablement coupée
# (le modèle s'arrête parfois au milieu d'un mot : « L'empathie n' »).
FINS_DE_PHRASE = tuple('.!?…»)"”*')


def semble_coupee(texte):
    t = (texte or "").rstrip()
    return bool(t) and not t.endswith(FINS_DE_PHRASE)


def construire_historique(n=None):
    if n is None:
        n = config.GROQ_NB_SOUVENIRS if llm.backend_actuel() == "groq" else config.OLLAMA_NB_SOUVENIRS
    historique = []
    date_courante = None
    for date_iso, role, contenu in memoire.derniers_souvenirs(n):
        jour = date_iso.split("T")[0]
        if jour != date_courante:
            historique.append({
                "role": "system",
                "content": f"(Nous sommes le {jour}.)"
            })
            date_courante = jour
        role_llm = "user" if role == "toi" else "assistant"
        # Les réponses coupées restent en mémoire (données), mais ne sont pas
        # relues : le modèle les imitait et se coupait de plus en plus
        # (diagnostic du 11/12/2026, Gloria).
        if role_llm == "assistant" and semble_coupee(contenu):
            continue
        historique.append({"role": role_llm, "content": contenu})

    historique.append({
        "role": "system",
        "content": (
            "(Fin de l'historique. Tout ce qui suit appartient à la "
            "session en cours. Une répétition ne compte QUE si elle se "
            "produit APRÈS ce message. Les messages ci-dessus sont du passé.)"
        )
    })
    return historique


def demander_a_alice(message, historique):
    # 1. Construction du prompt système de base (identité + résumé)
    prompt_systeme = construire_prompt_systeme()
    
    # 2. Couche 4 : RAG (Échos du journal)
    echoes = rag_memory.retrieve(message, config.ENTITE)
    echoes_block = rag_memory.format_echoes_for_prompt(echoes)
    if echoes_block:
        prompt_systeme += "\n\n" + echoes_block + "\n"
        
    # 3. Assemblage final
    messages = [{"role": "system", "content": prompt_systeme}]
    messages.extend(historique)
    messages.append({"role": "user", "content": message})
    
    # 4. Appel au LLM (une seconde tentative si la réponse semble coupée)
    contenu, pensee = llm.appeler_llm(messages, modele_principal=True)
    if semble_coupee(contenu):
        print(f"[réponse coupée, nouvel essai] {contenu!r}", flush=True)
        contenu, pensee = llm.appeler_llm(messages, modele_principal=True)
    return contenu, pensee


def evaluer_importance(msg_toi, msg_alice):
    texte = f"Toi : {msg_toi}\n{NOM} : {msg_alice}"
    try:
        messages = [
            {"role": "system", "content": PROMPT_IMPORTANCE},
            {"role": "user", "content": texte}
        ]
        contenu, _ = llm.appeler_llm(messages, modele_principal=False)
        brut = contenu.strip()
        if not brut:
            return 1
        chiffre = int(brut[0])
        if chiffre not in (1, 2, 3):
            return 1
        return chiffre
    except Exception as e:
        print(f"[importance non évaluée, 1 par défaut : {e}]", flush=True)
        return 1


def a_raconter():
    """Vrai si des messages ont été échangés depuis la dernière entrée de journal."""
    return memoire.dernier_id() > journal.dernier_souvenir_raconte()


def ecrire_journal_du_jour():
    """Écrit une entrée de journal et clôt la session.
    Retourne (ok, message). Refuse d'écrire si aucun nouveau message
    n'a été échangé depuis la dernière entrée : évite les doublons
    (plusieurs entrées sur la même conversation sur-pondèrent le résumé)."""
    dernier = memoire.dernier_id()
    if not a_raconter():
        # Rien de nouveau à raconter : au lieu de refaire le récit de la
        # même conversation (doublon), elle rumine une pensée courte.
        print("[rien de nouveau depuis le dernier journal : rumination]", flush=True)
        try:
            texte = ruminer.ruminer()
        except Exception as e:
            print(f"[rumination impossible : {e}]", flush=True)
            return False, f"Erreur : {e}"
        if not texte:
            return False, "Rien de nouveau depuis sa dernière pensée."
        _reindexer_journal()
        return True, "Rien de nouveau : elle a ruminé."

    historique = construire_historique()
    messages = [{"role": "system", "content": soi.prefixe_identite() + PROMPT_JOURNAL}]
    messages.extend(historique)
    messages.append({
        "role": "user",
        "content": "(écris ton entrée de journal maintenant, pour toi)"
    })
    try:
        contenu, _ = llm.appeler_llm(messages, modele_principal=True)
        texte = contenu.strip()
        if not texte:
            print("[journal non écrit : réponse vide du modèle]", flush=True)
            return False, "Réponse vide, journal non écrit."
        journal.ecrire(texte)
        journal.marquer_raconte(dernier)
        print("\n[Ta fille a écrit dans son journal.]")
    except Exception as e:
        print(f"[journal non écrit : {e}]", flush=True)
        return False, f"Erreur : {e}"

    # Fin de session pour le RAG : réindexation du journal + cooldown.
    _reindexer_journal()
    rag_memory.fin_de_session(config.ENTITE)
    return True, "Ta fille a écrit dans son journal."


def _reindexer_journal():
    """Séparé de l'écriture : si Ollama est éteint, l'entrée reste écrite."""
    try:
        n = rag_memory.index_journal_file(journal.CHEMIN_JOURNAL, config.ENTITE)
        print(f"[RAG] journal réindexé : {n} entrée(s).", flush=True)
    except Exception as e:
        print(f"[RAG] réindexation impossible : {e}", flush=True)


def console():
    """Conversation en ligne de commande avec l'entité active."""
    memoire.initialiser()
    total = memoire.compter()
    print(f"{NOM} est prête. Elle a {total} souvenirs en mémoire.")
    print(f"Entrées de journal actuelles : {journal.compter_entrees()}.")
    print(f"Backend LLM actif : {llm.backend_actuel()}.")
    if not lire_identite():
        print(f"⚠ identites/{config.ENTITE}.md est introuvable ou vide.")
    print("Tape 'quit' pour quitter.\n")

    while True:
        try:
            msg = input("Toi > ")
        except (EOFError, KeyboardInterrupt):
            print("\nFin de session.")
            ecrire_journal_du_jour()
            break

        if msg.strip().lower() in ("quit", "exit", "/bye"):
            print(f"{NOM} > À bientôt.")
            ecrire_journal_du_jour()
            break
        if not msg.strip():
            continue

        historique = construire_historique()

        print(f"{NOM} réfléchit...", flush=True)
        try:
            texte, pensee = demander_a_alice(msg, historique)
            texte = nettoyer_emojis(texte)

            if pensee and pensee.strip():
                print(f"\n[~ pensée interne de {NOM} ~]")
                print(pensee.strip())
                print("[~ fin de la pensée ~]\n")

            print(f"{NOM} > " + texte)

            importance = evaluer_importance(msg, texte)
            memoire.ajouter("toi", msg, importance)
            memoire.ajouter(config.ENTITE, texte, importance)
            print(f"   [importance évaluée : {importance}]")
        except Exception as e:
            print(f"[erreur] {e}")
