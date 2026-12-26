// ============================================================================
//  I salvataggi (06-app-desktop.md, §4.6; 12-fase-2-ponte-e-modello.md, §6).
//  Sei posti più uno automatico a ogni cambio di stanza. Il testo lo fa il
//  ponte (rel_salva), lo scrive il processo Tauri in Documenti/Il Relitto
//  Silente (src-tauri/src/salvataggi.rs). Nel browser dello sviluppo i posti
//  stanno nel localStorage, con lo stesso formato: la pagina non cambia.
//  Il posto automatico non butta una partita andata più avanti di quella che
//  arriva: tiene da parte le ultime due, «automatico, quello di prima» e
//  «automatico, ancora prima» (revisione 44, PAG-2). Lo fa chi scrive:
//  salvataggi.rs, e qui daParte.ts.
// ============================================================================
import { comando, dentroTauri } from "../lib/tauri.ts";
import { MESI } from "../lib/italiano.ts";
import type { Salvataggio } from "../motore/tipi";
import { DA_TENERE, daParte } from "./daParte.ts";

export type IdPosto = "1" | "2" | "3" | "4" | "5" | "6" | "automatico" | "prima" | "prima2";
export const POSTI: readonly IdPosto[] = ["1", "2", "3", "4", "5", "6"];

/** Le ultime due partite diverse che il posto automatico ha lasciato. */
export const DA_PARTE: readonly IdPosto[] = ["prima", "prima2"];
const NOMI: Partial<Record<IdPosto, string>> = { automatico: "automatico", prima: "automatico, quello di prima", prima2: "automatico, ancora prima" };

/** Come si chiama un posto, a schermo e nei messaggi. */
export const nomeDelPosto = (p: IdPosto): string => NOMI[p] ?? `posto ${p}`;

export interface Posto {
  posto: IdPosto;
  presente: boolean;
  /** il riassunto che il file porta: per mostrare il posto senza rigiocare */
  riassunto: Salvataggio["riassunto"] | null;
  creato: string | null;
  gioco: string | null;
  /** il file c'è ma non si legge */
  leggibile: boolean;
}

/** «Caricare il posto 3?» */
export const domandaDiCarica = (p: IdPosto): string => (POSTI.includes(p) ? `Caricare il posto ${p}?` : p === "automatico" ? "Caricare il posto automatico?" : "Riprendere la partita che era da parte?");

/** Che cosa succede alla partita di adesso, con queste mosse, cominciandone un'altra: resta nel posto da cui viene, o la
 *  tiene da parte il posto automatico; una di pochissime mosse no. */
export const sorteDellaPartita = (mosse: number): string =>
  mosse >= DA_TENERE
    ? "La partita di adesso non si perde: la ritrovi in «Carica»."
    : "La partita di adesso ha pochissime mosse, e non si tiene da parte: se ti serve, prima salvala.";

/** Il riassunto di un salvataggio, ripulito: è quello che il menu e i pannelli mostrano senza rigiocare, e viene da un
 *  file che può essere di un altro, corretto a mano, rovinato. Un numero al posto del nome della stanza lasciava lo schermo
 *  nero a ogni avvio (revisione 44, SIC-3 e PAG-3). Se manca quello che serve, niente riassunto: il posto dice «posto 1». */
export function ripulisciRiassunto(dati: unknown): Posto["riassunto"] {
  if (typeof dati !== "object" || dati === null) return null;
  const r = dati as Record<string, unknown>;
  const testo = (x: unknown) => (typeof x === "string" && x.trim() ? x.slice(0, 80) : null);
  const numero = (x: unknown) => (typeof x === "number" && Number.isFinite(x) ? Math.max(0, Math.min(99999, Math.round(x))) : null);
  const stanza = testo(r.stanza) ?? testo(r.nome_stanza);
  const atto = numero(r.atto), turno = numero(r.turno);
  if (stanza === null || atto === null || turno === null) return null;
  return {
    stanza,
    nome_stanza: testo(r.nome_stanza),
    atto: Math.max(1, Math.min(5, atto)),
    titolo_atto: testo(r.titolo_atto) ?? "",
    turno,
    aria: numero(r.aria),
    esito: testo(r.esito) ?? "in_corso",
  };
}

const ripulito = (p: Posto): Posto => ({
  ...p,
  riassunto: ripulisciRiassunto(p.riassunto),
  creato: typeof p.creato === "string" ? p.creato : null,
  gioco: typeof p.gioco === "string" ? p.gioco : null,
});

export interface Archivio {
  elenco(): Promise<Posto[]>;
  scrivi(posto: IdPosto, testo: string): Promise<void>;
  leggi(posto: IdPosto): Promise<string>;
  /** dove stanno, per dirlo a chi gioca */
  dove(): Promise<string>;
  /** l'ultimo turno, tenuto in memoria dal processo: se il gioco finisce senza che la pagina lo sappia (Windows che si
   *  spegne, la pagina bloccata) lo scrive lui (revisione 44, DAT-6). `null`: non c'è niente da salvare */
  tieni(testo: string | null): void;
}

const archivioTauri: Archivio = {
  elenco: async () => (await comando<Posto[]>("salvataggi_elenco")).map(ripulito),
  scrivi: (posto, testo) => comando<void>("salvataggio_scrivi", { posto, testo }),
  leggi: (posto) => comando<string>("salvataggio_leggi", { posto }),
  dove: () => comando<string>("salvataggi_cartella"),
  tieni: (testo) => void comando<void>("salvataggio_tieni", { testo }).catch(() => undefined),
};

const CHIAVE = (posto: IdPosto) => `relitto.salvataggio.${posto}`;

const archivioDelBrowser: Archivio = {
  async elenco() {
    return ([...POSTI, "automatico", ...DA_PARTE] as IdPosto[]).map((posto) => {
      // se la memoria del browser non risponde l'errore passa a chi chiede, come dal disco nel gioco
      const testo = localStorage.getItem(CHIAVE(posto));
      if (testo === null) return { posto, presente: false, riassunto: null, creato: null, gioco: null, leggibile: true };
      try {
        const v = JSON.parse(testo) as Salvataggio;
        return ripulito({ posto, presente: true, riassunto: v.riassunto ?? null, creato: v.creato ?? null, gioco: v.gioco ?? null, leggibile: true });
      } catch {
        return { posto, presente: true, riassunto: null, creato: null, gioco: null, leggibile: false };
      }
    });
  },
  async scrivi(posto, testo) {
    if (posto === "automatico") {
      const prima = DA_PARTE.map((p) => localStorage.getItem(CHIAVE(p))).filter((x) => x !== null);
      const dopo = daParte(localStorage.getItem(CHIAVE("automatico")), prima, testo);
      DA_PARTE.forEach((p, k) => (dopo[k] === undefined ? localStorage.removeItem(CHIAVE(p)) : localStorage.setItem(CHIAVE(p), dopo[k])));
    }
    localStorage.setItem(CHIAVE(posto), testo);
  },
  async leggi(posto) {
    const t = localStorage.getItem(CHIAVE(posto));
    if (t === null) throw new Error("il posto è vuoto");
    return t;
  },
  async dove() {
    return "la memoria del browser (sviluppo)";
  },
  tieni() {},
};

export const archivio = (): Archivio => (dentroTauri() ? archivioTauri : archivioDelBrowser);

/** «14 ottobre, 21:40»: la data di un salvataggio, all'italiana. */
export function quando(iso: string | null): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const ore = `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
  return `${d.getDate()} ${MESI[d.getMonth()]}, ${ore}`;
}
