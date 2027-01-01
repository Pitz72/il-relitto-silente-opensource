// ============================================================================
//  La tastiera del gioco (06-app-desktop.md, §6.2): tutto si fa anche senza
//  mouse. F5 e F9 i salvataggi, F11 lo schermo intero, Esc la pausa o indietro,
//  D il diario, Spazio completa il testo, i tasti delle uscite e delle scelte.
//  Tolta da Gioco.tsx così com'era (revisione 25, L13): Gioco le passa lo stato
//  e le azioni.
// ============================================================================
import { ridici, williamParla, zittisciWilliam } from "./suono";
import { useEffect } from "react";
import type { ModelloAzione, SceltaModello } from "../azione/modello";
import type { Turno } from "../motore/tipi";
import type { Domanda } from "./pannelli/Pannelli";
import type { Selezione } from "./ramo/azioni";
import type { Filo } from "./ramo/geometria";
import { DEMO } from "../demo";

/** Il pannello aperto sopra il gioco. */
export type Pannello = null | "pausa" | "diario" | "salva" | "carica" | "opzioni" | "tasti";

export interface Tastiera {
  modello: ModelloAzione | null;
  selezione: Selezione;
  /** il ramo delle altre voci aperto («+N») */
  altri: { filo: Filo; gruppo: string } | null;
  pannello: Pannello;
  domanda: Domanda | null;
  turno: Turno | null;
  /** la modalità a solo testo: le lettere sono della riga */
  scritti: boolean;
  apriSalvataggi: (modo: "salva" | "carica") => Promise<void>;
  schermoIntero: () => Promise<void>;
  setPannello: (p: Pannello) => void;
  /** chiude il fiore, «Usa con…» e il ramo delle altre voci */
  chiudi: () => void;
  /** completa la rivelazione del testo */
  completa: () => void;
  gioca: (comando: string) => void;
  scegli: (s: SceltaModello) => void;
  /** l'intro è ancora sopra il gioco: i tasti non sono suoi */
  coperto?: boolean;
}

/** I tasti che non fanno tacere William: non sono un gesto (documento 41, come nel Viaggiatore). */
const TASTI_MUTI = new Set(["Shift", "Control", "Alt", "AltGraph", "Meta", "CapsLock", "Tab", "Escape", "F2"]);

/** Entro quanto un secondo Esc fa comunque quello che fa sempre. */
const SECONDO_ESC = 1000;
let zittito = -Infinity;

/** Esc: se William sta parlando lo zittisce soltanto; se no fa quello che fa sempre. Premuto due volte apre comunque la pausa:
 *  con l'uscita audio persa il motore può restare a dire che William parla (revisione 44, DAT-1). */
function pausaOZitto(altrimenti: () => void) {
  if (performance.now() - zittito < SECONDO_ESC) {
    zittito = -Infinity;
    altrimenti();
    return;
  }
  void williamParla().then((parla) => {
    if (!parla) return altrimenti();
    zittito = performance.now();
    void zittisciWilliam();
  });
}

export function useTastiera({ modello, selezione, altri, pannello, domanda, turno, scritti, apriSalvataggi, schermoIntero, setPannello, chiudi, completa, gioca, scegli, coperto = false }: Tastiera) {
  useEffect(() => {
    const giu = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.altKey || e.metaKey) return;
      // sotto l'intro che si sta aprendo sul gioco i tasti non sono ancora del gioco (revisione 37, L11: una
      // freccia giocava un turno che non si vedeva)
      if (coperto) return;
      // un tasto tenuto premuto vale una volta sola (L13: più stanze attraversate, più aria spesa)
      // (con un pannello aperto, sulla riga di comando e con Tab la ripetizione resta del browser: scorrere il
      // diario, muovere un cursore, passare da un pulsante all'altro)
      if (e.repeat) {
        if (!pannello && !domanda && e.key !== "Tab" && !(e.target instanceof HTMLInputElement)) e.preventDefault();
        return;
      }
      // le voci (documento 41): F2 le ridice, come il pulsante «ridici»; ogni altro tasto fa tacere William, tranne
      // quelli che non sono un gesto (Maiusc, Tab per passare da un pulsante all'altro) ed Esc, che la zittisce e
      // basta solo se sta parlando (più sotto)
      if (e.key === "F2") {
        e.preventDefault();
        if (turno && !domanda) void ridici();
        return;
      }
      if (!TASTI_MUTI.has(e.key)) void zittisciWilliam();
      // F5 e F9 non ricaricano la pagina: salvano e caricano
      if (e.key === "F5" || e.key === "F9") {
        e.preventDefault();
        if (!domanda && turno && !DEMO) void apriSalvataggi(e.key === "F5" ? "salva" : "carica");
        return;
      }
      if (e.key === "F11") {
        e.preventDefault();
        void schermoIntero();
        return;
      }
      if (domanda) return; // la conferma ha i suoi tasti
      // a solo testo le lettere sono della riga: il diario si apre scrivendo DIARIO
      const d = !scritti && (e.key === "d" || e.key === "D");
      if (pannello) {
        if (pannello === "diario" && (e.key === "Escape" || d)) {
          e.preventDefault();
          setPannello(null);
        } else if (pannello === "pausa" && d) {
          e.preventDefault();
          setPannello("diario");
        } else if (e.key === "Escape") {
          e.preventDefault();
          setPannello(pannello === "pausa" ? null : "pausa");
        }
        return;
      }
      if (d && turno) {
        e.preventDefault();
        setPannello("diario");
        return;
      }
      if (scritti) {
        // Esc: la riga lo prende se ha del testo da svuotare; a riga vuota arriva qui, e apre la pausa
        if (e.key === "Escape") {
          e.preventDefault();
          if (turno) pausaOZitto(() => setPannello("pausa"));
        }
        return;
      }
      const suPulsante = e.target instanceof HTMLButtonElement;
      if (e.key === "Escape") {
        e.preventDefault();
        if (selezione.tipo !== "nessuna" || altri) {
          // il fuoco torna sulla cosa da cui il fiore o «Usa con…» era partito, o sull'attrezzo
          // (che è della tuta, o una cosa che porti, come la taglierina)
          const chiavi =
            selezione.tipo === "fiore" || selezione.tipo === "usaCon"
              ? [`cosa:${selezione.cosa}`]
              : selezione.tipo === "inMano"
                ? [`attrezzo:${selezione.attrezzo}`, `cosa:${selezione.attrezzo}`]
                : [];
          chiudi();
          if (chiavi.length)
            setTimeout(() => {
              for (const k of chiavi) {
                const b = document.querySelector<HTMLButtonElement>(`.baccello[data-chiave="${CSS.escape(k)}"]`);
                if (b) return b.focus();
              }
            }, 0);
        } else if (turno) pausaOZitto(() => setPannello("pausa"));
        return;
      }
      // Spazio completa il testo; su un pulsante lo preme, tranne su una cosa mentre il testo sta comparendo
      const suCosa = e.target instanceof HTMLButtonElement && e.target.classList.contains("baccello") && !!document.querySelector(".turno.attuale.in-rivelazione");
      if (e.key === " " && (!suPulsante || suCosa)) {
        e.preventDefault();
        completa();
        return;
      }
      if (!modello || selezione.tipo !== "nessuna" || altri) return;
      // le uscite e le scelte hanno il loro tasto
      const tasto = e.code.startsWith("Numpad") ? e.code : e.key;
      const uscita = modello.fase === "gioco" ? modello.uscite.find((u) => u.tasto === tasto) : undefined;
      if (uscita) {
        e.preventDefault();
        gioca(uscita.comando);
        return;
      }
      const scelta = modello.scelte.find((s) => s.tasto && s.tasto === e.key.toLowerCase());
      if (scelta) {
        e.preventDefault();
        scegli(scelta);
      }
    };
    addEventListener("keydown", giu);
    return () => removeEventListener("keydown", giu);
  }, [modello, selezione, altri, gioca, chiudi, scegli, pannello, domanda, turno, apriSalvataggi, schermoIntero, scritti, setPannello, completa, coperto]);
}
