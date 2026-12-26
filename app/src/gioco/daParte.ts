// ============================================================================
//  Che cosa resta da parte quando si scrive il posto automatico (revisione 44,
//  PAG-2, PAG-9 e DAT-2), nel browser dello sviluppo. Nel gioco lo decide chi
//  scrive i file, con le stesse regole: `metti_da_parte` in
//  src-tauri/src/salvataggi.rs. Pura.
//    · la stessa partita che va avanti, o che torna indietro di qualche mossa:
//      niente da tenere;
//    · un'altra partita, o la stessa ripresa da un salvataggio vecchio: quella
//      che c'era resta da parte;
//    · le ultime due partite lasciate; una che continua in un'altra più avanti
//      non serve più.
// ============================================================================

/** Meno di così non è una partita da tenere: due mosse annullate, o una prova di un minuto. */
export const DA_TENERE = 5;

interface Strada {
  seme: unknown;
  comandi: string[];
}

function stradaDi(testo: string | null): Strada | null {
  try {
    const v = JSON.parse(testo ?? "") as { seme?: unknown; partita?: { comandi?: unknown } };
    const c = v?.partita?.comandi;
    return Array.isArray(c) ? { seme: v.seme, comandi: c.map(String) } : null;
  } catch {
    return null;
  }
}

/** Quante mosse di `vecchia` andrebbero perse se al suo posto ci fosse `nuova`. */
export function mossePerse(vecchia: Strada, nuova: Strada): number {
  if (vecchia.seme !== nuova.seme) return vecchia.comandi.length;
  let i = 0;
  while (i < vecchia.comandi.length && vecchia.comandi[i] === nuova.comandi[i]) i++;
  return vecchia.comandi.length - i;
}

/** Le partite da tenere da parte, dalla più recente, dopo che `nuovo` ha preso il posto di `automatico`. */
export function daParte(automatico: string | null, prima: readonly string[], nuovo: string): string[] {
  const nuova = stradaDi(nuovo);
  if (!nuova) return [...prima];
  const dopo: { testo: string; strada: Strada }[] = [];
  for (const testo of [automatico, ...prima]) {
    const strada = stradaDi(testo);
    if (strada && mossePerse(strada, nuova) >= DA_TENERE && dopo.every((d) => mossePerse(strada, d.strada) >= DA_TENERE)) dopo.push({ testo: testo!, strada });
  }
  return dopo.slice(0, 2).map((d) => d.testo);
}
