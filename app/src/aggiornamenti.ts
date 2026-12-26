// ============================================================================
//  L'aggiornamento automatico (documento 06, fase 9; sviluppo/VERSIONI.md §2.1 e §9).
//  Le release del remake su GitHub portano un latest.json e i pacchetti firmati; il flusso
//  canale.yml copia il latest.json di ogni versione pubblicata nella release fissa
//  «aggiornamenti», che l'app legge (non la «Latest» di GitHub: revisione 25, G3). L'app
//  confronta la sua versione con quella e, se c'è di meglio, lo dice a chi gioca, che
//  decide. La firma si verifica con la chiave pubblica di tauri.conf.json: un pacchetto
//  non firmato dall'autore non si installa. Mentre scarica racconta quanto ha fatto
//  (menu/Aggiornamento.tsx: la barra, nota dell'autore del 19 ottobre 2026). Fuori da
//  Tauri (il browser dello sviluppo) non c'è niente da cercare; con
//  ?aggiornamento-finto, solo nello sviluppo, si finge un aggiornamento per vedere la barra.
// ============================================================================
import { dentroTauri } from "./lib/tauri";
import { ANNULLATO, TETTO_CONTROLLO, type Avanzamento, type Segnale } from "./menu/avanzamento";
import { scarica } from "./menu/scaricamento";

export { ANNULLATO, FERMO, type Segnale } from "./menu/avanzamento";

/** Lo sviluppo, con ?aggiornamento-finto: un aggiornamento finto, per vedere il pannello. */
export const FINTO = import.meta.env.DEV && new URLSearchParams(location.search).has("aggiornamento-finto");

export type Esito =
  | { tipo: "nuova"; versione: string; note: string; installa: (avanza?: (a: Avanzamento) => void, segnale?: Segnale) => Promise<void> }
  | { tipo: "aggiornato" }
  /** la rete c'è, ma il canale non ha dato un latest.json buono: un guasto suo. Si diceva «non c'è ancora una versione da
   *  scaricare», che era vero solo prima della prima beta (revisione 44, PAG-11) */
  | { tipo: "muto" }
  | { tipo: "errore"; testo: string };

/** Che cosa dice il plugin quando nessun indirizzo risponde 200: un 404, un guasto di GitHub. */
const MUTO = /valid release JSON/i;

/** Un pacchetto con la firma sbagliata (la chiave pubblica di tauri.conf.json non lo riconosce). */
export const FIRMA = /signature|minisign/i;

/** Cerca una versione nuova. Non installa niente: restituisce come farlo. */
export async function cercaAggiornamento(): Promise<Esito> {
  if (FINTO) return finto();
  if (!dentroTauri()) return { tipo: "errore", testo: "L'aggiornamento c'è solo nell'app installata." };
  try {
    const { check } = await import("@tauri-apps/plugin-updater");
    const u = await check({ timeout: TETTO_CONTROLLO });
    if (!u) return { tipo: "aggiornato" };
    return {
      tipo: "nuova",
      versione: u.version,
      note: u.body ?? "",
      installa: async (avanza = () => undefined, segnale = { annullato: false }) => {
        // prima si scarica, poi si installa: fra l'uno e l'altro si guarda se chi gioca ha annullato
        const pronto = await scarica(u, avanza, segnale);
        avanza({ fase: "installa" });
        await pronto.install();
        const { relaunch } = await import("@tauri-apps/plugin-process");
        await relaunch();
      },
    };
  } catch (e) {
    const testo = e instanceof Error ? e.message : String(e);
    if (MUTO.test(testo)) return { tipo: "muto" };
    return { tipo: "errore", testo };
  }
}

/** Solo nello sviluppo: le novità della prossima versione, 44 MB in otto secondi, poi «Installo», e basta. */
function finto(): Esito {
  return {
    tipo: "nuova",
    versione: "9.9.9-finta",
    // il corpo della release della prossima versione; con &intere tutte le righe, per vedere un elenco che scorre
    note: new URLSearchParams(location.search).has("intere") ? __NOVITA__.prossima.map((r) => `- ${r}`).join("\n") : __NOVITA__.corpo,
    installa: async (avanza, segnale = { annullato: false }) => {
      const totale = 44 * 1024 * 1024;
      avanza?.({ fase: "scarica", scaricati: 0, totale });
      // con &fermo lo scaricamento finto si ferma a metà, per vedere l'«Annulla»
      const fermo = new URLSearchParams(location.search).has("fermo");
      for (let k = 1; k <= 80; k++) {
        await new Promise((r) => setTimeout(r, 100));
        if (segnale.annullato) throw new Error(ANNULLATO);
        if (fermo && k === 40) await new Promise<void>((_, no) => setInterval(() => segnale.annullato && no(new Error(ANNULLATO)), 200));
        avanza?.({ fase: "scarica", scaricati: (totale * k) / 80, totale });
      }
      avanza?.({ fase: "installa" });
      await new Promise(() => undefined);
    },
  };
}
