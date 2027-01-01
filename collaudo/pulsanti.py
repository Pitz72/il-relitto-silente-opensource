# pulsanti.py — gioca i percorsi di collaudo con i soli pulsanti, attraverso
# il ponte dell'app (app/src/motore/ponte.py), e controlla le loro attese.
#
# Uso (dalla radice del progetto):
#   python collaudo/pulsanti.py                 tutti i percorsi con «# atteso:»
#   python collaudo/pulsanti.py collaudo/vivi.txt
#   python collaudo/pulsanti.py -v collaudo/vivi.txt    ogni passo, con il pulsante scelto
#   python collaudo/pulsanti.py --parte 1/2     metà dei percorsi; i controlli in fondo li fa la prima parte
#
# Ogni comando del percorso diventa la pressione di un pulsante che il motore
# offre in quel momento: lo stesso comando, o uno che porta allo stesso stato
# (vedi rel_pulsante_per nel ponte). Un comando che non cambia niente, nemmeno
# il turno, si salta: con i pulsanti non si preme niente. Se nessun pulsante lo gioca, il percorso
# fallisce: è la prova che l'interfaccia a pulsanti non blocca nessun finale.
# È lo stesso ponte che gira in Pyodide dentro l'app.
# In più, senza percorsi scelti: «usa A con B» vale nei due versi (nei_due_versi), e le regole che dicono le
# stesse parole fanno la stessa cosa (stesse_parole).

import argparse
import glob
import json
import os
import sys
import time
from types import SimpleNamespace

QUI = os.path.dirname(os.path.abspath(__file__))
RADICE = os.path.dirname(QUI)
sys.path.insert(0, os.path.join(RADICE, "motore"))
sys.path.insert(0, os.path.join(RADICE, "app", "src", "motore"))
sys.path.insert(0, QUI)

import ponte                                      # noqa: E402
from regressioni import controlla, leggi_attese, parte   # noqa: E402

STORIA = os.path.join(RADICE, "relitto-silente", "relitto.fav")


def testo(turno):
    return "".join(("\n" if e.get("stacco") else "") + e["testo"] + "\n" for e in turno["eventi"])


def gioca(percorso, verboso=False):
    dati = json.loads(ponte.rel_percorso(percorso))
    turno = json.loads(ponte.rel_avvia(1))
    risposte, comandi, non_trovati = [testo(turno)], [], []
    modi = {"uguale": 0, "equivalente": 0, "stesso stato": [], "nessun effetto": []}
    for cmd in dati["comandi"]:
        if ponte._mondo.stato_partita != "in_corso":
            break
        scelta = json.loads(ponte.rel_pulsante_per(cmd))
        if not scelta["trovato"]:
            non_trovati.append(cmd)
            break
        if scelta["modo"] == "stesso stato":
            modi["stesso stato"].append(f"{cmd} → {scelta['comando']}")
        elif scelta["modo"] == "nessun effetto":
            modi["nessun effetto"].append(cmd)
        else:
            modi[scelta["modo"]] += 1
        if verboso:
            segno = {"uguale": "=", "equivalente": "≈", "stesso stato": "~", "nessun effetto": "∅"}[scelta["modo"]]
            print(f"  {segno} {cmd!r:42} → [{scelta['gruppo']}] {scelta['comando']}")
        if scelta["comando"] is None:
            continue   # un comando senza effetto: con i pulsanti non si preme niente
        turno = json.loads(ponte.rel_comando(scelta["comando"]))
        comandi.append(cmd)
        risposte.append(testo(turno))
    p = SimpleNamespace(m=ponte._mondo, risposte=risposte, comandi=comandi)
    problemi = [(a, motivo) for a in dati["attese"] if (motivo := controlla(a, p))]
    if non_trovati:
        problemi.append(("ogni comando ha il suo pulsante", f"nessun pulsante per «{non_trovati[0]}»"))
    return problemi, len(comandi), modi


def gioca_fino_a(nome, fermati, compreso=True, poi=()):
    """Una partita nuova, giocata come un percorso di collaudo fino a un comando, e poi qualche comando in più."""
    ponte.rel_avvia(1)
    trovato = False
    for c in json.loads(ponte.rel_percorso(os.path.join(QUI, nome)))["comandi"]:
        trovato = c == fermati
        if trovato and not compreso:
            break
        ponte.rel_comando(c)
        if trovato:
            break
    for c in poi:
        ponte.rel_comando(c)
    return [] if trovato else [f"il percorso {nome} non ha più il comando «{fermati}»"]


def nei_due_versi():
    """«Usa A con B» e «usa B con A» (revisione 44). I menu offrono «Usa con…» su ogni cosa che si porta, insieme a tutte
    le altre: dove la storia ha la regola in un verso solo, nell'altro il motore risponde che «non ha alcun effetto
    particolare», anche se la coppia è quella giusta. Due controlli: ogni regola «usa A su B», con B che si prende, ha la
    sua gemella «usa B su A»; e giocate davvero, le due dicono le stesse parole e portano allo stesso stato."""
    problemi = []
    m = ponte._base
    coppie = {(r.id_oggetto_bersaglio, r.id_oggetto_secondario) for r in m.regole
              if r.verbo == "usa" and r.id_oggetto_bersaglio and r.id_oggetto_secondario}
    if not coppie:
        problemi.append("nessuna regola «usa A su B»: il motore le chiama in un altro modo, e questa prova non guarda più")
    for a, b in sorted(coppie):
        if m.oggetti[b].prendibile and (b, a) not in coppie:
            problemi.append(f"«usa {a} su {b}» ha la sua regola, «usa {b} su {a}» no: chi parte da «{b}» si sente dire di no")

    def fino_a(*dove, **come):
        problemi.extend(gioca_fino_a(*dove, **come))

    def uguali(dove, giusto, rovescio, deve):
        (stato_a, testo_a), (stato_b, testo_b) = ponte._ramo(giusto), ponte._ramo(rovescio)
        if deve not in (testo_a or ""):
            problemi.append(f"{dove}: «{giusto}» non dice più «{deve}»")
        elif (stato_a, testo_a) != (stato_b, testo_b):
            problemi.append(f"{dove}: «{rovescio}» non fa come «{giusto}», dice «{(testo_b or '').strip()[:90]}»")

    def dice(dove, comando, deve):
        testo = ponte._ramo(comando)[1] or ""
        if deve not in testo:
            problemi.append(f"{dove}: «{comando}» non dice «{deve}», dice «{testo.strip()[:90]}»")

    cella, scatola = ("usa la cella di riserva sulla tuta", "usa la tuta sulla cella di riserva"), "usa la tuta sulla scatola nera"
    fino_a("vivi.txt", "prendi la tuta", compreso=False)
    dice("la tuta ancora appesa", cella[1], "Prima devo avere la tuta addosso.")
    fino_a("vivi.txt", "prendi la tuta")
    dice("la tuta in mano", cella[1], "Strato su strato, come sempre")
    fino_a("vivi.txt", "prendi la cella di riserva")
    uguali("con l'aria piena", *cella, "sprecherei la cella")
    fino_a("tutto.txt", "usa la cella di riserva", compreso=False)
    uguali("con l'aria sotto i tre quarti", *cella, "la cifra sul visore risale")
    fino_a("tutto.txt", "apri la cassetta", compreso=False)
    uguali("in sala macchine", "apri la cassetta di ferraglia", "usa la chiavetta sulla cassetta di ferraglia", "Giro la chiavetta")
    fino_a("vivi.txt", "prendi il cristallo")
    uguali("nell'arca biologica", "usa il dispositivo medico sul cristallo", "usa il cristallo sul dispositivo medico", "Adesso è tiepido, e vibra")
    fino_a("tutto.txt", "ascolta la scatola nera", compreso=False)
    uguali("nella serra", "usa la scatola nera sulla tuta", scatola, "ASCOLTA LA SCATOLA NERA")
    fino_a("tutto.txt", "ascolta la scatola nera")
    dice("la scatola nera già ascoltata", scatola, "Quello che aveva da dire l'ha detto.")
    fino_a("vivi.txt", "[Apri gli occhi.]", poi=("prendi il seme", "giù", "ovest"))
    uguali("nella fuga", "taglia il groviglio", "usa la taglierina sul groviglio", "Accendo la taglierina e taglio la fibra che mi tiene.")
    return problemi


def dal_groviglio():
    """Nella fuga il groviglio afferra chi sale con il faro acceso, e nessun percorso ci passava (revisione 44, PRO-2: rotto lo
    strappo, William raccontava di buttarsi verso la gola e restava lì, e le prove erano verdi). «Su» non passa e costa; i
    tre modi di liberarsi portano nella gola di mezzo, vivi."""
    problemi = []
    for comando in ("strappa il groviglio", "taglia il groviglio", "usa la taglierina sul groviglio"):
        problemi += gioca_fino_a("vivi.txt", "[Apri gli occhi.]", poi=("prendi il seme", "giù", "ovest"))
        m = ponte._mondo
        prima = m.variabili["aria"]
        ponte.rel_comando("su")
        if m.posizione_giocatore != "sala delle teche" or m.variabili["aria"] >= prima:
            problemi.append("nella fuga, con il faro acceso, «su» non viene più fermato dal groviglio")
        ponte.rel_comando(comando)
        if (m.posizione_giocatore, m.stato_partita) != ("gola di mezzo", "in_corso"):
            problemi.append(f"nella fuga «{comando}» lascia William in {m.posizione_giocatore} ({m.stato_partita})")
    return problemi


def stesse_parole():
    """La storia scrive la stessa azione due, tre, quattro volte, una per ogni modo di dirla, e i percorsi di solito ne
    giocano uno solo: rotta la conseguenza di un'altra, le prove restavano verdi (revisione 44, PRO-2). Le regole che dicono
    le stesse parole devono fare la stessa cosa; le eccezioni volute stanno qui, con il perché."""
    volute = {
        # la riga sul sostegno: con la matrice sotto il 18 non si paga, dal 18 in su costa uno d'aria
        ("traduci", "sostegno"),
    }

    def forma(x):
        # «è» e «si ritrova» portano nello stesso posto: la seconda non ripete la descrizione della stanza
        if type(x).__name__ == "ConseguenzaSpostamentoGiocatore":
            return ("va", x.id_stanza)
        if isinstance(x, (list, tuple)):
            return tuple(forma(y) for y in x)
        if hasattr(x, "__dict__"):
            return (type(x).__name__,) + tuple((k, forma(v)) for k, v in sorted(vars(x).items()))
        return x

    per_testo = {}
    for r in ponte._base.regole:
        if r.risposta:
            per_testo.setdefault(r.risposta, []).append(r)
    gruppi = [rr for rr in per_testo.values() if len(rr) > 1]
    problemi = [] if len(gruppi) > 30 else [f"solo {len(gruppi)} gruppi di regole con le stesse parole: questa prova non guarda più"]
    for rr in gruppi:
        restano = [r for r in rr if (r.verbo, r.id_oggetto_bersaglio) not in volute]
        if len({forma(r.conseguenze) for r in restano}) > 1:
            chi = ", ".join(" ".join(x for x in (r.verbo, r.id_oggetto_bersaglio, r.id_oggetto_secondario) if x)
                            + f" ({len(r.conseguenze)} conseguenze)" for r in restano)
            problemi.append(f"dicono le stesse parole e non fanno la stessa cosa: {chi} · «{rr[0].risposta[:70]}…»")
    return problemi


def main():
    ap = argparse.ArgumentParser(description="I percorsi di collaudo a soli pulsanti.")
    ap.add_argument("percorsi", nargs="*")
    ap.add_argument("-v", "--verboso", action="store_true")
    ap.add_argument("--parte", help="solo una parte dei percorsi: 1/2, 2/2")
    a = ap.parse_args()
    sys.stdout.reconfigure(encoding="utf-8")
    esito = json.loads(ponte.rel_compila(STORIA))
    if not esito["ok"]:
        print("Compilazione fallita:", esito.get("errore"), esito.get("rapporto", ""))
        return 2
    percorsi = parte(a.percorsi or sorted(f for f in glob.glob(os.path.join(QUI, "*.txt")) if leggi_attese(f)), a.parte)
    falliti, totale, conti = 0, 0, {"uguale": 0, "equivalente": 0, "stesso stato": 0, "nessun effetto": 0}
    for percorso in percorsi:
        t0 = time.perf_counter()
        problemi, giocati, modi = gioca(percorso, a.verboso)
        totale += giocati
        conti["uguale"] += modi["uguale"]
        conti["equivalente"] += modi["equivalente"]
        conti["stesso stato"] += len(modi["stesso stato"])
        conti["nessun effetto"] += len(modi["nessun effetto"])
        nome = os.path.relpath(percorso, RADICE).replace(os.sep, "/")
        dettaglio = (f"{giocati} pulsanti: {modi['uguale']} uguali, {modi['equivalente']} equivalenti, "
                     f"{len(modi['stesso stato'])} con lo stesso stato"
                     + (f", {len(modi['nessun effetto'])} senza effetto" if modi["nessun effetto"] else "")
                     + f"; {time.perf_counter() - t0:.1f} s")
        if problemi:
            falliti += 1
            print(f"[NO] {nome} ({dettaglio})")
            for attesa, motivo in problemi:
                print(f"     {attesa}: {motivo}")
        else:
            print(f"[OK] {nome} ({dettaglio})")
        for riga in sorted(set(modi["stesso stato"])):
            print(f"     ~ {riga} (risposta diversa)")
        for riga in sorted(set(modi["nessun effetto"])):
            print(f"     ∅ {riga} (non cambia niente: nessun pulsante)")
    storti, in_fondo = [], []
    if not a.percorsi and (a.parte or "1/").startswith("1/"):
        in_fondo = [("«usa A con B» vale nei due versi", nei_due_versi),
                    ("nella fuga ci si libera dal groviglio, in tre modi", dal_groviglio),
                    ("le regole che dicono le stesse parole fanno la stessa cosa", stesse_parole)]
    for nome, prova in in_fondo:
        trovati = prova()
        storti += trovati
        print(f"[{'NO' if trovati else 'OK'}] {nome}")
        for p in trovati:
            print(f"     {p}")
    print(f"\nPercorsi: {len(percorsi)}; falliti: {falliti}. Comandi giocati con i pulsanti: {totale}: "
          f"{conti['uguale']} con lo stesso comando, {conti['equivalente']} con uno equivalente "
          f"(stesso stato, stessa risposta), {conti['stesso stato']} con lo stesso stato e una risposta "
          f"diversa; {conti['nessun effetto']} comandi senza effetto, saltati.")
    return 1 if falliti or storti else 0


if __name__ == "__main__":
    sys.exit(main())
