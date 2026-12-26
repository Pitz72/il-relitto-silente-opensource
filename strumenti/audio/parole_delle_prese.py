# Che cosa dice ogni presa di William (revisione 44, VOC-1).
#
# Una presa si riconosce dalla sigla, e la sigla è un posto nel copione, non una frase. Se una frase dei .fav cambia, il
# posto resta: rifatti il copione e la tabella, la registrazione di prima si riagganciava alle parole nuove. A schermo una
# cosa, nelle cuffie un'altra, e tutte le prove verdi.
#
# Per questo accanto alle prese sta scritto che cosa dicono: audio/musica-ia/WI/parole.json, una voce per ogni file che
# Leonardo ha consegnato, con l'impronta del file e le parole che il copione aveva quando è arrivato. Se il copione oggi
# ne vuole altre, la presa esce dal gioco (voce_william.py), torna nel copione da registrare con le parole di prima e
# quelle nuove (copione_pdf.py), e il collaudo (eventi.py) non lascia passare una presa che dice altro da quello che si
# legge. Si confrontano le parole, non la punteggiatura: una virgola spostata non fa tacere nessuno. Se la frase torna
# com'era, torna anche la presa.
import difflib
import json
import os
import re

QUI = os.path.dirname(os.path.abspath(__file__))
RADICE = os.path.normpath(os.path.join(QUI, "..", ".."))
FILE = os.path.join(RADICE, "audio", "musica-ia", "WI", "parole.json")


def parole(testo):
    return " ".join(re.findall(r"\w+", testo.replace("’", "'").lower()))


def in_riga(testo):
    return " ".join(testo.split())


def leggi():
    return json.load(open(FILE, encoding="utf-8")) if os.path.isfile(FILE) else {}


def scrivi(ricordi):
    with open(FILE, "w", encoding="utf-8", newline="\n") as f:
        json.dump(dict(sorted(ricordi.items())), f, ensure_ascii=False, indent=1)
        f.write("\n")


def testi(copione, anche_uguali=False):
    """Le parole di William di ogni sigla del copione. Una presa «uguale» a un'altra non ha un file suo."""
    return {z["id"]: in_riga(z["william"]) for cap in copione["capitoli"] for b in cap["blocchi"] for p in b["prese"]
            for z in p["pezzi"] if "id" in z and (anche_uguali or "uguale" not in z)}


def confronta(consegne, ricordi, adesso, senza_posto=()):
    """`consegne`: l'impronta del file di ogni sigla consegnata; `senza_posto`: le impronte dei file che nel copione di
    oggi non hanno una sigla. Ne escono i ricordi rimessi in pari e le prese che dicono altre parole da quelle che il
    gioco vuole adesso ({sigla: (che cosa dice, che cosa si legge)}).

    Un file mai visto porta le parole che il copione ha oggi: Leonardo ha appena letto quelle. Un file già visto tiene le
    sue, qualunque cosa sia successo al copione: anche se la sua sigla è sparita, perché può tornare con altre parole."""
    nuovi, cambiate = {s: r for s, r in ricordi.items() if s not in consegne and r["sorgente"] in senza_posto}, {}
    for sigla, impronta in consegne.items():
        ricordo = ricordi.get(sigla)
        if not ricordo or ricordo["sorgente"] != impronta:
            ricordo = {"sorgente": impronta, "testo": adesso[sigla]}
        nuovi[sigla] = ricordo
        if parole(ricordo["testo"]) != parole(adesso[sigla]):
            cambiate[sigla] = (ricordo["testo"], adesso[sigla])
    return nuovi, cambiate


def chi_le_dice(testo, adesso):
    """La sigla che oggi ha proprio queste parole: una presa uscita dal suo posto può servire a un altro."""
    w = parole(testo)
    return next((s for s, t in adesso.items() if parole(t) == w), None)


def dove_cambia(prima, dopo, intorno=4):
    """Il tratto che cambia, con qualche parola intorno e la differenza fra [ ]: per far vedere a Leonardo che cosa
    c'era e che cosa c'è adesso."""
    a, b = prima.split(), dopo.split()
    uguali = [m for m in difflib.SequenceMatcher(None, [parole(x) for x in a], [parole(x) for x in b], autojunk=False)
              .get_matching_blocks() if m.size]
    testa = uguali[0].size if uguali and uguali[0].a == 0 and uguali[0].b == 0 else 0
    fine = uguali[-1] if uguali else None
    coda = fine.size if fine and fine.a + fine.size == len(a) and fine.b + fine.size == len(b) else 0
    if testa + coda > min(len(a), len(b)):
        coda = min(len(a), len(b)) - testa
    # parole soltanto aggiunte, o soltanto tolte: una vicina entra nella parentesi, che non resti vuota
    if testa + coda == min(len(a), len(b)):
        if testa:
            testa -= 1
        elif coda:
            coda -= 1

    def tratto(p):
        fino = len(p) - coda
        pezzi = [" ".join(p[max(0, testa - intorno):testa]), "[" + " ".join(p[testa:fino]) + "]",
                 " ".join(p[fino:fino + intorno])]
        return " ".join(x for x in pezzi if x)
    return tratto(a), tratto(b)
