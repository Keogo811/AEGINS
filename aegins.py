# aegins.py — Point d'entrée unique en ligne de commande.
#
#   python aegins.py icone                    crée l'icône AEGINS sur le bureau (une seule fois)
#   python aegins.py lancer                   ce que fait l'icône : Ollama, serveur, fenêtre
#   python aegins.py console                  conversation dans le terminal (entité active)
#   python aegins.py ruminer                  une rumination pour l'entité active
#   python aegins.py reindex alice elise      réindexe le journal (RAG) des entités données
#   python aegins.py stats                    statistiques rapides de toutes les entités
#   python aegins.py benchmark                benchmark de distinction (toutes les entités)
#   python aegins.py benchmark alice elise    benchmark limité à ces entités
#   python aegins.py sauvegarde               sauvegarde de data/ dans sauvegardes/
#   python aegins.py restaurer <fichier.zip>  restaure data/ (serveur arrêté)
#
# Le serveur web reste : python app.py

import sys

USAGE = """Usage :
  python aegins.py icone                    crée l'icône AEGINS sur le bureau (une seule fois)
  python aegins.py lancer                   ce que fait l'icône : Ollama, serveur, fenêtre
  python aegins.py console                  conversation dans le terminal (entité active)
  python aegins.py ruminer                  une rumination pour l'entité active
  python aegins.py reindex alice elise      réindexe le journal (RAG) des entités données
  python aegins.py stats                    statistiques rapides de toutes les entités
  python aegins.py benchmark                benchmark de distinction (toutes les entités)
  python aegins.py benchmark alice elise    benchmark limité à ces entités
  python aegins.py sauvegarde               sauvegarde de data/ dans sauvegardes/
  python aegins.py restaurer <fichier.zip>  restaure data/ (serveur arrêté)
Serveur web : python app.py"""


def main(args):
    if not args:
        print(USAGE)
        return 1
    commande, reste = args[0], args[1:]

    # Les imports sont faits ici, commande par commande : « stats » et
    # « benchmark » n'ont ainsi besoin ni d'Ollama, ni de ChromaDB.
    if commande == "icone":
        from core import lanceur
        return lanceur.creer_icone()
    elif commande == "lancer":
        from core import lanceur
        return lanceur.lancer()
    elif commande == "console":
        from core import entite
        entite.console()
    elif commande == "ruminer":
        from core import ruminer
        ruminer.main()
    elif commande == "reindex":
        if not reste:
            print("Préciser les entités. Exemple : python aegins.py reindex alice elise")
            return 1
        from core import rag_memory
        rag_memory.reindexer(reste)
    elif commande == "stats":
        from core import stats
        stats.afficher()
    elif commande == "benchmark":
        from core import benchmark
        benchmark.main(reste)
    elif commande == "sauvegarde":
        from core import sauvegarde
        sauvegarde.sauvegarder()
    elif commande == "restaurer":
        if len(reste) != 1:
            print("Préciser le fichier. Exemple : python aegins.py restaurer sauvegardes\\aegins_2026-12-09_120000.zip")
            return 1
        from core import sauvegarde
        try:
            sauvegarde.restaurer(reste[0])
        except (OSError, ValueError, RuntimeError) as e:
            print(f"Restauration annulée, data/ n'a pas été touché : {e}")
            return 1
    else:
        print(f"Commande inconnue : {commande}\n")
        print(USAGE)
        return 1
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
