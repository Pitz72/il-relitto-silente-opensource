// ============================================================================
//  Un foglio che scorre dentro un pannello, fra il titolo e i pulsanti: dice se
//  c'è altro sotto, e lo porta avanti («continua ↓»). Le barre di scorrimento
//  nell'app sono nascoste (§2 del 06), quindi un pannello lungo che scorresse
//  tutto intero porterebbe i suoi pulsanti sotto il bordo senza dirlo: è successo
//  nelle Opzioni (revisione 25, M2) e nella domanda dell'aggiornamento
//  (revisione 44). Lo usano il pannello comune (Pannelli.tsx), la finestra delle
//  novità e la conferma con un elenco.
// ============================================================================
import { useCallback, useLayoutEffect, useRef, useState } from "react";

/** `contenuto`: quello che il foglio mostra; se cambia mentre il pannello è aperto, si rimisura da capo. */
export function useFoglio(contenuto: unknown) {
  const ref = useRef<HTMLDivElement>(null);
  const [sotto, setSotto] = useState(false);
  const misura = useCallback(() => {
    const f = ref.current;
    if (f) setSotto(f.scrollHeight - f.scrollTop - f.clientHeight > 4);
  }, []);
  useLayoutEffect(() => {
    const f = ref.current;
    if (!f) return setSotto(false);
    misura();
    // il foglio, e quello che c'è dentro: un carattere che arriva dopo, o una riga in più, allunga il contenuto e non il foglio
    const o = new ResizeObserver(misura);
    for (const e of [f, ...f.children]) o.observe(e);
    return () => o.disconnect();
  }, [misura, contenuto]);
  const avanti = useCallback(() => ref.current?.scrollBy({ top: ref.current.clientHeight * 0.8, behavior: "smooth" }), []);
  return { ref, sotto, misura, avanti };
}
