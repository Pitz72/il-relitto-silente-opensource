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
import { ANNULLATO, sorveglia, TETTO_CONTROLLO, type Avanzamento, type Segnale } from "./menu/avanzamento";

export { ANNULLATO, FERMO, type Segnale } from "./menu/avanzamento";

/** Lo sviluppo, con ?aggiornamento-finto: un aggiornamento finto, per vedere il pannello. */
export const FINTO = import.meta.env.DEV && new URLSearchParams(location.search).has("aggiornamento-finto");

export type Esito =
  | { tipo: "nuova"; versione: string; note: string; installa: (avanza?: (a: Avanzamento) => void, segnale?: Segnale) => Promise<void> }
  | { tipo: "aggiornato" }
  /** il canale risponde ma non ha ancora un latest.json: nessuna versione pubblicata */
  | { tipo: "nessuna" }
  | { tipo: "errore"; testo: string };

/** Il canale c'è ma non ha niente (il plugin, quando nessun indirizzo risponde 200: un 404). */
const NESSUNA = /valid release JSON/i;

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
      installa: async (avanza, segnale = { annullato: false }) => {
        // l'avanzamento arriva a pezzi di pochi kB: alla pagina se ne dice al più uno ogni decimo di secondo
        let totale: number | null = null;
        let scaricati = 0;
        let ultimo = 0;
        // quando è arrivato l'ultimo pezzo: se la rete cade in silenzio, non ne arrivano più
        let ultimoPezzo = performance.now();
        // prima si scarica, poi si installa: fra l'uno e l'altro si guarda se chi gioca ha annullato
        const scarico = u.download((ev) => {
          ultimoPezzo = performance.now();
          if (ev.event === "Started") {
            totale = ev.data.contentLength ?? null;
            avanza?.({ fase: "scarica", scaricati: 0, totale });
          } else if (ev.event === "Progress") {
            scaricati += ev.data.chunkLength;
            const ora = performance.now();
            if (ora - ultimo > 100) {
              ultimo = ora;
              avanza?.({ fase: "scarica", scaricati, totale });
            }
          }
        });
        try {
          await sorveglia(scarico, () => ultimoPezzo, segnale);
        } catch (e) {
          // lo scaricamento lasciato a metà non deve più installare niente
          void scarico.catch(() => undefined);
          void u.close().catch(() => undefined);
          throw e;
        }
        avanza?.({ fase: "installa" });
        await u.install();
        const { relaunch } = await import("@tauri-apps/plugin-process");
        await relaunch();
      },
    };
  } catch (e) {
    const testo = e instanceof Error ? e.message : String(e);
    if (NESSUNA.test(testo)) return { tipo: "nessuna" };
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
