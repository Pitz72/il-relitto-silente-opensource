# Il copione di William per Leonardo Tomassetti (documento 33, RN-H4; documento 35): dai .fav, tutto quello che
# William dice, diviso in blocchi di contesto, con quello che dicono gli altri accanto (in grigio, già registrato).
#
# Che cosa è di William (la divisione decisa il 29 ottobre e il 7 novembre 2026, documento 35, V1):
#   - il racconto, in prima persona, al presente: le descrizioni, le risposte, gli eventi, i finali;
#   - quello che dice ad alta voce: le opzioni dei dialoghi (non i gesti fra parentesi quadre, né «Chiudi la
#     comunicazione.» e «Lascia stare.», che sono azioni);
#   - le parole fra «» che nessun’altra voce dice: le incisioni lette con la matrice, le scritte, le citazioni;
#   - le fasce accese del pilastro ([risveglio]): una presa intera per ogni numero che il gioco mostra.
# La cifra dell’aria sul visore («ARIA [aria]%») non è sua: la legge la tuta, con la voce di servizio (l’autore,
# 19 novembre 2026).
# Non è di William: il prologo e la scatola nera (L.V.), l’Anziano (anche i rami «[se …]» che cadono in mezzo alle
# sue virgolette), Yusuf, le voci della nave (le loro battute e le
# varianti brevi delle registrazioni), la voce di servizio (la tuta, lo scanner, la matrice, i suggerimenti), il
# nome di chi parla davanti alle voci della nave («IL NAVARCA:»), i messaggi del motore.
#
# I finali li racconta la loro scena, una frase per immagine (documento 43): le prese di Leonardo sono quelle frasi,
# dalla stessa tabella che usa il gioco (app/src/finali/frasi.ts), con la riga del registro di bordo, che è sempre di
# William (l’autore, 6 dicembre 2026). Stanno in copione.json sotto «finali», con le sigle della scena (FI-R1, FI-V16…).
# Il capitolo che viene da finali.fav (FI-001…) resta fra gli altri con il segno «alle_scene»: serve al ponte, che deve
# sapere quali parole sono di William, e non si registra.
#
# Le frasi che cambiano con la partita («[se …]…[altrimenti]…[fine]») si dividono in pezzi: ogni pezzo è una presa,
# e il gioco li monta. Le prese uguali si registrano una volta sola.
#
#   python strumenti/audio/copione_william.py            scrive doppiaggio/william/copione.json
#   python strumenti/audio/copione_william.py --stato    i numeri
import hashlib
import json
import os
import re
import subprocess
import sys

QUI = os.path.dirname(os.path.abspath(__file__))
RADICE = os.path.normpath(os.path.join(QUI, "..", ".."))
STORIA = os.path.join(RADICE, "relitto-silente")
USCITA = os.path.join(RADICE, "doppiaggio", "william")
sys.path.insert(0, os.path.join(RADICE, "motore"))
sys.path.insert(0, os.path.join(RADICE, "app", "src", "motore"))

# I capitoli, nell’ordine della storia; i moduli che attraversano il gioco in fondo.
CAPITOLI = [
    ("santamaria.fav", "SM", "Atto I · La Santa Maria"),
    ("ingresso.fav", "IN", "Atto II · L’ingresso nel relitto"),
    ("corridoio.fav", "CO", "Atto III · Il corridoio e la Grande Porta"),
    ("vita.fav", "VI", "Atto III · La serra, l’arca, le teche, il vivaio"),
    ("tecnica.fav", "TE", "Atto III · Il laboratorio e l’energia"),
    ("equipaggio.fav", "EQ", "Atto III · L’alloggio, il nido, il Piccolo"),
    ("memoria.fav", "ME", "Atto III · Il santuario del silenzio, lo scriptorium, l’archivio"),
    ("ponte.fav", "PO", "Atto IV · Il Ponte e l’Anziano"),
    ("fuga.fav", "FU", "Atto V · La fuga"),
    ("finali.fav", "FI", "I finali"),
    ("echi.fav", "EC", "Il Sintonizzatore: le echi, in tutta la nave"),
    ("traduci.fav", "TR", "La matrice di traduzione, in tutta la nave"),
    ("aria.fav", "AR", "L’aria della tuta"),
    ("relitto.fav", "RE", "Dappertutto"),
]
# Le opzioni che sono gesti o azioni, non parole: William non le dice.
AZIONI = {"Chiudi la comunicazione.", "Lascia stare."}
PARLANTI = {"anziano": "l’Anziano", "l'anziano": "l’Anziano", "yusuf": "Yusuf", "eco": "il Piccolo (eco)",
            "l'eco": "il Piccolo (eco)", "ultima voce": "l’ultima voce della nave"}
# Le condizioni del gioco, dette come le direbbe William.
UMANE = [(r"\bil giocatore non ha\b", "non ho"), (r"\bil giocatore ha\b", "ho"),
         (r"\bil giocatore non è\b", "non sono"), (r"\bil giocatore è\b", "sono"),
         (r"\bc[aà]pita \((\d+) su (\d+)\)", r"a caso, \1 volta su \2"), (r"\bè almeno\b", "è almeno"),
         (r"\bè più di\b", "è sopra"), (r"\bè meno di\b", "è sotto"), (r"\bè al massimo\b", "è al massimo")]


def umana(c):
    if not c:
        return c
    for a, b in UMANE:
        c = re.sub(a, b, c)
    return c
STRINGA = re.compile(r'"((?:[^"\\]|\\.)*)"')
DESCRIZIONE = re.compile(r"^La descrizione (?:del|della|dello|dei|delle|degli|di|dell')\s*(.+?)(?: se (.+?))? è \"")
RISPOSTA = re.compile(r"^Invece di (.+?)(?: se (.+?))?: dire \"")
EVENTO = re.compile(r"^Quando (.+?) diventa vera: (?:dire|perdi|vinci) \"")
FINALE = re.compile(r"^Quando (.+?): (?:dire|vinci|perdi) \"")
DEMONE = re.compile(r"^Ogni turno(?: se (.+?))?: dire \"")
DOPO = re.compile(r"^(.+?) dopo che (.+?): dire \"")
# Il nome di un nodo può avere uno spazio: «ultima voce» l'ha, e fino al 1° gennaio 2027 quella riga si saltava in
# silenzio (revisione 44, VOC-2: cinquantotto parole di William, nel punto più alto del colloquio).
BATTUTA = re.compile(r"^(\S+?) al nodo \"([^\"]+)\" dice \"((?:[^\"\\]|\\.)*)\"(?: se (.+?))?\.$")
OPZIONE = re.compile(r"^Al nodo \"([^\"]+)\" l'opzione \"((?:[^\"\\]|\\.)*)\"(?: se (.+?))? (?:conduce|chiude)")
RAMO = re.compile(r"(\[se [^\]]*\]|\[altrimenti\]|\[fine\])")
ETICHETTA = re.compile(r"(?:^|(?<=[\s.]))((?:UNA |IL |LO |LA |L'|L’)?[A-ZÀÈÉÌÒÙ][A-ZÀÈÉÌÒÙ'’\- ]{2,}):\s*(?=«)")
REGISTRO = re.compile(r"Registro di bordo, TSC-1972\..*$", re.S)
# La matrice con il suo segnaposto, com'è nei .fav: la dice la voce di servizio, con il numero del momento.
MATRICE = re.compile(r"\((?:Matrice di traduzione|MATRICE DI TRADUZIONE): \[traduzione\]%(?: — DECODIFICA COMPLETATA)?\)?")
# Un blocco più lungo di così si divide, cosa per cosa (o nodo per nodo, nei dialoghi).
MAX_PRESE = 12
# Gli indizi per chi gioca senza un comando in maiuscolo: fra parentesi come gli altri suggerimenti, quindi della voce
# di servizio, non di William (18 dicembre 2026: in `PO-026d` Leonardo l'ha saltato, e aveva ragione). La voce di
# servizio non ce l'ha ancora: resta scritto e muto.
INDIZI = ("(Se vuoi passare lo stesso, ripeti.)", "(STRAPPA IL GROVIGLIO.)", "(Se vuoi farlo lo stesso, ripeti.)")
# La cifra dell'aria sul visore, com'è nei .fav: la dice la voce di servizio, con il numero del momento.
ARIA = re.compile(r"ARIA \[aria\]%")
# Il titolo dei blocchi che nei .fav non hanno una sezione sopra.
SEZIONI = {"corridoio.fav": "CORRIDOIO PRINCIPALE", "tecnica.fav": "LABORATORIO DI RISONANZA",
           "fuga.fav": "LA FUGA", "finali.fav": "I FINALI", "echi.fav": "IL SINTONIZZATORE",
           "traduci.fav": "LA MATRICE DI TRADUZIONE", "aria.fav": "L'ARIA DELLA TUTA"}


def parole(t):
    return tuple(re.findall(r"\w+", re.sub(r"\([^)]*\)", " ", t.replace("’", "'")).lower()))


def carica_ponte():
    import ponte
    ponte.rel_compila(os.path.join(STORIA, "relitto.fav"))
    frammenti = []
    for nome, fr in {**ponte.VOCI_NAVE, **ponte.VOCI_YUSUF, **ponte.VOCI_LV}.items():
        for f in fr:
            frammenti.append((nome, parole(f)))
    return ponte, frammenti


def sottosequenza(a, b):
    it = iter(b)
    return all(x in it for x in a)


def struttura(testo):
    """Il testo come fila di parti fisse e di scelte: [("fisso", t)] e [("scelta", [(condizione, t), …])]; una
    scelta senza «[altrimenti]» ha anche il ramo vuoto."""
    out, rami, cond = [], None, None
    for parte in RAMO.split(testo):
        if not parte:
            continue
        if parte.startswith("[se "):
            cond = parte[4:-1]
            rami = [("se " + cond, "")]
        elif parte == "[altrimenti]":
            rami.append((f"altrimenti (se non: {cond})", ""))
        elif parte == "[fine]":
            if not any(c.startswith("altrimenti") for c, _ in rami):
                rami.append((f"altrimenti (se non: {cond})", ""))
            out.append(("scelta", rami))
            rami = None
        elif rami is not None:
            c, t = rami[-1]
            rami[-1] = (c, t + parte)
        else:
            out.append(("fisso", parte))
    return out


FINE_FRASE = re.compile(r"(?:[.!?…:»)]\s*|\n\s*)$")


def a_frasi(st):
    """Ogni ramo comincia dopo la fine di una frase e finisce con la fine di una frase: si può registrare a pezzi."""
    prima = ""
    for k, (tipo, x) in enumerate(st):
        if tipo == "fisso":
            prima = x
            continue
        if prima and not FINE_FRASE.search(prima):
            return False
        for _, t in x:
            if t.strip() and not FINE_FRASE.search(t) and k + 1 < len(st):
                return False
        prima = "."
    return True


def spezza(testo):
    """Le prese di un testo: [(condizione, testo)]. Senza scelte, una presa. Se i rami sono frasi intere, una
    presa per ogni parte fissa e per ogni ramo (il gioco le monta: «None» per le parti che ci sono sempre);
    se un ramo sta dentro una frase, le frasi intere, una per combinazione (fino a otto)."""
    st = struttura(testo)
    scelte = [x for tipo, x in st if tipo == "scelta"]
    if not scelte:
        return [(None, testo)]
    combinazioni = 1
    for x in scelte:
        combinazioni *= len(x)
    if a_frasi(st) or combinazioni > 8:
        out = []
        for tipo, x in st:
            if tipo == "fisso":
                out.append((None, x))
            else:
                out += [(c, t) for c, t in x if t.strip()]
        return out
    import itertools
    out = []
    for scelta in itertools.product(*scelte):
        it = iter(scelta)
        testo_v, cond_v = "", []
        for tipo, x in st:
            if tipo == "fisso":
                testo_v += x
            else:
                c, t = next(it)
                testo_v += t
                cond_v.append(c)
        out.append(("intera: " + "; ".join(cond_v), " ".join(testo_v.split(" ")).replace("  ", " ")))
    return out


def dentro_le_virgolette(testo, pezzi):
    """Per ogni pezzo di `spezza`, se comincia dentro virgolette rimaste aperte: un ramo «[se]» in mezzo a una
    battuta («…Benvenuto.[se gli echi è almeno 8] Hai ascoltato molte delle nostre voci.[fine] So cosa cerchi…»)
    non ha segni suoi, e la dice chi sta parlando. (Il 18 dicembre 2026 tre rami dell'Anziano erano finiti fra le
    prese di William: `PO-037b`, `PO-038b`, `PO-058`.)"""
    if not any(tipo == "scelta" for tipo, _ in struttura(testo)):
        return [False] * len(pezzi)
    out, aperta = [], False
    for c, t in pezzi:
        out.append(aperta)
        segni = re.findall(r"[«»]", t)
        if c is None and segni:
            aperta = segni[-1] == "«"
    return out


def segmenti(testo, parlante, ponte, frammenti, aperta=False):
    """Il testo diviso in segmenti: (tipo, testo, chi). I tipi: william, citazione (William legge o dice fra «»),
    voce (un’altra voce, già registrata), breve (variante breve di una registrazione), servizio, etichetta,
    registro. `aperta`: il pezzo comincia dentro le virgolette di chi parla."""
    if aperta and parlante and not re.search(r"[«»]", testo):
        return [("voce", testo, PARLANTI.get(parlante, parlante))]
    t = testo.replace("’", "'")
    tipo = ["william"] * len(t)
    chi = [""] * len(t)

    def segna(a, b, ty, c=""):
        for k in range(a, b):
            tipo[k], chi[k] = ty, c

    # le virgolette intere, e quelle che un ramo «[se]» lascia aperte o chiuse a metà
    citate = list(re.finditer(r"«[^»]*»", t))
    m0 = re.match(r"^[^«]*?»", t)
    m1 = re.search(r"«[^»]*$", t)
    for m in citate + [x for x in (m0, m1) if x]:
        if parlante:
            segna(m.start(), m.end(), "voce", PARLANTI.get(parlante, parlante))
            continue
        p = parole(m.group(0))
        if not p:
            segna(m.start(), m.end(), "citazione")
            continue
        esatta = next((n for n, f in frammenti if f == p), None)
        # una variante breve: le sue parole, in ordine, dentro un frammento registrato (anche saltandone)
        dentro = next((n for n, f in frammenti if len(p) >= 3 and sottosequenza(p, f)), None)
        if esatta:
            segna(m.start(), m.end(), "voce", esatta)
        elif dentro:
            segna(m.start(), m.end(), "breve", dentro)
        else:
            segna(m.start(), m.end(), "citazione")
    for m in ETICHETTA.finditer(t):
        segna(m.start(1), m.end(), "etichetta")
    for nome, ty, cerca in ponte._SERVIZIO_CERCA:
        i = t.find(cerca)
        while i >= 0:
            if not (ty == "protezione" and ponte._ARTICOLO.search(t[max(0, i - 12):i])):
                # la matrice si porta via anche la sua parentesi chiusa
                fine = i + len(cerca) + (1 if ty == "matrice" and t[i + len(cerca):i + len(cerca) + 1] == ")" else 0)
                segna(i, fine, "servizio", nome)
            i = t.find(cerca, i + 1)
    for m in MATRICE.finditer(t):
        segna(m.start(), m.end(), "servizio", "la matrice")
    for m in ARIA.finditer(t):
        segna(m.start(), m.end(), "servizio", "la cifra dell'aria")
    for indizio in INDIZI:
        if indizio in t:
            segna(t.index(indizio), t.index(indizio) + len(indizio), "servizio", "un indizio per chi gioca")
    m = REGISTRO.search(t)
    if m:
        segna(m.start(), m.end(), "registro")
    out = []
    for k, c in enumerate(testo):
        if out and out[-1][0] == tipo[k] and out[-1][2] == chi[k]:
            out[-1][1] += c
        else:
            out.append([tipo[k], c, chi[k]])
    # la punteggiatura che segue un segmento d'altri resta con lui («PROTEZIONE VITALE. Con l'aria…»)
    for k in range(1, len(out)):
        if out[k][0] == "william" and out[k - 1][0] not in ("william", "citazione", "spazio"):
            m = re.match(r"^[.,:;]+", out[k][1])
            if m:
                out[k - 1][1] += m.group(0)
                out[k][1] = out[k][1][m.end():]
    out = [x for x in out if x[1]]
    # i soli spazi fra due segmenti non sono una battuta: restano spazi
    for s_ in out:
        if s_[0] == "william" and not s_[1].strip():
            s_[0] = "spazio"
    return [tuple(s_) for s_ in out]


def di_william(segs):
    return "".join(s[1] for s in segs if s[0] in ("william", "citazione")).strip()


def oggetto(p):
    """La cosa di cui parla una presa: per dividere i blocchi lunghi."""
    if p["tipo"] in ("battuta", "opzione"):
        return "nodo " + re.sub(r"^(?:.* · |nodo )", "", p["soggetto"])
    if p["tipo"] == "finale":
        return p["id"]
    s = p["soggetto"] or p["tipo"]
    if p["tipo"] == "risposta":
        verbo, _, resto = s.partition(" ")
        resto = re.split(r" (?:sul|sulla|sullo|sui|sulle|sugli|sull'|con|al|alla|allo|nel|nella) ", resto)[0]
        s = resto or verbo
    return re.sub(r"^(?:il|lo|la|i|gli|le|l')\s*", "", s)


def dividi(blocco):
    """I blocchi da dare all'attore. Un dialogo, nodo per nodo; i finali, uno per uno; un blocco lungo, in pezzi
    fino a MAX_PRESE prese, senza dividere le prese di una stessa cosa."""
    prese = blocco["prese"]
    dialogo = all(p["tipo"] in ("battuta", "opzione") for p in prese)
    finali = any(p["tipo"] == "finale" for p in prese)
    if len(prese) <= MAX_PRESE and not finali and not (dialogo and len(prese) > 6):
        return [blocco]
    gruppi = []
    for p in prese:
        o = oggetto(p)
        if gruppi and gruppi[-1][0] == o and p["tipo"] != "finale":
            gruppi[-1][1].append(p)
        else:
            gruppi.append((o, [p]))
    if dialogo or finali:
        return [dict(blocco, prese=q, cosa=o) for o, q in gruppi]
    uniti = []
    for o, q in gruppi:
        if uniti and len(uniti[-1][1]) + len(q) <= MAX_PRESE:
            uniti[-1][1].extend(q)
            uniti[-1][2].append(o)
        else:
            uniti.append((o, list(q), [o]))
    return [dict(blocco, prese=q, cosa=", ".join(os_)) for _, q, os_ in uniti]


def chiave(t):
    """Due prese sono la stessa se dicono le stesse parole: non contano gli spazi, gli apostrofi, e le parentesi
    che chiudono tutta la frase (il racconto dentro un dialogo: «(Non c'è più. La sua luce è dentro il seme.)»
    è la frase di chi guarda l'Anziano nella fuga, detta anche a chi gli parla; revisione 37, G3)."""
    k = " ".join(t.replace("’", "'").split())
    if k.startswith("(") and k.endswith(")") and k.count("(") == 1 and k.count(")") == 1:
        k = k[1:-1].strip()
    return k


def leggi_capitolo(nome):
    """Le righe con testo di un modulo, con il blocco (dai commenti) a cui appartengono."""
    righe = open(os.path.join(STORIA, nome), encoding="utf-8").read().split("\n")
    sezione, sotto, note = "", "", []
    out = []
    k = 0
    while k < len(righe):
        r = righe[k].strip()
        if r.startswith("# ===") and k + 2 < len(righe) and righe[k + 2].strip().startswith("# ==="):
            titolo = righe[k + 1].strip("# ").strip()
            if k > 5:
                sezione, sotto, note = titolo, "", []
            k += 3
            continue
        m = re.match(r"^# ---+ (.+?) -*$", r)
        if m:
            sotto, note = m.group(1).strip(), []
            k += 1
            continue
        if r.startswith("#"):
            note.append(r.lstrip("# ").strip())
            k += 1
            continue
        if '"' in r:
            out.append((k + 1, sezione, sotto, list(note), r))
        k += 1
    return out


def classifica(r):
    """(tipo, soggetto/azione, condizione, testo, parlante) o None se la riga non porta testo a schermo."""
    m = EVENTO.match(r) or FINALE.match(r)
    if m and re.search(r": (?:vinci|perdi) \"", r):
        return ("finale", "", m.group(1), STRINGA.search(r, m.end() - 1).group(1), None)
    m = BATTUTA.match(r)
    if m:
        # l'ultima voce sta nel dialogo dell'Anziano, ma quando l'Anziano se n'è già andato
        chi = m.group(2) if m.group(2) in PARLANTI else m.group(1).lower()
        return ("battuta", f"{m.group(1)} · {m.group(2)}", m.group(4), m.group(3), chi)
    m = OPZIONE.match(r)
    if m:
        return ("opzione", f"nodo {m.group(1)}", m.group(3), m.group(2), None)
    for tipo, rx in (("descrizione", DESCRIZIONE), ("risposta", RISPOSTA), ("evento", EVENTO), ("demone", DEMONE),
                     ("evento", FINALE), ("dopo", DOPO)):
        m = rx.match(r)
        if m:
            s = STRINGA.search(r, m.end() - 1)
            if tipo == "descrizione":
                return (tipo, m.group(1), m.group(2), s.group(1), None)
            if tipo == "risposta":
                return (tipo, m.group(1), m.group(2), s.group(1), None)
            if tipo == "demone":
                return (tipo, "ogni turno", m.group(1), s.group(1), None)
            if tipo == "dopo":
                return (tipo, m.group(1), m.group(2), s.group(1), None)
            return (tipo, "", m.group(1), s.group(1), None)
    return None


# Le sigle ritirate: frasi tolte dai .fav dopo che il copione era già da Leonardo. Il loro numero resta vuoto, così le
# sigle che vengono dopo non si spostano e le prese già registrate combaciano ancora.
#   VI-077 «Non qui.» (a «segui le teche chiuse» fuori dalla sala delle teche): nessun giocatore poteva sentirla, il
#   motore rispondeva prima «Non vedo 'le teche chiuse' qui.»; tolta il 10 dicembre 2026 (l'autore: «Si»).
#   PO-037b, PO-038b, PO-058 (e PO-059, uguale): le dice l'Anziano, dentro le sue virgolette, e la sua voce le ha già
#   («benvenuto-echi», «benvenuto-risuonatore-echi», «memoria-echi»): nel copione di William erano un errore dello
#   strumento, corretto il 18 dicembre 2026 prima che Leonardo le registrasse. PO-037a e PO-038a tengono la lettera.
RITIRATE = {"VI-077", "PO-037b", "PO-038b", "PO-058", "PO-059"}

# Le prese che nessuna partita può far sentire: la frase resta nel gioco, con la sua sigla, ma a Leonardo non si chiede.
# Accanto, come comincia: se un giorno quella sigla dice altro, lo strumento si ferma.
#   TR-012, la lettura del Nucleo con la matrice già al cento per cento: al cento ci si arriva soltanto leggendo il Nucleo
#   (revisione 44, ESP-8; tolta dal copione il 1° gennaio 2027, l'autore: «Sì, toglila»).
NON_SI_SENTONO = {"TR-012": "In testa al cristallo, l'ultima voce dell'Archivista"}

# Le fasce del pilastro: il gioco scrive il numero in cifre («1 su quattro»), William dice «una su quattro». Una
# presa intera per numero, invece dei numeri registrati sospesi e incollati in mezzo alla frase (18 dicembre 2026:
# `ME-039` era arrivata con un vuoto al posto del numero). Lo zero non si vede mai: la prima fascia si accende entrando.
CIFRE = {"risveglio": [("1", "una"), ("2", "due"), ("3", "tre")]}


def con_le_cifre(pezzi):
    """Ogni pezzo con un numero del gioco diventa un pezzo per numero: quello che si legge, e accanto quello che si
    vede a schermo («schermo»), che serve al ponte per ritrovarlo."""
    out = []
    for p in pezzi:
        nome = next((n for n in CIFRE if f"[{n}]" in p["william"]), None)
        if nome is None:
            out.append(p)
            continue
        for cifra, detta in CIFRE[nome]:
            def con(t, v, n=nome):
                return t.replace(f"[{n}]", v)
            out.append({"condizione": f"{p['condizione'] + ', ' if p['condizione'] else ''}quando {nome} è {cifra}",
                        "segmenti": [(a, con(t, detta), b) for a, t, b in p["segmenti"]],
                        "william": con(p["william"], detta), "schermo": con(p["william"], cifra)})
    return out


# I finali come li dicono le loro scene: un blocco per finale, con la lettera delle sue frasi.
SCENE = [("R", "Il ritorno a bordo e il risveglio"), ("V", "Vivi"), ("N", "La prima nota"), ("S", "La stiva piena"),
         ("D", "Doppio fondo"), ("M", "Mani vuote"), ("L", "Due lettere")]


def finali_delle_scene():
    """Il capitolo dei finali per Leonardo: una presa per ogni frase della scena, dalla tabella che usa il gioco
    (app/src/finali/frasi.ts). Una prova in node (racconto.test.ts) controlla che dicano le stesse parole."""
    js = "import { FRASI } from './app/src/finali/frasi.ts'; console.log(JSON.stringify(FRASI));"
    r = subprocess.run(["node", "--experimental-strip-types", "--no-warnings", "--input-type=module", "-e", js],
                       cwd=RADICE, capture_output=True, text=True, encoding="utf-8", check=True)
    frasi, blocchi = json.loads(r.stdout), []
    for lettera, titolo in SCENE:
        prese = []
        for f in (f for f in frasi if re.fullmatch(lettera + r"\d+", f["id"])):
            quando = []
            if f.get("se"):
                quando.append(f"solo se {f['se']}")
            if f.get("invece"):
                quando.append(f"al posto di FI-{f['invece']}")
            if f.get("con"):
                quando.append("dopo " + " o ".join(f"FI-{x}" for x in f["con"]))
            if lettera == "V" and "prima-nota" in f.get("solo", ()):
                quando.append("anche in «La prima nota»")
            sigla, testo = f"FI-{f['id']}", f["testo"]
            prese.append({"id": sigla, "tipo": "scena", "soggetto": "", "condizione": ", ".join(quando) or None,
                          "riga": "frasi.ts", "pezzi": [{"condizione": None, "segmenti": [("william", testo, "")],
                                                         "william": testo, "id": sigla}]})
        blocchi.append({"id": f"FI-{lettera}", "titolo": f"I FINALI · {titolo}", "sezione": "I FINALI", "sotto": titolo,
                        "note": [], "prese": prese})
    quante = sum(len(b["prese"]) for b in blocchi)
    if quante != len(frasi):
        sys.exit(f"le frasi delle scene sono {len(frasi)}, e nei blocchi ne entrano {quante}: manca una lettera in SCENE")
    return {"sigla": "FI", "titolo": "I finali", "file": "app/src/finali/frasi.ts", "blocchi": blocchi}


def main():
    ponte, frammenti = carica_ponte()
    viste = {}
    capitoli = []
    tot = {"prese": 0, "uguali": 0, "parole": 0, "parlato": 0, "citazione": 0}
    for nome, sigla, titolo in CAPITOLI:
        blocchi, corrente, n = [], None, 0
        for riga, sezione, sotto, note, r in leggi_capitolo(nome):
            c = classifica(r)
            if not c:
                continue
            tipo, soggetto, cond, testo, parlante = c
            if tipo == "opzione" and (testo.startswith("[") or testo in AZIONI):
                continue
            testo = testo.replace("\\n", "\n").replace('\\"', '"')
            pezzi = []
            spezzati = spezza(testo)
            for (cp, t), aperta in zip(spezzati, dentro_le_virgolette(testo, spezzati)):
                if tipo == "opzione":
                    segs = [("parlato", t, "")]
                else:
                    segs = segmenti(t, parlante, ponte, frammenti, aperta)
                w = di_william([(("william" if s[0] == "parlato" else s[0]), s[1], s[2]) for s in segs])
                pezzi.append({"condizione": umana(cp), "segmenti": segs, "william": w})
            if not any(p["william"] for p in pezzi):
                continue
            pezzi = con_le_cifre(pezzi)
            sezione = sezione or SEZIONI.get(nome, "")
            titolo_blocco = sezione + (f" · {sotto}" if sotto else "")
            if corrente is None or corrente["titolo"] != titolo_blocco:
                corrente = {"id": f"{sigla}-{len(blocchi) + 1:02d}", "titolo": titolo_blocco, "sezione": sezione,
                            "sotto": sotto, "note": note, "prese": []}
                blocchi.append(corrente)
            n += 1
            while f"{sigla}-{n:03d}" in RITIRATE:
                n += 1
            presa = {"id": f"{sigla}-{n:03d}", "tipo": tipo, "soggetto": soggetto, "condizione": umana(cond),
                     "riga": f"{nome}:{riga}", "pezzi": []}
            lettere = "abcdefghijklmnopqrstuvwxyz"
            utili = [p for p in pezzi if p["william"]]
            # la lettera resta anche se l'altro pezzo è stato ritirato: la sigla è il nome del file di Leonardo
            con_lettera = len(utili) > 1 or any(presa["id"] + x in RITIRATE for x in lettere)
            for j, p in enumerate(pezzi):
                if p["william"]:
                    pid = presa["id"] + (lettere[len([q for q in pezzi[:j] if q["william"]])] if con_lettera else "")
                    k = chiave(p["william"])
                    if k in viste:
                        p["uguale"] = viste[k]
                        tot["uguali"] += 1
                    else:
                        viste[k] = pid
                        tot["prese"] += 1
                        tot["parole"] += len(re.findall(r"\w+", p["william"]))
                        tot["parlato" if tipo == "opzione" else "william"] = tot.get("parlato" if tipo == "opzione" else "william", 0) + 1
                        tot["citazione"] += sum(len(re.findall(r"\w+", s[1])) for s in p["segmenti"] if s[0] == "citazione")
                    p["id"] = pid
                    if pid in NON_SI_SENTONO:
                        if not p["william"].replace("’", "'").startswith(NON_SI_SENTONO[pid]):
                            sys.exit(f"{pid} non è più la frase che nessuno può sentire (NON_SI_SENTONO): «{p['william'][:60]}»")
                        p["non_si_sente"] = True
                    if p.get("uguale") in NON_SI_SENTONO:
                        sys.exit(f"{pid} è uguale a {p['uguale']}, che non si registra: una delle due si sente")
                presa["pezzi"].append(p)
            corrente["prese"].append(presa)
        divisi = [b for blocco in blocchi for b in dividi(blocco)]
        for k, b in enumerate(divisi):
            b["id"] = f"{sigla}-{k + 1:02d}"
        capitoli.append({"sigla": sigla, "titolo": titolo, "file": nome, "blocchi": divisi})
        if nome == "finali.fav":
            capitoli[-1]["alle_scene"] = True      # non si registra così: le prese sono le frasi delle scene
    os.makedirs(USCITA, exist_ok=True)
    impronta = hashlib.sha256("".join(open(os.path.join(STORIA, f), encoding="utf-8").read()
                                      for f, _, _ in CAPITOLI).encode()).hexdigest()
    dati = {"impronta_fav": impronta, "totali": tot, "capitoli": capitoli, "finali": finali_delle_scene()}
    if "--stato" in sys.argv:
        for c in capitoli:
            print(f"{c['sigla']}  {len(c['blocchi']):3} blocchi  {sum(len(b['prese']) for b in c['blocchi']):4} prese  {c['titolo']}")
        print(tot)
        return
    with open(os.path.join(USCITA, "copione.json"), "w", encoding="utf-8", newline="\n") as f:
        json.dump(dati, f, ensure_ascii=False, indent=1)
        f.write("\n")
    print(f"doppiaggio/william/copione.json: {sum(len(c['blocchi']) for c in capitoli)} blocchi, {tot}")


if __name__ == "__main__":
    main()
