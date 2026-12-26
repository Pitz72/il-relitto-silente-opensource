// ============================================================================
//  Salvare uscendo (revisione 25, M6). Il salvataggio automatico scatta a ogni
//  cambio di stanza; quello che si fa dentro una stanza si perdeva chiudendo la
//  finestra, con «Esci» o con Alt+F4. Uscendo, la partita in corso (se c'è, e
//  non è finita) va nel posto automatico, da cui «Continua» la riprende.
//  La partita vive nel motore, non in una schermata: si salva anche dal menu.
//  Revisione 44: chi apre un salvataggio vecchio, guarda ed esce non ci scrive
//  sopra niente, perché non ha giocato niente (PAG-2); e chi chiama sa se la
//  partita si è scritta, se non c'era niente da scrivere o se non ci si è
//  riusciti: prima le ultime due erano la stessa risposta, e un disco che non
//  scrive faceva perdere la partita senza una parola (PAG-4).
// ============================================================================
import { motoreSePronto } from "../motore/condiviso";
import type { Salvataggio } from "../motore/tipi";
import { archivio } from "./salvataggi";
import { DEMO } from "../demo";

const VERSIONE = __VERSIONE__;

/** Quanto si aspetta il salvataggio prima di dire che non riesce: chi esce non deve restare bloccato. */
const PAZIENZA = 2000;

export type Uscita = { esito: "scritta" } | { esito: "niente" } | { esito: "no"; motivo: string };

/** La strada della partita come stava l'ultima volta che è stata scritta o caricata. */
let ultima: string | null = null;

const stradaDi = (s: Salvataggio) => JSON.stringify([s.seme, s.partita?.comandi ?? null]);

/** La partita com'è in questo salvataggio è al sicuro: l'ha appena scritta il gioco, o è appena stata caricata da lì. */
export function segnaAlSicuro(testo: string): void {
  try {
    ultima = stradaDi(JSON.parse(testo) as Salvataggio);
  } catch {
    ultima = null;
  }
}

/** Il testo della partita in corso, se c'è qualcosa da salvare che non è già al sicuro. */
export function daSalvare(): string | null {
  // la demo dell'atto I non salva (documento 42): nel suo menu non c'è niente da riprendere
  if (DEMO) return null;
  const m = motoreSePronto();
  if (!m) return null;
  const testo = m.salva(`${VERSIONE.gioco} · ${VERSIONE.commit}`, new Date().toISOString());
  const s = JSON.parse(testo) as Salvataggio;
  // niente da salvare: una partita finita, nessun comando giocato (anche la partita di prova che il motore fa all'avvio,
  // per misurarsi, ha il turno 0), o quella appena caricata
  if (s.riassunto?.esito !== "in_corso" || !s.riassunto.turno || stradaDi(s) === ultima) return null;
  return testo;
}

/** Quante mosse ha la partita nel motore. */
export function mosseGiocate(): number {
  const m = motoreSePronto();
  const comandi = m ? (JSON.parse(m.salva()) as Salvataggio).partita?.comandi : null;
  return Array.isArray(comandi) ? comandi.length : 0;
}

/** Scrive la partita in corso nel posto automatico, se c'è qualcosa da scrivere. Mai un errore: lo dice nell'esito. */
export async function salvaUscendo(): Promise<Uscita> {
  try {
    const testo = daSalvare();
    if (testo === null) return { esito: "niente" };
    const scritta = archivio()
      .scrivi("automatico", testo)
      .then((): Uscita => (segnaAlSicuro(testo), { esito: "scritta" }))
      .catch((e: unknown): Uscita => ({ esito: "no", motivo: String(e instanceof Error ? e.message : e) }));
    return await Promise.race([scritta, new Promise<Uscita>((fatto) => setTimeout(() => fatto({ esito: "no", motivo: "il disco non risponde" }), PAZIENZA))]);
  } catch (e) {
    return { esito: "no", motivo: String(e instanceof Error ? e.message : e) };
  }
}
