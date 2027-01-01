// ============================================================================
//  Il filo dal gioco al suono (06, §9.1; bibbia sonora, §10). A ogni turno il
//  gioco manda al motore audio in Rust gli stati e gli eventi del suono così come
//  li calcola il ponte (`turno.suono`): è la regia del motore che decide che cosa
//  suonare. Il mondo sonoro parte con la partita, si abbassa nella pausa e tace
//  tornando al menu. Fuori da Tauri (il browser dello sviluppo) tutto tace.
// ============================================================================
import { comando, dentroTauri, type ComandoMondo, type IstantaneaMondo, type MixMondo } from "../lib/tauri";
import type { Turno } from "../motore/tipi";
import type { Opzioni } from "../stile/opzioni";
import type { Gesto } from "./tocco";
import { leggiLivelli } from "./livelli";

let avviato: Promise<unknown> | null = null;

async function manda(c: ComandoMondo): Promise<void> {
  if (!dentroTauri() || !avviato) return;
  await avviato;
  try {
    await comando("audio_mondo", { comando: c });
  } catch {
    /* il motore audio non c'è (nessun dispositivo): il gioco va avanti muto */
  }
}

/** Avvia un mondo sonoro nuovo per la partita (il vecchio sfuma). Muto nelle prove. */
export function avviaSuono(muto = false): void {
  if (!dentroTauri()) return;
  avviato = comando("audio_mondo_avvia").catch(() => null);
  // il mix d'autore che la console di regia ha lasciato (se non ha toccato niente, quello del file)
  void manda({ tipo: "livelli", valore: leggiLivelli() });
  if (muto) void manda({ tipo: "volume", valore: -120 });
}

/** Il turno, come lo manda il ponte. */
export const suonaTurno = (t: Turno) => manda({ tipo: "turno", valore: t.suono });

/** La pausa, il diario, i pannelli: il mondo si abbassa, non si ferma. */
export const pausaSuono = (si: boolean) => manda({ tipo: "pausa", valore: si });

/** Tornando al menu il mondo tace: una stanza vuota lo fa sfumare. */
export const taciSuono = () => manda({ tipo: "turno", valore: { stati: { stanza: "", esito: "in_corso" }, eventi: [] } });

/** Il menu principale (documento 21): il mondo tace, l'interfaccia è tutta membrana, e suona la
 *  musica del menu; `false` la fa sfumare (si va all'intro o al gioco). */
export const menuSuono = (si: boolean) => manda({ tipo: "menu", valore: si });

/** I titoli di coda: la loro canzone, «Voice in the Deep» (mondo/musica.rs, `Brano::Titoli`). Il
 *  menu, dopo, rifà il suo mondo e la sua musica. */
export const titoliSuono = () => manda({ tipo: "musica", valore: "titoli" });

/** Tutta la musica sfuma in tanti secondi: la fine dei titoli, nel nero insieme alla canzone. */
export const sfumaSuono = (secondi: number) => manda({ tipo: "sfuma", valore: secondi });

/** L'inno degli alieni, «Havela» (mondo/musica.rs, `inno`): `true` lo fa partire dal colloquio con l'Anziano (il letto
 *  sfuma), `false` lo interrompe (il letto torna). Quando l'inno finisce da solo, il letto torna da sé. */
export const innoSuono = (si: boolean) => manda({ tipo: "inno", valore: si });

/** Un tocco su un pulsante: il motore sceglie la voce (acciaio, membrana, strappo) dallo
 *  stato. Nello sviluppo i gesti si segnano in `window.__tocchi`, per vederli senza Tauri. */
export function suonaTocco(g: Gesto): Promise<void> {
  if (import.meta.env.DEV) ((window as unknown as { __tocchi?: string[] }).__tocchi ??= []).push(g);
  return manda({ tipo: "tocco", valore: g });
}

/** I cursori e le opzioni del suono. */
export function mixDa(o: Opzioni): MixMondo {
  return {
    generale: o.volume,
    // gli effetti sono un cursore solo per chi gioca: il motore ne tiene tre bus
    ambienti: o.volumeEffetti,
    effetti: o.volumeEffetti,
    voci: o.volumeEffetti,
    musica: o.volumeMusica,
    interfaccia: o.volumeInterfaccia,
    parlato: o.volumeParlato,
    william: o.voceWilliam,
    mono: o.mono,
    dinamica_ridotta: o.dinamicaRidotta,
    intensi_ridotti: o.suoniIntensiRidotti,
  };
}

/** Il mix d'autore (la console di regia): i livelli dei canali in dB. */
export const livelliSuono = (l: Record<string, number>) => manda({ tipo: "livelli", valore: l });

/** L'intro (mondo/intro.rs): i momenti dell'animatic, per far partire la sua colonna sonora; `null` la ferma. */
export const mandaIntro = (valore: unknown) => manda({ tipo: "intro", valore });

/** La scena di un finale (mondo/finale.rs; documento 43): i momenti della sua regia, per far partire la voce, la
 *  musica e i pochi suoni della nave; `null` la ferma. */
export const mandaFinale = (valore: unknown) => manda({ tipo: "finale", valore });

/** I file di queste frasi di una scena di finale ci sono tutti? (`finale_voci`, lib.rs.) Finché la voce di William
 *  per i finali è una sintesi di prova non sta nell'installatore: allora la scena mostra le sue frasi, con i tempi
 *  della lettura. Anche la riga del registro è di William (l'autore, 6 dicembre 2026), e sta fra le sue frasi.
 *  Fuori da Tauri no. */
export async function vociDelFinale(sigle: readonly string[]): Promise<boolean> {
  if (!dentroTauri()) return false;
  try {
    return await comando<boolean>("finale_voci", { sigle });
  } catch {
    return false;
  }
}

export const mixSuono = (o: Opzioni) => manda({ tipo: "mix", valore: mixDa(o) });

/** F2, e il pulsante «ridici»: le voci da capo. Prima quella che si è interrotta andando avanti, poi quelle dell'ultimo
 *  turno, nell'ordine del testo (mondo/regia.rs, `ridici`). */
export const ridici = () => manda({ tipo: "racconto", valore: "ridici" });
/** «basta»: chiunque stia parlando tace. */
export const basta = () => manda({ tipo: "racconto", valore: "basta" });

// La voce di William (documento 41; mondo/racconto.rs), come nel Viaggiatore: un tasto la zittisce, una risposta di un
// dialogo sotto il mouse la fa dire.
export const zittisciWilliam = () => manda({ tipo: "racconto", valore: "zitto" });
export const anteprimaWilliam = (sigla: string) => manda({ tipo: "racconto", valore: { anteprima: sigla } });

/** Il motore audio suona davvero: c'è un dispositivo, e un mondo sonoro avviato. Fuori da Tauri no. L'intro lo
 *  chiede per sapere se le voci si sentono: se no, le loro parole compaiono scritte (revisione 37, M8). */
export async function suonoVivo(): Promise<boolean> {
  if (!dentroTauri() || !avviato) return false;
  try {
    await avviato;
    return (await comando<IstantaneaMondo | null>("audio_mondo_stato")) !== null;
  } catch {
    return false;
  }
}

/** Che cosa dice il motore in questo istante. Fuori da Tauri, niente. */
async function istantanea(): Promise<IstantaneaMondo | null> {
  if (!dentroTauri() || !avviato) return null;
  try {
    await avviato;
    return await comando<IstantaneaMondo | null>("audio_mondo_stato");
  } catch {
    return null;
  }
}

/** William sta parlando? Con Esc la pagina lo zittisce invece di aprire la pausa. */
export const williamParla = async () => !!(await istantanea())?.racconto;

/** Sta parlando qualcuno, chiunque sia? */
export const quiSiParla = async () => !!(await istantanea())?.parlato;
