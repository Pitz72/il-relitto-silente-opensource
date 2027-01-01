# eventi.py — gli stati e gli eventi che il ponte manda al suono
# (app/src/motore/ponte.py: _suono_stati, _rileva; bibbia sonora, §1.6 e §2.4).
#
# Uso (dalla radice del progetto):
#   python collaudo/eventi.py
#   python collaudo/eventi.py -v        in più, il conto di ogni evento
#
# Che cosa controlla:
#   1. a ogni turno di ogni percorso il ponte manda tutti gli stati del suono,
#      e gli eventi hanno la loro forma;
#   2. ogni percorso che finisce la partita manda l'evento «finale» giusto: quello
#      che dice il testo del gioco (la frase del suo finale), e il nome del
#      percorso, se è uno dei sei finali;
#   3. in «Vivi» gli eventi principali arrivano nell'ordine della storia;
#   4. ogni evento della tabella del ponte scatta almeno una volta: sui percorsi,
#      o sui rami scritti qui per quelli che nessun percorso tocca (il bengala
#      acceso, il reattore toccato, la radio, l'archivio forzato, la ripresa
#      dopo un ANNULLA alla fine…);
#   5. i segni a sorte che si riconoscono dal testo sono ancora nel gioco, e così
#      le battute dell'Anziano con la voce (parola per parola), quelle delle voci
#      della nave, di Yusuf e di L.V., e le parti della voce di servizio; la voce di
#      servizio ha un file per parte, e la tabella del ponte, il manifest e il gioco
#      dicono le stesse cose;
#   6. il ponte non cambia la partita: lo stesso percorso giocato dal ponte e
#      giocato dal motore da solo arriva alla stessa impronta;
#   8. la voce di William (documento 41): il copione è quello del gioco di adesso, le prese
#      che il ponte conosce hanno il loro file, e all'inizio della partita William racconta
#      la plancia; nel colloquio la registrazione dell'Anziano si ferma dove racconta lui;
#   7. il congedo dell'Anziano non si disfa (revisione 37, G3): per il gioco la
#      fuga comincia al gesto «[Chiudi gli occhi e lascia andare.]», per lo
#      schermo e per il suono quando il colloquio finisce; a occhi chiusi non
#      c'è il pulsante che chiude la conversazione, e chi la chiude scrivendo
#      trova la stanza della fuga; chi parla all'Anziano nella fuga ha una
#      frase di racconto, e il seme resta dov'è.

import argparse
import collections
import glob
import hashlib
import json
import itertools
import os
import re
import sys

QUI = os.path.dirname(os.path.abspath(__file__))
RADICE = os.path.dirname(QUI)
sys.path.insert(0, os.path.join(RADICE, "motore"))
sys.path.insert(0, os.path.join(RADICE, "app", "src", "motore"))
sys.path.insert(0, QUI)

import ponte                                      # noqa: E402
from compilatore import compila_mondo             # noqa: E402
from esploratore import Partita                   # noqa: E402
from regressioni import leggi_attese              # noqa: E402

STORIA = os.path.join(RADICE, "relitto-silente", "relitto.fav")

# «Vivi», nell'ordine in cui la storia li fa accadere.
ORDINE_VIVI = ("scansione_lunga", "accostamento", "arpioni", "vestizione", "kit", "boccaporto",
               "giuntura_trovata", "giuntura_tagliata", "discesa", "varco_richiuso", "pannello",
               "porta_interna", "primo_contatto", "teca_serra", "seme_preso", "grande_porta",
               "postazione", "porta_tonda", "dialogo", "fuga", "groviglio_desto", "casco_tolto", "finale")

# Il finale letto dal testo che il gioco scrive (finali.fav), e non dalla regola del ponte: una frase
# per finale. «La prima nota» è «Vivi» con una frase in più, e si cerca per prima. Così una regola del
# ponte rimasta indietro non passa (revisione 37, G2: dal 5 novembre il percorso prima-nota-in-stiva
# mandava «vivi», e questa prova accettava qualunque finale dai percorsi che non portano il nome di uno).
SEGNO_DEL_FINALE = (
    ("prima-nota", "Due cose che non si sono mai conosciute"),
    ("vivi", "Rotta ripresa. Carico: nessuno."),
    ("stiva-piena", "Destinazione: Magazzino Quattro."),
    ("doppio-fondo", "Nient'altro da dichiarare."),
    ("mani-vuote", "Nessun evento da registrare."),
)


def finale_dal_testo(testo, esito):
    """Il finale che il gioco ha scritto: la morte è «Due lettere», gli altri hanno la loro frase."""
    if esito == "persa":
        return "due-lettere"
    testo = testo.replace("’", "'")
    return next((nome for nome, segno in SEGNO_DEL_FINALE if segno in testo), None)


def segni_dei_finali():
    """Le frasi qui sopra sono ancora in finali.fav, ognuna nei finali che deve riconoscere."""
    with open(os.path.join(RADICE, "relitto-silente", "finali.fav"), encoding="utf-8") as f:
        regole = [r for r in f.read().splitlines() if ": vinci " in r]
    problemi = []
    for nome, segno in SEGNO_DEL_FINALE:
        quante = sum(segno in r for r in regole)
        # la riga del registro di «Vivi» chiude anche «La prima nota»
        attese = 2 if nome == "vivi" else 1
        if quante != attese:
            problemi.append(f"la frase di «{nome}» («{segno}») è in {quante} finali di finali.fav, attesi {attese}")
    return problemi


# Gli eventi che scattano per passaggio di stato, per comando o per segno a sorte,
# più quelli che il ponte ricava da sé (stanza, aria, soglie, contatori, dialogo).
DERIVATI = ("inizio", "stanza", "boccaporto", "rientro", "discesa", "groviglio_prende", "casco_tolto", "voci", "racconto",
            "dialogo", "dialogo_fine", "nodo", "chiave", "eco", "risonanza", "traccia", "taglio",
            "risuonata", "matrice", "traduzione_completa", "aria", "ambra", "ipossia", "protezione",
            "protezione_fine", "protezione_fuga", "attrezzo", "finale", "ripresa")

# I rami: (nome, il percorso da cui partire, fin dove giocarlo, i comandi, gli eventi attesi).
RAMI = (
    ("la radio", "tutto.txt", lambda m: m.variabili.get("aggancio") == "fatto", ["ascolta la radio"], ["radio"]),
    ("la voce dei nomi ascoltata", "vivi.txt",
     lambda m: m.posizione_giocatore == "gola di mezzo" and m.variabili.get("fuga") == "iniziata",
     ["ascolta la voce"], ["voce_ascoltata"]),
    ("la caviglia e lo strappo", "vivi.txt",
     lambda m: m.posizione_giocatore == "sala delle teche" and m.variabili.get("fuga") == "iniziata",
     ["su"], ["groviglio_prende"]),
    ("il reattore toccato", "tutto.txt", lambda m: m.posizione_giocatore == "sala macchine",
     ["tocca il reattore"], ["reattore_toccato"]),
    ("il risuonatore toccato", "tutto.txt", lambda m: m.posizione_giocatore == "vestibolo delle gole",
     ["tocca il risuonatore"], ["risuonatore_toccato"]),
    ("il bengala nelle teche", "tutto.txt",
     lambda m: m.posizione_giocatore == "sala delle teche" and "bengala" in m.inventario,
     ["accendi il bengala", "aspetta", "aspetta", "aspetta"], ["bengala_acceso", "bengala_spento"]),
    # nessun percorso entra nell'arca della memoria prima dell'energia: ci si va dal corridoio
    ("l'archivio forzato", "tutto.txt",
     lambda m: m.posizione_giocatore == "corridoio principale" and m.variabili.get("energia") == "assente",
     ["nord", "ovest", "nord", "usa la taglierina sul terminale"], ["archivio_forzato"]),
    # ANNULLA dopo la morte: per il suono la partita riprende, come da un caricamento (revisione 25, G2)
    ("annullare un finale", "due-lettere.txt", lambda m: m.stato_partita != "in_corso", ["annulla"], ["ripresa"]),
)


def _nomi_della_tabella():
    nomi = {n for n, *_ in ponte._PASSAGGI} | set(ponte._PER_COMANDO.values()) | set(ponte.SEGNI_A_SORTE)
    return nomi | set(DERIVATI)


# le righe dei .fav con le virgolette e senza parole del racconto: gli altri nomi delle cose, i comandi, gli altri file, il
# titolo e l'autore; e il prologo, che è di L.V.
SENZA_RACCONTO = re.compile(r'.+ si chiama anche "|"[^"]+" è (?:un comando|come )|Il dialogo .+ comincia con "|Includi "|'
                            r'(?:Il titolo|L\'autore|Il prologo) è "')


def righe_che_il_copione_non_vede(copione_william):
    """Le righe dei .fav che portano parole a schermo e che lo strumento del copione di William non riconosce."""
    problemi = []
    capitoli = {f for f, _, _ in copione_william.CAPITOLI}
    for f in sorted(os.listdir(copione_william.STORIA)):
        if not f.endswith(".fav"):
            continue
        if f not in capitoli:
            problemi.append(f"{f} non è fra i capitoli del copione di William (CAPITOLI in copione_william.py)")
        with open(os.path.join(copione_william.STORIA, f), encoding="utf-8") as o:
            for n, r in enumerate(o.read().split("\n"), 1):
                r = r.strip()
                if '"' in r and not r.startswith("#") and not SENZA_RACCONTO.match(r) and not copione_william.classifica(r):
                    problemi.append(f"{f}:{n}: il copione di William non vede questa riga: {r[:90]}…")
    return problemi


def racconto():
    """La voce di William (documento 41): il copione è stato fatto sul gioco di adesso (se i .fav cambiano, le sigle
    possono spostarsi: si rifanno il copione e le prese); il ponte conosce soltanto prese che hanno il loro file; la
    plancia del primo turno è la presa SM-001."""
    problemi = []
    sys.path.insert(0, os.path.join(RADICE, "strumenti", "audio"))
    import copione_william
    impronta = hashlib.sha256("".join(open(os.path.join(copione_william.STORIA, f), encoding="utf-8").read()
                                      for f, _, _ in copione_william.CAPITOLI).encode()).hexdigest()
    copione = json.load(open(os.path.join(RADICE, "doppiaggio", "william", "copione.json"), encoding="utf-8"))
    tabella = json.load(open(os.path.join(RADICE, "app", "src", "motore", "racconto.json"), encoding="utf-8"))
    if copione["impronta_fav"] != impronta:
        problemi.append("il copione di William non è del gioco di adesso: python strumenti/audio/copione_william.py, "
                        "poi python strumenti/audio/voce_william.py")
    if tabella.get("impronta_fav") != copione["impronta_fav"]:
        problemi.append("le prese di William non sono del copione di adesso: python strumenti/audio/voce_william.py")
    # ogni riga dei .fav con parole a schermo arriva nel copione (revisione 44, VOC-2): quelle che lo strumento non sapeva
    # leggere le saltava in silenzio, e cinquantotto parole di William non erano mai arrivate a Leonardo
    problemi += righe_che_il_copione_non_vede(copione_william)
    # nessuna presa di William è una frase che l'Anziano dice già con la sua voce (18 dicembre 2026: tre rami «[se …]»
    # in mezzo alle sue virgolette erano finiti nel copione: PO-037b, PO-038b, PO-058)
    sue = [" " + " ".join(p) + " " for p in ponte._VOCI_ANZIANO_PAROLE.values()]
    for z in (z for cap in copione["capitoli"] for b in cap["blocchi"] for p in b["prese"] for z in p["pezzi"]
              if p["tipo"] == "battuta" and z.get("william")):
        w = ponte._parole(z["william"])
        if len(w) > 3 and any(" " + " ".join(w) + " " in voce for voce in sue):
            problemi.append(f"{z['id']} è una frase dell'Anziano, non di William: «{z['william']}»")
    cartella = os.path.join(RADICE, "audio", "musica-ia", "WI")
    # una presa divisa (la voce di servizio in mezzo) suona con le sue parti: sono quelle a dover avere il file
    senza = sorted({f for z in tabella["pezzi"] for f in z.get("file_parti", [z["file"]])
                    if not os.path.isfile(os.path.join(cartella, f"WI-{f}.mp3"))})
    if senza:
        problemi.append(f"prese senza file: {', '.join(senza)}")
    # una presa dice le parole che si leggono (revisione 44, VOC-1): se una frase già registrata cambia, la sua presa esce
    # dal gioco. Senza questa riga bastava rifare copione e tabella, e William avrebbe detto la frase vecchia
    import parole_delle_prese as parole_prese
    ricordi, adesso = parole_prese.leggi(), parole_prese.testi(copione, anche_uguali=True)
    prese = json.load(open(os.path.join(cartella, "prese.json"), encoding="utf-8"))
    smemorate = sorted(s for s, p in prese.items() if ricordi.get(s, {}).get("sorgente") != p["sorgente"])
    if smemorate:
        problemi.append(f"prese senza le loro parole (parole.json): {', '.join(smemorate)}")
    for z in tabella["pezzi"]:
        ricordo = ricordi.get(z["file"])
        if ricordo and parole_prese.parole(ricordo["testo"]) != parole_prese.parole(adesso.get(z["id"], "")):
            dice, si_legge = parole_prese.dove_cambia(ricordo["testo"], adesso.get(z["id"], ""))
            problemi.append(f"{z['file']} dice «{dice}», e in {z['id']} si legge «{si_legge}»: "
                            "python strumenti/audio/voce_william.py")
    # e lo strumento lo sa fare: una frase cambiata esce, una virgola no, un file nuovo porta le parole di oggi, una sigla
    # sparita e tornata con altre parole non si riprende la presa di prima
    vecchi = {"A": {"sorgente": "a", "testo": "Prima bisogna aprirla."}, "B": {"sorgente": "b", "testo": "Ho trovato una cosa."},
              "C": {"sorgente": "c", "testo": "La voce di prima."}, "D": {"sorgente": "d", "testo": "Una frase tolta."}}
    oggi = {"A": "Prima la porta va aperta.", "B": "Ho trovato, una cosa!", "C": "La voce nuova."}
    nuovi, cambiate = parole_prese.confronta({"A": "a", "B": "b", "C": "c2"}, vecchi, oggi, {"d"})
    poi, tornate = parole_prese.confronta({"A": "a", "D": "d"}, nuovi, {"A": "Prima bisogna aprirla.", "D": "Un'altra frase."})
    if (set(cambiate), nuovi.get("C", {}).get("testo"), nuovi.get("D"), set(tornate)) != ({"A"}, "La voce nuova.", vecchi["D"], {"D"}):
        problemi.append(f"la guardia sulle prese non riconosce una frase cambiata ({cambiate}, {nuovi}, {tornate})")
    ponte.rel_avvia(1)
    primo = json.loads(ponte.rel_avvia(1))
    dette = [s for e in primo["suono"]["eventi"] if e["evento"] == "racconto" for s in e["prese"]]
    if any(z["file"] == "SM-001" for z in tabella["pezzi"]) and dette != ["SM-001"]:
        problemi.append(f"all'inizio William dovrebbe raccontare la plancia (SM-001), e dice {dette}")
    # la scansione lunga (documento 41, §5; l'autore, 24 novembre 2026: «va sistemato»): William, il computer di
    # bordo, William, il computer, William. La presa è divisa in tre parti, e ognuna sa dopo quante parti della voce
    # di servizio entra
    if any(z["id"] == "SM-030" and z.get("file_parti") for z in tabella["pezzi"]):
        scansione = json.loads(ponte.rel_comando("analizza la nave aliena"))["suono"]["eventi"]
        w = next((e for e in scansione if e["evento"] == "racconto"), {})
        voci = [b for e in scansione if e["evento"] == "voci" for b in e["battute"]]
        atteso = {"prese": ["SM-030-p1"], "poi": ["SM-030-p2", "SM-030-p3"], "dopo_nave": [1, 2]}
        if {k: w.get(k) for k in atteso} != atteso or [b[:5] for b in voci] != ["SV-11", "SV-04", "SV-17"]:
            problemi.append(f"la scansione lunga: William e il computer non sono nell'ordine del testo ({w}, {voci})")
        ponte.rel_avvia(1)
    # il coro delle gole: la stessa cosa con due voci della nave in mezzo al racconto (documento 41, §5)
    if any(z["id"] == "IN-079" and z.get("file_parti") for z in tabella["pezzi"]):
        ponte.rel_avvia(1)
        coro = None
        for c in json.loads(ponte.rel_percorso(os.path.join(QUI, "tutto.txt")))["comandi"]:
            turno = json.loads(ponte.rel_comando(c))["suono"]["eventi"]
            if c == "sintonizza le gole" and any(e["evento"] == "voci" for e in turno):
                coro = turno
                break
        w = next((e for e in coro or [] if e["evento"] == "racconto"), {})
        voci = [b for e in coro or [] if e["evento"] == "voci" for b in e["battute"]]
        atteso = {"prese": ["IN-079-p1"], "poi": ["IN-079-p2", "IN-079-p3"], "dopo_nave": [1, 2]}
        if {k: w.get(k) for k in atteso} != atteso or [b[:6] for b in voci] != ["NV-12c", "NV-03b"]:
            problemi.append(f"il coro delle gole: William e le voci non sono nell'ordine del testo ({w}, {voci})")
        ponte.rel_avvia(1)
    return problemi


def colloquio():
    """Il colloquio con l'Anziano (documento 41, §5; 23 dicembre 2026). La sua registrazione si ferma dove William
    racconta in mezzo: i punti stanno nel motore (`TAGLI_AN` in musica_file.rs), e devono essere tanti quanti ne ha il
    testo, battuta per battuta. La tuta che legge l'aria viene sempre prima di lui (il motore conta su questo).
    William non dice mai parole che nel dialogo sono di un altro."""
    problemi = []
    rs = open(os.path.join(RADICE, "app", "src-tauri", "src", "mondo", "musica_file.rs"), encoding="utf-8").read()
    nomi = dict(re.findall(r'\(Pezzo::(\w+), "AN-\d\d-([\w-]+)\.mp3"\)', rs))
    tagli = {nomi.get(p): len(t.split(",")) for p, t in re.findall(r"\(Pezzo::(\w+), &\[([\d., ]+)\]\)", rs)}
    viste = set()
    for nodo in ponte._base.dialogo_nodi.values():
        for battuta in [nodo.battuta] + [t for _, t in nodo.battute_condizionali]:
            pezzi = re.split(r"(\[se [^\]]*\].*?\[fine\])", battuta, flags=re.S)
            for scelta in itertools.product((False, True), repeat=sum(x.startswith("[se ") for x in pezzi)):
                si = iter(scelta)
                testo = "".join((re.sub(r"^\[se [^\]]*\]|\[fine\]$", "", x) if next(si) else "") if x.startswith("[se ") else x
                                for x in pezzi).replace("[aria]", "34")
                virgolette = [m.span() for m in re.finditer(r"«[^»]*»", testo)]
                sopra = [f for d, f in ponte._racconto_dove(testo, True) if any(a <= d < b for a, b in virgolette)]
                if sopra:
                    problemi.append(f"William dice {', '.join(sopra)} con le parole di un altro: «{testo[:60]}…»")
                dette = ponte._parole(ponte._parole_dette(testo))
                voce = next((n for n, p in ponte._VOCI_ANZIANO_PAROLE.items() if p == dette), None)
                if voce is None:
                    continue
                viste.add(voce)
                if len(virgolette) - 1 != tagli.get(voce, 0):
                    problemi.append(f"«{voce}»: l'Anziano lascia il posto a William {len(virgolette) - 1} volte nel testo, "
                                    f"{tagli.get(voce, 0)} nel motore (TAGLI_AN)")
                if any(d > virgolette[0][0] for d, _ in ponte._voci_nave_dove(testo)):
                    problemi.append(f"«{voce}»: la voce di servizio parla dopo l'Anziano, e il motore non lo sa fare")
    if set(tagli) - viste:
        problemi.append(f"tagli di battute che il gioco non ha: {', '.join(map(str, set(tagli) - viste))}")
    # il congedo giocato: William, la tuta, William, l'Anziano, William, l'Anziano, William, l'Anziano
    ponte.rel_avvia(1)
    for c in json.loads(ponte.rel_percorso(os.path.join(QUI, "anziano-in-ascolto.txt")))["comandi"]:
        eventi = json.loads(ponte.rel_comando(c))["suono"]["eventi"]
        if any(e["evento"] == "nodo" and e.get("nodo") == "congedo" for e in eventi):
            break
    w = next((e for e in eventi if e["evento"] == "racconto"), {})
    atteso = {"prese": ["PO-079-p1"], "poi": ["PO-079-p2", "PO-079-p3", "PO-079-p4"], "dopo_nave": [1, 1, 1], "dopo_anziano": [0, 1, 2]}
    if {k: w.get(k) for k in atteso} != atteso or "congedo-ascolto" not in [e.get("voce") for e in eventi]:
        problemi.append(f"il congedo: William, la tuta e l'Anziano non sono nell'ordine del testo ({w})")
    ponte.rel_avvia(1)
    return problemi


def il_ponte_e_il_motore():
    """Le tre cose che il ponte legge dal motore con un valore di ripiego (revisione 37, L40): se Favella1 cambiasse
    loro il nome, l'atto, la mappa e gli appunti si guasterebbero in silenzio. E le due correzioni del suono: la
    presa del groviglio soltanto quando il gioco la racconta, le note d'allarme anche se la fuga comincia con
    l'aria già sotto il 30. E l'aria che costa un comando, che il ponte legge nel mezzo di un turno del motore."""
    problemi = []
    ponte.rel_avvia(1)
    m = ponte._mondo
    for nome in ("stanze_visitate", "_in_conferma", "_ambiguita"):
        if not hasattr(m, nome):
            problemi.append(f"il motore non ha più «{nome}», che il ponte legge")
    # gli stati veri di una partita appena cominciata, con sopra quello che serve alla scena
    base = dict(ponte._suono_stati(), stanza="sala delle teche", minaccia="vicina", fuga="lontana", protezione=False, aria=50)
    su = dict(base, stanza="gola di mezzo", minaccia="lontana")
    nomi = lambda prima, dopo, testo: [e["evento"] for e in ponte._rileva(prima, dopo, None, [{"tipo": "testo", "testo": testo}])]
    if "groviglio_prende" in nomi(base, su, "Risalgo la gola."):
        problemi.append("chi risale da solo con il groviglio vicino sente la presa")
    if "groviglio_prende" not in nomi(base, dict(su, aria=42), "Un filamento mi trova il fianco, dove la tuta scalda di più."):
        problemi.append("la presa del groviglio non manda più il suo suono")
    quieta = dict(base, stanza="santuario centrale", minaccia="lontana", aria=24, protezione=True)
    if "protezione_fuga" not in nomi(quieta, dict(quieta, fuga="iniziata", protezione=False), "Apro gli occhi."):
        problemi.append("la fuga che comincia con l'aria sotto il 30 non manda le note d'allarme")
    in_fuga = dict(quieta, fuga="iniziata", protezione=False, aria=33)
    if "protezione_fuga" not in nomi(in_fuga, dict(in_fuga, aria=29), "Scendo."):
        problemi.append("nella fuga l'aria che scende sotto il 30 non manda le note d'allarme")
    if "protezione_fuga" in nomi(dict(in_fuga, aria=29), dict(in_fuga, aria=25), "Scendo."):
        problemi.append("le note d'allarme della fuga si ripetono a ogni turno")
    # il canto del primo contatto (revisione 37, M13): il ponte dice se il colloquio con l'Anziano è il primo della
    # partita. La prima volta sì; chiusa la conversazione e riaperta, no
    ponte.rel_avvia(1)
    aperture = []
    for c in (r for r in open(os.path.join(QUI, "vivi.txt"), encoding="utf-8").read().splitlines() if r.strip() and not r.startswith("#")):
        t = json.loads(ponte.rel_comando(c))
        aperture += [e.get("primo") for e in t["suono"]["eventi"] if e["evento"] == "dialogo" and e.get("con") == "anziano"]
        if c == "parla con l'anziano":
            ponte.rel_comando("esci")
            t = json.loads(ponte.rel_comando("parla con l'anziano"))
            aperture += [e.get("primo") for e in t["suono"]["eventi"] if e["evento"] == "dialogo" and e.get("con") == "anziano"]
            break
    if aperture != [True, False]:
        problemi.append(f"il primo colloquio con l'Anziano e il secondo dovrebbero dire primo = sì e no, e dicono {aperture}")
    # l'aria del comando, senza quella del turno che passa (D16; revisione 44): se il motore cambiasse nome o strada alla
    # funzione dove il ponte la legge, le note sui pulsanti tornerebbero a mentire. Al terzo strattone il risuonatore si
    # stacca: due d'aria li toglie il comando, uno il risuonatore, che da quel momento è in mano
    ponte.rel_avvia(1)
    strattoni, aria = [], ponte._mondo.variabili["aria"]
    for c in json.loads(ponte.rel_percorso(os.path.join(QUI, "prova-atti-I-II.txt")))["comandi"]:
        comando = json.loads(ponte.rel_comando(c))["comando"]
        ora = ponte._mondo.variabili["aria"]
        if c == "stacca il risuonatore":
            strattoni.append((comando["aria"], ora - aria, comando["ancora"]))
        elif strattoni:
            break
        aria = ora
    if strattoni != [(-2, -2, True), (-2, -2, True), (-2, -3, False)]:
        problemi.append(f"i tre strattoni al risuonatore: l'aria del comando, quella del turno e «costa ancora» sono {strattoni}")
    return problemi


def suoni_che_seguono_lo_stato():
    """I suoni partono da quello che succede, non dal comando (revisione 44, PON-6 e PON-7): la cella posata per terra, la
    radio senza nessuno a tiro, la scatola nera che ha già parlato, l'attrezzo che William non ha, o che non usa."""
    problemi = []

    def fino(percorso, dove):
        ponte.rel_avvia(1)
        for c in json.loads(ponte.rel_percorso(os.path.join(QUI, percorso)))["comandi"]:
            if dove(ponte._mondo, c):
                return
            ponte.rel_comando(c)
        problemi.append(f"il percorso {percorso} non passa più da dove serve: la prova non parte")

    def prova(comando, *attesi):
        eventi = json.loads(ponte.rel_comando(comando))["suono"]["eventi"]
        mandati = [e["attrezzo"] if e["evento"] == "attrezzo" else e["evento"] for e in eventi]
        guardati = {"multiscanner", "matrice", "sintonizzatore", "taglierina", "radio", "scatola_nera", "cella", "tacche", "groviglio_prende"}
        if sorted(set(mandati) & guardati) != sorted(attesi):
            problemi.append(f"«{comando}» manda {sorted(set(mandati) & guardati)}, attesi {sorted(attesi)}")

    ponte.rel_avvia(1)                                          # sulla plancia, senza la tuta
    for c in ("analizza la radio", "traduci la radio", "sintonizza la radio", "taglia la radio", "ascolta la radio",
              "analizza il pippo", "analizza la nave aliena"):
        prova(c)
    fino("tutto.txt", lambda m, c: m.posizione_giocatore == "stiva")
    prova("prendi la cella")
    prova("posa la cella")
    fino("tutto.txt", lambda m, c: c == "usa la cella di riserva")
    prova("usa la cella di riserva", "cella")
    fino("prova-atti-I-II.txt", lambda m, c: c == "stacca il risuonatore")
    prova("analizza le gole", "multiscanner")
    prova("traduci le gole", "matrice")
    prova("sintonizza le gole")                                 # «Mi serve il Sintonizzatore»
    prova("incidi le gole")                                     # «Sollevo la taglierina, poi mi fermo»
    prova("stacca il risuonatore", "taglierina")
    ponte.rel_comando("posa la taglierina")
    prova("stacca il risuonatore")                              # «A mani nude non viene»
    fino("tutto.txt", lambda m, c: m.posizione_giocatore == "serra morente")
    prova("usa la taglierina sulla teca", "taglierina")         # «Il campo di stasi respinge il getto»
    prova("firma la placca", "tacche", "taglierina")
    prova("incidi la placca")                                   # «C'era spazio per un segno solo»
    prova("ascolta la scatola nera", "scatola_nera")
    prova("ascolta la scatola nera")
    for strappo, attesi in (("strappa il groviglio", ()), ("taglia il groviglio", ("taglierina",))):
        # («vivi»: in «tutto» la luce del Navarca apre la strada, e il groviglio non tiene nessuno)
        fino("vivi.txt", lambda m, c: m.posizione_giocatore == "sala delle teche" and m.variabili.get("fuga") == "iniziata")
        if "taglierina" in ponte._mondo.inventario or not attesi:
            prova(strappo, "groviglio_prende", *attesi)
        else:
            problemi.append("«vivi» arriva alla fuga senza la taglierina: il taglio della fibra non è provato")
    # il getto si sente quando taglia, anche se dopo è tutto come prima; quando William ci ripensa no (blocco 4)
    fino("vivi.txt", lambda m, c: c == "apri la porta interna")
    prova("taglia la porta interna", "taglierina") if "aperto" not in ponte._mondo.trova_oggetto("porta interna").proprieta else None
    fino("vivi.txt", lambda m, c: m.posizione_giocatore == "sala delle teche")
    prova("taglia il groviglio", "taglierina")
    prova("usa la taglierina con il nodo di fibre", "taglierina")
    prova("taglia le teche fredde")                             # «Qui non c'è niente che valga un taglio»
    fino("vivi.txt", lambda m, c: c == "usa il seme sulla grande porta")
    prova("taglia la grande porta", "taglierina")
    prova("usa la taglierina con le capsule")
    # le parole che dicono al ponte che cosa è successo ci sono ancora
    storia = "".join(open(f, encoding="utf-8").read() for f in glob.glob(os.path.join(os.path.dirname(STORIA), "*.fav")))
    for p in (*ponte.PRESE_DEL_GROVIGLIO, *ponte.TAGLI_SENZA_SEGNO):
        if p not in storia:
            problemi.append(f"«{p}» non c'è più nei .fav: la presa del groviglio, o il taglio, non manda il suo suono")
    return problemi


def frasi_di_stato():
    """Le risposte che seguono lo stato della partita (revisione 37, L35; applicate il 25 novembre 2026 con il sì
    dell'autore). Nessun percorso ci passa da solo: qui si gioca un percorso fino al punto giusto e si prova la
    frase, prima e dopo. Dove serve una cosa che il percorso non ha addosso (il risuonatore davanti alla culla, il
    Sintonizzatore lasciato indietro) la si mette o la si toglie dall'inventario del motore, per la sola prova."""
    problemi = []

    def comandi(nome):
        with open(os.path.join(QUI, nome), encoding="utf-8") as f:
            return [r for r in f.read().splitlines() if r.strip() and not r.startswith("#")]

    def dice(comando):
        t = json.loads(ponte.rel_comando(comando))
        return t, " ".join(str(e.get("testo", "")) for e in t["eventi"] if isinstance(e, dict))

    def scelte(t):
        return [s.get("etichetta") for s in t["pulsanti"].get("scelte", [])]

    def fino_a(nome, fermati, compreso=True):
        ponte.rel_avvia(1)
        for c in comandi(nome):
            if c == fermati and not compreso:
                return True
            ponte.rel_comando(c)
            if c == fermati:
                return True
        problemi.append(f"il percorso {nome} non ha più il comando «{fermati}»: la prova delle frasi di stato non parte")
        return False

    def addosso(cosa, si):
        m = ponte._mondo
        tipo = type(m.inventario)
        m.inventario = tipo(list(m.inventario) + [cosa]) if si else tipo(x for x in m.inventario if x != cosa)

    # il bassorilievo, prima e dopo la riga di William
    if fino_a("tutto.txt", "traduci il bassorilievo"):
        _, prima = dice("esamina il bassorilievo")
        dice("incidi il bassorilievo")
        _, dopo = dice("esamina il bassorilievo")
        if "resta un palmo di pietra nuda" not in prima or "c'è la mia" in prima:
            problemi.append("il bassorilievo non ancora inciso non dice più «resta un palmo di pietra nuda»")
        if "c'è la mia: storta, accanto alla loro precisione." not in dopo or "pietra nuda" in dopo:
            problemi.append("il bassorilievo inciso non dice «c'è la mia: storta, accanto alla loro precisione.»")

    # la voce del piccolo: la domanda, il coro che la copre con il risuonatore addosso, e dopo la risposta vera
    if fino_a("tutto.txt", "sintonizza la culla"):
        _, eco = dice("esamina l'eco")
        if "Fa sempre la stessa domanda." not in eco:
            problemi.append("la voce del piccolo, prima della risposta, non dice più «Fa sempre la stessa domanda.»")
        addosso("risuonatore", True)
        t, coro = dice("parla con l'eco")
        risposte = {"Perché siete arrivati.", "Non lo so.", "[Resta in silenzio.]"} & set(scelte(t))
        if "il coro intero copre ogni eco" not in coro or risposte or "Lascia stare." not in scelte(t):
            problemi.append(f"con il risuonatore addosso la voce del piccolo si lascia interrogare (risposte: {scelte(t)})")
        addosso("risuonatore", False)
    if fino_a("tutto.txt", "Perché siete arrivati."):
        t, _ = dice("Lascia stare.")
        if t["stato"].get("dialogo"):
            dice("esci")
        _, eco = dice("esamina l'eco")
        if "La domanda non ricomincia più." not in eco or "Fa sempre la stessa domanda." in eco:
            problemi.append("la voce del piccolo, avuta la risposta vera, fa ancora «sempre la stessa domanda»")

    # il sostegno tradotto con la matrice sotto il 18: la frase, e nessun punto d'aria
    if fino_a("vivi.txt", "parla con l'anziano", compreso=False):
        t, _ = dice("guarda")
        matrice, aria = t["suono"]["stati"].get("traduzione"), t["stato"].get("aria")
        t, sostegno = dice("traduci il sostegno")
        if not isinstance(matrice, (int, float)) or matrice >= 18:
            problemi.append(f"«vivi» arriva al santuario con la matrice a {matrice}: il sostegno sotto il 18 non è più provato")
        elif "La matrice ne riconosce la forma, non il senso." not in sostegno or t["stato"].get("aria") != aria:
            problemi.append(f"il sostegno tradotto con la matrice a {matrice} costa aria ({aria} → {t['stato'].get('aria')}) o dice altro")

    # «[Accendi il Sintonizzatore.]» davanti all'Anziano: solo a chi il Sintonizzatore ce l'ha
    ponte.rel_avvia(1)
    t = None
    for c in comandi("tutto.txt"):
        if c == "[Accendi il Sintonizzatore.]":
            break
        t = json.loads(ponte.rel_comando(c))
    if t is None or "[Accendi il Sintonizzatore.]" not in scelte(t):
        problemi.append("«tutto» non arriva più alla risposta «[Accendi il Sintonizzatore.]»")
    else:
        addosso("sintonizzatore", False)
        senza = scelte(json.loads(ponte.rel_riprendi())["turno"])
        if "[Accendi il Sintonizzatore.]" in senza or not senza:
            problemi.append(f"senza il Sintonizzatore addosso l'Anziano offre ancora di accenderlo ({senza})")

    # la cella di riserva usata nella fuga: la cifra torna, ma nessuno aveva tolto il faro
    ponte.rel_avvia(1)
    cella = None
    for c in comandi("stiva-al-limite.txt"):
        s = json.loads(ponte.rel_comando(c))["suono"]["stati"]
        if s.get("fuga") == "iniziata" and (s.get("aria") or 100) < 30 and s.get("cella"):
            _, cella = dice("usa la cella di riserva")
            break
    if cella is None:
        problemi.append("«stiva-al-limite» non ha più un turno della fuga con l'aria sotto il 30 e la cella da usare")
    elif "La cifra torna sopra il rosso" not in cella or "La tuta riapre i canali secondari" in cella:
        problemi.append("la cella usata nella fuga restituisce un faro che nessuno aveva tolto, o non dice la cifra")

    # la teca aperta, prima e dopo aver preso il seme (verifica generale, 9 dicembre 2026; l'autore: «ok correggi»):
    # con il seme in mano il seme non fluttua più sopra il piedistallo, e William dice la presa VI-036
    if fino_a("vivi.txt", "usa la tavoletta sulla teca"):
        _, prima = dice("esamina la teca")
        dice("prendi il seme")
        _, dopo = dice("esamina la teca")
        if "sopra, il seme fluttua libero" not in prima:
            problemi.append("la teca appena aperta non dice più che il seme fluttua libero sopra il piedistallo")
        if "Della teca restano il piedistallo e un velo di pulviscolo spento." not in dopo or "fluttua libero" in dopo:
            problemi.append("con il seme in mano la teca dice ancora che il seme fluttua libero")

    # il seme dentro la teca chiusa (verifica generale, 9 dicembre 2026; l'autore, il 10: «correggi»): «prendi il seme»
    # rispondeva «Non vedo 'il seme' qui.», perché il seme entrava nella serra solo all'apertura; ora c'è dall'inizio,
    # e William dice la presa VI-044, finché la teca non si apre
    if fino_a("vivi.txt", "usa la tavoletta sulla teca", compreso=False):
        t, chiusa = dice("prendi il seme")
        prese = [s for e in t["suono"]["eventi"] if e["evento"] == "racconto" for s in e["prese"]]
        if "È dentro la teca, sospeso nel suo campo di stasi." not in chiusa or "VI-044" not in prese:
            problemi.append("«prendi il seme» davanti alla teca chiusa non dice più che il seme è dentro la teca (VI-044)")
        if "seme" in ponte._mondo.inventario:
            problemi.append("«prendi il seme» davanti alla teca chiusa mette il seme in mano")

    # la tuta (verifica generale, 9 dicembre 2026; l'autore, il 10: «Ti confermo che puoi correggere»): «togli la tuta»
    # diceva «Mi serve addosso» anche con la tuta ancora sulla rastrelliera, e «ricarica la tuta» diceva «Il generatore
    # è morto» ovunque, anche sulla Santa Maria; ora il generatore lo nomina solo nel laboratorio, a energia spenta
    if fino_a("vivi.txt", "prendi la tuta", compreso=False):
        _, togli = dice("togli la tuta")
        _, ricarica = dice("ricarica la tuta")
        if "Mi serve addosso" in togli:
            problemi.append("«togli la tuta» con la tuta sulla rastrelliera dice ancora «Mi serve addosso»")
        if "Servirebbe una presa, e corrente." not in ricarica or "generatore" in ricarica:
            problemi.append("«ricarica la tuta» sulla Santa Maria non dice più che servirebbe una presa, o nomina il generatore")
    if fino_a("vivi.txt", "indossa la tuta"):
        _, togli = dice("togli la tuta")
        if "Adesso no. Mi serve addosso." not in togli:
            problemi.append("«togli la tuta» con la tuta addosso non dice più «Adesso no. Mi serve addosso.»")
    if fino_a("vivi.txt", "usa il cristallo sul generatore", compreso=False):
        _, ricarica = dice("ricarica la tuta")
        if "Il generatore è morto." not in ricarica:
            problemi.append("«ricarica la tuta» nel laboratorio a energia spenta non dice più che il generatore è morto")

    # la voce dei nomi ascoltata di nuovo nella fuga (verifica generale, 9 dicembre 2026; l'autore, il 10: «Vai»):
    # ripeteva tutto il racconto e toglieva 6 d'aria ogni volta; ora, dopo che ha finito (FU-035) o dopo che ha
    # taciuto (FU-036), una riga breve, e l'aria scende solo del turno
    def nella_gola_in_fuga():
        ponte.rel_avvia(1)
        for c in comandi("vivi.txt"):
            _, testo = dice(c)
            if "Nella cuffia torna la voce dei nomi" in testo or "Nella cuffia entra una voce bassa" in testo:
                return True
        problemi.append("«vivi» non passa più dalla gola di mezzo nella fuga: la prova della voce dei nomi non parte")
        return False

    aria = lambda: ponte._suono_stati()["aria"]
    if nella_gola_in_fuga():
        _, prima = dice("ascolta la voce")
        a = aria()
        _, ancora = dice("ascolta la voce")
        if "Mi fermo. Lascio che la voce vada avanti" not in prima:
            problemi.append("la voce dei nomi, ascoltata la prima volta nella fuga, non dice più il racconto intero")
        if "L'elenco è finito." not in ancora or "Mi fermo." in ancora or a - aria() >= 6:
            problemi.append("la voce dei nomi, ascoltata una seconda volta, ripete il racconto o toglie ancora aria")
    if nella_gola_in_fuga():
        dice("su")
        dice("giù")
        _, tace = dice("ascolta la voce")
        if "La voce non riprende: si è fermata a metà di un nome." not in tace or "Mi fermo." in tace:
            problemi.append("la voce dei nomi, ascoltata dopo che ha taciuto, ripete il racconto")

    # l'apertura accanto al sostegno, nella fuga (verifica generale, 9 dicembre 2026; l'autore, il 10: «Sì, falla»):
    # «entra nella gola» rispondeva «Non vedo 'gola' qui.», perché la regola voleva «il buio» dell'anticamera; ora
    # l'apertura compare all'inizio della fuga, porta giù come «giù», e «esamina la gola» dice FU-037
    def all_inizio_della_fuga():
        ponte.rel_avvia(1)
        for c in comandi("vivi.txt"):
            _, testo = dice(c)
            if "La nave trema. Sotto i miei piedi" in testo:
                return True
        problemi.append("«vivi» non arriva più all'inizio della fuga: la prova dell'apertura non parte")
        return False

    for comando in ("entra nella gola", "entra nell'apertura", "scendi nella gola"):
        if all_inizio_della_fuga():
            _, scende = dice(comando)
            if "Mi calo nell'apertura accanto al sostegno" not in scende or ponte._mondo.posizione_giocatore != "gola del ritorno":
                problemi.append(f"«{comando}» all'inizio della fuga non porta più giù dal santuario")
    if all_inizio_della_fuga():
        _, guarda = dice("esamina la gola")      # FU-037 non è ancora registrata: si guarda il testo
        if "Accanto al sostegno il pavimento si è aperto su una gola che scende, ripida e nera." not in guarda:
            problemi.append("«esamina la gola» all'inizio della fuga non dice più la sua frase (FU-037)")

    # la domanda sul piccolo anche a chi non ha risposto all'eco (verifica generale, 9 dicembre 2026; l'autore, il
    # 10: «Sì, falla»): le due scelte del nodo «salto» volevano «la risposta non è nessuna», e la battuta di base
    # del nodo «piccolo», con la sua voce registrata (AN-18), non si sentiva mai; «vivi» non risponde all'eco
    if fino_a("vivi.txt", "Chi eravate?"):
        t = json.loads(ponte.rel_comando("guarda"))
        if "Perché la nave si è fermata?" not in scelte(t):
            problemi.append("al nodo «salto», chi non ha risposto all'eco non può più chiedere perché la nave si è fermata")
        else:
            t, piccolo = dice("Perché la nave si è fermata?")
            voci = [e.get("voce") for e in t["suono"]["eventi"] if e.get("evento") == "nodo"]
            if "arrivare voleva dire fermarsi" not in piccolo or "piccolo" not in voci:
                problemi.append("la battuta di base del nodo «piccolo» non si sente più, o senza la voce dell'Anziano (AN-18)")

    # I pezzi che nessun percorso attraversava (revisione 37, M26; prompt 31, «Da verificare», punto 2; provati il 10
    # dicembre 2026). Ognuno con il suo testo, la voce dell'Anziano dove parla lui e, se William è registrato, la sua
    # presa.
    def voci_anziano(t):
        return [e.get("voce") for e in t["suono"]["eventi"] if e.get("evento") == "nodo"]

    def prese_di(t):
        return [s for e in t["suono"]["eventi"] if e.get("evento") == "racconto" for s in e["prese"]]

    # il nodo «prezzo»: chi ha promesso il carico a Yusuf dice all'Anziano che è venuto a vendere (PO-043), e tutte e
    # due le risposte (PO-068, PO-069) portano al nodo «sangue»; la promessa resta con tutte e due
    for risposta, onesta in (("Mi serve per vivere.", "detta"), ("Non più.", "ritirata")):
        if fino_a("tutto.txt", "parla con l'anziano"):
            t, prezzo = dice("Sono venuto per vendervi.")
            if "«Lo so.»" not in prezzo or "prezzo" not in voci_anziano(t) or risposta not in scelte(t):
                problemi.append(f"«Sono venuto per vendervi.» non porta più al nodo «prezzo» (scelte: {scelte(t)})")
                break
            t, sangue = dice(risposta)
            if "Abbiamo seminato in un mondo scelto" not in sangue or "sangue" not in voci_anziano(t):
                problemi.append(f"al nodo «prezzo» «{risposta}» non porta più al nodo «sangue»")
            stati = ponte._mondo.variabili
            if (stati.get("promessa"), stati.get("onestà")) != ("carico", onesta):
                problemi.append(f"dopo «{risposta}» la promessa a Yusuf è {stati.get('promessa')} e l'onestà {stati.get('onestà')}, "
                                f"non carico e {onesta}")

    # il sonaglio mostrato all'Anziano (PO-070): «tutto» non lo porta fin lì, lo si mette in mano per la sola prova
    if fino_a("tutto.txt", "parla con l'anziano", compreso=False):
        addosso("sonaglio", True)
        dice("parla con l'anziano")
        t, _ = dice("Chi eravate?")
        if "[Mostra il sonaglio.]" not in scelte(t):
            problemi.append(f"con il sonaglio in mano, al nodo «salto» non si può più mostrarlo (scelte: {scelte(t)})")
        else:
            t, piccolo = dice("[Mostra il sonaglio.]")
            if "(Gli mostro il sonaglio." not in piccolo or not any(v.startswith("piccolo") for v in voci_anziano(t)):
                problemi.append("mostrato il sonaglio, l'Anziano non dice più il piccolo con il gesto davanti (PO-070)")

    # il ritorno dell'eco dello xeno-botanico: dopo la teca aperta il Sintonizzatore scende a un secondo strato
    # (EC-012, con la voce NV-05b), e la terza volta resta il residuo
    if fino_a("tutto.txt", "usa la tavoletta sulla teca", compreso=False):
        addosso("sintonizzatore", True)
        dice("sintonizza le piante")
        dice("usa la tavoletta sulla teca")
        t, ritorno = dice("sintonizza le piante")
        voci = [b for e in t["suono"]["eventi"] if e.get("evento") == "voci" for b in e["battute"]]
        if "torna sull'eco già nota" not in ritorno or not any(v.startswith("NV-05b") for v in voci):
            problemi.append(f"dopo la teca aperta l'eco delle piante non torna più al secondo strato (EC-012; voci {voci})")
        _, residuo = dice("sintonizza le piante")
        if "questa eco l'ho già sentita fino in fondo" not in residuo:
            problemi.append("la terza volta l'eco delle piante non dice più che è stata sentita fino in fondo")

    # il groviglio tagliato nella fuga (FU-017): con la taglierina si passa, e si è nella gola di mezzo
    ponte.rel_avvia(1)
    nella_sala = False
    for c in comandi("vivi.txt"):
        ponte.rel_comando(c)
        m = ponte._mondo
        if m.posizione_giocatore == "sala delle teche" and m.variabili.get("fuga") == "iniziata":
            nella_sala = "taglierina" in m.inventario
            break
    if not nella_sala:
        problemi.append("«vivi» non passa più dalla sala delle teche nella fuga con la taglierina: il groviglio tagliato non è provato")
    else:
        _, taglio = dice("taglia il groviglio")
        if "Accendo la taglierina e taglio la fibra" not in taglio or ponte._mondo.posizione_giocatore != "gola di mezzo":
            problemi.append("nella fuga «taglia il groviglio» non fa più passare nella gola di mezzo (FU-017)")

    # la firma sulla placca (VI-021), e dopo la placca con le due lettere di William (VI-011)
    ponte.rel_avvia(1)
    pronto = False
    for c in comandi("tutto.txt"):
        ponte.rel_comando(c)
        if ponte._mondo.posizione_giocatore == "serra morente" and "taglierina" in ponte._mondo.inventario:
            pronto = ponte._mondo.variabili.get("segno") == "assente"
            break
    if not pronto:
        problemi.append("«tutto» non arriva più alla serra con la taglierina e la placca ancora senza segno")
    else:
        t, firma = dice("firma la placca")
        if "incido le mie, W ed E" not in firma or "VI-021" not in prese_di(t):
            problemi.append("«firma la placca» non dice più la firma di William (VI-021)")
        t, placca = dice("esamina la placca")
        if "E accanto, storte, le mie due lettere." not in placca or "VI-011" not in prese_di(t):
            problemi.append("la placca firmata non dice più le due lettere di William (VI-011)")
        _, ancora = dice("firma la placca")
        if "C'era spazio per un segno solo, e l'ho fatto." not in ancora:
            problemi.append("la placca si lascia firmare due volte")
    ponte.rel_avvia(1)
    return problemi


def gioca(percorso, conta):
    """Gioca un percorso dal ponte; restituisce (problemi, eventi in ordine, finale, esito, il testo
    dell'ultimo turno)."""
    problemi, ordine, finale = [], [], None
    chiavi = None
    dati = json.loads(ponte.rel_percorso(percorso))
    turno = json.loads(ponte.rel_avvia(1))
    for cmd in [None] + dati["comandi"]:
        if cmd is not None:
            if turno["esito"] != "in_corso":
                break
            turno = json.loads(ponte.rel_comando(cmd))
        suono = turno["suono"]
        if chiavi is None:
            chiavi = set(suono["stati"])
        elif set(suono["stati"]) != chiavi:
            problemi.append(f"«{cmd}»: cambiano le chiavi degli stati del suono")
        for e in suono["eventi"]:
            if not isinstance(e, dict) or not isinstance(e.get("evento"), str):
                problemi.append(f"«{cmd}»: un evento senza nome")
                continue
            conta[e["evento"]] += 1
            ordine.append(e["evento"])
            if e["evento"] == "finale":
                finale = e.get("finale")
    testo = " ".join(str(e.get("testo", "")) for e in turno["eventi"] if isinstance(e, dict))
    return problemi, ordine, finale, turno["esito"], testo


def sottosequenza(attesa, ordine):
    it = iter(ordine)
    mancanti = [e for e in attesa if e not in it]
    return mancanti


def ramo(nome, percorso, fino, comandi, attesi, conta):
    dati = json.loads(ponte.rel_percorso(os.path.join(QUI, percorso)))
    ponte.rel_avvia(1)
    for cmd in dati["comandi"]:
        if fino(ponte._mondo):
            break
        ponte.rel_comando(cmd)
    else:
        # il punto di partenza può essere la fine stessa del percorso (un finale)
        if not fino(ponte._mondo):
            return f"{nome}: il percorso {percorso} non arriva mai al punto di partenza"
    visti = []
    for cmd in comandi:
        turno = json.loads(ponte.rel_comando(cmd))
        visti += [e["evento"] for e in turno["suono"]["eventi"]]
    for e in visti:
        conta[e] += 1
    mancanti = [e for e in attesi if e not in visti]
    return f"{nome}: non scattano {', '.join(mancanti)} (scattano {', '.join(visti)})" if mancanti else None


# La frase di chi guarda l'Anziano nella fuga (ponte.fav): è anche quella di chi gli parla.
NON_C_E_PIU = "Non c'è più. La sua luce è dentro il seme."


def congedo():
    """Il congedo dell'Anziano, sul percorso di «Vivi» (revisione 37, G3)."""
    problemi = []
    comandi = json.loads(ponte.rel_percorso(os.path.join(QUI, "vivi.txt")))["comandi"]
    gesto = comandi.index("[Chiudi gli occhi e lascia andare.]")

    def fino(n):
        turno = json.loads(ponte.rel_avvia(1))
        for cmd in comandi[:n]:
            turno = json.loads(ponte.rel_comando(cmd))
        return turno

    def nomi(turno):
        return [e["evento"] for e in turno["suono"]["eventi"]]

    def nella_fuga():
        m = ponte._mondo
        return (m.variabili.get("fuga") == "iniziata" and m.oggetti["seme"].posizione == "santuario centrale"
                and "scuro" in m.oggetti["seme"].proprieta and "desto" in m.oggetti["groviglio"].proprieta)

    # a occhi chiusi: per il gioco la fuga c'è già, per chi gioca non ancora; e non c'è il pulsante per uscire
    fino(gesto)
    for cmd in comandi[gesto:gesto + 2]:
        t = json.loads(ponte.rel_comando(cmd))
        if not nella_fuga():
            problemi.append(f"dopo «{cmd}» per il gioco la fuga non è cominciata")
        if t["stato"]["nodo"] not in ponte.NODI_SENZA_USCITA:
            problemi.append(f"dopo «{cmd}» il nodo è «{t['stato']['nodo']}», non uno di quelli senza uscita")
        if t["stato"]["fuga"] != "lontana" or t["stato"]["atto"] == 5 or t["suono"]["stati"]["fuga"] != "lontana":
            problemi.append(f"dopo «{cmd}» lo schermo o il suono sono già nella fuga")
        if t["suono"]["stati"]["seme"] != "vivente" or t["suono"]["stati"]["groviglio"] != "quieto":
            problemi.append(f"dopo «{cmd}» per il suono il seme o il groviglio sono già cambiati")
        if {"fuga", "seme_spento", "groviglio_desto"} & set(nomi(t)):
            problemi.append(f"dopo «{cmd}» il suono della fuga è già partito")
        if any(s["comando"] == "esci" for s in t["pulsanti"]["scelte"]):
            problemi.append(f"dopo «{cmd}» c'è ancora il pulsante che chiude la conversazione")
        if any(a["id"] == "fuga" for a in ((t.get("cronaca") or {}).get("nuova") or {}).get("appunti", [])):
            problemi.append(f"dopo «{cmd}» il diario ha già l'appunto della fuga")
    # gli occhi aperti: tutto insieme, come prima
    t = json.loads(ponte.rel_comando(comandi[gesto + 2]))
    if not {"seme_spento", "fuga", "groviglio_desto", "dialogo_fine"} <= set(nomi(t)):
        problemi.append(f"«{comandi[gesto + 2]}» non manda insieme la fuga e la fine del dialogo ({', '.join(nomi(t))})")
    if t["stato"]["fuga"] != "iniziata" or t["stato"]["atto"] != 5:
        problemi.append(f"dopo «{comandi[gesto + 2]}» lo schermo non è nella fuga")

    # chi chiude la conversazione scrivendo, dall'uno e dall'altro nodo: la stanza è quella della fuga
    for n, dove in ((gesto + 1, "alla dissolvenza"), (gesto + 2, "all'ultima voce")):
        fino(n)
        t = json.loads(ponte.rel_comando("esci"))
        if ponte._mondo.in_dialogo() or not nella_fuga():
            problemi.append(f"«esci» {dove}: il congedo si è disfatto")
        if not {"fuga", "dialogo_fine"} <= set(nomi(t)) or t["stato"]["fuga"] != "iniziata":
            problemi.append(f"«esci» {dove}: per lo schermo o per il suono la fuga non è cominciata")
        t = json.loads(ponte.rel_comando("guarda"))
        visto = " ".join(e["testo"] for e in t["eventi"])
        if "galleggia la figura" in visto or "un seme" not in visto:
            problemi.append(f"«esci» {dove}: la stanza non è quella della fuga")

    # chi gli parla nella fuga: una frase di racconto, nessun colloquio, il seme in tasca
    fino(comandi.index("prendi il seme", gesto) + 1)
    t = json.loads(ponte.rel_comando("parla con l'anziano"))
    testi = [(e["tipo"], e["testo"]) for e in t["eventi"]]
    if ("testo", NON_C_E_PIU) not in testi or any(tipo in ("dialogo", "sistema", "opzione") for tipo, _ in testi):
        problemi.append(f"parlare all'Anziano nella fuga non dà la frase di racconto ({testi[:3]})")
    if t["stato"]["dialogo"] or {"dialogo", "nodo"} & set(nomi(t)):
        problemi.append("parlare all'Anziano nella fuga riapre il colloquio")
    if "seme" not in t["stato"]["inventario"]:
        problemi.append("parlare all'Anziano nella fuga toglie il seme di tasca")
    return problemi


def indisturbato(mondo, percorso):
    """Lo stesso percorso giocato dal motore da solo e dal ponte: stessa impronta."""
    dati = json.loads(ponte.rel_percorso(percorso))
    p = Partita(mondo, seme=1)
    ponte.rel_avvia(1)
    for cmd in dati["comandi"]:
        if not p.in_corso:
            break
        p.esegui(cmd)
        ponte.rel_comando(cmd)
        if p.m.impronta_stato() != ponte._mondo.impronta_stato():
            return f"{os.path.basename(percorso)}: dopo «{cmd}» il ponte e il motore divergono"
    return None


def servizio_coerente():
    """La voce di servizio (documento 35, §11): il manifest è quello dei testi del gioco di adesso, ogni parte
    tagliata ha il suo file, e la tabella del ponte è quella del manifest. Le parti ancora da generare
    (servizio-nuove.txt) non sono un errore: si dicono, e intanto il motore le salta."""
    cartella = os.path.join(RADICE, "doppiaggio", "servizio")
    manifest = json.load(open(os.path.join(cartella, "manifest.json"), encoding="utf-8"))
    tagli = json.load(open(os.path.join(cartella, "tagli.json"), encoding="utf-8"))["parti"]
    sys.path.insert(0, os.path.join(RADICE, "strumenti", "audio"))
    import voce_servizio                              # noqa: E402  (non taglia_servizio: vuole numpy e scipy)
    gia = set()
    nomi = {p["id"]: voce_servizio.nome_file(i + 1, p["voce"], gia) for i, p in enumerate(manifest["parti"])}
    problemi, attese, da_generare = [], {}, []
    for p in manifest["parti"]:
        t = tagli.get(p["id"])
        attese[nomi[p["id"]]] = (p["tipo"], p["gioco"])
        if not t:
            da_generare.append(nomi[p["id"]])
            continue
        if t["file"] != nomi[p["id"]]:
            problemi.append(f"il file di «{p['voce']}» si chiama {t['file']}, il manifest dice {nomi[p['id']]}")
        if not os.path.isfile(os.path.join(RADICE, "audio", "musica-ia", "SV", t["file"] + ".mp3")):
            problemi.append(f"manca il file {t['file']}.mp3")
    if attese != ponte.VOCI_SERVIZIO:
        problemi.append("la tabella VOCI_SERVIZIO del ponte non è quella del manifest")
    ora = {p["voce"] for p in voce_servizio.parti_di_servizio()}
    vecchie = {p["voce"] for p in manifest["parti"]}
    for v in sorted(ora - vecchie):
        problemi.append(f"una parte nuova nel gioco, da generare: «{v}» (strumenti/audio/voce_servizio.py)")
    for v in sorted(vecchie - ora):
        problemi.append(f"una parte che il gioco non ha più: «{v}»")
    return problemi, da_generare


def main():
    ap = argparse.ArgumentParser(description="Gli eventi che il ponte manda al suono.")
    ap.add_argument("-v", "--verboso", action="store_true")
    a = ap.parse_args()
    sys.stdout.reconfigure(encoding="utf-8")
    esito = json.loads(ponte.rel_compila(STORIA))
    if not esito["ok"]:
        print("Compilazione fallita:", esito.get("errore"))
        return 2
    conta, falliti = collections.Counter(), 0
    percorsi = sorted(f for f in glob.glob(os.path.join(QUI, "*.txt")) if leggi_attese(f))
    for percorso in percorsi:
        nome = os.path.basename(percorso)[:-4]
        problemi, ordine, finale, esito_partita, testo = gioca(percorso, conta)
        if esito_partita != "in_corso":
            scritto = finale_dal_testo(testo, esito_partita)
            if scritto is None:
                problemi.append("il testo della fine non ha la frase di nessuno dei sei finali")
            elif finale != scritto:
                problemi.append(f"il ponte riconosce «{finale}», ma il testo del gioco è quello di «{scritto}»")
            if finale not in ponte.FINALI or (nome in ponte.FINALI and finale != nome):
                problemi.append(f"il finale riconosciuto è «{finale}», atteso «{nome if nome in ponte.FINALI else scritto}»")
        if nome == "vivi":
            mancanti = sottosequenza(ORDINE_VIVI, ordine)
            if mancanti:
                problemi.append(f"fuori ordine o mancanti: {', '.join(mancanti)}")
        riga = f"{nome} ({len(ordine)} eventi" + (f", finale «{finale}»" if finale else "") + ")"
        if problemi:
            falliti += 1
            print(f"[NO] {riga}")
            for p in problemi[:6]:
                print(f"     {p}")
        else:
            print(f"[OK] {riga}")

    frasi = segni_dei_finali()
    print(f"[{'NO' if frasi else 'OK'}] le frasi che dicono il finale, in finali.fav ({len(SEGNO_DEL_FINALE)})")
    for p in frasi:
        print(f"     {p}")

    rami = [r for r in (ramo(*x, conta) for x in RAMI) if r]
    print(f"[{'NO' if rami else 'OK'}] i rami ({len(RAMI)}): {', '.join(x[0] for x in RAMI)}")
    for r in rami:
        print(f"     {r}")

    mai = sorted(_nomi_della_tabella() - set(conta))
    ignoti = sorted(set(conta) - _nomi_della_tabella())
    print(f"[{'NO' if mai or ignoti else 'OK'}] la tabella: {len(_nomi_della_tabella())} eventi, "
          f"{len(_nomi_della_tabella()) - len(mai)} visti")
    if mai:
        print(f"     mai scattati: {', '.join(mai)}")
    if ignoti:
        print(f"     fuori dalla tabella: {', '.join(ignoti)}")

    segni = json.loads(ponte.rel_segni_a_sorte())
    persi = [n for n, c in segni.items() if not c]
    print(f"[{'NO' if persi else 'OK'}] i segni a sorte nel gioco ({len(segni)})")
    if persi:
        print(f"     non più nel gioco: {', '.join(persi)}")

    voci = json.loads(ponte.rel_voci_anziano())
    perse = [n for n, c in voci.items() if not c]
    print(f"[{'NO' if perse else 'OK'}] le battute dell'Anziano con la voce nel gioco ({len(voci)})")
    if perse:
        print(f"     non più nel gioco, parola per parola: {', '.join(perse)}")

    perse_anziano = perse
    voci = json.loads(ponte.rel_voci_nave())
    perse = [n for n, c in voci.items() if not c]
    print(f"[{'NO' if perse else 'OK'}] le battute delle voci della nave, di Yusuf e di L.V. e le parti della voce "
          f"di servizio nel gioco ({len(voci)})")
    if perse:
        print(f"     non più nel gioco, frammento per frammento: {', '.join(perse)}")
    perse = perse_anziano + perse

    servizio, da_generare = servizio_coerente()
    print(f"[{'NO' if servizio else 'OK'}] la voce di servizio: il manifest, i file e la tabella del ponte "
          f"({len(ponte.VOCI_SERVIZIO)} parti" + (f", {len(da_generare)} da generare" if da_generare else "") + ")")
    for p in servizio:
        print(f"     {p}")
    if da_generare:
        print(f"     da generare (doppiaggio/servizio/servizio-nuove.txt): {', '.join(da_generare)}")

    william = racconto()
    print(f"[{'NO' if william else 'OK'}] la voce di William: il copione, le prese e la plancia all'inizio")
    for p in william:
        print(f"     {p}")

    insieme = colloquio()
    print(f"[{'NO' if insieme else 'OK'}] il colloquio con l'Anziano: chi parla e quando, come nel testo")
    for p in insieme:
        print(f"     {p}")

    addio = congedo()
    print(f"[{'NO' if addio else 'OK'}] il congedo dell'Anziano non si disfa (a occhi chiusi, chiudendo, parlandogli nella fuga)")
    for p in addio:
        print(f"     {p}")

    motore = il_ponte_e_il_motore()
    print(f"[{'NO' if motore else 'OK'}] il ponte e il motore: i tre nomi letti, la presa del groviglio, le note d'allarme della fuga, l'aria del comando")
    for p in motore:
        print(f"     {p}")

    suoni = suoni_che_seguono_lo_stato()
    print(f"[{'NO' if suoni else 'OK'}] i suoni che seguono lo stato: la cella, la radio, la scatola nera, gli attrezzi, il groviglio, la placca")
    for p in suoni:
        print(f"     {p}")

    stato = frasi_di_stato()
    print(f"[{'NO' if stato else 'OK'}] le frasi che seguono lo stato: il bassorilievo inciso, la voce del piccolo, il sostegno, il Sintonizzatore, la cella nella fuga, la teca aperta e chiusa, la tuta, la voce dei nomi, l'apertura nella fuga, il piccolo per tutti, il nodo «prezzo», il sonaglio mostrato, il ritorno dell'eco, il groviglio tagliato, la firma sulla placca")
    for p in stato:
        print(f"     {p}")

    mondo = compila_mondo(STORIA)
    divergenze = [d for d in (indisturbato(mondo, os.path.join(QUI, f"{n}.txt")) for n in ponte.FINALI) if d]
    print(f"[{'NO' if divergenze else 'OK'}] il ponte non cambia la partita (i sei finali)")
    for d in divergenze:
        print(f"     {d}")

    if a.verboso:
        print()
        for nome, n in sorted(conta.items()):
            print(f"  {n:5}  {nome}")
    sbagli = falliti + bool(frasi) + bool(rami) + bool(mai or ignoti) + bool(persi) + bool(perse) + bool(servizio) + bool(william) + bool(insieme) + bool(addio) + bool(motore) + bool(suoni) + bool(stato) + bool(divergenze)
    print(f"\nPercorsi: {len(percorsi)}; falliti: {falliti}. Eventi diversi: {len(conta)}; "
          f"eventi in tutto: {sum(conta.values())}.")
    return 1 if sbagli else 0


if __name__ == "__main__":
    sys.exit(main())
