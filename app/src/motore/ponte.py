# ============================================================================
#  ponte.py — il ponte fra l'interfaccia e il motore Favella1 1.6.1
# ----------------------------------------------------------------------------
#  Gira dentro Pyodide (l'app lo scrive nel filesystem di Pyodide e lo importa)
#  e, identico, in CPython (i collaudi). Ogni funzione rel_* restituisce una
#  stringa JSON.
#
#  È infrastruttura, non motore: legge le strutture del motore senza cambiarle.
#  Il .fav non si tocca: il modo «solo pulsanti» lo imposta il ponte sulla
#  partita (mondo.modo_comandi), non la storia.
#
#  Per ogni turno il ponte restituisce:
#    eventi    il flusso del motore (raccogli_uscita): stanza, testo, elenco…
#    pulsanti  ciò che il motore offre (gioco.pulsanti), grezzo
#    cose      per ogni cosa in vista: le regole che l'autore ha scritto per
#              lei e i loro effetti, le radici delle sue proprietà, se si
#              prende. Sono i fatti
#              su cui il modello d'azione dell'app (src/azione) filtra i verbi
#    stato     ciò che serve al visore: aria, matrice, voci, chiavi, tracce,
#              atto, stanze viste con le uscite note, inventario
#    suono     gli stati che servono al suono e gli eventi del turno, trovati
#              per differenza fra prima e dopo (bibbia sonora, §1.6 e §2.4)
#    comando   il comando del turno, scomposto in verbo e cose, con l'aria che
#              è costata a lui (non al turno che passa)
#    cronaca   il diario: la voce nuova del turno, e quante ce ne sono
#  In più: i salvataggi a riprese (rel_salva, rel_carica), il diario intero
#  (rel_diario) e la ricerca del pulsante che gioca un comando di un percorso
#  di collaudo.
# ============================================================================
import contextlib
import copy
import gc
import hashlib
import io
import itertools
import json
import os
import re
import sys
import time

import gioco as _motore
from compilatore import compila_mondo
from favella_utils import radice_proprieta, raccogli_uscita
from gioco import (_esegui_comando, _ripristina_ramo, _salva_ramo, carica_da_dati, dati_salvataggio, elabora_comando,
                   mostra_situazione, nuova_partita, prova, pulsanti, risolvi_in_silenzio)
from libreria_azioni import LIBRERIA_AZIONI
from strutture import SEME_CASUALE_DEFAULT, VERSIONE_MOTORE, ConseguenzaProprieta, Mondo

_base = None      # il mondo appena compilato: ogni partita ne è una copia
_mondo = None     # la partita in corso
_storia = None    # il file d'ingresso della storia
_seme = None      # il seme del caso della partita in corso (entra nei salvataggi)
_indice = None    # le regole dell'autore, per cosa e per verbo (vedi _indicizza)
_versione = {}    # versione.json: la versione del gioco e il formato dei salvataggi
_ultimi = None    # i pulsanti dell'ultimo turno: servono a scomporre il comando dopo
_cronaca = []     # il diario: una voce per comando della sequenza effettiva (vedi _voce_di_cronaca)
_voci_prima = 0   # quante voci aveva la cronaca prima del comando in corso (rel_comando)
_apertura = []    # il diario: gli eventi del prologo e della prima stanza
_chiave = 0       # il numero dell'ultima voce di cronaca, unico nella sessione

FORMATO = "il-relitto-silente/salvataggio"


class _SenzaArchivio:
    """I salvataggi del motore («salva nome», «carica nome»), nell'app, non esistono: i posti sono i suoi. Senza questo
    archivio vuoto il motore ne scriveva nella memoria del browser, e un salvataggio costruito apposta, con «salva x» e
    mille volte «carica x» fra i suoi comandi, rigiocava tutta la partita mille volte e bloccava la finestra per minuti
    (revisione 44, SIC-5)."""

    def scrivi(self, nome, testo):
        raise RuntimeError("i posti dei salvataggi sono nel menu")

    def leggi(self, nome):
        return None


_ARCHIVIO = _SenzaArchivio()


def _pulisci_la_memoria(poi_basta=False):
    """Python cerca da sé la memoria da liberare, e ogni volta ripassa tutte le istantanee tenute per «Annulla»: capitava
    dentro una mossa, e la pagina restava ferma fino a un quarto di secondo, una mossa su venti (revisione 44, PON-12). Nell'app
    si fa quando comincia o si carica una partita, dove un'attesa c'è già, e mai durante il gioco: in una partita intera da
    liberare ci sono poche migliaia di oggetti. In CPython (i collaudi, migliaia di partite) resta com'è."""
    if sys.platform != "emscripten":
        return
    gc.collect()
    if poi_basta:
        gc.disable()


def _ms(t0, t1=None):
    return round(((t1 if t1 is not None else time.perf_counter()) - t0) * 1000, 3)


def _json(dati):
    return json.dumps(dati, ensure_ascii=False)


# ----------------------------------------------------------------------------
#  Compilare, avviare
# ----------------------------------------------------------------------------
def rel_compila(percorso):
    global _base, _storia, _indice, _versione
    t0 = time.perf_counter()
    rapporto = io.StringIO()
    try:
        with contextlib.redirect_stdout(rapporto):
            mondo = compila_mondo(percorso)
    except Exception as e:                                  # noqa: BLE001
        return _json({"ok": False, "errore": f"{type(e).__name__}: {e}",
                      "rapporto": rapporto.getvalue()})
    if mondo is None:
        return _json({"ok": False, "errore": "compilazione fallita", "rapporto": rapporto.getvalue()})
    # il modo «solo pulsanti» è della partita, non della storia: si mette sul
    # mondo compilato, e ogni partita, che ne è una copia, lo eredita
    mondo.modo_comandi = "pulsanti"
    _base, _storia = mondo, percorso
    _impronte.clear()
    _versione = _leggi_versione(percorso)
    copia = copy.deepcopy(mondo)
    copia.carica_azioni(LIBRERIA_AZIONI)
    _indice = _indicizza(copia)
    _pulisci_la_memoria(poi_basta=True)
    return _json({"ok": True, "ms": _ms(t0), "stanze": len(mondo.stanze),
                  "oggetti": len(mondo.oggetti), "motore": VERSIONE_MOTORE,
                  "impronta_storia": impronta_storia(), "versione": _versione,
                  # tutte le parole dei verbi: la grammatica tipografica riconosce
                  # i suggerimenti anche nei turni passati (il diario)
                  "verbi": sorted(copia.azioni_del_verbo)})


def _leggi_versione(percorso):
    """versione.json sta nella radice del progetto, accanto alla cartella della
    storia (anche dentro Pyodide: l'app ce lo scrive). È l'unica fonte del numero
    del gioco e del formato dei salvataggi (sviluppo/VERSIONI.md)."""
    file = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(percorso))), "versione.json")
    try:
        with open(file, encoding="utf-8") as f:
            dati = json.load(f)
    except (OSError, ValueError):
        dati = {}
    return {"gioco": dati.get("gioco"), "formatoSalvataggi": int(dati.get("formatoSalvataggi", 1))}


def _nuova_partita(seme):
    """Una partita nuova, copia del mondo compilato, con l'apertura già detta:
    restituisce il mondo e gli eventi dell'intestazione (con il prologo) e
    della prima stanza, separati. È nuova_partita del motore (dalla 1.5.0), che
    mette il seme prima dell'apertura e fissa il punto di partenza dei
    salvataggi dopo (L18): fino alla 0.2.0 il ponte lo faceva a mano."""
    m, apertura, eventi = nuova_partita(_base, seme)
    m.archivio_salvataggi = _ARCHIVIO
    return m, apertura, eventi


def rel_avvia(seme=None):
    """Una partita nuova. `seme` fissa il caso come nel collaudo (regressioni.py
    usa 1); senza, vale quello del motore. L'intestazione e il prologo escono a
    parte, in «apertura»: nell'app il prologo è nell'intro, e sulla plancia non
    si ristampa."""
    global _mondo, _seme, _ultimi, _cronaca, _apertura
    t0 = time.perf_counter()
    _seme = SEME_CASUALE_DEFAULT if seme is None else int(seme)
    _mondo, apertura, eventi = _nuova_partita(_seme)
    _ultimi = None
    _apertura = [e.come_dizionario() for e in apertura + eventi]
    _cronaca = []
    _pulisci_la_memoria()
    return _turno(eventi, t0, time.perf_counter(), prima=None, comando=None,
                  extra={"apertura": [e.come_dizionario() for e in apertura],
                         "cronaca": {"lunghezza": 0, "nuova": None}})


# I verbi si scrivono anche con il pronome attaccato («prendila»): la forma del motore (gioco.py,
# _risolvi_anafora).
_CLITICI = ("lo", "la", "li", "le")


def _verbo_scritto(m, parola):
    """Il verbo di una parola scritta da chi gioca: lo stesso che darebbe il pulsante
    («x» e «guarda» sono «esamina»; «prendila» è «prendi»; «n» è «vai»)."""
    noto = m.mappa_verbi_giocatore
    if parola not in noto and parola not in m.direzioni:
        for cl in _CLITICI:
            if parola.endswith(cl) and len(parola) > len(cl) and parola[: -len(cl)] in noto:
                parola = parola[: -len(cl)]
                break
    if parola in m.direzioni:
        return "vai"
    return _verbo_del_pulsante(m, parola)


# Il codice della funzione del motore che esegue un comando: la spia di `_elabora_analizzando`
# riconosce da lì le cose che il comando ha nominato. Prima la riconosceva dal nome scritto in una
# stringa, e se il motore l'avesse rinominata la spia sarebbe diventata cieca in silenzio; ora
# l'import qui sopra fallirebbe subito (revisione 25, L13). collaudo/scritti.py controlla che veda.
_CODICE_DEL_COMANDO = _esegui_comando.__code__


def _elabora_analizzando(m, comando, analisi):
    """Gioca un comando. Quello nato da un pulsante è già scomposto (verbo e cose). Uno **scritto**
    (la modalità a solo testo, documento 18) si scompone da ciò che il motore ha fatto davvero: le
    cose sono quelle che il motore ha risolto (anche con i pronomi, le abbreviazioni, le domande
    «Quale intendi…?»), il verbo è quello della riga che il motore ha registrato. Così il diario e il
    suono capiscono «x placca» e «esaminala» come «esamina la placca» (documento 18, §5.7)."""
    if analisi.get("gruppo") != "scritto":
        elabora_comando(m, comando)
        return
    registrati = []
    originale = Mondo.registra_riferito

    def spia(self, id_oggetto):
        # solo le cose che il comando ha nominato: non quelle che il motore elenca descrivendo la stanza
        if sys._getframe(1).f_code is _CODICE_DEL_COMANDO:
            registrati.append(id_oggetto)
        return originale(self, id_oggetto)

    n0 = len(m._registro_comandi)
    Mondo.registra_riferito = spia
    try:
        elabora_comando(m, comando)
    finally:
        Mondo.registra_riferito = originale
    if registrati:
        analisi["cosa"] = registrati[0]
        analisi["secondo"] = registrati[1] if len(registrati) > 1 else None
    riga = m._registro_comandi[-1] if len(m._registro_comandi) > n0 else comando
    parole = _norm(riga).split()
    if parole:
        analisi["verbo"] = _verbo_scritto(m, parole[0]) or analisi.get("verbo")


# Quanto costa un comando, da sé (06, D16; revisione 44). L'aria di un turno la toglie il comando (ascoltare, tradurre,
# allungare la mano sul risuonatore), e la toglie il turno che passa: il groviglio, il risuonatore in mano, il pilastro
# che si sveglia, la fuga. La nota sui pulsanti deve dire soltanto la prima: prima prendeva la differenza del turno
# intero, e chi esaminava qualcosa mentre il groviglio lo afferrava si ritrovava «Esamina −8» su ogni cosa della nave.
# Il motore esegue il comando e poi fa passare il turno con questa funzione: l'aria si legge lì in mezzo. Se il motore la
# rinominasse, l'app non partirebbe, e la prova dei costi in collaudo/eventi.py controlla che la chiami ancora.
_PASSA_IL_TURNO = _motore.avanza_turno_e_processa


@contextlib.contextmanager
def _aria_a_comando_fatto(m):
    """Una lista con l'aria di `m` nell'istante in cui il comando è fatto e il turno non è ancora passato; resta vuota se
    il comando non fa passare il turno."""
    letta = []

    def spia(mondo):
        if mondo is m and not letta:
            letta.append(_intero(mondo.variabili.get("aria")))
        return _PASSA_IL_TURNO(mondo)

    _motore.avanza_turno_e_processa = spia
    try:
        yield letta
    finally:
        _motore.avanza_turno_e_processa = _PASSA_IL_TURNO


def _costo_adesso(comando):
    """L'aria che `comando` toglierebbe (con il meno) o darebbe da sé, adesso: provato su un ramo della partita, poi
    disfatto. 0 se non fa passare il turno."""
    prima = _intero(_mondo.variabili.get("aria"))
    try:
        with _aria_a_comando_fatto(_mondo) as letta:
            prova(_mondo, comando)
    except Exception:                                       # noqa: BLE001
        return 0
    return letta[0] - prima if letta and letta[0] is not None and prima is not None else 0


def rel_costo(comando):
    """Per il collaudo (collaudo/menu.mjs): quanto costerebbe `comando`, da sé. La pagina non lo chiede: direbbe a chi
    gioca quali cose hanno una voce prima che le ascolti."""
    return _json({"aria": _costo_adesso(comando)})


_ANNULLA = ("annulla", "disfa")


def _annulla_in_ordine(m):
    """Prepara «annulla», e restituisce come vanno rimesse le stanze viste dopo che il motore l'ha fatto.

    Dentro una conversazione il motore lo prende per una risposta sbagliata: non annullava niente, e la battuta a cui
    rispondere spariva dallo schermo (revisione 44, PON-2). Una conversazione intera è un passo solo di «annulla»: qui si
    chiude, in silenzio, e il motore la disfa tutta, fino a prima di «parla con».

    E «annulla» rimostra la stanza con la funzione che la segna come vista: nella gola del ritorno, dove si arriva con una
    regola che racconta la discesa senza mostrarla, l'impronta cambiava, e ogni salvataggio da lì in poi diceva di non essere
    identico alla partita salvata (PON-1). La copia del motore non si corregge a mano: le stanze viste si rimettono com'erano."""
    if m.in_dialogo() and m._snap_dialogo is not None:
        with raccogli_uscita(m):
            elabora_comando(m, "esci")
    if m.in_dialogo() or not m._storia_stati or "stanze_visitate" not in m._storia_stati[-1]:
        return None
    return set(m._storia_stati[-1]["stanze_visitate"])


def rel_comando(comando):
    global _ultimi, _voci_prima
    t0 = time.perf_counter()
    # La partita com'è prima del comando. Il motore rende già atomico il comando (una regola che
    # cade a metà non lascia il mondo a metà); se cade qualcos'altro (un demone, il turno, il
    # ponte stesso: gli eventi, il diario) si rimette tutto com'era e il comando non è mai stato
    # dato (revisione 25, M8). Costa una copia della partita a turno: circa 3 ms in CPython.
    ramo, ultimi, cronaca = _salva_ramo(_mondo), _ultimi, list(_cronaca)
    try:
        prima = _suono_stati()
        prima_diario = _diario_stati(_mondo)
        analisi = _analizza(comando)
        n0 = len(_mondo._registro_comandi)
        viste = _annulla_in_ordine(_mondo) if _norm(comando) in _ANNULLA else None
        with raccogli_uscita(_mondo) as uscita, _aria_a_comando_fatto(_mondo) as letta:
            _elabora_analizzando(_mondo, comando, analisi)
        if viste is not None:
            _mondo.stanze_visitate = viste
        t1 = time.perf_counter()
        # la sequenza del motore si è accorciata: un ANNULLA. Per il suono la partita riprende da
        # uno stato di prima, come dopo un caricamento (revisione 25, G2: annullare la mossa di un
        # finale lasciava suonare la sua chiusura e poi spegneva il mondo)
        ripresa = len(_mondo._registro_comandi) < n0
        nuova = _aggiorna_cronaca(_mondo, comando, analisi, prima_diario, uscita.eventi)
        # le voci della cronaca che c'erano prima di questo comando (per chi chiede che cosa era già successo)
        _voci_prima = len(_cronaca) - (1 if nuova else 0)
        # l'aria che è costata al comando, e se rifarlo adesso costerebbe lo stesso (un'eco già sentita, la scatola nera
        # che ha già parlato: no). La prova su un ramo si fa solo per i pochi comandi che bevono aria
        a0, a1 = prima["aria"], letta[0] if letta else None
        costo = a1 - a0 if a0 is not None and a1 is not None else 0
        analisi["aria"] = costo
        analisi["ancora"] = costo < 0 and _mondo.stato_partita == "in_corso" and _costo_adesso(comando) == costo
        return _turno(uscita.eventi, t0, t1, prima=prima, comando=analisi, ripresa=ripresa,
                      extra={"cronaca": {"lunghezza": len(_cronaca), "nuova": nuova}})
    except Exception as e:                                  # noqa: BLE001
        _ripristina_ramo(_mondo, ramo)
        _ultimi = ultimi
        _cronaca[:] = cronaca
        return _json({"ok": False, "errore": f"{type(e).__name__}: {e}", "ripristinata": True})


_SI_CHIUDE = "(La conversazione si chiude.)"


def _eventi(eventi):
    """Gli eventi di testo del motore, come dizionari. Una battuta che è tutta fra parentesi e non ha
    risposte non è una conversazione: è racconto di William (chi parla all'Anziano nella fuga, quando non c'è
    più: ponte.fav; revisione 37, G3). Resta il testo, senza il nome di chi parla, senza le parentesi e senza
    la riga del motore «(La conversazione si chiude.)»."""
    lista = [e.come_dizionario() for e in eventi]
    out = []
    salta = False
    for e, poi in zip(lista, lista[1:] + [None]):
        if salta:
            salta = False
            continue
        # una frase che in quel momento non ha niente da dire (il bengala che si spegne lontano da William) non è una riga vuota
        if e["tipo"] == "testo" and not e["testo"].strip():
            continue
        if e["tipo"] == "dialogo" and poi is not None and poi["tipo"] == "sistema" and poi["testo"] == _SI_CHIUDE:
            battuta = e["testo"].partition(": ")[2].strip()
            if battuta.startswith("(") and battuta.endswith(")") and battuta.count("(") == 1 and battuta.count(")") == 1:
                racconto = {"tipo": "testo", "testo": battuta[1:-1]}
                if e.get("stacco"):
                    racconto["stacco"] = True
                out.append(racconto)
                salta = True
                continue
        out.append(e)
    return out


# Dopo il congedo la conversazione con l'Anziano non si chiude più da un pulsante: restano i due gesti,
# «[Resta.]» e «[Apri gli occhi.]», e l'ultima voce non si salta per un clic sbagliato (l'autore, 11 novembre
# 2026; revisione 37, G3). Nei comandi scritti «esci» resta: porta alla stanza della fuga.
NODI_SENZA_USCITA = ("dissolvenza", "ultima voce")


def _passate():
    """Le stanze dove si è stati, dal diario. Il motore segna come vista una stanza quando la mostra: nella gola del ritorno,
    nella fuga, si arriva con una regola che racconta la discesa e non la mostra, e appena usciti spariva dalla mappa («19
    stanze viste», e poi 18), con «Est» che tornava «dove non sei ancora stato» (revisione 44, PON-1)."""
    return {v["stanza"] for v in _cronaca}


def _pulsanti(m):
    """I pulsanti del motore, senza «Chiudi la conversazione» dove la storia non la vuole, e con il nome delle stanze da cui si è
    passati senza vederle descritte."""
    p = pulsanti(m)
    passate = _passate() if m is _mondo else set()
    if any(u.get("stanza") is None for u in p["uscite"]) and passate:
        stanza = m.trova_stanza(m.posizione_giocatore)
        uscite = []
        for u in p["uscite"]:
            dove = stanza.uscite.get(m.direzioni.get(u["comando"], u["comando"])) if stanza is not None else None
            s = m.trova_stanza(dove) if u.get("stanza") is None and dove in passate else None
            uscite.append(dict(u, stanza=s.nome_visualizzato) if s is not None else u)
        p = dict(p, uscite=uscite)
    if m.dialogo_attivo == "anziano" and m.nodo_dialogo in NODI_SENZA_USCITA:
        p = dict(p, scelte=[s for s in p["scelte"] if s.get("comando") != "esci"])
    return p


def _turno(eventi, t0, t1, prima, comando, extra=None, ripresa=False):
    global _ultimi
    p = _pulsanti(_mondo)
    _ultimi = p
    t2 = time.perf_counter()
    stato = _stato()
    dopo = _suono_stati()
    lista = _eventi(eventi)
    suono = {"stati": dopo, "eventi": _rileva(prima, dopo, comando, lista)}
    if ripresa:
        suono["eventi"].insert(0, {"evento": "ripresa", "stanza": dopo["stanza"]})
    t3 = time.perf_counter()
    turno = {"ok": True}
    if extra:
        turno.update(extra)
    turno.update({"eventi": lista, "pulsanti": p, "cose": _cose(p), "stato": stato,
                  "suono": suono, "comando": comando, "esito": _mondo.stato_partita})
    testo = _json(turno)
    t4 = time.perf_counter()
    # i tempi entrano dopo la serializzazione che misurano: si aggiungono in coda
    tempi = {"motore": _ms(t0, t1), "pulsanti": _ms(t1, t2), "stato": _ms(t2, t3), "json": _ms(t3, t4)}
    return testo[:-1] + ', "ms": ' + json.dumps(tempi) + "}"


# ----------------------------------------------------------------------------
#  Le regole dell'autore, per cosa (i fatti del modello d'azione)
# ----------------------------------------------------------------------------
#  Il motore, a soli pulsanti, offre ogni verbo d'autore su ogni cosa («firma la
#  nave aliena»). Il modello dell'app mostra un verbo su una cosa solo se ha un
#  motivo (06-app-desktop.md, §6.1): fra i motivi, che l'autore abbia scritto una
#  regola per quel verbo e quella cosa. Qui si raccolgono le regole, con il verbo
#  con cui il pulsante le gioca («leggi» è «esamina»), senza guardare le
#  condizioni: una regola scritta è un motivo anche quando oggi direbbe di no.
def _verbo_del_pulsante(m, parola):
    azioni = m.azioni_del_verbo.get(parola, ())
    di_libreria = [a for a in azioni if a not in Mondo.AZIONI_PERSONALIZZATE]
    if di_libreria and m.azioni.get(di_libreria[0]) is not None and m.azioni[di_libreria[0]].nomi:
        verbo = m.azioni[di_libreria[0]].nomi[0]
        # l'autore può aver preso per sé la parola della libreria («tocca»)
        if m.azione_del_verbo(verbo, con_oggetto=True) in Mondo.AZIONI_PERSONALIZZATE:
            return parola
        return verbo
    return parola


def _indicizza(m):
    """Le regole dell'autore per cosa: i verbi con una regola sulla cosa sola,
    quelli con una regola a due cose, quelli senza cosa. In più gli effetti: le
    proprietà (per radice) che un verbo dà alla sua cosa in qualche ramo delle
    sue regole («alza il faro» → pieno, «indossa la tuta» → vestita). Un verbo che
    non cambierebbe più niente il modello lo nasconde."""
    per_cosa, in_coppia, senza_cosa, effetti = {}, {}, set(), {}
    for r in m.regole:
        if r.verbo == "vai":
            continue
        verbo = _verbo_del_pulsante(m, r.verbo)
        if r.globale:
            senza_cosa.add(verbo)
        elif r.categoria is None:
            cosa = r.id_oggetto_bersaglio
            if r.id_oggetto_secondario is not None or r.categoria_secondaria is not None:
                in_coppia.setdefault(cosa, set()).add(verbo)
                continue
            per_cosa.setdefault(cosa, set()).add(verbo)
            rami = list(r.conseguenze) + (list(r.altrimenti[1]) if r.altrimenti else [])
            for c in rami:
                if isinstance(c, ConseguenzaProprieta) and c.id_oggetto == cosa and c.proprieta != "prendibile":
                    effetti.setdefault(cosa, {}).setdefault(verbo, set()).add(radice_proprieta(c.proprieta))
    return {"per_cosa": per_cosa, "in_coppia": in_coppia, "senza_cosa": senza_cosa, "effetti": effetti}


def rel_indice():
    i = _indice or {"per_cosa": {}, "in_coppia": {}, "senza_cosa": set(), "effetti": {}}
    return _json({"per_cosa": {k: sorted(v) for k, v in sorted(i["per_cosa"].items())},
                  "in_coppia": {k: sorted(v) for k, v in sorted(i["in_coppia"].items())},
                  "senza_cosa": sorted(i["senza_cosa"]),
                  "effetti": {k: {v: sorted(r) for v, r in sorted(e.items())} for k, e in sorted(i["effetti"].items())}})


def _cose(p):
    """Le cose in vista (quelle dei pulsanti), con i fatti per il modello."""
    m, i = _mondo, _indice
    out = []
    for voce in p.get("oggetti", ()):
        o = m.oggetti.get(voce["id"])
        if o is None:
            continue
        nomi = sorted(a for a, c in m.alias.items() if c == o.nome)
        out.append({
            "id": o.nome,
            "etichetta": voce["etichetta"],
            "con_te": voce["con_te"],
            "nome": o.nome_visualizzato,
            "nomi": nomi,
            "prendibile": bool(o.prendibile),
            "personaggio": bool(o.is_personaggio),
            "radici": sorted({radice_proprieta(x) for x in o.proprieta}),
            "regole": sorted(i["per_cosa"].get(o.nome, ())),
            "regole_in_coppia": sorted(i["in_coppia"].get(o.nome, ())),
            "effetti": {v: sorted(r) for v, r in sorted(i["effetti"].get(o.nome, {}).items())},
        })
    return out


# ----------------------------------------------------------------------------
#  Lo stato che serve al visore
# ----------------------------------------------------------------------------
#  Gli atti (01-mappa-espansione.md, §3): l'atto è il più alto fra quelli delle
#  stanze viste, e nella fuga è il quinto. Si ricava dalle stanze visitate, che
#  stanno nell'impronta: così torna uguale dopo un caricamento.
ATTI = {1: "Il margine", 2: "Il brusio", 3: "Le voci", 4: "La mappa", 5: "La fuga"}
_ATTO_DI = {
    "plancia": 1, "cuccetta": 1, "sala macchine": 1, "stiva": 1,
    "scafo": 2, "camera di compensazione": 2, "vestibolo delle gole": 2, "gola di mezzo": 2,
    "corridoio principale": 3, "santuario del silenzio": 3, "scriptorium": 3,
    "arca della memoria": 3, "serra morente": 3, "arca biologica": 3, "sala delle teche": 3,
    "vivaio": 3, "laboratorio di risonanza": 3, "alloggio dell'equipaggio": 3, "nido": 3,
    "ponte di comando": 4, "anticamera": 4, "santuario centrale": 4,
    "gola del ritorno": 5,
}


def _intero(v):
    return v if isinstance(v, int) and not isinstance(v, bool) else None


def _portati(m):
    return set(m.oggetti_portati()) | set(m.inventario)


def _congedo_in_corso(m):
    """Fra «[Chiudi gli occhi e lascia andare.]» e la fine del colloquio con l'Anziano. Per il gioco la fuga
    è già cominciata (ponte.fav: la figura se ne va a quel gesto, e chi chiude la conversazione a occhi chiusi
    non la ritrova; revisione 37, G3). Ma William ha gli occhi chiusi: per lo schermo, il suono e il diario la
    fuga comincia quando li apre, o quando la conversazione finisce, come è sempre stato."""
    return m.dialogo_attivo == "anziano" and m.variabili.get("fuga") == "iniziata"


def _fuga(m):
    """La fuga com'è per chi gioca: «lontana» finché William tiene gli occhi chiusi."""
    return "lontana" if _congedo_in_corso(m) else m.variabili.get("fuga")


def _atto(m):
    if _fuga(m) == "iniziata":
        return 5
    viste = set(getattr(m, "stanze_visitate", ()) or ()) | {m.posizione_giocatore}
    return max([_ATTO_DI.get(s, 1) for s in viste] or [1])


def _mappa(m):
    """Le stanze viste, con le uscite note: una direzione porta a una stanza
    che si nomina solo se è già stata vista (come nel testo del gioco)."""
    viste = set(getattr(m, "stanze_visitate", ()) or ()) | {m.posizione_giocatore} | _passate()
    mappa = {}
    for id_s in sorted(viste):
        s = m.trova_stanza(id_s)
        if s is None:
            continue
        mappa[id_s] = {"nome": s.nome_visualizzato, "atto": _ATTO_DI.get(id_s),
                       "uscite": {d: (dest if dest in viste else None)
                                  for d, dest in sorted(s.uscite.items())}}
    return mappa


def _stato():
    m = _mondo
    v = m.variabili
    stanza = m.trova_stanza(m.posizione_giocatore)
    aria = _intero(v.get("aria"))
    tuta = m.oggetti.get("tuta")
    portati = _portati(m)
    atto = _atto(m)
    visitate = set(getattr(m, "stanze_visitate", ()) or ())
    return {
        "stanza": m.posizione_giocatore,
        "nome_stanza": stanza.nome_visualizzato if stanza is not None else None,
        "atto": atto,
        "titolo_atto": ATTI[atto],
        "aria": aria,
        "traduzione": _intero(v.get("traduzione")),
        "echi": _intero(v.get("echi")),
        "risonanze": _intero(v.get("risonanze")),
        "chiavi": _intero(v.get("chiavi")),
        "tracce": _intero(v.get("tracce")),
        "fuga": _fuga(m),
        "ingresso": v.get("ingresso"),
        "contatto": v.get("contatto"),
        "energia": v.get("energia"),
        "tuta": bool(tuta is not None and "vestita" in tuta.proprieta),
        # la stessa soglia del gioco (aria.fav): sotto 30, prima della fuga
        "protezione": aria is not None and aria < 30 and _fuga(m) == "lontana",
        # i contatori compaiono quando la loro meccanica entra nel gioco (06, §4.3)
        "mostra": {
            "aria": bool(tuta is not None and "vestita" in tuta.proprieta) or _fuga(m) == "iniziata",
            "matrice": (_intero(v.get("traduzione")) or 0) > 0,
            "voci": "sintonizzatore" in portati or (v.get("echi") or 0) > 0,
            "chiavi": "corridoio principale" in visitate,
            "tracce": (_intero(v.get("tracce")) or 0) > 0,
        },
        "turno": m.turno_corrente,
        "inventario": [o for o in m.oggetti if o in m.inventario],
        "visitate": sorted(visitate),
        "mappa": _mappa(m),
        "dialogo": m.dialogo_attivo,
        "nodo": m.nodo_dialogo if m.dialogo_attivo else None,
    }


def rel_stato():
    return _json(_stato())


# ----------------------------------------------------------------------------
#  Il suono: gli stati e gli eventi del turno (bibbia sonora, §1.6 e §2.4)
# ----------------------------------------------------------------------------
#  Gli eventi si riconoscono dal cambio di stato fra prima e dopo il turno, mai
#  dal testo della risposta. Dove lo stato non cambia basta il comando (ascolta
#  il reattore, la seconda volta). L'unica eccezione sono i segni del relitto e
#  della fuga che il gioco tira a sorte e non lasciano stato (il gemito, i
#  crolli): li si riconosce dal testo intero della loro regola, che è congelato
#  come tutto il gioco, e il collaudo controlla che ci sia ancora.
def _prop(m, id_ogg, *valori):
    o = m.oggetti.get(id_ogg)
    if o is None:
        return None
    for val in valori:
        if val in o.proprieta:
            return val
    return None


def _posizione(m, nome):
    o = m.oggetti.get(nome)
    return o.posizione if o is not None else None


def _al_suo_posto(m, nome, stanza):
    """«al suo posto» se la cosa sta ancora nella stanza dove la storia la mette, «preso» se no."""
    return "al suo posto" if _posizione(m, nome) == stanza else "preso"


def _chiavi_messe(m):
    """Quali chiavi sono nella Grande Porta: quelle prese che non sono più da nessuna parte. Al congedo il seme torna sul
    sostegno, ma a quel punto le chiavi messe sono tutte e tre."""
    nomi = ("seme", "stele", "nucleo")
    if (_intero(m.variabili.get("chiavi")) or 0) >= 3:
        return list(nomi)
    return [n for n in nomi if _posizione(m, n) is None and m.oggetti[n].spostato]


def _suono_stati():
    m = _mondo
    v = m.variabili
    portati = _portati(m)
    aria = _intero(v.get("aria"))
    giuntura = m.oggetti.get("giuntura")
    # a occhi chiusi il congedo non ha ancora cambiato niente: la fuga, il seme e il groviglio (le tre cose
    # che il gesto del congedo tocca, ponte.fav) restano com'erano fino alla fine del colloquio
    congedo = _congedo_in_corso(m)
    return {
        "stanza": m.posizione_giocatore,
        "atto": _atto(m),
        "tuta": _prop(m, "tuta", "vestita") == "vestita",
        "aria": aria,
        "protezione": aria is not None and aria < 30 and _fuga(m) == "lontana",
        "fuga": _fuga(m),
        "ingresso": v.get("ingresso"),
        "contatto": v.get("contatto"),
        "connessione": v.get("connessione"),
        "energia": v.get("energia"),
        "dialogo": m.dialogo_attivo,
        "nodo": m.nodo_dialogo if m.dialogo_attivo else None,
        # il faro del casco esiste per il suono da quando lo porti
        "faro": _prop(m, "faro del casco", "pieno", "basso") if "faro del casco" in portati else None,
        "bengala": _prop(m, "bengala", "acceso", "spento"),
        "minaccia": v.get("minaccia"),
        "groviglio": "quieto" if congedo else _prop(m, "groviglio", "quieto", "desto"),
        "teca": _prop(m, "teca", "sigillata", "svuotata"),
        "seme": "vivente" if congedo else _prop(m, "seme", "vivente", "scuro"),
        "seme_con_te": "seme" in portati,
        "risuonatore": _prop(m, "risuonatore", "incastrato", "staccato"),
        "risuonatore_con_te": "risuonatore" in portati,
        "taglio": _intero(v.get("taglio")),
        "archivio": v.get("archivio"),
        "nota": v.get("nota"),
        "aggancio": v.get("aggancio"),
        "scansione": v.get("scansione"),
        "proiezione": v.get("proiezione"),
        "sistema": v.get("sistema"),
        "ricarica": v.get("ricarica"),
        "voce_nomi": v.get("voce dei nomi"),
        "porta_interna": _prop(m, "porta interna", "aperta", "chiusa"),
        "porta_circolare": _prop(m, "porta circolare", "aperta", "chiusa"),
        "grande_porta": _prop(m, "grande porta", "aperta", "chiusa"),
        "pannello": _prop(m, "pannello", "acceso", "spento"),
        "giuntura": (_prop(m, "giuntura", "compatta", "tagliata")
                     if giuntura is not None and giuntura.posizione is not None else None),
        "altare": _prop(m, "altare", "serrato", "schiuso"),
        "terminale": _prop(m, "terminale", "spento", "acceso"),
        "cristallo": _prop(m, "cristallo", "opaco", "attivo"),
        "disco": _prop(m, "disco", "incastrato", "staccato"),
        "kit": _prop(m, "kit", "chiuso", "aperto"),
        "cassetta": _prop(m, "cassetta di ferraglia", "chiusa", "aperta"),
        "registro": _prop(m, "registro di bordo", "intonso", "sfogliato"),
        "tacche": _prop(m, "tacche", "vergine", "segnata"),
        # innestata nella tuta, la cella non c'è più; posata per terra, sì
        "cella": "usata" if _posizione(m, "cella di riserva") is None else "intera",
        # quello che William ha inciso, e gli attrezzi che ha addosso: la taglierina suona se ha tagliato qualcosa
        "segnate": sorted(o.nome for o in m.oggetti.values() if "segnata" in o.proprieta),
        "segno": v.get("segno"),
        "attrezzi": sorted({"taglierina", "sintonizzatore"} & set(portati)),
        "diario": v.get("diario"),
        # il cilindro nella mano del Navarca e il sonaglio nel nido: presi, le viste delle due stanze non li
        # mostrano più (revisione 37, L17)
        # (il cilindro riportato lì non torna nella mano: revisione 44, MEM-13)
        "cilindro": "preso" if _prop(m, "cilindro mnemonico", "sfilato") else "al suo posto",
        "sonaglio": _al_suo_posto(m, "sonaglio", "nido"),
        # per l'ovale in alto a destra (revisione 44, MVT-5, MVT-11, MVT-21, PON-8): il seme che fluttua sopra i resti della
        # teca, il Sintonizzatore sul banco, le luci del Navarca nella fuga, e quali chiavi sono nella Grande Porta
        "seme_serra": "al suo posto" if _posizione(m, "seme") == "serra morente" and _prop(m, "seme", "stretto") else "preso",
        "sintonizzatore": _al_suo_posto(m, "sintonizzatore", "laboratorio di risonanza"),
        "navarca": _prop(m, "alcove", "svelata") is not None,
        "chiavi_messe": _chiavi_messe(m),
        "chiavi": _intero(v.get("chiavi")),
        "traduzione": _intero(v.get("traduzione")),
        "echi": _intero(v.get("echi")),
        "risonanze": _intero(v.get("risonanze")),
        "tracce": _intero(v.get("tracce")),
        # le cose che hanno già reso la loro eco
        "risonate": sorted(o.nome for o in m.oggetti.values()
                           if "risuonata" in o.proprieta or "risuonate" in o.proprieta),
        "esito": m.stato_partita,
    }


# Gli eventi per cambio di stato: (evento, stato, da, a). «da» None vuol dire
# «da qualunque valore»; un evento scatta quando lo stato passa da «da» ad «a».
_PASSAGGI = (
    # Atto I
    ("scansione_lunga", "scansione", "assente", "completa"),
    ("accostamento", "aggancio", "lontano", "accostato"),
    ("arpioni", "aggancio", "accostato", "fatto"),
    ("registro", "registro", "intonso", "sfogliato"),
    ("cassetta", "cassetta", "chiusa", "aperta"),
    ("kit", "kit", "chiuso", "aperto"),
    ("vestizione", "tuta", False, True),
    ("faro_basso", "faro", "pieno", "basso"),
    ("faro_pieno", "faro", "basso", "pieno"),
    ("cella", "cella", "intera", "usata"),
    # Atto II
    ("giuntura_trovata", "giuntura", None, "compatta"),
    ("giuntura_tagliata", "giuntura", "compatta", "tagliata"),
    ("varco_richiuso", "ingresso", "aperto", "richiuso"),
    ("pannello", "pannello", "spento", "acceso"),
    ("porta_interna", "porta_interna", "chiusa", "aperta"),
    ("primo_contatto", "contatto", "nuovo", "avvenuto"),
    ("risuonatore_staccato", "risuonatore", "incastrato", "staccato"),
    ("connessione", "connessione", "nuova", "avvenuta"),
    # Atto III
    ("groviglio_sente", "minaccia", "lontana", "vicina"),
    ("bengala_acceso", "bengala", "spento", "acceso"),
    ("bengala_spento", "bengala", "acceso", "spento"),
    ("tacche", "tacche", "vergine", "segnata"),
    ("grande_porta", "grande_porta", "chiusa", "aperta"),
    ("energia", "energia", "assente", "ripristinata"),
    ("ricarica", "ricarica", "disponibile", "usata"),
    ("dispositivo_medico", "cristallo", "opaco", "attivo"),
    ("altare", "altare", "serrato", "schiuso"),
    ("disco_liberato", "disco", "incastrato", "staccato"),
    ("teca_serra", "teca", "sigillata", "svuotata"),
    ("seme_preso", "seme_con_te", False, True),
    ("seme_lasciato", "seme_con_te", True, False),
    ("seme_spento", "seme", "vivente", "scuro"),
    ("risuonatore_preso", "risuonatore_con_te", False, True),
    ("risuonatore_lasciato", "risuonatore_con_te", True, False),
    ("archivio_saluta", "archivio", "intatto", "salutato"),
    ("archivio_forzato", "archivio", "intatto", "forzato"),
    ("postazione", "proiezione", "spenta", "attiva"),
    ("sistema", "sistema", "ignoto", "noto"),
    ("porta_tonda", "porta_circolare", "chiusa", "aperta"),
    ("nota_reattore", "nota", "ignota", "reattore"),
    ("nota_riconosciuta", "nota", None, "riconosciuta"),
    # Atto IV e V
    ("fuga", "fuga", "lontana", "iniziata"),
    ("groviglio_desto", "groviglio", "quieto", "desto"),
    ("voce_dei_nomi", "voce_nomi", "attesa", "udita"),
    ("voce_ascoltata", "voce_nomi", "udita", "ascoltata"),
    ("voce_taciuta", "voce_nomi", "udita", "taciuta"),
)

# Gli eventi per comando, dove lo stato può non cambiare: (verbo, cosa) → evento.
_PER_COMANDO = {
    ("ascolta", "reattore"): "reattore_ascoltato",
    ("tocca", "reattore"): "reattore_toccato",
    ("tocca", "venature spente"): "venature_spente",
    ("tocca", "venature verdi"): "venature_verdi",
    ("tocca", "risuonatore"): "risuonatore_toccato",
    ("suona", "sonaglio"): "sonaglio",
    ("usa", "sonaglio"): "sonaglio",
    ("ascolta", "radio"): "radio",
    ("ascolta", "scatola nera"): "scatola_nera",
}
# E quando quel comando suona davvero (revisione 44, PON-6): la radio senza nessuno a tiro è muta («Niente, a parte il mio
# fiato»), la scatola nera ha una cosa sola da dire, il risuonatore staccato non è più nella nicchia.
_SUONA_SE = {
    "radio": lambda prima, dopo: dopo["aggancio"] == "fatto",
    "scatola_nera": lambda prima, dopo: prima["diario"] != dopo["diario"],
    "risuonatore_toccato": lambda prima, dopo: dopo["risuonatore"] == "incastrato",
}

# Gli attrezzi, per verbo (bibbia sonora, §5.7): il suono dell'attrezzo al lavoro.
_ATTREZZO_DEL_VERBO = {"analizza": "multiscanner", "traduci": "matrice", "sintonizza": "sintonizzatore",
                       "taglia": "taglierina", "incidi": "taglierina", "stacca": "taglierina",
                       "firma": "taglierina", "completa": "taglierina"}
# Gli stati che cambiano quando la taglierina ha tagliato qualcosa.
_TAGLI = ("giuntura", "taglio", "risuonatore", "archivio", "segnate", "segno")
# E i tagli che non lasciano niente di cambiato, ma il getto c'è: il groviglio, il nodo, le due porte (revisione 44, blocco 4).
TAGLI_SENZA_SEGNO = ("Taglio un filamento.", "Il getto entra fra le fibre", "La taglierina apre un solco")


def _attrezzo(prima, dopo, comando, eventi=()):
    """L'attrezzo che in questo turno ha lavorato, o None. Il verbo non basta: davanti a una cosa che non c'è («Non vedo…»),
    senza l'attrezzo addosso («Mi serve il Sintonizzatore»), o quando William ci ripensa («Sollevo la taglierina, poi mi
    fermo») non deve suonare niente (revisione 44, PON-6)."""
    verbo, cosa = comando["verbo"], comando.get("cosa")
    su = (cosa, comando.get("secondo"))
    attrezzo = _ATTREZZO_DEL_VERBO.get(verbo) or ("taglierina" if verbo == "usa" and "taglierina" in su else None)
    if not cosa or not attrezzo:
        return None
    if attrezzo == "multiscanner":                  # sta sulla spalla della tuta; la nave la scandisce il computer di bordo
        lavora = dopo["tuta"] and cosa != "nave aliena"
    elif attrezzo == "matrice":                     # prima del relitto «è tutto nella mia lingua»
        lavora = dopo["tuta"] and dopo["ingresso"] == "richiuso"
    elif attrezzo == "sintonizzatore":
        lavora = attrezzo in prima["attrezzi"] and not prima["protezione"]
    else:
        lavora = attrezzo in prima["attrezzi"] and (
            any(prima[k] != dopo[k] for k in _TAGLI)
            or ("groviglio" in su and prima["stanza"] != dopo["stanza"])
            # «Il campo di stasi respinge il getto della taglierina»
            or (verbo == "usa" and "teca" in su and prima["teca"] == "sigillata")
            or any(parole in (e.get("testo") or "") for e in eventi for parole in TAGLI_SENZA_SEGNO))
    return attrezzo if lavora else None

# I segni tirati a sorte che non lasciano stato: l'inizio del loro testo.
SEGNI_A_SORTE = {
    "assestamento": "Da qualche parte nella nave qualcosa si assesta",
    "brusio_cala": "Nella cuffia il brusio cala fino quasi a sparire",
    "pareti_lampo": "Per un battito, qualcosa nelle pareti si accende tutto insieme",
    "crollo": "Da qualche parte dietro di me qualcosa crolla",
    "incrinature": "Le pareti si incrinano in lunghe linee verdi",
}

# Le battute dell'Anziano con la voce (progettazione/32-voci-lv-e-anziano.md, §3.5–3.7): le sue
# parole, quelle fra «», come sono nel gioco (ponte.fav). Il suono le fa sentire solo se a
# schermo ci sono proprio queste: la variante del benvenuto con le echi, per esempio, resta scritta.
# Dal 7 novembre 2026 (documento 33, RN-H1) le varianti sono tutte registrate: ventisei, una per file
# (audio/musica-ia/AN, il nome dopo «AN-nn-»); il congedo con l'ascolto è una presa nuova, sul testo rivisto.
# Si confrontano le parole, non la punteggiatura (il copione per la voce ne aveva una sua).
VOCI_ANZIANO = {
    "benvenuto": "Creatura di carbonio. Figlio delle stelle, forse. Benvenuto. So cosa cerchi: una "
                 "risposta. Ma io non sono che la memoria di una domanda. Sono quello che resta quando "
                 "il cantastorie è svanito: l'ultima frase, scritta nella luce.",
    "piccolo-vera": "Era l'unico nato durante il viaggio. Non vide mai i tre soli: disegnava quello "
                    "verso cui andavamo. Quando la nave si fermò, chiese perché, e nessuno di noi ebbe "
                    "il coraggio di rispondergli. Glielo hai detto tu. Siete arrivati. Era vero, ed era "
                    "la sola cosa che avesse bisogno di sentire.",
    'benvenuto-echi': "Creatura di carbonio. Figlio delle stelle, forse. Benvenuto. Hai ascoltato molte delle nostre voci. Ognuna ti è costata un po' del tuo fiato, e hai continuato. So cosa cerchi: una risposta. Ma io non sono che la memoria di una domanda. Sono quello che resta quando il cantastorie è svanito: l'ultima frase, scritta nella luce.",
    'benvenuto-risuonatore': "Porti con te le nostre voci. Le sento, tutte insieme, nella tua mano. Benvenuto lo stesso. Io non sono che la memoria di una domanda: l'ultima frase, scritta nella luce.",
    'benvenuto-risuonatore-echi': "Porti con te le nostre voci. Le sento, tutte insieme, nella tua mano. Benvenuto lo stesso. Prima di prenderle, molte le hai ascoltate una per una. Io non sono che la memoria di una domanda: l'ultima frase, scritta nella luce.",
    'silenzio': 'Restare è già una risposta. Pochi la danno.',
    'salto': 'Vivevamo sotto tre soli, e i tre soli si spegnevano. Mettemmo quello che eravamo in un canto e in un seme, e facemmo il Grande Salto. Il viaggio durò una vita sola. Poi arrivammo, e la nave si fermò.',
    'salto-stele': 'La Stele dice che non piangemmo il nostro mondo. Piangemmo.',
    'memoria': 'Quasi niente. Gli archivi sono polvere, i corpi sono nelle capsule, i nomi si sono persi.',
    'memoria-echi': 'Quasi niente. Gli archivi sono polvere, i corpi sono nelle capsule, i nomi si sono persi. Le voci, almeno, le hai sentite tu, una per una.',
    'memoria-forzato': "Quasi niente. La nostra memoria me l'hai portata tu, ma l'hai presa con il fuoco, e il fuoco ne ha bruciata una parte: dove cerco, a tratti, non trovo niente. Avevi fretta. I vivi ne hanno sempre.",
    'memoria-forzato-echi': "Quasi niente. La nostra memoria me l'hai portata tu, ma l'hai presa con il fuoco, e il fuoco ne ha bruciata una parte: dove cerco, a tratti, non trovo niente. Avevi fretta. I vivi ne hanno sempre. Le voci, almeno, le hai sentite tu, una per una.",
    'memoria-salutato': "Quasi niente. La nostra memoria me l'hai portata tu, intera: hai aspettato che il pilastro ti salutasse. L'Archivista aveva posto per una cosa sola, e ha salvato la pioggia. Il rumore che faceva sui tetti di casa, sotto i tre soli.",
    'altro': "Lo sentimmo arrivare. Camminava per la nave come cammini tu, contando. Cercò la chiave della teca, scese dove crescono le cose che abbiamo sbagliato noi, e tornò su senza. Lo ascoltammo fino all'ultimo fiato, a mezzo metro dal seme. Non potevamo rispondergli. La nave non aveva più forza per parlare. Sei stato tu a riaccendere la luce in cui ti parlo.",
    'aiuto': 'No. Potevamo solo ascoltarlo. È quello che abbiamo fatto, per tutto il tempo che gli è rimasto. Non è poco. Non è abbastanza.',
    'prezzo': 'Lo so. Tu sei ancora qui.',
    'piccolo': "Era l'unico nato durante il viaggio. Non vide mai i tre soli: gli raccontavamo del sole verso cui andavamo, e lui lo disegnava, ogni giorno, sulle pareti. Quando la nave si fermò, chiese perché. Nessuno di noi ebbe il coraggio di dirgli che arrivare voleva dire fermarsi, e che fermarsi voleva dire questo.",
    'piccolo-incerta': "Era l'unico nato durante il viaggio. Non vide mai i tre soli: disegnava quello verso cui andavamo. Quando la nave si fermò, chiese perché. Gli hai detto che non lo sapevi. Neanche noi lo sapevamo dire. Almeno tu l'hai detto.",
    'piccolo-taciuta': "Era l'unico nato durante il viaggio. Non vide mai i tre soli: disegnava quello verso cui andavamo. Quando la nave si fermò, chiese perché. Hai ascoltato senza rispondere, fino alla fine. Hai sentito anche cosa gli dicemmo noi: domani. È quello che facemmo, per tutto il tempo che restava.",
    'sangue': 'Abbiamo seminato in un mondo scelto perché la vita ci attecchisse. Se abbia attecchito, da qui non potevamo saperlo. Non lo sappiamo nemmeno adesso, che sei qui. Ma tu sei qui.',
    'tracce': 'Lo so. Ho sentito la tua mano sulla pietra, goffa accanto alla nostra. Non cambierà niente: forse diventeranno polvere insieme alla nave. Ma li hai fatti lo stesso, per la stessa ragione per cui qualcuno, prima di te, incise tre tacche in una parete che nessuno avrebbe più letto.',
    'tracce-firma': "Lo so. Hai firmato accanto a lui, sulla sua placca: adesso lì non c'è più un uomo solo. Non cambierà niente, forse. Ma l'hai fatto per la stessa ragione per cui lui incise tre tacche in una parete che nessuno avrebbe più letto.",
    'tracce-parola': "Lo so. Hai finito la sua frase: aveva ragione, e adesso è scritto. Non cambierà niente, forse. Ma l'hai fatto per la stessa ragione per cui lui incise tre tacche in una parete che nessuno avrebbe più letto.",
    'musica': 'Lo senti. Le tue macchine traducono le parole, e le parole erano la parte più piccola.',
    'congedo': 'Allora è ora. La nostra canzone è finita da tempo; a te resta del fiato. Vivi.',
    'congedo-ascolto': 'Allora è ora. La nostra canzone è finita da tempo; a te resta del fiato. Vivi. Grazie di essere rimasto.',
}


# Le voci della nave (progettazione/35-le-voci-non-william.md): le echi, le registrazioni dello scanner, l'ultima
# voce. Per ogni battuta registrata (audio/musica-ia/NV, il nome del file senza «.mp3») le sue parole fra «», un
# frammento per coppia di «», come sono nel gioco. Il suono la fa sentire solo se a schermo ci sono proprio questi
# frammenti, in fila e interi: le varianti più corte (la lastra letta con la matrice già avanti, per esempio)
# restano scritte. Quello che il traduttore non dice, «(intraducibile: …)», non conta: al suo posto c'è un tic.
# Il giro del Piccolo e la sua metà li fa suonare il motore, che segue il dialogo; qui servono al collaudo.
VOCI_NAVE = {
    'NV-01-senza-ruolo': ('Io non volevo salire. Hanno letto il mio nome, e sono salito. A casa ho lasciato la finestra aperta. Me ne ricordo adesso, che hanno chiuso la porta.',),
    'NV-02-capitano': ('Rotta impostata. Lasciamo il sistema trino. I motori reggeranno quanto basta: non serve che reggano il ritorno.',),
    'NV-03-carico': ('Il Seme è sigillato. Ho controllato ogni capsula tre volte. Se tutto il resto fallisse, questo deve arrivare. Deve.',),
    'NV-03b-carico-gole': ('…non tiene più…',),
    'NV-03c-carico-deve': ('Deve.',),
    'NV-04-bordo': ('Porta esterna sigillata, protocollo del silenzio attivato.', 'La musica ha trovato la sua ultima casa. Che continui, oltre il freddo, oltre il buio.'),
    'NV-05-botanico': ("Stanno morendo tutte. Il filtro dell'aria è collassato, non c'è più acqua. Ho chiuso il Seme nella teca, ma la chiave è rimasta giù, al vivaio, e giù non si passa più. Quelli delle teche cercano il sole che gli avevamo promesso. Vanno dove c'è caldo. Vanno dove c'è luce.",),
    'NV-05b-botanico-profondo': ("Uno. Ne ho salvato uno. Quelli delle teche li ho rovinati io: volevo qualcosa di verde da far vedere all'arrivo, e ho forzato la crescita, senza terra, senza sole. Sono cresciuti lo stesso, e non sanno smettere. Sono miei.",),
    'NV-06-medico': ('I sistemi vitali sono spenti. Sono morti tutti nel sonno. Il freddo… il freddo è stato misericordioso.',),
    'NV-07-navarca': ("Questo sarà il mio ultimo ciclo di veglia. Ho chiesto di restare l'ultimo. Qualcuno deve spegnere le luci, quando tutti se ne sono andati. È… è un onore.",),
    'NV-07b-navarca-profondo': ("Mi domando se qualcuno verrà. È tardi per salvarci, lo era già prima che io nascessi. Verrà per vedere, magari. Per sapere che siamo stati qui. Se sei tu che ascolti, da qualunque tempo tu venga: ho tenuto le luci accese fino all'ultimo respiro. Non contro il buio. Perché tu trovassi la strada.",),
    'NV-07c-navarca-dormi': ('Dormi. Domani te lo dico.',),
    'NV-08-piccolo': ('…perché non si muove… perché nessuno…',),
    'NV-08b-piccolo-mezza': ('…perché non si muove…',),
    'NV-09-navigazione': ('La rotta è confermata e sigillata nei cristalli. Fra quattro milioni e settecentomila cicli il sistema bersaglio sarà maturo. Noi non ci saremo.',),
    'NV-10-scriba': ("L'ultima iscrizione è finita. Sulla Stele c'è tutto quello che ci hanno chiesto di ricordare, e ogni solco è dritto. Le mie dita non lo sono più. Non so se qualcuno la leggerà mai.",),
    'NV-11-custode': ('Il silenzio non è assenza. È la forma che prende la memoria quando le parole finiscono. Ci ho messo tutta la vita a impararlo. Soltanto adesso capisco che era vero.',),
    'NV-11b-custode-profondo': ("L'ultima riga del fregio l'ho incisa io. Di notte, da solo, quando nella sala non c'era più nessuno. Ho insegnato il silenzio per tutta la vita, e quella notte non lo reggevo. Ho scritto che qualcuno avrebbe letto. Non ci credevo. Non ci credo nemmeno adesso.",),
    'NV-12-ingegnere': ('La risonanza è instabile! Il cristallo non regge il carico! Evacuate il settore, subito!', 'Non ci riesco. Se lascio il generatore adesso il campo crolla, e con lui tutta la Sezione Seme. Voi andate. Io resto.'),
    'NV-12b-ingegnere-profondo': ("Li ho scritti tutti, qui sul banco. Ogni nome di chi è salito sulle navi, e ogni nome di chi è rimasto quaggiù con me a tenere fermo il campo. Dopo di noi non li leggerà nessuno. Vanno detti ad alta voce ancora una volta, finché c'è una voce che li dice. Allora li dico. Uno per uno. Piano. Finché la voce regge.",),
    'NV-12c-ingegnere-gole': ('…il campo, tenetelo…',),
    'NV-13-archivista': ("Registro dell'Archivista, ciclo… non ha più importanza. Le matrici si sfaldano più in fretta di quanto riesca a copiarle. In questo cristallo c'è posto per una cosa sola. Ho scelto. Fine della registrazione.",),
    'NV-13b-archivista-breve': ("In questo cristallo c'è posto per una cosa sola. Ho scelto. Fine della registrazione.",),
    'NV-14-lastra': ('…giorno del Grande Salto… (intraducibile: canto-radice)… le tre lune danzano fredde… il Viaggio è il nostro (intraducibile: dovere-gioia)… presto vedremo nuove stelle…',),
    'NV-14b-cilindro': ("…il legame che ci teneva insieme si affievolisce. I cicli sono quasi compiuti. Il Grande Salto è riuscito, ma il nostro tempo finisce. Lasciamo questa eco… questo (intraducibile: seme-dell'anima)… perché continui… anche dopo di noi…",),
    'NV-14c-stele': ("Quando i tre soli sanguinarono, sapemmo che il tempo era cenere. Non piangemmo il nostro mondo, perché il mondo è un'idea, e le idee non muoiono. Lo affidammo al Grande Vuoto, perché un seme nuovo potesse attecchire in una terra non ancora scritta. Il nostro corpo è polvere, ma il nostro ricordo è una stella.",),
    'NV-15-ultima-voce': ('…non… prendere…', '…comporre…', 'Musica.', 'Vivi.'),
}


# Le battute di Yusuf (documento 35, §1; strumenti/audio/voce_yusuf.py): la voce clonata dell'autore, già passata
# dalla radio di plancia (atto I) o dal canale instabile della fuga. Vanno con l'evento «voci», come le voci della
# nave; il motore le fa uscire asciutte, non nella cuffia. Il conto sottovoce del credito sta fuori dalle «».
VOCI_YUSUF = {
    "YU-01-apertura": ("Magazzino Quattro.", "William. Se è per il credito, la risposta è quella di martedì."),
    "YU-02-apertura-pezzo": ("Magazzino Quattro.", "Ce l'hai il mio pezzo? No. E allora cosa chiami a fare, William."),
    "YU-03-credito": ("Sei settimane, William. Ti ho mandato i filtri, le guarnizioni e la cella buona, e da te non è "
                      "arrivato niente.", "No. Portami qualcosa da vendere, e ne riparliamo."),
    "YU-04-cosa": ("Una cosa.", "Tagliane un pezzo. Uno solo, pulito, e portamelo. Se è roba che l'archivio non "
                   "conosce, il compratore lo trovo io. E in fretta."),
    "YU-05-qualcuno": ("Dentro una cosa così?", "Allora non è roba mia, William. E nemmeno tua.",
                       "Ma dentro non c'è mai nessuno."),
    "YU-06-voce": ("Allora sei messo peggio di quanto pensassi.",),
    "YU-07-fuga-pezzo": ("William. Ce l'hai, il mio pezzo?", "William?"),
    "YU-08-fuga-nessuno": ("William.", "Niente. Volevo sapere se c'eri."),
}

# Le battute di Yusuf con il racconto di William in mezzo (documento 41, §5; l'autore, 17 novembre 2026: «Sì,
# dividile»): un file per frase fra «» (strumenti/audio/voce_yusuf.py, PARTI). Il ponte riconosce la battuta intera e
# manda le parti, ognuna dove sta la sua frase, così le prese di William che stanno fra l'una e l'altra parlano lì.
PARTI_YUSUF = {
    "YU-01-apertura": ("YU-01a-apertura", "YU-01b-apertura"),
    "YU-02-apertura-pezzo": ("YU-02a-apertura-pezzo", "YU-02b-apertura-pezzo"),
    "YU-03-credito": ("YU-03a-credito", "YU-03b-credito"),
    "YU-04-cosa": ("YU-04a-cosa", "YU-04b-cosa"),
    "YU-05-qualcuno": ("YU-05a-qualcuno", "YU-05b-qualcuno", "YU-05c-qualcuno"),
    "YU-07-fuga-pezzo": ("YU-07a-fuga-pezzo", "YU-07b-fuga-pezzo"),
    "YU-08-fuga-nessuno": ("YU-08a-fuga-nessuno", "YU-08b-fuga-nessuno"),
}
assert all(len(PARTI_YUSUF[n]) == len(VOCI_YUSUF[n]) for n in PARTI_YUSUF)


# La scatola nera di L.V. nella serra (vita.fav; documento 35, V4): «Elio» di Google, sul nastro vecchio dell'intro,
# con i due buchi che il testo cita. Va con l'evento «voci»; il motore la fa uscire asciutta, come Yusuf.
VOCI_LV = {
    "LV-02-scatola-serra": (
        "…acqua finita ieri. Il riscaldamento stanotte. Il numero dell'aria lo leggo, e me lo scordo…",
        '…volevo andarmene. Ho firmato tutto, al medico ho detto quello che voleva sentirsi dire. Una mi aveva detto di restare. Le ho detto che aveva ragione, e poi sono partito…',
        "…la chiave della teca non c'è. Dev'essere giù, dove crescono quelle cose. Ci sono sceso, e mi hanno preso il cavo, capisci? Sono tornato su a tentoni, con la mano sulla parete fredda, che lì non ti seguono…",
        '…Matthew. Se mi senti: ci ho provato. Con te, dico. Non so se è servito…',
    ),
}
# La stessa in tre file, tagliati nei due buchi: lì William dice «Un buco.» e «Un buco più lungo.» (documento 41, §5).
# Un nome per ogni frase fra «» del testo; None: quella frase sta nel file di prima.
PARTI_LV = {"LV-02-scatola-serra": ("LV-02a-scatola-serra", "LV-02b-scatola-serra", "LV-02c-scatola-serra", None)}
assert all(len(PARTI_LV[n]) == len(VOCI_LV[n]) for n in PARTI_LV)
# E tre voci della nave (revisione 44, VOC-4): «Poi d'un fiato, come una formula imparata a memoria:», «Poi, più piano:» e le
# parole intorno all'ultima voce William le dice fra una parte e l'altra (strumenti/audio/voci_nave.py, PARTI).
PARTI_NAVE = {n: tuple(f"{n}-{k + 1}" for k in range(len(VOCI_NAVE[n])))
              for n in ("NV-04-bordo", "NV-12-ingegnere", "NV-15-ultima-voce")}
PARTI = {**PARTI_YUSUF, **PARTI_LV, **PARTI_NAVE}


# La voce di servizio (documento 35, §11; doppiaggio/servizio/): la tuta e il gioco che parlano a chi gioca, «Kira»
# di Google. Per ogni parte (audio/musica-ia/SV, il nome del file senza «.mp3») il tipo e il testo com'è nel gioco,
# dal manifest (strumenti/audio/voce_servizio.py, strumenti/audio/taglia_servizio.py; il collaudo controlla che
# questa tabella e il manifest dicano le stesse cose). Il suono la fa sentire quando a schermo c'è proprio quel
# testo: i suggerimenti con la loro parentesi intera, la matrice dall'inizio della parentesi, il resto com'è.
# PROTEZIONE VITALE detta da William dopo un articolo («con la PROTEZIONE VITALE la tuta…») resta sua. La riga del
# registro di bordo che chiude i finali (il tipo «registro») la dice il computer di bordo, con la stessa voce: arriva
# dopo il tempo che serve a leggere il finale (`_dopo_registro`).
# La cifra dell'aria sul visore («ARIA 28%», il tipo «aria») la legge la tuta, una parte per valore da 0 a 100
# (l'autore, 19 novembre 2026): finché una parte non ha il suo file, il motore la salta.
VOCI_SERVIZIO = {
    'SV-01-protezione-vitale': ('protezione', 'PROTEZIONE VITALE'),
    'SV-02-canale-aperto-da-remoto': ('schermo', 'CANALE APERTO DA REMOTO'),
    'SV-03-chiusura-rifiutata': ('schermo', 'CHIUSURA RIFIUTATA'),
    'SV-04-materiale-non-in-archivio': ('schermo', 'MATERIALE NON IN ARCHIVIO'),
    'SV-05-sotto-protezione-vitale': ('schermo', 'SOTTO 30, PROTEZIONE VITALE'),
    'SV-06-analisi-biometrica-specie-homo': ('lettura', "ANALISI BIOMETRICA — specie: Homo sapiens. Età al decesso: trentacinque anni circa. Cause: anossia, ipotermia. Decesso stimato: centocinquant'anni fa, con lo stesso margine d'errore della giuntura."),
    'SV-07-analisi-dell-archivio-centrale': ('lettura', "ANALISI DELL'ARCHIVIO CENTRALE — integrità dei dati stimata: 0,001%. Corruzione a cascata per degradazione entropica, perdita irreversibile."),
    'SV-08-analisi-manifattura-origine-terrestre': ('lettura', "ANALISI MANIFATTURA — origine terrestre, centocinquant'anni circa, modello fuori produzione. IDENTIFICAZIONE MISSIONE — logo: AURORA-7. Esplorazione in solitaria, non documentata negli archivi pubblici."),
    'SV-09-flora-di-xylos-deceduto': ('lettura', '‹FLORA DI XYLOS› — deceduto. ‹FORMA SILICEA: COSTRUTTORE› — deceduto.'),
    'SV-10-lettura-fauna-dei-tre': ('lettura', 'LETTURA: ‹FAUNA DEI TRE SOLI: GRANDE PASCOLATORE› — deceduto. Integrità genomica 0,02%.'),
    'SV-11-lunghezza-trecentoquaranta-metri-massa': ('lettura', 'Lunghezza: trecentoquaranta metri. Massa: stima incerta, il doppio della Santa Maria. Composizione:'),
    'SV-12-matrice-cento-completata': ('matrice', 'MATRICE DI TRADUZIONE: 100% — DECODIFICA COMPLETATA'),
    'SV-13-matrice-cento': ('matrice', 'Matrice di traduzione: 100%'),
    'SV-14-matrice-diciotto': ('matrice', 'Matrice di traduzione: 18%'),
    'SV-15-matrice-quattro': ('matrice', 'Matrice di traduzione: 4%'),
    'SV-16-matrice-settantacinque': ('matrice', 'Matrice di traduzione: 75%'),
    'SV-17-adesso-puoi-accostare': ('suggerimento', 'Adesso puoi ACCOSTARE.'),
    'SV-18-analizza-lo-scafo-nero': ('suggerimento', 'ANALIZZA lo scafo nero.'),
    'SV-19-analizzala': ('suggerimento', 'ANALIZZALA.'),
    'SV-20-analizzale': ('suggerimento', 'ANALIZZALE.'),
    'SV-21-analizzali': ('suggerimento', 'ANALIZZALI.'),
    'SV-22-analizzalo': ('suggerimento', 'ANALIZZALO.'),
    'SV-23-firma-la-placca-oppure': ('suggerimento', 'FIRMA LA PLACCA, oppure COMPLETA LA PAROLA.'),
    'SV-24-firma-la-placca': ('suggerimento', 'FIRMA LA PLACCA.'),
    'SV-25-parla-con-l-anziano': ('suggerimento', "PARLA CON L'ANZIANO."),
    'SV-26-per-ascoltarla-ascolta-la': ('suggerimento', 'Per ascoltarla: ASCOLTA LA SCATOLA NERA.'),
    'SV-27-per-ascoltarla-ascolta-la-tuta': ('suggerimento', 'Per ascoltarla: ASCOLTA LA SCATOLA NERA. La corrente gliela darebbe la tua tuta.'),
    'SV-28-per-chiamare-yusuf-parla': ('suggerimento', 'Per chiamare Yusuf: PARLA CON YUSUF.'),
    'SV-29-per-liberarlo-dalla-nicchia': ('suggerimento', 'Per liberarlo dalla nicchia: STACCA IL RISUONATORE.'),
    'SV-30-per-portarti-vicino-alla': ('suggerimento', 'Per portarti vicino alla massa: ACCOSTA.'),
    'SV-31-per-studiarla-meglio-analizzala': ('suggerimento', 'Per studiarla meglio: ANALIZZALA.'),
    'SV-32-per-svegliarla-usa-la': ('suggerimento', 'Per svegliarla: USA LA POSTAZIONE.'),
    'SV-33-prima-accosta': ('suggerimento', 'Prima ACCOSTA.'),
    'SV-34-ricarica-la-tuta-se': ('suggerimento', 'RICARICA LA TUTA, se ti serve aria: una volta sola.'),
    'SV-35-sintonizza-le-cose-delle': ('suggerimento', 'SINTONIZZA le cose delle stanze silenziose. Ascoltare costa aria.'),
    'SV-36-staccalo': ('suggerimento', 'STACCALO.'),
    'SV-37-suona-il-sonaglio-se': ('suggerimento', 'SUONA IL SONAGLIO, se vuoi ascoltarlo.'),
    'SV-38-traducila': ('suggerimento', 'TRADUCILA.'),
    'SV-39-traducile': ('suggerimento', 'TRADUCILE.'),
    'SV-40-traducili': ('suggerimento', 'TRADUCILI.'),
    'SV-41-usala': ('suggerimento', 'USALA.'),
    'SV-42-registro-magazzino-quattro': ('registro', 'Registro di bordo, TSC-1972. Operatore W. T. Eriksonn. Carico: un manufatto, origine non dichiarata. Destinazione: Magazzino Quattro.'),
    'SV-43-registro-da-dichiarare': ('registro', "Registro di bordo, TSC-1972. Operatore W. T. Eriksonn. Carico: un manufatto. Nient'altro da dichiarare."),
    'SV-44-registro-da-registrare': ('registro', 'Registro di bordo, TSC-1972. Operatore W. T. Eriksonn. Nessun evento da registrare.'),
    'SV-45-registro-carico-nessuno': ('registro', 'Registro di bordo, TSC-1972. Operatore W. T. Eriksonn. Rotta ripresa. Carico: nessuno.'),
    'SV-46-aria-zero-per-cento': ('aria', 'ARIA 0%'),
    'SV-47-aria-uno-per-cento': ('aria', 'ARIA 1%'),
    'SV-48-aria-due-per-cento': ('aria', 'ARIA 2%'),
    'SV-49-aria-tre-per-cento': ('aria', 'ARIA 3%'),
    'SV-50-aria-quattro-per-cento': ('aria', 'ARIA 4%'),
    'SV-51-aria-cinque-per-cento': ('aria', 'ARIA 5%'),
    'SV-52-aria-sei-per-cento': ('aria', 'ARIA 6%'),
    'SV-53-aria-sette-per-cento': ('aria', 'ARIA 7%'),
    'SV-54-aria-otto-per-cento': ('aria', 'ARIA 8%'),
    'SV-55-aria-nove-per-cento': ('aria', 'ARIA 9%'),
    'SV-56-aria-dieci-per-cento': ('aria', 'ARIA 10%'),
    'SV-57-aria-undici-per-cento': ('aria', 'ARIA 11%'),
    'SV-58-aria-dodici-per-cento': ('aria', 'ARIA 12%'),
    'SV-59-aria-tredici-per-cento': ('aria', 'ARIA 13%'),
    'SV-60-aria-quattordici-per-cento': ('aria', 'ARIA 14%'),
    'SV-61-aria-quindici-per-cento': ('aria', 'ARIA 15%'),
    'SV-62-aria-sedici-per-cento': ('aria', 'ARIA 16%'),
    'SV-63-aria-diciassette-per-cento': ('aria', 'ARIA 17%'),
    'SV-64-aria-diciotto-per-cento': ('aria', 'ARIA 18%'),
    'SV-65-aria-diciannove-per-cento': ('aria', 'ARIA 19%'),
    'SV-66-aria-venti-per-cento': ('aria', 'ARIA 20%'),
    'SV-67-aria-ventuno-per-cento': ('aria', 'ARIA 21%'),
    'SV-68-aria-ventidue-per-cento': ('aria', 'ARIA 22%'),
    'SV-69-aria-ventitre-per-cento': ('aria', 'ARIA 23%'),
    'SV-70-aria-ventiquattro-per-cento': ('aria', 'ARIA 24%'),
    'SV-71-aria-venticinque-per-cento': ('aria', 'ARIA 25%'),
    'SV-72-aria-ventisei-per-cento': ('aria', 'ARIA 26%'),
    'SV-73-aria-ventisette-per-cento': ('aria', 'ARIA 27%'),
    'SV-74-aria-ventotto-per-cento': ('aria', 'ARIA 28%'),
    'SV-75-aria-ventinove-per-cento': ('aria', 'ARIA 29%'),
    'SV-76-aria-trenta-per-cento': ('aria', 'ARIA 30%'),
    'SV-77-aria-trentuno-per-cento': ('aria', 'ARIA 31%'),
    'SV-78-aria-trentadue-per-cento': ('aria', 'ARIA 32%'),
    'SV-79-aria-trentatre-per-cento': ('aria', 'ARIA 33%'),
    'SV-80-aria-trentaquattro-per-cento': ('aria', 'ARIA 34%'),
    'SV-81-aria-trentacinque-per-cento': ('aria', 'ARIA 35%'),
    'SV-82-aria-trentasei-per-cento': ('aria', 'ARIA 36%'),
    'SV-83-aria-trentasette-per-cento': ('aria', 'ARIA 37%'),
    'SV-84-aria-trentotto-per-cento': ('aria', 'ARIA 38%'),
    'SV-85-aria-trentanove-per-cento': ('aria', 'ARIA 39%'),
    'SV-86-aria-quaranta-per-cento': ('aria', 'ARIA 40%'),
    'SV-87-aria-quarantuno-per-cento': ('aria', 'ARIA 41%'),
    'SV-88-aria-quarantadue-per-cento': ('aria', 'ARIA 42%'),
    'SV-89-aria-quarantatre-per-cento': ('aria', 'ARIA 43%'),
    'SV-90-aria-quarantaquattro-per-cento': ('aria', 'ARIA 44%'),
    'SV-91-aria-quarantacinque-per-cento': ('aria', 'ARIA 45%'),
    'SV-92-aria-quarantasei-per-cento': ('aria', 'ARIA 46%'),
    'SV-93-aria-quarantasette-per-cento': ('aria', 'ARIA 47%'),
    'SV-94-aria-quarantotto-per-cento': ('aria', 'ARIA 48%'),
    'SV-95-aria-quarantanove-per-cento': ('aria', 'ARIA 49%'),
    'SV-96-aria-cinquanta-per-cento': ('aria', 'ARIA 50%'),
    'SV-97-aria-cinquantuno-per-cento': ('aria', 'ARIA 51%'),
    'SV-98-aria-cinquantadue-per-cento': ('aria', 'ARIA 52%'),
    'SV-99-aria-cinquantatre-per-cento': ('aria', 'ARIA 53%'),
    'SV-100-aria-cinquantaquattro-per-cento': ('aria', 'ARIA 54%'),
    'SV-101-aria-cinquantacinque-per-cento': ('aria', 'ARIA 55%'),
    'SV-102-aria-cinquantasei-per-cento': ('aria', 'ARIA 56%'),
    'SV-103-aria-cinquantasette-per-cento': ('aria', 'ARIA 57%'),
    'SV-104-aria-cinquantotto-per-cento': ('aria', 'ARIA 58%'),
    'SV-105-aria-cinquantanove-per-cento': ('aria', 'ARIA 59%'),
    'SV-106-aria-sessanta-per-cento': ('aria', 'ARIA 60%'),
    'SV-107-aria-sessantuno-per-cento': ('aria', 'ARIA 61%'),
    'SV-108-aria-sessantadue-per-cento': ('aria', 'ARIA 62%'),
    'SV-109-aria-sessantatre-per-cento': ('aria', 'ARIA 63%'),
    'SV-110-aria-sessantaquattro-per-cento': ('aria', 'ARIA 64%'),
    'SV-111-aria-sessantacinque-per-cento': ('aria', 'ARIA 65%'),
    'SV-112-aria-sessantasei-per-cento': ('aria', 'ARIA 66%'),
    'SV-113-aria-sessantasette-per-cento': ('aria', 'ARIA 67%'),
    'SV-114-aria-sessantotto-per-cento': ('aria', 'ARIA 68%'),
    'SV-115-aria-sessantanove-per-cento': ('aria', 'ARIA 69%'),
    'SV-116-aria-settanta-per-cento': ('aria', 'ARIA 70%'),
    'SV-117-aria-settantuno-per-cento': ('aria', 'ARIA 71%'),
    'SV-118-aria-settantadue-per-cento': ('aria', 'ARIA 72%'),
    'SV-119-aria-settantatre-per-cento': ('aria', 'ARIA 73%'),
    'SV-120-aria-settantaquattro-per-cento': ('aria', 'ARIA 74%'),
    'SV-121-aria-settantacinque-per-cento': ('aria', 'ARIA 75%'),
    'SV-122-aria-settantasei-per-cento': ('aria', 'ARIA 76%'),
    'SV-123-aria-settantasette-per-cento': ('aria', 'ARIA 77%'),
    'SV-124-aria-settantotto-per-cento': ('aria', 'ARIA 78%'),
    'SV-125-aria-settantanove-per-cento': ('aria', 'ARIA 79%'),
    'SV-126-aria-ottanta-per-cento': ('aria', 'ARIA 80%'),
    'SV-127-aria-ottantuno-per-cento': ('aria', 'ARIA 81%'),
    'SV-128-aria-ottantadue-per-cento': ('aria', 'ARIA 82%'),
    'SV-129-aria-ottantatre-per-cento': ('aria', 'ARIA 83%'),
    'SV-130-aria-ottantaquattro-per-cento': ('aria', 'ARIA 84%'),
    'SV-131-aria-ottantacinque-per-cento': ('aria', 'ARIA 85%'),
    'SV-132-aria-ottantasei-per-cento': ('aria', 'ARIA 86%'),
    'SV-133-aria-ottantasette-per-cento': ('aria', 'ARIA 87%'),
    'SV-134-aria-ottantotto-per-cento': ('aria', 'ARIA 88%'),
    'SV-135-aria-ottantanove-per-cento': ('aria', 'ARIA 89%'),
    'SV-136-aria-novanta-per-cento': ('aria', 'ARIA 90%'),
    'SV-137-aria-novantuno-per-cento': ('aria', 'ARIA 91%'),
    'SV-138-aria-novantadue-per-cento': ('aria', 'ARIA 92%'),
    'SV-139-aria-novantatre-per-cento': ('aria', 'ARIA 93%'),
    'SV-140-aria-novantaquattro-per-cento': ('aria', 'ARIA 94%'),
    'SV-141-aria-novantacinque-per-cento': ('aria', 'ARIA 95%'),
    'SV-142-aria-novantasei-per-cento': ('aria', 'ARIA 96%'),
    'SV-143-aria-novantasette-per-cento': ('aria', 'ARIA 97%'),
    'SV-144-aria-novantotto-per-cento': ('aria', 'ARIA 98%'),
    'SV-145-aria-novantanove-per-cento': ('aria', 'ARIA 99%'),
    'SV-146-aria-cento-per-cento': ('aria', 'ARIA 100%'),
    # (da qui in giù le parti aggiunte dopo, nell'ordine in cui sono nate; una che non ha ancora il suo file, il motore la salta)
    'SV-147-strappa-il-groviglio': ('suggerimento', 'STRAPPA IL GROVIGLIO.'),
    'SV-148-analisi-biometrica-specie-homo-fa': ('lettura', "ANALISI BIOMETRICA — specie: Homo sapiens. Età al decesso: trentacinque anni circa. Cause: anossia, ipotermia. Decesso stimato: centocinquant'anni fa."),
    'SV-149-se-vuoi-passare-lo': ('suggerimento', 'Se vuoi passare lo stesso, ripeti.'),
    'SV-150-se-vuoi-farlo-lo': ('suggerimento', 'Se vuoi farlo lo stesso, ripeti.'),
}


def _frammenti(testo):
    """I frammenti fra «» di un testo, ognuno come la fila delle sue parole (minuscole, senza
    punteggiatura e senza le parentesi del traduttore)."""
    return [parole for _, parole in _frammenti_dove(testo)]


def _frammenti_dove(testo):
    """Come `_frammenti`, con il punto del testo in cui ogni frammento comincia."""
    testo = testo.replace("’", "'")
    out = []
    for m in re.finditer(r"«([^»]*)»", testo):
        parole = tuple(re.findall(r"\w+", re.sub(r"\([^)]*\)", " ", m.group(1)).lower()))
        if parole:
            out.append((m.start(), parole))
    return out


def _cerca_servizio():
    out = []
    for nome, (tipo, testo) in VOCI_SERVIZIO.items():
        testo = testo.replace("’", "'")
        if tipo == "suggerimento":
            testo = "(" + testo + ")"
        elif tipo == "matrice":
            testo = "(" + testo
        out.append((nome, tipo, testo))
    return out


_SERVIZIO_CERCA = _cerca_servizio()
_ARTICOLO = re.compile(r"\b(?:la|della|alla|nella|dalla|sulla)\s+$", re.I)


def _servizio(testo):
    """Le parti della voce di servizio che un testo ha a schermo: (punto del testo, nome), in ordine; dove due si
    sovrappongono vale la più lunga («SOTTO 30, PROTEZIONE VITALE» contiene «PROTEZIONE VITALE»)."""
    testo = testo.replace("’", "'")
    trovate = []
    for nome, tipo, cerca in _SERVIZIO_CERCA:
        i = testo.find(cerca)
        while i >= 0:
            if not (tipo == "protezione" and _ARTICOLO.search(testo[max(0, i - 12):i])):
                trovate.append((i, i + len(cerca), nome))
            i = testo.find(cerca, i + 1)
    out = []
    for a, b, nome in sorted(trovate, key=lambda x: -(x[1] - x[0])):
        if all(b <= a2 or a >= b2 for a2, b2, _ in out):
            out.append((a, b, nome))
    return [(a, nome) for a, _, nome in sorted(out)]


_VOCI_NAVE_FRAMMENTI = sorted(((nome, tuple(_frammenti("".join(f"«{x}»" for x in frammenti))))
                               for nome, frammenti in {**VOCI_NAVE, **VOCI_YUSUF, **VOCI_LV}.items()), key=lambda v: -len(v[1]))


# Quante parole al secondo legge chi gioca: per far arrivare la riga del registro di bordo quando ci arriva lui.
LETTURA_PAROLE_AL_SECONDO = 3.0


def _dopo_registro(eventi):
    """I secondi dopo i quali il computer di bordo dice la riga del registro: il tempo di leggere il finale che la
    precede (fra 3 e 90 secondi); None se nel turno non c'è."""
    for e in eventi:
        t = e.get("testo")
        if isinstance(t, str) and "Registro di bordo, TSC-1972." in t:
            prima = t[:t.index("Registro di bordo, TSC-1972.")]
            return round(min(90.0, max(3.0, len(re.findall(r"\w+", prima)) / LETTURA_PAROLE_AL_SECONDO)), 1)
    return None


def _voci_nave_dove(testo, servizio=True):
    """Le battute delle voci della nave, di Yusuf, di L.V. e le parti della voce di servizio che un testo ha a
    schermo: (punto del testo, nome), nell'ordine in cui ci stanno."""
    dove = _frammenti_dove(testo)
    fr = [parole for _, parole in dove]
    trovate = []
    i = 0
    while i < len(fr):
        for nome, att in _VOCI_NAVE_FRAMMENTI:
            if tuple(fr[i:i + len(att)]) == att:
                if nome in PARTI:
                    # una parte per frase (la scatola nera: per tratto di nastro), ognuna al suo posto nel testo
                    trovate += [(dove[i + k][0], parte) for k, parte in enumerate(PARTI[nome]) if parte]
                else:
                    trovate.append((dove[i][0], nome))
                i += len(att)
                break
        else:
            i += 1
    if servizio:
        trovate += _servizio(testo)
    return sorted(trovate, key=lambda x: x[0])


def _voci_nave(eventi, servizio=True):
    """Le battute delle voci della nave, di Yusuf, di L.V. e le parti della voce di servizio che questo turno ha
    a schermo, nell'ordine in cui ci stanno."""
    out = []
    for e in eventi:
        if e.get("tipo") == "errore" or not isinstance(e.get("testo"), str):
            continue
        out += [nome for _, nome in _voci_nave_dove(e["testo"], servizio)]
    return out


# La voce di William (documento 41): le prese di Leonardo Tomassetti, come nel Viaggiatore. Il testo del turno compare
# e William lo dice: il ponte trova a schermo i pezzi del copione che hanno la loro presa (app/src/motore/racconto.json,
# scritto da strumenti/audio/voce_william.py, con le parole che William dice di ogni pezzo: il racconto, le scritte che
# legge, mai le voci degli altri) e li manda al suono nell'ordine in cui stanno, insieme alle altre voci. Un pezzo
# senza presa resta muto. Le risposte dei dialoghi no: si sentono passandoci sopra con il mouse (Dialogo.tsx), e dopo
# averle scelte non si ridicono.
_RACCONTO_FILE = os.path.join(os.path.dirname(os.path.abspath(__file__)), "racconto.json")


def _carica_racconto():
    try:
        with open(_RACCONTO_FILE, encoding="utf-8") as f:
            dati = json.load(f)
    except (OSError, ValueError):
        return {}
    indice = {}
    # i pezzi che non hanno ancora la presa (file None): occupano il loro testo e restano muti, come nel Viaggiatore.
    # Una presa divisa (la voce di servizio in mezzo, documento 41, §5) porta il nome della parte di ogni suo pezzo
    pezzi = [(z["file"], z["parti"], z.get("file_parti")) for z in dati.get("pezzi", []) if z.get("tipo") != "opzione"]
    pezzi += [(None, m, None) for m in dati.get("muti", [])]
    for file, parti, file_parti in pezzi:
        if file_parti and len(file_parti) != len(parti):
            file_parti = None
        tenute = [k for k, x in enumerate(parti) if x]
        parti = tuple(tuple(parti[k].split()) for k in tenute)
        if parti:
            file_parti = tuple(file_parti[k] for k in tenute) if file_parti else None
            indice.setdefault(parti[0][0], []).append((file, parti, sum(len(x) for x in parti), file_parti))
    # i pezzi più lunghi per primi: una variante che ne contiene un'altra vince
    for v in indice.values():
        v.sort(key=lambda x: (-x[2], x[0] is None))
    return indice


_RACCONTO = _carica_racconto()


def _racconto_dove(testo, dialogo=False):
    """I pezzi di William che un testo ha a schermo: (punto del testo, file), in ordine. Le parti di un pezzo devono
    esserci tutte, in fila (fra una e l'altra possono stare le voci degli altri), e due pezzi non si sovrappongono.
    Una presa divisa dà una voce per parte, ognuna dove comincia il suo testo. In una battuta di `dialogo` quello che
    sta fra «» lo dice il personaggio, e William non ci ha niente di suo: il suo «No.» (VI-009, davanti al cadavere)
    stava anche dentro «No. Potevamo solo ascoltarlo…» dell'Anziano e in due battute di Yusuf, e glielo faceva dire
    sopra di loro (23 dicembre 2026)."""
    if not _RACCONTO:
        return []
    testo = testo.replace("’", "'")
    parole = [(m.start(), m.group().lower()) for m in re.finditer(r"\w+", testo)]
    w = [x for _, x in parole]
    altrui = [m.span() for m in re.finditer(r"«[^»]*»", testo)] if dialogo else []
    presi = [any(a <= i < b for a, b in altrui) for i, _ in parole]
    out = []
    for i, x in enumerate(w):
        if presi[i]:
            continue
        for file, parti, _, file_parti in _RACCONTO.get(x, ()):
            n = len(parti[0])
            if tuple(w[i:i + n]) != parti[0] or any(presi[i:i + n]):
                continue
            tratti, fine = [(i, i + n)], i + n
            for parte in parti[1:]:
                k = next((j for j in range(fine, len(w) - len(parte) + 1) if tuple(w[j:j + len(parte)]) == parte
                          and not any(presi[j:j + len(parte)])), None)
                if k is None:
                    break
                tratti.append((k, k + len(parte)))
                fine = k + len(parte)
            else:
                for a, b in tratti:
                    presi[a:b] = [True] * (b - a)
                if file is not None and file_parti:
                    for k, (a, _) in enumerate(tratti):
                        if k == 0 or file_parti[k] != file_parti[k - 1]:
                            out.append((parole[a][0], file_parti[k]))
                elif file is not None:
                    out.append((parole[i][0], file))
                break
    return sorted(out)


def _asciutta(nome):
    """Una voce che il motore fa uscire dalla radio o dal nastro, nella sua fila (Yusuf, la scatola nera di L.V.)."""
    return nome is not None and nome.startswith(("YU-", "LV-"))


def _in_fila_con_la_nave(nome):
    """Una voce che il motore mette in fila con le voci della nave (le echi, le registrazioni, la voce di servizio).
    Il giro dell'anello del Piccolo no: lo fa l'anello, fuori dalla fila."""
    return nome is not None and nome.startswith(("NV-", "SV-")) and not nome.startswith("NV-08")


def _racconto(eventi, anziano=False):
    """Le prese di William del turno, divise in due: quelle che vengono prima di ogni altra voce, e quelle che vengono
    dopo (un personaggio parla, e William racconta dopo di lui). L'ordine è quello del testo, come nel Viaggiatore.
    Per ogni presa «poi», quante voci asciutte (Yusuf, L.V.) vengono prima di lei: il motore la fa entrare dopo
    quella, e la voce che segue aspetta lei (le battute di Yusuf con il racconto in mezzo, documento 41, §5). E
    quante battute della nave e di servizio: il computer di bordo, la tuta e le voci della nave parlano in mezzo al
    racconto, dove sta il loro testo (la scansione lunga; l'autore, 24 novembre 2026: «va sistemato»; il coro delle
    gole, 26 novembre). E, se la battuta dell'Anziano ha la sua voce (`anziano`), quante sue frasi fra «»: la sua
    registrazione si ferma dopo quella, e riprende quando William ha finito (23 dicembre)."""
    prima, poi, dopo, altri, conto = [], [], {"dopo_voci": [], "dopo_nave": [], "dopo_anziano": []}, False, [0, 0, 0]
    for e in eventi:
        if e.get("tipo") == "errore" or not isinstance(e.get("testo"), str):
            continue
        dialogo = e.get("tipo") == "dialogo"
        voci = [(d, "voce", nome) for d, nome in _voci_nave_dove(e["testo"])]
        if anziano and dialogo:
            voci += [(d, "anziano", None) for d, _ in _frammenti_dove(e["testo"])]
        for _, chi, nome in sorted(voci + [(d, "william", f) for d, f in _racconto_dove(e["testo"], dialogo)],
                                   key=lambda x: (x[0], x[1] == "william")):
            if chi != "william":
                altri = True
                conto[0] += _asciutta(nome)
                conto[1] += _in_fila_con_la_nave(nome)
                conto[2] += chi == "anziano"
            elif altri:
                poi.append(nome)
                for chiave, n in zip(dopo, conto):
                    dopo[chiave].append(n)
            else:
                prima.append(nome)
    return prima, poi, dopo


def _evento_racconto(eventi, anziano=False):
    """L'evento «racconto» del turno, o niente se William non ha prese sue."""
    prima, poi, dopo = _racconto(eventi, anziano)
    if not (prima or poi):
        return []
    return [{"evento": "racconto", "prese": prima, "poi": poi, **dopo}]


def _parole_dette(testo):
    """Le parole fra «» di una battuta, in fila: quello che il personaggio dice davvero (le
    parentesi sono il racconto di William)."""
    testo = testo.replace("’", "'")
    return " ".join(" ".join(p.split()) for p in re.findall(r"«([^»]*)»", testo))


def _parole(testo):
    """Le parole di un testo, minuscole, senza punteggiatura."""
    return tuple(re.findall(r"\w+", testo.replace("’", "'").lower()))


_VOCI_ANZIANO_PAROLE = {nome: _parole(parole) for nome, parole in VOCI_ANZIANO.items()}


def _voce_anziano(eventi):
    """La battuta dell'Anziano con la voce, se in questo turno è a schermo."""
    for e in eventi:
        if e["tipo"] == "dialogo" and (e.get("dati") or {}).get("personaggio") == "anziano":
            dette = _parole(_parole_dette(e["testo"]))
            for nome, parole in _VOCI_ANZIANO_PAROLE.items():
                if dette == parole:
                    return nome
    return None


# Le soglie del visore (aria.fav; bibbia sonora, §4.4).
_SOGLIE = (("ambra", 60), ("ipossia", 15))

FINALI = ("vivi", "prima-nota", "stiva-piena", "doppio-fondo", "mani-vuote", "due-lettere")


def _finale(m):
    """Quale dei sei finali (finali.fav: le condizioni sono esclusive)."""
    if m.stato_partita == "persa":
        return "due-lettere"
    if m.stato_partita != "vinta":
        return None
    portati = _portati(m)
    seme, risuonatore = "seme" in portati, "risuonatore" in portati
    if seme and risuonatore:
        return "doppio-fondo"
    if seme:
        # la nota riconosciuta in sala macchine, oppure il sonaglio suonato e il re riconosciuto
        # tornando in stiva (finali.fav, RN-F3: «la nota è riconosciuta oppure la nota è sonaglio»;
        # revisione 37, G2: qui era rimasta la sola prima metà, e quel finale si registrava come «Vivi»)
        if (m.variabili.get("risonanze") or 0) >= 6 and m.variabili.get("nota") in ("riconosciuta", "sonaglio"):
            return "prima-nota"
        return "vivi"
    return "stiva-piena" if risuonatore else "mani-vuote"


def _anziano_gia_sentito():
    """L'Anziano ha già parlato in questa partita, prima di questo turno."""
    return any(e.get("tipo") == "dialogo" and (e.get("dati") or {}).get("personaggio") == "anziano"
               for voce in _cronaca[:_voci_prima] for e in voce["eventi"])


# le parole con cui il gioco racconta che il groviglio lo ha preso (vita.fav, e nella fuga fuga.fav), e che cosa succede: la
# caviglia serrata e basta, o lo strappo, con i calci
PRESE_DEL_GROVIGLIO = {"Un filamento mi trova il fianco": "strappo", "Un filamento mi serra la caviglia": "caviglia",
                       "strappo la fibra che mi tiene": "strappo", "taglio la fibra che mi tiene": "strappo"}


def _rileva(prima, dopo, comando, eventi):
    if prima is None:
        # la partita comincia: la plancia, e William che la racconta (documento 41)
        return [{"evento": "inizio", "stanza": dopo["stanza"]}] + _evento_racconto(eventi)
    out = []
    if prima["stanza"] != dopo["stanza"]:
        out.append({"evento": "stanza", "da": prima["stanza"], "a": dopo["stanza"]})
        coppia = (prima["stanza"], dopo["stanza"])
        nome = {("stiva", "scafo"): "boccaporto", ("scafo", "stiva"): "rientro",
                ("scafo", "camera di compensazione"): "discesa"}.get(coppia)
        if nome:
            out.append({"evento": nome})
        if dopo["stanza"] == "stiva" and dopo["fuga"] == "iniziata":
            out.append({"evento": "casco_tolto"})
    # la presa del groviglio (vita.fav: «Un filamento mi trova il fianco…», e William si ritrova nella gola di mezzo), e nella
    # fuga la caviglia serrata, lo strappo e il taglio, che prima erano muti (revisione 44, PON-7). Soltanto se il gioco la
    # racconta: chi con il groviglio vicino risale da solo fa lo stesso cammino, e prima sentiva le frustate e gli stivali di
    # una presa che non c'era (revisione 37, L40)
    presa = next((cosa for e in eventi for parole, cosa in PRESE_DEL_GROVIGLIO.items() if parole in (e.get("testo") or "")), None)
    if prima["stanza"] == "sala delle teche" and presa:
        out.append({"evento": "groviglio_prende", "cosa": presa})
    # il segno sulla placca di L.V.: lo stesso gesto, e lo stesso suono, della quarta tacca
    if prima["segno"] != dopo["segno"]:
        out.append({"evento": "tacche"})
    for nome, chiave, da, a in _PASSAGGI:
        if prima.get(chiave) != dopo.get(chiave) and dopo.get(chiave) == a and (da is None or prima.get(chiave) == da):
            out.append({"evento": nome})
    # il dialogo: chi, e i nodi (il silenzio dell'Anziano); con l'Anziano, la battuta con la voce
    nodo = None
    if prima["dialogo"] != dopo["dialogo"]:
        if prima["dialogo"]:
            out.append({"evento": "dialogo_fine", "con": prima["dialogo"]})
        if dopo["dialogo"]:
            nodo = {"evento": "dialogo", "con": dopo["dialogo"], "nodo": dopo["nodo"]}
    elif dopo["dialogo"] and prima["nodo"] != dopo["nodo"]:
        nodo = {"evento": "nodo", "con": dopo["dialogo"], "nodo": dopo["nodo"]}
    if nodo:
        voce = _voce_anziano(eventi) if dopo["dialogo"] == "anziano" else None
        if voce:
            nodo["voce"] = voce
        # il canto del primo contatto è del primo colloquio della partita: lo dice la cronaca, che segue i
        # caricamenti e gli «annulla» (revisione 37, M13: il motore audio se lo ricordava per mondo sonoro, e dopo
        # «Continua» poteva tornare, dopo un «annulla» poteva mancare)
        if nodo["evento"] == "dialogo" and dopo["dialogo"] == "anziano":
            nodo["primo"] = not _anziano_gia_sentito()
        out.append(nodo)
    # i contatori
    for chiave in ("chiavi", "echi", "risonanze", "tracce", "taglio"):
        a, b = prima.get(chiave) or 0, dopo.get(chiave) or 0
        if b > a:
            out.append({"evento": {"chiavi": "chiave", "echi": "eco", "risonanze": "risonanza",
                                   "tracce": "traccia", "taglio": "taglio"}[chiave], "valore": b})
    for cosa in sorted(set(dopo["risonate"]) - set(prima["risonate"])):
        out.append({"evento": "risuonata", "cosa": cosa})
    t0, t1 = prima.get("traduzione") or 0, dopo.get("traduzione") or 0
    if t1 > t0:
        out.append({"evento": "matrice", "valore": t1})
        if t0 < 100 <= t1:
            out.append({"evento": "traduzione_completa"})
    # l'aria e le soglie del visore
    a0, a1 = prima.get("aria"), dopo.get("aria")
    if a0 is not None and a1 is not None and a0 != a1:
        out.append({"evento": "aria", "da": a0, "a": a1, "differenza": a1 - a0})
        for nome, soglia in _SOGLIE:
            if a0 > soglia >= a1:
                out.append({"evento": nome})
    if prima["protezione"] != dopo["protezione"]:
        out.append({"evento": "protezione" if dopo["protezione"] else "protezione_fine"})
    # nella fuga la tuta non protegge più: le tre note d'allarme quando l'aria scende sotto il 30, o subito, se la
    # fuga comincia con l'aria già sotto (prima, in quel caso, non arrivavano mai: revisione 37, L40)
    if a1 is not None and a1 < 30 and dopo["fuga"] == "iniziata" and (
            prima["fuga"] != "iniziata" or (a0 is not None and a0 >= 30)):
        out.append({"evento": "protezione_fuga"})
    # la voce di William (documento 41): le sue prese, quelle prima delle altre voci e quelle dopo
    out += _evento_racconto(eventi, anziano=bool(nodo and nodo.get("voce")))
    # le voci della nave a schermo
    battute = _voci_nave(eventi)
    if battute:
        voci = {"evento": "voci", "battute": battute}
        if any(VOCI_SERVIZIO.get(b, ("",))[0] == "registro" for b in battute):
            voci["dopo"] = _dopo_registro(eventi)
        out.append(voci)
    # il comando
    if comando and comando.get("verbo"):
        nome = _PER_COMANDO.get((comando["verbo"], comando.get("cosa")))
        if nome and _SUONA_SE.get(nome, lambda *_: True)(prima, dopo):
            out.append({"evento": nome})
        attrezzo = _attrezzo(prima, dopo, comando, eventi)
        if attrezzo:
            out.append({"evento": "attrezzo", "attrezzo": attrezzo, "cosa": comando.get("cosa")})
    # i segni a sorte
    for e in eventi:
        if e["tipo"] != "testo":
            continue
        for nome, inizio in SEGNI_A_SORTE.items():
            if inizio in e["testo"]:
                out.append({"evento": nome})
    if prima["esito"] != dopo["esito"] and dopo["esito"] != "in_corso":
        out.append({"evento": "finale", "finale": _finale(_mondo), "esito": dopo["esito"]})
    return out


def rel_segni_a_sorte():
    """Per il collaudo: ogni segno a sorte deve essere ancora il testo di una
    regola «Ogni turno» del gioco (se no il rilevatore non lo vedrebbe più)."""
    testi = []
    for d in _base.demoni:
        for c in getattr(d, "conseguenze", ()) or ():
            for attr in ("testo", "messaggio", "risposta"):
                val = getattr(c, attr, None)
                if isinstance(val, str):
                    testi.append(val)
        val = getattr(d, "risposta", None)
        if isinstance(val, str):
            testi.append(val)
    return _json({nome: any(inizio in t for t in testi) for nome, inizio in SEGNI_A_SORTE.items()})


def rel_voci_anziano():
    """Per il collaudo: ogni battuta con la voce deve essere ancora, parola per parola, una
    battuta dell'Anziano nel gioco (se no la voce non partirebbe più)."""
    battute = []
    for n in _base.dialogo_nodi.values():
        battute.append(n.battuta)
        battute.extend(testo for _, testo in n.battute_condizionali)
    # tutte le combinazioni delle parti condizionali («[se …]…[fine]»): una battuta registrata può dirne qualcuna
    dette = set()
    for b in battute:
        parti = re.split(r"(\[se [^\]]*\].*?\[fine\])", b, flags=re.S)
        cond = [i for i, x in enumerate(parti) if x.startswith("[se ")]
        for scelta in itertools.product((False, True), repeat=len(cond)):
            testo = "".join(re.sub(r"^\[se [^\]]*\]|\[fine\]$", "", x) if i in cond and scelta[cond.index(i)]
                            else ("" if i in cond else x) for i, x in enumerate(parti))
            dette.add(_parole(_parole_dette(testo)))
    return _json({nome: parole in dette for nome, parole in _VOCI_ANZIANO_PAROLE.items()})


def rel_voci_nave():
    """Per il collaudo: ogni battuta delle voci della nave deve essere ancora, frammento per
    frammento, in un testo del gioco (se no la voce non partirebbe più). I testi sono quelli che il
    compilatore controlla (le descrizioni, le regole, gli eventi, i demoni, le battute), senza le
    parti condizionali «[se …]», che a schermo arrivano o non arrivano intere."""
    from strutture import testi_di_descrizione
    m = _base
    testi = []
    for ent in list(m.stanze.values()) + list(m.oggetti.values()):
        testi += testi_di_descrizione(ent.descrizione)
        for _, t in ent.descrizioni_condizionali:
            testi += testi_di_descrizione(t)
    testi += [r.risposta for r in m.regole]
    testi += [e.risposta for e in m.eventi] + [d.risposta for d in m.demoni]
    # i finali: il messaggio della fine della partita (la riga del registro di bordo sta lì)
    testi += [getattr(c, "messaggio", None) for d in list(m.demoni) + list(m.eventi)
              for c in getattr(d, "conseguenze", ()) or ()]
    for n in m.dialogo_nodi.values():
        testi.append(n.battuta)
        testi.extend(t for _, t in n.battute_condizionali)
    trovate = set()
    for t in testi:
        if isinstance(t, str):
            for pezzo in re.split(r"\[se [^\]]*\]|\[altrimenti\]|\[fine\]", t):
                # la matrice di traduzione ha il suo numero: 4, 18, 75 o 100 (traduci.fav)
                for valore in ("4", "18", "75", "100") if "[traduzione]" in pezzo else ("",):
                    pezzo_v = pezzo.replace("[traduzione]", valore)
                    # la cifra dell'aria sul visore: da 0 a 100 («ARIA [aria]%»)
                    for aria in range(101) if "ARIA [aria]%" in pezzo_v else (None,):
                        testo = pezzo_v if aria is None else pezzo_v.replace("[aria]", str(aria))
                        trovate.update(_voci_nave([{"tipo": "testo", "testo": testo}]))
    # una battuta divisa c'è se ci sono tutte le sue parti
    trovate |= {nome for nome, parti in PARTI.items() if set(parti) - {None} <= trovate}
    return _json({nome: nome in trovate for nome in {**VOCI_NAVE, **VOCI_YUSUF, **VOCI_LV, **VOCI_SERVIZIO}})


# ----------------------------------------------------------------------------
#  Il comando, scomposto
# ----------------------------------------------------------------------------
def _norm(testo):
    return " ".join(testo.replace("’", "'").lower().split()).rstrip(".")


def _voci(p):
    """Tutti i comandi che i pulsanti offrono, con verbo e cose: [dict]."""
    out = []
    for s in p["scelte"]:
        out.append({"comando": s["comando"], "gruppo": "scelta", "etichetta": s["etichetta"]})
    for u in p["uscite"]:
        out.append({"comando": u["comando"], "gruppo": "uscita", "etichetta": u["etichetta"],
                    "verbo": "vai", "cosa": u["comando"]})
    for v in p["verbi"]:
        verbo = v["verbo"]
        if v["da_solo"]:
            out.append({"comando": verbo, "gruppo": "verbo", "etichetta": v["etichetta"], "verbo": verbo})
        for primo in v["primi"]:
            base = f"{verbo} {primo['testo']}"
            if v["secondo"] != "obbligatorio":
                out.append({"comando": base, "gruppo": "verbo", "verbo": verbo, "cosa": primo["id"],
                            "etichetta": f"{v['etichetta']} · {primo['testo']}"})
            if v["secondo"] == "no":
                continue
            secondi = v.get("secondi") or (v.get("secondi_per") or {}).get(primo["id"], [])
            for s in secondi:
                if s.get("id") == primo["id"]:
                    continue
                out.append({"comando": f"{base} {s['testo']}", "gruppo": "verbo", "verbo": verbo,
                            "cosa": primo["id"], "secondo": s.get("id"),
                            "etichetta": f"{v['etichetta']} · {primo['testo']} · {s['testo']}"})
    for s in p["servizio"]:
        out.append({"comando": s["comando"], "gruppo": "servizio", "etichetta": s["etichetta"],
                    "verbo": s["comando"]})
    return out


def offerti(p=None):
    """Tutti i comandi che i pulsanti offrono adesso: [(comando, gruppo, etichetta)]."""
    return [(v["comando"], v["gruppo"], v["etichetta"]) for v in _voci(p or _pulsanti(_mondo))]


def _analizza(comando):
    """Il comando del turno in verbo e cose. Un comando nato da un pulsante si
    riconosce fra quelli offerti prima del turno; uno scritto (il campo delle
    build di sviluppo) si scompone come fa il motore, in silenzio."""
    chiave = _norm(comando)
    p = _ultimi if _ultimi is not None else _pulsanti(_mondo)
    for v in _voci(p):
        if _norm(v["comando"]) == chiave:
            analisi = {"testo": comando, "verbo": v.get("verbo"), "cosa": v.get("cosa"),
                       "secondo": v.get("secondo"), "gruppo": v["gruppo"]}
            if v["gruppo"] == "scelta":
                analisi["etichetta"] = v["etichetta"]
            return analisi
    parole = chiave.split()
    if not parole:
        return {"testo": comando, "verbo": None, "cosa": None, "secondo": None, "gruppo": None}
    m = _mondo
    verbo = _verbo_del_pulsante(m, parole[0])
    cosa = None
    if len(parole) > 1:
        caso = m.rng.getstate()
        try:
            trovato, _ = risolvi_in_silenzio(m, " ".join(parole[1:]))
        except Exception:                                   # noqa: BLE001
            trovato = None
        finally:
            m.rng.setstate(caso)
        cosa = trovato if isinstance(trovato, str) and (trovato in m.oggetti or trovato in m.direzioni.values()) else None
    elif parole[0] in m.direzioni:
        verbo, cosa = "vai", m.direzioni[parole[0]]
    return {"testo": comando, "verbo": verbo, "cosa": cosa, "secondo": None, "gruppo": "scritto"}


# ----------------------------------------------------------------------------
#  Il diario: la cronaca della partita (06-app-desktop.md, §4.6)
# ----------------------------------------------------------------------------
#  Una voce per ogni comando della sequenza effettiva del motore
#  (_registro_comandi): un turno disfatto con ANNULLA esce anche dal diario, e
#  dopo un caricamento la cronaca si ricostruisce rigiocando la sequenza. Ogni
#  voce porta i segni con cui l'app compone le pagine del diario, trovati come
#  quelli del suono, per differenza fra prima e dopo e dal comando, mai dal
#  testo: le tracce di L.V., le voci ascoltate, le iscrizioni tradotte, i
#  reperti decifrati, la placca con le iniziali.

# Le cinque tracce di L.V. (relitto.fav, «tracce»; 06, §4.3), nell'ordine della
# sua strada, ognuna con lo stato che la segna.
TRACCE_LV = (("giuntura", "datazione", "nota"), ("tacche", "solco", "misurato"),
             ("cavo", "ritrovamento", "fatto"), ("uomo", "specchio", "visto"),
             ("voce", "diario", "ascoltato"))
# Le iscrizioni che la matrice legge a soglie, e i reperti che la fanno crescere
# (traduci.fav).
ISCRIZIONI = ("bassorilievo", "globo olografico", "lastra incisa", "mappa stellare",
              "tabelle di semina", "sostegno")
REPERTI = ("lastra dati", "cilindro mnemonico", "stele", "nucleo")


# ---------------------------------------------------------------------------
#  Il diario di William (revisione narrativa, RN-F7; progettazione/33, §8): gli
#  appunti che detta alla tuta. Due pagine del diario dell'app: «Appunti», la
#  storia fin qui, una riga quando succede qualcosa che conta; «In sospeso»,
#  quello che lo blocca, detto da lui, e quello che ha notato e non capisce,
#  come domande. Mai i gesti che contano (ascoltare, firmare, restituire le
#  voci, restare): quelli restano di chi gioca. Le condizioni leggono lo stato
#  del mondo; un appunto entra la prima volta che la sua condizione è vera.
# ---------------------------------------------------------------------------
def _vista(m, stanza):
    return stanza == m.posizione_giocatore or stanza in (getattr(m, "stanze_visitate", ()) or ())


def _var(m, nome):
    return m.variabili.get(nome)


def _num(m, nome):
    return _intero(m.variabili.get(nome)) or 0


def _la_nave_trema(m):
    """La regola della fuga che fa tremare la nave è scattata: è lei che chiude la gola larga del vestibolo."""
    vestibolo = m.trova_stanza("vestibolo delle gole")
    return vestibolo is not None and "ovest" not in vestibolo.uscite


APPUNTI = (
    ("massa", lambda m: _var(m, "scansione") == "completa",
     "Una massa nera, trecentoquaranta metri. Il computer di bordo non la trova in archivio."),
    ("promessa", lambda m: _var(m, "promessa") == "carico",
     "Ho detto a Yusuf che gli porto un pezzo da vendere."),
    ("aggancio", lambda m: _var(m, "aggancio") == "fatto",
     "Gli arpioni tengono. La Santa Maria è attaccata a quella cosa."),
    ("dentro", lambda m: _vista(m, "vestibolo delle gole"),
     "Sono dentro, da una giuntura dello scafo."),
    ("brusio", lambda m: _var(m, "contatto") == "avvenuto",
     "Dentro c’è un brusio: voci, tante, una sopra l’altra."),
    ("risuonatore", lambda m: _prop(m, "risuonatore", "staccato") is not None,
     "Ho staccato dalla nicchia l’arnese da cui viene il brusio. Vale un anno di stive vuote, "
     "e finché lo porto beve la mia aria."),
    ("nomi", lambda m: _var(m, "connessione") == "avvenuta",
     "Nella gola di mezzo una voce ha detto dei nomi, uno dopo l’altro, e la tuta non è riuscita "
     "a chiudere il canale."),
    ("corridoio", lambda m: _vista(m, "corridoio principale"),
     "Il corridoio è il cuore della nave. A ovest, una porta grande, senza maniglie."),
    ("sintonizzatore", lambda m: "sintonizzatore" in _portati(m),
     "Ho un Sintonizzatore: aggancia le voci rimaste nelle cose. Ogni voce costa aria."),
    ("energia", lambda m: _var(m, "energia") == "ripristinata",
     "Ho rimesso il cristallo nel generatore. La nave ha di nuovo corrente, poca."),
    ("matrice", lambda m: _num(m, "traduzione") >= 18,
     "La matrice comincia a leggere la loro lingua. Leggere, come ascoltare, costa fiato."),
    ("uomo", lambda m: _var(m, "specchio") == "visto",
     "Nella serra c’è un uomo, in una tuta come la mia. È arrivato prima di me."),
    ("seme", lambda m: _prop(m, "teca", "svuotata") is not None,
     "La teca si è aperta. Il seme è vivo."),
    ("stele", lambda m: _prop(m, "stele", "decifrato") is not None,
     "La Stele dice chi erano: tre soli che si spegnevano, un viaggio, una semina."),
    ("forza", lambda m: _var(m, "archivio") == "forzato",
     "L’archivio l’ho aperto con la taglierina. L’ultimo pilastro si è spento."),
    ("pazienza", lambda m: _var(m, "archivio") == "salutato",
     "L’ultimo pilastro si è acceso per intero, e mi ha lasciato il Nucleo."),
    ("porta", lambda m: _prop(m, "grande porta", "aperta") is not None,
     "La porta grande si è aperta sul Ponte."),
    # la rotta si conosce studiando la mappa, o dalla Stele: accesa la console l'appunto diceva già i tre soli, cioè quante punte
    # premere, mentre William non lo sapeva ancora (revisione 44, PON-3)
    ("rotta", lambda m: _var(m, "proiezione") == "attiva" and _var(m, "sistema") == "noto",
     "Sul Ponte, la mappa delle stelle. La rotta parte da tre soli e finisce sul mio."),
    ("figura", lambda m: _vista(m, "santuario centrale"),
     "In fondo alla nave c’è una figura di luce, e mi guarda."),
    # quando il gioco l'ha detto (fuga.fav, «Quando la fuga è iniziata diventa vera: "La nave trema…"», che con la
    # stessa regola chiude la gola larga del vestibolo): prima l'appunto entrava un turno prima (revisione 37, L39)
    ("fuga", lambda m: _fuga(m) == "iniziata" and _la_nave_trema(m),
     "La nave trema. Ho l’aria che mi resta per tornare alla Santa Maria."),
)
_TESTO_APPUNTO = {nome: testo for nome, _, testo in APPUNTI}

_INCAVI = ("Sono vuoti.", "Uno è pieno.", "Due sono pieni.")
# le parole con cui il gioco dice che cosa manca: il diario ne parla soltanto quando sono uscite a schermo, non quando si entra
# nella stanza (revisione 37, L39 per la porta grande; revisione 44, PON-3 per le altre)
_GUARDATE = {
    "porta grande": ("tre incavi scuri di forma diversa",),
    "teca": ("un incavo rettangolare, vuoto", "dove va la sua chiave", "Per aprirla serve la sua chiave", "Chiave non presente"),
    "vano": ("Il vano di alimentazione, al centro, è vuoto",),
    "punte": ("cinque punte luminose retrattili", "Cinque punte luminose retrattili", "un numero preciso di punte"),
}


def _guarda(eventi):
    """Che cosa, di `_GUARDATE`, dicono questi eventi."""
    testi = [e.get("testo") or "" for e in eventi]
    return {cosa for cosa, frasi in _GUARDATE.items() if any(f in t for f in frasi for t in testi)}


def _guardata(m, cosa):
    return cosa in getattr(m, "_guardate", ())


def _porta_grande(m):
    return ("La porta grande ha tre incavi: uno a forma d’uovo, uno piatto, uno a molte facce. "
            + _INCAVI[min(_num(m, "chiavi"), 2)])


def _chiave_nota(m):
    """Chi le ha perse lo ha detto: dov'è la chiave della teca si sa dalla voce dello xeno-botanico, o da L.V."""
    return _prop(m, "piante", "risuonata") is not None or _var(m, "diario") == "ascoltato"


def _teca(m):
    # lo xeno-botanico dice dove, L.V. soltanto «dove crescono quelle cose»; e il groviglio si nomina a chi l'ha visto (revisione 44, MVT-9)
    if _prop(m, "piante", "risuonata") is not None:
        return ("La chiave della teca è giù, al vivaio, oltre il groviglio." if _vista(m, "sala delle teche")
                else "La chiave della teca è giù, al vivaio.")
    if _var(m, "diario") == "ascoltato":
        return "La chiave della teca è giù, dove crescono quelle cose."
    return "Il seme è chiuso in una teca, e la teca vuole una chiave che qui non c’è."


def _strato(nome, chi):
    return (lambda m: _prop(m, nome, "risuonata") is not None and _prop(m, nome, "celata") is not None,
            f"Sotto la voce {chi} ce n’è un’altra. Che cosa dice?")


# In sospeso: prima quello che blocca, poi le domande. Nella fuga, una cosa sola.
SOSPESI = (
    (lambda m: _var(m, "scansione") != "completa" and _var(m, "aggancio") == "lontano",
     "La massa nera non so che cos’è. Per saperlo serve una scansione lunga."),
    # i tre incavi e le loro forme si sanno guardando la porta, o mettendoci una chiave: il corridoio parla
    # soltanto di «una parete più scura delle altre» (revisione 37, L39)
    (lambda m: _vista(m, "corridoio principale") and _prop(m, "grande porta", "aperta") is None
     and (_guardata(m, "porta grande") or _num(m, "chiavi") > 0), _porta_grande),
    # la chiave è la tavoletta del vivaio: finché sta lì. Chi c'è stato l'ha vista, e non gli si dice che «qui non c'è»
    # (revisione 44, PON-10)
    (lambda m: _vista(m, "serra morente") and _prop(m, "teca", "sigillata") is not None
     and _posizione(m, "tavoletta") == "vivaio"
     and (_chiave_nota(m) or (_guardata(m, "teca") and not _vista(m, "vivaio"))), _teca),
    (lambda m: _vista(m, "laboratorio di risonanza") and _var(m, "energia") != "ripristinata" and _guardata(m, "vano"),
     "Il generatore del laboratorio è spento: nel vano manca qualcosa."),
    (lambda m: _vista(m, "arca della memoria") and _var(m, "energia") != "ripristinata"
     and _var(m, "archivio") == "intatto",
     lambda m: ("Il pilastro dell’archivio aspetta corrente, e il generatore è spento." if _vista(m, "laboratorio di risonanza")
                else "Il pilastro dell’archivio aspetta corrente.")),
    (lambda m: _vista(m, "ponte di comando") and _var(m, "proiezione") == "attiva"
     and _prop(m, "porta circolare", "aperta") is None and _guardata(m, "punte"),
     "La porta tonda ha cinque punte. Quante ne vuole?"),
    (lambda m: _intero(_var(m, "aria")) is not None and _intero(_var(m, "aria")) < 30,
     "Sotto il trenta la tuta non mi lascia ascoltare né tradurre. Mi serve aria."),
    (lambda m: _vista(m, "corridoio principale") and _var(m, "specchio") != "visto"
     and _var(m, "solco") != "misurato",
     "Tre tacche nel corridoio, alla base della parete. Chi le ha fatte?"),
    (lambda m: _var(m, "datazione") == "nota" and _var(m, "specchio") != "visto",
     "La giuntura era già stata tagliata, centocinquant’anni fa. Chi è entrato prima di me?"),
    (lambda m: _vista(m, "nido") and _var(m, "proiezione") != "attiva",
     "Nella cella del piccolo, cento soli disegnati: uno solo, mai tre. Quale sole?"),
    _strato("piante", "dello xeno-botanico"),
    _strato("alcove", "del Navarca"),
    _strato("bassorilievo", "del Custode"),
    _strato("generatore", "dell’ingegnere"),
)


def _appunti(m):
    return [nome for nome, cond, _ in APPUNTI if cond(m)]


def _sospesi(m):
    # a partita finita non resta niente in sospeso: «Tornare alla Santa Maria, adesso.» si leggeva a casa (PON-10)
    if m.stato_partita != "in_corso":
        return []
    if _fuga(m) == "iniziata":
        return ["Tornare alla Santa Maria, adesso."]
    return [t(m) if callable(t) else t for cond, t in SOSPESI if cond(m)]


def _diario_stati(m):
    v = m.variabili
    aria = _intero(v.get("aria"))
    return {
        "tracce": [nome for nome, stato, valore in TRACCE_LV if v.get(stato) == valore],
        "decifrati": [r for r in REPERTI if _prop(m, r, "decifrato") == "decifrato"],
        "echi": _intero(v.get("echi")) or 0,
        "risonanze": _intero(v.get("risonanze")) or 0,
        "traduzione": _intero(v.get("traduzione")) or 0,
        "aria": aria,
        # le due regole che tengono spento il traduttore (traduci.fav)
        "protezione": aria is not None and aria < 30 and _fuga(m) == "lontana",
        "proiezione": v.get("proiezione"),
        "appunti": _appunti(m),
    }


def _nome_di(m, id_ogg):
    o = m.oggetti.get(id_ogg)
    return o.nome_visualizzato if o is not None else id_ogg


def _voce_di_cronaca(m, comando, analisi, prima, dopo, eventi):
    """La voce del diario per un comando appena giocato su `m`."""
    global _chiave
    _chiave += 1
    verbo, cosa = analisi.get("verbo"), analisi.get("cosa")
    lettura = None
    if (verbo == "traduci" and cosa in ISCRIZIONI and not prima["protezione"]
            and not (cosa == "mappa stellare" and prima["proiezione"] == "spenta")):
        lettura = {"cosa": cosa, "nome": _nome_di(m, cosa), "matrice": prima["traduzione"]}
    a0, a1 = prima["aria"], dopo["aria"]
    stanza = m.trova_stanza(m.posizione_giocatore)
    # che cosa si è guardato: lo si ricorda sul mondo (non nella partita: l'impronta non cambia), e la cronaca ricostruita
    # dopo un caricamento lo ritrova rigiocando
    m._guardate = getattr(m, "_guardate", frozenset()) | _guarda(_eventi(eventi))
    return {
        "chiave": _chiave,
        # come lo si legge: una scelta del dialogo con le sue parole
        "comando": analisi.get("etichetta") or comando,
        "eventi": _eventi(eventi),
        "differenza": a1 - a0 if a0 is not None and a1 is not None and a1 != a0 else None,
        "stanza": m.posizione_giocatore,
        "nome_stanza": stanza.nome_visualizzato if stanza is not None else None,
        "atto": _atto(m),
        "titolo_atto": ATTI[_atto(m)],
        "turno": m.turno_corrente,
        "tracce": [t for t in dopo["tracce"] if t not in prima["tracce"]],
        "voce": dopo["echi"] > prima["echi"] or dopo["risonanze"] > prima["risonanze"],
        "lettura": lettura,
        "reperti": [{"cosa": r, "nome": _nome_di(m, r)} for r in dopo["decifrati"]
                    if r not in prima["decifrati"]],
        # le iniziali di L.V. si leggono soltanto sulla placca (vita.fav)
        "iniziali": verbo in ("esamina", "leggi") and cosa == "placca",
        # il diario di William (RN-F7): gli appunti nuovi di questo turno, e quello
        # che resta in sospeso dopo il turno
        "appunti": [{"id": a, "testo": _TESTO_APPUNTO[a]} for a in dopo["appunti"]
                    if a not in prima["appunti"]],
        "sospesi": _sospesi(m),
    }


def _aggiorna_cronaca(m, comando, analisi, prima, eventi):
    """Allinea la cronaca alla sequenza effettiva del motore dopo un comando:
    la voce nuova, se il comando ci è entrato; nessuna, se non è entrato (un
    comando di servizio) o se ANNULLA l'ha accorciata."""
    n = len(m._registro_comandi)
    if n < len(_cronaca):
        del _cronaca[n:]
        # quello che la cronaca ricordava sul mondo vale per le voci che restano: disfatto il primo sguardo alla Grande
        # Porta, i suoi tre incavi non sono più una cosa che si sa (revisione 44, ESP-2)
        m._guardate = frozenset(_guarda(e for v in _cronaca for e in v["eventi"]))
    if n != len(_cronaca) + 1:
        return None
    # il comando come il motore l'ha registrato («esci» è «fuori»): lo stesso
    # che la cronaca ricostruita rilegge dopo un caricamento
    voce = _voce_di_cronaca(m, m._registro_comandi[-1], analisi, prima, _diario_stati(m), eventi)
    _cronaca.append(voce)
    return voce


_NESSUN_PULSANTE = {"scelte": [], "uscite": [], "verbi": [], "servizio": []}


def _ricostruisci_cronaca(seme, comandi):
    """La cronaca di una partita caricata: la sequenza rigiocata su una copia,
    raccogliendo ciò che il caricamento del motore rigioca in silenzio."""
    global _mondo, _ultimi
    vero, ultimi = _mondo, _ultimi
    m, apertura, stanza = _nuova_partita(seme)
    m._senza_istantanee = True        # nessun ANNULLA su questa copia: si va più in fretta
    _mondo, cronaca = m, []
    try:
        for c in comandi:
            if m.stato_partita != "in_corso":
                break
            # le scelte (un dialogo, una conferma) si leggono con le loro parole
            scelte = m.in_dialogo() or getattr(m, "_in_conferma", None) or getattr(m, "_ambiguita", None)
            _ultimi = _pulsanti(m) if scelte else _NESSUN_PULSANTE
            prima = _diario_stati(m)
            analisi = _analizza(c)
            with raccogli_uscita(m) as uscita:
                _elabora_analizzando(m, c, analisi)
            cronaca.append(_voce_di_cronaca(m, c, analisi, prima, _diario_stati(m), uscita.eventi))
    finally:
        _mondo, _ultimi = vero, ultimi
    # quello che la cronaca ha ritrovato rigiocando vale anche per la partita vera
    if vero is not None:
        vero._guardate = getattr(vero, "_guardate", frozenset()) | getattr(m, "_guardate", frozenset())
    return [e.come_dizionario() for e in apertura + stanza], cronaca


def rel_diario():
    """Il diario intero: il prologo con la prima stanza, e la cronaca."""
    return _json({"apertura": _apertura, "cronaca": _cronaca})


# ----------------------------------------------------------------------------
#  L'impronta della storia: i sorgenti e il motore (per i salvataggi)
# ----------------------------------------------------------------------------
_impronte = {}    # l'impronta della storia compilata, per versione del motore: i sorgenti non cambiano durante la partita


def impronta_storia(motore=VERSIONE_MOTORE):
    """`motore`: la versione del motore con cui contare. Con quella scritta in un
    salvataggio dice se i sorgenti sono gli stessi anche quando il motore è
    cambiato dopo (rel_carica)."""
    if str(motore) not in _impronte:
        _impronte[str(motore)] = _conta_impronta(motore)
    return _impronte[str(motore)]


def _conta_impronta(motore):
    h = hashlib.sha256(str(motore).encode())
    cartella = os.path.dirname(_storia) if _storia else "."
    for nome in sorted(os.listdir(cartella)):
        if nome.endswith(".fav"):
            with open(os.path.join(cartella, nome), "rb") as f:
                h.update(nome.encode() + b"\0" + f.read().replace(b"\r\n", b"\n"))
    return h.hexdigest()


# ----------------------------------------------------------------------------
#  I salvataggi, a riprese
# ----------------------------------------------------------------------------
#  Un salvataggio è la sequenza effettiva dei comandi (quella del motore, con i
#  turni disfatti già tolti), il seme del caso e due impronte: quella della
#  storia (i sorgenti) e quella dello stato. Caricare vuol dire rigiocare da
#  capo e confrontare (sviluppo/VERSIONI.md, §4):
#    identica     stessa storia, stessa impronta: il caso normale;
#    ricostruita  la storia è cambiata dopo il salvataggio: la partita si
#                 rigioca sulla versione nuova, e il gioco lo dice;
#    diversa      stessa storia e impronta diversa: un difetto, mai una scelta.
#  Se è cambiato soltanto il motore (gli stessi .fav, 1.4.4 → 1.5.0) e la
#  partita rigiocata torna alla stessa impronta, è identica: non c'è niente da
#  controllare. Se l'impronta non torna, è ricostruita.
#  Il file lo scrive e lo legge l'app (Tauri, nella cartella dei salvataggi);
#  il ponte dà e riceve il testo.
def rel_salva(identita=None, creato=None):
    """Il testo del salvataggio della partita in corso. `identita` è la build
    dell'app («0.2.0 · 81e6a6d»), `creato` la data (le mette l'app: il ponte
    resta deterministico)."""
    m = _mondo
    stato = _stato()
    dati = {
        "formato": FORMATO,
        "versione": _versione.get("formatoSalvataggi", 1),
        "gioco": _versione.get("gioco"),
        "identita": identita,
        "creato": creato,
        "motore": VERSIONE_MOTORE,
        "impronta_storia": impronta_storia(),
        "seme": _seme,
        "riassunto": {"stanza": stato["stanza"], "nome_stanza": stato["nome_stanza"],
                      "atto": stato["atto"], "titolo_atto": stato["titolo_atto"],
                      "turno": stato["turno"], "aria": stato["aria"], "esito": m.stato_partita},
        "partita": dati_salvataggio(m),
    }
    return json.dumps(dati, ensure_ascii=False, indent=1)


def _migra(dati):
    """I formati vecchi diventano quello di oggi. Il formato è 1 dalla 0.2.0:
    non c'è ancora niente da migrare (le migrazioni future vanno qui, una per
    passo, 1 → 2 → 3)."""
    return dati


# Che cosa è cambiato sotto le partite già salvate, e da quale versione (revisione 44). I freni davanti alla Grande Porta
# (corridoio.fav, MEM-2); e il groviglio, che dalla parte del vivaio adesso riporta nel vivaio e prima portava di là, nella gola
# di mezzo (vita.fav, MVT-6): la sua frase, e i gesti che ci portano senza spendere aria, con il faro che torna com'era.
_FRENI = ("freno della stele", "freno del nucleo")
_FRENI_DALLA = (0, 2, 5, 28)
_PRESA = "finché non sento di nuovo il tepore del vivaio"
_PRESA_DALLA = (0, 2, 5, 30)
_DI_LA = ("abbassa il faro del casco", "est", "segui le teche chiuse", "su", "alza il faro del casco")


def _numero(versione):
    """«0.2.5-beta.17» in numeri, da confrontare. Senza «beta» viene dopo le sue beta; quello che non si legge, prima di tutto."""
    m = re.match(r"(\d+)\.(\d+)\.(\d+)(?:-beta\.(\d+))?", str(versione or ""))
    return tuple(int(x) for x in m.groups(default="99999")) if m else (0, 0, 0, 0)


def _come_prima(seme, comandi, versione):
    """I comandi di una partita salvata con una versione di prima, con in più quelli che servono perché si riapra dov'era. La Stele
    o il Nucleo non letti andavano nella porta al primo gesto, adesso al secondo: dove il freno si mette in mezzo il gesto si ripete, se
    no la porta resterebbe chiusa e tutto quello che viene dopo si rigiocherebbe davanti a lei. E chi il groviglio aveva portato di là
    dal vivaio ci torna con i gesti giusti."""
    m, _, _ = _nuova_partita(seme)
    freni, presa = versione < _FRENI_DALLA, versione < _PRESA_DALLA
    fuori = []
    for k, c in enumerate(comandi):
        if m.stato_partita != "in_corso":
            return fuori + comandi[k:]
        prima = [m.variabili.get(f) for f in _FRENI]
        with raccogli_uscita(m) as uscita:
            elabora_comando(m, c)
        fuori.append(c)
        in_piu = ()
        if freni and [m.variabili.get(f) for f in _FRENI] != prima:
            in_piu = (c,)
        elif presa and _PRESA in uscita.testo():
            in_piu = _DI_LA
        with raccogli_uscita(m):
            for x in in_piu:
                elabora_comando(m, x)
        fuori += in_piu
    return fuori


def _altrove(riassunto, m):
    """In che cosa la partita ricostruita non è quella del salvataggio, a parole; None se torna. Guarda quello che
    il salvataggio dice di sé: la stanza, il turno, l'aria."""
    if not isinstance(riassunto, dict):
        return None
    stanza = m.trova_stanza(m.posizione_giocatore)
    qui = stanza.nome_visualizzato if stanza is not None else m.posizione_giocatore
    aria = _intero(m.variabili.get("aria"))
    era = riassunto.get("nome_stanza") or riassunto.get("stanza")
    if riassunto.get("stanza") not in (None, m.posizione_giocatore):
        return f"era «{era}», turno {riassunto.get('turno')}, e adesso è «{qui}», turno {m.turno_corrente}"
    if isinstance(riassunto.get("turno"), int) and riassunto["turno"] != m.turno_corrente:
        return f"era al turno {riassunto['turno']}, e adesso è al turno {m.turno_corrente}"
    if isinstance(riassunto.get("aria"), int) and aria is not None and riassunto["aria"] != aria:
        return f"l’aria era al {riassunto['aria']}%, e adesso è al {aria}%"
    return None


# Quanto può essere lungo un salvataggio (revisione 44, SIC-5): caricare è rigiocare, e un file costruito apposta poteva
# tenere ferma la finestra per minuti. Le partite di collaudo hanno al più 174 comandi, di 39 lettere al più; la riga dei
# comandi scritti ne prende 200.
_MASSIMO_COMANDI = 10_000
_MASSIMO_LETTERE = 400


def rel_carica(testo):
    global _mondo, _seme, _ultimi, _apertura, _cronaca
    t0 = time.perf_counter()

    def rifiuto(motivo, messaggio):
        return _json({"ok": False, "motivo": motivo, "messaggio": messaggio, "ms": _ms(t0)})

    try:
        dati = json.loads(testo)
    except (TypeError, ValueError):
        return rifiuto("illeggibile", "Il salvataggio è danneggiato: non si riesce a leggerlo.")
    if not isinstance(dati, dict) or dati.get("formato") != FORMATO:
        return rifiuto("formato", "Questo file non è un salvataggio del Relitto Silente.")
    formato = _versione.get("formatoSalvataggi", 1)
    versione = dati.get("versione")
    if not isinstance(versione, int) or versione < 1:
        return rifiuto("formato", "Il salvataggio è danneggiato: manca il numero del formato.")
    if versione > formato:
        return rifiuto("piu_recente", "Questo salvataggio viene da una versione più recente del gioco. "
                                      "Aggiorna Il Relitto Silente per caricarlo.")
    if versione < formato:
        dati = _migra(dati)
    partita = dati.get("partita")
    seme = dati.get("seme")
    if not isinstance(partita, dict) or not isinstance(seme, int):
        return rifiuto("danneggiato", "Il salvataggio è danneggiato: mancano la partita o il seme.")

    comandi, riassunto = partita.get("comandi"), dati.get("riassunto")
    if isinstance(comandi, list) and (len(comandi) > _MASSIMO_COMANDI or any(isinstance(c, str) and len(c) > _MASSIMO_LETTERE for c in comandi)):
        return rifiuto("danneggiato", "Il salvataggio è danneggiato: i suoi comandi non sono quelli di una partita.")
    # un salvataggio rovinato in un certo modo (un numero al posto di una parola) faceva cadere il motore, e a schermo
    # compariva la pila delle chiamate, in inglese (revisione 44, SIC-7)
    try:
        m, _, _ = _nuova_partita(seme)
        ok, messaggio = carica_da_dati(m, partita)
        fatta_con = _numero(dati.get("gioco"))
        if ok and fatta_con < _PRESA_DALLA:
            di_prima = _come_prima(seme, comandi, fatta_con)
            if len(di_prima) != len(comandi):
                if isinstance(riassunto, dict) and isinstance(riassunto.get("turno"), int):
                    riassunto = {**riassunto, "turno": riassunto["turno"] + len(di_prima) - len(comandi)}
                m, _, _ = _nuova_partita(seme)
                ok, messaggio = carica_da_dati(m, {**partita, "comandi": di_prima})
    except Exception:                                       # noqa: BLE001
        return rifiuto("danneggiato", "Il salvataggio è danneggiato: non si riesce a rigiocarlo.")
    if not ok:
        return rifiuto("motore", messaggio)
    stessa_storia = dati.get("impronta_storia") == impronta_storia()
    motore = dati.get("motore")
    solo_il_motore = (not stessa_storia and isinstance(motore, str) and motore != VERSIONE_MOTORE
                      and dati.get("impronta_storia") == impronta_storia(motore))
    identica = m.impronta_stato() == partita.get("impronta")
    if (stessa_storia or solo_il_motore) and identica:
        esito, messaggio = "identica", f"Partita caricata: turno {m.turno_corrente}."
    elif not stessa_storia:
        esito = "ricostruita"
        perche = "il motore del gioco è cambiato" if solo_il_motore else "la storia è cambiata"
        # Caricare vuol dire rigiocare i comandi sulla storia di oggi: se un comando non vale più, quelli dopo si
        # rigiocano alla cieca, e la partita può riaprirsi in un altro punto (revisione 37, M25: dalla beta.8, 167
        # salvataggi su 433). Il riassunto scritto nel salvataggio dice dov'era: se non torna, lo si dice.
        altrove = _altrove(riassunto, m)
        if altrove:
            messaggio = (f"{perche[0].upper()}{perche[1:]} dopo il salvataggio, e la partita non si riapre dove "
                         f"l’avevi lasciata: {altrove}. Guarda dove sei e che cosa porti, prima di andare avanti.")
        else:
            messaggio = (f"La partita è stata ricostruita sulla versione nuova del gioco (turno "
                         f"{m.turno_corrente}): {perche} dopo il salvataggio. "
                         f"Controlla che tutto sia come lo ricordi.")
    else:
        esito = "diversa"
        messaggio = (f"Partita caricata (turno {m.turno_corrente}), ma non è identica a quella "
                     f"salvata. Controlla che tutto sia come lo ricordi.")
    _mondo, _seme, _ultimi = m, seme, None
    _apertura, _cronaca = _ricostruisci_cronaca(seme, list(m._registro_comandi))
    _pulisci_la_memoria()
    eventi = _mostra_su_un_ramo(m)
    turno = json.loads(_turno(eventi, t0, time.perf_counter(), prima=None, comando=None))
    turno["suono"]["eventi"] = [{"evento": "caricamento", "stanza": m.posizione_giocatore}]
    turno["cronaca"] = {"lunghezza": len(_cronaca), "nuova": None}
    return _json({"ok": True, "esito": esito, "messaggio": messaggio, "impronta": m.impronta_stato(),
                  "turno": turno, "diario": {"apertura": _apertura, "cronaca": _cronaca},
                  "ms": _ms(t0)})


def _mostra_su_un_ramo(m):
    """La stanza (o la battuta del dialogo) da mostrare dopo un caricamento,
    senza cambiare la partita: mostra_situazione del motore (dalla 1.5.0, L19).
    Mostrare la stanza la segnerebbe come vista: una stanza raggiunta da una
    regola che non la mostra (la gola del ritorno, nella fuga) diventava vista
    solo nella partita caricata, e l'impronta non tornava più."""
    with raccogli_uscita(m) as uscita:
        mostra_situazione(m)
    return uscita.eventi


def rel_riprendi():
    """La partita in corso, ridisegnata senza cambiarla: per tornare al gioco dal
    menu principale. Come dopo un caricamento, la stanza (o la battuta del
    dialogo) si mostra con mostra_situazione; in più il diario intero."""
    if _mondo is None:
        return _json({"ok": False, "errore": "nessuna partita in corso"})
    t0 = time.perf_counter()
    turno = json.loads(_turno(_mostra_su_un_ramo(_mondo), t0, time.perf_counter(), prima=None, comando=None))
    turno["suono"]["eventi"] = [{"evento": "caricamento", "stanza": _mondo.posizione_giocatore}]
    turno["cronaca"] = {"lunghezza": len(_cronaca), "nuova": None}
    return _json({"ok": True, "turno": turno, "diario": {"apertura": _apertura, "cronaca": _cronaca}})


def rel_impronta():
    """L'impronta dello stato della partita in corso (per i collaudi)."""
    return _json({"impronta": _mondo.impronta_stato(), "turno": _mondo.turno_corrente})


# ----------------------------------------------------------------------------
#  Giocare un percorso di collaudo con i soli pulsanti
# ----------------------------------------------------------------------------
#  Per ogni comando del percorso si cerca il pulsante che lo gioca, in tre gradi:
#    uguale        un pulsante manda lo stesso comando (o, in un dialogo,
#                  l'opzione ha la stessa etichetta);
#    equivalente   un pulsante porta allo stesso stato (stessa impronta) e il
#                  motore risponde con le stesse parole: «segui la parete» si
#                  gioca con «segui le teche chiuse», che il motore offre;
#    stesso stato  solo lo stato coincide, la risposta no. Il collaudo li
#                  elenca a parte;
#    nessun effetto il comando non cambia niente, nemmeno il turno: «giù» dove
#                  non si scende («Non puoi andare in quella direzione.»). Con i
#                  pulsanti non si preme niente, e la partita resta la stessa.
#  I pulsanti sono quelli del motore oppure, con `candidati`, soltanto quelli
#  che il modello d'azione dell'app mostra nei suoi menu (collaudo/menu.mjs).
#  Ogni prova si fa su un ramo della partita, poi disfatto: prova del motore
#  (dalla 1.5.0, N4), che copre da sé ogni campo di sessione. Fino alla 0.2.0 il
#  ponte ne copiava sedici a mano.
def _ramo(comando):
    """Gioca `comando` su un ramo della partita e torna indietro: l'impronta
    dello stato a cui porta e il testo della risposta."""
    try:
        r = prova(_mondo, comando)
    except Exception:                                       # noqa: BLE001
        return None, None
    return r["impronta"], r["testo"]


# Fra i pulsanti di servizio, quelli che giocano un turno; «aspetta» per primo:
# è il pulsante con cui si lascia passare il tempo.
_SERVIZIO_DI_GIOCO = ("aspetta", "guarda", "inventario")


def _scelta(t0, modo, voce, prove):
    cmd, gruppo, etichetta = voce
    return _json({"trovato": True, "modo": modo, "comando": cmd, "gruppo": gruppo,
                  "etichetta": etichetta, "prove": prove, "ms": _ms(t0)})


def rel_pulsante_per(comando, candidati=None):
    """`candidati`: None (i pulsanti del motore) o il testo JSON di una lista di
    comandi (quelli del modello d'azione)."""
    t0 = time.perf_counter()
    p = _pulsanti(_mondo)
    voci = offerti(p)
    if candidati is not None:
        ammessi = json.loads(candidati) if isinstance(candidati, str) else list(candidati)
        gruppi = {_norm(v[0]): v for v in voci}
        voci = [gruppi.get(_norm(c), (c, "verbo", c)) for c in ammessi]
    chiave = _norm(comando)
    for voce in voci:
        cmd, gruppo, etichetta = voce
        if _norm(cmd) == chiave or (gruppo == "scelta" and _norm(etichetta) == chiave):
            return _scelta(t0, "uguale", voce, 0)
    if p["fase"] != "gioco":
        return _json({"trovato": False, "fase": p["fase"], "ms": _ms(t0)})
    stato_atteso, testo_atteso = _ramo(comando)
    fermo = stato_atteso is not None and stato_atteso == _mondo.impronta_stato()
    verbo = chiave.split(" ")[0] if chiave else ""
    stesso_verbo = [v for v in voci if v[1] != "servizio" and _norm(v[0]).split(" ")[0] == verbo]
    # le parole della cosa nominata: «leggi il registro» → «registro»
    parole = [w for w in chiave.replace("'", " ").split()[1:] if len(w) >= 4]
    stessa_cosa = [v for v in voci if v[1] != "servizio" and v not in stesso_verbo
                   and any(w in _norm(v[0]) for w in parole)]
    servizio = [v for v in voci if v[1] == "servizio" and v[0] in _SERVIZIO_DI_GIOCO]
    servizio.sort(key=lambda v: _SERVIZIO_DI_GIOCO.index(v[0]))
    altri = [v for v in voci if v[1] != "servizio" and v not in stesso_verbo and v not in stessa_cosa]
    # Prima lo stesso verbo, poi gli altri verbi sulla stessa cosa (un sinonimo:
    # «leggi» è «esamina»), poi il servizio («aspetta» per primo), poi tutto il
    # resto; se dopo il servizio c'è già un pulsante con lo stesso stato, ci si
    # ferma: il resto costerebbe centinaia di prove per niente.
    solo_stato, prove = None, 0
    for gruppo, fermati in ((stesso_verbo, False), (stessa_cosa, False), (servizio, True), (altri, False)):
        for voce in gruppo:
            prove += 1
            stato, testo = _ramo(voce[0])
            if stato is None or stato != stato_atteso:
                continue
            if testo == testo_atteso:
                return _scelta(t0, "equivalente", voce, prove)
            if solo_stato is None:
                solo_stato = voce
        if fermati and (solo_stato is not None or fermo):
            break
    if fermo:
        return _json({"trovato": True, "modo": "nessun effetto", "comando": None, "gruppo": None,
                      "etichetta": None, "prove": prove, "ms": _ms(t0)})
    if solo_stato is not None:
        return _scelta(t0, "stesso stato", solo_stato, prove)
    return _json({"trovato": False, "fase": p["fase"], "prove": prove, "ms": _ms(t0)})


def rel_percorso(percorso):
    """I comandi di un percorso di collaudo, e le sue attese («# atteso: …»)."""
    comandi, attese = [], []
    with open(percorso, encoding="utf-8") as f:
        for riga in f:
            r = riga.strip()
            if r.startswith("#"):
                if r[1:].strip().startswith("atteso:"):
                    attese.append(r[1:].strip()[len("atteso:"):].strip())
            elif r:
                comandi.append(r)
    return _json({"comandi": comandi, "attese": attese})
