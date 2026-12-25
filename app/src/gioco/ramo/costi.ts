// ============================================================================
//  Quanto costa in aria un'azione, imparato giocando (D16): la nota sul petalo,
//  «Sintonizza −4», compare dopo che quell'azione è stata provata una volta.
// ----------------------------------------------------------------------------
//  Che cosa si impara (revisione 44):
//    - soltanto l'aria che il comando toglie da sé (la misura il ponte): quella
//      che nello stesso turno bevono il groviglio, il risuonatore, il pilastro o
//      la fuga non è sua. Prima ci finiva dentro, e chi esaminava una cosa mentre
//      il groviglio lo afferrava leggeva «Esamina −8» su tutta la nave, dove
//      esaminare non costa niente;
//    - mai l'aria che si guadagna: la cella e la ricarica non sono un costo;
//    - per la cosa su cui si è provato: «Prendi −2» vale per il risuonatore, non
//      per la tavoletta. Ascoltare con il Sintonizzatore e tradurre invece bevono
//      per natura: per loro la stima vale anche dove non si è ancora provato
//      (documento 14, §5), ma lì è una stima, e la nota lo dice: «forse −4». Una
//      cosa può non avere nessuna voce, e allora provare non costa niente;
//    - se rifarlo non costerebbe lo stesso (un'eco già sentita, la scatola nera
//      che ha già parlato), su quella cosa la nota non c'è;
//    - quello che si sa di una cosa vale finché la cosa resta com'era: saldato
//      alla nicchia, allungare la mano sul risuonatore costa; staccato, no. E vale
//      per questa partita: caricandone un'altra, delle cose si riparte da capo.
//  A parte, senza React, perché le prove lo leggano (prove/ramo.test.ts) e il
//  collaudo dei menu confronti ogni nota con il gioco vero (collaudo/menu.mjs).
// ============================================================================
import type { ComandoAnalizzato } from "../../motore/tipi.ts";
import type { MenuCosa, ModelloAzione } from "../../azione/modello.ts";

/** L'aria di un'azione su una cosa (0: lì non costa), e com'era la cosa quando lo si è imparato. */
interface Costo {
  aria: number;
  stato: string;
}
/** Il verbo da solo: la stima per natura. «verbo cosa»: quello che si sa di quella cosa. */
export type Costi = Map<string, Costo>;

/** I verbi che bevono aria per natura (echi.fav, traduci.fav). */
export const PER_NATURA: ReadonlySet<string> = new Set(["sintonizza", "traduci"]);

const chiave = (verbo: string, cosa: string) => `${verbo} ${cosa}`;

/** Impara dal comando appena giocato. `m`: i menu dopo il comando (com'è adesso la cosa). `ostacolo`: i canali chiusi o il
 *  coro del risuonatore, che fermano l'ascolto prima che cominci: lì non costare niente non dice niente della cosa. */
export function imparaCosto(costi: Costi, c: ComandoAnalizzato | null, m: Pick<ModelloAzione, "qui" | "conTe">, ostacolo = false): void {
  // a due cose («usa la tuta con il pannello») la nota non c'è: «Usa con…» non sa ancora con che cosa
  if (!c?.verbo || !c.cosa || c.secondo) return;
  const perNatura = PER_NATURA.has(c.verbo);
  const costo = Math.min(0, c.aria ?? 0);
  // su una cosa nuova si comincia dallo strato più basso, che costa meno: la stima è la spesa più piccola vista
  if (costo < 0 && perNatura) costi.set(c.verbo, { aria: Math.max(costo, costi.get(c.verbo)?.aria ?? -Infinity), stato: "" });
  const qui = chiave(c.verbo, c.cosa);
  const cosa = [...m.qui, ...m.conTe].find((x) => x.id === c.cosa);
  if (!cosa || (costo === 0 && !perNatura)) costi.delete(qui);
  else if (costo < 0) costi.set(qui, { aria: c.ancora ? costo : 0, stato: cosa.stato });
  else if (!ostacolo && costi.has(c.verbo)) costi.set(qui, { aria: 0, stato: cosa.stato });
}

/** Caricata un'altra partita: là ogni cosa può essere in un altro punto (un'eco già sentita fino in fondo), e di quello
 *  che si sa delle cose non resta niente. Le stime per natura valgono in ogni partita, e restano. */
export function dimenticaLeCose(costi: Costi): void {
  for (const k of [...costi.keys()]) if (!PER_NATURA.has(k)) costi.delete(k);
}

/** Che cosa scrivere sul petalo: «−2» se lo si è provato proprio lì, «forse −4» se è una stima; null se non si sa niente,
 *  o se non costa. */
export function notaDelCosto(costi: Costi, verbo: string, cosa: Pick<MenuCosa, "id" | "stato">): string | null {
  const qui = costi.get(chiave(verbo, cosa.id));
  if (qui && qui.stato === cosa.stato) return qui.aria < 0 ? `−${-qui.aria}` : null;
  const stima = PER_NATURA.has(verbo) ? costi.get(verbo) : undefined;
  return stima ? `forse −${-stima.aria}` : null;
}
