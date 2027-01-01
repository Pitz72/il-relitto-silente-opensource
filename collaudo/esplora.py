#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
esplora.py — gioca da solo, e cade se qualcosa si rompe (revisione 44, ESP-10).

    python collaudo/esplora.py              tutte le prove
    python collaudo/esplora.py --mai        e l'elenco dei testi che non sono usciti
    python collaudo/esplora.py --storia <cartella>/relitto.fav      su una copia della storia

I percorsi di collaudo passano da metà dei testi del gioco: una regola rotta nell'altra metà lasciava le prove verdi.
Questo parte da ogni punto dei percorsi, prova tutti i comandi che i pulsanti offrono lì, e da dove esce un testo mai
visto riparte. Le coppie «usa X con Y» senza una regola loro sono migliaia e rispondono tutte uguale: se ne prova
qualcuna. Sempre gli stessi tiri a sorte, così due giri di fila danno lo stesso risultato.

A ogni comando:
  - il motore non cade, non dà errori e risponde qualcosa; nessun testo vuoto, doppio, con un segnaposto o una virgola
    fuori posto;
  - ogni cosa sta in un posto solo, e quel posto la conosce; una chiave sparisce soltanto se è stata contata, una cosa che
    serve soltanto quando ha fatto il suo lavoro;
  - i contatori restano nei loro limiti, e quelli che salgono non scendono;
  - da una stanza si esce, e in un dialogo c'è una risposta da dare.
E alla fine, i testi che sono usciti devono essere almeno TESTI su cento.
"""
import argparse
import collections
import glob
import json
import multiprocessing
import os
import random
import re
import sys
import time

QUI = os.path.dirname(os.path.abspath(__file__))
RADICE = os.path.dirname(QUI)
sys.dont_write_bytecode = True
sys.path[:0] = [os.path.join(RADICE, "motore"), os.path.join(RADICE, "app", "src", "motore"), QUI]

import favella_utils                                              # noqa: E402
import gioco                                                      # noqa: E402
import libreria_azioni                                            # noqa: E402
import ponte                                                      # noqa: E402
import strutture                                                  # noqa: E402
from favella_utils import raccogli_uscita                         # noqa: E402

STORIA = os.path.join(RADICE, "relitto-silente", "relitto.fav")
# quanti comandi prova ogni processo, quanti processi, e quanti testi su cento devono uscire
COMANDI, PROCESSI, TESTI = 70_000, 4, 90
# una coppia generica su quante si prova
GENERICHE = 40
SEGNAPOSTO = re.compile(r"\[[^\]]*\]")
TIPOGRAFIA = re.compile(r"  |\s[,.;:!?»]|«\s|\.\.(?!\.)|,,|\(\s|\s\)|\n\n\n|\.\w|;\w|[a-zàèéìòù][.!?][A-ZÀÈÉ]")
MASSIMI = {"chiavi": 3, "tracce": 5, "echi": 14, "risonanze": 7, "taglio": 2, "risveglio": 3, "rotazione": 2, "traduzione": 100, "aria": 100}
SALGONO = ("chiavi", "tracce", "echi", "risonanze", "traduzione")
# le cose senza cui una strada si chiude, e quando possono sparire
SPARISCE = {
    "cristallo": lambda m: m.variabili["energia"] == "ripristinata",
    "tavoletta": lambda m: "svuotata" in m.oggetti["teca"].proprieta,
    "disco": lambda m: "schiuso" in m.oggetti["altare"].proprieta,
    "batteria": lambda m: "acceso" in m.oggetti["pannello"].proprieta,
    "tuta": lambda m: False, "taglierina": lambda m: False, "dispositivo medico": lambda m: False,
}
CHIAVI = ("seme", "stele", "nucleo")

usciti = set()
_rendi = favella_utils.rendi_testo


def _rendi_e_segna(mondo, testo, _profondita=0):
    if _profondita == 0 and isinstance(testo, str):
        usciti.add(testo)
    return _rendi(mondo, testo, _profondita)


class Partita:
    """Una partita del motore vero, con una cattura leggera: si torna indietro migliaia di volte al secondo."""

    def __init__(self):
        self.m, _, _ = gioco.nuova_partita(ponte._base, 1)
        self.m._senza_istantanee = True
        self.cose, self.stanze = list(self.m.oggetti.values()), list(self.m.stanze.values())

    def gioca(self, comando):
        with raccogli_uscita(self.m) as u:
            gioco.elabora_comando(self.m, comando)
        return u.eventi

    def cattura(self):
        m = self.m
        campi = {k: (v.copy() if isinstance(v, (dict, set, list)) else v) for k, v in m.__dict__.items()
                 if k in ("posizione_giocatore", "turno_corrente", "stato_partita", "messaggio_esito", "dialogo_attivo", "nodo_dialogo",
                          "inventario", "variabili", "stanze_visitate", "ultimo_riferito", "ultimo_comando", "prime_volte",
                          "_registro_comandi", "_in_conferma", "_ambiguita", "_usa_in_sospeso")}
        return (campi, m.rng.getstate(), [(o.posizione, o.proprieta.copy(), o.spostato, o.contenuto.copy(), o.prendibile) for o in self.cose],
                [(s.oggetti.copy(), s.uscite.copy()) for s in self.stanze], [(d.era_vera, d.conto) for d in m.demoni])

    def ripristina(self, s):
        m = self.m
        campi, caso, cose, stanze, demoni = s
        m.__dict__.update({k: (v.copy() if isinstance(v, (dict, set, list)) else v) for k, v in campi.items()})
        m.rng.setstate(caso)
        for o, (posizione, proprieta, spostato, contenuto, prendibile) in zip(self.cose, cose):
            o.posizione, o.proprieta, o.spostato, o.contenuto, o.prendibile = posizione, proprieta.copy(), spostato, contenuto.copy(), prendibile
        for x, (oggetti, uscite) in zip(self.stanze, stanze):
            x.oggetti, x.uscite = oggetti.copy(), uscite.copy()
        for d, (era_vera, conto) in zip(m.demoni, demoni):
            d.era_vera, d.conto = era_vera, conto


def comandi_offerti(m, caso):
    """I comandi dei pulsanti, e delle coppie senza una regola loro soltanto qualcuna."""
    p, out = ponte._pulsanti(m), []
    out += [s["comando"] for s in p["scelte"]] + [u["comando"] for u in p["uscite"]]
    coppie = {(r.verbo, r.id_oggetto_bersaglio, r.id_oggetto_secondario) for r in m.regole if r.id_oggetto_secondario}
    for v in p["verbi"]:
        if v["da_solo"]:
            out.append(v["verbo"])
        for primo in v["primi"]:
            if v["secondo"] != "obbligatorio":
                out.append(f"{v['verbo']} {primo['testo']}")
            if v["secondo"] == "no":
                continue
            for s in v.get("secondi") or (v.get("secondi_per") or {}).get(primo["id"], []):
                if s.get("id") != primo["id"] and ((v["verbo"], primo["id"], s.get("id")) in coppie or caso.randrange(GENERICHE) == 0):
                    out.append(f"{v['verbo']} {primo['testo']} {s['testo']}")
    return out


def che_cosa_non_va(m, comando, eventi, prima):
    """Gli invarianti, dopo un comando: [(che cosa, dove)]."""
    v, guai = m.variabili, []
    testi = [e for e in eventi if e.testo is not None]
    guai += [("il motore dà un errore", e.testo[:120]) for e in eventi if e.tipo == "errore"]
    if not eventi and comando != "aspetta":
        guai.append(("nessuna risposta", comando))
    visti = set()
    for e in testi:
        t = e.testo
        if not t.strip():
            guai.append(("un testo vuoto", comando))
        if e.tipo not in ("testo", "dialogo", "fine", "elenco", "stanza"):
            continue
        if t in visti and e.tipo != "elenco" and len(t) > 12:
            guai.append(("lo stesso testo due volte", t[:90]))
        visti.add(t)
        s = SEGNAPOSTO.search(t)
        if s:
            guai.append(("un segnaposto", s.group(0)))
        u = None if e.tipo == "stanza" else TIPOGRAFIA.search(t.replace("L.V.", "LV").replace("W. T.", "WT"))
        if u:
            guai.append(("la tipografia", t[max(0, u.start() - 25):u.end() + 25].replace("\n", "⏎")))
    for n, massimo in MASSIMI.items():
        if not 0 <= v[n] <= massimo:
            guai.append(("un contatore fuori dai limiti", f"{n} = {v[n]}"))
        if n in SALGONO and v[n] < prima["variabili"][n]:
            guai.append(("un contatore che scende", n))
    dove = collections.Counter(n for gruppo in ([s.oggetti for s in m.stanze.values()] + [m.inventario] + [o.contenuto for o in m.oggetti.values()]) for n in gruppo)
    for o in m.oggetti.values():
        if dove[o.nome] > 1:
            guai.append(("una cosa in due posti", o.nome))
        if (o.posizione is None) != (dove[o.nome] == 0) or (o.posizione in m.stanze and o.nome not in m.stanze[o.posizione].oggetti):
            guai.append(("una cosa fuori posto", f"{o.nome}: {o.posizione}"))
    for n, motivo in SPARISCE.items():
        if m.oggetti[n].posizione is None and prima["posti"][n] is not None and not motivo(m):
            guai.append(("una cosa che serve è sparita", n))
    for n in CHIAVI:
        if m.oggetti[n].posizione is None and prima["posti"][n] is not None and v["chiavi"] == prima["variabili"]["chiavi"]:
            guai.append(("una chiave sparita senza contare", n))
    if m.dialogo_attivo:
        nodo = m.dialogo_nodi.get(m.nodo_dialogo)
        if nodo is None or not any(x.disponibile(m) for x in nodo.opzioni):
            guai.append(("un dialogo senza risposte", f"{m.dialogo_attivo}, «{m.nodo_dialogo}»"))
    elif m.stato_partita == "in_corso" and not m.stanze[m.posizione_giocatore].uscite:
        guai.append(("una stanza senza uscite", m.posizione_giocatore))
    return guai


def dove_siamo(m):
    """Un punto della storia, alla buona: due stati con lo stesso nome si esplorano una volta sola."""
    return (m.posizione_giocatore, m.nodo_dialogo if m.dialogo_attivo else None, frozenset(m.inventario), m.variabili["aria"] // 16,
            tuple((k, x) for k, x in m.variabili.items() if isinstance(x, str)), tuple(frozenset(o.proprieta) for o in m.oggetti.values()))


def esplora(che):
    quale, storia = che
    ponte.rel_compila(storia)
    for modulo in (favella_utils, gioco, libreria_azioni, strutture):
        if hasattr(modulo, "rendi_testo"):
            modulo.rendi_testo = _rendi_e_segna
    caso, p = random.Random(44 + quale), Partita()
    inizio, punti, fila = p.cattura(), set(), []
    percorsi = sorted(f for f in glob.glob(os.path.join(QUI, "*.txt")) if not os.path.basename(f).startswith("trascrizione"))
    for f in percorsi:
        p.ripristina(inizio)
        fatti = []
        for c in json.loads(ponte.rel_percorso(f))["comandi"]:
            scelta = next((s["comando"] for s in ponte._pulsanti(p.m)["scelte"] if s["etichetta"] == c), c) if p.m.dialogo_attivo else c
            p.gioca(scelta)
            fatti.append(c)
            if p.m.stato_partita != "in_corso":
                break
            if dove_siamo(p.m) not in punti:
                punti.add(dove_siamo(p.m))
                fila.append((p.cattura(), list(fatti)))
    # ognuno dei processi prende la sua parte; i punti nuovi vanno in testa, così si va avanti da quelli
    fila, guai, provati, esplorati, finali = collections.deque(fila[quale::PROCESSI]), {}, 0, 0, collections.Counter()
    while fila and provati < COMANDI:
        stato, fatti = fila.popleft()
        esplorati += 1
        p.ripristina(stato)
        for c in comandi_offerti(p.m, caso):
            p.ripristina(stato)
            prima = {"variabili": dict(p.m.variabili), "posti": {n: p.m.oggetti[n].posizione for n in (*SPARISCE, *CHIAVI)}}
            n = len(usciti)
            try:
                rotte = che_cosa_non_va(p.m, c, p.gioca(c), prima)
            except Exception as e:                                # noqa: BLE001
                rotte = [("il motore è caduto", f"{type(e).__name__}: {e}")]
            provati += 1
            for g in rotte:
                if g not in guai or len(fatti) < len(guai[g]):
                    guai[g] = [*fatti, c]
            if p.m.stato_partita != "in_corso":
                finali[ponte._finale(p.m)] += 1
            elif len(usciti) > n and dove_siamo(p.m) not in punti:
                punti.add(dove_siamo(p.m))
                fila.appendleft((p.cattura(), [*fatti, c]))
    return usciti, guai, provati, esplorati, finali


def tutti_i_testi():
    """I testi della storia, con il posto da cui vengono."""
    m, out = ponte._base, {}
    for che, cose in (("stanza", m.stanze.values()), ("cosa", m.oggetti.values())):
        for e in cose:
            for t in strutture.testi_di_descrizione(e.descrizione) + [x for _, d in e.descrizioni_condizionali for x in strutture.testi_di_descrizione(d)]:
                out[t] = f"{che} {e.nome}"
    for r in m.regole:
        for t in (r.risposta, (r.altrimenti or [None])[0], r.poi_dire):
            if t:
                out[t] = f"{r.verbo} {r.id_oggetto_bersaglio or ''} {r.id_oggetto_secondario or ''}".strip()
    for d in m.demoni:
        for t in [d.risposta] + [getattr(c, "messaggio", None) for c in d.conseguenze]:
            if t:
                out[t] = d.tipo
    for n in m.dialogo_nodi.values():
        for t in [n.battuta] + [t for _, t in n.battute_condizionali]:
            out[t] = f"nodo «{n.etichetta}»"
    return out


def main():
    ap = argparse.ArgumentParser(description="L'esploratore: tutti i pulsanti, da ogni punto dei percorsi.")
    ap.add_argument("--mai", action="store_true", help="l'elenco dei testi che non sono usciti")
    ap.add_argument("--storia", default=STORIA)
    a = ap.parse_args()
    sys.stdout.reconfigure(encoding="utf-8")
    t0 = time.time()
    esito = json.loads(ponte.rel_compila(a.storia))
    if not esito["ok"]:
        print("Compilazione fallita:", esito.get("errore"))
        return 2
    with multiprocessing.Pool(PROCESSI) as pool:
        giri = pool.map(esplora, [(i, a.storia) for i in range(PROCESSI)])
    testi, visti = tutti_i_testi(), set().union(*(g[0] for g in giri))
    mai = [(t, dove) for t, dove in testi.items() if t not in visti]
    quota = 100 * (1 - len(mai) / len(testi))
    guai = {}
    for g in giri:
        for k, fatti in g[1].items():
            if k not in guai or len(fatti) < len(guai[k]):
                guai[k] = fatti
    provati, punti = sum(g[2] for g in giri), sum(g[3] for g in giri)
    print(f"[{'NO' if guai else 'OK'}] {provati} comandi dei pulsanti, da {punti} punti della storia: niente si rompe")
    for (che, dove), fatti in sorted(guai.items())[:20]:
        print(f"     {che}: {dove}\n       {len(fatti)} comandi; gli ultimi: {' · '.join(fatti[-5:])}")
    print(f"[{'NO' if quota < TESTI else 'OK'}] i testi: ne escono {len(testi) - len(mai)} su {len(testi)}, il {quota:.1f} % (almeno {TESTI})")
    if a.mai:
        for t, dove in mai:
            print(f"     {dove}: {t[:110]}")
    finali = sum((g[4] for g in giri), collections.Counter())
    print(f"\nPartite finite: {dict(finali)}. {time.time() - t0:.0f} s.")
    return 1 if guai or quota < TESTI else 0


if __name__ == "__main__":
    sys.exit(main())
