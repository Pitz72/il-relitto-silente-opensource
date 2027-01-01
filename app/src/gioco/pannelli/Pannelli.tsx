// ============================================================================
//  I pannelli sopra il gioco (06-app-desktop.md, §4.5 e §4.6): la conferma, la
//  pausa (Esc), i salvataggi (F5 salva, F9 carica: sei posti più l'automatico),
//  le opzioni, i tasti, l'avviso breve. Hanno la forma del momento: acciaio o membrana.
// ============================================================================
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import type { Forma } from "../../stile/atmosfere";
import { QUALITA, qualitaDi, type Opzioni, type Qualita } from "../../stile/opzioni";
import { romano } from "../../lib/italiano";
import { DA_PARTE, nomeDelPosto, POSTI, quando, type Posto } from "../salvataggi";
import RigheNovita from "../../menu/RigheNovita";
import "./pannelli.css";
import { DEMO } from "../../demo";
import { durataAvviso } from "./avviso";
import { useFoglio } from "./foglio";

/** Dove si ferma il Tab dentro un pannello: i pulsanti, i cursori, e quello che ha `tabindex="0"`. */
export const TAPPE_DEL_TAB = "button:not(:disabled):not([tabindex='-1']), input:not(:disabled):not([tabindex='-1']), [tabindex='0']";

/** Il fuoco entra nel pannello all'apertura, e ci resta (Tab gira dentro). Un pannello che si apre
 *  da solo, senza un gesto di chi gioca (le novità, la domanda dell'aggiornamento all'avvio), non
 *  cerchia il primo pulsante: nessuno l'ha scelto (come il menu; il contorno torna con Tab). */
function useTrappola(ref: React.RefObject<HTMLElement | null>, daSolo = false) {
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const prima = document.activeElement as HTMLElement | null;
    // un pulsante spento non prende il fuoco: se il primo posto di «Carica» era vuoto, il fuoco restava sulla
    // voce del menu, nascosta dietro il pannello (e la pagina scriveva l'avviso «aria-hidden» a ogni clic)
    const primo =
      el.querySelector<HTMLElement>("[data-primo]:not(:disabled)") ?? el.querySelector<HTMLElement>("button:not(:disabled):not([tabindex='-1'])");
    primo?.focus({ preventScroll: true, focusVisible: daSolo ? false : undefined });
    const tab = (e: KeyboardEvent) => {
      if (e.key !== "Tab") return;
      // le schede non scelte (tabindex −1) si raggiungono con le frecce, non con Tab; i cursori dei volumi sono
      // controlli come i pulsanti (revisione 37, M11: il Tab li saltava, e dalla tastiera nessun volume si cambiava)
      const tutti = [...el.querySelectorAll<HTMLElement>(TAPPE_DEL_TAB)];
      if (!tutti.length) return;
      const i = tutti.indexOf(document.activeElement as HTMLElement);
      const prossimo = e.shiftKey ? (i <= 0 ? tutti.length - 1 : i - 1) : i === tutti.length - 1 ? 0 : i + 1;
      e.preventDefault();
      tutti[prossimo].focus();
    };
    el.addEventListener("keydown", tab);
    return () => {
      el.removeEventListener("keydown", tab);
      prima?.focus?.({ preventScroll: true });
    };
  }, [ref, daSolo]);
}

/** Un pannello. Con `piede` (anche vuoto: `null`) il titolo e il piede stanno fermi e in mezzo scorre il foglio: le barre sono
 *  nascoste, e un pannello lungo che scorresse tutto intero porterebbe «chiudi» sotto il bordo senza dirlo. È successo nelle
 *  Opzioni (revisione 25), nel registro, nella domanda dell'aggiornamento, e in «Tasti», «Carica» e nella pausa (revisione 44,
 *  PAG-5 e GIO-7): da qui in poi non può succedere a nessuno. `contenuto`: se cambia mentre è aperto, il foglio si rimisura. */
export function Pannello({ forma, titolo, children, classe = "", etichetta, daSolo = false, piede, contenuto }: { forma: Forma; titolo?: string; children: ReactNode; classe?: string; etichetta?: string; daSolo?: boolean; piede?: ReactNode; contenuto?: unknown }) {
  const ref = useRef<HTMLDivElement>(null);
  useTrappola(ref, daSolo);
  const foglio = useFoglio(contenuto);
  const conFoglio = piede !== undefined;
  return (
    <div className="velo-pannello">
      <div ref={ref} className={`pannello ${classe}${conFoglio ? " con-foglio" : ""}`} data-forma={forma} role="dialog" aria-modal="true" aria-label={etichetta ?? titolo}>
        {titolo && <h2>{titolo}</h2>}
        {conFoglio ? (
          <>
            <div className={`foglio${foglio.sotto ? " altro-sotto" : ""}`} ref={foglio.ref} onScroll={foglio.misura}>
              {children}
            </div>
            {(piede || foglio.sotto) && (
              <div className="piede-foglio">
                {piede}
                {foglio.sotto && (
                  <button type="button" className="continua-opzioni" tabIndex={-1} aria-hidden="true" onClick={foglio.avanti}>
                    continua ↓
                  </button>
                )}
              </div>
            )}
          </>
        ) : (
          children
        )}
      </div>
    </div>
  );
}

/** «chiudi», nel piede di un pannello. */
export function Chiudi({ chiudi }: { chiudi: () => void }) {
  return (
    <button type="button" className="chiudi" onClick={chiudi}>
      chiudi <span className="tasto">Esc</span>
    </button>
  );
}

// ----------------------------------------------------------------------------
//  La conferma: una domanda al centro, Sì e No (S e N; Esc vale No)
// ----------------------------------------------------------------------------
export interface Domanda {
  testo: string;
  /** un elenco fra la domanda e la riga sotto: le novità di una versione che si può scaricare */
  righe?: readonly string[];
  sotto?: string;
  si: string;
  no: string;
  allora: () => void;
  /** se No deve fare qualcosa oltre a chiudere */
  altrimenti?: () => void;
  /** la domanda arriva da sola, senza un gesto di chi gioca: il fuoco senza contorno */
  daSolo?: boolean;
  /** i comandi del motore che Sì e No mandano, quando la domanda è sua */
  comandoSi?: string;
  comandoNo?: string;
}

export function Conferma({ domanda, forma, chiudi }: { domanda: Domanda; forma: Forma; chiudi: () => void }) {
  useEffect(() => {
    const tasto = (e: KeyboardEvent) => {
      // con Ctrl, Alt o Meta non è una risposta (revisione 37, L4), e nemmeno un tasto tenuto premuto da prima
      if (e.ctrlKey || e.altKey || e.metaKey || e.repeat) return;
      const k = e.key.toLowerCase();
      if (k === "s") {
        e.preventDefault();
        // il tasto finisce qui: se arrivava anche al gioco faceva tacere William, e saltava la dissolvenza dell'Anziano
        // appena cominciata (revisione 44, GIO-4)
        e.stopPropagation();
        chiudi();
        domanda.allora();
      } else if (k === "n" || k === "escape") {
        e.preventDefault();
        e.stopPropagation();
        chiudi();
        domanda.altrimenti?.();
      }
    };
    addEventListener("keydown", tasto, true);
    return () => removeEventListener("keydown", tasto, true);
  }, [domanda, chiudi]);
  // con un elenco scorre l'elenco, e i due pulsanti restano sempre in vista: prima scorreva il pannello intero, e con
  // molte novità la domanda dell'aggiornamento era un muro di testo senza un'uscita (revisione 44)
  const elenco = domanda.righe?.length ? domanda.righe : null;
  const foglio = useFoglio(domanda.righe);
  return (
    <Pannello forma={forma} classe={elenco ? "conferma con-elenco" : "conferma"} etichetta={domanda.testo} daSolo={domanda.daSolo}>
      <p className="domanda">{domanda.testo}</p>
      {elenco && (
        <div className={`novita-foglio${foglio.sotto ? " altro-sotto" : ""}`} ref={foglio.ref} onScroll={foglio.misura} tabIndex={0} role="group" aria-label="Le novità">
          <RigheNovita righe={elenco} />
        </div>
      )}
      {domanda.sotto && <p className="sotto">{domanda.sotto}</p>}
      <div className="scelte-conferma">
        {/* una domanda che arriva da sola (l'aggiornamento all'avvio) ha il fuoco sul «no»: un Invio dato al menu
            un attimo prima non deve far partire niente (revisione 37, L4) */}
        <button
          type="button"
          data-primo={domanda.daSolo ? undefined : ""}
          data-risposta="si"
          data-comando={domanda.comandoSi}
          onClick={() => {
            chiudi();
            domanda.allora();
          }}
        >
          {domanda.si} <span className="tasto">S</span>
        </button>
        <button
          type="button"
          data-primo={domanda.daSolo ? "" : undefined}
          data-risposta="no"
          data-comando={domanda.comandoNo}
          onClick={() => {
            chiudi();
            domanda.altrimenti?.();
          }}
        >
          {domanda.no} <span className="tasto">N</span>
        </button>
        {foglio.sotto && (
          <button type="button" className="continua-opzioni" tabIndex={-1} aria-hidden="true" onClick={foglio.avanti}>
            continua ↓
          </button>
        )}
      </div>
    </Pannello>
  );
}

// ----------------------------------------------------------------------------
//  La pausa
// ----------------------------------------------------------------------------
export interface VociPausa {
  riprendi: () => void;
  diario: () => void;
  /** null nella demo dell'atto I: niente salvataggi (documento 42) */
  salva: (() => void) | null;
  carica: (() => void) | null;
  /** l'ultima mossa, o dentro un colloquio la conversazione intera (è un passo solo): con le sue parole */
  annulla: { etichetta: string; fa: () => void } | null;
  opzioni: () => void;
  tasti: () => void;
  ricomincia: () => void;
  /** la pagina delle misure tecniche: solo nello sviluppo (ricarica la pagina, e la partita in
   *  memoria si perde; nell'eseguibile la pagina si apre con RELITTO_PROVA) */
  misure: (() => void) | null;
  /** il menu principale: la partita resta, e Continua la riprende */
  menu: (() => void) | null;
}

export function Pausa({ forma, voci, scritti = false }: { forma: Forma; voci: VociPausa; /** la modalità scritta: lì la D è una lettera della riga, e il diario si apre scrivendo DIARIO */ scritti?: boolean }) {
  return (
    <Pannello forma={forma} titolo="In pausa" classe="pausa" piede={null}>
      <nav className="voci-pausa">
        <button type="button" data-primo="" data-tocco="annulla" onClick={voci.riprendi}>
          Riprendi <span className="tasto">Esc</span>
        </button>
        <button type="button" onClick={voci.diario}>
          Diario {!scritti && <span className="tasto">D</span>}
        </button>
        {voci.salva && (
          <button type="button" onClick={voci.salva}>
            Salva <span className="tasto">F5</span>
          </button>
        )}
        {voci.carica && (
          <button type="button" onClick={voci.carica}>
            Carica <span className="tasto">F9</span>
          </button>
        )}
        {voci.annulla && (
          <button type="button" data-voce="annulla" onClick={voci.annulla.fa}>
            {voci.annulla.etichetta}
          </button>
        )}
        <button type="button" onClick={voci.opzioni}>
          Opzioni
        </button>
        <button type="button" onClick={voci.tasti}>
          Tasti
        </button>
        <button type="button" onClick={voci.ricomincia}>
          Ricomincia da capo
        </button>
        {voci.menu && (
          <button type="button" onClick={voci.menu}>
            Menu principale
          </button>
        )}
      </nav>
      {voci.misure && (
        <button type="button" className="misure" onClick={voci.misure}>
          la pagina delle misure tecniche
        </button>
      )}
    </Pannello>
  );
}

// ----------------------------------------------------------------------------
//  I salvataggi
// ----------------------------------------------------------------------------

export function Salvataggi({
  modo,
  forma,
  posti,
  dove,
  errore = null,
  scegli,
  chiudi,
}: {
  modo: "salva" | "carica";
  forma: Forma;
  posti: Posto[] | null;
  dove: string;
  /** l'elenco non si è letto: il motivo, al posto di «i salvataggi stanno in…» (revisione 44, PAG-4) */
  errore?: string | null;
  scegli: (p: Posto) => void;
  chiudi: () => void;
}) {
  // «automatico, quello di prima» e «ancora prima» ci sono solo quando tengono qualcosa: vuoti non direbbero niente
  const elenco = (posti ?? []).filter((p) => POSTI.includes(p.posto) || (modo === "carica" && (p.posto === "automatico" || p.presente)));
  const ordine = (p: Posto) => [...DA_PARTE, ...POSTI].indexOf(p.posto);
  const spento = (p: Posto) => modo === "carica" && (!p.presente || !p.leggibile);
  const ordinati = [...elenco].sort((a, b) => ordine(a) - ordine(b));
  // il fuoco va sul primo posto che si può scegliere, non sul primo dell'elenco. L'elenco arriva un attimo dopo il
  // pannello, che intanto l'ha messo su «chiudi»: F5 e Invio chiudevano, e non si era salvato niente (revisione 44, GIO-9)
  const primoUsabile = ordinati.findIndex((p) => !spento(p));
  const postiRef = useRef<HTMLDivElement>(null);
  const letti = posti !== null;
  useEffect(() => {
    const ora = document.activeElement;
    if (letti && (!ora || ora === document.body || ora.classList.contains("chiudi"))) postiRef.current?.querySelector<HTMLElement>("[data-primo]")?.focus({ preventScroll: true });
  }, [letti]);
  return (
    <Pannello forma={forma} titolo={modo === "salva" ? "Salva la partita" : "Carica una partita"} classe="salvataggi" piede={<Chiudi chiudi={chiudi} />} contenuto={posti}>
      {!posti ? (
        <p className="sotto">Lettura dei posti…</p>
      ) : (
        <div className="posti" ref={postiRef}>
          {ordinati.map((p, i) => {
            const vuoto = !p.presente;
            const disabilitato = spento(p);
            const r = p.riassunto;
            return (
              <button key={p.posto} type="button" className={`posto${vuoto ? " vuoto" : ""}${POSTI.includes(p.posto) ? "" : " automatico"}`} disabled={disabilitato} data-primo={i === primoUsabile ? "" : undefined} data-tocco="conferma" onClick={() => scegli(p)}>
                <span className="nome-posto">{nomeDelPosto(p.posto)}</span>
                {vuoto ? (
                  <span className="stanza-posto">vuoto</span>
                ) : !p.leggibile ? (
                  <span className="stanza-posto">illeggibile</span>
                ) : (
                  <>
                    <span className="stanza-posto">{r ? (r.nome_stanza ?? r.stanza).replace(/'/g, "’").replace(/^./, (x) => x.toUpperCase()) : "una partita"}</span>
                    <span className="dettagli-posto">
                      {/* una partita finita si salva come le altre, e il posto non lo diceva (revisione 44, GIO-11) */}
                      {r ? `Atto ${romano(r.atto)} · turno ${r.turno}${r.esito !== "in_corso" ? " · finita" : r.aria !== null ? ` · aria ${r.aria}` : ""}` : ""}
                    </span>
                    <span className="data-posto">{quando(p.creato)}</span>
                  </>
                )}
              </button>
            );
          })}
        </div>
      )}
      {errore ? (
        <p className="dove grave" role="alert">
          Non riesco a leggere i salvataggi: {errore}
        </p>
      ) : (
        <p className="dove">I salvataggi stanno in {dove}.</p>
      )}
    </Pannello>
  );
}

// ----------------------------------------------------------------------------
//  Le opzioni
// ----------------------------------------------------------------------------
type SchedaOpzioni = "gioco" | "grafica" | "audio";
const SCHEDE_OPZIONI: readonly [SchedaOpzioni, string][] = [["gioco", "Gioco"], ["grafica", "Grafica"], ["audio", "Audio"]];

/** Che cosa fa ogni livello della grafica, in una riga. */
const SPIEGA_QUALITA: Record<Qualita, string> = {
  piena: "Tutto acceso: la grana che si muove, le vene vive, la luce della stanza, il segnale sui fili, i riflessi del casco, la sfocatura dietro i pannelli, le apparizioni, la pellicola delle cinematiche.",
  leggera: "Per i computer meno potenti: la grana ferma, niente luce della stanza né sfocatura; il resto acceso, anche la pellicola delle cinematiche.",
  essenziale: "Il minimo: niente grana, vene ferme, niente luci, segnali, riflessi, sfocature, apparizioni e pellicola. Restano i colori e le forme.",
};

export function PannelloOpzioni({ forma, opzioni, cambia, chiudi }: { forma: Forma; opzioni: Opzioni; cambia: (c: Partial<Opzioni>) => void; chiudi: () => void }) {
  const [scheda, setScheda] = useState<SchedaOpzioni>("gioco");
  const schedeRef = useRef<HTMLDivElement>(null);
  // il foglio scorre da solo, sotto le schede e sopra il piede: «chiudi» resta sempre in vista
  // (revisione 25, M2); la sfumatura e «continua ↓» dicono che c'è altro, come nella lamina
  const foglioRef = useRef<HTMLDivElement>(null);
  const [altro, setAltro] = useState({ sopra: false, sotto: false });
  const misura = useCallback(() => {
    const f = foglioRef.current;
    if (!f) return;
    const sopra = f.scrollTop > 4;
    const sotto = f.scrollHeight - f.scrollTop - f.clientHeight > 4;
    setAltro((a) => (a.sopra === sopra && a.sotto === sotto ? a : { sopra, sotto }));
  }, []);
  useLayoutEffect(() => {
    const f = foglioRef.current;
    if (!f) return;
    f.scrollTop = 0;
    misura();
    const o = new ResizeObserver(misura);
    o.observe(f);
    return () => o.disconnect();
  }, [scheda, misura]);
  // un'opzione che cambia il testo (il carattere, il corpo) cambia anche quanto è lungo il foglio
  useLayoutEffect(misura, [opzioni, misura]);
  const riga = <K extends keyof Opzioni>(nome: string, chiave: K, valori: [Opzioni[K], string][], spiega?: string) => (
    <div className="opzione" role="group" aria-label={nome}>
      <span className="nome-opzione">{nome}</span>
      <span className="valori">
        {valori.map(([v, etichetta]) => (
          <button key={String(v)} type="button" aria-pressed={opzioni[chiave] === v} onClick={() => cambia({ [chiave]: v } as Partial<Opzioni>)}>
            {etichetta}
          </button>
        ))}
      </span>
      {spiega && <span className="spiega">{spiega}</span>}
    </div>
  );
  // un volume: un cursore da 0 a 100, come un mixer; si muove anche con le frecce
  const cursore = (nome: string, chiave: "volume" | "volumeEffetti" | "volumeInterfaccia" | "volumeMusica" | "volumeParlato", spiega?: string) => {
    const valore = Math.round(opzioni[chiave] * 100);
    return (
      <div className="opzione" role="group" aria-label={nome}>
        <span className="nome-opzione">{nome}</span>
        <span className="cursore">
          <input
            type="range"
            min={0}
            max={100}
            step={5}
            value={valore}
            aria-label={nome}
            aria-valuetext={valore === 0 ? "spento" : `${valore}%`}
            style={{ "--riempimento": `${valore}%` } as React.CSSProperties}
            onChange={(e) => cambia({ [chiave]: Number(e.target.value) / 100 } as Partial<Opzioni>)}
          />
          <output>{valore === 0 ? "spento" : `${valore}%`}</output>
        </span>
        {spiega && <span className="spiega">{spiega}</span>}
      </div>
    );
  };
  // le schede (ARIA tabs): le frecce passano da una all'altra, come nel diario
  const frecce = (e: React.KeyboardEvent) => {
    const i = SCHEDE_OPZIONI.findIndex(([id]) => id === scheda);
    const n = SCHEDE_OPZIONI.length;
    const j = e.key === "ArrowRight" ? (i + 1) % n : e.key === "ArrowLeft" ? (i - 1 + n) % n : e.key === "Home" ? 0 : e.key === "End" ? n - 1 : -1;
    if (j < 0) return;
    e.preventDefault();
    setScheda(SCHEDE_OPZIONI[j][0]);
    requestAnimationFrame(() => schedeRef.current?.querySelector<HTMLElement>(`[data-scheda="${SCHEDE_OPZIONI[j][0]}"]`)?.focus());
  };
  return (
    <Pannello forma={forma} titolo="Opzioni" classe="opzioni">
      <div className="opzioni-schede" role="tablist" aria-label="Pagine delle opzioni" ref={schedeRef} onKeyDown={frecce}>
        {SCHEDE_OPZIONI.map(([id, titolo]) => (
          <button
            key={id}
            type="button"
            role="tab"
            id={`opzioni-${id}`}
            data-scheda={id}
            aria-selected={id === scheda}
            aria-controls="opzioni-foglio"
            tabIndex={id === scheda ? 0 : -1}
            onClick={() => setScheda(id)}
          >
            {titolo}
          </button>
        ))}
      </div>
      <div
        id="opzioni-foglio"
        className={`opzioni-foglio${altro.sopra ? " altro-sopra" : ""}${altro.sotto ? " altro-sotto" : ""}`}
        role="tabpanel"
        aria-labelledby={`opzioni-${scheda}`}
        ref={foglioRef}
        onScroll={misura}
      >
        {scheda === "gioco" && (
          <>
            {riga("Movimento", "movimento", [["sistema", "come il sistema"], ["ridotto", "ridotto"], ["pieno", "pieno"]], "Ridotto: il tremito, il respiro dei bordi e le venature si fermano; restano i colori.")}
            {riga("Rivelazione del testo", "rivelazione", [[true, "a righe"], [false, "tutto subito"]])}
            {riga("Carattere", "carattere", [["newsreader", "Newsreader"], ["atkinson", "Atkinson Hyperlegible"]])}
            {riga("Testo", "testoGrande", [[false, "normale"], [true, "grande"]])}
            {riga("Schermo intero", "schermoIntero", [[true, "sì"], [false, "no, in una finestra"]], "Si cambia anche con F11.")}
            {riga("Aggiornamenti", "cercaAggiornamenti", [[true, "cercali all’avvio"], [false, "no"]], "All’avvio il gioco chiede a GitHub se è uscita una versione nuova; non manda niente di tuo. Dal menu si può cercare a mano.")}
            {riga("Comandi", "comandi", [["pulsanti", "con i pulsanti"], ["scritti", "scritti"]], "Con i pulsanti si sceglie toccando le cose. Scritti, il gioco è un’avventura testuale pura: si scrive ogni comando, con tutti i verbi, e i pulsanti spariscono.")}
            {riga("Nomi toccabili nel testo", "nomiToccabili", [[true, "sì"], [false, "no"]], "Toccare un nome nella descrizione apre il menu di quella cosa.")}
          </>
        )}
        {scheda === "grafica" && (
          <>
            {(() => {
              // il livello: tre scelte di effetti; se gli effetti sono scelti uno per uno, nessuno è premuto
              const q = qualitaDi(opzioni);
              return (
                <div className="opzione" role="group" aria-label="Qualità degli effetti">
                  <span className="nome-opzione">Qualità degli effetti</span>
                  <span className="valori">
                    {(Object.keys(QUALITA) as Qualita[]).map((x) => (
                      <button key={x} type="button" aria-pressed={q === x} onClick={() => cambia(QUALITA[x])}>
                        {x}
                      </button>
                    ))}
                  </span>
                  <span className="spiega">{q ? SPIEGA_QUALITA[q] : "Gli effetti sono scelti uno per uno, qui sotto."} Il movimento ridotto, nella scheda Gioco, li ferma tutti.</span>
                </div>
              );
            })()}
            {riga("Grana", "grana", [["mossa", "mossa"], ["ferma", "ferma"], ["no", "niente"]], "La grana del monitor di bordo, sulla Santa Maria, e del sensore del visore, nel relitto. Ferma costa quasi niente.")}
            {riga("Vene della membrana", "veneVive", [[true, "vive"], [false, "ferme"]], "Vive: crescono dai bordi, si accendono, una luce le percorre. Ferme: disegnate una volta.")}
            {riga("Luce della stanza", "luceStanza", [[true, "sì"], [false, "no"]], "Dietro il testo, lentissima: l’alone della membrana, il riverbero caldo del reattore.")}
            {riga("Segnale sui fili", "segnaleFili", [[true, "sì"], [false, "no"]], "Ogni tanto una luce corre lungo il filo delle azioni.")}
            {riga("Riflessi sul vetro", "riflessi", [[true, "sì"], [false, "no"]], "Con la tuta: il riflesso del casco, e il fiato che appanna il vetro quando l’aria è poca.")}
            {riga("Sfocatura dietro i pannelli", "sfocatura", [[true, "sì"], [false, "no"]], "Con un pannello aperto, come questo, il gioco dietro si sfoca.")}
            {riga("Apparizioni", "apparizioni", [[true, "sì"], [false, "no"]], "I momenti della storia che hanno un’animazione loro, lenta: durano da pochi secondi a una ventina, e un clic li salta. Senza, tutto compare subito.")}
            {riga("Pellicola delle cinematiche", "pellicola", [[true, "sì"], [false, "no"]], "L’apertura e i finali come un film proiettato: il colore della pellicola, la luce che respira appena, ogni tanto un granello di polvere o un graffio. Senza, l’immagine com’è.")}
          </>
        )}
        {scheda === "audio" && (
          <>
            {cursore("Volume generale", "volume", "Alza o abbassa tutto insieme.")}
            {cursore("Effetti", "volumeEffetti", "Il suono del mondo: le stanze, le macchine, l’aria, il fiato, i passi, gli attrezzi, il Sintonizzatore, il brusio.")}
            {cursore("Interfaccia", "volumeInterfaccia", "Il tocco dei pulsanti.")}
            {cursore("Musica", "volumeMusica", "Il menu, la soglia degli atti, l’Anziano, la fine.")}
            {cursore("Parlato", "volumeParlato", "Le voci registrate: William, le voci della nave, l’Anziano, Yusuf, la tuta.")}
            {riga("Voce di William", "voceWilliam", [[true, "recitata"], [false, "nessuna"]], "Recitata: Leonardo Tomassetti legge il racconto mentre compare, e le risposte dei dialoghi quando ti fermi sopra. Tace quando vai avanti; «ridici», in alto, o F2 lo fa ripetere. Le parti non ancora registrate restano scritte. Nessuna: tace anche nell’apertura e nei finali, e le sue parole si leggono.")}
            {riga("Sottotitoli delle cinematiche", "sottotitoli", [["no", "no"], ["parole", "le parole"], ["suoni", "parole e suoni"]], "Nell’apertura e nei finali, sulla fascia nera in basso: le parole di chi parla; con «parole e suoni» anche le didascalie dei suoni. Se il suono non c’è, o il volume è a zero, compaiono da sole.")}
            {riga("Suono", "mono", [[false, "stereo"], [true, "mono"]], "Mono: i due canali insieme, per chi sente da un orecchio solo.")}
            {riga("Dinamica", "dinamicaRidotta", [[false, "piena"], [true, "ridotta"]], "Ridotta: i suoni piccoli più alti e i grandi più bassi, per giocare piano o di notte.")}
            {riga("Suoni intensi", "suoniIntensiRidotti", [[false, "come sono"], [true, "ridotti"]], "Ridotti: meno bassi profondi, niente picchi, niente battito né fischio nell’anticamera.")}
          </>
        )}
      </div>
      <div className="piede-opzioni">
        <button type="button" className="chiudi" onClick={chiudi}>
          chiudi <span className="tasto">Esc</span>
        </button>
        {altro.sotto && (
          <button type="button" className="continua-opzioni" tabIndex={-1} aria-hidden="true" onClick={() => foglioRef.current?.scrollBy({ top: foglioRef.current.clientHeight * 0.8, behavior: "smooth" })}>
            continua ↓
          </button>
        )}
      </div>
    </Pannello>
  );
}

// ----------------------------------------------------------------------------
//  I tasti: come si gioca senza mouse (06, §6.2). Tutto quello che fa la
//  tastiera, scritto in un posto solo: lo schermo mostra i tasti delle uscite
//  e dei pannelli, ma non Tab, Invio e le frecce nel fiore (14, §15).
// ----------------------------------------------------------------------------
const NOMI_DEI_TASTI: Readonly<Record<string, string>> = { "↑": "freccia su", "↓": "freccia giù", "←": "freccia sinistra", "→": "freccia destra" };

const TASTI: readonly { gruppo: string; righe: readonly { tasti: readonly string[]; fa: string }[] }[] = [
  {
    gruppo: "Muoversi",
    righe: [
      { tasti: ["↑", "↓", "←", "→"], fa: "nord, sud, ovest, est" },
      { tasti: ["PgSu", "PgGiù"], fa: "su, giù" },
      { tasti: ["Inizio", "Fine"], fa: "dentro, fuori" },
      { tasti: ["7", "9", "1", "3"], fa: "dal tastierino, le diagonali: nordovest, nordest, sudovest, sudest" },
    ],
  },
  {
    gruppo: "Le cose",
    righe: [
      { tasti: ["Tab"], fa: "da una cosa all’altra (con Maiusc, all’indietro)" },
      { tasti: ["Invio"], fa: "apre il fiore della cosa; nel fiore, sceglie" },
      { tasti: ["←", "→"], fa: "nel fiore, da un petalo all’altro" },
      { tasti: ["Esc"], fa: "chiude il fiore, annulla «Usa con…», posa l’attrezzo" },
    ],
  },
  {
    gruppo: "Il testo e le voci",
    righe: [
      { tasti: ["Spazio"], fa: "completa il testo che sta comparendo" },
      { tasti: ["1–9"], fa: "le risposte, nel dialogo" },
      { tasti: ["F2"], fa: "ridice le voci: prima quella che hai interrotto, poi le ultime" },
      { tasti: ["S", "N"], fa: "sì e no, quando il gioco lo chiede" },
    ],
  },
  {
    gruppo: "La partita",
    righe: [
      { tasti: ["D"], fa: "il diario; le pagine con ← →" },
      { tasti: ["Esc"], fa: "la pausa" },
      ...(DEMO ? [] : [{ tasti: ["F5", "F9"], fa: "salva, carica" }]),
      { tasti: ["F11"], fa: "schermo intero, o in una finestra" },
    ],
  },
];

const TASTI_SCRITTI: typeof TASTI = [
  {
    gruppo: "La riga",
    righe: [
      { tasti: ["Invio"], fa: "dà il comando; a riga vuota completa il testo che sta comparendo" },
      { tasti: ["↑", "↓"], fa: "i comandi già dati" },
      { tasti: ["Esc"], fa: "svuota la riga; a riga vuota apre la pausa" },
      { tasti: ["Spazio"], fa: "come ogni lettera: scrive (e completa il testo che compare)" },
    ],
  },
  {
    gruppo: "Il dialogo e le domande",
    righe: [
      { tasti: ["1–9"], fa: "il numero della risposta, o le sue parole, poi Invio" },
      { tasti: ["F2"], fa: "ridice le voci: prima quella che hai interrotto, poi le ultime" },
      { tasti: ["sì", "no"], fa: "quando il gioco lo chiede" },
    ],
  },
  {
    gruppo: "Le parole dell'app",
    righe: [
      { tasti: ["SALVA", "CARICA"], fa: "i salvataggi (anche «salva 3»)" },
      { tasti: ["DIARIO"], fa: "il diario, la trascrizione" },
      { tasti: ["OPZIONI", "MENU", "TASTI"], fa: "le opzioni, la pausa, questa pagina" },
      { tasti: ["RICOMINCIA"], fa: "da capo, con una conferma" },
      { tasti: ["TITOLI"], fa: "a partita finita, i titoli di coda" },
      { tasti: ["AIUTO"], fa: "i verbi del gioco e le parole dell'app" },
    ],
  },
  {
    gruppo: "La partita",
    righe: [
      ...(DEMO ? [] : [{ tasti: ["F5", "F9"], fa: "salva, carica" }]),
      { tasti: ["F11"], fa: "schermo intero, o in una finestra" },
    ],
  },
];

export function PannelloTasti({ forma, chiudi, scritti = false }: { forma: Forma; chiudi: () => void; scritti?: boolean }) {
  const tabella = scritti ? TASTI_SCRITTI : TASTI;
  return (
    <Pannello forma={forma} titolo="Tasti" classe="tasti" piede={<Chiudi chiudi={chiudi} />}>
      <p className="sotto">{scritti ? "Si gioca scrivendo: le lettere, le cifre e lo spazio sono della riga." : "Tutto si fa anche senza mouse, e si può passare dall’uno all’altra quando si vuole."}</p>
      <div className="gruppi-tasti">
        {tabella.map((g) => (
          <section key={g.gruppo} className="gruppo-tasti" aria-label={g.gruppo}>
            <h3>{g.gruppo}</h3>
            <dl>
              {g.righe.map((r) => (
                <div key={r.tasti.join(" ") + r.fa} className="riga-tasti">
                  <dt>
                    {r.tasti.map((t) => (
                      <kbd key={t}>
                        {NOMI_DEI_TASTI[t] ? (
                          <>
                            <span aria-hidden="true">{t}</span>
                            <span className="solo-lettori">{NOMI_DEI_TASTI[t]}</span>
                          </>
                        ) : (
                          t
                        )}
                      </kbd>
                    ))}
                  </dt>
                  <dd>{r.fa}</dd>
                </div>
              ))}
            </dl>
          </section>
        ))}
      </div>
    </Pannello>
  );
}

// ----------------------------------------------------------------------------
//  L'avviso, in alto: resta il tempo di leggerlo; quello che conta resta finché
//  non lo si chiude (revisione 37, M5)
// ----------------------------------------------------------------------------
export interface AvvisoMostrato {
  testo: string;
  grave: boolean;
  /** resta finché chi gioca non lo chiude: la partita ricostruita, o diversa da come era stata salvata */
  resta: boolean;
}

export function Avviso({ testo, grave = false, chiudi }: { testo: string; grave?: boolean; chiudi?: () => void }) {
  return (
    <div className={`avviso${grave ? " grave" : ""}${chiudi ? " resta" : ""}`} role={grave ? "alert" : "status"}>
      <span>{testo}</span>
      {chiudi && (
        <button type="button" className="chiudi-avviso" onClick={chiudi}>
          ho capito
        </button>
      )}
    </div>
  );
}

export function useAvviso(): [AvvisoMostrato | null, (testo: string, grave?: boolean, resta?: boolean) => void, () => void] {
  const [avviso, setAvviso] = useState<AvvisoMostrato | null>(null);
  const conto = useRef({ timer: 0, quadro: 0 });
  const ferma = useCallback(() => {
    clearTimeout(conto.current.timer);
    cancelAnimationFrame(conto.current.quadro);
  }, []);
  const chiudi = useCallback(() => {
    ferma();
    setAvviso(null);
  }, [ferma]);
  const mostra = useCallback((testo: string, grave = false, resta = false) => {
    ferma();
    setAvviso({ testo, grave, resta });
    if (resta) return;
    // il tempo conta da quando la scritta è a schermo, cioè dal secondo quadro: riaprendo una partita su un computer lento il
    // primo disegno durava più di lei, e «Partita caricata…» se ne andava senza che nessuno l'avesse vista
    const c = conto.current;
    c.quadro = requestAnimationFrame(() => {
      c.quadro = requestAnimationFrame(() => {
        c.timer = window.setTimeout(() => setAvviso(null), durataAvviso(testo, grave));
      });
    });
  }, [ferma]);
  useEffect(() => ferma, [ferma]);
  return [avviso, mostra, chiudi];
}
