// ============================================================================
//  Lo schermo resta acceso mentre c'è qualcosa da guardare senza toccare niente: i loghi, l'apertura, la scena di un
//  finale, i titoli di coda. L'apertura dura quasi cinque minuti, e con i tempi di Windows un portatile a batteria
//  spegneva lo schermo dopo tre (revisione 44, DAT-4). Durante il gioco no: un portatile dimenticato aperto deve poterlo
//  spegnere. Dove il browser non lo sa fare non succede niente.
// ============================================================================
import { useEffect } from "react";

interface Presa {
  release: () => Promise<void>;
}

/** Tiene acceso lo schermo finché non si chiama la funzione che torna. Il sistema lascia la presa da solo quando la
 *  finestra si nasconde: quando torna in vista si richiede. */
export function tieniAcceso(chi: Pick<Navigator, "wakeLock"> | null = typeof navigator === "undefined" ? null : navigator, doc: Document | null = typeof document === "undefined" ? null : document): () => void {
  let finito = false;
  let presa: Presa | null = null;
  const chiedi = () => {
    if (finito || doc?.visibilityState === "hidden" || !chi?.wakeLock) return;
    chi.wakeLock.request("screen").then(
      (p) => {
        if (finito) void p.release().catch(() => undefined);
        else presa = p;
      },
      () => undefined,
    );
  };
  chiedi();
  doc?.addEventListener("visibilitychange", chiedi);
  return () => {
    finito = true;
    doc?.removeEventListener("visibilitychange", chiedi);
    void presa?.release().catch(() => undefined);
    presa = null;
  };
}

/** Lo schermo resta acceso finché la scena è montata. */
export function useSchermoAcceso(): void {
  useEffect(() => tieniAcceso(), []);
}
