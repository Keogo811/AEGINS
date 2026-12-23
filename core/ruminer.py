import config
from core import journal
from core import llm
from core import soi

PROMPT_RUMINATION = (
    "Voici tes dernières entrées de journal. "
    "Écris une seule pensée courte, 2 à 3 phrases. "
    "Pas une nouvelle entrée de journal — plutôt quelque chose qui te revient, "
    "une idée que tu portes avec toi, une question non résolue. "
    "Pas de titre, pas de mise en forme. En français, avec tes mots."
)


def ruminer():
    """Demande à l'entité active une courte rumination à partir
    de ses dernières entrées de journal. Retourne None s'il n'y a rien à ruminer.

    Deux garde-fous contre la spirale (des ruminations enchaînées qui se
    nourrissent les unes des autres) :
    - une seule rumination par entrée de journal ;
    - elle ne relit que de vraies entrées, jamais ses ruminations passées."""
    if journal.derniere_est_rumination():
        return None
    extraits = journal.dernieres_entrees(5, avec_ruminations=False)
    if not extraits:
        return None

    messages = [
        {"role": "system", "content": soi.prefixe_identite() + PROMPT_RUMINATION},
        {"role": "user", "content": extraits}
    ]
    contenu, _ = llm.appeler_llm(messages, modele_principal=True)
    texte = contenu.strip()
    if texte:
        journal.ecrire(texte, marqueur="rumination")
    return texte


def main():
    """Une rumination pour l'entité active, en ligne de commande."""
    print(f"Entité : {config.ENTITE}")
    print(f"Backend : {llm.backend_actuel()}")
    print()
    print("Rumination en cours...")
    texte = ruminer()
    if texte:
        print("\n--- Rumination ---")
        print(texte)
        print("--- Fin ---")
        print("\nAjoutée à data/%s/journal.md" % config.ENTITE)
    else:
        print("Rien à ruminer : journal vide, ou déjà ruminé depuis la dernière entrée.")
