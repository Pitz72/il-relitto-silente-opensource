#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
stato.py — la storia segue quello che è successo (revisione 44, blocco 3).

    python collaudo/stato.py

Per ogni punto in cui il gioco rispondeva come se una cosa non fosse ancora successa: un percorso di collaudo fino al
punto giusto, qualche comando, e che cosa si deve leggere (o non leggere). Nessuna parola è nuova: le condizioni stanno
in fondo ai .fav, sotto «Quello che segue lo stato».
"""
import json
import multiprocessing
import os
import sys

QUI = os.path.dirname(os.path.abspath(__file__))
RADICE = os.path.dirname(QUI)
sys.dont_write_bytecode = True
sys.path[:0] = [os.path.join(RADICE, "motore"), os.path.join(RADICE, "app", "src", "motore"), QUI]
import gioco                                                      # noqa: E402
import ponte                                                      # noqa: E402
from favella_utils import raccogli_uscita                         # noqa: E402

STORIA = os.path.join(RADICE, "relitto-silente", "relitto.fav")


class Partita:
    """Una partita nel ponte, giocata lungo un percorso fino a un comando (compreso, o no)."""

    def __init__(self, percorso=None, fino=None, compreso=True, seme=1):
        ponte.rel_avvia(seme)
        if percorso:
            comandi = json.loads(ponte.rel_percorso(os.path.join(QUI, percorso)))["comandi"]
            assert fino is None or fino in comandi, f"{percorso} non ha più «{fino}»"
            for c in comandi:
                if c == fino and not compreso:
                    break
                self.dice(c)
                if c == fino:
                    break
        self.m = ponte._mondo

    def dice(self, *comandi):
        """Gioca, e rende il testo di tutti i comandi insieme."""
        out = []
        for c in comandi:
            self.turno = json.loads(ponte.rel_comando(c))
            out.append(" ".join(str(e.get("testo", "")) for e in self.turno["eventi"]))
        return " ".join(out)

    def aspetta(self, n, aria=None):
        """Tanti turni di fila, nel motore e basta; con `aria`, a ogni turno l'aria torna lì."""
        out = []
        for _ in range(n):
            if aria:
                self.aria(aria)
            with raccogli_uscita(self.m) as u:
                gioco.elabora_comando(self.m, "aspetta")
            out.append(u.testo())
        return " ".join(out)

    def v(self, nome):
        return self.m.variabili[nome]

    def aria(self, n):
        self.m.variabili["aria"] = n

    def addosso(self, cosa):
        """Per la sola prova, una cosa in mano che il percorso non ha."""
        o = self.m.oggetti[cosa]
        if o.posizione in self.m.stanze:
            self.m.stanze[o.posizione].oggetti.pop(cosa, None)
        o.posizione = "inventario"
        self.m.inventario.add(cosa)

    def scelte(self):
        return [s["etichetta"] for s in self.turno["pulsanti"]["scelte"] if s["comando"] != "esci"]

    def cose(self):
        return [c["id"] for c in self.turno["cose"]]


PROVE = []


def prova(f):
    PROVE.append(f)
    return f


def si(testo, *frasi):
    for x in frasi:
        assert x in testo, f"non dice «{x}»: «{testo[:150]}»"


def no(testo, *frasi):
    for x in frasi:
        assert x not in testo, f"dice ancora «{x}»"


@prova
def la_fuga_comincia_con_le_sue_parole():
    for prima in ("giù", "guarda", "est"):
        p = Partita("mani-vuote.txt", "[Apri gli occhi.]", compreso=False)
        aria = p.v("aria")
        si(p.dice("[Apri gli occhi.]"), "La nave trema. Sotto i miei piedi")
        assert p.v("aria") == aria, "aprire gli occhi costa aria"
        no(p.dice(prima), "La nave trema. Sotto i miei piedi")


@prova
def l_avviso_della_tuta_conta_il_risuonatore_e_torna_a_ogni_visita():
    avviso = "se c'è un ritorno, sarà lungo"
    for aria, con, atteso in ((60, False, False), (54, False, True), (75, True, False), (74, True, True), (60, True, True)):
        p = Partita("vivi.txt", "tocca le punte")
        if con:
            p.addosso("risuonatore")
        p.aria(aria)
        t = p.dice("ovest")
        assert (avviso in t) == atteso, f"con {aria} d'aria{' e il risuonatore' if con else ''}: «{t[:90]}»"
        if atteso:
            no(p.dice("ovest"), avviso)
            assert p.m.posizione_giocatore == "anticamera", "ripetendo non si passa"
    p = Partita("vivi.txt", "tocca le punte")
    p.aria(54)
    si(p.dice("ovest"), avviso)
    si(p.dice("est", "ovest", "ovest"), avviso)


@prova
def posato_davanti_all_anziano_il_risuonatore_e_restituito():
    for gesto in ("lascia il risuonatore", "usa il risuonatore con l'anziano", "usa il risuonatore con il sostegno"):
        p = Partita("restituisci.txt", "parla con l'anziano", compreso=False)
        si(p.dice(gesto), "appoggio il risuonatore ai piedi del sostegno")
        assert p.v("restituzione") == "fatta" and p.m.oggetti["risuonatore"].posizione is None, gesto
        p.dice("parla con l'anziano")
        assert "[Posa il risuonatore.]" not in p.scelte()
    p = Partita("restituisci.txt", "prendi il risuonatore")
    si(p.dice("lascia il risuonatore"), "Lasciato")
    assert p.v("restituzione") != "fatta", "posato altrove non è restituito"


@prova
def nella_fuga_l_anziano_non_c_e_piu_nemmeno_con_il_risuonatore():
    p = Partita("vivi.txt", "[Apri gli occhi.]")
    p.addosso("risuonatore")
    t = p.dice("parla con l'anziano")
    si(t, "Non c'è più. La sua luce è dentro il seme.")
    no(t, "Benvenuto lo stesso")


@prova
def le_chiavi_posate_davanti_alla_porta_la_aprono():
    p = Partita("vivi.txt", "usa il seme sulla grande porta", compreso=False)
    p.dice("lascia il seme", "lascia la stele", "lascia il nucleo")
    for k, cosa in enumerate(("il seme", "la stele", "il nucleo"), 1):
        # (la Stele e il Nucleo non letti si fermano una volta: MEM-2)
        no(p.dice(*[f"usa {cosa} con la grande porta"] * (1 if k == 1 else 2)), "non ha alcun effetto", "non succede niente")
        assert p.v("chiavi") == k, f"{cosa} da terra non conta"
    p = Partita("vivi.txt", "usa la batteria sul pannello", compreso=False)
    aria = p.v("aria")
    si(p.dice("lascia la batteria", "alimenta il pannello"), "il connettore della batteria")
    assert p.v("aria") == aria, "con la batteria a terra il pannello beve dalla tuta"


@prova
def la_teca_sbriciolata_non_e_piu_chiusa():
    p = Partita("vivi.txt", "usa la tavoletta sulla teca", compreso=False)
    si(p.dice("esamina il seme"), "È dentro la teca")
    si(p.dice("analizza la teca"), "Campo di stasi attivo")
    for cmd in ("analizza la teca", "rompi la teca"):
        p = Partita("vivi.txt", "usa la tavoletta sulla teca")
        si(p.dice(cmd), "sopra, il seme fluttua libero.")
        p.dice("prendi il seme")
        si(p.dice(cmd), "un velo di pulviscolo spento.")
    si(p.dice("apri la teca"), "È già aperta.")
    si(p.dice("usa la taglierina con la teca"), "un velo di pulviscolo spento.")
    si(p.dice("prendi il seme"), "Ce l'ho già.")
    p.dice("lascia il seme")
    no(p.dice("esamina la teca"), "fluttua libero")
    no(p.dice("prendi il seme"), "Chiudo le dita attorno al seme")
    assert "seme" in p.m.inventario


@prova
def il_seme_si_sfila_dal_sostegno_una_volta_sola():
    p = Partita("vivi.txt", "[Apri gli occhi.]")
    si(p.dice("prendi il seme"), "Il sostegno lo lascia andare")
    si(p.dice("prendi il seme"), "Ce l'ho già.")
    no(p.dice("lascia il seme", "prendi il seme"), "Il sostegno lo lascia andare")
    assert "seme" in p.m.inventario


@prova
def il_pannello_il_risuonatore_e_il_pilastro_sanno_che_cosa_e_successo():
    p = Partita("prova-atti-I-II.txt", "usa la batteria sul pannello")
    si(p.dice("analizza il pannello"), "Sul pannello brilla una linea di luce ambrata.")
    p = Partita("prova-atti-I-II.txt", "lascia il risuonatore")
    si(p.dice("usa la taglierina con il risuonatore"), "È già staccato.")
    p = Partita("tutto.txt", "sintonizza la lastra incisa")
    p.dice("nord", "usa la taglierina con il terminale")
    assert p.v("archivio") == "forzato", "il terminale non si forza più"
    t = p.dice("tocca il pilastro")
    si(t, "L'ho spento io, con il plasma")
    no(t, "scintilla")


@prova
def chiedere_a_yusuf_non_e_promettere():
    p = Partita("prova-atti-I-II.txt", "E se dentro c'è qualcuno?")
    assert p.v("promessa") == "nessuna", "la domanda vale come promessa"
    p.dice("Te lo porto.")
    assert p.v("promessa") == "carico", "«Te lo porto.» non promette più"
    # nella serra William ricorda la frase di Yusuf soltanto se gliel'ha sentita dire
    for dubbio in ("taciuto", "detto"):
        p = Partita("tutto.txt", "sud")
        p.m.variabili.update(dubbio=dubbio, promessa="carico", specchio="velato")
        p.m.posizione_giocatore = "corridoio principale"
        t = p.dice("sud")
        assert ("diceva Yusuf" in t) == (dubbio == "detto"), f"il dubbio è {dubbio}: «{t[-200:]}»"


def con_yusuf(percorso, risposta):
    """Il percorso intero, con «Te lo porto.» a Yusuf e, all'Anziano, «Sono venuto per vendervi.» e la risposta."""
    comandi = json.loads(ponte.rel_percorso(os.path.join(QUI, percorso)))["comandi"]
    k = comandi.index("analizza la nave aliena") + 1
    comandi[k:k] = ["parla con yusuf", "Ho trovato una cosa.", "Te lo porto."]
    k = comandi.index("parla con l'anziano") + 1
    comandi[k:comandi.index("[Guarda la cifra dell'aria.]")] = ["Sono venuto per vendervi.", risposta]
    return Partita().dice(*comandi)


@prova
def la_promessa_a_yusuf_resta_anche_dopo_non_piu():
    # «Non più.» l'ha sentito l'Anziano, non Yusuf: la telefonata nella fuga, e poi i due finali
    for risposta in ("Mi serve per vivere.", "Non più."):
        si(con_yusuf("vivi.txt", risposta), "Ce l'hai, il mio pezzo?", "Yusuf aspetta la mia chiamata. Non lo chiamerò.")
    si(con_yusuf("stiva-piena.txt", "Mi serve per vivere."), "Yusuf richiama prima che io lo chiami.", "Almeno quello era vero.")
    t = con_yusuf("stiva-piena.txt", "Non più.")
    si(t, "Yusuf richiama prima che io lo chiami.")
    no(t, "Almeno quello era vero.")


@prova
def il_brusio_non_cala_prima_di_cominciare_e_i_segni_non_si_ripetono():
    gemito, cala, lampo = "non ne segue un altro", "il brusio cala fino quasi", "si accende tutto insieme"
    p = Partita("vivi.txt", "apri la porta interna")
    t = p.aspetta(400)
    assert cala not in t, "il brusio cala nella camera, prima del primo contatto"
    no(p.dice("ascolta"), "Il brusio della nave")
    si(t, gemito, lampo)
    p = Partita("vivi.txt", "apri la porta interna")
    t = p.dice("ovest") + p.aspetta(500)
    assert (t.count(gemito), t.count(cala), t.count(lampo)) == (1, 2, 2), (t.count(gemito), t.count(cala), t.count(lampo))
    si(p.dice("ascolta"), "Il brusio della nave")


@prova
def nella_fuga_l_ultima_volta_e_una_volta_sola():
    p = Partita("vivi.txt", "[Apri gli occhi.]")
    t = p.aspetta(60, aria=90)
    assert (t.count("per l'ultima volta"), t.count("qualcosa crolla")) == (1, 2), (t.count("per l'ultima volta"), t.count("qualcosa crolla"))


@prova
def la_stele_letta_dopo_il_nucleo_dice_la_frase_che_l_anziano_smentisce():
    p = Partita("tutto.txt", "prendi la stele")
    assert p.v("traduzione") == 100, "il Nucleo non è più stato letto prima"
    t = p.dice("analizza la stele")
    si(t, "Non piangemmo il nostro mondo")
    voci = [b for e in p.turno["suono"]["eventi"] if e["evento"] == "voci" for b in e["battute"]]
    assert "NV-14c-stele" in voci, f"la Stele non si sente: {voci}"


@prova
def la_mappa_stellare_nasce_con_la_console_e_si_scopre_la_prima_volta():
    p = Partita("tutto.txt", "usa la postazione", compreso=False)
    assert "mappa stellare" not in p.cose() and "cupola" in p.cose(), p.cose()
    si(p.dice("esamina la cupola"), "il Ponte è ancora inerte")
    p.dice("usa la postazione")
    assert "mappa stellare" in p.cose() and "cupola" not in p.cose(), p.cose()
    si(p.dice("esamina la postazione"), "Fatta per essere toccata.")
    no(p.dice("esamina la postazione"), "USALA")
    si(p.dice("tocca la postazione"), "La console è già sveglia")
    assert p.v("sistema") == "noto", "«tutto» non legge più la Stele prima"
    si(p.dice("analizza la mappa stellare"), "Il mio sole non l'hanno scelto a caso")
    si(p.dice("analizza la mappa stellare"), "La rotta la conosco")
    si(p.dice("apri la porta circolare"), "Prima va sbloccato il suo meccanismo")


@prova
def usare_il_sonaglio_e_suonarlo():
    p = Partita("tutto.txt", "suona il sonaglio", compreso=False)
    si(p.dice("usa il sonaglio"), "Lo stesso re che il reattore")
    assert p.v("nota") == "riconosciuta"


@prova
def la_voce_del_piccolo_segue_le_regole_delle_altre():
    p = Partita("tutto.txt", "parla con l'eco", compreso=False)
    p.dice("lascia il sintonizzatore")
    si(p.dice("parla con l'eco"), "Mi serve il Sintonizzatore di Frequenza.")
    assert p.scelte() == ["Lascia stare."], p.scelte()
    p = Partita("tutto.txt", "parla con l'eco")
    p.dice("Non lo so.", "Lascia stare.")
    p.addosso("risuonatore")
    si(p.dice("parla con l'eco"), "il coro intero copre ogni eco")


@prova
def sotto_il_trenta_il_sintonizzatore_tace_dappertutto():
    p = Partita("tutto.txt", "usa la postazione")
    p.aria(25)
    t = p.dice("sintonizza la postazione")
    si(t, "La tuta non mi lascia ascoltare niente")
    no(t, "torna a zero")


@prova
def il_sonaglio_si_mostra_soltanto_se_c_e():
    p = Partita("tutto.txt", "parla con l'anziano", compreso=False)
    p.addosso("sonaglio")
    p.dice("parla con l'anziano", "Chi eravate?")
    assert "[Mostra il sonaglio.]" in p.scelte(), p.scelte()
    si(p.dice("[Mostra il sonaglio.]"), "Gli mostro il sonaglio")
    p.dice("esci", "lascia il sonaglio", "parla con l'anziano")
    t = p.dice("Chi eravate?", "Perché la nave si è fermata?")
    si(t, "Era l'unico nato durante il viaggio")
    no(t, "Gli mostro il sonaglio")


@prova
def scendere_dall_apertura_si_racconta_una_volta():
    p = Partita("vivi.txt", "[Apri gli occhi.]")
    t = p.dice("entra nell'apertura")
    assert p.m.posizione_giocatore == "gola del ritorno", p.m.posizione_giocatore
    assert t.count("sento un fruscio che conosco") == 1, t


@prova
def i_pulsanti_che_non_rispondevano():
    p = Partita("tutto.txt", "prendi il bengala")
    si(p.dice("usa il bengala"), "Lo tengo per quando servirà davvero.")
    p = Partita("vivi.txt", "ovest")
    si(p.dice("usa la tuta"), "Prima devo staccarla dalla rastrelliera.")
    p = Partita("vivi.txt", "spara gli arpioni")
    si(p.dice("usa i comandi di manovra"), "Più vicino di così, mi ci appoggio.")
    no(p.dice("esamina i comandi di manovra"), "ACCOSTA")
    p = Partita("tutto.txt", "ascolta la scatola nera")
    si(p.dice("accendi la scatola nera"), "Quello che aveva da dire l'ha detto.")
    # con il campo che regge il bengala non si brucia per niente
    p = Partita("tutto.txt", "ricarica la tuta")
    p.addosso("bengala")
    p.m.posizione_giocatore = "sala delle teche"
    si(p.dice("accendi il bengala"), "Lo tengo per quando servirà davvero.")
    # la chiavetta posata a terra apre la sua cassetta
    p = Partita("tutto.txt", "apri la cassetta", compreso=False)
    si(p.dice("lascia la chiavetta", "usa la chiavetta con la cassetta di ferraglia"), "il coperchio si alza")


@prova
def l_ovale_sa_che_cosa_c_e_ancora():
    stati = lambda p: p.turno["suono"]["stati"]
    p = Partita("vivi.txt", "usa la tavoletta sulla teca")
    assert (stati(p)["teca"], stati(p)["seme_serra"]) == ("svuotata", "al suo posto"), "aperta la teca, il seme non si vede"
    p.dice("prendi il seme")
    assert stati(p)["seme_serra"] == "preso"
    p.dice("lascia il seme", "guarda")
    assert stati(p)["seme_serra"] == "preso", "il seme posato torna a fluttuare"
    p = Partita("vivi.txt", "prendi il sintonizzatore")
    assert stati(p)["sintonizzatore"] == "preso"
    no(p.dice("guarda"), "qualcosa pulsa di una luce irregolare")
    p = Partita("tutto.txt", "prendi il cilindro mnemonico")
    p.dice("lascia il cilindro mnemonico")
    assert stati(p)["cilindro"] == "preso", "riportato lì, il cilindro torna nella mano"
    assert not stati(p)["navarca"]
    p = Partita("tutto.txt", "suona il sonaglio")
    assert stati(p)["navarca"], "le luci del Navarca non arrivano all'ovale"
    # le chiavi, nell'ordine in cui si mettono
    p = Partita("vivi.txt", "usa il seme sulla grande porta", compreso=False)
    assert stati(p)["chiavi_messe"] == []
    p.dice("usa la stele con la grande porta", "usa la stele con la grande porta")
    assert stati(p)["chiavi_messe"] == ["stele"], stati(p)["chiavi_messe"]
    p.dice("usa il nucleo con la grande porta", "usa il nucleo con la grande porta", "usa il seme con la grande porta")
    assert stati(p)["chiavi_messe"] == ["seme", "stele", "nucleo"]
    p = Partita("vivi.txt", "[Apri gli occhi.]")
    assert len(stati(p)["chiavi_messe"]) == 3, "tornato il seme, una chiave esce dalla porta"


@prova
def il_diario_non_sa_le_cose_prima_di_william():
    diario = lambda: json.loads(ponte.rel_diario())["cronaca"]
    sospesi = lambda: " ".join(diario()[-1]["sospesi"])
    appunti = lambda: " ".join(a["testo"] for v in diario() for a in v["appunti"])
    p = Partita("vivi.txt", "usa la postazione")
    no(appunti(), "La rotta parte da tre soli")
    no(sospesi(), "cinque punte")
    p.dice("esamina le punte")
    si(sospesi(), "La porta tonda ha cinque punte.")
    p.dice("analizza la mappa stellare")
    si(appunti(), "La rotta parte da tre soli")
    # la teca e il vano, soltanto dopo averli guardati
    p = Partita("prova-atti-I-II.txt")
    p.dice("ovest", "ovest", "sud")
    assert p.m.posizione_giocatore == "serra morente", p.m.posizione_giocatore
    no(sospesi(), "la teca vuole una chiave")
    p.dice("esamina la teca")
    si(sospesi(), "la teca vuole una chiave")
    p.dice("nord", "giù")
    no(sospesi(), "nel vano manca qualcosa")
    p.dice("esamina il generatore")
    si(sospesi(), "nel vano manca qualcosa")
    # a partita finita non resta niente
    p = Partita("vivi.txt")
    assert diario()[-1]["sospesi"] == [], diario()[-1]["sospesi"]


@prova
def la_tuta_dice_del_faro_quello_che_succede():
    # sotto il trenta il faro «scende al minimo, da solo» soltanto se era alto; tornata l'aria, resta basso (ESP-5, MVT-19)
    for gesto, alto in (("alza il faro", True), ("abbassa il faro", False)):
        p = Partita("vivi.txt", "prendi il sintonizzatore", compreso=False)
        p.dice(gesto)
        p.aria(29)
        t = p.dice("aspetta")
        si(t, "PROTEZIONE VITALE.", "finché non le do altra aria.")
        assert ("Anche il faro scende al minimo, da solo." in t) == alto, f"«{gesto}», e poi: «{t[-160:]}»"
        si(p.dice("usa la cella di riserva"), "Il faro resta basso: lo rialzo io, se mi serve.")
        si(p.dice("esamina il faro del casco"), "girato al minimo")
    # nella fuga la protezione vitale non c'è, e il visore non la scrive (M12-10)
    for percorso, comando, scritta in (("vivi.txt", "prendi il sintonizzatore", True), ("vivi.txt", "[Apri gli occhi.]", False)):
        p = Partita(percorso, comando)
        p.aria(24)
        t = p.dice("esamina il visore").split("la cifra passa all'ambra")[0]
        si(t, "Sul bordo del visore, in rosso:")
        assert ("Sotto, fissa, la scritta PROTEZIONE VITALE." in t) == scritta, f"il visore, dopo «{comando}»: «{t[:160]}»"


@prova
def le_voci_e_i_reperti_dicono_soltanto_quello_che_william_sa():
    # il secondo strato del Navarca chiede una cosa sua in mano: il cilindro, che è lì (MEM-14)
    p = Partita("tutto.txt", "sintonizza le alcove")
    p.dice("lascia il cilindro mnemonico")
    si(p.dice("sintonizza le alcove"), "dovrei avere in mano qualcosa di suo.")
    p.dice("prendi il cilindro mnemonico")
    si(p.dice("sintonizza le alcove"), "dal fondo viene su un secondo strato.")
    # la voce della Stele non esce dal traduttore, che sotto il trenta è spento (MEM-16)
    p = Partita("vivi.txt", "prendi la stele")
    p.aria(25)
    t = p.dice("analizza la stele")
    si(t, "un archivio intero. Ne esce una voce quasi perfetta, malinconica: «Quando i tre soli")
    no(t, "esce dal traduttore")
    # il Nucleo già letto ha ancora qualcosa dietro (MEM-11), e chi ha inciso la firma lo sa solo chi ha ascoltato i globi (MEM-7)
    p = Partita("tutto.txt", "analizza il nucleo")
    si(p.dice("analizza il nucleo"), "Quello che c'è dietro, la matrice non sa aprirlo nemmeno adesso.")
    p.m.posizione_giocatore = "scriptorium"
    t = p.dice("traduci la lastra incisa")
    si(t, "chi lo incideva non l'ha più ripreso.")
    no(t, "Scriba")


def in_fuga(*comandi, percorso="vivi.txt", aria=None):
    """Dal congedo giù nella gola del ritorno, con il seme, e poi quello che serve."""
    p = Partita(percorso, "[Apri gli occhi.]")
    p.dice("prendi il seme", "giù", *comandi)
    if aria:
        p.aria(aria)
    return p


@prova
def nella_fuga_le_cose_rispondono_per_come_sono():
    # il nodo ha ceduto, il groviglio è sveglio, e il vivaio trema e si accorcia come le altre stanze (MVT-8)
    p = in_fuga("ovest", aria=90)
    t = p.dice("esamina il nodo di fibre")
    si(t, "Il nodo di fibre ha ceduto")
    no(t, "spesso come un tronco")
    si(p.dice("esamina il groviglio"), "I filamenti non stanno fermi un momento")
    si(p.dice("ovest"), "Il vivaio trema", "nessuno gliel'ha detto", "A est si torna fra le teche.")
    p.aria(14)
    t = p.dice("guarda")
    si(t, "Vivaio. Tiepido. Est.")
    no(t, "germinatoio")
    # la gola di mezzo, il vestibolo e lo scafo (M12-10)
    p = in_fuga("ovest", "segui la parete", "su", aria=90)
    for gesto in ("esamina", "tocca"):
        t = p.dice(f"{gesto} le venature verdi")
        si(t, "Si accendono e si spengono tutte insieme, senza una direzione.")
        no(t, "mi indicasse la strada")
    p.dice("su")
    t = p.dice("esamina le gole")
    si(t, "La gola larga, a ovest, è crollata come la terza.")
    no(t, "luce azzurrina")
    p.aria(90)
    p.dice("est", "su")
    t = p.dice("tocca lo scafo nero")
    si(t, "Adesso trema, e non smette.")
    no(t, "Non vibra")
    # con poca aria la gola accesa dal Navarca non è buia, le altre sì
    for percorso, scritta in (("tutto.txt", "Gola. La luce fredda corre avanti. Ovest."), ("vivi.txt", "Gola. Buio. Il fruscio, in fondo. Ovest.")):
        si(in_fuga(percorso=percorso, aria=14).dice("guarda"), scritta)
    # e prima della fuga tutto risponde come prima
    p = Partita("vivi.txt", "prendi la tavoletta")
    si(p.dice("guarda"), "Un locale basso e tiepido")
    p.dice("est")
    si(p.dice("esamina il nodo di fibre"), "spesso come un tronco")
    si(p.dice("esamina il groviglio"), "si muovono, piano")


@prova
def presi_dal_groviglio_il_pulsante_che_libera_si_accende():
    # l'indizio fra parentesi, e «Strappa» e «Taglia» soltanto quando tiene davvero (MVT-12, MVT-16)
    for verbo, risposta in (("strappa", "strappo la fibra che mi tiene"), ("taglia", "taglio la fibra che mi tiene")):
        p = in_fuga("ovest", aria=90)
        si(p.dice("su"), "Posso strapparmi via, o trovare un'altra strada. (STRAPPA IL GROVIGLIO.)")
        si(p.dice(f"{verbo} il groviglio"), risposta)
        assert p.m.posizione_giocatore == "gola di mezzo", f"«{verbo} il groviglio» non libera più"
    for percorso, passi in (("vivi.txt", ("ovest", "segui la parete")), ("tutto.txt", ("ovest",))):
        p = in_fuga(*passi, percorso=percorso, aria=90)
        si(p.dice("strappa il groviglio"), "Qui non mi tiene niente.")
        no(p.dice("taglia il groviglio"), "la fibra che mi tiene")
        assert p.m.posizione_giocatore == "sala delle teche", "«Strappa» porta via anche quando il groviglio non tiene"
        p.dice("su")
        assert p.m.posizione_giocatore == "gola di mezzo", f"{percorso}: la strada aperta non porta più su"


@prova
def con_il_bengala_acceso_il_groviglio_e_tutto_li():
    p = Partita("vivi.txt", "abbassa il faro")
    p.addosso("bengala")
    p.dice("giù", "accendi il bengala")
    si(p.dice("esamina il groviglio"), "I filamenti sono tutti addosso al bengala, uno sull'altro.")


@prova
def taglia_e_usa_con_rispondono_con_la_voce_di_william():
    # prima rispondeva il motore: «Non succede nulla di particolare.», «…non ha alcun effetto particolare.» (MVT-2, M12-7, AZI-7)
    motore = ("Non succede nulla di particolare", "non ha alcun effetto particolare")
    niente, prova = "Qui non c'è niente che valga un taglio.", "Ci provo, e non succede niente."
    p = Partita("vivi.txt", "prendi il sintonizzatore")
    for comando, risposta in (("taglia il banco", niente), ("usa la taglierina con il banco", niente), ("usa il cristallo con il banco", prova),
                              ("usa il seme con il generatore", prova), ("usa il seme", "Con cosa vuoi usarlo?")):
        t = p.dice(comando)
        si(t, risposta)
        no(t, *motore)
    p.dice("lascia la taglierina")
    si(p.dice("taglia il banco"), "Con cosa? Mi serve la taglierina.")
    # le due porte chiuse, il groviglio e il nodo
    porta = "La taglierina apre un solco, e il nero si richiude dietro il getto. Non si apre così."
    p = Partita("vivi.txt", "usa la batteria sul pannello", compreso=False)
    for comando in ("taglia la porta interna", "usa la taglierina con la porta interna"):
        si(p.dice(comando), porta)
    p = Partita("vivi.txt", "usa il seme sulla grande porta", compreso=False)
    for comando in ("taglia la grande porta", "usa la taglierina con la grande porta"):
        si(p.dice(comando), porta)
    si(p.dice("usa il seme sulla grande porta"), "si incastra con un clic delicato")
    p = Partita("vivi.txt", "abbassa il faro")
    p.dice("giù")
    for verbo in ("taglia {}", "usa la taglierina con {}"):
        si(p.dice(verbo.format("il groviglio")), "Taglio un filamento.", "Spengo subito.")
        si(p.dice(verbo.format("il nodo di fibre")), "Di qui non passo, nemmeno con la taglierina.")
    # il dispositivo medico sull'uomo della serra, e il cristallo che si sveglia ancora (MVT-20)
    p = Partita("vivi.txt", "prendi il cristallo")
    p.dice("est")
    si(p.dice("usa il dispositivo medico con il cadavere"), "Centocinquant'anni sono troppi anche per questa.")
    si(p.dice("usa il dispositivo medico sul cristallo"), "Accendo il dispositivo medico")
    # il terminale: «Taglia» fa quello che fa «Usa», e senza corrente la tuta non serve (MEM-6, MEM-17)
    p = Partita("vivi.txt", "prendi il disco")
    p.dice("nord")
    si(p.dice("taglia il terminale"), "dirigo il getto sul pannello di bypass")
    assert p.v("archivio") == "forzato", "«taglia il terminale» non lo apre"
    si(p.dice("taglia il terminale"), "È già aperto.")
    p = Partita("vivi.txt", "apri la porta interna")
    p.dice("ovest")
    si(p.dice("taglia il risuonatore"), "STACCA IL RISUONATORE.")
    p.m.posizione_giocatore = "arca della memoria"
    si(p.dice("usa la tuta con il terminale"), "La corrente che gli serve è quella della nave.")


@prova
def il_sintonizzatore_non_nega_le_voci_che_ci_sono():
    # «lì non è rimasta impressa nessuna voce», detto davanti alle voci (M12-5, MEM-5, AZI-5)
    nega = "lì non è rimasta impressa nessuna voce"

    def risponde(p, cosa, *frasi):
        t = p.dice(f"sintonizza {cosa}")
        si(t, *frasi)
        no(t, nega)

    registrata = "Qui una voce c'è, ma non è un'eco: è registrata, e il Sintonizzatore non la prende."
    p = Partita("vivi.txt", "prendi il sintonizzatore")
    si(p.dice("sintonizza il banco"), nega)                     # dove una voce non c'è, come prima
    p.m.posizione_giocatore = "vestibolo delle gole"
    risponde(p, "il risuonatore", "È da qui che viene il coro")
    p.dice("giù")
    assert p.v("connessione") == "avvenuta", "nella gola di mezzo la voce dei nomi non viene più da sola"
    risponde(p, "le venature verdi", "Quella voce è venuta da sola, e da sola se n'è andata.")
    p.m.posizione_giocatore = "serra morente"
    risponde(p, "la scatola nera", registrata, "(Per ascoltarla: ASCOLTA LA SCATOLA NERA.)")
    p.aria(25)
    risponde(p, "la scatola nera", "La tuta non mi lascia ascoltare niente")
    p.dice("lascia il sintonizzatore")
    risponde(p, "la scatola nera", "Mi serve il Sintonizzatore di Frequenza.")
    p = in_fuga("ovest", "segui la parete", "su", aria=90)
    risponde(p, "le venature verdi", "Basterebbe fermarmi ad ascoltarla.")
    si(p.dice("ascolta le venature verdi"), "Mi fermo.")
    p = Partita("tutto.txt", "sintonizza la culla")
    risponde(p, "l'eco", "La voce giovane è ancora agganciata.")
    p = Partita("tutto.txt", "sintonizza le alcove")
    risponde(p, "il navarca", "Addosso a lui non è rimasto niente.")
    p = Partita("tutto.txt", "prendi il nucleo")
    p.aria(80)
    risponde(p, "il nucleo", registrata + " (ANALIZZALO.)")
    p.dice("analizza il nucleo")
    risponde(p, "il nucleo", registrata)
    no(p.dice("sintonizza il nucleo"), "(ANALIZZALO.)")
    risponde(Partita("tutto.txt", "parla con l'anziano", compreso=False), "l'anziano", "questa voce non passa dalla cuffia.")


@prova
def la_stele_e_il_nucleo_non_letti_si_fermano_una_volta_davanti_alla_porta():
    # dentro la porta non si leggono più, e con loro si chiudono due voci e il finale segreto (MEM-2)
    p = Partita("vivi.txt", "usa il seme sulla grande porta")
    for cosa, frase, messa in (("la stele", "Non l'ho ancora letta, e da lì non la riprendo più.", "Inserisco la Stele"),
                               ("il nucleo", "Dentro c'è ancora una voce che non ho sentito", "Posiziono il Nucleo")):
        comando, chiavi = f"usa {cosa} sulla grande porta", p.v("chiavi")
        si(p.dice(comando), frase, "(Se vuoi farlo lo stesso, ripeti.)")
        assert p.v("chiavi") == chiavi and p.m.oggetti[cosa.split()[1]].posizione == "inventario", f"{cosa} è già nella porta"
        si(p.dice(comando), messa)
        assert p.v("chiavi") == chiavi + 1, f"ripetuto il gesto, {cosa} non entra nella porta"
    # letti, entrano subito
    p = Partita("tutto.txt", "usa la stele sulla grande porta", compreso=False)
    t = p.dice("usa la stele sulla grande porta")
    si(t, "Inserisco la Stele")
    no(t, "ripeti.")


@prova
def una_partita_salvata_prima_del_freno_si_riapre_dov_era():
    Partita("vivi.txt", "usa la postazione")
    dati = json.loads(ponte.rel_salva("prova", "2026-12-01T10:00:00Z"))
    comandi = dati["partita"]["comandi"]
    prima = [c for i, c in enumerate(comandi) if not (i and c == comandi[i - 1] and "grande porta" in c)]
    assert len(prima) == len(comandi) - 2, "«vivi» non ripete più i due gesti davanti alla porta"
    dati["partita"]["comandi"] = prima
    dati["riassunto"]["turno"] -= 2
    dati["impronta_storia"] = "quella di prima"
    # una partita di oggi con il freno tirato, invece, è davvero ancora davanti alla porta
    for gioco_, stanza in (("0.2.5-beta.17", "ponte di comando"), ("0.2.5-beta.27", "ponte di comando"), ("0.2.5-beta.28", "corridoio principale"), ("0.3.0", "corridoio principale")):
        r = json.loads(ponte.rel_carica(json.dumps({**dati, "gioco": gioco_})))
        assert r["ok"] and ponte._mondo.posizione_giocatore == stanza, f"{gioco_}: si riapre in «{ponte._mondo.posizione_giocatore}»"
        assert ("non si riapre dove" in r["messaggio"]) == (stanza != "ponte di comando"), f"{gioco_}: «{r['messaggio']}»"


@prova
def i_nomi_sul_banco_e_lo_scanner_sulle_cose_che_contano():
    niente, lettura = "non trova niente da segnalare", "Lì la matrice non trova niente da tradurre."
    # i nomi sul banco dell'Ingegnere (MVT-7, AZI-11, MEM-9)
    p = Partita("vivi.txt", "prendi il sintonizzatore")
    si(p.dice("traduci il generatore"), lettura)                # dove un testo non c'è, come prima
    t = p.dice("traduci il banco")
    si(t, "I calcoli restano calcoli.", "«nome proprio: intraducibile»")
    no(t, lettura, "È la riga della gola di mezzo.")
    p.m.variabili["connessione"] = "avvenuta"
    si(p.dice("traduci il banco"), "È la riga della gola di mezzo.")
    p.aria(25)
    t = p.dice("traduci il banco")
    si(t, "La tuta tiene spento il traduttore")
    no(t, "I calcoli restano calcoli.")
    # lo scanner (MVT-3, MEM-22)

    def misura(p, cosa, *frasi):
        t = p.dice(f"analizza {cosa}")
        si(t, *frasi)
        no(t, niente)
        return t

    tacche = "È lei che ha fatto le tre tacche nel corridoio."
    p = Partita("vivi.txt", "usa la tavoletta sulla teca")
    si(p.dice("analizza le piante"), niente)                   # dove non c'è niente da dire, come prima
    misura(p, "il seme", "MATERIALE NON IN ARCHIVIO. Sotto ne aggiunge una, più corta: vivo.")
    no(misura(p, "la punta del carotatore", "Una punta da carotatore, terrestre, di un secolo e mezzo fa."), tacche)
    misura(Partita("tutto.txt", "prendi il seme"), "la punta del carotatore", tacche)
    misura(Partita("vivi.txt", "prendi la tavoletta"), "il germinatoio", "Vivi, tutti.")
    misura(Partita("vivi.txt", "[Apri gli occhi.]"), "il seme", "Né calore, né battito.")
    # il Navarca, e il cilindro che si prende dalla sua mano una volta sola (MEM-22)
    p = Partita("tutto.txt", "prendi il cilindro mnemonico", compreso=False)
    misura(p, "il navarca", "Cerca una ferita, e non trova nemmeno quella.")
    t = p.dice("prendi il cilindro mnemonico")
    si(t, "Apro le tre dita, piano, una alla volta.")
    no(t, "Preso:")
    assert p.m.oggetti["cilindro mnemonico"].posizione == "inventario", "il cilindro è rimasto nella sua mano"
    si(p.dice("esamina il navarca"), "adesso non stringe più niente")
    p.dice("lascia il cilindro mnemonico")
    no(p.dice("prendi il cilindro mnemonico"), "Apro le tre dita")


@prova
def sulla_santa_maria_incidere_non_parla_dell_altra_nave():
    # «Su questa nave ci sono posti da segnare» è del relitto, e del suo scafo (M12-14)
    mia, loro = "La mia nave è già rattoppata abbastanza.", "Su questa nave ci sono posti da segnare"
    for fino, cosa, detta, taciuta in (("prendi la cella di riserva", "la rastrelliera", mia, loro), ("fuori", "lo scafo nero", loro, mia),
                                       ("prendi il sintonizzatore", "il banco", loro, mia)):
        t = Partita("vivi.txt", fino).dice(f"incidi {cosa}")
        si(t, detta)
        no(t, taciuta)


@prova
def fra_le_teche_quello_che_ha_visto_e_da_che_parte_sta():
    prima, dopo = "Intorno, le sagome di teche alte il doppio di me", "il groviglio, che prima mi veniva incontro"
    # chi entra con il faro già basso non ha mai visto il groviglio (MVT-10)
    p = Partita("vivi.txt", "abbassa il faro")
    t = p.dice("giù")
    si(t, prima)
    no(t, dopo)
    p.aria(90)
    p.dice("alza il faro")
    t = p.dice("abbassa il faro", "guarda")
    si(t, dopo)
    no(t, prima)
    # dalla parte del vivaio la presa riporta nel vivaio (MVT-6): prima portava di là, e chi sbagliava passava
    presa = "finché non sento di nuovo il tepore del vivaio"
    p = Partita("vivi.txt", "prendi la tavoletta")
    p.aria(90)
    si(p.dice("alza il faro", "est"), "Il groviglio ha sentito il faro.")
    aria = p.v("aria")
    si(p.dice("su"), "Così non passo.", presa)
    assert p.m.posizione_giocatore == "vivaio", p.m.posizione_giocatore
    assert p.v("aria") == aria - 8, f"la presa è costata {aria - p.v('aria')}"
    # dall'altra parte, come prima
    p = Partita("vivi.txt", "abbassa il faro", compreso=False)
    p.dice("giù")
    t = p.dice("aspetta")
    si(t, "risalgo la gola a spinte di gomiti")
    no(t, presa)
    assert p.m.posizione_giocatore == "gola di mezzo", p.m.posizione_giocatore


@prova
def una_partita_salvata_quando_il_groviglio_portava_di_la_si_riapre_dov_era():
    # prima della beta.30 la presa, dalla parte del vivaio, portava nella gola di mezzo (MVT-6): chi da lì era andato avanti si
    # riapriva nel vivaio, con tutte le mosse di dopo rigiocate alla cieca
    p = Partita("vivi.txt", "prendi la tavoletta")
    p.dice("alza il faro", "est", "aspetta")
    assert p.m.posizione_giocatore == "vivaio", p.m.posizione_giocatore
    dati = json.loads(ponte.rel_salva("prova", "2026-12-01T10:00:00Z"))
    dati["partita"]["comandi"] += ["su", "ovest", "sud"]
    dati["riassunto"].update(stanza="serra morente", nome_stanza="La serra morente", turno=dati["riassunto"]["turno"] + 3)
    dati["impronta_storia"] = "quella di prima"
    for gioco_, stanza in (("0.2.5-beta.17", "serra morente"), ("0.2.5-beta.29", "serra morente"), ("0.2.5-beta.30", "vivaio"), ("0.3.0", "vivaio")):
        r = json.loads(ponte.rel_carica(json.dumps({**dati, "gioco": gioco_})))
        m = ponte._mondo
        assert r["ok"] and m.posizione_giocatore == stanza, f"{gioco_}: si riapre in «{m.posizione_giocatore}»"
        assert ("non si riapre dove" in r["messaggio"]) == (stanza == "vivaio"), f"{gioco_}: «{r['messaggio']}»"
        assert m.variabili["aria"] == dati["riassunto"]["aria"], f"{gioco_}: l'aria era {dati['riassunto']['aria']}, è {m.variabili['aria']}"


@prova
def la_spalla_contro_le_teche_e_la_strada_libera():
    gesto, gia, libera = "Metto la spalla contro le teche chiuse", "Ho già la spalla contro il vetro gelato.", "Non serve: adesso in mezzo si passa."
    modi = ("segui le teche chiuse", "tocca le teche chiuse", "costeggia")
    # la spalla c'è già, all'andata e al ritorno (AZI-13)
    for fino, poi, dove, altrove in (("segui la parete", (), "Il passaggio è a ovest.", "La gola di mezzo è su."),
                                     ("prendi la tavoletta", ("est", "segui la parete"), "La gola di mezzo è su.", "Il passaggio è a ovest.")):
        p = Partita("vivi.txt", fino)
        p.dice(*poi)
        for c in modi:
            t = p.dice(c)
            si(t, gia, dove)
            no(t, gesto, altrove)
    # il bengala acceso, e il campo che regge: in mezzo si passa (MVT-14)
    p = Partita("vivi.txt", "abbassa il faro")
    p.addosso("bengala")
    p.dice("giù", "accendi il bengala")
    for c in modi:
        t = p.dice(c)
        si(t, libera)
        no(t, gesto)
    p = Partita("vivi.txt", "usa il cristallo sul generatore")
    p.m.posizione_giocatore = "sala delle teche"
    for faro in ("guarda", "alza il faro"):
        p.dice(faro)
        for c in modi:
            t = p.dice(c)
            si(t, libera)
            no(t, gesto, "il groviglio mi viene dietro")
    si(p.dice("esamina il groviglio"), "Piegati a terra, dove passa la luce del campo.")
    si(Partita("vivi.txt", "abbassa il faro", compreso=False).dice("giù", "esamina il groviglio"), "verso la luce e verso di me")


@prova
def l_archivio_per_chi_entra_e_per_chi_torna():
    ris, parete, poca = "come quando ho toccato il risuonatore", "come quando ho toccato la parete, all'ingresso", "La protezione vitale non lo ferma."
    # chi il risuonatore non l'ha mai toccato (MEM-7)
    p = Partita("vivi.txt", "prendi il disco")
    t = p.dice("nord")
    si(t, parete)
    no(t, ris, poca)
    # chi l'ha toccato, in uno dei cinque modi
    for gesto in ("prendi il risuonatore", "tocca il risuonatore", "stacca il risuonatore"):
        p = Partita("vivi.txt", "apri la porta interna")
        p.dice("ovest", gesto)
        assert p.v("mano sul risuonatore") == "passata", gesto
    p = Partita("vivi.txt", "prendi il disco")
    p.m.variabili["mano sul risuonatore"] = "passata"
    t = p.dice("nord")
    si(t, ris)
    no(t, parete, poca)
    # con l'aria sotto il 30 il terminale beve lo stesso, e William lo dice (MEM-16)
    for mano, frase in (("attesa", parete), ("passata", ris)):
        p = Partita("vivi.txt", "prendi il disco")
        p.m.variabili["mano sul risuonatore"] = mano
        p.aria(28)
        si(p.dice("nord"), frase, poca)
    # il pilastro e il terminale salutati, e quello aperto con la forza (MEM-10, MEM-9)
    riga, niente = "Sullo schermo la riga è ancora lì: «Sei arrivato. Puoi prenderlo.»", "Lì la matrice non trova niente da tradurre."
    p = Partita("vivi.txt", "prendi il nucleo")
    si(p.dice("esamina il terminale"), riga, "Alla base, uno scomparto aperto.")
    t = p.dice("traduci il terminale")
    si(t, riga)
    no(t, niente)
    si(p.dice("tocca il pilastro"), "è calda, e la luce ambrata segue il guanto")
    p = Partita("vivi.txt", "prendi il disco")
    p.dice("nord", "taglia il terminale")
    si(p.dice("esamina il terminale"), "un'unica parola aliena")
    t = p.dice("traduci il terminale")
    si(t, "Una parola sola, e trema troppo")
    no(t, niente)


@prova
def la_stele_si_traduce_come_si_analizza():
    lettura = "Quando i tre soli sanguinarono"
    p = Partita("vivi.txt", "prendi la stele")
    si(p.dice("traduci la stele"), lettura, "Matrice di traduzione: 75%")
    assert p.v("traduzione") == 75 and p.v("sistema") == "noto", (p.v("traduzione"), p.v("sistema"))
    si(p.dice("traduci la stele"), "La stele l'ho già letta.")
    p = Partita("vivi.txt", "prendi la stele")
    p.aria(25)
    t = p.dice("traduci la stele")
    si(t, "La tuta tiene spento il traduttore")
    no(t, lettura)


@prova
def quello_che_non_c_e_piu_non_si_racconta():
    # la rastrelliera senza la tuta, il kit vuoto, la sala macchine con il casco chiuso (M12-12, M12-17)
    p = Partita("vivi.txt", "prendi la tuta", compreso=False)
    si(p.dice("esamina la rastrelliera"), "Lì sopra c'è tutto quello che serve per uscire.")
    si(p.dice("giù"), "l'aria cambia: calda, ferma, olio e ozono")
    p.dice("su", "prendi la tuta", "apri il kit", "prendi la taglierina")
    no(p.dice("esamina la rastrelliera"), "Lì sopra c'è tutto")
    si(p.dice("esamina il kit"), "Dentro, gli attrezzi")
    p.dice("prendi la batteria")
    no(p.dice("esamina il kit"), "Dentro, gli attrezzi")
    p.dice("indossa la tuta")
    t = p.dice("giù")
    si(t, "Il reattore prende quasi tutto lo spazio")
    no(t, "olio e ozono")
    # il risuonatore staccato si porta via il suo brusio (ESP-7)
    p = Partita("vivi.txt", "apri la porta interna")
    si(p.dice("guarda", "esamina la porta interna", "ovest", "giù"), "da cui sale un brusio", "Di là, una sala bassa, e un brusio.", "Il brusio è più forte")
    p.dice("su")
    for _ in range(3):
        p.dice("stacca il risuonatore")
    t = p.dice("lascia il risuonatore", "est", "esamina la porta interna", "ovest", "giù")
    si(t, "La camera bassa e tonda, ormai attraversata.", "La porta si è ritirata nella parete.", "Su si torna al vestibolo")
    no(t, "da cui sale un brusio", "e un brusio.", "Il brusio è più forte")
    # il bengala che si spegne si vede da vicino, e da lontano non lascia una riga vuota
    for stanza, vede in (("vivaio", True), ("gola di mezzo", True), ("corridoio principale", False)):
        p = Partita("vivi.txt", "abbassa il faro")
        p.addosso("bengala")
        p.dice("giù", "accendi il bengala")
        p.m.posizione_giocatore = stanza
        t = p.dice("aspetta", "aspetta", "aspetta")
        assert ("Dalla sala delle teche arriva un ultimo bagliore rosso" in t) == vede, (stanza, t[-120:])
        assert p.m.oggetti["bengala"].posizione is None, "il bengala non si è spento"
        assert all(e["testo"].strip() for e in p.turno["eventi"]), f"una riga vuota: {stanza}"
    # le cose già lette non chiedono più lo scanner (MEM-11)
    for cosa, stanza, resta in (("la stele", None, "leggera e tiepida"), ("il nucleo", None, "pulsa di luce ambrata"),
                                ("la lastra dati", "corridoio principale", "circuiti perlescenti"),
                                ("il cilindro mnemonico", "alloggio dell'equipaggio", "un registratore personale")):
        p = Partita("vivi.txt", "prendi la stele")
        if stanza:
            p.m.posizione_giocatore = stanza
        si(p.dice(f"esamina {cosa}"), resta, "o scanner")
        p.dice(f"analizza {cosa}")
        t = p.dice(f"esamina {cosa}")
        si(t, resta)
        no(t, "scanner")


@prova
def quello_che_william_non_sa_ancora_non_lo_dice():
    # la giuntura trovata, e non ancora tagliata (M12-9)
    p = Partita("vivi.txt", "analizza lo scafo nero", compreso=False)
    si(p.dice("guarda", "esamina lo scafo nero"), "senza una linea", "avrà lasciato un punto più debole")
    p.dice("analizza lo scafo nero")
    t = p.dice("guarda", "esamina lo scafo nero")
    si(t, "a tre passi da me, la giuntura: l'unica linea in tutto quel nero")
    no(t, "senza una linea", "avrà lasciato un punto più debole", "ANALIZZA")
    # di chi sono le tre tacche (M12-6)
    suo, boh = "Le prime tre le ha fatte lui, l'uomo della serra.", "Non so chi abbia fatto le prime tre"
    for fino, detta, taciuta in (("prendi il seme", suo, boh), ("prendi la tavoletta", boh, suo)):
        p = Partita("vivi.txt", fino)
        p.m.posizione_giocatore = "corridoio principale"
        t = p.dice("incidi le tacche")
        si(t, detta, "Ho voluto rispondergli lo stesso")
        no(t, taciuta)
    # il margine d'errore, a chi la giuntura l'ha datata; i tre simboli, a chi è stato nella serra (MVT-9)
    margine = "con lo stesso margine d'errore della giuntura"
    p = Partita("vivi.txt", "usa la tavoletta sulla teca")
    t = p.dice("analizza il cadavere")
    si(t, "Decesso stimato: centocinquant'anni fa.")
    no(t, margine)
    p.m.variabili["datazione"] = "nota"
    si(p.dice("analizza il cadavere"), margine)
    simboli = "sono sotto la teca della serra"
    no(Partita("vivi.txt", "prendi la tavoletta").dice("esamina la tavoletta"), simboli)
    si(Partita("vivi.txt", "usa la tavoletta sulla teca", compreso=False).dice("esamina la tavoletta"), simboli)
    # la firma dello Scriba ricorda la placca a chi l'ha letta (MEM-7)
    quel_punto = "L'ho già visto, quel punto."
    for gesto, ricorda in (("aspetta", False), ("esamina la placca", True), ("leggi la placca", True), ("traduci la placca", True), ("firma la placca", True)):
        p = Partita("vivi.txt", "usa la tavoletta sulla teca")
        p.addosso("sintonizzatore")
        p.dice(gesto)
        p.m.posizione_giocatore = "scriptorium"
        t = p.dice("sintonizza la lastra incisa")
        si(t, "come una firma rimasta a metà.")
        assert (quel_punto in t) == ricorda, gesto
    # il cilindro letto per primo: la matrice comincia da lì, e sale lo stesso (MEM-7)
    for lastra in (False, True):
        p = Partita("vivi.txt", "prendi il sintonizzatore")
        if lastra:
            p.m.posizione_giocatore = "corridoio principale"
            p.dice("analizza la lastra dati")
        p.m.posizione_giocatore = "alloggio dell'equipaggio"
        t = p.dice("analizza il cilindro mnemonico")
        si(t, *(("un'altra registrazione", "più chiara, più personale") if lastra else ("è una registrazione", "La voce è chiara, personale:")))
        si(t, "Matrice di traduzione: 18%", "Adesso la matrice legge davvero.")
        assert p.v("traduzione") == 18, p.v("traduzione")
    # i simboli dell'altare, con il disco preso; i globi, quando la matrice li legge (MEM-7, MEM-11)
    p = Partita("vivi.txt", "prendi il disco", compreso=False)
    no(p.dice("est", "esamina l'altare"), "gli stessi del disco")
    si(p.dice("ovest", "esamina i globi"), "illeggibili e bellissimi")
    si(p.dice("prendi il disco", "est", "esamina l'altare"), "Lungo il fianco gira una fila di simboli: gli stessi del disco.")
    p.m.variabili["traduzione"] = 75
    t = p.dice("ovest", "esamina i globi")
    si(t.split("Uscite:")[-1], "Adesso, se li rallento, li leggo.")
    no(t.split("Uscite:")[-1], "illeggibili")


@prova
def il_diario_nomina_solo_quello_che_ha_visto():
    def sospesi(p):
        return [s for s in ponte._sospesi(p.m) if "chiave della teca" in s or "pilastro" in s]

    def va(p, stanza):
        p.m.posizione_giocatore = stanza
        p.m.stanze_visitate.add(stanza)

    p = Partita("vivi.txt", "giù", compreso=False)
    p.addosso("sintonizzatore")
    va(p, "serra morente")
    p.dice("sintonizza le piante")
    assert sospesi(p) == ["La chiave della teca è giù, al vivaio."], sospesi(p)
    va(p, "sala delle teche")
    va(p, "serra morente")
    assert sospesi(p) == ["La chiave della teca è giù, al vivaio, oltre il groviglio."], sospesi(p)
    p = Partita("vivi.txt", "giù", compreso=False)
    va(p, "serra morente")
    p.dice("ascolta la scatola nera")
    assert sospesi(p) == ["La chiave della teca è giù, dove crescono quelle cose."], sospesi(p)
    p = Partita("vivi.txt", "giù", compreso=False)
    va(p, "arca della memoria")
    assert sospesi(p) == ["Il pilastro dell’archivio aspetta corrente."], sospesi(p)
    va(p, "laboratorio di risonanza")
    assert sospesi(p) == ["Il pilastro dell’archivio aspetta corrente, e il generatore è spento."], sospesi(p)


@prova
def gli_ultimi_indizi_hanno_la_voce_di_servizio():
    # «Strappa il groviglio» e i due «ripeti», che non hanno un comando in maiuscolo: fino al 2 gennaio 2027 erano scritti e muti
    def dice(p, comando, indizio, voce):
        si(p.dice(comando), indizio)
        battute = [b for e in p.turno["suono"]["eventi"] if e["evento"] == "voci" for b in e["battute"]]
        assert voce in battute, f"«{indizio}» resta muto: {battute}"

    dice(in_fuga("ovest", aria=90), "su", "(STRAPPA IL GROVIGLIO.)", "SV-147-strappa-il-groviglio")
    p = Partita("vivi.txt", "tocca le punte")
    p.aria(50)
    dice(p, "ovest", "(Se vuoi passare lo stesso, ripeti.)", "SV-149-se-vuoi-passare-lo")
    p = Partita("vivi.txt", "usa il seme sulla grande porta")
    dice(p, "usa la stele sulla grande porta", "(Se vuoi farlo lo stesso, ripeti.)", "SV-150-se-vuoi-farlo-lo")


@prova
def con_il_risuonatore_in_mano_il_coro_copre_anche_i_nomi():
    # in tutto il gioco il coro copre ogni voce; nella fuga quella dei nomi si sentiva lo stesso (M12-16)
    coro, nomi = "un ritmo lento, con la cadenza di un elenco", "che dice nomi"
    p = in_fuga("ovest", "segui la parete", aria=90)
    p.addosso("risuonatore")
    t = p.dice("su")
    si(t, coro)
    no(t, nomi)
    si(p.dice("ascolta la voce"), coro)
    si(p.dice("lascia il risuonatore"), nomi)                    # chi lo posa lì la sente, e può ascoltarla
    si(p.dice("ascolta la voce"), "Dice i nomi uno per uno")
    p = in_fuga("ovest", "segui la parete", aria=90)
    t = p.dice("su")
    si(t, nomi)
    no(t, coro)


@prova
def davanti_all_anziano_il_coro_copre_anche_il_canto():
    # con il risuonatore in mano il coro copre ogni voce: anche il canto, e lì lo si può posare (MFI-10)
    coro, canto = "il coro intero copre ogni eco. Per sentirne una sola dovrei posarlo.", "il canto del primo momento"
    accendi, posa, guarda = "[Accendi il Sintonizzatore.]", "[Posa il risuonatore.]", "[Guarda la cifra dell'aria.]"

    def davanti(con, aria=80, segni=()):
        p = Partita("tutto.txt", "parla con l'anziano", compreso=False)
        p.aria(aria)
        if con:
            p.addosso("risuonatore")
        p.dice("parla con l'anziano", "Chi eravate?", "E io che c'entro?", *segni)
        return p

    for segni in ((), ("Ho lasciato dei segni, là dietro.",)):
        p = davanti(True, segni=segni)
        assert p.scelte().count(accendi) == 1, p.scelte()
        t = p.dice(accendi)
        si(t, coro)
        no(t, canto)
        assert p.scelte() == [guarda, posa], p.scelte()
        si(p.dice(posa), "appoggio il risuonatore ai piedi del sostegno")
        assert p.v("restituzione") == "fatta" and "risuonatore" not in p.m.inventario, "l'arnese è rimasto in mano"
        si(p.dice(accendi), canto)
    # chi non lo posa va avanti lo stesso
    p = davanti(True)
    p.dice(accendi)
    si(p.dice(guarda), "«Allora è ora.")
    # senza l'arnese il canto si sente, anche con poca aria: lì la tuta non lo spegne (l'autore, 2 gennaio 2027)
    for aria in (80, 26):
        t = davanti(False, aria).dice(accendi)
        si(t, canto)
        no(t, coro)


def una(n):
    """Una prova, in un processo suo: [che cosa non va], o niente."""
    if not getattr(ponte, "_base", None):
        ponte.rel_compila(STORIA)
    try:
        PROVE[n]()
    except AssertionError as e:
        return str(e)
    except Exception as e:                                        # noqa: BLE001
        return f"la prova non gira: {type(e).__name__}: {e}"
    return None


def main():
    sys.stdout.reconfigure(encoding="utf-8")
    esito = json.loads(ponte.rel_compila(STORIA))
    if not esito["ok"]:
        print("Compilazione fallita:", esito.get("errore"))
        return 2
    with multiprocessing.Pool(4) as pool:
        esiti = pool.map(una, range(len(PROVE)), chunksize=1)
    for f, guaio in zip(PROVE, esiti):
        print(f"[{'NO' if guaio is not None else 'OK'}] {f.__name__.replace('_', ' ')}" + (f"\n     {guaio}" if guaio is not None else ""))
    cadute = sum(x is not None for x in esiti)
    print(f"\nProve: {len(PROVE)}; cadute: {cadute}.")
    return 1 if cadute else 0


if __name__ == "__main__":
    sys.exit(main())
