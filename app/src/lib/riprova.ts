// ============================================================================
//  Una richiesta che non è andata si rifà. L'apertura e le scene dei finali
//  chiedono decine di immagini tutte insieme, e bastava che una si perdesse
//  perché la scena intera si saltasse, senza dirlo a chi gioca (1° gennaio
//  2027, su GitHub: «Manca la tessitura della nave: ruvido»).
// ============================================================================

/** Chiede, e se non va richiede, fino a `volte` volte, con una pausa che cresce. Torna la risposta, o l'ultimo errore. */
export async function riprova<T>(chiedi: () => Promise<T>, volte = 3, pausa = 200): Promise<T> {
  for (let volta = 1; ; volta++) {
    try {
      return await chiedi();
    } catch (e) {
      if (volta >= volte) throw e;
      await new Promise((r) => setTimeout(r, pausa * volta));
    }
  }
}
