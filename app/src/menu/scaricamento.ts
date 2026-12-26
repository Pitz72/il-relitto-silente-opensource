// ============================================================================
//  Uno scaricamento per volta (revisione 44, PAG-10). Il plugin di Tauri non sa
//  fermarne uno cominciato: «Annulla» smette soltanto di aspettarlo, e lui va
//  avanti fino in fondo. Qui lo si tiene: chi ci ripensa mentre scende riprende
//  quello, invece di cominciarne un altro accanto; se finisce senza che nessuno
//  lo aspetti, la memoria del pacchetto (quasi settanta megabyte) torna libera.
//  A parte, senza Tauri, perché le prove lo leggano (prove/pannelli.test.ts).
// ============================================================================
import { ANNULLATO, sorveglia, type Avanzamento, type Segnale } from "./avanzamento.ts";

/** Che cosa racconta il plugin mentre scarica. */
export type EventoDiScarico = { event: "Started"; data: { contentLength?: number } } | { event: "Progress"; data: { chunkLength: number } } | { event: "Finished" };

/** Il pacchetto di una versione: quello che serve della classe `Update` del plugin. */
export interface Pacchetto {
  readonly version: string;
  download(dice: (ev: EventoDiScarico) => void): Promise<void>;
  install(): Promise<void>;
  close(): Promise<void>;
}

interface Scaricamento {
  pacchetto: Pacchetto;
  scarico: Promise<void>;
  scaricati: number;
  totale: number | null;
  /** quando è arrivato l'ultimo pezzo: se la rete cade in silenzio, non ne arrivano più */
  ultimoPezzo: number;
  finito: boolean;
  /** la barra di chi lo aspetta; null se chi gioca ha annullato */
  avanza: ((a: Avanzamento) => void) | null;
}

/** Uno scaricamento lasciato si riprende se sta ancora scendendo: se l'ultimo pezzo è arrivato da meno di così (ms). */
const VIVO = 10_000;

let aperto: Scaricamento | null = null;

function lascia(s: Scaricamento): void {
  if (aperto === s) aperto = null;
  void s.pacchetto.close().catch(() => undefined);
}

function comincia(pacchetto: Pacchetto): Scaricamento {
  const s: Scaricamento = { pacchetto, scarico: Promise.resolve(), scaricati: 0, totale: null, ultimoPezzo: performance.now(), finito: false, avanza: null };
  let detto = 0;
  s.scarico = pacchetto.download((ev) => {
    s.ultimoPezzo = performance.now();
    if (ev.event === "Finished") return;
    if (ev.event === "Started") s.totale = ev.data.contentLength ?? null;
    else {
      s.scaricati += ev.data.chunkLength;
      // i pezzi sono di pochi kB: alla pagina se ne dice al più uno ogni decimo di secondo
      if (s.ultimoPezzo - detto <= 100) return;
      detto = s.ultimoPezzo;
    }
    s.avanza?.({ fase: "scarica", scaricati: s.scaricati, totale: s.totale });
  });
  const fine = () => {
    s.finito = true;
    if (!s.avanza) lascia(s);
  };
  s.scarico.then(fine, fine);
  return (aperto = s);
}

/** Scarica un pacchetto dicendo quanto ha fatto, e dà quello da installare. Se la stessa versione sta già scendendo (l'ha
 *  lasciata un «Annulla»), riprende quella da dov'è. Annullato, fermo o caduto, solleva l'errore di `sorveglia`. */
export async function scarica(pacchetto: Pacchetto, avanza: (a: Avanzamento) => void, segnale: Segnale): Promise<Pacchetto> {
  const lasciato = aperto && aperto.pacchetto.version === pacchetto.version && !aperto.avanza && performance.now() - aperto.ultimoPezzo < VIVO ? aperto : null;
  const s = lasciato ?? comincia(pacchetto);
  s.avanza = avanza;
  if (lasciato) {
    void pacchetto.close().catch(() => undefined);
    avanza({ fase: "scarica", scaricati: s.scaricati, totale: s.totale });
  }
  try {
    await sorveglia(s.scarico, () => s.ultimoPezzo, segnale);
  } catch (e) {
    s.avanza = null;
    // annullato mentre scende: va avanti da solo, e si chiude in fondo
    if (s.finito || !(e instanceof Error && e.message === ANNULLATO)) lascia(s);
    throw e;
  }
  return s.pacchetto;
}
