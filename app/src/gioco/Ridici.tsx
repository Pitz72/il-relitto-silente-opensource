// ============================================================================
//  «ridici» (revisione 44, GIO-12; l'autore, 1° gennaio 2027: «Sì, mettilo»): quello che fa F2, per chi gioca con il
//  mouse. Ridice la voce interrotta andando avanti, e poi quelle del turno; mentre qualcuno parla diventa «basta», e
//  fa tacere chi sta parlando. Sta a sinistra di «diario»: quando la scritta cambia, gli altri due non si muovono.
// ============================================================================
import { useEffect, useState } from "react";
import { basta, quiSiParla, ridici } from "./suono";

/** Ogni quanto si chiede al motore se qualcuno parla. */
const OGNI = 350;

export default function Ridici() {
  // `null`: in questa partita non ha ancora parlato nessuno (o il suono non c'è), e il pulsante non serve
  const [parla, setParla] = useState<boolean | null>(null);
  useEffect(() => {
    let vivo = true;
    const guarda = () => void quiSiParla().then((si) => vivo && setParla((p) => (si || p !== null ? si : null)));
    guarda();
    const t = window.setInterval(guarda, OGNI);
    return () => {
      vivo = false;
      clearInterval(t);
    };
  }, []);
  if (parla === null) return null;
  return (
    <button type="button" data-voci={parla ? "basta" : "ridici"} onClick={() => void (parla ? basta() : ridici()).then(() => setParla(!parla))}>
      {parla ? (
        "basta"
      ) : (
        <>
          ridici <span className="tasto">F2</span>
        </>
      )}
    </button>
  );
}
