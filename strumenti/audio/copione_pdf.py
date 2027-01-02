# Il copione di William in PDF, per Leonardo Tomassetti: dai dati di strumenti/audio/copione_william.py
# (doppiaggio/william/copione.json) e dalle due righe di contesto scritte a mano per ogni blocco
# (doppiaggio/william/contesti.json).
#
#   python strumenti/audio/copione_william.py && python strumenti/audio/copione_pdf.py
#
# Ne esce doppiaggio/william/Il Relitto Silente - Il copione di William.pdf (A4, con l'indice e i segnalibri).
# I caratteri sono quelli di Windows (Georgia per il testo da leggere, Segoe UI per le indicazioni).
import datetime
import json
import os
import re
import sys
from xml.sax.saxutils import escape

from reportlab.lib import colors
from reportlab.lib.enums import TA_CENTER, TA_LEFT
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle
from reportlab.lib.units import cm
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.platypus import (BaseDocTemplate, CondPageBreak, Flowable, Frame, KeepTogether, NextPageTemplate,
                                PageBreak, PageTemplate, Paragraph, Spacer, Table, TableStyle)
from reportlab.platypus.tableofcontents import TableOfContents

import parole_delle_prese

QUI = os.path.dirname(os.path.abspath(__file__))
RADICE = os.path.normpath(os.path.join(QUI, "..", ".."))
CARTELLA = os.path.join(RADICE, "doppiaggio", "william")
USCITA = os.path.join(CARTELLA, "Il Relitto Silente - Il copione di William.pdf")
VERSIONE = json.load(open(os.path.join(RADICE, "versione.json"), encoding="utf-8"))["gioco"]
# la data dell'edizione è quella del giorno in cui il PDF si rifà
MESI = ["gennaio", "febbraio", "marzo", "aprile", "maggio", "giugno", "luglio", "agosto", "settembre", "ottobre",
        "novembre", "dicembre"]
_OGGI = datetime.date.today()
DATA = f"{'1°' if _OGGI.day == 1 else _OGGI.day} {MESI[_OGGI.month - 1]} {_OGGI.year}"
# Le prese già consegnate e nel gioco (strumenti/audio/voce_william.py): non si stampano più. L'autore, 19 novembre
# 2026: «togli le cose che ha già doppiato».
FATTE = set(json.load(open(os.path.join(RADICE, "audio", "musica-ia", "WI", "prese.json"), encoding="utf-8")))
# Le prese consegnate da rifare: restano nel gioco finché non arriva quella nuova, e tornano nel copione con la nota.
# IN-013 (l'autore, 20 novembre 2026: «se deve essere dalla, deve essere dalla») è arrivata rifatta il 21 novembre.
# CO-004 e IN-083 (26 novembre) sono arrivate rifatte il 29; VI-010, VI-011 e VI-012 (la placca, testo cambiato dall'autore
# il 29 novembre) il 30. Da rifare, adesso, niente.
# VI-043 (il seme «di una mandorla», testo cambiato dall'autore il 7 dicembre 2026) e VI-064 (mancava «ci») sono
# arrivate rifatte, giuste, il 9 dicembre.
# TE-001, TE-003 e TE-004 («schermi» al posto di «schemi») sono arrivate rifatte, giuste, il 10 dicembre 2026.
# TE-014 («innesco» al posto di «innesto») è arrivata rifatta, giusta, l'11 dicembre 2026.
# ME-039a, b e c (il numero delle fasce, tre prese intere al posto di una) e PO-030 («schermo» al posto di «schema»)
# sono arrivate giuste il 23 dicembre 2026.
# ME-029 («non si ripara») e SM-077 («…sione Sconosciuta»), con il testo cambiato dall'autore il 18 dicembre 2026, sono arrivate
# giuste il 1° gennaio 2027. Da rifare, adesso, niente.
# IN-003 (lo scafo nero, testo cambiato dall'autore il 2 gennaio 2027) si segna da sola, qui sotto.
DA_RIFARE = {}
# Le prese che sono un tratto di un'altra ancora da registrare: a Leonardo si chiede quella intera, e quando arriva si tagliano da lì, in
# una sua pausa (come le venti del 2 gennaio 2027). IN-091 è IN-003 senza l'ultima frase.
SI_TAGLIANO = {"IN-091": "IN-003"}
# Dove sta l'errore, perché si veda a colpo d'occhio (l'autore, 26 novembre 2026: «evidenziagli dove ha sbagliato, nel
# nuovo copione. Che gli sia chiaro»). Per ogni presa da rifare: quello che si sente e quello che va detto, con la
# parola in questione fra [ ]. «giusto» è un tratto del testo della presa, parola per parola: lì si evidenzia. «come»,
# se c'è, spiega nel riquadro come dirlo.
# Per una presa da rifare si può dare anche «titolo» (al posto di «HAI DETTO»), «nota» e «come» (come dirla).
ERRORI = {}

FONT = r"C:\Windows\Fonts"
for nome, file in [("Testo", "georgia.ttf"), ("Testo-B", "georgiab.ttf"), ("Testo-I", "georgiai.ttf"),
                   ("Testo-BI", "georgiaz.ttf"), ("Segno", "segoeui.ttf"), ("Segno-B", "segoeuib.ttf"),
                   ("Segno-I", "segoeuii.ttf"), ("Segno-BI", "segoeuiz.ttf")]:
    pdfmetrics.registerFont(TTFont(nome, os.path.join(FONT, file)))
pdfmetrics.registerFontFamily("Testo", normal="Testo", bold="Testo-B", italic="Testo-I", boldItalic="Testo-BI")
pdfmetrics.registerFontFamily("Segno", normal="Segno", bold="Segno-B", italic="Segno-I", boldItalic="Segno-BI")

INCHIOSTRO = colors.HexColor("#1B1B1B")
GRIGIO = colors.HexColor("#8C8C8C")
GRIGIO_SCURO = colors.HexColor("#5E5E5E")
FILO = colors.HexColor("#C9C2B4")
CARTA = colors.HexColor("#F3EFE6")
ACCENTO = colors.HexColor("#1F5C73")     # il colore delle sigle e delle intestazioni
VOCE = colors.HexColor("#A0522D")        # «detto ad alta voce»
EVIDENZA = "#FFE9A8"                     # la parola giusta in una presa da rifare

S = {
    "titolo": ParagraphStyle("titolo", fontName="Segno-B", fontSize=34, leading=40, textColor=INCHIOSTRO, alignment=TA_CENTER),
    "sottotitolo": ParagraphStyle("sottotitolo", fontName="Testo-I", fontSize=20, leading=26, textColor=ACCENTO, alignment=TA_CENTER),
    "copertina": ParagraphStyle("copertina", fontName="Segno", fontSize=12, leading=18, textColor=GRIGIO_SCURO, alignment=TA_CENTER),
    "h1": ParagraphStyle("h1", fontName="Segno-B", fontSize=20, leading=25, textColor=ACCENTO, spaceBefore=4, spaceAfter=10),
    "h2": ParagraphStyle("h2", fontName="Segno-B", fontSize=13, leading=17, textColor=INCHIOSTRO, spaceBefore=12, spaceAfter=5),
    "corpo": ParagraphStyle("corpo", fontName="Testo", fontSize=11, leading=16, textColor=INCHIOSTRO, spaceAfter=7),
    "elenco": ParagraphStyle("elenco", fontName="Testo", fontSize=11, leading=16, textColor=INCHIOSTRO, leftIndent=14,
                             bulletIndent=2, spaceAfter=4, bulletFontName="Testo"),
    "piccolo": ParagraphStyle("piccolo", fontName="Segno", fontSize=9, leading=12.5, textColor=GRIGIO_SCURO),
    "blocco": ParagraphStyle("blocco", fontName="Segno-B", fontSize=13.5, leading=17, textColor=INCHIOSTRO),
    "dove": ParagraphStyle("dove", fontName="Segno", fontSize=8, leading=10, textColor=GRIGIO),
    "contesto": ParagraphStyle("contesto", fontName="Testo-I", fontSize=10.5, leading=14.5, textColor=GRIGIO_SCURO),
    "sigla": ParagraphStyle("sigla", fontName="Segno-B", fontSize=9.5, leading=12, textColor=ACCENTO),
    "quando": ParagraphStyle("quando", fontName="Segno-I", fontSize=8.5, leading=11, textColor=GRIGIO, spaceAfter=2),
    "battuta": ParagraphStyle("battuta", fontName="Testo", fontSize=12.5, leading=18, textColor=INCHIOSTRO),
    "uguale": ParagraphStyle("uguale", fontName="Segno-I", fontSize=9, leading=12, textColor=GRIGIO),
    "toc0": ParagraphStyle("toc0", fontName="Segno-B", fontSize=11, leading=15, leftIndent=0, spaceBefore=6),
    "toc1": ParagraphStyle("toc1", fontName="Segno", fontSize=9, leading=11.5, leftIndent=16, textColor=GRIGIO_SCURO),
    "rifare": ParagraphStyle("rifare", fontName="Segno-B", fontSize=15, leading=20, textColor=colors.HexColor("#B00020")),
    "errore": ParagraphStyle("errore", fontName="Testo", fontSize=14.5, leading=22, textColor=INCHIOSTRO),
    "avviso": ParagraphStyle("avviso", fontName="Segno-B", fontSize=13, leading=18, textColor=colors.HexColor("#B00020"),
                             alignment=TA_CENTER),
}

CHI = {"servizio": "voce di servizio", "registro": "computer di bordo", "etichetta": "", "breve": "registrazione"}
TIPI = {"scena": "Si vede:", "descrizione": "Descrizione", "risposta": "Quando chi gioca scrive", "evento": "Quando succede",
        "demone": "Ogni tanto, da sé", "dopo": "Più tardi", "battuta": "Nel dialogo", "opzione": "Risposta nel dialogo",
        "finale": "Finale"}


# ---------------------------------------------------------------------------------------------------------------
#  Il testo delle battute
# ---------------------------------------------------------------------------------------------------------------
def x(t):
    """Il testo per Paragraph: l'apostrofo tipografico, gli a capo."""
    t = escape(t.replace("'", "’"))
    # la cifra dell'aria la dice la voce della tuta: nella sua riga grigia resta un segno, non un segnaposto da leggere
    t = t.replace("ARIA [aria]%", "ARIA …%")
    return t.replace("\n", "<br/>")


def chi_parla(s):
    tipo, testo, chi = s
    if tipo == "voce":
        if chi.startswith("NV-"):
            return "voce della nave"
        if chi.startswith("YU-"):
            return "Yusuf"
        if chi.startswith("LV-"):
            return "L.V."
        return chi
    return CHI.get(tipo, "")


def battuta(pezzo):
    """I segmenti di un pezzo: il tuo in nero; quello degli altri in grigio, con chi lo dice."""
    out = []
    for s in pezzo["segmenti"]:
        tipo, testo = s[0], s[1]
        if tipo in ("william", "citazione", "parlato"):
            out.append(x(testo))
        elif tipo == "spazio":
            out.append(x(testo))
        else:
            c = chi_parla(s)
            etichetta = f'<font name="Segno-B" size="7" color="#8C8C8C">{escape(c.upper())}</font> ' if c else ""
            out.append(f'<font color="#9A9A9A">{etichetta}{x(testo)}</font>')
    return "".join(out).strip().replace("<br/><br/>", "<br/><br/>")


def descrivi_presa(p):
    tipo = TIPI.get(p["tipo"], p["tipo"])
    cosa = p["soggetto"] or ""
    if p["tipo"] == "scena":               # una frase di un finale: l'immagine su cui sta, e in quali partite c'è
        return f"{tipo} {cosa}" + (f" · {p['condizione'].replace(chr(39), '’')}" if p.get("condizione") else "")
    if p["tipo"] == "battuta":
        nome = cosa.split(" · ")[0].replace("'", "’")
        nome = {"L’anziano": "l’Anziano", "L’eco": "l’eco del Piccolo"}.get(nome, nome)
        nodo = cosa.split(" · ")[-1]
        cosa = f"{'dopo il congedo dell’Anziano' if nodo == 'ultima voce' else 'con ' + nome}, al nodo «{nodo}»"
    elif p["tipo"] == "opzione":
        cosa = f"al nodo «{cosa.removeprefix('nodo ')}»"
    elif p["tipo"] in ("demone", "finale", "evento") and not cosa:
        cosa = ""
    elif p["tipo"] == "descrizione":
        cosa = cosa.replace("'", "’")
    else:
        cosa = f"«{cosa.replace(chr(39), '’')}»" if cosa else ""
    riga = f"{tipo} {cosa}".strip()
    if p.get("condizione"):
        riga += f" · quando {p['condizione'].replace(chr(39), '’')}"
    return riga


# ---------------------------------------------------------------------------------------------------------------
#  Le prese da rifare
# ---------------------------------------------------------------------------------------------------------------
def segna_i_testi_cambiati(copione):
    """Le prese consegnate che il gioco non vuole più con quelle parole (voce_william.py le ha già tolte dal gioco) si
    segnano da sole, con il testo di prima e quello nuovo. Una nota scritta a mano in DA_RIFARE vince."""
    pezzi = {z["id"]: z for cap in copione["capitoli"] for b in cap["blocchi"] for q in b["prese"] for z in q["pezzi"]
             if "id" in z and "uguale" not in z}
    for sigla, r in parole_delle_prese.leggi().items():
        z = pezzi.get(sigla)
        if z is None or sigla in DA_RIFARE or sigla in SI_TAGLIANO or parole_delle_prese.parole(r["testo"]) == parole_delle_prese.parole(z["william"]):
            continue
        DA_RIFARE[sigla] = "abbiamo cambiato il testo. Non è un tuo errore."
        # il tratto nuovo si evidenzia dentro la presa: con meno parole intorno, se un'altra voce lo taglia; se la taglia
        # comunque, resta la nota
        for intorno in (4, 3, 2, 1, 0):
            prima, dopo = parole_delle_prese.dove_cambia(r["testo"], parole_delle_prese.in_riga(z["william"]), intorno)
            if battuta(z).count(x(dopo.replace("[", "").replace("]", ""))) == 1:
                ERRORI[sigla] = {"titolo": "IL TESTO DI PRIMA", "detto": prima, "giusto": dopo,
                                 "come": "Non è un tuo errore: abbiamo cambiato il testo."}
                break


ROSSO = "#B00020"
ROSA = colors.HexColor("#FDECEC")
ROSA_SCURO = "#F6B8B8"


def segna(frase, sfondo, colore):
    """La frase con la parola fra [ ] evidenziata."""
    return re.sub(r"\[([^\]]+)\]", lambda m: f'<font name="Testo-B" color="{colore}" backColor="{sfondo}">'
                                              f'\u00a0{m.group(1)}\u00a0</font>', x(frase))


def riquadro_errore(sigla, larghezza, titolo, come=True):
    """«Hai detto» e «Devi dire», uno sotto l'altro, in un riquadro rosso."""
    righe = [[Paragraph(titolo, S["rifare"])]]
    if sigla in ERRORI:
        e = ERRORI[sigla]
        nota = f" <font name='Segno-B' color='{ROSSO}'>· {x(e['nota'])}</font>" if e.get("nota") else ""
        righe += [[Paragraph(f"<font name='Segno-B' color='{ROSSO}'>{e.get('titolo', 'HAI DETTO')}</font>{nota}<br/>"
                             f"«…{segna(e['detto'], ROSA_SCURO, ROSSO)}…»", S["errore"])],
                  [Paragraph(f"<font name='Segno-B' color='#1B1B1B'>DEVI DIRE</font><br/>"
                             f"«…{segna(e['giusto'], EVIDENZA, '#1B1B1B')}…»", S["errore"])]]
        if come and e.get("come"):
            righe.append([Paragraph(f"<font name='Segno-B' color='#1B1B1B'>COME DIRLO</font><br/>{x(e['come'])}",
                                    S["errore"])])
    else:
        righe.append([Paragraph(x(DA_RIFARE[sigla]), S["errore"])])
    t = Table(righe, colWidths=[larghezza], hAlign="LEFT")
    t.setStyle(TableStyle([("BACKGROUND", (0, 0), (-1, -1), ROSA), ("BOX", (0, 0), (-1, -1), 1.6, colors.HexColor(ROSSO)),
                           ("LEFTPADDING", (0, 0), (-1, -1), 10), ("RIGHTPADDING", (0, 0), (-1, -1), 10),
                           ("TOPPADDING", (0, 0), (-1, -1), 4), ("BOTTOMPADDING", (0, 0), (-1, -1), 6)]))
    return t


def battuta_segnata(pezzo):
    """Il testo di una presa da rifare, con la parola giusta evidenziata al suo posto."""
    testo = battuta(pezzo)
    e = ERRORI.get(pezzo["id"])
    if not e:
        return testo
    tratto = x(e["giusto"].replace("[", "").replace("]", ""))
    if testo.count(tratto) != 1:
        sys.exit(f"{pezzo['id']}: «{tratto}» non è nel testo della presa (ERRORI)")
    return testo.replace(tratto, segna(e["giusto"], EVIDENZA, "#1B1B1B"))


def pagina_da_rifare(blocchi):
    """La pagina subito dopo la copertina: le prese da rifare, con l'errore e il blocco dove stanno."""
    if not DA_RIFARE:
        return []
    st = [Voce(0, "Da rifare", "rifare"),
          Paragraph(f"Da rifare: {len(DA_RIFARE)} prese" if len(DA_RIFARE) > 1 else "Da rifare: una presa", S["h1"]),
          p("Queste le avevi già consegnate. Vanno registrate di nuovo, <b>intere</b>, con la stessa sigla. Nel "
            "copione sono al loro posto, segnate in rosso.")]
    # come dirle, una volta sola per le prese che hanno la stessa spiegazione (nel blocco la spiegazione è sulla presa)
    gruppi = {}
    for sigla, e in ERRORI.items():
        if e.get("come"):
            gruppi.setdefault(e["come"].split(" Poi ")[0], []).append(sigla)
    for come, sigle in gruppi.items():
        st.append(p(f"<b>Come dir{'la' if len(sigle) == 1 else 'le'}"
                    + (f" ({', '.join(sigle)})" if len(gruppi) > 1 else "") + f".</b> {x(come)}"))
    st.append(Spacer(1, 6))
    for sigla in DA_RIFARE:
        b = next((b for b in blocchi if any(z.get("id") == sigla for q in b["prese"] for z in q["pezzi"])), None)
        if b is None:
            sys.exit(f"{sigla}: è da rifare ma non è nel copione")
        dove = f" · <a href='#{b['id']}' color='#1F5C73'><u>vai al blocco {b['id']}</u></a>"
        st += [KeepTogether([riquadro_errore(sigla, 16.4 * cm, f"{sigla}<font name='Segno' size='11'>{dove}</font>",
                                             come=False)]), Spacer(1, 16)]
    st.append(PageBreak())
    return st


# ---------------------------------------------------------------------------------------------------------------
#  Il documento
# ---------------------------------------------------------------------------------------------------------------
class Voce(Flowable):
    """Un segno invisibile per l'indice e i segnalibri."""

    def __init__(self, livello, testo, chiave):
        super().__init__()
        self.voce = (livello, testo, chiave)

    def wrap(self, *a):
        return (0, 0)

    def draw(self):
        pass


class Copione(BaseDocTemplate):
    def __init__(self, f):
        super().__init__(f, pagesize=A4, leftMargin=2.2 * cm, rightMargin=2.2 * cm, topMargin=2.3 * cm,
                         bottomMargin=2.0 * cm, title="Il Relitto Silente · Il copione di William",
                         author="Simone Pizzi", subject="Il copione di William per il doppiaggio (Leonardo Tomassetti)",
                         creator="strumenti/audio/copione_pdf.py")
        cornice = Frame(self.leftMargin, self.bottomMargin, self.width, self.height, id="testo", leftPadding=0,
                        rightPadding=0, topPadding=0, bottomPadding=0)
        self.capitolo = ""
        self.addPageTemplates([PageTemplate("copertina", [cornice]),
                               PageTemplate("pagina", [cornice], onPageEnd=self.testata)])

    def testata(self, canv, doc):
        canv.saveState()
        canv.setFont("Segno", 8)
        canv.setFillColor(GRIGIO)
        y = A4[1] - 1.35 * cm
        canv.drawString(self.leftMargin, y, "Il Relitto Silente · Il copione di William")
        canv.drawRightString(A4[0] - self.rightMargin, y, self.capitolo)
        canv.setStrokeColor(FILO)
        canv.setLineWidth(0.5)
        canv.line(self.leftMargin, y - 4, A4[0] - self.rightMargin, y - 4)
        canv.drawCentredString(A4[0] / 2, 1.1 * cm, str(doc.page))
        canv.restoreState()

    def afterFlowable(self, f):
        if isinstance(f, Voce):
            livello, testo, chiave = f.voce
            if livello == 0:
                self.capitolo = testo
            self.notify("TOCEntry", (livello, testo, self.page, chiave))
            self.canv.bookmarkPage(chiave)
            self.canv.addOutlineEntry(testo, chiave, level=livello, closed=livello > 0)


def h1(testo, chiave):
    return [Voce(0, testo, chiave), Paragraph(escape(testo), S["h1"])]


def p(testo, stile="corpo"):
    return Paragraph(testo, S[stile])


def punti(voci):
    return [Paragraph(v, S["elenco"], bulletText="•") for v in voci]


def tabella(righe, larghezze, testata=True, prima="sigla"):
    dati = [[Paragraph(c, S["piccolo"] if i else S[prima]) if isinstance(c, str) else c for i, c in enumerate(r)]
            for r in righe]
    t = Table(dati, colWidths=larghezze, hAlign="LEFT")
    stile = [("VALIGN", (0, 0), (-1, -1), "TOP"), ("LINEBELOW", (0, 0), (-1, -1), 0.4, FILO),
             ("TOPPADDING", (0, 0), (-1, -1), 4), ("BOTTOMPADDING", (0, 0), (-1, -1), 4),
             ("LEFTPADDING", (0, 0), (-1, -1), 4)]
    if testata:
        stile += [("BACKGROUND", (0, 0), (-1, 0), CARTA)]
    t.setStyle(TableStyle(stile))
    return t


# ---------------------------------------------------------------------------------------------------------------
#  Le pagine davanti
# ---------------------------------------------------------------------------------------------------------------
def copertina(tot):
    return [Spacer(1, 5.5 * cm), p("Il Relitto Silente", "titolo"), Spacer(1, 0.6 * cm),
            p("Il copione di William", "sottotitolo"), Spacer(1, 1.6 * cm),
            p("per <b>Leonardo Tomassetti</b>", "copertina"), Spacer(1, 3.2 * cm),
            p(f"{tot['blocchi']} blocchi di contesto · {tot['da_registrare']} prese da registrare · "
              f"circa {tot['parole_da_registrare']:,} parole".replace(",", "."), "copertina"),
            p(f"Il gioco alla versione {VERSIONE} · {DATA}", "copertina"),
            p(f"Soltanto le prese ancora da registrare: le {tot['consegnate']} già consegnate non ci sono più.",
              "copertina"),
            *([Spacer(1, 0.7 * cm), p(f"ATTENZIONE · da rifare: {', '.join(DA_RIFARE)} (pagina 2)", "avviso"),
               Spacer(1, 0.8 * cm)] if DA_RIFARE else [Spacer(1, 2.2 * cm)]),
            p("Simone Pizzi", "copertina"),
            p("Documento di lavoro per il doppiaggio: non è da diffondere.", "copertina"),
            NextPageTemplate("pagina"), PageBreak()]


def durata(minuti):
    m = int(round(minuti / 5) * 5)
    ore, resto = divmod(m, 60)
    if not ore:
        return f"{resto} minuti"
    o = "un’ora" if ore == 1 else f"{ore} ore"
    return o + (f" e {resto} minuti" if resto else "")


def pagine_davanti(tot):
    st = []
    st += h1("Prima di cominciare", "prima")
    st += [p("In queste pagine c’è tutto quello che William dice nel <i>Relitto Silente</i>: il racconto in prima "
             "persona, le poche frasi che dice ad alta voce, le parole che legge. Il resto del gioco parla già. "
             "L’Anziano, Yusuf, le quindici voci della nave, L.V. e la voce di servizio della tuta sono registrati. "
             "Nel copione le loro battute compaiono in grigio, perché tu sappia che cosa succede intorno alle tue "
             "righe: non sono da leggere."),
           p("Il gioco non è un testo lineare. Chi gioca sceglie dove andare e che cosa fare, e ogni presa è un "
             "momento che può arrivare oppure no. Molte prese sono varianti dello stesso momento: la stanza con la "
             "luce accesa o spenta, la stessa domanda prima o dopo aver capito qualcosa. Il copione segue l’ordine "
             "della storia, atto per atto e stanza per stanza; in fondo vengono le cose che attraversano tutta la "
             "nave: il Sintonizzatore, la matrice di traduzione, l’aria della tuta."),
           p("Ogni blocco comincia con due righe di contesto: dove sei, che cosa sta succedendo, con che fiato lo "
             "dici. Sono un riferimento, non una regia. La regia la facciamo insieme in sala."),
           p(f"<b>Questa edizione, del {DATA}, ha soltanto quello che resta da registrare.</b> Le "
             f"{tot['consegnate']} prese che hai già consegnato sono nel gioco e qui non ci sono più; le sigle delle "
             "altre non sono cambiate. Le cifre dell’aria non sono più da registrare: le legge la voce della tuta "
             "(vedi «Le decisioni», in fondo).")]
    if DA_RIFARE:
        note = {}                              # le prese con la stessa nota, insieme
        for k, v in DA_RIFARE.items():
            note.setdefault(v, []).append(k)
        st += [p("<b>Da rifare</b> (sono di nuovo nel copione, al loro posto, con la nota sopra il testo): "
                 + "; ".join(f"<font name='Segno-B' color='#1F5C73'>{', '.join(k)}</font>, {escape(v.rstrip('.'))}" for v, k in note.items())
                     + ".")]
    st.append(tabella([
        ["In numeri", ""],
        ["Blocchi di contesto", str(tot["blocchi"])],
        ["Prese da registrare", f"{tot['da_registrare']} (più {tot['uguali']} uguali ad altre, che non si registrano)"],
        ["Parole da registrare", f"circa {tot['parole_da_registrare']:,}".replace(",", ".")],
        *([["Frasi dette ad alta voce", f"{tot['parlato']} (le risposte nei dialoghi)"]] if tot["parlato"] else []),
        ["Parole lette fra «»", f"circa {tot['citazione']} (le incisioni tradotte, le scritte)"],
        ["Durata stimata", f"circa {durata(tot['minuti'])} di parlato finito"],
    ], [5 * cm, 11.5 * cm]))

    st.append(PageBreak())
    st += h1("William", "william")
    st += [p("<b>William T. Eriksonn</b>, recuperante. Intorno al 2201 vive da solo sulla <i>Santa Maria</i>, un "
             "cargo di novantasei anni con la sigla TSC-1972. La stiva è vuota da sei settimane, e Yusuf, il "
             "fornitore del Magazzino Quattro, non gli fa più credito. Il radar intercetta una massa nera che beve "
             "la luce e il segnale: William ci sale per tagliarne un pezzo da vendere."),
           p("Dentro c’è una nave antichissima, non umana, morta da molto tempo. Le voci di chi c’era sono rimaste "
             "impresse nelle pareti, e con il Sintonizzatore si possono ascoltare. In una serra secca c’è un uomo "
             "arrivato prima di lui, centocinquant’anni fa, morto a mezzo metro da quello che cercava: le sue "
             "iniziali sono L.V. William è venuto a prendere. Che cosa porti via, e che cosa lasci, lo decide chi "
             "gioca: i finali sono sei."),
           p("È lo stesso William del <i>Mistero della Santa Maria</i>, qualche anno prima: più solo, con meno "
             "parole, con il debito con Yusuf ancora aperto.")]
    st += [p("Come parla", "h2")]
    st += punti([
        "<b>Prima persona, al presente.</b> Racconta mentre succede, dentro il casco: non legge un diario, dice "
        "quello che ha davanti adesso.",
        "<b>Asciutto.</b> Frasi da uomo di mestiere, che conosce i suoi attrezzi e conta tutto: l’aria, i metri, "
        "i debiti. L’ironia è secca e rara. Il testo è stato ripulito dalle frasi a effetto: non serve caricarlo.",
        "<b>L’aria.</b> La cifra dell’aria scende per tutto il gioco. Quando è poca, le descrizioni si accorciano "
        "fino a parole sole («Gola. Buio. Il fruscio, in fondo. Ovest.»): lì il fiato è corto davvero, ma senza "
        "teatro.",
        "<b>I momenti forti</b> (l’uomo nella serra, il nido del Piccolo, l’Anziano, i finali) si dicono piano. "
        "L’emozione resta sotto, come nella vita di uno che vive solo da anni.",
        "<b>Il suo nome</b> lo dice soltanto quando legge il registro di bordo: nell’apertura, che hai già "
        "registrato, e nella riga che chiude i finali. Nel resto del gioco non lo dice mai.",
        "<b>Detto ad alta voce.</b> Le risposte nei dialoghi sono le sole frasi che William pronuncia davvero. A "
        "Yusuf parla alla radio, al microfono, come a uno che conosce da vent’anni e a cui deve dei soldi. "
        "All’Anziano parla dentro il casco, a una voce che gli si apre nella testa. Al Piccolo risponde come a un "
        "bambino. Nel copione queste frasi hanno il segno <font color='#A0522D' name='Segno-B'>DETTO AD ALTA "
        "VOCE</font>.",
        "<b>Fra parentesi</b>, dentro le battute dell’Anziano e degli altri, c’è il racconto di William: i gesti, "
        "le pause («(Una pausa.)», «(Gli mostro il sonaglio.)»). È suo, con la voce del racconto.",
        "<b>Fra «»</b>, quando nessun’altra voce le dice, ci sono parole che William legge: un’incisione tradotta, "
        "una scritta, la prima pagina del registro. Le legge lui, con il tono di chi legge ad alta voce un testo "
        "che non è suo.",
    ])

    st.append(PageBreak())
    st += h1("Come si legge il copione", "legenda")
    st += [p("Ogni <b>blocco</b> ha una sigla (per esempio <font name='Segno-B' color='#1F5C73'>SM-03</font>: SM è "
             "il capitolo, la Santa Maria), un titolo, le due righe di contesto e le prese. Sotto il titolo, in "
             "piccolo, il punto del gioco da cui viene il blocco: serve a noi."),
           p("Ogni <b>presa</b> ha la sua sigla (per esempio <font name='Segno-B' color='#1F5C73'>SM-027</font>), "
             "che diventa il nome del file. Sopra il testo, in grigio corsivo, c’è il momento in cui il gioco la "
             "dice: che cosa ha scritto chi gioca, e a quale condizione («quando ho il risuonatore», «quando "
             "l’aria è sotto 30»). Le condizioni sono scritte come le legge il motore del gioco, a volte con "
             "una grammatica da macchina («le tracce è almeno 3»): servono a capire il momento, non a recitarlo.")]
    st.append(tabella([
        ["Come appare", "Che cosa vuol dire"],
        ["<font name='Testo' size='11'>Testo nero</font>", "È tuo: lo leggi."],
        ["<font name='Testo' size='11' color='#9A9A9A'><font name='Segno-B' size='7'>YUSUF</font> «Magazzino "
         "Quattro.»</font>", "Lo dice un’altra voce, già registrata: non lo leggi. Ti serve per sapere dove "
         "entri e dove esci."],
        ["<font name='Testo' size='11' color='#9A9A9A'><font name='Segno-B' size='7'>VOCE DI SERVIZIO</font> "
         "PROTEZIONE VITALE.</font>", "La voce della tuta (le scritte del visore, la cifra dell’aria, lo scanner, "
         "la matrice, i suggerimenti). Non la leggi; spesso la tua frase comincia subito dopo."],
        ["<font name='Segno-B' color='#A0522D'>DETTO AD ALTA VOCE</font>", "Una frase che William pronuncia "
         "davvero, a qualcuno."],
        ["<font name='Segno-I' color='#8C8C8C'>uguale a SM-012</font>", "La stessa frase c’è già: non si registra "
         "di nuovo."],
    ], [5.5 * cm, 11 * cm], prima="piccolo"))
    st += [p("Le frasi che cambiano", "h2"),
           p("Molti testi del gioco hanno parti che ci sono soltanto in certe partite. Il copione le divide in due "
             "modi:"),
           *punti(["<b>A pezzi</b>, quando le parti che cambiano sono frasi intere. Ogni pezzo è una presa a sé, con "
                   "la stessa sigla e una lettera (<font name='Segno-B' color='#1F5C73'>FU-002a</font>, "
                   "<font name='Segno-B' color='#1F5C73'>FU-002b</font>…): il gioco li monta uno dopo l’altro. "
                   "Sopra ogni pezzo c’è scritto se c’è sempre o soltanto in certi casi. Leggili come parti di un "
                   "unico discorso: lo stesso tono, lo stesso fiato, e un piccolo respiro fra l’uno e l’altro.",
                   "<b>Intere</b>, quando la parte che cambia sta dentro una frase. Allora la frase c’è due o più "
                   "volte, ogni volta completa, una per caso: sopra c’è scritto «intera» e la condizione."]),
           p("I finali sono divisi frase per frase, perché ogni frase sta su un’immagine: come registrarli è scritto "
             "all’inizio del loro capitolo.")]

    st.append(PageBreak())
    st += h1("Le pronunce", "pronunce")
    st += [p("Le parole difficili che William dice, come le ha fissate Simone.")]
    st.append(tabella([
        ["Parola", "Come si dice", "Dove"],
        ["Yusuf", "Iùsuf, con l’accento sulla prima.", "Atto I e i finali"],
        ["Santa Maria", "Come si scrive: è il nome della nave di William.", "dappertutto"],
        ["TSC-1972", "«ti esse ci, millenovecentosettantadue». È la sigla della Santa Maria, letta sulla prima "
                     "pagina del registro.", "SM: il registro di bordo"],
        ["TSC", "«ti esse ci»: la sigla sul kit.", "SM: il kit"],
        ["14 marzo 2105", "«quattordici marzo duemilacentocinque».", "SM: il registro di bordo"],
        ["W. T.", "«doppia vu, ti»: la firma di William, le sue iniziali, in fondo alla sua ultima riga del registro "
                  "(«Settimana sei. Stiva vuota. Nessun contatto. W. T.»).", "SM: il registro di bordo"],
        ["Operatore W. T. Eriksonn", "«operatore William ti Èriksonn», con l’accento sulla E. Sullo schermo resta scritto "
                                     "W. T., ma il nome si dice.", "FI: la riga del registro"],
        ["L.V.", "«elle vu», lettera per lettera: le iniziali dell’uomo nella serra.", "VI: la placca"],
        ["QUI PRIMA. IL SEME. NON SIAMO S—", "Graffiato sulla placca. La «S—» si interrompe: una esse che non "
                                             "diventa parola.", "VI: la placca"],
        ["OLI", "«o-li»: le lettere che completano «soli», scritte da un’altra mano.", "VI: la placca"],
        ["AURORA-7", "«Aurora sette»: la missione di L.V.", "VI: la placca"],
        ["«…sione Sconosciuta»", "Il titolo di un vecchio gioco, «Dimensione Sconosciuta», sullo schermo rotto di un "
                                 "lettore: comincia tagliato, «…sione».", "SM: la stiva"],
        ["Ganimede, Callisto", "Ganimède, Callìsto: due lune di Giove.", "SM e i finali"],
        ["multiscanner", "multiscànner.", "dappertutto"],
        ["Navarca", "Navàrca: il capo dell’equipaggio della nave.", "EQ, EC, FU"],
    ], [4.2 * cm, 8.6 * cm, 3.7 * cm]))

    st.append(PageBreak())
    st += h1("Come registrare", "tecnica")
    st += punti([
        "<b>Formato</b>: WAV, 48 kHz, 16 o 24 bit, mono.",
        "<b>Asciutto</b>: niente effetti, niente compressione, niente equalizzazione, niente riverbero. Il casco, "
        "la radio e le stanze li mette il gioco.",
        "<b>Sempre uguale</b>: lo stesso microfono, la stessa distanza (20–30 cm, con l’antipop), la stessa stanza "
        "per tutte le sessioni, perché le prese di giorni diversi si montano una accanto all’altra.",
        "<b>Livello</b>: i picchi intorno a −6 dBFS, mai sopra −3. Non normalizzare.",
        "<b>Il silenzio della stanza</b>: all’inizio di ogni sessione, dieci secondi di silenzio, a microfono aperto.",
        "<b>Un file per presa</b>, con il nome della sigla: <font name='Segno-B'>SM-027.wav</font>, "
        "<font name='Segno-B'>FI-V3.wav</font>. Se rifai una presa, <font name='Segno-B'>SM-027_2.wav</font>: "
        "teniamo l’ultima, salvo una tua nota.",
        "<b>Un secondo di silenzio</b> prima e dopo ogni presa. I respiri restano: non tagliarli.",
        "<b>Gli a capo</b> dentro una presa sono un cambio di paragrafo: una pausa naturale, intorno a un secondo.",
        "<b>Le prese «uguale a»</b> non si registrano.",
        "<b>La consegna</b>: una cartella per capitolo (SM, IN, CO, VI, TE, EQ, ME, PO, FU, FI, EC, TR, AR, RE) "
        "e un foglio con le note di sessione (le prese da rifare, i dubbi).",
    ])
    st += [p("Il gioco in sala", "h2"),
           p("Le voci degli altri si possono ascoltare nel gioco (la beta, nel canale di prova) o nei file che Simone "
             "ti manda a parte. Per le scene con Yusuf e con l’Anziano conviene sentirle prima: le tue risposte "
             "arrivano dopo le loro, con una pausa vera di circa un secondo e mezzo.")]
    st.append(PageBreak())
    return st


# ---------------------------------------------------------------------------------------------------------------
#  I blocchi
# ---------------------------------------------------------------------------------------------------------------
def blocco(b, contesti):
    c = contesti.get(b["id"])
    titolo = c["titolo"] if c else b["titolo"].title()
    dove = f"{b['prese'][0]['riga'].split(':')[0]} · {b['titolo']}".replace("'", "’")
    testa = [Voce(1, f"{b['id']} · {titolo}", b["id"]),
             Paragraph(f"<font color='#1F5C73'>{b['id']}</font>  {escape(titolo)}", S["blocco"]),
             Paragraph(escape(dove), S["dove"]), Spacer(1, 4)]
    if c:
        box = Table([[Paragraph(escape(c["contesto"]), S["contesto"])]], colWidths=[16.6 * cm])
        box.setStyle(TableStyle([("BACKGROUND", (0, 0), (-1, -1), CARTA), ("LEFTPADDING", (0, 0), (-1, -1), 9),
                                 ("RIGHTPADDING", (0, 0), (-1, -1), 9), ("TOPPADDING", (0, 0), (-1, -1), 6),
                                 ("BOTTOMPADDING", (0, 0), (-1, -1), 7),
                                 ("LINEBEFORE", (0, 0), (0, -1), 2.2, ACCENTO)]))
        testa.append(box)
    else:
        testa.append(Paragraph("<font color='#B00020'>MANCA IL CONTESTO</font>", S["piccolo"]))
    testa.append(Spacer(1, 8))
    prese = [presa(q) for q in b["prese"]]
    prese = [r for r in prese if r]
    out = [CondPageBreak(6 * cm), KeepTogether(testa + prese[:1])] + prese[1:] + [Spacer(1, 14)]
    return out


def presa(q):
    utili = [z for z in q["pezzi"] if z["william"]]
    if not utili:
        return None
    righe = []
    opzione = q["tipo"] == "opzione"
    for z in q["pezzi"]:
        if not z["william"]:
            continue
        cond = z["condizione"]
        if len(utili) > 1:
            if cond is None:
                sopra = "sempre"
            elif cond.startswith("intera: "):
                sopra = "intera, " + cond[8:].replace("'", "’")
            else:
                sopra = "solo " + cond.replace("'", "’") if cond.startswith("se ") else cond.replace("'", "’")
        else:
            sopra = cond.replace("intera: ", "intera, ").replace("'", "’") if cond else ""
        if z.get("uguale"):
            testo = Paragraph(f"uguale a {z['uguale']} · «{escape(z['william'][:70].replace(chr(39), '’'))}"
                              f"{'…' if len(z['william']) > 70 else ''}»", S["uguale"])
            cella = [Paragraph(escape(sopra), S["quando"])] if sopra else []
            cella.append(testo)
        else:
            cella = [Paragraph(escape(sopra), S["quando"])] if sopra else []
            prefisso = ("<font name='Segno-B' size='7.5' color='#A0522D'>DETTO AD ALTA VOCE</font><br/>"
                        if opzione else "")
            cella.append(Paragraph(prefisso + (battuta_segnata(z) if z["id"] in DA_RIFARE else battuta(z)),
                                   S["battuta"]))
        sigla = Paragraph(z["id"] if not z.get("uguale") else f"<font color='#9A9A9A'>{z['id']}</font>", S["sigla"])
        if not righe:
            # la sigla scende all'altezza del testo, sotto la riga dell'intestazione
            sigla = [Spacer(1, 12), sigla]
        righe.append([sigla, cella])
    # l'intestazione della presa sta nella stessa riga del primo pezzo: la tabella si può spezzare fra un pezzo e
    # l'altro, mai fra l'intestazione e il suo testo
    righe[0][1] = [Paragraph(escape(descrivi_presa(q)), S["quando"])] + righe[0][1]
    # una presa da rifare: il riquadro con l'errore sopra il suo testo, e la riga segnata in rosso
    segnate = []
    for i, z in enumerate(y for y in q["pezzi"] if y["william"]):
        if z.get("id") in DA_RIFARE:
            cella = righe[i][1]
            cella[-1:-1] = [riquadro_errore(z["id"], 14.2 * cm, "DA RIFARE"), Spacer(1, 6)]
            segnate.append(i)
    t = Table(righe, colWidths=[2.0 * cm, 14.6 * cm])
    t.setStyle(TableStyle([("VALIGN", (0, 0), (-1, -1), "TOP"), ("LEFTPADDING", (0, 0), (-1, -1), 0),
                           ("RIGHTPADDING", (0, 0), (-1, -1), 2), ("TOPPADDING", (0, 0), (-1, -1), 1),
                           ("BOTTOMPADDING", (0, 0), (-1, -1), 5), ("LINEABOVE", (0, 0), (-1, 0), 0.4, FILO)]
                          + [("LINEBEFORE", (0, i), (0, i), 4, colors.HexColor(ROSSO)) for i in segnate]
                          + [("LEFTPADDING", (0, i), (0, i), 8) for i in segnate]))
    return t


# ---------------------------------------------------------------------------------------------------------------
#  L'appendice
# ---------------------------------------------------------------------------------------------------------------
def appendici():
    st = [PageBreak()]
    st += h1("Appendice · Le voci che non sono tue", "altre")
    st += [p("Già registrate, compaiono nel copione in grigio. Non sono da leggere."),
           tabella([
               ["Chi", "Che cosa dice", "La voce"],
               ["L.V.", "La scatola nera del prologo e quella della serra", "Google, la voce «Elio»"],
               ["L’Anziano", "Tutte le sue battute, nel santuario centrale", "ElevenLabs, una voce disegnata"],
               ["Yusuf", "La radio di plancia, la chiamata nella fuga", "la voce di Simone, clonata"],
               ["Le voci della nave", "Le echi del Sintonizzatore, le registrazioni lette dallo scanner, l’ultima "
                                      "voce: quindici persone dell’equipaggio, il Piccolo compreso", "ElevenLabs, quindici "
                                                                                                    "voci disegnate"],
               ["La voce di servizio", "La tuta e il gioco: PROTEZIONE VITALE, le scritte del visore, la cifra dell’aria, le letture dello "
                                       "scanner, la matrice di traduzione, i suggerimenti fra parentesi", "Google, la voce "
                                                                                                         "«Kira»"],
               ["I messaggi del gioco", "Le risposte automatiche ai comandi che il gioco non capisce", "nessuna, per ora"],
           ], [3.4 * cm, 8.4 * cm, 4.7 * cm])]
    st += [PageBreak()]
    st += h1("Le decisioni", "decisioni")
    st += [p("Prese da Simone il 7 novembre 2026, dopo la prima versione di questo copione:")]
    st += punti([
        "<b>La sigla TSC-1972</b> si legge «ti esse ci, millenovecentosettantadue».",
        "<b>La firma sul registro</b> sono le iniziali: «Settimana sei. Stiva vuota. Nessun contatto. W. T.» "
        "William legge «doppia vu, ti».",
        "<b>Le fasce del pilastro</b> (<font name='Segno-B'>ME-039a</font>, <font name='Segno-B'>b</font>, "
        "<font name='Segno-B'>c</font>): tre prese intere, una per numero. Non ci sono più numeri da registrare "
        "sospesi (18 dicembre 2026).",
    ])
    st += [p("Prese da Simone il 18 e il 19 novembre 2026:")]
    st += punti([
        "<b>La firma W. T.</b>, da sola in fondo alla pagina del registro, si legge «doppia vu, ti».",
        "<b>La cifra dell’aria</b> sul visore («ARIA 28%») la legge la voce della tuta, non William: nelle frasi "
        "dove c’era la cifra adesso c’è la scritta del visore, in grigio, e le frasi sono state ritoccate perché "
        "stiano in piedi senza. Le cifre da zero a cento non sono più da registrare.",
        "<b>Le prese già consegnate</b> non sono più in questo copione.",
    ])
    st += [p("Prese da Simone nel dicembre 2026, con le scene dei finali:")]
    st += punti([
        "<b>La riga del registro di bordo</b> che chiude i finali la scrive e la legge William, come un capitano il suo "
        "diario. Prima era del computer di bordo. «W. T. Eriksonn» lì si dice «William ti Èriksonn».",
        "<b>I finali</b> si registrano frase per frase: ogni finale ha la sua scena, e ogni frase la sua immagine.",
    ])
    return st


def nota_dei_finali():
    """In testa al capitolo dei finali: come si registrano le frasi delle scene."""
    return [p("Ogni finale ha una scena, come un piccolo film, e <b>ogni frase sta su un’immagine</b>: per questo qui le frasi "
              "sono una per presa. Sopra ognuna c’è quello che si vede mentre la dici. Le pause le fa la scena."),
            p("Leggile in fila, come un discorso solo, con lo stesso fiato da cima a fondo. Un file per frase. Se ti viene più "
              "naturale, registra <b>tutto un blocco in un file solo</b>, con due secondi di silenzio fra una frase e l’altra, e "
              "dagli il nome del blocco (<font name='Segno-B'>FI-V.wav</font>): lo dividiamo noi, nei silenzi."),
            p("L’ultima frase dei finali è la riga del <b>registro di bordo</b>. Adesso è tua: William la scrive e la legge. "
              "«Operatore W. T. Eriksonn» si dice «operatore <b>William ti</b> Èriksonn»."),
            Spacer(1, 6)]


def capitoli_da_registrare(dati):
    """I capitoli per Leonardo: al posto di quello che viene da finali.fav, i finali come li dicono le loro scene; e senza
    le prese che nessuna partita può far sentire (NON_SI_SENTONO in copione_william.py)."""
    capitoli = [dati["finali"] if c.get("alle_scene") else c for c in dati["capitoli"]]
    for q in (q for c in capitoli for b in c["blocchi"] for q in b["prese"]):
        q["pezzi"] = [z for z in q["pezzi"] if not z.get("non_si_sente")]
    return capitoli


segna_i_testi_cambiati(json.load(open(os.path.join(CARTELLA, "copione.json"), encoding="utf-8")))
FATTE -= set(DA_RIFARE)


def main():
    dati = json.load(open(os.path.join(CARTELLA, "copione.json"), encoding="utf-8"))
    contesti = json.load(open(os.path.join(CARTELLA, "contesti.json"), encoding="utf-8"))
    dati["capitoli"] = capitoli_da_registrare(dati)
    for b in dati["finali"]["blocchi"]:
        for q in b["prese"]:
            q["soggetto"] = contesti[b["id"]]["vede"][q["id"].split("-")[1]]
    # via i pezzi che si taglieranno da una presa intera: devono esserci tutte e due, e il tratto deve starci dentro
    testi = {z["id"]: z["william"] for c in dati["capitoli"] for b in c["blocchi"] for q in b["prese"] for z in q["pezzi"] if z.get("id")}
    for tratto, intera in SI_TAGLIANO.items():
        if testi[tratto] not in testi[intera]:
            raise SystemExit(f"{tratto} non è più un tratto di {intera}: va registrata anche lei")
    # via i pezzi già consegnati, e quelli uguali a un pezzo consegnato; poi le prese, i blocchi e i capitoli vuoti
    consegnate = 0
    for c in dati["capitoli"]:
        for b in c["blocchi"]:
            for q in b["prese"]:
                prima = len(q["pezzi"])
                q["pezzi"] = [z for z in q["pezzi"] if not ({z.get("id"), z.get("uguale")} & FATTE)]
                consegnate += prima - len(q["pezzi"])
                q["pezzi"] = [z for z in q["pezzi"] if z.get("id") not in SI_TAGLIANO]
            b["prese"] = [q for q in b["prese"] if any(z["william"] for z in q["pezzi"])]
        c["blocchi"] = [b for b in c["blocchi"] if b["prese"]]
    dati["capitoli"] = [c for c in dati["capitoli"] if c["blocchi"]]
    blocchi = [b for c in dati["capitoli"] for b in c["blocchi"]]
    mancano = [b["id"] for b in blocchi if b["id"] not in contesti]
    if mancano:
        print("Blocchi senza contesto:", ", ".join(mancano))
    # i numeri di quello che resta: le prese, le uguali, le parole, quelle dette ad alta voce e quelle lette fra «»
    conto = dict.fromkeys(("da_registrare", "uguali", "parole_da_registrare", "parlato", "citazione"), 0)
    for q in (q for b in blocchi for q in b["prese"]):
        for z in (z for z in q["pezzi"] if z["william"]):
            if z.get("uguale"):
                conto["uguali"] += 1
                continue
            conto["da_registrare"] += 1
            conto["parole_da_registrare"] += len(re.findall(r"\w+", z["william"]))
            conto["parlato"] += q["tipo"] == "opzione"
            conto["citazione"] += sum(len(re.findall(r"\w+", s[1])) for s in z["segmenti"] if s[0] == "citazione")
    da_registrare, parole = conto["da_registrare"], conto["parole_da_registrare"]
    tot = dict(conto, blocchi=len(blocchi), minuti=round(parole / 145), consegnate=len(FATTE))
    doc = Copione(USCITA)
    toc = TableOfContents(levelStyles=[S["toc0"], S["toc1"]], dotsMinLevel=0)
    storia = copertina(tot)
    storia += pagina_da_rifare(blocchi)
    storia += [Paragraph("Indice", S["h1"]), toc, PageBreak()]
    storia += pagine_davanti(tot)
    for c in dati["capitoli"]:
        storia += h1(c["titolo"], c["sigla"])
        if c is dati["finali"]:
            storia += nota_dei_finali()
        for b in c["blocchi"]:
            storia += blocco(b, contesti)
        storia.append(PageBreak())
    storia += appendici()
    doc.multiBuild(storia)
    print(f"{os.path.relpath(USCITA, RADICE)}: {doc.page} pagine, {len(blocchi)} blocchi, {da_registrare} prese da "
          f"registrare, {parole} parole")


if __name__ == "__main__":
    main()
