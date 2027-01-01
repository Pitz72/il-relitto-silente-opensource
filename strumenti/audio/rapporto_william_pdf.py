# Il rapporto breve per Leonardo Tomassetti (documento 41, §5): a che punto è il doppiaggio di William, che cosa è da
# rifare, che cosa manca nella serie che ha registrato. Una pagina, da allegare al copione. L'autore, 20 novembre 2026:
# «fammi un piccolo rapporto per Leo, percentuale di completamento e file da rifare e lo allego al PDF».
#
#   python strumenti/audio/rapporto_william_pdf.py
#
# I numeri vengono dal copione (doppiaggio/william/copione.json) e dalle prese nel gioco (audio/musica-ia/WI/prese.json);
# le prese da rifare e le loro note da copione_pdf.py (DA_RIFARE), così il rapporto e il copione dicono le stesse cose.
import datetime
import json
import os
import re
import sys
from xml.sax.saxutils import escape

from reportlab.lib.units import cm
from reportlab.platypus import BaseDocTemplate, Frame, PageTemplate, Paragraph, Spacer, Table, TableStyle

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import copione_pdf as cp  # noqa: E402  (i caratteri, gli stili, le prese fatte e quelle da rifare)

OGGI = datetime.date.today()
DATA = cp.DATA
USCITA = os.path.join(cp.CARTELLA, "resoconti", f"Il Relitto Silente - A che punto siamo {OGGI.isoformat()}.pdf")
# Le prese che sono cambiate dopo che Leonardo le aveva già nel copione: il 19 novembre 2026 la cifra dell'aria è
# passata alla voce della tuta, e le frasi di William che la contenevano sono state riscritte senza.
CAMBIATE = "le frasi che contenevano la cifra dell’aria"
# Le note sulle consegne dell'ultima volta: che cosa abbiamo sistemato noi, perché Leonardo lo sappia.
NOTE = {"SM-077": "Era questa la riga che mancava nell’Atto I: la descrizione del vecchio lettore di ebook, nella stiva. Nel rapporto di prima stava fra quelle da rifare, e la tabella non lo diceva. Adesso lo dice. È arrivata, ed è giusta: l’Atto I è completo.",
        "FU-001 … FU-037, ME-029": "Tutte giuste. Con queste l’Atto V, la fuga, è finito.",
        "FU-027c, FU-033b, FU-033c": "Il silenzio che hai lasciato dove parlano gli altri va benissimo: nel gioco tu, Yusuf e il tecnico di carico vi alternate.",
        "Il livello": "In FU-031 la voce tocca il massimo per un attimo. Non si sente, e va bene così. Per le prossime tieni i picchi sotto −3, come all’inizio.",
        "PO-081": "È una riga nuova, nell’Atto IV: cinquantotto parole, in una presa sola. Mancava per un errore nostro: nei copioni di prima non c’era. È la scena dell’ultima voce, subito dopo il congedo dell’Anziano.",
        "TR-012": "Non registrarla: l’abbiamo tolta, perché nel gioco non si può mai sentire.",
        "TR-004, TR-007, TR-010, TR-013, EC-001": "Lasciale per ultime: le sente soltanto chi gioca scrivendo i comandi.",
        "I finali": "È il capitolo con più prese: una per ogni frase, perché ogni frase sta su un’immagine. Come registrarli è scritto all’inizio del capitolo."}


def numero(x, decimali=1):
    return f"{x:.{decimali}f}".replace(".", ",")


def al(x):
    """«al 76,0 %», ma «all’81,1 %»: otto, undici e gli ottanta cominciano per vocale."""
    return ("all’" if str(int(x))[0] == "8" or int(x) in (1, 11) else "al ") + numero(x)


def quali_mancano(pezzi, fatte):
    """In un capitolo cominciato, le righe che mancano, per nome. Il rapporto del 23 dicembre 2026 diceva «98 su 99» nell'atto
    I, e la riga che mancava stava scritta più su, fra quelle da rifare: Leonardo ha dovuto chiedere quale fosse."""
    sigle = [z["id"] for z in pezzi if "id" in z and not z.get("uguale") and z.get("william")]
    via = [s for s in sigle if s not in fatte]
    if not via or len(via) == len(sigle):
        return ""
    if len(via) > 6:
        return f"ne mancano {len(via)}: sono tutte nel copione"
    return ("manca " if len(via) == 1 else "mancano ") + ", ".join(s + (" (da rifare)" if s in cp.DA_RIFARE else "") for s in via)


def main():
    dati = json.load(open(os.path.join(cp.CARTELLA, "copione.json"), encoding="utf-8"))
    fatte = cp.FATTE                       # già senza quelle da rifare
    righe, tot, buone, parole_tot, parole_buone = [], 0, 0, 0, 0
    mancano_serie = []                     # le sigle senza file prima dell'ultima consegnata, capitolo per capitolo
    for c in cp.capitoli_da_registrare(dati):
        sigle, n, f = [], 0, 0
        for b in c["blocchi"]:
            for q in b["prese"]:
                for z in q["pezzi"]:
                    if "id" not in z or z.get("uguale") or not z.get("william"):
                        continue
                    w = len(re.findall(r"\w+", z["william"]))
                    n += 1
                    parole_tot += w
                    sigle.append((z["id"], z["id"] in fatte or z["id"] in cp.DA_RIFARE, z["william"]))
                    if z["id"] in fatte:
                        f += 1
                        parole_buone += w
        tot += n
        buone += f
        consegnate = [i for i, (_, ok, _) in enumerate(sigle) if ok]
        if consegnate:
            mancano_serie += [(s, t) for s, ok, t in sigle[:consegnate[-1]] if not ok]
        righe.append((c["titolo"], f, n, quali_mancano([z for b in c["blocchi"] for q in b["prese"] for z in q["pezzi"]], fatte)))

    st = [Paragraph("Il Relitto Silente", cp.S["h1"]),
          Paragraph(f"Il doppiaggio di William · a che punto siamo · {DATA}", cp.S["h2"]),
          Spacer(1, 6),
          cp.p(f"Ciao Leonardo, ecco il punto. Sei <b>{al(100 * parole_buone / parole_tot)} % delle parole</b> del "
               f"copione. Nel gioco ci sono <b>{buone} prese su {tot}</b>, il {numero(100 * buone / tot)} %"
               + (", senza contare quelle da rifare" if cp.DA_RIFARE else "")
               + (". Tutte quelle che hai mandato sono nel gioco, tranne quelle da rifare qui sotto, e il formato va "
                  "benissimo." if cp.DA_RIFARE else ". Tutte quelle che hai mandato sono già nel gioco, e il formato va benissimo.")),
          cp.p("Il copione allegato ha soltanto quello che resta da registrare, con le stesse sigle di prima.")]

    if NOTE:
        st += [Paragraph("Dall’ultima consegna", cp.S["h2"])]
        st += cp.punti([f"<b>{k}</b> · {escape(v)}" for k, v in NOTE.items()])
    if cp.DA_RIFARE:
        st += [Paragraph("Da rifare", cp.S["h2"])]
        # le prese con la stessa nota stanno in un punto solo
        gruppi = {}
        for k, v in cp.DA_RIFARE.items():
            gruppi.setdefault(v.split(" Poi ")[0], []).append((k, v))
        st += cp.punti([f"<b>{', '.join(k for k, _ in g)}</b> · {escape(max((v for _, v in g), key=len))}"
                        + (f" <i>(l’ultima frase vale per {g[-1][0]})</i>" if len({v for _, v in g}) > 1 else "")
                        for g in gruppi.values()])
    if mancano_serie:
        st += [Paragraph("Rimaste indietro, prima dell’ultima che hai consegnato", cp.S["h2"])]
        st += cp.punti([f"<b>{s}</b> · «{escape(t.strip().replace(chr(39), '’'))}»"
                        + (f" <i>(è una delle {CAMBIATE}: il testo è nuovo)</i>" if s == "SM-094" else "")
                        for s, t in mancano_serie])

    st += [Paragraph("Capitolo per capitolo", cp.S["h2"])]
    tabella = [["Capitolo", "Fatte", "In tutto", "%"]]
    for titolo, f, n, mancano in righe:
        tabella.append([titolo + (f"<br/><b>{mancano}</b>" if mancano else ""), str(f), str(n), f"{round(100 * f / n)} %" if n else ""])
    tabella.append(["<b>In tutto</b>", f"<b>{buone}</b>", f"<b>{tot}</b>", f"<b>{numero(100 * buone / tot)} %</b>"])
    t = cp.tabella(tabella, [11.0 * cm, 1.8 * cm, 1.8 * cm, 1.9 * cm], prima="piccolo")
    t.setStyle(TableStyle([("TOPPADDING", (0, 0), (-1, -1), 1), ("BOTTOMPADDING", (0, 0), (-1, -1), 2)]))   # una pagina sola
    st += [t, Spacer(1, 5), cp.p("Simone")]

    os.makedirs(os.path.dirname(USCITA), exist_ok=True)
    doc = BaseDocTemplate(USCITA, pagesize=cp.A4, leftMargin=2.2 * cm, rightMargin=2.2 * cm, topMargin=0.9 * cm,
                          bottomMargin=0.6 * cm, title="Il Relitto Silente · A che punto siamo",
                          author="Simone Pizzi", creator="strumenti/audio/rapporto_william_pdf.py")
    doc.addPageTemplates([PageTemplate("p", [Frame(doc.leftMargin, doc.bottomMargin, doc.width, doc.height, id="t")])])
    doc.build(st)
    print(f"{os.path.relpath(USCITA, cp.RADICE)}: {doc.page} pagine; {buone} su {tot} "
          f"({numero(100 * buone / tot)} %), da rifare {len(cp.DA_RIFARE)}, mancano nella serie {len(mancano_serie)}")


if __name__ == "__main__":
    main()
